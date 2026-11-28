// ── cache-stampede: hot-key expiry, penetration and avalanche simulation ──
// Model: 1 tick = 1 second. A DB rebuild takes DB_MS_TICKS ticks. DB "load" = queries in flight.
vzI18n({
  cs_title: 'Cache failure modes: stampede, penetration, avalanche',
  cs_try: 'Press Step until the hot key expires with every toggle off, then Reset, switch on "Single-flight lock" and compare the DB load. Next pick Avalanche: does the lock help? What does jitter do?',
  cs_expect: 'Stampede: without the lock a spike of duplicate DB queries hits at expiry; with it only 1. Avalanche: many different keys expire together, so the per-key lock cannot help; TTL jitter spreads the expiry. Penetration: only negative caching stops requests for missing keys.',
  cs_scen: 'Scenario',
  cs_s_stampede: 'Stampede (1 hot key)',
  cs_s_penetration: 'Penetration (missing key)',
  cs_s_avalanche: 'Avalanche (20 keys)',
  cs_lock: 'Single-flight lock',
  cs_jitter: 'TTL jitter',
  cs_neg: 'Negative caching',
  cs_rate: 'Requests / tick',
  cs_expire: 'Expire all now',
  cs_tick: 'Tick',
  cs_hits: 'Cache hits',
  cs_queries: 'DB queries started',
  cs_waiting: 'Requests waiting',
  cs_total: 'Total DB queries',
  cs_keys: 'Keys',
  cs_fresh: 'fresh',
  cs_expired: 'expired',
  cs_loading: 'loading',
  cs_missing: 'missing in DB',
  cs_negfresh: 'cached "not found"',
  cs_dbload: 'DB queries in flight',
  cs_capacity: 'capacity',
  cs_overload: 'OVERLOAD',
  cs_ok: 'ok',
  cs_hist: 'DB load per tick (dashed line = capacity)',
  cs_c_idle: 'Nothing has happened yet. Press Step or Play: requests arrive every tick and the hot key is fresh for {ttl} ticks.',
  cs_c_hits: '{n} requests served from the cache, 0 DB queries. The cache is doing its job.',
  cs_c_stampede: 'The key just expired. {n} requests all saw a miss before the first rebuild finished, so all {n} queried the DB at the same time.',
  cs_c_lock: 'The key just expired. One request rebuilds it; the other {w} wait on the lock and will share its result. DB queries: {n}.',
  cs_c_dupe: 'Rebuild still in progress: {n} more requests also missed and queried the DB for the same value.',
  cs_c_wait: '{w} requests are waiting for the single rebuild instead of hitting the DB.',
  cs_c_rebuilt: 'The rebuild finished and the key is cached again.',
  cs_c_pen: 'These keys do not exist. Every request is a miss and nothing is stored, so {n} requests went straight to the DB.',
  cs_c_pen_neg: 'The first miss stored a short-lived "not found" entry. Following requests are answered by the cache without touching the DB.',
  cs_c_pen_lock: 'The lock lets only one query run at a time, but every request is still a miss: the DB is protected, the waiting requests are not served from cache.',
  cs_c_ava: '{k} different keys expired in the same ticks. Each needs its own DB query, a per-key lock cannot merge them: {n} queries started.',
  cs_c_ava_j: 'With jitter the keys expire at different moments, so only {n} DB queries this tick.',
  cs_c_over: ' The DB is above its capacity: queries slow down and timeouts follow.',
  cs_c_evict: 'Every cached entry was evicted at once (restart, flush or mass expiry). The next requests all miss.',
  cs_c_reset: 'Reset. Change a toggle or the scenario, then step again.',
  cs2_goal: 'Watch a hot cache key expire, with and without protection.',
  cs2_s1: 'Send traffic', cs2_s2: 'Key expires', cs2_s3: 'Compare', cs2_s4: 'Break it',
  cs2_next: 'Next second', cs2_fix_jitter: 'Fix: add TTL jitter', cs2_fix_neg: 'Fix: cache "not found"',
  cs2_brk: '💥 Break it (you predict first):', cs2_b_ava: '💥 20 keys expire together', cs2_b_pen: '💥 Requests for missing keys',
  cs2_n_next: 'Click <b>{b}</b> ({i}/5).', cs2_n_brk: 'Pick a <b>💥 Break it</b> scenario, then predict the result.', cs2_n_fix: 'The DB is struggling. Click <b>{b}</b>.',
  cs2_n_pick: 'Choose what you think will happen.', cs2_n_watch: 'Watching the next seconds…', cs2_n_done: 'Done. Press Reset, or try another 💥 scenario.',
  cs2_q: 'Will the single-flight lock keep the DB safe here?', cs2_q_yes: 'Yes, fully', cs2_q_no: 'No, DB still overloaded', cs2_q_part: 'Partly: DB safe, requests still miss',
  cs2_yes: 'You predicted it.', cs2_no: 'Not quite.',
  cs2_a_ava: 'Each key needs its own query, so one lock per key cannot merge them.', cs2_a_pen: 'The lock protects the DB, but nothing is ever cached, so every request still misses.', cs2_a_sta: 'The lock merges duplicate rebuilds.',
  cs2_pa: 'No protection', cs2_pb_lock: 'Single-flight lock', cs2_pb_jitter: 'TTL jitter', cs2_pb_neg: 'Negative caching',
  cs2_tok: 'Requests this second', cs2_cache: 'Cache', cs2_db: 'Database', cs2_load: 'DB load {n}/{c}', cs2_over: 'OVERLOAD',
  cs2_lg_hit: 'hit', cs2_lg_q: 'went to DB', cs2_lg_w: 'waiting',
  cs2_k_fresh: 'fresh', cs2_k_exp: 'expired', cs2_k_load: 'rebuilding', cs2_k_keys: '{f} of {n} keys fresh', cs2_k_miss: 'key does not exist',
  cs2_c0: 'Requests arrive every second. The hot key is cached, so the DB should stay quiet.',
  cs2_c_hit: 'All {n} requests were <b>cache hits</b>: the DB sees nothing.',
  cs2_c_spike: 'The key <b>expired</b>: unprotected, {a} requests hit the DB at once. Protected, only {b} did.',
  cs2_c_after: 'Rebuild in progress: unprotected sent {a} more queries; protected sent {b}, the rest wait.',
  cs2_c_ava: '<b>Avalanche</b>: many keys expire together. Left sent {a} queries, right {b} (load {lb}/{c}).',
  cs2_c_avaj: '<b>Jitter</b> spreads expiries: right sent {b} queries (load {lb}/{c}) while left sent {a}.',
  cs2_c_pen: 'Missing keys are never cached, so every request misses: left {a} queries, right {b}, {w} waiting.',
  cs2_c_penn: '<b>Negative caching</b> stores "not found" briefly: right sent {b} queries, left {a}.',
  cs2_d_hit: 'Hit — answered by the cache, the DB is untouched.', cs2_d_q: 'DB query — a miss, so the request reads the database.',
  cs2_d_w: 'Waiting — shares the one rebuild instead of querying.', cs2_d_ttl: 'TTL — how long a cached entry stays fresh before it expires.',
  cs2_d_cap: 'Capacity — how many queries the DB handles at once. Above it, queries slow down.',
  cs2_d_lock: 'Single-flight lock — one request rebuilds a key; the others wait.', cs2_d_jitter: 'Jitter — random extra TTL so keys do not expire together.',
  cs2_d_neg: 'Negative caching — remember "not found" briefly.'
}, {
  cs_title: 'Lỗi của cache: stampede, penetration, avalanche',
  cs_try: 'Bấm Bước cho tới khi hot key hết hạn khi mọi công tắc đang tắt, rồi Đặt lại, bật "Single-flight lock" và so sánh tải DB. Sau đó chọn Avalanche: lock có giúp không? Jitter làm gì?',
  cs_expect: 'Stampede: không có lock thì lúc hết hạn có một đợt query DB trùng lặp; có lock thì chỉ 1. Avalanche: nhiều key khác nhau hết hạn cùng lúc nên lock theo key không giúp được; jitter TTL trải đều thời điểm hết hạn. Penetration: chỉ negative caching mới chặn được request tới key không tồn tại.',
  cs_scen: 'Kịch bản',
  cs_s_stampede: 'Stampede (1 hot key)',
  cs_s_penetration: 'Penetration (key không tồn tại)',
  cs_s_avalanche: 'Avalanche (20 key)',
  cs_lock: 'Single-flight lock',
  cs_jitter: 'Jitter TTL',
  cs_neg: 'Negative caching',
  cs_rate: 'Request / tick',
  cs_expire: 'Hết hạn tất cả ngay',
  cs_tick: 'Tick',
  cs_hits: 'Cache hit',
  cs_queries: 'Query DB bắt đầu',
  cs_waiting: 'Request đang chờ',
  cs_total: 'Tổng query DB',
  cs_keys: 'Các key',
  cs_fresh: 'còn hạn',
  cs_expired: 'hết hạn',
  cs_loading: 'đang nạp',
  cs_missing: 'không có trong DB',
  cs_negfresh: 'đã cache "không tìm thấy"',
  cs_dbload: 'Query DB đang chạy',
  cs_capacity: 'sức chứa',
  cs_overload: 'QUÁ TẢI',
  cs_ok: 'ổn',
  cs_hist: 'Tải DB theo tick (đường nét đứt = sức chứa)',
  cs_c_idle: 'Chưa có gì xảy ra. Bấm Bước hoặc Chạy: mỗi tick có request tới và hot key còn hạn trong {ttl} tick.',
  cs_c_hits: '{n} request được phục vụ từ cache, 0 query DB. Cache đang làm đúng việc của nó.',
  cs_c_stampede: 'Key vừa hết hạn. {n} request đều thấy miss trước khi lần nạp lại đầu tiên xong, nên cả {n} cùng query DB một lúc.',
  cs_c_lock: 'Key vừa hết hạn. Một request nạp lại; {w} request còn lại chờ lock và dùng chung kết quả. Query DB: {n}.',
  cs_c_dupe: 'Lần nạp lại vẫn đang chạy: thêm {n} request cũng miss và query DB cho cùng một giá trị.',
  cs_c_wait: '{w} request đang chờ lần nạp duy nhất thay vì đổ vào DB.',
  cs_c_rebuilt: 'Lần nạp lại đã xong, key lại nằm trong cache.',
  cs_c_pen: 'Những key này không tồn tại. Request nào cũng miss và không có gì được lưu, nên {n} request đi thẳng vào DB.',
  cs_c_pen_neg: 'Lần miss đầu tiên lưu một entry "không tìm thấy" sống ngắn. Các request sau được cache trả lời mà không chạm DB.',
  cs_c_pen_lock: 'Lock chỉ cho một query chạy mỗi lúc, nhưng request nào cũng vẫn là miss: DB được bảo vệ, còn các request đang chờ không được phục vụ từ cache.',
  cs_c_ava: '{k} key khác nhau hết hạn trong cùng vài tick. Mỗi key cần một query riêng, lock theo key không gộp chúng được: {n} query đã bắt đầu.',
  cs_c_ava_j: 'Có jitter thì các key hết hạn ở những thời điểm khác nhau, nên tick này chỉ có {n} query DB.',
  cs_c_over: ' DB vượt quá sức chứa: query chậm đi và timeout sẽ xuất hiện.',
  cs_c_evict: 'Mọi entry trong cache bị xoá cùng lúc (restart, flush hoặc hết hạn hàng loạt). Các request tiếp theo đều miss.',
  cs_c_reset: 'Đã đặt lại. Đổi công tắc hoặc kịch bản rồi bước tiếp.',
  cs2_goal: 'Xem một hot key trong cache hết hạn, khi có và không có bảo vệ.',
  cs2_s1: 'Gửi traffic', cs2_s2: 'Key hết hạn', cs2_s3: 'So sánh', cs2_s4: 'Phá thử',
  cs2_next: 'Giây tiếp theo', cs2_fix_jitter: 'Sửa: thêm jitter cho TTL', cs2_fix_neg: 'Sửa: cache "không tìm thấy"',
  cs2_brk: '💥 Phá thử (đoán trước nhé):', cs2_b_ava: '💥 20 key hết hạn cùng lúc', cs2_b_pen: '💥 Request cho key không tồn tại',
  cs2_n_next: 'Bấm <b>{b}</b> ({i}/5).', cs2_n_brk: 'Chọn một kịch bản <b>💥 Phá thử</b>, rồi đoán kết quả.', cs2_n_fix: 'DB đang gặp khó. Bấm <b>{b}</b>.',
  cs2_n_pick: 'Chọn điều bạn nghĩ sẽ xảy ra.', cs2_n_watch: 'Đang xem các giây tiếp theo…', cs2_n_done: 'Xong. Bấm Đặt lại, hoặc thử kịch bản 💥 khác.',
  cs2_q: 'Single-flight lock có giữ DB an toàn ở đây không?', cs2_q_yes: 'Có, hoàn toàn', cs2_q_no: 'Không, DB vẫn quá tải', cs2_q_part: 'Một phần: DB an toàn, request vẫn miss',
  cs2_yes: 'Bạn đoán đúng.', cs2_no: 'Chưa đúng.',
  cs2_a_ava: 'Mỗi key cần query riêng, nên lock theo từng key không gộp chúng được.', cs2_a_pen: 'Lock bảo vệ DB, nhưng không có gì được cache nên request nào cũng vẫn miss.', cs2_a_sta: 'Lock gộp các lần nạp lại trùng lặp.',
  cs2_pa: 'Không bảo vệ', cs2_pb_lock: 'Single-flight lock', cs2_pb_jitter: 'Jitter TTL', cs2_pb_neg: 'Negative caching',
  cs2_tok: 'Request trong giây này', cs2_cache: 'Cache', cs2_db: 'Database', cs2_load: 'Tải DB {n}/{c}', cs2_over: 'QUÁ TẢI',
  cs2_lg_hit: 'hit', cs2_lg_q: 'xuống DB', cs2_lg_w: 'đang chờ',
  cs2_k_fresh: 'còn hạn', cs2_k_exp: 'hết hạn', cs2_k_load: 'đang nạp lại', cs2_k_keys: '{f}/{n} key còn hạn', cs2_k_miss: 'key không tồn tại',
  cs2_c0: 'Mỗi giây có request tới. Hot key đã nằm trong cache nên DB phải yên tĩnh.',
  cs2_c_hit: 'Cả {n} request đều là <b>cache hit</b>: DB không bị chạm tới.',
  cs2_c_spike: 'Key <b>hết hạn</b>: không bảo vệ thì {a} request cùng đổ vào DB. Có bảo vệ chỉ {b}.',
  cs2_c_after: 'Đang nạp lại: bên không bảo vệ gửi thêm {a} query; bên có bảo vệ gửi {b}, còn lại chờ.',
  cs2_c_ava: '<b>Avalanche</b>: nhiều key hết hạn cùng lúc. Trái gửi {a} query, phải {b} (tải {lb}/{c}).',
  cs2_c_avaj: '<b>Jitter</b> trải đều thời điểm hết hạn: phải gửi {b} query (tải {lb}/{c}) còn trái {a}.',
  cs2_c_pen: 'Key không tồn tại không bao giờ được cache nên request nào cũng miss: trái {a} query, phải {b}, {w} đang chờ.',
  cs2_c_penn: '<b>Negative caching</b> lưu "không tìm thấy" một lúc: phải gửi {b} query, trái {a}.',
  cs2_d_hit: 'Hit — cache trả lời, DB không bị chạm tới.', cs2_d_q: 'Query DB — là miss nên request đọc database.',
  cs2_d_w: 'Đang chờ — dùng chung một lần nạp lại thay vì query.', cs2_d_ttl: 'TTL — thời gian entry trong cache còn hạn trước khi hết hạn.',
  cs2_d_cap: 'Sức chứa — số query DB xử lý cùng lúc. Vượt quá thì query chậm đi.',
  cs2_d_lock: 'Single-flight lock — một request nạp lại key; các request khác chờ.', cs2_d_jitter: 'Jitter — thêm TTL ngẫu nhiên để các key không hết hạn cùng lúc.',
  cs2_d_neg: 'Negative caching — nhớ "không tìm thấy" trong một lúc.'
})

VIZ['cache-stampede'] = function (el) {
  const TTL = 3, REBUILD = 3, CAP = 10, NKEYS = 20, NEG_TTL = 4, RATE = 6, HOT_TICKS = 5
  const score = { a: 0, b: 0 }
  let scn = 'stampede', fixOn = null, sim = null, tickN = 0, busy = false, pred = false, ban = '', gen = 0, introduced = {}, scene = 0

  function mkRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296 } }
  const fill = (str, m) => str.replace(/\{(\w+)\}/g, (_, k) => (k in m ? m[k] : ''))

  // One simulated cache + DB. cfg = { lock, jitter, neg }. 1 tick = 1 second.
  function mkSim(cfg) {
    const S = { now: 0, req: 0, inflight: [], keys: [], rand: mkRand(7), last: null, peak: 0 }
    const ttl = () => TTL + (cfg.jitter ? Math.floor(S.rand() * 9) : 0)
    const n = scn === 'avalanche' ? NKEYS : 1
    for (let i = 0; i < n; i++) { const k = { exp: null, done: null, missing: scn === 'penetration' }; if (!k.missing) k.exp = ttl(); S.keys.push(k) }
    S.tick = () => {
      const now = ++S.now
      S.inflight = S.inflight.filter(f => f > now)
      S.keys.forEach(k => { if (k.done !== null && k.done <= now) { if (!k.missing) k.exp = k.done + ttl(); else if (cfg.neg) k.exp = k.done + NEG_TTL; k.done = null } })
      const tokens = []; let hits = 0, q = 0, w = 0
      for (let r = 0; r < RATE; r++) {
        const k = S.keys[(S.req++) % S.keys.length]
        if (k.exp !== null && now < k.exp) { hits++; tokens.push('h'); continue }
        if (k.done !== null) { if (cfg.lock) { w++; tokens.push('w') } else { q++; tokens.push('q'); S.inflight.push(now + REBUILD) } }
        else { q++; tokens.push('q'); S.inflight.push(now + REBUILD); k.done = now + REBUILD }
      }
      S.last = { hits, q, w, load: S.inflight.length, tokens }
      S.peak = Math.max(S.peak, S.last.load)
    }
    return S
  }
  const cfgB = () => ({ lock: true, jitter: fixOn === 'jitter', neg: fixOn === 'neg' })
  let A = null, B = null
  const bKind = () => fixOn || 'lock'
  function init() { A = mkSim({}); B = mkSim(cfgB()); tickN = 0 }

  function keyLine(S) {
    const fresh = S.keys.filter(k => k.exp !== null && S.now < k.exp).length
    const loading = S.keys.some(k => k.done !== null)
    if (S.keys[0].missing) return fresh ? '∅ ' + t('cs2_k_miss') + ' (✓)' : '✕ ' + t('cs2_k_miss')
    if (S.keys.length === 1) return loading ? '⟳ ' + t('cs2_k_load') : fresh ? '● ' + t('cs2_k_fresh') : '○ ' + t('cs2_k_exp')
    return (loading ? '⟳ ' : '● ') + t('cs2_k_keys', { f: fresh, n: S.keys.length })
  }
  function panel(S, title, kind, termKey) {
    const L = S.last || { hits: 0, q: 0, w: 0, load: 0, tokens: [] }
    const over = L.load > CAP, pct = Math.min(100, Math.round(L.load / (CAP * 1.5) * 100)), capPct = Math.round(CAP / (CAP * 1.5) * 100)
    const tok = (L.tokens.length ? L.tokens : new Array(RATE).fill('')).map(x => `<span class="cs-tk ${x}" data-term="${x === 'h' ? 'hit' : x === 'q' ? 'q' : x === 'w' ? 'w' : ''}"></span>`).join('')
    return `<div class="cs-p ${kind}"><div class="cs-ph"><b>${title}</b>${termKey ? `<span class="cs-chip" data-term="${termKey}">?</span>` : ''}</div>
      <div class="cs-lab">${t('cs2_tok')}</div><div class="cs-toks">${tok}</div>
      <div class="cs-arr">↓</div>
      <div class="cs-box" data-term="ttl"><b>${t('cs2_cache')}</b> <span class="cs-k">${keyLine(S)}</span></div>
      <div class="cs-arr">↓ <small>${t('cs2_lg_q')}: ${L.q}${L.w ? ' · ' + t('cs2_lg_w') + ': ' + L.w : ''}</small></div>
      <div class="cs-box db${over ? ' over' : ''}"><b>${t('cs2_db')}</b> <span data-term="cap">${t('cs2_load', { n: L.load, c: CAP })}</span> ${over ? `<b class="cs-over">⚠ ${t('cs2_over')}</b>` : ''}
        <div class="cs-gauge"><i style="width:${pct}%"></i><u style="left:${capPct}%"></u></div></div></div>`
  }
  function captionText() {
    if (!A.last) return t('cs2_c0')
    const a = A.last, b = B.last, m = { a: a.q, b: b.q, lb: b.load, c: CAP, w: b.w, n: a.hits }
    if (scn === 'avalanche') return a.q || b.q ? t(fixOn === 'jitter' ? 'cs2_c_avaj' : 'cs2_c_ava', m) : t('cs2_c_hit', m)
    if (scn === 'penetration') return t(fixOn === 'neg' ? 'cs2_c_penn' : 'cs2_c_pen', m)
    if (a.q === 0 && b.q === 0 && a.w + b.w === 0) return t('cs2_c_hit', m)
    return t(A.keys[0].done === A.now + REBUILD ? 'cs2_c_spike' : 'cs2_c_after', m)
  }

  const btn = (a, label, prim, cls) => `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${a}"${prim ? ' data-primary' : ''}>${label}</button>`
  const sceneDone = () => scn === 'stampede' ? tickN >= HOT_TICKS : tickN >= 6
  const needFix = () => scn !== 'stampede' && !fixOn && sceneDone() && !busy
  function controls() {
    if (busy) return `<div class="cs-ctl"><span class="cs-wait">⏳ ${t('cs2_n_watch')}</span></div>`
    if (pred) return `<div class="cs-pred"><b>🤔 ${t('cs2_q')}</b><div class="cs-po">${['yes', 'no', 'part'].map(k => `<button class="viz-btn" data-pick="${k}">${t('cs2_q_' + k)}</button>`).join('')}</div></div>`
    if (scn === 'stampede' && !sceneDone()) return `<div class="cs-ctl">${btn('tick', '▶ ' + t('cs2_next'), true)}</div>`
    const fix = needFix() ? btn('fix', t(scn === 'avalanche' ? 'cs2_fix_jitter' : 'cs2_fix_neg'), true) : ''
    const brk = ['ava', 'pen'].filter(k => k !== scn.slice(0, 3)).map((k, i) => btn('brk', t('cs2_b_' + k), !fix && i === 0, 'cs-brk')).join('')
    return `<div class="cs-ctl">${fix}<div class="cs-brkl">${t('cs2_brk')}</div>${brk}</div>`
  }
  function nextLine() {
    if (el.__vzAuto && el.__vzAuto.running()) return
    let nx
    if (busy) nx = t('cs2_n_watch')
    else if (pred) nx = t('cs2_n_pick')
    else if (scn === 'stampede' && !sceneDone()) nx = t('cs2_n_next', { b: '▶ ' + t('cs2_next'), i: tickN + 1 })
    else if (needFix()) nx = t('cs2_n_fix', { b: t(scn === 'avalanche' ? 'cs2_fix_jitter' : 'cs2_fix_neg') })
    else nx = ban ? t('cs2_n_done') : t('cs2_n_brk')
    vzNext(el, '<span>' + nx + '</span>')
  }
  const bub = (anchor, html) => {
    const w = el.querySelector('.cs-w'), b = el.querySelector('.cs-bub'); if (!anchor || !w) return
    b.innerHTML = html; b.hidden = false
    const wr = w.getBoundingClientRect(), ar = anchor.getBoundingClientRect()
    b.style.left = Math.max(4, Math.min(ar.left - wr.left, wr.width - 264)) + 'px'; b.style.top = (ar.bottom - wr.top + 6) + 'px'
    clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true }, 6000)
  }
  const term = (k, anchor) => { const d = t('cs2_d_' + k).split(' — '); bub(anchor, '<b>' + vzEsc(d[0]) + '</b> — ' + vzEsc(d.slice(1).join(' — '))) }

  function draw() {
    const pbTitle = t('cs2_pb_' + bKind()), pbTerm = bKind()
    const L = B.last
    el.querySelector('.cs-d').innerHTML = `<div class="cs-lg"><span class="cs-tk h"></span> ${t('cs2_lg_hit')} <span class="cs-tk q"></span> ${t('cs2_lg_q')} <span class="cs-tk w"></span> ${t('cs2_lg_w')}</div>
      <div class="cs-pan">${panel(A, t('cs2_pa'), 'a', '')}${panel(B, pbTitle, 'b', pbTerm)}</div>${ban ? `<div class="cs-ban ${/✅/.test(ban) ? 'ok' : 'warn'}" role="status">${vzEsc(ban)}</div>` : ''}${controls()}`
    const idx = tickN < 3 ? 0 : tickN < 4 ? 1 : (scn === 'stampede' && !sceneDone()) ? 2 : 3
    vzSteps(el, ['cs2_s1', 'cs2_s2', 'cs2_s3', 'cs2_s4'].map(k => t(k)), idx)
    const sc = el.querySelector('.cs-sc'); if (sc) sc.textContent = score.b ? `${score.a}/${score.b}` : ''
    vzCaption(el, captionText())
    nextLine()
    vzPrimary(el, '[data-primary]')
    if (!introduced.hit && tickN >= 1 && !(el.__vzAuto && el.__vzAuto.running())) { introduced.hit = 1; term('hit', el.querySelector('.cs-tk.h')) }
    else if (!introduced.ttl && A.last && A.last.q > 0 && !(el.__vzAuto && el.__vzAuto.running())) { introduced.ttl = 1; term('ttl', el.querySelector('.cs-box')) }
  }
  function doTick() { A.tick(); B.tick(); tickN++; draw() }
  function playScene(n) {
    const g = ++gen; busy = true; draw()
    let i = 0
    const go = () => { if (g !== gen || !el.isConnected) return; A.tick(); B.tick(); tickN++; i++; busy = i < n; draw(); if (i < n) setTimeout(go, vzReadMs(captionText())) }
    setTimeout(go, 300)
  }
  function reset(full) { gen++; busy = false; pred = false; ban = ''; if (full) { scn = 'stampede'; fixOn = null } init(); draw() }

  el.innerHTML = vzShell(t('cs_title'), `<style>
      .cs-w{position:relative}
      .cs-lg{font-size:12px;color:var(--muted);display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
      .cs-pan{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .cs-p{border:1.5px solid var(--border2);border-radius:10px;padding:8px 10px;background:var(--bg2)}
      .cs-p.b{border-color:var(--green)}
      .cs-ph{display:flex;gap:6px;align-items:center;margin-bottom:4px}
      .cs-chip{font-size:11px;font-weight:800;border:1px solid var(--border2);border-radius:999px;padding:0 6px;cursor:pointer;background:var(--bg3)}
      .cs-lab{font-size:11px;color:var(--muted)}
      .cs-toks{display:flex;gap:5px;margin:3px 0;min-height:18px}
      .cs-tk{display:inline-block;width:16px;height:16px;border-radius:50%;border:2px dashed var(--border2);transition:background .3s}
      .cs-tk.h{background:var(--green);border:2px solid var(--green)}.cs-tk.q{background:var(--red);border:2px solid var(--red)}.cs-tk.w{background:var(--amber);border:2px solid var(--amber)}
      .cs-arr{text-align:center;font-size:12px;color:var(--muted);line-height:1.2}
      .cs-box{border:1.5px solid var(--border2);border-radius:8px;padding:5px 8px;font-size:12px;background:var(--bg);transition:all .3s;cursor:pointer}
      .cs-box.db.over{border-color:var(--red);background:var(--red-bg)}
      .cs-over{color:var(--red)}
      .cs-gauge{position:relative;height:12px;border-radius:6px;background:var(--bg3);margin-top:5px;overflow:visible}
      .cs-gauge i{display:block;height:100%;border-radius:6px;background:var(--green);transition:width .5s}
      .over .cs-gauge i{background:var(--red)}
      .cs-gauge u{position:absolute;top:-3px;bottom:-3px;width:0;border-left:2px dashed var(--amber)}
      .cs-ban{margin-top:8px;padding:7px 10px;border-radius:10px;font-size:13px;border:1.5px solid}
      .cs-ban.ok{border-color:var(--green-lt);background:var(--green-bg)}.cs-ban.warn{border-color:var(--amber-lt);background:var(--amber-bg)}
      .cs-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}.cs-ctl .viz-btn,.cs-pred .viz-btn{min-height:40px}
      .cs-brkl{width:100%;font-size:12px;font-weight:700;color:var(--red)}
      .viz-btn.cs-brk:not(.vz-primary){border-color:var(--red-lt);color:var(--red)}
      .cs-pred{border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:10px;padding:8px 10px;margin-top:8px}
      .cs-po{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
      .cs-wait{font-size:12.5px;color:var(--muted);font-style:italic}
      .cs-sc{font-size:11.5px;color:var(--muted);margin-left:auto}
      .cs-bub{position:absolute;z-index:6;max-width:260px;background:var(--bg2);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none}.cs-bub[hidden]{display:none}
      @media (max-width:560px){.cs-pan{grid-template-columns:1fr}}
    </style><div class="cs-w"><div class="cs-d"></div><div class="cs-bub" hidden></div></div>
    <div class="vz-controls"><button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="cs-sc"></span></div>`, t('cs2_goal'))

  el.addEventListener('click', e => {
    const tg = e.target; if (!tg || !tg.closest) return
    const b = tg.closest('button'), bubEl = el.querySelector('.cs-bub')
    if (b && el.contains(b)) {
      bubEl.hidden = true
      const a = b.getAttribute('data-act'), pk = b.getAttribute('data-pick')
      if (b.getAttribute('data-vz') === 'reset') { if (el.__vzAuto) el.__vzAuto.stop(); reset(true); return }
      if (busy) return
      if (a === 'tick') return doTick()
      if (a === 'brk') { scn = /ava/.test(b.textContent) || /20|Avalanche/i.test(b.textContent) ? 'avalanche' : 'penetration'; fixOn = null; ban = ''; init(); pred = true; draw(); return }
      if (a === 'fix') { fixOn = scn === 'avalanche' ? 'jitter' : 'neg'; ban = ''; init(); playScene(6); return }
      if (pk) {
        const right = ({ avalanche: 'no', penetration: 'part' })[scn] === pk; score.b++; if (right) score.a++
        ban = (right ? '✅ ' + t('cs2_yes') : '⚠️ ' + t('cs2_no')) + ' ' + t(scn === 'avalanche' ? 'cs2_a_ava' : 'cs2_a_pen')
        pred = false; playScene(6); return
      }
      return
    }
    const tm = tg.closest('[data-term]')
    if (tm && tm.getAttribute('data-term')) term(tm.getAttribute('data-term'), tm); else bubEl.hidden = true
  })

  init(); draw()
  const run = () => { if (tickN < HOT_TICKS) doTick() }
  el.__vzAuto = null
  vzAutoplay(el, new Array(HOT_TICKS).fill(0).map(() => ({ run: () => { if (busy) return false; run() } })), { reset(){ reset(true) }, onStop(){ draw() }, where: () => Math.min(tickN, HOT_TICKS) })
}
