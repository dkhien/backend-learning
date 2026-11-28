import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, browserStubs } from './helpers.mjs'

before(() => {
  const r = spawnSync('node', ['build.js'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
})

test('built page boots in EN and VI and renders sections', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))
  const st = browserStubs()
  delete st.PLAN; delete st.PLAN_VI
  const store = {}
  st.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
  const mk = () => ({ style: {}, dataset: {}, children: [], innerHTML: '', textContent: '', classList: { toggle() {}, add() {}, remove() {} }, appendChild() {}, remove() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, insertBefore() {}, parentNode: { insertBefore() {} }, click() {}, querySelector: () => mk(), querySelectorAll: () => [] })
  const els = {}
  st.document.getElementById = id => (els[id] ||= mk())
  st.document.createElement = mk
  st.document.querySelector = s => (s === '.sidebar' ? mk() : null)
  st.window = st; st.setTimeout = () => 0; st.setInterval = () => 0; st.requestAnimationFrame = () => 0
  vm.createContext(st)
  vm.runInContext(js + '\n;globalThis.__r=rebuildAll;globalThis.__a=applyLang;globalThis.__plan=PLAN;globalThis.__ui={weekTab,weekTabKey,labToggle,stepGo,stepTo,stepAll,termChip,qaShow,qaGo,onWeekHash,UI_STATE};', st)
  const firstTitle = st.__plan.modules[0].weeks[0].title
  for (const lang of ['en', 'vi']) {
    assert.doesNotThrow(() => { st.__a(lang); st.__r() }, lang)
    assert.ok(els['main-content'].innerHTML.length > 1000, lang + ' main-content')
    assert.ok(els['overview-content'].innerHTML.includes('module-card'), lang + ' overview')
    assert.ok(els['sidebar-nav'].innerHTML.includes('sb-item'), lang + ' sidebar')
    assert.ok(els['main-content'].innerHTML.includes('id="interview"'), lang + ' interview section')
    assert.ok(els['main-content'].innerHTML.includes('role="tablist"'), lang + ' week tabs')
    const ui = st.__ui, wid = st.__plan.modules[0].weeks[0].id
    assert.doesNotThrow(() => {
      for (let k = 0; k < 3; k++) ui.weekTab(wid, k)
      ui.weekTabKey({ key: 'ArrowRight', preventDefault() {} }, wid, 0)
      ui.labToggle(wid, 1); ui.labToggle(wid, 0)
      ui.stepGo(wid, 0, 1); ui.stepGo(wid, 0, -1); ui.stepTo(wid, 0, 0); ui.stepAll(wid, 0)
      ui.termChip(wid, 0); ui.qaShow(wid); ui.qaGo(wid, 1); ui.onWeekHash()
    }, lang + ' interactions')
    assert.equal(ui.UI_STATE.tab[wid], 1)
  }
  assert.ok(els['sidebar-nav'].innerHTML.includes('href="#interview"'))
  assert.ok(typeof firstTitle === 'string' && els['main-content'].innerHTML.length > 0)
  st.__a('en'); st.__r()
  assert.ok(els['main-content'].innerHTML.includes(firstTitle.replace(/&/g, '&amp;')) || els['main-content'].innerHTML.includes(firstTitle))
})
