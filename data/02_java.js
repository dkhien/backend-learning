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
    subtitle: "Understand how the JVM manages memory and how GC pauses become API latency spikes",
    hours: 11, tagClasses: ["tag-java","tag-time"], tagLabels: ["Java Performance","~11 hours"],
    ddia: null,
    story: "A transfer API normally answers in 40 ms. A few times an hour, p99 jumps to 900 ms and callers time out, yet the database and CPU graphs look calm. The GC log shows the cause: the JVM stopped every application thread to reclaim memory. Without reading that log, the team keeps tuning the wrong layer.",
    intuition: {
      analogy: "A restaurant kitchen. New dirty plates pile up on a small counter (Eden) and are cleared quickly and often, because most are finished with. The few things still in use get moved to the back shelves (Old Gen). Reorganising the back shelves is a bigger job, and sometimes everyone has to stop cooking while it happens.",
      breaks: "The collector does not look for garbage; it traces what is still reachable and reclaims everything else, so young GC cost follows the number of survivors more than the amount of garbage. Concurrent collectors such as ZGC also clean while the cooks keep working, paying with CPU and spare memory."
    },
    setup: {
      desc: "No infrastructure needed. The starter app already has <code>/gc-stress</code>. No lab kit? Use the manual commands below.",
      steps: [
        { text: "Run the starter with the GC flags (stop with Ctrl+C). On Windows set <code>$env:LP_JVM_ARGS</code>, use a Windows log path and run <code>.\\labs\\lab.ps1 app</code>:", code: "LP_JVM_ARGS=\"-Xms256m -Xmx512m -XX:+UseG1GC -Xlog:gc*:file=/tmp/gc.log\" \\\n  ./labs/lab.sh app", lang: "bash" }
      ]
    },
    qa: [
      { q: "Why is most garbage collected in the young generation?",
        a: "Most objects die shortly after allocation (the generational hypothesis). Copying the few survivors out of a small region is cheap. The trade-off is that objects promoted too early fill Old Gen and make later collections more expensive." },
      { q: "G1 or ZGC for a latency-sensitive API?",
        a: "ZGC keeps pauses very short, largely independent of heap size, but uses more CPU and needs memory headroom. G1 is the default and balances throughput with a pause target. Decide by measuring p99 and throughput under your real load." },
      { q: "What does -XX:MaxGCPauseMillis do?",
        a: "It is a goal for G1, not a guarantee. G1 adapts how much it collects per pause to try to meet it. Setting it very low makes collections smaller and more frequent, which can cost throughput." },
      { q: "Why is a container OOMKilled although heap is below -Xmx?",
        a: "The process also uses Metaspace, thread stacks, code cache, direct buffers and GC structures outside the heap. The container limit covers all of them. Leaving headroom wastes some memory but avoids kills." },
      { q: "Should -Xms equal -Xmx for a service?",
        a: "Making them equal avoids heap resizing and gives predictable behaviour from startup. You pay by reserving the memory even when idle, which matters when many small services share nodes." },
      { q: "How do you prove a latency spike is caused by GC?",
        a: "Align GC log pause timestamps (or JVM GC pause metrics) with the latency spikes. If they do not line up, look at pools, locks or downstream calls. Correlation by averages is misleading; compare individual events." }
    ],
    objectives: [
      "Label all JVM heap regions from memory: Eden, Survivor 0/1, Old Gen, Metaspace",
      "Enable GC logging and read the output format accurately",
      "Explain G1GC region-based collection and pause target mechanics",
      "Compare G1GC vs ZGC pause times under identical load",
      "Tune -Xms, -Xmx, and MaxGCPauseMillis for a banking service profile"
    ],
    diagram: { type: "jvm", caption: "JVM heap regions and the object lifecycle", intro: "The JVM does not use one block of memory — it divides memory into distinct regions, each with different behaviour. The heap (Eden, Survivor, Old Gen) is GC-managed and is what -Xmx limits. But Metaspace, thread stacks, and direct buffers live outside the heap entirely. If you size a Kubernetes container based only on heap, the off-heap regions cause OOMKill. Understanding this layout is the foundation for everything in this week and the K8s resource tuning week." },
    labs: [
      {
        num: 1, title: "Enable GC logging and read what you see",
        goal: "Generate real GC events, then read and interpret the log line by line. No theory first — get data, then understand it.",
        setup: {
          desc: "With the lab kit, /gc-stress already exists: skip the code below. Without the kit, add it to your own app and set the JVM flags in your IDE run configuration.",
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
              ask: "The endpoint allocates about 50 MB per call but clears the list every 500 items. Will you mostly see Young GC or Full GC?",
              answer: "Mostly young collections. Objects become unreachable quickly, so they die in Eden and little reaches Old Gen. A Full GC here would suggest the heap is far too small or something is retaining objects."
            },
            text: "Call /gc-stress five times. Then open /tmp/gc.log and find a 'Pause Young (Normal)' event. Parse the format yourself before reading the hint.",
            note: "Look for lines containing 'Pause Young'. The format is: GC(N) event_type reason heap_before→heap_after(heap_max) pause_ms"
          },
          {
            text: "Upload your GC log to gceasy.io and find a Full GC event if one exists. What triggered it? How much longer did it pause compared to Young GC?",
            code: "open https://gceasy.io",
            lang: "bash",
            note: "Full GC pauses the entire JVM. If your API has a 200ms timeout and GC takes 300ms, every in-flight request fails. That is the direct connection between GC and API latency."
          },
          {
            text: "Answer in writing: if your banking service gets a 300ms Full GC pause and your downstream caller has a 500ms timeout, what is the user experience? How would you detect this in production logs?"
          },
          {
            text: "Try adding -XX:+DisableExplicitGC to your flags. Call System.gc() explicitly in your endpoint. Does it still trigger a Full GC? Why does this flag matter for third-party libraries?"
          }
        ],
        hints: [
          { label: "GC log format explained", body: "Format: [time][uptime][level][tags] GC(N) event reason heap_before→heap_after(heap_max) pause_ms. Example: GC(3) Pause Young (Normal) (G1 Evacuation Pause) 45M→12M(512M) 8.234ms — heap went from 45MB used to 12MB used, max heap is 512MB, pause was 8ms. 'Normal' = regular young GC. 'Concurrent Start' = G1 beginning a concurrent marking cycle because heap occupancy hit the threshold. Full GC triggers: Old Gen full, explicit System.gc() call, humongous allocation failure." }
        ],
        solution: null
      },
      {
        num: 2, title: "Compare G1GC vs ZGC under load",
        goal: "Run the same workload under both GC algorithms. Measure max pause time, average pause, and throughput. Make a justified recommendation for a banking API service.",
        setup: {
          desc: "Use Apache Bench to drive load while the app runs with each GC configuration.",
          steps: [{
            text: "Load test command (run while app is running):",
            code: "ab -n 200 -c 10 http://localhost:8080/gc-stress",
            lang: "bash"
          },
          {
            text: "Lab kit: restart the app between runs, changing only <code>LP_JVM_ARGS</code>. For the ZGC run:",
            code: `LP_JVM_ARGS="-Xmx512m -XX:+UseZGC -Xlog:gc*:file=/tmp/gc-zgc.log:time" \\
  ./labs/lab.sh app`,
            lang: "bash"
          }]
        },
        explore: [
          {
            text: "Run the load test with G1GC. Note the max pause time from the GC log.",
            code:
`-Xmx512m -XX:+UseG1GC -XX:MaxGCPauseMillis=200
-Xlog:gc*:file=/tmp/gc-g1.log:time`,
            lang: "bash",
            note: "Record: max pause, average pause, number of Full GC events."
          },
          {
            predict: {
              ask: "Compared with G1, what happens to maximum pause time, and what could get worse?",
              answer: "Maximum pause should drop sharply because ZGC does most work concurrently. Throughput or CPU use may get slightly worse, and with a small heap and fast allocation, threads can stall waiting for memory."
            },
            text: "Restart with ZGC and run the same load test.",
            code:
`-Xmx512m -XX:+UseZGC
-Xlog:gc*:file=/tmp/gc-zgc.log:time`,
            lang: "bash",
            note: "Record the same metrics. ZGC pauses should be dramatically shorter."
          },
          {
            text: "Open both logs on gceasy.io side by side. Compare the pause time distributions. Which GC had more consistent pauses?"
          },
          {
            text: "Write a 3-sentence recommendation: for a Backbase banking API running on JDK 17 with 4 cores and 2GB heap, which GC would you choose and why?"
          }
        ],
        hints: [
          { label: "When to choose G1GC vs ZGC", body: "G1GC: default since JDK 9, good throughput, pause targets configurable, heap < 4GB, JDK 11+. ZGC: concurrent collection — most work happens while your app runs, pauses are typically < 1ms regardless of heap size, slight throughput reduction. For Backbase API services where p99 response time matters: ZGC on JDK 17+ is usually better. For batch processing jobs where total throughput matters more than individual request latency: G1GC is fine." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Oracle docs", name: "GC Tuning Guide (JDK 21)", url: "https://docs.oracle.com/en/java/javase/21/gctuning/introduction-garbage-collection-tuning.html", desc: "Official guide. Read the G1GC and ZGC chapters." },
      { type: "Tool", name: "GCeasy.io", url: "https://gceasy.io", desc: "Visual GC log analyser. Free tier is sufficient for this lab." },
      { type: "Book", name: "Java Performance (Scott Oaks)", url: "https://www.oreilly.com/library/view/java-performance-2nd/9781492056454/", desc: "Chapters 5–6 cover JVM/GC tuning with the same methodology as this week." }
    ],
    checklist: [
      "Produced a real GC log with Young GC events using the stress endpoint",
      "Can parse the 'before→after(heap) pauseMs' format without looking it up",
      "Identified what triggers Full GC events — and how to prevent them",
      "Ran identical load with G1GC and ZGC — compared max pause times",
      "Can recommend G1GC vs ZGC for a banking API with clear reasoning"
    ]
  },

  {
    id: "java-w6", num: "Week 6", module: "java",
    title: "Memory Leaks, Heap Dumps & Thread Pools",
    subtitle: "Find production leaks and diagnose thread pool exhaustion from a thread dump",
    hours: 11, tagClasses: ["tag-java","tag-time"], tagLabels: ["Java Performance","~11 hours"],
    ddia: null,
    viz: ["mem-leak"],
    story: "A service runs fine after every deploy and crashes with OutOfMemoryError three days later. Restarting fixes it, so the team schedules nightly restarts. Then traffic doubles and it dies before lunch, with requests in flight. The cause is one static map that only ever grows.",
    intuition: {
      analogy: "A leak is a coat check that never gives coats back: every visitor adds one, the attendant still holds the ticket, so nothing may be thrown away. A thread dump is a photograph of every worker at one instant: who is working, who is queueing and for what.",
      breaks: "Java has no forgotten pointers to free by hand: a leaked object is still reachable, just no longer useful, so GC is working correctly. And one photograph cannot show movement; take several thread dumps a few seconds apart to tell stuck from busy."
    },
    setup: {
      desc: "No infrastructure needed. The starter has <code>/hold</code>; <code>/leak</code> is a stub you implement in <code>LabController</code>. No lab kit? Use the manual commands below.",
      steps: [
        { text: "Start the app with a small heap and automatic heap dumps:", code: "LP_JVM_ARGS=\"-Xmx256m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/\" \\\n  ./labs/lab.sh app", lang: "bash" },
        { text: "<code>jps -l</code> shows <code>com.banking.app.BankingAppApplication</code>. If the app no longer starts because of Week 3 code that needs JPA, run <code>./labs/lab.sh up db</code>, then <code>./labs/lab.sh app db</code>." }
      ]
    },
    qa: [
      { q: "How can Java leak memory if it has a garbage collector?",
        a: "GC frees only unreachable objects. A leak is an object that stays reachable although the program will never use it again, through a static collection, a ThreadLocal or a registry. The fix is to bound or remove the reference." },
      { q: "Which signal tells a leak apart from normal heap growth?",
        a: "The heap level after Old Gen or full collections keeps rising under steady load. A sawtooth that returns to a stable floor is healthy. One snapshot of heap usage proves nothing." },
      { q: "Heap dump or thread dump?",
        a: "A heap dump answers what is using memory and who keeps it alive; it is large, may contain sensitive data and pauses the JVM. A thread dump answers what threads are doing and is cheap, but says nothing about retention." },
      { q: "Why are ThreadLocals risky in a server?",
        a: "Pool threads live as long as the application, so a value that is never removed stays with the thread and leaks into the next request. Call remove() in a finally block or filter." },
      { q: "What does pool exhaustion look like in a thread dump?",
        a: "Many request threads parked inside the pool's borrow/getConnection path. Raising the pool size may only move the queue to the database; first find what holds connections too long." },
      { q: "Is a bigger heap a fix for a leak?",
        a: "No, it delays the crash and can make collections and heap dumps slower. It can buy time during an incident while you capture a dump and fix the reference." }
    ],
    objectives: [
      "Build an intentional memory leak and confirm heap growth with jstat",
      "Take a heap dump with jmap and find the leaking object in Eclipse MAT",
      "Take a thread dump with jstack and identify thread states",
      "Recognise what HikariCP pool exhaustion looks like in a thread dump",
      "Name four common memory leak patterns in Spring Boot"
    ],
    labs: [
      {
        num: 1, title: "Build a leak, observe it, find it",
        goal: "Write an endpoint with an intentional memory leak. Load test it. Watch the heap climb. Take a heap dump. Find the leaking object in Eclipse MAT.",
        setup: {
          desc: "With the lab kit, the flags are set by the week setup above and the endpoint stub is <code>/leak</code>. The manual flags below are the fallback.",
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
            text: "Design the leaking endpoint yourself before looking at the hint. Think: what Java data structure, if held in a static field and added to on every request, would grow forever? Write it into the <code>/leak</code> stub, restart, then continue."
          },
          {
            text: "In Terminal 1, start the load test.",
            code:
`# ab = Apache Bench  |  -n = total requests  |  -c = concurrent users
ab -n 5000 -c 10 http://localhost:8080/leak`,
            lang: "bash",
            note: "Install ab: sudo apt install apache2-utils (Linux) or brew install httpd (macOS)."
          },
          {
            predict: {
              ask: "Under load with the leak, what happens to the O column after each full collection?",
              answer: "It drops less each time: the floor rises because the static collection keeps everything reachable. Eventually full collections run back to back, free almost nothing, and the app throws OutOfMemoryError."
            },
            text: "In Terminal 2, find your app PID and watch Old Gen usage in real time.",
            code:
`# jps = Java Process Status  |  -l = show full class or jar name
jps -l

# jstat -gcutil: GC stats polled every 2000ms (2 sec)
# S0/S1=Survivor%  E=Eden%  O=OldGen%  M=Metaspace%  YGC/FGC=GC counts
jstat -gcutil YOUR_PID 2000`,
            lang: "bash",
            note: "Watch the O column climb toward 100%. At 100% the app OOMErrors and writes a heap dump to /tmp/"
          },
          {
            text: "Take a manual heap dump before OOM occurs, then open it in Eclipse MAT.",
            code:
`# Take heap dump manually (find PID from jps first)
# format=b = binary (required by MAT)  |  file = output path
jmap -dump:format=b,file=/tmp/manual.hprof YOUR_PID

# Then in Eclipse MAT:
# File → Open Heap Dump → /tmp/manual.hprof
# Run: File → Leak Suspects Report`,
            lang: "bash",
            note: "In the Leak Suspects report: find the object retaining the most heap. Click through the 'Shortest paths to accumulation point' to see the reference chain. You should find your static field holding the growing collection."
          },
          {
            text: "Fix the leak. Then list two other common Java memory leak patterns from your reading — one involving ThreadLocal and one involving event listeners."
          }
        ],
        hints: [
          { label: "Simple intentional leak", body: "private static final Map<String, byte[]> cache = new HashMap<>(); — on every request add: cache.put(UUID.randomUUID().toString(), new byte[50_000]); — 50KB per request, never cleared. jstat O% climbs at a rate proportional to your request rate. In MAT's dominator tree: YourController → static HashMap → all byte arrays." },
          { label: "Four common Spring Boot leak patterns", body: "1) Static collections grown without bounds (this lab). 2) ThreadLocal values added in a filter but never removed — accumulate in Tomcat's thread pool threads permanently. 3) Listeners or callbacks added to a long-lived registry and never removed, so the registry keeps them reachable. 4) Classloader leaks during hot redeploy — Metaspace grows each redeploy, not heap, requiring a full restart." }
        ],
        solution: null
      },
      {
        num: 2, title: "Thread dump analysis",
        goal: "Thread dumps reveal every thread's state at an instant in time. Learn to read them to diagnose stuck threads, pool exhaustion, and HikariCP wait patterns.",
        setup: {
          desc: "A slow endpoint holds a thread for 30 seconds. The starter already has <code>/hold</code>: skip the code below unless you use your own app.",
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
            text: "Hit /hold with 10 concurrent requests, then take a thread dump while they're running.",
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
              ask: "Ten requests sleep inside /hold. Which thread state will they show, and are they using CPU?",
              answer: "TIMED_WAITING (sleeping), with Thread.sleep near the top of the stack. They use no CPU but each still occupies a request thread, which is how a slow call exhausts a server pool."
            },
            text: "Open the thread dump and find the sleeping threads. What state are they in? What does the stack trace show?",
            code:
`# Count threads by state
grep 'java.lang.Thread.State' /tmp/threaddump.txt | sort | uniq -c`,
            lang: "bash",
            note: "TIMED_WAITING threads are sleeping (Thread.sleep). Their stack traces show Thread.sleep at the top. WAITING threads are waiting indefinitely. BLOCKED threads are trying to acquire a monitor lock."
          },
          {
            text: "Paste the thread dump into fastthread.io and read the 'Thread State' pie chart.",
            code: "open https://fastthread.io",
            lang: "bash",
            note: "A pie chart dominated by BLOCKED threads means heavy lock contention. Many threads parked inside HikariCP's getConnection (usually TIMED_WAITING) are the signature of pool exhaustion."
          },
          {
            text: "Now simulate HikariCP exhaustion: set pool size = 3, write an endpoint that holds a connection for 5 seconds, hit it with 10 requests (the starter's db profile already uses a pool of 3 with a 3 s connection timeout, so dump quickly). Take another thread dump and find the threads waiting for a connection — what does their stack trace show?"
          }
        ],
        hints: [
          { label: "HikariCP exhaustion signature in thread dump", body: "Threads waiting for a DB connection from HikariCP appear as TIMED_WAITING with this stack pattern near the top: java.util.concurrent.locks.LockSupport.parkNanos → com.zaxxer.hikari.util.ConcurrentBag.borrow → com.zaxxer.hikari.pool.HikariPool.getConnection → com.zaxxer.hikari.HikariDataSource.getConnection. If you see many threads with this pattern, your pool is exhausted. Check maximum-pool-size and connection-timeout in your HikariCP config." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Tool", name: "Eclipse Memory Analyser (MAT)", url: "https://www.eclipse.org/mat/downloads.php", desc: "Industry-standard heap dump analyser. 'Leak Suspects' report finds the problem automatically." },
      { type: "Tool", name: "FastThread.io", url: "https://fastthread.io", desc: "Visual thread dump analyser. Identifies deadlocks and blocked threads automatically." },
      { type: "Baeldung", name: "Java Memory Leak Guide", url: "https://www.baeldung.com/java-memory-leaks", desc: "All common patterns: static collections, ThreadLocal, event listeners, classloader leaks." }
    ],
    checklist: [
      "Built an intentional leak and confirmed heap growth with jstat O% column",
      "Took a heap dump and opened it in Eclipse MAT",
      "Found the leaking object via the Leak Suspects report and dominator tree",
      "Took a thread dump during load and identified sleeping threads by state",
      "Simulated HikariCP exhaustion and found the waiting pattern in the thread dump"
    ]
  }

  ] // end java.weeks
}
