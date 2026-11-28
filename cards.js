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
