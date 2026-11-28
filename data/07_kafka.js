// ================================================================
// MODULE 7 — KAFKA
// ================================================================
export default {
  id: "kafka", title: "Kafka", color: "#b45309",
  tagClass: "tag-kafka", icon: "📨",
  desc: "Kafka from first principles to production reliability: the log, partitions, keys, consumer groups, replication, offset commits and failure handling.",
  weeks: [

  // ──────────────────────────────────────────────────────────────
  // WEEK 17 — FROM LOG TO CLUSTER
  // ──────────────────────────────────────────────────────────────
  {
    id: "kafka-w17", num: "Week 17", module: "kafka",
    title: "Kafka: from log to cluster",
    subtitle: "Topics, offsets, partitions, keys, consumer groups and brokers, one idea at a time",
    hours: 12, tagClasses: ["tag-kafka", "tag-time"], tagLabels: ["Kafka", "~12 hours"],
    objectives: [
      "Explain why a log between two services absorbs outages that break a synchronous call",
      "Inspect and rewind a consumer group's committed offsets with kafka-consumer-groups.sh",
      "Predict where a keyed message lands and explain why order holds only inside one partition",
      "Size a consumer group against the partition count and explain idle members and rebalances",
      "Reproduce the per-key ordering break caused by adding partitions, and name ways to avoid it",
      "Describe what a broker holds and what a broker failure takes down when there is one copy"
    ],
    story: "The payment service calls billing over HTTP for every payment. Billing is redeployed and is down for four minutes: 2,000 calls fail, retries pile up, and the payment service runs out of threads while waiting. The team adds a message queue, and outages stop hurting. A month later a bug in billing computes wrong fees for one day. The fix is deployed and they want to recompute that day — but the queue deleted every message the moment billing acknowledged it. What they needed was a <span class=\"term\" data-def=\"An append-only, ordered sequence of records that readers do not consume destructively.\">log</span>: something that keeps messages after they are read, that each reader moves through at its own pace, and that can be read again.",
    intuition: {
      analogy: "A shared ledger book in the office. Clerks only ever add new lines at the bottom, numbered 0, 1, 2… Every reader keeps their own bookmark. Reading does not tear pages out, so a second team can start from line 0 without disturbing the first, and a reader who made mistakes can move the bookmark back and redo the work. When one book becomes too slow to share, the office keeps several books (partitions) and a fixed rule that sends each customer's lines to one book (the key), so each customer's history stays in order.",
      breaks: "Real ledgers are kept forever; Kafka deletes old segments after the retention period (or, with compaction, keeps only the newest record per key), so you can only replay what is still retained. And the bookmark is not kept in the reader's pocket: a consumer group commits it to Kafka itself (the internal __consumer_offsets topic), which is why a restarted or replaced reader can carry on where its group left off."
    },
    viz: ["kafka-sandbox"],
    terms: [
      { term: "topic", def: "A named stream of messages, e.g. <code>payments</code>. It is a logical name; the data lives in the topic's partitions.", analogy: "the name on the ledger" },
      { term: "offset", def: "The position of a message inside a partition: 0, 1, 2… assigned on append and never reused. A group's <em>committed</em> offset is the next offset it will read.", analogy: "the line number" },
      { term: "partition", def: "One ordered, append-only log. A topic has N of them. It is the unit of ordering (only within it), of parallelism (one reader per group) and of replication.", analogy: "one of several ledger books" },
      { term: "key", def: "Optional value on a message. The default partitioner hashes it (murmur2) modulo the partition count, so equal keys share a partition and keep their order.", analogy: "the customer name that picks the book" },
      { term: "consumer group", def: "Consumers sharing one <code>group.id</code>. Each partition is assigned to exactly one member; each group keeps its own committed offsets, so groups do not affect each other.", analogy: "a team sharing the books, one bookmark per book" },
      { term: "rebalance", def: "Reassigning partitions among group members when one joins, leaves or stops responding. With the default (eager) protocol all members pause meanwhile.", analogy: "re-dealing the books" },
      { term: "lag", def: "Log end offset minus committed offset, per partition: how many messages the group still has to process. The first metric to alert on." },
      { term: "broker", def: "A Kafka server that stores partitions and serves their reads and writes. Several brokers form a cluster; KRaft controllers manage the cluster metadata (which broker leads which partition)." }
    ],
    ddiaFoundations: {
      chapter: "Ch 3, 6, 11 (1st ed.)",
      ideas: [
        "<strong>Ch 3 — the append-only log.</strong> The simplest durable structure only ever writes at the end. Sequential appends are fast on any disk, and old data is dropped by deleting whole segment files rather than editing in place. A Kafka partition is exactly this: a directory of segment files named after their first offset.",
        "<strong>Ch 11 — log-based brokers vs traditional queues.</strong> A traditional broker deletes a message once it is acknowledged and hands messages to whichever consumer is free. A log-based broker keeps messages and gives each partition to one consumer of a group. You gain replay and many independent readers; you pay with parallelism capped by the partition count and with one slow message holding up its whole partition.",
        "<strong>Ch 11 — progress is one number.</strong> Because a partition is ordered, a consumer's progress is just the offset it has reached. That is cheap to store and makes replay trivial — move the number back — as long as the data is still within retention.",
        "<strong>Ch 6 — partitioning by hash of key.</strong> Hashing spreads keys evenly but destroys any order between different keys, and it cannot fix skew: one huge key still makes one hot partition. Pick keys with many distinct values, and keep everything that must stay ordered under the same key.",
        "<strong>Ch 6 — why hash mod N is a poor rule.</strong> When N changes, most keys map to a different place. Databases avoid it by creating many more partitions than nodes and moving whole partitions. Kafka also keeps N fixed and moves partitions between brokers — so the one case where you do pay the mod-N price is when you increase a topic's partition count."
      ],
      read: "Ch 3 'Data Structures That Power Your Database' (hash indexes, segments, compaction); Ch 6 'Partitioning by Hash of Key', 'Skewed Workloads and Relieving Hot Spots', 'How not to do it: hash mod N'; Ch 11 'Partitioned Logs' (logs vs traditional messaging, consumer offsets, replaying old messages)."
    },
    labs: [
      {
        num: 1, title: "The log: offsets, bookmarks and replay",
        goal: "Produce to a one-partition topic, read it as a consumer group, inspect committed offsets and lag, then rewind the group to replay everything.",
        setup: {
          desc: "Single-node Kafka in KRaft mode (one process is both broker and controller) using the official <code>apache/kafka</code> image, started by the lab kit (run from the repository root). Commands are for bash or zsh; on Windows use WSL or Git Bash (the kit itself also has <code>.\\labs\\lab.ps1</code>). No lab kit? <code>docker run -d --name kafka-lab -p 9092:9092 apache/kafka:4.0.0</code>",
          steps: [
            { text: "Start Kafka. The command returns once the broker is healthy; it listens on <code>localhost:9092</code>.", code: `./labs/lab.sh up kafka`, lang: "bash" },
            { text: "Two helpers keep commands short: <code>kbin</code> lets you pipe input into a tool, <code>kit</code> is interactive so Ctrl-C reaches the tool. Define them in every terminal you open.", code: `kbin() { docker exec -i kafka-lab /opt/kafka/bin/"$@"; }
kit()  { docker exec -it kafka-lab /opt/kafka/bin/"$@"; }`, lang: "bash" },
            { text: "Check the broker answers (empty output means it is up and has no topics yet):", code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 --list`, lang: "bash" }
          ]
        },
        explore: [
          {
            text: "Create a topic with a single partition, so the whole topic is one log.",
            code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments --partitions 1 --replication-factor 1`,
            lang: "bash",
            note: "Replication factor 1 because there is only one broker. Week 18 explains why production uses 3."
          },
          {
            text: "Append five messages.",
            code: `printf 'pay-1\\npay-2\\npay-3\\npay-4\\npay-5\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments`,
            lang: "bash"
          },
          {
            text: "Read the whole log, printing each message's offset. Then run exactly the same command a second time.",
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --from-beginning --timeout-ms 5000 \\
  --property print.offset=true`,
            lang: "bash",
            note: "Offsets 0–4, both times: reading did not remove anything. Without <code>--group</code> the tool uses a throwaway group and commits nothing, so every run starts from the beginning. When <code>--timeout-ms</code> ends a console consumer, Kafka 4.0 logs <code>ERROR ... TimeoutException</code> before the message count: that is the normal exit here, not a failure."
          },
          {
            text: "Now read as consumer group <code>billing</code>. Run the command twice.",
            predict: {
              ask: "How many messages does the <em>second</em> run print?",
              answer: "None. The first run committed offset 5 for group <code>billing</code> (the next offset to read) before exiting, so the second run starts at 5 and finds nothing new. <code>--from-beginning</code> only matters when the group has no committed offset yet."
            },
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group billing --from-beginning --timeout-ms 5000`,
            lang: "bash"
          },
          {
            text: "Inspect the group's bookmark. Then append three more messages and inspect again.",
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing
printf 'pay-6\\npay-7\\npay-8\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
            lang: "bash",
            note: "First CURRENT-OFFSET 5, LOG-END-OFFSET 5, LAG 0. After producing: LOG-END-OFFSET 8, LAG 3. Billing was not running, yet nothing was lost: the work waits in the log. LAG is the number you alert on in production."
          },
          {
            text: "Replay: rewind the group to the start. Preview with <code>--dry-run</code>, apply with <code>--execute</code>, then consume as <code>billing</code> again.",
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --group billing --topic payments --reset-offsets --to-earliest --dry-run
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --group billing --topic payments --reset-offsets --to-earliest --execute
kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group billing --timeout-ms 5000`,
            lang: "bash",
            note: "All eight messages again. This is how you reprocess after fixing a bug. Other targets: <code>--to-offset 3</code>, <code>--shift-by -2</code>, <code>--to-datetime 2026-01-01T00:00:00.000</code>. Kafka only allows a reset while the group has no running members."
          },
          {
            text: "Start a second group, <code>audit</code>, and then describe <code>billing</code> again.",
            predict: {
              ask: "Does <code>audit</code> see messages that <code>billing</code> already processed? Does it change billing's offsets?",
              answer: "It sees all eight, and billing's offsets do not move. Each group has its own committed offsets. That is the 'many independent readers' property a delete-on-read queue cannot give you."
            },
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group audit --from-beginning --timeout-ms 5000
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
            lang: "bash"
          }
        ],
        hints: [
          { label: "Reset fails: the group is not inactive", body: "Stop every consumer of that group (Ctrl-C, or let <code>--timeout-ms</code> end it) and retry. Kafka refuses to move offsets underneath a running member." },
          { label: "Where are committed offsets stored?", body: "In the internal topic <code>__consumer_offsets</code>, keyed by group, topic and partition. <code>kafka-topics.sh --list</code> shows it once a group has committed." },
          { label: "Nothing comes back at all", body: "Check the container is running (<code>docker ps</code>) and give it a few seconds after start. If you consume with <code>--group</code> and get nothing, the group has probably already committed past the end: describe it." }
        ]
      },
      {
        num: 2, title: "Keys, partitions and consumer group assignment",
        goal: "See that equal keys share a partition, that messages without a key do not, and how a group assigns three partitions to one, three and five consumers.",
        setup: {
          desc: "Kafka from lab 1 still running, helpers defined. You will need up to six terminals for the group part (five consumers plus one to describe).",
          steps: [
            { text: "Create a topic with three partitions:", code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic transfers --partitions 3 --replication-factor 1`, lang: "bash" }
          ]
        },
        explore: [
          {
            text: "Produce keyed events: the part before the colon is the key (an account id).",
            code: `printf '%s\\n' acc-1:open acc-2:open acc-3:open \\
  acc-1:deposit acc-2:deposit acc-1:withdraw | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --property parse.key=true --property key.separator=:`,
            lang: "bash"
          },
          {
            text: "Read everything back with partition, key and offset.",
            predict: {
              ask: "Will acc-1's three events be in one partition, and in which order will they appear?",
              answer: "One partition, in send order: open, deposit, withdraw. The partitioner hashes the key, so the same key always gives the same partition. Which partition is up to the hash, not you. Events of different accounts in different partitions may come out interleaved in any order."
            },
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --from-beginning --timeout-ms 5000 \\
  --property print.partition=true --property print.key=true \\
  --property print.offset=true`,
            lang: "bash"
          },
          {
            text: "Now produce six messages without a key and read them back the same way.",
            predict: {
              ask: "Where do six un-keyed messages sent in one quick burst go?",
              answer: "Often all into the same partition. Since Kafka 3.3 the default partitioner is 'uniform sticky': without a key it fills a batch for one partition before switching to another. That is efficient, but it means no per-entity ordering and no even spread over short bursts; the load evens out over many batches."
            },
            code: `printf 'n1\\nn2\\nn3\\nn4\\nn5\\nn6\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic transfers`,
            lang: "bash"
          },
          {
            text: "Terminal A: start one long-running consumer in group <code>billing</code>. Terminal B: describe the group's members.",
            code: `kit kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --group billing
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing --members`,
            lang: "bash",
            note: "The first command runs in terminal A until Ctrl-C; run the second in terminal B. One member, <code>#PARTITIONS</code> 3: a lone consumer owns everything."
          },
          {
            text: "Start two more consumers with the same command in new terminals (three in total) and describe again. Then start two more (five in total).",
            predict: {
              ask: "With five consumers and three partitions, what does <code>--describe --members</code> show?",
              answer: "Three members with one partition each and two members with <code>#PARTITIONS</code> 0. A partition is never split between members of one group, so the partition count is the ceiling on a group's parallelism. The idle members are not useless: they take over when an active member fails."
            },
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing --members`,
            lang: "bash"
          },
          {
            text: "Stop one of the active consumers with Ctrl-C and describe the group immediately.",
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
            lang: "bash",
            note: "A rebalance moves its partition to another member, which resumes from the committed offset. A clean shutdown leaves the group at once; a crashed process is only noticed after <code>session.timeout.ms</code> (45 s by default since Kafka 3.0), and its partitions sit unread until then. The describe output may also list <code>payments</code> with no member: that is lab 1's committed offset, because you reused the group name <code>billing</code>."
          }
        ],
        hints: [
          { label: "How exactly is the partition chosen?", body: "If the record names a partition, that one. Otherwise, with a key: <code>toPositive(murmur2(keyBytes)) % numPartitions</code>. Without a key: the sticky partitioner picks one per batch. Spring's <code>kafkaTemplate.send(topic, key, value)</code> follows the same rules." },
          { label: "Spring equivalent of 'more consumers'", body: "<code>@KafkaListener(concurrency = \"3\")</code> or <code>spring.kafka.listener.concurrency: 3</code> runs three consumers inside one instance. The total across all instances of the group is still capped by the partition count." },
          { label: "Two groups, same topic", body: "Start a consumer with <code>--group audit</code> while billing's consumers run: audit gets all three partitions for itself. Groups never share partitions with each other." }
        ]
      },
      {
        num: 3, title: "Adding partitions breaks per-key order",
        goal: "Reproduce the order break: after the partition count changes, one account's events live in two partitions and can be processed out of order.",
        setup: {
          desc: "Same broker and helpers. This lab uses a fresh topic.",
          steps: [
            { code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic ledger --partitions 3 --replication-factor 1`, lang: "bash" }
          ]
        },
        explore: [
          {
            text: "Produce events 1–3 for six accounts, keyed by account.",
            code: `for i in 1 2 3; do for a in 1 2 3 4 5 6; do
  echo "acc-$a:acc-$a-e$i"; done; done | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --property parse.key=true --property key.separator=:`,
            lang: "bash"
          },
          {
            text: "Count events per (partition, key) and write down each account's partition.",
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --from-beginning --timeout-ms 5000 \\
  --property print.partition=true --property print.key=true \\
  --property print.value=false | sort | uniq -c`,
            lang: "bash",
            note: "Each account appears once with a count of 3: all its events are in one partition."
          },
          {
            text: "Grow the topic from 3 to 6 partitions.",
            predict: {
              ask: "A key that lived in partition 1: which partitions can its <em>new</em> events go to?",
              answer: "Only partition 1 or partition 4. The partitioner computes hash % N, and h % 6 is always either h % 3 or h % 3 + 3. Roughly half of the keys move. Old events stay where they are: Kafka never moves existing records between partitions."
            },
            code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --alter --topic ledger --partitions 6`,
            lang: "bash"
          },
          {
            text: "Produce events 4–5 for the same accounts, then run the count from step 2 again.",
            code: `for i in 4 5; do for a in 1 2 3 4 5 6; do
  echo "acc-$a:acc-$a-e$i"; done; done | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --property parse.key=true --property key.separator=:`,
            lang: "bash",
            note: "Some accounts now appear twice: count 3 in their old partition and count 2 in a new one (3, 4 or 5)."
          },
          {
            text: "Make the reorder visible. Pick an account that moved and read only its new partition (with these keys <code>acc-1</code> lands in partition 3; replace 3 if yours differs).",
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --partition 3 --offset earliest --timeout-ms 5000 \\
  --property print.key=true`,
            lang: "bash",
            note: "You see e4 and e5 with no trace of e1–e3. In a group, the member owning the new partition can apply e4 while the member owning the old partition is still behind on e3. Running producers also switch only after their next metadata refresh (<code>metadata.max.age.ms</code>, 5 minutes by default), so the change is not even instantaneous."
          },
          {
            text: "Decide how you would have avoided this, then compare with the note.",
            note: "Create topics with enough partitions for the expected growth (each partition costs file handles, memory and leader-election work, so not unlimited). If you must grow: stop producers, let consumers drain to lag 0, alter, restart. Or create a new topic with more partitions and migrate deliberately. Kafka cannot reduce the partition count."
          }
        ],
        hints: [
          { label: "Why can't Kafka just move the old records?", body: "Offsets are positions in one partition's log, and every group's committed offsets point into those logs. Moving records would invalidate all of them. Kafka keeps logs immutable and leaves the remapping problem to you." },
          { label: "Will a custom partitioner fix it?", body: "Only if it never depends on the partition count (e.g. an explicit key → partition table you maintain). Any formula that uses N moves keys when N changes." }
        ]
      }
    ],
    refs: [
      { type: "Kafka docs", name: "Introduction", url: "https://kafka.apache.org/documentation/#introduction", desc: "Events, topics, partitions, producers, consumers and guarantees in a few pages." },
      { type: "Kafka docs", name: "Quickstart", url: "https://kafka.apache.org/quickstart", desc: "The official single-node setup and console tools used in these labs." },
      { type: "Kafka docs", name: "Managing consumer groups", url: "https://kafka.apache.org/documentation/#basic_ops_consumer_group", desc: "--describe, --members and --reset-offsets explained with examples." },
      { type: "Docker Hub", name: "apache/kafka image", url: "https://hub.docker.com/r/apache/kafka", desc: "Official image: default KRaft config, environment variables and tags." },
      { type: "DDIA", name: "Ch 11 — Partitioned Logs", url: null, desc: "Log-based message brokers, consumer offsets and replay, compared with traditional queues." },
      { type: "Visualizer credit", name: "idsulik visualizer", url: "https://github.com/idsulik/kafka-concepts-visualizer", desc: "MIT-licensed visualizer; the idea of a live 'what's happening' caption comes from it (no code reused)." },
      { type: "Visualizer credit", name: "mazzini visualizer", url: "https://github.com/martin-mazzini/kafka-visualizer", desc: "Ideas for the end/committed/lag table, the slow-consumer control and keys shown on messages (no code reused)." }
    ],
    qa: [
      { q: "Why put a log between two services instead of calling directly?", a: "A direct call couples availability: if billing is down or slow, payments fail or block. A log decouples them in time: the producer appends and moves on, the consumer catches up when it can. You pay with processing that is eventual rather than immediate, one more system to operate, and the need to handle duplicates and ordering yourself." },
      { q: "How is Kafka different from a traditional queue such as RabbitMQ or SQS?", a: "A queue usually deletes a message once it is acknowledged and hands messages to whichever consumer is free. Kafka keeps the log for the retention period and each group tracks its own offset, so you can replay and many groups read independently. The trade-off: Kafka's parallelism is bound to partitions and one slow record blocks its partition, while queues are simpler for task distribution with per-message acks, routing and priorities." },
      { q: "What is an offset, and what does a group's committed offset mean?", a: "An offset is a record's position in one partition, assigned on append and never reused. The committed offset is what a consumer group has saved per partition: the next offset it will read. After a restart or rebalance the new owner resumes from it, so where you commit relative to processing decides between losing and duplicating work." },
      { q: "Kafka guarantees ordering — of what, exactly?", a: "Only within one partition: records are read in the order they were appended. Across partitions there is no order. To keep one entity's events in order, give them the same key so they land in one partition, and do not process a partition's records in parallel inside the consumer." },
      { q: "How does the producer choose a partition?", a: "An explicit partition wins. Otherwise a non-null key is hashed with murmur2 modulo the partition count, so equal keys always share a partition while the count stays the same. Without a key the default (since 3.3) is the uniform sticky partitioner: fill a batch for one partition, then switch, which spreads load over time but gives no per-entity order." },
      { q: "A topic has 3 partitions and your consumer group runs 5 consumers. What happens?", a: "Three consumers get one partition each; two get nothing and sit idle. A partition is never shared by two members of the same group, so partitions cap parallelism. Spare members still help: they take over quickly when an active member dies." },
      { q: "Two services must both receive every message from 'payments'. How?", a: "Give them different group.ids. Each group gets every partition and keeps its own offsets, so one being slow does not affect the other. If they used the same group.id they would split the partitions and each would see only part of the data." },
      { q: "What is a rebalance and why does it hurt?", a: "It is the group coordinator reassigning partitions when a member joins, leaves or misses its deadlines. With the default eager protocol every member stops consuming until the new assignment is in place, and records processed but not yet committed get re-read by the new owner. Cooperative rebalancing and static membership (group.instance.id) reduce the pause and the churn during deploys." },
      { q: "Why does increasing the partition count break ordering, and how do you avoid it?", a: "The partition is hash(key) % N, so a new N sends about half of the keys to different partitions while their old records stay in the old ones. Two consumers can then process one account's old and new events concurrently. Avoid it by over-provisioning partitions up front, or by draining (stop producers, wait for lag 0) before altering, or by migrating to a new topic; Kafka cannot shrink partitions back." },
      { q: "What does a broker hold, and what happens when one dies with replication factor 1?", a: "A broker stores partition logs and serves reads and writes for the partitions it leads. With a single copy, the partitions on the dead broker are unavailable: producers buffer and retry until delivery.timeout.ms, consumers of those partitions stall, other partitions keep working. If the disk is gone, so is the data, which is why production uses replication factor 3." },
      { q: "Why is Kafka fast even though it writes everything to disk?", a: "Writes are sequential appends, which disks and the OS page cache handle very well; producers batch and compress; consumers read sequential ranges, and without TLS the broker can send file data to the socket with zero-copy. The trade-off is that durability comes from replication across brokers rather than from fsync on every message." }
    ],
    checklist: [
      "Started single-node Kafka (KRaft) and created topics with the CLI",
      "Read committed offsets and lag with kafka-consumer-groups.sh --describe",
      "Replayed a topic by resetting a group's offsets, and saw a second group read independently",
      "Verified that equal keys share a partition and un-keyed messages do not",
      "Saw idle members when a group had more consumers than partitions",
      "Reproduced the per-key order break after adding partitions",
      "Can explain topic, partition, offset, key, consumer group, rebalance and broker without notes"
    ]
  },

  // ──────────────────────────────────────────────────────────────
  // WEEK 18 — RELIABILITY IN PRACTICE
  // ──────────────────────────────────────────────────────────────
  {
    id: "kafka-w18", num: "Week 18", module: "kafka",
    title: "Kafka: reliability in practice",
    subtitle: "Replication, offset commits, retries and dead letters: where messages get lost or duplicated",
    hours: 12, tagClasses: ["tag-kafka", "tag-time"], tagLabels: ["Kafka", "~12 hours"],
    objectives: [
      "Explain leader, follower, ISR and high watermark, and why consumers only read up to the high watermark",
      "Choose producer and topic settings that do not lose acknowledged messages, and state what each costs",
      "Reproduce message loss and duplication by moving the offset commit relative to processing",
      "Route a poison message to a dead-letter topic with DefaultErrorHandler, DeadLetterPublishingRecoverer and ErrorHandlingDeserializer",
      "Diagnose a rebalance loop caused by processing longer than max.poll.interval.ms, and fix it",
      "Explain what exactly-once means in Kafka and why side effects still need an idempotent consumer"
    ],
    story: "A broker in the payments cluster reboots during a kernel patch. Producers use <code>acks=1</code>: the leader had acknowledged 37 transfers that its followers had not copied yet, a follower took over as leader, and those 37 records were gone, while the producer logs said 'sent'. The same night a consumer restarted halfway through a batch and applied 200 transfers a second time, because their offsets had never been committed. Then one malformed message blocked a partition for an hour while the listener retried it again and again. Kafka was working as designed every time. Three settings and one design decision were wrong.",
    intuition: {
      analogy: "A notary with two assistants. The notary (leader) writes each contract into the master register; the assistants (followers) copy every new line into their own registers. A line counts as official (below the high watermark) only once every assistant who is keeping up (the ISR) has copied it. With acks=all, a client gets a receipt only for official lines; with acks=1 the notary hands out a receipt the moment they have written it — and if they collapse before anyone copied it, the receipt is worthless. On the reading side, a clerk works through the contracts with a bookmark: move the bookmark before doing the work and a crash skips work; move it after and a crash repeats work.",
      breaks: "Assistants who fall behind are not waited for: a follower that lags longer than <code>replica.lag.time.max.ms</code> is dropped from the ISR, so 'every assistant who is keeping up' can shrink to the notary alone unless <code>min.insync.replicas</code> forbids it. And the receipt covers Kafka only: whatever the clerk did outside — a database write, an email, an HTTP call — is not undone or de-duplicated by Kafka."
    },
    viz: ["kafka-journey"],
    terms: [
      { term: "replica", def: "A copy of one partition on one broker. <code>replication.factor</code> (usually 3) is how many copies exist, each on a different broker." },
      { term: "leader / follower", def: "For each partition one replica is the leader: it takes all writes and serves reads. Followers keep fetching from the leader and appending the same records at the same offsets." },
      { term: "ISR", def: "In-sync replicas: the leader plus the followers that have caught up recently (within <code>replica.lag.time.max.ms</code>, 30 s by default). Only ISR members can become leader when unclean election is disabled.", analogy: "the assistants keeping up" },
      { term: "high watermark", def: "The offset up to which every ISR member has the data. Consumers can only read below it, so they never see a record that a leader failover could take away.", analogy: "the 'official' line" },
      { term: "acks", def: "Producer setting: <code>0</code> do not wait, <code>1</code> wait for the leader's write, <code>all</code> wait until every ISR member has it. Default <code>all</code> since Kafka 3.0." },
      { term: "min.insync.replicas", def: "Topic or broker setting: with <code>acks=all</code>, a write is refused (NotEnoughReplicas) if the ISR is smaller than this. Default 1." },
      { term: "at-least-once", def: "Commit the offset only after processing. A crash between the two replays the record, so nothing is lost but duplicates happen. Committing first gives at-most-once: no duplicates, possible loss." },
      { term: "idempotent consumer", def: "Processing that has the same effect if it runs twice, e.g. recording each message id under a unique constraint in the same transaction as the effect. It turns at-least-once delivery into effectively-once results." },
      { term: "poison message", def: "A record that fails every time it is processed (bad data, a bug). With blocking retries it stalls its whole partition until it is skipped or parked." },
      { term: "dead-letter topic (DLT)", def: "A topic where records that keep failing are parked, with the error in headers, so the partition can move on and someone can inspect or replay them later." },
      { term: "max.poll.interval.ms", def: "Maximum time between two <code>poll()</code> calls (default 5 minutes). Exceed it and the consumer is considered stuck: it leaves the group and its partitions are reassigned." },
      { term: "idempotent producer", def: "<code>enable.idempotence=true</code> (default since Kafka 3.0): the broker discards duplicates caused by producer retries using a producer id and per-partition sequence numbers. It does not dedupe your business events." }
    ],
    ddiaFoundations: {
      chapter: "Ch 5, 8, 9, 11 (1st ed.)",
      ideas: [
        "<strong>Ch 5 — single-leader replication.</strong> All writes go to one leader and followers apply the same log in the same order. Fully synchronous replication stalls on any slow follower, fully asynchronous replication loses acknowledged writes on failover. Kafka sits in between: acks=all waits for the replicas currently in sync, and the ISR drops followers that fall too far behind.",
        "<strong>Ch 5 — failover is where data disappears.</strong> If the new leader lacks the latest writes, they are discarded, and anything that already acted on them is now inconsistent. The high watermark keeps consumers from ever seeing such writes; acks=all plus min.insync.replicas=2 makes sure an acknowledged write exists on at least two machines.",
        "<strong>Ch 8 — you cannot tell slow from dead.</strong> Over a network a paused process and a crashed one look the same, so every failure detector is a timeout, i.e. a guess. session.timeout.ms and max.poll.interval.ms are such guesses: too short and you get false failures and rebalance storms, too long and real failures take ages to recover.",
        "<strong>Ch 8 — zombies need fencing.</strong> A process that was paused may wake up still believing it owns some work. Kafka fences it: a consumer removed from the group has an old generation, so its offset commit is rejected; transactional producers carry an epoch that blocks older instances.",
        "<strong>Ch 9 and 11 — delivery guarantees come from where you record progress.</strong> Committing after the side effect gives at-least-once; exactly-once needs the effect and the progress marker committed atomically, or an effect that is idempotent. Kafka transactions provide the atomic version only for Kafka-to-Kafka pipelines; a database write or an HTTP call outside Kafka still needs idempotence."
      ],
      read: "Ch 5 'Leaders and Followers', 'Handling Node Outages'; Ch 8 'Unreliable Networks', 'Process Pauses', 'The leader and the lock' (fencing tokens); Ch 9 'Ordering Guarantees'; Ch 11 'Fault Tolerance' (exactly-once, idempotence)."
    },
    setup: {
      label: "Reference: settings that do not lose acknowledged messages",
      note: `<table class="compare-table"><thead><tr><th>Setting</th><th>Where</th><th>Value</th><th>What it buys</th><th>What it costs</th></tr></thead><tbody>
<tr><td><code>acks</code></td><td>producer</td><td><code>all</code></td><td>The ack means every ISR member has the record.</td><td>Higher produce latency: you wait for the slowest in-sync follower.</td></tr>
<tr><td><code>replication.factor</code></td><td>topic</td><td><code>3</code></td><td>Survives the loss of a broker, including during maintenance.</td><td>Three times the disk and replication traffic.</td></tr>
<tr><td><code>min.insync.replicas</code></td><td>topic / broker</td><td><code>2</code></td><td>acks=all always means at least two copies; otherwise the write is refused.</td><td>With two of three replicas down, writes fail: you trade availability for durability.</td></tr>
<tr><td><code>unclean.leader.election.enable</code></td><td>topic / broker</td><td><code>false</code> (default)</td><td>An out-of-sync replica never becomes leader, so committed data is never cut off.</td><td>If no in-sync replica survives, the partition stays offline until one returns.</td></tr>
<tr><td><code>enable.idempotence</code></td><td>producer</td><td><code>true</code> (default since 3.0)</td><td>Retries do not create duplicates or reorder records within a partition.</td><td>Requires acks=all and at most 5 in-flight requests (the defaults).</td></tr>
<tr><td>commit after processing</td><td>consumer</td><td>auto-commit off, Spring <code>ack-mode</code></td><td>No record is skipped by a crash (at-least-once).</td><td>Duplicates after crashes and rebalances: the consumer must be idempotent.</td></tr>
</tbody></table>
<div class="callout info"><div class="callout-title">Idempotent producer vs transactions</div><p>The idempotent producer removes duplicates caused by its own retries, per partition, within one producer session. Transactions (<code>transactional.id</code>, consumers with <code>isolation.level=read_committed</code>) go further: a consume-process-produce step can write its output records and its consumer offsets atomically. That is Kafka's exactly-once, and it holds only inside Kafka. A database update or an HTTP call made while processing is outside the transaction, so it still needs an idempotent consumer (week 19 covers the inbox and outbox patterns).</p></div>
<div class="callout concept"><div class="callout-title">Know the name: Spring Cloud Stream</div><p>A higher-level Spring abstraction: you write <code>java.util.function.Consumer</code>/<code>Function</code> beans and bind them to topics in configuration, with a binder for Kafka (or RabbitMQ). It removes boilerplate and has its own retry and DLQ settings. The trade-off: one more layer between you and the Kafka client, so deep tuning and debugging go through its abstractions. Always set a consumer <code>group</code> there; without one you get an anonymous group that starts at the latest offset.</p></div>`
    },
    labs: [
      {
        num: 1, title: "Commit before or after processing: loss vs duplicates",
        goal: "Crash a Spring Kafka consumer at a chosen record and see that committing first loses the record while committing after processing delivers it twice.",
        setup: {
          desc: "Same Kafka and helpers as week 17 (<code>./labs/lab.sh up kafka</code>; define <code>kbin</code>/<code>kit</code> in each terminal). Use the starter app in <code>labs/starter</code>, which already has spring-kafka and the bootstrap server. Put the classes in a new package under <code>com.banking.app</code> (the examples assume <code>com.banking.app.w18</code>) and the YAML in <code>labs/starter/src/main/resources/application-lab.yml</code>. Run it from the repository root with <code>./labs/lab.sh app kafka,lab</code> (Windows: <code>.\\labs\\lab.ps1 app \"kafka,lab\"</code>).",
          steps: [
            { text: "A topic with one partition keeps the output easy to follow:", code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic pay-commit --partitions 1 --replication-factor 1`, lang: "bash" },
            { text: "<code>application-lab.yml</code> — the container commits only when the listener calls <code>acknowledge()</code>:", code: `spring:
  kafka:
    consumer:
      group-id: ledger
      auto-offset-reset: earliest
      enable-auto-commit: false
    listener:
      ack-mode: manual_immediate
lab:
  mode: commit-after
  crash-on: none`, lang: "yaml" },
            { text: "The listener. <code>Runtime.halt</code> kills the JVM without shutdown hooks, like <code>kill -9</code>, so nothing gets a chance to commit on the way out:", code: `@Component
public class LedgerListener {

    @Value("\${lab.mode}") String mode;
    @Value("\${lab.crash-on}") String crashOn;

    @KafkaListener(topics = "pay-commit")
    public void on(ConsumerRecord<String, String> rec, Acknowledgment ack) {
        if (mode.equals("commit-first")) {
            ack.acknowledge();
            crashIf(rec);
            process(rec);
        } else {
            process(rec);
            crashIf(rec);
            ack.acknowledge();
        }
    }

    private void process(ConsumerRecord<String, String> rec) {
        System.out.println("PROCESSED " + rec.value()
            + " offset=" + rec.offset());
    }

    private void crashIf(ConsumerRecord<String, String> rec) {
        if (rec.value().equals(crashOn)) {
            System.out.println("CRASH while handling " + rec.value());
            Runtime.getRuntime().halt(1);
        }
    }
}`, lang: "java" }
          ]
        },
        explore: [
          {
            text: "Produce five payments.",
            code: `printf 'pay-1\\npay-2\\npay-3\\npay-4\\npay-5\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic pay-commit`,
            lang: "bash"
          },
          {
            text: "Run in commit-first mode with a crash on pay-3, then run again without the crash. Environment variables override <code>lab.mode</code> and <code>lab.crash-on</code> through Spring's relaxed binding.",
            predict: {
              ask: "Across both runs, which payments are printed as PROCESSED?",
              answer: "pay-1, pay-2, pay-4, pay-5. pay-3's offset was committed and then the JVM died before processing it; the second run starts after it. pay-3 is lost, silently: no error anywhere. This is at-most-once."
            },
            code: `LAB_MODE=commit-first LAB_CRASHON=pay-3 ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'
LAB_MODE=commit-first ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'`,
            lang: "bash",
            note: "Stop the second run with Ctrl-C once it has printed pay-5."
          },
          {
            text: "Ask Kafka what it thinks happened.",
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group ledger`,
            lang: "bash",
            note: "CURRENT-OFFSET 5, LAG 0. From Kafka's point of view the group is perfectly up to date. Lag never reveals this kind of loss; only reconciling your side effects does."
          },
          {
            text: "Produce pay-6 to pay-10 and repeat the experiment in commit-after mode, crashing on pay-8.",
            predict: {
              ask: "What happens to pay-8 across the two runs?",
              answer: "It is processed twice: PROCESSED pay-8 appears in both runs. Its effect happened, but the offset was not committed before the crash, so the restarted consumer reads it again. Nothing is lost; duplicates are the price of at-least-once."
            },
            code: `printf 'pay-6\\npay-7\\npay-8\\npay-9\\npay-10\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic pay-commit
LAB_MODE=commit-after LAB_CRASHON=pay-8 ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'
LAB_MODE=commit-after ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'`,
            lang: "bash"
          },
          {
            text: "Think through auto-commit without running it: <code>enable.auto.commit=true</code> makes the Kafka client commit on a timer from inside <code>poll()</code>.",
            predict: {
              ask: "The listener hands each record to a thread pool and returns immediately. The app is killed while ten records are still queued in the pool. What happens to them?",
              answer: "They are lost. The next poll() committed their offsets although no work had been done. With synchronous processing, auto-commit only commits records returned by earlier polls, which is roughly at-least-once; asynchronous hand-off turns it into at-most-once. That is why Spring Kafka's container disables auto-commit unless you enable it explicitly, and commits according to ack-mode."
            }
          },
          {
            text: "Make duplicates harmless with an idempotent consumer. Sketch it before revealing: a table of processed message ids with a unique key, written in the same database transaction as the effect.",
            reveal: true,
            code: `CREATE TABLE processed_message (
  consumer_group text NOT NULL,
  message_id     text NOT NULL,
  processed_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer_group, message_id)
);

INSERT INTO processed_message (consumer_group, message_id)
VALUES ('ledger', 'pay-8')
ON CONFLICT DO NOTHING;`,
            lang: "sql",
            note: "Run the INSERT in the same transaction as the business update. If it inserted 0 rows, the message was already processed: skip the effect. Acknowledge only after the transaction commits. A replay then hits the primary key and changes nothing. This is the inbox idea; week 19 covers it properly, including what to use as the message id."
          }
        ],
        hints: [
          { label: "The app reads nothing", body: "The group <code>ledger</code> may already be at the end. Describe it; reset with <code>--reset-offsets --to-earliest --execute</code> while the app is stopped." },
          { label: "Spring ack modes in one line each", body: "<code>BATCH</code> (default): commit after all records of a poll are processed. <code>RECORD</code>: after each record. <code>MANUAL</code> / <code>MANUAL_IMMEDIATE</code>: when you call <code>acknowledge()</code> (queued until the end of the batch vs committed at once)." },
          { label: "Running without the lab kit", body: "From <code>labs/starter</code>: <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=kafka,lab</code> with the same environment variables. In PowerShell set them first: <code>$env:LAB_MODE=\"commit-first\"</code>." }
        ]
      },
      {
        num: 2, title: "Poison message → dead-letter topic",
        goal: "Retry a failing record a bounded number of times, park it on a dead-letter topic, keep the partition moving, and handle records that cannot even be deserialized.",
        setup: {
          desc: "Same Kafka and starter app. Delete the lab 1 listener, then replace <code>application-lab.yml</code> with the one below (adjust <code>com.banking.app.w18</code> if you used another package). Run with <code>./labs/lab.sh app kafka,lab</code>.",
          steps: [
            { text: "Topics. The recoverer publishes to <code>&lt;topic&gt;-dlt</code> (older Spring Kafka versions used <code>.DLT</code>), to the same partition number as the original, so the DLT needs at least as many partitions:", code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments-in --partitions 3 --replication-factor 1
kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments-in-dlt --partitions 3 --replication-factor 1`, lang: "bash" },
            { text: "<code>application.yml</code>: JSON values, wrapped in <code>ErrorHandlingDeserializer</code> so that bad bytes become an error the container can handle:", code: `spring:
  kafka:
    consumer:
      group-id: billing
      auto-offset-reset: earliest
      value-deserializer: org.springframework.kafka.support.serializer.ErrorHandlingDeserializer
      properties:
        "[spring.deserializer.value.delegate.class]": org.springframework.kafka.support.serializer.JsonDeserializer
        "[spring.json.value.default.type]": com.banking.app.w18.Payment
        "[spring.json.use.type.headers]": false
    producer:
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer`, lang: "yaml" },
            { text: "The payload, the listener and the error handler. Spring Boot plugs a <code>CommonErrorHandler</code> bean into its auto-configured listener container factory:", code: `public record Payment(String id, long amount) {}

@Component
public class PaymentListener {

    @KafkaListener(topics = "payments-in")
    public void on(Payment p) {
        if (p.amount() <= 0) {
            throw new IllegalArgumentException("bad amount " + p);
        }
        System.out.println("PROCESSED " + p);
    }
}

@Configuration
public class KafkaErrorConfig {

    @Bean
    DefaultErrorHandler errorHandler(KafkaOperations<Object, Object> tpl) {
        var recoverer = new DeadLetterPublishingRecoverer(tpl);
        return new DefaultErrorHandler(recoverer, new FixedBackOff(1000L, 2L));
    }
}`, lang: "java" }
          ]
        },
        explore: [
          {
            text: "Start the app, then produce three payments for one account; the middle one is invalid. The key separator is <code>|</code> because JSON contains colons.",
            code: `printf '%s\\n' 'acc-1|{"id":"p1","amount":100}' \\
  'acc-1|{"id":"p2","amount":-5}' 'acc-1|{"id":"p3","amount":70}' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in --property parse.key=true --property key.separator='|'`,
            lang: "bash"
          },
          {
            text: "Watch the application log.",
            predict: {
              ask: "With <code>FixedBackOff(1000, 2)</code>, how many times is p2 attempted, and when is p3 processed?",
              answer: "Three attempts (the first try plus two retries) about a second apart, then the recoverer publishes p2 to payments-in-dlt and the container commits past it. Only then is p3 processed. p3 waited because these retries are blocking: same partition, same thread. Order is preserved, at the cost of stalling the partition during retries."
            },
            note: "No stack trace appears during the retries: look for <code>Seeking to offset</code> lines about a second apart, then <code>PROCESSED</code> for p3."
          },
          {
            text: "Read the dead-letter topic with its headers.",
            code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in-dlt --from-beginning --timeout-ms 5000 \\
  --property print.key=true --property print.headers=true \\
  | LC_ALL=C tr ',' '\\n' \\
  | grep -aE 'kafka_dlt-(original-topic|exception-message)|acc-'`,
            lang: "bash",
            note: "Headers such as <code>kafka_dlt-original-topic</code>, <code>kafka_dlt-original-partition</code>, <code>kafka_dlt-original-offset</code> and <code>kafka_dlt-exception-message</code> say where the record came from and why it failed: everything you need to inspect, fix and replay it later. The filter is there because one header holds the whole stack trace (drop the last two lines to see everything); partition and offset headers are binary numbers, so they print as unreadable bytes. The key and value end the line after the last header."
          },
          {
            text: "Validation errors never succeed on retry, so do not retry them. Add one line to the error handler bean, restart, and send another invalid payment.",
            code: `var handler = new DefaultErrorHandler(recoverer,
    new FixedBackOff(1000L, 2L));
handler.addNotRetryableExceptions(IllegalArgumentException.class);
return handler;`,
            lang: "java",
            note: "The record goes to the DLT on the first failure. Classify failures: bad data and bugs are not retryable; timeouts and temporary unavailability are."
          },
          {
            text: "Now send a record that is not JSON at all.",
            predict: {
              ask: "Where does this one fail, and how many times will it be retried?",
              answer: "It fails in the deserializer, inside poll(), before your listener runs. ErrorHandlingDeserializer catches it and passes the container a record carrying a DeserializationException, which DefaultErrorHandler treats as not retryable: it goes straight to the DLT with the original bytes. Without the wrapper the exception surfaces from poll() itself, outside the normal retry-and-recover path, which historically left the consumer failing on the same offset over and over: the classic poison pill."
            },
            code: `printf '%s\\n' 'acc-2|{not json' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in --property parse.key=true --property key.separator='|'`,
            lang: "bash"
          },
          {
            text: "Read about the non-blocking alternative, do not run it: <code>@RetryableTopic</code> moves a failing record to retry topics with delays, so the main partition keeps flowing.",
            code: `@RetryableTopic(attempts = "4", backoff = @Backoff(delay = 1000))
@KafkaListener(topics = "payments-in")
public void on(Payment p) { /* ... */ }`,
            lang: "java",
            note: "Trade-off: while p2 waits in a retry topic, p3 for the same account is processed first, so per-key order is broken. Use blocking retries when order matters (balances, state changes); non-blocking retries when throughput matters and records are independent."
          }
        ],
        hints: [
          { label: "The DLT value looks encoded", body: "For a record that failed deserialization, the recoverer publishes the original bytes, and our template's JsonSerializer writes a byte array as a JSON (base64) string. In production give the recoverer a template whose serializer passes byte[] through, e.g. Spring's <code>DelegatingByTypeSerializer</code>." },
          { label: "The DLT is empty or has the wrong partitions", body: "The default destination is <code>payments-in-dlt</code>, same partition number. If you did not create it with at least as many partitions as <code>payments-in</code>, the broker auto-creates it with one partition, and the recoverer logs a WARN <code>Destination resolver returned non-existent partition</code> and lets the producer pick one." },
          { label: "Imports", body: "<code>org.springframework.kafka.listener.DefaultErrorHandler</code>, <code>org.springframework.kafka.listener.DeadLetterPublishingRecoverer</code>, <code>org.springframework.kafka.core.KafkaOperations</code>, <code>org.springframework.util.backoff.FixedBackOff</code>." }
        ]
      },
      {
        num: 3, title: "Slow processing → rebalance loop",
        goal: "Make processing exceed max.poll.interval.ms, watch the consumer leave the group and reprocess the same records forever, then fix it.",
        setup: {
          desc: "Same Kafka and starter app. Delete the lab 2 classes, then replace <code>application-lab.yml</code> again. Run with <code>./labs/lab.sh app kafka,lab</code>.",
          steps: [
            { code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic slow-jobs --partitions 1 --replication-factor 1`, lang: "bash" },
            { text: "Five records per poll and a 10-second budget between polls:", code: `spring:
  kafka:
    consumer:
      group-id: slow
      auto-offset-reset: earliest
      max-poll-records: 5
      properties:
        "[max.poll.interval.ms]": 10000`, lang: "yaml" },
            { text: "Each job takes three seconds:", code: `@Component
public class SlowListener {

    @KafkaListener(topics = "slow-jobs")
    public void on(String job) throws InterruptedException {
        System.out.println("START " + job);
        Thread.sleep(3000);
        System.out.println("DONE  " + job);
    }
}`, lang: "java" }
          ]
        },
        explore: [
          {
            text: "Produce ten jobs, then start the app.",
            code: `printf 'job-%s\\n' 1 2 3 4 5 6 7 8 9 10 | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic slow-jobs`,
            lang: "bash"
          },
          {
            text: "Watch the log for a minute.",
            predict: {
              ask: "Five records per poll, three seconds each, max.poll.interval.ms = 10 s. What does the log show after a minute?",
              answer: "job-1 to job-5 over and over. After 10 s without a poll the client leaves the group (a WARN that the consumer poll timeout has expired). The commit at the end of the batch fails with a CommitFailedException because the member is no longer part of the group. On the next poll it rejoins, gets the partition back, and starts again from the last committed offset. No progress, and every record is processed many times."
            }
          },
          {
            text: "Look at the group from Kafka's side while the loop runs. Repeat the commands a few times.",
            code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group slow --state
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group slow`,
            lang: "bash",
            note: "STATE keeps moving between Stable, Empty (the only member just left) and the rebalancing states, and nothing is ever committed: LOG-END-OFFSET stays 10 while CURRENT-OFFSET and LAG show <code>-</code> (if the group had committed before, LAG would sit flat). Constant rebalancing with flat lag is the signature of this bug."
          },
          {
            text: "Fix it by fitting a poll's work inside the budget: set <code>max-poll-records: 2</code> (2 × 3 s = 6 s < 10 s), restart, and watch jobs 1–10 complete once.",
            code: `spring:
  kafka:
    consumer:
      max-poll-records: 2`,
            lang: "yaml",
            note: "Other fixes and their costs: raise max.poll.interval.ms (the default is 5 minutes) — a genuinely stuck consumer is then detected later; make processing faster or move slow I/O elsewhere; avoid handing records to another thread just to keep polling unless you also pause the partitions and commit correctly, or you are back to losing records."
          },
          {
            text: "Contrast the two timeouts that remove a consumer from its group.",
            note: "<code>session.timeout.ms</code> (45 s by default since 3.0) is checked against heartbeats from a background thread: it detects a dead process or a network partition. <code>max.poll.interval.ms</code> is checked against your poll loop: it detects a live process that is stuck in processing. Long GC pauses can trip the first; slow listeners trip the second."
          },
          {
            text: "Know the names for production: rebalances during every deploy are reduced by static membership (<code>group.instance.id</code>, a restarting member gets its partitions back without a rebalance if it returns within the session timeout) and by the cooperative-sticky assignor (only the partitions that must move are revoked)."
          }
        ],
        hints: [
          { label: "I do not see the loop", body: "Check that <code>max-poll-records</code> and <code>max.poll.interval.ms</code> were applied: Spring logs the full consumer config at startup. Also make sure the group did not already commit past the jobs: describe it." },
          { label: "Which setting goes where in Spring Boot", body: "Common client settings have dedicated keys (<code>spring.kafka.consumer.max-poll-records</code>); anything else goes under <code>spring.kafka.consumer.properties</code> with the exact Kafka name in brackets." }
        ]
      }
    ],
    refs: [
      { type: "Kafka docs", name: "Replication design", url: "https://kafka.apache.org/documentation/#replication", desc: "Leaders, followers, ISR, committed messages and unclean leader election, from the source." },
      { type: "Kafka docs", name: "Producer configs", url: "https://kafka.apache.org/documentation/#producerconfigs", desc: "acks, enable.idempotence, delivery.timeout.ms and their defaults." },
      { type: "Kafka docs", name: "Consumer configs", url: "https://kafka.apache.org/documentation/#consumerconfigs", desc: "max.poll.interval.ms, session.timeout.ms, enable.auto.commit, isolation.level." },
      { type: "Spring Kafka", name: "Reference guide", url: "https://docs.spring.io/spring-kafka/reference/", desc: "Listener containers, ack modes, DefaultErrorHandler, DeadLetterPublishingRecoverer, ErrorHandlingDeserializer, retry topics." },
      { type: "Confluent docs", name: "Kafka replication", url: "https://docs.confluent.io/kafka/design/replication.html", desc: "Clear wording of 'committed = in all ISR replicas' and what a new leader can and cannot have." },
      { type: "DDIA", name: "Ch 5 and Ch 11", url: null, desc: "Leader failover and lost writes; fault tolerance, exactly-once and idempotence in stream processing." },
      { type: "Visualizer credit", name: "Aiven Kafka visualizer", url: "https://aiven.io/tools/kafka-visualization", desc: "Ideas for drawing replica copies and the slow/normal/fast speed selector (no code reused)." },
      { type: "Visualizer credit", name: "sandeepkv93 visualizer", url: "https://sandeepkv93.github.io/distributed-systems-visualizer", desc: "Idea of step controls with a high-watermark marker advancing as followers catch up (no code reused)." }
    ],
    qa: [
      { q: "What are the leader, the followers and the ISR of a partition?", a: "The leader is the replica that takes all writes and serves reads; followers fetch from it and append the same records at the same offsets. The ISR is the leader plus the followers that have caught up within replica.lag.time.max.ms. Only ISR members are eligible to become leader (with unclean election off), which is why the ISR size is the real measure of how safe your data is right now." },
      { q: "What is the high watermark, and why can consumers only read up to it?", a: "It is the offset up to which every ISR member has the data. Records above it exist only on some replicas and could vanish if the leader fails and a follower without them takes over. If consumers could read them, they might act on a record that then disappears from the log, so Kafka only exposes what is guaranteed to survive a failover." },
      { q: "acks=1 vs acks=all: what can you lose with acks=1?", a: "With acks=1 the leader acknowledges as soon as it has written the record locally. If it crashes before any follower copied it, a follower becomes leader without that record and the producer was already told it succeeded: silent loss. acks=all waits for all ISR members, costing extra latency of one replication round trip." },
      { q: "Why min.insync.replicas=2 with replication.factor=3, and what does it cost?", a: "acks=all only waits for the replicas currently in the ISR; if followers fall behind, the ISR can shrink to the leader alone and acks=all quietly becomes acks=1. min.insync.replicas=2 refuses writes in that situation, so an acknowledged write is always on two machines. The cost is availability: if two of the three replicas are down, producers get NotEnoughReplicas errors instead of writing." },
      { q: "What is unclean leader election, and why is it disabled by default?", a: "It lets a replica that is not in the ISR become leader when no in-sync replica is alive. That replica is missing recent committed records, and the log is cut back to what it has, so acknowledged data is lost. Disabled, the partition stays offline until an in-sync replica returns: you choose consistency over availability, which is right for payments." },
      { q: "At-most-once vs at-least-once: what decides which one you get?", a: "Where the offset commit happens relative to the side effect. Commit first and a crash skips the record (at-most-once); commit after and a crash replays it (at-least-once). Most systems choose at-least-once and make processing idempotent, because a duplicate can be detected while a lost record usually cannot." },
      { q: "Your consumer is at-least-once. How do you stop duplicates from double-charging?", a: "Make processing idempotent: record each message id (or a business key such as a payment id) under a unique constraint in the same database transaction as the effect, and skip when the insert conflicts. Commit the offset after the transaction. That gives effectively-once results without relying on Kafka transactions, which do not cover your database anyway." },
      { q: "What is a poison message and how do you keep it from blocking a partition?", a: "A record that fails every time, for example bad data or a bug. With blocking retries it stalls everything behind it in its partition. Bound the retries (DefaultErrorHandler with a BackOff), skip retries for non-retryable errors, and publish the record to a dead-letter topic with DeadLetterPublishingRecoverer; wrap the deserializer in ErrorHandlingDeserializer so records that cannot even be parsed take the same path." },
      { q: "Blocking retries vs @RetryableTopic: what is the trade-off?", a: "Blocking retries keep the record in place, so order within the partition is preserved, but the partition stalls for the whole retry period. @RetryableTopic moves the record to delayed retry topics and lets the partition continue, which keeps throughput but lets later records for the same key overtake it. Use blocking for state that must change in order, non-blocking for independent events." },
      { q: "How does slow processing cause a rebalance, and how do you fix it?", a: "If the time between two poll() calls exceeds max.poll.interval.ms, the client assumes the poll loop is stuck and leaves the group; its partitions move, its commit fails, and the records are processed again — possibly in an endless loop. Fix by reducing max.poll.records, speeding up processing, or raising the interval (which delays detection of truly stuck consumers). Do not confuse it with session.timeout.ms, which detects dead processes via heartbeats." },
      { q: "Does Kafka give you exactly-once?", a: "Within Kafka, yes: idempotent producers plus transactions let a consume-transform-produce step commit its output and its input offsets atomically, and read_committed consumers see only committed results. As soon as processing touches something outside Kafka, such as a database or an HTTP API, that side effect is not part of the transaction, so you are back to at-least-once and need an idempotent consumer." },
      { q: "What does the idempotent producer protect against, and what not?", a: "It stops producer retries from writing the same record twice or out of order within a partition: the broker tracks a producer id and sequence number per partition. It does not help if your application calls send() twice for the same business event, or after the producer restarts with a new id; that needs business-level deduplication." }
    ],
    checklist: [
      "Can draw leader, followers, ISR and high watermark and explain what acks=1 can lose",
      "Know the no-loss settings (acks, replication.factor, min.insync.replicas, unclean election, idempotence) and what each costs",
      "Reproduced loss with commit-before-processing and duplicates with commit-after-processing",
      "Sketched an idempotent consumer with a processed-message table",
      "Sent a poison message to a dead-letter topic and read its headers",
      "Reproduced and fixed a max.poll.interval.ms rebalance loop",
      "Can explain why exactly-once stops at Kafka's boundary"
    ]
  }

  ] // end kafka.weeks
}
