// Static Interview Prep content. Q&A lives in each week's `qa` and is aggregated by the renderer.
export default {
  framework: {
    title: "Answer framework",
    intro: "Every answer, 2 minutes max, in this order. Say it out loud — reading silently hides the gaps.",
    steps: [
      { label: "1. Define", text: "One sentence: what it is, in plain words." },
      { label: "2. When", text: "The problem it solves and when you would reach for it (and when not)." },
      { label: "3. Trade-off", text: "What you pay: complexity, latency, consistency, cost. Never say \"X is better than Y\"." },
      { label: "4. Example", text: "A real case: problem → choice → result." }
    ],
    example: "Q: Why use a unique constraint for idempotency? → Define: a DB-enforced rule that two rows cannot share a key. When: concurrent duplicate requests must not both succeed. Trade-off: needs a stored key + cleanup job, and the DB becomes the arbiter. Example: two retries of the same payment arrive together; only one INSERT wins."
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
    { title: "A client retried a payment and it was processed twice", prompt: "How do you find the cause and make sure it cannot happen again?",
      hints: ["Retry is normal behaviour: timeouts, at-least-once delivery.", "Idempotency key + atomic claim (unique constraint); same key + different payload is an error.", "What if the process crashes after the side effect but before saving the result?", "Reconcile what cannot be made atomic (external calls)."] },
    { title: "Error rate on one service suddenly jumps", prompt: "Walk through your investigation from alert to root cause.",
      hints: ["Alert on symptom (error rate / latency SLO), not on cause.", "RED dashboard → which endpoint → exemplar/trace → slowest or failing span.", "Use trace_id to read the exact request's logs.", "Check recent deploys and saturation (pool, GC, threads)."] },
    { title: "Consumer lag keeps growing", prompt: "What do you check and what can you change?",
      hints: ["Is the consumer slow, stuck, or rebalancing repeatedly?", "Processing time vs max.poll.interval.ms; poison message blocking a partition.", "Consumers cannot exceed partitions; hot partition from a skewed key.", "Scale consumers only up to partition count; fix the slow dependency first."] },
    { title: "Events for one account arrive out of order", prompt: "Why, and how do you guarantee order?",
      hints: ["Order is only guaranteed within a partition.", "Key by entity id; null key spreads events.", "Increasing partitions changes hash(key) % N and breaks order for existing keys.", "Retry topics also break order."] },
    { title: "The database says committed, but the event never reached Kafka", prompt: "What went wrong and what is the fix?",
      hints: ["Dual write: two systems, no shared transaction.", "Outbox: write event in the same local transaction, relay/CDC publishes it.", "Consumers must be idempotent because delivery is at-least-once."] },
    { title: "A downstream partner is slow and takes the whole service down", prompt: "How do you contain it?",
      hints: ["Timeouts everywhere; a missing timeout is the root cause.", "Circuit breaker + bulkhead per dependency, retry with backoff and jitter.", "Fallback or fail fast; protect the thread/connection pool."] },
    { title: "Two users update the same balance at the same time", prompt: "How do you prevent a lost update?",
      hints: ["Atomic UPDATE with condition; SELECT ... FOR UPDATE; version column; serializable with retry.", "Know the trade-off of each: blocking vs retrying vs contention."] }
  ],
  designChecklist: [
    { label: "Clarify first", items: ["Who are the users and what is the core flow?", "Read/write ratio, latency target, availability target.", "Consistency needs: what must never be wrong?"] },
    { label: "Estimate", items: ["QPS (average and peak), payload size.", "Storage per day/year and retention.", "Bandwidth and cache hit-rate assumptions."] },
    { label: "Design", items: ["API and data model first, then components.", "Where is state? How does it scale (shard key, replicas)?", "Sync vs async boundaries; what happens on retry or duplicate?"] },
    { label: "Trade-offs & failure", items: ["Name at least two alternatives and why you did not pick them.", "Failure modes: dependency down, node down, partition.", "How will you observe it (SLI/SLO, traces) and roll it out safely?"] }
  ],
  redFlags: [
    "Saying a technology is simply \"better\" without naming the trade-off.",
    "Retry without idempotency.",
    "Treating exactly-once as magic instead of at-least-once + idempotent processing.",
    "Dual write to DB and a broker with no Outbox.",
    "Using averages instead of percentiles for latency.",
    "Adding indexes without mentioning write cost.",
    "More consumers than partitions as a scaling plan.",
    "No timeout on a remote call."
  ]
}
