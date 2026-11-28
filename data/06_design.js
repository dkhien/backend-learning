// ================================================================
// MODULE 6 — SYSTEM DESIGN
// ================================================================
export default {
  id: "design", title: "System Design", color: "#42348c",
  tagClass: "tag-design", icon: "📐",
  desc: "Caching, its failure modes, and CAP theorem. The vocabulary and mental models to reason about architecture decisions — the level expected of a Senior Software Engineer.",
  weeks: [

  {
    id: "design-w16", num: "Week 16", module: "design",
    title: "Caching & CAP Theorem",
    subtitle: "Make reads fast without lying to users, and name the trade-off when systems disagree",
    hours: 10, tagClasses: ["tag-design","tag-time"], tagLabels: ["System Design","~10 hours"],
    ddia: { chapter: "Chapters 5 and 9", note: "Chapter 5 (Replication) for replication lag and read-your-writes. Chapter 9 (Consistency and Consensus) for linearizability and CAP. Kafka, consumer groups and offsets have their own module in weeks 17-18." },
    objectives: [
      "Implement cache-aside with Redis in Spring Boot and verify hits and TTLs in redis-cli",
      "Make the app degrade gracefully when Redis is down instead of failing requests",
      "Reproduce a cache stampede, penetration and avalanche, and fix each with single-flight, negative caching and TTL jitter",
      "Choose between cache-aside, write-through and write-back for a given consistency and durability need",
      "Explain CAP and PACELC with banking CP and AP examples, and why read replicas can show stale data"
    ],
    story: "Black Friday, 12:00:00. The product-page cache entry was written with a 10-minute TTL at 11:50:00 and expires exactly now. In the next 300 ms, 2,000 requests find it missing, and every one of them runs the same expensive query. The database hits 100% CPU, queries slow to seconds, requests time out and are retried, so even more queries pile up. The cache never refills because every rebuild is slower than the retries arriving. Nothing was 'down' a minute ago; the cache was working perfectly until the moment it expired.",
    intuition: {
      analogy: "A cache is a sticky note on your monitor with the answer to a question you were asked ten times today. Looking at the note is instant; walking to the archive room (the database) is slow. The note is fast precisely because it is a copy, and a copy can be out of date.",
      breaks: "Real notes do not all fall off the monitor at the same minute, and one person walking to the archive does not tell the other 2,000 colleagues to wait. A cache can lose entries together and let everyone walk to the archive at once, which is exactly the failure this week is about."
    },
    viz: ["cache-stampede", "cap-partition"],
    terms: [
      { term: "cache-aside", def: "The application owns the logic: read the cache; on a miss, read the DB, then put the result in the cache. Writes go to the DB and invalidate (or update) the cache entry. Most common pattern; the cache stays a disposable copy.", analogy: "check the sticky note, else walk to the archive and write a new note" },
      { term: "write-through", def: "Every write goes through the cache, which synchronously writes to the DB. Reads right after a write are fresh, but each write pays both latencies and rarely-read data fills the cache." },
      { term: "write-back (write-behind)", def: "Writes land in the cache first and are flushed to the DB later, in batches. Very fast writes, but if the cache node dies before the flush, acknowledged writes are lost. Unsuitable for money." },
      { term: "TTL", def: "Time-to-live: how long an entry may be served before it must be reloaded. It bounds how stale a value can get, so pick it from the business cost of stale data, not from habit." },
      { term: "eviction", def: "When memory is full the cache drops entries by a policy such as LRU (least recently used) or LFU (least frequently used). A miss can therefore happen long before the TTL." },
      { term: "consistency vs latency", def: "A cache is a deliberate trade: you accept that a read may be a little stale in exchange for avoiding a slow DB call. You pay in staleness and in the hard problem of invalidation." },
      { term: "cache stampede", def: "A hot key expires and many concurrent requests all miss and all recompute the same value at once (also called thundering herd or dogpile). Fix: let one request rebuild while the others wait (single-flight / per-key lock), or refresh before expiry." },
      { term: "cache penetration", def: "Requests for keys that do not exist anywhere (typos, scanners, attackers). Nothing is ever cached, so every request reaches the DB. Fix: cache the 'not found' answer briefly (negative caching), or reject impossible keys early with a Bloom filter." },
      { term: "cache avalanche", def: "Many different keys expire in the same moment (same TTL written together, a cold start, or a cache restart) so the DB suddenly takes the full load. Fix: add random jitter to TTLs, stagger warm-up, keep the cache highly available." },
      { term: "CAP theorem", def: "When a network partition separates nodes, a replicated system must choose: refuse some requests to stay consistent (CP, here 'consistent' means linearizable) or answer from possibly stale data to stay available (AP). It says nothing about the case without a partition, and the 'pick two of three' slogan is misleading: partitions are not optional, so the real choice is C or A during one." },
      { term: "PACELC", def: "An extension: if there is a Partition choose Availability or Consistency; Else, in normal operation, choose Latency or Consistency. It captures the daily cost of replication that CAP ignores: strong consistency means waiting for other replicas." },
      { term: "SQL vs NoSQL (by access pattern)", def: "Choose by how you read and write, not by fashion. Relational: ad-hoc queries, joins, multi-row transactions (ledgers, accounts). Key-value or document stores: known lookups by key at huge scale, flexible shape. Wide-column: very high write volume by key and time. You pay in lost joins and transactions, or in operational weight." },
      { term: "read replica", def: "A copy of the primary that serves reads. Replication is usually asynchronous, so a replica can lag: a user may not see their own write (read-your-writes violated). Route sensitive reads to the primary, or only read from a replica that has caught up." },
      { term: "sharding (shard key)", def: "Splitting data across nodes by a shard key. Know the trade-offs: a skewed key creates hot spots (one shard overloaded), queries that span shards are slow and hard to make transactional, and re-sharding later is painful. Choose a key that matches your most frequent query and spreads load evenly." }
    ],
    ddiaFoundations: {
      chapter: "Chapter 5 (Replication) and Chapter 9 (Consistency and Consensus)",
      ideas: [
        "With asynchronous replication, a follower is allowed to be behind the leader. A user can write, then read from a lagging follower and see their old data: that is the read-your-writes problem. Reading your own recent writes from the leader is the usual fix.",
        "A second lag surprise is time moving backwards: two reads hit different followers and the second shows older data than the first (monotonic reads). Pinning a user to one replica avoids it.",
        "Linearizability means the system behaves as if there were a single copy of the data and every operation took effect at one instant. It is the strongest, most expensive consistency; every cache in front of a database is, by design, a place where you give it up.",
        "CAP, as formally proven, covers exactly this: a linearizable service cannot keep answering at every node during a network partition. It is a narrow statement about one kind of consistency and one kind of failure, so it is a useful vocabulary and a poor design method on its own.",
        "Most real systems are not 'CP' or 'AP' as a whole. They pick per operation: a ledger write waits for a quorum, a product list is served from a stale replica. Latency, not partitions, is the everyday reason for weaker consistency (the point of PACELC)."
      ],
      read: "Ch 5: 'Problems with Replication Lag'. Ch 9: 'Linearizability' and 'The Cost of Linearizability'. Skim Ch 6 'Partitioning of Key-Value Data' for hot spots."
    },
    setup: {
      desc: "Starts Redis and the lab database; the starter already has the Redis and cache dependencies and a 30 s TTL. No lab kit? Use the manual setup in Lab 1.",
      steps: [
        { text: "Start Redis and Postgres:", code: "./labs/lab.sh up db redis", lang: "bash" },
        { text: "Run the starter app:", code: "./labs/lab.sh app db,redis", lang: "bash" },
        { text: "Make redis-cli work without installing it (run in each terminal you use):", code: "redis-cli() { docker exec -i redis-lab redis-cli \"$@\"; }", lang: "bash" }
      ]
    },
    labs: [
      {
        num: 1, title: "Redis cache-aside — implement and break it",
        goal: "Implement caching correctly, then deliberately kill Redis and verify your service degrades gracefully rather than crashing.",
        setup: {
          desc: "With the lab kit, skip these steps: Redis, the dependencies and the configuration are already there. They are the fallback for your own app.",
          steps: [
            { code: "docker run --name redis-lab -p 6379:6379 -d redis:7-alpine", lang: "bash" },
            {
              text: "Add to pom.xml:",
              code:
`<dependency>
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
              code:
`spring:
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
            text: "Add @Cacheable to an account lookup method. Call it twice and verify the second call hits the cache.",
            reveal: true,
            code:
`@Service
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
            note: "Watch the logs — 'DB hit' should only appear on the first call. On the second call, the log line should not appear at all (served from cache)."
          },
          {
            text: "Inspect the cached entry directly in Redis.",
            code:
`redis-cli -h localhost -p 6379
KEYS *
TTL accounts::42`,
            lang: "bash",
            note: "You should see the cache entry with a TTL of 30 seconds."
          },
          {
            text: "Stop Redis and make a request. Does your app crash or degrade gracefully?",
            predict: {
              ask: "Redis is stopped and your service is still running. A request for a cached account arrives. With default Spring Cache settings, does the user get the account from the DB, an error, or stale data?",
              answer: "An error. The cache layer sits in front of your method and throws when it cannot reach Redis, so the method body never runs. A cache should be an optimisation, not a dependency: you must tell Spring to treat cache errors as misses."
            },
            code: "docker stop redis-lab",
            lang: "bash",
            note: "Default Spring Cache behaviour: if Redis is down, the cache method throws an exception and the request fails. You need to configure it to fall through to the DB instead."
          },
          {
            text: "Research: how do you configure Spring Cache to fall through to the underlying method when Redis is unavailable? What is the tradeoff of this approach?"
          },
          {
            text: "Determine appropriate TTLs: for account balance, for account metadata (name/branch), and for product catalogue. What is the cost of stale data in each case?"
          }
        ],
        hints: [
          { label: "Graceful Redis fallback", body: "Add a CacheErrorHandler bean that logs errors but does not rethrow them: @Override public void handleCacheGetError(RuntimeException e, Cache cache, Object key) { log.warn('Cache read error, falling through to DB: {}', e.getMessage()); }. Register it via @Configuration implementing CachingConfigurer. Now cache failures fall through to the real method silently." }
        ],
        solution: null
      },
      {
        num: 2, title: "Cache failure modes — stampede, penetration, avalanche",
        goal: "Reproduce each classic cache failure with parallel requests, measure it by counting real DB loads, then fix it and measure again.",
        setup: {
          desc: "Reuse Redis and the Spring project from lab 1. Add a deliberately slow 'DB' with a load counter, and a controller. This lab needs a 10 s TTL: restart the starter with SPRING_CACHE_REDIS_TIMETOLIVE=10s ./labs/lab.sh app db,redis (in your own app, set time-to-live to 10s in application.yml). After docker stop redis-lab, restart it with ./labs/lab.sh up redis.",
          steps: [
            {
              text: "Product record and service. The sleep stands in for an expensive query; the counter is how you measure DB pressure:",
              code:
`public record Product(long id, String name) implements Serializable {}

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
              code:
`@RestController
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
            { text: "Start with an empty cache and check the counter. All later measurements are the difference between two /stats readings.", code: "redis-cli FLUSHALL\ncurl -s localhost:8080/stats", lang: "bash" }
          ]
        },
        explore: [
          {
            text: "Stampede. Warm the hot key, wait until it expires, then fire 50 parallel requests for it. First predict the outcome.",
            predict: {
              ask: "The key product 1 has just expired and 50 requests arrive within a few milliseconds. Each DB load takes 300 ms. How many DB loads will /stats show afterwards: 1, about 50, or about 25?",
              answer: "About 50 (typically 40 to 50). Cache-aside has no coordination: every request checks the cache, sees a miss, and loads from the DB. None of them can see the value until the first load finishes 300 ms later, and almost all requests arrived before that. The ones that arrive after 300 ms are the only ones that hit the cache."
            },
            code:
`curl -s localhost:8080/products/1 > /dev/null
redis-cli TTL products::1
sleep 11
redis-cli EXISTS products::1
curl -s localhost:8080/stats
seq 1 50 | xargs -P 50 -I{} \
  curl -s -o /dev/null localhost:8080/products/1
curl -s localhost:8080/stats`,
            lang: "bash",
            note: "EXISTS must print 0 before the burst. The difference between the two /stats values is the stampede size. Compare it with the Stampede scenario in the simulation above."
          },
          {
            text: "Fix the stampede with single-flight: only one caller loads, the rest wait for its result. Spring does this for you with sync = true. Change the annotation, repeat step 1 exactly, and compare.",
            reveal: true,
            code:
`@Cacheable(value = "products", key = "#id", sync = true)
public Product get(long id) {`,
            lang: "java",
            note: "Expect 1 DB load instead of about 50, and the 50 callers each wait about 300 ms. Trade-off: waiting requests tie up threads, and the Spring lock lives inside one JVM. With 5 instances you get up to 5 loads; a lock shared by all instances needs Redis itself (SET lock:key value NX PX 5000) at the cost of lock expiry and failure handling."
          },
          {
            text: "Penetration. Request ids that do not exist, 50 sequential calls for the same id, and read the counter before and after.",
            predict: {
              ask: "Product -1 does not exist. The service throws a 404 for it. After 50 requests for it, how many DB loads will /stats show, and what is in Redis for products::-1?",
              answer: "50 DB loads and nothing in Redis. A thrown exception is not a cacheable result, so every request misses and goes to the DB. Harmless once; a scanner sending random ids, or a bug looping on a deleted id, turns your cache into a pass-through."
            },
            code:
`curl -s localhost:8080/stats
for i in $(seq 1 50); do
  curl -s -o /dev/null localhost:8080/products/-1
done
curl -s localhost:8080/stats
redis-cli EXISTS products::-1`,
            lang: "bash",
            note: "The cache cannot help with data that does not exist unless you cache the absence itself."
          },
          {
            text: "Fix with negative caching: return null for a missing product so 'not found' is cached too, and let the controller turn null into 404. Repeat the loop.",
            reveal: true,
            code:
`// in ProductService.get: replace the throw with
if (id < 1 || id > 1000) {
    return null;
}`,
            lang: "java",
            note: "Expect 1 load for 50 requests. Spring's Redis cache stores null by default, with the same TTL as real values. Trade-off: if product 5000 is created a minute later, readers may see 'not found' until the entry expires, so evict the key when you create the row, and prefer a shorter TTL for 'not found'. When the id space is huge and attackers pick ids, know the name of the next tool: a Bloom filter holding all valid ids rejects most impossible ids before the cache or DB, accepting rare false positives."
          },
          {
            text: "Avalanche. Warm 100 keys in parallel so they get the same TTL, wait for expiry, then request all 100 at once. Note the counter delta and how short the window is.",
            predict: {
              ask: "100 different keys were written within about 2 seconds with the same 10-second TTL. Will the single-flight lock from step 2 reduce the DB loads when all 100 are requested after expiry?",
              answer: "No. Single-flight merges duplicate loads of the same key; here 100 different keys each need their own load, so you get 100 loads in about one second. The problem is the synchronised expiry, which a per-key lock cannot see. The fix is to desynchronise: random TTL jitter."
            },
            code:
`redis-cli FLUSHALL
seq 1 100 | xargs -P 20 -I{} \
  curl -s -o /dev/null localhost:8080/products/{}
for i in 1 50 100; do redis-cli TTL products::$i; done
sleep 11
curl -s localhost:8080/stats
seq 1 100 | xargs -P 100 -I{} \
  curl -s -o /dev/null localhost:8080/products/{}
curl -s localhost:8080/stats`,
            lang: "bash",
            note: "The three TTLs are within a second or two of each other: that is the avalanche in the making. Watch the Avalanche scenario in the simulation with jitter off, then on."
          },
          {
            text: "Fix with TTL jitter: give every entry its own random TTL. Then repeat the warm-up and read the TTLs again.",
            reveal: true,
            code:
`@Bean
RedisCacheConfiguration cacheConfig() {
    return RedisCacheConfiguration.defaultCacheConfig()
        .entryTtl((key, value) -> Duration.ofSeconds(
            10 + ThreadLocalRandom.current().nextInt(10)));
}`,
            lang: "java",
            note: "Needs Spring Data Redis 3.2 or newer (the TTL function overload). This bean replaces the time-to-live in application.yml. Expect TTLs between 10 and 19 seconds, so expiry is spread over 10 seconds. Related defences: warm the cache gradually after a restart, and keep Redis highly available so a cache restart does not empty everything at once."
          }
        ],
        hints: [
          { label: "The xargs burst does not reproduce the stampede", body: "Make sure the key is really gone first: redis-cli EXISTS products::1 must print 0. Also check the DB sleep is 300 ms and that the requests start together: xargs -P 50 starts 50 curl processes, which on a slow laptop can take longer than 300 ms to spawn. Raise the sleep to 1000 ms if needed." },
          { label: "Why not just use a very long TTL?", body: "A longer TTL makes the stampede rarer, not impossible, and makes stale data last longer. It also does nothing for penetration, and eviction or a cache restart still empties entries at any time. TTL controls staleness; the three defences control what happens when entries are missing." },
          { label: "Refresh before expiry (know the name)", body: "Another stampede defence: keep serving the old value while one background task refreshes it shortly before or after it expires (refresh-ahead, stale-while-revalidate). Users never wait for a rebuild. You pay in complexity and in serving slightly older data." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "DDIA", name: "Chapter 5 — Replication", url: null, desc: "Replication lag, read-your-writes and monotonic reads: why replicas and caches show old data." },
      { type: "DDIA", name: "Chapter 9 — Consistency and Consensus", url: null, desc: "Linearizability, the cost of it, and the narrow meaning of CAP." },
      { type: "Spring docs", name: "Cache abstraction", url: "https://docs.spring.io/spring-framework/reference/integration/cache.html", desc: "@Cacheable, sync, unless, @CacheEvict and the CacheErrorHandler hook." },
      { type: "Spring docs", name: "Spring Data Redis: Redis Cache", url: "https://docs.spring.io/spring-data/redis/reference/redis/redis-cache.html", desc: "RedisCacheConfiguration, TTL, null values and key prefixes." },
      { type: "Article", name: "Kleppmann: Please stop calling databases CP or AP", url: "https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html", desc: "Why CAP labels are too coarse to describe real systems." }
    ],
    qa: [
      { q: "Cache-aside, write-through and write-back: when would you choose each?", a: "Cache-aside is the default: the app reads the cache, falls back to the DB and invalidates on write; the cache is disposable, but a race between a read and a write can leave a stale entry until TTL. Write-through keeps cache and DB aligned on every write at the cost of write latency, good when reads right after writes must be fresh. Write-back gives the fastest writes but can lose acknowledged data if the cache dies before flushing, so not for money." },
      { q: "What is a cache stampede and how do you stop it?", a: "A hot key expires and many concurrent requests all miss and rebuild the same value, overloading the DB. Single-flight (per-key lock, Spring sync = true) lets one request rebuild while the rest wait. Alternatives are refreshing before expiry or serving stale while revalidating. Trade-off: waiters hold threads, and an in-process lock is per instance, not cluster-wide." },
      { q: "Explain cache penetration vs avalanche.", a: "Penetration is requests for keys that do not exist, so nothing is ever cached and the DB sees all of them; fix with negative caching and, for huge id spaces, a Bloom filter. Avalanche is many different keys expiring together (same TTL, cold start, cache restart); fix with TTL jitter and staggered warm-up. A per-key lock helps stampede but not avalanche." },
      { q: "Why is cache invalidation hard?", a: "The cache is a copy and the DB changes behind it. Deleting on write can race with a concurrent reader that loads the old value and writes it back after the delete. Multiple writers, multiple services and derived entries multiply the problem. TTL is the safety net: it bounds the staleness even when an invalidation is lost." },
      { q: "How do you keep the cache consistent with the DB?", a: "You usually do not make it strictly consistent; you bound inconsistency. Write to the DB then evict (not update) the key, keep a TTL as a backstop, and for data that must be exact (balances) read from the DB or skip caching. Stronger options such as write-through or change-data-capture driven invalidation cost more complexity." },
      { q: "CAP vs PACELC: what does each add, with banking examples?", a: "CAP: during a partition choose consistency (reject or block) or availability (answer maybe stale). A ledger or balance check is CP: better to refuse than to double-spend. A product catalogue or recommendation list is AP: stale is fine. PACELC adds the normal case: without a partition you still trade latency for consistency, because waiting for replicas to confirm a write is slower. Most systems choose per operation, not per system." },
      { q: "A user updates their profile and the next page shows the old data. The app reads from a replica. What happened and what are the options?", a: "Asynchronous replication lag: the write went to the primary but the read hit a replica that had not caught up (read-your-writes violation). Options: read from the primary for a short time after that user's write, or for their own data; route by a replication position or timestamp; or accept it where staleness is harmless. Synchronous replication removes the lag but adds write latency and availability risk." },
      { q: "How do you pick SQL vs NoSQL?", a: "By access pattern. Need ad-hoc queries, joins and multi-row ACID transactions (accounts, ledgers): relational. Known key lookups at huge scale with flexible shape: key-value or document store. Very high write volume ordered by key and time: wide-column. Each NoSQL choice gives up joins or transactions, so the question is which queries you need to run in two years, not which database is newer." },
      { q: "What are the risks of sharding and how do you choose a shard key?", a: "Hot spots when the key is skewed (one tenant or the latest timestamp gets most traffic), cross-shard queries and transactions that are slow or impossible, and expensive re-sharding. Choose a key that appears in most queries and spreads load evenly; hashing spreads load but loses range scans, range partitioning keeps scans but risks hot spots." },
      { q: "Your app crashes when Redis is down. What went wrong and how do you fix it?", a: "The cache was made a hard dependency: errors thrown by the cache layer fail the request. Register a CacheErrorHandler that logs and does not rethrow so reads fall through to the DB, and set short connection and command timeouts so a dead Redis fails fast. Trade-off: the DB must be able to survive the full load, so pair this with rate limiting or load shedding." }
    ],
    checklist: [
      "Implemented cache-aside with Redis and verified cache hits via logs and redis-cli",
      "Stopped Redis and confirmed the app falls back to the DB without crashing",
      "Reproduced a stampede and cut it to one DB load with single-flight",
      "Reproduced penetration and fixed it with negative caching, and can name the Bloom filter option",
      "Reproduced avalanche, saw that a per-key lock does not help, and fixed it with TTL jitter",
      "Can explain CAP, PACELC and read replica lag with a banking CP and an AP example, and the trade-offs of SQL vs NoSQL and sharding"
    ]
  }

  ] // end design.weeks
}
