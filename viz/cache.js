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
  cs_c_reset: 'Reset. Change a toggle or the scenario, then step again.'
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
  cs_c_reset: 'Đã đặt lại. Đổi công tắc hoặc kịch bản rồi bước tiếp.'
})

VIZ['cache-stampede'] = function (el) {
  const TTL = 8, REBUILD = 3, CAP = 10, HIST = 30, NKEYS = 20, NEG_TTL = 4
  const o = { scen: 'stampede', lock: false, jitter: false, neg: false, rate: 5, speed: 'normal', playing: false }
  let s = null

  function mkRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296 } }
  const ttl = () => TTL + (o.jitter ? Math.floor(s.rand() * TTL) : 0)
  const fill = (str, m) => str.replace(/\{(\w+)\}/g, (_, k) => (k in m ? m[k] : ''))

  function init() {
    s = { now: 0, rand: mkRand(7), req: 0, inflight: [], hist: [], total: 0, last: null, keys: [], note: 'idle' }
    const n = o.scen === 'avalanche' ? NKEYS : 1
    for (let i = 0; i < n; i++) {
      const k = { exp: null, done: null, waiting: 0, missing: o.scen === 'penetration' }
      if (!k.missing) k.exp = ttl()
      s.keys.push(k)
    }
  }

  function tick() {
    s.now++
    const now = s.now
    s.inflight = s.inflight.filter(f => f > now)
    let rebuilt = false
    s.keys.forEach(k => {
      if (k.done !== null && k.done <= now) {
        if (!k.missing) k.exp = k.done + ttl()
        else if (o.neg) k.exp = k.done + NEG_TTL
        k.done = null; k.waiting = 0; rebuilt = true
      }
    })
    let hits = 0, q = 0, w = 0, expiredKeys = 0
    const seen = new Set()
    for (let r = 0; r < o.rate; r++) {
      const idx = (s.req++) % s.keys.length
      const k = s.keys[idx]
      if (k.exp !== null && now < k.exp) { hits++; continue }
      if (!seen.has(idx)) { seen.add(idx); expiredKeys++ }
      if (k.done !== null) {
        if (o.lock) { w++; k.waiting++ } else { q++; s.inflight.push(now + REBUILD) }
      } else {
        q++; s.inflight.push(now + REBUILD); k.done = now + REBUILD
      }
    }
    s.total += q
    const load = s.inflight.length
    s.hist.push(load)
    if (s.hist.length > HIST) s.hist.shift()
    s.last = { hits, q, w, load, rebuilt, expiredKeys }
    s.note = 'tick'
  }

  function caption() {
    if (s.note === 'reset') return t('cs_c_reset')
    if (s.note === 'evict') return t('cs_c_evict')
    if (!s.last) return fill(t('cs_c_idle'), { ttl: TTL })
    const L = s.last
    let msg
    if (o.scen === 'penetration') {
      if (o.neg && L.q === 0) msg = t('cs_c_pen_neg')
      else if (o.lock && L.w > 0) msg = t('cs_c_pen_lock') + ' ' + fill(t('cs_c_wait'), { w: L.w })
      else if (L.q > 0) msg = fill(t('cs_c_pen'), { n: L.q })
      else msg = fill(t('cs_c_hits'), { n: L.hits })
    } else if (o.scen === 'avalanche') {
      if (L.q > 0) msg = fill(t(o.jitter ? 'cs_c_ava_j' : 'cs_c_ava'), { n: L.q, k: L.expiredKeys })
      else if (L.hits > 0) msg = fill(t('cs_c_hits'), { n: L.hits })
      else msg = fill(t('cs_c_wait'), { w: L.w })
    } else {
      if (L.q > 0 && !o.lock && s.keys[0].done === s.now + REBUILD) msg = fill(t('cs_c_stampede'), { n: L.q })
      else if (L.q > 0 && o.lock) msg = fill(t('cs_c_lock'), { n: L.q, w: L.w })
      else if (L.q > 0) msg = fill(t('cs_c_dupe'), { n: L.q })
      else if (L.w > 0) msg = fill(t('cs_c_wait'), { w: L.w })
      else if (L.rebuilt) msg = t('cs_c_rebuilt') + ' ' + fill(t('cs_c_hits'), { n: L.hits })
      else msg = fill(t('cs_c_hits'), { n: L.hits })
    }
    if (L.load > CAP) msg += t('cs_c_over')
    return msg
  }

  function keyChip(k, i) {
    let sym, label
    const fresh = k.exp !== null && s.now < k.exp
    if (k.done !== null) { sym = '⟳'; label = t('cs_loading') }
    else if (fresh && k.missing) { sym = '∅'; label = t('cs_negfresh') }
    else if (fresh) { sym = '●'; label = t('cs_fresh') + (s.keys.length === 1 ? ' (' + (k.exp - s.now) + ')' : '') }
    else if (k.missing) { sym = '✕'; label = t('cs_missing') }
    else { sym = '○'; label = t('cs_expired') }
    return `<span class="vz-chip" title="${vzEsc(label)}">${sym} ${s.keys.length === 1 ? vzEsc(label) : i + 1}</span>`
  }

  function histSVG() {
    const W = 300, H = 70, bw = W / HIST, max = Math.max(CAP * 2, ...s.hist)
    const bars = s.hist.map((v, i) => {
      const h = Math.round(v / max * H)
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${H - h}" width="${(bw - 2).toFixed(1)}" height="${h}" fill="${v > CAP ? 'var(--red)' : 'var(--green)'}"><title>${v}</title></rect>`
    }).join('')
    const cy = H - Math.round(CAP / max * H)
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="80" role="img" aria-label="${vzEsc(t('cs_hist'))}">${bars}<line x1="0" x2="${W}" y1="${cy}" y2="${cy}" stroke="var(--amber)" stroke-width="1.5" stroke-dasharray="4 3"/></svg>`
  }

  function draw() {
    const L = s.last || { hits: 0, q: 0, w: 0, load: 0 }
    const load = s.last ? L.load : 0
    const over = load > CAP
    const pct = Math.min(100, Math.round(load / (CAP * 1.5) * 100))
    const dyn = el.querySelector('.cs-dyn')
    if (dyn) dyn.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:.5rem 0">
        <span class="vz-chip">${t('cs_tick')} ${s.now}</span>
        <span class="vz-chip">${t('cs_hits')}: ${L.hits}</span>
        <span class="vz-chip">${t('cs_queries')}: ${L.q}</span>
        <span class="vz-chip">${t('cs_waiting')}: ${L.w}</span>
        <span class="vz-chip">${t('cs_total')}: ${s.total}</span>
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--muted);margin:.4rem 0 .2rem">${t('cs_keys')}</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">${s.keys.map(keyChip).join('')}</div>
      <div style="font-size:12px;font-weight:700;color:var(--muted);margin:.7rem 0 .2rem">${t('cs_dbload')}: ${load} / ${CAP} ${t('cs_capacity')} — <span style="color:var(${over ? '--red' : '--green'})">${over ? '⚠ ' + t('cs_overload') : '✓ ' + t('cs_ok')}</span></div>
      <div style="height:12px;border-radius:6px;background:var(--bg3);overflow:hidden"><div style="height:100%;width:${pct}%;background:var(${over ? '--red' : '--green'})"></div></div>
      <div style="font-size:12px;color:var(--muted);margin:.7rem 0 .2rem">${t('cs_hist')}</div>
      ${histSVG()}`
    vzCaption(el, caption())
    const pb = el.querySelector('[data-vz="play"]')
    if (pb) pb.textContent = o.playing ? t('vz_pause') : t('vz_play')
  }

  function scenBtn(id) { return `<button class="viz-btn${o.scen === id ? ' on' : ''}" data-scen="${id}" aria-pressed="${o.scen === id}">${t('cs_s_' + id)}</button>` }
  function toggle(id, label) { return `<label style="font-size:13px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-opt="${id}"${o[id] ? ' checked' : ''}> ${label}</label>` }

  el.innerHTML = vzShell(t('cs_title'), `
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><strong style="font-size:12px">${t('cs_scen')}:</strong> ${['stampede', 'penetration', 'avalanche'].map(scenBtn).join('')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:.6rem 0">
      ${toggle('lock', t('cs_lock'))} ${toggle('jitter', t('cs_jitter'))} ${toggle('neg', t('cs_neg'))}
      <label style="font-size:13px;display:inline-flex;gap:6px;align-items:center">${t('cs_rate')} <input type="range" min="1" max="10" value="${o.rate}" data-opt="rate"> <span class="cs-rate">${o.rate}</span></label>
    </div>
    ${vzControls({ play: true, step: true, speed: true })}
    <div style="margin-top:.5rem"><button class="viz-btn bad" data-vz="evict">${t('cs_expire')}</button></div>
    <div class="cs-dyn"></div>`, t('cs_try'), t('cs_expect'))

  const q1 = sel => el.querySelector(sel)
  function reset() { o.playing = false; init(); s.note = 'reset'; draw() }

  el.querySelectorAll('[data-scen]').forEach(b => b.addEventListener('click', () => {
    o.scen = b.getAttribute('data-scen')
    el.querySelectorAll('[data-scen]').forEach(x => { const on = x.getAttribute('data-scen') === o.scen; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)) })
    reset()
  }))
  el.querySelectorAll('[data-opt]').forEach(i => {
    const h = () => {
      const k = i.getAttribute('data-opt')
      if (k === 'rate') { o.rate = Number(i.value); const r = q1('.cs-rate'); if (r) r.textContent = String(o.rate) }
      else o[k] = !!i.checked
    }
    i.addEventListener('input', h); i.addEventListener('change', h)
  })
  q1('[data-vz="step"]').addEventListener('click', () => { tick(); draw() })
  q1('[data-vz="play"]').addEventListener('click', () => { o.playing = !o.playing; draw() })
  q1('[data-vz="reset"]').addEventListener('click', reset)
  q1('[data-vz="evict"]').addEventListener('click', () => {
    s.keys.forEach(k => { if (!k.missing) k.exp = s.now })
    s.note = 'evict'; draw()
  })
  el.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
    o.speed = b.getAttribute('data-speed')
    el.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b))
    if (timer) { clearInterval(timer); timer = vzTick(el, loop, vzSpeedMs(1000, o.speed)) }
  }))

  function loop() { if (o.playing) { tick(); draw() } }
  let timer = vzTick(el, loop, vzSpeedMs(1000, o.speed))

  init(); draw()
}
