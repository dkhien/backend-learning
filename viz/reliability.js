// ── Reliability simulations (rel-w19), visual-guide anatomy ──
// rel-breaker     A → B request stream, retry timelines (no jitter / jitter / breaker), traffic-light breaker
// rel-idempotency two requests racing on a timeline; check-then-insert vs unique claim; crash + lease
// rel-outbox      App → DB(orders + outbox) → relay → broker → consumer; a token walks; crash points are clickable gaps
// rel-saga        four services in a chain; a failure runs compensation arrows back
;(function(){

// register {key: [en, vi]}; **term** becomes bold
function reg(map){
  const en = {}, vi = {}
  const b = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  Object.keys(map).forEach(function(k){ en[k] = b(map[k][0]); vi[k] = b(map[k][1]) })
  vzI18n(en, vi)
}

// ───────────── shared kit: tap-for-definition bubbles, predict-first, score ─────────────
const KCSS = `<style>
.rx-goal{display:block;text-transform:none;letter-spacing:0;font-size:15px;line-height:1.4;font-weight:700;color:var(--text)}
.rx-chip{display:inline-flex;align-items:center;min-height:28px;padding:2px 10px;margin:2px;border-radius:999px;font-size:12px;font-weight:700;border:1.5px solid var(--accent-lt);background:var(--accent-bg);color:var(--accent);cursor:help}
.rx-bub{position:absolute;z-index:6;width:max-content;max-width:230px;padding:7px 11px;border-radius:10px;font-size:12.5px;line-height:1.4;font-weight:600;background:var(--text);color:var(--bg);box-shadow:0 6px 18px rgba(0,0,0,.28);pointer-events:none;animation:rx-pop .18s ease-out}
@keyframes rx-pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes rx-pop2{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
.rx-ask{margin-top:.7rem;padding:.6rem .8rem;border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:var(--radius)}
.rx-q{font-weight:700;font-size:13.5px;margin-bottom:.45rem}
.rx-opts,.rx-acts{display:flex;flex-wrap:wrap;gap:8px}
.rx-opts .viz-btn,.rx-acts .viz-btn,.rx-seg .viz-btn,.rx-foot .viz-btn{min-height:40px;padding:8px 14px;font-size:13px}
.rx-verdict{margin-top:.6rem;padding:.45rem .75rem;border-radius:var(--radius);font-size:13px;font-weight:700;border:1.5px solid;line-height:1.45;animation:rx-pop .25s ease-out}
.rx-verdict.ok{border-color:var(--green-lt);background:var(--green-bg);color:var(--green)}
.rx-verdict.no{border-color:var(--amber-lt);background:var(--amber-bg);color:var(--text)}
.rx-verdict.bad{border-color:var(--red-lt);background:var(--red-bg);color:var(--red)}
.rx-score{margin-left:auto}
.rx-seg{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:.6rem}
@media (prefers-reduced-motion:reduce){.rx-bub,.rx-verdict{animation:none}}
</style>`

function chipH(def, label){ return `<span class="rx-chip" role="button" tabindex="0" data-def="${def}">ⓘ ${label}</span>` }
function footH(){
  return `<div class="rx-slot"></div><div class="vz-controls rx-foot"><span class="rx-acts"></span>` +
    `<button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="rx-score"></span></div>`
}

reg({
  rx_pick: ['Pick what you think will happen.', 'Hãy chọn điều bạn đoán sẽ xảy ra.'],
  rx_q: ['🤔 Predict first', '🤔 Đoán trước đã'],
  rx_ok: ['✅ You predicted it.', '✅ Bạn đoán đúng.'],
  rx_no: ['Not quite —', 'Chưa đúng —'],
  rx_score: ['🎯 Predicted {a}/{n}', '🎯 Đoán đúng {a}/{n}'],
  rx_watch: ['Watching… wait for the result.', 'Đang chạy… chờ kết quả.']
})

// Per-viz kit: bubbles anchored in the stage, one predict question at a time, a tiny score.
function mkKit(el){
  const K = { ok: 0, n: 0, pend: null, bt: 0 }
  const q = function(s){ return el.querySelector(s) }
  K.narrow = function(){ const w = el.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 900); return w < 560 }
  K.closeBub = function(){ el.querySelectorAll('.rx-bub').forEach(function(b){ b.remove() }) }
  K.bubble = function(anchor, html){
    const st = q('.vz-stage')
    if (!st || !anchor || !anchor.getBoundingClientRect) return
    K.closeBub()
    const b = document.createElement('div'); b.className = 'rx-bub'; b.innerHTML = html
    b.style.left = '0px'; b.style.top = '0px'
    st.appendChild(b)
    const sr = st.getBoundingClientRect(), ar = anchor.getBoundingClientRect()
    let left = ar.left - sr.left + st.scrollLeft, top = ar.bottom - sr.top + st.scrollTop + 6
    left = Math.max(4, Math.min(left, st.clientWidth + st.scrollLeft - b.offsetWidth - 6))
    if (top + b.offsetHeight > st.scrollHeight - 2) top = Math.max(2, ar.top - sr.top + st.scrollTop - b.offsetHeight - 6)
    b.style.left = left + 'px'; b.style.top = top + 'px'
    clearTimeout(K.bt); K.bt = setTimeout(K.closeBub, 5000)
  }
  K.intro = function(key){
    const a = q('[data-def="' + key + '"]')
    if (a) { vzFlash(a); K.bubble(a, t(key)) }
  }
  // replace innerHTML only when it changed, so a click in progress is never swallowed
  K.put = function(sel, html){ const n = q(sel); if (n && n.__h !== html) { n.innerHTML = html; n.__h = html } }
  K.next = function(html){ vzNext(el, '<span>' + (el.__vzAuto && el.__vzAuto.running() ? t('vz_demo') : html) + '</span>') }
  K.score = function(){ K.put('.rx-score', K.n ? `<span class="vz-chip">${t('rx_score', { a: K.ok, n: K.n })}</span>` : '') }
  // ask({q, opts:[[key,label]], right, why, go})
  K.ask = function(a){
    K.pend = a
    const sl = q('.rx-slot')
    if (!sl) return
    sl.innerHTML = `<div class="rx-ask"><div class="rx-q">${t('rx_q')} · ${a.q}</div><div class="rx-opts">${
      a.opts.map(function(o){ return `<button type="button" class="viz-btn" data-pick="${o[0]}">${o[1]}</button>` }).join('')}</div></div>`
    if (sl.scrollIntoView) sl.scrollIntoView({ block: 'nearest' })
  }
  K.answer = function(k){
    const a = K.pend; if (!a) return
    K.pend = null
    const good = k === a.right
    K.n++; if (good) K.ok++
    K.score()
    const sl = q('.rx-slot')
    if (sl) sl.innerHTML = `<div class="rx-verdict ${good ? 'ok' : 'no'}">${good ? t('rx_ok') : t('rx_no')} ${a.why}</div>`
    a.go(good)
  }
  K.clear = function(){ const sl = q('.rx-slot'); if (sl) sl.innerHTML = '' }
  K.banner = function(kind, html){ const sl = q('.rx-slot'); if (sl) sl.innerHTML += `<div class="rx-verdict ${kind}">${html}</div>` }
  return K
}
// click + keyboard plumbing: bubbles on [data-def], predict picks, then the viz handler
function wire(el, K, h){
  el.onclick = function(e){
    const tg = e.target
    if (!tg || !tg.closest) return
    const d = tg.closest('[data-def]')
    if (d) { K.bubble(d, t(d.getAttribute('data-def'))); return }
    K.closeBub()
    const p = tg.closest('[data-pick]')
    if (p) { K.answer(p.getAttribute('data-pick')); return }
    h(tg)
  }
  el.onkeydown = function(e){
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('[data-def],[data-gap]') && !e.target.closest('button')) {
      e.preventDefault(); el.onclick(e)
    }
  }
}

// =====================================================================
// rel-breaker
// =====================================================================
reg({
  rb_goal: ['Watch service A call a failing service B. What keeps B alive?', 'Xem service A gọi service B đang lỗi. Điều gì giữ B sống sót?'],
  rb_s1: ['Send requests', 'Gửi request'], rb_s2: ['Break B', 'Làm B hỏng'], rb_s3: ['Add jitter', 'Thêm jitter'],
  rb_s4: ['Add the breaker', 'Thêm breaker'], rb_s5: ['Break B again', 'Làm B hỏng lần nữa'],
  rb_a_send: ['Send requests', 'Gửi request'], rb_a_break: ['💥 Break it: B goes down', '💥 Phá thử: B sập'],
  rb_a_jit: ['Add jitter and replay', 'Thêm jitter và chạy lại'], rb_a_brk: ['Add the circuit breaker', 'Thêm circuit breaker'],
  rb_a_break2: ['💥 Break it: B goes down again', '💥 Phá thử: B lại sập'],
  rb_n_send: ['click **Send requests**.', 'bấm **Gửi request**.'],
  rb_n_break: ['click **💥 Break it**. B will be down for 3 ticks.', 'bấm **💥 Phá thử**. B sẽ sập trong 3 tick.'],
  rb_n_jit: ['click **Add jitter and replay**. Same outage, new retry timing.', 'bấm **Thêm jitter và chạy lại**. Cùng sự cố, cách retry mới.'],
  rb_n_brk: ['click **Add the circuit breaker**.', 'bấm **Thêm circuit breaker**.'],
  rb_n_break2: ['click **💥 Break it** again, now with the breaker watching.', 'bấm lại **💥 Phá thử**, lần này có breaker canh.'],
  rb_n_done: ['Done. Compare the three charts, tap any label, or press Reset.', 'Xong. So sánh ba biểu đồ, chạm vào nhãn bất kỳ, hoặc bấm Đặt lại.'],
  rb_t_a: ['Service A', 'Service A'], rb_t_acall: ['caller', 'bên gọi'], rb_t_b: ['Service B', 'Service B'],
  rb_healthy: ['● healthy', '● khỏe'], rb_down: ['● DOWN', '● SẬP'], rb_lane: ['requests →', 'request →'],
  rb_p_nj: ['No jitter', 'Không jitter'], rb_p_j: ['With jitter', 'Có jitter'], rb_p_b: ['Jitter + breaker', 'Jitter + breaker'],
  rb_lg_new: ['new request', 'request mới'], rb_lg_retry: ['retry', 'retry'], rb_lg_rej: ['blocked by breaker', 'bị breaker chặn'], rb_lg_cap: ['capacity of B', 'capacity của B'],
  rb_down_lbl: ['B down', 'B sập'], rb_time: ['time →', 'thời gian →'], rb_lg_state: ['strip = breaker state', 'dải màu = trạng thái breaker'],
  rb_peak: ['Peak calls on B', 'Tải đỉnh lên B'], rb_failed: ['failed at B', 'lỗi tại B'],
  rb_light: ['circuit breaker', 'circuit breaker'], rb_closed: ['CLOSED', 'CLOSED'], rb_half: ['HALF-OPEN', 'HALF-OPEN'], rb_open: ['OPEN', 'OPEN'],
  rb_c_start: ['A calls B to get its work done. Press the button and watch the calls travel.', 'A gọi B để làm việc của mình. Bấm nút và xem các lời gọi di chuyển.'],
  rb_c_sent: ['Each **request** got ✓ back. B serves at most 10 per tick: its **capacity**.', 'Mỗi **request** nhận ✓. B xử lý tối đa 10 cái mỗi tick: đó là **capacity**.'],
  rb_c_demo1: ['A is the caller. Each blue dot is one **request** to B.', 'A là bên gọi. Mỗi chấm xanh là một **request** tới B.'],
  rb_c_demo2: ['B is healthy, so every request comes back with ✓.', 'B đang khỏe nên mọi request đều nhận ✓.'],
  rb_c_demo3: ['Next you will make B fail and watch what A does.', 'Tiếp theo bạn làm B hỏng và xem A làm gì.'],
  rb_c_run1: ['B is down → every failed call is **retried** after 2, 4, then 8 ticks.', 'B sập → mỗi call lỗi được **retry** sau 2, 4, rồi 8 tick.'],
  rb_c_end1: ['Calls that failed together retried together: waves of up to {p} hit a B that serves {c}.', 'Call lỗi cùng lúc thì retry cùng lúc: các đợt tới {p} call đập vào B chỉ chịu {c}.'],
  rb_c_run2: ['Same outage, but each retry now waits a random time: **jitter**.', 'Cùng sự cố, nhưng mỗi retry chờ một khoảng ngẫu nhiên: **jitter**.'],
  rb_c_end2: ['Retries spread out → the highest retry wave shrank. B is still hammered while down.', 'Retry được dàn ra → đợt sóng retry thấp hơn. B vẫn bị dội khi đang sập.'],
  rb_c_added: ['The **circuit breaker** sits between A and B like a fuse. CLOSED means calls pass.', '**Circuit breaker** đứng giữa A và B như cầu chì. CLOSED nghĩa là call đi qua.'],
  rb_c_run3: ['Watch the lights: failures → **OPEN** (calls blocked) → **HALF-OPEN** (a few trial calls).', 'Nhìn đèn: lỗi → **OPEN** (chặn call) → **HALF-OPEN** (vài call thử).'],
  rb_c_end3: ['Only {f} calls failed at B (without breaker: {g}). It closed again once B recovered.', 'Chỉ {f} call lỗi tại B (không breaker: {g}). Nó đóng lại khi B hồi phục.'],
  rb_q1: ['{n} failed calls all retry on the same timer. What will B see?', '{n} call lỗi đều retry theo cùng một bộ hẹn giờ. B sẽ thấy gì?'],
  rb_q1a: ['A smooth trickle', 'Dòng retry đều đặn'], rb_q1b: ['Big waves of retries', 'Các đợt retry lớn'], rb_q1c: ['No retries', 'Không có retry'],
  rb_w1: ['Identical timers fire together, so retries land as waves above capacity.', 'Hẹn giờ giống nhau nổ cùng lúc, nên retry dồn thành sóng vượt capacity.'],
  rb_q2: ['B goes down again. What will the breaker do?', 'B lại sập. Breaker sẽ làm gì?'],
  rb_q2a: ['Pass every call', 'Cho mọi call đi qua'], rb_q2b: ['Open and block calls', 'Mở và chặn call'], rb_q2c: ['Retry harder', 'Retry mạnh hơn'],
  rb_w2: ['It opens: blocking calls gives B a rest, then trial calls check recovery.', 'Nó mở: chặn call cho B nghỉ, rồi call thử kiểm tra hồi phục.'],
  rb_o3: ['✅ B was shielded and recovered by itself. Concept: circuit breaker.', '✅ B được che chắn và tự hồi phục. Khái niệm: circuit breaker.'],
  rb_d_a: ['**Service A**: the caller. It retries calls that fail.', '**Service A**: bên gọi. Nó retry các call lỗi.'],
  rb_d_b: ['**Service B**: the dependency. It serves 10 calls per tick.', '**Service B**: dependency. Xử lý 10 call mỗi tick.'],
  rb_d_req: ['**Request**: one call from A to B. ✓ worked, ✗ failed.', '**Request**: một lời gọi A → B. ✓ được, ✗ lỗi.'],
  rb_d_retry: ['**Retry**: A repeats a failed call after a growing wait.', '**Retry**: A gọi lại call lỗi sau khoảng chờ tăng dần.'],
  rb_d_cap: ['**Capacity**: calls B can serve per tick. Above it, calls fail.', '**Capacity**: số call B chịu được mỗi tick. Vượt là lỗi.'],
  rb_d_jitter: ['**Jitter**: a random wait so clients do not retry together.', '**Jitter**: chờ ngẫu nhiên để client không retry cùng lúc.'],
  rb_d_cb: ['**Circuit breaker**: a fuse that stops calls to a failing service.', '**Circuit breaker**: cầu chì chặn call tới service đang lỗi.'],
  rb_d_closed: ['**CLOSED**: normal. Calls pass and failures are counted.', '**CLOSED**: bình thường. Call đi qua, lỗi được đếm.'],
  rb_d_open: ['**OPEN**: too many failures. Calls are rejected instantly.', '**OPEN**: lỗi quá nhiều. Call bị từ chối ngay.'],
  rb_d_half: ['**HALF-OPEN**: three trial calls test whether B recovered.', '**HALF-OPEN**: ba call thử xem B đã hồi phục chưa.']
})

VIZ['rel-breaker'] = function(el){
  const TICKS = 20, DOWN = 3, FRESH = 4, BURST = 24, CAP = 10, MAXA = 4, WIN = 10, MINC = 5, THR = 50, OPENT = 2, TRIALS = 3
  const K = mkKit(el)

  // deterministic model: 20 ticks, B down for the first 3
  function sim(jitter, breaker){
    let seed = 11
    const rnd = function(){ seed = seed * 16807 % 2147483647; return seed / 2147483647 }
    let pend = [], cb = 'C', win = [], trials = [], tsent = 0, openUntil = 0, failed = 0, peak = 0, wave = 0
    const rows = []
    const rate = function(a){ return a.length ? 100 * a.filter(Boolean).length / a.length : 0 }
    for (let now = 1; now <= TICKS; now++) {
      const down = now <= DOWN
      const atts = []
      const nf = FRESH + (now === 1 ? BURST : 0)
      for (let c = 0; c < nf; c++) atts.push({ a: 1 })
      pend = pend.filter(function(r){ if (r.due <= now) { atts.push(r); return false } return true })
      for (let i = atts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = atts[i]; atts[i] = atts[j]; atts[j] = x }
      let served = 0, nNew = 0, nRet = 0, ok = 0, fail = 0, rej = 0
      atts.forEach(function(at){
        if (breaker) {
          if (cb === 'O' && now >= openUntil) { cb = 'H'; trials = []; tsent = 0 }
          if (cb === 'O' || (cb === 'H' && tsent >= TRIALS)) { rej++; return }
          if (cb === 'H') tsent++
        }
        served++; if (at.a === 1) nNew++; else nRet++
        const f = down || served > CAP
        if (f) { fail++; failed++ } else ok++
        if (breaker) {
          if (cb === 'C') {
            win.push(f); if (win.length > WIN) win.shift()
            if (win.length >= MINC && rate(win) >= THR) { cb = 'O'; openUntil = now + OPENT; win = [] }
          } else if (cb === 'H') {
            trials.push(f)
            if (trials.length >= TRIALS) { if (rate(trials) >= THR) { cb = 'O'; openUntil = now + OPENT } else { cb = 'C'; win = [] } }
          }
        }
        if (f && at.a < MAXA) {
          const base = 2 << (at.a - 1)
          pend.push({ a: at.a + 1, due: now + (jitter ? 1 + Math.floor(rnd() * 2 * base) : base) })
        }
      })
      if (now > 1) { peak = Math.max(peak, served); wave = Math.max(wave, nRet) }
      rows.push({ fresh: nNew, retry: nRet, rej: rej, ok: ok, fail: fail, cb: cb })
    }
    return { rows: rows, peak: peak, failed: failed, wave: wave }
  }
  const RUNS = { nj: sim(false, false), j: sim(true, false), b: sim(true, true) }
  const MAXY = Math.max.apply(null, [CAP * 2].concat([].concat(RUNS.nj.rows, RUNS.j.rows, RUNS.b.rows).map(function(r){ return r.fresh + r.retry + r.rej })))
  const PD = { nj: ['rb_p_nj', 'rb_d_retry'], j: ['rb_p_j', 'rb_d_jitter'], b: ['rb_p_b', 'rb_d_cb'] }
  const STRIP = [0, 1, 1, 2, 2, 3, 4, 4, 5]
  // ph: 0 start, 1 sent, 2 playing nj, 3 nj done, 4 playing j, 5 j done, 6 breaker added, 7 playing b, 8 done
  const ACT = { 0: ['send', 'rb_a_send', 'rb_n_send'], 1: ['break', 'rb_a_break', 'rb_n_break'], 3: ['jit', 'rb_a_jit', 'rb_n_jit'],
    5: ['brk', 'rb_a_brk', 'rb_n_brk'], 6: ['break2', 'rb_a_break2', 'rb_n_break2'] }
  let ph = 0, timer = null, gen = 0
  const shown = { nj: 0, j: 0, b: 0 }

  const body = KCSS + `<style>
.rb-row{display:flex;align-items:center;gap:8px}
.rb-node{flex:0 0 78px;text-align:center;padding:12px 4px;border-radius:14px;border:2px solid var(--border2);background:var(--bg2);cursor:help;transition:all .3s;box-shadow:0 2px 6px rgba(0,0,0,.08)}
.rb-nt{font-weight:800;font-size:13px}.rb-ns{font-size:11px;color:var(--muted);margin-top:2px;font-weight:700}
.rb-node.dn{border-color:var(--red);background:var(--red-bg)}.rb-ns.dn{color:var(--red)}.rb-ns.up{color:var(--green)}
.rb-lw{flex:1;min-width:0}
.rb-lane{position:relative;height:74px;margin-top:6px;border-top:2px solid var(--border2);border-bottom:2px solid var(--border2);background:var(--bg3);border-radius:6px;cursor:help}
.rb-lbl{position:absolute;left:8px;top:-10px;font-size:11px;font-weight:700;background:var(--bg);padding:0 6px;color:var(--muted);border-radius:4px}
.rb-tok{position:absolute;left:0;width:17px;height:17px;border-radius:50%;background:var(--blue);color:#fff;font-size:11px;font-weight:800;line-height:17px;text-align:center;transition:left .5s linear,opacity .4s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.rb-tok.retry{background:var(--amber)}.rb-tok.ok{background:var(--green)}.rb-tok.fail{background:var(--red)}.rb-tok.rej{background:var(--muted)}
.rb-light{display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center;margin-top:8px;padding:6px;border-radius:10px;background:var(--bg3)}
.rb-light[hidden],.rb-legend[hidden]{display:none}
.rb-lamp{display:inline-flex;align-items:center;gap:5px;min-height:28px;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;border:2px solid transparent;opacity:.4;cursor:help;transition:all .3s}
.rb-lamp i{width:13px;height:13px;border-radius:50%;display:inline-block}
.rb-lamp.g i{background:var(--green)}.rb-lamp.a i{background:var(--amber)}.rb-lamp.r i{background:var(--red)}
.rb-lamp.on{opacity:1;border-color:var(--text);background:var(--bg);box-shadow:0 0 0 3px var(--accent-lt)}
.rb-legend{font-size:12px;margin:.8rem 0 .2rem;display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px}
.rb-legend span[data-def]{cursor:help}
.rb-sw{display:inline-block;width:12px;height:10px;margin-right:4px}
.rb-panels{display:flex;flex-wrap:wrap;gap:10px;margin-top:.4rem}
.rb-panel{flex:1 1 220px;min-width:0;max-width:420px;border:1px solid var(--border);border-radius:var(--radius);padding:.4rem .55rem;background:var(--bg2)}
.rb-stat{font-size:12px;line-height:1.5;margin-top:2px}.rb-stat b.bad{color:var(--red)}.rb-stat b.good{color:var(--green)}
</style>
<div class="rb-row">
  <div class="rb-node" role="button" tabindex="0" data-def="rb_d_a"><div class="rb-nt">${t('rb_t_a')}</div><div class="rb-ns">${t('rb_t_acall')}</div></div>
  <div class="rb-lw"><div class="rb-lane" data-def="rb_d_req"><span class="rb-lbl">${t('rb_lane')}</span></div></div>
  <div class="rb-node rb-b" role="button" tabindex="0" data-def="rb_d_b"><div class="rb-nt">${t('rb_t_b')}</div><div class="rb-ns up rb-bl">${t('rb_healthy')}</div></div>
</div>
<div class="rb-light" hidden>${chipH('rb_d_cb', t('rb_light'))}
  <span class="rb-lamp g on" data-lamp="C" data-def="rb_d_closed"><i></i>${t('rb_closed')}</span>
  <span class="rb-lamp a" data-lamp="H" data-def="rb_d_half"><i></i>${t('rb_half')}</span>
  <span class="rb-lamp r" data-lamp="O" data-def="rb_d_open"><i></i>${t('rb_open')}</span></div>
<div class="rb-legend" hidden><span data-def="rb_d_req"><span class="rb-sw" style="background:var(--blue)"></span>${t('rb_lg_new')}</span>
  <span data-def="rb_d_retry"><span class="rb-sw" style="background:var(--amber)"></span>${t('rb_lg_retry')}</span>
  <span class="rb-lg-rej"></span>
  <span data-def="rb_d_cap"><span class="rb-sw" style="border-top:2px dashed var(--red);height:0;vertical-align:middle"></span>${t('rb_lg_cap')} = ${CAP}</span></div>
<div class="rb-panels"></div>` + footH()
  el.innerHTML = vzShell(`<span class="rx-goal">${t('rb_goal')}</span>`, body)
  const q = function(s){ return el.querySelector(s) }

  function chartSVG(key){
    const rows = RUNS[key].rows, n = shown[key], withBand = key === 'b'
    const L = 22, R = 296, T = 8, B = 104, bw = (R - L) / TICKS
    const y = function(v){ return B - (B - T) * v / MAXY }
    let g = `<rect x="${L}" y="${T}" width="${bw * DOWN}" height="${B - T}" fill="var(--red-bg)"/><text x="${L + bw * DOWN + 3}" y="${T + 9}" font-size="9" font-weight="700" fill="var(--red)">◂ ${t('rb_down_lbl')}</text>`
    for (let i = 0; i < n; i++) {
      const r = rows[i], x = L + i * bw + 1, w = Math.max(1, bw - 2)
      const yN = y(r.fresh), yR = y(r.fresh + r.retry), yJ = y(r.fresh + r.retry + r.rej)
      g += `<rect x="${x}" y="${yN}" width="${w}" height="${B - yN}" fill="var(--blue)"/><rect x="${x}" y="${yR}" width="${w}" height="${yN - yR}" fill="var(--amber)"/>`
      if (r.rej) g += `<rect x="${x}" y="${yJ}" width="${w}" height="${yR - yJ}" fill="none" stroke="var(--muted)" stroke-dasharray="2 2"/>`
      if (withBand) g += `<rect x="${x}" y="${B + 4}" width="${w}" height="9" rx="2" fill="var(${r.cb === 'C' ? '--green' : r.cb === 'H' ? '--amber' : '--red'})"/>` +
        `<text x="${x + w / 2}" y="${B + 22}" text-anchor="middle" font-size="9" fill="var(--text)">${r.cb}</text>`
    }
    return `<svg viewBox="0 0 300 ${withBand ? 140 : 118}" width="100%" role="img" aria-label="${vzEsc(t(PD[key][0]))}" style="display:block">
      <line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="var(--border2)"/>
      <text x="${L - 4}" y="${B}" text-anchor="end" font-size="10" fill="var(--muted)">0</text>
      <text x="${L - 4}" y="${y(CAP) + 3}" text-anchor="end" font-size="10" fill="var(--red)">${CAP}</text>${g}
      <line x1="${L}" y1="${y(CAP)}" x2="${R}" y2="${y(CAP)}" stroke="var(--red)" stroke-dasharray="5 3" stroke-width="1.5"/>
      <text x="${R}" y="${withBand ? 138 : 117}" text-anchor="end" font-size="10" fill="var(--muted)">${t('rb_time')}</text></svg>`
  }
  function addPanel(key){
    const pn = q('.rb-panels')
    const d = document.createElement('div'); d.className = 'rb-panel'; d.setAttribute('data-panel', key)
    d.innerHTML = `<div>${chipH(PD[key][1], t(PD[key][0]))}</div><div class="rb-pb"></div>`
    pn.appendChild(d)
    drawPanel(key)
  }
  function drawPanel(key){
    const d = q(`[data-panel="${key}"] .rb-pb`); if (!d) return
    const rows = RUNS[key].rows.slice(0, shown[key])
    let peak = 0, fl = 0
    rows.forEach(function(r, i){ if (i > 0) peak = Math.max(peak, r.fresh + r.retry); fl += r.fail })
    d.innerHTML = chartSVG(key) +
      `<div class="rb-stat">${t('rb_peak')}: <b class="${peak > CAP ? 'bad' : 'good'}">${peak || '…'}</b> · ${t('rb_failed')}: <b class="${fl > 30 ? 'bad' : 'good'}">${fl}</b></div>`
  }

  function spawn(kind, res, row, delay){
    const g = gen
    setTimeout(function(){
      const lane = q('.rb-lane'); if (!lane || !lane.isConnected || g !== gen) return
      const d = document.createElement('span'); d.className = 'rb-tok' + (kind === 'retry' ? ' retry' : '')
      d.style.top = (7 + (row % 3) * 21) + 'px'
      lane.appendChild(d); void d.offsetWidth
      d.style.left = res === 'rej' ? 'calc(50% - 9px)' : 'calc(100% - 19px)'
      setTimeout(function(){ d.textContent = res === 'ok' ? '✓' : res === 'fail' ? '✗' : '⛔'; d.classList.add(res) }, 520)
      setTimeout(function(){ d.style.opacity = '0' }, 1100)
      setTimeout(function(){ d.remove() }, 1600)
    }, delay)
  }
  function spawnRow(r){
    const f = Math.max(1, Math.ceil((r.fresh + r.retry + r.rej) / 6))
    const list = []
    for (let i = 0; i < Math.ceil(r.fresh / f); i++) list.push('new')
    for (let i = 0; i < Math.ceil(r.retry / f); i++) list.push('retry')
    let ok = Math.ceil(r.ok / f)
    list.forEach(function(kind, i){ spawn(kind, ok-- > 0 ? 'ok' : 'fail', i, i * 40) })
    for (let i = 0; i < Math.min(3, Math.ceil(r.rej / f)); i++) spawn('new', 'rej', list.length + i, i * 40)
  }
  function setB(down){
    const b = q('.rb-b'), s = q('.rb-bl')
    if (b) b.classList.toggle('dn', down)
    if (s) { s.className = 'rb-ns rb-bl ' + (down ? 'dn' : 'up'); s.textContent = t(down ? 'rb_down' : 'rb_healthy') }
  }
  function setLamp(cb){
    el.querySelectorAll('[data-lamp]').forEach(function(l){ l.classList.toggle('on', l.getAttribute('data-lamp') === cb) })
  }
  function stopPlay(){ if (timer) { clearInterval(timer); timer = null } }
  function play(key, done){
    stopPlay(); shown[key] = 0
    let i = 0
    timer = vzTick(el, function(){
      if (i >= TICKS) { stopPlay(); setB(false); done(); return }
      const r = RUNS[key].rows[i]
      setB(i < DOWN)
      if (key === 'b') setLamp(r.cb)
      spawnRow(r)
      i++; shown[key] = i; drawPanel(key)
    }, 300)
  }

  function refresh(){
    vzSteps(el, ['rb_s1', 'rb_s2', 'rb_s3', 'rb_s4', 'rb_s5'].map(function(k){ return t(k) }), STRIP[ph])
    const a = ACT[ph]
    K.put('.rx-acts', a && !K.pend ? `<button type="button" class="viz-btn" data-act="${a[0]}">${t(a[1])}</button>` : '')
    K.next(K.pend ? t('rx_pick') : a ? t(a[2]) : ph === 8 ? t('rb_n_done') : t('rx_watch'))
    vzPrimary(el, '[data-act]')
    K.score()
  }
  function reset(){
    stopPlay(); gen++; K.pend = null; K.closeBub(); ph = 0; shown.nj = shown.j = shown.b = 0
    q('.rb-panels').innerHTML = ''; q('.rb-light').hidden = true; q('.rb-legend').hidden = true; q('.rb-lg-rej').innerHTML = ''
    setB(false); setLamp('C'); K.clear()
    vzCaption(el, t('rb_c_start')); refresh()
  }
  function sendTok(){ for (let i = 0; i < 4; i++) spawn('new', 'ok', i, i * 130) }

  function showScroll(key){ const p = q(`[data-panel="${key}"]`); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' }) }
  const act = {
    send: function(){ sendTok(); ph = 1; q('.rb-legend').hidden = false; vzCaption(el, t('rb_c_sent')); refresh(); K.intro('rb_d_req') },
    break: function(){
      K.clear(); addPanel('nj')
      K.ask({ q: t('rb_q1', { n: BURST + FRESH }), right: 'b', why: t('rb_w1'),
        opts: [['a', t('rb_q1a')], ['b', t('rb_q1b')], ['c', t('rb_q1c')]],
        go: function(){ ph = 2; refresh(); vzCaption(el, t('rb_c_run1'))
          play('nj', function(){ ph = 3; refresh(); vzCaption(el, t('rb_c_end1', { p: RUNS.nj.peak, c: CAP })) }) } })
      refresh()
    },
    jit: function(){
      K.clear(); addPanel('j'); ph = 4; refresh(); vzCaption(el, t('rb_c_run2')); K.intro('rb_d_jitter')
      play('j', function(){ ph = 5; refresh(); vzCaption(el, t('rb_c_end2')) })
    },
    brk: function(){
      K.clear(); q('.rb-light').hidden = false
      q('.rb-lg-rej').innerHTML = `<span class="rb-sw" style="border:1.5px dashed var(--muted)"></span>${t('rb_lg_rej')} · ${t('rb_lg_state')}`
      addPanel('b'); ph = 6; vzCaption(el, t('rb_c_added')); refresh(); K.intro('rb_d_cb')
    },
    break2: function(){
      K.clear()
      K.ask({ q: t('rb_q2'), right: 'b', why: t('rb_w2'),
        opts: [['b', t('rb_q2b')], ['a', t('rb_q2a')], ['c', t('rb_q2c')]],
        go: function(){ ph = 7; refresh(); vzCaption(el, t('rb_c_run3')); showScroll('b')
          play('b', function(){ ph = 8; refresh(); vzCaption(el, t('rb_c_end3', { f: RUNS.b.failed, g: RUNS.j.failed })); K.banner('ok', t('rb_o3')) }) } })
      refresh()
    }
  }
  wire(el, K, function(tg){
    const b = tg.closest('button'); if (!b) return
    if (b.getAttribute('data-vz') === 'reset') return reset()
    const a = b.getAttribute('data-act')
    if (a && act[a] && !K.pend && ACT[ph] && ACT[ph][0] === a) act[a]()
  })
  reset()
  vzAutoplay(el, [
    { run: sendTok, caption: t('rb_c_demo1') },
    { run: sendTok, caption: t('rb_c_demo2') },
    { run: function(){ sendTok(); K.intro('rb_d_b') }, caption: t('rb_c_demo3') }
  ], { ms: 2200, reset: reset, onStop: function(){ K.closeBub(); refresh() } })
}

// =====================================================================
// rel-idempotency
// =====================================================================
reg({
  ri_goal: ['Two payments carry the same key. How often is the card charged?', 'Hai thanh toán mang cùng một key. Thẻ bị charge mấy lần?'],
  ri_s1: ['Race: check-then-insert', 'Race: kiểm tra rồi insert'], ri_s2: ['Race: unique claim', 'Race: claim duy nhất'], ri_s3: ['Crash mid-request', 'Crash giữa request'],
  ri_m_naive: ['Check, then insert', 'Kiểm tra rồi insert'], ri_m_claim: ['Unique claim', 'Claim duy nhất'],
  ri_a_run: ['▶ Run the race', '▶ Chạy race'], ri_a_crash: ['💥 Break it: A crashes mid-request', '💥 Phá thử: A crash giữa request'],
  ri_n_run: ['click **▶ Run the race**.', 'bấm **▶ Chạy race**.'],
  ri_n_claim: ['click **Unique claim** to compare.', 'bấm **Claim duy nhất** để so sánh.'],
  ri_n_naive: ['click **Check, then insert** first.', 'bấm **Kiểm tra rồi insert** trước.'],
  ri_n_crash: ['click **💥 Break it**: crash request A.', 'bấm **💥 Phá thử**: làm request A crash.'],
  ri_n_other: ['click **{m}**, then crash that one too.', 'bấm **{m}**, rồi cũng làm nó crash.'],
  ri_n_more: ['Done. Tap any step to learn it, or press Reset.', 'Xong. Chạm vào bước bất kỳ để xem giải thích, hoặc bấm Đặt lại.'],
  ri_lane_a: ['Request A', 'Request A'], ri_lane_b: ['Request B', 'Request B'], ri_lane_r: ['Retry', 'Retry'], ri_time: ['time →', 'thời gian →'],
  ri_db: ['Database', 'Database'], ri_db_naive: ['payment rows: {n}', 'số dòng payment: {n}'], ri_db_none: ['no key row yet', 'chưa có dòng key'],
  ri_card: ['Card charged', 'Thẻ bị trừ'], ri_card_none: ['nothing yet', 'chưa có gì'], ri_owner: ['owner', 'owner'],
  ri_e_chk: ['check: no row', 'kiểm tra: chưa có'], ri_e_chk2: ['check: no row!', 'kiểm tra: chưa có!'], ri_e_chg: ['charge €100', 'charge €100'],
  ri_e_sav: ['save payment', 'lưu payment'], ri_e_clm: ['claim key: mine', 'claim: của tôi'], ri_e_409: ['key taken: 409', 'key đã giữ: 409'],
  ri_e_eff: ['charge + save', 'charge + lưu'], ri_e_rep: ['done: replay 201', 'xong: trả lại 201'],
  ri_e_crash: ['crashed', 'crash'], ri_e_lease: ['lease expires', 'lease hết hạn'], ri_e_take: ['take over', 'tiếp quản'],
  ri_c_start: ['Two requests share key **K1**. Run them and watch the order of steps.', 'Hai request chung key **K1**. Chạy và xem thứ tự các bước.'],
  ri_c1: ['A looks for key K1: no row, so it plans to charge.', 'A tìm key K1: chưa có dòng, nên định charge.'],
  ri_c2: ['B looks before A wrote anything → also no row. Both passed the check.', 'B tìm khi A chưa ghi gì → cũng chưa có. Cả hai đều qua.'],
  ri_c3: ['A passed the check → it charges €100.', 'A đã qua bước kiểm tra → charge €100.'],
  ri_c4: ['B charges too. Looking never reserved the key: a **race condition**.', 'B cũng charge. Nhìn không giữ được key: đó là **race condition**.'],
  ri_c5: ['A saves its payment row, after the money moved.', 'A lưu dòng payment, sau khi tiền đã đi.'],
  ri_c6: ['B saves a second row → one purchase, two charges.', 'B lưu dòng thứ hai → một lần mua, hai lần charge.'],
  ri_k1: ['A inserts the key in one atomic step → it owns K1: a **unique claim**.', 'A insert key trong một bước atomic → sở hữu K1: **claim duy nhất**.'],
  ri_k2: ['B tries the same insert → key taken, still working: **409**, no charge.', 'B insert y hệt → key đang bị giữ: **409**, không charge.'],
  ri_k3: ['A charges and saves together; the key becomes COMPLETED.', 'A charge và lưu cùng lúc; key thành COMPLETED.'],
  ri_k4: ['B retries → key is COMPLETED, so B gets the stored reply. No new charge.', 'B retry → key đã COMPLETED, B nhận response đã lưu. Không charge thêm.'],
  ri_x3: ['A died after charging, before saving → the client got no reply and retries.', 'A chết sau khi charge, trước khi lưu → client không nhận phản hồi, retry.'],
  ri_x4: ['The retry looks: no row, because A never saved one.', 'Retry tìm: chưa có dòng, vì A chưa từng lưu.'],
  ri_x5: ['No row → the retry charges again.', 'Không có dòng → retry charge thêm lần nữa.'],
  ri_x6: ['The retry saves its row. One purchase, two charges.', 'Retry lưu dòng của nó. Một lần mua, hai lần charge.'],
  ri_y2: ['A died right after claiming → no money moved, key stuck IN_PROGRESS.', 'A chết ngay sau khi claim → chưa trừ tiền, key kẹt IN_PROGRESS.'],
  ri_y3: ['Retry at 5 s: A may only be slow → still **409**.', 'Retry ở giây 5: A có thể chỉ chậm → vẫn **409**.'],
  ri_y4: ['At 16 s the **lease** (claim time limit) has expired: A is presumed dead.', 'Giây 16: **lease** (hạn giữ key) đã hết: coi như A đã chết.'],
  ri_y5: ['The retry takes over the expired claim. Only one retry can win.', 'Retry tiếp quản claim hết hạn. Chỉ một retry thắng.'],
  ri_y6: ['The new owner charges and saves once.', 'Owner mới charge và lưu đúng một lần.'],
  ri_o_two: ['❌ Charged twice. Concept: check-then-act is not atomic.', '❌ Bị charge hai lần. Khái niệm: check-then-act không atomic.'],
  ri_o_one: ['✅ Charged once. Concept: atomic claim on the idempotency key.', '✅ Chỉ charge một lần. Khái niệm: claim atomic trên idempotency key.'],
  ri_o_crash: ['✅ Charged once, after the lease expired. Concept: lease recovery.', '✅ Charge một lần, sau khi lease hết hạn. Khái niệm: phục hồi bằng lease.'],
  ri_q: ['A crashes mid-request and the client retries with the same key. What happens?', 'A crash giữa request và client retry cùng key. Chuyện gì xảy ra?'],
  ri_q_a: ['Charged twice', 'Charge hai lần'], ri_q_b: ['Charged exactly once', 'Charge đúng một lần'], ri_q_c: ['Stuck forever', 'Kẹt mãi mãi'],
  ri_w_naive: ['The first charge left no record, so the retry charges again.', 'Lần charge đầu không để lại dấu vết, nên retry charge lại.'],
  ri_w_claim: ['The claim blocks retries until the lease expires; then one takes over.', 'Claim chặn retry đến khi lease hết hạn; rồi một retry tiếp quản.'],
  ri_d_key: ['**Idempotency key**: one id per payment, resent on every retry.', '**Idempotency key**: một id mỗi thanh toán, gửi lại mọi retry.'],
  ri_d_chk: ['**Check then insert**: looking is not reserving. Others slip in.', '**Kiểm tra rồi insert**: nhìn không phải giữ chỗ.'],
  ri_d_chg: ['**Charge**: money moves. A database rollback cannot undo it.', '**Charge**: tiền đã đi. Rollback DB không hoàn lại được.'],
  ri_d_sav: ['**Save**: writes the payment row, too late to prevent duplicates.', '**Lưu**: ghi dòng payment, đã muộn để chặn trùng.'],
  ri_d_clm: ['**Unique claim**: INSERT on a unique key. Exactly one wins.', '**Claim duy nhất**: INSERT vào key unique. Chỉ một thắng.'],
  ri_d_409: ['**409 Conflict**: someone else owns the key. Retry later.', '**409 Conflict**: key đang có chủ. Thử lại sau.'],
  ri_d_eff: ['**One transaction**: payment, COMPLETED and stored reply commit together.', '**Một transaction**: payment, COMPLETED và response commit cùng nhau.'],
  ri_d_rep: ['**Replay**: return the stored reply, never charge again.', '**Replay**: trả response đã lưu, không charge lại.'],
  ri_d_crash: ['**Crash**: the process died here. Later steps never ran.', '**Crash**: tiến trình chết ở đây. Bước sau không chạy.'],
  ri_d_lease: ['**Lease**: the claim expires, so a dead owner cannot block forever.', '**Lease**: claim có hạn, owner chết không chặn mãi.'],
  ri_d_take: ['**Take over**: a conditional UPDATE lets only one retry win.', '**Tiếp quản**: UPDATE có điều kiện, chỉ một retry thắng.']
})

VIZ['rel-idempotency'] = function(el){
  const K = mkKit(el)
  const E = function(lane, ico, txt, def, cap, fx){ return { lane: lane, ico: ico, txt: txt, def: def, cap: cap, fx: fx || {} } }
  function script(md, sc){
    if (md === 'naive' && sc === 'race') return [
      E('A', '🔍', 'ri_e_chk', 'ri_d_chk', 'ri_c1'), E('B', '🔍', 'ri_e_chk2', 'ri_d_chk', 'ri_c2'),
      E('A', '💳', 'ri_e_chg', 'ri_d_chg', 'ri_c3', { charge: 'A' }), E('B', '💳', 'ri_e_chg', 'ri_d_chg', 'ri_c4', { charge: 'B', cls: 'bad' }),
      E('A', '💾', 'ri_e_sav', 'ri_d_sav', 'ri_c5', { pay: 1 }), E('B', '💾', 'ri_e_sav', 'ri_d_sav', 'ri_c6', { pay: 1 })]
    if (md === 'claim' && sc === 'race') return [
      E('A', '🔑', 'ri_e_clm', 'ri_d_clm', 'ri_k1', { row: ['IN_PROGRESS', 'A'], cls: 'good' }), E('B', '✋', 'ri_e_409', 'ri_d_409', 'ri_k2', { cls: 'wait' }),
      E('A', '💳', 'ri_e_eff', 'ri_d_eff', 'ri_k3', { charge: 'A', row: ['COMPLETED', 'A'] }), E('B', '↩', 'ri_e_rep', 'ri_d_rep', 'ri_k4', { cls: 'good' })]
    if (md === 'naive') return [
      E('A', '🔍', 'ri_e_chk', 'ri_d_chk', 'ri_c1'), E('A', '💳', 'ri_e_chg', 'ri_d_chg', 'ri_c3', { charge: 'A' }),
      E('A', '💥', 'ri_e_crash', 'ri_d_crash', 'ri_x3', { cls: 'bad' }), E('B', '🔍', 'ri_e_chk', 'ri_d_chk', 'ri_x4'),
      E('B', '💳', 'ri_e_chg', 'ri_d_chg', 'ri_x5', { charge: 'retry', cls: 'bad' }), E('B', '💾', 'ri_e_sav', 'ri_d_sav', 'ri_x6', { pay: 1 })]
    return [
      E('A', '🔑', 'ri_e_clm', 'ri_d_clm', 'ri_k1', { row: ['IN_PROGRESS', 'A'], cls: 'good' }), E('A', '💥', 'ri_e_crash', 'ri_d_crash', 'ri_y2', { cls: 'bad' }),
      E('B', '✋', 'ri_e_409', 'ri_d_409', 'ri_y3', { cls: 'wait' }), E('B', '⏱', 'ri_e_lease', 'ri_d_lease', 'ri_y4', { cls: 'wait' }),
      E('B', '🔑', 'ri_e_take', 'ri_d_take', 'ri_y5', { row: ['IN_PROGRESS', 'R'], cls: 'good' }), E('B', '💳', 'ri_e_eff', 'ri_d_eff', 'ri_y6', { charge: 'R', row: ['COMPLETED', 'R'] })]
  }
  let mode = 'naive', scen = 'race', S, running = false, timer = null
  let ran = {}
  function fresh(){ S = { ev: script(mode, scen), n: 0, charges: [], row: null, pay: 0 } }

  const body = KCSS + `<style>
.ri-grid{display:grid;gap:6px;align-items:stretch}
.ri-lane{font-size:12px;font-weight:800;display:flex;align-items:center;color:var(--text)}
.ri-time{font-size:11px;font-weight:700;color:var(--muted);text-align:center}
.ri-cell{min-height:66px;border-radius:10px;border:1.5px dashed var(--border2);display:flex;align-items:stretch;justify-content:center}
.ri-ev{flex:1;border-radius:9px;padding:6px 3px;border:2px solid var(--border2);background:var(--bg2);cursor:help;animation:rx-pop2 .35s ease-out;font-size:11.5px;font-weight:700;line-height:1.25;text-align:center;display:flex;flex-direction:column;justify-content:center;overflow-wrap:anywhere}
.ri-ev b{display:block;font-size:17px}
.ri-ev.bad{border-color:var(--red);background:var(--red-bg)}.ri-ev.wait{border-color:var(--amber);background:var(--amber-bg)}.ri-ev.good{border-color:var(--green);background:var(--green-bg)}
.ri-ev.cur{box-shadow:0 0 0 3px var(--accent-lt)}
.ri-boxes{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}
.ri-box{flex:1 1 200px;border:1.5px solid var(--border2);border-radius:var(--radius);padding:.45rem .6rem;background:var(--bg2);font-size:12.5px;min-height:62px}
.ri-box h4{margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.ri-coin{display:inline-block;margin:2px;padding:2px 9px;border-radius:999px;font-weight:800;background:var(--amber-bg);border:1.5px solid var(--amber);animation:rx-pop2 .35s ease-out}
.ri-coin.dup{background:var(--red-bg);border-color:var(--red);color:var(--red)}
.ri-key{display:inline-block;padding:2px 9px;border-radius:6px;font-weight:800;background:var(--bg3)}
</style>
<div class="rx-seg"><button type="button" class="viz-btn" data-act="mode" data-val="naive">${t('ri_m_naive')}</button><button type="button" class="viz-btn" data-act="mode" data-val="claim">${t('ri_m_claim')}</button>${chipH('ri_d_key', 'key K1')}</div>
<div class="ri-grid"></div>
<div class="ri-boxes"></div>` + footH()
  el.innerHTML = vzShell(`<span class="rx-goal">${t('ri_goal')}</span>`, body)
  const q = function(s){ return el.querySelector(s) }

  function cell(L, c){
    const e = c < S.n && S.ev[c].lane === L ? S.ev[c] : null
    return `<div class="ri-cell">${e ? `<div class="ri-ev ${e.fx.cls || ''}${c === S.n - 1 ? ' cur' : ''}" role="button" tabindex="0" data-def="${e.def}"><b>${e.ico}</b>${t(e.txt)}</div>` : ''}</div>`
  }
  function drawGrid(){
    const g = q('.ri-grid'); if (!g) return
    const n = S.ev.length, names = [t('ri_lane_a'), scen === 'crash' ? t('ri_lane_r') : t('ri_lane_b')]
    let h = ''
    if (K.narrow()) {   // phone: time runs downwards, one column per request
      g.style.gridTemplateColumns = '1fr 1fr'
      h = names.map(function(x){ return `<div class="ri-lane" style="justify-content:center">${x} ↓</div>` }).join('')
      for (let c = 0; c < n; c++) h += cell('A', c) + cell('B', c)
    } else {
      g.style.gridTemplateColumns = `76px repeat(${n},minmax(0,1fr))`
      h = `<div></div><div class="ri-time" style="grid-column:span ${n}">${t('ri_time')}</div>`
      ;['A', 'B'].forEach(function(L, i){
        h += `<div class="ri-lane">${names[i]}</div>`
        for (let c = 0; c < n; c++) h += cell(L, c)
      })
    }
    g.innerHTML = h
  }
  function drawBoxes(){
    const total = S.charges.length
    const coins = total ? S.charges.map(function(c, i){ return `<span class="ri-coin${i > 0 ? ' dup' : ''}">€100 · ${c}</span>` }).join('') : `<span style="color:var(--muted)">${t('ri_card_none')}</span>`
    const db = mode === 'naive' ? t('ri_db_naive', { n: S.pay })
      : S.row ? `<span class="ri-key">K1</span> <b>${S.row[0]}</b> · ${t('ri_owner')} ${S.row[1]}` : t('ri_db_none')
    q('.ri-boxes').innerHTML = `<div class="ri-box"><h4>🗄 ${t('ri_db')}</h4>${db}</div><div class="ri-box"><h4>💳 ${t('ri_card')}: €${total * 100}</h4>${coins}</div>`
  }
  const draw = function(){ drawGrid(); drawBoxes() }
  const other = function(){ return mode === 'naive' ? 'claim' : 'naive' }
  function plan(){
    const doneN = ran['naive/race'], doneC = ran['claim/race']
    if (!doneN || !doneC) {
      const want = !doneN ? 'naive' : 'claim'
      if (mode !== want) return { prim: `[data-val="${want}"]`, next: t(!doneN ? 'ri_n_naive' : 'ri_n_claim') }
      return { run: true, prim: '[data-act="run"]', next: t('ri_n_run') }
    }
    if (!ran[mode + '/crash']) return { crash: true, prim: '[data-act="crash"]', next: t('ri_n_crash') }
    if (!ran[other() + '/crash']) return { prim: `[data-val="${other()}"]`, next: t('ri_n_other', { m: t('ri_m_' + other()) }) }
    return { prim: '__none__', next: t('ri_n_more') }
  }
  function refresh(){
    const idx = !ran['naive/race'] ? 0 : !ran['claim/race'] ? 1 : !(ran['naive/crash'] || ran['claim/crash']) ? 2 : 3
    vzSteps(el, [t('ri_s1'), t('ri_s2'), t('ri_s3')], idx)
    const p = plan(), idle = !running && !K.pend
    K.put('.rx-acts', (idle && p.run ? `<button type="button" class="viz-btn" data-act="run">${t('ri_a_run')}</button>` : '') +
      (idle && p.crash ? `<button type="button" class="viz-btn" data-act="crash">${t('ri_a_crash')}</button>` : ''))
    K.next(K.pend ? t('rx_pick') : running ? t('rx_watch') : p.next)
    el.querySelectorAll('[data-act="mode"]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-val') === mode); b.disabled = !idle })
    vzPrimary(el, idle ? p.prim : '__none__')
    K.score()
  }
  function stop(){ if (timer) { clearInterval(timer); timer = null } running = false }
  function reset(keep){
    stop(); K.pend = null; K.closeBub(); K.clear()
    if (!keep) { ran = {}; mode = 'naive' }
    scen = 'race'; fresh(); draw(); vzCaption(el, t('ri_c_start')); refresh()
  }
  function applyEv(){
    const e = S.ev[S.n]; if (!e) return
    S.n++
    if (e.fx.charge) S.charges.push(e.fx.charge)
    if (e.fx.pay) S.pay += e.fx.pay
    if (e.fx.row) S.row = e.fx.row
    draw(); vzCaption(el, t(e.cap))
  }
  function finish(){
    stop(); ran[mode + '/' + scen] = true
    const two = S.charges.length > 1
    K.banner(two ? 'bad' : 'ok', t(two ? 'ri_o_two' : scen === 'crash' ? 'ri_o_crash' : 'ri_o_one'))
    refresh()
  }
  function run(){
    fresh(); running = true; draw(); refresh(); applyEv()
    timer = vzTick(el, function(){ if (S.n >= S.ev.length) finish(); else applyEv() }, 1300)
  }
  wire(el, K, function(tg){
    const b = tg.closest('button'); if (!b) return
    if (b.getAttribute('data-vz') === 'reset') return reset(false)
    const a = b.getAttribute('data-act')
    if (running || K.pend) return
    if (a === 'mode') { mode = b.getAttribute('data-val'); reset(true) }
    else if (a === 'run') { K.clear(); scen = 'race'; run() }
    else if (a === 'crash') {
      scen = 'crash'; fresh(); draw()
      K.ask({ q: t('ri_q'), right: mode === 'naive' ? 'a' : 'b', why: t(mode === 'naive' ? 'ri_w_naive' : 'ri_w_claim'),
        opts: [['a', t('ri_q_a')], ['b', t('ri_q_b')], ['c', t('ri_q_c')]], go: run })
      refresh()
    }
  })
  reset(false)
  vzAutoplay(el, [0, 1, 2, 3, 4, 5].map(function(){ return { run: function(){ applyEv(); refresh() } } }),
    { ms: 1500, reset: function(){ reset(false) }, onStop: function(i, fin){ K.closeBub(); if (fin) finish(); else refresh() } })
}

// =====================================================================
// rel-outbox
// =====================================================================
reg({
  ro_goal: ['Save an order, publish an event. What if a crash hits between?', 'Lưu order, publish event. Nếu crash xen giữa thì sao?'],
  ro_s1: ['Walk the dual write', 'Đi qua dual write'], ro_s2: ['Crash it', 'Cho nó crash'], ro_s3: ['Walk the outbox', 'Đi qua outbox'],
  ro_s4: ['Crash the relay', 'Cho relay crash'], ro_s5: ['Add the inbox', 'Thêm inbox'],
  ro_m_dual: ['Dual write', 'Dual write'], ro_m_outbox: ['Outbox + relay', 'Outbox + relay'],
  ro_h_d1: ['Save the order ▸', 'Lưu order ▸'], ro_h_d2: ['Publish the event ▸', 'Publish event ▸'], ro_h_d3: ['Deliver it ▸', 'Giao tới consumer ▸'],
  ro_h_o1: ['Save order + outbox row ▸', 'Lưu order + dòng outbox ▸'], ro_h_o2: ['Relay reads the outbox ▸', 'Relay đọc outbox ▸'],
  ro_h_o3: ['Relay publishes ▸', 'Relay publish ▸'], ro_h_o4: ['Mark the row sent ▸', 'Đánh dấu đã gửi ▸'], ro_h_o5: ['Deliver it ▸', 'Giao tới consumer ▸'],
  ro_a_inbox: ['Turn the inbox ON', 'BẬT inbox'],
  ro_n_hop: ['click **{h}**', 'bấm **{h}**'],
  ro_n_gap: ['click the blinking **⚡** to crash the app exactly there.', 'bấm **⚡** đang nhấp nháy để app crash đúng chỗ đó.'],
  ro_n_gapc: ['click the red-ringed **⚡** next to "mark sent".', 'bấm **⚡** viền đỏ cạnh "mark sent".'],
  ro_n_switch: ['click **Outbox + relay** to compare.', 'bấm **Outbox + relay** để so sánh.'],
  ro_n_inbox: ['click **Turn the inbox ON**.', 'bấm **BẬT inbox**.'],
  ro_n_again: ['click the same red-ringed **⚡** again.', 'bấm lại đúng **⚡** viền đỏ đó.'],
  ro_n_more: ['Done. Try the other ⚡ points, or press Reset.', 'Xong. Thử các điểm ⚡ khác, hoặc bấm Đặt lại.'],
  ro_app: ['App', 'App'], ro_db: ['Order DB', 'Order DB'], ro_relay: ['Relay', 'Relay'], ro_broker: ['Broker', 'Broker'], ro_cons: ['Consumer', 'Consumer'],
  ro_orders: ['orders', 'orders'], ro_outbox: ['outbox', 'outbox'], ro_inbox: ['inbox', 'inbox'],
  ro_unsent: ['unsent', 'chưa gửi'], ro_sent: ['sent ✓', 'đã gửi ✓'], ro_pending: ['pending…', 'chờ commit…'],
  ro_emails: ['✉ emails: {n}', '✉ email: {n}'], ro_norelay: ['no relay', 'không relay'], ro_two: ['publish (2nd write)', 'publish (ghi lần 2)'], ro_marksent: ['mark sent', 'mark sent'],
  ro_c_start: ['Order 42 must be saved **and** announced so an email goes out. Move it along.', 'Order 42 phải được lưu **và** thông báo để gửi email. Hãy đưa nó đi.'],
  ro_c_d1: ['The app commits order 42 in its database.', 'App commit order 42 vào database của nó.'],
  ro_c_d2: ['Then it publishes to the broker, a second system: a **dual write**.', 'Rồi nó publish lên broker, hệ thống thứ hai: đó là **dual write**.'],
  ro_c_d3: ['The consumer reads the event → sends the email. The happy path works.', 'Consumer đọc event → gửi email. Đường thuận lợi chạy tốt.'],
  ro_c_o1: ['One **transaction** writes the order and an **outbox** row: both or neither.', 'Một **transaction** ghi order và dòng **outbox**: cả hai hoặc không gì.'],
  ro_c_o2: ['The **relay**, a separate worker, reads unsent outbox rows.', '**Relay**, một worker riêng, đọc các dòng outbox chưa gửi.'],
  ro_c_o3: ['The relay publishes the event to the broker.', 'Relay publish event lên broker.'],
  ro_c_o4: ['Only after publishing does the relay mark the row sent.', 'Chỉ sau khi publish, relay mới đánh dấu dòng đã gửi.'],
  ro_c_o5: ['The consumer sends the email. Nothing lost, nothing invented.', 'Consumer gửi email. Không mất, không bịa.'],
  ro_c_happy: ['✅ Happy path works. Now click a ⚡ to see what a crash does.', '✅ Đường thuận lợi chạy tốt. Giờ bấm ⚡ xem crash gây ra gì.'],
  ro_x_d1: ['The app died after commit, before publishing → nobody remembers an event is owed.', 'App chết sau commit, trước khi publish → không ai nhớ còn nợ event.'],
  ro_x_a0: ['Both rows are written inside a transaction that has not committed yet.', 'Cả hai dòng được ghi trong một transaction chưa commit.'],
  ro_x_a: ['The app died before COMMIT → the database rolls both rows back.', 'App chết trước COMMIT → database rollback cả hai dòng.'],
  ro_x_b: ['The relay is down, but the committed outbox row is still waiting.', 'Relay đang tắt, nhưng dòng outbox đã commit vẫn chờ.'],
  ro_x_b2: ['The relay restarts and finds the unsent row.', 'Relay khởi động lại và thấy dòng chưa gửi.'],
  ro_x_c: ['The relay died after publishing, before marking the row → still unsent.', 'Relay chết sau khi publish, trước khi đánh dấu → vẫn chưa gửi.'],
  ro_x_c2: ['The relay restarts and reads the unsent row again.', 'Relay khởi động lại và đọc lại dòng chưa gửi.'],
  ro_x_c3: ['It publishes again → two copies. This is **at-least-once** delivery.', 'Nó publish lần nữa → hai bản. Đây là giao **at-least-once**.'],
  ro_x_c5: ['Copy 1 arrives → the consumer emails the customer.', 'Bản 1 đến → consumer gửi email cho khách.'],
  ro_x_c6a: ['Copy 2 arrives. The **inbox** already holds this id → skipped.', 'Bản 2 đến. **Inbox** đã có id này → bỏ qua.'],
  ro_x_c6b: ['Copy 2 arrives. Nothing remembers copy 1 → a second email.', 'Bản 2 đến. Không gì nhớ bản 1 → thêm một email.'],
  ro_o_lost: ['❌ Lost event: order saved, no email ever. Concept: dual write.', '❌ Mất event: order đã lưu, không bao giờ có email. Khái niệm: dual write.'],
  ro_o_none: ['✅ Consistent: no order, no event. Concept: one local transaction.', '✅ Nhất quán: không order, không event. Khái niệm: một local transaction.'],
  ro_o_wait: ['✅ The event waited, then one email went out. Concept: transactional outbox.', '✅ Event đã chờ, rồi một email được gửi. Khái niệm: transactional outbox.'],
  ro_o_dup: ['❌ Two emails. Concept: at-least-once needs an idempotent consumer.', '❌ Hai email. Khái niệm: at-least-once cần consumer idempotent.'],
  ro_o_inbox: ['✅ Delivered twice, one effect. Concept: inbox (idempotent consumer).', '✅ Giao hai lần, một effect. Khái niệm: inbox (consumer idempotent).'],
  ro_q: ['A crash hits at this ⚡. What will be true afterwards?', 'Crash xảy ra tại ⚡ này. Sau đó điều gì đúng?'],
  ro_q_lost: ['Order saved, event lost', 'Order đã lưu, event mất'], ro_q_ok: ['Consistent, at most one email', 'Nhất quán, tối đa một email'], ro_q_dup: ['Two emails', 'Hai email'],
  ro_w_lost: ['The crash fell between two separate writes. Nothing remembers the event.', 'Crash rơi giữa hai lần ghi tách biệt. Không gì nhớ event.'],
  ro_w_none: ['Both rows were in one transaction, so both rolled back.', 'Cả hai dòng nằm trong một transaction nên cùng rollback.'],
  ro_w_wait: ['The event waits in the outbox until the relay returns.', 'Event chờ trong outbox tới khi relay quay lại.'],
  ro_w_dup: ['Published but never marked sent, so it gets published again.', 'Đã publish nhưng chưa đánh dấu, nên bị publish lại.'],
  ro_w_inbox: ['Delivered twice, but the inbox remembers the id: one email.', 'Giao hai lần, nhưng inbox nhớ id: một email.'],
  ro_d_app: ['**App**: saves the order, then must tell other services.', '**App**: lưu order, rồi phải báo service khác.'],
  ro_d_db: ['**Order DB**: the source of truth for orders.', '**Order DB**: nguồn sự thật của order.'],
  ro_d_orders: ['**orders**: the business table.', '**orders**: bảng nghiệp vụ.'],
  ro_d_outbox: ['**Outbox**: a table of events waiting to be published.', '**Outbox**: bảng chứa event chờ publish.'],
  ro_d_relay: ['**Relay**: publishes unsent outbox rows, then marks them.', '**Relay**: publish dòng chưa gửi, rồi đánh dấu.'],
  ro_d_broker: ['**Broker**: holds events until consumers read them.', '**Broker**: giữ event tới khi consumer đọc.'],
  ro_d_cons: ['**Consumer**: reads events and sends the email.', '**Consumer**: đọc event và gửi email.'],
  ro_d_inbox: ['**Inbox**: ids already handled. A repeat is skipped.', '**Inbox**: id đã xử lý. Id lặp bị bỏ qua.'],
  ro_d_dual: ['**Dual write**: two systems, no shared transaction.', '**Dual write**: hai hệ thống, không chung transaction.'],
  ro_d_marksent: ['**Mark sent**: records that the row was published.', '**Mark sent**: ghi nhận dòng đã publish.'],
  ro_d_gap: ['Crash point', 'Điểm crash']
})

VIZ['rel-outbox'] = function(el){
  const K = mkKit(el)
  // geometry: wide (left → right) and phone (top → bottom)
  const GW = {
    vb: '0 -30 680 275', cls: '',
    app: [10, 70, 90, 70], db: [150, 30, 150], relay: [350, 70, 80, 70], broker: [470, 70, 90, 70], cons: [590, 40, 80, 130],
    arrAD: 'M100,105 L148,105', arrDR: 'M300,105 L348,105', arrRB: 'M430,105 L468,105', arrBC: 'M560,105 L588,105',
    mark: 'M390,140 C390,215 260,215 260,182', markT: [325, 232],
    dual: 'M55,70 C55,-35 515,-35 515,68', dualT: [285, 10],
    gaps: { d1: [83, 30], a: [124, 105], b: [324, 105], c: [325, 201] },
    tok: { app: [92, 70], db: [292, 62], relay: [424, 70], broker: [554, 70], cons: [630, 160], arc: [285, -10] }
  }
  const GN = {
    vb: '0 0 340 535', cls: ' narrow',
    app: [120, 4, 100, 50], db: [90, 82, 160], relay: [120, 262, 100, 50], broker: [120, 342, 100, 64], cons: [105, 436, 130, 94],
    arrAD: 'M170,54 L170,80', arrDR: 'M170,232 L170,260', arrRB: 'M170,312 L170,340', arrBC: 'M170,406 L170,434',
    mark: 'M220,287 C312,287 312,195 252,195', markT: [292, 308],
    dual: 'M120,28 C15,28 15,374 118,374', dualT: [62, 240],
    gaps: { d1: [78, 49], a: [170, 67], b: [170, 246], c: [285, 242] },
    tok: { app: [218, 8], db: [248, 90], relay: [218, 266], broker: [218, 346], cons: [233, 440], arc: [38, 200] }
  }
  let G = GW
  let mode = 'dual', inbox = false, S, running = false, timer = null, walkN = 0, gapsOn = false
  let M = {}

  function script(md, gap, ib){
    const ev = function(h, cap, pts, fx){ return { h: h, cap: cap, pts: pts, fx: fx || {} } }
    if (md === 'dual') {
      const l = [ev('ro_h_d1', 'ro_c_d1', ['db'], { order: 'ok' })]
      if (gap === 'd1') { l.push(ev(null, 'ro_x_d1', [], { crash: 'app', out: 'ro_o_lost', bad: true })); return l }
      l.push(ev('ro_h_d2', 'ro_c_d2', ['app', 'arc', 'broker'], { msgs: 1 }), ev('ro_h_d3', 'ro_c_d3', ['cons'], { emails: 1 }))
      return l
    }
    if (gap === 'a') return [ev(null, 'ro_x_a0', ['db'], { order: 'pend', box: 'pend' }), ev(null, 'ro_x_a', ['app'], { crash: 'app', rollback: true, out: 'ro_o_none' })]
    const l = [ev('ro_h_o1', 'ro_c_o1', ['db'], { order: 'ok', box: 'unsent' })]
    if (gap === 'b') l.push(ev(null, 'ro_x_b', [], { crash: 'relay' }), ev(null, 'ro_x_b2', ['relay'], { uncrash: true }))
    l.push(ev('ro_h_o2', 'ro_c_o2', ['relay']), ev('ro_h_o3', 'ro_c_o3', ['broker'], { msgs: 1 }))
    if (gap === 'c') l.push(ev(null, 'ro_x_c', ['relay'], { crash: 'relay' }), ev(null, 'ro_x_c2', ['db', 'relay'], { uncrash: true }),
      ev(null, 'ro_x_c3', ['broker'], { msgs: 2 }))
    l.push(ev('ro_h_o4', 'ro_c_o4', ['db'], { box: 'sent' }))
    if (gap === 'c') l.push(ev(null, 'ro_x_c5', ['cons'], { emails: 1, inbox: 1 }),
      ib ? ev(null, 'ro_x_c6a', ['broker', 'cons'], { out: 'ro_o_inbox' }) : ev(null, 'ro_x_c6b', ['broker', 'cons'], { emails: 2, out: 'ro_o_dup', bad: true }))
    else l.push(ev('ro_h_o5', 'ro_c_o5', ['cons'], { emails: 1, inbox: 1, out: gap === 'b' ? 'ro_o_wait' : null }))
    return l
  }
  function fresh(){ S = { order: null, box: null, msgs: 0, emails: 0, inbox: 0, crash: null, tok: 'app' } }

  const body = KCSS + `<style>
.ro-svg{display:block;width:100%;max-width:760px;margin:0 auto;overflow:visible}
.ro-svg.narrow{max-width:360px}
.ro-svg text{font-family:inherit}
.ro-gap{cursor:pointer;animation:ro-glow 1.4s ease-in-out infinite;outline:none}
.ro-gap.hot circle{stroke:var(--red);stroke-width:4}
.ro-gap:focus-visible circle{stroke:var(--accent);stroke-width:4}
@keyframes ro-glow{0%,100%{opacity:1}50%{opacity:.5}}
.ro-tk{transition:transform .45s ease-in-out;pointer-events:none}
.ro-def{cursor:help}
@media (prefers-reduced-motion:reduce){.ro-gap{animation:none}.ro-tk{transition:none}}
</style>
<div class="rx-seg"><button type="button" class="viz-btn" data-act="mode" data-val="dual">${t('ro_m_dual')}</button><button type="button" class="viz-btn" data-act="mode" data-val="outbox">${t('ro_m_outbox')}</button></div>
<div class="ro-wrap"></div>` + footH()
  el.innerHTML = vzShell(`<span class="rx-goal">${t('ro_goal')}</span>`, body)
  const q = function(s){ return el.querySelector(s) }

  function node(r, def, label, extra){
    const x = r[0], y = r[1], w = r[2], h = r[3]
    const crashed = S.crash && ((S.crash === 'app' && def === 'ro_d_app') || (S.crash === 'relay' && def === 'ro_d_relay'))
    return `<g class="ro-def" data-def="${def}" role="button" tabindex="0"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="var(${crashed ? '--red-bg' : '--bg2'})" stroke="var(${crashed ? '--red' : '--border2'})" stroke-width="${crashed ? 3 : 2}"/>
      <text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--text)">${label}</text>${crashed ? `<text x="${x + w / 2}" y="${y + 43}" text-anchor="middle" font-size="20">💥</text>` : ''}${extra || ''}</g>`
  }
  function dynSVG(){
    const o = mode === 'outbox'
    const dx = G.db[0], dy = G.db[1], dw = G.db[2]
    const orders = S.order === 'ok' ? '#42 ✓' : S.order === 'pend' ? '#42 · ' + t('ro_pending') : '—'
    let g = `<rect x="${dx}" y="${dy}" width="${dw}" height="${o ? 150 : 90}" rx="12" fill="var(--bg2)" stroke="var(--border2)" stroke-width="2"/>
      <text x="${dx + dw / 2}" y="${dy + 20}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--text)" class="ro-def" data-def="ro_d_db">🗄 ${t('ro_db')}</text>
      <g class="ro-def" data-def="ro_d_orders" role="button" tabindex="0"><rect x="${dx + 12}" y="${dy + 28}" width="${dw - 24}" height="46" rx="8" fill="var(--bg)" stroke="var(--border2)" ${S.order === 'pend' ? 'stroke-dasharray="4 3"' : ''}/>
      <text x="${dx + 20}" y="${dy + 46}" font-size="11" font-weight="700" fill="var(--muted)">${t('ro_orders')}</text><text x="${dx + 20}" y="${dy + 64}" font-size="12" font-weight="800" fill="var(--text)">${orders}</text></g>`
    if (o) {
      const ob = S.box ? 'msg 1 · ' + t(S.box === 'unsent' ? 'ro_unsent' : S.box === 'sent' ? 'ro_sent' : 'ro_pending') : '—'
      g += `<g class="ro-def" data-def="ro_d_outbox" role="button" tabindex="0"><rect x="${dx + 12}" y="${dy + 82}" width="${dw - 24}" height="56" rx="8" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="1.5" ${S.box === 'pend' ? 'stroke-dasharray="4 3"' : ''}/>
        <text x="${dx + 20}" y="${dy + 102}" font-size="11" font-weight="700" fill="var(--accent)">${t('ro_outbox')}</text><text x="${dx + 20}" y="${dy + 124}" font-size="11.5" font-weight="800" fill="var(--text)">${ob}</text></g>`
      g += node(G.relay, 'ro_d_relay', t('ro_relay'))
    } else {
      const r = G.relay
      g += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="12" fill="none" stroke="var(--border2)" stroke-dasharray="5 4"/><text x="${r[0] + r[2] / 2}" y="${r[1] + r[3] / 2 + 4}" text-anchor="middle" font-size="11" fill="var(--hint)">${t('ro_norelay')}</text>`
    }
    g += node(G.app, 'ro_d_app', t('ro_app'))
    const b = G.broker
    let sq = ''
    for (let i = 0; i < S.msgs; i++) { const sx = b[0] + b[2] / 2 - S.msgs * 13 + i * 26 + 2; sq += `<rect x="${sx}" y="${b[1] + 32}" width="22" height="22" rx="5" fill="var(--blue)"/><text x="${sx + 11}" y="${b[1] + 47}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">1</text>` }
    g += node(b, 'ro_d_broker', t('ro_broker'), sq)
    const c = G.cons, cx = c[0] + c[2] / 2, withIn = inbox && o, ey = c[1] + (withIn ? 41 : c[3] / 2 + 12)
    let ct = `<text x="${cx}" y="${ey}" text-anchor="middle" font-size="12" font-weight="800" fill="${S.emails > 1 ? 'var(--red)' : 'var(--text)'}">${t('ro_emails', { n: S.emails })}</text>`
    if (withIn) {
      const iy = c[1] + c[3] - 44
      ct += `<g class="ro-def" data-def="ro_d_inbox" role="button" tabindex="0"><rect x="${cx - 33}" y="${iy}" width="66" height="36" rx="6" fill="var(--green-bg)" stroke="var(--green)" stroke-width="1.5"/><text x="${cx}" y="${iy + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--green)">${t('ro_inbox')}</text><text x="${cx}" y="${iy + 29}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">${S.inbox ? 'id 1' : '—'}</text></g>`
    }
    g += node(c, 'ro_d_cons', t('ro_cons'), ct)
    return g
  }
  function staticSVG(){
    const o = mode === 'outbox'
    const arr = function(d){ return `<path d="${d}" fill="none" stroke="var(--muted)" stroke-width="2" marker-end="url(#ro-ar)"/>` }
    const label = function(p, key, text){ return `<text x="${p[0]}" y="${p[1]}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--muted)" class="ro-def" data-def="${key}">${text}</text>` }
    let g = `<defs><marker id="ro-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--muted)"/></marker></defs>`
    g += arr(G.arrAD) + arr(G.arrBC)
    if (o) g += arr(G.arrDR) + arr(G.arrRB) + arr(G.mark) + label(G.markT, 'ro_d_marksent', t('ro_marksent'))
    else g += arr(G.dual) + (G === GN
      ? `<text transform="translate(24,200) rotate(-90)" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--muted)" class="ro-def" data-def="ro_d_dual">${t('ro_two')}</text>`
      : label(G.dualT, 'ro_d_dual', t('ro_two')))
    return g
  }
  function gapSVG(){
    if (!gapsOn || running) return ''
    const list = mode === 'dual' ? ['d1'] : ['a', 'b', 'c']
    const hotC = mode === 'outbox' && (!M.relayCrashed || (inbox && !M.inboxRan))
    return list.map(function(k){
      const p = G.gaps[k]
      return `<g class="ro-gap${(hotC && k === 'c') || k === 'd1' ? ' hot' : ''}" data-gap="${k}" role="button" tabindex="0" aria-label="${t('ro_d_gap')} ${k}"><circle cx="${p[0]}" cy="${p[1]}" r="17" fill="var(--amber-bg)" stroke="var(--amber)" stroke-width="2"/><text x="${p[0]}" y="${p[1] + 6}" text-anchor="middle" font-size="16">⚡</text></g>`
    }).join('')
  }
  function draw(){
    G = K.narrow() ? GN : GW
    const p = G.tok[S.tok]
    q('.ro-wrap').innerHTML = `<svg class="ro-svg${G.cls}" viewBox="${G.vb}" role="group" aria-label="${vzEsc(t('ro_goal'))}">${staticSVG()}<g class="ro-dyn">${dynSVG()}</g><g class="ro-gaps">${gapSVG()}</g>
      <g class="ro-tk" style="transform:translate(${p[0]}px,${p[1]}px)"><circle r="12" fill="var(--accent)" stroke="var(--bg2)" stroke-width="2"/><text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">42</text></g></svg>`
    const g = q('.ro-gaps'); if (g) g.__h = gapSVG()
  }
  function redrawDyn(){
    const d = q('.ro-dyn'); if (d) d.innerHTML = dynSVG()
    K.put('.ro-gaps', gapSVG())
  }
  function moveTok(pts){
    pts.forEach(function(name, i){
      setTimeout(function(){ const k = q('.ro-tk'), p = G.tok[name]; if (k && k.style) k.style.transform = `translate(${p[0]}px,${p[1]}px)` }, i * 380)
    })
    if (pts.length) S.tok = pts[pts.length - 1]
  }
  function applyEv(e){
    const f = e.fx
    if (f.order) S.order = f.order
    if (f.box) S.box = f.box
    if (f.msgs) S.msgs = f.msgs
    if (f.emails) S.emails = f.emails
    if (f.inbox) S.inbox = f.inbox
    if (f.crash) S.crash = f.crash
    if (f.uncrash) S.crash = null
    if (f.rollback) { S.order = null; S.box = null }
    moveTok(e.pts)
    redrawDyn(); vzCaption(el, t(e.cap))
  }
  function stop(){ if (timer) { clearInterval(timer); timer = null } running = false }
  function nextHop(){ const l = script(mode, null, inbox); return walkN < l.length ? l[walkN] : null }
  function refresh(){
    const idx = !M.dualWalked ? 0 : !M.dualCrashed ? 1 : !M.outWalked ? 2 : !M.relayCrashed ? 3 : !M.inboxRan ? 4 : 5
    vzSteps(el, ['ro_s1', 'ro_s2', 'ro_s3', 'ro_s4', 'ro_s5'].map(function(k){ return t(k) }), idx)
    let acts = '', nx, prim = '__none__'
    const hop = !running && !K.pend && !gapsOn ? nextHop() : null
    if (running) nx = t('rx_watch')
    else if (K.pend) nx = t('rx_pick')
    else if (hop) { acts = `<button type="button" class="viz-btn" data-act="hop">${t(hop.h)}</button>`; nx = t('ro_n_hop', { h: t(hop.h) }); prim = '[data-act="hop"]' }
    else if (mode === 'dual' && !M.dualCrashed) nx = t('ro_n_gap')
    else if (mode === 'dual' && !M.relayCrashed) { nx = t('ro_n_switch'); prim = '[data-val="outbox"]' }
    else if (mode === 'dual') nx = t('ro_n_more')
    else if (!M.relayCrashed) nx = t('ro_n_gapc')
    else if (!M.inboxRan && !inbox) { acts = `<button type="button" class="viz-btn" data-act="inbox">${t('ro_a_inbox')}</button>`; nx = t('ro_n_inbox'); prim = '[data-act="inbox"]' }
    else if (!M.inboxRan) nx = t('ro_n_again')
    else nx = t('ro_n_more')
    K.put('.rx-acts', acts)
    K.next(nx)
    el.querySelectorAll('[data-act="mode"]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-val') === mode); b.disabled = running || !!K.pend })
    vzPrimary(el, prim); K.score()
    K.put('.ro-gaps', gapSVG())
  }
  function resetRun(){
    stop(); K.pend = null; K.closeBub(); K.clear(); fresh(); walkN = 0
    gapsOn = !!(mode === 'dual' ? M.dualWalked : M.outWalked)
    draw(); vzCaption(el, t('ro_c_start')); refresh()
  }
  function hop(){
    const h = nextHop(); if (!h || gapsOn) return
    K.clear(); walkN++; applyEv(h)
    if (!nextHop()) {
      if (mode === 'dual') M.dualWalked = true; else M.outWalked = true
      gapsOn = true; K.banner('ok', t('ro_c_happy'))
    }
    refresh()
    if (mode === 'dual' && walkN === 2) K.intro('ro_d_dual')
    if (mode === 'outbox' && walkN === 2) K.intro('ro_d_relay')
  }
  function runCrash(gap){
    fresh(); walkN = 0; draw()
    const list = script(mode, gap, inbox); let i = 0
    running = true; refresh(); applyEv(list[i++])
    timer = vzTick(el, function(){
      if (i < list.length) { applyEv(list[i++]); return }
      stop()
      const f = list[list.length - 1].fx
      K.banner(f.bad ? 'bad' : 'ok', t(f.out))
      if (mode === 'dual') M.dualCrashed = true
      else if (gap === 'c') { M.relayCrashed = true; if (inbox) M.inboxRan = true }
      refresh()
    }, 1400)
  }
  wire(el, K, function(tg){
    const gp = tg.closest('[data-gap]')
    if (gp) {
      if (!gapsOn || running || K.pend) return
      const gap = gp.getAttribute('data-gap')
      const right = gap === 'd1' ? 'lost' : gap === 'c' && !inbox ? 'dup' : 'ok'
      const why = gap === 'd1' ? 'ro_w_lost' : gap === 'a' ? 'ro_w_none' : gap === 'b' ? 'ro_w_wait' : inbox ? 'ro_w_inbox' : 'ro_w_dup'
      fresh(); walkN = 0; draw(); K.clear()
      K.ask({ q: t('ro_q'), right: right, why: t(why),
        opts: [['lost', t('ro_q_lost')], ['ok', t('ro_q_ok')], ['dup', t('ro_q_dup')]], go: function(){ runCrash(gap) } })
      refresh(); return
    }
    const b = tg.closest('button'); if (!b) return
    if (b.getAttribute('data-vz') === 'reset') { M = {}; mode = 'dual'; inbox = false; return resetRun() }
    const a = b.getAttribute('data-act')
    if (running || K.pend) return
    if (a === 'mode') { mode = b.getAttribute('data-val'); resetRun(); if (mode === 'outbox') K.intro('ro_d_outbox') }
    else if (a === 'inbox') { inbox = true; resetRun(); K.intro('ro_d_inbox') }
    else if (a === 'hop') hop()
  })
  fresh(); draw(); vzCaption(el, t('ro_c_start')); refresh()
  vzAutoplay(el, [{ run: hop }, { run: hop }, { run: function(){ K.closeBub(); hop() } }],
    { ms: 2200, reset: function(){ M = {}; mode = 'dual'; inbox = false; resetRun() }, onStop: function(){ K.closeBub(); refresh() } })
}

// =====================================================================
// rel-saga
// =====================================================================
reg({
  rs_goal: ['One order, four services. A failure means undoing earlier steps.', 'Một order, bốn service. Có lỗi thì phải hoàn tác các bước trước.'],
  rs_s1: ['Place the order', 'Đặt order'], rs_s2: ['Fail a service', 'Làm một service lỗi'], rs_s3: ['Fail the undo too', 'Làm cả bước hoàn tác lỗi'],
  rs_a_place: ['▶ Place the order', '▶ Đặt order'], rs_a_inv: ['💥 Break Inventory', '💥 Phá Inventory'], rs_a_ship: ['💥 Break Shipping', '💥 Phá Shipping'],
  rs_a_flake: ['💥 Break it: the refund fails once', '💥 Phá thử: refund lỗi một lần'],
  rs_n_place: ['click **▶ Place the order**.', 'bấm **▶ Đặt order**.'],
  rs_n_fail: ['click **💥 Break Inventory** (or Shipping).', 'bấm **💥 Phá Inventory** (hoặc Shipping).'],
  rs_n_flake: ['click **💥 Break it**: now the undo itself fails.', 'bấm **💥 Phá thử**: giờ chính bước hoàn tác bị lỗi.'],
  rs_n_done: ['Done. Tap a step to learn it, or press Reset.', 'Xong. Chạm vào một bước để xem giải thích, hoặc bấm Đặt lại.'],
  rs_order: ['Order', 'Order'], rs_pay: ['Payment', 'Payment'], rs_inv: ['Inventory', 'Inventory'], rs_ship: ['Shipping', 'Shipping'],
  rs_do0: ['create order', 'tạo order'], rs_do1: ['charge €100', 'charge €100'], rs_do2: ['reserve stock', 'giữ hàng'], rs_do3: ['book courier', 'đặt shipper'],
  rs_un0: ['cancel order', 'huỷ order'], rs_un1: ['refund €100', 'hoàn €100'], rs_un2: ['release stock', 'trả hàng'], rs_un3: ['cancel courier', 'huỷ shipper'],
  rs_f2: ['out of stock', 'hết hàng'], rs_f3: ['courier down', 'shipper sập'],
  rs_st_done: ['done ✓', 'xong ✓'], rs_st_fail: ['FAILED ✗', 'LỖI ✗'], rs_st_undone: ['undone ↩', 'đã hoàn tác ↩'], rs_st_retry: ['undo failed ⟳', 'hoàn tác lỗi ⟳'], rs_st_run: ['working…', 'đang chạy…'], rs_st_idle: ['waiting', 'đang chờ'],
  rs_back: ['⇠ undo arrows run backwards', '⇠ mũi tên hoàn tác chạy ngược'],
  rs_c_start: ['A **saga** runs one step per service. Send the order down the chain.', '**Saga** chạy mỗi service một bước. Gửi order dọc theo chuỗi.'],
  rs_c_do: ['{s} commits its own **local transaction**: {a}.', '{s} commit **local transaction** của riêng nó: {a}.'],
  rs_c_happy: ['All four local transactions committed → the order is complete.', 'Cả bốn local transaction đã commit → order hoàn tất.'],
  rs_c_fail: ['{s} fails: {r}. Earlier steps already committed → no rollback is possible.', '{s} lỗi: {r}. Các bước trước đã commit → không rollback được.'],
  rs_c_undo: ['{s} runs a **compensating action**: {a}. A new step that undoes the old one.', '{s} chạy **compensating action**: {a}. Bước mới hoàn tác bước cũ.'],
  rs_c_flake: ['The {a} call failed → the saga keeps it and **retries**.', 'Lời gọi {a} lỗi → saga ghi nhớ và **retry**.'],
  rs_c_retry: ['Retry worked: {s} undone once. The undo must be **idempotent** (safe to repeat).', 'Retry thành công: {s} được hoàn tác một lần. Bước undo phải **idempotent**.'],
  rs_o_happy: ['✅ Order complete. Concept: a saga of local transactions.', '✅ Order hoàn tất. Khái niệm: saga gồm các local transaction.'],
  rs_o_ok: ['✅ Consistent again. Concept: compensating actions, not rollback.', '✅ Nhất quán trở lại. Khái niệm: compensating action, không phải rollback.'],
  rs_o_flake: ['✅ Still consistent. Concept: retried, idempotent compensation.', '✅ Vẫn nhất quán. Khái niệm: compensation idempotent được retry.'],
  rs_q1: ['{s} fails after Payment charged €100. What happens to that money?', '{s} lỗi sau khi Payment đã charge €100. Số tiền đó ra sao?'],
  rs_q1a: ['It stays charged', 'Vẫn bị trừ'], rs_q1b: ['A refund step returns it', 'Bước refund hoàn lại'], rs_q1c: ['The database rolls it back', 'Database tự rollback'],
  rs_w1: ['Payment committed on its own. Only a new refund step can undo it.', 'Payment đã commit riêng. Chỉ bước refund mới hoàn tác được.'],
  rs_q2: ['The refund call fails once. What should the saga do?', 'Lời gọi refund lỗi một lần. Saga nên làm gì?'],
  rs_q2a: ['Give up', 'Bỏ cuộc'], rs_q2b: ['Retry it safely', 'Retry an toàn'], rs_q2c: ['Skip to cancel', 'Bỏ qua, huỷ luôn'],
  rs_w2: ['A lost undo leaves money stuck, so retry until it succeeds.', 'Mất bước undo thì tiền kẹt, nên retry tới khi thành công.'],
  rs_d_saga: ['**Saga**: local transactions in a chain, each with an undo.', '**Saga**: chuỗi local transaction, mỗi bước có undo.'],
  rs_d_do: ['**Local transaction**: one service commits in its own database.', '**Local transaction**: một service commit vào database riêng.'],
  rs_d_un: ['**Compensating action**: a new step that undoes a committed one.', '**Compensating action**: bước mới hoàn tác bước đã commit.'],
  rs_d_idem: ['**Idempotent**: running it twice equals running it once.', '**Idempotent**: chạy hai lần cũng như một lần.']
})

VIZ['rel-saga'] = function(el){
  const K = mkKit(el)
  const NAMES = ['rs_order', 'rs_pay', 'rs_inv', 'rs_ship']
  const ACT = { 0: [['place', 'rs_a_place']], 1: [['inv', 'rs_a_inv'], ['ship', 'rs_a_ship']], 2: [['flake', 'rs_a_flake']] }
  const NEXT = { 0: 'rs_n_place', 1: 'rs_n_fail', 2: 'rs_n_flake' }
  let ph = 0, st, tok = 0, back = false, running = false, timer = null, lastFail = 2, gen = 0
  function fresh(){ st = ['idle', 'idle', 'idle', 'idle']; tok = 0; back = false; gen++ }

  const body = KCSS + `<style>
.rs-svg{display:block;width:100%;max-width:780px;margin:0 auto;overflow:visible}
.rs-svg.narrow{max-width:340px}
.rs-svg text{font-family:inherit}
.rs-tk{transition:transform .55s ease-in-out;pointer-events:none}
.rs-box{transition:fill .35s,stroke .35s}
.rs-def{cursor:help}
@media (prefers-reduced-motion:reduce){.rs-tk{transition:none}}
</style>
<div class="rx-seg">${chipH('rs_d_saga', 'saga')}${chipH('rs_d_do', '▶ local transaction')}${chipH('rs_d_un', '↩ compensation')}</div>
<div class="rs-wrap"></div>` + footH()
  el.innerHTML = vzShell(`<span class="rx-goal">${t('rs_goal')}</span>`, body)
  const q = function(s){ return el.querySelector(s) }
  const narrowPos = function(){ return K.narrow() }
  const pos = function(i, n){ return n ? [20, 20 + i * 132, 250, 104] : [10 + i * 170, 40, 140, 112] }

  function boxSVG(i, n){
    const s = st[i], p = pos(i, n), x = p[0], y = p[1], w = p[2], h = p[3]
    const fill = { done: '--green-bg', fail: '--red-bg', undone: '--amber-bg', run: '--accent-bg', retry: '--red-bg', idle: '--bg2' }[s]
    const stroke = { done: '--green', fail: '--red', undone: '--amber', run: '--accent', retry: '--red', idle: '--border2' }[s]
    const cx = x + w / 2
    return `<rect class="rs-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="var(${fill})" stroke="var(${stroke})" stroke-width="2.5"/>
      <text x="${cx}" y="${y + 21}" text-anchor="middle" font-size="14" font-weight="800" fill="var(--text)">${t(NAMES[i])}</text>
      <g class="rs-def" data-def="rs_d_do"><text x="${cx}" y="${y + 43}" text-anchor="middle" font-size="12" fill="var(--text)">▶ ${t('rs_do' + i)}</text></g>
      <g class="rs-def" data-def="rs_d_un"><text x="${cx}" y="${y + 61}" text-anchor="middle" font-size="12" fill="var(--muted)"${s === 'undone' ? ' font-weight="800"' : ''}>↩ ${t('rs_un' + i)}</text></g>
      <text x="${cx}" y="${y + 84}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--text)">${t('rs_st_' + s)}</text>
      ${s === 'fail' ? `<text x="${cx}" y="${y + 99}" text-anchor="middle" font-size="11" fill="var(--red)">${t('rs_f' + i)}</text>` : ''}`
  }
  function draw(){
    const n = narrowPos()
    let g = `<defs><marker id="rs-f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--muted)"/></marker>
      <marker id="rs-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--red)"/></marker></defs>`
    for (let i = 0; i < 3; i++) {
      const a = pos(i, n), b = pos(i + 1, n)
      g += `<path d="${n ? `M${a[0] + a[2] / 2},${a[1] + a[3]} L${b[0] + b[2] / 2},${b[1] - 2}` : `M${a[0] + a[2]},${a[1] + 40} L${b[0] - 2},${b[1] + 40}`}" stroke="var(--muted)" stroke-width="2" marker-end="url(#rs-f)"/>`
    }
    for (let i = 3; i >= 1; i--) {
      const a = pos(i, n), b = pos(i - 1, n)
      const lit = st[i - 1] === 'undone' || st[i - 1] === 'retry'
      const d = n ? `M${a[0] + a[2]},${a[1] + 40} C${a[0] + a[2] + 48},${a[1] + 40} ${b[0] + b[2] + 48},${b[1] + 70} ${b[0] + b[2] + 3},${b[1] + 70}`
        : `M${a[0] + 40},${a[1] + a[3]} C${a[0] + 40},${a[1] + a[3] + 40} ${b[0] + b[2] - 40},${b[1] + b[3] + 40} ${b[0] + b[2] - 40},${b[1] + b[3] + 3}`
      g += `<path d="${d}" fill="none" stroke="var(${lit ? '--red' : '--border2'})" stroke-width="${lit ? 3 : 2}" stroke-dasharray="6 4" marker-end="url(#${lit ? 'rs-b' : 'rs-f'})"/>`
    }
    for (let i = 0; i < 4; i++) g += boxSVG(i, n)
    if (!n) g += `<text x="340" y="204" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--muted)">${t('rs_back')}</text>`
    const p = pos(tok, n), tx = n ? p[0] + 4 : p[0] + p[2] / 2, ty = n ? p[1] + 4 : 22
    g += `<g class="rs-tk" style="transform:translate(${tx}px,${ty}px)"><circle r="14" fill="var(${back ? '--red' : '--accent'})" stroke="var(--bg2)" stroke-width="2"/><text y="5" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">${back ? '↩' : '42'}</text></g>`
    const w = q('.rs-wrap'); if (!w) return
    const old = w.querySelector && w.querySelector('.rs-tk'), oldT = old && old.style ? old.style.transform : null
    w.innerHTML = `<svg class="rs-svg${n ? ' narrow' : ''}" viewBox="${n ? '0 0 340 540' : '0 0 680 212'}" role="group" aria-label="${vzEsc(t('rs_goal'))}">${g}</svg>`
    // slide the token from its previous spot to the new one
    const nu = w.querySelector && w.querySelector('.rs-tk')
    if (nu && nu.style && oldT) { const to = nu.style.transform; nu.style.transition = 'none'; nu.style.transform = oldT; if (nu.getBoundingClientRect) nu.getBoundingClientRect(); nu.style.transition = ''; nu.style.transform = to }
  }
  function refresh(){
    vzSteps(el, [t('rs_s1'), t('rs_s2'), t('rs_s3')], ph)
    const a = !running && !K.pend ? ACT[ph] : null
    K.put('.rx-acts', a ? a.map(function(x){ return `<button type="button" class="viz-btn" data-act="${x[0]}">${t(x[1])}</button>` }).join('') : '')
    K.next(running ? t('rx_watch') : K.pend ? t('rx_pick') : NEXT[ph] ? t(NEXT[ph]) : t('rs_n_done'))
    vzPrimary(el, a ? '[data-act]' : '__none__'); K.score()
  }
  function stop(){ if (timer) { clearInterval(timer); timer = null } running = false }
  function reset(){ stop(); K.pend = null; K.closeBub(); K.clear(); ph = 0; lastFail = 2; fresh(); draw(); vzCaption(el, t('rs_c_start')); refresh() }
  function plan(failAt, flake){
    const l = []
    const upto = failAt === null ? 3 : failAt - 1
    for (let i = 0; i <= upto; i++) l.push(['do', i])
    if (failAt !== null) {
      l.push(['fail', failAt])
      for (let i = failAt - 1; i >= 0; i--) {
        if (flake && i === 1) l.push(['flake', i], ['retry', i])
        else l.push(['undo', i])
      }
    }
    return l
  }
  function apply(k, i){
    const name = t(NAMES[i]); tok = i
    if (k === 'do') {
      st[i] = 'run'; draw(); vzCaption(el, t('rs_c_do', { s: name, a: t('rs_do' + i) }))
      const g = gen
      setTimeout(function(){ if (el.isConnected && g === gen && st[i] === 'run') { st[i] = 'done'; draw() } }, 600)
    } else if (k === 'fail') { for (let j = 0; j < i; j++) st[j] = 'done'; st[i] = 'fail'; draw(); vzCaption(el, t('rs_c_fail', { s: name, r: t('rs_f' + i) })) }
    else if (k === 'undo') { back = true; st[i] = 'undone'; draw(); vzCaption(el, t('rs_c_undo', { s: name, a: t('rs_un' + i) })); if (i === lastFail - 1) K.intro('rs_d_un') }
    else if (k === 'flake') { back = true; st[i] = 'retry'; draw(); vzCaption(el, t('rs_c_flake', { a: t('rs_un' + i) })) }
    else { st[i] = 'undone'; draw(); vzCaption(el, t('rs_c_retry', { s: name })); K.intro('rs_d_idem') }
  }
  function run(failAt, flake, after){
    fresh(); draw()
    const l = plan(failAt, flake); let i = 0
    running = true; refresh(); apply(l[0][0], l[i++][1])
    timer = vzTick(el, function(){
      if (i >= l.length) { stop(); if (failAt === null) { st = ['done', 'done', 'done', 'done']; draw() } after(); refresh(); return }
      apply(l[i][0], l[i][1]); i++
    }, 1300)
  }
  function happyDone(){ st = ['done', 'done', 'done', 'done']; draw(); ph = 1; vzCaption(el, t('rs_c_happy')); K.clear(); K.banner('ok', t('rs_o_happy')) }
  wire(el, K, function(tg){
    const b = tg.closest('button'); if (!b) return
    if (b.getAttribute('data-vz') === 'reset') return reset()
    const a = b.getAttribute('data-act')
    if (running || K.pend) return
    if (a === 'place') { K.clear(); run(null, false, happyDone) }
    else if (a === 'inv' || a === 'ship') {
      const at = a === 'inv' ? 2 : 3
      K.clear(); fresh(); draw()
      K.ask({ q: t('rs_q1', { s: t(NAMES[at]) }), right: 'b', why: t('rs_w1'),
        opts: [['a', t('rs_q1a')], ['b', t('rs_q1b')], ['c', t('rs_q1c')]],
        go: function(){ lastFail = at; run(at, false, function(){ ph = 2; K.banner('ok', t('rs_o_ok')) }) } })
      refresh()
    } else if (a === 'flake') {
      K.clear()
      K.ask({ q: t('rs_q2'), right: 'b', why: t('rs_w2'),
        opts: [['b', t('rs_q2b')], ['a', t('rs_q2a')], ['c', t('rs_q2c')]],
        go: function(){ run(lastFail, true, function(){ ph = 3; K.banner('ok', t('rs_o_flake')) }) } })
      refresh()
    }
  })
  reset()
  vzAutoplay(el, [0, 1, 2, 3].map(function(i){ return { run: function(){ apply('do', i); if (i === 0) K.intro('rs_d_do') } } }),
    { ms: 1600, reset: reset, onStop: function(i, fin){ K.closeBub(); if (fin) happyDone(); refresh() } })
}

})()
