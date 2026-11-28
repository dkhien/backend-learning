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

// Minimal element for the guidance helpers: class/attr bookkeeping, listeners, lazily created children per selector.
function fakeEl() {
  const attrs = {}, classes = new Set(), kids = {}, listeners = {}
  const el = {
    innerHTML: '', textContent: '', isConnected: true, attrs, classes, listeners, kids,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle: (c, on) => { (on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c) } },
    setAttribute: (k, v) => { attrs[k] = String(v) }, removeAttribute: k => { delete attrs[k] }, getAttribute: k => attrs[k] ?? null, hasAttribute: k => k in attrs,
    addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn) }, removeEventListener() {},
    querySelector: s => (kids[s] || [null])[0], querySelectorAll: s => kids[s] || [],
    insertBefore() {}, appendChild() {}, firstChild: null,
  }
  return el
}

test('viz/_common.js guidance helpers: steps strip, NEXT line, primary, shell, controls', () => {
  const api = load(['i18n.js', 'viz/_common.js'], ['vzStepsHTML', 'vzNext', 'vzPrimary', 'vzShell', 'vzControls', 'vzIsActionBtn', 'I18N_UI'], { console, document: { createElement: fakeEl } })
  const s = api.vzStepsHTML(['Send', 'Kill', 'Read'], 1)
  assert.match(s, /vz-st done"><span class="vz-st-n">✓<\/span>Send/)
  assert.match(s, /vz-st cur" aria-current="step"><span class="vz-st-n">2<\/span>Kill/)
  assert.match(s, /vz-st todo"><span class="vz-st-n">3<\/span>Read/)
  const el = fakeEl(); const slot = fakeEl(); slot.attrs.hidden = ''; el.kids['.vz-next'] = [slot]
  api.vzNext(el, 'click <b>Send</b>')
  assert.ok(slot.innerHTML.includes('Next:') && slot.innerHTML.includes('<b>Send</b>') && !('hidden' in slot.attrs))
  api.vzNext(el, ''); assert.ok('hidden' in slot.attrs)
  const a = fakeEl(), b = fakeEl(); a.classes.add('vz-primary'); el.kids['.vz-primary'] = [a]
  api.vzPrimary(el, b)
  assert.ok(!a.classes.has('vz-primary') && b.classes.has('vz-primary'))
  const sh = api.vzShell('T', 'body', 'Do X', 'See Y')
  assert.match(sh, /<div class="vz-try">▶ <strong>Try:<\/strong> Do X<\/div>/)
  assert.match(sh, /<details class="vz-expect"><summary>What should I see\?<\/summary>See Y<\/details>/)
  assert.ok(sh.indexOf('vz-next') < sh.indexOf('vz-stage'))
  assert.match(api.vzControls({ speed: true }), /<details class="vz-speed"><summary[^>]*>⚙<\/summary>/)
  const reset = fakeEl(); reset.attrs['data-vz'] = 'reset'
  const speed = fakeEl(); speed.attrs['data-speed'] = 'fast'
  const go = fakeEl(); go.attrs['data-vz'] = 'step'
  assert.equal(api.vzIsActionBtn(reset), false); assert.equal(api.vzIsActionBtn(speed), false); assert.equal(api.vzIsActionBtn(go), true)
  for (const k of ['vz_see', 'vz_next', 'vz_start_here', 'vz_replay', 'vz_demo', 'vz_speed']) assert.ok(api.I18N_UI.en[k] && api.I18N_UI.vi[k], k)
})

test('vzAutoplay: starts when visible, runs steps on a timer, stops on any click', () => {
  const timers = []; let ioCb = null
  const stubs = {
    console, document: { createElement: fakeEl },
    setTimeout: fn => { timers.push(fn); return timers.length }, clearTimeout() {},
    IntersectionObserver: class { constructor(cb) { ioCb = cb } observe() {} disconnect() {} },
    window: { matchMedia: () => ({ matches: false }) },
  }
  const api = load(['i18n.js', 'viz/_common.js'], ['vzAutoplay'], stubs)
  const el = fakeEl(); el.kids['.vz-next'] = [fakeEl()]; el.kids['.vz-caption-text'] = [fakeEl()]
  const ran = []
  const ctl = api.vzAutoplay(el, [{ run: () => ran.push(1), caption: 'one' }, { run: () => ran.push(2) }, { run: () => ran.push(3) }])
  assert.equal(ctl.running(), false)
  ioCb([{ isIntersecting: true }])
  assert.equal(ctl.running(), true)
  assert.ok(el.kids['.vz-next'][0].innerHTML.includes('demo'))
  timers.shift()(); timers.shift()()
  assert.deepEqual(ran, [1, 2]); assert.equal(el.kids['.vz-caption-text'][0].innerHTML, 'one')
  el.listeners.click.forEach(f => f({ target: {} }))
  assert.equal(ctl.running(), false)
  const pending = timers.length; ioCb([{ isIntersecting: true }])
  assert.equal(ctl.running(), false, 'starts only once on first view')
  ctl.replay(); assert.equal(ctl.running(), true); assert.equal(ctl.index(), 0)
  assert.ok(timers.length > pending)
})

test('vzAutoplay honours prefers-reduced-motion (no autoplay)', () => {
  let observed = false
  const api = load(['i18n.js', 'viz/_common.js'], ['vzAutoplay'], {
    console, document: { createElement: fakeEl }, setTimeout: () => 0, clearTimeout() {},
    IntersectionObserver: class { observe() { observed = true } disconnect() {} }, window: { matchMedia: () => ({ matches: true }) },
  })
  const ctl = api.vzAutoplay(fakeEl(), [{ run() {} }])
  assert.equal(observed, false); assert.equal(ctl.running(), false)
})
