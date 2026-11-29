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
  plan.modules.forEach(m => {
    assert.ok(m.id, 'module has id')
    assert.ok(Array.isArray(m.weeks), `module ${m.id} has weeks array`)
    assert.ok(!('framework' in m), 'interview must not be a module')
  })
  const n = plan.modules.reduce((a, m) => a + m.weeks.length, 0)
  assert.equal(n, 22)
  assert.ok(plan.meta.subtitle.startsWith('22 weeks'))
  assert.ok(plan.interview, 'interview is kept as plan.interview')
})

test('every ref in built data has name and desc (url may be null)', () => {
  // Limitation: duplicate object keys in a data file (e.g. two `refs:`) cannot be
  // detected after evaluation, so this only checks the resulting shape.
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  const plan = JSON.parse(html.match(/const PLAN = (.*);\n/)[1].replace(/\\u003c/g, '<'))
  plan.modules.forEach(m => m.weeks.forEach(w => (w.refs || []).forEach(r => {
    assert.ok(r.name && r.desc, `${w.id}: ref needs name+desc: ${JSON.stringify(r).slice(0, 80)}`)
    assert.ok('url' in r, `${w.id}: ref needs url (or null)`)
  })))
})
