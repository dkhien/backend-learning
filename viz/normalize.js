// ── db-normalize: one messy table → 1NF → 2NF → 3NF, then break both designs ──
vzI18n({
  nz_title: 'Normalization: store each fact once',
  nz_goal: 'Split one messy table until every fact lives in one place.',
  nz_s1: 'Split cells', nz_s2: 'Split by key', nz_s3: 'Split customers', nz_s4: 'Break it',
  nz_b1: 'One value per cell', nz_b2: 'Find the repeats', nz_b3: 'Move product names out', nz_b4: 'Move order facts out', nz_b5: 'Follow the email', nz_b6: 'Move customers out',
  nz_n_next: 'Click <b>{b}</b>.', nz_n_brk: 'Pick a <b>💥 Break it</b> button.', nz_n_pick: 'Choose what you think will happen.', nz_n_done: 'Compare both sides. Try another 💥, or press Reset.',
  nz_c0: 'One table holds everything. Look at the <b>items</b> cell: two products squeezed into one.',
  nz_c1: 'One value per cell: <b>1NF</b>. One row is now identified by the <b>key</b> (order, product).',
  nz_c2: '"Pen" needs only product, half of the key: a <b>partial dependency</b>. So it repeats.',
  nz_c3: 'Product names now live in <b>products</b>, once each.',
  nz_c4: 'Customer data needs only order. Moved out, every column needs the whole key: <b>2NF</b>.',
  nz_c5: 'Email depends on cust, not directly on order: a <b>transitive dependency</b>.',
  nz_c6: 'Email lives in <b>customers</b>. Every column depends only on its table’s key: <b>3NF</b>.',
  nz_brk: '💥 Break it (you predict first):', nz_k_upd: '💥 Change one order’s email', nz_k_del: '💥 Delete Bob’s only order', nz_k_ins: '💥 Add an unsold product',
  nz_q_upd: 'The app updates the email only on order 101. Flat table: what happens?', nz_o_upd_0: 'All Ann’s rows change', nz_o_upd_1: 'Ann gets two emails', nz_o_upd_2: 'Database rejects it',
  nz_q_del: 'Delete order 102. Flat table: what else disappears?', nz_o_del_0: 'Nothing else', nz_o_del_1: 'Bob’s email', nz_o_del_2: 'The Pen product too',
  nz_q_ins: 'Add product "Lamp" with no order. Flat table: what happens?', nz_o_ins_0: 'It is saved', nz_o_ins_1: 'Rejected: key is empty', nz_o_ins_2: 'Saved with order 0',
  nz_r_upd: '<b>Update anomaly</b>: flat now holds two emails. In 3NF there is only one cell to change.',
  nz_r_del: '<b>Delete anomaly</b>: flat forgot Bob. In 3NF the customer row survives.',
  nz_r_ins: '<b>Insert anomaly</b>: flat needs an order first. In 3NF a product stands alone.',
  nz_yes: 'You predicted it.', nz_no: 'Not quite.', nz_score: '{a}/{b} predicted',
  nz_flat: 'One flat table', nz_3nf: '3NF tables', nz_rej: '✖ Lamp rejected: order is empty', nz_gone: 'removed', nz_tap: 'Tap a column name to see what it means.',
  nz_h_order: 'order', nz_h_product: 'product', nz_h_name: 'name', nz_h_qty: 'qty', nz_h_cust: 'cust', nz_h_email: 'email', nz_h_items: 'items',
  nz_d_order: 'order — which purchase this row belongs to.', nz_d_product: 'product — the product id.', nz_d_name: 'name — a fact about the product, not about the order.',
  nz_d_qty: 'qty — needs both order and product: depends on the whole key.', nz_d_cust: 'cust — who placed the order.', nz_d_email: 'email — a fact about the customer.',
  nz_d_items: 'items — a list in one cell. SQL cannot index or constrain it.', nz_d_key: '🔑 Key — the columns that identify exactly one row.',
  nz_d_fk: '→ Foreign key — points at a key in another table.'
}, {
  nz_title: 'Chuẩn hoá: mỗi sự thật chỉ lưu một lần',
  nz_goal: 'Tách một bảng lộn xộn đến khi mỗi sự thật nằm đúng một chỗ.',
  nz_s1: 'Tách ô', nz_s2: 'Tách theo key', nz_s3: 'Tách khách hàng', nz_s4: 'Phá thử',
  nz_b1: 'Mỗi ô một giá trị', nz_b2: 'Tìm chỗ lặp', nz_b3: 'Tách tên sản phẩm ra', nz_b4: 'Tách thông tin đơn ra', nz_b5: 'Lần theo email', nz_b6: 'Tách khách hàng ra',
  nz_n_next: 'Bấm <b>{b}</b>.', nz_n_brk: 'Chọn một nút <b>💥 Phá thử</b>.', nz_n_pick: 'Chọn điều bạn nghĩ sẽ xảy ra.', nz_n_done: 'So hai bên. Thử 💥 khác, hoặc bấm Đặt lại.',
  nz_c0: 'Một bảng chứa tất cả. Nhìn ô <b>items</b>: hai sản phẩm bị nhét vào một ô.',
  nz_c1: 'Mỗi ô một giá trị: <b>1NF</b>. Mỗi row được xác định bởi <b>key</b> (order, product).',
  nz_c2: '"Pen" chỉ cần product, một nửa key: đó là <b>partial dependency</b>. Nên nó bị lặp.',
  nz_c3: 'Tên sản phẩm giờ nằm trong <b>products</b>, mỗi tên một lần.',
  nz_c4: 'Dữ liệu khách chỉ cần order. Tách ra rồi, mọi cột cần trọn key: <b>2NF</b>.',
  nz_c5: 'Email phụ thuộc cust, không trực tiếp vào order: <b>transitive dependency</b>.',
  nz_c6: 'Email nằm trong <b>customers</b>. Mọi cột chỉ phụ thuộc key của bảng mình: <b>3NF</b>.',
  nz_brk: '💥 Phá thử (đoán trước nhé):', nz_k_upd: '💥 Đổi email của một đơn', nz_k_del: '💥 Xoá đơn duy nhất của Bob', nz_k_ins: '💥 Thêm sản phẩm chưa ai mua',
  nz_q_upd: 'App chỉ sửa email ở đơn 101. Bảng phẳng: chuyện gì xảy ra?', nz_o_upd_0: 'Mọi row của Ann đổi', nz_o_upd_1: 'Ann có hai email', nz_o_upd_2: 'Database từ chối',
  nz_q_del: 'Xoá đơn 102. Bảng phẳng: còn gì biến mất theo?', nz_o_del_0: 'Không gì khác', nz_o_del_1: 'Email của Bob', nz_o_del_2: 'Cả sản phẩm Pen',
  nz_q_ins: 'Thêm sản phẩm "Lamp" chưa có đơn. Bảng phẳng: chuyện gì xảy ra?', nz_o_ins_0: 'Lưu được', nz_o_ins_1: 'Bị từ chối: key rỗng', nz_o_ins_2: 'Lưu với đơn 0',
  nz_r_upd: '<b>Update anomaly</b>: bảng phẳng giờ có hai email. Ở 3NF chỉ có một ô để sửa.',
  nz_r_del: '<b>Delete anomaly</b>: bảng phẳng quên mất Bob. Ở 3NF row khách hàng vẫn còn.',
  nz_r_ins: '<b>Insert anomaly</b>: bảng phẳng đòi phải có đơn trước. Ở 3NF sản phẩm đứng riêng được.',
  nz_yes: 'Bạn đoán đúng.', nz_no: 'Chưa đúng.', nz_score: 'đoán đúng {a}/{b}',
  nz_flat: 'Một bảng phẳng', nz_3nf: 'Các bảng 3NF', nz_rej: '✖ Lamp bị từ chối: order rỗng', nz_gone: 'đã xoá', nz_tap: 'Chạm vào tên cột để xem nghĩa.',
  nz_h_order: 'order', nz_h_product: 'product', nz_h_name: 'name', nz_h_qty: 'qty', nz_h_cust: 'cust', nz_h_email: 'email', nz_h_items: 'items',
  nz_d_order: 'order — row này thuộc lần mua nào.', nz_d_product: 'product — id của sản phẩm.', nz_d_name: 'name — sự thật về sản phẩm, không phải về đơn.',
  nz_d_qty: 'qty — cần cả order lẫn product: phụ thuộc trọn key.', nz_d_cust: 'cust — ai đặt đơn.', nz_d_email: 'email — sự thật về khách hàng.',
  nz_d_items: 'items — cả danh sách trong một ô. SQL không index hay ràng buộc được.', nz_d_key: '🔑 Key — các cột xác định đúng một row.',
  nz_d_fk: '→ Foreign key — trỏ tới key của bảng khác.'
})

VIZ['db-normalize'] = function (el) {
  const KINDS = ['upd', 'del', 'ins'], RIGHT = { upd: 1, del: 1, ins: 1 }
  let cur = 0, pred = null, shown = null, picked = null, score = { a: 0, b: 0 }

  // Flat 1NF rows: [order, product, name, qty, cust, email]
  const FLAT = [[101, 1, 'Pen', 2, 7, 'ann@a.io'], [101, 2, 'Book', 1, 7, 'ann@a.io'], [102, 1, 'Pen', 5, 8, 'bob@b.io'], [103, 2, 'Book', 1, 7, 'ann@a.io']]
  const COLS = ['order', 'product', 'name', 'qty', 'cust', 'email']
  const uniq = rows => rows.filter((r, i) => rows.findIndex(x => String(x) === String(r)) === i)
  const pickCols = (cols, rows) => rows.map(r => cols.map(c => r[COLS.indexOf(c)]))

  // One table: spec = { name, nf, cols, rows, key:[cols], fk:[cols], mark(rowIdx, col) -> css class }
  function table(s) {
    const head = s.cols.map(c => `<th data-term="${c}" tabindex="0">${(s.key || []).includes(c) ? '<span class="nz-k" data-term="key">🔑</span>' : ''}${(s.fk || []).includes(c) ? '<span data-term="fk">→</span>' : ''}${t('nz_h_' + c)}</th>`).join('')
    const body = s.rows.map((r, i) => `<tr class="${s.rowCls ? s.rowCls(r, i) : ''}">${r.map((v, j) => `<td class="${s.mark ? s.mark(r, s.cols[j]) : ''}">${v}</td>`).join('')}</tr>`).join('')
    return `<div class="nz-t${s.fresh ? ' fresh' : ''}"><div class="nz-tn">${s.name}${s.nf ? `<span class="nz-nf">${s.nf}</span>` : ''}</div><div class="nz-sc"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`
  }

  function shape(step) {
    if (step === 0) {
      return table({ name: 'orders', cols: ['order', 'items', 'cust', 'email'], rows: [[101, 'Pen ×2, Book ×1', 7, 'ann@a.io'], [102, 'Pen ×5', 8, 'bob@b.io'], [103, 'Book ×1', 7, 'ann@a.io']], mark: (r, c) => c === 'items' ? 'hot' : '' })
    }
    if (step <= 2) {
      return table({ name: 'orders', nf: '1NF', cols: COLS, rows: FLAT, key: ['order', 'product'], fresh: step === 1, mark: (r, c) => step === 2 && c === 'name' ? 'hot' : step === 2 && c === 'product' ? 'src' : '' })
    }
    const products = f => table({ name: 'products', nf: step === 6 ? '3NF' : '', cols: ['product', 'name'], rows: uniq(pickCols(['product', 'name'], FLAT)), key: ['product'], fresh: f })
    if (step === 3) {
      const cols = ['order', 'product', 'qty', 'cust', 'email']
      return table({ name: 'order_items', cols, rows: pickCols(cols, FLAT), key: ['order', 'product'], fk: ['product'], mark: (r, c) => c === 'cust' || c === 'email' ? 'hot' : '' }) + products(true)
    }
    const items = table({ name: 'order_items', nf: step === 6 ? '3NF' : '2NF', cols: ['order', 'product', 'qty'], rows: pickCols(['order', 'product', 'qty'], FLAT), key: ['order', 'product'], fk: ['order', 'product'] })
    if (step <= 5) {
      const orders = table({ name: 'orders', nf: '2NF', cols: ['order', 'cust', 'email'], rows: uniq(pickCols(['order', 'cust', 'email'], FLAT)), key: ['order'], fresh: step === 4, mark: (r, c) => step === 5 && c === 'email' ? 'hot' : step === 5 && c === 'cust' ? 'src' : '' })
      return items + orders + products(false)
    }
    return items + table({ name: 'orders', nf: '3NF', cols: ['order', 'cust'], rows: uniq(pickCols(['order', 'cust'], FLAT)), key: ['order'], fk: ['cust'] }) +
      table({ name: 'customers', nf: '3NF', cols: ['cust', 'email'], rows: uniq(pickCols(['cust', 'email'], FLAT)), key: ['cust'], fresh: true }) + products(false)
  }

  // Side-by-side outcome of one failure on both designs.
  function compare(kind) {
    const NEW = 'ann@new.io'
    let flatRows = FLAT.map(r => r.slice()), flatMark = null, flatRow = null, note = ''
    let cust = uniq(pickCols(['cust', 'email'], FLAT)), orders = uniq(pickCols(['order', 'cust'], FLAT)), prods = uniq(pickCols(['product', 'name'], FLAT))
    let custMark = null, ordRow = null, prodMark = null
    if (kind === 'upd') {
      flatRows.forEach(r => { if (r[0] === 101) r[5] = NEW })
      flatMark = (r, c) => c === 'email' && r[4] === 7 ? (r[5] === NEW ? 'good' : 'hot') : ''
      cust = cust.map(r => r[0] === 7 ? [7, NEW] : r); custMark = (r, c) => c === 'email' && r[0] === 7 ? 'good' : ''
    } else if (kind === 'del') {
      flatRow = r => r[0] === 102 ? 'gone' : ''
      ordRow = r => r[0] === 102 ? 'gone' : ''
      custMark = r => r[0] === 8 ? 'good' : ''
    } else {
      note = `<div class="nz-rej">${t('nz_rej')}</div>`
      prods = prods.concat([[3, 'Lamp']]); prodMark = r => r[0] === 3 ? 'good' : ''
    }
    return `<div class="nz-cmp"><div class="nz-side bad"><div class="nz-sh">⚠️ ${t('nz_flat')}</div>${table({ name: 'orders', cols: ['order', 'name', 'cust', 'email'], rows: pickCols(['order', 'name', 'cust', 'email'], flatRows), mark: flatMark && ((r, c) => flatMark([r[0], 0, r[1], 0, r[2], r[3]], c)), rowCls: flatRow })}${note}</div>` +
      `<div class="nz-side ok"><div class="nz-sh">✅ ${t('nz_3nf')}</div>${table({ name: 'orders', cols: ['order', 'cust'], rows: orders, key: ['order'], fk: ['cust'], rowCls: ordRow })}${table({ name: 'customers', cols: ['cust', 'email'], rows: cust, key: ['cust'], mark: custMark })}${kind === 'ins' ? table({ name: 'products', cols: ['product', 'name'], rows: prods, key: ['product'], mark: prodMark }) : ''}</div></div>`
  }

  el.innerHTML = vzShell(t('nz_title'), `
    <style>
      .nz-w{position:relative}
      .nz-body{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}
      .nz-t{border:1.5px solid var(--border2);border-radius:10px;background:var(--bg2);padding:6px 8px;max-width:100%;min-width:0}
      .nz-t.fresh{border-color:var(--accent);animation:nz-in .45s ease-out}
      @keyframes nz-in{0%{opacity:0;transform:translateY(-8px)}100%{opacity:1;transform:none}}
      .nz-tn{font-weight:800;font-size:12.5px;display:flex;gap:6px;align-items:center;margin-bottom:3px}
      .nz-nf{font-size:10.5px;padding:0 7px;border-radius:999px;background:var(--accent-bg);color:var(--accent);border:1px solid var(--accent)}
      .nz-sc{overflow-x:auto}
      .nz-t table{border-collapse:collapse;font-size:12px;font-family:ui-monospace,Menlo,Consolas,monospace;margin:0;width:auto}
      .nz-t th,.nz-t td{border:1px solid var(--border2);padding:3px 6px;text-align:left;white-space:nowrap}
      .nz-t th{background:var(--bg3);cursor:pointer;font-size:11.5px}
      .nz-t td{transition:background .35s}
      .nz-t td.hot{background:var(--red-bg);outline:2px solid var(--red);outline-offset:-2px;font-weight:700}
      .nz-t td.src{background:var(--amber-bg);font-weight:700}
      .nz-t td.good{background:var(--green-bg);outline:2px solid var(--green);outline-offset:-2px;font-weight:700}
      .nz-t tr.gone td{text-decoration:line-through;opacity:.4}
      .nz-cmp{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;width:100%}
      .nz-side{border:2px dashed var(--border2);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:8px;align-items:flex-start;min-width:0}
      .nz-side.bad{border-color:var(--red)}.nz-side.ok{border-color:var(--green)}
      .nz-sh{font-weight:800;font-size:12.5px}
      .nz-rej{font-size:12.5px;font-weight:700;color:var(--red)}
      .nz-tap{font-size:11.5px;color:var(--muted);margin-top:6px}
      .nz-ban{padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.5;border:2px solid var(--accent);background:var(--accent-bg);margin-top:8px}
      .nz-pred{border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:10px;padding:8px 10px;margin-top:8px}
      .nz-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
      .nz-ctl .viz-btn,.nz-pred .viz-btn{min-height:40px}
      .nz-brkl{width:100%;font-size:12px;font-weight:700;color:var(--red)}
      .nz-score{font-size:11.5px;color:var(--muted);margin-left:auto}
      .nz-bub{position:absolute;z-index:6;max-width:250px;background:var(--bg2);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none}
      .nz-bub[hidden]{display:none}
      @media (max-width:560px){.nz-t{padding:5px 4px}.nz-t table{font-size:10.5px}.nz-t th,.nz-t td{padding:3px}.nz-t th{font-size:10px}}
    </style>
    <div class="nz-w">
      <div class="nz-body"></div>
      <div class="nz-tap">${t('nz_tap')}</div>
      <div class="nz-bx"></div>
      <div class="nz-bub" hidden></div>
    </div>
    <div class="vz-controls"><button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="nz-score"></span></div>`)

  const q = s => el.querySelector(s)
  const btn = (act, label, prim) => `<button class="viz-btn" data-act="${act}"${prim ? ' data-primary' : ''}>${label}</button>`

  function controls() {
    if (cur < 6) return `<div class="nz-ctl">${btn('next', t('nz_b' + (cur + 1)) + ' ▸', true)}</div>`
    if (pred) return `<div class="nz-pred"><b>🤔 ${t('nz_q_' + pred)}</b><div class="nz-ctl">${[0, 1, 2].map(i => `<button class="viz-btn" data-pick="${i}">${t('nz_o_' + pred + '_' + i)}</button>`).join('')}</div></div>`
    return `<div class="nz-ctl"><div class="nz-brkl">${t('nz_brk')}</div>${KINDS.map((k, i) => btn('brk-' + k, t('nz_k_' + k), !shown && i === 0)).join('')}</div>`
  }

  function render() {
    q('.nz-body').innerHTML = shown ? compare(shown) : shape(cur)
    const ban = shown ? `<div class="nz-ban" role="status">${picked === RIGHT[shown] ? '✅ ' + t('nz_yes') : '⚠️ ' + t('nz_no')} ${t('nz_r_' + shown)}</div>` : ''
    q('.nz-bx').innerHTML = ban + controls()
    q('.nz-score').textContent = score.b ? t('nz_score', score) : ''
    vzSteps(el, [1, 2, 3, 4].map(i => t('nz_s' + i)), cur < 1 ? 0 : cur < 4 ? 1 : cur < 6 ? 2 : 3)
    vzCaption(el, shown ? t('nz_r_' + shown) : t('nz_c' + cur))
    vzNext(el, '<span>' + (cur < 6 ? t('nz_n_next', { b: t('nz_b' + (cur + 1)) }) : pred ? t('nz_n_pick') : shown ? t('nz_n_done') : t('nz_n_brk')) + '</span>')
    vzPrimary(el, '[data-primary]')
  }

  function advance() { if (cur >= 6) return false; cur++; render(); vzFlash(q('.nz-t.fresh') || q('.nz-t td.hot')) }
  function reset() { cur = 0; pred = shown = picked = null; score = { a: 0, b: 0 }; render() }
  function bubble(anchor) {
    const w = q('.nz-w'), b = q('.nz-bub'); if (!w || !b) return
    const parts = t('nz_d_' + anchor.getAttribute('data-term')).split(' — ')
    b.innerHTML = '<b>' + parts[0] + '</b> — ' + parts.slice(1).join(' — '); b.hidden = false
    const wr = w.getBoundingClientRect(), ar = anchor.getBoundingClientRect()
    b.style.left = Math.max(4, Math.min(ar.left - wr.left, wr.width - 254)) + 'px'
    b.style.top = (ar.bottom - wr.top + 6) + 'px'
    clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true }, 7000)
  }

  el.addEventListener('click', e => {
    const tg = e.target; if (!tg || !tg.closest) return
    const term = tg.closest('[data-term]')
    if (term) { bubble(term); return }
    q('.nz-bub').hidden = true
    const b = tg.closest('button'); if (!b) return
    const act = b.getAttribute('data-act'), pick = b.getAttribute('data-pick')
    if (b.getAttribute('data-vz') === 'reset') reset()
    else if (act === 'next') advance()
    else if (act && act.indexOf('brk-') === 0) { pred = act.slice(4); shown = picked = null; render() }
    else if (pick !== null && pred) { picked = Number(pick); shown = pred; pred = null; score.b++; if (picked === RIGHT[shown]) score.a++; render() }
  })

  render()
  vzAutoplay(el, [1, 2, 3, 4, 5, 6].map(() => ({ run: advance })), { reset, where: () => cur })
}
