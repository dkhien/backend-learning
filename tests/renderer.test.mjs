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
  assert.ok(html.includes('Step 1 of 1'))
  assert.ok(html.includes('① Understand'))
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
  assert.ok(html.includes('Bước 1/1'))
  assert.ok(html.includes('① Hiểu bài') && html.includes('Xong ✓'))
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
  assert.ok(captured.includes('1 week'))
  assert.ok(!captured.includes('1 weeks'))
  assert.ok(!captured.includes('13 weeks'))
})

test('week count pluralises: n>1 uses weeks, vi uses tuần', () => {
  const two = { ...mod, weeks: [week, { ...week, id: 'x-w2' }] }
  let captured = ''
  const mk = () => load(['i18n.js', 'renderer.js'], ['applyLang', 'buildOverview'], browserStubs({
    PLAN: { meta: { title: 'T', subtitle: 's', context: 'c' }, quality_refs: [], modules: [two] }, PLAN_VI: null,
    document: { ...browserStubs().document, getElementById: () => ({ set innerHTML(v) { captured = v } }) },
  }))
  const e = mk(); e.applyLang('en'); e.buildOverview()
  assert.ok(captured.includes('2 weeks'))
  e.applyLang('vi'); e.buildOverview()
  assert.ok(captured.includes('2 tuần'))
})

test('labs heading carries the labs-h anchor class in vi (viz anchor is language independent)', () => {
  const { weekHTML, applyLang, PLAN_ACTIVE_GET } = env()
  applyLang('vi')
  const html = weekHTML(PLAN_ACTIVE_GET().modules[0].weeks[0], mod)
  assert.ok(html.includes('<h3 class="labs-h">Bài lab</h3>'))
})

test('esc escapes double quotes', () => {
  const { esc } = load(['i18n.js', 'renderer.js'], ['esc'], browserStubs())
  assert.equal(esc('a"b<'), 'a&quot;b&lt;')
})

test('weeks without ddia render references without a Go deeper heading', () => {
  const w = { ...week, refs: [{ type: 'Doc', name: 'R', url: null, desc: 'd' }] }
  const { weekHTML, applyLang } = env({ meta: {}, quality_refs: [], modules: [{ ...mod, weeks: [w] }] })
  applyLang('en')
  const html = weekHTML(w, mod)
  assert.ok(html.includes('References'))
  assert.ok(!html.includes('Go deeper'))
})
