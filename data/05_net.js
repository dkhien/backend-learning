// ================================================================
// MODULE 5 — NETWORKING
// ================================================================
export default {
  id: "net", title: "Networking Fundamentals", color: "#0c6652",
  tagClass: "tag-net", icon: "🌐",
  desc: "TCP/IP, TLS, and HTTP — what happens between a client request and your Spring Boot controller. Understanding this lets you diagnose latency and connection issues at the network level.",
  weeks: [
  {
    id: "net-w14", num: "Week 14", module: "net", optional: true,
    title: "OSI Layers & TCP/IP Debugging",
    subtitle: "Match each network problem to the right layer",
    hours: 11, tagClasses: ["tag-net","tag-time"],
    tagLabels: ["Networking","~11 hours"],
    ddia: {
      chapter: "Chapter 8 — The Trouble with Distributed Systems",
      note: "Read 'Unreliable Networks' first: it explains why handshakes, retransmits and timeouts exist."
    },
    story: "A partner call hangs 30 seconds and fails. Two engineers blame code and DNS; two hours pass. One TCP check would show the SYN was never answered: a firewall rule.",
    intuition: {
      analogy: "Like a lost parcel: is there a road (ping), an open door (TCP port), a valid ID check (TLS), a correct reply (HTTP)?",
      breaks: "Layers are a thinking tool. A blocked ping proves little: many networks drop ICMP but allow TCP."
    },
    qa: [
      { q: "Connection refused vs connect timeout?",
        a: "Refused means a reset came back: host reachable, nothing listening. Timeout means silence, usually a firewall drop. Short timeouts fail fast but can falsely fail slow paths." },
      { q: "What does the TCP handshake cost?",
        a: "One round trip before data, more for TLS. Pools and keep-alive avoid it, but idle connections go stale and need lifetime limits." },
      { q: "Many TIME_WAIT vs many CLOSE_WAIT?",
        a: "TIME_WAIT is normal on the closing side, though huge connection rates can exhaust ports. CLOSE_WAIT means the peer closed and your app didn't: usually a leak." },
      { q: "What does TLS 1.3 improve over 1.2?",
        a: "A full handshake takes one round trip, not two, and weak options are gone. 0-RTT is faster but replayable, so use it only for safe requests." },
      { q: "Ping fails. Is the service down?",
        a: "Not necessarily; ICMP is often filtered. Test the real port with nc or curl." },
      { q: "Why set both connect and read timeouts?",
        a: "Connect bounds setup; read bounds waiting for data. Without them stuck peers hold threads forever. Too tight fails healthy slow requests; base them on measured latency." }
    ],
    objectives: [
      "Map OSI layers to real tools",
      "Test reachability with ping and traceroute",
      "Test TCP ports with nc and inspect them with ss",
      "Measure DNS, TCP and TLS cost with curl -w"
    ],
    diagram: { type: "osi", caption: "OSI model — every layer, its tools, and its banking relevance", intro: "Start at the right layer: reachable? (ping). Port open? (nc). TLS valid? (openssl). App answering? (curl). The table below maps each layer to tools and banking scenarios." },
    labs: [
      {
        num: 1,
        title: "Layer 3 — ping and traceroute",
        goal: "Check reachability with ping, then find the failing hop with traceroute.",
        setup: {
          desc: "Make sure lab Postgres runs. No lab kit? Use the manual command.",
          steps: [{ code: "./labs/lab.sh up db", lang: "bash" }, { text: "Fallback, for a container you created by hand:", code: "docker start pg-lab", lang: "bash" }]
        },
        explore: [
          {
            text: "Ping localhost and an external host. Read round-trip time, packet loss and TTL.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`ping -c 5 localhost
ping -c 5 8.8.8.8` },
              { os: "Windows", lang: "bash", code:
`ping -n 5 localhost
ping -n 5 8.8.8.8` }
            ],
            note: "TTL starts at 64 (Linux) or 128 (Windows), minus 1 per hop. Any packet loss means a degraded path."
          },
          {
            text: "Run traceroute. Find the hop where latency suddenly jumps.",
            os_tabs: [
              { os: "Linux", lang: "bash", code:
`traceroute 8.8.8.8
traceroute -T 8.8.8.8` },
              { os: "macOS", lang: "bash", code:
`traceroute 8.8.8.8
traceroute -I 8.8.8.8` },
              { os: "Windows", lang: "bash", code:
`tracert 8.8.8.8` }
            ],
            note: "* * * only means a router ignores probes. Look for big jumps, like 2 ms to 180 ms."
          },
          {
            text: "Trace to your Postgres container, then to an external host. How many hops each?"
          }
        ],
        hints: [
          {
            label: "How traceroute works",
            body: "Traceroute sends TTL=1, TTL=2, TTL=3... Each router drops the packet at TTL 0 and replies ICMP Time Exceeded, revealing a hop. Linux -T uses TCP SYN probes that pass more firewalls; macOS -I uses ICMP."
          }
        ],
        solution: null
      },
      {
        num: 2,
        title: "Layer 4 — nc (netcat) for raw TCP testing",
        goal: "Test raw TCP ports to separate network from application problems.",
        explore: [
          {
            predict: {
              ask: "Nothing listens on a local port. Does nc fail immediately or hang?",
              answer: "Immediately: the kernel answers SYN with RST, shown as refused. A hang means a firewall is dropping packets."
            },
            text: "Run each command. Which outcome: open, instant refusal, or silence until timeout?",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`nc -zv localhost 5432
nc -zv localhost 6379
nc -zv -w 3 localhost 8080` },
              { os: "Windows", lang: "bash", code:
`Test-NetConnection -ComputerName localhost -Port 5432
Test-NetConnection -ComputerName localhost -Port 6379` }
            ],
            note: "-z scans without data, -w 3 waits 3 s. Refused and timeout have different causes and fixes."
          },
          {
            text: "Run nc as an echo server in one terminal, connect from another, type a line.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`# Terminal 1 — start a listener
nc -l 8888

# Terminal 2 — connect
nc localhost 8888` },
              { os: "Linux (traditional netcat)", lang: "bash", code:
`# Terminal 1
nc -l -p 8888

# Terminal 2
nc localhost 8888` },
              { os: "Windows", lang: "bash", code:
`# Terminal 1 (PowerShell)
$l = [Net.Sockets.TcpListener]::new(8888)
$l.Start()
$c = $l.AcceptTcpClient()
Write-Host "Client connected!"

# Terminal 2
Test-NetConnection -ComputerName localhost -Port 8888` }
            ],
            note: "Text appearing proves TCP works end-to-end. nc can stand in for your real service."
          },
          {
            text: "Find your Postgres connections. HikariCP pool connections show as ESTABLISHED.",
            os_tabs: [
              { os: "Linux", lang: "bash", code:
`ss -tnp
ss -tnp | grep 5432
ss -tn | awk 'NR>1 {print $1}' | sort | uniq -c` },
              { os: "macOS", lang: "bash", code:
`netstat -an -p tcp | grep 5432
lsof -i :5432` },
              { os: "Windows", lang: "bash", code:
`netstat -ano | findstr :5432
Get-NetTCPConnection | Where-Object { $_.RemotePort -eq 5432 }` }
            ],
            note: "TIME_WAIT is normal after close. CLOSE_WAIT means your app hasn't closed: a possible leak."
          }
        ],
        hints: [
          {
            label: "Refused vs timeout",
            body: "Refused is an instant RST: host reachable, nothing listening; start the service or fix the port. Timeout is a dropped SYN: a firewall; check rules, security groups, VPN routing."
          }
        ],
        solution: null
      },
      {
        num: 3,
        title: "Layers 6–7 — curl timing and TLS inspection",
        goal: "Measure each connection phase with curl and inspect TLS.",
        explore: [
          {
            predict: {
              ask: "On a distant HTTPS server, which costs more: TCP connect or TLS handshake?",
              answer: "Both cost round trips. TLS is usually larger: TLS 1.3 adds one round trip plus crypto, TLS 1.2 two."
            },
            text: "Run curl's timing output twice. DNS drops to near zero the second time.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`curl -s -o /dev/null \
  -w "DNS:   %{time_namelookup}s\n\
TCP:   %{time_connect}s\n\
TLS:   %{time_appconnect}s\n\
TTFB:  %{time_starttransfer}s\n\
Total: %{time_total}s\n\
HTTP:  %{http_code}\n" \
  https://httpbin.org/get` },
              { os: "Windows (cmd)", lang: "bash", code:
`curl -s -o NUL ^
  -w "DNS:   %%{time_namelookup}s\n" ^
  -w "TCP:   %%{time_connect}s\n" ^
  -w "TLS:   %%{time_appconnect}s\n" ^
  -w "Total: %%{time_total}s\n" ^
  https://httpbin.org/get` }
            ],
            note: "TCP = time_connect minus time_namelookup. TLS = time_appconnect minus time_connect."
          },
          {
            text: "Compare TLS 1.2 and 1.3. Find the Protocol line in each output.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`openssl s_client -connect google.com:443 -tls1_3 2>&1 \
  | grep -E "Protocol|Cipher"

openssl s_client -connect google.com:443 -tls1_2 2>&1 \
  | grep -E "Protocol|Cipher"` },
              { os: "Windows (PowerShell)", lang: "bash", code:
`$req = [Net.HttpWebRequest]::Create("https://google.com")
$resp = $req.GetResponse()
$cert = $req.ServicePoint.Certificate
Write-Host "Subject: $($cert.Subject)"
Write-Host "Expires: $($cert.GetExpirationDateString())"` }
            ],
            note: "At 50 ms RTT, TLS 1.3 saves 50 ms per new connection. Pooling skips the handshake entirely."
          },
          {
            text: "Check whether local Postgres has TLS enabled. What would an eavesdropper see without it?",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`openssl s_client \
  -connect localhost:5432 \
  -starttls postgres 2>&1 \
  | head -20` },
              { os: "Windows (Git Bash / WSL)", lang: "bash", code:
`openssl s_client \
  -connect localhost:5432 \
  -starttls postgres 2>&1 \
  | head -20` }
            ]
          }
        ],
        hints: [
          {
            label: "Reading curl -w timing fields",
            body: "Fields are cumulative: time_namelookup is DNS; time_connect adds TCP; time_appconnect adds TLS; time_starttransfer adds server processing. Subtract the previous field to isolate a phase."
          }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Free book", name: "High Performance Browser Networking", url: "https://hpbn.co/", desc: "Chapters 2 (TCP) and 4 (TLS). Free online." },
      { type: "Linux man", name: "ss(8)", url: "https://man7.org/linux/man-pages/man8/ss.8.html", desc: "Full reference for ss and its output." },
      { type: "Cloudflare", name: "TLS 1.3 Explained", url: "https://blog.cloudflare.com/rfc-8446-aka-tls-1-3/", desc: "Handshake diagrams; shows the round-trip reduction." },
      { type: "DDIA", name: "Chapter 8 — Distributed Systems Trouble", url: null, desc: "Why TCP's reliability mechanisms exist." }
    ],
    checklist: [
      "Read ping and traceroute output, including * * *",
      "Told refused from timeout using nc",
      "Used nc as a listener to test TCP",
      "Found Postgres connections in ss or netstat",
      "Measured DNS, TCP and TLS costs with curl -w",
      "Compared TLS 1.2 and 1.3 round trips"
    ]
  },

  {
    id: "net-w15", num: "Week 15", module: "net", optional: true,
    title: "HTTP, DNS & App-Layer Debugging",
    subtitle: "Debug HTTP with curl and DNS with dig",
    hours: 10, tagClasses: ["tag-net","tag-time"],
    tagLabels: ["Networking","~10 hours"],
    ddia: null,
    viz: ["http-hol"],
    story: "After a failover a gateway gets a new IP. Your Java service keeps calling the old one: the JVM cached DNS. Try HTTP head-of-line blocking below.",
    intuition: {
      analogy: "DNS is a phone book copy that goes stale. HTTP/1.1 is one checkout lane; HTTP/2 shares one lane; HTTP/3 gives each basket its own.",
      breaks: "Caches stack up: JVM, OS, resolver, each with own rules. HTTP/3 streams still share congestion control."
    },
    qa: [
      { q: "What does HTTP/2 fix about head-of-line blocking?",
        a: "It removes the HTTP-level queue: streams share one connection. TCP still delivers in order, so one lost packet stalls all streams. HTTP/3 over QUIC confines the stall to one stream." },
      { q: "Is HTTP/2 always faster than HTTP/1.1?",
        a: "No. It helps with many small concurrent requests and high latency. On lossy links one TCP connection can be worse, and an L4 balancer pins all requests to one backend." },
      { q: "How do you set the JVM DNS cache TTL?",
        a: "Set security property networkaddress.cache.ttl in java.security, or Security.setProperty before the first lookup. A short TTL follows changes sooner but sends more DNS queries." },
      { q: "Why call an old IP despite a short DNS TTL?",
        a: "Pooled keep-alive connections stay open and never resolve again. Limit connection lifetime in the client, paying some extra handshakes." },
      { q: "Does Kubernetes make DNS caching irrelevant?",
        a: "A Service name resolves to a stable ClusterIP, hiding pod changes. Headless Services, external endpoints and managed failovers expose real IPs, so caching matters again." },
      { q: "401 vs 403, and 502 vs 504?",
        a: "401: not authenticated; 403: not allowed. 502: bad upstream response; 504: upstream timed out. After a 504 the work may be done, so retries need idempotency." }
    ],
    objectives: [
      "Debug HTTP requests with curl -v",
      "Compare HTTP/1.1 and HTTP/2 timing",
      "Trace DNS resolution with dig or nslookup",
      "Fix the JVM DNS cache that causes stale routing"
    ],
    labs: [
      {
        num: 1,
        title: "curl for HTTP debugging",
        goal: "Use curl -v to see exactly what was sent and received.",
        explore: [
          {
            predict: {
              ask: "In curl -v output, what appears first: request headers or the TLS handshake?",
              answer: "The TLS handshake. DNS, TCP and TLS finish before any HTTP header is sent."
            },
            text: "Run a verbose request. Find the TCP connect, request headers and response headers.",
            os_tabs: [
              { os: "All platforms", lang: "bash", code:
`curl -sv -o /dev/null https://httpbin.org/get 2>&1` }
            ],
            note: "* is curl events, > is your request, < is the server's response."
          },
          {
            text: "Send a POST with a JSON body, as your service does to payment APIs.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`curl -X POST https://httpbin.org/post \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-token" \
  -d '{"accountId": 42, "amount": 1000.00}' \
  | python3 -m json.tool` },
              { os: "Windows (cmd)", lang: "bash", code:
`curl -X POST https://httpbin.org/post ^
  -H "Content-Type: application/json" ^
  -d "{\"accountId\": 42, \"amount\": 1000.00}"` },
              { os: "Windows (PowerShell)", lang: "bash", code:
`$body = @{ accountId = 42; amount = 1000.00 } | ConvertTo-Json
$params = @{
  Uri         = "https://httpbin.org/post"
  Method      = "POST"
  Body        = $body
  ContentType = "application/json"
}
Invoke-RestMethod @params` }
            ]
          },
          {
            text: "Time five sequential requests on HTTP/1.1 and HTTP/2, then confirm the negotiated version.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`time for i in 1 2 3 4 5; do
  curl -s --http1.1 -o /dev/null https://httpbin.org/get
done

time for i in 1 2 3 4 5; do
  curl -s --http2 -o /dev/null https://httpbin.org/get
done

curl -sv --http2 -o /dev/null https://httpbin.org/get 2>&1 | grep "HTTP/"

curl -sv --http2 -o /dev/null -o /dev/null \\
  https://httpbin.org/get https://httpbin.org/get 2>&1 | grep -iE "re-?us"` },
              { os: "Windows", lang: "bash", code:
`curl --http1.1 -sv -o NUL https://httpbin.org/get 2>&1 | findstr "HTTP"
curl --http2   -sv -o NUL https://httpbin.org/get 2>&1 | findstr "HTTP"` }
            ],
            note: "Each curl process reconnects; two URLs in one curl show reuse. HTTP/3 stops one lost packet blocking other streams."
          }
        ],
        hints: [
          {
            label: "Common curl flags",
            body: "-X method, -H header, -d body (@file.json from file), -u basic auth, -k skip TLS check (dev only), -L follow redirects, -v verbose, -s silent, -o discard body, --http1.1/--http2 force protocol, -w timing format."
          }
        ],
        solution: null
      },
      {
        num: 2,
        title: "DNS resolution and the JVM cache trap",
        goal: "Trace DNS from root to answer, then fix the JVM cache trap.",
        explore: [
          {
            text: "Trace the DNS hierarchy: root, TLD, authoritative nameserver, answer.",
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`dig +trace google.com
dig google.com A
dig @8.8.8.8 google.com A
dig google.com MX` },
              { os: "Windows", lang: "bash", code:
`nslookup google.com
nslookup -type=MX google.com
Resolve-DnsName google.com -Type A
Resolve-DnsName google.com -Server 8.8.8.8` }
            ],
            note: "The number before 'IN A' is the TTL in seconds. Low TTL propagates changes faster but costs more queries."
          },
          {
            predict: {
              ask: "On a default OpenJDK install, what does Security.getProperty return?",
              answer: "Usually null: it is commented out, so the JVM default applies (30 s in OpenJDK). Images can override it; check."
            },
            text: "Log the JVM DNS cache TTL at startup (@PostConstruct or main()).",
            code:
`System.out.println(
  "DNS TTL: " +
  java.security.Security.getProperty(
    "networkaddress.cache.ttl"
  )
);`,
            lang: "java",
            note: "-1 caches forever; null means JVM default. Long caching hurts when clients see real IPs, not ClusterIPs."
          },
          {
            text: "Set both TTLs at the start of main(), before any lookup, then print again.",
            code:
`java.security.Security.setProperty(
  "networkaddress.cache.ttl", "30");
java.security.Security.setProperty(
  "networkaddress.cache.negative.ttl", "5");`,
            lang: "java",
            note: "These are security properties, so -Dnetworkaddress.cache.ttl does nothing. Alternatives: java.security, or -Dsun.net.inetaddr.ttl as fallback."
          }
        ],
        hints: [
          {
            label: "JVM DNS cache default",
            body: "The JDK reads networkaddress.cache.ttl from $JAVA_HOME/conf/security/java.security. Unset means 30 s in OpenJDK, or forever with a security manager. A service mesh like Istio makes DNS caching irrelevant."
          }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Free book", name: "HPBN Chapter 12 — HTTP/2", url: "https://hpbn.co/http2/", desc: "Stream multiplexing, flow control, header compression." },
      { type: "Cloudflare", name: "How DNS Works", url: "https://www.cloudflare.com/learning/dns/what-is-dns/", desc: "Visual walkthrough of resolvers and TTL." },
      { type: "Baeldung", name: "Java DNS Cache TTL", url: "https://www.baeldung.com/java-dns-cache-ttl", desc: "JVM DNS caching and Kubernetes configuration." }
    ],
    checklist: [
      "Inspected request and response headers with curl -v",
      "Sent a JSON POST and checked the response",
      "Explained HTTP/1.1 versus HTTP/2 timing",
      "Traced DNS with dig +trace or Resolve-DnsName",
      "Found the JVM DNS TTL and its stale-routing risk",
      "Set networkaddress.cache.ttl to 30"
    ]
  }
]
}
