import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { load, ROOT } from './helpers.mjs'

const imp = f => import(pathToFileURL(join(ROOT, f)).href).then(m => m.default)
const dataFiles = readdirSync(join(ROOT, 'data')).filter(f => /^\d{2}_.+\.js$/.test(f)).sort()
const modules = await Promise.all(dataFiles.map(f => imp('data/' + f)))
const weeks = modules.flatMap(m => m.weeks.map(w => ({ ...w, _module: m.id })))
const viDir = join(ROOT, 'data', 'vi')
const overlays = { modules: {} }
if (existsSync(viDir)) for (const f of readdirSync(viDir).filter(f => f.endsWith('.js') && !f.startsWith('_'))) { const o = await imp('data/vi/' + f); overlays.modules[o.id] = o }
const i18n = load(['i18n.js'], ['i18nValidate', 'I18N_KEEP'])

// Weeks authored with the full learning ladder (must stay complete and fully translated).
const LADDER_WEEKS = ['kafka-w17', 'kafka-w18', 'rel-w19', 'obs-w20', 'infra-w9b', 'db-w1b']
const NO_DDIA_OK = ['infra-w9b']
const EXPECT_ALL = process.env.FULL === '1'

test('every module and week has required basics; ids unique', () => {
  const ids = new Set()
  for (const m of modules) { assert.ok(m.id && m.title && m.color && Array.isArray(m.weeks), 'module shape: ' + m.id) }
  for (const w of weeks) {
    assert.ok(!ids.has(w.id), 'duplicate week id ' + w.id); ids.add(w.id)
    for (const k of ['num', 'title', 'subtitle', 'objectives', 'labs', 'checklist']) assert.ok(w[k], `${w.id} missing ${k}`)
    assert.ok(w.labs.length > 0, w.id + ' has no labs')
  }
})

test('refs always have name and desc (url may be null)', () => {
  for (const w of weeks) for (const r of w.refs || []) { assert.ok(r.name && r.desc, `${w.id} bad ref ${JSON.stringify(r).slice(0, 60)}`); assert.ok('url' in r, `${w.id} ref needs url key`) }
})

test('no placeholder text in any week', () => {
  const bad = /\b(TODO|TBD|lorem ipsum|FIXME)\b/i
  for (const w of weeks) assert.ok(!bad.test(JSON.stringify(w)), w.id + ' contains placeholder text')
})

test('all VI overlays validate with zero warnings', () => {
  const plan = { modules }
  assert.deepEqual([...i18n.i18nValidate(plan, overlays)], [])
})

// completeness: every translatable string leaf of the base week has a VI string
function missing(base, ov, path, out, keep) {
  if (Array.isArray(base)) { base.forEach((b, i) => missing(b, ov && ov[i], `${path}[${i}]`, out, keep)); return }
  if (base && typeof base === 'object') { for (const k of Object.keys(base)) if (!keep.has(k)) missing(base[k], ov && ov[k], `${path}.${k}`, out, keep); return }
  if (typeof base === 'string' && base.trim().length >= 25) { if (typeof ov !== 'string' || ov.trim() === '' || ov === base) out.push(path) }
}
// ref names and term names stay English by design
const NON_PROSE = new Set([...i18n.I18N_KEEP, 'hours', 'num', 'optional', 'reveal', 'tagLabels', 'name', 'term'])

for (const id of LADDER_WEEKS) {
  const w = weeks.find(x => x.id === id)
  if (!w) { if (EXPECT_ALL) test(`${id} exists`, () => assert.fail('missing week ' + id)); continue }
  test(`${id}: ladder complete`, () => {
    assert.ok(w.story && w.story.length >= 80, 'story')
    assert.ok(w.intuition && w.intuition.analogy && w.intuition.breaks, 'intuition.analogy + breaks')
    assert.ok(Array.isArray(w.terms) && w.terms.length >= 4 && w.terms.every(t => t.term && t.def), 'terms >= 4')
    if (!NO_DDIA_OK.includes(id)) assert.ok(w.ddiaFoundations && w.ddiaFoundations.ideas.length >= 3 && w.ddiaFoundations.chapter, 'ddiaFoundations >= 3 ideas')
    assert.ok(Array.isArray(w.viz) && w.viz.length >= 1, 'viz')
    assert.ok(Array.isArray(w.qa) && w.qa.length >= 6 && w.qa.every(x => x.q && x.a), 'qa >= 6')
    assert.ok(w.objectives.length >= 4 && w.checklist.length >= 5 && (w.refs || []).length >= 3, 'objectives>=4, checklist>=5, refs>=3')
    assert.ok(w.labs.length >= 2, 'labs >= 2')
    for (const l of w.labs) { assert.ok(l.goal && l.explore.length >= 4, `lab ${l.num} needs goal and >=4 steps`) }
    const predicts = w.labs.flatMap(l => l.explore).filter(e => e && e.predict && e.predict.ask && e.predict.answer)
    assert.ok(predicts.length >= 2, 'at least 2 predict steps')
  })
  test(`${id}: viz names are registered by viz/*.js`, () => {
    const all = readdirSync(join(ROOT, 'viz')).filter(f => f.endsWith('.js')).map(f => readFileSync(join(ROOT, 'viz', f), 'utf8')).join('\n')
    for (const n of w.viz || []) assert.ok(new RegExp(`VIZ\\.${n.replace(/[-]/g, '\\$&')}\\s*=|VIZ\\[['"]${n}['"]\\]\\s*=|['"]?${n}['"]?\\s*\\(el\\)\\s*\\{`).test(all), `VIZ.${n} not defined in viz/*.js`)
  })
  test(`${id}: Vietnamese overlay is complete`, () => {
    const mo = overlays.modules[w._module]
    assert.ok(mo && mo.weeks && mo.weeks[id], 'no VI overlay for ' + id)
    const out = []; missing(w, mo.weeks[id], id, out, NON_PROSE)
    assert.deepEqual(out.slice(0, 15), [], `untranslated strings (${out.length}):`)
  })
}

test('code blocks inside lists keep their line breaks', () => {
  const css = readFileSync(join(ROOT, 'styles.css'), 'utf8')
  assert.match(css, /pre code\{[^}]*white-space:inherit!important/)
})
