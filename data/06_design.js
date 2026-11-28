export default {
  id: "design",
  title: "System Design",
  color: "#42348c",
  tagClass: "tag-design",
  icon: "📐",
  desc: "Caching, its failure modes, and CAP theorem. The vocabulary and mental models to reason about architecture decisions — the level expected of a Senior Software Engineer.",
  weeks: [
    {
      id: "design-w16",
      num: "Week 16",
      module: "design",
      title: "Caching & CAP Theorem",
      subtitle: "Fast reads without lying, and naming the trade-off",
      hours: 10,
      tagClasses: ["tag-design", "tag-time"],
      tagLabels: ["System Design", "~10 hours"],
      ddia: {
        chapter: "Chapters 5 and 9",
        note: "Chapters 5 and 9 cover replication lag, linearizability and CAP."
      },
      objectives: [
        "Implement cache-aside with Redis in Spring Boot",
        "Keep the app alive when Redis is down",
        "Reproduce and fix stampede, penetration and avalanche",
        "Explain CAP and PACELC with banking examples"
      ],
      story: "Black Friday, 12:00: a hot cache key expires. 2,000 requests miss at once and run the same query. The database melts. Try it in the simulation below.",
      intuition: {
        analogy: "A cache is a sticky note with an answer you were asked ten times today. Fast because it is a copy; a copy can be stale.",
        breaks: "Real notes don't all fall off together, and 2,000 colleagues don't all walk to the archive at once. Caches do."
      },
      viz: ["cache-stampede", "cap-partition"],
      terms: [
        {
          term: "cache-aside",
          def: "Read cache; on a miss read the DB and fill the cache. Writes go to the DB and evict."
        },
        {
          term: "write-through",
          def: "Writes go through the cache to the DB synchronously. Fresh reads, slower writes."
        },
        {
          term: "write-back",
          def: "Writes hit the cache first, flushed to the DB later. Fast, but can lose data. Not for money."
        },
        {
          term: "TTL",
          def: "How long an entry may be served. It bounds staleness; pick it from the cost of stale data."
        },
        {
          term: "cache stampede",
          def: "A hot key expires and many requests rebuild it at once. Fix: one rebuilds, others wait."
        },
        {
          term: "cache penetration",
          def: "Requests for keys that don't exist bypass the cache. Fix: cache 'not found' briefly."
        },
        {
          term: "cache avalanche",
          def: "Many keys expire together and hit the DB at once. Fix: random TTL jitter."
        },
        {
          term: "CAP theorem",
          def: "During a network partition, choose consistency (refuse requests) or availability (maybe stale answers)."
        }
      ],
      ddiaFoundations: {
        chapter: "Chapter 5 (Replication) and Chapter 9 (Consistency and Consensus)",
        ideas: [
          "Followers lag, so users can miss their own writes. Read recent writes from the leader.",
          "Linearizability is the strongest, costliest consistency. A cache gives it up by design.",
          "Systems choose consistency per operation. Latency, not partitions, is the everyday reason."
        ],
        read: "Ch 5 replication lag; Ch 9 linearizability"
      },
      setup: {
        desc: "Starts Redis and Postgres; the starter has a 30 s TTL.",
        steps: [
          {
            text: "Start Redis and Postgres:",
            code: "./labs/lab.sh up db redis",
            lang: "bash"
          },
          {
            text: "Run the starter app:",
            code: "./labs/lab.sh app db,redis",
            lang: "bash"
          },
          {
            text: "Make redis-cli work without installing it (run in each terminal you use):",
            code: "redis-cli() { docker exec -i redis-lab redis-cli \"$@\"; }",
            lang: "bash"
          }
        ]
      },
      labs: [
        {
          num: 1,
          title: "Redis cache-aside",
          goal: "Implement caching, then kill Redis and keep the service alive.",
          setup: {
            desc: "With the lab kit, skip these steps. They are the fallback.",
            steps: [
              {
                code: "docker run --name redis-lab -p 6379:6379 -d redis:7-alpine",
                lang: "bash"
              },
              {
                text: "Add to pom.xml:",
                code: `<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-redis</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-cache</artifactId>
</dependency>`,
                lang: "yaml"
              },
              {
                text: "application.yml:",
                code: `spring:
  cache:
    type: redis
    redis:
      time-to-live: 30s
  data:
    redis:
      host: localhost
      port: 6379
      timeout: 2000ms`,
                lang: "yaml"
              }
            ]
          },
          explore: [
            {
              text: "Add @Cacheable to an account lookup. Call it twice. Does the second call hit the cache?",
              reveal: true,
              code: `@Service
public class AccountService {

    @Cacheable(value = "accounts", key = "#accountId")
    public Account getAccount(Long accountId) {
        log.info("DB hit for account {}", accountId);
        return accountRepo.findById(accountId).orElseThrow();
    }

    @CacheEvict(value = "accounts", key = "#account.id")
    public Account updateBalance(Account account) {
        return accountRepo.save(account);
    }
}`,
              lang: "java",
              note: "'DB hit' should log only on the first call."
            },
            {
              text: "Inspect the cached entry directly in Redis.",
              code: `redis-cli -h localhost -p 6379
KEYS *
TTL accounts::42`,
              lang: "bash",
              note: "The entry has a 30 second TTL."
            },
            {
              text: "Stop Redis and make a request. Does the app crash or degrade?",
              predict: {
                ask: "Redis is down. A cached account is requested. DB result, error, or stale data?",
                answer: "An error. The cache layer throws before your method runs. Make Spring treat cache errors as misses."
              },
              code: "docker stop redis-lab",
              lang: "bash",
              note: "A cache should be an optimisation, not a dependency."
            },
            {
              text: "Find how to make Spring Cache fall through to the method when Redis is down. What is the trade-off?"
            },
            {
              text: "Choose TTLs for balance, account metadata and product catalogue. What does stale data cost each?"
            }
          ],
          hints: [
            {
              label: "Graceful Redis fallback",
              body: "Add a CacheErrorHandler bean that logs but does not rethrow: @Override public void handleCacheGetError(RuntimeException e, Cache cache, Object key) { log.warn('Cache read error, falling through to DB: {}', e.getMessage()); }. Register it via CachingConfigurer."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Stampede, penetration, avalanche",
          goal: "Reproduce each failure, count real DB loads, fix it, measure again.",
          setup: {
            desc: "Reuse Redis and the project. Needs a 10 s TTL: restart the starter as shown.",
            steps: [
              {
                text: "Product record and service. The sleep fakes a costly query; the counter measures DB load:",
                code: `public record Product(long id, String name) implements Serializable {}

@Service
public class ProductService {
    private final AtomicInteger dbLoads = new AtomicInteger();

    @Cacheable(value = "products", key = "#id")
    public Product get(long id) {
        dbLoads.incrementAndGet();
        pause(300);
        if (id < 1 || id > 1000) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return new Product(id, "item-" + id);
    }

    public int dbLoads() { return dbLoads.get(); }

    private void pause(long ms) {
        try { Thread.sleep(ms); }
        catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}`,
                lang: "java"
              },
              {
                text: "Controller:",
                code: `@RestController
public class ProductController {
    private final ProductService service;

    public ProductController(ProductService service) {
        this.service = service;
    }

    @GetMapping("/products/{id}")
    public ResponseEntity<Product> get(@PathVariable long id) {
        Product p = service.get(id);
        return p == null ? ResponseEntity.notFound().build()
                         : ResponseEntity.ok(p);
    }

    @GetMapping("/stats")
    public int stats() { return service.dbLoads(); }
}`,
                lang: "java"
              },
              {
                text: "Start with an empty cache. Each measurement is the difference between two /stats readings.",
                code: `redis-cli FLUSHALL
curl -s localhost:8080/stats`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Stampede. Warm the key, wait for expiry, fire 50 parallel requests. Predict first.",
              predict: {
                ask: "Product 1 just expired; 50 requests arrive together. DB loads afterwards: 1, ~50, or ~25?",
                answer: "About 50. Cache-aside has no coordination; nobody sees the value until the first 300 ms load ends."
              },
              code: `curl -s localhost:8080/products/1 > /dev/null
redis-cli TTL products::1
sleep 11
redis-cli EXISTS products::1
curl -s localhost:8080/stats
seq 1 50 | xargs -P 50 -I{}   curl -s -o /dev/null localhost:8080/products/1
curl -s localhost:8080/stats`,
              lang: "bash",
              note: "EXISTS must print 0 before the burst. The /stats delta is the stampede size."
            },
            {
              text: "Fix with single-flight: set sync = true, repeat step 1, compare.",
              reveal: true,
              code: `@Cacheable(value = "products", key = "#id", sync = true)
public Product get(long id) {`,
              lang: "java",
              note: "Expect 1 load. The lock is per JVM; a cluster-wide lock needs Redis SET NX PX."
            },
            {
              text: "Penetration. Request a missing id 50 times and compare the counter.",
              predict: {
                ask: "Product -1 doesn't exist and throws 404. After 50 requests, DB loads and Redis content?",
                answer: "50 loads, nothing in Redis. A thrown exception is not cacheable."
              },
              code: `curl -s localhost:8080/stats
for i in $(seq 1 50); do
  curl -s -o /dev/null localhost:8080/products/-1
done
curl -s localhost:8080/stats
redis-cli EXISTS products::-1`,
              lang: "bash",
              note: "Caches can't help with data that doesn't exist, unless you cache the absence."
            },
            {
              text: "Fix with negative caching: return null for a missing product. Repeat the loop.",
              reveal: true,
              code: `// in ProductService.get: replace the throw with
if (id < 1 || id > 1000) {
    return null;
}`,
              lang: "java",
              note: "Expect 1 load. Evict the key when you create the row. For huge id spaces, add a Bloom filter."
            },
            {
              text: "Avalanche. Warm 100 keys together, wait for expiry, request all 100. Note the counter delta.",
              predict: {
                ask: "100 keys share one 10 s TTL. Does the single-flight lock reduce loads after expiry?",
                answer: "No. It merges duplicate loads of one key; 100 keys still load 100 times. Desynchronise the TTLs."
              },
              code: `redis-cli FLUSHALL
seq 1 100 | xargs -P 20 -I{}   curl -s -o /dev/null localhost:8080/products/{}
for i in 1 50 100; do redis-cli TTL products::$i; done
sleep 11
curl -s localhost:8080/stats
seq 1 100 | xargs -P 100 -I{}   curl -s -o /dev/null localhost:8080/products/{}
curl -s localhost:8080/stats`,
              lang: "bash",
              note: "Watch the Avalanche scenario with jitter off, then on."
            },
            {
              text: "Fix with TTL jitter: give each entry a random TTL. Re-warm and read the TTLs.",
              reveal: true,
              code: `@Bean
RedisCacheConfiguration cacheConfig() {
    return RedisCacheConfiguration.defaultCacheConfig()
        .entryTtl((key, value) -> Duration.ofSeconds(
            10 + ThreadLocalRandom.current().nextInt(10)));
}`,
              lang: "java",
              note: "Needs Spring Data Redis 3.2+. Expiry now spreads over 10 seconds."
            }
          ],
          hints: [
            {
              label: "The burst doesn't reproduce the stampede",
              body: "Check redis-cli EXISTS products::1 prints 0 and the DB sleep is 300 ms. A slow laptop may need 1000 ms, because xargs -P 50 takes time to spawn."
            },
            {
              label: "Why not a very long TTL?",
              body: "It makes stampedes rarer, not impossible, and stale data lasts longer. It does nothing for penetration or restarts."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "DDIA",
          name: "Chapter 5 — Replication",
          url: null,
          desc: "Replication lag and read-your-writes."
        },
        {
          type: "DDIA",
          name: "Chapter 9 — Consistency and Consensus",
          url: null,
          desc: "Linearizability and the narrow meaning of CAP."
        },
        {
          type: "Spring docs",
          name: "Cache abstraction",
          url: "https://docs.spring.io/spring-framework/reference/integration/cache.html",
          desc: "@Cacheable, sync, CacheErrorHandler."
        },
        {
          type: "Article",
          name: "Kleppmann: Please stop calling databases CP or AP",
          url: "https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html",
          desc: "Why CAP labels are too coarse."
        }
      ],
      qa: [
        {
          q: "Cache-aside, write-through and write-back: when would you choose each?",
          a: "Cache-aside is the default: the cache is disposable, but races can leave stale entries until TTL. Write-through keeps both aligned but slows writes. Write-back is fastest but can lose acknowledged data."
        },
        {
          q: "What is a cache stampede and how do you stop it?",
          a: "A hot key expires and many requests rebuild it at once. Single-flight lets one rebuild while others wait. Cost: waiting threads, and an in-process lock is per instance."
        },
        {
          q: "Explain cache penetration vs avalanche.",
          a: "Penetration is requests for missing keys; fix with negative caching or a Bloom filter. Avalanche is many keys expiring together; fix with TTL jitter. A per-key lock does not stop avalanche."
        },
        {
          q: "CAP vs PACELC: what does each add, with banking examples?",
          a: "CAP: in a partition choose consistency (a ledger refuses) or availability (a catalogue serves stale). PACELC adds the normal case: replica confirmation costs latency. Choose per operation."
        },
        {
          q: "A user updates their profile but sees old data. Why?",
          a: "Replication lag: the read hit a replica that had not caught up. Read your own writes from the primary, or route by replication position. Synchronous replication fixes it but adds write latency."
        },
        {
          q: "Your app crashes when Redis is down. What went wrong and how do you fix it?",
          a: "The cache became a hard dependency. Register a CacheErrorHandler that logs and does not rethrow, and set short Redis timeouts. The DB must survive the full load."
        }
      ],
      checklist: [
        "Implemented cache-aside and verified hits",
        "Confirmed fallback to the DB when Redis is down",
        "Cut a stampede to one DB load",
        "Fixed penetration with negative caching",
        "Fixed avalanche with TTL jitter",
        "Explained CAP, PACELC and replica lag"
      ]
    }
  ]
}
