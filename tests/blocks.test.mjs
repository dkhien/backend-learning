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

test('interviewHTML aggregates qa from all weeks and shows static sections', () => {
  const plan = { meta: {}, quality_refs: [], modules: [mod],
    interview: { framework: { title: 'FW', intro: 'i', steps: [{ label: 's', text: 't' }], example: 'e' }, story: { title: 'ST', intro: 'i', fields: [{ label: 'f', hint: 'h' }] }, scenarios: [{ title: 'SC', prompt: 'p', hints: ['h1'] }], designChecklist: [{ label: 'D', items: ['x'] }], redFlags: ['rf'] } }
  const e = load(['i18n.js', 'cards.js', 'renderer.js'], ['interviewHTML'], browserStubs({ PLAN: plan, PLAN_VI: null }))
  const html = e.interviewHTML()
  assert.ok(html.includes('id="interview"'))
  assert.ok(html.includes('What is an offset?'))
  assert.ok(html.includes('FW') && html.includes('SC') && html.includes('rf'))
})
