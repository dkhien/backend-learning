// ── Observability simulations: VIZ['obs-trace'] (trace waterfall) and VIZ['obs-triage'] (guided investigation) ──
// Ideas only (waterfall layout, "self vs children time") inspired by Jaeger / Grafana Tempo trace views; no code copied.
;(function () {
  const TID = '4bf92f3577b34da6a3ce929d0e0e4736'

  function pctl(arr, p) { const s = arr.slice().sort((a, b) => a - b); return s[Math.ceil(p * s.length) - 1] }

  const CSS = `<style>
.ot-row{display:grid;grid-template-columns:minmax(110px,38%) 1fr 64px;gap:6px;align-items:center;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:6px;padding:2px 4px;font:inherit;font-size:12px;color:var(--text);cursor:pointer}
.ot-row:hover{background:var(--bg2)}
.ot-row.sel{border-color:var(--accent);background:var(--accent-bg)}
.ot-lbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ot-svc{font-size:10px;color:var(--muted);margin-right:4px}
.ot-track{position:relative;height:14px;background:var(--bg3);border-radius:3px}
.ot-bar{position:absolute;top:1px;bottom:1px;border-radius:3px;background:var(--blue);min-width:2px}
.ot-bar.db{background:var(--teal)}.ot-bar.ext{background:var(--purple)}.ot-bar.slow{background:var(--amber)}.ot-bar.err{background:var(--red)}
.ot-ms{text-align:right;font-variant-numeric:tabular-nums;font-size:11px;color:var(--muted)}
.ot-panel{margin-top:.7rem;border:1px solid var(--border2);border-radius:var(--radius);padding:.6rem .8rem;background:var(--bg2);font-size:12.5px;line-height:1.6}
.ot-split{display:flex;height:12px;border-radius:3px;overflow:hidden;margin:.3rem 0;background:var(--bg3)}
.ot-split span{display:block;height:100%}
.ot-log{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;background:var(--bg3);border-radius:4px;padding:.3rem .5rem;margin:.2rem 0;overflow-x:auto;white-space:pre}
.ot-log.e{border-left:3px solid var(--red)}.ot-log.w{border-left:3px solid var(--amber)}
.ot-tog{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:.6rem}
.ot-kv{display:grid;grid-template-columns:auto 1fr;gap:0 .8rem;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px}
.ot-kv b{color:var(--muted);font-weight:600}
.ot-chart{margin-top:.8rem;font-size:12px}
.ot-crow{display:grid;grid-template-columns:34px 1fr 64px;gap:6px;align-items:center;margin:2px 0}
.ot-cbar{height:12px;border-radius:3px;background:var(--blue)}.ot-cbar.p99{background:var(--amber)}
.ot-q{display:block;width:100%;text-align:left;margin:4px 0;padding:.45rem .7rem;border:1.5px solid var(--border2);border-radius:var(--radius);background:var(--bg);color:var(--text);font:inherit;font-size:13px;line-height:1.5;cursor:pointer}
.ot-q:hover:not(:disabled){border-color:var(--accent)}
.ot-q.ok{border-color:var(--green);background:var(--green-bg)}
.ot-q.no{border-color:var(--red);background:var(--red-bg)}
.ot-why{font-size:12px;margin:0 0 6px 8px;padding-left:8px;border-left:3px solid var(--border2);line-height:1.55}
.ot-why.no{border-color:var(--red)}.ot-why.ok{border-color:var(--green)}
.ot-box{border:1px solid var(--border2);border-radius:var(--radius);padding:.55rem .75rem;margin:.5rem 0;background:var(--bg2);font-size:13px;line-height:1.6}
.ot-alert{border-left:4px solid var(--red);background:var(--red-bg)}
.ot-root{border-left:4px solid var(--green);background:var(--green-bg)}
.ot-find{font-size:12.5px;color:var(--muted);margin:2px 0 8px 22px}
</style>`

  // ───────────────────────────── obs-trace ─────────────────────────────
  vzI18n({
    obstrace_title: 'Trace waterfall: one request, span by span',
    obstrace_try: 'Click the repeated SELECT spans, then press "Fix N+1". Then inject a slow dependency and an error and see where the amber and red spans land.',
    obstrace_expect: 'The 10 identical queries collapse into one span and p99 drops. A slow or failing dependency shows up as the long or red span deep inside the tree, and the logs of that span carry the same trace_id.',
    obstrace_fix: 'Fix N+1 (JOIN FETCH)', obstrace_slow: 'Inject slow dependency', obstrace_err: 'Inject error',
    obstrace_total: 'Trace total', obstrace_dbn: 'DB spans', obstrace_dbt: 'DB time',
    obstrace_pick: 'Click a span to see its self time, attributes and logs.',
    obstrace_start: 'start', obstrace_dur: 'duration', obstrace_self: 'self time', obstrace_kids: 'time in children',
    obstrace_attrs: 'Attributes', obstrace_logs: 'Log lines with this trace_id and span_id',
    obstrace_chart: 'Latency over 100 simulated requests (order size varies, a few orders are large)',
    obstrace_chartnote: 'Illustrative numbers from a deterministic model, not real measurements.',
    obstrace_repeat: 'repeated query', obstrace_slowmark: 'slow',
    obstrace_c0: 'Root span: the whole request took <b>{ms} ms</b> as seen by the gateway. Every other span is inside it. The root tells you <i>that</i> it is slow, not <i>where</i>.',
    obstrace_c1: 'The controller span lasts {dur} ms but its <b>self time is only {self} ms</b>. The rest is spent in children (queries and the HTTP call), so the problem is below this span, not in the controller code.',
    obstrace_c2n: 'Look at the SELECT rows: <b>{n} identical queries back to back</b>, {ms} ms in total. Each one is fast, there are just too many. This staircase of identical spans is the signature of an N+1.',
    obstrace_c2f: 'With JOIN FETCH there is a single query span of {ms} ms instead of {n} spans. Same data, one round trip.',
    obstrace_c3: 'The call to pricing-service: client span {dur} ms, server span {sdur} ms. When the server span is almost as long as the client span, the time is spent inside the dependency, not on the network.',
    obstrace_c4: 'Now toggle the buttons: fix N+1, inject a slow dependency or an error, and compare the waterfall and the p99 bar after each change.',
    obstrace_cfix: 'N+1 fixed: the staircase is gone, the trace is {ms} ms and p99 over the sample dropped to {p99} ms.',
    obstrace_cbreak: 'N+1 is back: {n} separate queries again. Trace {ms} ms, p99 {p99} ms.',
    obstrace_cslow: 'Slow dependency injected: the amber pricing-service span is now {dur} ms and holds almost the whole trace. Fixing N+1 would barely help here. Find the longest <i>self time</i> span.',
    obstrace_cerr: 'Error injected: the red spans form a chain from the failing pricing-service span up to the gateway (HTTP 500). The deepest red span is the origin, its parents only inherit the error.',
    obstrace_cclear: 'Fault removed. Trace {ms} ms, p99 {p99} ms.',
    obstrace_creset: 'Reset to the baseline: N+1 present, no injected fault.',
  }, {
    obstrace_title: 'Trace waterfall: một request, từng span',
    obstrace_try: 'Bấm vào các span SELECT lặp lại, rồi bấm "Fix N+1". Sau đó inject dependency chậm và lỗi, xem span màu vàng và đỏ rơi vào đâu.',
    obstrace_expect: '10 query giống nhau gộp thành một span và p99 giảm. Dependency chậm hay lỗi hiện ra là span dài hoặc đỏ nằm sâu trong cây, và log của span đó mang cùng trace_id.',
    obstrace_fix: 'Fix N+1 (JOIN FETCH)', obstrace_slow: 'Inject dependency chậm', obstrace_err: 'Inject lỗi',
    obstrace_total: 'Tổng trace', obstrace_dbn: 'Số span DB', obstrace_dbt: 'Thời gian DB',
    obstrace_pick: 'Bấm vào một span để xem self time, attribute và log của nó.',
    obstrace_start: 'bắt đầu', obstrace_dur: 'thời lượng', obstrace_self: 'self time', obstrace_kids: 'thời gian ở span con',
    obstrace_attrs: 'Attribute', obstrace_logs: 'Dòng log có trace_id và span_id này',
    obstrace_chart: 'Latency trên 100 request mô phỏng (kích thước đơn hàng khác nhau, vài đơn rất lớn)',
    obstrace_chartnote: 'Số liệu minh họa từ mô hình cố định, không phải đo thật.',
    obstrace_repeat: 'query lặp lại', obstrace_slowmark: 'chậm',
    obstrace_c0: 'Root span: cả request mất <b>{ms} ms</b> theo góc nhìn của gateway. Mọi span khác nằm bên trong nó. Root cho bạn biết <i>có</i> chậm, chưa cho biết chậm <i>ở đâu</i>.',
    obstrace_c1: 'Span controller kéo dài {dur} ms nhưng <b>self time chỉ {self} ms</b>. Phần còn lại nằm ở các span con (query và HTTP call), nên vấn đề nằm bên dưới span này chứ không phải code controller.',
    obstrace_c2n: 'Nhìn các dòng SELECT: <b>{n} query giống hệt nhau nối đuôi</b>, tổng {ms} ms. Từng cái đều nhanh, chỉ là quá nhiều. Hình bậc thang các span giống nhau này chính là dấu hiệu của N+1.',
    obstrace_c2f: 'Với JOIN FETCH chỉ còn một span query {ms} ms thay vì {n} span. Cùng dữ liệu, một round trip.',
    obstrace_c3: 'Lời gọi tới pricing-service: client span {dur} ms, server span {sdur} ms. Khi server span gần bằng client span, thời gian nằm trong dependency chứ không phải trên network.',
    obstrace_c4: 'Giờ thử các nút: fix N+1, inject dependency chậm hoặc lỗi, và so sánh waterfall cùng thanh p99 sau mỗi thay đổi.',
    obstrace_cfix: 'Đã fix N+1: bậc thang biến mất, trace còn {ms} ms và p99 của mẫu giảm xuống {p99} ms.',
    obstrace_cbreak: 'N+1 quay lại: lại {n} query riêng lẻ. Trace {ms} ms, p99 {p99} ms.',
    obstrace_cslow: 'Đã inject dependency chậm: span pricing-service màu vàng giờ dài {dur} ms và chiếm gần hết trace. Fix N+1 gần như không giúp gì ở đây. Hãy tìm span có <i>self time</i> lớn nhất.',
    obstrace_cerr: 'Đã inject lỗi: các span đỏ tạo thành chuỗi từ span pricing-service bị lỗi lên tới gateway (HTTP 500). Span đỏ sâu nhất là nguồn gốc, các span cha chỉ kế thừa lỗi.',
    obstrace_cclear: 'Đã gỡ lỗi. Trace {ms} ms, p99 {p99} ms.',
    obstrace_creset: 'Đã đặt lại trạng thái ban đầu: có N+1, không inject lỗi.',
  })

  const N_ITEMS = 10

  function buildTrace(f) {
    const S = []
    const add = o => { o.id = S.length; o.kids = []; S.push(o); if (o.parent != null) S[o.parent].kids.push(o.id); return o }
    const D = f.slow ? 900 : (f.err ? 30 : 25)
    add({ name: 'GET /orders', svc: 'gateway', depth: 0, start: 0, kind: 'srv', parent: null })
    add({ name: 'OrderController.list', svc: 'order-service', depth: 1, start: 3, kind: 'srv', parent: 0 })
    let c = 7
    const q = (name, dur, stmt, rep, i) => { add({ name, svc: 'order-service', depth: 2, start: c, dur, kind: 'db', parent: 1, rep, stmt, idx: i }); c += dur }
    if (f.fix) {
      q('SELECT orders JOIN FETCH items', 14, 'select o1_0.*,i1_0.* from orders o1_0 left join order_items i1_0 on i1_0.order_id=o1_0.id where o1_0.user_id=?', false, 0)
    } else {
      q('SELECT orders', 8, 'select o1_0.* from orders o1_0 where o1_0.user_id=?', false, 0)
      for (let i = 0; i < N_ITEMS; i++) q('SELECT order_items', 6, 'select i1_0.* from order_items i1_0 where i1_0.order_id=?', true, i)
    }
    const cl = add({ name: 'HTTP GET /prices', svc: 'order-service', depth: 2, start: c, dur: D, kind: 'ext', parent: 1 })
    add({ name: 'GET /prices', svc: 'pricing-service', depth: 3, start: c + 2, dur: D - 4, kind: 'srv', parent: cl.id, ext: true })
    c += D
    S[1].dur = c
    S[0].dur = 3 + S[1].dur + 2
    S.forEach(s => {
      s.err = !!f.err && (s.ext || s.id <= 1 || s.name === 'HTTP GET /prices')
      s.slow = !!f.slow && (s.ext || s.name === 'HTTP GET /prices')
      const ch = s.kids.reduce((a, k) => a + S[k].dur, 0)
      s.kidsMs = ch; s.self = s.dur - ch
      s.sid = '00f067aa0ba9' + s.id.toString(16).padStart(4, '0')
    })
    return S
  }

  function spanAttrs(s, f) {
    const a = []
    if (s.kind === 'db') { a.push(['db.system', 'postgresql'], ['db.statement', s.stmt]); if (s.rep) a.push(['db.param.order_id', String(1001 + s.idx)]) }
    else if (s.name === 'GET /orders') a.push(['http.method', 'GET'], ['http.route', '/orders'], ['http.status_code', f.err ? '500' : '200'])
    else if (s.name === 'OrderController.list') a.push(['code.function', 'OrderController.list'], ['enduser.id', '42'])
    else if (s.kind === 'ext') a.push(['http.method', 'GET'], ['http.url', 'http://pricing-service/prices'], ['http.status_code', f.err ? '503' : '200'], ['peer.service', 'pricing-service'])
    else a.push(['http.route', '/prices'], ['http.status_code', f.err ? '503' : '200'])
    a.push(['trace_id', TID.slice(0, 8) + '…'])
    return a
  }

  function spanLogs(s, f) {
    const L = (lvl, svc, msg) => ({ lvl, txt: `${lvl.padEnd(5)} [${svc}] [${TID}-${s.sid}] ${msg}` })
    if (s.name === 'GET /orders') return [L(f.err ? 'ERROR' : 'INFO', 'gateway', `GET /orders status=${f.err ? 500 : 200} duration=${s.dur}ms`)]
    if (s.name === 'OrderController.list') {
      const r = [L('INFO', 'order-service', 'listOrders userId=42')]
      if (f.slow) r.push(L('WARN', 'order-service', 'request exceeded 500ms budget'))
      if (f.err) r.push(L('ERROR', 'order-service', 'PricingUnavailableException: pricing-service returned 503'))
      return r
    }
    if (s.kind === 'db') return [L('DEBUG', 'order-service', `${s.stmt}  (${s.dur} ms)`)]
    if (s.kind === 'ext') {
      if (f.err) return [L('ERROR', 'order-service', 'GET /prices -> 503 Service Unavailable')]
      if (f.slow) return [L('WARN', 'order-service', `GET /prices took ${s.dur} ms (slow threshold 500 ms)`)]
      return [L('INFO', 'order-service', `GET /prices -> 200 in ${s.dur} ms`)]
    }
    if (f.err) return [L('ERROR', 'pricing-service', 'price lookup failed: cache backend unavailable')]
    if (f.slow) return [L('WARN', 'pricing-service', `price recompute took ${s.dur - 4} ms`)]
    return [L('INFO', 'pricing-service', 'served 12 prices')]
  }

  function samples(f) {
    const out = []
    for (let i = 0; i < 100; i++) {
      const n = (i % 20 === 7) ? 40 : 3 + ((i * 7) % 9)
      const ext = f.slow ? 900 : (f.err ? 30 : 25)
      const db = f.fix ? 14 + 0.4 * n : 8 + 6 * n
      out.push(Math.round(20 + db + ext + ((i * 13) % 7)))
    }
    return out
  }

  VIZ['obs-trace'] = function (el) {
    const F = { fix: false, slow: false, err: false }
    let sel = null, stepI = -1
    el.innerHTML = vzShell(t('obstrace_title'), CSS + `<div class="ot-body"></div>` + vzControls({ step: true }), t('obstrace_try'), t('obstrace_expect'))
    const body = el.querySelector('.ot-body')

    function stats() { const s = samples(F); return { p50: pctl(s, .5), p99: pctl(s, .99) } }

    function caption(note) {
      const S = buildTrace(F), st = stats(), ms = S[0].dur
      if (note === 'step') {
        const ext = S.find(s => s.kind === 'ext'), srv = S.find(s => s.ext)
        if (stepI === 0) return t('obstrace_c0', { ms })
        if (stepI === 1) return t('obstrace_c1', { dur: S[1].dur, self: S[1].self })
        if (stepI === 2) return F.fix ? t('obstrace_c2f', { ms: S[2].dur, n: N_ITEMS }) : t('obstrace_c2n', { n: N_ITEMS, ms: N_ITEMS * 6 })
        if (stepI === 3) return t('obstrace_c3', { dur: ext.dur, sdur: srv.dur })
        return t('obstrace_c4')
      }
      if (note === 'fix') return F.fix ? t('obstrace_cfix', { ms, p99: st.p99 }) : t('obstrace_cbreak', { ms, p99: st.p99, n: N_ITEMS })
      if (note === 'slow') return F.slow ? t('obstrace_cslow', { dur: S.find(s => s.kind === 'ext').dur }) : t('obstrace_cclear', { ms, p99: st.p99 })
      if (note === 'err') return F.err ? t('obstrace_cerr') : t('obstrace_cclear', { ms, p99: st.p99 })
      return t('obstrace_creset')
    }

    function draw() {
      const S = buildTrace(F), total = S[0].dur, axis = Math.max(120, Math.ceil(total / 10) * 10)
      const dbs = S.filter(s => s.kind === 'db'), dbt = dbs.reduce((a, s) => a + s.dur, 0)
      const st = stats()
      const tog = (k, lab) => `<button class="viz-btn${F[k] ? ' on' : ''}" data-act="tog" data-k="${k}" aria-pressed="${F[k]}">${t(lab)}</button>`
      let h = `<div class="ot-tog">${tog('fix', 'obstrace_fix')}${tog('slow', 'obstrace_slow')}${tog('err', 'obstrace_err')}</div>`
      h += `<div style="font-size:12px;color:var(--muted);margin-bottom:.4rem">${t('obstrace_total')}: <b style="color:var(--text)">${total} ms</b> · ${t('obstrace_dbn')}: <b style="color:var(--text)">${dbs.length}</b> · ${t('obstrace_dbt')}: <b style="color:var(--text)">${dbt} ms</b> (${Math.round(100 * dbt / total)}%) · 0 → ${axis} ms</div>`
      S.forEach(s => {
        const cls = s.err ? 'err' : s.slow ? 'slow' : s.kind === 'db' ? 'db' : s.kind === 'ext' ? 'ext' : ''
        const mark = (s.err ? ' ✕' : '') + (s.slow ? ' ⏱' : '')
        h += `<button class="ot-row${sel === s.id ? ' sel' : ''}" data-act="span" data-i="${s.id}" aria-pressed="${sel === s.id}" aria-label="${vzEsc(s.svc + ' ' + s.name + ' ' + s.dur + ' ms')}">
          <span class="ot-lbl" style="padding-left:${s.depth * 12}px"><span class="ot-svc">${vzEsc(s.svc)}</span>${s.rep ? '↻ ' : ''}${vzEsc(s.name)}</span>
          <span class="ot-track"><span class="ot-bar ${cls}" style="left:${(100 * s.start / axis).toFixed(2)}%;width:${Math.max(0.8, 100 * s.dur / axis).toFixed(2)}%"></span></span>
          <span class="ot-ms">${s.dur} ms${mark}</span></button>`
      })
      h += `<div style="font-size:11px;color:var(--muted);margin-top:.3rem">↻ ${t('obstrace_repeat')} · ✕ error · ⏱ ${t('obstrace_slowmark')}</div>`
      if (sel === null) h += `<div class="ot-panel">${t('obstrace_pick')}</div>`
      else {
        const s = S[sel], pc = v => (100 * v / Math.max(1, s.dur)).toFixed(1)
        h += `<div class="ot-panel"><div><b>${vzEsc(s.name)}</b> <span class="vz-chip">${vzEsc(s.svc)}</span></div>
          <div>${t('obstrace_start')} ${s.start} ms · ${t('obstrace_dur')} ${s.dur} ms · <b>${t('obstrace_self')} ${s.self} ms</b> · ${t('obstrace_kids')} ${s.kidsMs} ms</div>
          <div class="ot-split" role="img" aria-label="${t('obstrace_self')} ${s.self} ms / ${t('obstrace_kids')} ${s.kidsMs} ms"><span style="width:${pc(s.self)}%;background:var(--blue)"></span><span style="width:${pc(s.kidsMs)}%;background:var(--purple)"></span></div>
          <div style="margin-top:.4rem"><b>${t('obstrace_attrs')}</b></div><div class="ot-kv">${spanAttrs(s, F).map(([k, v]) => `<b>${vzEsc(k)}</b><span>${vzEsc(v)}</span>`).join('')}</div>
          <div style="margin-top:.4rem"><b>${t('obstrace_logs')}</b></div>${spanLogs(s, F).map(l => `<div class="ot-log ${l.lvl === 'ERROR' ? 'e' : l.lvl === 'WARN' ? 'w' : ''}">${vzEsc(l.txt)}</div>`).join('')}</div>`
      }
      const bar = (lab, v, cls) => `<div class="ot-crow"><span>${lab}</span><span><div class="ot-cbar ${cls}" style="width:${Math.min(100, 100 * v / 1200).toFixed(1)}%"></div></span><span class="ot-ms">${v} ms</span></div>`
      h += `<div class="ot-chart"><b>${t('obstrace_chart')}</b>${bar('p50', st.p50, '')}${bar('p99', st.p99, 'p99')}<div style="color:var(--muted);font-size:11px">${t('obstrace_chartnote')}</div></div>`
      body.innerHTML = h
    }

    function stepSelect() {
      const S = buildTrace(F)
      sel = [0, 1, F.fix ? 2 : 3, S.find(s => s.ext).id][stepI] ?? null
    }

    el.onclick = e => {
      const b = e.target && e.target.closest ? e.target.closest('[data-act],[data-vz]') : null
      if (!b) return
      if (b.dataset.act === 'span') { sel = Number(b.dataset.i); draw(); vzCaption(el, t('obstrace_pick')); return }
      if (b.dataset.act === 'tog') {
        const k = b.dataset.k; F[k] = !F[k]
        sel = null; draw(); vzCaption(el, caption(k)); return
      }
      if (b.dataset.vz === 'step') { stepI = Math.min(stepI + 1, 4); stepSelect(); draw(); vzCaption(el, caption('step')); return }
      if (b.dataset.vz === 'reset') { F.fix = F.slow = F.err = false; sel = null; stepI = -1; draw(); vzCaption(el, caption('reset')) }
    }
    draw()
    vzCaption(el, t('obstrace_pick'))
  }

  // ───────────────────────────── obs-triage ─────────────────────────────
  const L = (en, vi) => ({ en, vi })
  const SC = {
    err: {
      name: L('Error spike', 'Error tăng vọt'),
      alert: L('ALERT HighErrorRate: more than 5% of responses from order-service are 5xx for 5 minutes. (A symptom alert: users are affected.)',
        'ALERT HighErrorRate: hơn 5% response của order-service là 5xx trong 5 phút. (Alert theo triệu chứng: người dùng đã bị ảnh hưởng.)'),
      stages: [
        { find: L('Dashboard shows errors on POST /orders only, starting at 14:02. Traffic is normal, CPU and pool saturation are flat.',
            'Dashboard cho thấy lỗi chỉ ở POST /orders, bắt đầu lúc 14:02. Traffic bình thường, CPU và saturation của pool phẳng.'),
          opts: [
            { ok: 0, txt: L('Open the RED dashboard for order-service (rate, errors, duration) to see the scope and start time', 'Mở dashboard RED của order-service (rate, errors, duration) để xem phạm vi và thời điểm bắt đầu'),
              why: L('Right: metrics answer "is something wrong and how bad". You get scope (which endpoint, since when) in seconds, before reading a single log.', 'Đúng: metric trả lời "có gì sai không và nặng cỡ nào". Bạn có phạm vi (endpoint nào, từ khi nào) trong vài giây, chưa cần đọc dòng log nào.') },
            { txt: L('Grep the logs of every pod for "Exception"', 'Grep log của mọi pod tìm "Exception"'),
              why: L('Logs answer "why", not "where" or "how bad". Without a scope you drown in unrelated exceptions and cannot tell a noisy pod from a systemic fault.', 'Log trả lời "tại sao", không phải "ở đâu" hay "nặng cỡ nào". Chưa có phạm vi thì bạn chìm trong exception không liên quan, không phân biệt được một pod ồn với lỗi toàn hệ thống.') },
            { txt: L('Restart all order-service pods', 'Restart toàn bộ pod order-service'),
              why: L('A restart destroys evidence and may hide a bad dependency or release. Mitigate only after you know what you are mitigating.', 'Restart làm mất bằng chứng và có thể che một dependency hay bản release lỗi. Chỉ mitigate khi đã biết mình đang xử lý cái gì.') },
            { txt: L('Check the JVM heap and GC first', 'Kiểm tra JVM heap và GC trước'),
              why: L('That is jumping to a cause. Errors with flat saturation rarely start with the heap, and you have not even seen which endpoint fails.', 'Đó là nhảy thẳng tới nguyên nhân. Lỗi mà saturation phẳng hiếm khi bắt đầu từ heap, và bạn còn chưa biết endpoint nào lỗi.') },
          ] },
        { find: L('Traces filtered by status=error show the same shape: the failing span is "HTTP POST /charge" to payment-service, 503 after about 30 ms. order-service spans only inherit the error.',
            'Trace lọc theo status=error đều có cùng hình dạng: span lỗi là "HTTP POST /charge" tới payment-service, trả 503 sau khoảng 30 ms. Các span của order-service chỉ kế thừa lỗi.'),
          opts: [
            { txt: L('Scale up order-service replicas', 'Tăng số replica order-service'),
              why: L('Errors are not load related (traffic normal, saturation flat). More replicas just send more requests into the same failure.', 'Lỗi không do tải (traffic bình thường, saturation phẳng). Thêm replica chỉ đẩy thêm request vào cùng một lỗi.') },
            { txt: L('Raise the alert threshold to 10%', 'Nâng ngưỡng alert lên 10%'),
              why: L('That silences the symptom while users still fail. Tune alerts for noise, never to hide a real incident.', 'Cách này chỉ tắt triệu chứng trong khi người dùng vẫn lỗi. Chỉnh alert để bớt nhiễu, không bao giờ để che một sự cố thật.') },
            { ok: 1, txt: L('Open traces filtered by service=order-service, status=error, since 14:00 (link from the dashboard via exemplars)', 'Mở trace lọc service=order-service, status=error, từ 14:00 (nhảy từ dashboard qua exemplar)'),
              why: L('Right: traces answer "where". The waterfall shows which hop fails, which logs alone would not tell you across services.', 'Đúng: trace trả lời "ở đâu". Waterfall cho thấy hop nào lỗi, điều mà riêng log không cho bạn thấy được qua nhiều service.') },
            { txt: L('Search all logs for "Exception" in the last hour', 'Tìm "Exception" trong toàn bộ log một giờ qua'),
              why: L('Without a trace id you cannot connect log lines of one request across services; you will find many unrelated errors.', 'Không có trace id thì không nối được các dòng log của cùng một request qua nhiều service; bạn sẽ gặp nhiều lỗi không liên quan.') },
          ] },
        { find: L('Loki shows for a failing trace_id: "PaymentClient: 503 from payment-service: no healthy upstream". The same message appears in payment-service logs for the same trace. The deploy annotation on the dashboard shows payment-service v2.14 rolled out at 14:01, one minute before the first error.',
            'Loki cho một trace_id lỗi: "PaymentClient: 503 from payment-service: no healthy upstream". Cùng thông điệp xuất hiện trong log payment-service của đúng trace đó. Deploy annotation trên dashboard cho thấy payment-service v2.14 được rollout lúc 14:01, một phút trước lỗi đầu tiên.'),
          opts: [
            { txt: L('Roll back order-service, it is the service that alerted', 'Rollback order-service vì đó là service phát alert'),
              why: L('The trace shows the fault originates one hop down. The alerting service is where the symptom is visible, not necessarily the cause.', 'Trace cho thấy lỗi bắt nguồn từ một hop phía dưới. Service phát alert chỉ là nơi thấy triệu chứng, chưa chắc là nguyên nhân.') },
            { txt: L('Add aggressive retries to the payment client right now', 'Thêm retry mạnh tay cho payment client ngay'),
              why: L('Retrying against a dependency that returns 503 multiplies its load and can turn an outage into a retry storm. Retries need backoff, budgets and a circuit breaker.', 'Retry vào dependency đang trả 503 nhân tải của nó lên và có thể biến sự cố thành retry storm. Retry cần backoff, giới hạn và circuit breaker.') },
            { txt: L('Read the payment-service source code to guess what broke', 'Đọc source payment-service để đoán cái gì hỏng'),
              why: L('Slow and unfocused: you have not yet asked what changed. Correlate with events first.', 'Chậm và thiếu trọng tâm: bạn chưa hỏi cái gì đã thay đổi. Hãy đối chiếu với các sự kiện trước.') },
            { ok: 3, txt: L('Open the logs of one failing trace by trace_id (Loki: {app="order-service"} |= "<trace_id>") and read the error message', 'Mở log của một trace lỗi theo trace_id (Loki: {app="order-service"} |= "<trace_id>") và đọc thông điệp lỗi'),
              why: L('Right: logs answer "why". Filtering by trace_id gives only the lines of this request, across services.', 'Đúng: log trả lời "tại sao". Lọc theo trace_id chỉ cho đúng các dòng của request này, xuyên qua các service.') },
          ] },
        { find: L('After the rollback to v2.13 the error rate of /charge returns to 0% within two minutes and the alert resolves. The evidence of v2.14 (its readiness probes failed from 14:02) is kept for the post-mortem.',
            'Sau khi rollback về v2.13, error rate của /charge về 0% trong vòng hai phút và alert tự resolve. Bằng chứng về v2.14 (readiness probe fail từ 14:02) được giữ lại cho post-mortem.'),
          opts: [
            { txt: L('Keep investigating until the exact root cause is known before touching anything', 'Tiếp tục điều tra tới khi biết chính xác root cause rồi mới đụng vào gì đó'),
              why: L('Users are failing now. When a recent change correlates with the symptom, mitigate first (rollback), then root-cause with the evidence you kept.', 'Người dùng đang lỗi ngay lúc này. Khi một thay đổi gần đây trùng khớp với triệu chứng, mitigate trước (rollback), rồi mới tìm root cause từ bằng chứng đã giữ lại.') },
            { txt: L('Restart order-service', 'Restart order-service'),
              why: L('order-service is healthy; restarting it does not change payment-service responses.', 'order-service vẫn khỏe; restart nó không đổi được response của payment-service.') },
            { ok: 2, txt: L('Roll back payment-service to v2.13, confirm the error rate recovers, then investigate v2.14 offline', 'Rollback payment-service về v2.13, xác nhận error rate hồi phục, rồi điều tra v2.14 sau'),
              why: L('Right: the deploy annotation correlates with the first error. Rollback is the fastest safe mitigation, and the metric confirms it worked.', 'Đúng: deploy annotation trùng với lỗi đầu tiên. Rollback là cách mitigate an toàn nhanh nhất, và metric xác nhận nó hiệu quả.') },
            { txt: L('Mute the alert for 24 hours', 'Tắt tiếng alert 24 giờ'),
              why: L('Muting removes visibility, not the failure.', 'Tắt tiếng chỉ bỏ đi khả năng nhìn thấy, không bỏ được lỗi.') },
          ] },
      ],
      root: L('Root cause: payment-service v2.14 failed its readiness checks after the 14:01 deploy and returned 503 on /charge. Metrics gave scope and time, traces located the failing hop, logs by trace_id gave the message, the deploy annotation gave the change. Mitigation: rollback.',
        'Root cause: payment-service v2.14 fail readiness check sau lần deploy 14:01 và trả 503 ở /charge. Metric cho phạm vi và thời điểm, trace định vị hop lỗi, log theo trace_id cho thông điệp, deploy annotation cho thay đổi. Mitigation: rollback.'),
    },
    slow: {
      name: L('Slow endpoint', 'Endpoint chậm'),
      alert: L('ALERT OrdersLatencySLO: p99 of GET /orders above 800 ms for 10 minutes (fast burn of the latency error budget).',
        'ALERT OrdersLatencySLO: p99 của GET /orders trên 800 ms trong 10 phút (error budget của latency đang cháy nhanh).'),
      stages: [
        { find: L('p99 by uri: only GET /orders is high (about 1.4 s), every other endpoint is normal. Average latency on the same panel looks fine. CPU is normal.',
            'p99 theo uri: chỉ GET /orders cao (khoảng 1,4 s), các endpoint khác bình thường. Latency trung bình trên cùng panel trông ổn. CPU bình thường.'),
          opts: [
            { txt: L('Look at the average latency panel; it looks fine, so ignore the alert', 'Nhìn panel latency trung bình; nó ổn nên bỏ qua alert'),
              why: L('The mean hides the tail: a few percent of slow requests barely move it but they are real users. This is why SLOs use percentiles.', 'Trung bình che mất đuôi: vài phần trăm request chậm hầu như không làm nó nhúc nhích nhưng đó là người dùng thật. Vì vậy SLO dùng percentile.') },
            { txt: L('Add more pods', 'Thêm pod'),
              why: L('You do not know it is a capacity problem; CPU is normal and only one endpoint is slow. Scaling out an N+1 or a slow dependency scales the cost too.', 'Bạn chưa biết đây là vấn đề công suất; CPU bình thường và chỉ một endpoint chậm. Scale một N+1 hay dependency chậm cũng scale luôn chi phí.') },
            { ok: 2, txt: L('Break p99 down by uri: histogram_quantile(0.99, sum by (le, uri) (rate(http_server_requests_seconds_bucket[5m])))', 'Tách p99 theo uri: histogram_quantile(0.99, sum by (le, uri) (rate(http_server_requests_seconds_bucket[5m])))'),
              why: L('Right: aggregate histogram buckets (never average percentiles) to find which endpoint owns the tail.', 'Đúng: cộng gộp các bucket của histogram (đừng bao giờ lấy trung bình các percentile) để biết endpoint nào sở hữu cái đuôi.') },
            { txt: L('Enable DEBUG logging on all services', 'Bật DEBUG log trên mọi service'),
              why: L('Costly, noisy, and it does not tell you where the time goes.', 'Tốn kém, nhiễu, và không cho biết thời gian đi đâu.') },
          ] },
        { find: L('A slow trace (duration above 800 ms, service=order-service) shows a waterfall: the controller span has a tiny self time, then a long run of back-to-back spans named "SELECT order_items": about 200 on slow requests, 3 to 5 on fast ones, each around 6 ms with a different order_id.',
            'Một trace chậm (duration trên 800 ms, service=order-service) cho thấy waterfall: span controller có self time rất nhỏ, theo sau là một chuỗi dài các span "SELECT order_items" nối đuôi nhau: khoảng 200 span ở request chậm, 3 đến 5 ở request nhanh, mỗi cái khoảng 6 ms với order_id khác nhau.'),
          opts: [
            { ok: 0, txt: L('Open a slow trace (Tempo: service=order-service, duration > 800ms) and read the waterfall', 'Mở một trace chậm (Tempo: service=order-service, duration > 800ms) và đọc waterfall'),
              why: L('Right: the waterfall shows where the time goes, split into self time and child time.', 'Đúng: waterfall cho thấy thời gian đi đâu, tách thành self time và thời gian ở span con.') },
            { txt: L('Take a heap dump', 'Lấy heap dump'),
              why: L('Nothing suggests memory trouble; a dump is heavy and answers a different question.', 'Không có dấu hiệu gì về bộ nhớ; heap dump nặng và trả lời một câu hỏi khác.') },
            { txt: L('Tune GC flags', 'Chỉnh cờ GC'),
              why: L('Guessing at a cause. Check GC pause metrics later as a saturation signal, but start from where the time goes.', 'Đoán nguyên nhân. Có thể xem metric GC pause sau như một tín hiệu saturation, nhưng hãy bắt đầu từ chỗ thời gian đi đâu.') },
            { txt: L('Search logs for lines containing "slow"', 'Tìm trong log các dòng chứa "slow"'),
              why: L('Most code does not log its own slowness; you would find nothing or something unrelated.', 'Phần lớn code không tự log việc nó chậm; bạn sẽ không thấy gì hoặc thấy thứ không liên quan.') },
          ] },
        { find: L('The pattern fits: the slow requests are the ones with many rows, and the time per query is normal. Total time is about N times the per-query latency.',
            'Mẫu hình khớp: các request chậm là những request có nhiều dòng, còn thời gian mỗi query vẫn bình thường. Tổng thời gian xấp xỉ N nhân latency mỗi query.'),
          opts: [
            { txt: L('The database is slow: add an index on order_items', 'Database chậm: thêm index cho order_items'),
              why: L('Each query is already fast (about 6 ms). The cost is the number of round trips. An index cannot reduce N.', 'Mỗi query đã nhanh (khoảng 6 ms). Chi phí nằm ở số round trip. Index không giảm được N.') },
            { txt: L('Network latency to the database is high', 'Network tới database đang chậm'),
              why: L('Other endpoints use the same network and are fine; the span count differs per request, which points to the code path.', 'Các endpoint khác dùng cùng network và vẫn ổn; số span khác nhau theo request, chỉ về đường đi của code.') },
            { txt: L('The Hikari pool is too small, raise maximumPoolSize', 'Pool Hikari quá nhỏ, tăng maximumPoolSize'),
              why: L('The spans are sequential on one connection; there is no gap before them. A bigger pool does not shorten a sequential chain and adds load on Postgres.', 'Các span chạy tuần tự trên một connection; không có khoảng trống chờ trước chúng. Pool lớn hơn không rút ngắn một chuỗi tuần tự mà còn thêm tải cho Postgres.') },
            { ok: 3, txt: L('N+1: one query for the orders, then one per row. Total time grows with N times the per-query latency', 'N+1: một query lấy orders, rồi mỗi dòng một query. Tổng thời gian tăng theo N nhân latency mỗi query'),
              why: L('Right. Long tail comes from big orders (large N), which is why p99 is bad while the mean looks fine.', 'Đúng. Cái đuôi dài đến từ các đơn lớn (N lớn), vì vậy p99 xấu trong khi trung bình trông ổn.') },
          ] },
        { find: L('pg_stat_statements: the order_items statement has a huge calls count and a mean_exec_time of about 0.2 ms (the 6 ms span also includes the round trip and driver time). Total time is dominated by call count, not by slow executions. You decide to fix it with JOIN FETCH (or a batch fetch) and deploy.',
            'pg_stat_statements: câu lệnh trên order_items có số calls rất lớn và mean_exec_time khoảng 0,2 ms (span 6 ms còn gồm round trip và thời gian của driver). Tổng thời gian bị chi phối bởi số lần gọi, không phải do thực thi chậm. Bạn quyết định sửa bằng JOIN FETCH (hoặc batch fetch) và deploy.'),
          opts: [
            { txt: L('EXPLAIN ANALYZE that query and tune the plan', 'EXPLAIN ANALYZE query đó và tune plan'),
              why: L('A 0.2 ms query has nothing left to tune. The problem is how often it is called.', 'Query 0,2 ms không còn gì để tune. Vấn đề là nó được gọi quá thường xuyên.') },
            { ok: 1, txt: L('Confirm on the database side: query pg_stat_statements ordered by total_exec_time and compare calls with mean_exec_time', 'Xác nhận ở phía database: query pg_stat_statements sắp theo total_exec_time và so sánh calls với mean_exec_time'),
              why: L('Right: it separates "slow query" from "fast query called too often", and it confirms the trace from another angle.', 'Đúng: nó tách "query chậm" khỏi "query nhanh nhưng gọi quá nhiều", và xác nhận kết luận của trace từ một góc khác.') },
            { txt: L('Increase the statement timeout', 'Tăng statement timeout'),
              why: L('Nothing is timing out; this only hides future problems.', 'Không có gì bị timeout; làm vậy chỉ che các vấn đề về sau.') },
            { txt: L('Take thread dumps every minute', 'Lấy thread dump mỗi phút'),
              why: L('Thread dumps help with stuck threads. Here threads are busy doing legitimate sequential work.', 'Thread dump giúp khi thread bị kẹt. Ở đây các thread đang bận làm việc tuần tự hợp lệ.') },
          ] },
        { find: L('After the deploy, p99 of GET /orders falls from about 1.4 s to under 100 ms, traces show one query span instead of about 200, and hikaricp_connections_pending stays at 0.',
            'Sau khi deploy, p99 của GET /orders giảm từ khoảng 1,4 s xuống dưới 100 ms, trace chỉ còn một span query thay vì khoảng 200, và hikaricp_connections_pending giữ ở 0.'),
          opts: [
            { txt: L('Cache GET /orders for 5 minutes and move on', 'Cache GET /orders 5 phút rồi thôi'),
              why: L('A cache hides the defect: every miss is still N+1, and it adds invalidation problems. Fix the query, cache only if you still need to.', 'Cache che khuyết điểm: mỗi lần miss vẫn là N+1 và còn thêm vấn đề invalidation. Hãy sửa query, chỉ cache nếu vẫn cần.') },
            { txt: L('Raise HikariCP maximumPoolSize as a safety margin', 'Tăng maximumPoolSize của HikariCP để dự phòng'),
              why: L('More connections mean more concurrent load on Postgres without removing the 200 round trips.', 'Nhiều connection hơn nghĩa là tải đồng thời lên Postgres tăng mà vẫn không bỏ được 200 round trip.') },
            { ok: 2, txt: L('Verify in production: p99 for /orders, query count per request in a trace, and hikaricp_connections_pending back to 0; then keep the dashboard on the SLO', 'Verify trên production: p99 của /orders, số query mỗi request trong trace, và hikaricp_connections_pending về 0; rồi giữ dashboard theo dõi SLO'),
              why: L('Right: prove the fix with the same signals that found the problem. If self time of the controller were large instead, the next tool would be a profiler / flame graph.', 'Đúng: chứng minh bản fix bằng chính các tín hiệu đã tìm ra vấn đề. Nếu thay vào đó self time của controller lớn, công cụ tiếp theo sẽ là profiler / flame graph.') },
            { txt: L('Declare it fixed after the local test passes', 'Tuyên bố đã xong khi test local pass'),
              why: L('Local data has small N. Only production signals show the tail.', 'Dữ liệu local có N nhỏ. Chỉ tín hiệu production mới cho thấy cái đuôi.') },
          ] },
      ],
      root: L('Root cause: an N+1 in the order listing. Large orders issue about 200 sequential queries, so p99 is high while the mean is not. Metrics found the endpoint, the trace showed the repeated spans, pg_stat_statements confirmed call count, JOIN FETCH fixed it, and the same signals verified it.',
        'Root cause: N+1 trong việc liệt kê đơn hàng. Đơn lớn phát ra khoảng 200 query tuần tự, nên p99 cao còn trung bình thì không. Metric tìm ra endpoint, trace cho thấy các span lặp, pg_stat_statements xác nhận số lần gọi, JOIN FETCH sửa lỗi, và chính các tín hiệu đó dùng để verify.'),
    },
  }

  // register strings: one table per language, same keys by construction
  const triEn = {
    obstri_title: 'Guided investigation: from alert to root cause',
    obstri_try: 'Pick the next step at each stage. Wrong choices explain why they are wrong. Then play with the average vs p99 chart at the bottom.',
    obstri_expect: 'The right order is always: scope with metrics, locate with traces, explain with logs, correlate with changes, mitigate, verify.',
    obstri_alert: 'Alert', obstri_ask: 'What do you do next?', obstri_log: 'Investigation so far', obstri_done: 'Root cause found',
    obstri_stage: 'Stage {i} of {n}', obstri_shown: 'Shown by Step', obstri_pctl_title: 'Average vs p99 on 100 requests',
    obstri_slowadd: '+ one slow request (2000 ms)', obstri_slowdel: '− one slow request', obstri_slowcnt: 'Slow requests: {k} of 100',
    obstri_mean: 'mean', obstri_p50: 'p50', obstri_p99: 'p99',
    obstri_c_start: 'Scenario "{name}": read the alert, then choose your first step.',
    obstri_c_ok: 'Correct. {why}',
    obstri_c_bad: 'Not that one. {why}',
    obstri_c_step: 'Step revealed the next correct move. {why}',
    obstri_c_done: 'Investigation complete. Press Reset to start over or switch scenario.',
    obstri_c_p0: 'All 100 requests take about 100 ms, so mean, p50 and p99 all agree.',
    obstri_c_p1: '1 slow request in 100: the mean rose to {mean} ms but p99 is still {p99} ms, because the 99th fastest request is still a normal one. p99 only reacts once more than 1% of requests are slow.',
    obstri_c_p2: '{k} slow requests in 100: p99 is now {p99} ms while the mean is only {mean} ms. Each slow request adds about 19 ms to the mean but those users wait 2 s.',
  }
  const triVi = {
    obstri_title: 'Điều tra có hướng dẫn: từ alert tới root cause',
    obstri_try: 'Chọn bước tiếp theo ở mỗi giai đoạn. Lựa chọn sai sẽ giải thích vì sao sai. Sau đó thử biểu đồ trung bình so với p99 ở dưới cùng.',
    obstri_expect: 'Thứ tự đúng luôn là: khoanh vùng bằng metric, định vị bằng trace, giải thích bằng log, đối chiếu với thay đổi, mitigate, rồi verify.',
    obstri_alert: 'Alert', obstri_ask: 'Bạn làm gì tiếp theo?', obstri_log: 'Những gì đã làm', obstri_done: 'Đã tìm ra root cause',
    obstri_stage: 'Giai đoạn {i}/{n}', obstri_shown: 'Hiện bởi nút Bước', obstri_pctl_title: 'Trung bình so với p99 trên 100 request',
    obstri_slowadd: '+ một request chậm (2000 ms)', obstri_slowdel: '− một request chậm', obstri_slowcnt: 'Request chậm: {k}/100',
    obstri_mean: 'mean', obstri_p50: 'p50', obstri_p99: 'p99',
    obstri_c_start: 'Kịch bản "{name}": đọc alert rồi chọn bước đầu tiên.',
    obstri_c_ok: 'Chính xác. {why}',
    obstri_c_bad: 'Chưa phải. {why}',
    obstri_c_step: 'Nút Bước đã chỉ ra nước đi đúng tiếp theo. {why}',
    obstri_c_done: 'Đã hoàn tất điều tra. Bấm Đặt lại để làm lại hoặc đổi kịch bản.',
    obstri_c_p0: 'Cả 100 request đều mất khoảng 100 ms nên mean, p50 và p99 trùng nhau.',
    obstri_c_p1: '1 request chậm trong 100: mean tăng lên {mean} ms nhưng p99 vẫn {p99} ms vì request nhanh thứ 99 vẫn là request bình thường. p99 chỉ phản ứng khi hơn 1% request chậm.',
    obstri_c_p2: '{k} request chậm trong 100: p99 giờ là {p99} ms trong khi mean chỉ {mean} ms. Mỗi request chậm chỉ cộng khoảng 19 ms vào mean nhưng những người dùng đó phải chờ 2 s.',
  }
  Object.keys(SC).forEach(id => {
    const sc = SC[id]
    triEn['obstri_' + id + '_name'] = sc.name.en; triVi['obstri_' + id + '_name'] = sc.name.vi
    triEn['obstri_' + id + '_alert'] = sc.alert.en; triVi['obstri_' + id + '_alert'] = sc.alert.vi
    triEn['obstri_' + id + '_root'] = sc.root.en; triVi['obstri_' + id + '_root'] = sc.root.vi
    sc.stages.forEach((st, i) => {
      triEn[`obstri_${id}_${i}_f`] = st.find.en; triVi[`obstri_${id}_${i}_f`] = st.find.vi
      st.opts.forEach((o, j) => {
        triEn[`obstri_${id}_${i}_${j}_t`] = o.txt.en; triVi[`obstri_${id}_${i}_${j}_t`] = o.txt.vi
        triEn[`obstri_${id}_${i}_${j}_w`] = o.why.en; triVi[`obstri_${id}_${i}_${j}_w`] = o.why.vi
      })
    })
  })
  vzI18n(triEn, triVi)

  const SLOW_AT = [3, 17, 29, 41, 55, 63, 77, 81, 92, 98]
  function pctSample(k) {
    const a = []
    for (let i = 0; i < 100; i++) a.push(SLOW_AT.slice(0, k).includes(i) ? 2000 : 90 + ((i * 7) % 21))
    const mean = Math.round(a.reduce((x, y) => x + y, 0) / a.length)
    return { mean, p50: pctl(a, .5), p99: pctl(a, .99) }
  }

  VIZ['obs-triage'] = function (el) {
    let sc = 'err', stage = 0, wrong = [], log = [], k = 0
    el.innerHTML = vzShell(t('obstri_title'), CSS + `<div class="ot-body"></div>` + vzControls({ step: true }), t('obstri_try'), t('obstri_expect'))
    const body = el.querySelector('.ot-body')
    const key = (i, j, s) => `obstri_${sc}_${i}_${j}_${s}`
    const rightIdx = i => SC[sc].stages[i].opts.findIndex(o => o.ok !== undefined)

    function draw() {
      const S = SC[sc], n = S.stages.length
      let h = `<div class="ot-tog">${Object.keys(SC).map(id => `<button class="viz-btn${id === sc ? ' on' : ''}" data-act="sc" data-id="${id}" aria-pressed="${id === sc}">${t('obstri_' + id + '_name')}</button>`).join('')}</div>`
      h += `<div class="ot-box ot-alert"><b>${t('obstri_alert')}:</b> ${vzEsc(t('obstri_' + sc + '_alert'))}</div>`
      if (log.length) {
        h += `<div><b>${t('obstri_log')}</b></div>`
        log.forEach(l => {
          h += `<div class="ot-box" style="margin:.3rem 0"><span class="vz-chip">✓ ${t('obstri_stage', { i: l.i + 1, n })}${l.shown ? ' · ' + t('obstri_shown') : ''}</span> ${vzEsc(t(key(l.i, l.j, 't')))}<div class="ot-why ok">${vzEsc(t(key(l.i, l.j, 'w')))}</div></div><div class="ot-find">→ ${vzEsc(t(`obstri_${sc}_${l.i}_f`))}</div>`
        })
      }
      if (stage < n) {
        h += `<div class="ot-box"><b>${t('obstri_stage', { i: stage + 1, n })}</b> — ${t('obstri_ask')}</div>`
        S.stages[stage].opts.forEach((o, j) => {
          const bad = wrong.includes(j)
          h += `<button class="ot-q${bad ? ' no' : ''}" data-act="opt" data-j="${j}"${bad ? ' disabled' : ''}>${bad ? '✗ ' : ''}${vzEsc(t(key(stage, j, 't')))}</button>`
          if (bad) h += `<div class="ot-why no">${vzEsc(t(key(stage, j, 'w')))}</div>`
        })
      } else {
        h += `<div class="ot-box ot-root"><b>✓ ${t('obstri_done')}</b><br>${vzEsc(t('obstri_' + sc + '_root'))}</div>`
      }
      const p = pctSample(k), bar = (lab, v, cls) => `<div class="ot-crow"><span>${lab}</span><span><div class="ot-cbar ${cls}" style="width:${(100 * v / 2100).toFixed(1)}%"></div></span><span class="ot-ms">${v} ms</span></div>`
      h += `<div class="ot-chart" style="border-top:1px solid var(--border);padding-top:.6rem;margin-top:1rem"><b>${t('obstri_pctl_title')}</b>
        <div class="ot-tog" style="margin-top:.4rem"><button class="viz-btn" data-act="pup"${k >= 10 ? ' disabled' : ''}>${t('obstri_slowadd')}</button><button class="viz-btn" data-act="pdn"${k <= 0 ? ' disabled' : ''}>${t('obstri_slowdel')}</button><span style="font-size:12px;color:var(--muted)">${t('obstri_slowcnt', { k })}</span></div>
        ${bar(t('obstri_mean'), p.mean, '')}${bar(t('obstri_p50'), p.p50, '')}${bar(t('obstri_p99'), p.p99, 'p99')}</div>`
      body.innerHTML = h
    }

    function pCap() {
      const p = pctSample(k)
      return k === 0 ? t('obstri_c_p0') : k === 1 ? t('obstri_c_p1', p) : t('obstri_c_p2', { k, mean: p.mean, p99: p.p99 })
    }
    function advance(j, shown) {
      log.push({ i: stage, j, shown }); stage++; wrong = []
    }
    function reset() {
      stage = 0; wrong = []; log = []; k = 0
      draw(); vzCaption(el, t('obstri_c_start', { name: t('obstri_' + sc + '_name') }))
    }

    el.onclick = e => {
      const b = e.target && e.target.closest ? e.target.closest('[data-act],[data-vz]') : null
      if (!b) return
      const a = b.dataset.act
      if (a === 'sc') { sc = b.dataset.id; reset(); return }
      if (a === 'opt') {
        const j = Number(b.dataset.j), o = SC[sc].stages[stage].opts[j]
        if (o.ok !== undefined) { const why = t(key(stage, j, 'w')); advance(j, false); draw(); vzCaption(el, stage >= SC[sc].stages.length ? t('obstri_c_done') : t('obstri_c_ok', { why })) }
        else { wrong.push(j); draw(); vzCaption(el, t('obstri_c_bad', { why: t(key(stage, j, 'w')) })) }
        return
      }
      if (a === 'pup') { k = Math.min(10, k + 1); draw(); vzCaption(el, pCap()); return }
      if (a === 'pdn') { k = Math.max(0, k - 1); draw(); vzCaption(el, pCap()); return }
      if (b.dataset.vz === 'step') {
        if (stage >= SC[sc].stages.length) { vzCaption(el, t('obstri_c_done')); return }
        const j = rightIdx(stage), why = t(key(stage, j, 'w'))
        advance(j, true); draw(); vzCaption(el, t('obstri_c_step', { why })); return
      }
      if (b.dataset.vz === 'reset') reset()
    }
    draw()
    vzCaption(el, t('obstri_c_start', { name: t('obstri_' + sc + '_name') }))
  }
})()
