// Static Interview Prep content. Q&A lives in each week's `qa` and is aggregated by the renderer.
export default {
  framework: {
    title: "Answer framework",
    intro: "Every answer, 2 minutes max, in this order. Say it out loud — reading silently hides the gaps.",
    steps: [
      { label: "1. Define", text: "One sentence: what it is, in plain words." },
      { label: "2. When", text: "The problem it solves, and when you would not use it." },
      { label: "3. Trade-off", text: "What you pay: complexity, latency, consistency, cost. Never say \"X is better\"." },
      { label: "4. Example", text: "A real case: problem, choice, result." }
    ],
    example: "Q: Why a unique constraint for idempotency? Define: DB refuses duplicate keys. When: concurrent retries. Trade-off: stored keys, cleanup. Example: two payments, one INSERT wins."
  },
  story: {
    title: "Your stories",
    intro: "Prepare 4–5 real stories that can answer many questions. Fill these in for yourself.",
    fields: [
      { label: "Problem", hint: "What was broken or risky? Numbers if you have them." },
      { label: "Options", hint: "What did you consider and why not the others?" },
      { label: "Choice", hint: "What you did, and the trade-off you accepted." },
      { label: "Result", hint: "Measured outcome, and what you would change now." }
    ]
  },
  scenarios: [
    { title: "A client retried a payment and it was processed twice", prompt: "Find the cause and make sure it cannot happen again.",
      hints: ["Retries are normal: timeouts, at-least-once delivery.", "Idempotency key plus unique constraint; same key, different payload is an error.", "What if it crashes after the side effect, before saving?", "Reconcile what cannot be atomic, like external calls."] },
    { title: "Error rate on one service suddenly jumps", prompt: "Walk from alert to root cause.",
      hints: ["Alert on symptoms (error rate, latency SLO), not causes.", "RED dashboard, then endpoint, then trace, then slowest span.", "Use trace_id to read that request's logs.", "Check recent deploys and saturation: pool, GC, threads."] },
    { title: "Consumer lag keeps growing", prompt: "What do you check and what can you change?",
      hints: ["Slow, stuck, or rebalancing repeatedly?", "Processing time versus max.poll.interval.ms; poison message blocking a partition.", "Consumers cannot exceed partitions; skewed keys make hot partitions.", "Fix the slow dependency before adding consumers."] },
    { title: "Events for one account arrive out of order", prompt: "Why, and how do you guarantee order?",
      hints: ["Order holds only within a partition.", "Key by entity id; a null key spreads events.", "More partitions change hash(key) % N and break order.", "Retry topics also break order."] },
    { title: "The database says committed, but the event never reached Kafka", prompt: "What went wrong, and what is the fix?",
      hints: ["Dual write: two systems, no shared transaction.", "Outbox: write the event in the same transaction; relay or CDC publishes.", "Consumers must be idempotent: delivery is at-least-once."] },
    { title: "A downstream partner is slow and takes the whole service down", prompt: "How do you contain it?",
      hints: ["Timeouts everywhere; a missing timeout is the root cause.", "Circuit breaker and bulkhead per dependency; retry with backoff and jitter.", "Fall back or fail fast; protect thread and connection pools."] },
    { title: "Two users update the same balance at the same time", prompt: "How do you prevent a lost update?",
      hints: ["Atomic conditional UPDATE, SELECT ... FOR UPDATE, version column, or serializable with retry.", "Know each trade-off: blocking, retrying, contention."] }
  ],
  designChecklist: [
    { label: "Clarify first", items: ["Who are the users, and what is the core flow?", "Read/write ratio, latency and availability targets.", "What must never be wrong?"] },
    { label: "Estimate", items: ["Average and peak QPS, payload size.", "Storage per day and year, retention.", "Bandwidth and cache hit-rate assumptions."] },
    { label: "Design", items: ["API and data model first, then components.", "Where is state? How does it scale?", "Sync versus async; what happens on retry?"] },
    { label: "Trade-offs & failure", items: ["Name two alternatives and why you rejected them.", "Failure modes: dependency, node, partition.", "How do you observe and roll it out safely?"] }
  ],
  redFlags: [
    "Calling a technology \"better\" without naming the trade-off.",
    "Retry without idempotency.",
    "Treating exactly-once as magic, not at-least-once plus idempotency.",
    "Dual write to DB and broker with no Outbox.",
    "Quoting average latency instead of percentiles.",
    "Adding indexes without mentioning write cost.",
    "Scaling with more consumers than partitions.",
    "No timeout on a remote call."
  ]
}
