// ================================================================
// MODULE 7 — KAFKA
// ================================================================
export default {
  id: "kafka",
  title: "Kafka",
  color: "#b45309",
  tagClass: "tag-kafka",
  icon: "📨",
  desc: "Kafka from first principles to production reliability: the log, partitions, keys, consumer groups, replication, offset commits and failure handling.",
  weeks: [
    {
      id: "kafka-w17",
      num: "Week 17",
      module: "kafka",
      title: "Kafka: from log to cluster",
      subtitle: "Topics, partitions, keys, consumer groups and brokers, one idea at a time",
      hours: 12,
      tagClasses: ["tag-kafka", "tag-time"],
      tagLabels: ["Kafka", "~12 hours"],
      objectives: [
        "Explain why a log survives outages that break direct calls",
        "Inspect and rewind committed offsets with kafka-consumer-groups.sh",
        "Predict a keyed message's partition and why order holds there",
        "Reproduce the order break caused by adding partitions"
      ],
      story: "At 2am billing is down and 2,000 payment calls fail. A queue helps, until a fee bug needs yesterday's messages replayed and the queue deleted them. Try the five diagrams below.",
      intuition: {
        analogy: "A shared ledger. Clerks only add lines at the bottom. Each reader keeps a bookmark, so reading removes nothing and anyone can rewind.",
        breaks: "Old segments are deleted after retention, so you can replay only what is still kept."
      },
      viz: ["kafka-log", "kafka-partitions", "kafka-keys", "kafka-groups", "kafka-brokers"],
      terms: [
        {
          term: "topic",
          def: "A named stream of messages, like <code>payments</code>. Its data lives in partitions."
        },
        { term: "offset", def: "A message's position in a partition: 0, 1, 2. Never reused." },
        { term: "partition", def: "One ordered, append-only log. Order and parallelism are counted per partition." },
        { term: "key", def: "Hashed to pick the partition, so equal keys share one and stay ordered." },
        {
          term: "consumer group",
          def: "Consumers sharing a <code>group.id</code>. One member per partition; offsets are per group."
        },
        {
          term: "rebalance",
          def: "Partitions get reassigned when a member joins, leaves or dies. Everyone pauses meanwhile."
        },
        { term: "lag", def: "Log end offset minus committed offset: messages still waiting. Alert on it." },
        { term: "broker", def: "A Kafka server that stores partitions and serves reads and writes." }
      ],
      ddiaFoundations: {
        chapter: "Ch 3, 6, 11",
        ideas: [
          "An append-only log is fast on disk and trivial to replay.",
          "Log brokers keep messages; you gain replay, but one slow record blocks its partition.",
          "Hash-by-key keeps per-key order, but changing the partition count remaps keys."
        ],
        read: "Chapters 3, 6 and 11"
      },
      labs: [
        {
          num: 1,
          title: "The log: offsets, bookmarks and replay",
          goal: "Produce, read as a group, inspect lag, then rewind to replay.",
          setup: {
            desc: "Single-node Kafka (KRaft) from the lab kit; bash or zsh.",
            steps: [
              {
                text: "Start Kafka; it listens on <code>localhost:9092</code>.",
                code: "./labs/lab.sh up kafka",
                lang: "bash"
              },
              {
                text: "Define two helpers in every terminal you open.",
                code: `kbin() { docker exec -i kafka-lab /opt/kafka/bin/"$@"; }
kit()  { docker exec -it kafka-lab /opt/kafka/bin/"$@"; }`,
                lang: "bash"
              },
              {
                text: "Check the broker answers; empty output is fine.",
                code: "kbin kafka-topics.sh --bootstrap-server localhost:9092 --list",
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Create a topic with one partition, so the whole topic is one log.",
              code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments --partitions 1 --replication-factor 1`,
              lang: "bash",
              note: "One replica because there is one broker; production uses 3."
            },
            {
              text: "Append five messages.",
              code: `printf 'pay-1\\npay-2\\npay-3\\npay-4\\npay-5\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments`,
              lang: "bash"
            },
            {
              text: "Read the whole log with offsets, then run the same command again.",
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --from-beginning --timeout-ms 5000 \\
  --property print.offset=true`,
              lang: "bash",
              note: "Same offsets 0–4 both times: reading removes nothing. A TimeoutException on exit is normal."
            },
            {
              text: "Read as consumer group <code>billing</code>, twice.",
              predict: {
                ask: "How many messages does the <em>second</em> run print?",
                answer: "None. The first run committed offset 5, so the second starts at 5 and finds nothing."
              },
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group billing --from-beginning --timeout-ms 5000`,
              lang: "bash"
            },
            {
              text: "Inspect the group's offsets, add three messages, then inspect again.",
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing
printf 'pay-6\\npay-7\\npay-8\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
              lang: "bash",
              note: "LAG goes 0 to 3: nothing was lost while billing was away. Alert on LAG."
            },
            {
              text: "Rewind the group: preview with <code>--dry-run</code>, apply with <code>--execute</code>, then consume again.",
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --group billing --topic payments --reset-offsets --to-earliest --dry-run
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --group billing --topic payments --reset-offsets --to-earliest --execute
kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group billing --timeout-ms 5000`,
              lang: "bash",
              note: "All eight messages again: this is how you reprocess after a bug fix. Reset needs an idle group."
            },
            {
              text: "Start a second group, <code>audit</code>, then describe <code>billing</code> again.",
              predict: {
                ask: "Does <code>audit</code> see old messages, and do billing's offsets move?",
                answer: "Audit sees all eight; billing's offsets stay put. Each group has independent offsets."
              },
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments --group audit --from-beginning --timeout-ms 5000
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
              lang: "bash"
            }
          ],
          hints: [
            {
              label: "Reset fails: the group is not inactive",
              body: "Stop every consumer in that group, then retry. Kafka will not move offsets under a running member."
            },
            {
              label: "Where are committed offsets stored?",
              body: "In the internal topic <code>__consumer_offsets</code>, keyed by group, topic and partition."
            },
            {
              label: "Nothing comes back at all",
              body: "Check the container runs with <code>docker ps</code> and wait a few seconds. If a group reads nothing, describe it: it probably committed past the end."
            }
          ]
        },
        {
          num: 2,
          title: "Keys, partitions and consumer group assignment",
          goal: "See equal keys share a partition and groups split partitions among consumers.",
          setup: {
            desc: "Kafka and helpers from lab 1 still running; open up to six terminals.",
            steps: [
              {
                text: "Create a three-partition topic:",
                code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic transfers --partitions 3 --replication-factor 1`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Produce keyed events; the text before the colon is the key.",
              code: `printf '%s\\n' acc-1:open acc-2:open acc-3:open \\
  acc-1:deposit acc-2:deposit acc-1:withdraw | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --property parse.key=true --property key.separator=:`,
              lang: "bash"
            },
            {
              text: "Read everything back with partition, key and offset.",
              predict: {
                ask: "Where do acc-1's three events land, and in what order?",
                answer: "One partition, in send order. The same key always hashes to the same partition."
              },
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --from-beginning --timeout-ms 5000 \\
  --property print.partition=true --property print.key=true \\
  --property print.offset=true`,
              lang: "bash"
            },
            {
              text: "Produce six messages without a key and read them back.",
              predict: {
                ask: "Where do six un-keyed messages in one burst go?",
                answer: "Often one partition: the sticky partitioner fills one batch before switching. No per-entity order."
              },
              code: `printf 'n1\\nn2\\nn3\\nn4\\nn5\\nn6\\n' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic transfers`,
              lang: "bash"
            },
            {
              text: "Terminal A: run one consumer in group <code>billing</code>. Terminal B: describe the group's members.",
              code: `kit kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic transfers --group billing
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing --members`,
              lang: "bash",
              note: "One member owns all 3 partitions."
            },
            {
              text: "Start two more consumers and describe, then start two more (five total).",
              predict: {
                ask: "With five consumers and three partitions, what does describe show?",
                answer: "Three members own one partition each; two have zero. Partitions cap a group's parallelism."
              },
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing --members`,
              lang: "bash"
            },
            {
              text: "Stop one active consumer with Ctrl-C and describe immediately.",
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group billing`,
              lang: "bash",
              note: "Its partition moves to another member, resuming from the committed offset. A crash waits for <code>session.timeout.ms</code>."
            }
          ],
          hints: [
            {
              label: "How exactly is the partition chosen?",
              body: "An explicit partition wins. With a key: <code>murmur2(key) % numPartitions</code>. Without a key: the sticky partitioner picks per batch."
            },
            {
              label: "Spring equivalent of 'more consumers'",
              body: "<code>@KafkaListener(concurrency = \"3\")</code> runs three consumers per instance; the partition count still caps the total."
            },
            {
              label: "Two groups, same topic",
              body: "Start a consumer with <code>--group audit</code>: it gets all three partitions. Groups never share partitions."
            }
          ]
        },
        {
          num: 3,
          title: "Adding partitions breaks per-key order",
          goal: "Reproduce one account's events split across two partitions after adding partitions.",
          setup: {
            desc: "Same broker and helpers, with a fresh topic.",
            steps: [
              {
                code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic ledger --partitions 3 --replication-factor 1`,
                lang: "bash"
              }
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
              text: "Count events per (partition, key) and note each account's partition.",
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --from-beginning --timeout-ms 5000 \\
  --property print.partition=true --property print.key=true \\
  --property print.value=false | sort | uniq -c`,
              lang: "bash",
              note: "Each account shows count 3 in one partition."
            },
            {
              text: "Grow the topic from 3 to 6 partitions.",
              predict: {
                ask: "A key in partition 1: where can its new events go?",
                answer: "Partition 1 or 4 only. About half the keys move; old events stay where they are."
              },
              code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --alter --topic ledger --partitions 6`,
              lang: "bash"
            },
            {
              text: "Produce events 4–5 for the same accounts, then rerun the count.",
              code: `for i in 4 5; do for a in 1 2 3 4 5 6; do
  echo "acc-$a:acc-$a-e$i"; done; done | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --property parse.key=true --property key.separator=:`,
              lang: "bash",
              note: "Some accounts now appear twice: 3 events in the old partition, 2 in a new one."
            },
            {
              text: "Read only the new partition of an account that moved (acc-1 lands in partition 3 here; adjust yours).",
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic ledger --partition 3 --offset earliest --timeout-ms 5000 \\
  --property print.key=true`,
              lang: "bash",
              note: "e4 and e5 appear without e1–e3: two consumers may process one account out of order."
            },
            {
              text: "Decide how you would have avoided this, then compare.",
              note: "Over-provision partitions up front, or drain to lag 0 before altering. Kafka cannot reduce partitions."
            }
          ],
          hints: [
            {
              label: "Why can't Kafka just move the old records?",
              body: "Offsets are positions in one partition's log, and committed offsets point into them. Moving records would invalidate every offset."
            },
            {
              label: "Will a custom partitioner fix it?",
              body: "Only if it ignores the partition count, such as an explicit key-to-partition table. Any formula using N moves keys when N changes."
            }
          ]
        }
      ],
      refs: [
        {
          type: "Kafka docs",
          name: "Introduction",
          url: "https://kafka.apache.org/documentation/#introduction",
          desc: "Events, topics, partitions, producers and consumers in a few pages."
        },
        {
          type: "Kafka docs",
          name: "Managing consumer groups",
          url: "https://kafka.apache.org/documentation/#basic_ops_consumer_group",
          desc: "--describe, --members and --reset-offsets with examples."
        },
        {
          type: "Visualizer credit",
          name: "idsulik kafka-concepts-visualizer",
          url: "https://github.com/idsulik/kafka-concepts-visualizer",
          desc: "Inspired the live 'what's happening' caption (no code reused)."
        },
        {
          type: "Visualizer credit",
          name: "martin-mazzini kafka-visualizer",
          url: "https://github.com/martin-mazzini/kafka-visualizer",
          desc: "Inspired the lag table and keys on messages."
        }
      ],
      qa: [
        {
          q: "Why put a log between two services?",
          a: "Calls couple availability: if billing is down, payments fail. A log decouples them in time. You pay with eventual processing and handling duplicates and ordering yourself."
        },
        {
          q: "How is Kafka different from RabbitMQ or SQS?",
          a: "Kafka keeps messages for the retention period and each group tracks its own offset, so you can replay. You pay with parallelism capped by partitions and one slow record blocking its partition."
        },
        {
          q: "What is a committed offset?",
          a: "The next offset a group will read, saved per partition. A new owner resumes from it. Committing before or after processing decides whether you lose or duplicate work."
        },
        {
          q: "Kafka guarantees ordering of what, exactly?",
          a: "Only within one partition. Use the same key for one entity's events so they share a partition, and do not process that partition in parallel."
        },
        {
          q: "How does the producer choose a partition?",
          a: "An explicit partition wins; else a key is hashed with murmur2 modulo the partition count; else the sticky partitioner fills one batch per partition. Only keys give per-entity order."
        },
        {
          q: "Three partitions, five consumers in one group: what happens?",
          a: "Three consumers get one partition each; two sit idle. A partition never splits inside a group. Idle members still help by taking over when one dies."
        },
        {
          q: "What is a rebalance and why does it hurt?",
          a: "Partitions are reassigned when a member joins, leaves or dies. With the default protocol everyone stops until it finishes. Cooperative rebalancing and static membership reduce the pause."
        },
        {
          q: "Why does adding partitions break ordering?",
          a: "The partition is hash(key) % N, so a new N moves about half the keys while their old records stay behind. Drain first, or migrate to a new topic."
        },
        {
          q: "What happens when a broker with replication factor 1 dies?",
          a: "Its partitions become unavailable and their data may be lost. Other partitions keep working. Production uses replication factor 3 for this reason."
        }
      ],
      checklist: [
        "Started single-node Kafka and created topics",
        "Read committed offsets and lag with --describe",
        "Replayed a topic by resetting group offsets",
        "Verified equal keys share a partition",
        "Saw idle consumers beyond the partition count",
        "Reproduced the order break after adding partitions"
      ]
    },
    {
      id: "kafka-w18",
      num: "Week 18",
      module: "kafka",
      title: "Kafka: reliability in practice",
      subtitle: "Replication, offset commits and dead letters: where messages get lost",
      hours: 12,
      tagClasses: ["tag-kafka", "tag-time"],
      tagLabels: ["Kafka", "~12 hours"],
      objectives: [
        "Explain leader, ISR and high watermark in plain words",
        "Choose settings that never lose acknowledged messages",
        "Reproduce loss and duplicates by moving the offset commit",
        "Park poison messages and fix a rebalance loop"
      ],
      story: "At 2am a broker reboots. Producers used acks=1, so 37 acknowledged transfers vanished, and a restarted consumer applied 200 transfers twice. Try the three diagrams below.",
      intuition: {
        analogy: "A notary and two assistants copy every contract. A line is official only after the assistants copied it. A receipt before that is worthless.",
        breaks: "Assistants who lag are dropped from the ISR, so 'all' can shrink to the notary alone."
      },
      viz: ["kafka-acks", "kafka-commit", "kafka-journey"],
      terms: [
        {
          term: "leader / follower",
          def: "The leader takes all writes; followers copy its records at the same offsets."
        },
        {
          term: "ISR",
          def: "In-sync replicas: the leader plus followers that caught up recently.",
          analogy: "assistants keeping up"
        },
        {
          term: "high watermark",
          def: "Offset every ISR member has. Consumers only read below it.",
          analogy: "the 'official' line"
        },
        {
          term: "acks",
          def: "Producer wait level: <code>0</code> none, <code>1</code> leader only, <code>all</code> every ISR member."
        },
        { term: "min.insync.replicas", def: "With acks=all, writes are refused when the ISR is smaller than this." },
        {
          term: "at-least-once",
          def: "Commit after processing: crashes cause duplicates, never loss. Commit first gives at-most-once."
        },
        {
          term: "idempotent consumer",
          def: "Processing with the same effect when run twice, e.g. a unique message id."
        },
        {
          term: "dead-letter topic (DLT)",
          def: "Parking topic for poison messages that always fail, so the partition keeps moving."
        }
      ],
      ddiaFoundations: {
        chapter: "Ch 5, 8, 9, 11",
        ideas: [
          "Replication trades latency against losing acknowledged writes on failover.",
          "You cannot tell slow from dead, so every timeout is a guess.",
          "Delivery guarantees depend on where you record progress versus the side effect."
        ],
        read: "Chapters 5, 8, 9 and 11"
      },
      setup: {
        label: "Reference: no-loss settings",
        note: `<table class="compare-table"><thead><tr><th>Setting</th><th>Value</th><th>What it costs</th></tr></thead><tbody>
<tr><td><code>acks</code></td><td>producer: <code>all</code></td><td>Slower produce: waits for the slowest in-sync follower.</td></tr>
<tr><td><code>replication.factor</code></td><td>topic: <code>3</code></td><td>Three times the disk and traffic.</td></tr>
<tr><td><code>min.insync.replicas</code></td><td>topic: <code>2</code></td><td>Two replicas down means writes fail.</td></tr>
<tr><td><code>unclean.leader.election.enable</code></td><td><code>false</code> (default)</td><td>Partition stays offline if no in-sync replica survives.</td></tr>
<tr><td><code>enable.idempotence</code></td><td>producer: <code>true</code> (default)</td><td>Needs acks=all; stops retry duplicates only.</td></tr>
<tr><td><code>commit after processing</code></td><td>consumer: auto-commit off</td><td>Duplicates after crashes: consumer must be idempotent.</td></tr>
</tbody></table>
<div class="callout info"><div class="callout-title">Idempotent producer vs transactions</div><p>The idempotent producer stops its own retries from duplicating records. Transactions make consume-process-produce atomic, but only inside Kafka; databases and HTTP calls still need an idempotent consumer.</p></div>
<div class="callout concept"><div class="callout-title">Know the name: Spring Cloud Stream</div><p>Function beans bound to topics by config: less boilerplate, one more layer to debug. Always set a consumer group.</p></div>`
      },
      labs: [
        {
          num: 1,
          title: "Commit before or after processing: loss vs duplicates",
          goal: "Crash a consumer: committing first loses a record, committing after duplicates it.",
          setup: {
            desc: "Same Kafka as week 17; run with <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              {
                text: "One partition keeps the output easy to follow:",
                code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic pay-commit --partitions 1 --replication-factor 1`,
                lang: "bash"
              },
              {
                text: "Put this in <code>labs/starter/src/main/resources/application-lab.yml</code>:",
                code: `spring:
  kafka:
    consumer:
      group-id: ledger
      auto-offset-reset: earliest
      enable-auto-commit: false
    listener:
      ack-mode: manual_immediate
lab:
  mode: commit-after
  crash-on: none`,
                lang: "yaml"
              },
              {
                text: "The listener, in package <code>com.banking.app.w18</code>. <code>Runtime.halt</code> works like <code>kill -9</code>:",
                code: `@Component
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
}`,
                lang: "java"
              }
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
              text: "Run in commit-first mode crashing on pay-3, then rerun without the crash.",
              predict: {
                ask: "Across both runs, which payments print PROCESSED?",
                answer: "pay-1, 2, 4, 5. pay-3 was committed, then the JVM died: lost silently. That is at-most-once."
              },
              code: `LAB_MODE=commit-first LAB_CRASHON=pay-3 ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'
LAB_MODE=commit-first ./labs/lab.sh app kafka,lab \\
  | grep -E 'PROCESSED|CRASH'`,
              lang: "bash",
              note: "Press Ctrl-C after pay-5 prints."
            },
            {
              text: "Ask Kafka what it thinks happened.",
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group ledger`,
              lang: "bash",
              note: "LAG 0: Kafka sees a perfectly up-to-date group. Lag never reveals this loss."
            },
            {
              text: "Produce pay-6 to pay-10; repeat in commit-after mode, crashing on pay-8.",
              predict: {
                ask: "What happens to pay-8 across the two runs?",
                answer: "Processed twice: its effect ran but the offset was not committed. Duplicates are the price of at-least-once."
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
              text: "Think, don't run: <code>enable.auto.commit=true</code> commits on a timer inside <code>poll()</code>.",
              predict: {
                ask: "Records go to a thread pool; the app dies with ten queued. What happens?",
                answer: "Lost: poll() already committed their offsets. Async hand-off turns auto-commit into at-most-once."
              }
            },
            {
              text: "Make duplicates harmless: sketch a table of processed message ids with a unique key, written in the effect's transaction.",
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
              note: "Insert the id in the same transaction; 0 rows inserted means skip. Acknowledge after commit."
            }
          ],
          hints: [
            {
              label: "The app reads nothing",
              body: "The group <code>ledger</code> may already be at the end. Describe it, then reset with <code>--reset-offsets --to-earliest --execute</code> while the app is stopped."
            },
            {
              label: "Spring ack modes in one line each",
              body: "<code>BATCH</code> (default) commits after a poll's records; <code>RECORD</code> after each; <code>MANUAL</code> when you call <code>acknowledge()</code>."
            },
            {
              label: "Running without the lab kit",
              body: "From <code>labs/starter</code>: <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=kafka,lab</code> with the same environment variables."
            }
          ]
        },
        {
          num: 2,
          title: "Poison message → dead-letter topic",
          goal: "Retry a failing record twice, park it on a dead-letter topic, keep going.",
          setup: {
            desc: "Delete lab 1's listener, replace <code>application-lab.yml</code>; run with <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              {
                text: "The DLT needs at least as many partitions as the topic (recoverer publishes to <code>&lt;topic&gt;-dlt</code>):",
                code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments-in --partitions 3 --replication-factor 1
kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic payments-in-dlt --partitions 3 --replication-factor 1`,
                lang: "bash"
              },
              {
                text: "<code>application.yml</code>: JSON values wrapped in <code>ErrorHandlingDeserializer</code> so bad bytes become handleable errors:",
                code: `spring:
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
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer`,
                lang: "yaml"
              },
              {
                text: "The payload, listener and error handler:",
                code: `public record Payment(String id, long amount) {}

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
}`,
                lang: "java"
              }
            ]
          },
          explore: [
            {
              text: "Start the app, then produce three payments for one account; the middle one is invalid.",
              code: `printf '%s\\n' 'acc-1|{"id":"p1","amount":100}' \\
  'acc-1|{"id":"p2","amount":-5}' 'acc-1|{"id":"p3","amount":70}' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in --property parse.key=true --property key.separator='|'`,
              lang: "bash"
            },
            {
              text: "Watch the application log.",
              predict: {
                ask: "With FixedBackOff(1000, 2), how often is p2 tried, and when does p3 run?",
                answer: "Three tries a second apart, then p2 goes to the DLT and p3 runs. Order is kept; the partition stalls."
              },
              note: "Look for <code>Seeking to offset</code> lines about a second apart, then PROCESSED for p3."
            },
            {
              text: "Read the dead-letter topic with its headers.",
              code: `kbin kafka-console-consumer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in-dlt --from-beginning --timeout-ms 5000 \\
  --property print.key=true --property print.headers=true \\
  | LC_ALL=C tr ',' '\\n' \\
  | grep -aE 'kafka_dlt-(original-topic|exception-message)|acc-'`,
              lang: "bash",
              note: "Headers say where the record came from and why it failed, so you can fix and replay it."
            },
            {
              text: "Validation errors never succeed on retry. Add one line to the error handler bean, restart, and send another invalid payment.",
              code: `var handler = new DefaultErrorHandler(recoverer,
    new FixedBackOff(1000L, 2L));
handler.addNotRetryableExceptions(IllegalArgumentException.class);
return handler;`,
              lang: "java",
              note: "It reaches the DLT on the first failure. Bad data is not retryable; timeouts are."
            },
            {
              text: "Send a record that is not JSON at all.",
              predict: {
                ask: "Where does this fail, and how often is it retried?",
                answer: "In the deserializer, before your listener runs. ErrorHandlingDeserializer makes it non-retryable, so it goes straight to the DLT."
              },
              code: `printf '%s\\n' 'acc-2|{not json' | \\
  kbin kafka-console-producer.sh --bootstrap-server localhost:9092 \\
  --topic payments-in --property parse.key=true --property key.separator='|'`,
              lang: "bash"
            },
            {
              text: "Read about, do not run, the non-blocking alternative: <code>@RetryableTopic</code> parks failures in delayed retry topics.",
              code: `@RetryableTopic(attempts = "4", backoff = @Backoff(delay = 1000))
@KafkaListener(topics = "payments-in")
public void on(Payment p) { /* ... */ }`,
              lang: "java",
              note: "Trade-off: later records for the same key overtake the retry, breaking per-key order."
            }
          ],
          hints: [
            {
              label: "The DLT value looks encoded",
              body: "A record that failed deserialization is published as raw bytes, which the template's JsonSerializer writes as base64. In production use a serializer that passes byte[] through."
            },
            {
              label: "The DLT is empty or has the wrong partitions",
              body: "Create the DLT with at least as many partitions as <code>payments-in</code>. Otherwise the recoverer logs a WARN about a non-existent partition."
            },
            {
              label: "Imports",
              body: "<code>org.springframework.kafka.listener.DefaultErrorHandler</code>, <code>org.springframework.kafka.listener.DeadLetterPublishingRecoverer</code>, <code>org.springframework.kafka.core.KafkaOperations</code>, <code>org.springframework.util.backoff.FixedBackOff</code>."
            }
          ]
        },
        {
          num: 3,
          title: "Slow processing → rebalance loop",
          goal: "Make processing exceed max.poll.interval.ms, watch the reprocessing loop, then fix it.",
          setup: {
            desc: "Delete lab 2's classes, replace <code>application-lab.yml</code>; run with <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              {
                code: `kbin kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic slow-jobs --partitions 1 --replication-factor 1`,
                lang: "bash"
              },
              {
                text: "Five records per poll, a 10-second budget between polls:",
                code: `spring:
  kafka:
    consumer:
      group-id: slow
      auto-offset-reset: earliest
      max-poll-records: 5
      properties:
        "[max.poll.interval.ms]": 10000`,
                lang: "yaml"
              },
              {
                text: "Each job takes three seconds:",
                code: `@Component
public class SlowListener {

    @KafkaListener(topics = "slow-jobs")
    public void on(String job) throws InterruptedException {
        System.out.println("START " + job);
        Thread.sleep(3000);
        System.out.println("DONE  " + job);
    }
}`,
                lang: "java"
              }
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
                ask: "Five records per poll, 3 s each, 10 s limit: what repeats?",
                answer: "job-1 to job-5 forever. After 10 s it leaves the group, the commit fails, and it starts over."
              }
            },
            {
              text: "Describe the group while the loop runs; repeat a few times.",
              code: `kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group slow --state
kbin kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group slow`,
              lang: "bash",
              note: "STATE keeps flipping and CURRENT-OFFSET stays <code>-</code>: constant rebalancing with flat lag is this bug's signature."
            },
            {
              text: "Fit a poll's work inside the budget: set <code>max-poll-records: 2</code> (2 × 3 s < 10 s), restart, watch jobs finish once.",
              code: `spring:
  kafka:
    consumer:
      max-poll-records: 2`,
              lang: "yaml",
              note: "Other fixes: raise max.poll.interval.ms (slower stuck-detection) or make processing faster. Do not hand off to threads blindly."
            },
            {
              text: "Contrast the two timeouts that remove a consumer from its group.",
              note: "<code>session.timeout.ms</code> catches dead processes via heartbeats; <code>max.poll.interval.ms</code> catches live but stuck poll loops."
            },
            {
              text: "Know the names: static membership (<code>group.instance.id</code>) and the cooperative-sticky assignor reduce rebalances during deploys."
            }
          ],
          hints: [
            {
              label: "I do not see the loop",
              body: "Check that <code>max-poll-records</code> and <code>max.poll.interval.ms</code> applied (Spring logs consumer config at startup) and that the group has not already committed past the jobs."
            },
            {
              label: "Which setting goes where in Spring Boot",
              body: "Common settings have dedicated keys such as <code>spring.kafka.consumer.max-poll-records</code>; others go under <code>spring.kafka.consumer.properties</code>."
            }
          ]
        }
      ],
      refs: [
        {
          type: "Kafka docs",
          name: "Replication design",
          url: "https://kafka.apache.org/documentation/#replication",
          desc: "Leaders, followers, ISR, committed messages, from the source."
        },
        {
          type: "Kafka docs",
          name: "Producer configs",
          url: "https://kafka.apache.org/documentation/#producerconfigs",
          desc: "acks, enable.idempotence, delivery.timeout.ms and defaults."
        },
        {
          type: "Visualizer credit",
          name: "Aiven Kafka visualizer",
          url: "https://aiven.io/tools/kafka-visualization",
          desc: "Inspired drawing replica copies per broker."
        },
        {
          type: "Spring Kafka",
          name: "Reference guide",
          url: "https://docs.spring.io/spring-kafka/reference/",
          desc: "Ack modes, DefaultErrorHandler, DLT recoverer, retry topics."
        }
      ],
      qa: [
        {
          q: "What are the leader, followers and ISR?",
          a: "The leader takes all writes; followers copy its records. The ISR is the leader plus followers that caught up. Only ISR members can become leader, so ISR size shows how safe data is now."
        },
        {
          q: "What is the high watermark?",
          a: "The offset every ISR member has. Consumers read only below it, so they never see a record a failover could remove."
        },
        {
          q: "What can you lose with acks=1?",
          a: "The leader acknowledges after its own write. If it dies before followers copy it, the record is gone though the producer saw success. acks=all costs one replication round trip."
        },
        {
          q: "Why min.insync.replicas=2 with replication.factor=3?",
          a: "Without it the ISR can shrink to the leader and acks=all quietly becomes acks=1. With it, writes live on two machines. You pay availability: two replicas down means writes fail."
        },
        {
          q: "What decides at-most-once versus at-least-once?",
          a: "Where the offset commit sits relative to the side effect. Commit first and a crash skips the record; commit after and it replays. Most systems pick at-least-once plus idempotence."
        },
        {
          q: "At-least-once consumer: how do you avoid double-charging?",
          a: "Store each message id under a unique constraint in the same transaction as the effect, and skip on conflict. Commit the offset after the transaction."
        },
        {
          q: "How do you stop a poison message blocking a partition?",
          a: "Bound retries with a BackOff, skip retries for non-retryable errors, and publish to a dead-letter topic. Wrap the deserializer in ErrorHandlingDeserializer so unparsable records take the same path."
        },
        {
          q: "Blocking retries versus @RetryableTopic?",
          a: "Blocking keeps order but stalls the partition. @RetryableTopic keeps throughput but lets later records for the same key overtake. Use blocking for ordered state, non-blocking for independent events."
        },
        {
          q: "How does slow processing cause a rebalance?",
          a: "If poll() gaps exceed max.poll.interval.ms, the consumer leaves, its commit fails, and records repeat. Fix with smaller max.poll.records or faster processing; raising the interval delays stuck detection."
        },
        {
          q: "Does Kafka give exactly-once?",
          a: "Inside Kafka, yes: transactions commit output and input offsets atomically. A database or HTTP call is outside it, so you are back to at-least-once plus an idempotent consumer."
        }
      ],
      checklist: [
        "Can explain leader, ISR, high watermark and acks=1 loss",
        "Know the no-loss settings and what each costs",
        "Reproduced loss and duplicates by moving the commit",
        "Sketched an idempotent consumer with a processed-ids table",
        "Sent a poison message to a dead-letter topic",
        "Reproduced and fixed a max.poll.interval.ms rebalance loop"
      ]
    }
  ]
}
