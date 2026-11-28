// ── Shared helpers for viz/*.js (sorted first by build.js: "_" < letters) ──
// Contract for a simulation: VIZ.<name> = function(el){ el.innerHTML = vzShell(...); ... }
// - All user-visible text goes through t('key'); register keys with vzI18n(en, vi) (equal key sets!).
// - No external libraries. Use CSS variables / .vz-* classes so all three themes work.
// - Timers: use vzTick (stops itself when the element leaves the DOM, e.g. on language switch).
// - Guidance (docs/superpowers/guides/visual-guide.md): vzSteps (step strip), vzNext (NEXT line),
//   vzPrimary (the one pulsing button), vzFlash (highlight what changed), vzAutoplay (manual Back/Next + opt-in Play demo).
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
  if (b.closest && (b.closest('.vz-speed') || b.closest('.vz-demo'))) return false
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

// Reading time for an animation the learner started themselves (a run that swaps captions on its own):
// max(2500 ms, 500 ms + 280 ms per word). vzSchedule turns a list of captions into start offsets.
function vzReadMs(text){ return Math.max(2500, 500 + 280 * vzWords(text)) }
function vzSchedule(captions, first){
  const out = []; let at = first == null ? 200 : first
  ;(captions || []).forEach(c => { out.push(at); at += vzReadMs(c) })
  return out
}
// Like vzTick, but every step waits vzReadMs(current caption) before the next one (clearInterval-compatible handle).
function vzPace(el, fn){
  const hold = () => { const c = el.querySelector && el.querySelector('.vz-caption-text'); return Date.now() + vzReadMs(c ? c.innerHTML : '') }
  let nextAt = hold()   // the caller has just shown the first caption
  const id = setInterval(() => {
    if (!el.isConnected) { clearInterval(id); return }
    const now = Date.now()
    if (now < nextAt) return
    fn()
    nextAt = hold()
  }, 150)
  return id
}

// ── Guided demo: manual first, Play only when the learner asks ──────────────────────────
// Words in a caption/HTML snippet, and the reading time we owe the learner per step.
function vzWords(html){
  const s = String(html == null ? '' : html).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').trim()
  return s ? s.split(/\s+/).length : 0
}
// Dwell before an automatic advance: max(4000 ms, 700 ms + 330 ms per word).
function vzDwellMs(text){ return Math.max(4000, 700 + 330 * vzWords(text)) }

// steps = [{ run(), caption?, key? }]  (run may return a Promise; `false` = refused, step not counted)
// opts  = { reset() (required), onStop(i, finished), sync (viz reports progress via ctl.notify/setIndex),
//           where() (current step index derived from the viz state), extraText() (extra words to read) }
// Nothing starts by itself: a control row (◀ Back · Next ▸ · ▶ Play demo) steps manually; ▶ Play advances
// automatically only after being pressed, waiting vzDwellMs(caption) per step; any click/key in the viz,
// scrolling it out of view or ⏸ Pause stops it. Back = reset() + silent replay of steps 0..i-2 (el.__vzSilent).
// prefers-reduced-motion: no Play button (manual only). Returns the controller.
function vzAutoplay(el, steps, opts){
  const o = Object.assign({}, opts || {})
  const n = (steps || []).length
  let i = 0, playing = false, paused = false, busy = false, diverged = false, visible = true, timer = null, tk = 0
  const reduced = vzReducedMotion()
  const clear = () => { if (timer !== null) { clearTimeout(timer); timer = null } }
  const $ = s => el.querySelector(s)
  let row = $('.vz-demo')
  if (!row) {
    row = vzSlot(el, 'vz-demo')
    row.className = 'vz-demo'
    row.innerHTML = `<button class="vz-demo-btn" data-demo="back">${t('vz_back')}</button>` +
      `<button class="vz-demo-btn vz-demo-next" data-demo="next">${t('vz_nextbtn')}</button>` +
      (reduced ? '' : `<button class="vz-demo-btn" data-demo="play">${t('vz_play_demo')}</button>`) +
      `<span class="vz-demo-pos" aria-live="polite"></span>` +
      `<button class="vz-demo-btn vz-replay" data-demo="replay" hidden>${t('vz_replay')}</button>`
  }
  const btn = k => row.querySelector(`[data-demo="${k}"]`)
  const setHidden = (b, h) => { if (b) { if (h) b.setAttribute('hidden', ''); else b.removeAttribute('hidden') } }
  const setDis = (b, d) => { if (b) { if (d) b.setAttribute('disabled', ''); else b.removeAttribute('disabled') } }
  function ui(){
    const fin = i >= n, bk = btn('back'), nx = btn('next'), pl = btn('play'), rp = btn('replay'), pos = row.querySelector('.vz-demo-pos')
    setHidden(bk, diverged); setHidden(nx, diverged); setHidden(pl, diverged || fin)
    setDis(bk, i === 0 && !busy); setDis(nx, busy || fin)
    if (pl) {
      pl.textContent = playing ? t('vz_pause') : paused ? t('vz_resume') : t('vz_play_demo')
      pl.classList.toggle('on', playing)
    }
    if (rp) { rp.textContent = fin && !diverged ? t('vz_done') + ' · ' + t('vz_replay') : t('vz_replay'); setHidden(rp, !(fin || diverged)) }
    if (pos) pos.textContent = diverged ? '' : Math.min(i, n) + ' / ' + n
  }
  function notifyStop(){ if (o.onStop) o.onStop(i, i >= n && !diverged); if (el.__vzGuidePending && !playing) { el.__vzGuidePending = false; vzGuide(el) } }
  // Apply steps[idx]; cb(ok) after it (and its returned promise) finished; ignored if superseded.
  function apply(idx, silent, cb){
    const s = steps[idx], my = tk
    el.__vzSilent = !!silent
    let r
    try { r = s.run && s.run() } catch (e) { el.__vzSilent = false; busy = false; throw e }
    const fin = v => {
      if (my !== tk) return
      el.__vzSilent = false
      if (s.caption) vzCaption(el, s.caption)
      cb(v !== false)
    }
    if (r && typeof r.then === 'function') r.then(fin, () => fin(false)); else fin(r)
  }
  function pause(){
    if (!playing) return
    playing = false; paused = i < n; clear(); ui(); notifyStop()
  }
  function readText(){
    const c = $('.vz-caption-text')
    return (c ? c.innerHTML : '') + ' ' + (o.extraText ? o.extraText() : '')
  }
  function runNext(cb){
    if (busy || i >= n || diverged) return
    busy = true; ui()
    apply(i, false, ok => {
      busy = false
      if (ok) i++
      ui()
      cb && cb(ok)
    })
  }
  function afterManual(){ if (i >= n) notifyStop(); else if (o.onStop) o.onStop(i, false) }
  function next(){ if (playing) pause(); runNext(afterManual) }
  function back(){
    pause(); clear(); tk++
    const target = Math.max(0, i - 1)
    busy = true; i = 0; diverged = false; el.__vzSilent = true
    try { if (o.reset) o.reset() } finally { el.__vzSilent = false }
    ui()
    const go = () => {
      if (i >= target) { busy = false; ui(); afterManual(); return }
      apply(i, true, ok => { if (ok) i++; else { busy = false; ui(); return } go() })
    }
    go()
  }
  function loop(){
    timer = null
    if (!playing) return
    if (!el.isConnected) { playing = false; return }
    if (i >= n) { finish(); return }
    runNext(ok => {
      if (!playing) return
      if (i >= n) { finish(); return }
      vzNext(el, t('vz_playing')); vzPrimary(el, null)
      timer = setTimeout(loop, ok ? vzDwellMs(readText()) : 600)
    })
  }
  function finish(){ playing = false; paused = false; clear(); ui(); notifyStop() }
  function play(){
    if (reduced || playing || !n) return
    if (i >= n || diverged) { restart(false); }
    playing = true; paused = false
    el.querySelectorAll('.vz-start-bubble').forEach(x => x.remove())
    el.querySelectorAll('.vz-start').forEach(x => x.classList.remove('vz-start'))
    ui(); loop()
  }
  function restart(thenPlay){
    playing = false; paused = false; clear(); tk++; busy = false; i = 0; diverged = false
    el.__vzSilent = true
    try { if (o.reset) o.reset() } finally { el.__vzSilent = false }
    ui(); afterManual()
    if (thenPlay) play()
  }
  const ctl = {
    start: play, play, pause, stop: pause, next, back, replay: () => restart(!reduced),
    running: () => playing, index: () => i, busy: () => busy, diverged: () => diverged,
    setIndex(k){ i = Math.max(0, Math.min(n, k)); ui() },
    diverge(){ if (!diverged) { diverged = true; pause(); ui() } },
    // The learner used the viz's own control for step key k: stay in sync if it is the expected one.
    notify(k){ if (diverged) return; if (steps[i] && steps[i].key === k) { i++; ui() } else ctl.diverge() }
  }
  el.__vzAuto = ctl
  row.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-demo]') : null
    if (!b) return
    ev.stopPropagation()
    const k = b.getAttribute('data-demo')
    if (k === 'next') next()
    else if (k === 'back') back()
    else if (k === 'play') { if (playing) pause(); else play() }
    else if (k === 'replay') restart(!reduced)
  })
  const interrupt = ev => {
    const tg = ev.target
    if (tg && tg.closest && tg.closest('.vz-demo')) return
    if (playing) pause()
    if (ev.type !== 'click' || !tg || !tg.closest) return
    if (tg.closest('[data-vz="reset"]')) { tk++; busy = false; i = 0; diverged = false; ui(); return }
    if (o.where) { setTimeout(() => { if (!diverged) { i = Math.max(0, Math.min(n, o.where())); ui() } }, 0); return }
    if (o.sync) return
    const own = tg.closest('button, select, input')
    if (own && !tg.closest('.kfv-bx') && !tg.closest('[data-term]')) ctl.diverge()
  }
  ;['pointerdown', 'click', 'keydown'].forEach(ev => el.addEventListener(ev, interrupt, true))
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { visible = e.isIntersecting; if (!visible && playing) pause() })
      if (!el.isConnected) io.disconnect()
    }, { threshold: 0.2 })
    io.observe(el)
  }
  ui()
  return ctl
}

vzI18n(
  { vz_try: 'Try:', vz_expect: 'Expect:', vz_see: 'What should I see?', vz_happening: "What's happening:", vz_next: 'Next:',
    vz_play: '▶ Play', vz_pause: '⏸ Pause', vz_step: 'Step ▸', vz_reset: '↺ Reset', vz_slow: 'Slow', vz_normal: 'Normal', vz_fast: 'Fast',
    vz_speed: 'Speed', vz_start_here: '👆 Start here', vz_replay: '↺ Watch again', vz_done: 'Done', vz_back: '◀ Back', vz_nextbtn: 'Next ▸', vz_play_demo: '▶ Play demo', vz_resume: '▶ Resume',
    vz_playing: 'Playing the demo. Press ⏸ Pause or click anywhere to take over.' },
  { vz_try: 'Thử:', vz_expect: 'Kỳ vọng:', vz_see: 'Mình sẽ thấy gì?', vz_happening: 'Đang xảy ra:', vz_next: 'Tiếp theo:',
    vz_play: '▶ Chạy', vz_pause: '⏸ Tạm dừng', vz_step: 'Bước ▸', vz_reset: '↺ Đặt lại', vz_slow: 'Chậm', vz_normal: 'Thường', vz_fast: 'Nhanh',
    vz_speed: 'Tốc độ', vz_start_here: '👆 Bắt đầu ở đây', vz_replay: '↺ Xem lại', vz_done: 'Xong', vz_back: '◀ Lùi', vz_nextbtn: 'Tiếp ▸', vz_play_demo: '▶ Chạy demo', vz_resume: '▶ Chạy tiếp',
    vz_playing: 'Đang chạy demo. Bấm ⏸ Tạm dừng hoặc bấm vào bất kỳ đâu để tự điều khiển.' }
)
