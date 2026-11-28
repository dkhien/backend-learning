// ── Observability simulations, visual-guide anatomy ──
// obs-trace   trace waterfall: tap a span for a one-line meaning, before/after toggle for the N+1 fix
// obs-triage  guided decision flow alert → metrics → traces → logs → fix, then a broken trace header
// Ideas only (waterfall layout, "self time vs children") inspired by Jaeger / Grafana Tempo; no code copied.
;(function () {

  // register {key: [en, vi]}; **term** becomes bold
  function reg(map) {
    const en = {}, vi = {}
    const b = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    Object.keys(map).forEach(k => { en[k] = b(map[k][0]); vi[k] = b(map[k][1]) })
    vzI18n(en, vi)
  }

  // ───────────── shared kit: bubbles, predict-first, score ─────────────
  const KCSS = `<style>
.ox-goal{display:block;text-transform:none;letter-spacing:0;font-size:15px;line-height:1.4;font-weight:700;color:var(--text)}
.ox-chip{display:inline-flex;align-items:center;min-height:28px;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;border:1.5px solid var(--accent-lt);background:var(--accent-bg);color:var(--accent);cursor:help}
.ox-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:.6rem}
.ox-bub{position:absolute;z-index:6;width:max-content;max-width:230px;padding:7px 11px;border-radius:10px;font-size:12.5px;line-height:1.4;font-weight:600;background:var(--text);color:var(--bg);box-shadow:0 6px 18px rgba(0,0,0,.28);pointer-events:none;animation:ox-in .18s ease-out}
@keyframes ox-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.ox-ask{margin-top:.7rem;padding:.6rem .8rem;border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:var(--radius)}
.ox-q{font-weight:700;font-size:13.5px;margin-bottom:.45rem}
.ox-opts,.ox-acts{display:flex;flex-wrap:wrap;gap:8px}
.ox-opts .viz-btn,.ox-acts .viz-btn,.ox-foot .viz-btn,.ox-seg .viz-btn{min-height:40px;padding:8px 14px;font-size:13px}
.ox-verdict{margin-top:.6rem;padding:.45rem .75rem;border-radius:var(--radius);font-size:13px;font-weight:700;border:1.5px solid;line-height:1.45;animation:ox-in .25s ease-out}
.ox-verdict.ok{border-color:var(--green-lt);background:var(--green-bg);color:var(--green)}
.ox-verdict.no{border-color:var(--amber-lt);background:var(--amber-bg);color:var(--text)}
.ox-score{margin-left:auto}
@media (prefers-reduced-motion:reduce){.ox-bub,.ox-verdict{animation:none}}
</style>`
  const chipH = (def, label) => `<span class="ox-chip" role="button" tabindex="0" data-def="${def}">ⓘ ${label}</span>`
  const footH = () => `<div class="ox-slot"></div><div class="vz-controls ox-foot"><span class="ox-acts"></span>` +
    `<button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="ox-score"></span></div>`

  reg({
    ox_pick: ['Pick what you think will happen.', 'Hãy chọn điều bạn đoán sẽ xảy ra.'],
    ox_q: ['🤔 Predict first', '🤔 Đoán trước đã'],
    ox_ok: ['✅ You predicted it.', '✅ Bạn đoán đúng.'],
    ox_no: ['Not quite —', 'Chưa đúng —'],
    ox_score: ['🎯 Predicted {a}/{n}', '🎯 Đoán đúng {a}/{n}']
  })

  function mkKit(el) {
    const K = { ok: 0, n: 0, pend: null, bt: 0 }
    const q = s => el.querySelector(s)
    K.closeBub = () => el.querySelectorAll('.ox-bub').forEach(b => b.remove())
    K.bubble = (anchor, html) => {
      const st = q('.vz-stage')
      if (!st || !anchor || !anchor.getBoundingClientRect) return
      K.closeBub()
      const b = document.createElement('div'); b.className = 'ox-bub'; b.innerHTML = html
      b.style.left = '0px'; b.style.top = '0px'
      st.appendChild(b)
      const sr = st.getBoundingClientRect(), ar = anchor.getBoundingClientRect()
      let left = ar.left - sr.left + st.scrollLeft, top = ar.bottom - sr.top + st.scrollTop + 6
      left = Math.max(4, Math.min(left, st.clientWidth + st.scrollLeft - b.offsetWidth - 6))
      if (top + b.offsetHeight > st.scrollHeight - 2) top = Math.max(2, ar.top - sr.top + st.scrollTop - b.offsetHeight - 6)
      b.style.left = left + 'px'; b.style.top = top + 'px'
      clearTimeout(K.bt); K.bt = setTimeout(K.closeBub, 5000)
    }
    // replace innerHTML only when it changed, so a click in progress is never swallowed
    K.put = (sel, html) => { const n = q(sel); if (n && n.__h !== html) { n.innerHTML = html; n.__h = html } }
    K.next = html => vzNext(el, '<span>' + (el.__vzAuto && el.__vzAuto.running() ? t('vz_playing') : html) + '</span>')
    K.score = () => K.put('.ox-score', K.n ? `<span class="vz-chip">${t('ox_score', { a: K.ok, n: K.n })}</span>` : '')
    K.ask = a => {
      K.pend = a
      const sl = q('.ox-slot')
      if (!sl) return
      sl.innerHTML = `<div class="ox-ask"><div class="ox-q">${t('ox_q')} · ${a.q}</div><div class="ox-opts">${
        a.opts.map(o => `<button type="button" class="viz-btn" data-pick="${o[0]}">${o[1]}</button>`).join('')}</div></div>`
      if (sl.scrollIntoView) sl.scrollIntoView({ block: 'nearest' })
    }
    K.answer = k => {
      const a = K.pend; if (!a) return
      K.pend = null
      const good = k === a.right
      K.n++; if (good) K.ok++
      K.score()
      const sl = q('.ox-slot')
      if (sl) sl.innerHTML = `<div class="ox-verdict ${good ? 'ok' : 'no'}">${good ? t('ox_ok') : t('ox_no')} ${a.why}</div>`
      a.go(good)
    }
    K.clear = () => { const sl = q('.ox-slot'); if (sl) sl.innerHTML = '' }
    K.banner = (kind, html) => { const sl = q('.ox-slot'); if (sl) sl.innerHTML += `<div class="ox-verdict ${kind}">${html}</div>` }
    return K
  }
  function wire(el, K, h) {
    el.onclick = e => {
      const tg = e.target
      if (!tg || !tg.closest) return
      const d = tg.closest('[data-def]')
      if (d) { K.bubble(d, t(d.getAttribute('data-def'))); return }
      K.closeBub()
      const p = tg.closest('[data-pick]')
      if (p) { K.answer(p.getAttribute('data-pick')); return }
      h(tg)
    }
    el.onkeydown = e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('[data-def]')) { e.preventDefault(); el.onclick(e) }
    }
  }

  // ───────────────────────────── obs-trace ─────────────────────────────
  reg({
    obstrace_goal: ['One request is slow. Use its trace to find out why.', 'Một request bị chậm. Dùng trace để tìm lý do.'],
    obstrace_s1: ['Open the trace', 'Mở trace'], obstrace_s2: ['Tap a repeated query', 'Chạm query lặp lại'], obstrace_s3: ['Apply the fix', 'Áp dụng bản sửa'],
    obstrace_s4: ['Break a dependency', 'Làm hỏng dependency'], obstrace_s5: ['Find the culprit', 'Tìm thủ phạm'],
    obstrace_a_open: ['▶ Open the trace', '▶ Mở trace'],
    obstrace_a_slow: ['💥 Break it: pricing gets slow', '💥 Phá thử: pricing bị chậm'],
    obstrace_a_err: ['💥 Break it: pricing returns 503', '💥 Phá thử: pricing trả 503'],
    obstrace_before: ['Before: N+1', 'Trước: N+1'], obstrace_after: ['After: JOIN FETCH', 'Sau: JOIN FETCH'],
    obstrace_n_open: ['click **▶ Open the trace**.', 'bấm **▶ Mở trace**.'],
    obstrace_n_sel: ['tap a **SELECT order_items** bar.', 'chạm vào một thanh **SELECT order_items**.'],
    obstrace_n_fix: ['click **After: JOIN FETCH**.', 'bấm **Sau: JOIN FETCH**.'],
    obstrace_n_slow: ['compare both views, then click **💥 Break it**.', 'so sánh hai chế độ, rồi bấm **💥 Phá thử**.'],
    obstrace_n_find: ['tap the span that spends the most time **itself**.', 'chạm span **tự nó** tốn nhiều thời gian nhất.'],
    obstrace_n_err: ['click **💥 Break it** once more: now an error.', 'bấm **💥 Phá thử** lần nữa: giờ là lỗi.'],
    obstrace_n_origin: ['tap the **deepest red** span: where the error starts.', 'chạm span **đỏ sâu nhất**: nơi lỗi bắt đầu.'],
    obstrace_n_done: ['Done. Tap any span or label, or press Reset.', 'Xong. Chạm span hoặc nhãn bất kỳ, hoặc bấm Đặt lại.'],
    obstrace_trace: ['trace', 'trace'], obstrace_span: ['span', 'span'], obstrace_selft: ['self time', 'self time'],
    obstrace_d_trace: ['**Trace**: all timed steps of one request, one shared id.', '**Trace**: mọi bước của một request, chung một id.'],
    obstrace_d_span: ['**Span**: one timed step. Indented spans happen inside their parent.', '**Span**: một bước có đo giờ. Span thụt vào nằm trong cha.'],
    obstrace_d_self: ['**Self time**: a span\'s duration minus its children\'s.', '**Self time**: thời lượng span trừ thời gian các con.'],
    obstrace_queries: ['DB queries', 'Query DB'], obstrace_total: ['this request', 'request này'], obstrace_p99: ['p99 of 100 requests', 'p99 của 100 request'],
    obstrace_model: ['Illustrative numbers from a model.', 'Số liệu minh họa từ mô hình.'],
    obstrace_self_of: ['self {self} of {dur} ms', 'self {self} trên {dur} ms'],
    obstrace_m_root: ['The whole request. It shows **that** it is slow, not where.', 'Cả request. Cho biết **có** chậm, chưa biết chậm ở đâu.'],
    obstrace_m_ctrl: ['Long bar, little own work: it mostly waits for the spans below.', 'Thanh dài nhưng tự làm ít: chủ yếu chờ các span bên dưới.'],
    obstrace_m_orders: ['One query loads the list of orders. Expected.', 'Một query lấy danh sách order. Bình thường.'],
    obstrace_m_items: ['One of {n} identical queries, one per order: the **N+1** problem.', 'Một trong {n} query giống nhau, mỗi order một cái: lỗi **N+1**.'],
    obstrace_m_join: ['One query returns orders and items together.', 'Một query trả về order và item cùng lúc.'],
    obstrace_m_client: ['**Client span**: order-service waiting for pricing to answer.', '**Client span**: order-service chờ pricing trả lời.'],
    obstrace_m_server: ['**Server span**: work done inside pricing-service itself.', '**Server span**: việc làm bên trong pricing-service.'],
    obstrace_m_wait: ['Long only because it waits for a child. Look deeper.', 'Dài chỉ vì chờ span con. Nhìn sâu hơn.'],
    obstrace_m_culprit: ['🎯 Culprit: almost all this time is its **own**.', '🎯 Thủ phạm: gần như toàn bộ thời gian là của **chính nó**.'],
    obstrace_m_other: ['Short and unchanged. Not the cause.', 'Ngắn và không đổi. Không phải nguyên nhân.'],
    obstrace_m_inherit: ['Red only because a child failed. Look deeper.', 'Đỏ chỉ vì span con lỗi. Nhìn sâu hơn.'],
    obstrace_m_origin: ['🎯 Deepest red span: the error **starts** here.', '🎯 Span đỏ sâu nhất: lỗi **bắt đầu** từ đây.'],
    obstrace_c_start: ['A **trace** records one request. So far you see only its outer **span**.', 'Một **trace** ghi lại một request. Hiện bạn chỉ thấy **span** ngoài cùng.'],
    obstrace_c_demo1: ['The root span is the whole request, as the gateway saw it.', 'Root span là cả request, theo góc nhìn của gateway.'],
    obstrace_c_demo2: ['Inside it, the controller runs in order-service.', 'Bên trong, controller chạy ở order-service.'],
    obstrace_c_demo3: ['The controller calls the database again and again: a staircase.', 'Controller gọi database liên tục: hình bậc thang.'],
    obstrace_c_demo4: ['Finally it calls pricing-service. Bar length = time.', 'Cuối cùng nó gọi pricing-service. Độ dài thanh = thời gian.'],
    obstrace_c_open: ['Each bar is a **span**; its length is time. Spot the repeating staircase.', 'Mỗi thanh là một **span**; độ dài là thời gian. Tìm bậc thang lặp lại.'],
    obstrace_c_span: ['{name}: {dur} ms in total, {self} ms of its own (**self time**).', '{name}: tổng {dur} ms, tự nó {self} ms (**self time**).'],
    obstrace_c_fix: ['JOIN FETCH → {n} queries became 1 and the request dropped from {a} to {b} ms.', 'JOIN FETCH → {n} query còn 1, request giảm từ {a} xuống {b} ms.'],
    obstrace_c_before: ['N+1 is back → {n} separate queries, one after another: {a} ms.', 'N+1 quay lại → {n} query riêng, nối đuôi nhau: {a} ms.'],
    obstrace_c_slow: ['pricing-service slowed down → the amber bars stretch and everything above waits.', 'pricing-service chậm → thanh vàng dài ra và mọi cấp trên phải chờ.'],
    obstrace_c_err: ['pricing-service failed → the error travels up through every parent span.', 'pricing-service lỗi → lỗi lan lên qua mọi span cha.'],
    obstrace_q_slow: ['pricing-service gets slow. Which span will have the most self time?', 'pricing-service bị chậm. Span nào sẽ có self time lớn nhất?'],
    obstrace_q_slow_a: ['gateway', 'gateway'], obstrace_q_slow_b: ['OrderController', 'OrderController'], obstrace_q_slow_c: ['pricing server', 'pricing server'],
    obstrace_w_slow: ['Parents only wait; the time is spent inside pricing-service.', 'Cha chỉ chờ; thời gian tiêu ở trong pricing-service.'],
    obstrace_q_err: ['pricing-service returns 503. Which spans turn red?', 'pricing-service trả 503. Span nào chuyển đỏ?'],
    obstrace_q_err_a: ['Only pricing', 'Chỉ pricing'], obstrace_q_err_b: ['Pricing and its parents', 'Pricing và các cha'], obstrace_q_err_c: ['Every span', 'Mọi span'],
    obstrace_w_err: ['The failure propagates to callers; the database spans stay fine.', 'Lỗi lan lên bên gọi; các span database vẫn ổn.'],
    obstrace_o_slow: ['✅ Found it. Concept: self time points to the slow service.', '✅ Tìm ra rồi. Khái niệm: self time chỉ ra service chậm.'],
    obstrace_o_err: ['✅ Found the origin. Concept: errors propagate up the trace.', '✅ Tìm ra nguồn gốc. Khái niệm: lỗi lan ngược lên trace.']
  })

  const N_ITEMS = 10
  function pctl(arr, p) { const s = arr.slice().sort((a, b) => a - b); return s[Math.ceil(p * s.length) - 1] }
  function buildTrace(f) {
    const S = []
    const add = o => { o.id = S.length; S.push(o); return o }
    const D = f.slow ? 900 : 25
    add({ key: 'root', name: 'GET /orders', svc: 'gw', depth: 0, start: 0, parent: null })
    add({ key: 'ctrl', name: 'OrderController', svc: 'order', depth: 1, start: 2, parent: 0 })
    let c = 4
    const q = (key, name, dur) => { add({ key, name, svc: 'db', depth: 2, start: c, dur, parent: 1 }); c += dur }
    if (f.fix) q('join', 'SELECT … JOIN FETCH', 14)
    else { q('orders', 'SELECT orders', 8); for (let i = 0; i < N_ITEMS; i++) q('items', 'SELECT order_items', 6) }
    const cl = add({ key: 'client', name: 'GET /prices', svc: 'order', depth: 2, start: c, dur: D, parent: 1 })
    add({ key: 'server', name: 'pricing: /prices', svc: 'price', depth: 3, start: c + 1, dur: D - 2, parent: cl.id })
    c += D
    S[1].dur = c - 2 + 2
    S[0].dur = S[1].dur + 4
    S.forEach(s => {
      s.self = s.dur - S.filter(k => k.parent === s.id).reduce((a, k) => a + k.dur, 0)
      const chain = s.key === 'root' || s.key === 'ctrl' || s.key === 'client' || s.key === 'server'
      s.err = !!f.err && chain
      s.slow = !!f.slow && (s.key === 'client' || s.key === 'server')
    })
    return S
  }
  function p99(fix) {
    const out = []
    for (let i = 0; i < 100; i++) {
      const n = (i % 20 === 7) ? 40 : 3 + ((i * 7) % 9)
      out.push(Math.round(20 + (fix ? 14 + 0.4 * n : 8 + 6 * n) + 25 + ((i * 13) % 7)))
    }
    return pctl(out, .99)
  }

  VIZ['obs-trace'] = function (el) {
    const K = mkKit(el)
    // ph: 0 closed, 1 opened, 2 query tapped, 3 fixed/compare, 4 slow, 5 slow found, 6 error, 7 done
    let ph = 0, shown = 1, sel = null, F = {}
    const body = KCSS + `<style>
.ox-wf{display:flex;flex-direction:column;gap:2px}
.ox-row{display:grid;grid-template-columns:minmax(0,40%) minmax(0,1fr) 50px;gap:6px;align-items:center;width:100%;min-height:30px;text-align:left;background:var(--bg);border:1.5px solid transparent;border-radius:7px;padding:2px 5px;font:inherit;font-size:12px;color:var(--text);cursor:pointer;animation:ox-in .3s ease-out both}
.ox-row:hover{background:var(--bg2)}
.ox-row.sel{border-color:var(--accent);background:var(--accent-bg)}
.ox-row.vz-primary{border-color:var(--accent);animation:vz-pulse 1.6s ease-out infinite}
.ox-lbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.ox-track{position:relative;height:14px;background:var(--bg3);border-radius:4px}
.ox-bar{position:absolute;top:0;bottom:0;border-radius:4px;min-width:3px;transition:left .45s,width .45s,background-color .3s}
.ox-gw{background:var(--blue)}.ox-order{background:var(--purple)}.ox-db{background:var(--teal)}.ox-price{background:var(--green)}
.ox-bar.slow{background:var(--amber)}.ox-bar.err{background:var(--red)}
.ox-ms{text-align:right;font-variant-numeric:tabular-nums;font-size:11px;color:var(--muted);white-space:nowrap}
.ox-mean{margin:1px 0 5px 14px;padding:6px 10px;border-radius:8px;background:var(--text);color:var(--bg);font-size:12.5px;line-height:1.45;animation:ox-in .2s ease-out}
.ox-mean small{display:block;opacity:.75;font-size:11px}
.ox-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;margin-top:.5rem;color:var(--muted)}
.ox-legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.ox-seg{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:.5rem}
.ox-cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:.6rem}
.ox-card{border:1.5px solid var(--border2);border-radius:var(--radius);padding:.45rem .6rem;background:var(--bg2);font-size:12.5px;line-height:1.6;opacity:.65}
.ox-card.on{opacity:1;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-lt)}
.ox-card h4{margin:0 0 2px;font-size:12px}
.ox-note{grid-column:1/-1;font-size:11px;color:var(--muted)}
@media (prefers-reduced-motion:reduce){.ox-row,.ox-mean,.ox-bar{animation:none;transition:none}}
</style>
<div class="ox-chips">${chipH('obstrace_d_trace', t('obstrace_trace'))}${chipH('obstrace_d_span', t('obstrace_span'))}${chipH('obstrace_d_self', t('obstrace_selft'))}</div>
<div class="ox-segwrap"></div>
<div class="ox-wf"></div>
<div class="ox-legend"></div>
<div class="ox-cmpwrap"></div>` + footH()
    el.innerHTML = vzShell(`<span class="ox-goal">${t('obstrace_goal')}</span>`, body)

    function meaning(s) {
      if (F.slow) return s.key === 'server' ? 'obstrace_m_culprit' : (s.key === 'root' || s.key === 'ctrl' || s.key === 'client') ? 'obstrace_m_wait' : 'obstrace_m_other'
      if (F.err) return s.key === 'server' ? 'obstrace_m_origin' : s.err ? 'obstrace_m_inherit' : 'obstrace_m_other'
      return 'obstrace_m_' + s.key
    }
    function draw() {
      const S = buildTrace(F), axis = Math.max(120, S[0].dur)
      K.put('.ox-wf', S.slice(0, shown).map((s, i) => {
        const on = sel === i
        return `<button type="button" class="ox-row${on ? ' sel' : ''}" data-span="${i}" aria-pressed="${on}" style="animation-delay:${Math.min(i, 14) * 25}ms">` +
          `<span class="ox-lbl" style="padding-left:${s.depth * 9}px">${s.name}</span>` +
          `<span class="ox-track"><span class="ox-bar ox-${s.svc}${s.err ? ' err' : s.slow ? ' slow' : ''}" style="left:${(100 * s.start / axis).toFixed(2)}%;width:${(100 * s.dur / axis).toFixed(2)}%"></span></span>` +
          `<span class="ox-ms">${s.err ? '✕ ' : s.slow ? '⏱ ' : ''}${s.dur} ms</span></button>` +
          (on ? `<div class="ox-mean" role="status">${t(meaning(s), { n: N_ITEMS })}<small>${t('obstrace_self_of', { self: s.self, dur: s.dur })}</small></div>` : '')
      }).join(''))
      const sw = (cls, label) => `<span><i class="ox-${cls}"></i>${label}</span>`
      K.put('.ox-legend', shown > 1 ? sw('gw', 'gateway') + sw('order', 'order-service') + sw('db', 'database') + sw('price', 'pricing-service') +
        (F.slow ? '<span>⏱ slow</span>' : '') + (F.err ? '<span>✕ error</span>' : '') : '')
      const broken = F.slow || F.err
      K.put('.ox-segwrap', ph >= 2 && ph <= 3 ? `<div class="ox-seg">` +
        `<button type="button" class="viz-btn${!F.fix ? ' on' : ''}" data-act="before" aria-pressed="${!F.fix}">${t('obstrace_before')}</button>` +
        `<button type="button" class="viz-btn${F.fix ? ' on' : ''}" data-act="after" aria-pressed="${!!F.fix}">${t('obstrace_after')}</button></div>` : '')
      const card = (fix, title) => `<div class="ox-card${!!F.fix === fix ? ' on' : ''}"><h4>${title}</h4>${t('obstrace_queries')}: <b>${fix ? 1 : N_ITEMS + 1}</b><br>${t('obstrace_total')}: <b>${buildTrace({ fix })[0].dur} ms</b><br>${t('obstrace_p99')}: <b>${p99(fix)} ms</b></div>`
      K.put('.ox-cmpwrap', ph === 3 && !broken ? `<div class="ox-cmp">${card(false, t('obstrace_before'))}${card(true, t('obstrace_after'))}<div class="ox-note">${t('obstrace_model')}</div></div>` : '')
    }
    function refresh() {
      draw()
      const idx = [0, 1, 2, 3, 4, 5, 5, 5][ph]
      vzSteps(el, ['obstrace_s1', 'obstrace_s2', 'obstrace_s3', 'obstrace_s4', 'obstrace_s5'].map(k => t(k)), idx)
      const A = { 0: ['open', 'obstrace_a_open'], 3: ['slow', 'obstrace_a_slow'], 5: ['err', 'obstrace_a_err'] }[ph]
      K.put('.ox-acts', A && !K.pend ? `<button type="button" class="viz-btn" data-act="${A[0]}">${t(A[1])}</button>` : '')
      const N = ['obstrace_n_open', 'obstrace_n_sel', 'obstrace_n_fix', 'obstrace_n_slow', 'obstrace_n_find', 'obstrace_n_err', 'obstrace_n_origin', 'obstrace_n_done'][ph]
      K.next(K.pend ? t('ox_pick') : t(N))
      let prim = '__none__'
      if (!K.pend) {
        if (A) prim = '.ox-acts [data-act]'
        else if (ph === 1) prim = '[data-span="3"]'
        else if (ph === 2) prim = '[data-act="after"]'
      }
      vzPrimary(el, prim)
      K.score()
    }
    function reset() {
      K.pend = null; K.closeBub(); K.clear(); ph = 0; shown = 1; sel = null; F = { fix: false, slow: false, err: false }
      refresh(); vzCaption(el, t('obstrace_c_start'))
    }
    const total = () => buildTrace(F)[0].dur
    function openAll() { ph = 1; shown = buildTrace(F).length; refresh(); vzCaption(el, t('obstrace_c_open')) }
    function tap(i) {
      if (K.pend) return
      sel = i
      const S = buildTrace(F), s = S[i]
      let cap = t('obstrace_c_span', { name: s.name, dur: s.dur, self: s.self })
      if (ph === 1 && s.key === 'items') ph = 2
      else if (ph === 4 && s.key === 'server') { ph = 5; K.clear(); K.banner('ok', t('obstrace_o_slow')) }
      else if (ph === 6 && s.key === 'server') { ph = 7; K.clear(); K.banner('ok', t('obstrace_o_err')) }
      refresh(); vzCaption(el, cap)
      vzFlash(el.querySelector('.ox-mean'))
    }
    wire(el, K, tg => {
      const row = tg.closest('[data-span]')
      if (row) return tap(Number(row.getAttribute('data-span')))
      const b = tg.closest('button'); if (!b) return
      if (b.getAttribute('data-vz') === 'reset') return reset()
      if (K.pend) return
      const a = b.getAttribute('data-act')
      if (a === 'open' && ph === 0) openAll()
      else if (a === 'before' || a === 'after') {
        const fix = a === 'after'
        if (!!F.fix === fix) return
        const was = total()
        F.fix = fix; sel = null; shown = buildTrace(F).length; if (fix) ph = 3
        refresh()
        vzCaption(el, fix ? t('obstrace_c_fix', { n: N_ITEMS + 1, a: was, b: total() }) : t('obstrace_c_before', { n: N_ITEMS + 1, a: total() }))
      } else if (a === 'slow' || a === 'err') {
        // always break the fixed version, so one thing changes at a time
        F = { fix: true, slow: false, err: false }; sel = null; shown = buildTrace(F).length; K.clear()
        const slow = a === 'slow'
        K.ask({ q: t(slow ? 'obstrace_q_slow' : 'obstrace_q_err'), right: slow ? 'c' : 'b', why: t(slow ? 'obstrace_w_slow' : 'obstrace_w_err'),
          opts: ['a', 'b', 'c'].map(k => [k, t(`obstrace_q_${a}_${k}`)]),
          go: () => { F[a] = true; ph = slow ? 4 : 6; refresh(); vzCaption(el, t(slow ? 'obstrace_c_slow' : 'obstrace_c_err')) } })
        refresh()
      }
    })
    reset()
    const reveal = n => () => { shown = n; draw() }
    vzAutoplay(el, [
      { run: reveal(1), caption: t('obstrace_c_demo1') }, { run: reveal(2), caption: t('obstrace_c_demo2') },
      { run: reveal(13), caption: t('obstrace_c_demo3') }, { run: reveal(15), caption: t('obstrace_c_demo4') }
    ], { ms: 2200, reset: reset, onStop: (i, fin) => { if (fin) openAll(); else refresh() } })
  }

  // ───────────────────────────── obs-triage ─────────────────────────────
  reg({
    obstri_goal: ['An alert fires. Pick the right tool at each step.', 'Alert báo động. Chọn đúng công cụ ở từng bước.'],
    obstri_s1: ['How bad?', 'Nặng cỡ nào?'], obstri_s2: ['Where?', 'Ở đâu?'], obstri_s3: ['Why?', 'Vì sao?'], obstri_s4: ['Stop it', 'Chặn lại'], obstri_s5: ['Break the trail', 'Đứt dấu vết'],
    obstri_a_start: ['▶ Investigate the alert', '▶ Điều tra alert'],
    obstri_a_break: ['💥 Break it: a service drops the trace header', '💥 Phá thử: một service làm rơi trace header'],
    obstri_n_start: ['click **▶ Investigate the alert**.', 'bấm **▶ Điều tra alert**.'],
    obstri_n_pick: ['pick **one of the three actions** below.', 'chọn **một trong ba hành động** bên dưới.'],
    obstri_n_break: ['click **💥 Break it**.', 'bấm **💥 Phá thử**.'],
    obstri_n_done: ['Done. Tap any card to learn it, or press Reset.', 'Xong. Chạm vào thẻ bất kỳ để xem giải thích, hoặc bấm Đặt lại.'],
    obstri_alert: ['🚨 order-service: over 5% of responses are errors', '🚨 order-service: hơn 5% response bị lỗi'],
    obstri_calm: ['✅ Alert resolved: errors back to 0%', '✅ Alert đã hết: lỗi về 0%'],
    obstri_k1: ['📈 Metrics', '📈 Metrics'], obstri_k2: ['🧵 Traces', '🧵 Traces'], obstri_k3: ['📜 Logs', '📜 Logs'], obstri_k4: ['🛠 Fix', '🛠 Sửa'],
    obstri_u1: ['how bad, since when?', 'nặng cỡ nào, từ khi nào?'], obstri_u2: ['which hop fails?', 'hop nào lỗi?'], obstri_u3: ['what happened?', 'chuyện gì xảy ra?'], obstri_u4: ['stop the damage', 'chặn thiệt hại'],
    obstri_err: ['error %', '% lỗi'], obstri_deploy: ['deploy 14:01', 'deploy 14:01'], obstri_rb: ['rollback', 'rollback'],
    obstri_log1: ['order: 503 from payment', 'order: 503 từ payment'], obstri_log2: ['payment: no healthy upstream', 'payment: no healthy upstream'], obstri_log3: ['⚑ payment v2.14 deployed 14:01', '⚑ payment v2.14 deploy lúc 14:01'],
    obstri_lost: ['payment lines: not found', 'dòng log payment: không thấy'], obstri_t2: ['second trace, new id', 'trace thứ hai, id mới'],
    obstri_d1: ['**Metrics**: numbers over time. Cheap; show scope and start.', '**Metrics**: số theo thời gian. Cho biết phạm vi, thời điểm.'],
    obstri_d2: ['**Trace**: one request across services, showing the failing hop.', '**Trace**: một request qua các service, chỉ ra hop lỗi.'],
    obstri_d3: ['**Logs**: detailed messages. Filter them by trace_id.', '**Logs**: thông điệp chi tiết. Lọc theo trace_id.'],
    obstri_d4: ['**Mitigate**: undo the recent change first, root-cause later.', '**Mitigate**: hoàn tác thay đổi trước, tìm nguyên nhân sau.'],
    obstri_c_start: ['Three signals can answer three questions. Start with the alert.', 'Ba loại tín hiệu trả lời ba câu hỏi. Bắt đầu từ alert.'],
    obstri_c_demo1: ['An **alert** says users are hurting. It does not say why.', '**Alert** cho biết người dùng đang bị ảnh hưởng, chưa nói vì sao.'],
    obstri_c_demo2: ['**Metrics** measure how bad; **traces** show where.', '**Metrics** đo mức nặng; **traces** chỉ ra chỗ nào.'],
    obstri_c_demo3: ['**Logs** explain why. You decide the order to use them.', '**Logs** giải thích vì sao. Bạn quyết định thứ tự dùng.'],
    obstri_q1: ['First move?', 'Bước đầu tiên?'],
    obstri_q2: ['Only POST /orders fails, since 14:02. Next?', 'Chỉ POST /orders lỗi, từ 14:02. Tiếp theo?'],
    obstri_q3: ['The payment call returns 503. Next?', 'Lời gọi payment trả 503. Tiếp theo?'],
    obstri_q4: ['payment was deployed one minute before the errors. Next?', 'payment được deploy một phút trước khi lỗi. Tiếp theo?'],
    obstri_1a: ['Grep every pod\'s logs', 'Grep log mọi pod'], obstri_1b: ['Open the error-rate dashboard', 'Mở dashboard error rate'], obstri_1c: ['Restart all pods', 'Restart mọi pod'],
    obstri_2a: ['Add more replicas', 'Thêm replica'], obstri_2b: ['Search all logs for "Exception"', 'Tìm "Exception" trong mọi log'], obstri_2c: ['Open traces of failed requests', 'Mở trace của request lỗi'],
    obstri_3a: ['Read logs with that trace_id', 'Đọc log theo trace_id đó'], obstri_3b: ['Roll back order-service', 'Rollback order-service'], obstri_3c: ['Add aggressive retries', 'Thêm retry dồn dập'],
    obstri_4a: ['Keep digging for root cause', 'Đào tiếp tới root cause'], obstri_4b: ['Roll back payment', 'Rollback payment'], obstri_4c: ['Mute the alert', 'Tắt tiếng alert'],
    obstri_w1a: ['Without a scope, you drown in unrelated lines.', 'Chưa có phạm vi thì bạn chìm trong dòng log không liên quan.'],
    obstri_w1c: ['A restart destroys evidence before you know the problem.', 'Restart xoá bằng chứng khi chưa hiểu vấn đề.'],
    obstri_w2a: ['Traffic is normal; more replicas hit the same failure.', 'Traffic bình thường; thêm replica vẫn gặp lỗi đó.'],
    obstri_w2b: ['Log search cannot connect one request across services.', 'Tìm log không nối được một request qua nhiều service.'],
    obstri_w3b: ['order-service only shows the symptom; the failure is downstream.', 'order-service chỉ lộ triệu chứng; lỗi nằm phía dưới.'],
    obstri_w3c: ['Retries add load to a service that is already failing.', 'Retry dồn thêm tải lên service đang lỗi.'],
    obstri_w4a: ['Users are failing now. Mitigate first.', 'Người dùng đang lỗi. Mitigate trước.'],
    obstri_w4c: ['Muting hides the failure; users still get errors.', 'Tắt tiếng chỉ giấu lỗi; người dùng vẫn gặp lỗi.'],
    obstri_r1: ['✅ Dashboard → only POST /orders fails, starting 14:02.', '✅ Dashboard → chỉ POST /orders lỗi, từ 14:02.'],
    obstri_r2: ['✅ Traces → the failing **span** is the call to payment.', '✅ Trace → **span** lỗi là lời gọi tới payment.'],
    obstri_r3: ['✅ Same **trace_id** in both services\' logs → "no healthy upstream".', '✅ Cùng **trace_id** trong log hai service → "no healthy upstream".'],
    obstri_r4: ['✅ Rollback → error rate fell to 0%. Verify with the same metric.', '✅ Rollback → error rate về 0%. Verify bằng chính metric đó.'],
    obstri_no: ['❌ {why} Try another.', '❌ {why} Thử cách khác.'],
    obstri_tries: ['🧭 First-try picks {a}/4', '🧭 Đúng ngay lần đầu {a}/4'],
    obstri_o_done: ['✅ Metrics → traces → logs → fix. Concept: each signal answers one question.', '✅ Metrics → traces → logs → sửa. Khái niệm: mỗi tín hiệu trả lời một câu.'],
    obstri_q_break: ['payment ignores the incoming trace header. What do you see?', 'payment bỏ qua trace header nhận vào. Bạn sẽ thấy gì?'],
    obstri_qb_a: ['The trace splits in two', 'Trace bị tách làm đôi'], obstri_qb_b: ['Nothing changes', 'Không gì thay đổi'], obstri_qb_c: ['Metrics disappear', 'Metrics biến mất'],
    obstri_w_break: ['Without the header, payment starts a new, unrelated trace.', 'Thiếu header, payment tạo một trace mới không liên quan.'],
    obstri_c_break: ['Header dropped → payment got a new trace_id, so your search misses its logs.', 'Rơi header → payment có trace_id mới, nên tìm kiếm bỏ sót log của nó.'],
    obstri_o_break: ['⚠️ Broken trail. Concept: context propagation carries the trace_id.', '⚠️ Dấu vết bị đứt. Khái niệm: context propagation mang theo trace_id.']
  })

  const RIGHT = ['b', 'c', 'a', 'b']

  VIZ['obs-triage'] = function (el) {
    const K = mkKit(el)
    // ph: 0 intro, 1..4 decision, 5 resolved, 6 broken
    let ph = 0, wrong = [], first = 0, lit = 0
    const body = KCSS + `<style>
.ot-alert{padding:.5rem .75rem;border-radius:var(--radius);border:2px solid var(--red);background:var(--red-bg);font-weight:800;font-size:13px;transition:all .4s}
.ot-alert.calm{border-color:var(--green);background:var(--green-bg)}
.ot-flow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin-top:.7rem}
.ot-card{position:relative;border:2px solid var(--border2);border-radius:12px;background:var(--bg2);padding:.5rem;min-height:128px;cursor:help;transition:all .35s}
.ot-card+.ot-card::before{content:'→';position:absolute;left:-16px;top:50%;transform:translateY(-50%);font-weight:800;color:var(--muted)}
.ot-card h4{margin:0;font-size:13px}
.ot-card p{margin:0 0 4px;font-size:11.5px;color:var(--muted);font-weight:600;line-height:1.35}
.ot-card.cur{border-color:var(--accent);background:var(--accent-bg);box-shadow:0 0 0 3px var(--accent-lt)}
.ot-card.done{border-color:var(--green)}
.ot-card.broke{border-color:var(--red);background:var(--red-bg)}
.ot-q{font-size:30px;text-align:center;color:var(--hint);font-weight:800;line-height:2}
.ot-ev{animation:ox-in .35s ease-out}
.ot-ev svg{display:block;width:100%;max-width:180px;margin:0 auto}
.ot-line{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10.5px;line-height:1.4;padding:3px 5px;margin-top:3px;border-radius:4px;background:var(--bg3);border-left:3px solid var(--red);overflow-wrap:anywhere}
.ot-line.w{border-left-color:var(--amber)}
.ot-pick{margin-top:.8rem;padding:.65rem .8rem;border:1.5px solid var(--accent-lt);border-radius:var(--radius);background:var(--bg2)}
.ot-pick h4{margin:0 0 .5rem;font-size:13.5px}
.ot-opts{display:flex;flex-wrap:wrap;gap:8px}
.ot-opts .viz-btn{min-height:42px;font-size:13px;flex:1 1 170px}
@media (max-width:600px){.ot-flow{grid-template-columns:minmax(0,1fr);gap:20px}.ot-card{min-height:0}.ot-card+.ot-card::before{content:'↓';left:50%;top:-18px;transform:none}.ot-q{font-size:18px;line-height:1.4}.ot-opts .viz-btn{flex-basis:100%}}
</style>
<div class="ot-alert"></div>
<div class="ot-flow"></div>
<div class="ot-pickwrap"></div>` + footH()
    el.innerHTML = vzShell(`<span class="ox-goal">${t('obstri_goal')}</span>`, body)

    function chart(fixed) {
      const pts = fixed ? '4,46 50,46 62,12 112,12 124,46 176,46' : '4,46 70,46 84,12 176,12'
      const mark = (x, label, col) => `<line x1="${x}" y1="6" x2="${x}" y2="50" stroke="var(${col})" stroke-dasharray="3 2"/><text x="${x}" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(${col})">${label}</text>`
      return `<svg viewBox="0 0 180 66" role="img" aria-label="${t('obstri_err')}"><text x="4" y="9" font-size="9.5" fill="var(--muted)">${t('obstri_err')}</text>
        <line x1="4" y1="50" x2="176" y2="50" stroke="var(--border2)"/><polyline points="${pts}" fill="none" stroke="var(--red)" stroke-width="2.5"/>
        ${fixed ? mark(118, t('obstri_rb'), '--green') : mark(70, '14:02', '--muted')}</svg>`
    }
    function traceSVG(broken) {
      const bar = (x, y, w, col, label) => `<rect x="${x}" y="${y}" width="${w}" height="13" rx="3" fill="var(${col})"/><text x="${x + 4}" y="${y + 10}" font-size="9.5" font-weight="700" fill="#fff">${label}</text>`
      return `<svg viewBox="0 0 180 ${broken ? 80 : 56}" role="img" aria-label="${t('obstri_k2')}">${bar(4, 2, 172, '--red', 'gateway')}${bar(20, 20, 150, '--red', 'order')}` +
        (broken ? `<line x1="4" y1="41" x2="176" y2="41" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="4 3"/><text x="90" y="53" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--red)">✂ ${t('obstri_t2')}</text>${bar(46, 60, 110, '--amber', 'payment ✕')}`
          : bar(46, 38, 110, '--red', 'payment ✕ 503')) + `</svg>`
    }
    function evidence(i) {
      const broken = ph === 6
      if (i === 0) return chart(false)
      if (i === 1) return traceSVG(broken)
      if (i === 2) return `<div class="ot-line">${t('obstri_log1')}</div>` + (broken ? `<div class="ot-line w">${t('obstri_lost')}</div>` : `<div class="ot-line">${t('obstri_log2')}</div><div class="ot-line w">${t('obstri_log3')}</div>`)
      return chart(true)
    }
    function draw() {
      K.put('.ot-alert', t(ph >= 5 ? 'obstri_calm' : 'obstri_alert'))
      const al = el.querySelector('.ot-alert'); if (al && al.classList) al.classList.toggle('calm', ph >= 5)
      K.put('.ot-flow', [0, 1, 2, 3].map(i => {
        const done = ph > i + 1, cur = ph === i + 1 || (ph === 0 && lit === i + 1), broke = ph === 6 && (i === 1 || i === 2)
        return `<div class="ot-card${broke ? ' broke' : done ? ' done' : cur ? ' cur' : ''}" role="button" tabindex="0" data-def="obstri_d${i + 1}"><h4>${t('obstri_k' + (i + 1))}${done && !broke ? ' ✓' : ''}</h4><p>${t('obstri_u' + (i + 1))}</p>` +
          (done ? `<div class="ot-ev">${evidence(i)}</div>` : `<div class="ot-q">?</div>`) + `</div>`
      }).join(''))
      K.put('.ot-pickwrap', ph >= 1 && ph <= 4 ? `<div class="ot-pick"><h4>${t('obstri_q' + ph)}</h4><div class="ot-opts">${['a', 'b', 'c'].map(k => {
        const bad = wrong.includes(k)
        return `<button type="button" class="viz-btn${bad ? ' bad' : ''}" data-choice="${k}"${bad ? ' disabled' : ''}>${bad ? '✗ ' : ''}${t('obstri_' + ph + k)}</button>`
      }).join('')}</div></div>` : '')
    }
    function refresh() {
      draw()
      vzSteps(el, [1, 2, 3, 4, 5].map(i => t('obstri_s' + i)), [0, 0, 1, 2, 3, 4, 5][ph])
      const A = ph === 0 ? ['start', 'obstri_a_start'] : ph === 5 ? ['break', 'obstri_a_break'] : null
      K.put('.ox-acts', A && !K.pend ? `<button type="button" class="viz-btn" data-act="${A[0]}">${t(A[1])}</button>` : '')
      K.next(K.pend ? t('ox_pick') : t(ph === 0 ? 'obstri_n_start' : ph <= 4 ? 'obstri_n_pick' : ph === 5 ? 'obstri_n_break' : 'obstri_n_done'))
      vzPrimary(el, A && !K.pend ? '.ox-acts [data-act]' : '__none__')
      K.score()
    }
    function reset() {
      K.pend = null; K.closeBub(); K.clear(); ph = 0; wrong = []; first = 0; lit = 0
      refresh(); vzCaption(el, t('obstri_c_start'))
    }
    function choose(k) {
      if (ph < 1 || ph > 4 || wrong.includes(k)) return
      if (k !== RIGHT[ph - 1]) {
        wrong.push(k); refresh(); vzCaption(el, t('obstri_no', { why: t('obstri_w' + ph + k) })); return
      }
      if (!wrong.length) first++
      const step = ph
      ph++; wrong = []; K.clear(); refresh(); vzCaption(el, t('obstri_r' + step))
      const card = el.querySelector(`[data-def="obstri_d${step}"]`); vzFlash(card)
      if (ph === 5) { K.banner('ok', t('obstri_o_done')); K.banner('no', t('obstri_tries', { a: first })) }
    }
    wire(el, K, tg => {
      const c = tg.closest('[data-choice]')
      if (c) return choose(c.getAttribute('data-choice'))
      const b = tg.closest('button'); if (!b) return
      if (b.getAttribute('data-vz') === 'reset') return reset()
      if (K.pend) return
      const a = b.getAttribute('data-act')
      if (a === 'start' && ph === 0) { ph = 1; lit = 0; refresh(); vzCaption(el, t('obstri_c_demo1')) }
      else if (a === 'break' && ph === 5) {
        K.clear()
        K.ask({ q: t('obstri_q_break'), right: 'a', why: t('obstri_w_break'),
          opts: [['b', t('obstri_qb_b')], ['a', t('obstri_qb_a')], ['c', t('obstri_qb_c')]],
          go: () => { ph = 6; refresh(); vzCaption(el, t('obstri_c_break')); K.banner('no', t('obstri_o_break')) } })
        refresh()
      }
    })
    reset()
    const light = n => () => { lit = n; draw() }
    vzAutoplay(el, [
      { run: () => vzFlash(el.querySelector('.ot-alert')), caption: t('obstri_c_demo1') },
      { run: light(1), caption: t('obstri_c_demo2') },
      { run: light(3), caption: t('obstri_c_demo3') }
    ], { ms: 2400, reset: reset, onStop: () => { lit = 0; refresh() } })
  }
})()
