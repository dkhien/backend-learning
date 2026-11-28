import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { load, ROOT } from './helpers.mjs'

// Universal stub: any property is another stub; calls return stubs; iteration yields nothing.
function stub() {
  const f = function () {}
  return new Proxy(f, {
    get: (t, p) => (p === Symbol.iterator ? function* () {} : p === Symbol.toPrimitive ? () => '' : p === 'length' ? 0 : p === 'isConnected' ? true : stub()),
    apply: () => stub(), set: () => true,
  })
}
function stubEl() {
  const store = { innerHTML: '', isConnected: true }
  return new Proxy(store, { get: (t, p) => (p in t ? t[p] : stub()), set: (t, p, v) => { t[p] = v; return true } })
}

const vizFiles = readdirSync(join(ROOT, 'viz')).filter(f => f.endsWith('.js') && !f.startsWith('_'))

for (const f of vizFiles) {
  test(`viz/${f}: registers VIZ functions that mount in en and vi, with i18n key parity`, () => {
    const VIZ = {}
    const timers = []
    const stubs = {
      console, VIZ, document: stub(), window: stub(), localStorage: { getItem: () => null, setItem() {} },
      setInterval: (fn) => { timers.push(fn); return timers.length }, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
      requestAnimationFrame: () => 0, performance: { now: () => 0 },
    }
    const api = load(['i18n.js', 'viz/_common.js', `viz/${f}`], ['I18N_UI', 'i18nSetLang'], stubs)
    const names = Object.keys(VIZ)
    assert.ok(names.length > 0, `viz/${f} registers no VIZ.<name>`)
    const missingVi = Object.keys(api.I18N_UI.en).filter(k => !(k in api.I18N_UI.vi))
    const missingEn = Object.keys(api.I18N_UI.vi).filter(k => !(k in api.I18N_UI.en))
    assert.deepEqual([...missingVi], [], 'en keys without vi')
    assert.deepEqual([...missingEn], [], 'vi keys without en')
    for (const lang of ['en', 'vi']) {
      api.i18nSetLang(lang)
      for (const n of names) {
        assert.equal(typeof VIZ[n], 'function', `VIZ.${n} must be a function`)
        const el = stubEl()
        VIZ[n](el)
        assert.ok(String(el.innerHTML).length > 50, `VIZ.${n} (${lang}) rendered no markup`)
        for (const tick of timers) tick() // run any interval callback once: must not throw
      }
    }
  })
}

test('viz/_common.js helpers behave', () => {
  const api = load(['i18n.js', 'viz/_common.js'], ['vzShell', 'vzSpeedMs', 'vzEsc', 'vzControls', 'I18N_UI'], { console })
  assert.ok(api.vzShell('T', '<b>x</b>').includes('vz-caption'))
  assert.equal(api.vzSpeedMs(1000, 'fast'), 500)
  assert.equal(api.vzSpeedMs(1000, 'slow'), 2000)
  assert.equal(api.vzEsc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;')
  assert.ok(api.vzControls({ play: true, step: true, speed: true }).includes('data-speed="fast"'))
})
