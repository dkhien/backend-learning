// ================================================================
// MODULE 8 — RELIABILITY
// What to do when a call or message can fail, time out, or arrive twice
// ================================================================
export default {
  id: "rel", title: "Reliability", color: "#15803d",
  tagClass: "tag-rel", icon: "🛡",
  desc: "Timeouts, retries with backoff and jitter, circuit breakers, idempotency keys, the transactional outbox and sagas — the application-level answers to calls and messages that fail, time out or arrive twice.",
  weeks: [

  {
    id: "rel-w19", num: "Week 19", module: "rel",
    title: "Reliability: Retries, Idempotency, Outbox & Saga",
    subtitle: "What to do when a call or message can fail, time out, or arrive twice",
    hours: 13, tagClasses: ["tag-rel", "tag-time"], tagLabels: ["Reliability", "~13 hours"],

    objectives: [
      "Explain why a timeout cannot tell \"slow\", \"dead\" and \"done but the reply was lost\" apart, and what that forces on every retry",
      "Implement retry with exponential backoff and jitter, and demonstrate the synchronized retry storm it prevents",
      "Configure a circuit breaker and describe its CLOSED → OPEN → HALF_OPEN → CLOSED transitions",
      "Build an idempotent POST endpoint: atomic claim via a unique constraint, payload fingerprint, stored response, 409/422 rules and lease recovery",
      "Reproduce a lost event caused by a dual write and fix it with a transactional outbox, a SKIP LOCKED relay and an idempotent consumer",
      "Compare saga choreography and orchestration, design compensations, and state what isolation a saga gives up",
      "Decide when splitting a service is worth its distributed-systems cost, and recognise a distributed monolith"
    ],

    story: "A customer taps <b>Pay €100</b>. The payment service calls the card processor, which charges the card — but the reply is lost. After 5 s the HTTP client times out, the mobile app retries, and the card is charged a second time. The same afternoon the order service commits an order, then its pod is killed before it publishes <code>OrderPaid</code>: the warehouse never ships, and nothing ever retries, because nobody knows an event is missing. Neither bug shows up in a single-process test; both live in the gaps between a call, a commit and a message. <em>Week 18 made delivery between Kafka and your consumer reliable. Kafka cannot know that your handler already charged the card — that application-level half is this week.</em>",

    intuition: {
      analogy: "You post a cheque to pay a bill and hear nothing for a week. Was the letter lost, is the bank slow, or did they cash it and the confirmation got lost? From your kitchen you cannot tell — and that is every network call. Posting a second cheque might pay twice, so you write the invoice number on it and the bank keeps a ledger: \"invoice 8812 is already paid, here is the receipt again\". Now resending is safe (<b>idempotency</b>). If the bank's phone line is jammed you do not redial every second together with everyone else (<b>backoff + jitter</b>), and after five failed calls you stop calling for an hour (<b>circuit breaker</b>). So the \"tell the landlord\" letter is never forgotten, you write it on the same notebook page as the payment and a courier works through the notebook (<b>outbox</b>). A trip with flight + hotel + car where the car turns out to be unavailable is undone by cancelling the hotel and the flight, with fees (<b>saga</b> with <b>compensations</b>).<br><br><b>Phone call or letter?</b> The same request can travel two ways:<table class=\"compare-table\"><tr><th></th><th>Synchronous (HTTP / gRPC request-reply)</th><th>Asynchronous (message via a broker)</th></tr><tr><td>Caller</td><td>waits for the answer</td><td>hands the message over and moves on</td></tr><tr><td>Coupling in time</td><td>both sides must be up now</td><td>the receiver can be down; the broker buffers</td></tr><tr><td>Failure looks like</td><td>timeout or error, right away</td><td>growing lag, a message in a dead-letter topic</td></tr><tr><td>Latency</td><td>sum of every hop in the chain</td><td>the caller is fast; the work finishes later</td></tr><tr><td>Good for</td><td>reads, and \"I need the answer to continue\"</td><td>events, fan-out, smoothing load spikes</td></tr><tr><td>Duplicates come from</td><td>client retries after a timeout</td><td>at-least-once redelivery</td></tr></table>",
      breaks: "The post takes days; networks fail in milliseconds at thousands of requests per second, so \"wait and see\" becomes a timeout — a guess that is sometimes wrong in both directions. The bank's ledger is one book read by one clerk; in software the \"already paid?\" check and the payment must be a single atomic step, or two clerks will both cash the cheque. And cancelling a hotel is not erasing the booking: meanwhile other people saw the room as taken. A compensation corrects the world; it never restores isolation."
    },

    viz: ["rel-breaker", "rel-idempotency", "rel-outbox", "rel-saga"],

    terms: [
      { term: "Timeout", def: "How long a caller waits before giving up. It turns \"no answer\" into a decision, but cannot tell whether the request was lost, is still running, or succeeded with the reply lost. Every remote call needs one; most HTTP clients default to waiting a very long time or forever.", analogy: "how long you stay on hold" },
      { term: "Retry with exponential backoff + jitter", def: "Retry a failed call after waits that double (100 ms, 200 ms, 400 ms…) up to a max attempt count, and randomise each wait (<i>jitter</i>) so clients that failed together do not retry together. Retry only transient errors (timeouts, 503, connection reset), never 4xx." },
      { term: "Retry budget", def: "A cap on how much extra load retries may add, e.g. \"retries ≤ 10% of requests\" or a single retrying layer in the call chain. Three layers that each retry 3 times turn one user click into up to 64 calls at the bottom." },
      { term: "Circuit breaker", def: "Wraps calls to a dependency and counts failures. <b>CLOSED</b>: calls pass. Failure rate over a window ≥ threshold → <b>OPEN</b>: calls fail immediately without touching the dependency. After a wait → <b>HALF_OPEN</b>: a few trial calls decide between CLOSED and OPEN again.", analogy: "the fuse box in your house" },
      { term: "Bulkhead", def: "Separate, bounded resources (thread pool, connection pool, semaphore) per dependency, so one slow dependency can exhaust only its own share instead of every request thread.", analogy: "watertight compartments in a ship" },
      { term: "Rate limiting & fallback", def: "<b>Rate limiting</b> caps how many calls per time window a client may make (protects the callee). A <b>fallback</b> is what you answer when a call is not possible: cached data, a default, a degraded feature, or a clear \"try later\"." },
      { term: "Idempotency key", def: "A unique id for one <i>intended</i> operation, sent with every attempt (e.g. header <code>Idempotency-Key</code>): a client-generated UUID, or a deterministic business key such as an invoice id. Scope it by client and operation, so two clients cannot collide." },
      { term: "Request fingerprint", def: "A hash of the meaningful request fields, stored with the key. Same key + different fingerprint means the client reused a key for a different request → reject (422) instead of replaying the wrong answer." },
      { term: "Atomic claim", def: "Reserve the key with one statement the database arbitrates: <code>INSERT … ON CONFLICT DO NOTHING</code> on a unique constraint. Exactly one concurrent request gets 1 row back and owns the work. SELECT-then-INSERT is a race." },
      { term: "Lease (with fencing)", def: "The owner of an IN_PROGRESS key holds it only until <code>locked_until</code>. If it crashes, a later request may take over once the lease expires. The new owner id acts as a fencing token: a stale owner's final UPDATE <code>… WHERE owner = me</code> matches 0 rows and rolls back." },
      { term: "Delivery semantics", def: "<b>At-most-once</b>: never retried, may be lost. <b>At-least-once</b>: retried until acknowledged, may be duplicated — the default for anything reliable. <b>Exactly-once</b> end-to-end does not exist over an unreliable network; you get <i>effectively-once</i> = at-least-once delivery + idempotent processing." },
      { term: "Dual write", def: "Writing to two systems (e.g. Postgres and Kafka) in sequence without a transaction spanning both. A crash between the two leaves them disagreeing: a lost event or a ghost event." },
      { term: "Transactional outbox", def: "Insert the event into an <code>outbox</code> table in the <i>same local transaction</i> as the business change. A relay (a poller using <code>FOR UPDATE SKIP LOCKED</code>, or CDC reading the WAL) publishes unsent rows and marks them sent. Never loses an event; may publish one twice." },
      { term: "Inbox / processed-message table", def: "The consumer-side twin of the outbox: before applying a message, insert its id into <code>processed_messages</code> with a primary key, in the same transaction as the effect. 0 rows inserted = already processed → skip." },
      { term: "Two-phase commit (2PC / XA)", def: "A coordinator asks every participant to <i>prepare</i>, then tells all to <i>commit</i>. Atomic across systems, but participants hold locks while in doubt, a coordinator failure can block them, and many brokers and cloud services do not support it — so microservices mostly avoid it." },
      { term: "Saga & compensating action", def: "A long business transaction split into local transactions, one per service. If step N fails, the already-completed steps are undone by <b>compensations</b> run in reverse (refund, release stock, cancel). Compensations must be idempotent and retried until they succeed." },
      { term: "Choreography vs orchestration", def: "<b>Choreography</b>: services react to each other's events; no central brain, but the flow is spread over many listeners and hard to see. <b>Orchestration</b>: one orchestrator sends commands and keeps the saga state; the flow is explicit and easy to monitor, at the cost of a central component." },
      { term: "Bounded context & database per service", def: "Split along business capabilities that own their data and language (Payments, Orders), each with a private database. Start with a well-modularised monolith; split when a team, scaling or deployment need justifies the network, consistency and operations cost." },
      { term: "Distributed monolith / chatty services", def: "Anti-patterns: services that must be deployed together, share a database, or need many synchronous calls per user request. You pay all the costs of distribution and keep the coupling of a monolith." },
      { term: "gRPC vs REST", def: "REST: JSON over HTTP, human-readable, universal tooling, HTTP caching. gRPC: Protobuf over HTTP/2, generated typed clients, streaming, deadlines propagated across calls — efficient for internal service-to-service traffic, but harder to debug by hand and to expose to browsers." },
      { term: "CQRS (know the name)", def: "Command Query Responsibility Segregation: separate write model and read model(s), often with the read side updated asynchronously from events. Useful when reads and writes have very different shapes or load." },
      { term: "Event sourcing (know the name)", def: "Store the sequence of events as the source of truth and derive current state by replaying them. Gives a full audit trail and replay; costs schema evolution of events, snapshots and a harder mental model." },
      { term: "Strangler fig (know the name)", def: "Migrate a legacy system piece by piece: route one capability at a time to the new implementation behind a facade until the old system can be switched off." }
    ],

    ddiaFoundations: {
      chapter: "Ch 8, 9, 11, 12",
      ideas: [
        "In an asynchronous network a missing reply is indistinguishable from a lost request, a slow or dead remote, or a lost reply. A timeout is therefore a guess: too short and you declare live nodes dead and repeat work, too long and users wait for a node that is gone. This is why every retry needs idempotency underneath it (Ch 8).",
        "A process that believes it holds a lease can be paused (GC, VM migration) and wake up after the lease expired, still acting as owner. The fix is a fencing token — a number that increases with each new lease and is checked by the storage on every write — which is what our <code>owner</code> column does for a stuck IN_PROGRESS key (Ch 8).",
        "Atomic commit across nodes needs two-phase commit. Once a participant has voted yes it must wait for the coordinator, holding locks; if the coordinator is lost the participant is stuck \"in doubt\". That blocking behaviour and the operational cost of XA are why services prefer a local transaction plus asynchronous propagation — the outbox (Ch 9).",
        "Change data capture treats the database's write log as a stream: committed changes are extracted and published in order, so derived systems follow one source of truth. An outbox table read via CDC (e.g. Debezium on the WAL) is this idea applied to events (Ch 11).",
        "The end-to-end argument: deduplication in TCP or in the broker does not stop duplicates that a client creates by retrying. Only an operation id generated at the edge and checked where the effect is applied — ideally in the same transaction as the effect — suppresses duplicates end to end (Ch 12)."
      ],
      read: "Ch 8 \"Unreliable Networks\" and \"The leader and the lock / Fencing tokens\"; Ch 9 \"Atomic Commit and Two-Phase Commit (2PC)\" and \"Distributed Transactions in Practice\"; Ch 11 \"Change Data Capture\"; Ch 12 \"The End-to-End Argument for Databases\" (duplicate suppression, operation identifiers)"
    },

    labs: [
      {
        num: 1, title: "Flaky dependency: hand-written retry, retry storm, then a circuit breaker",
        goal: "Write retry with backoff yourself, watch synchronized retries hammer a recovering dependency, fix it with jitter, then add a Resilience4j circuit breaker and watch it open and close.",
        setup: {
          desc: "Use the starter app in <code>labs/starter</code> (Spring Boot 3.5, Java 17+). Both \"service A\" (the caller) and \"service B\" (the flaky dependency) live in the same app to keep the lab small — the HTTP call between them is real. Create the classes below in <code>com.banking.app.reliability</code>, one per file.",
          steps: [
            { text: "Service B — an endpoint you can switch to 503 that also counts how many calls arrive per 100 ms bucket:", lang: "java", code:
`@RestController
@RequestMapping("/flaky")
public class FlakyController {
  private final AtomicBoolean down = new AtomicBoolean();
  private final Map<Long, AtomicInteger> hits = new ConcurrentHashMap<>();

  @GetMapping
  public ResponseEntity<String> get() {
    long bucket = System.currentTimeMillis() / 100;
    hits.computeIfAbsent(bucket, b -> new AtomicInteger())
        .incrementAndGet();
    return down.get()
        ? ResponseEntity.status(503).body("down")
        : ResponseEntity.ok("ok");
  }

  @PostMapping("/down")
  public void setDown(@RequestParam boolean on) {
    down.set(on);
  }

  @GetMapping("/hits")
  public Map<Long, Integer> hits() {
    long first = hits.keySet().stream()
        .min(Long::compare).orElse(0L);
    Map<Long, Integer> out = new TreeMap<>();
    hits.forEach((b, c) -> out.put((b - first) * 100, c.get()));
    hits.clear();
    return out;
  }
}` },
            { text: "From the repository root, start Postgres and Kafka, then the app (delete week 18 listeners first; Ctrl-C and rerun the last command after each code change). Windows: <code>.\\labs\\lab.ps1</code>, quoting <code>\"db,kafka\"</code>. No lab kit: start your own Postgres and Kafka, then run <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=db,kafka</code> in <code>labs/starter</code>.", lang: "bash", code:
`./labs/lab.sh up db kafka
./labs/lab.sh app db,kafka` }
          ]
        },
        explore: [
          {
            text: "Write <code>CallerController</code> (service A): <code>GET /call</code> calls <code>/flaky</code> through a <code>RestClient</code> with a 500 ms connect and 1 s read timeout. On a 5xx or I/O error, retry up to 4 attempts in total, waiting 100, 200, 400 ms. Never retry a 4xx. Read the jitter switch from the property <code>retry.jitter</code> (default false); with jitter, wait a random time between 0 and the backoff (\"full jitter\").",
            reveal: true, lang: "java", code:
`@RestController
public class CallerController {
  private final RestClient http;
  private final boolean jitter;

  public CallerController(
      @Value("\${retry.jitter:false}") boolean jitter) {
    var f = new SimpleClientHttpRequestFactory();
    f.setConnectTimeout(500);
    f.setReadTimeout(1000);
    this.http = RestClient.builder()
        .baseUrl("http://localhost:8080")
        .requestFactory(f).build();
    this.jitter = jitter;
  }

  @GetMapping("/call")
  public String call() throws InterruptedException {
    long base = 100;
    for (int attempt = 1; ; attempt++) {
      try {
        return http.get().uri("/flaky").retrieve()
            .body(String.class);
      } catch (HttpClientErrorException e) {
        throw e;
      } catch (RestClientException e) {
        if (attempt == 4) throw e;
        long backoff = base << (attempt - 1);
        Thread.sleep(jitter
            ? ThreadLocalRandom.current().nextLong(backoff + 1)
            : backoff);
      }
    }
  }
}`,
            note: "Order of the catch blocks matters: <code>HttpClientErrorException</code> (4xx) is a subclass of <code>RestClientException</code>, so it must come first. A 4xx means the request itself is wrong — retrying cannot help."
          },
          {
            text: "Take B down, then fire 50 requests at the same moment and read B's per-100 ms histogram.",
            predict: {
              ask: "50 users, B is down, 4 attempts each, no jitter. How many calls reach B in total, and how are they spread over time?",
              answer: "About 200 calls (4× amplification) arriving in four spikes of roughly 50 at about 0, 100, 300 and 700 ms. Everyone failed together, so everyone waits the same backoff and comes back together."
            },
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`curl -s -X POST "localhost:8080/flaky/down?on=true"
curl -s localhost:8080/flaky/hits > /dev/null
seq 50 | xargs -P 50 -I{} \\
  curl -s -o /dev/null localhost:8080/call
curl -s localhost:8080/flaky/hits; echo` },
              { os: "Windows", lang: "bash", code:
`Invoke-RestMethod -Method Post "http://localhost:8080/flaky/down?on=true"
Invoke-RestMethod http://localhost:8080/flaky/hits | Out-Null
1..50 | ForEach-Object -ThrottleLimit 50 -Parallel {
  $p = @{ Uri = 'http://localhost:8080/call'; SkipHttpErrorCheck = $true }
  Invoke-WebRequest @p | Out-Null
}
Invoke-RestMethod http://localhost:8080/flaky/hits | ConvertTo-Json` }
            ],
            note: "The first <code>/flaky/hits</code> call just clears the counters. The Windows variant needs PowerShell 7 (<code>-Parallel</code>, <code>-SkipHttpErrorCheck</code>). The curl processes do not start in the exact same millisecond, so a spike may straddle two buckets."
          },
          {
            text: "Restart the app with jitter enabled and repeat the same commands.",
            code:
`RETRY_JITTER=true ./labs/lab.sh app db,kafka`,
            lang: "bash",
            note: "Same total (~200 calls — jitter does not reduce the number of retries), but the retries now spread across many buckets instead of landing as spikes. Against a dependency that is recovering, spikes are what knock it over again; a spread-out load lets it come back. To reduce the total, you need a retry budget or a breaker. PowerShell: <code>$env:RETRY_JITTER=\"true\"</code>, then the app command."
          },
          {
            text: "Bring B back (<code>on=false</code>) and confirm one call succeeds without retries. Then think about what the retry loop would do to <code>POST /payments</code> if the read timeout fired <i>after</i> B had already charged the card.",
            code: `curl -s -X POST "localhost:8080/flaky/down?on=false"
curl -s localhost:8080/call; echo`,
            lang: "bash",
            note: "A timeout after the effect happened plus a blind retry equals a duplicate. That is why Lab 2 exists: retry is only safe on top of idempotency."
          },
          {
            text: "Add Resilience4j to <code>labs/starter/pom.xml</code> (<code>spring-boot-starter-aop</code> is already there). You will configure a breaker named <code>flaky</code> in the next step, then restart the app.",
            code:
`<dependency>
  <groupId>io.github.resilience4j</groupId>
  <artifactId>resilience4j-spring-boot3</artifactId>
  <version>2.2.0</version>
</dependency>`,
            lang: "yaml",
            note: "Resilience4j's defaults are sized for production traffic (window 100 calls, minimum 100 calls, 60 s open): you would never see the breaker move in a lab. The config in the next step shrinks them."
          },
          {
            text: "Breaker configuration — a count-based window of the last 10 calls, evaluated after 5, opening at 50 % failures for 5 s, then allowing 3 trial calls. 4xx do not count as failures. Append it at the very end of <code>application.yml</code>, including the <code>---</code> line: the file is split into profile sections, and without the separator the block would belong to the <code>obs</code> section:",
            code:
`---
resilience4j:
  circuitbreaker:
    instances:
      flaky:
        sliding-window-type: COUNT_BASED
        sliding-window-size: 10
        minimum-number-of-calls: 5
        failure-rate-threshold: 50
        wait-duration-in-open-state: 5s
        permitted-number-of-calls-in-half-open-state: 3
        automatic-transition-from-open-to-half-open-enabled: true
        ignore-exceptions:
          - org.springframework.web.client.HttpClientErrorException`,
            lang: "yaml"
          },
          {
            text: "Put the remote call behind the breaker in its own bean (the annotation works through a Spring proxy — a self-invocation would bypass it, as in Week 8), and add <code>GET /call-cb</code>, which keeps your jittered retry but stops immediately when the breaker rejects the call.",
            reveal: true, lang: "java", code:
`@Component
public class FlakyClient {
  private final RestClient http = RestClient.builder()
      .baseUrl("http://localhost:8080").build();

  @CircuitBreaker(name = "flaky")
  public String get() {
    return http.get().uri("/flaky").retrieve()
        .body(String.class);
  }
}

// in CallerController (inject FlakyClient via the constructor)
@GetMapping("/call-cb")
public String callWithBreaker() throws InterruptedException {
  for (int attempt = 1; ; attempt++) {
    try {
      return flakyClient.get();
    } catch (CallNotPermittedException e) {
      return "fallback: B unavailable, try later";
    } catch (HttpClientErrorException e) {
      throw e;
    } catch (RestClientException e) {
      if (attempt == 4) throw e;
      long backoff = 100L << (attempt - 1);
      Thread.sleep(
          ThreadLocalRandom.current().nextLong(backoff + 1));
    }
  }
}`,
            note: "<code>CallNotPermittedException</code> means \"the breaker is OPEN, nothing was sent\" — retrying it would only spin. Imports: <code>io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker</code> and <code>io.github.resilience4j.circuitbreaker.CallNotPermittedException</code>."
          },
          {
            text: "Take B down, send 20 requests one after another, and watch the breaker state and B's hit count.",
            predict: {
              ask: "How many calls reach B before the breaker opens, and what do the remaining requests return?",
              answer: "About 5 calls (the minimum number of calls; all failed, 100 % ≥ 50 %). After that every request gets the fallback in microseconds and B's hit count stops growing — the breaker is shedding load for a dependency that cannot answer."
            },
            code:
`curl -s -X POST "localhost:8080/flaky/down?on=true"
curl -s localhost:8080/flaky/hits > /dev/null
for i in $(seq 20); do curl -s localhost:8080/call-cb; echo; done
curl -s localhost:8080/flaky/hits; echo
curl -s localhost:8080/actuator/circuitbreakers; echo`,
            lang: "bash"
          },
          {
            text: "Bring B back, wait more than 5 s, call <code>/call-cb</code> a few times and check the state again. Look at the transition history too.",
            code:
`curl -s -X POST "localhost:8080/flaky/down?on=false"
sleep 6
for i in $(seq 4); do curl -s localhost:8080/call-cb; echo; done
curl -s localhost:8080/actuator/circuitbreakers; echo
curl -s localhost:8080/actuator/circuitbreakerevents/flaky; echo`,
            lang: "bash",
            note: "The events endpoint shows the transitions OPEN → HALF_OPEN (after the wait) → CLOSED (3 successful trials); <code>/actuator/circuitbreakers</code> lists each breaker and its current details. The banking-app already exposes all actuator endpoints. Retry and breaker can also both be declared with annotations; Resilience4j's default aspect order is Retry(CircuitBreaker(…)), so each retry attempt passes through the breaker."
          }
        ],
        hints: [
          { label: "Imports for CallerController", body: "<code>org.springframework.web.client.RestClient</code>, <code>RestClientException</code>, <code>HttpClientErrorException</code>, <code>org.springframework.http.client.SimpleClientHttpRequestFactory</code>, <code>org.springframework.beans.factory.annotation.Value</code>, <code>java.util.concurrent.ThreadLocalRandom</code>. <code>RestClient</code> needs Spring Boot 3.2+ (the starter uses 3.5)." },
          { label: "My histogram shows only one bucket", body: "Check that B is actually down (<code>curl -i localhost:8080/flaky</code> → 503) and that the retry catches <code>RestClientException</code>. A 503 is thrown as <code>HttpServerErrorException</code>, which is a <code>RestClientException</code>." },
          { label: "The breaker never opens", body: "The annotation must be on a public method of a <i>different</i> bean than the caller, <code>spring-boot-starter-aop</code> must be on the classpath, and the instance name in the annotation must match the YAML key (<code>flaky</code>). Look for <code>flaky</code> in <code>/actuator/circuitbreakers</code>." },
          { label: "Where is the bulkhead?", body: "Resilience4j has <code>@Bulkhead(name = \"flaky\")</code> with <code>resilience4j.bulkhead.instances.flaky.max-concurrent-calls</code>. Try it with 5 concurrent calls while B is slow: the 6th is rejected immediately instead of taking a Tomcat thread." }
        ]
      },

      {
        num: 2, title: "Idempotent payment endpoint with plain Spring + SQL",
        goal: "Prove that check-then-act double-charges under concurrency, then build POST /payments with an atomic unique-constraint claim, fingerprint check, stored-response replay, 409/422 rules and lease recovery after a hard crash.",
        setup: {
          desc: "Same banking-app. You will use <code>JdbcTemplate</code> and <code>TransactionTemplate</code> (both auto-configured) — no idempotency library. Liquibase manages the app's own tables; create these lab tables by hand.",
          steps: [
            { text: "Open psql on the lab database (without the kit: <code>docker exec -it pg-lab psql -U postgres</code>):", lang: "bash", code: `./labs/lab.sh psql` },
            { text: "Create the tables. The primary key on <code>(client_id, idem_key)</code> is the whole trick:", lang: "sql", code:
`CREATE TABLE idempotency_keys (
  client_id     text        NOT NULL,
  idem_key      text        NOT NULL,
  fingerprint   text        NOT NULL,
  status        text        NOT NULL,
  owner         text        NOT NULL,
  locked_until  timestamptz NOT NULL,
  response_code int,
  response_body text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, idem_key)
);

CREATE TABLE payments (
  id         bigserial PRIMARY KEY,
  client_id  text          NOT NULL,
  idem_key   text          NOT NULL,
  amount     numeric(12,2) NOT NULL,
  to_account text          NOT NULL,
  created_at timestamptz   NOT NULL DEFAULT now()
);` },
            { text: "The request body type:", lang: "java", code: `public record PaymentRequest(BigDecimal amount, String toAccount) {}` }
          ]
        },
        explore: [
          {
            text: "Start with the naive version: look for an existing payment with this key, and if there is none, \"call the processor\" (the sleep) and insert. Add it to a new <code>PaymentController</code>.",
            lang: "java", code:
`@PostMapping("/payments/naive")
public ResponseEntity<String> naive(
    @RequestHeader("Client-Id") String client,
    @RequestHeader("Idempotency-Key") String key,
    @RequestBody PaymentRequest req) throws InterruptedException {
  Integer seen = jdbc.queryForObject("""
      SELECT count(*) FROM payments
      WHERE client_id = ? AND idem_key = ?""",
      Integer.class, client, key);
  if (seen > 0) return ResponseEntity.ok("already paid");
  Thread.sleep(500);
  jdbc.update("""
      INSERT INTO payments (client_id, idem_key, amount, to_account)
      VALUES (?, ?, ?, ?)""",
      client, key, req.amount(), req.toAccount());
  return ResponseEntity.status(201).body("paid");
}`
          },
          {
            text: "Fire 10 concurrent requests with the same key, then count the payments for that key.",
            predict: {
              ask: "How many payment rows will key K-naive have?",
              answer: "Usually 10 (at least several). Every request runs its SELECT before any of them has inserted, so all of them pass the check. The SELECT does not lock or reserve anything."
            },
            os_tabs: [
              { os: "Linux / macOS", lang: "bash", code:
`seq 10 | xargs -P 10 -I{} curl -s -o /dev/null \\
  -w "%{http_code}\\n" -X POST localhost:8080/payments/naive \\
  -H "Client-Id: c1" -H "Idempotency-Key: K-naive" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":100,"toAccount":"ACC-2"}'` },
              { os: "Windows", lang: "bash", code:
`1..10 | ForEach-Object -ThrottleLimit 10 -Parallel {
  $p = @{
    Method = 'Post'; Uri = 'http://localhost:8080/payments/naive'
    Headers = @{ 'Client-Id' = 'c1'; 'Idempotency-Key' = 'K-naive' }
    ContentType = 'application/json'
    Body = '{"amount":100,"toAccount":"ACC-2"}'
    SkipHttpErrorCheck = $true
  }
  (Invoke-WebRequest @p).StatusCode
}` }
            ],
            note: "Then in psql: <code>SELECT count(*) FROM payments WHERE idem_key = 'K-naive';</code>"
          },
          {
            text: "Now write the real endpoint <code>POST /payments</code>. (1) Compute a fingerprint of the body. (2) Claim the key with <code>INSERT … ON CONFLICT DO NOTHING</code> (status IN_PROGRESS, a random owner id, lease 15 s). (3) If you got 0 rows, read the existing row: different fingerprint → 422; COMPLETED → replay the stored code and body; IN_PROGRESS with a live lease → 409; expired lease → take over with a conditional UPDATE. (4) As owner, sleep 3 s (\"slow processor\"), then in ONE transaction insert the payment and mark the key COMPLETED with the response — guarded by <code>owner = ?</code>.",
            reveal: true, lang: "java", code:
`@PostMapping("/payments")
public ResponseEntity<String> pay(
    @RequestHeader("Client-Id") String client,
    @RequestHeader("Idempotency-Key") String key,
    @RequestBody PaymentRequest req) throws InterruptedException {
  String fp = fingerprint(req);
  String owner = UUID.randomUUID().toString();
  int claimed = jdbc.update("""
      INSERT INTO idempotency_keys
        (client_id, idem_key, fingerprint, status, owner, locked_until)
      VALUES (?, ?, ?, 'IN_PROGRESS', ?, now() + interval '15 seconds')
      ON CONFLICT DO NOTHING""", client, key, fp, owner);
  if (claimed == 0) {
    ResponseEntity<String> answer = existing(client, key, fp, owner);
    if (answer != null) return answer;
  }
  Thread.sleep(3000);
  return tx.execute(s -> {
    jdbc.update("""
        INSERT INTO payments (client_id, idem_key, amount, to_account)
        VALUES (?, ?, ?, ?)""",
        client, key, req.amount(), req.toAccount());
    String body = "{\\"status\\":\\"PAID\\",\\"key\\":\\"" + key + "\\"}";
    int done = jdbc.update("""
        UPDATE idempotency_keys
        SET status = 'COMPLETED', response_code = 201, response_body = ?
        WHERE client_id = ? AND idem_key = ? AND owner = ?""",
        body, client, key, owner);
    if (done != 1) throw new IllegalStateException("lost the lease");
    return ResponseEntity.status(201).body(body);
  });
}

private ResponseEntity<String> existing(
    String client, String key, String fp, String owner) {
  Map<String, Object> row = jdbc.queryForMap("""
      SELECT fingerprint, status, response_code, response_body,
             locked_until < now() AS expired
      FROM idempotency_keys WHERE client_id = ? AND idem_key = ?""",
      client, key);
  if (!fp.equals(row.get("fingerprint")))
    return ResponseEntity.status(422).body("key reused, other payload");
  if (!"IN_PROGRESS".equals(row.get("status")))
    return ResponseEntity.status((Integer) row.get("response_code"))
        .body((String) row.get("response_body"));
  if (!(Boolean) row.get("expired"))
    return ResponseEntity.status(409).body("in progress, retry later");
  int taken = jdbc.update("""
      UPDATE idempotency_keys
      SET owner = ?, locked_until = now() + interval '15 seconds'
      WHERE client_id = ? AND idem_key = ?
        AND status = 'IN_PROGRESS' AND locked_until < now()""",
      owner, client, key);
  return taken == 1 ? null
      : ResponseEntity.status(409).body("in progress, retry later");
}

private static String fingerprint(PaymentRequest r) {
  try {
    String canon = r.amount().stripTrailingZeros().toPlainString()
        + "|" + r.toAccount();
    byte[] h = MessageDigest.getInstance("SHA-256")
        .digest(canon.getBytes(StandardCharsets.UTF_8));
    return HexFormat.of().formatHex(h);
  } catch (NoSuchAlgorithmException e) {
    throw new IllegalStateException(e);
  }
}`,
            note: "The claim runs outside any transaction, so it auto-commits at once and other requests see IN_PROGRESS immediately. The payment insert and the COMPLETED update commit together: after a crash you have either (no payment, IN_PROGRESS) or (payment, COMPLETED) — never a payment that a retry cannot see."
          },
          {
            text: "Fire the same 10 concurrent requests at <code>/payments</code> with a fresh key, then run them again after they finish.",
            predict: {
              ask: "Which status codes do you expect in the first round and in the second round, and how many payment rows?",
              answer: "First round: one 201 (after ~3 s) and nine 409 straight away — they lost the claim while the owner was still working. Second round: ten 201, all replayed from the stored response. Exactly one payment row."
            },
            code:
`KEY=$(uuidgen)
for round in 1 2; do
  seq 10 | xargs -P 10 -I{} curl -s -o /dev/null \\
    -w "%{http_code}\\n" -X POST localhost:8080/payments \\
    -H "Client-Id: c1" -H "Idempotency-Key: $KEY" \\
    -H "Content-Type: application/json" \\
    -d '{"amount":100,"toAccount":"ACC-2"}' | sort | uniq -c
done
echo "$KEY"`,
            lang: "bash",
            note: "Check in psql: <code>SELECT count(*) FROM payments WHERE idem_key = '&lt;key&gt;';</code> → 1. On Windows, reuse the PowerShell block from step 2 with the URL <code>/payments</code> and <code>[guid]::NewGuid()</code> as the key."
          },
          {
            text: "Send the same key with a different amount.",
            code:
`curl -s -i -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":200,"toAccount":"ACC-2"}'`,
            lang: "bash",
            note: "422 — without the fingerprint you would replay \"PAID\" for €100 and the client would believe €200 went out. Using the same key from a different <code>Client-Id</code> is a separate key and would create its own payment: that is what scoping by client means."
          },
          {
            text: "Crash mid-request: send a payment with a new key, and within 3 s kill the JVM hard. Then look at the row.",
            code:
`KEY2=$(uuidgen)
curl -s -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY2" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":50,"toAccount":"ACC-3"}' &
sleep 1
pkill -9 -f BankingAppApplication
echo "$KEY2"`,
            lang: "bash",
            note: "Use <code>kill -9</code>, not Ctrl+C: with graceful shutdown Spring would let the in-flight request finish. In psql the key is IN_PROGRESS and there is no payment row — the effect transaction never started. On Windows, stop the process from Task Manager or with <code>Stop-Process -Force</code>. The app terminal then reports <code>BUILD FAILURE</code>; that is the kill."
          },
          {
            text: "Restart the app and retry with <code>$KEY2</code> immediately, then again after <code>locked_until</code> has passed.",
            predict: {
              ask: "What does each retry return, and how many payments exist for KEY2 at the end?",
              answer: "While the lease is still valid: 409 (we cannot tell a dead owner from a slow one). Once <code>locked_until &lt; now()</code>: the conditional UPDATE succeeds, the retry becomes the owner, waits 3 s and returns 201. Exactly one payment row."
            },
            code:
`curl -s -i -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY2" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":50,"toAccount":"ACC-3"}'`,
            lang: "bash",
            note: "If two retries race after expiry, only one conditional UPDATE matches. If the old owner was merely paused and wakes up, its final <code>UPDATE … AND owner = ?</code> returns 0, it throws, and its payment insert rolls back: the owner id is a fencing token."
          },
          {
            text: "Add a cleanup job: keys only need to live as long as clients might retry (Stripe documents 24 hours). Enable scheduling with <code>@EnableScheduling</code> on a configuration class.",
            reveal: true, lang: "java", code:
`@Scheduled(fixedDelay = 3_600_000)
public void purgeOldKeys() {
  jdbc.update("""
      DELETE FROM idempotency_keys
      WHERE created_at < now() - interval '24 hours'
        AND status <> 'IN_PROGRESS'""");
}`,
            note: "After the TTL a retried key is treated as new. Pick the TTL from how long your clients really retry, and document it in the API."
          }
        ],
        hints: [
          { label: "Which outcomes to store?", body: "Store deterministic results: success and business rejections (insufficient funds, limit exceeded) — a retry must get the same answer. Do not store transient failures (timeouts, 503 from a dependency): release the claim (<code>DELETE … WHERE owner = ?</code>) or let the lease expire, so the retry can do the work. Some APIs also store 500s to avoid re-running a possibly half-done operation; then the client must use a new key." },
          { label: "Why not @Transactional around everything?", body: "If the claim sits in the same open transaction as a 3 s operation, concurrent requests block on the unique index until it commits, instead of getting a quick 409, and nobody else can see IN_PROGRESS. For a purely local effect that is still correct (the waiter then sees COMPLETED); with an external call it ties a DB connection up for the whole call. Short claim + atomic effect transaction is the general pattern." },
          { label: "The effect is an external card charge — now what?", body: "The payment row and COMPLETED can no longer commit atomically with the money movement. Model a state machine (CLAIMED → CHARGE_SENT → COMPLETED/FAILED), send a unique reference to the processor (and its own idempotency key if it supports one), and before re-charging a stuck CHARGE_SENT, <b>ask the processor</b> whether that reference went through. A daily reconciliation against the processor's report catches what remains." },
          { label: "queryForMap throws EmptyResultDataAccessException", body: "The row disappeared between the failed INSERT and the SELECT (released claim or cleanup). Treat it like \"try the claim again\", or simply return 409 and let the client retry." }
        ]
      },

      {
        num: 3, title: "Lose an event with a dual write, then fix it with an outbox and an inbox",
        goal: "Make the app commit an order and die before publishing, see that the event is gone for good, then replace the dual write with a transactional outbox + SKIP LOCKED relay and make the consumer idempotent with a processed-message table.",
        setup: {
          desc: "Same app. Kafka is already running if you did lab 1, and the starter already has spring-kafka and its settings; topics are auto-created. You only need a producer, one listener and a few tables.",
          steps: [
            { text: "Make sure both services are up, and open psql with <code>./labs/lab.sh psql</code>:", lang: "bash", code: `./labs/lab.sh up db kafka` },
            { text: "Create the tables in psql:", lang: "sql", code:
`CREATE TABLE orders (
  id         bigserial PRIMARY KEY,
  amount     numeric(12,2) NOT NULL,
  created_at timestamptz   NOT NULL DEFAULT now()
);

CREATE TABLE outbox (
  id           bigserial PRIMARY KEY,
  aggregate_id text        NOT NULL,
  type         text        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  sent_at      timestamptz
);
CREATE INDEX outbox_unsent ON outbox (id) WHERE sent_at IS NULL;

CREATE TABLE notifications (
  id         bigserial PRIMARY KEY,
  order_id   text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE processed_messages (
  consumer     text        NOT NULL,
  message_id   text        NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, message_id)
);` }
          ]
        },
        explore: [
          {
            text: "Add the dual-write endpoint and a naive consumer. Messages look like <code>&lt;messageId&gt;|&lt;orderId&gt;</code>. <code>?crash=true</code> halts the JVM exactly between COMMIT and publish.",
            lang: "java", code:
`@RestController
public class OrderController {
  private final JdbcTemplate jdbc;
  private final TransactionTemplate tx;
  private final KafkaTemplate<String, String> kafka;

  public OrderController(JdbcTemplate jdbc, TransactionTemplate tx,
                         KafkaTemplate<String, String> kafka) {
    this.jdbc = jdbc; this.tx = tx; this.kafka = kafka;
  }

  @PostMapping("/orders/dual")
  public String dual(@RequestParam long amount,
      @RequestParam(defaultValue = "false") boolean crash) {
    Long id = tx.execute(s -> jdbc.queryForObject(
        "INSERT INTO orders (amount) VALUES (?) RETURNING id",
        Long.class, amount));
    if (crash) Runtime.getRuntime().halt(1);
    kafka.send("orders", id.toString(), "dual-" + id + "|" + id).join();
    return "order " + id;
  }
}

@Component
public class Notifier {
  private final JdbcTemplate jdbc;
  public Notifier(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  @KafkaListener(topics = "orders", groupId = "notifier")
  public void onOrder(String value) {
    String orderId = value.split("\\\\|")[1];
    jdbc.update("INSERT INTO notifications (order_id) VALUES (?)",
        orderId);
  }
}`
          },
          {
            text: "Happy path first, then the crash. After the crash, restart the app and wait about 45 seconds: the killed consumer stays in the group until its session timeout expires, and only then does the new one get messages.",
            predict: {
              ask: "After the crash and a restart: is the order in the database? Is there a message in the topic? A notification?",
              answer: "The order is committed. There is no message and no notification — ever. After the restart nothing in the system remembers that an event was owed, so nothing can retry it. This is a silent inconsistency, not an error."
            },
            code:
`curl -s -X POST "localhost:8080/orders/dual?amount=10"; echo
curl -s -X POST "localhost:8080/orders/dual?amount=20&crash=true"
./labs/lab.sh app db,kafka`,
            lang: "bash",
            note: "Compare <code>SELECT id FROM orders;</code> with <code>SELECT order_id FROM notifications;</code> and with the topic: <code>docker exec kafka-lab /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning --timeout-ms 5000</code>. Moving the publish before the commit only swaps the bug: then a crash before COMMIT publishes an event for an order that never existed."
          },
          {
            text: "Write the outbox version: <code>POST /orders</code> inserts the order and an outbox row in one transaction. A relay polls unsent rows with <code>FOR UPDATE SKIP LOCKED</code>, publishes them and marks them sent. A static flag lets you crash the relay after publishing but before marking.",
            reveal: true, lang: "java", code:
`// in OrderController
static final AtomicBoolean CRASH_RELAY = new AtomicBoolean();

@PostMapping("/orders")
public String create(@RequestParam long amount) {
  Long id = tx.execute(s -> {
    Long orderId = jdbc.queryForObject(
        "INSERT INTO orders (amount) VALUES (?) RETURNING id",
        Long.class, amount);
    jdbc.update("""
        INSERT INTO outbox (aggregate_id, type)
        VALUES (?, 'OrderCreated')""", orderId.toString());
    return orderId;
  });
  return "order " + id;
}

@PostMapping("/outbox/crash-next")
public void crashNext() { CRASH_RELAY.set(true); }

// a separate bean
@Component
public class OutboxRelay {
  private final JdbcTemplate jdbc;
  private final TransactionTemplate tx;
  private final KafkaTemplate<String, String> kafka;

  public OutboxRelay(JdbcTemplate jdbc, TransactionTemplate tx,
                     KafkaTemplate<String, String> kafka) {
    this.jdbc = jdbc; this.tx = tx; this.kafka = kafka;
  }

  @Scheduled(fixedDelay = 500)
  public void relay() {
    tx.executeWithoutResult(s -> {
      List<Map<String, Object>> rows = jdbc.queryForList("""
          SELECT id, aggregate_id FROM outbox
          WHERE sent_at IS NULL ORDER BY id
          LIMIT 50 FOR UPDATE SKIP LOCKED""");
      for (Map<String, Object> r : rows) {
        String agg = (String) r.get("aggregate_id");
        kafka.send("orders", agg, r.get("id") + "|" + agg).join();
        if (OrderController.CRASH_RELAY.get())
          Runtime.getRuntime().halt(1);
        jdbc.update("UPDATE outbox SET sent_at = now() WHERE id = ?",
            r.get("id"));
      }
    });
  }
}`,
            note: "Add <code>@EnableScheduling</code> to a configuration class. Holding the DB transaction open while publishing keeps the rows locked so a second relay instance skips them; the cost is a transaction that lasts as long as the sends. CDC (e.g. Debezium reading the WAL) removes the polling and the long transaction, at the price of running a connector."
          },
          {
            text: "Create two orders through <code>/orders</code>, then arm the relay crash and create one more. Restart the app and wait about 45 seconds again.",
            predict: {
              ask: "After the restart, how many copies of the last order's message are in the topic, and how many notifications does the naive consumer write for it?",
              answer: "Two copies, two notifications. The relay published, died before <code>UPDATE … sent_at</code>, its transaction rolled back, so after the restart the row was still unsent and got published again. The outbox guarantees at-least-once — no loss, possible duplicates."
            },
            code:
`curl -s -X POST "localhost:8080/orders?amount=30"; echo
curl -s -X POST "localhost:8080/orders?amount=40"; echo
curl -s -X POST localhost:8080/outbox/crash-next
curl -s -X POST "localhost:8080/orders?amount=50"; echo
./labs/lab.sh app db,kafka`,
            lang: "bash",
            note: "Check: <code>SELECT order_id, count(*) FROM notifications GROUP BY order_id ORDER BY order_id;</code>"
          },
          {
            text: "Make the consumer idempotent: record the message id in <code>processed_messages</code> in the same transaction as the effect, and skip the message when the insert hits the primary key.",
            reveal: true, lang: "java", code:
`@KafkaListener(topics = "orders", groupId = "notifier")
public void onOrder(String value) {
  String[] p = value.split("\\\\|");
  String messageId = p[0], orderId = p[1];
  tx.executeWithoutResult(s -> {
    int fresh = jdbc.update("""
        INSERT INTO processed_messages (consumer, message_id)
        VALUES ('notifier', ?) ON CONFLICT DO NOTHING""", messageId);
    if (fresh == 0) return;
    jdbc.update("INSERT INTO notifications (order_id) VALUES (?)",
        orderId);
  });
}`,
            note: "Inject a <code>TransactionTemplate</code> into <code>Notifier</code>. Repeat the relay crash from the previous step: the second copy now inserts 0 rows and is skipped. If the effect were an email via an external API, the inbox row and the email could not be atomic — you would pass the message id to the mail provider as its idempotency key, or accept a rare duplicate."
          },
          {
            text: "See SKIP LOCKED with your own eyes. Insert two unsent rows by hand (stop the app first so the relay doesn't grab them), then open two psql sessions and run the relay query in each inside an open transaction.",
            code:
`INSERT INTO outbox (aggregate_id, type)
VALUES ('900', 'OrderCreated'), ('901', 'OrderCreated');

BEGIN;
SELECT id, aggregate_id FROM outbox
WHERE sent_at IS NULL ORDER BY id
LIMIT 1 FOR UPDATE SKIP LOCKED;`,
            lang: "sql",
            note: "Run the INSERT once, then the BEGIN + SELECT in session 1 and in session 2. Session 2 gets the <i>next</i> row instead of waiting for session 1's lock. Without SKIP LOCKED it would block; with plain SELECT both would publish the same row. <code>ROLLBACK;</code> in both when done. Note the price: with several relays, events of the same aggregate can be published out of order — partition the work by aggregate if order matters."
          }
        ],
        hints: [
          { label: "KafkaTemplate.send(...).join()", body: "In Spring Kafka 3.x <code>send</code> returns a <code>CompletableFuture</code>; <code>join()</code> waits for the broker's acknowledgement and throws an unchecked exception on failure, which rolls back the relay transaction so the rows stay unsent." },
          { label: "The consumer never sees old messages", body: "<code>auto-offset-reset: earliest</code> only applies when the group has no committed offset. If you experimented with another group id, change it or reset: <code>kafka-consumer-groups.sh --reset-offsets --to-earliest --group notifier --topic orders --execute</code> (with the app stopped)." },
          { label: "Duplicates from the consumer side too", body: "Spring Kafka commits offsets after the listener returns. If the app dies after inserting the notification but before the commit, the message is redelivered after the restart — another reason the inbox is needed even with a perfect producer. Kafka transactions give exactly-once only for Kafka-to-Kafka processing, not for your Postgres write." },
          { label: "Outbox housekeeping", body: "Delete or archive sent rows regularly (<code>DELETE FROM outbox WHERE sent_at &lt; now() - interval '7 days'</code>) and alert on the age of the oldest unsent row — it is the outbox's \"consumer lag\"." }
        ]
      }
    ],

    refs: [
      { type: "Resilience4j docs", name: "CircuitBreaker", url: "https://resilience4j.readme.io/docs/circuitbreaker", desc: "States, sliding windows and every configuration property with its default." },
      { type: "Resilience4j docs", name: "Getting started with Spring Boot 3", url: "https://resilience4j.readme.io/docs/getting-started-3", desc: "Annotations, YAML configuration, actuator endpoints and aspect order." },
      { type: "AWS Builders' Library", name: "Timeouts, retries, and backoff with jitter", url: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/", desc: "How Amazon sets timeouts, limits retries to one layer and why jitter matters." },
      { type: "AWS Architecture Blog", name: "Exponential Backoff And Jitter", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/", desc: "Simulation comparing no jitter, full jitter and decorrelated jitter." },
      { type: "AWS Builders' Library", name: "Making retries safe with idempotent APIs", url: "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/", desc: "Client request tokens, parameter mismatch handling and semantically equivalent replies." },
      { type: "Stripe blog", name: "Designing robust and predictable APIs with idempotency", url: "https://stripe.com/blog/idempotency", desc: "The idempotency-key design from a payments API, with retry and backoff guidance." },
      { type: "IETF draft", name: "The Idempotency-Key HTTP Header Field", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/", desc: "Standardisation effort: key uniqueness, fingerprints, 409 for concurrent use, 422 for payload mismatch." },
      { type: "Postgres docs", name: "INSERT … ON CONFLICT", url: "https://www.postgresql.org/docs/current/sql-insert.html", desc: "ON CONFLICT DO NOTHING / DO UPDATE semantics — the atomic claim." },
      { type: "Postgres docs", name: "SELECT — The Locking Clause (SKIP LOCKED)", url: "https://www.postgresql.org/docs/current/sql-select.html", desc: "FOR UPDATE, NOWAIT and SKIP LOCKED, used by the outbox relay." },
      { type: "microservices.io", name: "Pattern: Transactional outbox", url: "https://microservices.io/patterns/data/transactional-outbox.html", desc: "Problem, solution, polling publisher vs transaction log tailing." },
      { type: "microservices.io", name: "Pattern: Saga", url: "https://microservices.io/patterns/data/saga.html", desc: "Choreography and orchestration with an order/customer example." },
      { type: "Martin Fowler", name: "Strangler Fig Application", url: "https://martinfowler.com/bliki/StranglerFigApplication.html", desc: "The incremental migration pattern behind \"know the name\"." },
      { type: "Book", name: "Designing Data-Intensive Applications — Ch 8, 9, 11, 12", url: null, desc: "Unreliable networks and fencing, 2PC, change data capture, the end-to-end argument." }
    ],

    qa: [
      { q: "Why is retrying a non-idempotent call dangerous, and what makes a retry safe?", a: "A timeout does not mean the operation failed — it may have succeeded with the reply lost, so a blind retry can apply the effect twice (a double charge). A retry is safe when the operation is idempotent: naturally (PUT of a full state, DELETE) or made so with an idempotency key the server checks before acting. Add backoff with jitter and a retry cap, and retry only transient errors, so retries do not turn into an outage of their own." },
      { q: "Why must the idempotency claim be an INSERT on a unique constraint rather than SELECT then INSERT?", a: "SELECT-then-INSERT is check-then-act: two concurrent requests both see \"not found\" before either inserts, and both proceed. <code>INSERT … ON CONFLICT DO NOTHING</code> on a primary key lets the database arbitrate — exactly one request gets 1 row and owns the work; the others get 0 and read the existing row. You could also lock with SERIALIZABLE or advisory locks, but the unique constraint is the simplest, cheapest and hardest to get wrong." },
      { q: "A request crashed after claiming its key; the row is stuck IN_PROGRESS. How do you recover?", a: "Give the claim a lease (<code>locked_until</code>). Until it expires, retries get 409 because the owner might only be slow. After expiry a retry takes over with a conditional UPDATE (<code>WHERE status = 'IN_PROGRESS' AND locked_until &lt; now()</code>) that only one request can win. The final write is guarded by <code>owner = me</code>, a fencing token, so a paused old owner cannot complete as well. This is only safe if the effect commits atomically with COMPLETED; for external effects you must ask the provider what happened before redoing it." },
      { q: "Outbox vs two-phase commit: why do microservices prefer the outbox?", a: "2PC gives atomic commit across the DB and the broker, but participants hold locks while in doubt, a coordinator failure can block them, it adds latency to every transaction, and many brokers and managed services do not support XA. The outbox uses only a local transaction and publishes asynchronously, so it is simple and robust; the price is eventual consistency (the event arrives a bit later) and at-least-once delivery, which the consumer must handle idempotently." },
      { q: "What are the trade-offs of a saga, and when do you pick choreography vs orchestration?", a: "A saga gives you a multi-service business transaction without distributed locks, but no isolation: other transactions see intermediate states (charged but not shipped), and \"undo\" is a compensation that must be designed, idempotent and retried until it succeeds; countermeasures include semantic locks (a PENDING status) and ordering steps so the riskiest come first. Choreography suits short flows with few participants — no central component, but the flow is hidden across listeners and cyclic dependencies creep in. Orchestration suits longer flows or many steps — explicit state, easy monitoring and timeouts, at the cost of a central orchestrator that must itself be reliable." },
      { q: "Describe the circuit breaker states and what each one protects.", a: "CLOSED: calls pass and outcomes are recorded in a sliding window. When the failure (or slow-call) rate over at least the minimum number of calls crosses the threshold, it goes OPEN: calls fail immediately, protecting the dependency from more load and the caller's threads from waiting on timeouts. After the wait duration it goes HALF_OPEN and lets a few trial calls through; their failure rate decides between CLOSED and OPEN. Tuning is a trade-off: a sensitive breaker sheds load early but trips on noise." },
      { q: "Why add jitter to exponential backoff?", a: "When many clients fail at the same moment (a dependency restart, a network blip), exponential backoff alone makes them all retry at the same moments — synchronized spikes that can knock the recovering service over again. Jitter randomises each wait so the same retries spread out over time. Jitter does not reduce the number of retries; for that you need a retry cap, a retry budget or a circuit breaker." },
      { q: "Is idempotency the same as exactly-once?", a: "No. Over an unreliable network you cannot guarantee that a message is delivered exactly once: you choose at-most-once (may lose) or at-least-once (may duplicate). Idempotency makes processing a duplicate harmless, so at-least-once delivery + idempotent processing gives an <i>effectively-once</i> outcome. Kafka's exactly-once covers Kafka-to-Kafka read-process-write, not your database or an external API." },
      { q: "Which results should an idempotency layer store and replay?", a: "Store deterministic outcomes: success and business rejections such as insufficient funds — a retry must get the same answer, not a different one because the balance changed. Do not store transient failures (timeouts, 503, connection errors) where no effect happened; release the claim so the retry can do the work. Unknown 5xx in the middle of an effect are the hard case: either make the effect atomic with the stored result, or store the failure and require a new key, as some payment APIs do." },
      { q: "What is the inbox (processed-message table) and why is the outbox not enough on its own?", a: "The outbox prevents lost events but delivers at least once: a relay crash, a producer retry or a consumer that dies before committing its offset all cause duplicates. The inbox is the consumer-side guard: insert the message id with a primary key in the same transaction as the effect, and skip when it already exists. Together they give no loss and no double effect, as long as the effect lives in the same database as the inbox." },
      { q: "Same idempotency key, different payload — what should the server do?", a: "Reject it, typically with 422 Unprocessable Content, as the IETF Idempotency-Key draft suggests. Replaying the stored response would tell the client that the new request succeeded when it never ran. Detect it by storing a fingerprint (hash of the significant fields) with the key and comparing it on every attempt." },
      { q: "Your payment effect is a call to an external card processor. How do you make it safe to retry?", a: "You cannot commit the external charge and your row atomically, so make the uncertainty explicit: a state machine (e.g. CLAIMED → CHARGE_SENT → COMPLETED / FAILED), a unique reference sent with the charge (and the processor's own idempotency key if it offers one), and an inquiry before any re-charge of a stuck CHARGE_SENT — \"did reference X go through?\". Reconcile against the processor's settlement report to catch anything left. Never \"just retry the charge\" after a timeout." },
      { q: "When is splitting a monolith into services a good idea, and what is a distributed monolith?", a: "Split when a bounded context has a clear owner team, its own data and a real need to deploy or scale independently; start with a modular monolith and split along those boundaries. The cost is network failures, eventual consistency, distributed debugging and operations. A distributed monolith is the worst of both: services that share a database, must be released together, or need a chain of synchronous calls per request — all the costs of distribution, none of the independence." }
    ],

    checklist: [
      "I can explain the three things a timeout might mean and why that forces idempotency before retry",
      "My hand-written retry uses exponential backoff with jitter, a max attempt count, and retries only transient errors",
      "I saw synchronized retry spikes without jitter and a spread-out load with jitter",
      "I watched a circuit breaker go CLOSED → OPEN → HALF_OPEN → CLOSED in the actuator",
      "10 concurrent requests with the same key produced exactly one payment row (one 201, the rest 409, then replays)",
      "Reusing a key with a different payload returned 422",
      "I killed the app mid-request and recovered the stuck IN_PROGRESS key through the lease",
      "I lost an event with a dual write, then fixed it with an outbox and a SKIP LOCKED relay",
      "My consumer ignores a duplicate message via the processed_messages table",
      "I can sketch the order → payment → inventory → shipping saga with compensations, both choreographed and orchestrated"
    ]
  }

  ]
};
