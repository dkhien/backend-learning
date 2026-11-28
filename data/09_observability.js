// ================================================================
// MODULE 9 — OBSERVABILITY
// ================================================================
export default {
  id: "obs",
  title: "Observability",
  color: "#1d4ed8",
  tagClass: "tag-obs",
  icon: "🔭",
  desc: "Find out where a production system is slow or failing: metrics, logs and traces, percentiles instead of averages, SLOs, and a hands-on stack (Micrometer, OpenTelemetry, Prometheus, Loki, Tempo, Grafana).",
  weeks: [
    {
      id: "obs-w20",
      num: "Week 20",
      module: "obs",
      title: "Observability: Metrics, Logs & Traces",
      subtitle: "Answer 'is it broken, where, and why' in minutes",
      hours: 12,
      tagClasses: ["tag-obs", "tag-time"],
      tagLabels: ["Observability", "~12 hours"],
      objectives: [
        "Match each signal to its question: metrics, traces, logs",
        "Write PromQL for error ratio and p99 per endpoint",
        "Link metrics, traces and logs by trace_id in Grafana",
        "Trace an error spike and an N+1 to root cause"
      ],
      story: "Monday 10:40: checkout is slow, yet CPU is 20% and every pod is up. Ninety minutes of grepping later, a trace shows 40 identical queries. Try the simulations below.",
      intuition: {
        analogy: "A hospital: metrics are the vital-signs monitor, a trace is one patient's chart, logs are the doctor's notes. Read in that order.",
        breaks: "Keeping every chart and note costs money, so production samples traces and drops noisy logs."
      },
      viz: ["obs-trace", "obs-triage"],
      terms: [
        {
          term: "metric (and label)",
          def: "A number over time. A label splits it by dimension, like uri or status."
        },
        {
          term: "cardinality",
          def: "Distinct label combinations. A user_id label creates millions of series and breaks the backend."
        },
        {
          term: "histogram and percentile",
          def: "Counts requests per latency bucket. p99: 99% are faster. Add buckets, never average percentiles."
        },
        {
          term: "span and trace",
          def: "A span is one timed step; a trace holds one request's spans.",
          analogy: "nested stopwatches"
        },
        { term: "context propagation", def: "The trace id rides in headers; a hop that drops it breaks the trace." },
        {
          term: "golden signals, RED, USE",
          def: "Latency, traffic, errors, saturation. RED is per service; USE is per resource."
        },
        {
          term: "SLI, SLO, SLA, error budget",
          def: "SLI is the measurement, SLO the target, error budget what may fail."
        },
        {
          term: "sampling (head vs tail)",
          def: "Keep a fraction of traces. Head decides early; tail keeps all errors."
        }
      ],
      ddiaFoundations: {
        chapter: "Ch 1, 8, 11",
        ideas: [
          "Response time is a distribution, so report percentiles, not the mean.",
          "Fan-out makes rare slow calls hit many user actions: tail latency amplifies.",
          "Percentiles cannot be averaged across machines; add histogram buckets instead."
        ],
        read: "Chapters 1, 8 and 11"
      },
      labs: [
        {
          num: 1,
          title: "Instrument a Spring Boot app and see metrics, traces and logs",
          goal: "Find one request in a metric, a trace and a log via trace_id.",
          setup: {
            desc: "One <code>grafana/otel-lgtm</code> container gives Grafana, Prometheus, Loki and Tempo.",
            steps: [
              {
                text: "Start the stack. Grafana is at http://localhost:3000 (admin / admin); if log shipping fails, check <code>docker logs lgtm</code> for port 3100:",
                code: `docker run --name lgtm --rm -d \\
  -p 3000:3000 -p 4317:4317 -p 4318:4318 -p 3100:3100 \\
  grafana/otel-lgtm`,
                lang: "bash"
              },
              {
                text: "Start PostgreSQL with pg_stat_statements preloaded (used in lab 3):",
                code: `docker run --name pg --rm -d -p 5432:5432 \\
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=shop \\
  postgres:16 -c shared_preload_libraries=pg_stat_statements`,
                lang: "bash"
              },
              {
                text: "Create a Spring Boot 3.2–3.5 project (Java 17+; Boot 4 renames OTLP properties) with web, data-jpa, actuator, postgresql, and add to <code>pom.xml</code>:",
                code: `<dependency>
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
</dependency>`,
                lang: "xml"
              },
              {
                text: "<code>src/main/resources/application.yml</code>: metrics go out over OTLP, the Prometheus endpoint stays for inspection:",
                code: `spring:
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
        "[http.server.requests]": true`,
                lang: "yaml"
              },
              {
                text: "<code>src/main/resources/logback-spring.xml</code>: a second appender ships logs to Loki:",
                code: `<configuration>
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
</configuration>`,
                lang: "xml"
              },
              {
                text: "Domain: Order, OrderItem and the repository (the lazy one-to-many enables the N+1):",
                code: `@Entity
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
}`,
                lang: "java"
              },
              {
                text: "Controller with a listing endpoint and a payment endpoint that can fail on demand:",
                code: `@RestController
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
}`,
                lang: "java"
              }
            ]
          },
          explore: [
            {
              text: "Start the app, call the listing endpoint a few times, then read the raw metrics it exposes.",
              code: `for i in $(seq 1 10); do
  curl -s -o /dev/null "localhost:8080/orders?userId=1"
done
curl -s localhost:8080/actuator/prometheus \\
  | grep http_server_requests_seconds_count`,
              lang: "bash",
              note: "Prometheus scrapes this format; here the numbers are pushed over OTLP every 10 s, so wait 20."
            },
            {
              text: "In Grafana Explore, pick the Prometheus data source and run the query below.",
              predict: {
                ask: "After 10 calls to GET /orders, which labels and what value?",
                answer: "One series per label combination, such as uri=/orders status=200, value about 10. Labels split one metric into many series."
              },
              code: "http_server_requests_seconds_count",
              lang: "promql",
              note: "Not found? Search the metric browser for http_server_requests; names vary by version."
            },
            {
              text: "Open Tempo Explore, search service name = orders-app, and open the newest GET /orders trace.",
              predict: {
                ask: "How many spans for one GET /orders with 200 orders?",
                answer: "About 400: one per query (201 queries), plus result-set and connection spans per query."
              },
              note: "Click a query span: <code>jdbc.query[0]</code> holds the SQL; each query is a short bar."
            },
            {
              text: "Find the same request in the logs: read the console line, then query Loki for the trace id.",
              code: "{app=\"orders-app\"} |= \"PASTE_TRACE_ID_HERE\"",
              lang: "logql",
              note: "The console shows [traceId-spanId] automatically; Loki has the same id, tying a log to one request."
            },
            {
              text: "Run <code>docker stop lgtm</code>, call GET /orders again, and watch the app console.",
              note: "The app still answers 200; telemetry export is best-effort. Rerun the docker run command before the next lab."
            }
          ],
          hints: [
            {
              label: "No metrics in Grafana",
              body: "Wait two export intervals (10 s). Check for connection errors to localhost:4318 and search the metric browser for names containing http_server. If the unit suffix differs, set base-time-unit: seconds."
            },
            {
              label: "No query spans in the trace",
              body: "Plain Spring Boot does not trace JDBC. Add datasource-micrometer-spring-boot, which wraps the DataSource and creates query spans, then rebuild."
            },
            {
              label: "No traceId in the log line",
              body: "A trace id appears only while a span is active and the tracing bridge is on the classpath. If you replaced Boot's console pattern, add the correlation fields back."
            },
            {
              label: "Loki shows nothing",
              body: "Check <code>docker logs lgtm</code> for errors on port 3100 and that the port is mapped. Without it, read the console lines: same trace id."
            }
          ]
        },
        {
          num: 2,
          title: "Trace an injected error from alert to log line",
          goal: "Start from an error-ratio query, find the failing trace, span and log line.",
          setup: {
            desc: "Same app and stack; the pay endpoint fails with a probability you choose.",
            steps: [
              {
                text: "In a second terminal, generate two minutes of traffic with about 30% failing payments:",
                code: `for i in $(seq 1 600); do
  curl -s -o /dev/null -X POST \\
    "localhost:8080/orders/1/pay?failRate=0.3"
  sleep 0.2
done`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Compute the error ratio per uri, as an alert rule would, in Prometheus Explore.",
              predict: {
                ask: "What value for /orders/{id}/pay, and why is the uri a template?",
                answer: "About 0.3, the injected failure rate. Spring records the route template, so the uri label stays low-cardinality."
              },
              code: `sum by (uri) (rate(http_server_requests_seconds_count{status=~"5.."}[1m]))
  /
sum by (uri) (rate(http_server_requests_seconds_count[1m]))`,
              lang: "promql",
              note: "This is a symptom. A cause alert like 'CPU above 80%' never fires."
            },
            {
              text: "In Tempo Explore, use the TraceQL tab to filter on errors, then open one result.",
              code: "{ resource.service.name = \"orders-app\" && status = error }",
              lang: "traceql",
              note: "Metrics said something is wrong and how bad; traces say where."
            },
            {
              text: "In the waterfall, find the deepest red span and read its attributes and events.",
              predict: {
                ask: "Which spans are errors, and which is the origin?",
                answer: "payment.charge is the origin; its HTTP parent only inherits the 500. Look at the deepest red span."
              }
            },
            {
              text: "Copy that trace id, query Loki for it, and read the ERROR line.",
              code: "{app=\"orders-app\"} |= \"PASTE_TRACE_ID_HERE\"",
              lang: "logql",
              note: "Metrics say how bad, the trace says where, the log says why."
            },
            {
              text: "Write one sentence each: the alert you would page on and the panels beside it.",
              note: "Page on error ratio of POST /orders/{id}/pay above 5% for 5 minutes. Add RED, saturation and deploy marks."
            }
          ],
          hints: [
            {
              label: "TraceQL returns nothing",
              body: "Widen the time range; service.name comes from spring.application.name, so it is orders-app. You can also use Search with Status = error."
            },
            {
              label: "Error ratio shows no data",
              body: "rate() needs two samples in the window. Use [5m] first, or keep generating traffic while you query."
            },
            {
              label: "Spans are not red",
              body: "The error is recorded because the exception propagates out of observe(). If you catch it inside the lambda, the span ends successfully."
            }
          ]
        },
        {
          num: 3,
          title: "Find a slow endpoint (N+1) with p99, trace and Hikari metrics",
          goal: "From a bad p99 to repeated query spans, fix with JOIN FETCH, verify.",
          setup: {
            desc: "Pool is deliberately small (5) and load runs 10 parallel requests; keep it running.",
            steps: [
              {
                text: "Enable pg_stat_statements in the shop database and clear its counters:",
                code: `docker exec pg psql -U postgres -d shop -c \\
  "CREATE EXTENSION IF NOT EXISTS pg_stat_statements;"
docker exec pg psql -U postgres -d shop -c \\
  "SELECT pg_stat_statements_reset();"`,
                lang: "bash"
              },
              {
                text: "Run load against the listing endpoint:",
                code: `seq 1 10000 | xargs -P 10 -I{} \\
  curl -s -o /dev/null "localhost:8080/orders?userId=1"`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "While the load runs, compute p99 per uri from the histogram buckets in Grafana.",
              code: `histogram_quantile(0.99,
  sum by (le, uri) (
    rate(http_server_requests_seconds_bucket[1m])))`,
              lang: "promql",
              note: "Sum buckets by le first, then take the quantile; averaging pod p99s is meaningless."
            },
            {
              text: "Look at the Hikari pool while the load runs.",
              predict: {
                ask: "10 requests, pool of 5: what does pending show, and why?",
                answer: "Above 0, up to about 5. Requests hold connections while others wait, so latency grows before any SQL runs."
              },
              code: `hikaricp_connections_pending
hikaricp_connections_active`,
              lang: "promql",
              note: "Sustained pending means queueing. A bigger pool is not automatically the fix: Postgres gets more concurrent work."
            },
            {
              text: "Open a slow GET /orders trace from Tempo (TraceQL query below) and read the waterfall.",
              code: "{ resource.service.name = \"orders-app\" && duration > 100ms }",
              lang: "traceql",
              note: "One query span then a staircase of identical short ones: the signature of an N+1."
            },
            {
              text: "Confirm from the database which statement dominates.",
              code: `docker exec pg psql -U postgres -d shop -c \\
  "SELECT calls, round(mean_exec_time::numeric,3) AS mean_ms,
   round(total_exec_time::numeric,1) AS total_ms,
   left(query,60) AS q
   FROM pg_stat_statements
   ORDER BY total_exec_time DESC LIMIT 5;"`,
              lang: "bash",
              note: "order_items has a huge calls count and tiny mean time: a fast query called too often."
            },
            {
              text: "Fix it: add this method to <code>OrderRepository</code>, call it instead of findByUserId, restart, reset pg_stat_statements, rerun the load.",
              reveal: true,
              code: `@Query("select o from Order o join fetch o.items "
     + "where o.userId = :userId")
List<Order> findWithItemsByUserId(@Param("userId") Long userId);`,
              lang: "java",
              note: "Import Query from <code>org.springframework.data.jpa.repository</code>. For large collections prefer batch fetching or a projection."
            },
            {
              text: "Verify with the same signals you used to find the problem.",
              predict: {
                ask: "After the fix, what changes in p99, trace, pg_stat_statements and pending?",
                answer: "p99 drops, the trace has one query span, total calls fall, and pending drops as connections are held shorter."
              }
            }
          ],
          hints: [
            {
              label: "p99 looks flat or spans are missing",
              body: "On a fast laptop 201 small queries may still be quick: seed 500 orders. The before and after change matters. At 100% sampling the exporter queue can drop spans."
            },
            {
              label: "Pending stays at 0",
              body: "Use <code>xargs -P 20</code> and keep maximum-pool-size at 5. Pending appears only when concurrent requests exceed the pool."
            },
            {
              label: "Query not found in pg_stat_statements",
              body: "Create the extension in the database you connect to, start the server with shared_preload_libraries=pg_stat_statements, reset, rerun the load, query again."
            }
          ]
        }
      ],
      refs: [
        {
          type: "Prometheus docs",
          name: "Histograms and summaries",
          url: "https://prometheus.io/docs/practices/histograms/",
          desc: "Aggregate buckets, then compute quantiles; never average percentiles."
        },
        {
          type: "Docs",
          name: "Spring Boot: tracing",
          url: "https://docs.spring.io/spring-boot/reference/actuator/tracing.html",
          desc: "Micrometer Tracing, OpenTelemetry bridge and tracing properties."
        },
        {
          type: "GitHub",
          name: "grafana/docker-otel-lgtm",
          url: "https://github.com/grafana/docker-otel-lgtm",
          desc: "The all-in-one Loki, Grafana, Tempo, Prometheus image used here."
        },
        {
          type: "Grafana docs",
          name: "TraceQL",
          url: "https://grafana.com/docs/tempo/latest/traceql/",
          desc: "Find traces by span attributes, status and duration."
        }
      ],
      qa: [
        {
          q: "A p99 latency alert fires. How do you investigate?",
          a: "Break p99 down by endpoint and check RED and USE dashboards and deploy markers. Open a slow trace, compare span self times, then confirm with saturation signals and the trace's logs."
        },
        {
          q: "Why p99 instead of the average?",
          a: "The mean hides the tail: a few slow requests barely move it, yet under fan-out they slow whole user actions. Percentiles cost more and cannot be averaged; add buckets, then compute the quantile."
        },
        {
          q: "RED versus USE: when do you use each?",
          a: "RED (rate, errors, duration) describes a service by its requests, so alert on it. USE (utilization, saturation, errors) describes a resource, so use it to find causes."
        },
        {
          q: "What are SLI, SLO and error budget?",
          a: "The SLI is the measured ratio, the SLO the target (99.5% over 30 days), the budget the allowed remainder. While budget remains you ship; when it burns fast you fix reliability."
        },
        {
          q: "Head versus tail sampling: what is the trade-off?",
          a: "Head decides at request start: cheap but blind, it may drop the one failing trace. Tail decides after the trace ends and keeps errors and slow traces, but needs a buffering collector."
        },
        {
          q: "What is metric cardinality and why does it bite?",
          a: "Every distinct label combination is its own series held in memory. An unbounded label like user_id creates millions and can bring the backend down. Keep ids out of labels."
        },
        {
          q: "Why do traces break at a Kafka consumer?",
          a: "Context travels in headers: HTTP uses traceparent, messaging needs the same context in message headers. If a hop does not forward it, one request becomes two unrelated traces."
        },
        {
          q: "How do you avoid alert fatigue?",
          a: "Page only on symptoms that need a human now, tied to an SLO, such as error ratio or budget burn. Send everything else to a ticket or dashboard."
        },
        {
          q: "Why keep PII and secrets out of logs?",
          a: "Logs are copied widely and kept long, so personal data becomes a leak. Log ids, not values, and mask at the source."
        }
      ],
      checklist: [
        "Said which question metrics, traces and logs answer",
        "Wrote PromQL for error ratio and p99 per uri",
        "Explained why percentiles cannot be averaged",
        "Found one request in a metric, trace and log",
        "Traced an injected error to its log line",
        "Spotted an N+1 in a waterfall and fixed it"
      ]
    }
  ]
}
