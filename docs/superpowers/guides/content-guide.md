# Content & simulation authoring guide (Phase 1+)

Read together with the spec `docs/superpowers/specs/2026-11-28-learning-page-enhancement-design.md` and `CLAUDE.md` (schema, render order, i18n). This guide is binding.

## Audience and tone
Backend engineer (Java/Spring, banking-platform context) who must work on production systems AND pass senior-level interviews. Teach **general backend knowledge**, not product-specific context. Intuition first, one new term at a time, then precise names. No rabbit holes: each topic is either "must be able to do" (lab) or "know the name" (1–2 lines). Trade-offs always explicit ("X vs Y: you pay Z"), never "X is better".

## Week template (every new week; keys in CLAUDE.md)
1. `objectives` (≥4, verb-first, testable). 2. `story`: 3–5 lines, a concrete failure without the concept. 3. `intuition`: `analogy` (everyday, vivid) + `breaks` (where it stops being true). 4. `viz`: names of simulations. 5. `terms` (≥4): `{term, def, analogy?}`, introduced in the order the learner meets them. Use inline `<span class="term" data-def="...">word</span>` for first mention inside raw-HTML fields. 6. `ddiaFoundations`: `{chapter, ideas[≥3], read}` — DDIA 1st-edition numbering, ideas distilled **in your own words** (no copying), each ties directly to the concept being learned. 7. `labs` (≥2): each has `goal`, ≥4 explore steps, ≥1 `predict` step overall per lab (total ≥2), hints, optional solution. Failure-first labs ("reproduce the problem → observe → fix → verify") beat tutorials. Code blocks contain only runnable code (explanations go in `note`); lines < ~80 chars; `lang` ∈ bash, sql, java, yaml, dockerfile, output. 8. `refs` (≥3, real URLs you are confident exist, or `url: null` for books), `ddia` callout optional (rendered after labs), `qa` (≥6): interview-grade questions with 2–5 sentence answers that state trade-offs; `checklist` (≥5).
Numbers in `num`: "Week 17" etc. `hours`: honest (10–13). Set `tagClasses`/`tagLabels` consistently with the module tag.

## Module metadata (new modules)
| file | id | title | color | tagClass | icon |
|---|---|---|---|---|---|
| data/07_kafka.js | kafka | Kafka | #b45309 | tag-kafka | 📨 |
| data/08_reliability.js | rel | Reliability | #15803d | tag-rel | 🛡 |
| data/09_observability.js | obs | Observability | #1d4ed8 | tag-obs | 🔭 |
Each module exports `default { id, title, color, tagClass, icon, desc, weeks:[...] }`; each week sets `module: "<id>"`.

## Vietnamese (every NEW week/module ships EN + VI together)
- Overlay file `data/vi/<same filename as data file>.js`: `export default { id: "<module id>", title, desc, weeks: { "<week id>": { ...same shape as the EN week, translated strings only... } } }`. Arrays align by index and MUST have equal length; keep keys identical; `code`, `lang`, `url`, `id`, `type`, `os`, `tagClasses` etc. are never overridden (omit them). Translate: num ("Tuần 17"), title, subtitle, objectives, story, intuition, terms (`term`, `def`, `analogy` — keep the English technical term in `term`, e.g. "partition"), ddiaFoundations (chapter, ideas, read), labs (title, goal, explore text/note/predict.ask/predict.answer, hints label/body, setup desc/step text), refs (desc; keep `name`), qa, checklist, tagLabels.
- Style: natural Vietnamese for engineers, concise, no word-for-word calques. **Keep technical terms in English** (partition, offset, consumer group, rebalance, commit, retry, circuit breaker, ReplicaSet, Deployment, Ingress, trace, span…). Code identifiers, commands, config keys never translated. Use "bạn" for direct address.
- Tests (`tests/content.test.mjs`) fail on missing/identical long strings, so translate everything that is prose.

## Simulations (viz/*.js)
Contract (see `viz/_common.js`, which is loaded first): `VIZ.<name> = function(el){ ... }`, vanilla JS, no libraries. Render with `vzShell(title, bodyHTML, tryText, expectText)`; wire controls from `vzControls({play,step,speed})`; update the live caption with `vzCaption(el, html)` on **every** state change ("What's happening" in plain language). Register strings with `vzI18n({en...},{vi...})` (identical key sets, prefix keys with the viz name) and use `t('key')` for all visible text; mount-time language is whatever the page is in (the page re-mounts on language switch). Timers via `vzTick` only. Use CSS variables (`var(--blue)`, `var(--green)`, `var(--red)`, `var(--amber)`, `var(--bg2)`, `var(--border)` …) and `.vz-*`/`.viz-btn` classes so all three themes work; keep layout responsive (flex/grid, SVG with viewBox, `width:100%`). Every simulation must be **steppable and resettable** (not autoplay-only), offer a way to **inject a failure**, and give a "Try this / Expect" prompt. Progressive reveal (step N adds one concept) is preferred over everything-at-once. Accessibility: real `<button>`s, `aria-live` caption, no colour-only meaning.
Add credit to the week `refs` when an idea comes from an existing visualizer (ideas only; no license-incompatible code copying).

## Working rules (parallel agents)
- Touch ONLY the files in your brief. Never edit: renderer.js, styles.css, build.js, i18n.js, cards.js, viz/_common.js, tests/*, CLAUDE.md, data/interview.js, other agents' files.
- Do NOT run `node build.js`, `npm test` (full) or any git command (builds/index.html would race; the controller integrates). Verify with: `node --check <your files>` and the focused checks `node --test tests/viz.test.mjs tests/content.test.mjs 2>&1 | grep -E "✖|✔"` — read only lines about YOUR ids/files (other agents' work in progress may fail other lines).
- Write your report to the path given in your brief; final reply ≤ 12 lines.
- Quality bar: this ships to a learner without further review of wording; technical claims must be correct (Kafka/K8s/Postgres/Spring behaviour, config names, defaults). If unsure of a default or API, say it more generally instead of guessing.
