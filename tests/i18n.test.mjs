import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './helpers.mjs'

const api = () => load(['i18n.js'], ['I18N_KEEP', 'I18N_UI', 't', 'i18nSetLang', 'i18nGetLang', 'i18nMerge', 'i18nLocalize', 'i18nValidate', 'i18nShape'])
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

test('i18nValidate does not throw on null / non-object module overlay', () => {
  const { i18nValidate } = api()
  const w1 = i18nValidate(plan(), { modules: { db: null } })
  assert.equal(w1.length, 1)
  assert.match(w1[0], /not an object/)
  assert.equal(i18nValidate(plan(), { modules: { db: 'x' } }).length, 1)
})

test('i18nShape warns on string-vs-object/array mismatch', () => {
  const { i18nShape } = api()
  const out = []
  i18nShape({ a: 'str', b: { c: 1 }, d: [1] }, { a: { x: 1 }, b: 'oops', d: 'oops' }, 'w', out)
  assert.equal(out.length, 3, J(out))
})

test('i18nLocalize merges quality_refs and interview overlays', () => {
  const { i18nLocalize } = api()
  const p = { ...plan(), interview: { title: 'Int', redFlags: ['rf'] } }
  const out = i18nLocalize(p, { modules: {}, quality_refs: [{ note: 'ghi chu A' }], interview: { title: 'Phong van', redFlags: ['co do'] } }, 'vi')
  assert.equal(out.quality_refs[0].note, 'ghi chu A')
  assert.equal(out.quality_refs[0].name, 'A')
  assert.equal(out.interview.title, 'Phong van')
  assert.deepEqual(J(out.interview.redFlags), J(['co do']))
})

test('weeks_count_one exists in both languages', () => {
  const { I18N_UI } = api()
  assert.ok(I18N_UI.en.weeks_count_one && I18N_UI.vi.weeks_count_one)
})
