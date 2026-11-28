// ================================================================
// MODULE 2 — JAVA PERFORMANCE
// ================================================================
export default {
  id: "java", title: "Java Performance", color: "#c87840",
  tagClass: "tag-java", icon: "☕",
  desc: "JVM internals, GC tuning, memory leak diagnosis, and thread pool mechanics. The skills to diagnose production performance incidents without guessing.",
  weeks: [

  {
    id: "java-w5", num: "Week 5", module: "java",
    title: "JVM Internals & GC Tuning",
    subtitle: "See how GC pauses turn into API latency spikes",
    hours: 11, tagClasses: ["tag-java","tag-time"], tagLabels: ["Java Performance","~11 hours"],
    ddia: null,
    story: "At 2am the transfer API's p99 jumps from 40 ms to 900 ms. CPU and database look calm. The GC log shows every thread stopped.",
    intuition: {
      analogy: "Dirty plates pile on a small counter (Eden), cleared often. Plates still in use move to back shelves (Old Gen), slow to tidy.",
      breaks: "Young GC cost follows survivors, not garbage. ZGC cleans while the app runs, paying with CPU."
    },
    setup: {
      desc: "Starter app already has /gc-stress. No lab kit? Use manual commands.",
      steps: [
        { text: "Run the starter with GC flags. On Windows set <code>$env:LP_JVM_ARGS</code> and run <code>.\\labs\\lab.ps1 app</code>:", code: "LP_JVM_ARGS=\"-Xms256m -Xmx512m -XX:+UseG1GC -Xlog:gc*:file=/tmp/gc.log\" \\\n  ./labs/lab.sh app", lang: "bash" }
      ]
    },
    qa: [
      { q: "Why is most garbage collected in the young generation?",
        a: "Most objects die young, and copying a few survivors out of a small region is cheap. Trade-off: objects promoted too early fill Old Gen and make later GCs costly." },
      { q: "G1 or ZGC for a latency-sensitive API?",
        a: "ZGC keeps pauses very short at any heap size but costs more CPU and memory. G1 is the default and balances throughput. Measure p99 under real load." },
      { q: "What does -XX:MaxGCPauseMillis do?",
        a: "It is a goal for G1, not a guarantee. A very low value means smaller, more frequent collections and lower throughput." },
      { q: "Why is a container OOMKilled below -Xmx?",
        a: "Metaspace, thread stacks, code cache and direct buffers live outside the heap, but the container limit counts them. Leave headroom." },
      { q: "Should -Xms equal -Xmx for a service?",
        a: "Equal values avoid heap resizing and give steady behaviour. You pay by reserving memory while idle, which hurts when many small services share nodes." },
      { q: "How do you prove a latency spike is GC?",
        a: "Line up GC pause timestamps with latency spikes. If they do not match, look at pools, locks or downstream calls. Compare events, not averages." }
    ],
    objectives: [
      "Name the JVM heap regions from memory",
      "Enable GC logging and read each log line",
      "Compare G1 and ZGC pause times under load",
      "Tune -Xms, -Xmx and MaxGCPauseMillis sensibly"
    ],
    diagram: { type: "jvm", caption: "JVM heap regions and the object lifecycle", intro: "The heap (Eden, Survivor, Old Gen) is what -Xmx limits. Metaspace, thread stacks and direct buffers live outside it, so sizing a container by heap alone causes OOMKill." },
    labs: [
      {
        num: 1, title: "Enable GC logging and read what you see",
        goal: "Generate real GC events, then read the log line by line.",
        setup: {
          desc: "Lab kit has /gc-stress already. Otherwise add it and set flags in your IDE.",
          steps: [
            {
              text: "Fallback only: add this endpoint to your app (any @RestController class):",
              code:
`@GetMapping("/gc-stress")
public String gcStress() throws InterruptedException {
    List<byte[]> list = new ArrayList<>();
    for (int i = 0; i < 5000; i++) {
        list.add(new byte[10_240]);
        if (i % 500 == 0) {
            list.clear();
            Thread.sleep(5);
        }
    }
    return "done";
}`,
              lang: "java"
            },
            {
              text: "Fallback only: set these JVM flags in IntelliJ → Run → Edit Configurations → VM Options:",
              code:
`-Xms256m
-Xmx512m
-XX:+UseG1GC
-Xlog:gc*:file=/tmp/gc.log:time,uptime,level,tags
-XX:MaxGCPauseMillis=200`,
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            predict: {
              ask: "Each call allocates ~50 MB, clearing every 500 items. Young GC or Full GC?",
              answer: "Mostly Young GC. Objects die in Eden quickly. A Full GC would mean a tiny heap or retained objects."
            },
            text: "Call /gc-stress five times. In /tmp/gc.log find a 'Pause Young (Normal)' line and parse its format.",
            note: "Format: GC(N) event reason heap_before→heap_after(max) pause_ms"
          },
          {
            text: "Upload the log to gceasy.io and find a Full GC if any. What triggered it, and how long was the pause?",
            code: "open https://gceasy.io",
            lang: "bash",
            note: "Full GC stops the whole JVM. A 300 ms pause breaks a 200 ms timeout."
          },
          {
            text: "Write down: a 300 ms Full GC, a 500 ms caller timeout. What does the user see? How would you detect it?"
          },
          {
            text: "Add -XX:+DisableExplicitGC and call System.gc() in the endpoint. Does a Full GC still happen? Why does it matter?"
          }
        ],
        hints: [
          { label: "Reading a GC log line", body: "Example: GC(3) Pause Young (Normal) 45M→12M(512M) 8.234ms means heap fell from 45 MB to 12 MB, max 512 MB, pause 8 ms. Full GC triggers: Old Gen full, explicit System.gc(), humongous allocation failure." }
        ],
        solution: null
      },
      {
        num: 2, title: "Compare G1GC vs ZGC under load",
        goal: "Run one workload under G1 and ZGC, compare pauses, recommend one.",
        setup: {
          desc: "Apache Bench drives load while the app runs each GC.",
          steps: [{
            text: "Load test command (run while app is running):",
            code: "ab -n 200 -c 10 http://localhost:8080/gc-stress",
            lang: "bash"
          },
          {
            text: "Lab kit: restart between runs, changing only <code>LP_JVM_ARGS</code>. ZGC run:",
            code: `LP_JVM_ARGS="-Xmx512m -XX:+UseZGC -Xlog:gc*:file=/tmp/gc-zgc.log:time" \\
  ./labs/lab.sh app`,
            lang: "bash"
          }]
        },
        explore: [
          {
            text: "Run the load test with G1GC. Note max pause in the GC log.",
            code:
`-Xmx512m -XX:+UseG1GC -XX:MaxGCPauseMillis=200
-Xlog:gc*:file=/tmp/gc-g1.log:time`,
            lang: "bash",
            note: "Record max pause, average pause, Full GC count."
          },
          {
            predict: {
              ask: "Versus G1, what happens to max pause, and what could get worse?",
              answer: "Max pause drops sharply as ZGC works concurrently. CPU use or throughput may worsen; threads can stall waiting for memory."
            },
            text: "Restart with ZGC and run the same load test.",
            code:
`-Xmx512m -XX:+UseZGC
-Xlog:gc*:file=/tmp/gc-zgc.log:time`,
            lang: "bash",
            note: "Record the same metrics."
          },
          {
            text: "Open both logs on gceasy.io. Which GC had more consistent pauses?"
          },
          {
            text: "Write 3 sentences: which GC for a banking API on JDK 17, 4 cores, 2 GB heap?"
          }
        ],
        hints: [
          { label: "G1 vs ZGC", body: "G1: default, good throughput, configurable pause target. ZGC: mostly concurrent, pauses usually under 1 ms at any heap size, slightly lower throughput. Latency-sensitive APIs: ZGC. Batch jobs: G1." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Oracle docs", name: "GC Tuning Guide (JDK 21)", url: "https://docs.oracle.com/en/java/javase/21/gctuning/introduction-garbage-collection-tuning.html", desc: "Official guide. Read the G1 and ZGC chapters." },
      { type: "Tool", name: "GCeasy.io", url: "https://gceasy.io", desc: "Visual GC log analyser. Free tier is enough." },
      { type: "Book", name: "Java Performance (Scott Oaks)", url: "https://www.oreilly.com/library/view/java-performance-2nd/9781492056454/", desc: "Chapters 5–6 cover JVM and GC tuning." }
    ],
    checklist: [
      "Produced a real GC log with Young GC events",
      "Can read a GC line without looking it up",
      "Know what triggers a Full GC",
      "Compared G1 and ZGC max pause on same load",
      "Can justify G1 versus ZGC for an API"
    ]
  },

  {
    id: "java-w6", num: "Week 6", module: "java",
    title: "Memory Leaks & Thread Dumps",
    subtitle: "Find a leak and spot thread pool exhaustion",
    hours: 11, tagClasses: ["tag-java","tag-time"], tagLabels: ["Java Performance","~11 hours"],
    ddia: null,
    viz: ["mem-leak"],
    story: "A service runs fine, then dies with OutOfMemoryError three days after each deploy. Nightly restarts hid it until traffic doubled. One static map only ever grew. Try it below.",
    intuition: {
      analogy: "A leak is a coat check that never returns coats, so nothing can be thrown away. A thread dump photographs every worker.",
      breaks: "A leaked object is still reachable, so GC isn't broken. One dump shows no motion; take several."
    },
    setup: {
      desc: "Starter has /hold; you write the /leak stub. No lab kit? Use manual commands.",
      steps: [
        { text: "Start the app with a small heap and automatic heap dumps:", code: "LP_JVM_ARGS=\"-Xmx256m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/\" \\\n  ./labs/lab.sh app", lang: "bash" },
        { text: "<code>jps -l</code> should show <code>com.banking.app.BankingAppApplication</code>. If JPA blocks startup, run <code>./labs/lab.sh up db</code>, then <code>./labs/lab.sh app db</code>." }
      ]
    },
    qa: [
      { q: "How can Java leak memory with a garbage collector?",
        a: "GC frees only unreachable objects. A leak is an object still reachable but never used again, via a static collection, ThreadLocal or registry. Bound or remove the reference." },
      { q: "How do you tell a leak from normal growth?",
        a: "Watch heap after full collections. A floor that keeps rising under steady load is a leak; a sawtooth returning to a stable floor is healthy." },
      { q: "Heap dump or thread dump?",
        a: "Heap dump shows what holds memory; it is large, may hold secrets and pauses the JVM. Thread dump shows what threads do; it is cheap but says nothing about retention." },
      { q: "Why are ThreadLocals risky in a server?",
        a: "Pool threads live as long as the app, so an unremoved value leaks into the next request. Call remove() in a finally block." },
      { q: "What does pool exhaustion look like in a thread dump?",
        a: "Many request threads parked in the pool's borrow or getConnection path. A bigger pool may just move the queue to the database; find who holds connections." },
      { q: "Is a bigger heap a fix for a leak?",
        a: "No. It only delays the crash and slows dumps. It can buy time during an incident while you capture a dump." }
    ],
    objectives: [
      "Build a leak and watch heap grow with jstat",
      "Take a heap dump and find the leak in MAT",
      "Take a thread dump and read thread states",
      "Spot HikariCP pool exhaustion in a thread dump"
    ],
    labs: [
      {
        num: 1, title: "Build a leak, observe it, find it",
        goal: "Build a leak, load it, take a heap dump, find it in MAT.",
        setup: {
          desc: "Lab kit sets the flags; /leak is the stub. Manual flags are the fallback.",
          steps: [
            {
              text: "Fallback only: set these JVM flags (IntelliJ → Run → Edit Configurations → VM Options):",
              code:
`-Xmx256m
-XX:+HeapDumpOnOutOfMemoryError
-XX:HeapDumpPath=/tmp/
-Xlog:gc*::time`,
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            text: "Before reading the hint, pick a Java structure that grows forever in a static field. Write it into <code>/leak</code>, restart."
          },
          {
            text: "In Terminal 1, start the load test.",
            code:
`# ab = Apache Bench  |  -n = total requests  |  -c = concurrent users
ab -n 5000 -c 10 http://localhost:8080/leak`,
            lang: "bash",
            note: "Install ab: apt install apache2-utils (Linux) or brew install httpd (macOS)."
          },
          {
            predict: {
              ask: "Under the leak, what happens to O after each full collection?",
              answer: "It drops less each time because the static map keeps everything reachable. Finally full GCs free nothing and OutOfMemoryError follows."
            },
            text: "In Terminal 2, find the PID and watch Old Gen usage live.",
            code:
`# jps = Java Process Status  |  -l = show full class or jar name
jps -l

# jstat -gcutil: GC stats polled every 2000ms (2 sec)
# S0/S1=Survivor%  E=Eden%  O=OldGen%  M=Metaspace%  YGC/FGC=GC counts
jstat -gcutil YOUR_PID 2000`,
            lang: "bash",
            note: "Watch O climb to 100%; then the app writes a heap dump to /tmp/."
          },
          {
            text: "Take a manual heap dump before OOM, then open it in Eclipse MAT.",
            code:
`# Take heap dump manually (find PID from jps first)
# format=b = binary (required by MAT)  |  file = output path
jmap -dump:format=b,file=/tmp/manual.hprof YOUR_PID

# Then in Eclipse MAT:
# File → Open Heap Dump → /tmp/manual.hprof
# Run: File → Leak Suspects Report`,
            lang: "bash",
            note: "In Leak Suspects, follow 'Shortest paths to accumulation point' to your static field."
          },
          {
            text: "Fix the leak. Then name two other leak patterns: one with ThreadLocal, one with listeners."
          }
        ],
        hints: [
          { label: "Simple intentional leak", body: "private static final Map<String, byte[]> cache = new HashMap<>(); On every request: cache.put(UUID.randomUUID().toString(), new byte[50_000]); Nothing clears it. In MAT: controller → static HashMap → byte arrays." },
          { label: "Four Spring Boot leak patterns", body: "1) Unbounded static collections. 2) ThreadLocal set in a filter, never removed. 3) Listeners left in a long-lived registry. 4) Classloader leaks on redeploy, which grow Metaspace instead of heap." }
        ],
        solution: null
      },
      {
        num: 2, title: "Thread dump analysis",
        goal: "Read a thread dump to find stuck threads and pool exhaustion.",
        setup: {
          desc: "/hold holds a thread 30 seconds. Starter has it; skip unless using your own.",
          steps: [{
            code:
`@GetMapping("/hold")
public String hold() throws InterruptedException {
    Thread.sleep(30_000);
    return "released";
}`,
            lang: "java"
          }]
        },
        explore: [
          {
            text: "Hit /hold with 10 concurrent requests, then take a thread dump while they run.",
            code:
`# Fire 10 concurrent requests (in background)
ab -n 10 -c 10 http://localhost:8080/hold &

# Find your app PID
jps -l

# Take a thread dump
# jstack: captures all JVM thread states at this instant
jstack YOUR_PID > /tmp/threaddump.txt`,
            lang: "bash"
          },
          {
            predict: {
              ask: "Ten requests sleep in /hold. Which thread state, and any CPU?",
              answer: "TIMED_WAITING with Thread.sleep on top. No CPU, but each holds a request thread, so slow calls exhaust server pools."
            },
            text: "Open the dump and find the sleeping threads. What state and stack do you see?",
            code:
`# Count threads by state
grep 'java.lang.Thread.State' /tmp/threaddump.txt | sort | uniq -c`,
            lang: "bash",
            note: "WAITING is indefinite; BLOCKED means waiting for a monitor lock."
          },
          {
            text: "Paste the dump into fastthread.io and read the Thread State chart.",
            code: "open https://fastthread.io",
            lang: "bash",
            note: "Mostly BLOCKED means lock contention. Many threads in HikariCP getConnection means pool exhaustion."
          },
          {
            text: "Simulate exhaustion: pool of 3, endpoint holding a connection 5 s, 10 requests. Dump quickly. What do waiting threads show?"
          }
        ],
        hints: [
          { label: "HikariCP exhaustion signature", body: "Waiting threads show TIMED_WAITING: LockSupport.parkNanos → ConcurrentBag.borrow → HikariPool.getConnection → HikariDataSource.getConnection. Many of these mean exhaustion; check maximum-pool-size and connection-timeout. Starter db profile: pool 3, timeout 3 s." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Tool", name: "Eclipse Memory Analyser (MAT)", url: "https://www.eclipse.org/mat/downloads.php", desc: "Standard heap dump analyser; Leak Suspects finds leaks." },
      { type: "Tool", name: "FastThread.io", url: "https://fastthread.io", desc: "Visual thread dump analyser; flags deadlocks and blocks." },
      { type: "Baeldung", name: "Java Memory Leak Guide", url: "https://www.baeldung.com/java-memory-leaks", desc: "Common patterns: statics, ThreadLocal, listeners, classloaders." }
    ],
    checklist: [
      "Built a leak and saw O% climb in jstat",
      "Took a heap dump and opened it in MAT",
      "Found the leaking object via Leak Suspects",
      "Read thread states in a thread dump",
      "Spotted HikariCP waiters in a thread dump"
    ]
  }

  ] // end java.weeks
}
