// ================================================================
// MODULE 9 — OBSERVABILITY
// ================================================================
export default {
  id: "obs", title: "Observability", color: "#1d4ed8",
  tagClass: "tag-obs", icon: "🔭",
  desc: "Find out where a production system is slow or failing: metrics, logs and traces, percentiles instead of averages, SLOs, and a hands-on stack (Micrometer, OpenTelemetry, Prometheus, Loki, Tempo, Grafana).",
  weeks: [

  {
    id: "obs-w20", num: "Week 20", module: "obs",
    title: "Observability: Metrics, Logs & Traces",
    subtitle: "Answer 'is it broken, where, and why' in minutes instead of hours",
    hours: 12, tagClasses: ["tag-obs", "tag-time"], tagLabels: ["Observability", "~12 hours"],
    objectives: [
      "Explain which question each signal answers: metrics (is something wrong, how bad), traces (where), logs (why)",
      "Choose alerts and dashboards from the golden signals, RED for services and USE for resources, and state an SLO with its error budget",
      "Explain why p99 beats the average, and write the PromQL that computes p99 per endpoint from a histogram",
      "Instrument a Spring Boot app so metrics, traces and logs share a trace_id, and view them in Grafana",
      "Walk an error spike and a slow endpoint from alert to root cause, and recognise an N+1 in a trace waterfall",
      "Name the main pitfalls: high-cardinality labels, sampling, broken propagation across async hops, PII in logs, alert fatigue"
    ],
    story: "It is Monday 10:40. Support says checkout feels slow. The dashboard shows CPU at 20% and every pod is <i>up</i>, so nothing looks broken. One engineer greps the logs of six pods, another restarts the service, a third blames the database. Ninety minutes later someone notices that listing an order runs a loop that fires 40 small queries, and the customers with big orders are the ones who wait. The average latency never moved, but the <span class=\"term\" data-def=\"The response time that 99 out of 100 requests beat. The slowest 1% take at least this long.\">p99</span> was terrible all along. With one request <i>traced</i> from the gateway to the database, the same finding takes five minutes: the waterfall shows 40 identical query spans in a row, and the logs of that exact request are one click away through its <span class=\"term\" data-def=\"An id generated at the entry point and copied into every span, log line and downstream call of one request, so everything about that request can be joined later.\">trace_id</span>.",
    intuition: {
      analogy: "A hospital. Metrics are the vital signs monitor at the nurses' station: a single glance says whether a patient is in trouble and how bad (heart rate, temperature). A trace is the patient's chart for one visit: which department they went through, how long they waited at each. Logs are the doctor's notes: free-form, detailed, and they explain why. You never start by reading all the notes of the whole hospital; you start from the monitor, then pull one chart, then read the notes for that patient.",
      breaks: "A hospital has one patient file per person and the staff know where to look. In software a request visits many services, the 'patient' is created and destroyed in milliseconds, and the monitor only sees aggregates. Also, a monitor is cheap to run while keeping every chart and every note costs real money, so in production you sample traces, limit labels and drop noisy logs. Observability is as much about deciding what not to keep."
    },
    viz: ["obs-trace", "obs-triage"],
    terms: [
      { term: "telemetry signal", def: "Data a running system emits about itself. The three classic kinds are metrics, logs and traces. Observability means you can answer new questions about the system from this data without shipping new code.", analogy: "The instruments on a car dashboard plus the black-box recorder." },
      { term: "metric (and label)", def: "A number aggregated over time, such as requests per second or current pool size. Cheap to store and to alert on. A <b>label</b> (tag) splits a metric by a dimension (uri, status). Every distinct combination of label values is a separate time series.", analogy: "A speedometer; labels are one speedometer per lane." },
      { term: "cardinality", def: "The number of distinct label combinations of a metric. A label like <code>uri</code> (tens of values) is fine; a label like <code>user_id</code> or a raw URL with ids (millions) creates millions of series and can bring the metrics backend down. Keep unbounded values out of labels." },
      { term: "histogram and percentile", def: "A histogram counts observations per latency bucket. From the buckets you estimate percentiles: p50 is the median, p99 is the value 99% of requests are faster than. Buckets from different instances can be added together, but percentiles themselves can never be averaged." },
      { term: "span and trace", def: "A <b>span</b> is one timed operation (an HTTP handler, a SQL query, an outgoing call) with a start, a duration, attributes and a parent. A <b>trace</b> is the tree of all spans of one request, shown as a waterfall. A span's <b>self time</b> is its duration minus the time spent in its children.", analogy: "A stack of nested stopwatches." },
      { term: "context propagation", def: "How the trace_id and span id travel with a request: in the HTTP header <code>traceparent</code> (W3C Trace Context) and, for messaging, in message headers. If one hop does not forward them, the trace breaks into two unrelated traces." },
      { term: "structured logging and correlation", def: "Logging key=value or JSON instead of free text, with the <code>trace_id</code> and <code>span_id</code> in every line (Spring Boot puts them in the log pattern via MDC). Correlation is what lets you go from a span to exactly its log lines." },
      { term: "golden signals, RED, USE", def: "Four signals to watch for a user-facing system: <b>latency, traffic, errors, saturation</b>. <b>RED</b> (Rate, Errors, Duration) is the per-service view of the first three. <b>USE</b> (Utilization, Saturation, Errors) is for resources such as CPU, a connection pool or a thread pool." },
      { term: "SLI, SLO, SLA, error budget", def: "An <b>SLI</b> is a measured ratio (e.g. share of requests under 300 ms). An <b>SLO</b> is the target for it (99.5% over 30 days). An <b>SLA</b> is the contract with consequences if you miss. The <b>error budget</b> is what the SLO allows to fail (0.5%); it turns reliability into something you can spend on risky releases or save." },
      { term: "sampling (head vs tail)", def: "Keeping only a fraction of traces. <b>Head</b> sampling decides at the start of a request (cheap, but blind: it may drop the one failing trace). <b>Tail</b> sampling decides after the trace is complete (keeps all errors and slow ones, but needs a collector that buffers whole traces).", analogy: "Deciding to film every 10th customer versus filming everyone and keeping only the interesting tapes." },
      { term: "open observability stack", def: "The worked example of this week. Your app is instrumented with <b>Micrometer</b> and <b>OpenTelemetry</b>; metrics go to <b>Prometheus</b> (queried with PromQL), logs to <b>Loki</b>, traces to <b>Tempo</b>, and <b>Grafana</b> shows all three and links them. OTLP is the wire protocol that carries the telemetry. Each part can be swapped, and you operate them all." },
      { term: "exemplar", def: "A sample trace_id attached to a histogram bucket, so on a latency graph you can jump from 'this spike' straight to a trace that was in that spike." }
    ],
    ddiaFoundations: {
      chapter: "Chapter 1 (Describing Performance), Chapter 8 (Unreliable Networks, Detecting Faults), Chapter 11 (consumer offsets in Partitioned Logs)",
      ideas: [
        "Response time is a distribution, not a number. The same request repeated gives different times, so report percentiles: the median (p50) shows a typical request, p95/p99/p999 show the tail. The mean says nothing about how many users are affected.",
        "Tail latency matters more than it looks because of fan-out: if one user action calls several backends in parallel, the action is as slow as the slowest call, so even a rare slow backend request (1%) hits a large share of user actions. This is tail latency amplification.",
        "Percentiles from different machines cannot be averaged. To combine them you must add the underlying histograms (bucket counts) and compute the percentile on the sum. That is exactly what histogram_quantile over summed buckets does.",
        "On a network a missing reply could mean the request was lost, the node is down, the node is slow, or only the reply was lost, and you cannot tell which. The only practical tool is a timeout, and the right value is a trade-off between detecting faults fast and wrongly declaring a slow node dead. Without metrics and traces you cannot tune it.",
        "A consumer reading a log tracks its position as an offset, so the gap between the newest offset and the consumer's offset (lag) is a direct, cheap measure of whether the consumer keeps up. Lag growing is a saturation signal for any streaming pipeline."
      ],
      read: "Ch 1: 'Describing Performance' (percentiles, tail latency amplification). Ch 8: 'Unreliable Networks' and 'Timeouts and Unbounded Delays'. Ch 11: 'Consumer offsets' (partitioned logs)."
    },
    labs: [
      {
        num: 1, title: "Instrument a Spring Boot app and see metrics, traces and logs",
        goal: "Run a Spring Boot app that exports metrics and traces to Grafana, and find the same request in a metric, a trace and a log line through its trace_id.",
        setup: {
          desc: "Target: Spring Boot 3.2 to 3.5 (property names below are for Boot 3.x; Boot 4 changes the OTLP tracing property names and starters, so follow its docs there). Java 17+. One all-in-one container gives you Grafana, Prometheus, Loki and Tempo. Documented ports of grafana/otel-lgtm: 3000 (Grafana UI), 4317 (OTLP gRPC), 4318 (OTLP HTTP). Port 3100 (Loki's HTTP port, used by the log appender in this lab) is set in the image's Loki config but is not listed in its README, so if log shipping fails check 'docker logs lgtm'.",
          steps: [
            { text: "Start the observability stack. Grafana: http://localhost:3000 (login admin / admin):", code: "docker run --name lgtm --rm -d \\\n  -p 3000:3000 -p 4317:4317 -p 4318:4318 -p 3100:3100 \\\n  grafana/otel-lgtm", lang: "bash" },
            { text: "Start PostgreSQL with pg_stat_statements preloaded (used in lab 3):", code: "docker run --name pg --rm -d -p 5432:5432 \\\n  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=shop \\\n  postgres:16 -c shared_preload_libraries=pg_stat_statements", lang: "bash" },
            { text: "Create a Spring Boot 3.x project (web, data-jpa, actuator, postgresql) and add these dependencies to pom.xml:", code: `<dependency>
  <groupId>io.micrometer</groupId>
  <artifactId>micrometer-registry-prometheus</artifactId>
</dependency>
<dependency>
  <groupId>io.micrometer</groupId>
  <artifactId>micrometer-registry-otlp</artifactId>
</dependency>
<dependency>
  <groupId>io.micrometer</groupId>
  <artifactId>micrometer-tracing-bridge-otel</artifactId>
</dependency>
<dependency>
  <groupId>io.opentelemetry</groupId>
  <artifactId>opentelemetry-exporter-otlp</artifactId>
</dependency>
<dependency>
  <groupId>net.ttddyy.observation</groupId>
  <artifactId>datasource-micrometer-spring-boot</artifactId>
  <version>1.0.5</version>
</dependency>
<dependency>
  <groupId>com.github.loki4j</groupId>
  <artifactId>loki-logback-appender</artifactId>
  <version>1.5.2</version>
</dependency>`, lang: "xml" },
            { text: "src/main/resources/application.yml (metrics go out through OTLP, the Prometheus endpoint stays available for inspection):", code: `spring:
  application:
    name: orders-app
  datasource:
    url: jdbc:postgresql://localhost:5432/shop
    username: postgres
    password: postgres
    hikari:
      maximum-pool-size: 5
  jpa:
    hibernate:
      ddl-auto: create
management:
  endpoints:
    web:
      exposure:
        include: health,prometheus
  tracing:
    sampling:
      probability: 1.0
  otlp:
    tracing:
      endpoint: http://localhost:4318/v1/traces
    metrics:
      export:
        url: http://localhost:4318/v1/metrics
        step: 10s
        base-time-unit: seconds
  metrics:
    tags:
      application: orders-app
    distribution:
      percentiles-histogram:
        "[http.server.requests]": true`, lang: "yaml" },
            { text: "src/main/resources/logback-spring.xml (the console keeps Boot's default pattern, which includes [traceId-spanId] when tracing is on; a second appender ships the log lines to Loki; batchTimeoutMs makes them show up within seconds, the 1.5.x default is 60 s):", code: `<configuration>
  <include resource="org/springframework/boot/logging/logback/defaults.xml"/>
  <include
    resource="org/springframework/boot/logging/logback/console-appender.xml"/>
  <appender name="LOKI" class="com.github.loki4j.logback.Loki4jAppender">
    <http>
      <url>http://localhost:3100/loki/api/v1/push</url>
    </http>
    <batchTimeoutMs>2000</batchTimeoutMs>
    <format>
      <label>
        <pattern>app=orders-app,level=%level</pattern>
      </label>
      <message>
        <pattern>%-5level [%X{traceId:-}] %logger{20} - %msg%n</pattern>
      </message>
    </format>
  </appender>
  <root level="INFO">
    <appender-ref ref="CONSOLE"/>
    <appender-ref ref="LOKI"/>
  </root>
</configuration>`, lang: "xml" },
            { text: "Domain: Order, OrderItem and the repository, one file each (the lazy one-to-many is what makes the N+1 possible):", code: `@Entity
@Table(name = "orders")
public class Order {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long userId;
  @OneToMany(mappedBy = "order", fetch = FetchType.LAZY)
  private List<OrderItem> items = new ArrayList<>();
  protected Order() {}
  public Order(Long userId) { this.userId = userId; }
  public Long getId() { return id; }
  public List<OrderItem> getItems() { return items; }
}

@Entity
public class OrderItem {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  @ManyToOne(fetch = FetchType.LAZY)
  private Order order;
  private String sku;
  private int qty;
  protected OrderItem() {}
  public OrderItem(Order order, String sku, int qty) {
    this.order = order; this.sku = sku; this.qty = qty;
  }
}

public interface OrderRepository extends JpaRepository<Order, Long> {
  List<Order> findByUserId(Long userId);
}`, lang: "java" },
            { text: "Controller with a listing endpoint and a payment endpoint that can fail on demand. The Observation creates a span (and a metric) called payment.charge:", code: `@RestController
public class OrderController {
  private static final Logger log =
      LoggerFactory.getLogger(OrderController.class);
  private final OrderRepository repo;
  private final ObservationRegistry obs;

  public OrderController(OrderRepository repo, ObservationRegistry obs) {
    this.repo = repo; this.obs = obs;
  }

  @GetMapping("/orders")
  List<Map<String, Object>> list(@RequestParam Long userId) {
    log.info("listing orders userId={}", userId);
    return repo.findByUserId(userId).stream()
      .map(o -> Map.<String, Object>of(
          "id", o.getId(), "items", o.getItems().size()))
      .toList();
  }

  @PostMapping("/orders/{id}/pay")
  String pay(@PathVariable Long id,
             @RequestParam(defaultValue = "0") double failRate) {
    log.info("paying order {}", id);
    try {
      return Observation.createNotStarted("payment.charge", obs)
        .observe(() -> {
          if (ThreadLocalRandom.current().nextDouble() < failRate)
            throw new IllegalStateException("payment gateway unavailable");
          return "paid";
        });
    } catch (IllegalStateException e) {
      log.error("payment failed orderId={}", id, e);
      throw e;
    }
  }

  @Bean
  CommandLineRunner seed(EntityManager em, TransactionTemplate tx) {
    return args -> tx.executeWithoutResult(s -> {
      for (int i = 0; i < 200; i++) {
        Order o = new Order(1L);
        em.persist(o);
        for (int j = 0; j < 5; j++) em.persist(new OrderItem(o, "SKU-" + j, 1));
      }
    });
  }
}`, lang: "java" }
          ]
        },
        explore: [
          { text: "Start the app and call the listing endpoint a few times. Then look at the raw metrics the app itself exposes.", code: "for i in $(seq 1 10); do\n  curl -s -o /dev/null \"localhost:8080/orders?userId=1\"\ndone\ncurl -s localhost:8080/actuator/prometheus \\\n  | grep http_server_requests_seconds_count", lang: "bash", note: "This is the pull format Prometheus scrapes. In this lab the same numbers are pushed to Grafana over OTLP every 10 seconds, so give them up to 20 seconds to show up." },
          { text: "In Grafana open Explore, pick the Prometheus data source and run the query below.", predict: { ask: "You called GET /orders 10 times. Which labels will the series have, and what value does the counter show?", answer: "One series per label combination, for example uri=\"/orders\", method=\"GET\", status=\"200\" with value about 10 (plus separate series for other uris such as /actuator/prometheus, with their own counts). Labels split one metric into many time series, which is why unbounded labels are dangerous." }, code: "http_server_requests_seconds_count", lang: "promql", note: "If the series is not found, search Explore's metric browser for 'http_server_requests'. The OTLP to Prometheus name translation can differ slightly between versions; use the name you find in the queries of this week." },
          { text: "Open Explore with the Tempo data source, use Search and filter service name = orders-app, and open the newest trace for GET /orders.", predict: { ask: "How many spans do you expect for one GET /orders request with 200 orders in the database?", answer: "One server span for the HTTP request, plus one query span for the orders SELECT, plus one query span per order for its items: 201 spans named query, because the controller touches each order's lazy items. datasource-micrometer also adds a result-set span per query and a connection span, so the trace has about 400 spans in total." }, note: "The server span is named http get /orders. Click a span named query: the attribute jdbc.query[0] holds the SQL statement, and the waterfall shows each query as a short bar." },
          { text: "Find the same request in the logs. First read the console line, then query Loki in Explore (Loki data source) for the trace id you saw in the span.", code: "{app=\"orders-app\"} |= \"PASTE_TRACE_ID_HERE\"", lang: "logql", note: "The console shows the application name and [traceId-spanId] automatically because Micrometer Tracing is on the classpath (Boot 3.2+ default pattern). The Loki line has the same trace id, which is how a log is tied to exactly one request across services." },
          { text: "Stop the stack with docker stop lgtm, then call GET /orders again and watch the app console.", note: "The app keeps answering 200; you see 'Failed to publish metrics' warnings and 'Failed to export spans' errors, but no request fails. Observability pipelines must never take the app down: telemetry export is asynchronous and best-effort, and losing it should cost you visibility, not availability. The container was started with --rm, so run its docker run command again before the next lab." }
        ],
        hints: [
          { label: "No metrics in Grafana", body: "Wait two export intervals (step is 10s). Check that the app logs no connection errors to localhost:4318, that the container exposes 4318, and search the metric browser for names containing http_server. If the name has a different unit suffix, set base-time-unit: seconds as shown." },
          { label: "No query spans in the trace", body: "Plain Spring Boot does not trace JDBC. The datasource-micrometer-spring-boot dependency wraps the DataSource and creates the query spans. Make sure it is on the classpath and the app was rebuilt." },
          { label: "No traceId in the log line", body: "The trace id appears only while a span is active and when the tracing bridge is on the classpath. Lines logged at startup have no trace. If you replaced Boot's console pattern, add the correlation fields back." },
          { label: "Loki shows nothing", body: "Check 'docker logs lgtm' for errors on port 3100 and make sure the port is mapped. Without it you can still do the rest of the week: read the console lines, which carry the same trace id." }
        ]
      },
      {
        num: 2, title: "Trace an injected error from alert to log line",
        goal: "Start from an error-rate query like an alert would, find the failing trace, locate the failing span and read the exact log line of that request.",
        setup: {
          desc: "Same app and stack as lab 1. The pay endpoint fails with a probability you choose.",
          steps: [
            { text: "In a second terminal, generate about two minutes of traffic where about 30% of payments fail, and run the queries while it is running:", code: "for i in $(seq 1 600); do\n  curl -s -o /dev/null -X POST \\\n    \"localhost:8080/orders/1/pay?failRate=0.3\"\n  sleep 0.2\ndone", lang: "bash" }
          ]
        },
        explore: [
          { text: "Compute the error ratio per uri, the way an alert rule would, in Explore with the Prometheus data source.", predict: { ask: "What value do you expect for the uri /orders/{id}/pay, and which labels give you the uri template instead of the real ids?", answer: "About 0.3 (the injected failure rate; over a one-minute window it wobbles around that value). Spring records the route template /orders/{id}/pay, not /orders/1/pay, so the uri label stays low-cardinality. Never put raw ids in a metric label." }, code: "sum by (uri) (rate(http_server_requests_seconds_count{status=~\"5..\"}[1m]))\n  /\nsum by (uri) (rate(http_server_requests_seconds_count[1m]))", lang: "promql", note: "This is a symptom (users get 500s). A cause-based alert such as 'CPU above 80%' would not have fired at all." },
          { text: "Jump to traces. In Tempo Explore, switch to the TraceQL tab and filter on errors, then open one result.", code: "{ resource.service.name = \"orders-app\" && status = error }", lang: "traceql", note: "Metrics told you something is wrong and how bad; now traces tell you where." },
          { text: "In the waterfall, find the deepest red span and read its attributes and events.", predict: { ask: "Which spans are marked as errors, and which one is the origin?", answer: "The payment.charge span (the origin, it recorded the IllegalStateException) and its parent, the HTTP server span named http post /orders/{id}/pay, which ends in status 500. The parent only inherits the failure; the deepest red span is where to look." } },
          { text: "Copy the trace id of that trace and query Loki for it, then read the ERROR line.", code: "{app=\"orders-app\"} |= \"PASTE_TRACE_ID_HERE\"", lang: "logql", note: "You should see the INFO 'paying order' line and the ERROR 'payment failed' line with the stack trace, both with the same trace id. Why is answered by the log; where was answered by the trace; how bad by the metric." },
          { text: "Write down, in one sentence each, the alert you would page on and the dashboard panels you would put next to it.", note: "Suggested answer: page on 'error ratio of POST /orders/{id}/pay above 5% for 5 minutes' (symptom, tied to an SLO). Panels: RED for the service (rate, error ratio, p99 per uri), saturation (Hikari pending, GC pause), and a deploy annotation so you can see whether a release preceded the spike." }
        ],
        hints: [
          { label: "TraceQL returns nothing", body: "Widen the time range, and check the exact resource attribute: it comes from spring.application.name, so service.name is orders-app. You can also use the Search tab and set Status = error." },
          { label: "Error ratio shows no data", body: "rate() needs at least two samples in the window. Use [5m] for the first look, or keep generating traffic while you query." },
          { label: "Spans are not red", body: "The error is recorded because the exception propagates out of observe(). If you catch it inside the lambda, the span ends successfully." }
        ]
      },
      {
        num: 3, title: "Find a slow endpoint (N+1) with p99, trace and Hikari metrics",
        goal: "Go from a bad p99 on one endpoint to the repeated query spans in the trace, confirm in the database, fix with JOIN FETCH and verify with the same signals.",
        setup: {
          desc: "Same app. The pool is deliberately small (maximum-pool-size: 5) and the load runs 10 requests in parallel. Keep the load running while you look (metrics are exported every 10 s); stop it with Ctrl+C, or restart it if it finishes.",
          steps: [
            { text: "Enable pg_stat_statements in the shop database and clear its counters:", code: "docker exec pg psql -U postgres -d shop -c \\\n  \"CREATE EXTENSION IF NOT EXISTS pg_stat_statements;\"\ndocker exec pg psql -U postgres -d shop -c \\\n  \"SELECT pg_stat_statements_reset();\"", lang: "bash" },
            { text: "Run load against the listing endpoint:", code: "seq 1 10000 | xargs -P 10 -I{} \\\n  curl -s -o /dev/null \"localhost:8080/orders?userId=1\"", lang: "bash" }
          ]
        },
        explore: [
          { text: "While the load runs, compute p99 per uri from the histogram buckets in Grafana.", code: "histogram_quantile(0.99,\n  sum by (le, uri) (\n    rate(http_server_requests_seconds_bucket[1m])))", lang: "promql", note: "Add the buckets across instances first (sum by le), then take the quantile. Averaging p99 values of several pods gives a number that is not any real percentile." },
          { text: "Look at the Hikari pool while the load runs.", predict: { ask: "With 10 concurrent requests and a pool of 5, what will hikaricp_connections_pending show, and why does latency grow even before the first SQL runs?", answer: "Pending goes above 0 (up to about 5): with open-in-view (on by default) the Hibernate session, and with it the connection, is typically held from the first query until the request ends, so 10 requests compete for 5 connections and the rest wait. In the trace the wait is inside the connection span: its acquired event comes late and the first query only starts after it. It is not a slow SQL query. Pool saturation and N+1 stack on each other: more queries per request means connections are held longer." }, code: "hikaricp_connections_pending\nhikaricp_connections_active", lang: "promql", note: "Pending greater than zero for a sustained time is a saturation signal: requests are queueing. Raising the pool size is not automatically the fix, because Postgres then gets more concurrent work." },
          { text: "Open a slow trace of GET /orders from Tempo (for example the TraceQL query below) and read the waterfall.", code: "{ resource.service.name = \"orders-app\" && duration > 100ms }", lang: "traceql", note: "Adjust the threshold to your machine. Compare the server span's self time with its children. You should see one query span followed by a staircase of identical query spans, each short. That staircase is the signature of an N+1." },
          { text: "Confirm from the database side which statement dominates.", code: "docker exec pg psql -U postgres -d shop -c \\\n  \"SELECT calls, round(mean_exec_time::numeric,3) AS mean_ms,\n   round(total_exec_time::numeric,1) AS total_ms,\n   left(query,60) AS q\n   FROM pg_stat_statements\n   ORDER BY total_exec_time DESC LIMIT 5;\"", lang: "bash", note: "Expected: the order_items statement has a huge calls count and a tiny mean time. That is 'fast query called too often', which no index or EXPLAIN tuning can fix." },
          { text: "Fix it: fetch the items in the same query. Add this method to OrderRepository, call it from the controller instead of findByUserId, restart, reset pg_stat_statements and rerun the same load.", reveal: true, code: "@Query(\"select o from Order o join fetch o.items \"\n     + \"where o.userId = :userId\")\nList<Order> findWithItemsByUserId(@Param(\"userId\") Long userId);", lang: "java", note: "Import Query from org.springframework.data.jpa.repository (not jakarta.persistence). Hibernate 6 (Boot 3) removes the duplicate parent rows for you. For large collections prefer batch fetching or a projection over a fat join." },
          { text: "Verify with the same signals you used to find the problem.", predict: { ask: "After the fix, what changes in p99, in the trace, in pg_stat_statements and in hikaricp_connections_pending?", answer: "p99 for /orders drops sharply; the trace has one query span instead of about 201; pg_stat_statements shows far fewer calls in total; pending drops because each request holds its connection for less time. If the server span's self time were large instead, the next tool would be a CPU profiler / flame graph, because the time would be spent in your own code." } }
        ],
        hints: [
          { label: "p99 looks flat or spans are missing", body: "On a fast laptop 201 small queries may still be quick: raise the seed loop to 500 orders. The relative change before and after the fix is what matters. At 100% sampling under load the exporter queue can also drop spans, which is one reason production systems sample; you can also limit which JDBC span types datasource-micrometer creates (see its README)." },
          { label: "Pending stays at 0", body: "Use xargs -P 20 and keep maximum-pool-size at 5. Pending only appears when concurrent requests exceed the pool." },
          { label: "Query not found in pg_stat_statements", body: "The extension must be created in the database you connect to and the server must start with shared_preload_libraries=pg_stat_statements (as in the docker command of lab 1). Reset, rerun the load, query again." }
        ]
      }
    ],
    refs: [
      { type: "Prometheus docs", name: "Histograms and summaries", url: "https://prometheus.io/docs/practices/histograms/", desc: "Why you aggregate buckets and compute quantiles on the sum, not average percentiles." },
      { type: "Prometheus docs", name: "Querying basics (PromQL)", url: "https://prometheus.io/docs/prometheus/latest/querying/basics/", desc: "Selectors, rate(), aggregation, histogram_quantile." },
      { type: "Docs", name: "Spring Boot: tracing", url: "https://docs.spring.io/spring-boot/reference/actuator/tracing.html", desc: "Micrometer Tracing, OpenTelemetry bridge and the tracing properties for your Boot version." },
      { type: "OpenTelemetry", name: "Traces concepts", url: "https://opentelemetry.io/docs/concepts/signals/traces/", desc: "Spans, context propagation and attributes." },
      { type: "GitHub", name: "grafana/docker-otel-lgtm", url: "https://github.com/grafana/docker-otel-lgtm", desc: "The all-in-one Loki, Grafana, Tempo and Prometheus image used in the labs." },
      { type: "Grafana docs", name: "TraceQL", url: "https://grafana.com/docs/tempo/latest/traceql/", desc: "Query language for finding traces by span attributes, status and duration." },
      { type: "Google SRE book", name: "Monitoring Distributed Systems (chapter 6)", url: "https://sre.google/sre-book/monitoring-distributed-systems/", desc: "The four golden signals and symptom-based alerting." },
      { type: "Google SRE book", name: "Service Level Objectives (chapter 4)", url: "https://sre.google/sre-book/service-level-objectives/", desc: "SLIs, SLOs and why percentiles are used." },
      { type: "Article", name: "The USE Method", url: "https://www.brendangregg.com/usemethod.html", desc: "Utilization, saturation, errors for every resource." },
      { type: "Book", name: "DDIA, chapter 1, 8 and 11", url: null, desc: "Performance percentiles, unreliable networks and consumer offsets." },
      { type: "Idea credit", name: "Jaeger UI and Grafana Tempo trace view", url: "https://www.jaegertracing.io/", desc: "The waterfall and self-time layout of the obs-trace simulation is inspired by these viewers (ideas only, no code reused)." }
    ],
    qa: [
      { q: "A service's p99 latency alert fires. Walk me through your investigation.", a: "Start from metrics for scope: break p99 down by endpoint and check traffic, errors and saturation on the RED/USE dashboard, and note when it began and whether a deploy marker lines up. Then open a slow trace from that endpoint and read the waterfall: compare each span's self time with its children to see where the time goes (many identical DB spans suggest N+1, a long outgoing call a slow dependency, a gap before the first query a saturated pool). Confirm with the saturation signals (Hikari pending, GC pause, thread pool, consumer lag) and the database (pg_stat_statements), use logs by trace_id to explain, then mitigate and verify with the same signals. If self time sits in your own code, the next tool is a profiler." },
      { q: "Why look at p99 instead of the average latency?", a: "The mean hides the tail: a few percent of very slow requests barely move it, yet those are real users, and under fan-out one slow call slows the whole user action (tail latency amplification). Percentiles describe the distribution: p50 is the typical request, p99 the experience of the unlucky 1%. The trade-off is that percentiles cost more (histograms), need enough traffic to be stable, and cannot be averaged across instances, you add the buckets and compute the quantile afterwards." },
      { q: "RED versus USE: when do you use each?", a: "RED (Rate, Errors, Duration) describes a service from the point of view of its requests, so it matches user-visible symptoms and is what you alert on. USE (Utilization, Saturation, Errors) describes a resource such as CPU, a connection pool or a thread pool and is what you check when you hunt a cause. In practice you alert on RED symptoms and use USE to explain them. Saturation (queues, pending connections, consumer lag) is the one most often missed." },
      { q: "What are SLI, SLO and error budget, and how do they change decisions?", a: "The SLI is the measured ratio (for example requests under 300 ms and not 5xx), the SLO is the target (99.5% over 30 days), the error budget is the allowed remainder (0.5%). The budget makes reliability a shared currency: while budget remains you can ship risky changes, when it is burning fast you slow down and fix reliability. Alert on budget burn rate (fast burn pages, slow burn files a ticket), not on every blip. An SLA is the contractual version, usually looser than the internal SLO." },
      { q: "How does sampling work, and what is the trade-off between head and tail sampling?", a: "Keeping every trace is expensive, so you keep a fraction. Head sampling decides when the request starts (for example 10%): cheap and simple, but it decides before knowing whether the request will fail or be slow, so it can drop exactly the traces you need. Tail sampling decides after the trace is complete and can keep all errors and slow traces plus a small share of normal ones, but it needs a collector that buffers whole traces, adding memory and an extra component. Many teams start with head sampling and move to tail sampling when error traces go missing." },
      { q: "What is metric cardinality and why does it bite?", a: "Every distinct combination of label values is its own time series stored and indexed in memory. Labels like uri (templated), status or method are bounded; user_id, session id, raw URLs with ids or free-text error messages are not, and can produce millions of series, slowing queries and exhausting the backend. Put unbounded details in traces and logs instead, which are built to hold per-request data, and keep metric labels to small enumerations." },
      { q: "Grafana stack (Prometheus, Loki, Tempo) versus a commercial APM such as Dynatrace?", a: "The open stack is composable and standards-based: OpenTelemetry instrumentation, no vendor lock-in, full control of retention and cost, but you operate, scale and wire the pieces yourself and write your own alert logic. A commercial APM bundles auto-instrumentation (an agent that discovers services and dependencies with little code), a single UI and AI-assisted root-cause analysis, in exchange for licence cost and a proprietary data model. The signals and the investigation flow are the same either way; what you pay with is money versus operating effort and portability." },
      { q: "Traces break at a Kafka consumer: the producer's trace and the consumer's work appear as two traces. Why and how do you fix it?", a: "Context propagation travels in the request: HTTP uses the traceparent header, and messaging needs the same context in the message headers. If the producer does not inject it or the consumer does not extract it (or an intermediate step rebuilds the message and drops headers), the consumer starts a new trace. Fix by enabling the Kafka instrumentation or Micrometer observation on both the producer and the consumer templates/listeners, and keep headers when you forward or transform messages. Async work with a thread pool has the same problem: the context must be copied to the other thread." },
      { q: "Why must you not log PII or secrets, and what do you do instead?", a: "Logs are copied to many places, kept long, and read by many people, so personal data or tokens in them become a leak and a compliance problem that is hard to clean up. Log identifiers that are safe (an internal id, the trace_id), mask or hash sensitive fields, and avoid logging whole request bodies. Use structured logging so you can drop or redact specific fields centrally." },
      { q: "How do you avoid alert fatigue?", a: "Page only on symptoms that need a human now and are tied to an SLO (error ratio, latency percentile, budget burn), not on causes such as CPU or a single pod restart. Every page needs a runbook and an owner; alerts that nobody acts on get deleted or turned into tickets. Use for-durations and burn-rate windows to ignore blips, and review noisy alerts after each incident. Too many alerts is itself a reliability risk because the real one is ignored." }
    ],
    checklist: [
      "I can say which question metrics, traces and logs each answer, and why a trace_id belongs in every log line",
      "I can write the PromQL for error ratio per uri and for p99 per uri from histogram buckets",
      "I can explain why percentiles cannot be averaged and why p99 matters with fan-out",
      "I can state an SLO with its error budget and say what I would alert on",
      "I started the Grafana stack, instrumented the Spring app and found one request in a metric, a trace and a log",
      "I traced an injected error from the error-ratio query to the failing span to the log line",
      "I spotted an N+1 in a waterfall, confirmed it with pg_stat_statements, fixed it and verified p99 and Hikari pending",
      "I can name four pitfalls: high cardinality, sampling blind spots, broken propagation, PII in logs"
    ]
  }

  ]
}
