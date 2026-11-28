// ── DB / design diagram replacements ─────────────────────────
// db-partition: partition pruning, query by query.
// cap-partition: cut the network between replicas, compare CP and AP.

vzI18n({
  dbpart_title: 'Partition pruning: which monthly partitions get read?',
  dbpart_try: 'Pick a query and step through it. Then try the other queries, add the index, and insert a 2026 row.',
  dbpart_expect: 'Only a filter on created_at itself prunes. An index makes each visit cheap but does not reduce the visits.',
  dbpart_query: 'Query', dbpart_q_month: 'Filter on partition key (April)', dbpart_q_acct: 'Filter on account_id only', dbpart_q_func: "Function on the key: date_trunc('month', created_at)",
  dbpart_index: 'Index on account_id', dbpart_default: 'DEFAULT partition exists', dbpart_insert: 'Insert a row dated 2026-01-05',
  dbpart_visited: 'Partitions visited: {n} of 12', dbpart_skip: 'pruned', dbpart_seq: 'seq scan', dbpart_idx: 'index scan', dbpart_wait: 'candidate', dbpart_row: 'new row',
  dbpart_start: 'transactions_part has 12 monthly partitions. Press Step to send the query to the planner.',
  dbpart_s1_month: 'The WHERE clause constrains created_at, the partition key. The planner can compare it with each partition bound.',
  dbpart_s1_acct: 'The WHERE clause says nothing about created_at, so no partition bound can rule anything out.',
  dbpart_s1_func: 'The key is wrapped in a function. The bounds describe created_at, not date_trunc(...), so the planner cannot match them.',
  dbpart_s2_month: 'Planning time: 11 partitions cannot contain April rows and are removed from the plan before any row is read.',
  dbpart_s2_all: 'Planning time: nothing is removed. All 12 partitions stay in the plan.',
  dbpart_s3_month: 'Only the April partition is read. Without an index on account_id that is a scan of one month, about 1/12 of the data.',
  dbpart_s3_seq: 'Every partition is scanned in full: the whole table is read, plus planning overhead for 12 partitions.',
  dbpart_s3_idx: 'Each partition is searched through its own local index. Much cheaper, but still 12 index lookups, and the cost grows with the partition count.',
  dbpart_s3_funcidx: 'Every partition is scanned. The account_id index is useless because this query does not filter by account_id. Rewrite as a created_at range to get pruning back.',
  dbpart_ins_err: 'ERROR: no partition of relation "transactions_part" found for row. The insert fails. Create future partitions ahead of time.',
  dbpart_ins_ok: 'The row lands in the DEFAULT partition. No error, but rows pile up there unnoticed and adding the 2026 partition later requires checking and moving them.',
  cappart_title: 'Cut the network: CP vs AP',
  cappart_try: 'Step through in CP mode, then switch to AP and step again. Finally turn the partition off.',
  cappart_expect: 'CP refuses requests on the cut-off node. AP answers them with stale data and accepts a second withdrawal that should have failed.',
  cappart_mode: 'Mode', cappart_cp: 'CP (majority quorum)', cappart_ap: 'AP (every node answers)', cappart_cut: 'Inject network partition',
  cappart_node: 'Node', cappart_bal: 'balance', cappart_linked: 'Network: all nodes connected', cappart_split: 'Network: N3 is cut off from N1 and N2',
  cappart_paid: 'Total paid out: {n}', cappart_refused: 'refused', cappart_ok: 'accepted', cappart_stale: 'stale', cappart_log: 'Requests',
  cappart_start: 'One account with balance 100, copied on three nodes. Press Step.',
  cappart_s1_cut: 'The link to N3 breaks. All nodes are still running, but N3 cannot hear the others and cannot know what it is missing.',
  cappart_s1_ok: 'No partition in this run. The nodes keep replicating.',
  cappart_s2_cut: 'A client of N1 withdraws 80. N1 and N2 confirm (2 of 3, a majority). N3 never receives the change.',
  cappart_s2_ok: 'A client of N1 withdraws 80 and it replicates to all nodes. Waiting for replicas costs latency even without a failure: the "Else" in PACELC.',
  cappart_s3_cp: 'A client of N3 asks for the balance. N3 cannot reach a majority, so it returns an error: consistent, not available.',
  cappart_s3_ap: 'A client of N3 asks for the balance. N3 answers 100 from its old copy: available, but stale.',
  cappart_s3_ok: 'A client of N3 reads 20, the current value.',
  cappart_s4_cp: 'The client of N3 tries to withdraw 80. Refused: no majority. The customer must retry later.',
  cappart_s4_ap: 'The client of N3 withdraws 80. N3 sees 100 and accepts. 160 has now left an account that held 100.',
  cappart_s4_ok: 'The client of N3 tries to withdraw 80. Refused for insufficient funds, in either mode.',
  cappart_s5_cp: 'The network heals. N3 copies the majority history and shows 20. Nothing to reconcile; the price was refused requests.',
  cappart_s5_ap: 'The network heals with two conflicting histories. Last-write-wins keeps balance 20 and silently drops one withdrawal, although both were paid. Money needs reconciliation or CP.',
  cappart_s5_ok: 'Without a partition, CP and AP gave the same results here. The difference you would notice day to day is latency versus freshness.'
}, {
  dbpart_title: 'Partition pruning: partition theo tháng nào bị đọc?',
  dbpart_try: 'Chọn một query rồi bấm từng bước. Sau đó thử query khác, thêm index và insert một row năm 2026.',
  dbpart_expect: 'Chỉ filter trực tiếp trên created_at mới prune được. Index làm mỗi lần ghé rẻ hơn nhưng không giảm số lần ghé.',
  dbpart_query: 'Query', dbpart_q_month: 'Filter theo partition key (tháng 4)', dbpart_q_acct: 'Chỉ filter theo account_id', dbpart_q_func: "Hàm bọc key: date_trunc('month', created_at)",
  dbpart_index: 'Index trên account_id', dbpart_default: 'Có DEFAULT partition', dbpart_insert: 'Insert row ngày 2026-01-05',
  dbpart_visited: 'Số partition bị đọc: {n} / 12', dbpart_skip: 'đã prune', dbpart_seq: 'seq scan', dbpart_idx: 'index scan', dbpart_wait: 'ứng viên', dbpart_row: 'row mới',
  dbpart_start: 'transactions_part có 12 partition theo tháng. Bấm Bước để gửi query cho planner.',
  dbpart_s1_month: 'Mệnh đề WHERE ràng buộc created_at, chính là partition key. Planner so được với bound của từng partition.',
  dbpart_s1_acct: 'Mệnh đề WHERE không nói gì về created_at, nên không bound nào loại được partition nào.',
  dbpart_s1_func: 'Key bị bọc trong hàm. Bound mô tả created_at chứ không phải date_trunc(...), nên planner không đối chiếu được.',
  dbpart_s2_month: 'Lúc planning: 11 partition không thể chứa row tháng 4 và bị bỏ khỏi plan trước khi đọc row nào.',
  dbpart_s2_all: 'Lúc planning: không bỏ được gì. Cả 12 partition vẫn nằm trong plan.',
  dbpart_s3_month: 'Chỉ đọc partition tháng 4. Không có index trên account_id thì đó là scan một tháng, khoảng 1/12 dữ liệu.',
  dbpart_s3_seq: 'Mọi partition bị scan toàn bộ: đọc cả bảng, cộng thêm overhead planning cho 12 partition.',
  dbpart_s3_idx: 'Mỗi partition được tìm qua local index riêng. Rẻ hơn nhiều, nhưng vẫn là 12 lần index lookup, và chi phí tăng theo số partition.',
  dbpart_s3_funcidx: 'Mọi partition bị scan. Index account_id vô dụng vì query này không filter theo account_id. Viết lại thành khoảng created_at để prune được.',
  dbpart_ins_err: 'ERROR: no partition of relation "transactions_part" found for row. Insert thất bại. Hãy tạo trước các partition tương lai.',
  dbpart_ins_ok: 'Row rơi vào DEFAULT partition. Không lỗi, nhưng row dồn ở đó mà không ai biết, và sau này thêm partition 2026 sẽ phải kiểm tra và di chuyển chúng.',
  cappart_title: 'Cắt network: CP vs AP',
  cappart_try: 'Bấm từng bước ở chế độ CP, rồi chuyển sang AP và làm lại. Cuối cùng tắt partition.',
  cappart_expect: 'CP từ chối request ở node bị cô lập. AP trả dữ liệu cũ và chấp nhận lần rút thứ hai lẽ ra phải thất bại.',
  cappart_mode: 'Chế độ', cappart_cp: 'CP (majority quorum)', cappart_ap: 'AP (mọi node đều trả lời)', cappart_cut: 'Gây network partition',
  cappart_node: 'Node', cappart_bal: 'số dư', cappart_linked: 'Network: mọi node đang kết nối', cappart_split: 'Network: N3 bị tách khỏi N1 và N2',
  cappart_paid: 'Tổng tiền đã chi: {n}', cappart_refused: 'bị từ chối', cappart_ok: 'chấp nhận', cappart_stale: 'dữ liệu cũ', cappart_log: 'Request',
  cappart_start: 'Một account số dư 100, được sao trên ba node. Bấm Bước.',
  cappart_s1_cut: 'Đường tới N3 đứt. Mọi node vẫn chạy, nhưng N3 không nghe được các node khác và không biết mình đang thiếu gì.',
  cappart_s1_ok: 'Lần chạy này không có partition. Các node vẫn replicate.',
  cappart_s2_cut: 'Client của N1 rút 80. N1 và N2 xác nhận (2/3, đa số). N3 không bao giờ nhận được thay đổi.',
  cappart_s2_ok: 'Client của N1 rút 80 và thay đổi được replicate tới mọi node. Chờ replica tốn latency kể cả khi không có sự cố: chữ "Else" trong PACELC.',
  cappart_s3_cp: 'Client của N3 hỏi số dư. N3 không liên lạc được đa số nên trả lỗi: nhất quán, không available.',
  cappart_s3_ap: 'Client của N3 hỏi số dư. N3 trả 100 từ bản cũ: available nhưng stale.',
  cappart_s3_ok: 'Client của N3 đọc được 20, giá trị hiện tại.',
  cappart_s4_cp: 'Client của N3 thử rút 80. Bị từ chối: không có đa số. Khách phải thử lại sau.',
  cappart_s4_ap: 'Client của N3 rút 80. N3 thấy 100 nên chấp nhận. Giờ 160 đã rời khỏi account chỉ có 100.',
  cappart_s4_ok: 'Client của N3 thử rút 80. Bị từ chối vì không đủ số dư, ở cả hai chế độ.',
  cappart_s5_cp: 'Network hồi phục. N3 chép lịch sử của đa số và hiện 20. Không có gì phải đối soát; cái giá là các request bị từ chối.',
  cappart_s5_ap: 'Network hồi phục với hai lịch sử xung đột. Last-write-wins giữ số dư 20 và âm thầm bỏ một lần rút, dù cả hai đã được chi. Tiền cần đối soát hoặc CP.',
  cappart_s5_ok: 'Không có partition thì CP và AP cho kết quả giống nhau ở đây. Khác biệt bạn thấy hằng ngày là latency so với độ mới của dữ liệu.'
})

VIZ['db-partition'] = function (el) {
  const SQL = {
    month: "SELECT * FROM transactions_part\nWHERE created_at >= '2025-04-01'\n  AND created_at <  '2025-05-01';",
    acct: 'SELECT * FROM transactions_part\nWHERE account_id = 42;',
    func: "SELECT * FROM transactions_part\nWHERE date_trunc('month', created_at)\n      = '2025-04-01';"
  }
  let q = 'month', index = false, dflt = false, step = 0, inserted = false

  el.innerHTML = vzShell(t('dbpart_title'), `
    <label style="display:block;font-size:12px;margin-bottom:6px">${t('dbpart_query')}
      <select class="dbp-q" style="max-width:100%;font:inherit;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:4px">
        ${Object.keys(SQL).map(k => `<option value="${k}">${vzEsc(t('dbpart_q_' + k))}</option>`).join('')}
      </select></label>
    <label style="font-size:12px;margin-right:12px"><input type="checkbox" class="dbp-idx"> ${t('dbpart_index')}</label>
    <label style="font-size:12px"><input type="checkbox" class="dbp-def"> ${t('dbpart_default')}</label>
    <pre class="dbp-sql" style="white-space:pre-wrap;font-size:12px;background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:8px;margin:8px 0;color:var(--text)"></pre>
    <div class="dbp-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px"></div>
    <div class="dbp-count" style="font-weight:700;font-size:13px;margin-top:8px"></div>
    ${vzControls({ step: true })}
    <div class="vz-controls"><button class="viz-btn bad" data-vz="insert">${t('dbpart_insert')}</button></div>`,
    t('dbpart_try'), t('dbpart_expect'))

  const $ = s => el.querySelector(s)
  const box = (name, state, color) =>
    `<div style="border:2px ${state === t('dbpart_skip') ? 'dashed var(--border)' : 'solid var(--' + color + ')'};border-radius:6px;padding:5px;text-align:center;font-size:12px;background:var(--bg2);opacity:${state === t('dbpart_skip') ? 0.5 : 1}"><strong>${name}</strong><br>${state || '&nbsp;'}</div>`

  function render() {
    let visited = 0
    const cells = []
    for (let m = 1; m <= 12; m++) {
      let state = '', color = 'border'
      const pruned = q === 'month' && m !== 4
      if (step === 1) { state = t('dbpart_wait'); color = 'amber' }
      if (step >= 2) { state = pruned ? t('dbpart_skip') : t('dbpart_wait'); color = 'amber' }
      if (step >= 3 && !pruned) {
        const useIdx = index && q === 'acct'
        state = t(useIdx ? 'dbpart_idx' : 'dbpart_seq'); color = useIdx ? 'green' : q === 'month' ? 'blue' : 'red'
        visited++
      }
      cells.push(box('2025-' + String(m).padStart(2, '0'), state, color))
    }
    if (dflt) cells.push(box('DEFAULT', inserted ? t('dbpart_row') : '', inserted ? 'amber' : 'border'))
    $('.dbp-sql').textContent = SQL[q]
    $('.dbp-grid').innerHTML = cells.join('')
    $('.dbp-count').textContent = step >= 3 ? t('dbpart_visited').replace('{n}', visited) : ''
    let cap = 'dbpart_start'
    if (inserted) cap = dflt ? 'dbpart_ins_ok' : 'dbpart_ins_err'
    else if (step === 1) cap = 'dbpart_s1_' + q
    else if (step === 2) cap = q === 'month' ? 'dbpart_s2_month' : 'dbpart_s2_all'
    else if (step === 3) cap = q === 'month' ? 'dbpart_s3_month' : q === 'func' && index ? 'dbpart_s3_funcidx' : q === 'acct' && index ? 'dbpart_s3_idx' : 'dbpart_s3_seq'
    vzCaption(el, vzEsc(t(cap)))
  }

  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-vz]') : null
    if (!b) return
    const a = b.getAttribute('data-vz')
    if (a === 'step') { inserted = false; step = Math.min(step + 1, 3) }
    else if (a === 'insert') inserted = true
    else if (a === 'reset') { step = 0; inserted = false }
    render()
  })
  el.addEventListener('change', e => {
    const c = e.target && e.target.className
    if (c === 'dbp-q') { q = e.target.value; step = 0; inserted = false }
    else if (c === 'dbp-idx') index = e.target.checked
    else if (c === 'dbp-def') { dflt = e.target.checked; inserted = false }
    else return
    render()
  })
  render()
}

VIZ['cap-partition'] = function (el) {
  let mode = 'cp', cut = true, step = 0

  el.innerHTML = vzShell(t('cappart_title'), `
    <label style="font-size:12px;margin-right:12px">${t('cappart_mode')}
      <select class="cap-mode" style="font:inherit;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:4px">
        <option value="cp">${t('cappart_cp')}</option><option value="ap">${t('cappart_ap')}</option>
      </select></label>
    <label style="font-size:12px"><input type="checkbox" class="cap-cut" checked> ${t('cappart_cut')}</label>
    <div class="cap-net" style="font-weight:700;font-size:13px;margin:8px 0"></div>
    <div class="cap-nodes" style="display:flex;flex-wrap:wrap;gap:8px;align-items:stretch"></div>
    <div class="cap-paid" style="font-weight:700;font-size:13px;margin-top:8px"></div>
    <div style="font-size:12px;color:var(--muted);margin-top:6px">${t('cappart_log')}</div>
    <ul class="cap-log" style="font-size:13px;margin:4px 0"></ul>
    ${vzControls({ step: true })}`, t('cappart_try'), t('cappart_expect'))

  const $ = s => el.querySelector(s)

  function render() {
    const split = cut && step >= 1 && step < 5
    const apDouble = cut && mode === 'ap' && step >= 4
    const major = step >= 2 ? 20 : 100
    const minor = !cut ? major : step >= 5 ? 20 : apDouble ? 20 : 100
    const stale = split && step >= 2 && !apDouble
    $('.cap-net').textContent = (split ? '✂ ' : '🔗 ') + t(split ? 'cappart_split' : 'cappart_linked')
    $('.cap-net').style.color = split ? 'var(--red)' : 'var(--green)'
    const node = (n, v, color, note) => `<div style="flex:1;min-width:80px;border:2px solid var(--${color});border-radius:8px;padding:8px;text-align:center;background:var(--bg2);font-size:13px"><strong>${t('cappart_node')} N${n}</strong><br>${t('cappart_bal')}: ${v}<br><span style="font-size:11px">${note || '&nbsp;'}</span></div>`
    $('.cap-nodes').innerHTML = node(1, major, 'blue') + node(2, major, 'blue') +
      `<div aria-hidden="true" style="align-self:center;font-size:20px;color:var(--red);min-width:14px">${split ? '┆' : ''}</div>` +
      node(3, minor, split ? 'amber' : 'blue', stale ? t('cappart_stale') : '')
    const paid = (step >= 2 ? 80 : 0) + (apDouble ? 80 : 0)
    $('.cap-paid').textContent = t('cappart_paid').replace('{n}', paid)
    $('.cap-paid').style.color = paid > 100 ? 'var(--red)' : 'var(--text)'
    const log = []
    const line = (txt, ok, extra) => log.push(`<li style="color:var(--${ok ? 'green' : 'red'})">${ok ? '✔' : '✖'} <code>${txt}</code> ${t(ok ? 'cappart_ok' : 'cappart_refused')}${extra ? ' (' + extra + ')' : ''}</li>`)
    if (step >= 2) line('N1: withdraw 80', true)
    if (step >= 3) line('N3: read balance', !cut || mode === 'ap', cut && mode === 'ap' ? '100, ' + t('cappart_stale') : !cut ? '20' : '')
    if (step >= 4) line('N3: withdraw 80', cut && mode === 'ap')
    $('.cap-log').innerHTML = log.join('')
    const key = step === 0 ? 'cappart_start'
      : step <= 2 ? `cappart_s${step}_${cut ? 'cut' : 'ok'}`
      : `cappart_s${step}_${cut ? mode : 'ok'}`
    vzCaption(el, vzEsc(t(key)))
  }

  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-vz]') : null
    if (!b) return
    step = b.getAttribute('data-vz') === 'step' ? Math.min(step + 1, 5) : 0
    render()
  })
  el.addEventListener('change', e => {
    const c = e.target && e.target.className
    if (c === 'cap-mode') mode = e.target.value
    else if (c === 'cap-cut') cut = e.target.checked
    else return
    step = 0
    render()
  })
  render()
}
