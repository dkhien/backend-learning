// ── Java / Spring / Networking simulations: bean-lifecycle, mem-leak, http-hol ──
vzI18n({
  bl_title: 'Bean lifecycle: from definition to shutdown',
  bl_try: 'Step through a healthy start and note when the proxy appears. Reset, then switch on "Missing dependency" and step again.',
  bl_expect: 'The proxy is created only after @PostConstruct, so a @Transactional call inside it is not intercepted. A missing dependency stops the whole startup.',
  bl_fail: 'Missing dependency (failure)',
  bl_s0: 'Read bean definitions', bl_s1: 'Instantiate (constructor)', bl_s2: 'Inject fields / setters',
  bl_s3: 'BeanPostProcessor: before init', bl_s4: '@PostConstruct', bl_s5: 'BeanPostProcessor: after init (proxy)',
  bl_s6: 'Ready: serving requests', bl_s7: '@PreDestroy (shutdown)',
  bl_c_idle: 'Nothing exists yet. Press Step.',
  bl_c0: 'Spring scans classes and configuration and records blueprints. No object has been created.',
  bl_c1: 'PaymentService is constructed. Constructor dependencies had to be created first.',
  bl_c2: '@Autowired fields and setters are filled in.',
  bl_c3: 'Post-processors see the raw object before its init callbacks run.',
  bl_c4: '@PostConstruct runs on the raw object. Dependencies are available, but there is no proxy yet.',
  bl_c5: 'The AOP post-processor wraps the bean because it has @Transactional methods. Other beans created from now on receive the proxy.',
  bl_c6: 'All singletons exist. External calls go through the proxy to the target.',
  bl_c7: 'On graceful shutdown the context calls @PreDestroy. A killed process (SIGKILL) never runs it.',
  bl_c_fail: 'No bean of type LedgerClient exists: UnsatisfiedDependencyException. The context closes and the application does not start.',
  bl_obj: 'What other beans receive', bl_none: 'nothing yet', bl_raw: 'raw PaymentService', bl_proxy: 'proxy → PaymentService', bl_failed: 'startup failed', bl_gone: 'destroyed',

  ml_title: 'Heap over time: healthy sawtooth vs leak',
  ml_try: 'Step a healthy service several times. Then switch on the static-map leak and keep stepping.',
  ml_expect: 'Healthy: usage after full GC returns to the same floor. Leaking: the floor climbs until OutOfMemoryError.',
  ml_leak: 'Leak: static map keeps every request (failure)',
  ml_used: 'Heap used', ml_floor: 'Live after full GC', ml_chart: 'Heap used per step (red line = -Xmx)',
  ml_path: 'GC root → static field → HashMap → {n} byte[] entries',
  ml_nopath: 'No growing reference chain: request objects become unreachable.',
  ml_c_idle: 'The service just started. Each Step is a batch of requests.',
  ml_c_alloc: 'Requests allocate objects. Heap usage rises.',
  ml_c_gc: 'The heap filled up, so a full collection ran. It could only get down to {f} MB.',
  ml_c_gcleak: ' That floor is higher than last time: something still references old requests.',
  ml_c_oom: 'Full GC cannot free enough memory: OutOfMemoryError. With HeapDumpOnOutOfMemoryError a dump is written now.',

  hh_title: 'Three responses, one connection: head-of-line blocking',
  hh_try: 'Pick a protocol, press "Lose next packet", then Step to the end. Repeat with the others, then try "Slow response A".',
  hh_expect: 'HTTP/1.1: B and C wait behind A. HTTP/2: a slow A no longer blocks, but one lost packet stalls all streams. HTTP/3: a lost packet stalls only its own stream.',
  hh_proto: 'Protocol', hh_lose: 'Lose next packet', hh_slow: 'Slow response A (failure)',
  hh_legend: '✓ delivered to app · ⏸ arrived, waiting for an earlier packet · ✕ lost · ○ not sent',
  hh_time: 'Time', hh_done: 'done at t={t}', hh_note: 'Simplified: one packet per time unit; HTTP/1.1 shown without pipelining on a single connection (browsers open several).',
  hh_c_idle: 'Three responses (A, B, C) of 3 packets each. Press Step.',
  hh_c_armed: 'The next packet sent will be lost.',
  hh_c_send: 'Packet {p} sent and arrived.',
  hh_c_lost: 'Packet {p} was lost. The sender notices and retransmits later.',
  hh_c_re: 'Packet {p} retransmitted: everything buffered behind it can now be delivered.',
  hh_c_held: ' {n} arrived packet(s) are held back, waiting for the missing one.',
  hh_c_wait: 'Nothing to send: the server is still preparing response A, and HTTP/1.1 cannot answer B or C first.',
  hh_c_idlewait: 'Waiting for the retransmission or for the server.',
  hh_c_end: 'All responses delivered at t={t}.'
}, {
  bl_title: 'Vòng đời bean: từ định nghĩa đến shutdown',
  bl_try: 'Bước qua một lần khởi động bình thường và để ý lúc proxy xuất hiện. Đặt lại, bật "Thiếu dependency" rồi bước lại.',
  bl_expect: 'Proxy chỉ được tạo sau @PostConstruct, nên lời gọi @Transactional bên trong đó không bị chặn. Thiếu một dependency làm dừng cả quá trình khởi động.',
  bl_fail: 'Thiếu dependency (lỗi)',
  bl_s0: 'Đọc bean definition', bl_s1: 'Khởi tạo (constructor)', bl_s2: 'Inject field / setter',
  bl_s3: 'BeanPostProcessor: before init', bl_s4: '@PostConstruct', bl_s5: 'BeanPostProcessor: after init (proxy)',
  bl_s6: 'Sẵn sàng: phục vụ request', bl_s7: '@PreDestroy (shutdown)',
  bl_c_idle: 'Chưa có gì tồn tại. Bấm Bước.',
  bl_c0: 'Spring quét class và configuration rồi ghi lại các bản thiết kế. Chưa object nào được tạo.',
  bl_c1: 'PaymentService được khởi tạo. Các dependency của constructor phải được tạo trước.',
  bl_c2: 'Các field và setter @Autowired được gán.',
  bl_c3: 'Post-processor nhìn thấy object gốc trước khi các init callback chạy.',
  bl_c4: '@PostConstruct chạy trên object gốc. Dependency đã có, nhưng chưa có proxy.',
  bl_c5: 'AOP post-processor bọc bean vì nó có method @Transactional. Các bean tạo sau đó sẽ nhận proxy.',
  bl_c6: 'Mọi singleton đã tồn tại. Lời gọi từ bên ngoài đi qua proxy rồi tới target.',
  bl_c7: 'Khi shutdown êm, context gọi @PreDestroy. Process bị kill (SIGKILL) sẽ không bao giờ chạy nó.',
  bl_c_fail: 'Không có bean kiểu LedgerClient: UnsatisfiedDependencyException. Context đóng lại và ứng dụng không khởi động.',
  bl_obj: 'Thứ các bean khác nhận được', bl_none: 'chưa có gì', bl_raw: 'PaymentService gốc', bl_proxy: 'proxy → PaymentService', bl_failed: 'khởi động thất bại', bl_gone: 'đã hủy',

  ml_title: 'Heap theo thời gian: răng cưa bình thường vs leak',
  ml_try: 'Bước vài lần với service bình thường. Sau đó bật leak static map và bước tiếp.',
  ml_expect: 'Bình thường: sau full GC, mức dùng quay về cùng một đáy. Bị leak: đáy tăng dần đến OutOfMemoryError.',
  ml_leak: 'Leak: static map giữ lại mọi request (lỗi)',
  ml_used: 'Heap đang dùng', ml_floor: 'Còn sống sau full GC', ml_chart: 'Heap dùng theo từng bước (đường đỏ = -Xmx)',
  ml_path: 'GC root → static field → HashMap → {n} entry byte[]',
  ml_nopath: 'Không có chuỗi tham chiếu nào lớn dần: object của request trở nên unreachable.',
  ml_c_idle: 'Service vừa khởi động. Mỗi Bước là một đợt request.',
  ml_c_alloc: 'Request cấp phát object. Mức dùng heap tăng.',
  ml_c_gc: 'Heap đầy nên full GC chạy. Nó chỉ giảm được xuống {f} MB.',
  ml_c_gcleak: ' Đáy này cao hơn lần trước: vẫn còn thứ gì đó tham chiếu các request cũ.',
  ml_c_oom: 'Full GC không giải phóng đủ bộ nhớ: OutOfMemoryError. Nếu bật HeapDumpOnOutOfMemoryError, heap dump được ghi lúc này.',

  hh_title: 'Ba response, một connection: head-of-line blocking',
  hh_try: 'Chọn protocol, bấm "Làm mất packet kế tiếp", rồi Bước đến hết. Lặp lại với các protocol khác, sau đó thử "Response A chậm".',
  hh_expect: 'HTTP/1.1: B và C chờ sau A. HTTP/2: A chậm không còn chặn, nhưng mất một packet làm mọi stream đứng lại. HTTP/3: mất packet chỉ chặn stream của nó.',
  hh_proto: 'Protocol', hh_lose: 'Làm mất packet kế tiếp', hh_slow: 'Response A chậm (lỗi)',
  hh_legend: '✓ đã giao cho app · ⏸ đã tới, đang chờ packet trước đó · ✕ bị mất · ○ chưa gửi',
  hh_time: 'Thời gian', hh_done: 'xong tại t={t}', hh_note: 'Đơn giản hóa: mỗi đơn vị thời gian một packet; HTTP/1.1 vẽ trên một connection, không pipelining (trình duyệt mở nhiều connection).',
  hh_c_idle: 'Ba response (A, B, C), mỗi cái 3 packet. Bấm Bước.',
  hh_c_armed: 'Packet gửi tiếp theo sẽ bị mất.',
  hh_c_send: 'Packet {p} đã gửi và tới nơi.',
  hh_c_lost: 'Packet {p} bị mất. Bên gửi phát hiện và retransmit sau.',
  hh_c_re: 'Packet {p} được retransmit: mọi thứ đang buffer phía sau giờ giao được.',
  hh_c_held: ' {n} packet đã tới nhưng bị giữ lại, chờ packet còn thiếu.',
  hh_c_wait: 'Không có gì để gửi: server vẫn đang chuẩn bị response A, và HTTP/1.1 không thể trả B hay C trước.',
  hh_c_idlewait: 'Đang chờ retransmission hoặc chờ server.',
  hh_c_end: 'Mọi response đã giao xong tại t={t}.'
})

VIZ['bean-lifecycle'] = function (el) {
  let step = -1, fail = false
  el.innerHTML = vzShell(t('bl_title'), `
    <label style="font-size:13px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-opt="fail"> ${t('bl_fail')}</label>
    ${vzControls({ step: true })}
    <div class="bl-dyn"></div>`, t('bl_try'), t('bl_expect'))
  // with a missing dependency, creation fails at instantiation
  const failed = () => fail && step >= 1
  function draw() {
    const rows = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
      const bad = failed() && i === 1
      const done = !failed() ? i < step : i < 1
      const cur = !failed() && i === step
      const color = bad ? '--red' : cur ? '--blue' : done ? '--green' : '--border'
      return `<div style="border:2px solid var(${color});background:var(${cur ? '--blue-bg' : '--bg2'});border-radius:6px;padding:4px 8px;font-size:12.5px;margin:3px 0">${bad ? '✕' : cur ? '▶' : done ? '✓' : '○'} ${t('bl_s' + i)}</div>`
    }).join('')
    const obj = failed() ? 'bl_failed' : step < 1 ? 'bl_none' : step < 5 ? 'bl_raw' : step < 7 ? 'bl_proxy' : 'bl_gone'
    const dyn = el.querySelector('.bl-dyn')
    if (dyn) dyn.innerHTML = `<div style="margin-top:.5rem">${rows}</div><div style="margin-top:.4rem;font-size:12.5px">${t('bl_obj')}: <span class="vz-chip">${t(obj)}</span></div>`
    vzCaption(el, failed() ? t('bl_c_fail') : step < 0 ? t('bl_c_idle') : t('bl_c' + step))
  }
  const box = el.querySelector('[data-opt="fail"]')
  box.addEventListener('change', () => { fail = !!box.checked; step = -1; draw() })
  el.querySelector('[data-vz="step"]').addEventListener('click', () => { if (!failed() && step < 7) step++; draw() })
  el.querySelector('[data-vz="reset"]').addEventListener('click', () => { step = -1; draw() })
  draw()
}

VIZ['mem-leak'] = function (el) {
  const MAX = 256, BASE = 60, ALLOC = 45, LEAK = 18
  let leak = false, s = null
  const init = () => { s = { used: BASE, floor: BASE, retained: 0, hist: [BASE], gc: false, grew: false, oom: false, n: 0 } }
  function tick() {
    if (s.oom) return
    s.n++
    s.gc = false
    if (leak) s.retained += LEAK
    const next = s.used + ALLOC + (leak ? LEAK : 0)
    if (next >= MAX) {
      const floor = BASE + s.retained
      s.grew = floor > s.floor
      s.floor = Math.min(floor, MAX)
      s.used = s.floor
      s.gc = true
      if (floor >= MAX - ALLOC) { s.oom = true; s.used = MAX }
    } else s.used = next
    s.hist.push(s.used)
    if (s.hist.length > 30) s.hist.shift()
  }
  function chart() {
    const W = 300, H = 90, y = v => (H - v / MAX * (H - 6)).toFixed(1)
    const pts = s.hist.map((v, i) => `${(i * W / 29).toFixed(1)},${y(v)}`).join(' ')
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="110" role="img" aria-label="${vzEsc(t('ml_chart'))}">
      <line x1="0" x2="${W}" y1="${y(MAX)}" y2="${y(MAX)}" stroke="var(--red)" stroke-width="1.5"/>
      <line x1="0" x2="${W}" y1="${y(s.floor)}" y2="${y(s.floor)}" stroke="var(--amber)" stroke-dasharray="4 3"/>
      <polyline points="${pts}" fill="none" stroke="var(--blue)" stroke-width="2"/></svg>`
  }
  function draw() {
    const dyn = el.querySelector('.ml-dyn')
    if (dyn) dyn.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:.5rem 0">
        <span class="vz-chip">${t('ml_used')}: ${s.used} / ${MAX} MB</span>
        <span class="vz-chip">${t('ml_floor')}: ${s.floor} MB</span>
        ${s.oom ? '<span class="vz-chip" style="color:var(--red)">✕ OutOfMemoryError</span>' : ''}
      </div>
      <div style="font-size:12px;color:var(--muted)">${t('ml_chart')}</div>${chart()}
      <div style="font-size:12.5px;margin-top:.4rem;font-family:monospace">${s.retained ? t('ml_path', { n: s.retained * 20 }) : t('ml_nopath')}</div>`
    let msg = t('ml_c_idle')
    if (s.oom) msg = t('ml_c_oom')
    else if (s.gc) msg = t('ml_c_gc', { f: s.floor }) + (s.grew ? t('ml_c_gcleak') : '')
    else if (s.n) msg = t('ml_c_alloc')
    vzCaption(el, msg)
  }
  el.innerHTML = vzShell(t('ml_title'), `
    <label style="font-size:13px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-opt="leak"> ${t('ml_leak')}</label>
    ${vzControls({ step: true })}
    <div class="ml-dyn"></div>`, t('ml_try'), t('ml_expect'))
  const box = el.querySelector('[data-opt="leak"]')
  box.addEventListener('change', () => { leak = !!box.checked })
  el.querySelector('[data-vz="step"]').addEventListener('click', () => { tick(); draw() })
  el.querySelector('[data-vz="reset"]').addEventListener('click', () => { init(); draw() })
  init(); draw()
}

VIZ['http-hol'] = function (el) {
  const IDS = ['A', 'B', 'C'], N = 3, RTT = 9, SLOW = 6
  const PROTOS = { h1: 'HTTP/1.1', h2: 'HTTP/2', h3: 'HTTP/3' }
  let proto = 'h1', slow = false, s = null

  const init = () => { s = { now: 0, pk: IDS.map(() => []), order: [], rr: 0, arm: false, msg: null, done: [null, null, null] } }
  const delivered = p => {
    // TCP (h1, h2): in order across the connection. QUIC (h3): in order per stream.
    const list = proto === 'h3' ? s.pk[p.stream] : s.order
    for (const q of list) { if (!q.arrived) return false; if (q === p) return true }
    return false
  }
  const ready = i => !(slow && i === 0 && s.now < SLOW)
  function nextStream() {
    if (proto === 'h1') {
      const i = s.pk.findIndex(l => l.length < N)
      return i >= 0 && ready(i) ? i : -1
    }
    for (let k = 0; k < IDS.length; k++) {
      const i = (s.rr + k) % IDS.length
      if (s.pk[i].length < N && ready(i)) { s.rr = i + 1; return i }
    }
    return -1
  }
  const finished = () => s.done.every(d => d !== null)
  const name = p => IDS[p.stream] + p.idx

  function tick() {
    if (finished()) return
    s.now++
    const re = s.order.find(p => !p.arrived && p.retryAt <= s.now)
    if (re) { re.arrived = true; s.msg = ['hh_c_re', { p: name(re) }] }
    else {
      const i = nextStream()
      if (i >= 0) {
        const p = { stream: i, idx: s.pk[i].length + 1, arrived: !s.arm, retryAt: s.arm ? s.now + RTT : 0 }
        s.pk[i].push(p); s.order.push(p)
        s.msg = [s.arm ? 'hh_c_lost' : 'hh_c_send', { p: name(p) }]
        s.arm = false
      } else s.msg = [proto === 'h1' && !ready(0) ? 'hh_c_wait' : 'hh_c_idlewait', {}]
    }
    s.pk.forEach((l, i) => { if (s.done[i] === null && l.length === N && l.every(delivered)) s.done[i] = s.now })
  }

  function draw() {
    let held = 0
    const rows = s.pk.map((l, i) => {
      const cells = Array.from({ length: N }, (_, k) => {
        const p = l[k]
        let sym = '○', color = '--border'
        if (p && !p.arrived) { sym = '✕'; color = '--red' }
        else if (p && delivered(p)) { sym = '✓'; color = '--green' }
        else if (p) { sym = '⏸'; color = '--amber'; held++ }
        return `<span style="display:inline-block;min-width:44px;text-align:center;border:2px solid var(${color});border-radius:6px;padding:3px 4px;font-size:12px">${sym} ${IDS[i]}${k + 1}</span>`
      }).join('')
      return `<div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin:4px 0"><strong style="width:16px">${IDS[i]}</strong>${cells}${s.done[i] !== null ? `<span class="vz-chip">${t('hh_done', { t: s.done[i] })}</span>` : ''}</div>`
    }).join('')
    const dyn = el.querySelector('.hh-dyn')
    if (dyn) dyn.innerHTML = `<div style="margin:.5rem 0"><span class="vz-chip">${t('hh_time')} t=${s.now}</span></div>${rows}
      <div style="font-size:12px;color:var(--muted);margin-top:.4rem">${t('hh_legend')}<br>${t('hh_note')}</div>`
    let msg = s.msg ? t(s.msg[0], s.msg[1]) : t('hh_c_idle')
    if (held) msg += t('hh_c_held', { n: held })
    if (finished()) msg += ' ' + t('hh_c_end', { t: s.now })
    if (s.arm) msg = t('hh_c_armed')
    vzCaption(el, msg)
  }

  el.innerHTML = vzShell(t('hh_title'), `
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><strong style="font-size:12px">${t('hh_proto')}:</strong>
      ${Object.keys(PROTOS).map(k => `<button class="viz-btn${k === proto ? ' on' : ''}" data-proto="${k}" aria-pressed="${k === proto}">${PROTOS[k]}</button>`).join('')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:.6rem 0 0">
      <button class="viz-btn bad" data-vz="lose">${t('hh_lose')}</button>
      <label style="font-size:13px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-opt="slow"> ${t('hh_slow')}</label></div>
    ${vzControls({ step: true })}
    <div class="hh-dyn"></div>`, t('hh_try'), t('hh_expect'))

  const reset = () => { init(); draw() }
  el.querySelectorAll('[data-proto]').forEach(b => b.addEventListener('click', () => {
    proto = b.getAttribute('data-proto')
    el.querySelectorAll('[data-proto]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)) })
    reset()
  }))
  const box = el.querySelector('[data-opt="slow"]')
  box.addEventListener('change', () => { slow = !!box.checked; reset() })
  el.querySelector('[data-vz="lose"]').addEventListener('click', () => { s.arm = true; draw() })
  el.querySelector('[data-vz="step"]').addEventListener('click', () => { tick(); draw() })
  el.querySelector('[data-vz="reset"]').addEventListener('click', reset)
  init(); draw()
}
