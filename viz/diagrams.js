// ── Guided diagram simulations ───────────────────────────────
// db-partition, docker-cache, bean-lifecycle, mem-leak, http-hol, cap-partition.
// All six run on the same small lesson engine (dgxLesson): goal, step strip, NEXT line,
// one valid button at a time, autoplay demo, tap-for-definition bubbles, and
// predict-before-you-click "Break it" scenarios (docs/superpowers/guides/visual-guide.md).

vzI18n({
  dgx_break: 'Break it', dgx_break_btn: '💥 Break it:', dgx_click: 'Click <b>{b}</b>.',
  dgx_pick: 'Guess first: pick one answer below.', dgx_watch: 'Watch the picture change…',
  dgx_done: 'Done. Press <b>↺ Reset</b> to try again.', dgx_predict: 'Predict first',
  dgx_yes: '✅ You predicted it.', dgx_no: '🤔 Not quite. Why:', dgx_score: 'Predicted {a}/{b}'
}, {
  dgx_break: 'Phá thử', dgx_break_btn: '💥 Phá thử:', dgx_click: 'Bấm <b>{b}</b>.',
  dgx_pick: 'Đoán trước: chọn một đáp án bên dưới.', dgx_watch: 'Xem hình thay đổi…',
  dgx_done: 'Xong. Bấm <b>↺ Đặt lại</b> để làm lại.', dgx_predict: 'Đoán trước',
  dgx_yes: '✅ Bạn đoán đúng.', dgx_no: '🤔 Chưa đúng. Lý do:', dgx_score: 'Đoán đúng {a}/{b}'
})

const dgxCSS = `<style>
.dgx-goal{display:block;text-transform:none;letter-spacing:0;font-size:15px;font-weight:700;color:var(--text);margin-top:4px;line-height:1.4}
.dgx-pic{position:relative;font-size:13px;line-height:1.45;color:var(--text);min-height:120px}
.dgx-row{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch}
.dgx-panel{flex:1 1 230px;min-width:0;border:1.5px solid var(--border2);border-radius:12px;padding:10px 12px;background:var(--bg2);box-shadow:0 1px 4px rgba(0,0,0,.06)}
.dgx-h{font-weight:800;font-size:13px;margin-bottom:8px}
.dgx-sub{font-weight:500;color:var(--muted);font-size:12px}
.dgx-code{display:block;font-family:"SF Mono",Menlo,monospace;font-size:11.5px;background:var(--bg3);border-radius:6px;padding:6px 8px;margin-bottom:8px;white-space:pre-wrap;overflow-wrap:anywhere}
.dgx-box{border:2px solid var(--border2);border-radius:8px;padding:6px 9px;background:var(--bg2);transition:border-color .35s,background-color .35s,opacity .35s}
.dgx-box.ok{border-color:var(--green);background:var(--green-bg)}
.dgx-box.warn{border-color:var(--amber-lt);background:var(--amber-bg)}
.dgx-box.bad{border-color:var(--red);background:var(--red-bg)}
.dgx-box.info{border-color:var(--blue);background:var(--blue-bg)}
.dgx-box.off{border-style:dashed;color:var(--muted)}
.dgx-stack{display:flex;flex-direction:column;gap:5px}
.dgx-line{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 8px}
.dgx-total{font-weight:800;margin-top:8px;font-size:13.5px}
.dgx-drawers{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.dgx-drawers .dgx-box{text-align:center;padding:5px 2px;font-size:11px}
.dgx-drawers b{display:block;font-size:12px}
.dgx-term{cursor:help;border-bottom:2px dotted var(--accent);font-weight:700}
.dgx-bubble{position:relative;box-sizing:border-box;width:max-content;max-width:100%;margin:8px 0 6px;background:var(--text);color:var(--bg2);border-radius:10px;padding:7px 11px;font-size:12.5px;font-weight:500;line-height:1.45;text-align:left;box-shadow:0 4px 14px rgba(0,0,0,.2);animation:dgx-in .3s ease-out;cursor:pointer}
.dgx-bubble::before{content:'';position:absolute;top:-5px;left:var(--x,16px);width:10px;height:10px;background:var(--text);transform:rotate(45deg)}
.dgx-ctl .viz-btn{min-height:40px}
.dgx [hidden]{display:none!important}
.dgx-ask{margin-top:10px;border:1.5px dashed var(--amber-lt);background:var(--amber-bg);border-radius:10px;padding:10px 12px}
.dgx-ask p{margin:0 0 8px;font-weight:700;font-size:13.5px;color:var(--text)}
.dgx-picks{display:flex;flex-wrap:wrap;gap:8px}
.dgx-out{margin-top:10px;display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.dgx-out .dgx-box{font-weight:700;font-size:13.5px;align-self:stretch}
.dgx-why{font-size:13px;line-height:1.5}
.dgx-in{animation:dgx-in .4s ease-out}
@keyframes dgx-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.dgx-in,.dgx-bubble{animation:none}.dgx-box{transition:none}}
</style>`

// cfg = { k, steps:[key], init(), pic(s, term, tx), flow:[{b, step, set(s), cap, term}],
//         breaks:[{ b, q, opts:[key], a, why, out, tone, needs?, keep?, frames:[{set(s), cap, term}] }] }
// All keys are prefixed with cfg.k + '_'. Term definitions live at <k>_t_<id>.
function dgxLesson(el, cfg) {
  const tx = (key, vars) => t(cfg.k + '_' + key, vars)
  const term = (id, label) => `<span class="dgx-term" data-term="${id}" role="button" tabindex="0">${label}</span>`
  const breaks = cfg.breaks || []
  let s, pos, busy, asking, done, score, result, run = 0, touched = false, prev = null, auto = null, bubbleId = null

  el.innerHTML = vzShell(`${tx('title')}<span class="dgx-goal">${tx('goal')}</span>`, `${dgxCSS}
    <div class="dgx-pic"></div>
    <div class="dgx-ask" hidden></div>
    <div class="dgx-out" hidden></div>
    <div class="vz-controls dgx-ctl">
      <button type="button" class="viz-btn" data-vz="step"></button>
      ${breaks.map((b, i) => `<button type="button" class="viz-btn bad" data-break="${i}" hidden>${t('dgx_break_btn')} ${tx(b.b)}</button>`).join('')}
      <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button>
    </div>`)
  if (el.classList) el.classList.add('dgx')
  const $ = sel => el.querySelector(sel)
  const show = (node, on) => { if (node) node.hidden = !on }

  function closeBubble() {
    el.querySelectorAll('.dgx-bubble').forEach(b => b.remove())
    bubbleId = null
  }
  // The definition sits right under the block that holds the term, so it never covers the picture.
  function openBubble(id, anchor) {
    closeBubble()
    const pic = $('.dgx-pic')
    const a = anchor || (pic && pic.querySelector(`[data-term="${id}"]`))
    if (!pic || !a || !a.closest || typeof document === 'undefined') return
    const block = a.closest('.dgx-h,.dgx-line,.dgx-total,.dgx-code,.dgx-box') || a
    if (!block.parentNode) return
    const b = document.createElement('div')
    b.className = 'dgx-bubble'; b.setAttribute('role', 'tooltip')
    b.innerHTML = tx('t_' + id)
    block.parentNode.insertBefore(b, block.nextSibling)
    bubbleId = id
    const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect()
    const free = block.parentNode.clientWidth - b.offsetWidth - (b.offsetLeft - (block.offsetLeft || 0))
    const shift = Math.max(0, Math.min(ar.left - br.left - 20, free))
    b.style.marginLeft = shift + 'px'
    b.style.setProperty('--x', Math.max(10, Math.min(ar.left - br.left - shift + 12, b.offsetWidth - 22)) + 'px')
    vzFlash(a)
  }

  // Redraw the picture; elements tagged data-k fade in when new and flash when changed.
  function picture(termId) {
    const pic = $('.dgx-pic')
    if (!pic) return
    pic.innerHTML = cfg.pic(s, term, tx)
    const now = {}
    pic.querySelectorAll('[data-k]').forEach(n => {
      const key = n.getAttribute('data-k'), sig = n.className + '|' + n.textContent
      now[key] = sig
      if (!prev) return
      if (!(key in prev)) n.classList.add('dgx-in')
      else if (prev[key] !== sig) vzFlash(n)
    })
    prev = now
    bubbleId = null
    if (termId) openBubble(termId)
  }

  const say = html => vzNext(el, `<span>${html}</span>`)   // .vz-next is a flex row
  const nextBreak = () => breaks.findIndex((b, i) => !done[i] && (b.needs === undefined || done[b.needs]))

  function guide() {
    const flow = cfg.flow, happy = pos >= flow.length, idle = !busy && asking < 0
    const labels = cfg.steps.map(k => tx(k)).concat(breaks.length ? [t('dgx_break')] : [])
    const allDone = happy && breaks.every((b, i) => done[i])
    vzSteps(el, labels, !happy ? flow[pos].step : allDone ? labels.length : labels.length - 1)

    const step = $('[data-vz="step"]')
    if (step) {
      show(step, idle && !happy)
      if (!happy) step.textContent = tx(flow[pos].b)
    }
    breaks.forEach((b, i) => show($(`[data-break="${i}"]`), idle && happy && !done[i] && (b.needs === undefined || done[b.needs])))

    const ask = $('.dgx-ask')
    if (ask) {
      show(ask, asking >= 0)
      ask.innerHTML = asking < 0 ? '' : `<p>${t('dgx_predict')}: ${tx(breaks[asking].q)}</p><div class="dgx-picks">${
        breaks[asking].opts.map((o, j) => `<button type="button" class="viz-btn" data-pick="${j}">○ ${tx(o)}</button>`).join('')}</div>`
    }
    const out = $('.dgx-out')
    if (out) {
      show(out, !!result)
      out.innerHTML = !result ? '' : `<div class="dgx-box ${result.b.tone}">${tx(result.b.out)}</div>
        <div class="dgx-why"><strong>${t(result.ok ? 'dgx_yes' : 'dgx_no')}</strong> ${tx(result.b.why)}</div>
        <span class="vz-chip">${t('dgx_score', { a: score.ok, b: score.n })}</span>`
    }

    const nb = nextBreak()
    if (auto && auto.running()) { vzNext(el, t('vz_demo')); vzPrimary(el, null) }
    else if (busy) { vzNext(el, t('dgx_watch')); vzPrimary(el, null) }
    else if (asking >= 0) { vzNext(el, t('dgx_pick')); vzPrimary(el, null) }
    else if (!happy) { say(t('dgx_click', { b: tx(flow[pos].b) })); vzPrimary(el, step) }
    else if (nb >= 0) { say(t('dgx_click', { b: t('dgx_break_btn') + ' ' + tx(breaks[nb].b) })); vzPrimary(el, `[data-break="${nb}"]`) }
    else { say(t('dgx_done')); vzPrimary(el, '[data-vz="reset"]') }
  }

  function reset() {
    run++
    s = cfg.init(); pos = 0; busy = false; asking = -1; done = []; score = { n: 0, ok: 0 }; result = null; touched = false; prev = null
    picture()
    vzCaption(el, tx('c0'))
    guide()
  }

  function advance() {
    const f = cfg.flow[pos]
    if (!f || busy) return
    f.set(s); pos++
    picture(f.term)
    vzCaption(el, tx(f.cap))
    guide()
  }

  function pick(j) {
    const i = asking, b = breaks[i]
    if (!b) return
    asking = -1; busy = true; score.n++
    if (j === b.a) score.ok++
    if (!b.keep) { s = cfg.init(); cfg.flow.forEach(f => f.set(s)) }
    const token = ++run
    let n = 0
    const frame = () => {
      if (token !== run || !el.isConnected) return
      const f = b.frames[n++]
      f.set(s)
      picture(f.term)
      vzCaption(el, tx(f.cap))
      if (n < b.frames.length) setTimeout(frame, cfg.frameMs || 1500)
      else { busy = false; done[i] = true; result = { b, ok: j === b.a } }
      guide()
    }
    frame()
  }

  el.addEventListener('click', e => {
    const q = sel => (e.target && e.target.closest ? e.target.closest(sel) : null)
    const tm = q('[data-term]')
    if (tm) {
      const id = tm.getAttribute('data-term')
      if (bubbleId === id) closeBubble(); else openBubble(id, tm)
      return
    }
    closeBubble()
    const p = q('[data-pick]'), br = q('[data-break]'), c = q('[data-vz]')
    if (p) pick(Number(p.getAttribute('data-pick')))
    else if (br) { asking = Number(br.getAttribute('data-break')); result = null; guide() }
    else if (c && c.getAttribute('data-vz') === 'step') advance()
    else if (c && c.getAttribute('data-vz') === 'reset') reset()
  })
  el.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('data-term')) {
      e.preventDefault(); openBubble(e.target.getAttribute('data-term'), e.target)
    }
  })

  reset()
  // The demo only drives an untouched visual: a learner who already clicked keeps control.
  ;['pointerdown', 'click', 'keydown'].forEach(ev => el.addEventListener(ev, () => { touched = true }, true))
  auto = vzAutoplay(el, cfg.flow.map((f, i) => ({ run: () => { if (touched) { auto.stop(); return } if (pos === i) advance() } })),
    { ms: cfg.ms || 1800, reset, onStop: () => guide() })
}

// ── 1. Partition pruning ─────────────────────────────────────
vzI18n({
  dbpart_title: 'Partition pruning', dbpart_goal: 'See which monthly partitions a query must read.',
  dbpart_s1: 'Query by date', dbpart_s2: 'Query by account', dbpart_s3: 'Add an index',
  dbpart_b1: 'Plan the date query', dbpart_b2: 'Run the plan', dbpart_b3: 'Run the account query', dbpart_b4: 'Index account_id',
  dbpart_qa: 'Query A: April, by date', dbpart_qb: 'Query B: one account',
  dbpart_table: '12 monthly', dbpart_parts: 'partitions', dbpart_m: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
  dbpart_wait: 'wait', dbpart_skip: 'skip', dbpart_read: 'read', dbpart_idx: 'index',
  dbpart_pruned: 'pruned', dbpart_sum_plan: '11 skipped by the planner: {term}', dbpart_sum: 'Partitions read: {n} of 12',
  dbpart_sum_idx: 'Still 12 visits, one {term} each', dbpart_lidx: 'local index lookup',
  dbpart_ins: 'Insert: a row dated 2026', dbpart_noslot: '✕ no partition for 2026',
  dbpart_c0: 'The table is split by month into 12 <b>partitions</b>.',
  dbpart_c1: 'The filter names <b>created_at</b>, so the planner drops 11 months before reading anything.',
  dbpart_c2: 'Only April is read: 1/12 of the data.',
  dbpart_c3: 'No date in the filter, so nothing can be skipped. All 12 are scanned.',
  dbpart_c4: 'A <b>local index</b> makes each visit cheap, but there are still 12 visits.',
  dbpart_brk1: 'wrap the date in a function', dbpart_q1: 'date_trunc(created_at) = April. How many partitions are read?',
  dbpart_o11: '1', dbpart_o12: '12', dbpart_o13: 'None',
  dbpart_f11: 'The date is now hidden inside date_trunc(). The planner cannot compare it with partition bounds.',
  dbpart_f12: 'Pruning is lost: all 12 partitions are scanned.',
  dbpart_out1: '⚠️ Pruning lost: 12 of 12 partitions read.',
  dbpart_why1: 'Bounds describe created_at itself. Filter with a date range instead.',
  dbpart_brk2: 'insert a 2026 row', dbpart_q2: 'There is no 2026 partition. What does the INSERT do?',
  dbpart_o21: 'Creates the partition', dbpart_o22: 'Fails with an error', dbpart_o23: 'Goes into December',
  dbpart_f21: 'The row looks for the partition whose bounds include 2026-01-05.',
  dbpart_f22: 'No bounds match, so the insert is rejected.',
  dbpart_out2: '❌ ERROR: no partition of relation found for row.',
  dbpart_why2: 'Create partitions ahead of time. A DEFAULT partition hides the problem instead.',
  dbpart_t_part: '<b>Partition</b>: one slice of the table, here one month.',
  dbpart_t_prune: '<b>Partition pruning</b>: planner skips partitions that cannot match.',
  dbpart_t_key: '<b>Partition key</b>: the column that decides a row\'s partition.',
  dbpart_t_lidx: '<b>Local index</b>: a separate index inside each partition.'
}, {
  dbpart_title: 'Partition pruning', dbpart_goal: 'Xem query phải đọc những partition tháng nào.',
  dbpart_s1: 'Query theo ngày', dbpart_s2: 'Query theo account', dbpart_s3: 'Thêm index',
  dbpart_b1: 'Lập plan cho query ngày', dbpart_b2: 'Chạy plan', dbpart_b3: 'Chạy query theo account', dbpart_b4: 'Index account_id',
  dbpart_qa: 'Query A: tháng 4, theo ngày', dbpart_qb: 'Query B: một account',
  dbpart_table: '12', dbpart_parts: 'partition theo tháng', dbpart_m: 'T1,T2,T3,T4,T5,T6,T7,T8,T9,T10,T11,T12',
  dbpart_wait: 'chờ', dbpart_skip: 'bỏ', dbpart_read: 'đọc', dbpart_idx: 'index',
  dbpart_pruned: 'prune', dbpart_sum_plan: 'Planner bỏ qua 11: {term}', dbpart_sum: 'Partition bị đọc: {n} / 12',
  dbpart_sum_idx: 'Vẫn ghé 12 lần, mỗi lần một {term}', dbpart_lidx: 'local index lookup',
  dbpart_ins: 'Insert: một row ngày 2026', dbpart_noslot: '✕ không có partition cho 2026',
  dbpart_c0: 'Bảng được chia theo tháng thành 12 <b>partition</b>.',
  dbpart_c1: 'Filter có <b>created_at</b>, nên planner loại 11 tháng trước khi đọc gì.',
  dbpart_c2: 'Chỉ đọc tháng 4: 1/12 dữ liệu.',
  dbpart_c3: 'Filter không có ngày nên không bỏ được gì. Cả 12 bị scan.',
  dbpart_c4: '<b>Local index</b> làm mỗi lần ghé rẻ hơn, nhưng vẫn ghé 12 lần.',
  dbpart_brk1: 'bọc ngày trong một hàm', dbpart_q1: 'date_trunc(created_at) = tháng 4. Bao nhiêu partition bị đọc?',
  dbpart_o11: '1', dbpart_o12: '12', dbpart_o13: 'Không cái nào',
  dbpart_f11: 'Ngày giờ nằm trong date_trunc(). Planner không so được với bound của partition.',
  dbpart_f12: 'Mất pruning: cả 12 partition bị scan.',
  dbpart_out1: '⚠️ Mất pruning: đọc 12 / 12 partition.',
  dbpart_why1: 'Bound mô tả chính created_at. Hãy filter bằng khoảng ngày.',
  dbpart_brk2: 'insert một row 2026', dbpart_q2: 'Chưa có partition 2026. INSERT sẽ làm gì?',
  dbpart_o21: 'Tự tạo partition', dbpart_o22: 'Thất bại với lỗi', dbpart_o23: 'Vào tháng 12',
  dbpart_f21: 'Row tìm partition có bound chứa ngày 2026-01-05.',
  dbpart_f22: 'Không bound nào khớp nên insert bị từ chối.',
  dbpart_out2: '❌ ERROR: no partition of relation found for row.',
  dbpart_why2: 'Hãy tạo partition trước. DEFAULT partition chỉ che mất vấn đề.',
  dbpart_t_part: '<b>Partition</b>: một lát của bảng, ở đây là một tháng.',
  dbpart_t_prune: '<b>Partition pruning</b>: planner bỏ qua partition không thể khớp.',
  dbpart_t_key: '<b>Partition key</b>: cột quyết định row nằm ở partition nào.',
  dbpart_t_lidx: '<b>Local index</b>: một index riêng bên trong mỗi partition.'
})

VIZ['db-partition'] = function (el) {
  const drawers = (key, state, tx) => `<div class="dgx-drawers">${Array.from({ length: 12 }, (_, i) => {
    const st = typeof state === 'function' ? state(i + 1) : state
    const cls = { wait: '', skip: 'off', read: 'info', scan: 'bad', idx: 'ok' }[st]
    const word = { wait: 'wait', skip: 'skip', read: 'read', scan: 'read', idx: 'idx' }[st]
    return `<div class="dgx-box ${cls}" data-k="${key}${i}"><b>${tx('m').split(',')[i]}</b>${tx(word)}</div>`
  }).join('')}</div>`
  dgxLesson(el, {
    k: 'dbpart', steps: ['s1', 's2', 's3'],
    init: () => ({ a: 'wait', b: null, ins: 0, func: false }),
    pic: (s, term, tx) => {
      const sqlA = s.func
        ? `WHERE date_trunc('month', ${term('key', 'created_at')})\n      = '2025-04-01'`
        : `WHERE ${term('key', 'created_at')} >= '2025-04-01'\n  AND created_at <  '2025-05-01'`
      const stateA = m => s.a === 'wait' ? 'wait' : s.a === 'func' ? 'scan' : m === 4 ? (s.a === 'read' ? 'read' : 'wait') : 'skip'
      const sumA = s.a === 'planned' ? tx('sum_plan', { term: term('prune', tx('pruned')) })
        : s.a === 'read' ? tx('sum', { n: 1 }) : s.a === 'func' ? tx('sum', { n: 12 }) : '&nbsp;'
      let html = `<div class="dgx-row"><div class="dgx-panel" data-k="pa"><div class="dgx-h">${tx('qa')} <span class="dgx-sub">· ${tx('table')} ${term('part', tx('parts'))}</span></div>
        <code class="dgx-code" data-k="sqla">${sqlA}</code>${drawers('a', stateA, tx)}<div class="dgx-total" data-k="suma">${sumA}</div></div>`
      if (s.b) html += `<div class="dgx-panel" data-k="pb"><div class="dgx-h">${tx('qb')}</div><code class="dgx-code">WHERE account_id = 42</code>
        ${drawers('b', s.b === 'idx' ? 'idx' : 'scan', tx)}<div class="dgx-total" data-k="sumb">${s.b === 'idx' ? tx('sum_idx', { term: term('lidx', tx('lidx')) }) : tx('sum', { n: 12 })}</div></div>`
      html += '</div>'
      if (s.ins) html += `<div class="dgx-row" style="margin-top:10px"><div class="dgx-panel" data-k="ins"><div class="dgx-h">${tx('ins')}</div>
        <code class="dgx-code">INSERT … created_at = '2026-01-05'</code>
        <div class="dgx-box ${s.ins === 2 ? 'bad' : 'warn'}" data-k="slot">${s.ins === 2 ? tx('noslot') : '2025-01 … 2025-12 ?'}</div></div></div>`
      return html
    },
    flow: [
      { b: 'b1', step: 0, set: s => { s.a = 'planned' }, cap: 'c1', term: 'prune' },
      { b: 'b2', step: 0, set: s => { s.a = 'read' }, cap: 'c2' },
      { b: 'b3', step: 1, set: s => { s.b = 'scan' }, cap: 'c3' },
      { b: 'b4', step: 2, set: s => { s.b = 'idx' }, cap: 'c4', term: 'lidx' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 1, why: 'why1', out: 'out1', tone: 'warn', frames: [
        { set: s => { s.func = true; s.a = 'wait'; s.b = null }, cap: 'f11' },
        { set: s => { s.a = 'func' }, cap: 'f12' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 1, why: 'why2', out: 'out2', tone: 'bad', frames: [
        { set: s => { s.b = null; s.ins = 1 }, cap: 'f21' },
        { set: s => { s.ins = 2 }, cap: 'f22' }] }
    ]
  })
}

// ── 2. Docker layer cache ────────────────────────────────────
vzI18n({
  dockc_title: 'Docker layer cache', dockc_goal: 'See which image layers Docker rebuilds after a change.',
  dockc_s1: 'Build', dockc_s2: 'Change code', dockc_s3: 'Rebuild',
  dockc_b1: 'Build both images', dockc_b2: 'Edit one line of code', dockc_b3: 'Rebuild both images',
  dockc_fat: 'Fat jar', dockc_layered: 'Layered jar', dockc_bad: 'Code copied first',
  dockc_none: 'not built', dockc_built: '✓ built', dockc_changed: '✎ input changed', dockc_hit: 'cache hit', dockc_miss: 'rebuilt',
  dockc_total: 'Rebuilt: {n} MB', dockc_codechg: 'Changed: one line of Java code', dockc_basechg: 'Changed: newer base image',
  dockc_order: 'Read bottom → top. Sizes are illustrative.',
  dockc_c0: 'Same app, two Dockerfiles. Each instruction will become one <b>layer</b>.',
  dockc_c1: 'Every layer is saved. Next time Docker can reuse it.',
  dockc_c2: 'Your edit changes the input of one COPY line in each image.',
  dockc_c3: 'Fat jar re-uploads 100 MB. Layered jar gets <b>cache hits</b> and rebuilds only 0.2 MB.',
  dockc_brk1: 'copy code before dependencies', dockc_q1: 'Application code moves to the bottom. One line changes. How much rebuilds?',
  dockc_o11: '0.2 MB', dockc_o12: 'About 101 MB', dockc_o13: 'Nothing',
  dockc_f11: 'The code layer now sits below the dependency layers.',
  dockc_f12: 'The code layer misses, so every layer above it rebuilds too.',
  dockc_out1: '⚠️ 100.7 MB rebuilt for a one-line change.',
  dockc_why1: 'A changed layer invalidates all layers above it. Put stable things first.',
  dockc_brk2: 'update the base image', dockc_q2: 'FROM points to a newer image. Which layers rebuild?',
  dockc_o21: 'Only FROM', dockc_o22: 'Every layer', dockc_o23: 'Only the code',
  dockc_f21: 'The bottom layer, FROM, is different now.',
  dockc_f22: 'Everything above the changed base rebuilds, in both images.',
  dockc_out2: '⚠️ Full rebuild in both images.',
  dockc_why2: 'All layers sit on the base image, so layering cannot save you here.',
  dockc_t_layer: '<b>Layer</b>: the saved result of one Dockerfile line.',
  dockc_t_hit: '<b>Cache hit</b>: same line, same files, so Docker reuses it.',
  dockc_t_base: '<b>Base image</b>: the FROM image everything stacks on.',
  dockc_t_layered: '<b>Layered jar</b>: dependencies and your code copied separately.'
}, {
  dockc_title: 'Docker layer cache', dockc_goal: 'Xem Docker build lại layer nào sau một thay đổi.',
  dockc_s1: 'Build', dockc_s2: 'Sửa code', dockc_s3: 'Build lại',
  dockc_b1: 'Build cả hai image', dockc_b2: 'Sửa một dòng code', dockc_b3: 'Build lại cả hai image',
  dockc_fat: 'Fat jar', dockc_layered: 'Jar chia layer', dockc_bad: 'Copy code trước',
  dockc_none: 'chưa build', dockc_built: '✓ đã build', dockc_changed: '✎ input đổi', dockc_hit: 'cache hit', dockc_miss: 'build lại',
  dockc_total: 'Build lại: {n} MB', dockc_codechg: 'Đã đổi: một dòng code Java', dockc_basechg: 'Đã đổi: base image mới hơn',
  dockc_order: 'Đọc từ dưới lên. Kích thước minh hoạ.',
  dockc_c0: 'Cùng một app, hai Dockerfile. Mỗi instruction sẽ thành một <b>layer</b>.',
  dockc_c1: 'Mọi layer được lưu lại. Lần sau Docker có thể dùng lại.',
  dockc_c2: 'Thay đổi của bạn làm đổi input của một dòng COPY ở mỗi image.',
  dockc_c3: 'Fat jar upload lại 100 MB. Jar chia layer có <b>cache hit</b>, chỉ build lại 0.2 MB.',
  dockc_brk1: 'copy code trước dependency', dockc_q1: 'Code của app chuyển xuống dưới. Sửa một dòng. Build lại bao nhiêu?',
  dockc_o11: '0.2 MB', dockc_o12: 'Khoảng 101 MB', dockc_o13: 'Không gì cả',
  dockc_f11: 'Layer code giờ nằm dưới các layer dependency.',
  dockc_f12: 'Layer code miss, nên mọi layer phía trên cũng build lại.',
  dockc_out1: '⚠️ Build lại 100.7 MB chỉ vì sửa một dòng.',
  dockc_why1: 'Layer đổi làm hỏng cache mọi layer phía trên. Đặt thứ ít đổi trước.',
  dockc_brk2: 'đổi base image', dockc_q2: 'FROM trỏ tới image mới hơn. Layer nào build lại?',
  dockc_o21: 'Chỉ FROM', dockc_o22: 'Mọi layer', dockc_o23: 'Chỉ code',
  dockc_f21: 'Layer dưới cùng, FROM, giờ đã khác.',
  dockc_f22: 'Mọi thứ trên base mới đều build lại, ở cả hai image.',
  dockc_out2: '⚠️ Build lại toàn bộ ở cả hai image.',
  dockc_why2: 'Mọi layer đều nằm trên base image, chia layer không cứu được.',
  dockc_t_layer: '<b>Layer</b>: kết quả được lưu của một dòng Dockerfile.',
  dockc_t_hit: '<b>Cache hit</b>: dòng và file không đổi nên Docker dùng lại.',
  dockc_t_base: '<b>Base image</b>: image trong FROM, mọi layer nằm trên nó.',
  dockc_t_layered: '<b>Jar chia layer</b>: dependency và code được copy riêng.'
})

VIZ['docker-cache'] = function (el) {
  // [id, instruction, size MB, changes that alter its input]
  const from = ['from', 'FROM eclipse-temurin:21-jre', 70, ['base']]
  const deps = ['deps', 'COPY dependencies/', 100, []]
  const loader = ['loader', 'COPY spring-boot-loader/', 0.4, []]
  const snap = ['snap', 'COPY snapshot-dependencies/', 0.1, []]
  const app = ['app', 'COPY application/', 0.2, ['code']]
  const files = {
    fat: [from, ['jar', 'COPY app.jar', 100, ['code']]],
    layered: [from, deps, loader, snap, app],
    bad: [from, app, deps, loader, snap]
  }
  const results = (name, change) => {
    let miss = false
    return files[name].map(l => {
      if (!miss && !l[3].includes(change)) return 'hit'
      miss = true
      return 'miss'
    })
  }
  dgxLesson(el, {
    k: 'dockc', steps: ['s1', 's2', 's3'],
    init: () => ({ phase: 'none', change: 'code', right: 'layered' }),
    pic: (s, term, tx) => {
      const panel = name => {
        const res = results(name, s.change)
        let total = 0
        const rows = files[name].map((l, i) => {
          let st = s.phase
          if (s.phase === 'changed') st = l[3].includes(s.change) ? 'changed' : 'built'
          if (s.phase === 'rebuilt') { st = res[i]; if (st === 'miss') total += l[2] }
          const cls = { none: 'off', built: '', changed: 'warn', hit: 'ok', miss: 'bad' }[st]
          let label = tx(st)
          if (st === 'hit') label = '✓ ' + (name !== 'fat' && i === 1 ? term('hit', label) : label)
          if (st === 'miss') label = '✕ ' + label
          const code = name === 'layered' && i === 0 ? l[1].replace('FROM', term('base', 'FROM')) : l[1]
          return `<div class="dgx-box dgx-line ${cls}" data-k="${name}${l[0]}"><code>${code}</code><span class="dgx-sub">${l[2]} MB · ${label}</span></div>`
        }).reverse().join('')
        const head = name === 'layered' ? term('layered', tx(name)) : tx(name)
        return `<div class="dgx-panel" data-k="p${name}"><div class="dgx-h">${head}</div><div class="dgx-stack">${rows}</div>
          <div class="dgx-total" data-k="tot${name}">${s.phase === 'rebuilt' ? tx('total', { n: Math.round(total * 10) / 10 }) : '&nbsp;'}</div></div>`
      }
      const changed = s.phase === 'changed' || s.phase === 'rebuilt'
      return `<div class="dgx-line" style="margin-bottom:8px"><span class="dgx-sub">${tx('order')} ${term('layer', 'Layer ⓘ')}</span>${
        changed ? `<span class="vz-chip" data-k="chg">${tx(s.change === 'base' ? 'basechg' : 'codechg')}</span>` : ''}</div>
        <div class="dgx-row">${panel('fat')}${panel(s.right)}</div>`
    },
    flow: [
      { b: 'b1', step: 0, set: s => { s.phase = 'built' }, cap: 'c1', term: 'layer' },
      { b: 'b2', step: 1, set: s => { s.phase = 'changed' }, cap: 'c2' },
      { b: 'b3', step: 2, set: s => { s.phase = 'rebuilt' }, cap: 'c3', term: 'hit' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 1, why: 'why1', out: 'out1', tone: 'warn', frames: [
        { set: s => { s.right = 'bad'; s.change = 'code'; s.phase = 'changed' }, cap: 'f11' },
        { set: s => { s.phase = 'rebuilt' }, cap: 'f12' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 1, why: 'why2', out: 'out2', tone: 'warn', frames: [
        { set: s => { s.right = 'layered'; s.change = 'base'; s.phase = 'changed' }, cap: 'f21', term: 'base' },
        { set: s => { s.phase = 'rebuilt' }, cap: 'f22' }] }
    ]
  })
}

// ── 3. Spring bean lifecycle ─────────────────────────────────
vzI18n({
  bl_title: 'Bean lifecycle', bl_goal: 'Watch Spring build one bean, from blueprint to shutdown.',
  bl_s1: 'Blueprint', bl_s2: 'Build', bl_s3: 'Initialise', bl_s4: 'Use and stop',
  bl_b1: 'Read definitions', bl_b2: 'Call the constructor', bl_b3: 'Inject fields', bl_b4: 'Run @PostConstruct',
  bl_b5: 'Apply post-processors', bl_b6: 'Send a request', bl_b7: 'Shut down',
  bl_line: 'Spring\'s assembly line', bl_ctx: 'Inside the container',
  bl_a1: 'Read the', bl_def: 'bean definition', bl_a2: 'Run the constructor', bl_a3: 'Inject fields and setters',
  bl_a5: 'wraps the bean', bl_a6: 'Serve requests', bl_empty: 'Nothing yet.', bl_blue: 'Blueprint: PaymentService (no object)',
  bl_object: 'object', bl_dep: 'LedgerClient (needed first)', bl_depbad: '✕ LedgerClient: no such bean',
  bl_fields: 'fields set', bl_inited: 'init done', bl_proxyl: 'proxy', bl_intx: 'adds the transaction',
  bl_others: 'Other beans receive:', bl_none: 'nothing', bl_raw: 'raw object', bl_prox: 'the proxy', bl_failed: 'startup failed', bl_gone: 'destroyed',
  bl_caller: 'Caller → proxy → object ✓', bl_early: '@PostConstruct → this.charge()  @Transactional', bl_notx: '✕ no proxy yet → no transaction',
  bl_skipped: 'never runs',
  bl_c0: 'PaymentService is only a class in your code so far.',
  bl_c1: 'Spring records a <b>bean definition</b>: a blueprint. No object exists yet.',
  bl_c2: 'The constructor creates the <b>bean</b>. Its LedgerClient dependency was built first.',
  bl_c3: '@Autowired fields and setters are now filled in.',
  bl_c4: '<b>@PostConstruct</b> runs your setup on the raw object. There is no proxy yet.',
  bl_c5: 'A <b>BeanPostProcessor</b> wraps the object in a <b>proxy</b>, because it has @Transactional methods.',
  bl_c6: 'Outside calls enter the proxy, which starts a transaction, then calls your object.',
  bl_c7: 'Graceful shutdown calls <b>@PreDestroy</b>. A killed process never runs it.',
  bl_brk1: 'remove the LedgerClient bean', bl_q1: 'PaymentService needs LedgerClient, which is gone. What happens?',
  bl_o11: 'Starts, field is null', bl_o12: 'Startup fails', bl_o13: 'First request fails',
  bl_f11: 'Spring tries to build the dependency first and finds no bean.',
  bl_f12: 'The context closes. The application does not start.',
  bl_out1: '❌ UnsatisfiedDependencyException: startup stops.',
  bl_why1: 'Singletons are built at startup, so a missing required dependency fails early.',
  bl_brk2: 'call @Transactional inside @PostConstruct', bl_q2: '@PostConstruct calls a @Transactional method. Is there a transaction?',
  bl_o21: 'Yes', bl_o22: 'No', bl_o23: 'Startup fails',
  bl_f21: 'Back at @PostConstruct: only the raw object exists.',
  bl_f22: 'The call goes straight to the object, so nothing starts a transaction.',
  bl_out2: '⚠️ Runs without a transaction, with no error.',
  bl_why2: 'The proxy appears after @PostConstruct, and this.method() skips proxies anyway.',
  bl_t_def: '<b>Bean definition</b>: class, scope and dependencies. No object.',
  bl_t_bean: '<b>Bean</b>: an object that Spring creates and manages.',
  bl_t_bpp: '<b>BeanPostProcessor</b>: a hook that can change or wrap beans.',
  bl_t_proxy: '<b>Proxy</b>: a stand-in that adds behaviour, then delegates.',
  bl_t_post: '<b>@PostConstruct</b>: your setup method, run once after injection.',
  bl_t_pre: '<b>@PreDestroy</b>: your cleanup method for graceful shutdown.'
}, {
  bl_title: 'Vòng đời bean', bl_goal: 'Xem Spring tạo một bean, từ bản thiết kế đến shutdown.',
  bl_s1: 'Bản thiết kế', bl_s2: 'Tạo object', bl_s3: 'Khởi tạo', bl_s4: 'Dùng và dừng',
  bl_b1: 'Đọc definition', bl_b2: 'Gọi constructor', bl_b3: 'Inject field', bl_b4: 'Chạy @PostConstruct',
  bl_b5: 'Áp dụng post-processor', bl_b6: 'Gửi một request', bl_b7: 'Shutdown',
  bl_line: 'Dây chuyền của Spring', bl_ctx: 'Bên trong container',
  bl_a1: 'Đọc', bl_def: 'bean definition', bl_a2: 'Chạy constructor', bl_a3: 'Inject field và setter',
  bl_a5: 'bọc bean', bl_a6: 'Phục vụ request', bl_empty: 'Chưa có gì.', bl_blue: 'Bản thiết kế: PaymentService (chưa có object)',
  bl_object: 'object', bl_dep: 'LedgerClient (cần có trước)', bl_depbad: '✕ LedgerClient: không có bean',
  bl_fields: 'đã gán field', bl_inited: 'đã init', bl_proxyl: 'proxy', bl_intx: 'thêm transaction',
  bl_others: 'Bean khác nhận được:', bl_none: 'chưa gì', bl_raw: 'object gốc', bl_prox: 'proxy', bl_failed: 'khởi động thất bại', bl_gone: 'đã hủy',
  bl_caller: 'Caller → proxy → object ✓', bl_early: '@PostConstruct → this.charge()  @Transactional', bl_notx: '✕ chưa có proxy → không có transaction',
  bl_skipped: 'không bao giờ chạy',
  bl_c0: 'Lúc này PaymentService mới chỉ là một class trong code.',
  bl_c1: 'Spring ghi lại <b>bean definition</b>: bản thiết kế. Chưa có object nào.',
  bl_c2: 'Constructor tạo ra <b>bean</b>. Dependency LedgerClient được tạo trước.',
  bl_c3: 'Các field và setter @Autowired giờ đã được gán.',
  bl_c4: '<b>@PostConstruct</b> chạy phần setup trên object gốc. Chưa có proxy.',
  bl_c5: '<b>BeanPostProcessor</b> bọc object trong một <b>proxy</b> vì có method @Transactional.',
  bl_c6: 'Lời gọi từ ngoài đi vào proxy, proxy mở transaction rồi gọi object.',
  bl_c7: 'Shutdown êm sẽ gọi <b>@PreDestroy</b>. Process bị kill không bao giờ chạy nó.',
  bl_brk1: 'xóa bean LedgerClient', bl_q1: 'PaymentService cần LedgerClient, nhưng nó đã biến mất. Chuyện gì xảy ra?',
  bl_o11: 'Chạy, field bị null', bl_o12: 'Khởi động thất bại', bl_o13: 'Request đầu tiên lỗi',
  bl_f11: 'Spring cố tạo dependency trước và không tìm thấy bean.',
  bl_f12: 'Context đóng lại. Ứng dụng không khởi động.',
  bl_out1: '❌ UnsatisfiedDependencyException: dừng khởi động.',
  bl_why1: 'Singleton được tạo lúc khởi động nên thiếu dependency bắt buộc là lỗi ngay.',
  bl_brk2: 'gọi @Transactional trong @PostConstruct', bl_q2: '@PostConstruct gọi method @Transactional. Có transaction không?',
  bl_o21: 'Có', bl_o22: 'Không', bl_o23: 'Khởi động thất bại',
  bl_f21: 'Quay lại @PostConstruct: mới chỉ có object gốc.',
  bl_f22: 'Lời gọi đi thẳng vào object, không gì mở transaction cả.',
  bl_out2: '⚠️ Chạy không có transaction mà không báo lỗi.',
  bl_why2: 'Proxy xuất hiện sau @PostConstruct, và this.method() vốn cũng bỏ qua proxy.',
  bl_t_def: '<b>Bean definition</b>: class, scope, dependency. Chưa có object.',
  bl_t_bean: '<b>Bean</b>: object do Spring tạo và quản lý.',
  bl_t_bpp: '<b>BeanPostProcessor</b>: hook có thể sửa hoặc bọc bean.',
  bl_t_proxy: '<b>Proxy</b>: object đứng thay, thêm hành vi rồi gọi tiếp.',
  bl_t_post: '<b>@PostConstruct</b>: method setup, chạy một lần sau khi inject.',
  bl_t_pre: '<b>@PreDestroy</b>: method dọn dẹp khi shutdown êm.'
})

VIZ['bean-lifecycle'] = function (el) {
  dgxLesson(el, {
    k: 'bl', steps: ['s1', 's2', 's3', 's4'], ms: 1600,
    init: () => ({ n: 0, brk: null, stopped: false }),
    pic: (s, term, tx) => {
      const labels = [
        `${tx('a1')} ${term('def', tx('def'))}`, tx('a2'), tx('a3'), term('post', '@PostConstruct'),
        `${term('bpp', 'BeanPostProcessor')} ${tx('a5')}`, tx('a6'), term('pre', '@PreDestroy')]
      const rows = labels.map((l, i) => {
        const n = i + 1
        if (n > s.n) return ''
        let cls = n === s.n ? 'info' : 'ok', mark = n === s.n ? '▶' : '✓'
        if (s.brk === 'missing' && n === 2) { cls = 'bad'; mark = '✕' }
        if (s.brk === 'early' && n === 4) { cls = 'warn'; mark = '⚠' }
        return `<div class="dgx-box ${cls}" data-k="st${n}">${mark} ${l}</div>`
      }).join('')
      const failed = s.brk === 'missing' && s.n >= 2
      const built = s.n >= 2 && !failed
      const gone = s.n >= 7
      let box = ''
      if (s.n >= 1) box += `<div class="dgx-box off" data-k="blue">📋 ${tx('blue')}</div>`
      if (s.n >= 2) box += `<div class="dgx-box ${failed ? 'bad' : 'ok'}" data-k="dep">${failed ? tx('depbad') : '● ' + tx('dep')}</div>`
      if (built) {
        const obj = `<div class="dgx-box ${gone ? 'off' : 'info'}" data-k="obj">● <b>PaymentService</b> ${term('bean', tx('object'))}${
          s.n >= 3 ? ' · ' + tx('fields') : ''}${s.n >= 4 && !s.brk ? ' · ' + tx('inited') : ''}</div>`
        box += s.n >= 5 && !gone
          ? `<div class="dgx-box" data-k="proxy" style="border-style:dashed;border-color:var(--purple);background:var(--purple-bg)"><div style="margin-bottom:5px">⬚ ${term('proxy', tx('proxyl'))} · ${tx('intx')}</div>${obj}</div>`
          : obj
      }
      if (s.brk === 'early') box += `<div class="dgx-box warn" data-k="early"><code>${tx('early')}</code>${s.stopped ? `<br><strong>${tx('notx')}</strong>` : ''}</div>`
      if (s.n === 6) box += `<div class="dgx-box ok" data-k="req">${tx('caller')}</div>`
      const gets = failed ? (s.stopped ? 'failed' : 'none') : gone ? 'gone' : s.n >= 5 ? 'prox' : built ? 'raw' : 'none'
      return `<div class="dgx-row"><div class="dgx-panel"><div class="dgx-h">${tx('line')}</div><div class="dgx-stack">${rows || `<span class="dgx-sub">${tx('empty')}</span>`}</div></div>
        <div class="dgx-panel"><div class="dgx-h">${tx('ctx')}</div><div class="dgx-stack">${box || `<span class="dgx-sub">${tx('empty')}</span>`}
        <div class="dgx-line"><span>${tx('others')}</span><span class="vz-chip" data-k="gets">${tx(gets)}</span></div></div></div></div>`
    },
    flow: [
      { b: 'b1', step: 0, set: s => { s.n = 1 }, cap: 'c1', term: 'def' },
      { b: 'b2', step: 1, set: s => { s.n = 2 }, cap: 'c2', term: 'bean' },
      { b: 'b3', step: 2, set: s => { s.n = 3 }, cap: 'c3' },
      { b: 'b4', step: 2, set: s => { s.n = 4 }, cap: 'c4', term: 'post' },
      { b: 'b5', step: 2, set: s => { s.n = 5 }, cap: 'c5', term: 'proxy' },
      { b: 'b6', step: 3, set: s => { s.n = 6 }, cap: 'c6' },
      { b: 'b7', step: 3, set: s => { s.n = 7 }, cap: 'c7', term: 'pre' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 1, why: 'why1', out: 'out1', tone: 'bad', frames: [
        { set: s => { s.n = 2; s.brk = 'missing'; s.stopped = false }, cap: 'f11' },
        { set: s => { s.stopped = true }, cap: 'f12' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 1, why: 'why2', out: 'out2', tone: 'warn', frames: [
        { set: s => { s.n = 4; s.brk = 'early'; s.stopped = false }, cap: 'f21' },
        { set: s => { s.stopped = true }, cap: 'f22' }] }
    ]
  })
}

// ── 4. Memory leak ───────────────────────────────────────────
vzI18n({
  ml_title: 'Memory leak', ml_goal: 'Spot a leak: what stays after garbage collection?',
  ml_s1: 'Send traffic', ml_s2: 'Collect garbage', ml_s3: 'Compare floors',
  ml_b1: 'Send requests', ml_b2: 'Run full GC', ml_b3: 'Repeat three more times',
  ml_healthy: 'Healthy service', ml_leaky: 'Service with a static map', ml_big: 'Same leak, double heap',
  ml_used: 'used', ml_heap: 'Heap', ml_floor: 'floor', ml_after: 'after', ml_gc: 'full GC', ml_nofloor: 'no GC yet',
  ml_legend: '— heap used · ● left after GC · - - limit (-Xmx)',
  ml_path: '{root} → static map → {n} old requests', ml_root: 'GC root',
  ml_oom: 'OutOfMemoryError',
  ml_c0: 'A service starts. Its <b>heap</b> is capped at 256 MB.',
  ml_c1: 'Each request creates objects, so heap use climbs.',
  ml_c2: 'A <b>full GC</b> frees unreachable objects. What stays is the floor.',
  ml_c3: 'The floor stays at 60 MB every time: a healthy sawtooth.',
  ml_brk1: 'keep every request in a static map', ml_q1: 'Each request is also stored in a static map. The floor after GC will…',
  ml_o11: 'Stay flat', ml_o12: 'Climb', ml_o13: 'Drop',
  ml_f11: 'The map still points to old requests, so GC must keep them.',
  ml_f12: 'Each cycle leaves more behind: the floor climbs.',
  ml_f13: 'GC can free almost nothing: <b>OutOfMemoryError</b>.',
  ml_out1: '❌ Memory leak: the floor climbed into the limit.',
  ml_why1: 'Objects reachable from a GC root are never garbage.',
  ml_brk2: 'double the heap', ml_q2: 'Same leak with 512 MB. Does that fix it?',
  ml_o21: 'Yes', ml_o22: 'No, it crashes later', ml_o23: 'No, it crashes sooner',
  ml_f21: 'More room, and the floor climbs exactly as before.',
  ml_f22: 'The new room fills too. The crash only arrives later.',
  ml_out2: '❌ Still OutOfMemoryError, just later.',
  ml_why2: 'A bigger heap buys time. Remove the reference or bound the cache.',
  ml_t_heap: '<b>Heap</b>: memory for Java objects. -Xmx caps it.',
  ml_t_gc: '<b>Full GC</b>: a pause that frees unreachable objects.',
  ml_t_floor: '<b>Floor</b>: memory still used right after a full GC.',
  ml_t_root: '<b>GC root</b>: a starting reference, such as a static field.'
}, {
  ml_title: 'Memory leak', ml_goal: 'Phát hiện leak: sau garbage collection còn lại gì?',
  ml_s1: 'Gửi traffic', ml_s2: 'Dọn rác', ml_s3: 'So sánh đáy',
  ml_b1: 'Gửi request', ml_b2: 'Chạy full GC', ml_b3: 'Lặp lại thêm ba lần',
  ml_healthy: 'Service bình thường', ml_leaky: 'Service có static map', ml_big: 'Vẫn leak, heap gấp đôi',
  ml_used: 'đang dùng', ml_heap: 'Heap', ml_floor: 'đáy', ml_after: 'sau', ml_gc: 'full GC', ml_nofloor: 'chưa GC',
  ml_legend: '— heap đang dùng · ● còn lại sau GC · - - giới hạn (-Xmx)',
  ml_path: '{root} → static map → {n} request cũ', ml_root: 'GC root',
  ml_oom: 'OutOfMemoryError',
  ml_c0: 'Service khởi động. <b>Heap</b> bị giới hạn ở 256 MB.',
  ml_c1: 'Mỗi request tạo object, nên mức dùng heap tăng.',
  ml_c2: '<b>Full GC</b> giải phóng object unreachable. Phần còn lại là đáy.',
  ml_c3: 'Lần nào đáy cũng là 60 MB: răng cưa khỏe mạnh.',
  ml_brk1: 'giữ mọi request trong static map', ml_q1: 'Mỗi request còn được lưu vào static map. Đáy sau GC sẽ…',
  ml_o11: 'Giữ nguyên', ml_o12: 'Tăng dần', ml_o13: 'Giảm',
  ml_f11: 'Map vẫn trỏ tới request cũ nên GC buộc phải giữ.',
  ml_f12: 'Mỗi vòng để lại nhiều hơn: đáy tăng dần.',
  ml_f13: 'GC gần như không giải phóng được gì: <b>OutOfMemoryError</b>.',
  ml_out1: '❌ Memory leak: đáy tăng chạm giới hạn.',
  ml_why1: 'Object còn đi tới được từ GC root thì không bao giờ là rác.',
  ml_brk2: 'tăng gấp đôi heap', ml_q2: 'Vẫn leak đó với 512 MB. Có sửa được không?',
  ml_o21: 'Có', ml_o22: 'Không, sập muộn hơn', ml_o23: 'Không, sập sớm hơn',
  ml_f21: 'Rộng hơn, và đáy vẫn tăng y như trước.',
  ml_f22: 'Chỗ mới cũng đầy. Chỉ là sập muộn hơn.',
  ml_out2: '❌ Vẫn OutOfMemoryError, chỉ muộn hơn.',
  ml_why2: 'Heap lớn hơn chỉ mua thêm thời gian. Bỏ tham chiếu hoặc giới hạn cache.',
  ml_t_heap: '<b>Heap</b>: bộ nhớ cho object Java, giới hạn bởi -Xmx.',
  ml_t_gc: '<b>Full GC</b>: một lần dừng để giải phóng object unreachable.',
  ml_t_floor: '<b>Đáy (floor)</b>: bộ nhớ còn dùng ngay sau full GC.',
  ml_t_root: '<b>GC root</b>: tham chiếu gốc, ví dụ một static field.'
})

VIZ['mem-leak'] = function (el) {
  // A history point is [MB used, true when measured right after a full GC].
  const push = (h, ...pts) => pts.forEach(p => h.pts.push(p))
  const peak = v => [v, false], floor = v => [v, true]
  const chart = (h, slots, tx) => {
    const W = 240, H = 96, y = v => (H - 4 - v / h.max * (H - 14)).toFixed(1), x = i => (4 + i * (W - 8) / (slots - 1)).toFixed(1)
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-height:150px" role="img" aria-label="${vzEsc(tx('legend'))}">
      <line x1="0" x2="${W}" y1="${y(h.max)}" y2="${y(h.max)}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="5 4"/>
      <text x="${W - 2}" y="${Number(y(h.max)) + 11}" text-anchor="end" font-size="9" fill="var(--red)">-Xmx ${h.max} MB</text>
      <polyline points="${h.pts.map((p, i) => `${x(i)},${y(p[0])}`).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/>
      ${h.pts.map((p, i) => p[1] ? `<circle cx="${x(i)}" cy="${y(p[0])}" r="3.5" fill="var(--amber)"/>` : '').join('')}</svg>`
  }
  const panel = (key, h, slots, term, tx, lead) => {
    const last = h.pts[h.pts.length - 1], floors = h.pts.filter(p => p[1]).map(p => p[0])
    return `<div class="dgx-panel" data-k="${key}"><div class="dgx-h">${tx(key)}</div>${chart(h, slots, tx)}
      <div class="dgx-line" style="margin-top:6px"><span class="vz-chip" data-k="${key}u">${lead ? term('heap', tx('heap')) : tx('heap')} ${tx('used')}: ${last[0]} MB</span>
      <span class="vz-chip" data-k="${key}f">${lead ? term('floor', tx('floor')) : tx('floor')}: ${floors.length ? floors.slice(-4).join(' → ') + ' MB' : tx('nofloor')}</span></div>
      ${h.kept ? `<div class="dgx-box warn" data-k="${key}p" style="margin-top:8px">${tx('path', { root: term('root', tx('root')), n: h.kept })}</div>` : ''}
      ${h.oom ? `<div class="dgx-box bad" data-k="${key}o" style="margin-top:8px;font-weight:800">✕ ${tx('oom')}</div>` : ''}</div>`
  }
  const leakHist = max => ({ max, pts: [peak(60)], kept: 0, oom: false })
  dgxLesson(el, {
    k: 'ml', steps: ['s1', 's2', 's3'],
    init: () => ({ ok: { max: 256, pts: [peak(60)] }, leak: null, big: null, gc: false }),
    pic: (s, term, tx) => `<div class="dgx-line" style="margin-bottom:8px"><span class="dgx-sub">${tx('legend')}</span>${s.gc ? `<span class="vz-chip" data-k="gc">${tx('after')} ${term('gc', tx('gc'))}</span>` : ''}</div>
      <div class="dgx-row">${s.big ? '' : panel('healthy', s.ok, 9, term, tx, true)}${s.leak ? panel('leaky', s.leak, s.big ? 15 : 9, term, tx, !!s.big) : ''}${s.big ? panel('big', s.big, 15, term, tx, false) : ''}</div>`,
    flow: [
      { b: 'b1', step: 0, set: s => { push(s.ok, peak(210)); s.gc = false }, cap: 'c1', term: 'heap' },
      { b: 'b2', step: 1, set: s => { push(s.ok, floor(60)); s.gc = true }, cap: 'c2', term: 'floor' },
      { b: 'b3', step: 2, set: s => { push(s.ok, peak(210), floor(60), peak(210), floor(60), peak(210), floor(60)) }, cap: 'c3' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 1, why: 'why1', out: 'out1', tone: 'bad', frames: [
        { set: s => { s.leak = leakHist(256); push(s.leak, peak(210), floor(110)); s.leak.kept = 1000 }, cap: 'f11', term: 'root' },
        { set: s => { push(s.leak, peak(230), floor(160), peak(245), floor(210)); s.leak.kept = 3000 }, cap: 'f12' },
        { set: s => { push(s.leak, peak(256), floor(250)); s.leak.kept = 3800; s.leak.oom = true }, cap: 'f13' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 1, why: 'why2', out: 'out2', tone: 'bad', frames: [
        { set: s => {
          s.leak = leakHist(256); push(s.leak, peak(210), floor(110), peak(230), floor(160), peak(245), floor(210), peak(256), floor(250)); s.leak.kept = 3800; s.leak.oom = true
          s.big = leakHist(512); push(s.big, peak(210), floor(110), peak(260), floor(160), peak(310), floor(210), peak(360), floor(260)); s.big.kept = 4000
        }, cap: 'f21' },
        { set: s => { push(s.big, peak(430), floor(330), peak(490), floor(420), peak(512), floor(505)); s.big.kept = 8900; s.big.oom = true }, cap: 'f22' }] }
    ]
  })
}

// ── 5. HTTP head-of-line blocking ────────────────────────────
vzI18n({
  hh_title: 'Head-of-line blocking', hh_goal: 'Lose one packet: which responses must wait?',
  hh_s1: 'First packets', hh_s2: 'More packets', hh_s3: 'Finish',
  hh_b1: 'Send 3 packets', hh_b2: 'Send 3 more', hh_b3: 'Send the last 3',
  hh_h1: 'one at a time', hh_h2a: 'streams over', hh_h3a: 'streams over',
  hh_legend: '✓ delivered · ⏸ waiting · ✕ lost · ○ not sent', hh_legend0: 'Three responses A, B, C of 3 packets each.',
  hh_conn: 'connection', hh_stream: 'stream', hh_count: '{n} of 3 responses done',
  hh_wait: '{who} must wait', hh_slow: 'server is slow on A', hh_late: 'finished last',
  hh_c0: 'Each protocol uses one <b>connection</b> to send responses A, B and C.',
  hh_c1: 'HTTP/1.1 finishes A first. HTTP/2 and HTTP/3 mix <b>streams</b> A, B, C.',
  hh_c2: 'HTTP/1.1 has now sent A and B. The others progress all three together.',
  hh_c3: 'No loss, so all three protocols deliver everything.',
  hh_brk1: 'lose packet A2', hh_q1: 'Packet A2 is lost. Which protocol still delivers B and C meanwhile?',
  hh_o11: 'HTTP/1.1', hh_o12: 'HTTP/2', hh_o13: 'HTTP/3',
  hh_f11: 'Packet A2 is lost on the way.',
  hh_f12: '<b>Head-of-line blocking</b>: HTTP/2 holds B and C although they arrived. HTTP/3 delivers them.',
  hh_f13: 'A2 is sent again. HTTP/1.1 only now starts B and C.',
  hh_f14: 'Everything arrives, but only HTTP/3 never delayed B and C.',
  hh_out1: '✅ Only HTTP/3 kept B and C moving.',
  hh_why1: 'TCP delivers bytes in order; QUIC orders each stream separately.',
  hh_brk2: 'server is slow on A', hh_q2: 'No loss, but response A takes long to prepare. Where do B and C wait?',
  hh_o21: 'HTTP/1.1 only', hh_o22: 'HTTP/2 only', hh_o23: 'All three',
  hh_f21: 'HTTP/1.1 must answer in order, so B and C wait. The others send them.',
  hh_f22: 'A is ready at last and everything completes.',
  hh_out2: '⚠️ HTTP/1.1: one slow response blocks the next ones.',
  hh_why2: 'HTTP/2 and HTTP/3 let any ready stream send first.',
  hh_t_conn: '<b>Connection</b>: one network pipe that requests share.',
  hh_t_stream: '<b>Stream</b>: one request and response lane inside a connection.',
  hh_t_tcp: '<b>TCP</b>: delivers bytes in order; a gap stalls everything behind.',
  hh_t_quic: '<b>QUIC</b>: HTTP/3 transport that orders each stream separately.',
  hh_t_hol: '<b>Head-of-line blocking</b>: the item in front stalls all behind.'
}, {
  hh_title: 'Head-of-line blocking', hh_goal: 'Mất một packet: response nào phải chờ?',
  hh_s1: 'Packet đầu', hh_s2: 'Thêm packet', hh_s3: 'Hoàn tất',
  hh_b1: 'Gửi 3 packet', hh_b2: 'Gửi thêm 3', hh_b3: 'Gửi 3 packet cuối',
  hh_h1: 'lần lượt từng cái', hh_h2a: 'stream trên', hh_h3a: 'stream trên',
  hh_legend: '✓ đã giao · ⏸ đang chờ · ✕ bị mất · ○ chưa gửi', hh_legend0: 'Ba response A, B, C, mỗi cái 3 packet.',
  hh_conn: 'connection', hh_stream: 'stream', hh_count: 'Xong {n} / 3 response',
  hh_wait: '{who} phải chờ', hh_slow: 'server chậm ở A', hh_late: 'xong sau cùng',
  hh_c0: 'Mỗi protocol dùng một <b>connection</b> để gửi response A, B và C.',
  hh_c1: 'HTTP/1.1 làm xong A trước. HTTP/2 và HTTP/3 trộn các <b>stream</b> A, B, C.',
  hh_c2: 'HTTP/1.1 giờ đã gửi A và B. Hai cái kia tiến cả ba cùng lúc.',
  hh_c3: 'Không mất gói, nên cả ba protocol giao đủ mọi thứ.',
  hh_brk1: 'làm mất packet A2', hh_q1: 'Packet A2 bị mất. Trong lúc đó protocol nào vẫn giao được B và C?',
  hh_o11: 'HTTP/1.1', hh_o12: 'HTTP/2', hh_o13: 'HTTP/3',
  hh_f11: 'Packet A2 bị mất trên đường.',
  hh_f12: '<b>Head-of-line blocking</b>: HTTP/2 giữ B và C dù đã tới. HTTP/3 giao ngay.',
  hh_f13: 'A2 được gửi lại. Giờ HTTP/1.1 mới bắt đầu B và C.',
  hh_f14: 'Mọi thứ đều tới, nhưng chỉ HTTP/3 không làm B và C bị trễ.',
  hh_out1: '✅ Chỉ HTTP/3 giữ cho B và C chạy tiếp.',
  hh_why1: 'TCP giao byte theo thứ tự; QUIC sắp thứ tự riêng từng stream.',
  hh_brk2: 'server chậm ở A', hh_q2: 'Không mất gói, nhưng response A chuẩn bị lâu. B và C phải chờ ở đâu?',
  hh_o21: 'Chỉ HTTP/1.1', hh_o22: 'Chỉ HTTP/2', hh_o23: 'Cả ba',
  hh_f21: 'HTTP/1.1 phải trả lời theo thứ tự nên B, C chờ. Hai cái kia gửi luôn.',
  hh_f22: 'Cuối cùng A cũng sẵn sàng và mọi thứ hoàn tất.',
  hh_out2: '⚠️ HTTP/1.1: một response chậm chặn các response sau.',
  hh_why2: 'HTTP/2 và HTTP/3 cho phép stream nào sẵn sàng gửi trước.',
  hh_t_conn: '<b>Connection</b>: một đường ống mạng mà các request dùng chung.',
  hh_t_stream: '<b>Stream</b>: một làn request/response bên trong connection.',
  hh_t_tcp: '<b>TCP</b>: giao byte đúng thứ tự; thiếu một đoạn là dừng hết.',
  hh_t_quic: '<b>QUIC</b>: transport của HTTP/3, sắp thứ tự riêng từng stream.',
  hh_t_hol: '<b>Head-of-line blocking</b>: thứ đứng đầu chặn mọi thứ phía sau.'
})

VIZ['http-hol'] = function (el) {
  // One string per response A/B/C, one char per packet: d delivered, h held, x lost, o not sent.
  const IDS = ['A', 'B', 'C']
  const lanes = (a, b, c) => [a, b, c]
  const all = v => ({ h1: v, h2: v, h3: v })
  const CELL = { d: ['ok', '✓'], h: ['warn', '⏸'], x: ['bad', '✕'], o: ['off', '○'] }
  dgxLesson(el, {
    k: 'hh', steps: ['s1', 's2', 's3'], frameMs: 1700,
    init: () => Object.assign(all(lanes('ooo', 'ooo', 'ooo')), { note: {}, slow: false, hol: false, sent: false }),
    pic: (s, term, tx) => {
      const sub = {
        h1: tx('h1') + ' · ' + term('conn', tx('conn')),
        h2: tx('h2a') + ' ' + term('tcp', 'TCP'),
        h3: tx('h3a') + ' ' + term('quic', 'QUIC')
      }
      const panel = (p, name) => {
        const rows = s[p].map((str, i) => `<div style="display:flex;gap:4px;align-items:center;margin-top:5px"><b style="width:14px">${IDS[i]}</b>${
          str.split('').map((c, j) => `<span class="dgx-box ${CELL[c][0]}" data-k="${p}${i}${j}" style="flex:1;text-align:center;padding:4px 0;font-size:11.5px;white-space:nowrap">${CELL[c][1]} ${IDS[i]}${j + 1}</span>`).join('')}</div>`).join('')
        const n = s[p].filter(x => x === 'ddd').length
        const note = s.note[p]
        return `<div class="dgx-panel" style="flex-basis:180px" data-k="p${p}"><div class="dgx-h">${name}<br><span class="dgx-sub">${sub[p]}</span></div>${rows}
          <div class="dgx-total" data-k="n${p}">${tx('count', { n })}</div>
          ${note ? `<div class="vz-chip" data-k="w${p}" style="margin-top:4px">⏸ ${tx(note[0], { who: note[1] })}</div>` : ''}</div>`
      }
      return `<div class="dgx-line" style="margin-bottom:8px"><span class="dgx-sub">${s.sent ? tx('legend') : tx('legend0')} ${term('stream', tx('stream') + ' ⓘ')}</span>${
        s.hol ? `<span class="vz-chip" data-k="hol">${term('hol', 'Head-of-line blocking')}</span>` : ''}${s.slow ? `<span class="vz-chip" data-k="slow">🐢 ${tx('slow')}</span>` : ''}</div>
        <div class="dgx-row">${panel('h1', 'HTTP/1.1')}${panel('h2', 'HTTP/2')}${panel('h3', 'HTTP/3')}</div>`
    },
    flow: [
      { b: 'b1', step: 0, set: s => { s.sent = true; s.h1 = lanes('ddd', 'ooo', 'ooo'); s.h2 = s.h3 = lanes('doo', 'doo', 'doo') }, cap: 'c1', term: 'stream' },
      { b: 'b2', step: 1, set: s => { s.h1 = lanes('ddd', 'ddd', 'ooo'); s.h2 = s.h3 = lanes('ddo', 'ddo', 'ddo') }, cap: 'c2' },
      { b: 'b3', step: 2, set: s => { s.h1 = s.h2 = s.h3 = lanes('ddd', 'ddd', 'ddd') }, cap: 'c3' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 2, why: 'why1', out: 'out1', tone: 'ok', frames: [
        { set: s => { s.h1 = lanes('dxo', 'ooo', 'ooo'); s.h2 = s.h3 = lanes('dxo', 'doo', 'doo'); s.note = {}; s.slow = false; s.hol = false }, cap: 'f11' },
        { set: s => { s.h1 = lanes('dxh', 'ooo', 'ooo'); s.h2 = lanes('dxh', 'dhh', 'dhh'); s.h3 = lanes('dxh', 'ddd', 'ddd'); s.note = { h1: ['wait', 'B, C'], h2: ['wait', 'A, B, C'], h3: ['wait', 'A'] }; s.hol = true }, cap: 'f12', term: 'hol' },
        { set: s => { s.h1 = lanes('ddd', 'doo', 'ooo'); s.h2 = s.h3 = lanes('ddd', 'ddd', 'ddd'); s.note = { h1: ['wait', 'B, C'] } }, cap: 'f13' },
        { set: s => { s.h1 = lanes('ddd', 'ddd', 'ddd'); s.note = {} }, cap: 'f14' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 0, why: 'why2', out: 'out2', tone: 'warn', frames: [
        { set: s => { s.h1 = lanes('ooo', 'ooo', 'ooo'); s.h2 = s.h3 = lanes('ooo', 'ddd', 'ddd'); s.note = { h1: ['wait', 'B, C'] }; s.slow = true; s.hol = false }, cap: 'f21' },
        { set: s => { s.h1 = s.h2 = s.h3 = lanes('ddd', 'ddd', 'ddd'); s.note = {} }, cap: 'f22' }] }
    ]
  })
}

// ── 6. Network partition: CP vs AP ───────────────────────────
vzI18n({
  cappart_title: 'CP vs AP', cappart_goal: 'Cut the network and compare two database choices.',
  cappart_s1: 'Withdraw', cappart_s2: 'Read a replica',
  cappart_b1: 'Withdraw 20 at N1', cappart_b2: 'Read the balance at N3',
  cappart_cp: 'CP: needs a majority', cappart_ap: 'AP: every node answers', cappart_bal: 'balance', cappart_stale: 'stale',
  cappart_linked: 'linked', cappart_cutl: 'cut', cappart_paid: 'Cash paid out: {n}', cappart_start: 'Account holds 100.',
  cappart_replica: 'replica', cappart_quorum: 'quorum', cappart_part: 'network partition', cappart_copies: 'Three copies, each a',
  cappart_w20: 'N1: withdraw 20 ✓ copied to N2, N3', cappart_r80: 'N3: read → 80 ✓',
  cappart_w80: 'N1: withdraw 80 ✓ (N1 + N2 agree)', cappart_ref: 'N3: withdraw 80 ✕ refused, no {q}', cappart_acc: 'N3: withdraw 80 ✓ accepted',
  cappart_copy: 'N3 copies the majority history ✓', cappart_two: 'Two different histories ⚠', cappart_lww: 'Newest write wins: one withdrawal record dropped ✕',
  cappart_c0: 'Two clusters hold the same account. Each node keeps a <b>replica</b>.',
  cappart_c1: 'The write is copied to every node, so both clusters agree.',
  cappart_c2: 'With a healthy network, CP and AP answer the same.',
  cappart_brk1: 'cut off node N3', cappart_q1: 'N3 is cut off. N1 pays 80, then N3 gets the same request. Who pays twice?',
  cappart_o11: 'CP', cappart_o12: 'AP', cappart_o13: 'Neither',
  cappart_f11: 'A <b>network partition</b>: N3 runs, but cannot hear N1 or N2.',
  cappart_f12: 'N1 and N2 are a majority, so the withdrawal works. N3 still shows 80.',
  cappart_f13: '<b>CP</b> refuses at N3. <b>AP</b> trusts its stale 80 and pays again.',
  cappart_out1: '⚠️ AP paid 180 from 100. CP refused one customer.',
  cappart_why1: 'CAP: during a partition you choose consistency or availability.',
  cappart_brk2: 'heal the network', cappart_q2: 'N3 reconnects. What does AP do with its two histories?',
  cappart_o21: 'Keeps both safely', cappart_o22: 'Silently drops one', cappart_o23: 'Returns the money',
  cappart_f21: 'The link returns. CP simply catches up; AP finds a conflict.',
  cappart_f22: 'Last-write-wins keeps one history. The other payment vanishes from records.',
  cappart_out2: '❌ AP: 180 paid out, but its records show only 100.',
  cappart_why2: 'Healing cannot undo cash. Money needs CP or explicit reconciliation.',
  cappart_t_replica: '<b>Replica</b>: a node holding its own copy of data.',
  cappart_t_quorum: '<b>Quorum</b>: the majority of nodes that must agree.',
  cappart_t_part: '<b>Network partition</b>: nodes run but cannot hear each other.',
  cappart_t_cp: '<b>CP</b>: refuse requests rather than answer wrongly.',
  cappart_t_ap: '<b>AP</b>: keep answering, even with stale data.'
}, {
  cappart_title: 'CP vs AP', cappart_goal: 'Cắt network và so sánh hai lựa chọn của database.',
  cappart_s1: 'Rút tiền', cappart_s2: 'Đọc replica',
  cappart_b1: 'Rút 20 tại N1', cappart_b2: 'Đọc số dư tại N3',
  cappart_cp: 'CP: cần đa số', cappart_ap: 'AP: node nào cũng trả lời', cappart_bal: 'số dư', cappart_stale: 'dữ liệu cũ',
  cappart_linked: 'nối', cappart_cutl: 'đứt', cappart_paid: 'Tiền mặt đã chi: {n}', cappart_start: 'Account có 100.',
  cappart_replica: 'replica', cappart_quorum: 'quorum', cappart_part: 'network partition', cappart_copies: 'Ba bản sao, mỗi cái là một',
  cappart_w20: 'N1: rút 20 ✓ chép sang N2, N3', cappart_r80: 'N3: đọc → 80 ✓',
  cappart_w80: 'N1: rút 80 ✓ (N1 + N2 đồng ý)', cappart_ref: 'N3: rút 80 ✕ từ chối, không đủ {q}', cappart_acc: 'N3: rút 80 ✓ chấp nhận',
  cappart_copy: 'N3 chép lịch sử của đa số ✓', cappart_two: 'Hai lịch sử khác nhau ⚠', cappart_lww: 'Bản ghi mới nhất thắng: mất một bản ghi rút tiền ✕',
  cappart_c0: 'Hai cluster giữ cùng một account. Mỗi node giữ một <b>replica</b>.',
  cappart_c1: 'Bản ghi được chép sang mọi node, nên hai cluster giống nhau.',
  cappart_c2: 'Khi network khỏe, CP và AP trả lời y như nhau.',
  cappart_brk1: 'cô lập node N3', cappart_q1: 'N3 bị cô lập. N1 chi 80, rồi N3 nhận yêu cầu tương tự. Bên nào chi hai lần?',
  cappart_o11: 'CP', cappart_o12: 'AP', cappart_o13: 'Không bên nào',
  cappart_f11: '<b>Network partition</b>: N3 vẫn chạy nhưng không nghe được N1, N2.',
  cappart_f12: 'N1 và N2 là đa số nên rút tiền được. N3 vẫn hiện 80.',
  cappart_f13: '<b>CP</b> từ chối ở N3. <b>AP</b> tin số 80 cũ và chi thêm lần nữa.',
  cappart_out1: '⚠️ AP chi 180 từ 100. CP từ chối một khách.',
  cappart_why1: 'CAP: khi partition, bạn chọn consistency hoặc availability.',
  cappart_brk2: 'nối lại network', cappart_q2: 'N3 kết nối lại. AP làm gì với hai lịch sử?',
  cappart_o21: 'Giữ an toàn cả hai', cappart_o22: 'Âm thầm bỏ một cái', cappart_o23: 'Tự hoàn tiền',
  cappart_f21: 'Đường truyền trở lại. CP chỉ cần chép bù; AP gặp xung đột.',
  cappart_f22: 'Last-write-wins giữ một lịch sử. Lần chi kia biến mất khỏi sổ.',
  cappart_out2: '❌ AP: đã chi 180, nhưng sổ chỉ ghi 100.',
  cappart_why2: 'Nối lại mạng không lấy lại được tiền. Tiền cần CP hoặc đối soát.',
  cappart_t_replica: '<b>Replica</b>: node giữ một bản sao dữ liệu riêng.',
  cappart_t_quorum: '<b>Quorum</b>: đa số node phải đồng ý.',
  cappart_t_part: '<b>Network partition</b>: node vẫn chạy nhưng không liên lạc được.',
  cappart_t_cp: '<b>CP</b>: thà từ chối request còn hơn trả lời sai.',
  cappart_t_ap: '<b>AP</b>: vẫn trả lời, dù dữ liệu có thể cũ.'
})

VIZ['cap-partition'] = function (el) {
  const side = () => ({ bal: [100, 100, 100], log: [], paid: 0 })
  const both = (s, fn) => { fn(s.cp); fn(s.ap) }
  dgxLesson(el, {
    k: 'cappart', steps: ['s1', 's2'], frameMs: 1900,
    init: () => ({ cut: false, cp: side(), ap: side() }),
    pic: (s, term, tx) => {
      const panel = key => {
        const c = s[key], lead = key === 'cp'
        const node = (i, cls) => `<div class="dgx-box ${cls}" data-k="${key}n${i}" style="flex:1;text-align:center;padding:6px 2px"><b>N${i + 1}</b><br><span style="font-size:11.5px">${tx('bal')}</span><br><b style="font-size:16px">${c.bal[i]}</b></div>`
        const stale = s.cut && c.bal[2] !== c.bal[0]
        const link = `<div data-k="${key}link" style="align-self:center;text-align:center;font-size:11px;font-weight:800;min-width:40px;color:var(--${s.cut ? 'red' : 'green'})">${s.cut ? '✂<br>' + tx('cutl') : '⟷<br>' + tx('linked')}</div>`
        return `<div class="dgx-panel" data-k="p${key}"><div class="dgx-h">${term(key, key.toUpperCase())}${tx(key).slice(2)}</div>
          <div style="display:flex;gap:5px">${node(0, 'info')}${node(1, 'info')}${link}${node(2, stale ? 'warn' : s.cut ? 'off' : 'info')}</div>
          ${stale ? `<div class="dgx-sub" style="text-align:right">⚠ N3 ${tx('stale')}</div>` : ''}
          <div class="dgx-stack" style="margin-top:8px">${c.log.length ? c.log.map((l, i) => `<div class="dgx-box ${l[1]}" data-k="${key}l${i}${l[0]}" style="font-size:12px">${tx(l[0], { q: term('quorum', tx('quorum')) })}</div>`).join('') : `<span class="dgx-sub">${tx('start')}</span>`}</div>
          <div class="dgx-total" data-k="${key}paid" style="color:var(--${c.paid > 100 ? 'red' : 'text'})">${tx('paid', { n: c.paid })}</div></div>`
      }
      return `<div class="dgx-line" style="margin-bottom:8px"><span class="dgx-sub">${tx('copies')} ${term('replica', tx('replica'))}.</span>${s.cut ? `<span class="vz-chip" data-k="part">✂ ${term('part', tx('part'))}</span>` : ''}</div>
        <div class="dgx-row">${panel('cp')}${panel('ap')}</div>`
    },
    flow: [
      { b: 'b1', step: 0, set: s => both(s, c => { c.bal = [80, 80, 80]; c.paid = 20; c.log = [['w20', 'ok']] }), cap: 'c1', term: 'replica' },
      { b: 'b2', step: 1, set: s => both(s, c => { c.log = [['w20', 'ok'], ['r80', 'ok']] }), cap: 'c2' }
    ],
    breaks: [
      { b: 'brk1', q: 'q1', opts: ['o11', 'o12', 'o13'], a: 1, why: 'why1', out: 'out1', tone: 'warn', frames: [
        { set: s => { s.cut = true; both(s, c => { c.log = [] }) }, cap: 'f11', term: 'part' },
        { set: s => both(s, c => { c.bal = [0, 0, 80]; c.paid = 100; c.log = [['w80', 'ok']] }), cap: 'f12' },
        { set: s => { s.cp.log.push(['ref', 'bad']); s.ap.bal = [0, 0, 0]; s.ap.paid = 180; s.ap.log.push(['acc', 'warn']) }, cap: 'f13', term: 'quorum' }] },
      { b: 'brk2', q: 'q2', opts: ['o21', 'o22', 'o23'], a: 1, why: 'why2', out: 'out2', tone: 'bad', needs: 0, keep: true, frames: [
        { set: s => { s.cut = false; s.cp.bal = [0, 0, 0]; s.cp.log = [['copy', 'ok']]; s.ap.log = [['two', 'warn']] }, cap: 'f21' },
        { set: s => { s.ap.log = [['lww', 'bad']] }, cap: 'f22' }] }
    ]
  })
}
