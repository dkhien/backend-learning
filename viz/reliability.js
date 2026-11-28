// ── Reliability simulations (rel-w19) ─────────────────────────────
// rel-breaker     retry storm, backoff + jitter, circuit breaker state machine
// rel-idempotency two requests racing on one idempotency key; crash + lease recovery
// rel-outbox      dual write vs transactional outbox; relay crash; inbox dedupe
// rel-saga        order → payment → inventory → shipping with compensations
;(function(){

// ── small shared helpers (local to this file) ──
function relBtn(act, val, label, on, cls){
  return `<button type="button" class="viz-btn${on ? ' on' : ''}${cls ? ' ' + cls : ''}" data-act="${act}"` +
    `${val !== undefined ? ` data-val="${val}"` : ''} aria-pressed="${on ? 'true' : 'false'}">${label}</button>`
}
function relRow(html){ return `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 .6rem">${html}</div>` }
function relBox(title, inner){
  return `<div style="flex:1 1 200px;min-width:0;border:1px solid var(--border);border-radius:8px;padding:.5rem .6rem;background:var(--bg2)">` +
    `<div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:.3rem">${title}</div>${inner}</div>`
}
function relCode(s){ return `<code style="display:block;white-space:pre-wrap;font-size:11px;line-height:1.45;margin-top:3px;color:var(--text)">${vzEsc(s)}</code>` }
function relBanner(ok, html){
  return `<div role="status" style="margin-top:.6rem;padding:.45rem .7rem;border-radius:6px;font-size:13px;font-weight:700;` +
    `border:1px solid var(${ok ? '--green-lt' : '--red-lt'});background:var(${ok ? '--green-bg' : '--red-bg'});color:var(${ok ? '--green' : '--red'})">${html}</div>`
}
// play/pause driver around vzTick; stepFn returns false when there is nothing left to do
function relPlayer(el, stepFn, baseMs){
  const P = { id: null, speed: 'normal' }
  function label(){ const b = el.querySelector('[data-vz="play"]'); if (b) b.textContent = P.id ? t('vz_pause') : t('vz_play') }
  P.stop = function(){ if (P.id) { clearInterval(P.id); P.id = null } label() }
  P.start = function(){
    if (P.id) clearInterval(P.id)
    P.id = vzTick(el, function(){ if (stepFn() === false) P.stop() }, vzSpeedMs(baseMs, P.speed))
    label()
  }
  P.toggle = function(){ if (P.id) P.stop(); else P.start() }
  P.setSpeed = function(s){
    P.speed = s
    el.querySelectorAll('[data-speed]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-speed') === s) })
    if (P.id) P.start()
  }
  return P
}
function relShuffle(a){ for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x } return a }

// =====================================================================
// rel-breaker
// =====================================================================
vzI18n({
  rb_title: 'Retry storm & circuit breaker — service A calls flaky service B',
  rb_try: 'Keep the breaker OFF and jitter OFF, press <b>💥 B restart</b>, then Play and watch the chart.',
  rb_expect: 'All requests that failed together retry together: waves 2, 6 and 14 ticks after the restart, each far above capacity, so many fail again and users see errors. Reset and repeat with jitter ON: the same retries spread out and almost all succeed. Then turn the breaker ON: it opens, B gets a rest, half-open trial calls close it again.',
  rb_retries: 'Retries', rb_jitter: 'Jitter', rb_breaker: 'Breaker', rb_on: 'ON', rb_off: 'OFF',
  rb_outage: '💥 B restart (all in-flight calls fail)', rb_fail: 'Random failure rate of B',
  rb_closed: 'CLOSED', rb_open: 'OPEN', rb_half: 'HALF-OPEN', rb_now: 'current',
  rb_e_trip: 'failures ≥ 50%', rb_e_wait: 'after {n} ticks', rb_e_bad: 'trials fail', rb_e_good: 'trials succeed',
  rb_off_note: 'Breaker OFF — every call goes to B',
  rb_win: 'Window (last {n} calls): {marks} → {r}% failed (evaluated from {min} calls)',
  rb_win_open: 'Rejecting every call; half-open at tick {n}',
  rb_win_half: 'Trial calls: {sent}/{n} sent {marks}',
  rb_chart: 'Calls arriving at B per tick',
  rb_lg_new: 'new requests', rb_lg_retry: 'retries', rb_lg_rej: 'rejected by the breaker (never reached B)', rb_lg_cap: 'capacity of B',
  rb_s_sent: 'Sent to B', rb_s_ok: 'Succeeded', rb_s_fail: 'Failed', rb_s_retries: 'Retries scheduled', rb_s_rej: 'Rejected fast', rb_s_gave: 'Users saw an error', rb_s_amp: 'Load amplification',
  rb_log_empty: 'No ticks yet — press Step or Play.',
  rb_log: 'tick {now}: {n} calls reached B (✓{ok} ✗{fail}), ⛔{rej} rejected',
  rb_c_start: 'Four clients each send one request to B per tick. B can serve {cap} calls per tick; anything above that fails as overloaded. A failed call is retried up to 3 times with exponential backoff (2, 4, 8 ticks); with jitter each wait is random between 1 and twice that.',
  rb_c_tick: 'Tick {now}: B received <b>{n}</b> calls ({fresh} new + {retry} retries; capacity {cap}).',
  rb_c_down: 'B is restarting: every call this tick fails, including {b} requests that were in flight — and every failure schedules a retry.',
  rb_c_over: '{x} calls above capacity failed only because of the extra load the retries created.',
  rb_c_rej: 'The breaker rejected {rej} calls instantly: no load on B, the caller answers with a fallback.',
  rb_c_wave: 'Without jitter, requests that failed together retry together — a synchronized wave.',
  rb_c_ok: 'B is coping.',
  rb_n_open: 'Breaker → <b>OPEN</b> ({r}% of the window failed).',
  rb_n_half: 'Wait time is over: breaker → <b>HALF-OPEN</b>, letting {n} trial calls through.',
  rb_n_reopen: 'Trial calls failed ({r}%): breaker → <b>OPEN</b> again.',
  rb_n_close: 'Trial calls succeeded: breaker → <b>CLOSED</b>, normal traffic resumes.',
  rb_c_p: 'Random failure rate set to {p}%: each call that B does serve fails with this probability.',
  rb_c_set: '{what} is now <b>{state}</b>.',
  rb_c_outage: 'Restart injected: on the next tick B fails every call, including {b} requests already in flight. Press Step or Play.',
  rb_c_reset: 'Reset: counters, pending retries and breaker state cleared; your settings are kept.'
}, {
  rb_title: 'Retry storm & circuit breaker — service A gọi service B chập chờn',
  rb_try: 'Giữ breaker TẮT và jitter TẮT, bấm <b>💥 B restart</b>, rồi bấm Chạy và quan sát biểu đồ.',
  rb_expect: 'Mọi request lỗi cùng lúc sẽ retry cùng lúc: các đợt sóng 2, 6 và 14 tick sau restart, mỗi đợt vượt xa capacity, nên nhiều request lại lỗi và người dùng thấy lỗi. Đặt lại và thử với jitter BẬT: cùng số retry đó được dàn ra và gần như đều thành công. Sau đó bật breaker: nó chuyển OPEN, B được nghỉ, các trial call ở half-open đóng nó lại.',
  rb_retries: 'Retry', rb_jitter: 'Jitter', rb_breaker: 'Breaker', rb_on: 'BẬT', rb_off: 'TẮT',
  rb_outage: '💥 B restart (mọi call đang chạy đều lỗi)', rb_fail: 'Tỉ lệ lỗi ngẫu nhiên của B',
  rb_closed: 'CLOSED', rb_open: 'OPEN', rb_half: 'HALF-OPEN', rb_now: 'hiện tại',
  rb_e_trip: 'lỗi ≥ 50%', rb_e_wait: 'sau {n} tick', rb_e_bad: 'trial lỗi', rb_e_good: 'trial thành công',
  rb_off_note: 'Breaker TẮT — mọi call đều tới B',
  rb_win: 'Cửa sổ ({n} call gần nhất): {marks} → {r}% lỗi (bắt đầu đánh giá từ {min} call)',
  rb_win_open: 'Đang từ chối mọi call; chuyển half-open ở tick {n}',
  rb_win_half: 'Trial call: đã gửi {sent}/{n} {marks}',
  rb_chart: 'Số call tới B mỗi tick',
  rb_lg_new: 'request mới', rb_lg_retry: 'retry', rb_lg_rej: 'bị breaker từ chối (không tới B)', rb_lg_cap: 'capacity của B',
  rb_s_sent: 'Gửi tới B', rb_s_ok: 'Thành công', rb_s_fail: 'Lỗi', rb_s_retries: 'Retry đã lên lịch', rb_s_rej: 'Từ chối nhanh', rb_s_gave: 'Người dùng thấy lỗi', rb_s_amp: 'Hệ số khuếch đại tải',
  rb_log_empty: 'Chưa có tick nào — bấm Bước hoặc Chạy.',
  rb_log: 'tick {now}: {n} call tới B (✓{ok} ✗{fail}), ⛔{rej} bị từ chối',
  rb_c_start: 'Bốn client, mỗi client gửi một request tới B mỗi tick. B xử lý được {cap} call mỗi tick; vượt quá thì lỗi vì quá tải. Call lỗi được retry tối đa 3 lần với exponential backoff (2, 4, 8 tick); có jitter thì mỗi lần chờ là ngẫu nhiên từ 1 tới gấp đôi số đó.',
  rb_c_tick: 'Tick {now}: B nhận <b>{n}</b> call ({fresh} mới + {retry} retry; capacity {cap}).',
  rb_c_down: 'B đang restart: mọi call trong tick này đều lỗi, kể cả {b} request đang chạy dở — và mỗi lỗi lại lên lịch một retry.',
  rb_c_over: '{x} call vượt capacity bị lỗi chỉ vì tải thêm do chính các retry tạo ra.',
  rb_c_rej: 'Breaker từ chối ngay {rej} call: không tạo tải lên B, phía gọi trả về fallback.',
  rb_c_wave: 'Không có jitter, các request lỗi cùng lúc sẽ retry cùng lúc — một đợt sóng đồng bộ.',
  rb_c_ok: 'B vẫn chịu được.',
  rb_n_open: 'Breaker → <b>OPEN</b> ({r}% call trong cửa sổ bị lỗi).',
  rb_n_half: 'Hết thời gian chờ: breaker → <b>HALF-OPEN</b>, cho {n} trial call đi qua.',
  rb_n_reopen: 'Trial call lỗi ({r}%): breaker → <b>OPEN</b> lại.',
  rb_n_close: 'Trial call thành công: breaker → <b>CLOSED</b>, traffic bình thường trở lại.',
  rb_c_p: 'Tỉ lệ lỗi ngẫu nhiên đặt là {p}%: mỗi call mà B xử lý sẽ lỗi với xác suất này.',
  rb_c_set: '{what} giờ là <b>{state}</b>.',
  rb_c_outage: 'Đã gây restart: ở tick tiếp theo B làm lỗi mọi call, kể cả {b} request đang chạy dở. Bấm Bước hoặc Chạy.',
  rb_c_reset: 'Đặt lại: xoá bộ đếm, retry đang chờ và trạng thái breaker; giữ nguyên cài đặt của bạn.'
})

VIZ['rel-breaker'] = function(el){
  const CLIENTS = 4, BURST = 24, CAP = 10, MAX_ATT = 4, WIN = 10, MIN_CALLS = 5, THRESH = 50, OPEN_TICKS = 6, TRIALS = 3, HIST = 40
  const uid = 'rb' + Math.random().toString(36).slice(2, 8)
  let S = null
  function fresh(){
    const keep = S || { p: 10, retries: true, jitter: false, breaker: false }
    S = { now: 0, p: keep.p, retries: keep.retries, jitter: keep.jitter, breaker: keep.breaker,
      outage: 0, burst: 0, cb: 'CLOSED', win: [], openUntil: 0, trials: [], trialsSent: 0, pending: [], hist: [], log: [],
      st: { sent: 0, ok: 0, fail: 0, retries: 0, rejected: 0, gaveUp: 0 } }
  }
  const rate = a => a.length ? Math.round(100 * a.filter(Boolean).length / a.length) : 0
  const marks = a => a.map(f => f ? '✗' : '✓').join('')

  function record(failed, notes, now){
    if (S.cb === 'CLOSED') {
      S.win.push(failed); if (S.win.length > WIN) S.win.shift()
      const r = rate(S.win)
      if (S.win.length >= MIN_CALLS && r >= THRESH) { S.cb = 'OPEN'; S.openUntil = now + OPEN_TICKS; S.win = []; notes.push(t('rb_n_open', { r: r })) }
    } else if (S.cb === 'HALF_OPEN') {
      S.trials.push(failed)
      if (S.trials.length >= TRIALS) {
        const r = rate(S.trials)
        if (r >= THRESH) { S.cb = 'OPEN'; S.openUntil = now + OPEN_TICKS; notes.push(t('rb_n_reopen', { r: r })) }
        else { S.cb = 'CLOSED'; S.win = []; notes.push(t('rb_n_close')) }
      }
    }
  }

  function tick(){
    const now = ++S.now, notes = [], atts = []
    for (let c = 0; c < CLIENTS + S.burst; c++) atts.push({ c: c, a: 1 })
    const burst = S.burst; S.burst = 0
    S.pending = S.pending.filter(function(r){ if (r.due <= now) { atts.push(r); return false } return true })
    relShuffle(atts)
    let served = 0, nNew = 0, nRetry = 0, ok = 0, fail = 0, rej = 0
    atts.forEach(function(at){
      if (S.breaker) {
        if (S.cb === 'OPEN' && now >= S.openUntil) { S.cb = 'HALF_OPEN'; S.trials = []; S.trialsSent = 0; notes.push(t('rb_n_half', { n: TRIALS })) }
        if (S.cb === 'OPEN' || (S.cb === 'HALF_OPEN' && S.trialsSent >= TRIALS)) { rej++; S.st.rejected++; S.st.gaveUp++; return }
        if (S.cb === 'HALF_OPEN') S.trialsSent++
      }
      served++; if (at.a === 1) nNew++; else nRetry++
      S.st.sent++
      let failed = false, overload = false
      if (S.outage > 0) failed = true
      else if (served > CAP) { failed = true; overload = true }
      else if (Math.random() * 100 < S.p) failed = true
      at.overload = overload
      if (failed) { fail++; S.st.fail++ } else { ok++; S.st.ok++ }
      if (S.breaker) record(failed, notes, now)
      if (failed) {
        if (S.retries && at.a < MAX_ATT) {
          const base = 2 << (at.a - 1)
          const d = S.jitter ? 1 + Math.floor(Math.random() * 2 * base) : base
          S.pending.push({ c: at.c, a: at.a + 1, due: now + d }); S.st.retries++
        } else S.st.gaveUp++
      }
    })
    const wasDown = S.outage > 0
    if (S.outage > 0) S.outage--
    S.hist.push({ now: now, fresh: nNew, retry: nRetry, rej: rej }); if (S.hist.length > HIST) S.hist.shift()
    S.log.unshift(t('rb_log', { now: now, n: served, ok: ok, fail: fail, rej: rej })); S.log = S.log.slice(0, 7)
    const cap = [t('rb_c_tick', { now: now, n: served, fresh: nNew, retry: nRetry, cap: CAP })]
    if (wasDown) cap.push(t('rb_c_down', { b: burst }))
    else if (served > CAP) cap.push(t('rb_c_over', { x: served - CAP }))
    if (rej) cap.push(t('rb_c_rej', { rej: rej }))
    if (!S.jitter && S.retries && nRetry >= 2 * CLIENTS) cap.push(t('rb_c_wave'))
    if (!wasDown && served <= CAP && !rej) cap.push(t('rb_c_ok'))
    render(cap.concat(notes).join(' '))
    return true
  }

  function machineSVG(){
    const st = S.cb
    const box = function(x, key, label){
      const cur = S.breaker && st === key
      return `<rect x="${x}" y="48" width="100" height="40" rx="8" fill="var(${cur ? '--accent-bg' : '--bg2'})" stroke="var(${cur ? '--accent' : '--border2'})" stroke-width="${cur ? 3 : 1.2}"/>` +
        `<text x="${x + 50}" y="73" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">${cur ? '● ' : ''}${label}</text>` +
        (cur ? `<text x="${x + 50}" y="104" text-anchor="middle" font-size="10" fill="var(--accent)">▲ ${t('rb_now')}</text>` : '')
    }
    const m = `url(#${uid}-arr)`
    let info = ''
    if (!S.breaker) info = t('rb_off_note')
    else if (st === 'CLOSED') info = t('rb_win', { n: WIN, marks: marks(S.win) || '—', r: rate(S.win), min: MIN_CALLS })
    else if (st === 'OPEN') info = t('rb_win_open', { n: S.openUntil })
    else info = t('rb_win_half', { sent: S.trialsSent, n: TRIALS, marks: marks(S.trials) })
    return `<svg viewBox="0 0 520 140" width="100%" style="max-width:620px;display:block;margin:0 auto${S.breaker ? '' : ';opacity:.55'}" role="img" aria-label="${vzEsc(info)}">
      <defs><marker id="${uid}-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>
      <line x1="110" y1="68" x2="208" y2="68" stroke="var(--muted)" stroke-width="1.4" marker-end="${m}"/>
      <text x="160" y="62" text-anchor="middle" font-size="10" fill="var(--muted)">${t('rb_e_trip')}</text>
      <line x1="310" y1="60" x2="408" y2="60" stroke="var(--muted)" stroke-width="1.4" marker-end="${m}"/>
      <text x="360" y="54" text-anchor="middle" font-size="10" fill="var(--muted)">${t('rb_e_wait', { n: OPEN_TICKS })}</text>
      <line x1="410" y1="80" x2="312" y2="80" stroke="var(--muted)" stroke-width="1.4" marker-end="${m}"/>
      <text x="360" y="95" text-anchor="middle" font-size="10" fill="var(--muted)">${t('rb_e_bad')}</text>
      <path d="M460,48 C460,6 60,6 60,46" fill="none" stroke="var(--muted)" stroke-width="1.4" marker-end="${m}"/>
      <text x="260" y="22" text-anchor="middle" font-size="10" fill="var(--muted)">${t('rb_e_good')}</text>
      ${box(10, 'CLOSED', t('rb_closed'))}${box(210, 'OPEN', t('rb_open'))}${box(410, 'HALF_OPEN', t('rb_half'))}
      <text x="260" y="132" text-anchor="middle" font-size="11" fill="var(--text)">${vzEsc(info)}</text>
    </svg>`
  }

  function chartSVG(){
    const L = 32, R = 512, TOP = 8, BOT = 112, bw = (R - L) / HIST
    let maxY = CAP * 2
    S.hist.forEach(function(h){ maxY = Math.max(maxY, h.fresh + h.retry + h.rej) })
    const y = v => BOT - (BOT - TOP) * v / maxY
    let bars = ''
    S.hist.forEach(function(h, i){
      const x = L + i * bw + 1, w = Math.max(1, bw - 2)
      const yNew = y(h.fresh), yRet = y(h.fresh + h.retry), yRej = y(h.fresh + h.retry + h.rej)
      bars += `<g><title>tick ${h.now}: ${h.fresh} + ${h.retry} → B, ⛔${h.rej}</title>` +
        `<rect x="${x}" y="${yNew}" width="${w}" height="${BOT - yNew}" fill="var(--blue)"/>` +
        `<rect x="${x}" y="${yRet}" width="${w}" height="${yNew - yRet}" fill="var(--amber)"/>` +
        (h.rej ? `<rect x="${x}" y="${yRej}" width="${w}" height="${yRet - yRej}" fill="none" stroke="var(--muted)" stroke-dasharray="2 2"/>` : '') + `</g>`
    })
    return `<svg viewBox="0 0 520 124" width="100%" style="display:block" role="img" aria-label="${t('rb_chart')}">
      <line x1="${L}" y1="${BOT}" x2="${R}" y2="${BOT}" stroke="var(--border2)"/>
      <text x="${L - 4}" y="${BOT}" text-anchor="end" font-size="10" fill="var(--muted)">0</text>
      <text x="${L - 4}" y="${TOP + 8}" text-anchor="end" font-size="10" fill="var(--muted)">${maxY}</text>
      ${bars}
      <line x1="${L}" y1="${y(CAP)}" x2="${R}" y2="${y(CAP)}" stroke="var(--red)" stroke-dasharray="5 3" stroke-width="1.5"/>
      <text x="${R}" y="${y(CAP) - 3}" text-anchor="end" font-size="10" fill="var(--red)">${t('rb_lg_cap')} = ${CAP}</text>
    </svg>`
  }

  function sw(style, label){ return `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px"><span style="display:inline-block;width:12px;height:10px;${style}"></span>${label}</span>` }

  function render(caption){
    const q = s => el.querySelector(s)
    q('.rb-tools').innerHTML =
      relBtn('retries', undefined, `${t('rb_retries')}: ${S.retries ? t('rb_on') : t('rb_off')}`, S.retries) +
      relBtn('jitter', undefined, `${t('rb_jitter')}: ${S.jitter ? t('rb_on') : t('rb_off')}`, S.jitter) +
      relBtn('breaker', undefined, `${t('rb_breaker')}: ${S.breaker ? t('rb_on') : t('rb_off')}`, S.breaker) +
      relBtn('outage', undefined, t('rb_outage'), false, 'bad')
    q('.rb-machine').innerHTML = machineSVG()
    q('.rb-chart').innerHTML = chartSVG()
    const users = S.now * CLIENTS
    const chip = (k, v) => `<span class="vz-chip">${t(k)}: ${v}</span>`
    q('.rb-stats').innerHTML = chip('rb_s_sent', S.st.sent) + chip('rb_s_ok', S.st.ok) + chip('rb_s_fail', S.st.fail) +
      chip('rb_s_retries', S.st.retries) + chip('rb_s_rej', S.st.rejected) + chip('rb_s_gave', S.st.gaveUp) +
      chip('rb_s_amp', users ? (S.st.sent / users).toFixed(2) + '×' : '—')
    q('.rb-log').innerHTML = S.log.length ? S.log.map(l => `<div>${l}</div>`).join('') : t('rb_log_empty')
    q('.rb-pval').textContent = S.p + '%'
    vzCaption(el, caption)
  }

  const body = `
    <div class="rb-tools" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:.5rem"></div>
    <label style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px;margin-bottom:.5rem">${t('rb_fail')}
      <input type="range" min="0" max="60" step="5" value="10" data-act="p" style="flex:1 1 140px;max-width:260px" aria-label="${t('rb_fail')}">
      <strong class="rb-pval">10%</strong></label>
    <div class="rb-machine"></div>
    <div style="font-size:12px;font-weight:700;color:var(--muted);margin:.6rem 0 .2rem">${t('rb_chart')}</div>
    <div class="rb-chart"></div>
    <div style="font-size:12px;margin:.25rem 0 .5rem">${sw('background:var(--blue)', t('rb_lg_new'))}${sw('background:var(--amber)', t('rb_lg_retry'))}${sw('border:1px dashed var(--muted)', t('rb_lg_rej'))}${sw('border-top:2px dashed var(--red)', t('rb_lg_cap'))}</div>
    <div class="rb-stats" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:.5rem"></div>
    <div class="rb-log" style="font-family:ui-monospace,Menlo,monospace;font-size:11.5px;line-height:1.5;color:var(--muted)"></div>
    ${vzControls({ play: true, step: true, speed: true })}`
  el.innerHTML = vzShell(t('rb_title'), body, t('rb_try'), t('rb_expect'))
  fresh()
  const P = relPlayer(el, tick, 700)

  el.onclick = function(e){
    const b = e.target.closest('button'); if (!b) return
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), act = b.getAttribute('data-act')
    if (vz === 'play') return P.toggle()
    if (vz === 'step') { P.stop(); return tick() }
    if (vz === 'reset') { P.stop(); fresh(); return render(t('rb_c_reset') + ' ' + t('rb_c_start', { cap: CAP })) }
    if (sp) return P.setSpeed(sp)
    if (act === 'retries' || act === 'jitter' || act === 'breaker') {
      S[act] = !S[act]
      if (act === 'breaker') { S.cb = 'CLOSED'; S.win = []; S.trials = []; S.trialsSent = 0 }
      return render(t('rb_c_set', { what: t('rb_' + act), state: S[act] ? t('rb_on') : t('rb_off') }))
    }
    if (act === 'outage') { S.outage = 1; S.burst = BURST; return render(t('rb_c_outage', { b: BURST })) }
  }
  el.oninput = function(e){
    if (!e.target || e.target.getAttribute('data-act') !== 'p') return
    S.p = Number(e.target.value) || 0
    render(t('rb_c_p', { p: S.p }))
  }
  render(t('rb_c_start', { cap: CAP }))
}

// =====================================================================
// rel-idempotency
// =====================================================================
vzI18n({
  ri_title: 'Idempotency key race — two requests, one key',
  ri_try: 'Pick <b>SELECT then INSERT</b> and step through the race; then switch to <b>Unique-constraint claim</b>. Repeat with the 💥 crash and the different-payload scenarios.',
  ri_expect: 'Check-then-act charges twice in the race and in the crash. The claim gives one charge, a 409 while in progress, a replayed 201, lease recovery after the crash, and a 422 when a key is reused with another payload.',
  ri_m_naive: 'SELECT then INSERT', ri_m_claim: 'Unique-constraint claim',
  ri_s_race: 'Race (same key)', ri_s_crash: '💥 Crash mid-request', ri_s_payload: 'Same key, different payload',
  ri_lane_a: 'Request A (€100, key K1)', ri_lane_b: 'Request B (€100, key K1)', ri_lane_retry: 'Client retry (€100, key K1)', ri_lane_b200: 'Request B (€200, key K1)',
  ri_tbl_keys: 'Table idempotency_keys', ri_tbl_none: 'Not used — this version only checks the payments table before charging.',
  ri_charges: 'Money moved', ri_none: 'nothing yet', ri_empty: '(empty)',
  ri_col_key: 'key', ri_col_fp: 'fingerprint', ri_col_status: 'status', ri_col_owner: 'owner', ri_col_lease: 'locked_until', ri_col_resp: 'response',
  ri_clock: 't = {s}s', ri_step: 'Step {i}/{n}', ri_by: 'by {who}',
  ri_r_0: '0 rows', ri_r_found: '1 row found', ri_r_owner: '1 row → owner', ri_r_charged: '€{a} charged', ri_r_row: 'row written',
  ri_r_409: '409 Conflict', ri_r_201: '201 Created', ri_r_replay: '201 (replayed)', ri_r_422: '422 Unprocessable', ri_r_200: '200 "already paid"',
  ri_r_crash: '💥 crashed', ri_r_lease: '⏱ lease expired', ri_r_take: '1 row → new owner',
  ri_c_start: 'Two requests carry the same idempotency key K1 (same client c1). Press Step to run them one statement at a time — interleaved, as a real server would.',
  ri_n_sel_a: 'A checks the payments table for key K1: 0 rows, so it decides to charge.',
  ri_n_sel_b: 'B checks before A has written anything — it also sees 0 rows. Both passed the check, and nothing stops them now: a check-then-act race.',
  ri_n_chg_a: 'A calls the card processor: €100 charged.',
  ri_n_chg_b: 'B charges €100 too. The SELECT protected nothing: it neither locks nor reserves the key.',
  ri_n_ins_a: 'A records its payment row for K1.',
  ri_n_ins_b: 'B records a second row for K1. Even a unique index here would only fail B <i>after</i> the money moved — the check must be the claim, and it must come first.',
  ri_n_crash: '💥 A dies after the card was charged but before writing its row. The client got no response, so it retries with the same key.',
  ri_n_sel_r: 'The retry checks the payments table: 0 rows, because A never wrote one.',
  ri_n_chg_r: 'The retry charges the card again.',
  ri_n_ins_r: 'The retry records its row. One payment from the customer\'s point of view, two charges.',
  ri_n_sel_b2: 'B sends <b>€200</b> with the same key K1. The check finds a row and answers "already paid" — the client believes €200 went out. A silent wrong answer.',
  ri_c_claim_a: 'A runs <code>INSERT … ON CONFLICT DO NOTHING</code>: 1 row inserted, so A <b>owns</b> K1 (IN_PROGRESS, owner A, lease 15 s). The unique primary key makes check-and-reserve one atomic step.',
  ri_c_409: 'B runs the same INSERT: 0 rows, the key exists. It reads the row: IN_PROGRESS with a valid lease, so it answers <b>409 Conflict</b> ("still processing, retry later"). No charge.',
  ri_c_eff_a: 'A runs its effect in one transaction: insert the payment, set status COMPLETED and store the response (201). They commit together or not at all.',
  ri_c_replay: 'B retries: 0 rows again; the row is COMPLETED and the fingerprint matches, so B gets the <b>stored 201 replayed</b>. Same answer, no second charge.',
  ri_c_crash: '💥 A dies after the claim, before its effect transaction. No money moved; the row is stuck IN_PROGRESS with owner A.',
  ri_c_409r: 'The client retries 5 s later: 0 rows inserted; IN_PROGRESS and the lease (until 15 s) is still valid, so <b>409</b>. A might only be slow, and we must not run twice.',
  ri_c_clock: '⏱ Time passes: t = 16 s. The lease has expired, so whoever owned K1 is presumed dead.',
  ri_c_take: 'The retry takes over with a conditional UPDATE (<code>… WHERE status = \'IN_PROGRESS\' AND locked_until &lt; now()</code>): 1 row, so it is the new owner R. If two retries race here, only one UPDATE matches.',
  ri_c_eff_r: 'Owner R runs the effect transaction: payment + COMPLETED + stored 201. Had A only been paused (e.g. a long GC) and woken up now, its <code>UPDATE … WHERE owner = \'A\'</code> would match 0 rows and roll back — the owner column acts as a fencing token.',
  ri_c_422: 'B sends <b>€200</b> with key K1: 0 rows; the stored fingerprint (€100 → ACC-2) differs from this request, so <b>422</b>: "key reused with a different payload". The client bug surfaces instead of hiding.',
  ri_o_one: '✓ Exactly one charge.', ri_o_two: '✗ The customer was charged twice.',
  ri_o_wrong: '✗ One charge, but B was told its €200 payment succeeded.', ri_o_422: '✓ One charge; the mismatched request was rejected with 422.',
  ri_c_mode: 'Mode: {m}. Scenario: {s}. Press Step.'
}, {
  ri_title: 'Race trên idempotency key — hai request, một key',
  ri_try: 'Chọn <b>SELECT rồi INSERT</b> và đi từng bước qua race; sau đó chuyển sang <b>Claim bằng unique constraint</b>. Lặp lại với kịch bản 💥 crash và khác payload.',
  ri_expect: 'Check-then-act charge hai lần trong race và khi crash. Claim cho đúng một lần charge, 409 khi đang xử lý, 201 được replay, phục hồi bằng lease sau crash, và 422 khi một key bị dùng lại với payload khác.',
  ri_m_naive: 'SELECT rồi INSERT', ri_m_claim: 'Claim bằng unique constraint',
  ri_s_race: 'Race (cùng key)', ri_s_crash: '💥 Crash giữa request', ri_s_payload: 'Cùng key, khác payload',
  ri_lane_a: 'Request A (€100, key K1)', ri_lane_b: 'Request B (€100, key K1)', ri_lane_retry: 'Client retry (€100, key K1)', ri_lane_b200: 'Request B (€200, key K1)',
  ri_tbl_keys: 'Bảng idempotency_keys', ri_tbl_none: 'Không dùng — phiên bản này chỉ kiểm tra bảng payments trước khi charge.',
  ri_charges: 'Tiền đã bị trừ', ri_none: 'chưa có gì', ri_empty: '(trống)',
  ri_col_key: 'key', ri_col_fp: 'fingerprint', ri_col_status: 'status', ri_col_owner: 'owner', ri_col_lease: 'locked_until', ri_col_resp: 'response',
  ri_clock: 't = {s}s', ri_step: 'Bước {i}/{n}', ri_by: 'bởi {who}',
  ri_r_0: '0 dòng', ri_r_found: 'tìm thấy 1 dòng', ri_r_owner: '1 dòng → owner', ri_r_charged: 'đã charge €{a}', ri_r_row: 'đã ghi dòng',
  ri_r_409: '409 Conflict', ri_r_201: '201 Created', ri_r_replay: '201 (replay)', ri_r_422: '422 Unprocessable', ri_r_200: '200 "đã thanh toán"',
  ri_r_crash: '💥 crash', ri_r_lease: '⏱ lease hết hạn', ri_r_take: '1 dòng → owner mới',
  ri_c_start: 'Hai request mang cùng idempotency key K1 (cùng client c1). Bấm Bước để chạy từng câu lệnh một — xen kẽ nhau như trên server thật.',
  ri_n_sel_a: 'A kiểm tra bảng payments với key K1: 0 dòng, nên quyết định charge.',
  ri_n_sel_b: 'B kiểm tra trước khi A kịp ghi gì — cũng thấy 0 dòng. Cả hai đều qua bước kiểm tra và giờ không gì ngăn được chúng: race kiểu check-then-act.',
  ri_n_chg_a: 'A gọi bộ xử lý thẻ: đã charge €100.',
  ri_n_chg_b: 'B cũng charge €100. Câu SELECT không bảo vệ được gì: nó không lock cũng không giữ chỗ cho key.',
  ri_n_ins_a: 'A ghi dòng payment cho K1.',
  ri_n_ins_b: 'B ghi dòng thứ hai cho K1. Kể cả có unique index ở đây thì B cũng chỉ lỗi <i>sau khi</i> tiền đã bị trừ — bước kiểm tra phải chính là claim, và phải làm đầu tiên.',
  ri_n_crash: '💥 A chết sau khi thẻ đã bị charge nhưng trước khi ghi dòng. Client không nhận được response nên retry với cùng key.',
  ri_n_sel_r: 'Request retry kiểm tra bảng payments: 0 dòng, vì A chưa từng ghi.',
  ri_n_chg_r: 'Request retry charge thẻ thêm lần nữa.',
  ri_n_ins_r: 'Request retry ghi dòng của nó. Với khách hàng là một lần thanh toán, nhưng bị charge hai lần.',
  ri_n_sel_b2: 'B gửi <b>€200</b> với cùng key K1. Bước kiểm tra thấy có dòng và trả "đã thanh toán" — client tưởng €200 đã đi. Một câu trả lời sai mà không ai hay.',
  ri_c_claim_a: 'A chạy <code>INSERT … ON CONFLICT DO NOTHING</code>: chèn được 1 dòng, nên A <b>sở hữu</b> K1 (IN_PROGRESS, owner A, lease 15 s). Primary key unique biến kiểm-tra-và-giữ-chỗ thành một bước atomic.',
  ri_c_409: 'B chạy cùng câu INSERT: 0 dòng, key đã tồn tại. Nó đọc dòng đó: IN_PROGRESS và lease còn hạn, nên trả <b>409 Conflict</b> ("đang xử lý, thử lại sau"). Không charge.',
  ri_c_eff_a: 'A chạy effect trong một transaction: chèn payment, đặt status COMPLETED và lưu response (201). Tất cả cùng commit, hoặc không gì cả.',
  ri_c_replay: 'B retry: lại 0 dòng; dòng đã COMPLETED và fingerprint khớp, nên B nhận <b>201 đã lưu được replay</b>. Cùng câu trả lời, không charge lần hai.',
  ri_c_crash: '💥 A chết sau khi claim, trước transaction effect. Chưa có tiền nào bị trừ; dòng kẹt ở IN_PROGRESS với owner A.',
  ri_c_409r: 'Client retry sau 5 s: chèn 0 dòng; IN_PROGRESS và lease (tới 15 s) còn hạn, nên <b>409</b>. A có thể chỉ đang chậm, và ta không được chạy hai lần.',
  ri_c_clock: '⏱ Thời gian trôi: t = 16 s. Lease đã hết hạn, nên ai đang giữ K1 được coi là đã chết.',
  ri_c_take: 'Request retry tiếp quản bằng một UPDATE có điều kiện (<code>… WHERE status = \'IN_PROGRESS\' AND locked_until &lt; now()</code>): 1 dòng, nên nó là owner mới R. Nếu hai retry cùng tranh ở đây, chỉ một UPDATE khớp.',
  ri_c_eff_r: 'Owner R chạy transaction effect: payment + COMPLETED + lưu 201. Nếu A chỉ bị dừng (ví dụ GC dài) và giờ tỉnh lại, câu <code>UPDATE … WHERE owner = \'A\'</code> của nó khớp 0 dòng và bị rollback — cột owner đóng vai trò fencing token.',
  ri_c_422: 'B gửi <b>€200</b> với key K1: 0 dòng; fingerprint đã lưu (€100 → ACC-2) khác request này, nên <b>422</b>: "key bị dùng lại với payload khác". Lỗi của client lộ ra thay vì bị giấu.',
  ri_o_one: '✓ Đúng một lần charge.', ri_o_two: '✗ Khách hàng bị charge hai lần.',
  ri_o_wrong: '✗ Một lần charge, nhưng B được báo rằng khoản €200 đã thành công.', ri_o_422: '✓ Một lần charge; request lệch payload bị từ chối với 422.',
  ri_c_mode: 'Chế độ: {m}. Kịch bản: {s}. Bấm Bước.'
})

VIZ['rel-idempotency'] = function(el){
  const FP100 = 'fp(€100→ACC-2)'
  const SQL = {
    sel: "SELECT count(*) FROM payments\nWHERE client_id = 'c1' AND idem_key = 'K1';",
    chg: a => `POST card-processor /charges  amount=${a}`,
    insPay: "INSERT INTO payments (client_id, idem_key, amount)\nVALUES ('c1', 'K1', 100);",
    claim: w => `INSERT INTO idempotency_keys\n  (client_id, idem_key, fingerprint, status, owner,\n   locked_until)\nVALUES ('c1', 'K1', '${w === 'B2' ? 'fp(€200→ACC-2)' : FP100}',\n  'IN_PROGRESS', '${w}', now() + interval '15 s')\nON CONFLICT DO NOTHING;`,
    read: "SELECT fingerprint, status, response,\n  locked_until < now() AS expired\nFROM idempotency_keys\nWHERE client_id = 'c1' AND idem_key = 'K1';",
    eff: w => `BEGIN;\nINSERT INTO payments (client_id, idem_key, amount)\n  VALUES ('c1', 'K1', 100);\nUPDATE idempotency_keys\n  SET status = 'COMPLETED', response = '201 …'\n  WHERE client_id = 'c1' AND idem_key = 'K1'\n    AND owner = '${w}';\nCOMMIT;`,
    take: "UPDATE idempotency_keys\n  SET owner = 'R', locked_until = now() + interval '15 s'\nWHERE client_id = 'c1' AND idem_key = 'K1'\n  AND status = 'IN_PROGRESS' AND locked_until < now();"
  }
  let mode = 'naive', scen = 'race', S, steps, idx
  const keyRow = (owner, fp) => ({ fp: fp, status: 'IN_PROGRESS', owner: owner, lease: S.clock + 15, resp: '—' })
  const complete = owner => { S.rows.forEach(r => { if (r.owner === owner) { r.status = 'COMPLETED'; r.resp = '201'; r.lease = '—' } }) }

  function build(){
    const A = 'A', B = 'B', L = []
    const s = (lane, sql, res, cap, go) => L.push({ lane: lane, sql: sql, res: res, cap: cap, go: go || function(){} })
    const charge = (who, amt) => S.charges.push({ who: who, amt: amt })
    if (mode === 'naive') {
      if (scen === 'race') {
        s(A, SQL.sel, t('ri_r_0'), t('ri_n_sel_a'))
        s(B, SQL.sel, t('ri_r_0'), t('ri_n_sel_b'))
        s(A, SQL.chg(100), t('ri_r_charged', { a: 100 }), t('ri_n_chg_a'), () => charge('A', 100))
        s(B, SQL.chg(100), t('ri_r_charged', { a: 100 }), t('ri_n_chg_b'), () => charge('B', 100))
        s(A, SQL.insPay, t('ri_r_201'), t('ri_n_ins_a'))
        s(B, SQL.insPay, t('ri_r_201'), t('ri_n_ins_b'))
      } else if (scen === 'crash') {
        s(A, SQL.sel, t('ri_r_0'), t('ri_n_sel_a'))
        s(A, SQL.chg(100), t('ri_r_charged', { a: 100 }), t('ri_n_chg_a'), () => charge('A', 100))
        s(A, null, t('ri_r_crash'), t('ri_n_crash'))
        s(B, SQL.sel, t('ri_r_0'), t('ri_n_sel_r'))
        s(B, SQL.chg(100), t('ri_r_charged', { a: 100 }), t('ri_n_chg_r'), () => charge('retry', 100))
        s(B, SQL.insPay, t('ri_r_201'), t('ri_n_ins_r'))
      } else {
        s(A, SQL.sel, t('ri_r_0'), t('ri_n_sel_a'))
        s(A, SQL.chg(100), t('ri_r_charged', { a: 100 }), t('ri_n_chg_a'), () => charge('A', 100))
        s(A, SQL.insPay, t('ri_r_201'), t('ri_n_ins_a'))
        s(B, SQL.sel, t('ri_r_found') + ' → ' + t('ri_r_200'), t('ri_n_sel_b2'))
      }
    } else {
      if (scen === 'race') {
        s(A, SQL.claim('A'), t('ri_r_owner'), t('ri_c_claim_a'), () => S.rows.push(keyRow('A', FP100)))
        s(B, SQL.claim('B') + '\n-- 0 rows\n' + SQL.read, t('ri_r_0') + ' → ' + t('ri_r_409'), t('ri_c_409'))
        s(A, SQL.eff('A'), t('ri_r_201'), t('ri_c_eff_a'), () => { charge('A', 100); complete('A') })
        s(B, SQL.claim('B') + '\n-- 0 rows\n' + SQL.read, t('ri_r_0') + ' → ' + t('ri_r_replay'), t('ri_c_replay'))
      } else if (scen === 'crash') {
        s(A, SQL.claim('A'), t('ri_r_owner'), t('ri_c_claim_a'), () => S.rows.push(keyRow('A', FP100)))
        s(A, null, t('ri_r_crash'), t('ri_c_crash'))
        s(B, SQL.claim('R') + '\n-- 0 rows\n' + SQL.read, t('ri_r_0') + ' → ' + t('ri_r_409'), t('ri_c_409r'), () => { S.clock = 5 })
        s(B, null, t('ri_r_lease'), t('ri_c_clock'), () => { S.clock = 16 })
        s(B, SQL.read + '\n-- IN_PROGRESS, expired = true\n' + SQL.take, t('ri_r_take'), t('ri_c_take'),
          () => S.rows.forEach(r => { r.owner = 'R'; r.lease = S.clock + 15 }))
        s(B, SQL.eff('R'), t('ri_r_201'), t('ri_c_eff_r'), () => { charge('R', 100); complete('R') })
      } else {
        s(A, SQL.claim('A'), t('ri_r_owner'), t('ri_c_claim_a'), () => S.rows.push(keyRow('A', FP100)))
        s(A, SQL.eff('A'), t('ri_r_201'), t('ri_c_eff_a'), () => { charge('A', 100); complete('A') })
        s(B, SQL.claim('B2') + '\n-- 0 rows\n' + SQL.read, t('ri_r_0') + ' → ' + t('ri_r_422'), t('ri_c_422'))
      }
    }
    return L
  }
  function reset(){ S = { rows: [], charges: [], clock: 0 }; steps = build(); idx = 0 }

  function outcome(){
    if (idx < steps.length) return ''
    const n = S.charges.length
    if (n > 1) return relBanner(false, t('ri_o_two'))
    if (mode === 'naive' && scen === 'payload') return relBanner(false, t('ri_o_wrong'))
    if (scen === 'payload') return relBanner(true, t('ri_o_422'))
    return relBanner(true, t('ri_o_one'))
  }
  function lane(id){
    let h = ''
    steps.slice(0, idx).forEach(function(s, i){
      if (s.lane !== id) return
      const cur = i === idx - 1
      h += `<div style="border:${cur ? 2 : 1}px solid var(${cur ? '--accent' : '--border'});border-radius:6px;padding:4px 6px;margin:4px 0;background:var(--bg)">` +
        `<div style="font-size:12px;font-weight:700">${i + 1}. ${s.res}</div>${s.sql ? relCode(s.sql) : ''}</div>`
    })
    return h || `<div style="font-size:12px;color:var(--muted)">—</div>`
  }
  function render(caption){
    const q = s => el.querySelector(s)
    q('.ri-tools').innerHTML =
      relRow(relBtn('mode', 'naive', t('ri_m_naive'), mode === 'naive') + relBtn('mode', 'claim', t('ri_m_claim'), mode === 'claim')) +
      relRow(relBtn('scen', 'race', t('ri_s_race'), scen === 'race') + relBtn('scen', 'crash', t('ri_s_crash'), scen === 'crash', 'bad') +
        relBtn('scen', 'payload', t('ri_s_payload'), scen === 'payload'))
    const bTitle = scen === 'crash' ? t('ri_lane_retry') : scen === 'payload' ? t('ri_lane_b200') : t('ri_lane_b')
    q('.ri-lanes').innerHTML = relBox(t('ri_lane_a'), lane('A')) + relBox(bTitle, lane('B'))
    let tbl
    if (mode === 'naive') tbl = `<div style="font-size:12px;color:var(--muted)">${t('ri_tbl_none')}</div>`
    else {
      const th = ['ri_col_key', 'ri_col_fp', 'ri_col_status', 'ri_col_owner', 'ri_col_lease', 'ri_col_resp'].map(k => `<th style="text-align:left;padding:2px 6px">${t(k)}</th>`).join('')
      const rows = S.rows.map(r => `<tr><td style="padding:2px 6px">c1 / K1</td><td style="padding:2px 6px">${vzEsc(r.fp)}</td><td style="padding:2px 6px"><b>${r.status}</b></td><td style="padding:2px 6px">${r.owner}</td><td style="padding:2px 6px">${r.lease === '—' ? '—' : r.lease + ' s'}</td><td style="padding:2px 6px">${r.resp}</td></tr>`).join('')
      tbl = `<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:12px;width:100%"><thead><tr>${th}</tr></thead><tbody>${rows || `<tr><td colspan="6" style="padding:2px 6px;color:var(--muted)">${t('ri_empty')}</td></tr>`}</tbody></table></div>`
    }
    const ch = S.charges.length
      ? S.charges.map(c => `<span class="vz-chip" style="margin:2px">€${c.amt} ${t('ri_by', { who: c.who })}</span>`).join('')
      : `<span style="font-size:12px;color:var(--muted)">${t('ri_none')}</span>`
    q('.ri-db').innerHTML = relBox(t('ri_tbl_keys'), tbl) + relBox(`${t('ri_charges')} (€${S.charges.reduce((a, c) => a + c.amt, 0)})`, ch)
    q('.ri-meta').innerHTML = `<span class="vz-chip">${t('ri_clock', { s: S.clock })}</span> <span class="vz-chip">${t('ri_step', { i: idx, n: steps.length })}</span>`
    q('.ri-out').innerHTML = outcome()
    const st = el.querySelector('[data-vz="step"]'); if (st) st.disabled = idx >= steps.length
    vzCaption(el, caption)
  }
  function step(){
    if (idx >= steps.length) return false
    const s = steps[idx++]
    if (idx > 1) S.clock++
    s.go()
    render(s.cap)
    return idx < steps.length
  }
  const body = `<div class="ri-tools"></div>
    <div class="ri-meta" style="margin-bottom:.4rem"></div>
    <div class="ri-lanes" style="display:flex;flex-wrap:wrap;gap:8px"></div>
    <div class="ri-db" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"></div>
    <div class="ri-out"></div>
    ${vzControls({ play: true, step: true, speed: true })}`
  el.innerHTML = vzShell(t('ri_title'), body, t('ri_try'), t('ri_expect'))
  reset()
  const P = relPlayer(el, step, 1800)
  el.onclick = function(e){
    const b = e.target.closest('button'); if (!b) return
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), act = b.getAttribute('data-act'), val = b.getAttribute('data-val')
    if (vz === 'play') { if (idx >= steps.length) { reset() } return P.toggle() }
    if (vz === 'step') { P.stop(); return step() }
    if (vz === 'reset') { P.stop(); reset(); return render(t('ri_c_start')) }
    if (sp) return P.setSpeed(sp)
    if (act === 'mode' || act === 'scen') {
      P.stop()
      if (act === 'mode') mode = val; else scen = val
      reset()
      return render(t('ri_c_mode', { m: t('ri_m_' + mode), s: t('ri_s_' + scen) }))
    }
  }
  render(t('ri_c_start'))
}

// =====================================================================
// rel-outbox
// =====================================================================
vzI18n({
  ro_title: 'Dual write vs transactional outbox — saved the order, published the event?',
  ro_try: 'In <b>Dual write</b>, pick a crash point and step through. Then switch to <b>Outbox + relay</b>, pick "relay crashes after publish" and step with the idempotent consumer OFF, then ON.',
  ro_expect: 'Dual write loses the event (crash after commit) or publishes a ghost (crash before commit). The outbox never loses or invents an event, but may deliver it twice — the inbox table turns that into one effect.',
  ro_m_dual: 'Dual write', ro_m_outbox: 'Outbox + relay',
  ro_k_none: 'No crash', ro_k_afterCommit: '💥 after DB commit, before publish', ro_k_afterPublish: '💥 after publish, before DB commit',
  ro_k_beforeCommit: '💥 app crashes before COMMIT', ro_k_relay: '💥 relay crashes after publish, before marking sent',
  ro_inbox: 'Idempotent consumer (inbox)', ro_on: 'ON', ro_off: 'OFF',
  ro_db: 'Order service database', ro_orders: 'orders', ro_outbox: 'outbox', ro_broker: 'Broker topic "orders"',
  ro_consumer: 'Consumer (notification service)', ro_processed: 'processed_messages', ro_emails: 'emails sent',
  ro_empty: '(empty)', ro_sent: 'sent', ro_unsent: 'unsent', ro_uncommitted: 'uncommitted', ro_na: 'not used in dual write',
  ro_a_app: 'App', ro_a_relay: 'Relay', ro_a_consumer: 'Consumer', ro_steps: 'Steps', ro_step: 'Step {i}/{n}',
  ro_c_start: 'Order 42 must be saved in Postgres <i>and</i> announced on the broker so the notification service emails the customer. Press Step.',
  ro_c_mode: 'Mode: {m}. Crash: {k}. Press Step.',
  ro_c_d_commit: 'The order is committed in Postgres. Now the app must also tell the broker — a second, separate system.',
  ro_c_d_pub: 'The app publishes OrderCreated(42). Two writes to two systems with no transaction spanning both: that is the dual write.',
  ro_c_d_crash1: '💥 The pod dies right after COMMIT, before publishing. On restart nothing remembers that an event is owed — no retry can happen because nobody knows anything is missing.',
  ro_c_d_begin: 'Variant: publish inside the transaction, before COMMIT ("so we never lose the event"). Order 42 exists only inside this open transaction.',
  ro_c_d_pub2: 'OrderCreated(42) is published while the transaction is still open. The message is out and cannot be un-sent.',
  ro_c_d_crash2: '💥 The pod dies before COMMIT. Postgres rolls the transaction back: order 42 never existed.',
  ro_c_ghost: 'The consumer processes OrderCreated(42) and emails the customer about an order that does not exist.',
  ro_c_consume: 'The consumer reads message {id} and sends the confirmation email.',
  ro_c_consume_inbox: 'The consumer inserts message id {id} into processed_messages (1 row = first time) and sends the email in the same transaction.',
  ro_c_o_commit: 'Order and event are written in <b>one local transaction</b>: both rows exist or neither does. No network call yet.',
  ro_c_o_poll: 'The relay polls unsent rows. <code>FOR UPDATE SKIP LOCKED</code> lets several relay instances share the work without grabbing the same row.',
  ro_c_o_pub: 'The relay publishes message 1 (the outbox id travels with it as the message id).',
  ro_c_o_mark: 'Marked as sent. Had the relay died before this line, the row would still be unsent and published again — at-least-once.',
  ro_c_o_begin: 'Both rows are inserted inside one still-open transaction.',
  ro_c_o_crash: '💥 The app dies before COMMIT. Postgres rolls back both rows: no order, no event. Consistent — the client gets an error and can retry with its idempotency key.',
  ro_c_o_nothing: 'The relay finds no unsent rows. Nothing was half-done.',
  ro_c_o_crashr: '💥 The relay dies after publishing but before <code>UPDATE … sent_at</code>. Its transaction rolls back: row 1 is still unsent and its lock is released.',
  ro_c_o_repoll: 'The relay restarts and polls again: row 1 is still unsent.',
  ro_c_o_repub: 'Message 1 is published a second time. The topic now holds two copies — at-least-once delivery.',
  ro_c_dup_skip: 'Copy 2 of message 1: <code>INSERT INTO processed_messages … ON CONFLICT DO NOTHING</code> affects 0 rows, so the consumer skips it. Duplicate absorbed.',
  ro_c_dup_twice: 'Copy 2 of message 1 is processed like a new message: a second email. At-least-once without an idempotent consumer means duplicates.',
  ro_o_ok: '✓ Consistent: order 42 exists and exactly one email was sent.',
  ro_o_ok_dup: '✓ The broker delivered message 1 twice (at-least-once); the inbox turned it into exactly one effect.',
  ro_o_none: '✓ Consistent: neither the order nor the event exists.',
  ro_o_lost: '✗ Lost event: order 42 is committed but no message was ever published — downstream will never know.',
  ro_o_ghost: '✗ Ghost event: an email went out for order 42, which does not exist.',
  ro_o_dup: '✗ Duplicate effect: the customer got {n} emails for one order.'
}, {
  ro_title: 'Dual write và transactional outbox — đã lưu order, đã publish event chưa?',
  ro_try: 'Ở <b>Dual write</b>, chọn một điểm crash rồi đi từng bước. Sau đó chuyển sang <b>Outbox + relay</b>, chọn "relay crash sau khi publish" và đi từng bước khi idempotent consumer TẮT, rồi BẬT.',
  ro_expect: 'Dual write làm mất event (crash sau commit) hoặc publish một event ma (crash trước commit). Outbox không bao giờ mất hay bịa ra event, nhưng có thể giao hai lần — bảng inbox biến điều đó thành một effect duy nhất.',
  ro_m_dual: 'Dual write', ro_m_outbox: 'Outbox + relay',
  ro_k_none: 'Không crash', ro_k_afterCommit: '💥 sau DB commit, trước publish', ro_k_afterPublish: '💥 sau publish, trước DB commit',
  ro_k_beforeCommit: '💥 app crash trước COMMIT', ro_k_relay: '💥 relay crash sau publish, trước khi đánh dấu đã gửi',
  ro_inbox: 'Idempotent consumer (inbox)', ro_on: 'BẬT', ro_off: 'TẮT',
  ro_db: 'Database của order service', ro_orders: 'orders', ro_outbox: 'outbox', ro_broker: 'Topic "orders" trên broker',
  ro_consumer: 'Consumer (notification service)', ro_processed: 'processed_messages', ro_emails: 'email đã gửi',
  ro_empty: '(trống)', ro_sent: 'đã gửi', ro_unsent: 'chưa gửi', ro_uncommitted: 'chưa commit', ro_na: 'không dùng trong dual write',
  ro_a_app: 'App', ro_a_relay: 'Relay', ro_a_consumer: 'Consumer', ro_steps: 'Các bước', ro_step: 'Bước {i}/{n}',
  ro_c_start: 'Order 42 phải được lưu trong Postgres <i>và</i> được thông báo lên broker để notification service gửi email cho khách. Bấm Bước.',
  ro_c_mode: 'Chế độ: {m}. Crash: {k}. Bấm Bước.',
  ro_c_d_commit: 'Order đã commit trong Postgres. Giờ app còn phải báo cho broker — một hệ thống thứ hai, tách biệt.',
  ro_c_d_pub: 'App publish OrderCreated(42). Hai lần ghi vào hai hệ thống mà không có transaction nào bao cả hai: đó là dual write.',
  ro_c_d_crash1: '💥 Pod chết ngay sau COMMIT, trước khi publish. Khi khởi động lại, không gì nhớ rằng còn nợ một event — không thể retry vì không ai biết có thứ bị thiếu.',
  ro_c_d_begin: 'Biến thể: publish bên trong transaction, trước COMMIT ("để không bao giờ mất event"). Order 42 chỉ tồn tại bên trong transaction đang mở này.',
  ro_c_d_pub2: 'OrderCreated(42) được publish khi transaction vẫn đang mở. Message đã đi và không thể thu hồi.',
  ro_c_d_crash2: '💥 Pod chết trước COMMIT. Postgres rollback transaction: order 42 chưa từng tồn tại.',
  ro_c_ghost: 'Consumer xử lý OrderCreated(42) và gửi email cho khách về một order không tồn tại.',
  ro_c_consume: 'Consumer đọc message {id} và gửi email xác nhận.',
  ro_c_consume_inbox: 'Consumer chèn message id {id} vào processed_messages (1 dòng = lần đầu) và gửi email trong cùng transaction.',
  ro_c_o_commit: 'Order và event được ghi trong <b>một local transaction</b>: hoặc cả hai dòng cùng tồn tại, hoặc không dòng nào. Chưa có network call nào.',
  ro_c_o_poll: 'Relay poll các dòng chưa gửi. <code>FOR UPDATE SKIP LOCKED</code> cho phép nhiều instance relay chia việc mà không lấy trùng một dòng.',
  ro_c_o_pub: 'Relay publish message 1 (outbox id đi kèm làm message id).',
  ro_c_o_mark: 'Đã đánh dấu là đã gửi. Nếu relay chết trước dòng này, dòng đó vẫn chưa gửi và sẽ được publish lại — at-least-once.',
  ro_c_o_begin: 'Cả hai dòng được chèn trong một transaction vẫn đang mở.',
  ro_c_o_crash: '💥 App chết trước COMMIT. Postgres rollback cả hai dòng: không order, không event. Nhất quán — client nhận lỗi và có thể retry với idempotency key của mình.',
  ro_c_o_nothing: 'Relay không tìm thấy dòng nào chưa gửi. Không có gì làm dở dang.',
  ro_c_o_crashr: '💥 Relay chết sau khi publish nhưng trước <code>UPDATE … sent_at</code>. Transaction của nó rollback: dòng 1 vẫn chưa gửi và lock được nhả ra.',
  ro_c_o_repoll: 'Relay khởi động lại và poll tiếp: dòng 1 vẫn chưa gửi.',
  ro_c_o_repub: 'Message 1 được publish lần thứ hai. Topic giờ có hai bản — đây là at-least-once delivery.',
  ro_c_dup_skip: 'Bản thứ 2 của message 1: <code>INSERT INTO processed_messages … ON CONFLICT DO NOTHING</code> ảnh hưởng 0 dòng, nên consumer bỏ qua. Bản trùng đã được hấp thụ.',
  ro_c_dup_twice: 'Bản thứ 2 của message 1 được xử lý như message mới: thêm một email nữa. At-least-once mà không có idempotent consumer nghĩa là bị trùng.',
  ro_o_ok: '✓ Nhất quán: order 42 tồn tại và đúng một email được gửi.',
  ro_o_ok_dup: '✓ Broker giao message 1 hai lần (at-least-once); inbox biến nó thành đúng một effect.',
  ro_o_none: '✓ Nhất quán: cả order lẫn event đều không tồn tại.',
  ro_o_lost: '✗ Mất event: order 42 đã commit nhưng không có message nào được publish — downstream sẽ không bao giờ biết.',
  ro_o_ghost: '✗ Event ma: email đã gửi cho order 42, một order không tồn tại.',
  ro_o_dup: '✗ Effect bị trùng: khách nhận {n} email cho một order.'
})

VIZ['rel-outbox'] = function(el){
  const CRASH = { dual: ['none', 'afterCommit', 'afterPublish'], outbox: ['none', 'beforeCommit', 'relay'] }
  let mode = 'dual', crash = 'none', inbox = false, S, steps, idx
  const SQL = {
    dCommit: 'BEGIN;\nINSERT INTO orders (id) VALUES (42);\nCOMMIT;',
    dBegin: 'BEGIN;\nINSERT INTO orders (id) VALUES (42);',
    dPub: 'kafka.send("orders", "42", "d42|OrderCreated")',
    oTx: "BEGIN;\nINSERT INTO orders (id) VALUES (42);\nINSERT INTO outbox (id, aggregate_id, type)\n  VALUES (1, '42', 'OrderCreated');",
    poll: 'SELECT id, aggregate_id FROM outbox\nWHERE sent_at IS NULL ORDER BY id\nLIMIT 50 FOR UPDATE SKIP LOCKED;',
    oPub: 'kafka.send("orders", "42", "1|OrderCreated")',
    mark: 'UPDATE outbox SET sent_at = now() WHERE id = 1;\nCOMMIT;',
    cons: id => inbox
      ? `BEGIN;\nINSERT INTO processed_messages (consumer, message_id)\n  VALUES ('notifier', '${id}') ON CONFLICT DO NOTHING;\nINSERT INTO notifications (order_id) VALUES ('42');\nCOMMIT;`
      : "INSERT INTO notifications (order_id) VALUES ('42');"
  }
  function build(){
    const L = []
    const s = (who, sql, cap, go) => L.push({ who: who, sql: sql, cap: cap, go: go || function(){} })
    const consume = function(){
      const m = S.topic[S.offset++]
      if (!m) return
      if (inbox) { if (S.processed.indexOf(m.id) >= 0) return; S.processed.push(m.id) }
      S.emails.push(m.order)
    }
    const consumeStep = function(id){ s('consumer', SQL.cons(id), inbox ? t('ro_c_consume_inbox', { id: id }) : t('ro_c_consume', { id: id }), consume) }
    if (mode === 'dual') {
      if (crash === 'afterPublish') {
        s('app', SQL.dBegin, t('ro_c_d_begin'), () => { S.orders.push({ id: 42, committed: false }) })
        s('app', SQL.dPub, t('ro_c_d_pub2'), () => S.topic.push({ id: 'd42', order: 42 }))
        s('crash', null, t('ro_c_d_crash2'), () => { S.orders = [] })
        s('consumer', SQL.cons('d42'), t('ro_c_ghost'), consume)
      } else {
        s('app', SQL.dCommit, t('ro_c_d_commit'), () => S.orders.push({ id: 42, committed: true }))
        if (crash === 'afterCommit') s('crash', null, t('ro_c_d_crash1'))
        else { s('app', SQL.dPub, t('ro_c_d_pub'), () => S.topic.push({ id: 'd42', order: 42 })); consumeStep('d42') }
      }
    } else {
      if (crash === 'beforeCommit') {
        s('app', SQL.oTx, t('ro_c_o_begin'), () => { S.orders.push({ id: 42, committed: false }); S.outbox.push({ id: 1, sent: false, committed: false }) })
        s('crash', null, t('ro_c_o_crash'), () => { S.orders = []; S.outbox = [] })
        s('relay', SQL.poll + '\n-- 0 rows', t('ro_c_o_nothing'))
      } else {
        s('app', SQL.oTx + '\nCOMMIT;', t('ro_c_o_commit'), () => { S.orders.push({ id: 42, committed: true }); S.outbox.push({ id: 1, sent: false, committed: true }) })
        s('relay', SQL.poll + '\n-- 1 row: id = 1', t('ro_c_o_poll'))
        s('relay', SQL.oPub, t('ro_c_o_pub'), () => S.topic.push({ id: '1', order: 42 }))
        if (crash === 'relay') {
          s('crash', null, t('ro_c_o_crashr'))
          s('relay', SQL.poll + '\n-- 1 row: id = 1 (again)', t('ro_c_o_repoll'))
          s('relay', SQL.oPub, t('ro_c_o_repub'), () => S.topic.push({ id: '1', order: 42 }))
        }
        s('relay', SQL.mark, t('ro_c_o_mark'), () => { S.outbox.forEach(r => { r.sent = true }) })
        consumeStep('1')
        if (crash === 'relay') s('consumer', SQL.cons('1') + (inbox ? '\n-- 0 rows inserted → skip' : ''), inbox ? t('ro_c_dup_skip') : t('ro_c_dup_twice'), consume)
      }
    }
    return L
  }
  function reset(){ S = { orders: [], outbox: [], topic: [], offset: 0, processed: [], emails: [] }; steps = build(); idx = 0 }
  function outcome(){
    if (idx < steps.length) return ''
    const has = S.orders.some(o => o.committed)
    if (S.emails.length > 1) return relBanner(false, t('ro_o_dup', { n: S.emails.length }))
    if (!has && S.emails.length) return relBanner(false, t('ro_o_ghost'))
    if (has && !S.topic.length) return relBanner(false, t('ro_o_lost'))
    if (!has) return relBanner(true, t('ro_o_none'))
    return relBanner(true, S.topic.length > 1 ? t('ro_o_ok_dup') : t('ro_o_ok'))
  }
  const list = (items, fn) => items.length ? items.map(fn).join('') : `<div style="font-size:12px;color:var(--muted)">${t('ro_empty')}</div>`
  const line = s => `<div style="font-size:12px;margin:2px 0">${s}</div>`
  function render(caption){
    const q = s => el.querySelector(s)
    q('.ro-tools').innerHTML =
      relRow(relBtn('mode', 'dual', t('ro_m_dual'), mode === 'dual') + relBtn('mode', 'outbox', t('ro_m_outbox'), mode === 'outbox')) +
      relRow(CRASH[mode].map(k => relBtn('crash', k, t('ro_k_' + k), crash === k, k === 'none' ? '' : 'bad')).join('')) +
      relRow(relBtn('inbox', undefined, `${t('ro_inbox')}: ${inbox ? t('ro_on') : t('ro_off')}`, inbox))
    const db = `<div style="font-size:11px;font-weight:700;margin-top:2px">${t('ro_orders')}</div>` +
      list(S.orders, o => line(`#${o.id} ${o.committed ? '' : '<i>(' + t('ro_uncommitted') + ')</i>'}`)) +
      `<div style="font-size:11px;font-weight:700;margin-top:6px">${t('ro_outbox')}</div>` +
      (mode === 'dual' ? `<div style="font-size:12px;color:var(--muted)">${t('ro_na')}</div>`
        : list(S.outbox, r => line(`id ${r.id} · OrderCreated(42) · <b>${r.sent ? t('ro_sent') : t('ro_unsent')}</b>${r.committed ? '' : ' <i>(' + t('ro_uncommitted') + ')</i>'}`)))
    const topic = list(S.topic, (m, i) => line(`offset ${i}: <code>${m.id}|OrderCreated(42)</code>${i < S.offset ? ' ✓' : ''}`))
    const cons = `<div style="font-size:11px;font-weight:700">${t('ro_processed')}</div>` +
      (inbox ? list(S.processed, id => line(`<code>notifier / ${id}</code>`)) : `<div style="font-size:12px;color:var(--muted)">${t('ro_off')}</div>`) +
      `<div style="font-size:11px;font-weight:700;margin-top:6px">${t('ro_emails')}: ${S.emails.length}</div>` +
      list(S.emails, o => line(`✉ order #${o}`))
    q('.ro-panels').innerHTML = relBox(t('ro_db'), db) + relBox(t('ro_broker'), topic) + relBox(t('ro_consumer'), cons)
    const who = { app: t('ro_a_app'), relay: t('ro_a_relay'), consumer: t('ro_a_consumer'), crash: '💥' }
    q('.ro-log').innerHTML = relBox(`${t('ro_steps')} · ${t('ro_step', { i: idx, n: steps.length })}`,
      steps.slice(0, idx).map((s, i) => `<div style="border:${i === idx - 1 ? 2 : 1}px solid var(${i === idx - 1 ? '--accent' : '--border'});border-radius:6px;padding:4px 6px;margin:4px 0;background:var(--bg)"><b style="font-size:12px">${i + 1}. ${who[s.who]}</b>${s.sql ? relCode(s.sql) : ''}</div>`).join('') || '—')
    q('.ro-out').innerHTML = outcome()
    const st = el.querySelector('[data-vz="step"]'); if (st) st.disabled = idx >= steps.length
    vzCaption(el, caption)
  }
  function step(){
    if (idx >= steps.length) return false
    const s = steps[idx++]
    s.go(); render(s.cap)
    return idx < steps.length
  }
  const body = `<div class="ro-tools"></div>
    <div class="ro-panels" style="display:flex;flex-wrap:wrap;gap:8px"></div>
    <div class="ro-log" style="display:flex;margin-top:8px"></div>
    <div class="ro-out"></div>
    ${vzControls({ play: true, step: true, speed: true })}`
  el.innerHTML = vzShell(t('ro_title'), body, t('ro_try'), t('ro_expect'))
  reset()
  const P = relPlayer(el, step, 1800)
  el.onclick = function(e){
    const b = e.target.closest('button'); if (!b) return
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), act = b.getAttribute('data-act'), val = b.getAttribute('data-val')
    if (vz === 'play') { if (idx >= steps.length) reset(); return P.toggle() }
    if (vz === 'step') { P.stop(); return step() }
    if (vz === 'reset') { P.stop(); reset(); return render(t('ro_c_start')) }
    if (sp) return P.setSpeed(sp)
    if (act === 'mode' || act === 'crash' || act === 'inbox') {
      P.stop()
      if (act === 'mode') { mode = val; crash = 'none' } else if (act === 'crash') crash = val; else inbox = !inbox
      reset()
      return render(t('ro_c_mode', { m: t('ro_m_' + mode), k: t('ro_k_' + crash) }) + (act === 'inbox' ? ` ${t('ro_inbox')}: <b>${inbox ? t('ro_on') : t('ro_off')}</b>.` : ''))
    }
  }
  render(t('ro_c_start'))
}

// =====================================================================
// rel-saga
// =====================================================================
vzI18n({
  rs_title: 'Saga — order → payment → inventory → shipping, with compensations',
  rs_try: 'Choose <b>Fail: Shipping</b> and step through in Choreography, then in Orchestration. Watch the "What others can see" panel while the saga runs.',
  rs_expect: 'Completed steps are undone in reverse order by compensations (release stock, refund, cancel) — and in between, other people already saw the charge and the reserved stock. Nothing is rolled back; it is corrected.',
  rs_chor: 'Choreography (events)', rs_orch: 'Orchestration (commands)',
  rs_f_none: 'No failure', rs_f: 'Fail: {svc}',
  rs_order: 'Order', rs_payment: 'Payment', rs_inventory: 'Inventory', rs_shipping: 'Shipping', rs_orchestrator: 'Orchestrator', rs_bus: 'Event bus',
  rs_msgs: 'Messages', rs_visible: 'What others can see right now (no isolation between steps)', rs_step: 'Step {i}/{n}',
  rs_saga_state: 'Saga log: {s}',
  rs_c_start: 'One business transaction spans four services, each with its own database. There is no global ROLLBACK: each step commits locally, and a failure is handled by running compensations. Press Step.',
  rs_c_mode: '{m}, {f}. Press Step.',
  rs_c_first: '<b>Order</b> saves order 42 as PENDING and publishes <code>OrderCreated</code> (via its outbox). Nobody coordinates: each service reacts to the events it subscribes to.',
  rs_c_hear: '<b>{svc}</b> hears <code>{ev}</code>, commits its local step ({state}) and publishes <code>{out}</code>.',
  rs_c_fail: '<b>{svc}</b> hears <code>{ev}</code> but its local step fails (FAILED). It publishes <code>{out}</code>; services that already committed must react to it.',
  rs_c_comp: '<b>{svc}</b> hears <code>{ev}</code> and runs its <b>compensation</b> ({state}), then publishes <code>{out}</code>.',
  rs_c_cancel: '<b>Order</b> hears <code>{ev}</code> and marks order 42 CANCELLED. The saga ended in a compensated state, not a rolled-back one.',
  rs_c_confirm: '<b>Order</b> hears <code>ShipmentScheduled</code> and marks order 42 CONFIRMED. Saga complete.',
  rs_o_first: 'The <b>orchestrator</b> records a new saga and tells Order to save order 42 as PENDING.',
  rs_o_step: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code>. Its local transaction commits ({state}); the reply goes back and the orchestrator records the step.',
  rs_o_fail: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code> — it fails (FAILED). The orchestrator knows exactly which steps completed and walks back through them in reverse.',
  rs_o_comp: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code> (compensation → {state}). Compensations must be idempotent and retried until they succeed.',
  rs_o_cancel: 'Orchestrator → <b>Order</b>: <code>RejectOrder</code> → CANCELLED. The saga ended compensated.',
  rs_o_done: 'Orchestrator → <b>Order</b>: <code>ApproveOrder</code> → CONFIRMED. Saga complete.',
  rs_v_none: 'Nothing has happened yet.',
  rs_v_pending: 'The order page says "Pending" — a semantic lock: other actions on this order should wait.',
  rs_v_charged: 'The customer\'s card already shows −€100 although the order is not confirmed.',
  rs_v_refunded: 'The card shows −€100 and then a separate +€100 refund — a visible correction, not an undo.',
  rs_v_reserved: 'Other shoppers see one item less in stock.',
  rs_v_released: 'The item is back in stock — someone may have been told "sold out" in the meantime.',
  rs_v_sched: 'The warehouse already sees a pick job.',
  rs_v_confirmed: 'Order confirmed; all services agree.',
  rs_v_cancelled: 'Order cancelled; every completed step has been compensated.',
  rs_o_ok: '✓ Saga completed: order CONFIRMED.', rs_o_comp_done: '✓ Saga compensated: order CANCELLED and every step that had completed was undone by its compensation.'
}, {
  rs_title: 'Saga — order → payment → inventory → shipping, kèm compensation',
  rs_try: 'Chọn <b>Lỗi: Shipping</b> và đi từng bước ở Choreography, rồi ở Orchestration. Theo dõi ô "Người khác đang thấy gì" trong lúc saga chạy.',
  rs_expect: 'Các bước đã xong được hoàn tác theo thứ tự ngược bằng compensation (nhả hàng, hoàn tiền, huỷ đơn) — và trong lúc đó người khác đã thấy khoản charge và lượng hàng bị giữ. Không có gì được rollback; nó được sửa lại.',
  rs_chor: 'Choreography (event)', rs_orch: 'Orchestration (command)',
  rs_f_none: 'Không lỗi', rs_f: 'Lỗi: {svc}',
  rs_order: 'Order', rs_payment: 'Payment', rs_inventory: 'Inventory', rs_shipping: 'Shipping', rs_orchestrator: 'Orchestrator', rs_bus: 'Event bus',
  rs_msgs: 'Message', rs_visible: 'Người khác đang thấy gì (không có isolation giữa các bước)', rs_step: 'Bước {i}/{n}',
  rs_saga_state: 'Saga log: {s}',
  rs_c_start: 'Một giao dịch nghiệp vụ trải qua bốn service, mỗi service có database riêng. Không có ROLLBACK toàn cục: mỗi bước commit cục bộ, và lỗi được xử lý bằng cách chạy compensation. Bấm Bước.',
  rs_c_mode: '{m}, {f}. Bấm Bước.',
  rs_c_first: '<b>Order</b> lưu order 42 ở trạng thái PENDING và publish <code>OrderCreated</code> (qua outbox). Không ai điều phối: mỗi service tự phản ứng với event mà nó subscribe.',
  rs_c_hear: '<b>{svc}</b> nhận <code>{ev}</code>, commit bước cục bộ của mình ({state}) và publish <code>{out}</code>.',
  rs_c_fail: '<b>{svc}</b> nhận <code>{ev}</code> nhưng bước cục bộ thất bại (FAILED). Nó publish <code>{out}</code>; các service đã commit phải phản ứng với event này.',
  rs_c_comp: '<b>{svc}</b> nhận <code>{ev}</code> và chạy <b>compensation</b> của mình ({state}), rồi publish <code>{out}</code>.',
  rs_c_cancel: '<b>Order</b> nhận <code>{ev}</code> và đánh dấu order 42 là CANCELLED. Saga kết thúc ở trạng thái đã compensate, không phải đã rollback.',
  rs_c_confirm: '<b>Order</b> nhận <code>ShipmentScheduled</code> và đánh dấu order 42 là CONFIRMED. Saga hoàn tất.',
  rs_o_first: '<b>Orchestrator</b> ghi nhận một saga mới và bảo Order lưu order 42 ở trạng thái PENDING.',
  rs_o_step: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code>. Local transaction commit ({state}); reply quay về và orchestrator ghi lại bước này.',
  rs_o_fail: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code> — thất bại (FAILED). Orchestrator biết chính xác những bước nào đã xong và đi ngược lại từng bước.',
  rs_o_comp: 'Orchestrator → <b>{svc}</b>: <code>{cmd}</code> (compensation → {state}). Compensation phải idempotent và được retry tới khi thành công.',
  rs_o_cancel: 'Orchestrator → <b>Order</b>: <code>RejectOrder</code> → CANCELLED. Saga kết thúc ở trạng thái đã compensate.',
  rs_o_done: 'Orchestrator → <b>Order</b>: <code>ApproveOrder</code> → CONFIRMED. Saga hoàn tất.',
  rs_v_none: 'Chưa có gì xảy ra.',
  rs_v_pending: 'Trang đơn hàng hiện "Đang xử lý" — một semantic lock: các thao tác khác trên đơn này nên chờ.',
  rs_v_charged: 'Thẻ của khách đã hiện −€100 dù đơn chưa được xác nhận.',
  rs_v_refunded: 'Thẻ hiện −€100 rồi một khoản hoàn +€100 riêng — một bút toán sửa mà ai cũng thấy, không phải undo.',
  rs_v_reserved: 'Khách khác thấy tồn kho bớt đi một món.',
  rs_v_released: 'Món hàng đã trở lại kho — trong lúc đó có thể ai đó đã được báo "hết hàng".',
  rs_v_sched: 'Kho đã thấy một lệnh lấy hàng.',
  rs_v_confirmed: 'Đơn đã xác nhận; mọi service đều khớp nhau.',
  rs_v_cancelled: 'Đơn đã huỷ; mọi bước đã hoàn thành đều được compensate.',
  rs_o_ok: '✓ Saga hoàn tất: order CONFIRMED.', rs_o_comp_done: '✓ Saga đã compensate: order CANCELLED và mọi bước đã hoàn thành đều được hoàn tác bằng compensation.'
})

VIZ['rel-saga'] = function(el){
  const SVCS = ['order', 'payment', 'inventory', 'shipping']
  const FWD = { payment: ['ChargePayment', 'CHARGED', 'PaymentCharged', 'PaymentFailed'],
    inventory: ['ReserveStock', 'RESERVED', 'StockReserved', 'StockReservationFailed'],
    shipping: ['ScheduleShipment', 'SCHEDULED', 'ShipmentScheduled', 'ShipmentFailed'] }
  const COMP = { payment: ['RefundPayment', 'REFUNDED', 'PaymentRefunded'], inventory: ['ReleaseStock', 'RELEASED', 'StockReleased'] }
  let mode = 'chor', fail = 'none', S, steps, idx
  const nm = s => t('rs_' + s)

  function build(){
    const L = []
    const add = (svc, state, msg, kind, cap) => L.push({ svc: svc, state: state, msg: msg, kind: kind, cap: cap })
    const chain = ['payment', 'inventory', 'shipping']
    if (mode === 'orch') {
      add('order', 'PENDING', 'CreateOrder', 'cmd', t('rs_o_first'))
      for (let i = 0; i < chain.length; i++) {
        const svc = chain[i], f = FWD[svc]
        if (fail === svc) {
          add(svc, 'FAILED', f[0], 'cmd', t('rs_o_fail', { svc: nm(svc), cmd: f[0] }))
          for (let j = i - 1; j >= 0; j--) { const c = COMP[chain[j]]; add(chain[j], c[1], c[0], 'cmd', t('rs_o_comp', { svc: nm(chain[j]), cmd: c[0], state: c[1] })) }
          add('order', 'CANCELLED', 'RejectOrder', 'cmd', t('rs_o_cancel'))
          return L
        }
        add(svc, f[1], f[0], 'cmd', t('rs_o_step', { svc: nm(svc), cmd: f[0], state: f[1] }))
      }
      add('order', 'CONFIRMED', 'ApproveOrder', 'cmd', t('rs_o_done'))
    } else {
      add('order', 'PENDING', 'OrderCreated', 'ev', t('rs_c_first'))
      let last = 'OrderCreated'
      for (let i = 0; i < chain.length; i++) {
        const svc = chain[i], f = FWD[svc]
        if (fail === svc) {
          add(svc, 'FAILED', f[3], 'ev', t('rs_c_fail', { svc: nm(svc), ev: last, out: f[3] }))
          last = f[3]
          for (let j = i - 1; j >= 0; j--) { const c = COMP[chain[j]]; add(chain[j], c[1], c[2], 'ev', t('rs_c_comp', { svc: nm(chain[j]), ev: last, state: c[1], out: c[2] })); last = c[2] }
          add('order', 'CANCELLED', null, 'ev', t('rs_c_cancel', { ev: last }))
          return L
        }
        add(svc, f[1], f[2], 'ev', t('rs_c_hear', { svc: nm(svc), ev: last, state: f[1], out: f[2] }))
        last = f[2]
      }
      add('order', 'CONFIRMED', null, 'ev', t('rs_c_confirm'))
    }
    return L
  }
  function reset(){ S = { st: { order: '—', payment: '—', inventory: '—', shipping: '—' }, msgs: [], active: null }; steps = build(); idx = 0 }
  function visible(){
    const s = S.st, v = []
    if (s.order === '—') return [t('rs_v_none')]
    if (s.order === 'CONFIRMED') return [t('rs_v_confirmed')]
    if (s.order === 'CANCELLED') v.push(t('rs_v_cancelled'))
    if (s.order === 'PENDING') v.push(t('rs_v_pending'))
    if (s.payment === 'CHARGED') v.push(t('rs_v_charged'))
    if (s.payment === 'REFUNDED') v.push(t('rs_v_refunded'))
    if (s.inventory === 'RESERVED') v.push(t('rs_v_reserved'))
    if (s.inventory === 'RELEASED') v.push(t('rs_v_released'))
    if (s.shipping === 'SCHEDULED') v.push(t('rs_v_sched'))
    return v
  }
  const tone = st => st === 'FAILED' || st === 'CANCELLED' ? '--red' : st === 'REFUNDED' || st === 'RELEASED' ? '--amber' : st === '—' ? '--muted' : st === 'PENDING' ? '--blue' : '--green'
  function render(caption){
    const q = s => el.querySelector(s)
    q('.rs-tools').innerHTML =
      relRow(relBtn('mode', 'chor', t('rs_chor'), mode === 'chor') + relBtn('mode', 'orch', t('rs_orch'), mode === 'orch')) +
      relRow(relBtn('fail', 'none', t('rs_f_none'), fail === 'none') +
        ['payment', 'inventory', 'shipping'].map(s => relBtn('fail', s, t('rs_f', { svc: nm(s) }), fail === s, 'bad')).join(''))
    const done = steps.slice(0, idx).map(s => s.msg || '✓').join(' → ')
    const hub = mode === 'orch'
      ? `<div style="border:2px solid var(--purple);border-radius:8px;padding:.4rem .6rem;margin-bottom:8px;font-size:12px"><b>${t('rs_orchestrator')}</b> · ${t('rs_saga_state', { s: done || '—' })}</div>`
      : `<div style="border:1px dashed var(--border2);border-radius:8px;padding:.4rem .6rem;margin-bottom:8px;font-size:12px"><b>${t('rs_bus')}</b> · ${done || '—'}</div>`
    const cards = SVCS.map(function(s, i){
      const st = S.st[s], act = S.active === s
      return `<div style="flex:1 1 120px;min-width:0;border:${act ? 3 : 1}px solid var(${act ? '--accent' : '--border'});border-radius:8px;padding:.45rem .55rem;background:var(--bg2)">
        <div style="font-size:11px;color:var(--muted)">${i + 1}</div><div style="font-weight:700;font-size:13px">${nm(s)}</div>
        <div style="margin-top:4px;font-size:12px;font-weight:700;color:var(${tone(st)})">${st}</div></div>`
    }).join('<div aria-hidden="true" style="align-self:center;color:var(--muted)">→</div>')
    q('.rs-flow').innerHTML = hub + `<div style="display:flex;flex-wrap:wrap;gap:6px">${cards}</div>`
    q('.rs-side').innerHTML =
      relBox(`${t('rs_msgs')} · ${t('rs_step', { i: idx, n: steps.length })}`,
        S.msgs.length ? S.msgs.map((m, i) => `<div style="font-size:12px;margin:2px 0${i === S.msgs.length - 1 ? ';font-weight:700' : ''}">${m}</div>`).join('') : '—') +
      relBox(t('rs_visible'), visible().map(v => `<div style="font-size:12px;margin:2px 0">• ${v}</div>`).join(''))
    let out = ''
    if (idx >= steps.length) out = S.st.order === 'CONFIRMED' ? relBanner(true, t('rs_o_ok')) : relBanner(true, t('rs_o_comp_done'))
    q('.rs-out').innerHTML = out
    const st = el.querySelector('[data-vz="step"]'); if (st) st.disabled = idx >= steps.length
    vzCaption(el, caption)
  }
  function step(){
    if (idx >= steps.length) return false
    const s = steps[idx++]
    S.st[s.svc] = s.state; S.active = s.svc
    if (s.msg) S.msgs.push(s.kind === 'cmd' ? `→ ${nm(s.svc)}: <code>${s.msg}</code>` : `⚡ ${nm(s.svc)}: <code>${s.msg}</code>`)
    render(s.cap)
    return idx < steps.length
  }
  const body = `<div class="rs-tools"></div><div class="rs-flow"></div>
    <div class="rs-side" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"></div>
    <div class="rs-out"></div>
    ${vzControls({ play: true, step: true, speed: true })}`
  el.innerHTML = vzShell(t('rs_title'), body, t('rs_try'), t('rs_expect'))
  reset()
  const P = relPlayer(el, step, 1600)
  el.onclick = function(e){
    const b = e.target.closest('button'); if (!b) return
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), act = b.getAttribute('data-act'), val = b.getAttribute('data-val')
    if (vz === 'play') { if (idx >= steps.length) reset(); return P.toggle() }
    if (vz === 'step') { P.stop(); return step() }
    if (vz === 'reset') { P.stop(); reset(); return render(t('rs_c_start')) }
    if (sp) return P.setSpeed(sp)
    if (act === 'mode' || act === 'fail') {
      P.stop()
      if (act === 'mode') mode = val; else fail = val
      reset()
      return render(t('rs_c_mode', { m: t('rs_' + mode), f: fail === 'none' ? t('rs_f_none') : t('rs_f', { svc: nm(fail) }) }))
    }
  }
  render(t('rs_c_start'))
}

})()
