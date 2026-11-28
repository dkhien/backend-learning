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
  for (const k of ['vz_see', 'vz_next', 'vz_start_here', 'vz_replay', 'vz_playing', 'vz_back', 'vz_nextbtn', 'vz_play_demo', 'vz_resume', 'vz_done', 'vz_speed']) assert.ok(api.I18N_UI.en[k] && api.I18N_UI.vi[k], k)
})

function demoHarness({ reduced = false } = {}) {
  const timers = []
  const row = fakeEl()
  const btns = {}
  for (const k of ['back', 'next', 'play', 'replay']) { btns[k] = fakeEl(); row.kids[`[data-demo="${k}"]`] = [btns[k]] }
  row.kids['.vz-demo-pos'] = [fakeEl()]
  let ioCb = null
  const stubs = {
    console, document: { createElement: () => row },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length }, clearTimeout: () => { timers.length = 0 },
    IntersectionObserver: class { constructor(cb) { ioCb = cb } observe() {} disconnect() {} },
    window: { matchMedia: () => ({ matches: reduced }) },
  }
  const api = load(['i18n.js', 'viz/_common.js'], ['vzAutoplay', 'vzDwellMs', 'vzReadMs', 'vzWords', 'vzSchedule', 'I18N_UI'], stubs)
  const el = fakeEl(); const cap = fakeEl(); el.kids['.vz-caption-text'] = [cap]; el.kids['.vz-demo'] = []
  return { api, el, cap, row, btns, timers, io: () => ioCb }
}
const clickRow = (h, k) => h.row.listeners.click.forEach(f => f({ target: { closest: () => ({ getAttribute: () => k }) }, stopPropagation() {} }))

test('dwell calculation: max(4000, 700 + 330 x words), tags ignored', () => {
  const { api } = demoHarness()
  assert.equal(api.vzWords('One <b>two</b>  three&nbsp;four'), 4)
  assert.equal(api.vzDwellMs(''), 4000)
  assert.equal(api.vzDwellMs('a b c d e'), 4000)
  assert.equal(api.vzDwellMs(Array(20).fill('w').join(' ')), 700 + 330 * 20)
  assert.equal(api.vzDwellMs('<b>' + Array(10).fill('w').join(' ') + '</b>'), 4000)
  assert.equal(api.vzDwellMs(Array(11).fill('w').join(' ')), 700 + 330 * 11)
  assert.ok(api.vzReadMs('hi') >= 2500)
  const at = api.vzSchedule(['a b', Array(20).fill('w').join(' ')], 100)
  assert.equal(at[0], 100); assert.equal(at[1], 100 + 2500)
})

test('vzAutoplay never starts by itself: no timers, not running, even when it scrolls into view', () => {
  const h = demoHarness()
  const ran = []
  const ctl = h.api.vzAutoplay(h.el, [{ run: () => ran.push(1) }, { run: () => ran.push(2) }], { reset() {} })
  h.io() && h.io()([{ isIntersecting: true }])
  assert.equal(ctl.running(), false); assert.equal(h.timers.length, 0); assert.deepEqual(ran, []); assert.equal(ctl.index(), 0)
})

test('vzAutoplay: Next steps manually, Play waits the dwell per step, any click pauses, end shows Done', () => {
  const h = demoHarness()
  const ran = []
  const words = n => Array(n).fill('w').join(' ')
  const steps = [0, 1, 2].map(i => ({ run: () => { ran.push(i); h.cap.innerHTML = words(i === 0 ? 3 : 20) } }))
  const ctl = h.api.vzAutoplay(h.el, steps, { reset() {} })
  clickRow(h, 'next'); assert.deepEqual(ran, [0]); assert.equal(ctl.index(), 1); assert.equal(h.timers.length, 0)
  clickRow(h, 'play'); assert.equal(ctl.running(), true); assert.deepEqual(ran, [0, 1])
  assert.equal(h.timers.length, 1); assert.equal(h.timers[0].ms, 700 + 330 * 20, 'dwell from the 20-word caption')
  assert.ok(h.btns.play.textContent.includes('Pause'))
  h.el.listeners.click.forEach(f => f({ type: 'click', target: { closest: () => null } }))   // click inside the viz
  assert.equal(ctl.running(), false); assert.equal(h.timers.length, 0, 'pause clears the pending step')
  assert.ok(h.btns.play.textContent.includes('Resume'))
  clickRow(h, 'play'); assert.deepEqual(ran, [0, 1, 2]); assert.equal(ctl.running(), false, 'last step ends the demo')
  assert.ok(h.btns.replay.textContent.includes('Done') && !('hidden' in h.btns.replay.attrs))
  assert.ok('disabled' in h.btns.next.attrs)
})

test('vzAutoplay: Back = reset() then silent replay of steps 0..i-2', () => {
  const h = demoHarness()
  const log = []
  const steps = [0, 1, 2, 3].map(i => ({ run: () => { log.push(['run', i, !!h.el.__vzSilent]) } }))
  const ctl = h.api.vzAutoplay(h.el, steps, { reset: () => log.push(['reset', !!h.el.__vzSilent]) })
  for (let k = 0; k < 3; k++) clickRow(h, 'next')
  assert.equal(ctl.index(), 3); log.length = 0
  clickRow(h, 'back')
  assert.deepEqual(log, [['reset', true], ['run', 0, true], ['run', 1, true]])
  assert.equal(ctl.index(), 2); assert.equal(!!h.el.__vzSilent, false)
  clickRow(h, 'back'); clickRow(h, 'back'); assert.equal(ctl.index(), 0)
  assert.ok('disabled' in h.btns.back.attrs)
})

test('vzAutoplay: a run that refuses (false) is not counted; reduced motion hides Play', () => {
  const h = demoHarness()
  let ok = false
  const ctl = h.api.vzAutoplay(h.el, [{ run: () => (ok ? undefined : false) }], { reset() {} })
  clickRow(h, 'next'); assert.equal(ctl.index(), 0)
  ok = true; clickRow(h, 'next'); assert.equal(ctl.index(), 1)
  const r = demoHarness({ reduced: true })
  const c2 = r.api.vzAutoplay(r.el, [{ run() {} }], { reset() {} })
  c2.play(); assert.equal(c2.running(), false); assert.equal(r.timers.length, 0)
  assert.ok(!r.row.innerHTML.includes('data-demo="play"'))
})
