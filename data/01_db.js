// ================================================================
// MODULE 1 — DATABASE
// ================================================================
export default {
  id: "db", title: "Database Internals", color: "#1a5fb4",
  tagClass: "tag-db", icon: "🗄",
  desc: "The platform/backend team's most common fire drill — slow queries, deadlocks, schema issues. Weeks 1–4 build the depth to diagnose and fix these confidently.",
  weeks: [

  // ── WEEK 1 ──────────────────────────────────────────────────
  {
    id: "db-w1", num: "Week 1", module: "db",
    title: "B-tree Indexes & EXPLAIN ANALYZE",
    subtitle: "Understand how Postgres physically finds rows — the foundation of all query tuning",
    hours: 11, tagClasses: ["tag-db","tag-time"], tagLabels: ["DB Internals","~11 hours"],
    ddia: { chapter: "Chapter 3 — Storage and Retrieval", note: "Read the B-Tree section before the lab. It gives you the mental model behind everything you will measure this week." },
    objectives: [
      "Explain how a B-tree index stores and retrieves rows in O(log n)",
      "Read every line of an EXPLAIN ANALYZE output — cost, actual time, rows, loops",
      "Measure a real >100× speedup by adding the right index",
      "Identify five common patterns that silently prevent an index from being used",
      "Choose the correct column order for a composite index"
    ],
    diagram: { type: "btree", caption: "B-tree traversal vs sequential scan — the core mental model", intro: "When Postgres evaluates a WHERE clause on an indexed column, it doesn't scan every row — it traverses a B-tree. The tree structure narrows the search at each level, reaching the target row in 3–4 page reads regardless of table size. Below is the structure you will see reflected in EXPLAIN ANALYZE output this week. Compare the read count for an index scan vs a sequential scan on a 500 000-row table." },
    setup: {
      desc: "Start the seeded lab database (10 000 accounts, 500 000 transactions). You reuse it for all four DB weeks. Run commands from the repository root; on Windows use .\\labs\\lab.ps1 with the same verbs. No lab kit? Use the manual commands below.",
      steps: [
        { text: "Start Postgres and wait until it is seeded:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "Open a SQL shell:", code: "./labs/lab.sh psql", lang: "bash" },
        { text: "Check the data:", code: "SELECT COUNT(*) FROM transactions;", lang: "sql" },
        { text: "Fallback without the lab kit. Start a Postgres container:", code: "docker run --name pg-lab -e POSTGRES_PASSWORD=lab -p 5432:5432 -d postgres:16", lang: "bash" },
        { text: "Then create the schema and seed 500 000 rows (takes ~20 seconds):", code:
`CREATE TABLE accounts (
  id          SERIAL PRIMARY KEY,
  customer_id INT NOT NULL,
  account_no  VARCHAR(20) NOT NULL UNIQUE,
  balance     NUMERIC(15,2),
  branch_id   INT NOT NULL,
  opened_at   DATE NOT NULL
);

CREATE TABLE transactions (
  id           BIGSERIAL PRIMARY KEY,
  account_id   INT NOT NULL,
  txn_type     VARCHAR(20) NOT NULL,
  amount       NUMERIC(15,2) NOT NULL,
  status       VARCHAR(20) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  reference_no VARCHAR(50),
  branch_id    INT NOT NULL
);

INSERT INTO accounts (customer_id, account_no, balance, branch_id, opened_at)
SELECT (random()*50000+1)::INT, 'ACC'||LPAD(g::TEXT,8,'0'),
       (random()*100000)::NUMERIC(15,2), (random()*50+1)::INT,
       NOW()-(random()*1000||' days')::INTERVAL
FROM generate_series(1,10000) g;

INSERT INTO transactions
  (account_id,txn_type,amount,status,created_at,reference_no,branch_id)
SELECT (random()*9999+1)::INT,
       (ARRAY['DEBIT','CREDIT','TRANSFER'])[floor(random()*3+1)],
       (random()*5000+1)::NUMERIC(15,2),
       (ARRAY['COMPLETED','COMPLETED','COMPLETED','PENDING','FAILED'])
         [floor(random()*5+1)],
       NOW()-(random()*365||' days')::INTERVAL,
       'REF'||(random()*1000000)::BIGINT::TEXT,
       (random()*50+1)::INT
FROM generate_series(1,500000);

SELECT COUNT(*) FROM transactions;`, lang: "sql" }
      ]
    },
    story: "Month end, and the statement screen that was instant in testing now takes 8 seconds. Nobody changed the code. The table grew from 5 000 rows to 50 million, and the query for one account still reads every row to find 40 of them. Each request pins a CPU core and a connection, requests queue up, and the whole service looks 'down' because of one missing index.",
    intuition: {
      analogy: "An index is the index at the back of a thick book. Without it, finding every mention of a word means reading every page. With it, you look the word up in a sorted list and jump straight to the right pages.",
      breaks: "A book is printed once, but a table changes all the time: every INSERT, and many UPDATEs, must also update each index, which costs write time and disk. And if the word appears on most pages, jumping back and forth is slower than just reading the book from start to end, so the planner may rightly ignore your index."
    },
    labs: [
      {
        num: 1, title: "Observe a sequential scan",
        goal: "Run three queries with zero indexes. Record the exact execution times — these are your baseline numbers to beat in the next lab.",
        explore: [
          {
            text: "Run this query and record: execution time, node type, and 'Rows Removed by Filter'.",
            predict: { ask: "The table has 500 000 rows, about 50 per account, and no index except the primary key. For WHERE account_id = 42, how many rows must Postgres read to return those ~50?", answer: "All 500 000. With no index on account_id there is nowhere to jump to, so the plan is a sequential scan (possibly a parallel one) that reads every row and throws away almost all of them. 'Rows Removed by Filter' shows the waste; in a parallel plan it is reported per worker." },
            code: "EXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE account_id = 42;",
            lang: "sql",
            note: "Write down the Execution Time in ms. This is your baseline for Lab 2."
          },
          {
            text: "Run a multi-condition query. For each condition, identify what node type the planner chose.",
            code: "EXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE status = 'PENDING'\n  AND created_at > NOW() - INTERVAL '30 days';",
            lang: "sql"
          },
          {
            text: "Run a join query. Look at the full plan — where is most of the execution time being spent?",
            code: "EXPLAIN ANALYZE\nSELECT t.id, t.amount, a.account_no\nFROM transactions t\nJOIN accounts a ON t.account_id = a.id\nWHERE t.amount > 4000;",
            lang: "sql"
          },
          {
            text: "Answer in writing: what does 'Rows Removed by Filter: 499 951' tell you about how the database spent its time on query 1? Why is this expensive?"
          }
        ],
        hints: [
          { label: "How to read EXPLAIN ANALYZE output", body: "Each node shows two lines. (cost=X..Y rows=N width=W) is the planner's estimate before running. (actual time=X..Y rows=N loops=L) is what really happened. The most important numbers: 'actual time' (milliseconds), 'rows' (how many rows this node produced), 'Rows Removed by Filter' (rows read but discarded = wasted work). 'Execution Time' at the bottom is total wall clock." }
        ],
        solution: null
      },
      {
        num: 2, title: "Add indexes and measure the speedup",
        goal: "Create indexes for the three queries above, re-run them, and compare the plans and timings. Understand why each plan changed.",
        explore: [
          {
            text: "Create an index on account_id, then re-run query 1 from Lab 1.",
            code: "CREATE INDEX idx_txn_account ON transactions(account_id);\n\nEXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE account_id = 42;",
            lang: "sql",
            note: "What plan node replaced Seq Scan? By how much did execution time drop? Calculate the speedup ratio."
          },
          {
            text: "Create a composite index and re-run query 2. Then try reversing the column order and compare.",
            code: "CREATE INDEX idx_txn_status_date ON transactions(status, created_at);\n\nEXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE status = 'PENDING'\n  AND created_at > NOW() - INTERVAL '30 days';\n\n-- Now try the reverse order:\nDROP INDEX idx_txn_status_date;\nCREATE INDEX idx_txn_date_status ON transactions(created_at, status);\n\nEXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE status = 'PENDING'\n  AND created_at > NOW() - INTERVAL '30 days';",
            lang: "sql",
            note: "Which column order performs better for this query? Why?"
          },
          {
            text: "Check whether the planner uses an index on 'amount' for query 3, and measure the index size.",
            code: "CREATE INDEX idx_txn_amount ON transactions(amount);\n\nEXPLAIN ANALYZE\nSELECT t.id, t.amount, a.account_no\nFROM transactions t\nJOIN accounts a ON t.account_id = a.id\nWHERE t.amount > 4000;\n\nSELECT pg_size_pretty(pg_relation_size('idx_txn_amount'));",
            lang: "sql",
            note: "If the planner chose a Seq Scan despite the index existing, that may be correct. Think about why — what fraction of rows does amount > 4000 match?"
          }
        ],
        hints: [
          { label: "When the planner correctly ignores a valid index", body: "Postgres estimates whether index scan cost < seq scan cost. For amount > 4000, roughly 20% of rows match (~100 000 rows). Fetching 100 000 scattered heap pages via index (random I/O) is often slower than reading all pages sequentially. The planner uses the ratio of random_page_cost to seq_page_cost. Force the index with SET enable_seqscan = off to compare — but only in experiments, never production." },
          { label: "Composite index column order rule", body: "An index on (status, created_at) sorts entries by status first, then by date within each status group. A query filtering only on created_at cannot use this index — there is no sorted order for dates independent of status. Rule of thumb: put the equality column first (status = 'PENDING'), then the range column (created_at > X). Reverse the order and re-run EXPLAIN to see the plan change." }
        ],
        solution: null
      },
      {
        num: 3, title: "Index traps — five patterns that silently break your index",
        goal: "Each of these patterns is common in banking codebases, especially when JPA generates the SQL. For each one: confirm the index is skipped, then understand and write down why.",
        explore: [
          {
            text: "Trap 1 — function on the column. Confirm that wrapping the column in DATE() prevents index usage, then fix it.",
            code: "-- Does this use the index on created_at?\nEXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE DATE(created_at) = '2025-01-15';\n\n-- Fix: use a range instead\nEXPLAIN ANALYZE\nSELECT * FROM transactions\nWHERE created_at >= '2025-01-15'\n  AND created_at < '2025-01-16';",
            lang: "sql",
            note: "Why does DATE() break the index? Because the index stores raw timestamptz values, not the result of DATE(). The fix rewrites the condition to use the column directly."
          },
          {
            text: "Trap 2 — implicit type cast. reference_no is VARCHAR. Run both versions and compare the plans.",
            predict: { ask: "reference_no is VARCHAR and is indexed. What happens for WHERE reference_no = 12345 (an integer literal): index scan, sequential scan, or something else?", answer: "Something else: PostgreSQL refuses with 'operator does not exist: character varying = integer'. It does not silently cast the column. Other databases (MySQL, for example) do convert and then skip the index, and in Java the same mistake appears as binding a number to a text column. Always bind the column's own type." },
            code: "CREATE INDEX idx_ref ON transactions(reference_no);\n\n-- Integer literal — will this use the index?\nEXPLAIN ANALYZE\nSELECT * FROM transactions WHERE reference_no = 12345;\n\n-- String literal — what changes?\nEXPLAIN ANALYZE\nSELECT * FROM transactions WHERE reference_no = '12345';",
            lang: "sql"
          },
          {
            text: "Trap 3 — leading wildcard. Run both LIKE patterns and explain from first principles why one uses the index and the other does not.",
            code: "-- Prefix match — index can be used\nEXPLAIN ANALYZE\nSELECT * FROM transactions WHERE reference_no LIKE 'REF%';\n\n-- Suffix match — cannot use the index\nEXPLAIN ANALYZE\nSELECT * FROM transactions WHERE reference_no LIKE '%12345';",
            lang: "sql",
            note: "B-trees store values sorted left-to-right, so a prefix gives a place to start and a suffix does not. Two catches in Postgres: with a non-C collation (the Docker default) a plain index cannot serve LIKE prefixes, so create one with reference_no varchar_pattern_ops; and every seeded value starts with REF, so use a selective prefix such as 'REF1234%' to see the index chosen."
          },
          {
            text: "Trap 4 — stale statistics. Insert a large skewed batch, observe the wrong row estimate, then fix it.",
            code: "-- Insert 50 000 rows all with account_id = 1\nINSERT INTO transactions (account_id, txn_type, amount, status, created_at, branch_id)\nSELECT 1, 'CREDIT', 99.99, 'COMPLETED', NOW(), 1\nFROM generate_series(1, 50000);\n\n-- Check estimate BEFORE updating statistics\nEXPLAIN SELECT * FROM transactions WHERE account_id = 1;\n\n-- Fix: update statistics\nANALYZE transactions;\n\n-- Check estimate AFTER\nEXPLAIN SELECT * FROM transactions WHERE account_id = 1;",
            lang: "sql",
            note: "Compare 'rows=N' in the estimate before and after ANALYZE. The planner's wrong estimate before ANALYZE is exactly how bad query plans appear in production after large data loads."
          }
        ],
        hints: [
          { label: "Fixing the DATE() trap in JPA", body: "JPA/JPQL often generates WHERE DATE(created_at) = :date when you use LocalDate in your query. Fix in two ways: (1) change the Java query to use a date range (>= start AND < end), or (2) create an expression index on the date (for timestamptz the expression must be immutable, for example with a fixed time zone). Option 1 is cleaner and avoids an extra index to maintain." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Free book", name: "Use The Index, Luke", url: "https://use-the-index-luke.com", desc: "Best practical index resource. Read Part 1 (Anatomy) and Part 2 (Where Clause) this week." },
      { type: "Postgres docs", name: "Using EXPLAIN", url: "https://www.postgresql.org/docs/current/using-explain.html", desc: "Official guide. Bookmark — you will return to this constantly." },
      { type: "Tool", name: "pgMustard", url: "https://www.pgmustard.com/docs/explain", desc: "Paste your EXPLAIN output and get human-readable explanations with recommendations." },
      { type: "DDIA", name: "Chapter 3 — Storage and Retrieval", url: null, desc: "B-tree pages explain the why behind every experiment in this lab." }
    ],
    qa: [
      { q: "How does a B-tree index find a row, and why is it fast on a large table?", a: "The tree is sorted; Postgres walks from the root through internal pages to a leaf page, then follows the stored row pointer into the table (heap). Depth grows logarithmically, so millions of rows need only a few page reads. The price is extra disk and extra work on writes for every index." },
      { q: "What is the difference between Seq Scan, Index Scan, Index Only Scan and Bitmap Heap Scan?", a: "Seq Scan reads the whole table. Index Scan walks the index and fetches matching rows one by one from the heap. Index Only Scan answers from the index alone when it holds all needed columns and the visibility map allows skipping the heap. Bitmap Heap Scan first collects matching locations, then reads each heap page once, a middle ground for medium selectivity." },
      { q: "Why might Postgres ignore an index that exists?", a: "The planner compares estimated costs. If a large share of rows match, many random heap reads cost more than one sequential pass, so ignoring the index is correct. It can also be unusable (function on the column, leading wildcard) or the estimate can be wrong because statistics are stale." },
      { q: "How do you choose column order in a composite index?", a: "Put columns filtered by equality first, then the range or sort column: (status, created_at) serves status = 'PENDING' AND created_at > X well. A query that skips the leading column generally cannot use the index efficiently. One wider index can serve several queries, but it is larger and slower to maintain." },
      { q: "Why not index every column?", a: "Each index must be maintained on writes, takes disk and cache memory, and can prevent cheaper heap-only updates when an indexed column changes. On a write-heavy transactions table that cost is real. Index for the queries you actually run and drop unused indexes." },
      { q: "How do you add an index to a large production table safely?", a: "A plain CREATE INDEX blocks writes for the whole build. CREATE INDEX CONCURRENTLY allows writes, but it is slower, cannot run inside a transaction block, and leaves an invalid index to drop if it fails." }
    ],
    checklist: [
      "Can explain B-tree traversal vs seq scan from memory with no notes",
      "Measured a >100× speedup from a single well-chosen index",
      "Identified all major EXPLAIN node types: Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan",
      "Found a case where Postgres correctly ignored a valid index — explained why",
      "Demonstrated that DATE(column) kills index usage — and rewrote the fix",
      "Explained from first principles why leading wildcards skip the B-tree"
    ]
  },

  // ── WEEK 2 ──────────────────────────────────────────────────
  {
    id: "db-w2", num: "Week 2", module: "db",
    title: "Partitioning, DB Design & Triggers",
    subtitle: "Handle billion-row transaction tables and banking audit requirements",
    hours: 12, tagClasses: ["tag-db","tag-time"], tagLabels: ["DB Internals","~12 hours"],
    ddia: { chapter: "Chapter 6 — Partitioning", note: "Read the whole chapter. Kleppmann explains key-range vs hash partitioning, secondary index strategies, and cross-partition query costs better than most official docs." },
    objectives: [
      "Design and create a range-partitioned table with monthly partitions",
      "Verify partition pruning with EXPLAIN — confirm which partitions are skipped",
      "Write a PL/pgSQL audit trigger that logs UPDATE and DELETE with old and new values",
      "Explain when to use DB triggers vs application-level audit logic",
      "Understand three partitioning strategies and their tradeoffs"
    ],
    viz: ["db-partition"],
    setup: {
      desc: "Uses the Week 1 database. The starter app in labs/starter already has Liquibase and the datasource configured. No lab kit? Use the Week 1 manual commands and the manual setup in Lab 3.",
      steps: [
        { text: "Start the database:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "For Lab 3, run the starter app:", code: "./labs/lab.sh app db", lang: "bash" }
      ]
    },
    story: "The transactions table holds seven years of data: 2 billion rows. The monthly report filters one month but drags through indexes covering all seven years, and deleting data past retention runs all night, bloats the table and slows payments. Then an auditor asks who changed a transaction from FAILED to COMPLETED last March, and nobody can tell: the application only logs what it did, not what a script or a human did directly.",
    intuition: {
      analogy: "Partitioning is a filing cabinet with one drawer per month. To find April you open one drawer, and to throw away old data you remove a whole drawer instead of pulling out papers one by one. An audit trigger is a camera inside the cabinet that records every change, whoever made it.",
      breaks: "A cabinet only helps if you know the month. Search by account number and you must open every drawer. And the camera is not free or all-seeing: it adds work to every write, and someone with enough privileges can switch it off."
    },
    labs: [
      {
        num: 1, title: "Design a partitioned transactions table",
        goal: "Create a range-partitioned table with monthly partitions. The goal is to understand why the syntax is structured the way it is — research the Postgres docs as you go rather than copying a finished answer.",
        setup: {
          desc: "Create the parent table to partition. Your job is to create the monthly partitions and indexes.",
          steps: [{
            code:
`CREATE TABLE transactions_part (
  id           BIGSERIAL,
  account_id   INT NOT NULL,
  txn_type     VARCHAR(20) NOT NULL,
  amount       NUMERIC(15,2) NOT NULL,
  status       VARCHAR(20) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  branch_id    INT NOT NULL
) PARTITION BY RANGE (created_at);`,
            lang: "sql"
          }]
        },
        explore: [
          {
            text: "Research the Postgres partitioning docs and create monthly partitions for Jan–Dec 2025. What syntax declares a table as a partition of another? What does the upper bound mean — is it inclusive or exclusive?",
            note: "Postgres docs: https://www.postgresql.org/docs/current/ddl-partitioning.html — look for Declarative Partitioning. Tip: once you understand the pattern from the first two months, use generate_series to create the rest programmatically rather than typing 12 identical statements."
          },
          {
            text: "Seed data spread across all 12 months, then run an EXPLAIN to verify partition pruning is happening.",
            code:
`INSERT INTO transactions_part
  (account_id, txn_type, amount, status, created_at, branch_id)
SELECT (random()*9999+1)::INT,
       (ARRAY['DEBIT','CREDIT','TRANSFER'])[floor(random()*3+1)],
       (random()*5000+1)::NUMERIC(15,2),
       (ARRAY['COMPLETED','PENDING','FAILED'])[floor(random()*3+1)],
       '2025-01-01'::TIMESTAMPTZ + (random()*364||' days')::INTERVAL,
       (random()*50+1)::INT
FROM generate_series(1,100000);

-- Check partition pruning
EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM transactions_part
WHERE created_at BETWEEN '2025-04-01' AND '2025-04-30';`,
            lang: "sql",
            note: "With pruning, the plan lists only transactions_part_2025_04; the other partitions do not appear at all (when pruning happens at execution time you see 'Subplans Removed: N' instead). If all 12 are listed, check the WHERE clause and the partition bounds."
          },
          {
            text: "Now query without the partition key and observe the difference.",
            predict: { ask: "The table is partitioned by created_at. You filter only by account_id = 42. How many of the 12 partitions does Postgres scan?", answer: "All 12. Pruning works only when the WHERE clause constrains the partition key. An index on account_id makes each partition's lookup cheap, but there are still 12 lookups, and that cost grows with the number of partitions." },
            code:
`EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM transactions_part
WHERE account_id = 42;`,
            lang: "sql",
            note: "Are all partitions being scanned? What does this tell you about what indexes you need on partitioned tables? Fix it and re-run."
          },
          {
            text: "Insert a row with a date outside all partition bounds and observe what happens. What error does Postgres give you? How do you handle this in production?"
          }
        ],
        hints: [
          { label: "Partition syntax + script to create all 12", body: "Single partition: CREATE TABLE transactions_part_2025_01 PARTITION OF transactions_part FOR VALUES FROM ('2025-01-01') TO ('2025-02-01'); the upper bound is exclusive. To create all 12 after you understand the pattern (drop the ones you made by hand first): DO $$ BEGIN FOR m IN 1..12 LOOP EXECUTE format('CREATE TABLE transactions_part_2025_%s PARTITION OF transactions_part FOR VALUES FROM (%L) TO (%L)', lpad(m::text, 2, '0'), make_date(2025, m, 1), make_date(2025, m, 1) + interval '1 month'); END LOOP; END $$;" },
          { label: "Fixing the cross-partition scan", body: "CREATE INDEX ON transactions_part(account_id); — Postgres automatically creates this index on all partitions. Re-run the EXPLAIN. You should now see Index Scans on individual partitions rather than Seq Scans across all of them." }
        ],
        solution: null
      },
      {
        num: 2, title: "Write a banking audit trigger",
        goal: "Regulators require that every modification to a financial record is logged — who changed it, when, and what the old value was. Design and build this from scratch.",
        setup: {
          desc: "Create the audit shadow table that the trigger will write to.",
          steps: [{
            code:
`CREATE TABLE transactions_audit (
  audit_id    BIGSERIAL PRIMARY KEY,
  txn_id      BIGINT NOT NULL,
  operation   VARCHAR(10) NOT NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  changed_by  TEXT NOT NULL DEFAULT current_user,
  old_status  VARCHAR(20),
  old_amount  NUMERIC(15,2),
  new_status  VARCHAR(20),
  new_amount  NUMERIC(15,2)
);`,
            lang: "sql"
          }]
        },
        explore: [
          {
            text: "Research PL/pgSQL trigger functions in the Postgres docs. Understand: what are OLD and NEW? When is NEW null? What should an AFTER trigger return? Then write the trigger function and the trigger definition.",
            note: "Docs: https://www.postgresql.org/docs/current/plpgsql-trigger.html — study the 'Overview of Trigger Behavior' and the OLD/NEW record variables."
          },
          {
            text: "Test your trigger by running UPDATE and DELETE statements, then check the audit table.",
            code:
`-- Test UPDATE
UPDATE transactions SET status = 'FAILED', amount = 1.00 WHERE id = 1;

-- Test DELETE
DELETE FROM transactions WHERE id = 2;

-- Verify audit log
SELECT * FROM transactions_audit ORDER BY changed_at DESC LIMIT 5;`,
            lang: "sql"
          },
          {
            text: "Improve the trigger to only log when status or amount actually changed — skip auditing if only branch_id changed. How do you compare OLD and NEW values conditionally in PL/pgSQL?"
          },
          {
            text: "Answer this design question: this trigger fires for every app that touches the table — including migration scripts, manual DBA queries, and your Spring Boot service. Is that good or bad? When would you prefer an AOP aspect in Spring instead?"
          }
        ],
        hints: [
          { label: "Trigger function skeleton — reveal when ready", reveal: true, body: "CREATE OR REPLACE FUNCTION audit_transactions() RETURNS TRIGGER AS $$ BEGIN IF TG_OP = 'DELETE' THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount); ELSIF TG_OP = 'UPDATE' THEN IF OLD.status != NEW.status OR OLD.amount != NEW.amount THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount, new_status, new_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount, NEW.status, NEW.amount); END IF; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql;" }
        ],
        solution: null
      },
      {
        num: 3, title: "Database migrations with Liquibase",
        goal: "Every schema change in a production banking system goes through a migration tool — never ALTER TABLE directly. Backbase uses Liquibase. Understand the changelog model, run migrations, and roll back safely.",
        setup: {
          desc: "With the lab kit, labs/starter already has the dependency, application.yml and the db/changelog directory: skip these steps. Add each new changeSet as a file in db/changelog/changes/ and include it from db.changelog-master.yaml. The manual steps below are the fallback for your own minimal Spring Boot app.",
          steps: [
            {
              text: "Add to pom.xml:",
              code:
`<dependency>
  <groupId>org.liquibase</groupId>
  <artifactId>liquibase-core</artifactId>
</dependency>`,
              lang: "yaml"
            },
            {
              text: "Tell Liquibase where to find your changelog in application.yml:",
              code:
`spring:
  liquibase:
    change-log: classpath:db/changelog/db.changelog-master.yaml
    enabled: true
  datasource:
    url: jdbc:postgresql://localhost:5432/postgres
    username: postgres
    password: lab`,
              lang: "yaml"
            },
            {
              text: "Create the directory structure:",
              code: "mkdir -p src/main/resources/db/changelog",
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            text: "Write a changeSet that creates a simple table. In labs/starter put it in a new file db/changelog/changes/002-payments.yaml and include that file from db.changelog-master.yaml (without the kit, write it directly in the master file). Start the app and check the logs.",
            code:
`databaseChangeLog:
  - changeSet:
      id: 001-create-payments-table
      author: you
      changes:
        - createTable:
            tableName: payments
            columns:
              - column:
                  name: id
                  type: BIGINT
                  autoIncrement: true
                  constraints:
                    primaryKey: true
              - column:
                  name: amount
                  type: DECIMAL(15,2)
                  constraints:
                    nullable: false`,
            lang: "yaml",
            note: "On startup, Liquibase runs any changeSets not recorded in the DATABASECHANGELOG table. Check it: SELECT * FROM databasechangelog;"
          },
          {
            text: "Add a second changeSet that adds an index. Run the app — only the new changeSet should execute.",
            code:
`  - changeSet:
      id: 002-add-amount-index
      author: you
      changes:
        - createIndex:
            indexName: idx_payments_amount
            tableName: payments
            columns:
              - column:
                  name: amount`,
            lang: "yaml"
          },
          {
            text: "Modify an already-executed changeSet and try to start the app. What happens and why does Liquibase prevent it?",
            predict: { ask: "changeSet 002 has already run. You edit its index name and restart. Does Liquibase apply the new version, ignore the edit, or fail?", answer: "It fails at startup with a checksum validation error, so the application does not start. History is append-only: to change something, add a new changeSet." },
            note: "Liquibase stores a checksum of each changeSet. If the content changes, the checksum no longer matches and Liquibase throws an error rather than silently applying a different migration. This prevents accidental schema drift between environments."
          },
          {
            text: "Run a rollback of the last 1 changeSet. What does Liquibase require to support rollback?",
            code: "./mvnw liquibase:rollback -Dliquibase.rollbackCount=1",
            lang: "bash",
            note: "Run this from labs/starter, where the Maven plugin is configured. Liquibase auto-generates rollbacks for createTable (DROP TABLE) and createIndex (DROP INDEX). For custom SQL you must write an explicit rollback block. Rule: always test rollback before deploying to production."
          }
        ],
        hints: [
          { label: "Liquibase vs Flyway", body: "Both solve schema migration. Liquibase uses XML/YAML changelogs with explicit rollback support — used by Backbase. Flyway uses plain SQL files (V1__name.sql) with simpler setup but no built-in rollback. Backbase chose Liquibase for its rollback capabilities and multi-format support." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Postgres docs", name: "Table Partitioning", url: "https://www.postgresql.org/docs/current/ddl-partitioning.html", desc: "Official guide. Covers declarative partitioning, pruning, and gotchas with Postgres 10+." },
      { type: "Postgres docs", name: "PL/pgSQL Triggers", url: "https://www.postgresql.org/docs/current/plpgsql-trigger.html", desc: "OLD and NEW record variables, RETURN values, WHEN conditions, timing." },
      { type: "DDIA", name: "Chapter 6 — Partitioning", url: null, desc: "Key-range vs hash partitioning, secondary index strategies, cross-partition queries." }
    ],
    qa: [
      { q: "When would you partition a table, and when not?", a: "Partition when a table is very large and most queries or retention operations follow one key, typically time: pruning skips data and dropping or detaching a partition replaces a huge DELETE. Do not partition a modest table or one queried by many unrelated keys: you add planning and operational overhead and may make queries slower." },
      { q: "Range, list or hash partitioning: how do you choose?", a: "Range suits time or ordered keys and makes retention easy, but the newest partition takes all the writes. List suits a small set of discrete values such as region. Hash spreads load evenly but only prunes on equality and gives no easy way to drop old data." },
      { q: "What limitations come with partitioned tables in Postgres?", a: "A primary key or unique constraint must include the partition key, so you cannot enforce global uniqueness on id alone. There are no global indexes: an index on the parent becomes one index per partition. Partitions must be created in advance (or you keep a DEFAULT partition, which complicates adding new ones)." },
      { q: "Database trigger or application-level audit?", a: "A trigger catches every writer, including scripts and manual SQL, in the same transaction, but it knows little about the business user or intent and hides logic from the application code. Application auditing has rich context but misses anything that bypasses the app. Regulated systems often use both, passing the user into the database session." },
      { q: "Why must an applied Liquibase changeSet never be edited?", a: "Liquibase stores a checksum per changeSet; editing it fails validation, and environments that already ran it would otherwise differ from new ones. Add a new changeSet instead. The cost is a growing history, which you occasionally baseline." },
      { q: "How do you rename a column with zero downtime?", a: "Expand and contract: add the new column, write both (application or trigger), backfill in batches, switch reads, then drop the old column in a later release. It takes several deployments, but old and new application versions can run side by side." }
    ],
    checklist: [
      "Created range-partitioned table with monthly partitions",
      "Verified partition pruning — confirmed the plan only lists the partitions in range",
      "Found the cross-partition scan problem and indexed it (Postgres builds one local index per partition)",
      "Audit trigger logs UPDATE and DELETE with correct old and new values",
      "Added conditional logging — skips audit when only insignificant columns change",
      "Can explain when to use DB triggers vs application-level auditing",
      "Created Liquibase changelogs for table creation and index — verified in DATABASECHANGELOG",
      "Understood why Liquibase prevents changeSet modification after execution"
    ]
  },

  // ── WEEK 3 ──────────────────────────────────────────────────
  {
    id: "db-w3", num: "Week 3", module: "db",
    title: "Query Optimizer, Statistics & Connection Pools",
    subtitle: "Why queries go bad in production — and how to prevent it",
    hours: 12, tagClasses: ["tag-db","tag-time"], tagLabels: ["DB Performance","~12 hours"],
    ddia: { chapter: "Chapter 7 — Transactions (MVCC section)", note: "MVCC explains why VACUUM is needed and how Postgres handles concurrent reads without blocking writers — directly relevant to this week's statistics and locking work." },
    objectives: [
      "Explain how the query planner uses pg_stats to choose a plan",
      "Reproduce a bad plan caused by stale statistics — then fix it with ANALYZE",
      "Understand what VACUUM does and why tables bloat without it",
      "Configure HikariCP and reproduce connection pool exhaustion",
      "Apply the correct pool sizing formula for a banking service"
    ],
    diagram: { type: "hikari", caption: "HikariCP pool exhaustion — what cascading timeouts look like", intro: "HikariCP is Spring Boot's default connection pool. It maintains a fixed number of live database connections and hands them to application threads on demand. When all connections are in use, incoming threads queue and wait up to connectionTimeout (default 30 seconds). Exceed that and you get a hard exception. The diagram below shows a pool of 5 under load from 10 concurrent threads — the pattern you will reproduce and diagnose this week." },
    setup: {
      desc: "Uses the Week 1 database and the starter app (labs/starter), which already has the entities, a 3-connection pool and the /slow endpoint. No lab kit? Use the manual setup inside each lab.",
      steps: [
        { text: "Start the database:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "Run the starter app:", code: "./labs/lab.sh app db", lang: "bash" }
      ]
    },
    story: "A nightly job bulk-loads two million rows. Next morning a query that took 5 ms takes 40 seconds, because the planner still believes the old data distribution. Those slow queries hold their connections, the pool of 10 empties, and now unrelated endpoints fail with 'Connection is not available'. The team's first fix is to raise the pool to 100, and the database gets even slower.",
    intuition: {
      analogy: "The planner is a taxi driver choosing a route from yesterday's traffic report; if the report is stale, the route can be terrible. The connection pool is the taxi rank: a fixed number of cars, and when all are out, passengers queue and eventually give up.",
      breaks: "A driver notices the jam and turns around; a database generally sticks with the plan it chose for that execution. And more taxis do not help when the road itself (CPU, disk) is the limit: extra connections just add traffic."
    },
    labs: [
      {
        num: 1, title: "Break the optimizer with stale statistics",
        goal: "The planner makes decisions based on table statistics, not live data. Make the statistics wrong, observe the resulting bad plan, then fix it. This is exactly what happens after large bulk loads in production.",
        explore: [
          {
            text: "First, read the current statistics for key columns.",
            code:
`SELECT
  attname AS column_name,
  n_distinct,
  correlation,
  most_common_vals,
  most_common_freqs
FROM pg_stats
WHERE tablename = 'transactions'
  AND attname IN ('status', 'account_id', 'amount');`,
            lang: "sql",
            note: "n_distinct = number of distinct values the planner believes exist. correlation = how physically ordered the data is (1.0 = perfectly sorted, 0 = random). Low correlation means index scans require more random I/O."
          },
          {
            text: "Insert a large skewed batch — all rows with account_id = 1. This makes the statistics wrong without the planner knowing.",
            code:
`INSERT INTO transactions
  (account_id, txn_type, amount, status, created_at, branch_id)
SELECT 1, 'CREDIT', 99.99, 'COMPLETED', NOW(), 1
FROM generate_series(1, 50000);`,
            lang: "sql"
          },
          {
            text: "Check the planner's row estimate BEFORE running ANALYZE. Is it accurate?",
            code:
`-- What does the planner think it will find?
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;`,
            lang: "sql",
            note: "Write down the 'rows=N' estimate. The real count is now ~50 050 but statistics still show the old distribution."
          },
          {
            text: "Run ANALYZE, then check the estimate again. Did the plan change?",
            code:
`ANALYZE transactions;
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;`,
            lang: "sql",
            note: "Compare the new estimate to the real row count. This is why ANALYZE matters after bulk loads in production — and why autovacuum_analyze_scale_factor should be lowered for large, active tables."
          },
          {
            text: "Check when autovacuum last ran on your table, and find the current scale factor setting.",
            code:
`SELECT relname, last_analyze, last_autoanalyze, n_live_tup, n_dead_tup
FROM pg_stat_user_tables
WHERE relname = 'transactions';

SHOW autovacuum_analyze_scale_factor;`,
            lang: "sql",
            note: "The default autovacuum_analyze_scale_factor is 0.1 (10%). For a 500k-row table, about 50k rows must change before auto-analyze runs. For high-volume banking tables, set this to 0.01 or lower at the table level."
          },
          {
            text: "Enable pg_stat_statements and find your slowest queries — this is the production equivalent of EXPLAIN.",
            code:
`-- Enable the extension (run once as superuser)
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Find the top 5 slowest queries by total execution time
SELECT
  left(query, 80)          AS query_snippet,
  calls,
  round(mean_exec_time::numeric, 2) AS avg_ms,
  round(total_exec_time::numeric, 2) AS total_ms,
  rows
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 5;`,
            lang: "sql",
            note: "In production you cannot reproduce every slow query locally. pg_stat_statements tells you which queries are actually hurting across all real traffic — total_exec_time shows cumulative cost, mean_exec_time shows per-call cost. A query called 10 000 times averaging 5ms costs 50 seconds of DB time per minute."
          }
        ],
        hints: [
          { label: "Lowering the scale factor for active tables", body: "ALTER TABLE transactions SET (autovacuum_analyze_scale_factor = 0.01); — triggers analysis after 1% change (5 000 rows for a 500k table). Much more responsive than the default 10%." }
        ],
        solution: null
      },
      {
        num: 2, title: "HikariCP connection pool exhaustion",
        goal: "Pool exhaustion is one of the most common production incidents in Spring Boot banking apps. It looks like a database problem but is actually a configuration problem. Reproduce it, observe the error, then understand the right pool size.",
        setup: {
          desc: "With the lab kit, skip these steps: labs/starter already has them. Do not paste SlowController into the starter, because /slow already exists and a second mapping stops the app. The steps below are the fallback for your own app.",
          steps: [
            {
              text: "Generate a new Spring Boot project at start.spring.io with these dependencies: Spring Web, Spring Data JPA, PostgreSQL Driver, Spring Boot Actuator. Or add to pom.xml manually:",
              code:
`<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa</artifactId>
  </dependency>
  <dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
  </dependency>
</dependencies>`,
              lang: "yaml"
            },
            {
              text: "application.yml — configure Postgres connection and HikariCP with an intentionally tiny pool for this lab:",
              code:
`spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/postgres
    username: postgres
    password: lab
    hikari:
      maximum-pool-size: 3
      connection-timeout: 3000
      pool-name: BankingPool
  jpa:
    show-sql: false
    hibernate:
      ddl-auto: none

management:
  endpoints:
    web:
      exposure:
        include: "*"

logging:
  level:
    com.zaxxer.hikari: DEBUG`,
              lang: "yaml"
            },
            {
              text: "Add a slow endpoint that holds a DB connection for 2 seconds:",
              code:
`@RestController
public class SlowController {
  @Autowired DataSource ds;

  @GetMapping("/slow")
  public String slow() throws Exception {
    try (var conn = ds.getConnection()) {
      conn.createStatement().execute("SELECT pg_sleep(2)");
      return "done";
    }
  }
}`,
              lang: "java"
            }
          ]
        },
        explore: [
          {
            text: "Start the app, then hit the /slow endpoint with 10 concurrent requests. Watch what happens after the 3rd request.",
            predict: { ask: "Pool size 3, connection-timeout 3 s, each request holds its connection for 2 s, 10 requests arrive together. How many fail?", answer: "4. Three run immediately; at 2 s they release and 3 waiters get a connection (within the 3 s limit). The last 4 are still waiting at 3 s and time out. So 6 succeed and 4 fail." },
            code:
`# Send 10 concurrent requests
ab -n 10 -c 10 http://localhost:8080/slow`,
            lang: "bash",
            note: "You should see 'BankingPool - Connection is not available, request timed out after 3000ms' in the logs (the prefix is the pool name). 3 requests run at once, 3 more get a connection after about 2 seconds, and the remaining 4 time out at 3 seconds."
          },
          {
            text: "While the requests are in-flight, check HikariCP metrics via the actuator.",
            code:
`curl http://localhost:8080/actuator/metrics/hikaricp.connections.pending`,
            lang: "bash",
            note: "A non-zero 'pending' count means threads are actively waiting for a connection. In production, this metric alerting at > 1 is a good early warning before timeouts cascade."
          },
          {
            text: "Read the HikariCP pool sizing article (linked in References). Apply the formula: pool_size = (core_count × 2) + effective_spindle_count. For a 4-core server with SSD, what is the recommended pool size? Change maximum-pool-size to this value and re-run the load test."
          },
          {
            text: "Try setting maximum-pool-size to 50 and repeat the load test. Does throughput improve? Research why very large pools can actually harm performance at the Postgres side."
          }
        ],
        hints: [
          { label: "Why a small pool often beats a large one", body: "Each Postgres connection uses ~5–10 MB of server memory and a backend process. At 100 connections, Postgres spends significant time on connection management. More importantly: a 4-core CPU can only run 4 things at once. 50 threads competing for 4 cores thrash the scheduler — context switching overhead eats the gains. The HikariCP wiki phrase: 'you want a waiting queue, not a racing mob'. Read: https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing" }
        ],
        solution: null
      },
      {
        num: 3, title: "The N+1 problem — the most common ORM bug",
        goal: "N+1 happens when code loads N entities then fires 1 extra query per entity to load a relation. Result: 101 queries instead of 1. Every JPA codebase has it. Learn to see it, measure it, and fix it.",
        setup: {
          desc: "With the lab kit the entities and repositories exist: only set show-sql: true and org.hibernate.SQL: DEBUG in the db section of labs/starter/src/main/resources/application.yml. Account.transactions is already mapped; findAllWithTransactions() is yours to write. The steps below are the fallback.",
          steps: [
            {
              text: "Add Account entity (in the banking-app from Lab 2):",
              code:
`@Entity
@Table(name = "accounts")
public class Account {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String accountNo;
    private BigDecimal balance;

    @OneToMany(mappedBy = "account", fetch = FetchType.LAZY)
    private List<Transaction> transactions = new ArrayList<>();
    // getters/setters
}

@Entity
@Table(name = "transactions")
public class Transaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    private BigDecimal amount;
    private String status;
    // getters/setters
}`,
              lang: "java"
            },
            {
              text: "Add repositories and enable SQL logging in application.yml:",
              code:
`// AccountRepository.java
public interface AccountRepository extends JpaRepository<Account, Long> {}

// TransactionRepository.java
public interface TransactionRepository extends JpaRepository<Transaction, Long> {}`,
              lang: "java"
            },
            {
              text: "Add to application.yml:",
              code:
`spring:
  jpa:
    show-sql: true
    properties:
      hibernate:
        format_sql: true
logging:
  level:
    org.hibernate.SQL: DEBUG`,
              lang: "yaml"
            }
          ]
        },
        explore: [
          {
            text: "Write a service that loads all accounts and for each one accesses its transactions. Run it and count the SQL queries in the log.",
            predict: { ask: "You load 100 accounts with one repository call, then call getTransactions().size() on each. The relation is LAZY. Roughly how many SELECTs hit the database?", answer: "About 101: one for the accounts, then one per account when its lazy collection is first touched (a Page also adds a count query). Nothing in the Java code looks like a loop of queries, which is why it slips through review." },
            code:
`public List<AccountSummary> getSummaries() {
    return accountRepo.findAll(PageRequest.of(0, 100)).stream()
        .map(a -> new AccountSummary(
            a.getId(),
            a.getTransactions().size()
        ))
        .toList();
}`,
            lang: "java",
            note: "Call it from a method annotated @Transactional(readOnly = true). The page limits it to 100 accounts (the seed has 10 000). With 100 accounts: 1 query to load accounts + 100 queries to load each account's transactions = 101 queries, plus one count query for the Page. This is N+1. The number of queries grows with your data — invisible until scale."
          },
          {
            text: "Fix it with JOIN FETCH and compare the SQL log.",
            code:
`@Query("SELECT a FROM Account a LEFT JOIN FETCH a.transactions")
List<Account> findAllWithTransactions();`,
            lang: "java",
            note: "Now 1 query (on the full seed it loads all 10 000 accounts with their transactions, so expect it to be heavy and never do that in a real endpoint). Check the SQL log — you should see a single SELECT with a LEFT OUTER JOIN instead of 101 separate selects."
          },
          {
            text: "Understand fetch types. Change the @OneToMany annotation and observe how it changes query behaviour.",
            code:
`@OneToMany(mappedBy = "account", fetch = FetchType.LAZY)
private List<Transaction> transactions;
// LAZY = load only when accessed (default, causes N+1 in loops)
// EAGER = always load with parent (bad for large collections)
// Fix: use JOIN FETCH or @EntityGraph where you need the relation`,
            lang: "java"
          },
          {
            text: "Try @EntityGraph as a cleaner alternative to @Query JOIN FETCH. When would you choose one over the other?",
            code:
`@EntityGraph(attributePaths = {"transactions"})
List<Account> findAll();`,
            lang: "java",
            note: "@EntityGraph works with Spring Data method naming (no @Query needed). JOIN FETCH gives more control for complex conditions. Both generate a SQL JOIN — verify in the log."
          }
        ],
        hints: [
          { label: "Detecting N+1 in production", body: "In pg_stat_statements: look for a parameterised query (WHERE id = $1) with very high 'calls' count and low 'mean_exec_time'. A query called 10 000 times averaging 2ms = 20 seconds of DB time per minute. That signature — high calls, low per-call time, high total — is the N+1 fingerprint in production." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Postgres docs", name: "Planner Statistics", url: "https://www.postgresql.org/docs/current/planner-stats.html", desc: "How pg_stats works and how to increase statistics targets for better estimates." },
      { type: "HikariCP wiki", name: "About Pool Sizing", url: "https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing", desc: "The definitive guide. Read before touching maximum-pool-size in production." },
      { type: "Baeldung", name: "Spring Data JPA and N+1", url: "https://www.baeldung.com/spring-hibernate-n1-problem", desc: "Detailed walkthrough of N+1 causes and all fix strategies in Spring." },
      { type: "Tool", name: "pgMustard", url: "https://www.pgmustard.com/docs/explain", desc: "Visual EXPLAIN plan analyser — paste your output for instant readable breakdown." }
    ],
    qa: [
      { q: "How does the Postgres planner choose a plan, and what makes it choose badly?", a: "It estimates row counts from statistics collected by ANALYZE, then picks the cheapest plan by a cost model. Stale statistics after bulk loads, skewed values or correlated columns produce wrong estimates and bad join or scan choices. Remedies are ANALYZE, lower per-table autovacuum thresholds or extended statistics, at the cost of more maintenance work." },
      { q: "What do VACUUM and ANALYZE do?", a: "Under MVCC, updates and deletes leave dead row versions; VACUUM makes their space reusable and maintains the visibility map, ANALYZE refreshes planner statistics. Autovacuum does both, but long-running transactions stop cleanup and the table bloats. VACUUM FULL returns space to the OS but takes an exclusive lock." },
      { q: "A service reports 'Connection is not available'. How do you diagnose it?", a: "Check pool metrics (active, pending) and what the holders are doing in pg_stat_activity. Usual causes are slow queries, transactions that include remote calls, leaked connections, or a pool too small for real load. Raising the pool hides the cause and can push the database over; fix the hold time first." },
      { q: "How do you size a HikariCP pool?", a: "Start small: the wiki's heuristic is cores x 2 + effective spindles for the database server, then measure. Remember to multiply by the number of application instances and stay under max_connections. Too small means queueing in the app; too large means contention and memory use in the database." },
      { q: "What is N+1 and what are the fixes?", a: "One query loads N parents, then one more per parent loads a relation. Fix with JOIN FETCH or @EntityGraph, batch fetching, or a DTO projection. Join fetching a collection multiplies rows and breaks database-side pagination, so for paged lists batch fetching or a second query by ids is often better." },
      { q: "Is FetchType.EAGER a fix for N+1?", a: "No. EAGER loads the relation whether you need it or not, and for JPQL or derived queries Hibernate may still issue extra selects per row. Keep relations LAZY and choose the fetch plan per query; you pay with a little more code per use case." }
    ],
    checklist: [
      "Demonstrated stale statistics causing wrong row estimates (estimate vs actual differ by 10×+)",
      "Fixed bad estimates by running ANALYZE — confirmed plan changed",
      "Can explain what autovacuum does and why table bloat accumulates without it",
      "Used pg_stat_statements to find the top slow queries by total time",
      "Reproduced HikariCP pool exhaustion and observed the exact timeout error",
      "Applied the pool sizing formula — can explain why a small pool often outperforms a large one"
    ]
  },

  // ── WEEK 4 ──────────────────────────────────────────────────
  {
    id: "db-w4", num: "Week 4", module: "db",
    title: "Locking, Deadlocks & Isolation Levels",
    subtitle: "The most critical database week — financial transactions depend on getting this exactly right",
    hours: 13, tagClasses: ["tag-db","tag-time"], tagLabels: ["DB Internals","~13 hours"],
    ddia: { chapter: "Chapter 7 — Transactions (all of it)", note: "This is the most important DDIA chapter for your role. Weak isolation levels, dirty reads, non-repeatable reads, write skew. The banking examples in this lab directly parallel Kleppmann's examples. Read all of Chapter 7 this week." },
    objectives: [
      "Reproduce a non-repeatable read under Read Committed and confirm Repeatable Read prevents it",
      "Explain the five anomalies (dirty read, non-repeatable read, phantom, lost update, write skew) and which PostgreSQL level prevents each",
      "Reproduce a lost update with two sessions and fix it four ways: atomic UPDATE, SELECT FOR UPDATE, version column, SERIALIZABLE with retry on 40001",
      "Choose between blocking, retrying and optimistic strategies for a given contention level and justify the trade-off",
      "Reliably produce a deadlock, detect it with pg_locks and pg_stat_activity, and fix it with consistent lock ordering",
      "Build a job queue where two workers claim rows without blocking or double-processing using FOR UPDATE SKIP LOCKED"
    ],
    diagram: { type: "isolation", caption: "Isolation levels vs anomalies — what each level prevents", intro: "SQL defines four isolation levels that control what one transaction can see when other transactions are running concurrently. Getting this wrong in banking means reading a stale account balance, seeing a phantom row in a retry loop, or losing an update when two transactions modify the same record simultaneously. The table below maps each level to what it prevents — and the banking consequence of each choice." },
    viz: ["isolation-timeline"],
    story: `<p>Payday, 09:00. A customer has <strong>100</strong> in the account. Two requests arrive within a few milliseconds of each other: a card payment of 30 and a standing order of 50. Each request handler does the obvious thing: <code>SELECT balance</code>, subtract in Java, <code>UPDATE balance = :new</code>. Both read 100. One writes 70, the other writes 50. The final balance is <strong>50</strong>: 80 left the account but only 50 was recorded. No exception, no log line, no failed test, because each request on its own was correct.</p>
<p>A second request pair makes it worse. A customer holds two accounts and the rule is that their <span class="term" data-def="Write skew: two transactions each check a condition over rows, then each write a different row; both checks were true when made but the combination breaks the rule.">combined balance</span> must stay at or above zero. Both requests check the sum (200), both withdraw 150 from different accounts, both commit. Combined balance: -100. Different rows, so no row lock ever collided.</p>
<p>These bugs only appear under concurrency, they are not reproducible in a unit test, and they cost money. This week you learn exactly what the database promises when transactions overlap, and what you must add yourself.</p>`,
    intuition: {
      analogy: `Think of the database as a ledger book in a shared office. When you start a transaction you are handed a <strong>photocopy</strong> of the ledger to read from, while everyone else keeps writing in the original. <em>Read Committed</em> means you get a fresh photocopy before every question you ask. <em>Repeatable Read</em> means one photocopy for your whole transaction. Writes always go to the original, and a row someone else is currently writing is taped shut until they finish (a row lock).`,
      breaks: `The photocopy only protects what you <em>read</em>. If you decide something from your copy and then write to the original, the original may have moved on, and that is exactly a lost update. Two people editing different rows never touch the same tape, so write skew slips through. Also, Serializable is not "a bigger photocopy": PostgreSQL watches which transactions read what the others wrote and cancels one of them when the combination could not have happened one after another.`
    },
    terms: [
      { term: "snapshot (MVCC)", def: "PostgreSQL keeps several versions of a row (multi-version concurrency control). A snapshot is the set of versions that were committed at a given moment; a statement or transaction reads from one snapshot, so readers never block writers.", analogy: "A photocopy of the ledger." },
      { term: "isolation level", def: "A setting that says how much of the concurrency mess a transaction is protected from: Read Committed (new snapshot per statement), Repeatable Read (one snapshot per transaction), Serializable (as if transactions ran one at a time).", analogy: "How often you refresh your photocopy, and whether the office checks for conflicts." },
      { term: "anomaly", def: "A result that could not occur if transactions ran strictly one after another: dirty read, non-repeatable read, phantom, lost update, write skew." },
      { term: "row lock", def: "A lock on one row taken by UPDATE, DELETE or SELECT ... FOR UPDATE. Other writers of that row wait until the holder commits or rolls back; plain reads do not wait.", analogy: "Tape over the row in the original ledger." },
      { term: "lost update", def: "Two transactions read the same value, both compute a new value from it, and the second write silently overwrites the first. Caused by read-modify-write done in the application." },
      { term: "write skew", def: "Two transactions read overlapping data, then write different rows, each keeping a rule true on its own but breaking it together. Snapshot isolation (Repeatable Read) allows it; Serializable does not." },
      { term: "serialization failure (40001)", def: "SQLSTATE 40001: PostgreSQL cancelled your transaction because completing it would break the isolation level you asked for. Nothing is wrong with your SQL; the correct response is to retry the whole transaction." },
      { term: "optimistic vs pessimistic locking", def: "Pessimistic: take a lock first (SELECT ... FOR UPDATE) and make others wait. Optimistic: do not lock, check at write time that nothing changed (version column) and retry if it did." }
    ],
    ddiaFoundations: {
      chapter: "Chapter 7 — Transactions",
      ideas: [
        "ACID is a set of promises with different owners. Atomicity (all or nothing on failure) and durability are the database's job. Isolation (concurrent transactions behave as if serial) is configurable and usually weaker than the name suggests. Consistency (your business rules hold) is the application's duty: the database can only enforce rules you declare as constraints.",
        "Most databases default to a level weaker than serializable because stronger isolation costs throughput. Every level is defined by which race conditions it still allows, so the useful question is not 'which level is best' but 'which anomaly can my code hit at the level I run'.",
        "Snapshot isolation is built on keeping several versions of each row: each transaction reads a consistent snapshot while writers create new versions, so reads and writes do not block each other. PostgreSQL's Repeatable Read is this model, which is why it also hides phantom rows.",
        "A lost update is a read-modify-write cycle gone wrong. The remedies are: let the database do the arithmetic atomically, lock the row before reading, compare-and-set with a version, or use an isolation level that detects the conflict and aborts one party.",
        "Write skew and phantoms are a different failure: a decision is based on a premise (a sum, a count, 'someone is on call') that another transaction invalidates by writing different rows. Row locks on the rows you wrote do not help, so you need serializable isolation or you must lock the rows you only read.",
        "There are three ways to get real serializability: literally run transactions one at a time, two-phase locking (readers and writers block each other), or serializable snapshot isolation (optimistic, detects dangerous read/write dependencies at commit). PostgreSQL uses the third, which is why serializable transactions can fail and must be retried."
      ],
      read: "Weak Isolation Levels, Preventing Lost Updates, Write Skew and Phantoms, Serializability"
    },
    setup: {
      desc: "Uses the Week 1 database. Open two terminals, one psql session in each. No lab kit? Use docker exec -it pg-lab psql -U postgres in each terminal.",
      steps: [
        { text: "Start the database:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "In each terminal:", code: "./labs/lab.sh psql", lang: "bash" }
      ]
    },
    labs: [
      {
        num: 1, title: "Demonstrate isolation level anomalies",
        goal: "Open two separate psql sessions (or two DBeaver tabs, each with their own connection). Follow the steps precisely — the ordering between sessions matters.",
        setup: {
          desc: "Make sure account id=1 has a known balance.",
          steps: [{
            code: "UPDATE accounts SET balance = 50000.00 WHERE id = 1;\nCOMMIT;",
            lang: "sql"
          }]
        },
        explore: [
          {
            text: "Session A — start a transaction and read the balance. Do NOT commit yet.",
            code:
`-- Session A
BEGIN;
SELECT balance FROM accounts WHERE id = 1;
-- Note the value: 50000.00`,
            lang: "sql"
          },
          {
            text: "Session B — update and commit while Session A's transaction is still open.",
            code:
`-- Session B
UPDATE accounts SET balance = 99999.99 WHERE id = 1;
COMMIT;`,
            lang: "sql"
          },
          {
            text: "Session A — read the same row again without closing the transaction. What value do you see?",
            predict: { ask: "Session A is at READ COMMITTED and Session B has committed 99999.99. Which value does A's second SELECT return, 50000.00 or 99999.99?", answer: "99999.99. Under READ COMMITTED every statement gets a fresh snapshot, so it sees everything committed before that statement began." },
            code:
`-- Session A (still in the same BEGIN block)
SELECT balance FROM accounts WHERE id = 1;
ROLLBACK;`,
            lang: "sql",
            note: "Under READ COMMITTED (Postgres default): you see 99999.99 — the value changed within your transaction. This is a non-repeatable read. It's a risk in multi-step banking operations."
          },
          {
            text: "Repeat the experiment with REPEATABLE READ isolation. Start Session A with this instead:",
            predict: { ask: "Same experiment, but Session A now uses REPEATABLE READ. What does A's second SELECT return, and what would happen if A tried to UPDATE that row afterwards?", answer: "A still sees 50000.00 because its snapshot was fixed at its first query. An UPDATE of that row would fail with 40001 (could not serialize access due to concurrent update), because the row changed after A's snapshot." },
            code:
`-- Session A with higher isolation
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;
-- (Run Session B's UPDATE and COMMIT again)
SELECT balance FROM accounts WHERE id = 1;
ROLLBACK;`,
            lang: "sql",
            note: "Under REPEATABLE READ: the second read still returns 50000.00. Your transaction sees a consistent snapshot from when it started. This is correct behaviour for a multi-step balance check."
          },
          {
            text: "Research: what is a phantom read? Write a scenario using the transactions table where a phantom read could occur. Which isolation level prevents it?"
          }
        ],
        hints: [
          { label: "When to use REPEATABLE READ in practice", body: "Most HTTP request handlers are a single short transaction that reads data once — READ COMMITTED is fine. Use REPEATABLE READ explicitly when: (1) you read a value, do calculations, then write based on the result in one transaction, (2) you need to produce a consistent report across multiple queries. For critical financial operations: set the isolation level explicitly per transaction rather than changing the server default." }
        ],
        solution: null
      },
      {
        num: 2, title: "Reproduce, detect, and fix a deadlock",
        goal: "The most important lab in the database module. Deadlocks in banking payment flows are real and they happen in production. Follow these steps precisely — timing between sessions matters.",
        setup: {
          desc: "Give both accounts a known balance.",
          steps: [{
            code: "UPDATE accounts SET balance = 10000.00 WHERE id IN (1, 2);\nCOMMIT;",
            lang: "sql"
          }]
        },
        explore: [
          {
            text: "Session A — start a transfer from account 1 to account 2. Lock row 1, then PAUSE before locking row 2.",
            code:
`-- Session A
BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
-- STOP HERE. Switch to Session B before continuing.`,
            lang: "sql"
          },
          {
            text: "Session B — start a competing transfer in the opposite direction. Lock row 2, then try to lock row 1.",
            predict: { ask: "Session A already holds the lock on row 1. What does Session B's second UPDATE (on row 1) do?", answer: "It waits. B does not fail and does not see A's uncommitted change; it just blocks until A commits or rolls back. Nothing is wrong yet, because this is a plain wait, not a cycle." },
            code:
`-- Session B
BEGIN;
UPDATE accounts SET balance = balance - 300 WHERE id = 2;
UPDATE accounts SET balance = balance + 300 WHERE id = 1;
-- This UPDATE hangs — it's waiting for Session A's lock on row 1.`,
            lang: "sql"
          },
          {
            text: "Session A — now try to lock row 2. This creates the circular wait.",
            predict: { ask: "A holds row 1 and waits for row 2; B holds row 2 and waits for row 1. How long do both sessions hang, and what ends it?", answer: "Not forever. PostgreSQL checks for a cycle after deadlock_timeout (1 second by default), picks one transaction as the victim and aborts it with SQLSTATE 40P01. The other proceeds." },
            code:
`-- Session A (return here after Session B is waiting)
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
-- Postgres detects the circular wait and kills one transaction.`,
            lang: "sql",
            note: "One session receives ERROR: deadlock detected. Look at the full error message — it shows which transactions were involved and which locks they held."
          },
          {
            text: "While a deadlock is pending (during step 3 before Postgres resolves it), inspect the lock state in a third session.",
            code:
`-- Session C (separate connection)
SELECT pid, wait_event_type, wait_event, state, left(query, 60) AS query
FROM pg_stat_activity
WHERE state != 'idle';

SELECT locktype, relation::regclass, mode, granted, pid
FROM pg_locks
WHERE NOT granted;`,
            lang: "sql"
          },
          {
            text: "Design the fix: implement consistent lock ordering. Rewrite the transfer so both sessions always lock the lower account_id first. Verify no deadlock occurs.",
            code:
`-- Fixed transfer — always lock lower id first
BEGIN;
SELECT id, balance
FROM accounts
WHERE id IN (1, 2)
ORDER BY id         -- consistent ordering prevents circular wait
FOR UPDATE;

UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;`,
            lang: "sql",
            note: "Run two competing transfers concurrently. With consistent ordering, Session B waits for Session A rather than forming a cycle. No deadlock."
          }
        ],
        hints: [
          { label: "Handling deadlocks in Spring Boot", body: "Postgres throws error code 40P01 (deadlock_detected). Spring translates this to CannotAcquireLockException. You can add retry logic with @Retryable(value = CannotAcquireLockException.class, maxAttempts = 3). But the better fix is consistent lock ordering — then deadlocks never happen in the first place. Retry logic is a safety net, not a substitute for correct locking." }
        ],
        solution: null
      },
      {
        num: 3, title: "Lost update: four fixes",
        goal: "Reproduce a lost update with two psql sessions, then fix it four ways (atomic UPDATE, SELECT FOR UPDATE, version column, SERIALIZABLE with retry) and compare how each behaves under contention.",
        setup: {
          desc: "Uses the accounts table from Week 1. Add a version column and set account 1 to a known state. Re-run the reset statement before every fix.",
          steps: [
            { text: "Add the version column once:", code: "ALTER TABLE accounts\n  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;", lang: "sql" },
            { text: "Reset before each experiment:", code: "UPDATE accounts SET balance = 100, version = 1 WHERE id = 1;", lang: "sql" }
          ]
        },
        explore: [
          {
            text: "Reproduce the bug. Both sessions run at the default READ COMMITTED and read the balance first. Session A:",
            code:
`-- Session A
BEGIN;
SELECT balance FROM accounts WHERE id = 1;`,
            lang: "sql",
            note: "A sees 100 and will withdraw 30 (application computes 100 - 30 = 70)."
          },
          {
            text: "Session B reads the same row, then both write the value they computed. Run B's SELECT first, then A's UPDATE and COMMIT, then B's UPDATE and COMMIT.",
            predict: { ask: "A withdraws 30 and B withdraws 50 from a balance of 100. What is the final balance?", answer: "50, not 20. Both read 100 and wrote an absolute value. B's write replaced A's without any error, so A's withdrawal is lost. This is a lost update." },
            code:
`-- Session B
BEGIN;
SELECT balance FROM accounts WHERE id = 1;

-- Session A
UPDATE accounts SET balance = 70 WHERE id = 1;
COMMIT;

-- Session B
UPDATE accounts SET balance = 50 WHERE id = 1;
COMMIT;

SELECT balance FROM accounts WHERE id = 1;`,
            lang: "sql",
            note: "The root cause is read-modify-write in the application: the value 50 was computed from a read that was already stale when it was written."
          },
          {
            text: "Fix 1, atomic UPDATE. Reset, then let the database do the arithmetic. A updates but does not commit; B runs the same kind of statement and blocks.",
            predict: { ask: "A has an uncommitted UPDATE ... balance = balance - 30. B now runs balance = balance - 50 on the same row. What happens to B, and what is the final balance after A commits?", answer: "B blocks on A's row lock. When A commits, B re-evaluates its WHERE clause against the new committed row (70), subtracts 50 and ends with 20. No stale value is ever held by the application." },
            code:
`-- Session A
BEGIN;
UPDATE accounts SET balance = balance - 30
WHERE id = 1 AND balance >= 30;

-- Session B (blocks)
BEGIN;
UPDATE accounts SET balance = balance - 50
WHERE id = 1 AND balance >= 50;

-- Session A
COMMIT;

-- Session B (now completes)
COMMIT;
SELECT balance FROM accounts WHERE id = 1;`,
            lang: "sql",
            note: "Final balance 20. UPDATE 0 would mean insufficient funds. Cheapest fix, but it only works when the new value is a function of the old one that SQL can express."
          },
          {
            text: "Fix 2, pessimistic lock. Reset. Both sessions lock the row before reading it. B waits at its SELECT, not at its UPDATE.",
            predict: { ask: "B's SELECT ... FOR UPDATE was blocked while A held the lock. Which balance does B receive once A commits: 100 or 70?", answer: "70. After waiting, B gets the latest committed version of the row, not the old one, so its computation starts from the truth." },
            code:
`-- Session A
BEGIN;
SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;

-- Session B (blocks)
BEGIN;
SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;

-- Session A
UPDATE accounts SET balance = 70 WHERE id = 1;
COMMIT;

-- Session B (returns 70)
UPDATE accounts SET balance = 20 WHERE id = 1;
COMMIT;`,
            lang: "sql",
            note: "Works for any computation, even ones SQL cannot express. Cost: other writers queue behind the lock for the whole transaction, so keep it short and lock rows in a consistent order (Lab 2)."
          },
          {
            text: "Fix 3, optimistic version check. Reset. Nobody locks; the UPDATE only succeeds if the version is still the one you read. Read the row in both sessions first.",
            code:
`-- Session A and Session B
BEGIN;
SELECT balance, version FROM accounts WHERE id = 1;

-- Session A
UPDATE accounts SET balance = 70, version = version + 1
WHERE id = 1 AND version = 1;
COMMIT;

-- Session B
UPDATE accounts SET balance = 50, version = version + 1
WHERE id = 1 AND version = 1;`,
            lang: "sql",
            note: "B's UPDATE reports UPDATE 0: the version is now 2. The application must treat 0 rows as a conflict, ROLLBACK, re-read and retry. This is what JPA @Version does for you. No lock is held while the user 'thinks', but under heavy contention many attempts fail and retry."
          },
          {
            text: "Fix 4, SERIALIZABLE with retry. Reset, then repeat the original buggy read-modify-write, but start both transactions at SERIALIZABLE.",
            predict: { ask: "Same code as the buggy version, but both sessions use ISOLATION LEVEL SERIALIZABLE. What happens to B's UPDATE?", answer: "B fails with ERROR 40001: could not serialize access due to concurrent update. The database refuses to let B overwrite a row that changed after its snapshot; the application must roll back and run the whole transaction again." },
            code:
`-- Session A and Session B
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT balance FROM accounts WHERE id = 1;

-- Session A
UPDATE accounts SET balance = 70 WHERE id = 1;
COMMIT;

-- Session B
UPDATE accounts SET balance = 50 WHERE id = 1;
ROLLBACK;

-- Session B retries the whole transaction
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT balance FROM accounts WHERE id = 1;
UPDATE accounts SET balance = 20 WHERE id = 1;
COMMIT;`,
            lang: "sql",
            note: "REPEATABLE READ gives the same error for this pattern. SERIALIZABLE additionally stops write skew, but only if every code path that can fail with 40001 retries."
          },
          {
            text: "Compare the four fixes and decide. Open the isolation-timeline simulation above, choose Lost update, and try each fix at each level. Write down for each: where does a session wait, where does it fail, and what must the application do?",
            note: "Atomic UPDATE: no wait beyond the row lock, no retry, limited to simple arithmetic. FOR UPDATE: waits (blocking), no retry, risk of deadlock and long lock hold. Version column: no wait, retry on conflict, best when conflicts are rare. SERIALIZABLE: no wait for reads, retry on 40001, the only option that also covers write skew."
          }
        ],
        hints: [
          { label: "Which fix when?", body: "Start with the simplest that fits: if the change is arithmetic or a state transition, write it as one UPDATE with a WHERE guard (UPDATE ... SET status = 'PAID' WHERE id = :id AND status = 'PENDING'). If you must read, decide in application code and write back, lock with FOR UPDATE when conflicts are frequent and transactions are short, use a version column when conflicts are rare or the 'think time' is long (user edits a form). Use SERIALIZABLE when the invariant spans several rows and you can afford a retry loop." },
          { label: "Retrying in Spring Boot", body: "The retry must wrap the whole transaction, not a statement inside it, so put the retry (for example @Retryable) on a method that is outside the @Transactional boundary and make the transactional method safe to run again. A 40001 is translated to a subtype of ConcurrencyFailureException; JPA @Version conflicts surface as ObjectOptimisticLockingFailureException. Cap the attempts and add a small random back-off." }
        ],
        solution: null
      },
      {
        num: 4, title: "A job queue with FOR UPDATE SKIP LOCKED",
        goal: "Let two workers claim rows from the same table at the same time without waiting for each other and without processing the same row twice. This is the core of outbox pollers and database-backed job queues.",
        setup: {
          desc: "Create a small jobs table with ten pending rows. Re-run the reset before experiments where noted.",
          steps: [
            { text: "Create and seed the table:", code:
`CREATE TABLE IF NOT EXISTS jobs (
  id         SERIAL PRIMARY KEY,
  payload    TEXT NOT NULL,
  status     VARCHAR(20) NOT NULL DEFAULT 'NEW',
  worker     TEXT,
  claimed_at TIMESTAMPTZ
);

INSERT INTO jobs (payload)
SELECT 'job-' || g FROM generate_series(1, 10) g;`, lang: "sql" },
            { text: "Reset:", code: "UPDATE jobs SET status = 'NEW', worker = NULL, claimed_at = NULL;", lang: "sql" }
          ]
        },
        explore: [
          {
            text: "Start with the naive approach. Worker A claims two rows with a plain FOR UPDATE and keeps the transaction open. Then worker B runs the same query.",
            predict: { ask: "Worker A holds locks on jobs 1 and 2 in an open transaction. Worker B runs the same SELECT ... LIMIT 2 FOR UPDATE. Does B get jobs 3 and 4, an empty result, or does it wait?", answer: "It waits. B scans in id order, reaches job 1, which A has locked, and blocks until A commits or rolls back. The workers are effectively serialised, and once A releases, B could even pick the same jobs if A did not mark them as taken." },
            code:
`-- Worker A
BEGIN;
SELECT id, payload FROM jobs
WHERE status = 'NEW' ORDER BY id LIMIT 2
FOR UPDATE;

-- Worker B (hangs)
BEGIN;
SELECT id, payload FROM jobs
WHERE status = 'NEW' ORDER BY id LIMIT 2
FOR UPDATE;`,
            lang: "sql",
            note: "Check pg_stat_activity: B shows wait_event_type = Lock. Now ROLLBACK in A, let B return, then ROLLBACK in B."
          },
          {
            text: "Add SKIP LOCKED. Repeat the experiment: A claims two rows and stays open, B asks for two rows.",
            predict: { ask: "Same two workers, but the query ends with FOR UPDATE SKIP LOCKED. What does B return, and how long does it take?", answer: "Jobs 3 and 4, immediately. SKIP LOCKED makes the scan silently pass over rows another transaction has locked instead of waiting for them." },
            code:
`-- Worker A
BEGIN;
SELECT id, payload FROM jobs
WHERE status = 'NEW' ORDER BY id LIMIT 2
FOR UPDATE SKIP LOCKED;

-- Worker B (returns at once)
BEGIN;
SELECT id, payload FROM jobs
WHERE status = 'NEW' ORDER BY id LIMIT 2
FOR UPDATE SKIP LOCKED;`,
            lang: "sql",
            note: "Disjoint batches, no blocking. Roll both sessions back before the next step."
          },
          {
            text: "Claim and mark in one statement so the claim is durable. Run this in both sessions, one after the other (each runs in autocommit mode).",
            code:
`UPDATE jobs SET status = 'RUNNING',
  worker = 'worker-A', claimed_at = now()
WHERE id IN (
  SELECT id FROM jobs
  WHERE status = 'NEW' ORDER BY id LIMIT 3
  FOR UPDATE SKIP LOCKED
)
RETURNING id, payload;`,
            lang: "sql",
            note: "Change worker-A to worker-B in the second session. The RETURNING rows never overlap. The lock only lives for the statement; the status column is what protects the row afterwards."
          },
          {
            text: "Verify that no job went to two workers, then see what a crashed worker leaves behind: a job stuck in RUNNING.",
            code:
`SELECT worker, count(*), array_agg(id ORDER BY id)
FROM jobs WHERE status = 'RUNNING'
GROUP BY worker;`,
            lang: "sql",
            note: "Each id appears under exactly one worker. If worker-A died now, its three jobs would stay RUNNING forever; the next step fixes that."
          },
          {
            text: "Add a reaper that returns stale claims to the queue. In production the timeout is minutes; here we wait two seconds.",
            code:
`SELECT pg_sleep(2);

UPDATE jobs SET status = 'NEW', worker = NULL
WHERE status = 'RUNNING'
  AND claimed_at < now() - interval '1 second'
RETURNING id;`,
            lang: "sql",
            note: "This gives at-least-once processing: a slow (not dead) worker may finish a job that was already re-queued, so handlers must be idempotent."
          }
        ],
        hints: [
          { label: "Where this pattern is used", body: "Outbox pollers (read unsent events and publish them), email/notification queues, scheduled-job runners, and batch partitioning by several workers. It avoids a separate broker when volume is modest and you want the claim to be atomic with other database work." },
          { label: "Limits of SKIP LOCKED", body: "PostgreSQL documents SKIP LOCKED as giving an inconsistent view of the table: fine for queue-like tables, wrong for general queries. Strict ordering across workers is not guaranteed, and a hot queue table needs an index on (status, id) plus regular vacuum because of constant updates. If you need throughput far beyond what one table can give or fan-out to many consumers, use a real broker (Kafka, RabbitMQ). NOWAIT is the sibling option that errors instead of waiting." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Postgres docs", name: "Transaction Isolation", url: "https://www.postgresql.org/docs/current/transaction-iso.html", desc: "All four levels with Postgres-specific behaviour. Note: Read Uncommitted behaves as Read Committed in Postgres." },
      { type: "Postgres docs", name: "Explicit Locking", url: "https://www.postgresql.org/docs/current/explicit-locking.html", desc: "SELECT FOR UPDATE, FOR SHARE, NOWAIT, SKIP LOCKED. SKIP LOCKED is the key pattern for banking job queues." },
      { type: "Postgres docs", name: "MVCC Introduction", url: "https://www.postgresql.org/docs/current/mvcc-intro.html", desc: "Why readers do not block writers: several row versions and snapshots." },
      { type: "Postgres wiki", name: "Serializable Snapshot Isolation (SSI)", url: "https://wiki.postgresql.org/wiki/SSI", desc: "How PostgreSQL implements Serializable and why you must retry on 40001." },
      { type: "MySQL docs", name: "InnoDB Locking", url: "https://dev.mysql.com/doc/refman/8.0/en/innodb-locking.html", desc: "Record, gap and next-key locks; read this to see how InnoDB's Repeatable Read differs from PostgreSQL's." },
      { type: "DDIA", name: "Chapter 7 — Transactions", url: null, desc: "Write skew and serialization anomalies. The doctors-on-call example parallels banking balance checks directly." }
    ],
    qa: [
      { q: "PostgreSQL defaults to Read Committed and MySQL InnoDB to Repeatable Read. What actually differs?", a: `<p>PostgreSQL Read Committed takes a new snapshot per statement. InnoDB Repeatable Read keeps one snapshot for plain (consistent) reads, but locking reads and writes (UPDATE, DELETE, SELECT ... FOR UPDATE) operate on the latest committed data and take next-key locks (a record lock plus a gap lock) that block inserts into the scanned range. So InnoDB uses locks to stop phantoms for locking reads, at the price of more blocking and gap-lock deadlocks, and an UPDATE after a concurrent commit simply proceeds on the new row. PostgreSQL's Repeatable Read is pure snapshot isolation and instead raises 40001 when you try to update a row that changed after your snapshot. Same name, different guarantees: never port isolation assumptions between engines.</p>` },
      { q: "Name the five anomalies and say which PostgreSQL level prevents each.", a: `<p>Dirty read (seeing uncommitted data): never possible in PostgreSQL, since Read Uncommitted behaves as Read Committed. Non-repeatable read and phantom: possible at Read Committed, prevented at Repeatable Read (PostgreSQL's snapshot is stricter than the SQL standard) and Serializable. Lost update: possible at Read Committed unless you use an atomic update, lock or version; at Repeatable Read and Serializable the second writer gets 40001. Write skew: allowed at Repeatable Read, prevented only by Serializable (or by locking the rows you read).</p>` },
      { q: "A balance update loses a concurrent withdrawal. Give four fixes and their trade-offs.", a: `<p>(1) Atomic UPDATE (<code>SET balance = balance - x WHERE ... AND balance >= x</code>): simplest, no retry, but limited to what one statement can express. (2) <code>SELECT ... FOR UPDATE</code>: pessimistic, works for any logic, but writers queue and long transactions invite deadlocks. (3) Version column: optimistic, no lock during think time, but conflicts cost a retry, so it suits low contention. (4) Repeatable Read or Serializable with retry on 40001: the database detects the conflict, you pay with a retry loop, and Serializable also covers write skew.</p>` },
      { q: "Why does a unique index prevent duplicate rows from two concurrent INSERTs even at Read Committed?", a: `<p>Uniqueness is checked against the index, not against your snapshot. When the second inserter finds an entry from a transaction that has not finished, it waits for that transaction: if it commits, the second insert fails with a unique violation (23505); if it rolls back, the second insert proceeds. This holds at every isolation level, which is why 'SELECT to check, then INSERT' is racy but a UNIQUE constraint is not. Use <code>INSERT ... ON CONFLICT DO NOTHING</code> when a duplicate is an expected outcome.</p>` },
      { q: "How do you avoid deadlocks, and what does PostgreSQL do when one happens?", a: `<p>A deadlock needs a cycle of waits, so remove the cycle: always acquire locks in the same order (for example <code>SELECT ... WHERE id IN (...) ORDER BY id FOR UPDATE</code> before updating), keep transactions short, and lock everything you need up front. PostgreSQL detects a cycle after <code>deadlock_timeout</code> (1 second by default), aborts one transaction with 40P01 and lets the other continue. Retry on 40P01 is a safety net, not a design.</p>` },
      { q: "What is SELECT ... FOR UPDATE SKIP LOCKED for, and what does it give up?", a: `<p>It lets several workers take disjoint batches from a queue-like table without waiting on each other: rows locked by another transaction are skipped instead of blocking. It is the basis of outbox pollers and DB-backed job queues. What you give up: a consistent view of the table (workers may see different subsets, so ordering across workers is not strict), and you need a status column plus a reaper for crashed workers, so delivery is at-least-once and handlers must be idempotent.</p>` },
      { q: "Optimistic versus pessimistic locking: how do you choose?", a: `<p>Pessimistic locking (FOR UPDATE) blocks competing writers, so it is predictable when conflicts are frequent and transactions are short, but it holds locks and can deadlock. Optimistic locking (version column or @Version) holds nothing while the user or service works and detects conflicts at write time, so it scales when conflicts are rare and the work between read and write is long, but each conflict is wasted work plus a retry. A high conflict rate turns optimistic into a retry storm; a long lock hold turns pessimistic into a queue.</p>` },
      { q: "Explain write skew with a banking example and how to prevent it.", a: `<p>Two accounts of one customer must keep a combined balance of at least zero. Two transactions each read the sum (200) and each withdraw 150 from a different account. They write different rows, so no row lock conflicts, and under snapshot isolation both commit: the sum is -100. Prevent it with Serializable (PostgreSQL aborts one with 40001), by locking the rows you only read (<code>SELECT ... FOR UPDATE</code> on both accounts), or by turning the rule into something the database enforces (a constraint or a single summary row that both transactions update).</p>` },
      { q: "A Spring service catches 40001 and retries the failing SQL statement. Why is that wrong?", a: `<p>After a serialization failure the whole transaction is aborted and every earlier read in it is invalid, because the decisions were based on a snapshot that conflicted. The only correct response is to roll back and re-run the entire transaction from the start, re-reading its inputs. In Spring that means the retry sits outside the @Transactional method boundary, the method is safe to re-execute (no non-transactional side effects before commit), and attempts are capped with a short randomised back-off.</p>` }
    ],
    checklist: [
      "Demonstrated a non-repeatable read at READ COMMITTED and its absence at REPEATABLE READ with two live sessions",
      "Can name the five anomalies and which PostgreSQL isolation level prevents each (including that dirty reads never occur)",
      "Reproduced a lost update and fixed it with an atomic UPDATE, FOR UPDATE, a version column and SERIALIZABLE with retry",
      "Can compare the four fixes by where they wait, where they fail and what the application must do",
      "Reliably reproduced a deadlock, inspected it in pg_locks and fixed it with consistent lock ordering",
      "Ran two workers on FOR UPDATE SKIP LOCKED and verified no job was claimed twice",
      "Can explain write skew and why only Serializable (or locking the rows you read) prevents it"
    ]
  }

  ] // end db.weeks
}
