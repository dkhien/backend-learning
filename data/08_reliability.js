// ================================================================
// MODULE 8 — RELIABILITY
// What to do when a call or message can fail, time out, or arrive twice
export default {
  id: "rel",
  title: "Reliability",
  color: "#15803d",
  tagClass: "tag-rel",
  icon: "🛡",
  desc: "Timeouts, retries with backoff and jitter, circuit breakers, idempotency keys, the transactional outbox and sagas — the application-level answers to calls and messages that fail, time out or arrive twice.",
  weeks: [
    {
      id: "rel-w19",
      num: "Week 19",
      module: "rel",
      title: "Reliability: Retries, Idempotency, Outbox & Saga",
      subtitle: "When a call can fail, time out or arrive twice",
      hours: 13,
      tagClasses: ["tag-rel", "tag-time"],
      tagLabels: ["Reliability", "~13 hours"],
      objectives: [
        "Explain why a timeout forces idempotency under every retry",
        "Build retry with jitter and a circuit breaker",
        "Build an idempotent POST endpoint with atomic claim",
        "Fix a lost event with an outbox and inbox"
      ],
      story: "A customer taps <b>Pay €100</b>. The reply is lost, app retries, the card is charged twice. An order commits and its pod dies before publishing. Try the simulations below.",
      intuition: {
        analogy: "You post a cheque and hear nothing. Lost, slow, or cashed? You cannot tell, so you write the invoice number on it.",
        breaks: "Software checks must be atomic with the payment, or two clerks both cash the cheque."
      },
      viz: ["rel-breaker", "rel-idempotency", "rel-outbox", "rel-saga"],
      terms: [
        { term: "Timeout", def: "How long a caller waits. It cannot tell lost, slow or done-but-reply-lost apart." },
        {
          term: "Retry with exponential backoff + jitter",
          def: "Retry transient errors after doubling, randomised waits so failed clients do not return together."
        },
        {
          term: "Circuit breaker",
          def: "Counts failures: CLOSED passes calls, OPEN fails fast, HALF_OPEN tries a few calls.",
          analogy: "the fuse box"
        },
        {
          term: "Idempotency key",
          def: "One unique id per intended operation, sent with every attempt, so retries are safe."
        },
        { term: "Atomic claim", def: "A unique-constraint INSERT lets exactly one concurrent request own the key." },
        {
          term: "Transactional outbox",
          def: "Save the event in the business transaction; a relay publishes it later."
        },
        {
          term: "Inbox / processed-message table",
          def: "Insert the message id with the effect; zero rows inserted means skip."
        },
        {
          term: "Saga & compensating action",
          def: "Local transactions per service; failures run compensations in reverse, which must be idempotent."
        }
      ],
      ddiaFoundations: {
        chapter: "Ch 8, 9, 11, 12",
        ideas: [
          "A timeout cannot tell lost from slow from done, so it is a guess.",
          "Two-phase commit blocks on a lost coordinator, so services prefer outbox plus async.",
          "Only an operation id checked where the effect happens removes duplicates end to end."
        ],
        read: "Chapters 8, 9, 11 and 12"
      },
      labs: [
        {
          num: 1,
          title: "Flaky dependency: hand-written retry, retry storm, then a circuit breaker",
          goal: "Hand-write retry with jitter, see retry storms, add a circuit breaker.",
          setup: {
            desc: "Starter app in <code>labs/starter</code>; service A and B share one app.",
            steps: [
              {
                text: "Service B, in package <code>com.banking.app.reliability</code>: an endpoint you can flip to 503 that counts calls per 100 ms:",
                lang: "java",
                code: `@RestController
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
}`
              },
              {
                text: "Start Postgres and Kafka, then the app (delete week 18 listeners first; rerun after each code change):",
                lang: "bash",
                code: `./labs/lab.sh up db kafka
./labs/lab.sh app db,kafka`
              }
            ]
          },
          explore: [
            {
              text: "Write <code>CallerController</code>: <code>GET /call</code> retries <code>/flaky</code> 4 times with backoff, never on 4xx, with optional jitter.",
              reveal: true,
              lang: "java",
              code: `@RestController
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
              note: "Catch 4xx before <code>RestClientException</code>: it is a subclass, and a 4xx cannot be fixed by retrying."
            },
            {
              text: "Take B down, fire 50 simultaneous requests, and read B's per-100 ms histogram.",
              predict: {
                ask: "50 users, B down, 4 attempts, no jitter: how do calls reach B?",
                answer: "About 200 calls in four spikes of about 50, because everyone fails and retries together."
              },
              os_tabs: [
                {
                  os: "Linux / macOS",
                  lang: "bash",
                  code: `curl -s -X POST "localhost:8080/flaky/down?on=true"
curl -s localhost:8080/flaky/hits > /dev/null
seq 50 | xargs -P 50 -I{} \\
  curl -s -o /dev/null localhost:8080/call
curl -s localhost:8080/flaky/hits; echo`
                },
                {
                  os: "Windows",
                  lang: "bash",
                  code: `Invoke-RestMethod -Method Post "http://localhost:8080/flaky/down?on=true"
Invoke-RestMethod http://localhost:8080/flaky/hits | Out-Null
1..50 | ForEach-Object -ThrottleLimit 50 -Parallel {
  $p = @{ Uri = 'http://localhost:8080/call'; SkipHttpErrorCheck = $true }
  Invoke-WebRequest @p | Out-Null
}
Invoke-RestMethod http://localhost:8080/flaky/hits | ConvertTo-Json`
                }
              ],
              note: "A spike may straddle two buckets; the Windows variant needs PowerShell 7."
            },
            {
              text: "Restart with jitter enabled and repeat the same commands.",
              code: "RETRY_JITTER=true ./labs/lab.sh app db,kafka",
              lang: "bash",
              note: "Same ~200 calls, now spread out. PowerShell: set <code>$env:RETRY_JITTER=\"true\"</code> first."
            },
            {
              text: "Bring B back. Then ask what retry does to <code>POST /payments</code> if the timeout fires after the charge.",
              code: `curl -s -X POST "localhost:8080/flaky/down?on=false"
curl -s localhost:8080/call; echo`,
              lang: "bash",
              note: "Timeout after the effect plus blind retry is a duplicate. Retry is only safe on idempotency."
            },
            {
              text: "Add Resilience4j to <code>labs/starter/pom.xml</code>; you configure a breaker named <code>flaky</code> next.",
              code: `<dependency>
  <groupId>io.github.resilience4j</groupId>
  <artifactId>resilience4j-spring-boot3</artifactId>
  <version>2.2.0</version>
</dependency>`,
              lang: "yaml",
              note: "Defaults suit production traffic, so you would never see the breaker move; next step shrinks them."
            },
            {
              text: "Breaker: 10-call window, opens at 50% failures for 5 s, 3 trial calls. Append it to <code>application.yml</code> after the <code>---</code> line.",
              code: `---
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
              lang: "yaml",
              note: "Without the <code>---</code> separator the block lands in the <code>obs</code> profile section."
            },
            {
              text: "Put the call behind the breaker in its own bean; add <code>GET /call-cb</code>: jittered retry that stops when the breaker rejects.",
              reveal: true,
              lang: "java",
              code: `@Component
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
              note: "<code>CallNotPermittedException</code> means OPEN: nothing was sent, so retrying only spins. The proxy needs a separate bean."
            },
            {
              text: "Take B down, send 20 requests in sequence, watch breaker state and B's hit count.",
              predict: {
                ask: "How many calls reach B before it opens, and what do the rest get?",
                answer: "About 5, the minimum. Then every request gets the fallback instantly and B's hit count stops growing."
              },
              code: `curl -s -X POST "localhost:8080/flaky/down?on=true"
curl -s localhost:8080/flaky/hits > /dev/null
for i in $(seq 20); do curl -s localhost:8080/call-cb; echo; done
curl -s localhost:8080/flaky/hits; echo
curl -s localhost:8080/actuator/circuitbreakers; echo`,
              lang: "bash"
            },
            {
              text: "Bring B back, wait over 5 s, call <code>/call-cb</code> a few times, then check the transition history.",
              code: `curl -s -X POST "localhost:8080/flaky/down?on=false"
sleep 6
for i in $(seq 4); do curl -s localhost:8080/call-cb; echo; done
curl -s localhost:8080/actuator/circuitbreakers; echo
curl -s localhost:8080/actuator/circuitbreakerevents/flaky; echo`,
              lang: "bash",
              note: "OPEN to HALF_OPEN to CLOSED after 3 good trials; <code>/actuator/circuitbreakers</code> lists current state."
            }
          ],
          hints: [
            {
              label: "Imports for CallerController",
              body: "<code>org.springframework.web.client.RestClient</code>, <code>RestClientException</code>, <code>HttpClientErrorException</code>, <code>org.springframework.http.client.SimpleClientHttpRequestFactory</code>, <code>org.springframework.beans.factory.annotation.Value</code>, <code>java.util.concurrent.ThreadLocalRandom</code>. <code>RestClient</code> needs Spring Boot 3.2+ (the starter uses 3.5)."
            },
            {
              label: "My histogram shows only one bucket",
              body: "Check B is down (<code>curl -i localhost:8080/flaky</code> returns 503) and the retry catches <code>RestClientException</code>; a 503 is an <code>HttpServerErrorException</code>."
            },
            {
              label: "The breaker never opens",
              body: "The annotation needs a public method on a different bean, <code>spring-boot-starter-aop</code>, and a name matching the YAML key <code>flaky</code>. Check <code>/actuator/circuitbreakers</code>."
            },
            {
              label: "Where is the bulkhead?",
              body: "Use <code>@Bulkhead(name = \"flaky\")</code> with <code>resilience4j.bulkhead.instances.flaky.max-concurrent-calls</code>: the 6th concurrent call is rejected instead of taking a Tomcat thread."
            }
          ]
        },
        {
          num: 2,
          title: "Idempotent payment endpoint with plain Spring + SQL",
          goal: "Prove check-then-act double-charges, then build an idempotent POST with atomic claim and leases.",
          setup: {
            desc: "Plain <code>JdbcTemplate</code> and <code>TransactionTemplate</code>; create these lab tables by hand.",
            steps: [
              { text: "Open psql on the lab database:", lang: "bash", code: "./labs/lab.sh psql" },
              {
                text: "Create the tables; the primary key <code>(client_id, idem_key)</code> is the whole trick:",
                lang: "sql",
                code: `CREATE TABLE idempotency_keys (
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
);`
              },
              {
                text: "The request body type:",
                lang: "java",
                code: "public record PaymentRequest(BigDecimal amount, String toAccount) {}"
              }
            ]
          },
          explore: [
            {
              text: "Start naive: look up the key, else sleep (the processor) and insert. Add it to <code>PaymentController</code>.",
              lang: "java",
              code: `@PostMapping("/payments/naive")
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
              text: "Fire 10 concurrent requests with the same key, then count payments for that key.",
              predict: {
                ask: "How many payment rows will key K-naive have?",
                answer: "Usually 10. Every SELECT runs before any INSERT, so all pass the check."
              },
              os_tabs: [
                {
                  os: "Linux / macOS",
                  lang: "bash",
                  code: `seq 10 | xargs -P 10 -I{} curl -s -o /dev/null \\
  -w "%{http_code}\\n" -X POST localhost:8080/payments/naive \\
  -H "Client-Id: c1" -H "Idempotency-Key: K-naive" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":100,"toAccount":"ACC-2"}'`
                },
                {
                  os: "Windows",
                  lang: "bash",
                  code: `1..10 | ForEach-Object -ThrottleLimit 10 -Parallel {
  $p = @{
    Method = 'Post'; Uri = 'http://localhost:8080/payments/naive'
    Headers = @{ 'Client-Id' = 'c1'; 'Idempotency-Key' = 'K-naive' }
    ContentType = 'application/json'
    Body = '{"amount":100,"toAccount":"ACC-2"}'
    SkipHttpErrorCheck = $true
  }
  (Invoke-WebRequest @p).StatusCode
}`
                }
              ],
              note: "Then run in psql: <code>SELECT count(*) FROM payments WHERE idem_key = 'K-naive';</code>"
            },
            {
              text: "Write <code>POST /payments</code>: fingerprint the body, claim the key atomically, then replay, reject (409/422) or take over an expired lease.",
              reveal: true,
              lang: "java",
              code: `@PostMapping("/payments")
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
              note: "Claim auto-commits (lease 15 s, random owner id). Then sleep 3 s; insert payment and COMPLETED in one transaction."
            },
            {
              text: "Fire the same 10 requests at <code>/payments</code> with a fresh key, then again after they finish.",
              predict: {
                ask: "Which status codes do you expect in each round, and how many rows?",
                answer: "Round one: one 201 and nine 409. Round two: ten 201 replays. One payment row."
              },
              code: `KEY=$(uuidgen)
for round in 1 2; do
  seq 10 | xargs -P 10 -I{} curl -s -o /dev/null \\
    -w "%{http_code}\\n" -X POST localhost:8080/payments \\
    -H "Client-Id: c1" -H "Idempotency-Key: $KEY" \\
    -H "Content-Type: application/json" \\
    -d '{"amount":100,"toAccount":"ACC-2"}' | sort | uniq -c
done
echo "$KEY"`,
              lang: "bash",
              note: "psql count for the key must be 1. Windows: reuse step 2's PowerShell block with a new GUID key."
            },
            {
              text: "Send the same key with a different amount.",
              code: `curl -s -i -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":200,"toAccount":"ACC-2"}'`,
              lang: "bash",
              note: "422: otherwise you would replay PAID for €100 while the client thinks €200 went out."
            },
            {
              text: "Crash mid-request: send a payment with a new key, kill the JVM within 3 s, then look at the row.",
              code: `KEY2=$(uuidgen)
curl -s -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY2" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":50,"toAccount":"ACC-3"}' &
sleep 1
pkill -9 -f BankingAppApplication
echo "$KEY2"`,
              lang: "bash",
              note: "Use <code>kill -9</code>, not Ctrl+C. The key stays IN_PROGRESS with no payment row; <code>BUILD FAILURE</code> is the kill."
            },
            {
              text: "Restart, retry with <code>$KEY2</code> immediately, then again after <code>locked_until</code> passes.",
              predict: {
                ask: "What does each retry return, and how many payments exist at the end?",
                answer: "First 409: dead cannot be told from slow. After expiry the retry takes over and returns 201. One payment row."
              },
              code: `curl -s -i -X POST localhost:8080/payments \\
  -H "Client-Id: c1" -H "Idempotency-Key: $KEY2" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":50,"toAccount":"ACC-3"}'`,
              lang: "bash",
              note: "A paused old owner's final UPDATE matches 0 rows and rolls back: the owner id is a fencing token."
            },
            {
              text: "Add a cleanup job with <code>@EnableScheduling</code>: keys only need to live as long as clients might retry.",
              reveal: true,
              lang: "java",
              code: `@Scheduled(fixedDelay = 3_600_000)
public void purgeOldKeys() {
  jdbc.update("""
      DELETE FROM idempotency_keys
      WHERE created_at < now() - interval '24 hours'
        AND status <> 'IN_PROGRESS'""");
}`,
              note: "After the TTL a retried key counts as new. Pick the TTL from real retry behaviour and document it."
            }
          ],
          hints: [
            {
              label: "Which outcomes to store?",
              body: "Store deterministic results: success and business rejections. Do not store transient failures; release the claim (<code>DELETE … WHERE owner = ?</code>) or let the lease expire so the retry can work."
            },
            {
              label: "Why not @Transactional around everything?",
              body: "A claim inside a long transaction makes concurrent requests block instead of getting a quick 409 and hides IN_PROGRESS. Use a short claim plus an atomic effect transaction."
            },
            {
              label: "The effect is an external card charge — now what?",
              body: "Model a state machine (CLAIMED, CHARGE_SENT, COMPLETED/FAILED), send a unique reference to the processor, and ask it whether a stuck CHARGE_SENT went through before re-charging."
            },
            {
              label: "queryForMap throws EmptyResultDataAccessException",
              body: "The row vanished between the INSERT and the SELECT (released claim or cleanup). Retry the claim or return 409."
            }
          ]
        },
        {
          num: 3,
          title: "Lose an event with a dual write, then fix it with an outbox and an inbox",
          goal: "Lose an event with a dual write, then fix it with outbox and inbox.",
          setup: {
            desc: "Same app; Kafka runs from lab 1 and topics auto-create.",
            steps: [
              {
                text: "Make sure both services are up, then open psql with <code>./labs/lab.sh psql</code>:",
                lang: "bash",
                code: "./labs/lab.sh up db kafka"
              },
              {
                text: "Create the tables in psql:",
                lang: "sql",
                code: `CREATE TABLE orders (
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
);`
              }
            ]
          },
          explore: [
            {
              text: "Add the dual-write endpoint and a naive consumer; <code>?crash=true</code> halts the JVM between COMMIT and publish.",
              lang: "java",
              code: `@RestController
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
              text: "Run the happy path, then the crash. Restart and wait about 45 seconds for the old consumer to expire.",
              predict: {
                ask: "After the crash: is the order saved, and is there a message?",
                answer: "Order saved, no message, no notification, ever. Nothing remembers an event was owed: silent inconsistency."
              },
              code: `curl -s -X POST "localhost:8080/orders/dual?amount=10"; echo
curl -s -X POST "localhost:8080/orders/dual?amount=20&crash=true"
./labs/lab.sh app db,kafka`,
              lang: "bash",
              note: "Compare <code>orders</code> and <code>notifications</code> with the topic via kafka-console-consumer (week 17)."
            },
            {
              text: "Write the outbox: <code>POST /orders</code> saves order and outbox row together; a <code>SKIP LOCKED</code> relay publishes, then marks sent.",
              reveal: true,
              lang: "java",
              code: `// in OrderController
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
              note: "Add <code>@EnableScheduling</code>. A static flag crashes the relay after publishing, before marking."
            },
            {
              text: "Create two orders, arm the relay crash, create one more, restart, and wait 45 seconds again.",
              predict: {
                ask: "After restart, how many copies of that message and notifications exist?",
                answer: "Two copies, two notifications: the relay published but died before marking, so it published again. At-least-once."
              },
              code: `curl -s -X POST "localhost:8080/orders?amount=30"; echo
curl -s -X POST "localhost:8080/orders?amount=40"; echo
curl -s -X POST localhost:8080/outbox/crash-next
curl -s -X POST "localhost:8080/orders?amount=50"; echo
./labs/lab.sh app db,kafka`,
              lang: "bash",
              note: "Check: <code>SELECT order_id, count(*) FROM notifications GROUP BY order_id ORDER BY order_id;</code>"
            },
            {
              text: "Make the consumer idempotent: insert the message id into <code>processed_messages</code> in the effect's transaction; skip on conflict.",
              reveal: true,
              lang: "java",
              code: `@KafkaListener(topics = "orders", groupId = "notifier")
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
              note: "Repeat the relay crash: the second copy inserts 0 rows and is skipped."
            },
            {
              text: "Watch SKIP LOCKED: with the app stopped, insert two unsent rows, then run the relay query in two open psql transactions.",
              code: `INSERT INTO outbox (aggregate_id, type)
VALUES ('900', 'OrderCreated'), ('901', 'OrderCreated');

BEGIN;
SELECT id, aggregate_id FROM outbox
WHERE sent_at IS NULL ORDER BY id
LIMIT 1 FOR UPDATE SKIP LOCKED;`,
              lang: "sql",
              note: "Session 2 gets the next row instead of waiting. <code>ROLLBACK;</code> both when done."
            }
          ],
          hints: [
            {
              label: "KafkaTemplate.send(...).join()",
              body: "<code>send</code> returns a CompletableFuture; <code>join()</code> waits for the broker ack and throws on failure, rolling back the relay transaction so rows stay unsent."
            },
            {
              label: "The consumer never sees old messages",
              body: "<code>auto-offset-reset: earliest</code> applies only without a committed offset. After using another group id, reset with <code>kafka-consumer-groups.sh --reset-offsets --to-earliest --group notifier --topic orders --execute</code> (app stopped)."
            },
            {
              label: "Duplicates from the consumer side too",
              body: "Spring commits offsets after the listener returns, so a crash after the insert but before the commit redelivers: the inbox is needed even with a perfect producer."
            },
            {
              label: "Outbox housekeeping",
              body: "Delete sent rows regularly and alert on the age of the oldest unsent row: it is the outbox's consumer lag."
            }
          ]
        }
      ],
      refs: [
        {
          type: "Resilience4j docs",
          name: "CircuitBreaker",
          url: "https://resilience4j.readme.io/docs/circuitbreaker",
          desc: "States, sliding windows and every configuration property."
        },
        {
          type: "AWS Builders' Library",
          name: "Timeouts, retries, and backoff with jitter",
          url: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/",
          desc: "Amazon on timeouts, one retry layer and jitter."
        },
        {
          type: "IETF draft",
          name: "The Idempotency-Key HTTP Header Field",
          url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/",
          desc: "Key uniqueness, fingerprints, 409 and 422 rules."
        },
        {
          type: "microservices.io",
          name: "Pattern: Transactional outbox",
          url: "https://microservices.io/patterns/data/transactional-outbox.html",
          desc: "Polling publisher versus transaction log tailing."
        }
      ],
      qa: [
        {
          q: "Why is retrying a non-idempotent call dangerous?",
          a: "A timeout may hide a success, so a blind retry can charge twice. Make retries safe with an idempotency key, and add backoff with jitter, a retry cap, and retry only transient errors."
        },
        {
          q: "Why claim a key with INSERT, not SELECT then INSERT?",
          a: "SELECT-then-INSERT is check-then-act: concurrent requests all see 'not found'. A unique-constraint INSERT lets the database pick exactly one owner; the rest read the existing row."
        },
        {
          q: "A request crashed holding its key. How do you recover?",
          a: "Give the claim a lease. Until it expires retries get 409; after, one retry takes over with a conditional UPDATE. The owner id acts as a fencing token against a paused old owner."
        },
        {
          q: "Why do microservices prefer outbox over two-phase commit?",
          a: "2PC holds locks while in doubt, adds latency and many brokers lack XA. The outbox needs only a local transaction. You pay eventual consistency and at-least-once delivery."
        },
        {
          q: "Saga trade-offs: choreography or orchestration?",
          a: "Sagas avoid distributed locks but give no isolation, and compensations must be idempotent. Choreography suits short flows; orchestration makes long flows explicit, at the cost of a central component."
        },
        {
          q: "Describe the circuit breaker states.",
          a: "CLOSED passes calls and records failures. Above the threshold it goes OPEN and fails fast. After a wait, HALF_OPEN lets trial calls decide between CLOSED and OPEN."
        },
        {
          q: "Why add jitter to exponential backoff?",
          a: "Without jitter, clients that failed together retry together in spikes that knock the recovering service over again. Jitter spreads retries but does not reduce their number; a budget or breaker does."
        },
        {
          q: "What is the inbox, and why is the outbox not enough?",
          a: "The outbox gives at-least-once, so duplicates happen. The inbox inserts the message id in the effect's transaction and skips repeats. Together: no loss, no double effect."
        },
        {
          q: "The effect is an external card charge. How do you retry safely?",
          a: "You cannot commit it atomically with your row. Use a state machine with CHARGE_SENT, a unique reference, and ask the processor before re-charging. Reconcile daily."
        }
      ],
      checklist: [
        "Explained why a timeout forces idempotent retries",
        "Saw retry spikes without jitter, spread with jitter",
        "Watched a breaker go CLOSED, OPEN, HALF_OPEN, CLOSED",
        "Ten concurrent same-key requests made one payment",
        "Recovered a stuck IN_PROGRESS key through the lease",
        "Fixed a lost event with outbox, relay and inbox"
      ]
    }
  ]
}
