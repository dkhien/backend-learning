# Phase 0 — Foundation (i18n, learning-ladder blocks, Interview Prep) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the learning page a bilingual (EN/VI) runtime, the "learning ladder" content blocks, a `viz/` folder for parallel visual work, and an Interview Prep page with flashcards — so Phase 1/2 content agents can work on disjoint files.

**Architecture:** Content stays in `data/*.js` (EN). Vietnamese lives in `data/vi/*.js` overlays merged at runtime by week `id` + array index (`i18nMerge`). `build.js` inlines `i18n.js`, `cards.js`, `viz/*.js`, the overlays (`PLAN_VI`) and Interview data into one `index.html`. Pure logic is unit-tested with `node --test` by loading the browser scripts into a `vm` sandbox.

**Tech Stack:** Vanilla JS (no framework), Node ≥ 18 ESM (`"type":"module"`), `node:test`, `node:vm`. No new dependencies.

## Global Constraints

- Edit source files only; never edit `index.html` (build artifact). Run `node build.js` to regenerate.
- Do **not** run `git commit`/`git push` unless the user asks. Leave changes in the working tree.
- localStorage keys `pe-v3`, `pe-theme` unchanged. New keys: `pe-lang` (`"en"`|`"vi"`), `pe-cards` (flashcard state JSON).
- Code, commands, URLs, ids are never translated. Technical terms stay English in VI text.
- Chapter numbers refer to DDIA 1st edition (what the page already uses).
- Only files named in a task may be changed by that task. `renderer.js`, `styles.css`, `build.js`, `i18n.js`, `cards.js` are Phase-0 only.
- This plan does NOT write the new weeks (Kafka, Reliability, Observability), the retrofit, or the VI translation of existing content. Those are Phase 1–3 plans written after this lands.
- Spec: `docs/superpowers/specs/2026-11-28-learning-page-enhancement-design.md`.
- Deviation from spec §4, deliberate (YAGNI): the legacy hard-coded `vizMap`/`multiViz` in `renderer.js` stay as they are; the new `week.viz` array is only for new weeks.

## File Structure

| File | Responsibility |
|---|---|
| `i18n.js` (create) | UI string table, `t()`, `i18nMerge`, `i18nLocalize`, `i18nValidate`. Plain script, globals. |
| `cards.js` (create) | Leitner flashcard logic: `collectCards`, `cardsDue`, `cardGrade`. Plain script. |
| `data/interview.js` (create) | Static Interview Prep content (EN). |
| `data/vi/_meta.js`, `data/vi/_interview.js` (create) | VI overlay for meta/quality_refs and interview content. |
| `viz/` (create dir, `.gitkeep`) | New simulations, concatenated by build. |
| `build.js` (modify) | Inline new scripts, load overlays, validate, dynamic week counts. |
| `renderer.js` (modify) | Language state + switch, `weekHTML`, ladder blocks, Interview Prep page. |
| `styles.css` (modify) | Styles for ladder blocks, term tooltips, language switch, flashcards. |
| `tests/helpers.mjs`, `tests/*.test.mjs` (create) | Sandbox loader + tests. |
| `package.json` (modify) | `test` and `build` scripts. |
| `data/01_db.js` (modify) | Remove duplicated N+1 lab. |
| `CLAUDE.md` (modify) | Document new architecture and schema. |

---

### Task 1: Test harness and i18n core

**Files:**
- Create: `tests/helpers.mjs`, `tests/i18n.test.mjs`, `i18n.js`
- Modify: `package.json`

**Interfaces:**
- Produces (globals in `i18n.js`): `I18N_KEEP:Set`, `I18N_UI:{en,vi}`, `t(key, vars?)→string`, `i18nSetLang('en'|'vi')`, `i18nGetLang()→string`, `i18nMerge(base, ov)→any`, `i18nLocalize(plan, overlays, lang)→plan`, `i18nValidate(plan, overlays)→string[]`.
- Overlay shape: `{ modules: { [moduleId]: { title?, desc?, weeks: { [weekId]: partialWeek } } }, meta?, quality_refs?, interview? }`.
- Produces (`tests/helpers.mjs`): `load(files, exportNames, stubs?)→object` evaluating the listed repo files in one `vm` context and returning the named globals.

- [ ] **Step 1: package.json scripts**

Replace `package.json` with:

```json
{
  "type": "module",
  "scripts": {
    "build": "node build.js",
    "test": "node --test tests/*.test.mjs"
  }
}
```

- [ ] **Step 2: test helper**

Create `tests/helpers.mjs`:

```js
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Evaluate repo scripts together in one sandbox; return the named globals.
export function load(files, exportNames, stubs = {}) {
  const src = files.map(f => readFileSync(join(ROOT, f), 'utf8')).join('\n;\n')
  return vm.runInNewContext(`${src}\n;({${exportNames.join(',')}})`, stubs)
}

// Minimal browser stubs so renderer.js can be loaded in node.
export function browserStubs(extra = {}) {
  const el = () => ({ classList: { toggle() {}, add() {}, remove() {} }, appendChild() {}, remove() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} })
  return {
    console,
    localStorage: { getItem: () => null, setItem() {} },
    document: { addEventListener() {}, documentElement: el(), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el, body: el() },
    navigator: {},
    IntersectionObserver: class { observe() {} },
    VIZ: {},
    PLAN: { meta: { title: 'T', subtitle: 's', context: 'c' }, quality_refs: [], modules: [] },
    PLAN_VI: null,
    ...extra,
  }
}
```

- [ ] **Step 3: write failing tests**

Create `tests/i18n.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './helpers.mjs'

const api = () => load(['i18n.js'], ['I18N_KEEP', 'I18N_UI', 't', 'i18nSetLang', 'i18nGetLang', 'i18nMerge', 'i18nLocalize', 'i18nValidate'])
const J = x => JSON.stringify(x)

const plan = () => ({
  meta: { title: 'Plan', subtitle: 'Sub' },
  quality_refs: [{ name: 'A', note: 'note A' }],
  modules: [{
    id: 'db', title: 'Database', desc: 'D', weeks: [{
      id: 'db-w1', num: 'Week 1', title: 'B-tree', objectives: ['o1', 'o2'],
      labs: [{ num: 1, title: 'Lab', explore: [{ text: 'Do it', code: 'SELECT 1', lang: 'sql', note: 'n' }, 'plain'] }],
    }, { id: 'db-w2', num: 'Week 2', title: 'Other', objectives: [], labs: [] }],
  }],
})

test('i18nMerge overrides strings, keeps code/lang/id', () => {
  const { i18nMerge } = api()
  const ov = { title: 'Cây B', labs: [{ title: 'Bài lab', explore: [{ text: 'Làm đi', code: 'HACK', note: 'ghi chú' }, 'đơn giản'] }] }
  const out = i18nMerge(plan().modules[0].weeks[0], ov)
  assert.equal(out.title, 'Cây B')
  assert.equal(out.id, 'db-w1')
  assert.equal(out.labs[0].title, 'Bài lab')
  assert.equal(out.labs[0].explore[0].text, 'Làm đi')
  assert.equal(out.labs[0].explore[0].code, 'SELECT 1')
  assert.equal(out.labs[0].explore[0].lang, 'sql')
  assert.equal(out.labs[0].explore[1], 'đơn giản')
  assert.equal(out.labs[0].num, 1)
})

test('i18nMerge falls back to base when overlay missing or wrong type', () => {
  const { i18nMerge } = api()
  const w = plan().modules[0].weeks[0]
  assert.equal(J(i18nMerge(w, undefined)), J(w))
  assert.equal(i18nMerge(w, { objectives: 'not-an-array' }).objectives[0], 'o1')
  assert.equal(i18nMerge(w, { objectives: ['m1'] }).objectives[1], 'o2')
})

test('i18nLocalize en returns plan untouched; vi merges and flags fallback', () => {
  const { i18nLocalize } = api()
  const p = plan()
  const ov = { modules: { db: { title: 'Cơ sở dữ liệu', weeks: { 'db-w1': { title: 'Cây B', num: 'Tuần 1' } } } }, meta: { title: 'Kế hoạch' } }
  assert.equal(i18nLocalize(p, ov, 'en'), p)
  const vi = i18nLocalize(p, ov, 'vi')
  assert.equal(vi.meta.title, 'Kế hoạch')
  assert.equal(vi.meta.subtitle, 'Sub')
  assert.equal(vi.modules[0].title, 'Cơ sở dữ liệu')
  assert.equal(vi.modules[0].desc, 'D')
  assert.equal(vi.modules[0].weeks[0].title, 'Cây B')
  assert.equal(vi.modules[0].weeks[0]._fallback, undefined)
  assert.equal(vi.modules[0].weeks[1]._fallback, true)
  assert.equal(p.modules[0].weeks[0].title, 'B-tree')
})

test('i18nValidate reports unknown ids and length mismatches', () => {
  const { i18nValidate } = api()
  const ov = { modules: { db: { weeks: { 'db-w1': { objectives: ['a'] }, 'db-w9': {} } }, nope: { weeks: {} } } }
  const warns = i18nValidate(plan(), ov)
  assert.ok(warns.some(w => w.includes('db-w1.objectives') && w.includes('length')))
  assert.ok(warns.some(w => w.includes('db-w9')))
  assert.ok(warns.some(w => w.includes('nope')))
  assert.equal(i18nValidate(plan(), { modules: { db: { weeks: { 'db-w1': { title: 'x' } } } } }).length, 0)
})

test('t() uses active language, falls back to en then key, interpolates', () => {
  const { t, i18nSetLang, i18nGetLang } = api()
  assert.equal(i18nGetLang(), 'en')
  assert.equal(t('hints'), 'Hints')
  i18nSetLang('vi')
  assert.equal(i18nGetLang(), 'vi')
  assert.equal(t('hints'), 'Gợi ý')
  assert.equal(t('no_such_key'), 'no_such_key')
  assert.equal(t('progress', { done: 1, total: 4, pct: 25 }), 'Hoàn thành 1/4 (25%)')
  i18nSetLang('xx')
  assert.equal(i18nGetLang(), 'en')
})

test('every en UI key has a vi translation', () => {
  const { I18N_UI } = api()
  const missing = Object.keys(I18N_UI.en).filter(k => !(k in I18N_UI.vi))
  assert.deepEqual(missing, [])
})
```

- [ ] **Step 4: run tests, expect failure**

Run: `npm test`
Expected: FAIL — `ENOENT ... i18n.js`.

- [ ] **Step 5: implement `i18n.js`**

Create `i18n.js`:

```js
// ── i18n core (plain script; inlined by build.js before renderer.js) ──
const I18N_KEEP = new Set(['id','module','type','lang','code','url','content','os','tagClasses','tagClass','color','icon'])

const I18N_UI = {
  en: {
    overview: 'Overview', interview_prep: 'Interview Prep', theme: 'Theme', language: 'Language',
    what_you_learn: 'What you will learn', lab_exercises: 'Lab exercises', lab_steps: 'Lab steps',
    hints: 'Hints', solution: 'Solution',
    show_solution: 'Show complete solution — try it yourself first', solution_note: 'Only look after a genuine attempt.',
    show_code: 'Show code — write it yourself first', hide_solution: 'Hide solution',
    references: 'References', week_checklist: 'Week checklist',
    optional_badge: '⭐ Optional — do after rotation starts',
    modules: 'Modules', validated_against: 'Plan validated against',
    validated_note: 'Curriculum and lab approach cross-referenced with these widely-respected resources:',
    weeks_count: '{n} weeks', progress: '{done}/{total} complete ({pct}%)', loading: 'Loading…',
    story: 'The problem', intuition: 'Intuition', analogy_breaks: 'Where the analogy breaks',
    naming: 'Naming the pieces', foundations: 'Foundations from DDIA', read_section: 'Read:',
    go_deeper: 'Go deeper', recall: 'Recall', predict: 'Predict first', show_answer: 'Show answer',
    ip_intro: 'Practice recalling and explaining — not re-reading. Questions come from every week.',
    ip_framework: 'Answer framework', ip_story: 'Your stories', ip_scenarios: 'Cross-topic scenarios',
    ip_design: 'System design checklist', ip_redflags: 'Common red flags',
    ip_cards: 'Flashcards', ip_bank: 'Question bank by week', ip_no_qa: 'No questions yet.',
    cards_start: 'Start review', cards_due: '{n} cards due', cards_none: 'Nothing due — come back later.',
    cards_know: 'Know it', cards_unsure: 'Unsure', cards_forgot: 'Forgot', cards_done: 'Session complete.',
    cards_from: 'From {week}', cards_reveal: 'Show answer',
  },
  vi: {
    overview: 'Tổng quan', interview_prep: 'Ôn phỏng vấn', theme: 'Giao diện', language: 'Ngôn ngữ',
    what_you_learn: 'Bạn sẽ học được gì', lab_exercises: 'Bài lab', lab_steps: 'Các bước',
    hints: 'Gợi ý', solution: 'Lời giải',
    show_solution: 'Xem lời giải đầy đủ — hãy tự làm trước', solution_note: 'Chỉ xem sau khi đã thử nghiêm túc.',
    show_code: 'Xem code — hãy tự viết trước', hide_solution: 'Ẩn lời giải',
    references: 'Tài liệu tham khảo', week_checklist: 'Checklist tuần',
    optional_badge: '⭐ Tùy chọn — làm sau khi vào rotation',
    modules: 'Các module', validated_against: 'Kế hoạch được đối chiếu với',
    validated_note: 'Chương trình và cách làm lab được đối chiếu với các nguồn uy tín sau:',
    weeks_count: '{n} tuần', progress: 'Hoàn thành {done}/{total} ({pct}%)', loading: 'Đang tải…',
    story: 'Vấn đề', intuition: 'Trực giác', analogy_breaks: 'Chỗ ẩn dụ không còn đúng',
    naming: 'Gọi tên các phần', foundations: 'Nền tảng từ DDIA', read_section: 'Đọc:',
    go_deeper: 'Đào sâu', recall: 'Nhớ lại', predict: 'Dự đoán trước', show_answer: 'Xem đáp án',
    ip_intro: 'Luyện nhớ lại và giải thích thành tiếng, không phải đọc lại. Câu hỏi lấy từ mọi tuần.',
    ip_framework: 'Khung trả lời', ip_story: 'Câu chuyện của bạn', ip_scenarios: 'Tình huống chéo chủ đề',
    ip_design: 'Checklist system design', ip_redflags: 'Lỗi hay mắc',
    ip_cards: 'Flashcard', ip_bank: 'Ngân hàng câu hỏi theo tuần', ip_no_qa: 'Chưa có câu hỏi.',
    cards_start: 'Bắt đầu ôn', cards_due: '{n} thẻ cần ôn', cards_none: 'Chưa có thẻ nào đến hạn — quay lại sau.',
    cards_know: 'Nhớ', cards_unsure: 'Mơ hồ', cards_forgot: 'Quên', cards_done: 'Đã xong phiên ôn.',
    cards_from: 'Từ {week}', cards_reveal: 'Xem đáp án',
  },
}

let I18N_LANG = 'en'
function i18nSetLang(l){ I18N_LANG = (l === 'vi') ? 'vi' : 'en' }
function i18nGetLang(){ return I18N_LANG }

function t(key, vars){
  const cur = I18N_UI[I18N_LANG] || I18N_UI.en
  let s = cur[key] !== undefined ? cur[key] : (I18N_UI.en[key] !== undefined ? I18N_UI.en[key] : key)
  if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])) })
  return s
}

// Overlay merge: strings are replaced; arrays align by index; KEEP keys never change.
function i18nMerge(base, ov){
  if (ov === undefined || ov === null) return base
  if (Array.isArray(base)) {
    if (!Array.isArray(ov)) return base
    return base.map((b, i) => i18nMerge(b, ov[i]))
  }
  if (base && typeof base === 'object') {
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) return base
    const out = {}
    Object.keys(base).forEach(k => { out[k] = I18N_KEEP.has(k) ? base[k] : i18nMerge(base[k], ov[k]) })
    return out
  }
  if (typeof base === 'string') return typeof ov === 'string' ? ov : base
  return base
}

function i18nLocalize(plan, overlays, lang){
  if (lang !== 'vi' || !overlays) return plan
  const modules = plan.modules.map(m => {
    const mo = overlays.modules && overlays.modules[m.id]
    const weeks = m.weeks.map(w => {
      const wo = mo && mo.weeks && mo.weeks[w.id]
      return wo ? i18nMerge(w, wo) : Object.assign({}, w, { _fallback: true })
    })
    const out = Object.assign({}, m, { weeks })
    if (mo && typeof mo.title === 'string') out.title = mo.title
    if (mo && typeof mo.desc === 'string') out.desc = mo.desc
    return out
  })
  return Object.assign({}, plan, {
    meta: i18nMerge(plan.meta, overlays.meta),
    quality_refs: i18nMerge(plan.quality_refs, overlays.quality_refs),
    interview: i18nMerge(plan.interview, overlays.interview),
    modules,
  })
}

function i18nShape(base, ov, path, out){
  if (ov === undefined || ov === null) return
  if (Array.isArray(base)) {
    if (!Array.isArray(ov)) { out.push(path + ': expected array'); return }
    if (base.length !== ov.length) out.push(path + ': length ' + ov.length + ' (vi) != ' + base.length + ' (en)')
    base.forEach((b, i) => i18nShape(b, ov[i], path + '[' + i + ']', out))
    return
  }
  if (base && typeof base === 'object') {
    if (typeof ov !== 'object' || Array.isArray(ov)) { out.push(path + ': expected object'); return }
    Object.keys(ov).forEach(k => {
      if (!(k in base)) { out.push(path + '.' + k + ': unknown key'); return }
      if (!I18N_KEEP.has(k)) i18nShape(base[k], ov[k], path + '.' + k, out)
    })
  }
}

function i18nValidate(plan, overlays){
  const out = []
  if (!overlays || !overlays.modules) return out
  Object.keys(overlays.modules).forEach(id => {
    const m = plan.modules.find(x => x.id === id)
    if (!m) { out.push('vi module "' + id + '": no such module'); return }
    const weeks = overlays.modules[id].weeks || {}
    Object.keys(weeks).forEach(wid => {
      const w = m.weeks.find(x => x.id === wid)
      if (!w) { out.push('vi week "' + wid + '": no such week in module ' + id); return }
      i18nShape(w, weeks[wid], wid, out)
    })
  })
  return out
}
```

- [ ] **Step 6: run tests, expect pass**

Run: `npm test`
Expected: PASS (6 tests).

---

### Task 2: build.js — inline scripts, load overlays, validate, dynamic counts

**Files:**
- Modify: `build.js`
- Create: `viz/.gitkeep`, `tests/build.test.mjs`

**Interfaces:**
- Consumes: `i18nValidate` from Task 1.
- Produces in `index.html`: globals `PLAN` (now includes optional `interview`), `PLAN_VI` (`{modules, meta?, quality_refs?, interview?}`), plus inlined `i18n.js`, optional `cards.js`, all `viz/*.js`.
- Overlay file conventions: `data/vi/_meta.js` → `{meta?, quality_refs?}`; `data/vi/_interview.js` → interview overlay (default export is the object itself); any other `data/vi/NN_x.js` → `{ id: "<moduleId>", title?, desc?, weeks: {...} }`.
- `data/interview.js` (optional, created in Task 5) default export becomes `PLAN.interview`.

- [ ] **Step 1: failing build test**

Create `tests/build.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './helpers.mjs'

test('build succeeds and embeds i18n + PLAN_VI', () => {
  const r = spawnSync('node', ['build.js'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  assert.ok(html.includes('function i18nMerge'))
  assert.ok(html.includes('const PLAN_VI'))
  const plan = JSON.parse(html.match(/const PLAN = (.*);\n/)[1])
  const n = plan.modules.flatMap(m => m.weeks).length
  assert.ok(plan.meta.subtitle.startsWith(`${n} weeks`))
})
```

Run: `npm test` → the new test FAILS (`const PLAN_VI` missing).

- [ ] **Step 2: edit build.js**

In `build.js` change the import line to add `statSync`:

```js
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'fs';
```
(unchanged — no new fs import needed; use `existsSync`/`readdirSync`.)

Replace the block from `// ── Assemble PLAN` through `console.log('✓ all module data files');` with:

```js
// ── Assemble PLAN ────────────────────────────────────────────────
const totalWeeks = modules.flatMap(m => m.weeks).length;

const interviewPath = join(HERE, 'data', 'interview.js');
const interview = existsSync(interviewPath) ? (await import('./data/interview.js')).default : undefined;

const PLAN = {
  meta: {
    title: "Backend Engineer Learning Plan",
    subtitle: `${totalWeeks} weeks · Java / Spring Boot · Banking platforms`,
    context: PLAN_CONTEXT,
  },
  quality_refs: QUALITY_REFS,
  modules,
  ...(interview ? { interview } : {})
};

// ── Vietnamese overlays (data/vi) ────────────────────────────────
const OVERLAYS = { modules: {} };
const viDir = join(HERE, 'data', 'vi');
if (existsSync(viDir)) {
  for (const f of readdirSync(viDir).filter(f => f.endsWith('.js')).sort()) {
    const ov = (await import(`./data/vi/${f}`)).default;
    if (f === '_meta.js') { if (ov.meta) OVERLAYS.meta = ov.meta; if (ov.quality_refs) OVERLAYS.quality_refs = ov.quality_refs; }
    else if (f === '_interview.js') OVERLAYS.interview = ov;
    else if (f.startsWith('_')) continue;
    else OVERLAYS.modules[ov.id] = ov;
  }
}
const i18nSrc = read('i18n.js');
const { i18nValidate } = new Function(`${i18nSrc}\nreturn { i18nValidate }`)();
const warnings = i18nValidate(PLAN, OVERLAYS);
warnings.forEach(w => console.warn('⚠ i18n: ' + w));
console.log(`✓ vi overlays: ${Object.keys(OVERLAYS.modules).length} module(s), ${warnings.length} warning(s)`);

const combined = `const PLAN = ${JSON.stringify(PLAN)};\nconst PLAN_VI = ${JSON.stringify(OVERLAYS)};`;
console.log('✓ all module data files');
```

The existing literal `context: "A hands-on ..."` and `quality_refs: [...]` in the old block must be moved to constants above the block. Before the replaced block, add (copying the exact existing strings from the old block — do not retype them):

```js
const PLAN_CONTEXT = /* exact existing meta.context string */;
const QUALITY_REFS = /* exact existing quality_refs array */;
```

Replace the "Validate hand-written scripts" block with:

```js
// ── Validate and gather hand-written scripts ─────────────────────
const renderer = read('renderer.js');
const baseViz  = read('interactive_visuals.js');
const css      = read('styles.css');
const cardsSrc = existsSync(join(HERE, 'cards.js')) ? read('cards.js') : '';
const vizDir = join(HERE, 'viz');
const vizFiles = existsSync(vizDir) ? readdirSync(vizDir).filter(f => f.endsWith('.js')).sort() : [];
const viz = [baseViz, ...vizFiles.map(f => read(`viz/${f}`))].join('\n');

check('i18n.js', i18nSrc);
if (cardsSrc) check('cards.js', cardsSrc);
check('renderer.js', renderer);
check('interactive_visuals.js + viz/*.js', viz);
```

In the HTML shell template, replace `${viz}\n${renderer}` with `${i18nSrc}\n${cardsSrc}\n${viz}\n${renderer}`, and change `<div class="sb-logo-sub">16 weeks · Java / Spring Boot</div>` to `<div class="sb-logo-sub" id="sb-logo-sub">${totalWeeks} weeks · Java / Spring Boot</div>`.

Create the empty directory marker: `viz/.gitkeep` (empty file).

- [ ] **Step 3: run tests**

Run: `npm test`
Expected: PASS (all). Also run `node build.js` and confirm output lists `✓ vi overlays: 0 module(s), 0 warning(s)` and `✅ Built`.

---

### Task 3: Renderer — language state, UI strings, switch, `weekHTML` refactor

**Files:**
- Modify: `renderer.js`, `styles.css`
- Create: `tests/renderer.test.mjs`

**Interfaces:**
- Consumes: `t`, `i18nSetLang`, `i18nGetLang`, `i18nLocalize` (Task 1); `PLAN`, `PLAN_VI` (Task 2).
- Produces (globals in `renderer.js`): `let PLAN_ACTIVE`, `applyLang(lang)`, `setLang(lang, btn)`, `rebuildAll()`, `weekHTML(week, mod)→string`, `buildContent()` (now delegating to `weekHTML`).

- [ ] **Step 1: failing tests**

Create `tests/renderer.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { load, browserStubs } from './helpers.mjs'

const week = {
  id: 'x-w1', num: 'Week 1', module: 'x', title: 'Title EN', subtitle: 'Sub EN', hours: 1,
  tagClasses: ['tag-db'], tagLabels: ['L'], objectives: ['obj EN'],
  labs: [{ num: 1, title: 'Lab EN', goal: 'Goal EN', explore: [{ text: 'step EN', code: 'echo hi', lang: 'bash' }], hints: [{ label: 'H', body: 'b' }] }],
  refs: [], checklist: ['c1'],
}
const mod = { id: 'x', title: 'Mod', color: '#123456', icon: 'X', desc: 'd', weeks: [week] }
const viOv = { modules: { x: { weeks: { 'x-w1': { title: 'Tiêu đề VI', labs: [{ title: 'Bài lab VI', goal: 'Mục tiêu VI' }] } } } } }

const env = (plan = { meta: { title: 'T', subtitle: 's', context: 'c' }, quality_refs: [], modules: [mod] }, vi = viOv) =>
  load(['i18n.js', 'renderer.js'], ['applyLang', 'weekHTML', 'buildOverview', 'PLAN_ACTIVE_GET', 't'],
    browserStubs({ PLAN: plan, PLAN_VI: vi }))

// renderer.js exposes PLAN_ACTIVE via a getter used only by tests
test('weekHTML renders English by default', () => {
  const { weekHTML, applyLang } = env()
  applyLang('en')
  const html = weekHTML(week, mod)
  assert.ok(html.includes('Title EN'))
  assert.ok(html.includes('Lab steps'))
  assert.ok(html.includes('id="x-w1"'))
  assert.ok(!html.includes('tag-en'))
})

test('applyLang(vi) swaps text, UI strings, keeps code', () => {
  const { weekHTML, applyLang, PLAN_ACTIVE_GET } = env()
  applyLang('vi')
  const w = PLAN_ACTIVE_GET().modules[0].weeks[0]
  const html = weekHTML(w, mod)
  assert.ok(html.includes('Tiêu đề VI'))
  assert.ok(html.includes('Bài lab VI'))
  assert.ok(html.includes('Các bước'))
  assert.ok(html.includes('echo hi'))
  assert.ok(!html.includes('tag-en'))
})

test('untranslated week in vi shows EN badge', () => {
  const { weekHTML, applyLang, PLAN_ACTIVE_GET } = env(undefined, { modules: {} })
  applyLang('vi')
  const html = weekHTML(PLAN_ACTIVE_GET().modules[0].weeks[0], mod)
  assert.ok(html.includes('tag-en'))
  assert.ok(html.includes('Title EN'))
})

test('overview shows dynamic week count, not a hard-coded number', () => {
  const { buildOverview, applyLang } = env()
  applyLang('en')
  let captured = ''
  const e = load(['i18n.js', 'renderer.js'], ['applyLang', 'buildOverview'], browserStubs({
    PLAN: { meta: { title: 'T', subtitle: 's', context: 'c' }, quality_refs: [], modules: [mod] }, PLAN_VI: null,
    document: { ...browserStubs().document, getElementById: () => ({ set innerHTML(v) { captured = v } }) },
  }))
  e.applyLang('en'); e.buildOverview()
  assert.ok(captured.includes('1 weeks'))
  assert.ok(!captured.includes('13 weeks'))
})
```

Run: `npm test` → FAIL (`weekHTML`/`applyLang` not defined).

- [ ] **Step 2: edit renderer.js — language state (top of file, after the Helpers header comment)**

Insert before `function esc`:

```js
// ── Language state ───────────────────────────────────────────
let PLAN_ACTIVE = PLAN
function PLAN_ACTIVE_GET(){ return PLAN_ACTIVE }   // test hook
function applyLang(lang){
  i18nSetLang(lang)
  PLAN_ACTIVE = i18nLocalize(PLAN, typeof PLAN_VI !== 'undefined' ? PLAN_VI : null, i18nGetLang())
  document.documentElement.lang = i18nGetLang()
  localStorage.setItem('pe-lang', i18nGetLang())
}
function enBadge(w){ return (i18nGetLang()==='vi' && w._fallback) ? '<span class="tag tag-en">EN</span>' : '' }
```

- [ ] **Step 3: edit renderer.js — replace hard-coded strings**

Apply these replacements (each `old` is unique in the file):

| in function | old | new |
|---|---|---|
| `revealBlock` | `Show code — write it yourself first\n    </button>` | `${t('show_code')}\n    </button>` |
| `labHTML` | `📦 Show complete solution — try it yourself first <span class="arr">▼</span>` | `📦 ${t('show_solution')} <span class="arr">▼</span>` |
| `labHTML` | `<p class="solution-note">Only look after a genuine attempt.</p>` | `<p class="solution-note">${t('solution_note')}</p>` |
| `labHTML` | `<div class="section-label">Lab steps</div>` | `<div class="section-label">${t('lab_steps')}</div>` |
| `labHTML` | `<div class="section-label">Hints</div>` | `<div class="section-label">${t('hints')}</div>` |
| `labHTML` | `<div class="section-label">Solution</div>` | `<div class="section-label">${t('solution')}</div>` |
| `refsHTML` | `<h3>References</h3>` | `<h3>${t('references')}</h3>` |
| `checklistHTML` | `<h3>Week checklist</h3>` | `<h3>${t('week_checklist')}</h3>` |
| `toggleReveal` | both `'<span class="rev-icon">🙈</span> Hide solution'` → `'<span class="rev-icon">🙈</span> ' + t('hide_solution')` and `'<span class="rev-icon">👁</span> Show code — write it yourself first'` → `'<span class="rev-icon">👁</span> ' + t('show_code')` | |
| `updateProgress` | ``el.textContent=`${done}/${total} complete (${Math.round(done/total*100)}%)` `` | `el.textContent=t('progress',{done,total,pct:total?Math.round(done/total*100):0})` |

Also in `toggleReveal` delete the two redundant lines that set `.rev-icon` text and `btn.lastChild.textContent` (they are overwritten by the `if (open) btn.innerHTML...` lines).

- [ ] **Step 4: edit renderer.js — replace `buildSidebar`**

Replace the whole function with:

```js
function buildSidebar(){
  const nav = document.getElementById('sidebar-nav')
  let html = ''
  PLAN_ACTIVE.modules.forEach(mod=>{
    html += `<div class="sb-group">
      <div class="sb-group-label" style="color:${mod.color}">${mod.title}</div>`
    mod.weeks.forEach(w=>{
      html += `<a class="sb-item${w.optional?' sb-optional':''}" href="#${w.id}">
        <span class="sb-dot" style="background:${mod.color}${w.optional?';opacity:.55':''}"></span>${w.num} · ${w.title}${w.optional?' <span style="font-size:9px;opacity:.7">(opt)</span>':''} ${enBadge(w)}
      </a>`
    })
    html += '</div>'
  })
  html += `<div class="sb-group"><a class="sb-item" href="#interview"><span class="sb-dot" style="background:var(--sb-muted)"></span>${t('interview_prep')}</a></div>`
  nav.innerHTML = html
  const old = document.querySelector('.theme-switcher')
  if (old) old.remove()
  const sw = document.createElement('div')
  sw.className = 'theme-switcher'
  const lang = i18nGetLang()
  sw.innerHTML = `
    <div class="theme-label">${t('language')}</div>
    <div class="lang-btns">
      <div class="lang-btn${lang==='en'?' active':''}" onclick="setLang('en')">EN</div>
      <div class="lang-btn${lang==='vi'?' active':''}" onclick="setLang('vi')">VI</div>
    </div>
    <div class="theme-label" style="margin-top:.6rem">${t('theme')}</div>
    <div class="theme-btns">
      <div class="theme-btn slate active" onclick="setTheme('slate',this)">Slate</div>
      <div class="theme-btn pink" onclick="setTheme('pink',this)" id="theme-btn-pink">✿ Pink</div>
      <div class="theme-btn dark" onclick="setTheme('dark',this)">Dark</div>
    </div>`
  document.querySelector('.sidebar').appendChild(sw)
  const sub = document.getElementById('sb-logo-sub')
  if (sub) sub.textContent = t('weeks_count', {n: PLAN_ACTIVE.modules.reduce((n,m)=>n+m.weeks.length,0)}) + ' · Java / Spring Boot'
}
```

- [ ] **Step 5: edit renderer.js — replace `buildContent` header/body with `weekHTML` + `buildContent`**

Replace the part of `buildContent` from `function buildContent(){` through the line `main.innerHTML = html` with:

```js
function weekHTML(week, mod){
  let html = `<div class="section-wrapper" id="${week.id}">`
  html += `<div class="week-header">
    <div class="week-accent" style="background:${mod.color}"></div>
    <div class="week-meta">
      <div class="week-num">${week.num} · ${mod.title}</div>
      <div class="week-title">${esc(week.title)} ${enBadge(week)}</div>
      <div class="week-subtitle">${esc(week.subtitle)}</div>
      <div class="week-tags">${week.tagClasses.map((c,i)=>tag(c,week.tagLabels[i])).join('')}${week.optional?`<span class="optional-badge">${t('optional_badge')}</span>`:''}</div>
    </div>
  </div>`
  html += `<h3>${t('what_you_learn')}</h3><ul>${week.objectives.map(o=>`<li>${o}</li>`).join('')}</ul>`
  if(week.ddia) html += callout('ddia',`📖 DDIA — ${week.ddia.chapter}`,`<p>${week.ddia.note}</p>`)
  if(week.diagram) html += diagramHTML(week.diagram)
  if(week.setup && week.setup.label){
    html += `<h3>${esc(week.setup.label)}</h3>`
    if(week.setup.note) html += `<p>${week.setup.note}</p>`
    if(week.setup.code) html += codeBlock(week.setup.code, week.setup.lang)
  } else if(week.setup){
    html += setupBlock(week.setup)
  }
  if(week.setup2 && week.setup2.label){
    html += `<h4>${esc(week.setup2.label)}</h4>`
    if(week.setup2.code) html += codeBlock(week.setup2.code, week.setup2.lang)
  }
  html += `<h3>${t('lab_exercises')}</h3>`
  week.labs.forEach(lab=>{ html += labHTML(lab, mod.color) })
  html += refsHTML(week.refs)
  html += checklistHTML(week.id, week.checklist)
  html += '</div>'
  return html
}

function buildContent(){
  const main = document.getElementById('main-content')
  let html = ''
  PLAN_ACTIVE.modules.forEach(mod=>{
    mod.weeks.forEach(week=>{ html += weekHTML(week, mod) })
  })
  main.innerHTML = html
```

(The rest of the old `buildContent` — the `// Mount interactive visualisations` block with `vizMap`/`multiViz` — stays unchanged right after `main.innerHTML = html`.)

- [ ] **Step 6: edit renderer.js — replace `buildOverview`**

```js
function buildOverview(){
  const el = document.getElementById('overview-content')
  const total = PLAN_ACTIVE.modules.reduce((n,m)=>n+m.weeks.length,0)
  const cards = PLAN_ACTIVE.modules.map(m=>`
    <div class="module-card">
      <div class="module-card-top">
        <div class="module-icon" style="background:${m.color}18;color:${m.color}">${m.icon}</div>
        <h4>${m.title} · ${t('weeks_count',{n:m.weeks.length})}</h4>
      </div>
      <p>${esc(m.desc)}</p>
      <div class="module-weeks">${m.weeks.map(w=>w.num+': '+w.title).join(' &middot; ')}</div>
    </div>`).join('')
  const qrefs = PLAN_ACTIVE.quality_refs.map(r=>`
    <div class="q-ref"><div class="q-dot"></div>
      <span><strong>${esc(r.name)}</strong> — ${esc(r.note)}</span>
    </div>`).join('')
  el.innerHTML = `
    <h1>${esc(PLAN_ACTIVE.meta.title)}</h1>
    <div class="week-tags" style="margin-bottom:1.5rem">
      <span class="tag tag-db">${t('weeks_count',{n:total})}</span>
      <span class="tag tag-java">Java / Spring Boot</span>
      <span class="tag tag-infra">Backbase · Banking</span>
    </div>
    <p>${esc(PLAN_ACTIVE.meta.context)}</p>
    <h3>${t('modules')}</h3><div class="module-grid">${cards}</div>
    <h3>${t('validated_against')}</h3>
    <p style="font-size:14px;color:var(--muted)">${t('validated_note')}</p>
    <div class="quality-bar">${qrefs}</div>`
}
```

- [ ] **Step 7: edit renderer.js — switch + boot**

Add before `document.addEventListener('DOMContentLoaded'`:

```js
function rebuildAll(){
  buildOverview(); buildSidebar(); buildContent(); initChecks(); initScrollSpy()
  setTheme(localStorage.getItem('pe-theme') || 'slate', null)
}
function setLang(lang){
  applyLang(lang)
  rebuildAll()
}
```

Replace the `DOMContentLoaded` body with:

```js
document.addEventListener('DOMContentLoaded',()=>{
  applyLang(localStorage.getItem('pe-lang') || 'en')
  rebuildAll()
})
```

Note: `initChecks` re-attaches listeners on freshly built checkboxes; `saved` is read once at load and updated on change, so state survives rebuilds.

- [ ] **Step 8: CSS for language switch and EN badge**

Append to `styles.css`:

```css
/* ── Language switch + fallback badge ── */
.lang-btns{display:flex;gap:6px}
.lang-btn{flex:1;padding:5px 0;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;text-align:center;border:1.5px solid #3a4a60;background:#2a3448;color:#90a8c8;transition:all .15s}
.lang-btn:hover,.lang-btn.active{background:#1a5fb4;color:#fff;border-color:#1a5fb4}
.tag-en{background:var(--bg3);color:var(--muted);font-size:10px;padding:1px 6px;margin-left:4px}
```

- [ ] **Step 9: run tests and build**

Run: `npm test` → PASS. Run: `node build.js` → `✅ Built`. Open `index.html` in a browser: sidebar shows EN/VI buttons; clicking VI switches UI chrome (all weeks show an "EN" badge because no overlays exist yet); clicking EN restores; refresh keeps the choice; no console errors; checklist ticks survive a language switch.

---

### Task 4: Learning-ladder blocks, week template, `week.viz` slots

**Files:**
- Modify: `renderer.js`, `styles.css`
- Create: `tests/blocks.test.mjs`

**Interfaces:**
- Consumes: `weekHTML`, `t`, `callout`, `esc`, `exploreItem` (Task 3 and existing).
- Week data schema (additive, all optional):
  - `story: string` (HTML allowed)
  - `intuition: { analogy: string, breaks?: string }`
  - `viz: string[]` — names of `VIZ` functions mounted into slots after intuition
  - `terms: [{ term, def, analogy? }]`
  - `ddiaFoundations: { chapter: string, ideas: string[], read?: string }`
  - `qa: [{ q, a }]`
  - explore step field `predict: { ask: string, answer: string }`
  - Inline tooltip markup usable inside any text: `<span class="term" data-def="definition">word</span>`
- Produces: `storyHTML(s)`, `intuitionHTML(i)`, `termsHTML(terms)`, `foundationsHTML(f)`, `qaHTML(qa)`, `predictHTML(p)`, `vizSlotsHTML(names)`, `mountVizSlots()`.
- Week render order becomes: header → objectives → story → intuition → viz slots → diagram → terms → ddiaFoundations → setup → labs → Go deeper (legacy `ddia` callout + refs) → Recall (`qa`) → checklist.

- [ ] **Step 1: failing tests**

Create `tests/blocks.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { load, browserStubs } from './helpers.mjs'

const week = {
  id: 'k-w1', num: 'Week 1', module: 'k', title: 'T', subtitle: 'S', hours: 1, tagClasses: ['tag-db'], tagLabels: ['L'],
  objectives: ['o'],
  story: 'Service B is down and A fails.',
  intuition: { analogy: 'A notebook you only append to.', breaks: 'A notebook has one reader.' },
  viz: ['demo-viz'],
  terms: [{ term: 'offset', def: 'Position of a message in a partition.', analogy: 'line number' }],
  ddiaFoundations: { chapter: 'Ch 3', ideas: ['Append-only logs are fast.'], read: 'Hash Indexes' },
  ddia: { chapter: 'Chapter 11', note: 'read it' },
  labs: [{ num: 1, title: 'L', explore: [{ text: 'Run it', predict: { ask: 'What will you see?', answer: 'Two rows.' }, code: 'echo 1', lang: 'bash' }] }],
  refs: [{ type: 'Doc', name: 'R', url: null, desc: 'd' }],
  qa: [{ q: 'What is an offset?', a: 'A position.' }],
  checklist: ['c'],
}
const mod = { id: 'k', title: 'Kafka', color: '#111111', icon: 'K', desc: 'd', weeks: [week] }
const api = () => load(['i18n.js', 'renderer.js'], ['weekHTML', 'predictHTML', 'qaHTML', 'applyLang'], browserStubs({ PLAN: { meta: {}, quality_refs: [], modules: [mod] }, PLAN_VI: null }))

test('ladder blocks render in the specified order', () => {
  const html = api().weekHTML(week, mod)
  const at = s => { const i = html.indexOf(s); assert.ok(i >= 0, 'missing: ' + s); return i }
  const order = ['Service B is down', 'A notebook you only append to', 'data-viz="demo-viz"', 'Position of a message', 'Append-only logs are fast', 'Lab exercises', 'Go deeper', 'Chapter 11', 'What is an offset?', 'Week checklist']
  const idx = order.map(at)
  assert.deepEqual([...idx].sort((a, b) => a - b), idx)
})

test('intuition shows where the analogy breaks', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.includes('Where the analogy breaks'))
  assert.ok(html.includes('A notebook has one reader.'))
})

test('predict step renders ask and a hidden answer', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.includes('Predict first'))
  assert.ok(html.includes('What will you see?'))
  assert.ok(html.includes('hint-body'))
  assert.ok(html.includes('Two rows.'))
})

test('legacy ddia callout no longer precedes the labs', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.indexOf('Chapter 11') > html.indexOf('Lab exercises'))
})

test('weeks without ladder blocks still render (backward compatible)', () => {
  const bare = { ...week, story: undefined, intuition: undefined, viz: undefined, terms: undefined, ddiaFoundations: undefined, qa: undefined }
  const html = api().weekHTML(bare, mod)
  assert.ok(html.includes('Lab exercises'))
  assert.ok(!html.includes('Recall'))
  assert.ok(!html.includes('The problem'))
})
```

Run: `npm test` → FAIL.

- [ ] **Step 2: block renderers in renderer.js**

Add after `checklistHTML`:

```js
// ── Learning-ladder blocks ───────────────────────────────────
function storyHTML(s){
  if(!s) return ''
  return `<div class="ladder story"><div class="ladder-label">${t('story')}</div><p>${s}</p></div>`
}
function intuitionHTML(i){
  if(!i) return ''
  return `<div class="ladder intuition"><div class="ladder-label">${t('intuition')}</div><p>${i.analogy}</p>${
    i.breaks ? `<div class="breaks"><div class="ladder-label">${t('analogy_breaks')}</div><p>${i.breaks}</p></div>` : ''}</div>`
}
function vizSlotsHTML(names){
  return (names||[]).map(n=>`<div class="viz-slot viz-container" data-viz="${esc(n)}"></div>`).join('')
}
function termsHTML(terms){
  if(!terms || !terms.length) return ''
  return `<h3>${t('naming')}</h3><div class="terms-grid">${terms.map(x=>`
    <div class="term-card"><strong>${esc(x.term)}</strong>${x.analogy?`<em>≈ ${esc(x.analogy)}</em><br>`:''}${x.def}</div>`).join('')}</div>`
}
function foundationsHTML(f){
  if(!f) return ''
  return callout('ddia', `📖 ${t('foundations')} — ${esc(f.chapter)}`,
    `<ul>${f.ideas.map(i=>`<li>${i}</li>`).join('')}</ul>${f.read?`<p><em>${t('read_section')} ${esc(f.read)}</em></p>`:''}`)
}
function qaHTML(qa){
  if(!qa || !qa.length) return ''
  return `<h3>${t('recall')}</h3><div class="qa-list">${qa.map(x=>`
    <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${x.q}</button>
    <div class="hint-body">${x.a}</div>`).join('')}</div>`
}
function predictHTML(p){
  if(!p) return ''
  return `<div class="predict-box"><div class="ladder-label">${t('predict')}</div><p>${p.ask}</p>
    <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${t('show_answer')}</button>
    <div class="hint-body">${p.answer}</div></div>`
}
function mountVizSlots(){
  document.querySelectorAll('.viz-slot').forEach(el=>{
    const name = el.getAttribute('data-viz')
    if (typeof VIZ !== 'undefined' && VIZ[name]) VIZ[name](el)
    else el.textContent = 'Missing visualisation: ' + name
  })
}
```

In `exploreItem`, change the inner assembly so predict sits between text and code:

```js
  let inner = `<div class="explore-text">${item.text}</div>`
  if(item.predict) inner += predictHTML(item.predict)
```
(replacing the single `let inner = ...` line; leave the rest.)

- [ ] **Step 3: new week order in `weekHTML`**

In `weekHTML` replace the section from the `// Objectives` line (`html += \`<h3>${t('what_you_learn')}...`) through `html += checklistHTML(...)` with:

```js
  html += `<h3>${t('what_you_learn')}</h3><ul>${week.objectives.map(o=>`<li>${o}</li>`).join('')}</ul>`
  html += storyHTML(week.story)
  html += intuitionHTML(week.intuition)
  html += vizSlotsHTML(week.viz)
  if(week.diagram) html += diagramHTML(week.diagram)
  html += termsHTML(week.terms)
  html += foundationsHTML(week.ddiaFoundations)
  if(week.setup && week.setup.label){
    html += `<h3>${esc(week.setup.label)}</h3>`
    if(week.setup.note) html += `<p>${week.setup.note}</p>`
    if(week.setup.code) html += codeBlock(week.setup.code, week.setup.lang)
  } else if(week.setup){
    html += setupBlock(week.setup)
  }
  if(week.setup2 && week.setup2.label){
    html += `<h4>${esc(week.setup2.label)}</h4>`
    if(week.setup2.code) html += codeBlock(week.setup2.code, week.setup2.lang)
  }
  html += `<h3>${t('lab_exercises')}</h3>`
  week.labs.forEach(lab=>{ html += labHTML(lab, mod.color) })
  const deeper = (week.ddia ? callout('ddia',`📖 DDIA — ${week.ddia.chapter}`,`<p>${week.ddia.note}</p>`) : '') + refsHTML(week.refs)
  if(deeper) html += `<h3>${t('go_deeper')}</h3>` + deeper
  html += qaHTML(week.qa)
  html += checklistHTML(week.id, week.checklist)
```
(Keep the preceding header block and the closing `html += '</div>'; return html`.) Note `refsHTML` already prints its own `<h3>References</h3>`; that is acceptable under "Go deeper".

In `buildContent`, add `mountVizSlots()` immediately after `main.innerHTML = html`.

- [ ] **Step 4: CSS**

Append to `styles.css`:

```css
/* ── Learning ladder ── */
.ladder{border-left:4px solid var(--accent);background:var(--bg2);border-radius:var(--radius);padding:.9rem 1.1rem;margin:1.25rem 0;font-size:14px;line-height:1.68}
.ladder-label{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:.35rem}
.ladder p{margin:0 0 .4rem;font-size:14px}
.ladder p:last-child{margin:0}
.ladder.story{border-color:var(--red)}
.ladder.intuition{border-color:var(--teal)}
.ladder .breaks{margin-top:.6rem;padding-top:.6rem;border-top:1px dashed var(--border2);color:var(--muted)}
.terms-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.6rem;margin:.75rem 0 1.25rem}
.term-card{background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);padding:.65rem .85rem;font-size:13px;line-height:1.55}
.term-card strong{display:block;font-size:14px;margin-bottom:.15rem}
.term-card em{color:var(--muted)}
.term{border-bottom:1px dotted var(--accent);cursor:help;position:relative}
.term:hover::after{content:attr(data-def);position:absolute;left:0;top:100%;z-index:20;width:260px;padding:.5rem .65rem;background:var(--text);color:var(--bg);border-radius:6px;font-size:12px;line-height:1.5;font-style:normal;font-weight:400}
.predict-box{border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:var(--radius);padding:.7rem .9rem;margin:.6rem 0;font-size:13.5px}
.predict-box .ladder-label{color:var(--amber)}
.qa-list{margin:.5rem 0 1.25rem}
.viz-slot{margin:1.25rem 0}
```

- [ ] **Step 5: run tests and build**

Run: `npm test` → PASS. Run: `node build.js`. Open `index.html`: existing weeks look unchanged except their DDIA callout now sits after the labs under "Go deeper"; no console errors.

---

### Task 5: Flashcard logic, Interview Prep data and page

**Files:**
- Create: `cards.js`, `data/interview.js`, `tests/cards.test.mjs`
- Modify: `renderer.js`, `styles.css`

**Interfaces:**
- Consumes: `PLAN_ACTIVE`, `t`, `esc`, `toggleHint` (earlier tasks); build picks up `data/interview.js` → `PLAN.interview` and `cards.js` automatically (Task 2).
- Produces (`cards.js`): `collectCards(plan)→[{id,q,a,weekId,weekTitle}]` (id = `${weekId}:${index}`), `cardsDue(cards, state, now)→cards[]` (new cards first, then lowest box), `cardGrade(state, id, grade, now)→newState` with grade `'know'|'unsure'|'forgot'`, `CARD_DAYS = {1:0, 2:2, 3:7}`.
- Produces (renderer): `interviewHTML()→string` (section `id="interview"`), `cardsStart()`, `cardsReveal()`, `cardsGrade(g)`.
- `PLAN.interview` shape: `{ framework:{title,intro,steps:[{label,text}],example}, story:{title,intro,fields:[{label,hint}]}, scenarios:[{title,prompt,hints:[string]}], designChecklist:[{label,items:[string]}], redFlags:[string] }`.

- [ ] **Step 1: failing tests**

Create `tests/cards.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './helpers.mjs'

const api = () => load(['cards.js'], ['collectCards', 'cardsDue', 'cardGrade', 'CARD_DAYS'])
const DAY = 86400000
const plan = { modules: [{ weeks: [
  { id: 'a-w1', title: 'A', qa: [{ q: 'q1', a: 'a1' }, { q: 'q2', a: 'a2' }] },
  { id: 'b-w2', title: 'B' },
] }] }

test('collectCards flattens qa with stable ids', () => {
  const cards = api().collectCards(plan)
  assert.equal(cards.length, 2)
  assert.equal(cards[1].id, 'a-w1:1')
  assert.equal(cards[0].weekTitle, 'A')
})

test('grading moves cards between boxes and schedules them', () => {
  const { cardGrade } = api()
  const now = 1000 * DAY
  let s = cardGrade({}, 'c', 'know', now)
  assert.equal(s.c.box, 2); assert.equal(s.c.due, now + 2 * DAY)
  s = cardGrade(s, 'c', 'know', now)
  assert.equal(s.c.box, 3); assert.equal(s.c.due, now + 7 * DAY)
  s = cardGrade(s, 'c', 'know', now)
  assert.equal(s.c.box, 3)
  s = cardGrade(s, 'c', 'unsure', now)
  assert.equal(s.c.box, 3)
  s = cardGrade(s, 'c', 'forgot', now)
  assert.equal(s.c.box, 1); assert.equal(s.c.due, now)
})

test('cardsDue returns new and due cards, lowest box first', () => {
  const { collectCards, cardsDue } = api()
  const cards = collectCards(plan)
  const now = 5000 * DAY
  const state = { 'a-w1:0': { box: 3, due: now + DAY }, 'a-w1:1': { box: 1, due: now - 1 } }
  const due = cardsDue(cards, state, now)
  assert.deepEqual(due.map(c => c.id), ['a-w1:1'])
  assert.deepEqual(cardsDue(cards, {}, now).map(c => c.id), ['a-w1:0', 'a-w1:1'])
})
```

Run: `npm test` → FAIL (no `cards.js`).

- [ ] **Step 2: implement `cards.js`**

```js
// ── Flashcards (Leitner, 3 boxes) — plain script inlined by build.js ──
const CARD_DAYS = { 1: 0, 2: 2, 3: 7 }

function collectCards(plan){
  const out = []
  plan.modules.forEach(m => m.weeks.forEach(w => (w.qa || []).forEach((x, i) => {
    out.push({ id: w.id + ':' + i, q: x.q, a: x.a, weekId: w.id, weekTitle: w.title })
  })))
  return out
}

function cardGrade(state, id, grade, now){
  const cur = state[id] || { box: 1, due: 0 }
  let box = cur.box
  if (grade === 'know') box = Math.min(3, box + 1)
  else if (grade === 'forgot') box = 1
  const next = Object.assign({}, state)
  next[id] = { box: box, due: now + CARD_DAYS[box] * 86400000 }
  return next
}

function cardsDue(cards, state, now){
  const boxOf = c => state[c.id] ? state[c.id].box : 0
  return cards.filter(c => !state[c.id] || state[c.id].due <= now)
    .sort((a, b) => boxOf(a) - boxOf(b))
}
```
(`sort` is stable in Node ≥ 11, so equal boxes keep original order.)

Run: `npm test` → cards tests PASS.

- [ ] **Step 3: Interview content (EN)**

Create `data/interview.js`:

```js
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
```

- [ ] **Step 4: Interview page + flashcards in renderer.js**

Add to `renderer.js` (before `rebuildAll`):

```js
// ── Interview Prep ───────────────────────────────────────────
const CARDS_KEY = 'pe-cards'
let cardsSession = null
function cardsState(){ try { return JSON.parse(localStorage.getItem(CARDS_KEY)||'{}') } catch(e){ return {} } }

function interviewHTML(){
  const iv = PLAN_ACTIVE.interview
  const cards = collectCards(PLAN_ACTIVE)
  let html = `<div class="section-wrapper" id="interview">
    <div class="week-header"><div class="week-accent" style="background:var(--accent)"></div>
    <div class="week-meta"><div class="week-title">${t('interview_prep')}</div><div class="week-subtitle">${t('ip_intro')}</div></div></div>`
  html += `<h3>${t('ip_cards')}</h3><div id="cards-area"></div>`
  if (iv) {
    html += `<h3>${esc(iv.framework.title)}</h3><p>${iv.framework.intro}</p>
      <div class="terms-grid">${iv.framework.steps.map(s=>`<div class="term-card"><strong>${esc(s.label)}</strong>${s.text}</div>`).join('')}</div>
      <div class="ladder intuition"><p>${iv.framework.example}</p></div>`
    html += `<h3>${esc(iv.story.title)}</h3><p>${iv.story.intro}</p>
      <div class="terms-grid">${iv.story.fields.map(f=>`<div class="term-card"><strong>${esc(f.label)}</strong><em>${f.hint}</em></div>`).join('')}</div>`
    html += `<h3>${t('ip_scenarios')}</h3><div class="qa-list">${iv.scenarios.map(s=>`
      <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${esc(s.title)}</button>
      <div class="hint-body"><p><strong>${s.prompt}</strong></p><ul>${s.hints.map(h=>`<li>${h}</li>`).join('')}</ul></div>`).join('')}</div>`
    html += `<h3>${t('ip_design')}</h3><div class="terms-grid">${iv.designChecklist.map(g=>`
      <div class="term-card"><strong>${esc(g.label)}</strong><ul>${g.items.map(i=>`<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>`
    html += `<h3>${t('ip_redflags')}</h3><ul>${iv.redFlags.map(r=>`<li>${r}</li>`).join('')}</ul>`
  }
  const byWeek = {}
  cards.forEach(c=>{ (byWeek[c.weekId] = byWeek[c.weekId] || {title:c.weekTitle, items:[]}).items.push(c) })
  html += `<h3>${t('ip_bank')}</h3>` + (cards.length
    ? Object.keys(byWeek).map(id=>`<h4>${esc(byWeek[id].title)}</h4><div class="qa-list">${byWeek[id].items.map(c=>`
        <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${c.q}</button><div class="hint-body">${c.a}</div>`).join('')}</div>`).join('')
    : `<p>${t('ip_no_qa')}</p>`)
  return html + '</div>'
}

function cardsRender(){
  const area = document.getElementById('cards-area')
  if (!area) return
  const cards = collectCards(PLAN_ACTIVE)
  const due = cardsDue(cards, cardsState(), Date.now())
  if (!cardsSession) {
    area.innerHTML = due.length
      ? `<p>${t('cards_due',{n:due.length})}</p><button class="fc-btn" onclick="cardsStart()">${t('cards_start')}</button>`
      : `<p>${t('cards_none')}</p>`
    return
  }
  const s = cardsSession
  if (s.idx >= s.queue.length) { cardsSession = null; area.innerHTML = `<p>${t('cards_done')}</p>`; return }
  const c = s.queue[s.idx]
  area.innerHTML = `<div class="fc">
    <div class="ladder-label">${t('cards_from',{week:esc(c.weekTitle)})} · ${s.idx+1}/${s.queue.length}</div>
    <div class="fc-q">${c.q}</div>
    ${s.revealed
      ? `<div class="fc-a">${c.a}</div><div class="fc-row">
          <button class="fc-btn good" onclick="cardsGrade('know')">${t('cards_know')}</button>
          <button class="fc-btn" onclick="cardsGrade('unsure')">${t('cards_unsure')}</button>
          <button class="fc-btn bad" onclick="cardsGrade('forgot')">${t('cards_forgot')}</button></div>`
      : `<button class="fc-btn" onclick="cardsReveal()">${t('cards_reveal')}</button>`}
  </div>`
}
function cardsStart(){
  const due = cardsDue(collectCards(PLAN_ACTIVE), cardsState(), Date.now())
  cardsSession = { queue: due, idx: 0, revealed: false }
  cardsRender()
}
function cardsReveal(){ cardsSession.revealed = true; cardsRender() }
function cardsGrade(g){
  const c = cardsSession.queue[cardsSession.idx]
  localStorage.setItem(CARDS_KEY, JSON.stringify(cardGrade(cardsState(), c.id, g, Date.now())))
  cardsSession.idx++; cardsSession.revealed = false
  cardsRender()
}
```

In `buildContent`, after the loop that concatenates weeks and before `main.innerHTML = html`, add `html += interviewHTML()`; after `mountVizSlots()` add `cardsRender()`. In `rebuildAll` nothing else changes (set `cardsSession = null` at its start).

Append to `styles.css`:

```css
/* ── Flashcards ── */
.fc{border:1px solid var(--border);border-radius:var(--radius);background:var(--bg2);padding:1rem 1.2rem;margin:.75rem 0}
.fc-q{font-size:16px;font-weight:600;margin:.4rem 0 .8rem}
.fc-a{font-size:14px;line-height:1.65;padding:.7rem .9rem;background:var(--bg);border-radius:var(--radius);margin-bottom:.8rem}
.fc-row{display:flex;gap:8px}
.fc-btn{padding:6px 14px;border-radius:6px;border:1.5px solid var(--border2);background:var(--bg);color:var(--text);font-size:13px;font-weight:600;cursor:pointer}
.fc-btn:hover{border-color:var(--accent)}
.fc-btn.good{border-color:var(--green);color:var(--green)}
.fc-btn.bad{border-color:var(--red);color:var(--red)}
```

- [ ] **Step 5: renderer test for interview page**

Append to `tests/blocks.test.mjs`:

```js
test('interviewHTML aggregates qa from all weeks and shows static sections', () => {
  const plan = { meta: {}, quality_refs: [], modules: [mod],
    interview: { framework: { title: 'FW', intro: 'i', steps: [{ label: 's', text: 't' }], example: 'e' }, story: { title: 'ST', intro: 'i', fields: [{ label: 'f', hint: 'h' }] }, scenarios: [{ title: 'SC', prompt: 'p', hints: ['h1'] }], designChecklist: [{ label: 'D', items: ['x'] }], redFlags: ['rf'] } }
  const e = load(['i18n.js', 'cards.js', 'renderer.js'], ['interviewHTML'], browserStubs({ PLAN: plan, PLAN_VI: null }))
  const html = e.interviewHTML()
  assert.ok(html.includes('id="interview"'))
  assert.ok(html.includes('What is an offset?'))
  assert.ok(html.includes('FW') && html.includes('SC') && html.includes('rf'))
})
```

- [ ] **Step 6: run tests and build**

Run: `npm test` → PASS. Run: `node build.js`. Open `index.html`: sidebar has "Interview Prep"; the page shows "Nothing due — come back later." (no `qa` yet) plus the static sections. To exercise flashcards temporarily, add a `qa` array to any one week in a scratch copy of the data, rebuild, review a card (all three grade buttons), reload and confirm state persisted in `pe-cards`, then remove the scratch data.

---

### Task 6: Cleanup — duplicate lab, CLAUDE.md, final verification

**Files:**
- Modify: `data/01_db.js`, `CLAUDE.md`

- [ ] **Step 1: verify the duplicated N+1 lab**

Run:

```bash
node -e "import('./data/01_db.js').then(m=>{const w=m.default.weeks.find(w=>w.id==='db-w3');console.log(w.labs.map((l,i)=>i+': '+l.num+' '+l.title+' '+JSON.stringify(l).length));const a=JSON.stringify(w.labs[2]),b=JSON.stringify(w.labs[3]);console.log('identical:',a===b)})"
```
Expected: 4 labs listed, the last two both titled "The N+1 problem — the most common ORM bug".

- [ ] **Step 2: remove the duplicate**

If `identical: true`: delete the second copy (the lab object starting at the second `num: 3, title: "The N+1 problem` — about line 911 — through its closing `},`) from `data/01_db.js`. If `identical: false`: keep the longer one (compare the printed lengths), delete the shorter, and tell the user which differences were dropped.

Run: `node build.js` → `✅ Built`; re-run the Step 1 command → 3 labs.

- [ ] **Step 3: update CLAUDE.md**

Edit `CLAUDE.md`:
- Architecture block: add `i18n.js`, `cards.js`, `viz/*.js`, `data/interview.js`, `data/vi/`, `tests/`; note `npm test`; note build inlines them.
- Replace the stale week tables with the real ids: db-w1–w4, java-w5–w6, spring-w7–w8, infra-w9–w13, net-w14–w15, design-w16.
- Document the additive week schema from Task 4 (`story`, `intuition`, `viz`, `terms`, `ddiaFoundations`, `qa`, explore `predict`) and the week render order.
- Document i18n: overlay location and shape, KEEP keys, index alignment rule, `build.js` warnings, `pe-lang`/`pe-cards` keys, "technical terms stay English".
- State that new simulations go in `viz/<name>.js` and are referenced from week data via `viz: ["name"]`, using `t()` for any user-visible text.

- [ ] **Step 4: final verification**

Run: `npm test` → all PASS. Run: `node build.js` → no `⚠ i18n` warnings, `✅ Built`.
Manual (browser, `index.html`): (1) language switch EN↔VI works, choice persists after reload, no console errors; (2) every existing week renders, DDIA callout now after labs; (3) existing interactive diagrams (btree, deadlock, gc, hpa, deploy) still mount and respond; (4) checklist ticks and the progress line survive a language switch; (5) Interview Prep page renders; (6) all three themes still look right.

---

## Self-review

- **Spec coverage:** week ladder blocks (Task 4), `predict` step (4), DDIA after labs + foundations block (4), i18n overlay + switch + validation + fallback badge (1–3), `viz/` split + `week.viz` (2, 4), Interview Prep + flashcards + aggregated qa (5), dynamic counts and duplicate lab fix (2–3, 6), CLAUDE.md (6). Not in this plan by design: new weeks, retrofit, VI translation of existing content, diagram conversions → Phase 1–3 plans. `data/vi/_meta.js` / `_interview.js` are consumed by build/runtime but their VI content is written in the Phase-2/3 translation plan.
- **Placeholders:** the only deferred copy is moving the existing `context`/`quality_refs` literals in `build.js` (explicit instruction to copy verbatim, not retype).
- **Consistency:** `i18nLocalize`/`i18nValidate`/`t` signatures match across Tasks 1–5; `weekHTML(week, mod)` introduced in Task 3 is the one extended in Task 4; `collectCards(plan)` takes the localized plan (`PLAN_ACTIVE`) in Task 5; `PLAN_ACTIVE_GET` is the test hook used by tests in Task 3.
