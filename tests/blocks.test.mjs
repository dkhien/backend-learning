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
// Split the week into its three tab panels.
const panels = html => [0, 1, 2].map(i => {
  const s = html.indexOf(`id="k-w1-panel-${i}"`); assert.ok(s >= 0, 'missing panel ' + i)
  const e = i < 2 ? html.indexOf(`id="k-w1-panel-${i + 1}"`) : html.length
  return html.slice(s, e)
})

test('week = compact header, then 3 tabs; blocks live in the right panel and order', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.indexOf('role="tablist"') > html.indexOf('week-title'))
  const [u, lab, rev] = panels(html)
  const inOrder = (h, order) => { const idx = order.map(s => { const i = h.indexOf(s); assert.ok(i >= 0, 'missing: ' + s); return i }); assert.deepEqual([...idx].sort((a, b) => a - b), idx) }
  inOrder(u, ['Service B is down', 'A notebook you only append to', 'data-viz="demo-viz"', 'wk-legacy-anchor', 'term-chip', 'Position of a message', 'Append-only logs are fast'])
  inOrder(lab, ['Lab exercises', 'class="stepper', 'Run it'])
  inOrder(rev, ['What is an offset?', 'Week checklist', 'References', 'Go deeper', 'Chapter 11'])
  assert.ok(!u.includes('Run it') && !lab.includes('What is an offset?'))
  // panels 2 and 3 start hidden, tab 1 active
  assert.ok(!/id="k-w1-panel-0"[^>]*hidden/.test(html))
  assert.ok(/id="k-w1-panel-1"[^>]*hidden/.test(html) && /id="k-w1-panel-2"[^>]*hidden/.test(html))
  assert.ok(/id="k-w1-tab-0"[^>]*aria-selected="true"/.test(html))
})

test('objectives and tags are collapsed into a Goals disclosure; one time chip', () => {
  const html = api().weekHTML(week, mod)
  assert.match(html, /<details class="wk-goals"><summary>🎯 Goals \(1\)<\/summary>/)
  assert.ok(!html.includes('What you will learn'))
  assert.ok(html.includes('⏱ ~1 h'))
})

test('story is one callout line; DDIA foundations are a collapsed details', () => {
  const html = api().weekHTML(week, mod)
  assert.equal((html.match(/class="wk-story"/g) || []).length, 1)
  assert.match(html, /<details class="wk-why"><summary>📖 Why this matters \(DDIA Ch 3\)<\/summary>/)
})

test('intuition shows where the analogy breaks behind a tap-to-reveal chip', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.includes('Where the analogy breaks'))
  assert.match(html, /breaks-chip" aria-expanded="false"/)
  assert.match(html, /<div class="breaks-body" hidden>A notebook has one reader.<\/div>/)
})

test('predict step renders ask and a hidden answer', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.includes('Predict first'))
  assert.ok(html.includes('What will you see?'))
  assert.ok(html.includes('hint-body'))
  assert.ok(html.includes('Two rows.'))
})

test('legacy ddia callout is collapsed under Go deeper in the review tab', () => {
  const html = api().weekHTML(week, mod)
  assert.ok(html.indexOf('Chapter 11') > html.indexOf('Lab exercises'))
  assert.match(html, /<details class="wk-deeper"><summary>📖 Go deeper — DDIA Chapter 11<\/summary>/)
})

test('weeks without ladder blocks still render (backward compatible)', () => {
  const bare = { ...week, story: undefined, intuition: undefined, viz: undefined, terms: undefined, ddiaFoundations: undefined, qa: undefined }
  const html = api().weekHTML(bare, mod)
  assert.ok(html.includes('Lab exercises'))
  assert.ok(!html.includes('Recall'))
  assert.ok(!html.includes('The problem'))
})

test('interviewHTML aggregates qa from all weeks and shows static sections', () => {
  const plan = { meta: {}, quality_refs: [], modules: [mod],
    interview: { framework: { title: 'FW', intro: 'i', steps: [{ label: 's', text: 't' }], example: 'e' }, story: { title: 'ST', intro: 'i', fields: [{ label: 'f', hint: 'h' }] }, scenarios: [{ title: 'SC', prompt: 'p', hints: ['h1'] }], designChecklist: [{ label: 'D', items: ['x'] }], redFlags: ['rf'] } }
  const e = load(['i18n.js', 'cards.js', 'renderer.js'], ['interviewHTML'], browserStubs({ PLAN: plan, PLAN_VI: null }))
  const html = e.interviewHTML()
  assert.ok(html.includes('id="interview"'))
  assert.ok(html.includes('What is an offset?'))
  assert.ok(html.includes('FW') && html.includes('SC') && html.includes('rf'))
})
