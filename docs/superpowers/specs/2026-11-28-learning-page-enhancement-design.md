# Learning page enhancement — design

Date: 2026-11-28 · Status: approved by user in conversation (not yet committed)

## Goal
Turn the page from "lab collection" into an intuition-first learning tool, add the missing
distributed-systems / Kafka / reliability / observability knowledge, add interview prep,
and make everything bilingual (EN source + VI overlay) with a language switch.

Principles
- Intuition before terminology. One new term at a time, introduced only after the learner has seen the thing.
- General backend knowledge. No product-specific context (no Temporal, Dynatrace, idempotency libraries, partner specifics).
- No rabbit holes: each topic has "need to know the name" (1–2 lines) vs "must be able to do" (lab).
- DDIA is the foundation source: distil the 3–5 ideas that serve the concept being learned in our own words, then point to the exact section. Chapter numbers follow DDIA 1st edition (what the page already uses).

## 1. Week template ("ladder")
Every week renders in this order (each block optional except Lab and Recall):
1. **Problem** (`story`) — 3–4 lines: what breaks without this concept.
2. **Intuition** (`intuition`) — everyday analogy + where the analogy stops being true.
3. **Try it** — interactive simulation (VIZ) in the browser.
4. **Naming** (`terms`) — precise terms, introduced here; hover tooltips on first use; DDIA-derived foundations ("Foundations from DDIA").
5. **Lab** — steps may be `predict` steps: Predict → Run → Explain (answer revealed after the learner commits).
6. **Go deeper** — DDIA reading + refs (moved after labs).
7. **Recall** (`qa`) — 3–6 questions with short answers; plus existing checklist.

## 2. Renderer additions (renderer.js, styles.css)
- Blocks: `story`, `intuition`, `terms`, `ddiaFoundations`, `qa`; lab step type `predict` (`{predict, reveal...}`).
- Interview Prep page: a generated page aggregating all `qa` from all weeks (+ static sections below). Flashcard mode: shuffle, self-grade know/unsure/forgot, Leitner 3 boxes stored in localStorage key `pe-cards`.
- Sidebar entry "Interview Prep"; existing localStorage keys `pe-v3`, `pe-theme` untouched.

Interview Prep static sections: answer framework (definition → when → trade-off → real example, ≤2 min); problem→choice→result story template (blank, learner fills); 6–8 cross-topic scenarios with answer hints (e.g. client retries a payment twice; error rate spikes; consumer lag grows; messages out of order); system-design checklist (clarify, estimate QPS/storage, trade-offs); common red flags collected from weeks.

## 3. i18n
- Source language EN stays in `data/*.js`. Vietnamese overlay in `data/vi/<same filename>`: same shape, translated strings only; code/lang/url inherited from EN.
- Merge at runtime by week `id` and array index; missing VI → fall back to EN and show small "EN" badge.
- `build.js` validates overlay: warn on array-length mismatch or unknown ids; embeds both.
- UI chrome strings via a table `I18N = {en:{}, vi:{}}`; helper `t(key)`.
- Switch next to theme toggle in sidebar; key `pe-lang`; re-render on change (checklist state is id-based, preserved).
- Technical terms stay in English in VI text (partition, offset, rebalance...). Shared glossary file `data/vi/_glossary.md` for consistent wording.
- VIZ and DIAGRAMS strings go through `t()`; new VIZ written that way from the start, old ones converted.

## 4. File layout change (to allow parallel work)
- `interactive_visuals.js` is split: shared helpers stay; new visuals go in `viz/<name>.js` (e.g. `viz/kafka.js`, `viz/reliability.js`, `viz/observability.js`, `viz/db.js`); `build.js` concatenates `interactive_visuals.js` + `viz/*.js` sorted. Registration of VIZ per week moves to week data (`viz: ["kafka-sandbox"]`) instead of the hard-coded `vizMap` in `renderer.js`.
- `build.js` also: add `data/vi` handling; update meta text ("16 weeks", banking wording) to match new count.

## 5. New content
Week order (existing numbering kept, new weeks appended in logical order):
```
design-w16  Caching & CAP (Kafka lab moved out; add stampede/penetration/avalanche, write-through/back, PACELC)
kafka-w17   Kafka: from log to cluster
kafka-w18   Kafka: reliability in practice
design-w19  Reliability: Retries, Idempotency, Outbox & Saga
obs-w20     Observability
```
New module file `data/07_kafka.js`, with `06_design.js` holding w16 and w19, `08_obs.js` for w20 (prefix order sets sidebar; adjust so Kafka module appears before w19 content — module ordering vs week numbering to be resolved in the plan: either move w19 into a module placed after kafka or renumber module files).

### 5.1 Kafka module (2 weeks)
One growing simulation (`viz/kafka.js`), each step adds one layer and one term, with a recall question after each:
1 Problem: sync call fails when B is down → need a buffer. 2 Log: topic, message, offset; replay vs queue. 3 Partition: parallelism, order only within a lane. 4 Key: hash → partition; null key breaks order. 5 Consumer, consumer group: 5 consumers/3 partitions, two groups independent, rebalance pause. 6 Broker, cluster. 7 Replica, leader, ISR, high watermark; kill leader with acks=1 vs all. 8 Commit offset, at-least-once, crash before/after commit. 9 Retry, DLQ, poison message.

**Linking visual (capstone, same canvas):**
- *Journey of one message* mode: send → partitioner → leader append (segment/offset) → follower fetch → HW advance → ack → consumer fetch → process → commit; each station highlights its concept. Fault toggles: kill broker/consumer, `acks`, `min.insync.replicas`, crash before/after commit; outcome (lost/duplicated/ordered) and the responsible concept shown.
- *Concept map* mode: nodes = concepts, labelled edges (topic *has many* partitions; key *decides* partition; group *splits* partitions among consumers; ISR *determines* HW); click → highlight + jump to the step that teaches it.
- *Diagnose* mode: pick a symptom (out of order, lag growing, loss on broker death, constant rebalance) → relevant concepts highlighted in checking order.

Labs (real docker + Spring Kafka, after the simulation): w17 log/offset/replay; key→partition and group assignment; partition-increase ordering break. w18 auto-commit loss vs commit-after-process; poison message → DefaultErrorHandler + DLQ; processing > max.poll.interval.ms rebalance. Config table for no-loss; idempotent producer/transactions as theory; Spring Cloud Stream as a "know the name" box. DDIA: Ch 3 (append-only log), Ch 5 (replication), Ch 6 (partitioning, why hash mod N is bad), Ch 11 (log-based brokers, offsets), Ch 8/9 (fencing, ordering).

### 5.2 Reliability week (design-w19)
Title "Reliability: Retries, Idempotency, Outbox & Saga" — subtitle "What to do when a call or message can fail, time out, or arrive twice". Flow: why distributed calls fail (short: when to / not to split services) → retry + backoff + jitter, circuit breaker, bulkhead → idempotency (key, fingerprint, state, atomic claim via unique constraint, crash recovery, error caching rules) → dual-write, Outbox, Inbox → Saga (choreography vs orchestration, compensation). CQRS/Event Sourcing/Strangler only as "know the name". Sync-vs-async table and delivery semantics live in the intuition/naming blocks.
Simulations: breaker state machine with failure slider + retry storm vs jitter; two-client race (SELECT-then-INSERT vs unique claim, crash button); step-through dual-write crash points with Outbox toggle; Saga "fail step N" showing compensation. Labs: flaky endpoint + hand-written retry then breaker; concurrent same-key requests with a unique constraint (plain Spring + SQL, no library); lose an event with dual-write, fix with Outbox. DDIA: Ch 8 (unreliable networks, timeouts), Ch 9 (atomic commit/2PC), Ch 11–12 (CDC, end-to-end argument, duplicate suppression). Link note to w18: Kafka-level reliability vs application-level reliability.

### 5.3 Observability (obs-w20)
Three pillars, golden signals/RED/USE, SLI/SLO/error budget, percentiles (DDIA Ch 1), Prometheus/Loki/Tempo + OpenTelemetry/Micrometer as the concrete stack; high-cardinality and sampling pitfalls. Simulation: clickable trace waterfall (click slow span → see N+1; jump to logs by trace_id). Labs: instrument a Spring app, trace an error from alert to log, find a slow endpoint (N+1) via trace + HikariCP/pg_stat_statements. Dynatrace reduced to one comparison paragraph.

### 5.4 Existing weeks
- db-w4: add lab "lost update" (4 fixes) and `SKIP LOCKED` queue; interactive two-session timeline with isolation toggle.
- db-w3: remove duplicated "N+1 problem" lab (lines ~722 and ~911) after verifying they are identical.
- Retrofit all 16 weeks lightly: story + intuition, DDIA callout moved after labs, `predict` on the main labs, `qa`, plus conversion of static diagrams to interactive in priority order: bean lifecycle, Docker layer cache, memory leak, K8s control loop, partition pruning, HTTP evolution, CAP.

## 6. Translation
Full VI overlay for all existing 16 weeks and all new content, done after the structure above lands. Keep code and commands untouched; reuse glossary.

## 7. Delivery & parallelisation
Phase 0 (sequential, one agent): renderer blocks, i18n infra, file split, Interview Prep page, build.js validation, duplicate-lab fix, CLAUDE.md update.
Phase 1 (parallel, disjoint files): Kafka (`data/07_kafka.js`, `viz/kafka.js`, `data/vi/07_kafka.js`); Reliability (`data/06_design.js` w19 + `viz/reliability.js`); Observability (`data/08_obs.js` + `viz/observability.js`); DB additions (`data/01_db.js` w3/w4 + `viz/db.js`).
Phase 2 (parallel per module file): retrofit + VI translation of existing modules 01–06.
Phase 3: diagram conversions; final build check across both languages.
Rule for parallel agents: only touch your own files; shared files (`renderer.js`, `styles.css`, `build.js`) are Phase-0 only, any needed change is requested back to the coordinator.

## 8. Verification
Each phase: `node build.js` passes; open `index.html`, switch EN/VI, confirm no console errors, each new simulation operates, each week renders the ladder blocks, overlay mismatch warnings are zero.
