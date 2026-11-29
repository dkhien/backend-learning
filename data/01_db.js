export default {
  id: "db",
  title: "Database Internals",
  color: "#1a5fb4",
  tagClass: "tag-db",
  icon: "🗄",
  desc: "The platform/backend team's most common fire drill — slow queries, deadlocks, schema issues. Weeks 1–4 build the depth to diagnose and fix these confidently.",
  weeks: [
    {
      id: "db-w1",
      num: "Week 1",
      module: "db",
      title: "B-tree Indexes & EXPLAIN ANALYZE",
      subtitle: "How Postgres finds rows, and how to prove it",
      hours: 11,
      tagClasses: ["tag-db", "tag-time"],
      tagLabels: ["DB Internals", "~11 hours"],
      ddia: {
        chapter: "Chapter 3 — Storage and Retrieval",
        note: "Read the B-Tree section first; it explains everything you measure this week."
      },
      objectives: [
        "Explain how a B-tree finds rows in O(log n)",
        "Read EXPLAIN ANALYZE: cost, time, rows, loops",
        "Measure a 100x speedup with the right index",
        "Spot five patterns that silently skip an index"
      ],
      diagram: {
        type: "btree",
        caption: "B-tree traversal vs sequential scan — the core mental model",
        intro: "When Postgres evaluates a WHERE clause on an indexed column, it doesn't scan every row — it traverses a B-tree. The tree structure narrows the search at each level, reaching the target row in 3–4 page reads regardless of table size. Below is the structure you will see reflected in EXPLAIN ANALYZE output this week. Compare the read count for an index scan vs a sequential scan on a 500 000-row table."
      },
      setup: {
        desc: "Start the seeded lab database. You reuse it for all four DB weeks.",
        steps: [
          {
            text: "Start Postgres and wait until it is seeded:",
            code: "./labs/lab.sh up db",
            lang: "bash"
          },
          {
            text: "Open a SQL shell:",
            code: "./labs/lab.sh psql",
            lang: "bash"
          },
          {
            text: "Check the data:",
            code: "SELECT COUNT(*) FROM transactions;",
            lang: "sql"
          },
          {
            text: "Fallback without the lab kit. Start a Postgres container:",
            code: "docker run --name pg-lab -e POSTGRES_PASSWORD=lab -p 5432:5432 -d postgres:16",
            lang: "bash"
          },
          {
            text: "Then create the schema and seed 500 000 rows (takes ~20 seconds):",
            code: `CREATE TABLE accounts (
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
       NOW()-random()*1000 * INTERVAL '1 day'
FROM generate_series(1,10000) g;

INSERT INTO transactions
  (account_id,txn_type,amount,status,created_at,reference_no,branch_id)
SELECT (random()*9999+1)::INT,
       (ARRAY['DEBIT','CREDIT','TRANSFER'])[floor(random()*3+1)],
       (random()*5000+1)::NUMERIC(15,2),
       (ARRAY['COMPLETED','COMPLETED','COMPLETED','PENDING','FAILED'])
         [floor(random()*5+1)],
       NOW()-random()*365 * INTERVAL '1 day',
       'REF'||(random()*1000000)::BIGINT::TEXT,
       (random()*50+1)::INT
FROM generate_series(1,500000);

SELECT COUNT(*) FROM transactions;`,
            lang: "sql"
          }
        ]
      },
      story: "Month end: the statement screen takes 8 seconds. The table grew from 5,000 to 50 million rows, and one account's query still reads every row. One missing index makes the service look down.",
      intuition: {
        analogy: "An index is the index at the back of a book: look the word up, jump straight to the pages.",
        breaks: "Every write must update every index. And if a word is on most pages, reading the whole book is faster."
      },
      labs: [
        {
          num: 1,
          title: "Observe a sequential scan",
          goal: "Run three queries with no index and record your baseline times.",
          explore: [
            {
              text: "Run this query. Record execution time, node type and 'Rows Removed by Filter'.",
              predict: {
                ask: "500,000 rows, ~50 per account, no index. How many rows does WHERE account_id = 42 read?",
                answer: "All 500,000. No index means a sequential scan that reads everything and discards almost all of it."
              },
              code: `EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE account_id = 42;`,
              lang: "sql",
              note: "Write down the Execution Time. It is your baseline for Lab 2."
            },
            {
              text: "Run the multi-condition query. Which node type did the planner choose for each condition?",
              code: `EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE status = 'PENDING'
  AND created_at > NOW() - INTERVAL '30 days';`,
              lang: "sql"
            },
            {
              text: "Run the join query. Which node takes most of the time?",
              code: `EXPLAIN ANALYZE
SELECT t.id, t.amount, a.account_no
FROM transactions t
JOIN accounts a ON t.account_id = a.id
WHERE t.amount > 4000;`,
              lang: "sql"
            },
            {
              text: "Look at 'Rows Removed by Filter: 499 951' on query 1. Why is that expensive?"
            }
          ],
          hints: [
            {
              label: "How to read EXPLAIN ANALYZE output",
              body: "Each node shows (cost=...) the planner's estimate, and (actual time=... rows=... loops=...) what really happened. 'Rows Removed by Filter' is wasted work. 'Execution Time' at the bottom is the total."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Add indexes and measure the speedup",
          goal: "Index the three queries, re-run them, and explain each plan change.",
          explore: [
            {
              text: "Create an index on account_id, then re-run query 1 from Lab 1.",
              code: `CREATE INDEX idx_txn_account ON transactions(account_id);

EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE account_id = 42;`,
              lang: "sql",
              note: "Which node replaced Seq Scan? Compute the speedup ratio."
            },
            {
              text: "Create the composite index, re-run query 2, then reverse the column order and compare.",
              code: `CREATE INDEX idx_txn_status_date ON transactions(status, created_at);

EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE status = 'PENDING'
  AND created_at > NOW() - INTERVAL '30 days';

-- Now try the reverse order:
DROP INDEX idx_txn_status_date;
CREATE INDEX idx_txn_date_status ON transactions(created_at, status);

EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE status = 'PENDING'
  AND created_at > NOW() - INTERVAL '30 days';`,
              lang: "sql",
              note: "Which order wins for this query, and why?"
            },
            {
              text: "Index 'amount' and re-run query 3. Does the planner use it? Check the index size.",
              code: `CREATE INDEX idx_txn_amount ON transactions(amount);

EXPLAIN ANALYZE
SELECT t.id, t.amount, a.account_no
FROM transactions t
JOIN accounts a ON t.account_id = a.id
WHERE t.amount > 4000;

SELECT pg_size_pretty(pg_relation_size('idx_txn_amount'));`,
              lang: "sql",
              note: "A Seq Scan may be correct here. What fraction of rows does amount > 4000 match?"
            }
          ],
          hints: [
            {
              label: "When the planner correctly ignores a valid index",
              body: "About 20% of rows match (~100,000). Index lookups then mean 100,000 random page reads, slower than one sequential pass. Test with SET enable_seqscan = off, experiments only."
            },
            {
              label: "Composite index column order rule",
              body: "An index on (status, created_at) sorts by status first, then date. A query on created_at alone cannot use it. Put the equality column first, the range column second."
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "Five index traps",
          goal: "For each trap: confirm the index is skipped, then write down why.",
          explore: [
            {
              text: "Trap 1: wrap the column in DATE() and confirm the index is skipped. Then fix it.",
              code: `-- Does this use the index on created_at?
EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE DATE(created_at) = '2025-01-15';

-- Fix: use a range instead
EXPLAIN ANALYZE
SELECT * FROM transactions
WHERE created_at >= '2025-01-15'
  AND created_at < '2025-01-16';`,
              lang: "sql",
              note: "The index stores raw timestamps, not DATE(...). Rewrite the condition on the bare column."
            },
            {
              text: "Trap 2: reference_no is VARCHAR. Run both versions and compare the plans.",
              predict: {
                ask: "reference_no is a VARCHAR index. What does WHERE reference_no = 12345 do?",
                answer: "Postgres errors: operator does not exist. MySQL would cast silently and skip the index. Bind the column's own type."
              },
              code: `CREATE INDEX idx_ref ON transactions(reference_no);

-- Integer literal — will this use the index?
EXPLAIN ANALYZE
SELECT * FROM transactions WHERE reference_no = 12345;

-- String literal — what changes?
EXPLAIN ANALYZE
SELECT * FROM transactions WHERE reference_no = '12345';`,
              lang: "sql"
            },
            {
              text: "Trap 3: run both LIKE patterns. Explain why only one uses the index.",
              code: `-- Prefix match — index can be used
EXPLAIN ANALYZE
SELECT * FROM transactions WHERE reference_no LIKE 'REF%';

-- Suffix match — cannot use the index
EXPLAIN ANALYZE
SELECT * FROM transactions WHERE reference_no LIKE '%12345';`,
              lang: "sql",
              note: "B-trees sort left to right, so only a prefix works. Non-C collation needs varchar_pattern_ops."
            },
            {
              text: "Trap 4: insert a skewed batch and note the wrong row estimate. Then run ANALYZE.",
              code: `-- Insert 50 000 rows all with account_id = 1
INSERT INTO transactions (account_id, txn_type, amount, status, created_at, branch_id)
SELECT 1, 'CREDIT', 99.99, 'COMPLETED', NOW(), 1
FROM generate_series(1, 50000);

-- Check estimate BEFORE updating statistics
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;

-- Fix: update statistics
ANALYZE transactions;

-- Check estimate AFTER
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;`,
              lang: "sql",
              note: "Stale estimates cause bad plans after big data loads."
            }
          ],
          hints: [
            {
              label: "Fixing the DATE() trap in JPA",
              body: "JPA often generates DATE(created_at) = :date. Better: query a date range (>= start AND < end). Alternative: an expression index, but it is one more index to maintain."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Free book",
          name: "Use The Index, Luke",
          url: "https://use-the-index-luke.com",
          desc: "Best practical index guide. Read Parts 1 and 2."
        },
        {
          type: "Postgres docs",
          name: "Using EXPLAIN",
          url: "https://www.postgresql.org/docs/current/using-explain.html",
          desc: "Official guide. You will return to it often."
        },
        {
          type: "Tool",
          name: "pgMustard",
          url: "https://www.pgmustard.com/docs/explain",
          desc: "Paste a plan, get plain-language advice."
        }
      ],
      qa: [
        {
          q: "How does a B-tree index find a row, and why is it fast on a large table?",
          a: "The tree is sorted. Postgres walks root, internal pages, leaf, then follows the pointer to the heap. Depth grows logarithmically. You pay disk and write time per index."
        },
        {
          q: "Seq Scan vs Index Scan vs Index Only vs Bitmap?",
          a: "Seq reads the whole table. Index Scan fetches rows one by one. Index Only skips the heap if the index covers the query. Bitmap batches heap pages for medium selectivity."
        },
        {
          q: "Why might Postgres ignore an index that exists?",
          a: "The planner compares costs. If many rows match, random reads cost more than a sequential pass. Or the index is unusable, or statistics are stale."
        },
        {
          q: "How do you choose column order in a composite index?",
          a: "Equality columns first, then the range or sort column. A query skipping the leading column can't use it well. Wider indexes serve more queries but cost more to maintain."
        },
        {
          q: "Why not index every column?",
          a: "Every index slows writes, uses disk and cache, and can block cheap heap-only updates. Index the queries you run; drop unused ones."
        },
        {
          q: "How do you add an index to a large production table safely?",
          a: "CREATE INDEX CONCURRENTLY. It allows writes but is slower, cannot run in a transaction, and a failure leaves an invalid index to drop."
        }
      ],
      checklist: [
        "Explain B-tree traversal vs seq scan unaided",
        "Measured a 100x speedup from one index",
        "Name the four main scan node types",
        "Explained why Postgres ignored a valid index",
        "Fixed the DATE(column) trap"
      ]
    },
    {
      id: "db-w1b",
      num: "Week 1b",
      module: "db",
      title: "Database Normalization",
      subtitle: "Store each fact once; copy only on purpose",
      hours: 6,
      tagClasses: ["tag-db", "tag-time"],
      tagLabels: ["DB Design", "~6 hours"],
      objectives: [
        "Spot update, insert and delete anomalies",
        "Take a flat table to 3NF",
        "Explain 2NF, 3NF and BCNF with examples",
        "Denormalize on purpose and keep copies correct"
      ],
      story: "Support updates Ann's email. Next day half her invoices still go to the old address. The email lives in thousands of rows.",
      intuition: {
        analogy: "A contacts app: save a number once, every chat points to it. Fix it once.",
        breaks: "Some copies are history. An invoice must keep the price paid that day."
      },
      viz: ["db-normalize"],
      terms: [
        { term: "functional dependency", def: "Knowing X fixes Y. Written X → Y." },
        { term: "key", def: "The smallest set of columns identifying one row." },
        { term: "anomaly", def: "A write that corrupts, loses or blocks facts." },
        { term: "1NF", def: "Each cell holds one value. No lists." },
        { term: "2NF", def: "No column depends on only part of a key." },
        { term: "3NF", def: "No non-key column depends on another non-key column." },
        { term: "BCNF", def: "Every determining column set is a key." },
        { term: "denormalization", def: "A deliberate copy that makes reads cheaper." }
      ],
      ddiaFoundations: {
        chapter: "Chapter 2 — Data Models and Query Languages",
        ideas: [
          "Store an ID, not copied text: the value changes in one place.",
          "Copies speed up reads, but every writer must keep them consistent.",
          "A database without joins pushes the joining into your application code."
        ],
        read: "Many-to-one relationships"
      },
      setup: {
        desc: "Uses the lab Postgres. Everything lives in its own norm schema.",
        steps: [
          { text: "Start the database:", code: "./labs/lab.sh up db", lang: "bash" },
          { text: "Open a SQL shell and keep it open:", code: "./labs/lab.sh psql", lang: "bash" }
        ]
      },
      labs: [
        {
          num: 1,
          title: "Break a flat table",
          goal: "Trigger all three anomalies yourself.",
          setup: {
            desc: "One table holding orders, products and customers.",
            steps: [
              {
                code: `DROP SCHEMA IF EXISTS norm CASCADE;
CREATE SCHEMA norm;
SET search_path TO norm;

CREATE TABLE orders_flat (
  order_id       INT,
  product_id     INT,
  qty            INT NOT NULL,
  unit_price     NUMERIC(10,2) NOT NULL,
  product_name   TEXT NOT NULL,
  customer_id    INT NOT NULL,
  customer_email TEXT NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

INSERT INTO orders_flat VALUES
 (101, 1, 2, 2.00, 'Pen',  7, 'ann@old.com'),
 (101, 2, 1, 9.00, 'Book', 7, 'ann@old.com'),
 (102, 1, 5, 2.00, 'Pen',  8, 'bob@x.com'),
 (103, 2, 1, 9.00, 'Book', 7, 'ann@old.com');`,
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Change Ann's email for order 101 only, then count her emails.",
              predict: {
                ask: "After updating order 101, how many emails does Ann have?",
                answer: "Two. One fact sits in three rows and you changed two. Update anomaly."
              },
              code: `BEGIN;
UPDATE orders_flat SET customer_email = 'ann@new.com'
WHERE order_id = 101;
SELECT DISTINCT customer_email FROM orders_flat
WHERE customer_id = 7;
ROLLBACK;`,
              lang: "sql"
            },
            {
              text: "Add a product nobody has ordered. Read the error.",
              code: `INSERT INTO orders_flat (product_id, product_name)
VALUES (3, 'Lamp');`,
              lang: "sql",
              note: "No order, no key, no row. Insert anomaly."
            },
            {
              text: "Delete Bob's only order, then look for Bob.",
              predict: {
                ask: "After deleting order 102, where is Bob's email?",
                answer: "Nowhere. Deleting an order erased a customer. Delete anomaly."
              },
              code: `BEGIN;
DELETE FROM orders_flat WHERE order_id = 102;
SELECT * FROM orders_flat WHERE customer_id = 8;
ROLLBACK;`,
              lang: "sql"
            },
            {
              text: "For each column, write what determines it. Which need only part of the key?",
              note: "product_name needs only product_id. Customer columns need only order_id."
            }
          ],
          hints: [
            {
              label: "The dependencies in this table",
              reveal: true,
              body: "(order_id, product_id) → qty, unit_price. product_id → product_name. order_id → customer_id. customer_id → customer_email."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Normalize to 3NF",
          goal: "Split the table and prove nothing was lost.",
          explore: [
            {
              text: "Design the tables yourself: one per determinant, with keys and foreign keys. Then compare.",
              reveal: true,
              code: `CREATE TABLE customers (
  customer_id INT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE
);
CREATE TABLE products (
  product_id INT PRIMARY KEY,
  name       TEXT NOT NULL,
  price      NUMERIC(10,2) NOT NULL
);
CREATE TABLE orders (
  order_id    INT PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES customers
);
CREATE TABLE order_items (
  order_id   INT REFERENCES orders,
  product_id INT REFERENCES products,
  qty        INT NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  PRIMARY KEY (order_id, product_id)
);`,
              lang: "sql"
            },
            {
              text: "Move the data. Why does each query need DISTINCT, except the last?",
              code: `INSERT INTO customers
SELECT DISTINCT customer_id, customer_email FROM orders_flat;
INSERT INTO products
SELECT DISTINCT product_id, product_name, unit_price
FROM orders_flat;
INSERT INTO orders
SELECT DISTINCT order_id, customer_id FROM orders_flat;
INSERT INTO order_items
SELECT order_id, product_id, qty, unit_price FROM orders_flat;`,
              lang: "sql",
              note: "Dirty data fails here: two emails for one customer breaks the primary key."
            },
            {
              text: "Join the four tables and subtract the flat table. Expect zero rows.",
              code: `SELECT order_id, product_id, qty, unit_price,
       name, customer_id, email
FROM order_items
JOIN orders    USING (order_id)
JOIN customers USING (customer_id)
JOIN products  USING (product_id)
EXCEPT
SELECT order_id, product_id, qty, unit_price,
       product_name, customer_id, customer_email
FROM orders_flat;`,
              lang: "sql",
              note: "Zero rows: the flat rows can be rebuilt from the four tables."
            },
            {
              text: "Change Ann's email again. Read the row count.",
              predict: {
                ask: "How many rows change now?",
                answer: "One. Every order reads it through customer_id."
              },
              code: `UPDATE customers SET email = 'ann@new.com'
WHERE customer_id = 7;`,
              lang: "sql"
            },
            {
              text: "Insert an order for a customer who does not exist.",
              code: `INSERT INTO orders VALUES (104, 999);`,
              lang: "sql",
              note: "The foreign key rejects it. Postgres does not index foreign key columns automatically."
            }
          ],
          hints: [
            {
              label: "Is unit_price a duplicate of price?",
              body: "No. price is today's price. unit_price is what this order paid, a fact about the order line."
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "Denormalize on purpose",
          goal: "Add a cached total and stop it drifting.",
          explore: [
            {
              text: "Raise the Pen price, then compute order 101 from order_items.",
              predict: {
                ask: "Pen goes from 2 to 3. What is order 101's total?",
                answer: "Still 13. unit_price is the price paid, so history does not move."
              },
              code: `UPDATE products SET price = 3.00 WHERE product_id = 1;
SELECT sum(qty * unit_price) FROM order_items
WHERE order_id = 101;`,
              lang: "sql"
            },
            {
              text: "Cache each total on orders so list pages skip the aggregate.",
              code: `ALTER TABLE orders ADD COLUMN total NUMERIC(12,2);
UPDATE orders o SET total =
  (SELECT sum(qty * unit_price) FROM order_items i
   WHERE i.order_id = o.order_id);`,
              lang: "sql"
            },
            {
              text: "Change a quantity, then compare the cached total with the real one.",
              predict: {
                ask: "You change qty. Does orders.total follow?",
                answer: "No. A copy changes only when some code changes it."
              },
              code: `UPDATE order_items SET qty = 10
WHERE order_id = 101 AND product_id = 1;

SELECT o.order_id, o.total, sum(i.qty * i.unit_price) AS actual
FROM orders o JOIN order_items i USING (order_id)
GROUP BY o.order_id
HAVING o.total IS DISTINCT FROM sum(i.qty * i.unit_price);`,
              lang: "sql",
              note: "Keep this drift query: production runs it as a reconciliation job."
            },
            {
              text: "Maintain the total with a trigger, change the quantity again, then read totals.",
              code: `CREATE OR REPLACE FUNCTION sync_total() RETURNS trigger AS $$
BEGIN
  PERFORM 1 FROM orders
  WHERE order_id IN (OLD.order_id, NEW.order_id)
  ORDER BY order_id
  FOR NO KEY UPDATE;

  UPDATE orders o SET total =
    (SELECT coalesce(sum(qty * unit_price), 0)
     FROM order_items i WHERE i.order_id = o.order_id)
  WHERE o.order_id IN (OLD.order_id, NEW.order_id);
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_total
AFTER INSERT OR UPDATE OR DELETE ON order_items
FOR EACH ROW EXECUTE FUNCTION sync_total();

UPDATE order_items SET qty = 4
WHERE order_id = 101 AND product_id = 1;
SELECT order_id, total FROM orders ORDER BY order_id;`,
              lang: "sql",
              note: "The row lock serializes writers of one order, so no total is computed from stale data."
            }
          ],
          hints: [
            {
              label: "Why lock before the UPDATE?",
              body: "Under READ COMMITTED, an UPDATE that waited can still sum old item rows. Locking first gives the next statement a fresh snapshot."
            },
            {
              label: "Trigger or materialized view?",
              body: "Trigger: always current, slower writes. Materialized view: cheap writes, stale until REFRESH. Pick by how stale reads may be."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Postgres docs",
          name: "Constraints",
          url: "https://www.postgresql.org/docs/current/ddl-constraints.html",
          desc: "Primary keys, foreign keys, unique and check."
        },
        {
          type: "Postgres docs",
          name: "Materialized Views",
          url: "https://www.postgresql.org/docs/current/rules-materializedviews.html",
          desc: "Stored query results you refresh on demand."
        },
        {
          type: "DDIA",
          name: "Chapter 2 — Data Models",
          url: null,
          desc: "Normalization, joins and the document model."
        }
      ],
      qa: [
        {
          q: "What is normalization and why do it?",
          a: "Organizing tables so each fact is stored once. It prevents update, insert and delete anomalies. The price is more joins on reads."
        },
        {
          q: "Explain 1NF, 2NF and 3NF in one go.",
          a: "1NF: one value per cell. 2NF: no column depends on part of a key. 3NF: no non-key column depends on another non-key column."
        },
        {
          q: "How does BCNF differ from 3NF?",
          a: "BCNF requires every determinant to be a key. With (student, course) → teacher and teacher → course, the table is 3NF but not BCNF."
        },
        {
          q: "When would you denormalize?",
          a: "When a measured read is too slow and indexes are not enough: cached totals, reporting tables. You then own consistency: trigger, same transaction or reconciliation."
        },
        {
          q: "Is storing the product price on an order line denormalization?",
          a: "No. It records the price at sale time, a different fact from today's price. Joining to the current price would rewrite history."
        },
        {
          q: "How does normalization differ between OLTP and analytics?",
          a: "OLTP usually aims for 3NF so writes stay correct. Warehouses use star schemas with wide dimension tables: fewer joins, loaded in batches."
        },
        {
          q: "Does a normalized schema have to be slow?",
          a: "Usually not. Joins on indexed keys are cheap. Check EXPLAIN first, and index foreign key columns, which Postgres does not do automatically."
        }
      ],
      checklist: [
        "Reproduced all three anomalies",
        "Listed the dependencies of the flat table",
        "Reached 3NF with keys and foreign keys",
        "Verified no rows were lost after splitting",
        "Explained why unit_price is not redundant",
        "Kept a cached total correct with a trigger"
      ]
    },
    {
      id: "db-w2",
      num: "Week 2",
      module: "db",
      title: "Partitioning, Triggers & Migrations",
      subtitle: "Tame billion-row tables and prove who changed what",
      hours: 12,
      tagClasses: ["tag-db", "tag-time"],
      tagLabels: ["DB Internals", "~12 hours"],
      ddia: {
        chapter: "Chapter 6 — Partitioning",
        note: "Read the chapter for key-range vs hash partitioning and cross-partition query costs."
      },
      objectives: [
        "Create a range-partitioned table with monthly partitions",
        "Verify partition pruning with EXPLAIN",
        "Write a PL/pgSQL trigger that audits changes",
        "Roll out schema changes safely with Liquibase"
      ],
      viz: ["db-partition"],
      setup: {
        desc: "Reuses the Week 1 database and the starter app in labs/starter.",
        steps: [
          {
            text: "Start the database:",
            code: "./labs/lab.sh up db",
            lang: "bash"
          },
          {
            text: "For Lab 3, run the starter app:",
            code: "./labs/lab.sh app db",
            lang: "bash"
          }
        ]
      },
      story: "The transactions table holds 2 billion rows. The monthly report scans seven years of indexes, and the retention DELETE runs all night. Then an auditor asks who changed a row last March. Nobody knows.",
      intuition: {
        analogy: "Partitioning is a filing cabinet with one drawer per month. An audit trigger is a camera inside it recording every change.",
        breaks: "Search by account and you open every drawer. The camera adds work to every write, and a privileged user can switch it off."
      },
      labs: [
        {
          num: 1,
          title: "Partition the transactions table",
          goal: "Create monthly range partitions and prove pruning works.",
          setup: {
            desc: "Create the parent table. You add the partitions and indexes.",
            steps: [
              {
                code: `CREATE TABLE transactions_part (
  id           BIGSERIAL,
  account_id   INT NOT NULL,
  txn_type     VARCHAR(20) NOT NULL,
  amount       NUMERIC(15,2) NOT NULL,
  status       VARCHAR(20) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  branch_id    INT NOT NULL
) PARTITION BY RANGE (created_at);`,
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Read the Postgres partitioning docs and create monthly partitions for 2025. Is the upper bound inclusive or exclusive?",
              note: "Docs: postgresql.org/docs/current/ddl-partitioning.html. After two months, use generate_series for the rest."
            },
            {
              text: "Seed data across 12 months, then run EXPLAIN. Which partitions appear in the plan?",
              code: `INSERT INTO transactions_part
  (account_id, txn_type, amount, status, created_at, branch_id)
SELECT (random()*9999+1)::INT,
       (ARRAY['DEBIT','CREDIT','TRANSFER'])[floor(random()*3+1)],
       (random()*5000+1)::NUMERIC(15,2),
       (ARRAY['COMPLETED','PENDING','FAILED'])[floor(random()*3+1)],
       '2025-01-01'::TIMESTAMPTZ + random()*364 * INTERVAL '1 day',
       (random()*50+1)::INT
FROM generate_series(1,100000);

-- Check partition pruning
EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM transactions_part
WHERE created_at BETWEEN '2025-04-01' AND '2025-04-30';`,
              lang: "sql",
              note: "Pruned partitions are absent. At execution time you see 'Subplans Removed: N' instead."
            },
            {
              text: "Query by account_id only, without the partition key. Compare the plan.",
              predict: {
                ask: "Partitioned by created_at, filtered only by account_id = 42. How many of 12 partitions are scanned?",
                answer: "All 12. Pruning needs a filter on the partition key. An account_id index only makes each lookup cheap."
              },
              code: `EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM transactions_part
WHERE account_id = 42;`,
              lang: "sql",
              note: "Add the right index and re-run the EXPLAIN."
            },
            {
              text: "Insert a row dated outside every partition. What error appears, and how would production handle it?"
            }
          ],
          hints: [
            {
              label: "Partition syntax + script to create all 12",
              body: "Upper bound is exclusive. One partition: CREATE TABLE transactions_part_2025_01 PARTITION OF transactions_part FOR VALUES FROM ('2025-01-01') TO ('2025-02-01'); All 12 in a loop (drop hand-made ones first): DO $$ BEGIN FOR m IN 1..12 LOOP EXECUTE format('CREATE TABLE transactions_part_2025_%s PARTITION OF transactions_part FOR VALUES FROM (%L) TO (%L)', lpad(m::text, 2, '0'), make_date(2025, m, 1), make_date(2025, m, 1) + interval '1 month'); END LOOP; END $$;"
            },
            {
              label: "Fixing the cross-partition scan",
              body: "CREATE INDEX ON transactions_part(account_id); Postgres creates it on every partition. Re-run EXPLAIN: you should see Index Scans, not Seq Scans."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Write an audit trigger",
          goal: "Log who changed a financial row, when, and the old value.",
          setup: {
            desc: "Create the audit table the trigger writes to.",
            steps: [
              {
                code: `CREATE TABLE transactions_audit (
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
              }
            ]
          },
          explore: [
            {
              text: "Read the PL/pgSQL trigger docs. What are OLD and NEW? Write the trigger function and trigger.",
              note: "Docs: postgresql.org/docs/current/plpgsql-trigger.html."
            },
            {
              text: "Run an UPDATE and a DELETE, then read the audit table.",
              code: `-- Test UPDATE
UPDATE transactions SET status = 'FAILED', amount = 1.00 WHERE id = 1;

-- Test DELETE
DELETE FROM transactions WHERE id = 2;

-- Verify audit log
SELECT * FROM transactions_audit ORDER BY changed_at DESC LIMIT 5;`,
              lang: "sql"
            },
            {
              text: "Log only when status or amount changed. Skip changes to branch_id alone."
            },
            {
              text: "The trigger also fires for scripts and DBAs. Good or bad? When would a Spring AOP aspect be better?"
            }
          ],
          hints: [
            {
              label: "Trigger function skeleton",
              reveal: true,
              body: "CREATE OR REPLACE FUNCTION audit_transactions() RETURNS TRIGGER AS $$ BEGIN IF TG_OP = 'DELETE' THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount); ELSIF TG_OP = 'UPDATE' THEN IF OLD.status != NEW.status OR OLD.amount != NEW.amount THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount, new_status, new_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount, NEW.status, NEW.amount); END IF; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql;"
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "Migrations with Liquibase",
          goal: "Run migrations, see checksum protection, and roll back.",
          setup: {
            desc: "The starter app already has Liquibase wired. Skip these steps with the lab kit.",
            steps: [
              {
                text: "Add to pom.xml:",
                code: `<dependency>
  <groupId>org.liquibase</groupId>
  <artifactId>liquibase-core</artifactId>
</dependency>`,
                lang: "yaml"
              },
              {
                text: "Point Liquibase at the changelog in application.yml:",
                code: `spring:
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
                text: "Create the directories:",
                code: "mkdir -p src/main/resources/db/changelog",
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Add a changeSet that creates a table, in db/changelog/changes/002-payments.yaml. Include it from the master file, then start the app.",
              code: `databaseChangeLog:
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
              note: "Liquibase records applied changeSets in DATABASECHANGELOG. Query it."
            },
            {
              text: "Add a second changeSet that creates an index. Run the app: only the new one should execute.",
              code: `  - changeSet:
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
              text: "Edit an already-applied changeSet and restart. What happens?",
              predict: {
                ask: "changeSet 002 already ran. You edit its index name and restart. What happens?",
                answer: "Startup fails with a checksum error. History is append-only: add a new changeSet instead."
              },
              note: "The checksum prevents silent schema drift between environments."
            },
            {
              text: "Roll back the last changeSet from labs/starter. What does Liquibase need to do it?",
              code: "./mvnw liquibase:rollback -Dliquibase.rollbackCount=1",
              lang: "bash",
              note: "createTable and createIndex roll back automatically. Custom SQL needs an explicit rollback block."
            }
          ],
          hints: [
            {
              label: "Liquibase vs Flyway",
              body: "Liquibase uses XML/YAML changelogs with built-in rollback. Flyway uses plain SQL files (V1__name.sql): simpler, but no built-in rollback."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Postgres docs",
          name: "Table Partitioning",
          url: "https://www.postgresql.org/docs/current/ddl-partitioning.html",
          desc: "Official guide to declarative partitioning and pruning."
        },
        {
          type: "Postgres docs",
          name: "PL/pgSQL Triggers",
          url: "https://www.postgresql.org/docs/current/plpgsql-trigger.html",
          desc: "OLD and NEW, return values, timing."
        },
        {
          type: "DDIA",
          name: "Chapter 6 — Partitioning",
          url: null,
          desc: "Key-range vs hash, secondary indexes."
        }
      ],
      qa: [
        {
          q: "When would you partition a table, and when not?",
          a: "When a table is huge and queries or retention follow one key, usually time. Pruning skips data and dropping a partition replaces a giant DELETE. Small tables only gain overhead."
        },
        {
          q: "Range, list or hash partitioning: how do you choose?",
          a: "Range suits time and easy retention, but the newest partition takes all writes. List suits few discrete values. Hash spreads load but prunes only on equality."
        },
        {
          q: "What limitations come with partitioned tables in Postgres?",
          a: "Primary and unique keys must include the partition key. There are no global indexes. Partitions must exist before data arrives, or you keep a DEFAULT partition."
        },
        {
          q: "Database trigger or application-level audit?",
          a: "Triggers catch every writer in the same transaction but know nothing about business intent. App audit has context but misses direct SQL. Regulated systems often use both."
        },
        {
          q: "Why must an applied Liquibase changeSet never be edited?",
          a: "Liquibase stores a checksum per changeSet. Editing one fails validation and makes environments diverge. Add a new changeSet instead."
        },
        {
          q: "How do you rename a column with zero downtime?",
          a: "Expand and contract: add the new column, write both, backfill in batches, switch reads, drop the old column later. It takes several deploys but never breaks."
        }
      ],
      checklist: [
        "Created monthly range partitions",
        "Confirmed pruning in the EXPLAIN plan",
        "Fixed the cross-partition scan with an index",
        "Audit trigger logs old and new values",
        "Explained trigger vs application auditing",
        "Applied and rolled back Liquibase changeSets"
      ]
    },
    {
      id: "db-w3",
      num: "Week 3",
      module: "db",
      title: "Optimizer, Statistics & Connection Pools",
      subtitle: "Why queries go bad in production, and how to stop it",
      hours: 12,
      tagClasses: ["tag-db", "tag-time"],
      tagLabels: ["DB Performance", "~12 hours"],
      ddia: {
        chapter: "Chapter 7 — Transactions (MVCC section)",
        note: "MVCC explains why VACUUM exists and why readers do not block writers."
      },
      objectives: [
        "Explain how the planner uses pg_stats to pick plans",
        "Fix a stale-statistics bad plan with ANALYZE",
        "Reproduce HikariCP pool exhaustion",
        "Size a connection pool with the formula"
      ],
      diagram: {
        type: "hikari",
        caption: "HikariCP pool exhaustion — what cascading timeouts look like",
        intro: "HikariCP is Spring Boot's default connection pool. It maintains a fixed number of live database connections and hands them to application threads on demand. When all connections are in use, incoming threads queue and wait up to connectionTimeout (default 30 seconds). Exceed that and you get a hard exception. The diagram below shows a pool of 5 under load from 10 concurrent threads — the pattern you will reproduce and diagnose this week."
      },
      setup: {
        desc: "Reuses the Week 1 database and the starter app in labs/starter.",
        steps: [
          {
            text: "Start the database:",
            code: "./labs/lab.sh up db",
            lang: "bash"
          },
          {
            text: "Run the starter app:",
            code: "./labs/lab.sh app db",
            lang: "bash"
          }
        ]
      },
      story: "A nightly job loads two million rows. By morning a 5 ms query takes 40 seconds. Slow queries hog connections, the pool of 10 empties, and unrelated endpoints fail. Raising the pool to 100 makes it worse.",
      intuition: {
        analogy: "The planner is a taxi driver using yesterday's traffic report. The connection pool is the taxi rank: when all cars are out, passengers queue.",
        breaks: "Databases do not turn around mid-query. And more taxis do not help when the road (CPU, disk) is the limit."
      },
      labs: [
        {
          num: 1,
          title: "Break the optimizer with stale statistics",
          goal: "Make statistics wrong, watch the bad plan, then fix it with ANALYZE.",
          explore: [
            {
              text: "Read the current statistics for the key columns.",
              code: `SELECT
  attname AS column_name,
  n_distinct,
  correlation,
  most_common_vals,
  most_common_freqs
FROM pg_stats
WHERE tablename = 'transactions'
  AND attname IN ('status', 'account_id', 'amount');`,
              lang: "sql",
              note: "n_distinct is the planner's distinct-value guess. Low correlation means more random I/O."
            },
            {
              text: "Insert a large skewed batch, all with account_id = 1. The planner does not know yet.",
              code: `INSERT INTO transactions
  (account_id, txn_type, amount, status, created_at, branch_id)
SELECT 1, 'CREDIT', 99.99, 'COMPLETED', NOW(), 1
FROM generate_series(1, 50000);`,
              lang: "sql"
            },
            {
              text: "Check the row estimate BEFORE ANALYZE. Is it accurate?",
              code: `-- What does the planner think it will find?
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;`,
              lang: "sql",
              note: "Write down 'rows=N'. The real count is ~50,050."
            },
            {
              text: "Run ANALYZE, then check the estimate again. Did the plan change?",
              code: `ANALYZE transactions;
EXPLAIN SELECT * FROM transactions WHERE account_id = 1;`,
              lang: "sql",
              note: "This is why bulk loads need ANALYZE."
            },
            {
              text: "Find when autovacuum last ran and the current scale factor.",
              code: `SELECT relname, last_analyze, last_autoanalyze, n_live_tup, n_dead_tup
FROM pg_stat_user_tables
WHERE relname = 'transactions';

SHOW autovacuum_analyze_scale_factor;`,
              lang: "sql",
              note: "Default analyze scale factor is 0.1. Big tables need 0.01 or lower."
            },
            {
              text: "Enable pg_stat_statements and find the slowest queries.",
              code: `-- Enable the extension (run once as superuser)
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
              note: "total_exec_time shows cumulative cost. 10,000 calls at 5 ms is 50 seconds per minute."
            }
          ],
          hints: [
            {
              label: "Lower the scale factor",
              body: "ALTER TABLE transactions SET (autovacuum_analyze_scale_factor = 0.01); analyzes after 1% change instead of 10%."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "HikariCP pool exhaustion",
          goal: "Reproduce 'Connection is not available', then find the right pool size.",
          setup: {
            desc: "The lab kit already has this. Skip to the steps; the rest is the fallback.",
            steps: [
              {
                text: "Create a Spring Boot project (Web, Data JPA, PostgreSQL, Actuator) or add to pom.xml:",
                code: `<dependencies>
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
                text: "Configure Postgres and a tiny HikariCP pool in application.yml:",
                code: `spring:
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
                text: "Add an endpoint that holds a connection for 2 seconds:",
                code: `@RestController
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
              text: "Start the app and hit /slow with 10 concurrent requests. Watch what happens after the third.",
              predict: {
                ask: "Pool size 3, timeout 3 s, each request holds 2 s, 10 arrive together. How many fail?",
                answer: "4. Three run at once, three more get connections at 2 s, the last four time out at 3 s."
              },
              code: `# Send 10 concurrent requests
ab -n 10 -c 10 http://localhost:8080/slow`,
              lang: "bash",
              note: "Look for 'Connection is not available, request timed out after 3000ms'."
            },
            {
              text: "While requests run, read the HikariCP metrics from the actuator.",
              code: "curl http://localhost:8080/actuator/metrics/hikaricp.connections.pending",
              lang: "bash",
              note: "A non-zero 'pending' means threads are waiting. Alert on it."
            },
            {
              text: "Apply pool_size = (cores x 2) + spindles for 4 cores. Set maximum-pool-size to it and re-run."
            },
            {
              text: "Set maximum-pool-size to 50 and repeat. Does throughput improve?"
            }
          ],
          hints: [
            {
              label: "Why small pools win",
              body: "Each connection costs ~5-10 MB and a backend process. A 4-core CPU runs 4 things at once; 50 threads just thrash. 'You want a waiting queue, not a racing mob.' https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing"
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "The N+1 problem",
          goal: "See 101 queries where 1 would do, then fix it.",
          setup: {
            desc: "With the lab kit, only turn on SQL logging. Steps below are the fallback.",
            steps: [
              {
                text: "Add the Account entity:",
                code: `@Entity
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
                text: "Add repositories and enable SQL logging:",
                code: `// AccountRepository.java
public interface AccountRepository extends JpaRepository<Account, Long> {}

// TransactionRepository.java
public interface TransactionRepository extends JpaRepository<Transaction, Long> {}`,
                lang: "java"
              },
              {
                text: "Add to application.yml:",
                code: `spring:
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
              text: "Load all accounts and touch each one's transactions. Count the SQL queries in the log.",
              predict: {
                ask: "100 accounts, LAZY relation, getTransactions().size() on each. Roughly how many SELECTs?",
                answer: "About 101: one for accounts, one per account when its collection is touched. No loop is visible in the Java."
              },
              code: `public List<AccountSummary> getSummaries() {
    return accountRepo.findAll(PageRequest.of(0, 100)).stream()
        .map(a -> new AccountSummary(
            a.getId(),
            a.getTransactions().size()
        ))
        .toList();
}`,
              lang: "java",
              note: "Use @Transactional(readOnly = true). Queries grow with data, invisible until scale."
            },
            {
              text: "Fix it with JOIN FETCH and compare the SQL log.",
              code: `@Query("SELECT a FROM Account a LEFT JOIN FETCH a.transactions")
List<Account> findAllWithTransactions();`,
              lang: "java",
              note: "One SELECT with a LEFT OUTER JOIN. Never load all 10,000 accounts in a real endpoint."
            },
            {
              text: "Change the @OneToMany fetch type and watch how the queries change.",
              code: `@OneToMany(mappedBy = "account", fetch = FetchType.LAZY)
private List<Transaction> transactions;
// LAZY = load only when accessed (default, causes N+1 in loops)
// EAGER = always load with parent (bad for large collections)
// Fix: use JOIN FETCH or @EntityGraph where you need the relation`,
              lang: "java"
            },
            {
              text: "Try @EntityGraph instead of @Query JOIN FETCH. When would you choose each?",
              code: `@EntityGraph(attributePaths = {"transactions"})
List<Account> findAll();`,
              lang: "java",
              note: "@EntityGraph needs no @Query. JOIN FETCH gives more control."
            }
          ],
          hints: [
            {
              label: "Spot N+1 in production",
              body: "In pg_stat_statements, look for a parameterised query (WHERE id = $1) with huge 'calls' and low mean time. That is the N+1 fingerprint."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Postgres docs",
          name: "Planner Statistics",
          url: "https://www.postgresql.org/docs/current/planner-stats.html",
          desc: "How pg_stats works and statistics targets."
        },
        {
          type: "HikariCP wiki",
          name: "About Pool Sizing",
          url: "https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing",
          desc: "The definitive guide. Read before changing pool size."
        },
        {
          type: "Baeldung",
          name: "Spring Data JPA and N+1",
          url: "https://www.baeldung.com/spring-hibernate-n1-problem",
          desc: "N+1 causes and every fix in Spring."
        }
      ],
      qa: [
        {
          q: "How does the Postgres planner choose a plan, and what makes it choose badly?",
          a: "It estimates rows from ANALYZE statistics and picks the cheapest plan. Stale or skewed statistics give bad estimates. Fix with ANALYZE or lower autovacuum thresholds, at the cost of more maintenance."
        },
        {
          q: "What do VACUUM and ANALYZE do?",
          a: "MVCC leaves dead row versions. VACUUM reclaims their space, ANALYZE refreshes statistics. Long transactions block cleanup. VACUUM FULL shrinks files but takes an exclusive lock."
        },
        {
          q: "'Connection is not available'. How do you diagnose it?",
          a: "Check pool metrics and pg_stat_activity. Usual causes: slow queries, remote calls inside transactions, leaks. Raising the pool hides the cause; shorten the hold time first."
        },
        {
          q: "How do you size a HikariCP pool?",
          a: "Start small: cores x 2 plus spindles, then measure. Multiply by app instances and stay under max_connections. Too small queues; too large contends."
        },
        {
          q: "What is N+1 and what are the fixes?",
          a: "One query for N parents, one more per parent. Fix with JOIN FETCH, @EntityGraph, batch fetching or DTO projections. Fetch-joining collections breaks DB pagination."
        },
        {
          q: "Is FetchType.EAGER a fix for N+1?",
          a: "No. EAGER loads the relation always, and queries may still fire extra selects per row. Keep LAZY and choose the fetch plan per query."
        }
      ],
      checklist: [
        "Showed stale statistics skewing row estimates",
        "Fixed the plan with ANALYZE",
        "Explained autovacuum and table bloat",
        "Found top slow queries in pg_stat_statements",
        "Reproduced pool exhaustion and its timeout error",
        "Explained why a small pool often wins"
      ]
    },
    {
      id: "db-w4",
      num: "Week 4",
      module: "db",
      title: "Locking, Deadlocks & Isolation",
      subtitle: "Get concurrent money movement exactly right",
      hours: 13,
      tagClasses: ["tag-db", "tag-time"],
      tagLabels: ["DB Internals", "~13 hours"],
      ddia: {
        chapter: "Chapter 7 — Transactions (all of it)",
        note: "Read all of Chapter 7; its anomalies match this week's labs."
      },
      objectives: [
        "Reproduce a non-repeatable read, then prevent it",
        "Fix a lost update four different ways",
        "Reproduce a deadlock and fix it with lock ordering",
        "Build a job queue with FOR UPDATE SKIP LOCKED"
      ],
      diagram: {
        type: "isolation",
        caption: "Isolation levels vs anomalies — what each level prevents",
        intro: "SQL defines four isolation levels that control what one transaction can see when other transactions are running concurrently. Getting this wrong in banking means reading a stale account balance, seeing a phantom row in a retry loop, or losing an update when two transactions modify the same record simultaneously. The table below maps each level to what it prevents — and the banking consequence of each choice."
      },
      viz: ["isolation-timeline"],
      story: "Payday: a customer has 100. A payment of 30 and a standing order of 50 both read 100 and write back. Final balance 50, no error. Try the simulation below.",
      intuition: {
        analogy: "Each transaction gets a photocopy of the ledger to read. Writes go to the original, and a row being written is taped shut.",
        breaks: "The photocopy protects only what you read. Decide from it, then write the original, and you get a lost update."
      },
      terms: [
        {
          term: "snapshot (MVCC)",
          def: "One committed version of the data a transaction reads. Readers never block writers.",
          analogy: "A photocopy of the ledger."
        },
        {
          term: "isolation level",
          def: "How much concurrency mess a transaction is shielded from: Read Committed, Repeatable Read, Serializable."
        },
        {
          term: "anomaly",
          def: "A result impossible if transactions ran one after another, like a lost update."
        },
        {
          term: "row lock",
          def: "A lock on one row from UPDATE or FOR UPDATE. Other writers wait; readers do not.",
          analogy: "Tape over a row."
        },
        {
          term: "lost update",
          def: "Two transactions read the same value; the second write overwrites the first."
        },
        {
          term: "write skew",
          def: "Two transactions read shared data, write different rows, and together break a rule."
        },
        {
          term: "serialization failure (40001)",
          def: "SQLSTATE 40001: Postgres cancelled your transaction. Retry the whole transaction."
        },
        {
          term: "optimistic vs pessimistic locking",
          def: "Pessimistic locks first. Optimistic checks a version at write time and retries."
        }
      ],
      ddiaFoundations: {
        chapter: "Chapter 7 — Transactions",
        ideas: [
          "Isolation is configurable and weaker than its name; defaults trade safety for throughput.",
          "Ask which anomaly your code can hit at your level, not which level is best.",
          "Serializable in Postgres is optimistic, so some transactions fail and must retry."
        ],
        read: "Weak Isolation, Lost Updates, Write Skew"
      },
      setup: {
        desc: "Reuses the Week 1 database. Open two psql sessions.",
        steps: [
          {
            text: "Start the database:",
            code: "./labs/lab.sh up db",
            lang: "bash"
          },
          {
            text: "In each terminal:",
            code: "./labs/lab.sh psql",
            lang: "bash"
          }
        ]
      },
      labs: [
        {
          num: 1,
          title: "Isolation level anomalies",
          goal: "Show a non-repeatable read at READ COMMITTED, absent at REPEATABLE READ.",
          setup: {
            desc: "Make sure account id=1 has a known balance.",
            steps: [
              {
                code: `UPDATE accounts SET balance = 50000.00 WHERE id = 1;
COMMIT;`,
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Session A: start a transaction and read the balance. Do not commit.",
              code: `-- Session A
BEGIN;
SELECT balance FROM accounts WHERE id = 1;
-- Note the value: 50000.00`,
              lang: "sql"
            },
            {
              text: "Session B: update the balance and commit while A is still open.",
              code: `-- Session B
UPDATE accounts SET balance = 99999.99 WHERE id = 1;
COMMIT;`,
              lang: "sql"
            },
            {
              text: "Session A: read the same row again. Which value do you see?",
              predict: {
                ask: "A is READ COMMITTED; B committed 99999.99. What does A's second SELECT return?",
                answer: "99999.99. READ COMMITTED takes a fresh snapshot per statement."
              },
              code: `-- Session A (still in the same BEGIN block)
SELECT balance FROM accounts WHERE id = 1;
ROLLBACK;`,
              lang: "sql",
              note: "The value changed mid-transaction: a non-repeatable read."
            },
            {
              text: "Repeat with REPEATABLE READ. Start Session A like this:",
              predict: {
                ask: "Now A uses REPEATABLE READ. What does the second SELECT return? And a later UPDATE?",
                answer: "Still 50000.00. The UPDATE fails with 40001: the row changed after A's snapshot."
              },
              code: `-- Session A with higher isolation
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;
-- (Run Session B's UPDATE and COMMIT again)
SELECT balance FROM accounts WHERE id = 1;
ROLLBACK;`,
              lang: "sql",
              note: "One consistent snapshot for the whole transaction."
            },
            {
              text: "Write a phantom-read scenario on the transactions table. Which level prevents it?"
            }
          ],
          hints: [
            {
              label: "When to use REPEATABLE READ in practice",
              body: "Most request handlers are one short transaction: READ COMMITTED is fine. Use REPEATABLE READ when you read, calculate, then write, or need a consistent multi-query report. Set it per transaction."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Reproduce and fix a deadlock",
          goal: "Create a deadlock on demand, inspect it, and fix it with lock ordering.",
          setup: {
            desc: "Give both accounts a known balance.",
            steps: [
              {
                code: `UPDATE accounts SET balance = 10000.00 WHERE id IN (1, 2);
COMMIT;`,
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Session A: start a transfer 1 to 2. Lock row 1, then pause.",
              code: `-- Session A
BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
-- STOP HERE. Switch to Session B before continuing.`,
              lang: "sql"
            },
            {
              text: "Session B: start the opposite transfer. Lock row 2, then try row 1.",
              predict: {
                ask: "A holds row 1's lock. What does B's UPDATE on row 1 do?",
                answer: "It waits until A commits or rolls back. A plain wait, not yet a cycle."
              },
              code: `-- Session B
BEGIN;
UPDATE accounts SET balance = balance - 300 WHERE id = 2;
UPDATE accounts SET balance = balance + 300 WHERE id = 1;
-- This UPDATE hangs — it's waiting for Session A's lock on row 1.`,
              lang: "sql"
            },
            {
              text: "Session A: now lock row 2. This closes the circular wait.",
              predict: {
                ask: "A waits for row 2, B waits for row 1. What ends the hang?",
                answer: "After deadlock_timeout (1 s) Postgres aborts one transaction with 40P01. The other proceeds."
              },
              code: `-- Session A (return here after Session B is waiting)
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
-- Postgres detects the circular wait and kills one transaction.`,
              lang: "sql",
              note: "Read the full error: it names the transactions and locks."
            },
            {
              text: "While the deadlock is pending, inspect locks from a third session.",
              code: `-- Session C (separate connection)
SELECT pid, wait_event_type, wait_event, state, left(query, 60) AS query
FROM pg_stat_activity
WHERE state != 'idle';

SELECT locktype, relation::regclass, mode, granted, pid
FROM pg_locks
WHERE NOT granted;`,
              lang: "sql"
            },
            {
              text: "Fix it: both sessions lock the lower account_id first. Verify no deadlock.",
              code: `-- Fixed transfer — always lock lower id first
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
              note: "B now waits for A instead of forming a cycle."
            }
          ],
          hints: [
            {
              label: "Handling deadlocks in Spring Boot",
              body: "Postgres raises 40P01; Spring maps it to CannotAcquireLockException. @Retryable(maxAttempts = 3) is a safety net. Consistent lock ordering is the real fix."
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "Lost update: four fixes",
          goal: "Reproduce a lost update, then fix it four ways and compare.",
          setup: {
            desc: "Add a version column. Re-run the reset before every fix.",
            steps: [
              {
                text: "Add the version column once:",
                code: `ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;`,
                lang: "sql"
              },
              {
                text: "Reset before each experiment:",
                code: "UPDATE accounts SET balance = 100, version = 1 WHERE id = 1;",
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Reproduce the bug at READ COMMITTED. Session A reads the balance:",
              code: `-- Session A
BEGIN;
SELECT balance FROM accounts WHERE id = 1;`,
              lang: "sql",
              note: "A sees 100 and will compute 100 - 30 = 70."
            },
            {
              text: "B reads the row. Then A updates and commits, then B updates and commits.",
              predict: {
                ask: "A withdraws 30, B withdraws 50 from 100. Final balance?",
                answer: "50, not 20. Both wrote absolute values; B overwrote A silently. A lost update."
              },
              code: `-- Session B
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
              note: "Root cause: read-modify-write in the application."
            },
            {
              text: "Fix 1, atomic UPDATE. Reset. A updates without committing; B runs the same kind of statement.",
              predict: {
                ask: "A has uncommitted balance = balance - 30. B runs balance - 50. What happens to B?",
                answer: "B blocks, then re-reads the committed 70 and ends at 20."
              },
              code: `-- Session A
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
              note: "Cheapest fix, but only for arithmetic SQL can express."
            },
            {
              text: "Fix 2, pessimistic lock. Reset. Both sessions lock the row before reading.",
              predict: {
                ask: "B's SELECT FOR UPDATE was blocked. After A commits, does B see 100 or 70?",
                answer: "70. After waiting, B gets the latest committed row."
              },
              code: `-- Session A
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
              note: "Works for any logic. Keep the transaction short and lock in order."
            },
            {
              text: "Fix 3, version check. Reset. Both read first; UPDATE succeeds only if the version matches.",
              code: `-- Session A and Session B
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
              note: "B gets UPDATE 0. Roll back, re-read, retry. JPA @Version does this."
            },
            {
              text: "Fix 4, SERIALIZABLE with retry. Reset, then start both transactions at SERIALIZABLE.",
              predict: {
                ask: "Same buggy code, both SERIALIZABLE. What happens to B's UPDATE?",
                answer: "Error 40001: could not serialize access. Roll back and rerun the whole transaction."
              },
              code: `-- Session A and Session B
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
              note: "Only SERIALIZABLE also stops write skew, if every path retries."
            },
            {
              text: "Compare the four in the simulation above. Where does each session wait, fail, retry?",
              note: "Atomic: simple. FOR UPDATE: blocks. Version: retry when rare. SERIALIZABLE: retry on 40001."
            }
          ],
          hints: [
            {
              label: "Which fix when?",
              body: "Prefer one guarded UPDATE (WHERE status = 'PENDING'). Use FOR UPDATE for frequent conflicts, a version column for rare ones, SERIALIZABLE for multi-row invariants."
            },
            {
              label: "Retrying in Spring Boot",
              body: "Retry the whole transaction, outside the @Transactional method. 40001 maps to ConcurrencyFailureException; @Version conflicts to ObjectOptimisticLockingFailureException. Cap attempts, add back-off."
            }
          ],
          solution: null
        },
        {
          num: 4,
          title: "A job queue with FOR UPDATE SKIP LOCKED",
          goal: "Let two workers claim different rows without blocking or double-processing.",
          setup: {
            desc: "Create a jobs table with ten pending rows.",
            steps: [
              {
                text: "Create and seed the table:",
                code: `CREATE TABLE IF NOT EXISTS jobs (
  id         SERIAL PRIMARY KEY,
  payload    TEXT NOT NULL,
  status     VARCHAR(20) NOT NULL DEFAULT 'NEW',
  worker     TEXT,
  claimed_at TIMESTAMPTZ
);

INSERT INTO jobs (payload)
SELECT 'job-' || g FROM generate_series(1, 10) g;`,
                lang: "sql"
              },
              {
                text: "Reset:",
                code: "UPDATE jobs SET status = 'NEW', worker = NULL, claimed_at = NULL;",
                lang: "sql"
              }
            ]
          },
          explore: [
            {
              text: "Naive approach: worker A claims two rows with FOR UPDATE and stays open. Then worker B runs the same query.",
              predict: {
                ask: "A holds jobs 1-2 locked. B runs the same FOR UPDATE query. What does B do?",
                answer: "It waits on job 1 until A finishes. The workers are serialised."
              },
              code: `-- Worker A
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
              note: "pg_stat_activity shows wait_event_type = Lock. Roll back both."
            },
            {
              text: "Add SKIP LOCKED. A claims two rows and stays open; B asks for two.",
              predict: {
                ask: "Same query with SKIP LOCKED. What does B return?",
                answer: "Jobs 3 and 4, immediately. Locked rows are skipped, not waited on."
              },
              code: `-- Worker A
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
              note: "Disjoint batches, no blocking. Roll both back."
            },
            {
              text: "Claim and mark in one statement. Run it in both sessions, one after the other.",
              code: `UPDATE jobs SET status = 'RUNNING',
  worker = 'worker-A', claimed_at = now()
WHERE id IN (
  SELECT id FROM jobs
  WHERE status = 'NEW' ORDER BY id LIMIT 3
  FOR UPDATE SKIP LOCKED
)
RETURNING id, payload;`,
              lang: "sql",
              note: "Change worker-A to worker-B. The returned rows never overlap."
            },
            {
              text: "Verify no job went to two workers. Note what a crashed worker leaves behind.",
              code: `SELECT worker, count(*), array_agg(id ORDER BY id)
FROM jobs WHERE status = 'RUNNING'
GROUP BY worker;`,
              lang: "sql",
              note: "A dead worker leaves jobs stuck in RUNNING. Next step fixes that."
            },
            {
              text: "Add a reaper that re-queues stale claims. Here the timeout is two seconds.",
              code: `SELECT pg_sleep(2);

UPDATE jobs SET status = 'NEW', worker = NULL
WHERE status = 'RUNNING'
  AND claimed_at < now() - interval '1 second'
RETURNING id;`,
              lang: "sql",
              note: "At-least-once delivery, so handlers must be idempotent."
            }
          ],
          hints: [
            {
              label: "Where this pattern is used",
              body: "Outbox pollers, notification queues, scheduled-job runners, batch splitting. Avoids a broker when volume is modest and the claim must be atomic with other DB work."
            },
            {
              label: "Limits of SKIP LOCKED",
              body: "SKIP LOCKED gives an inconsistent view: fine for queues, wrong for general queries. Index (status, id) and vacuum often. At high volume, use a real broker."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Postgres docs",
          name: "Transaction Isolation",
          url: "https://www.postgresql.org/docs/current/transaction-iso.html",
          desc: "The four levels with Postgres behaviour."
        },
        {
          type: "Postgres docs",
          name: "Explicit Locking",
          url: "https://www.postgresql.org/docs/current/explicit-locking.html",
          desc: "FOR UPDATE, NOWAIT, SKIP LOCKED."
        },
        {
          type: "Postgres wiki",
          name: "Serializable Snapshot Isolation (SSI)",
          url: "https://wiki.postgresql.org/wiki/SSI",
          desc: "Why Serializable can fail with 40001."
        },
        {
          type: "DDIA",
          name: "Chapter 7 — Transactions",
          url: null,
          desc: "Write skew and the on-call example."
        }
      ],
      qa: [
        {
          q: "Name the five anomalies and say which PostgreSQL level prevents each.",
          a: "<p>Dirty read: never in Postgres. Non-repeatable read and phantom: possible at Read Committed, prevented at Repeatable Read. Lost update: 40001 at Repeatable Read. Write skew: only Serializable prevents it.</p>"
        },
        {
          q: "A balance update loses a concurrent withdrawal. Give four fixes and their trade-offs.",
          a: "<p>Atomic UPDATE: simple, limited to one statement. FOR UPDATE: any logic, but writers queue. Version column: no lock, retry on conflict. Serializable: database detects conflict, you retry.</p>"
        },
        {
          q: "How do you avoid deadlocks, and what does PostgreSQL do when one happens?",
          a: "<p>Remove the wait cycle: lock in a consistent order and keep transactions short. Postgres aborts one victim with 40P01 after deadlock_timeout. Retry is a safety net.</p>"
        },
        {
          q: "What is SELECT ... FOR UPDATE SKIP LOCKED for, and what does it give up?",
          a: "<p>It lets workers take disjoint batches without waiting. You lose a consistent view, and need a reaper for crashes, so delivery is at-least-once.</p>"
        },
        {
          q: "Explain write skew with a banking example and how to prevent it.",
          a: "<p>Two accounts must sum above zero. Two transactions each read 200 and withdraw 150 from different rows; both commit, sum is -100. Prevent it with Serializable or by locking the rows you read.</p>"
        },
        {
          q: "Why is retrying only the failed 40001 statement wrong?",
          a: "<p>A serialization failure invalidates every earlier read. Roll back and rerun the whole transaction, outside the @Transactional boundary, with capped attempts and back-off.</p>"
        }
      ],
      checklist: [
        "Showed a non-repeatable read in two sessions",
        "Named the five anomalies and the preventing level",
        "Fixed a lost update four ways",
        "Reproduced a deadlock and fixed the ordering",
        "Ran two SKIP LOCKED workers without double claims",
        "Explained write skew and its prevention"
      ]
    }
  ]
}
