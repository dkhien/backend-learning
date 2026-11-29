# CLAUDE.md — Backend Engineer Learning Plan

Instructions for Claude Code to edit the learning plan HTML file efficiently.

---

## Architecture overview

The final output is **one standalone HTML file** assembled from source files.
Always edit the source files, then run the build script to regenerate the HTML.

**Never edit `index.html` directly — it is overwritten on every build.**

```
data/                     — One JS file per module (edit these for content, English)
  01_db.js                  — DB module (weeks 1–4)
  02_java.js                — Java Performance module (weeks 5–6)
  03_spring.js              — Spring Internals module (weeks 7–8)
  04_infra.js               — Cloud & Kubernetes module (weeks 9–13)
  05_net.js                 — Networking module (weeks 14–15, optional)
  06_design.js              — System Design module (week 16)
  interview.js              — Interview Prep static content (becomes PLAN.interview)
  vi/                       — Vietnamese overlays (see "Internationalisation")
    _meta.js                  — meta + quality_refs overlay
    _interview.js             — interview overlay
    NN_x.js                   — one overlay per module, mirrors data/NN_x.js

i18n.js                   — UI string table, t(), overlay merge/localize/validate
cards.js                  — Flashcard (Leitner) logic: collectCards, cardsDue, cardGrade
renderer.js               — JS rendering engine (DOM generation, interactions)
styles.css                — All CSS including theme variables
interactive_visuals.js    — Legacy interactive diagram functions (VIZ object)
viz/*.js                  — New simulations, one file per simulation (VIZ.<name>)
tests/                    — node:test suites + helpers.mjs (vm sandbox loader)
build.js                  — Assembles PLAN from data/; HTML shell lives here
package.json              — scripts: build, test

Build output:
  index.html              — The single distributable file (build artifact)
```

The numbered prefix (01_, 02_, …) sets the sidebar order. All source files live
in the same directory as this CLAUDE.md (except module data, which is in `data/`).
`build.js` inlines `i18n.js`, `cards.js`, `interactive_visuals.js`, `viz/*.js`
(sorted), `renderer.js`, `styles.css`, the data and the overlays into `index.html`.

---

## Build and test commands

```bash
node build.js     # or: npm run build — regenerate index.html
npm test          # node --test tests/*.test.mjs — unit tests (pure logic + renderer in a vm sandbox)
```

The build script:
1. Reads module files matching `/^\d{2}_.+\.js$/` in `data/` in sorted order (01 → 06); other files such as `interview.js` are loaded separately
2. Reads optional `data/interview.js` → `PLAN.interview`
3. Reads `data/vi/*.js` overlays → `PLAN_VI`, and validates module overlays against the English plan (validation covers module overlays only, not `_meta` / `_interview`)
   (prints `⚠ i18n: ...` warnings; fix these, a clean build prints none)
4. Wraps them in `const PLAN = {...}; const PLAN_VI = {...};`
5. Validates JS syntax with `node --check` (i18n.js, cards.js, renderer.js, visuals + viz/*.js)
6. Embeds `banking-app-starter.zip` as base64
7. Writes `index.html` (week count in the subtitle and sidebar is computed from the data)

The HTML shell (`<!DOCTYPE html>`, `<head>`, favicon, `<body>` scaffold) and
`PLAN_META` (title, subtitle, quality_refs) are embedded directly in `build.js`
— there is no `template.html` and no `build.py`.

Run `npm test` and `node build.js` after any change to `i18n.js`, `cards.js`,
`renderer.js`, `build.js` or data shape.

---

## Content structure

### Data format — every week follows this schema

```js
{
  id: "module-wN",          // e.g. "db-w1", "java-w5", "infra-w13"
  num: "Week N",
  module: "db",             // db | java | spring | infra | net | design
  title: "...",
  subtitle: "...",
  hours: 11,
  tagClasses: ["tag-db", "tag-time"],
  tagLabels: ["DB Internals", "~11 hours"],
  optional: true,           // omit if not optional — shows amber badge
  objectives: [ "string", ... ],
  ddia: {                   // omit if no DDIA reading (rendered under "Go deeper")
    chapter: "Chapter N — Title",
    note: "What to read and why"
  },
  diagram: { type: "btree", caption: "..." },  // legacy; omit if no diagram
  setup: {                  // week-level setup (old format, some weeks)
    label: "...",
    note: "...",
    code: `...`,
    lang: "sql"
  },
  labs: [ ...lab objects ],
  refs: [ ...ref objects ],
  checklist: [ "string", "string", ... ],

  // ── Learning-ladder blocks (all optional, additive; older weeks omit them) ──
  story: "HTML string — the concrete problem that motivates the week",
  intuition: { analogy: "...", breaks: "where the analogy stops being true" },
  viz: ["sim-name"],        // names of VIZ.<name> functions mounted into slots
  terms: [ { term: "offset", def: "...", analogy: "optional" } ],
  ddiaFoundations: { chapter: "Ch 3", ideas: ["..."], read: "Section name" },
  qa: [ { q: "...", a: "..." } ]   // recall questions; also feed Interview Prep + flashcards
}
```

Inline tooltip markup `<span class="term" data-def="definition">word</span>` works only in raw-HTML fields (story, intuition, term def, qa, predict, lab text/note, etc.). In escaped fields (title, subtitle, lab title/goal, checklist, ref fields, term/analogy names) it is shown literally.

### Week layout (renderer.js `weekHTML`)

Built for short attention spans: one concept per unit, learner-paced, reveal on demand.

- **Header** (compact): `num · module`, title, subtitle, one time chip (`hours`),
  optional badge, and a collapsed `<details>` **Goals** (objectives + tags).
- **Sticky tab bar**: ① Understand · ② Do the lab · ③ Review (`role="tablist"`,
  arrow/Home/End keys). Active tab is remembered per week **in memory only**
  (`UI_STATE`); `#week-id` deep links and sidebar clicks always open tab ①.
- **① Understand**: `story` as one highlighted line → `intuition` card with a
  "Where the analogy breaks" tap-to-reveal chip → `viz` slots → legacy `diagram`
  (+ `vizMap` viz) → `.wk-legacy-anchor` (legacy `multiViz` mount here) → `terms`
  as tappable chips (one definition open at a time) → `ddiaFoundations` as a
  collapsed "Why this matters (DDIA …)" `<details>`.
- **② Do the lab**: week `setup` (collapsible, open) → labs as an accordion (first
  open, one at a time; header = number, title, goal, "n steps"). Inside a lab:
  lab `setup` (collapsible; open only for lab 1 when there is no week setup) →
  **stepper** showing ONE explore step (text → predict → code → note) with progress
  dots, Back / "Done, next ▸" and a "Show all steps" toggle → hints / solution
  (collapsed). The last step shows "Open the next lab ▸" or "Go to ③ Review ▸".
- **③ Review**: `qa` as one-at-a-time flip cards (Show answer, Prev/Next,
  counter) → checklist (ids `<week>-c<i>`, `pe-v3`; counted even in hidden tabs) →
  References (compact list) → legacy `ddia` collapsed under "Go deeper".

Weeks without ladder blocks still render (backward compatible). Interaction
functions: `weekTab(wid,i)`, `labToggle(wid,li)`, `stepGo(wid,li,±1)`, `stepTo`,
`stepAll`, `termChip(wid,i)`, `qaShow(wid)`, `qaGo(wid,±1)`. Renderer-only UI
strings live in `RENDER_UI` (en/vi) at the top of `renderer.js`.

### Lab object schema

```js
{
  num: 1,
  title: "Lab title",
  goal: "One sentence — what the student achieves by the end.",
  optional: true,           // omit if not optional
  setup: {                  // per-lab setup block (collapsible, shown above the stepper)
    desc: "Context sentence",
    steps: [
      { text: "Optional label", code: `...`, lang: "bash" },
      { text: "Text-only step with no code" }
    ]
  },
  explore: [                // numbered learning steps
    {
      text: "What to do — action first, then what to observe.",
      predict: {            // optional: learner commits to a guess before running
        ask: "What do you expect to see?",
        answer: "Revealed on click."
      },
      code: `...`,          // omit if no code for this step
      lang: "sql",
      reveal: true,         // omit unless code is a solution student should write
      os_tabs: [            // use instead of code if cross-platform commands needed
        { os: "Linux / macOS", lang: "bash", code: `...` },
        { os: "Windows", lang: "bash", code: `...` }
      ],
      note: "Short italic follow-up. What this means. Key takeaway."
    }
  ],
  hints: [
    { label: "Hint label", body: "Explanation text. Can include code inline." }
  ],
  solution: {               // omit unless full solution needed (Dockerfile etc.)
    lang: "dockerfile",
    content: `...`
  }
}
```

`predict` renders between the step text and its code ("Predict first" box with a
hidden answer).

### Ref object schema

```js
{ type: "Postgres docs", name: "Link text", url: "https://...", desc: "One line." }
// url: null for books (DDIA etc.)
```

### Interview Prep (`data/interview.js`)

Static content: `{ framework, story, scenarios, designChecklist, redFlags }`.
The Interview Prep page also aggregates every week's `qa` into a question bank
and the flashcard deck. Cards are identified by `${weekId}:${index}` — do not
reorder or delete `qa` entries casually, it resets their review state.

---

## Internationalisation (EN / VI)

- English content stays in `data/*.js`. Vietnamese lives in overlays under
  `data/vi/` and is merged at runtime. The language switch is in the sidebar;
  the choice is stored in `pe-lang`.
- UI chrome strings live in `I18N_UI` in `i18n.js` (`en` and `vi` tables). Use
  `t('key', {var})` for any user-visible string in `renderer.js` or `viz/*.js`.
  Every `en` key must have a `vi` twin (a test enforces this).
- Overlay files default-export an object:
  - `data/vi/NN_x.js` → `{ id: "<moduleId>", title?, desc?, weeks: { "<weekId>": partialWeek } }`
  - `data/vi/_meta.js` → `{ meta?, quality_refs? }`
  - `data/vi/_interview.js` → mirror of `data/interview.js`
- A `partialWeek` mirrors the English week and contains only translated fields.
- **Index alignment rule:** arrays (`objectives`, `labs`, `explore`, `hints`,
  `terms`, `qa`, `checklist`, ...) are merged by index. The VI array must have the
  same length and order as the EN array. Missing entries fall back to EN.
- **KEEP keys are never translated and never overridden:**
  `id, module, type, lang, code, url, content, os, tagClasses, tagClass, color, icon`
  (`I18N_KEEP` in `i18n.js`). Code, commands, URLs and ids stay as in English.
- **Technical terms stay English** inside Vietnamese text (index, partition,
  offset, consumer group, idempotency, ...).
- A week without an overlay renders in English with an "EN" badge in VI mode.
- `build.js` prints `⚠ i18n:` warnings for unknown module/week ids, unknown keys,
  wrong types and array length mismatches. Treat any warning as a bug.

---

## Source file map — what to edit for each task

### Adding or editing lab content
→ Edit the matching file in **`data/`** — one file per module:

| File | Module | Weeks |
|------|--------|-------|
| `data/01_db.js` | Database Internals | db-w1 – db-w4 |
| `data/02_java.js` | Java Performance | java-w5 – java-w6 |
| `data/03_spring.js` | Spring Internals | spring-w7 – spring-w8 |
| `data/04_infra.js` | Cloud & Kubernetes | infra-w9 – infra-w13 |
| `data/05_net.js` | Networking | net-w14 – net-w15 |
| `data/06_design.js` | System Design | design-w16 |
| `data/07_kafka.js` | Kafka | kafka-w17 – kafka-w18 |
| `data/08_reliability.js` | Reliability | rel-w19 |
| `data/09_observability.js` | Observability | obs-w20 |

Find the week by searching for `id: "week-id"`, e.g.:
```bash
grep -n 'id: "db-w3"' data/01_db.js
```

### Adding a new week
1. Add the week object to the correct module's `weeks: [...]` array
2. The sidebar is generated from `PLAN.modules`; no manual entry needed
3. To mount a simulation, add `viz: ["name"]` to the week (see below)
4. Add a matching `data/vi/` overlay if the week should be available in Vietnamese

### Adding or editing interactive simulations
- **New simulations go in `viz/<name>.js`**, one file per simulation, each defining
  `VIZ.<name> = function(el) { ... }`. `build.js` concatenates `viz/*.js` (sorted)
  after `interactive_visuals.js`.
- Reference them from week data with `viz: ["name"]`; the renderer creates a slot
  per name and calls `VIZ[name](el)` (a missing name shows a visible "Missing
  visualisation" notice).
- Any user-visible text in a simulation must use `t()` (add keys to both `en` and
  `vi` in `I18N_UI`).
- **Guidance helpers in `viz/_common.js`** (rules: `docs/superpowers/guides/visual-guide.md`):
  - `vzShell(title, bodyHTML, tryText, expectText)` — frame: one-line "▶ Try", Expect
    hidden in a "What should I see?" disclosure, empty `.vz-steps` / `.vz-next` slots
    above the stage, caption below.
  - `vzControls({play, step, speed})` — speed buttons sit behind a small ⚙ disclosure.
  - `vzNext(el, html)` — sets the prominent "Next: …" line above the stage ('' hides it).
    Call it after every click so the learner always knows the single next action.
  - `vzSteps(el, labels, activeIdx)` / pure `vzStepsHTML(labels, activeIdx)` — numbered
    step strip, current highlighted, earlier ones ticked.
  - `vzPrimary(el, buttonOrSelector)` — marks the one recommended button (`.vz-primary`,
    pulses) and clears the previous one.
  - `vzFlash(elementOrSelector, root?)` — brief highlight on what just changed.
  - `vzAutoplay(el, steps, opts)` — guided demo, MANUAL FIRST: nothing ever starts on
    mount or scroll. `steps = [{run(), caption?, key?}]` (`run` may return a Promise;
    `false` = refused, not counted); `opts = {reset() (required), onStop(i, finished),
    where() (step index from viz state), sync (viz calls `ctl.notify(key)`), extraText()}`.
    Adds a `.vz-demo` row: ◀ Back · Next ▸ · ▶ Play demo (becomes ⏸ Pause) and a
    "Done · ↺ Watch again" button. Back = `reset()` + silent replay (`el.__vzSilent`;
    animations must shorten when it is set). Play auto-advances only after being
    pressed, dwell per step `vzDwellMs(caption)` = max(4000, 700 + 330 ms × words);
    any click/key in the viz, scrolling away or Pause stops it; no Play under
    `prefers-reduced-motion`. Returns `{play, pause, next, back, replay, running, index,
    setIndex, notify, diverge}`.
  - `vzReadMs(text)` / `vzSchedule(captions, first)` / `vzPace(el, fn)` — for a run the
    learner started that swaps captions by itself: wait max(2500, 500 + 280 ms × words)
    per caption (never fixed 1 s timers). Token travel ≥ 700 ms; taught state holds ≥ 1.2 s.
  - `vzGuide(el)` — called by the renderer after EVERY mount (new and legacy viz):
    pulses the first primary action (`.vz-primary`, else first enabled
    `[data-vz=step]`, `[data-vz=play]`, `.viz-btn`, button — never reset/speed) and
    shows a "👆 Start here" bubble until the first click inside the viz (waits while a
    Play demo is running).
- **Legacy diagrams** (`interactive_visuals.js`) are still registered through the
  hard-coded `vizMap` / `multiViz` objects in `renderer.js` `buildContent()` and the
  week's `diagram: { type }` field. Leave them as they are unless converting one.

### Changing visual styling
→ Edit **`styles.css`**

Theme variables are at the top in three blocks:
- `:root` — Slate theme (default)
- `[data-theme="pink"]` — Pink theme
- `[data-theme="dark"]` — Dark theme

Module accent colors are CSS variables: `--db-color`, `--java-color`, `--spring-color`, `--infra-color`, `--net-color`, `--design-color`

### Changing rendering logic or adding new UI components
→ Edit **`renderer.js`**

Key functions:
- `buildContent()` — generates all week/lab HTML, mounts viz
- `weekHTML(week, mod)` — renders one week (header + 3 tab panels, see "Week layout")
- `tabsHTML`, `stepperHTML`, `termsHTML`, `qaHTML` — tab bar, lab stepper, term chips, flip cards
- `buildSidebar()` — generates nav items from PLAN.modules
- `buildOverview()` — generates the overview/hero section
- `labHTML(lab, color, wid, li, opts)` — renders one lab accordion item
- `exploreItem(item, idx)` — renders one numbered explore step (incl. `predict`)
- `setupBlock(setup, open)` — collapsible setup `<details>` (code stays copyable)
- `codeBlock(code, lang)` — renders a dark-themed code block
- `osTabs(id, tabs)` — renders Linux/macOS/Windows tab switcher
- `revealBlock(code, lang)` — renders a hidden solution block
- `storyHTML`, `intuitionHTML`, `vizSlotsHTML`, `termsHTML`, `foundationsHTML`,
  `qaHTML`, `predictHTML` — learning-ladder blocks; `mountVizSlots()` mounts `week.viz`
- `interviewHTML()` and `cardsStart/cardsReveal/cardsGrade` — Interview Prep page and flashcards
- `applyLang(lang)` / `setLang(lang)` / `rebuildAll()` — language switching
- `setTheme(name, btn)` — switches CSS theme and saves to localStorage
- `bloomParticles(btn)` — flower animation on pink theme button click

### Changing the theme toggle or sidebar
→ Edit **`renderer.js`** — `buildSidebar()` function
→ Edit **`styles.css`** — `.sidebar`, `.sb-*`, `.theme-btn.*` rules

---

## Week and lab index

### data/01_db.js — Database Internals

| Week ID | Title | Labs |
|---------|-------|------|
| `db-w1` | B-tree Indexes & EXPLAIN ANALYZE | 1: Sequential scan, 2: Add indexes, 3: Index traps |
| `db-w1b` | Database Normalization | 1: Anomalies, 2: Normalize to 3NF, 3: Denormalize on purpose |
| `db-w2` | Partitioning, DB Design & Triggers | 1: Partitioned table, 2: Audit trigger, 3: Liquibase |
| `db-w3` | Query Optimizer, Statistics & Connection Pools | 1: Stale statistics, 2: HikariCP exhaustion, 3: N+1 problem |
| `db-w4` | Locking, Deadlocks & Isolation Levels | 1: Isolation anomalies, 2: Deadlock reproduce & fix |

### data/02_java.js — Java Performance

| Week ID | Title | Labs |
|---------|-------|------|
| `java-w5` | JVM Internals & GC Tuning | 1: GC logging, 2: G1GC vs ZGC |
| `java-w6` | Memory Leaks, Heap Dumps & Thread Pools | 1: Leak & heap dump, 2: Thread dump |

### data/03_spring.js — Spring Internals

| Week ID | Title | Labs |
|---------|-------|------|
| `spring-w7` | IoC Container & Bean Lifecycle | 1: BeanPostProcessor, 2: Autoconfiguration |
| `spring-w8` | AOP, @Transactional & Security Filter Chain | 1: Self-invocation bug, 2: REQUIRES_NEW |

### data/04_infra.js — Cloud & Kubernetes

| Week ID | Title | Labs |
|---------|-------|------|
| `infra-w9` | Docker & Containerisation | 1: Dockerfile, 2: Docker Compose |
| `infra-w10` | Kubernetes Fundamentals | 1: First Deployment, 2: Services, 3: Health probes |
| `infra-w11` | K8s Resources, QoS & Autoscaling | 1: OOMKill & QoS, 2: HPA |
| `infra-w12` | Deployment Strategies & DB Migrations | 1: Strategies and migrations |
| `infra-w13` | GitOps, CI/CD Concepts & GC in Production | 1: GitOps mental model, 2: JVM/GC in K8s |

### data/05_net.js — Networking (optional weeks)

| Week ID | Title | Labs |
|---------|-------|------|
| `net-w14` | OSI Layers & TCP/IP Debugging | 1: ping & traceroute, 2: netcat, 3: curl & TLS |
| `net-w15` | HTTP, DNS & Application-Layer Debugging | 1: curl HTTP, 2: DNS & JVM cache |

### data/06_design.js — System Design

| Week ID | Title | Labs |
|---------|-------|------|
| `design-w16` | Caching & CAP Theorem | 1: Redis cache-aside, 2: Cache failure modes |
| `kafka-w17` | Kafka: from log to cluster | see data file |
| `kafka-w18` | Kafka: reliability in practice | see data file |
| `rel-w19` | Reliability: Retries, Idempotency, Outbox & Saga | see data file |
| `obs-w20` | Observability | see data file |

`infra-w9b` (Kubernetes: the big picture) sits between w9 and w10. Lab kit lives in `labs/`; regenerate the page download with `zip -qr banking-app-starter.zip labs -x "*/target/*"` after changing it.

## Interactive diagrams index

Legacy diagrams, defined in `interactive_visuals.js`, mounted in `renderer.js`
(check `grep -n "VIZ\." interactive_visuals.js` and `vizMap`/`multiViz` in
`renderer.js` for the authoritative list and week mapping):

| VIZ key | What it shows |
|---------|---------------|
| `btree` | B-tree traversal animation — click value, watch path |
| `deadlock` | Two transactions deadlocking step by step |
| `n1` | N+1 vs JOIN FETCH side-by-side query counter |
| `gc` | Heap regions filling, Minor/Full GC buttons |
| `proxy` | CGLIB proxy — external call vs self-invocation |
| `tcp` | TCP + TLS handshake animated sequence |
| `oomkill` | JVM memory budget bars, QoS class cards |
| `hpa` | HPA timeline — load spike → scale up → stabilise |
| `deploy` | Rolling / Blue-Green / Canary tab switcher |
| `expandcontract` | Three-phase column rename stepper |
| `gitops` | Jenkins→ArgoCD→K8s clickable pipeline |

New simulations: create `viz/<name>.js` and reference it from the week via
`viz: ["name"]` (see above).

---

## Common edit patterns

### Edit a single explore step

```bash
# Find line number
grep -n "text you want to change" data/*.js

# Then edit that line with str_replace or direct edit
```

### Add a code block to an explore step

Change:
```js
{ text: "Run this query and observe the output." }
```
To:
```js
{
  text: "Run this query and observe the output.",
  code: `SELECT * FROM transactions WHERE account_id = 42;`,
  lang: "sql",
  note: "Expected: ~50 rows. Note the execution time."
}
```

### Add a hint

```js
hints: [
  { label: "Hint label shown on button", body: "Explanation. Can be long." }
]
```

### Mark a week or lab as optional

Add `optional: true` to the week or lab object. Renders an amber badge.

### Add a new explore step between existing ones

Find the explore array for the lab and insert at the correct position.
Each item is `{ text, predict?, code?, lang?, note?, reveal?, os_tabs? }`.
If a VI overlay exists for the week, insert the matching entry at the same
index there (index alignment rule).

### Change a note to a reveal block

Change:
```js
{ text: "Write this service class.", note: "It should look like X." }
```
To:
```js
{ text: "Write this service class.", reveal: true, code: `@Service\n...`, lang: "java" }
```

---

## Rules for code blocks

- **Code blocks contain only runnable code** — no `# explanation comments` inside
- Explanations go in the `note` field below the code block
- Use `os_tabs` for cross-platform commands (Linux/macOS vs Windows)
- Use `reveal: true` when the code IS the answer the student writes
- Keep lines under ~80 chars — use `\` line continuation for bash, `@params` splatting for PowerShell
- Language values: `bash`, `sql`, `java`, `yaml`, `dockerfile`, `output`

---

## CSS theme variables quick reference

```css
/* Colours available as var(--name) */
--blue / --blue-bg / --blue-lt
--green / --green-bg / --green-lt
--amber / --amber-bg / --amber-lt
--red / --red-bg / --red-lt
--teal / --teal-bg / --teal-lt
--purple / --purple-bg / --purple-lt

/* Sidebar (theme-specific) */
--sb-bg          /* sidebar background */
--sb-text        /* nav item text */
--sb-muted       /* group labels */
--sb-active      /* active item text */
--sb-active-bg   /* active item background */

/* Content */
--bg / --bg2 / --bg3   /* section backgrounds */
--text / --muted / --hint
--accent / --accent-bg / --accent-lt
--border / --border2
```

---

## localStorage keys (do not change these)

| Key | Purpose |
|-----|---------|
| `pe-v3` | Checklist checkbox states (JSON object, key = checkbox id) |
| `pe-theme` | Selected theme name: `"slate"`, `"pink"`, or `"dark"` |
| `pe-lang` | Selected language: `"en"` or `"vi"` |
| `pe-cards` | Flashcard state (JSON: `{ "<weekId>:<index>": { box, due } }`) |

---

## Syntax validation

Just run the build — it validates all files before writing output:

```bash
node build.js
```

Each module file is a standalone ES module with `export default { ... }` and is
valid JS on its own. Spot-check one file:

```bash
node --check data/01_db.js
```

Common syntax errors:
- **Backtick inside template literal** — PowerShell `` ` `` line continuations break JS template strings. Use single-line commands or `@params` splatting instead.
- **Real newline in double-quoted string** — use template literals (backticks) for multiline code, not double quotes.
- **Unmatched brackets** — every `labs: [` needs a closing `]`, every `{` needs `}`.
- **Duplicate keys** (e.g. two `refs:` in one week) parse silently and the last one wins — check after merges.
