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
  assert.deepEqual([...due.map(c => c.id)], ['a-w1:1'])
  assert.deepEqual([...cardsDue(cards, {}, now).map(c => c.id)], ['a-w1:0', 'a-w1:1'])
})
