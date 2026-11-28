import test from 'node:test'
import assert from 'node:assert/strict'
import { load, browserStubs } from './helpers.mjs'

const NAMES = ['tabsHTML', 'stepperHTML', 'stepDotsHTML', 'labHTML', 'termsHTML', 'qaHTML', 'setupBlock', 'refsHTML', 'clampIdx', 'nextTabIdx',
  'labSteps', 'applyLang', 'RENDER_UI', 'UI_STATE', 'weekHTML', 'weekTab', 'labToggle', 'stepGo', 'stepTo', 'stepAll', 'termChip', 'qaShow', 'qaGo']
const env = (extra) => load(['i18n.js', 'renderer.js'], NAMES, browserStubs(extra || {}))
const count = (s, re) => (s.match(re) || []).length

test('pure helpers: clampIdx and nextTabIdx', () => {
  const { clampIdx, nextTabIdx } = env()
  assert.equal(clampIdx(-3, 5), 0); assert.equal(clampIdx(9, 5), 4); assert.equal(clampIdx(2, 5), 2); assert.equal(clampIdx(3, 0), 0)
  assert.equal(nextTabIdx('ArrowRight', 2, 3), 0); assert.equal(nextTabIdx('ArrowLeft', 0, 3), 2)
  assert.equal(nextTabIdx('Home', 2, 3), 0); assert.equal(nextTabIdx('End', 0, 3), 2); assert.equal(nextTabIdx('a', 0, 3), -1)
})

test('renderer UI strings have EN/VI parity', () => {
  const { RENDER_UI } = env()
  assert.deepEqual(Object.keys(RENDER_UI.en).sort(), Object.keys(RENDER_UI.vi).sort())
})

test('tabsHTML: accessible tablist, one selected, VI labels', () => {
  const e = env()
  const h = e.tabsHTML('w', 1)
  assert.equal(count(h, /role="tab"/g), 3)
  assert.equal(count(h, /aria-selected="true"/g), 1)
  assert.match(h, /id="w-tab-1"[^>]*aria-selected="true" tabindex="0"/)
  assert.match(h, /onkeydown="weekTabKey\(event,'w',0\)"/)
  assert.ok(h.includes('② Do the lab'))
  e.applyLang('vi')
  assert.ok(e.tabsHTML('w', 0).includes('② Làm lab'))
})

test('stepperHTML: one current step, dots, back disabled at start, finish label on last', () => {
  const { stepperHTML } = env()
  const steps = [{ text: 'a', code: 'x', note: 'N1' }, { text: 'b' }, { text: 'c' }]
  const h = stepperHTML('w', 0, steps, { cur: 0 })
  assert.equal(count(h, /class="step-dot[ "]/g), 3)
  assert.equal(count(h, /explore-item step cur/g), 1)
  assert.match(h, /class="step-back"[^>]*disabled/)
  assert.ok(h.includes('Step 1 of 3') && h.includes('Done, next ▸') && h.includes('Show all steps'))
  assert.ok(h.indexOf('x</code>') < h.indexOf('N1'), 'note after code')
  const last = stepperHTML('w', 0, steps, { cur: 2, all: true, done: true, last: true })
  assert.ok(last.includes('Done ✓') && last.includes('stepper all') && last.includes('One step at a time'))
  assert.ok(last.includes('Go to ③ Review') && !/class="lab-done" hidden/.test(last))
  assert.ok(!/class="step-back"[^>]*disabled/.test(last))
})

test('labHTML: accordion header shows number, title, goal, step count; only first lab open', () => {
  const { labHTML } = env()
  const lab = { num: 2, title: 'T', goal: 'G', setup: { desc: 'boot it', steps: [{ code: 'up' }] }, explore: [{ text: 's1' }, 's2', { note: 'no text' }], hints: [{ label: 'H', body: 'b' }] }
  const open = labHTML(lab, '#123', 'w', 0, { setupOpen: true })
  assert.match(open, /class="lab-header" aria-expanded="true"/)
  assert.ok(open.includes('2 steps') && open.includes('>G<') && open.includes('>T'))
  assert.match(open, /<details class="setup-block" open>/)
  assert.ok(open.includes('copy'), 'setup code stays copyable')
  const closed = labHTML(lab, '#123', 'w', 1)
  assert.match(closed, /aria-expanded="false"/)
  assert.match(closed, /class="lab-body" id="w-lab-1-body" hidden/)
  assert.match(closed, /<details class="setup-block">/)
  assert.ok(closed.includes('hint-body'), 'hints stay collapsed toggles')
})

test('termsHTML: chips, definitions hidden below the row, no card grid', () => {
  const { termsHTML } = env()
  const h = termsHTML([{ term: 'offset', def: 'D1' }, { term: 'lag', def: 'D2', analogy: 'queue' }], 'w')
  assert.equal(count(h, /class="term-chip"/g), 2)
  assert.equal(count(h, /class="term-def" data-i="\d" hidden/g), 2)
  assert.ok(!h.includes('terms-grid') && !h.includes('term-card'))
  assert.ok(h.lastIndexOf('term-chip') < h.indexOf('term-def'))
})

test('qaHTML: one flip card visible, answer hidden, counter and nav', () => {
  const { qaHTML } = env()
  const h = qaHTML([{ q: 'Q1', a: 'A1' }, { q: 'Q2', a: 'A2' }], 'w')
  assert.ok(h.includes('Card 1 of 2'))
  assert.match(h, /class="qa-card" data-i="0">/)
  assert.match(h, /class="qa-card" data-i="1" hidden/)
  assert.equal(count(h, /class="fc-a qa-a" hidden/g), 2)
  assert.match(h, /qa-prev"[^>]*disabled/)
  assert.ok(!/qa-next"[^>]*disabled/.test(h))
})

test('refsHTML is a compact list', () => {
  const { refsHTML } = env()
  const h = refsHTML([{ type: 'Doc', name: 'N', url: 'https://x', desc: 'd' }])
  assert.ok(h.includes('class="refs-list"') && h.includes('rel="noopener"'))
})

// Tiny DOM: elements by id with class/attr bookkeeping, enough for the interaction functions.
function fakeDom() {
  const mk = (cls = '') => {
    const attrs = {}, classes = new Set(cls.split(' ').filter(Boolean)), kids = {}
    const el = {
      attrs, classes, textContent: '', disabled: false,
      classList: { toggle: (c, on) => { (on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c) }, add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      setAttribute: (k, v) => { attrs[k] = String(v) }, removeAttribute: k => { delete attrs[k] }, getAttribute: k => attrs[k] ?? null,
      get hidden() { return 'hidden' in attrs },
      querySelector: s => (kids[s] ||= [mk()])[0], querySelectorAll: s => kids[s] || [], _kids: kids,
    }
    return el
  }
  const els = {}
  return { mk, els, document: { getElementById: id => els[id] || null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: mk(), createElement: () => mk(), body: mk() } }
}

test('interaction functions update in-memory state and the DOM', () => {
  const d = fakeDom()
  for (let k = 0; k < 3; k++) { d.els[`w-tab-${k}`] = d.mk(); d.els[`w-panel-${k}`] = d.mk() }
  const lab0 = d.mk(); lab0._kids['.step'] = [d.mk('step cur'), d.mk('step'), d.mk('step')]; d.els['w-lab-0'] = lab0
  d.els['w-lab-1'] = d.mk()
  const qa = d.mk(); qa._kids['.qa-card'] = [d.mk(), d.mk()]; d.els['w-qa'] = qa
  const terms = d.mk(); terms._kids['.term-chip'] = [d.mk(), d.mk()]; terms._kids['.term-def'] = [d.mk(), d.mk()]; d.els['w-terms'] = terms
  const e = env({ document: d.document })
  e.weekTab('w', 2)
  assert.equal(e.UI_STATE.tab.w, 2)
  assert.ok(d.els['w-panel-0'].hidden && !d.els['w-panel-2'].hidden)
  assert.equal(d.els['w-tab-2'].attrs['aria-selected'], 'true')
  e.stepGo('w', 0, 1)
  assert.equal(e.UI_STATE.step['w:0'], 1)
  assert.ok(lab0._kids['.step'][1].classes.has('cur') && !lab0._kids['.step'][0].classes.has('cur'))
  e.stepGo('w', 0, 1); e.stepGo('w', 0, 1)
  assert.equal(e.UI_STATE.done['w:0'], true)
  e.stepGo('w', 0, -1); assert.equal(e.UI_STATE.step['w:0'], 1); assert.equal(e.UI_STATE.done['w:0'], false)
  e.stepAll('w', 0); assert.equal(e.UI_STATE.all['w:0'], true)
  e.labToggle('w', 1); assert.equal(e.UI_STATE.lab.w, 1); e.labToggle('w', 1); assert.equal(e.UI_STATE.lab.w, -1)
  e.termChip('w', 1); assert.ok(!terms._kids['.term-def'][1].hidden && terms._kids['.term-def'][0].hidden)
  e.termChip('w', 1); assert.ok(terms._kids['.term-def'][1].hidden)
  e.qaShow('w'); assert.equal(e.UI_STATE.qaShown.w, true)
  e.qaGo('w', 1); assert.equal(e.UI_STATE.qa.w, 1); assert.equal(e.UI_STATE.qaShown.w, false)
  assert.ok(qa._kids['.qa-card'][0].hidden && !qa._kids['.qa-card'][1].hidden)
})

test('weekHTML re-renders with remembered in-memory state (e.g. after language switch)', () => {
  const week = { id: 'z', num: 'W', title: 'T', subtitle: 'S', tagClasses: [], tagLabels: [], objectives: [], checklist: ['c'],
    labs: [{ num: 1, title: 'A', explore: ['x', 'y'] }, { num: 2, title: 'B', explore: ['z'] }] }
  const e = env()
  e.UI_STATE.tab.z = 1; e.UI_STATE.lab.z = 1
  const h = e.weekHTML(week, { title: 'M', color: '#000' })
  assert.match(h, /id="z-tab-1"[^>]*aria-selected="true"/)
  assert.ok(!/id="z-panel-1"[^>]*hidden/.test(h))
  assert.match(h, /id="z-lab-0-body" hidden/)
  assert.ok(!/id="z-lab-1-body" hidden/.test(h))
})
