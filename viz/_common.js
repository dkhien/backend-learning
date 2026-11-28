// ── Shared helpers for viz/*.js (sorted first by build.js: "_" < letters) ──
// Contract for a simulation: VIZ.<name> = function(el){ el.innerHTML = vzShell(...); ... }
// - All user-visible text goes through t('key'); register keys with vzI18n(en, vi) (equal key sets!).
// - No external libraries. Use CSS variables / .vz-* classes so all three themes work.
// - Timers: use vzTick (stops itself when the element leaves the DOM, e.g. on language switch).

function vzI18n(en, vi){ Object.assign(I18N_UI.en, en); Object.assign(I18N_UI.vi, vi) }

function vzTick(el, fn, ms){
  const id = setInterval(() => { if (!el.isConnected) { clearInterval(id); return } fn() }, ms)
  return id
}

function vzSpeedMs(baseMs, speed){ return baseMs / ({ slow: 0.5, normal: 1, fast: 2 }[speed] || 1) }

function vzEsc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') }

// Standard frame: title, body, live caption ("What's happening"), optional try/expect prompt.
function vzShell(title, bodyHTML, tryText, expectText){
  return `<div class="vz">
    <div class="vz-title">${title}</div>
    ${tryText ? `<div class="vz-try"><strong>${t('vz_try')}</strong> ${tryText}${expectText ? `<br><strong>${t('vz_expect')}</strong> ${expectText}` : ''}</div>` : ''}
    <div class="vz-stage">${bodyHTML}</div>
    <div class="vz-caption" aria-live="polite"><span class="vz-caption-label">${t('vz_happening')}</span> <span class="vz-caption-text"></span></div>
  </div>`
}
function vzCaption(el, html){ const c = el.querySelector('.vz-caption-text'); if (c) c.innerHTML = html }

// Play/pause/step/reset + speed control markup; wire with data-vz="play|step|reset" and data-speed="slow|normal|fast".
function vzControls(opts){
  const o = opts || {}
  return `<div class="vz-controls">
    ${o.play ? `<button class="viz-btn" data-vz="play">${t('vz_play')}</button>` : ''}
    ${o.step ? `<button class="viz-btn" data-vz="step">${t('vz_step')}</button>` : ''}
    <button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button>
    ${o.speed ? `<span class="vz-speed">${['slow','normal','fast'].map(s => `<button class="viz-btn${s==='normal'?' on':''}" data-speed="${s}">${t('vz_'+s)}</button>`).join('')}</span>` : ''}
  </div>`
}

vzI18n(
  { vz_try: 'Try this:', vz_expect: 'Expect:', vz_happening: "What's happening:", vz_play: '▶ Play', vz_pause: '⏸ Pause', vz_step: 'Step ▸', vz_reset: '↺ Reset', vz_slow: 'Slow', vz_normal: 'Normal', vz_fast: 'Fast' },
  { vz_try: 'Thử:', vz_expect: 'Kỳ vọng:', vz_happening: 'Đang xảy ra:', vz_play: '▶ Chạy', vz_pause: '⏸ Tạm dừng', vz_step: 'Bước ▸', vz_reset: '↺ Đặt lại', vz_slow: 'Chậm', vz_normal: 'Thường', vz_fast: 'Nhanh' }
)
