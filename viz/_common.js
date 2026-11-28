// ── Shared helpers for viz/*.js (sorted first by build.js: "_" < letters) ──
// Contract for a simulation: VIZ.<name> = function(el){ el.innerHTML = vzShell(...); ... }
// - All user-visible text goes through t('key'); register keys with vzI18n(en, vi) (equal key sets!).
// - No external libraries. Use CSS variables / .vz-* classes so all three themes work.
// - Timers: use vzTick (stops itself when the element leaves the DOM, e.g. on language switch).
// - Guidance (docs/superpowers/guides/visual-guide.md): vzSteps (step strip), vzNext (NEXT line),
//   vzPrimary (the one pulsing button), vzFlash (highlight what changed), vzAutoplay (demo on first view).
//   The renderer calls vzGuide(el) after every mount: it pulses the first primary action + "Start here".

function vzI18n(en, vi){ Object.assign(I18N_UI.en, en); Object.assign(I18N_UI.vi, vi) }

function vzTick(el, fn, ms){
  const id = setInterval(() => { if (!el.isConnected) { clearInterval(id); return } fn() }, ms)
  return id
}

function vzSpeedMs(baseMs, speed){ return baseMs / ({ slow: 0.5, normal: 1, fast: 2 }[speed] || 1) }

function vzEsc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') }

// Standard frame: title, one-line "▶ Try", expect hidden in a disclosure, step strip + NEXT line slots, stage, caption.
function vzShell(title, bodyHTML, tryText, expectText){
  return `<div class="vz">
    <div class="vz-title">${title}</div>
    ${tryText ? `<div class="vz-try">▶ <strong>${t('vz_try')}</strong> ${tryText}</div>` : ''}
    ${expectText ? `<details class="vz-expect"><summary>${t('vz_see')}</summary>${expectText}</details>` : ''}
    <div class="vz-steps" hidden></div>
    <div class="vz-next" hidden aria-live="polite"></div>
    <div class="vz-stage">${bodyHTML}</div>
    <div class="vz-caption" aria-live="polite"><span class="vz-caption-label">${t('vz_happening')}</span> <span class="vz-caption-text"></span></div>
  </div>`
}
function vzCaption(el, html){ const c = el.querySelector('.vz-caption-text'); if (c) c.innerHTML = html }

// Play/pause/step/reset; speed buttons live behind a small "⚙" disclosure.
// Wire with data-vz="play|step|reset" and data-speed="slow|normal|fast".
function vzControls(opts){
  const o = opts || {}
  return `<div class="vz-controls">
    ${o.play ? `<button class="viz-btn" data-vz="play">${t('vz_play')}</button>` : ''}
    ${o.step ? `<button class="viz-btn" data-vz="step">${t('vz_step')}</button>` : ''}
    <button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button>
    ${o.speed ? `<details class="vz-speed"><summary title="${vzEsc(t('vz_speed'))}" aria-label="${vzEsc(t('vz_speed'))}">⚙</summary><span class="vz-speed-btns">${['slow','normal','fast'].map(s => `<button class="viz-btn${s==='normal'?' on':''}" data-speed="${s}">${t('vz_'+s)}</button>`).join('')}</span></details>` : ''}
  </div>`
}

// Find (or create just above the stage) a slot element of the given class.
function vzSlot(el, cls){
  let n = el.querySelector('.' + cls)
  if (n) return n
  n = document.createElement('div'); n.className = cls
  const stage = el.querySelector('.vz-stage')
  if (stage && stage.parentNode) stage.parentNode.insertBefore(n, stage)
  else el.insertBefore(n, el.firstChild)
  return n
}

// NEXT line: the single next action, e.g. vzNext(el, t('x_next_send')) → "Next: click <b>Send</b>". Empty hides it.
function vzNext(el, html){
  const n = vzSlot(el, 'vz-next')
  n.innerHTML = html ? `<span class="vz-next-label">${t('vz_next')}</span> ${html}` : ''
  if (html) n.removeAttribute('hidden'); else n.setAttribute('hidden', '')
  return n
}

// Step strip: numbered verb phrases, current highlighted, done ones ticked. Pure HTML part is vzStepsHTML.
function vzStepsHTML(labels, activeIdx){
  const a = typeof activeIdx === 'number' ? activeIdx : 0
  return `<ol class="vz-steps-list">${(labels || []).map((l, i) => {
    const st = i < a ? 'done' : i === a ? 'cur' : 'todo'
    return `<li class="vz-st ${st}"${st === 'cur' ? ' aria-current="step"' : ''}><span class="vz-st-n">${st === 'done' ? '✓' : i + 1}</span>${l}</li>`
  }).join('')}</ol>`
}
function vzSteps(el, labels, activeIdx){
  const n = vzSlot(el, 'vz-steps')
  n.innerHTML = vzStepsHTML(labels, activeIdx)
  n.removeAttribute('hidden')
  return n
}

// Mark the one recommended button (pulses); clears the previous one. Pass a button or a selector inside el.
function vzPrimary(el, buttonOrSelector){
  el.querySelectorAll('.vz-primary').forEach(b => b.classList.remove('vz-primary'))
  const b = typeof buttonOrSelector === 'string' ? el.querySelector(buttonOrSelector) : buttonOrSelector
  if (b && b.classList) b.classList.add('vz-primary')
  return b || null
}

// Brief highlight on the element that just changed so the eye goes there.
function vzFlash(elementOrSelector, root){
  const e = typeof elementOrSelector === 'string' ? (root || document).querySelector(elementOrSelector) : elementOrSelector
  if (!e || !e.classList) return
  e.classList.remove('vz-flash'); void e.offsetWidth; e.classList.add('vz-flash')
  setTimeout(() => e.classList.remove('vz-flash'), 900)
}

function vzReducedMotion(){
  try { return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false }
}

// Is this button a candidate first action? (not reset / speed / replay / copy)
function vzIsActionBtn(b){
  if (!b || b.disabled) return false
  const vz = b.getAttribute && b.getAttribute('data-vz')
  if (vz === 'reset' || vz === 'replay') return false
  if (b.hasAttribute && b.hasAttribute('data-speed')) return false
  if (b.classList && (b.classList.contains('viz-btn-reset') || b.classList.contains('copy-btn'))) return false
  if (b.closest && b.closest('.vz-speed')) return false
  return true
}
function vzFirstAction(el){
  const pick = sel => [...el.querySelectorAll(sel)].find(vzIsActionBtn)
  return el.querySelector('.vz-primary') || pick('[data-vz="step"]') || pick('[data-vz="play"]') || pick('.viz-btn') || pick('button')
}

// Renderer hook: pulse ring + "👆 Start here" bubble on the first primary action until the user clicks inside the viz.
// While a vzAutoplay demo is running, the guide waits and appears when the demo stops.
function vzGuide(el){
  if (!el || !el.querySelector) return
  if (el.__vzAuto && el.__vzAuto.running()) { el.__vzGuidePending = true; return }
  const b = vzFirstAction(el)
  if (!b) return
  vzPrimary(el, b)
  el.querySelectorAll('.vz-start-bubble').forEach(x => x.remove())
  const bub = document.createElement('span')
  bub.className = 'vz-start-bubble'; bub.setAttribute('aria-hidden', 'true'); bub.textContent = t('vz_start_here')
  b.classList.add('vz-start')
  if (b.insertAdjacentElement) b.insertAdjacentElement('afterend', bub)
  const done = () => {
    b.classList.remove('vz-start'); bub.remove()
    ;['click', 'change', 'keydown'].forEach(ev => el.removeEventListener(ev, done, true))
  }
  ;['click', 'change', 'keydown'].forEach(ev => el.addEventListener(ev, done, true))
}

// Autoplay the happy path once when the viz first scrolls into view.
// steps = [{ run(), caption?, ms? }]; opts = { ms=1700, delay=600, reset(), onStop(i, finished), next, replay=true }.
// Any click/tap/keypress inside el stops it instantly. Honours prefers-reduced-motion, pauses off-screen,
// stops for good when el leaves the DOM. Returns { start, stop, replay, running, index }.
function vzAutoplay(el, steps, opts){
  const o = Object.assign({ ms: 1700, delay: 600, replay: true }, opts || {})
  let i = 0, timer = null, on = false, visible = false, started = false
  const clear = () => { if (timer !== null) { clearTimeout(timer); timer = null } }
  const replayBtn = () => el.querySelector('.vz-replay')
  const showReplay = show => { const b = replayBtn(); if (b) { if (show) b.removeAttribute('hidden'); else b.setAttribute('hidden', '') } }
  function stop(finished){
    if (!on) return
    on = false; clear()
    showReplay(true)
    if (o.onStop) o.onStop(i, !!finished)
    if (el.__vzGuidePending) { el.__vzGuidePending = false; vzGuide(el) }
  }
  function tick(){
    timer = null
    if (!on) return
    if (!el.isConnected) { on = false; return }
    if (!visible) { timer = setTimeout(tick, 300); return }
    if (i >= steps.length) { stop(true); return }
    const s = steps[i]
    try { s.run && s.run() } catch (e) { on = false; throw e }
    if (s.caption) vzCaption(el, s.caption)
    i++
    timer = setTimeout(tick, s.ms || o.ms)
  }
  function start(){
    if (on || !steps || !steps.length) return
    on = true; started = true; i = 0
    showReplay(false)
    if (el.querySelector('.vz-start-bubble')) {   // the "Start here" guide waits for the demo to end
      el.querySelectorAll('.vz-start-bubble').forEach(x => x.remove())
      el.querySelectorAll('.vz-start').forEach(x => x.classList.remove('vz-start'))
      el.__vzGuidePending = true
    }
    vzNext(el, o.next || t('vz_demo'))
    timer = setTimeout(tick, o.delay)
  }
  function replay(){ stop(false); if (o.reset) o.reset(); start() }
  const ctl = { start, stop: () => stop(false), replay, running: () => on, index: () => i }
  el.__vzAuto = ctl
  const interrupt = ev => {
    if (!on) return
    if (ev.target && ev.target.closest && ev.target.closest('.vz-replay')) return
    stop(false)
  }
  ;['pointerdown', 'click', 'keydown'].forEach(ev => el.addEventListener(ev, interrupt, true))
  if (o.replay) {
    const row = el.querySelector('.vz-controls')
    if (row && !replayBtn()) {
      const b = document.createElement('button')
      b.className = 'viz-btn viz-btn-reset vz-replay'; b.setAttribute('data-vz', 'replay'); b.setAttribute('hidden', '')
      b.textContent = t('vz_replay')
      b.addEventListener('click', replay)
      row.appendChild(b)
    }
  }
  if (vzReducedMotion()) return ctl
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { visible = e.isIntersecting; if (visible && !started) start() })
      if (!el.isConnected) io.disconnect()
    }, { threshold: 0.35 })
    io.observe(el)
  } else { visible = true; start() }
  return ctl
}

vzI18n(
  { vz_try: 'Try:', vz_expect: 'Expect:', vz_see: 'What should I see?', vz_happening: "What's happening:", vz_next: 'Next:',
    vz_play: '▶ Play', vz_pause: '⏸ Pause', vz_step: 'Step ▸', vz_reset: '↺ Reset', vz_slow: 'Slow', vz_normal: 'Normal', vz_fast: 'Fast',
    vz_speed: 'Speed', vz_start_here: '👆 Start here', vz_replay: '↺ Watch again', vz_demo: 'Watching the demo… click anywhere to take over.' },
  { vz_try: 'Thử:', vz_expect: 'Kỳ vọng:', vz_see: 'Mình sẽ thấy gì?', vz_happening: 'Đang xảy ra:', vz_next: 'Tiếp theo:',
    vz_play: '▶ Chạy', vz_pause: '⏸ Tạm dừng', vz_step: 'Bước ▸', vz_reset: '↺ Đặt lại', vz_slow: 'Chậm', vz_normal: 'Thường', vz_fast: 'Nhanh',
    vz_speed: 'Tốc độ', vz_start_here: '👆 Bắt đầu ở đây', vz_replay: '↺ Xem lại', vz_demo: 'Đang chạy demo… bấm vào bất kỳ đâu để tự điều khiển.' }
)
