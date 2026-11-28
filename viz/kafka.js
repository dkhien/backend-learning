// ── Kafka simulations (weeks 17–18) ───────────────────────────
// VIZ["kafka-sandbox"]  progressive stepper: problem → log → partition → key → consumer group → broker.
// VIZ["kafka-journey"]  journey of one message with fault toggles, concept map, diagnose.
// Ideas (not code) borrowed and credited in the week refs: live "what's happening" caption
// (idsulik/kafka-concepts-visualizer); end/committed/lag table, slow consumer, key shown on each
// message (martin-mazzini/kafka-visualizer); speed selector and replica copies (Aiven / SoftwareMill);
// step controls with a high-watermark marker (sandeepkv93 distributed-systems-visualizer).
;(function(){

// Toy hash so the arithmetic is visible. Real producers use murmur2(keyBytes) % partitions.
const KF_HASH = { 'acc-1': 12, 'acc-2': 7, 'acc-3': 5 }
const KF_KEYS = ['acc-1', 'acc-2', 'acc-3']
const KF_COL = { 'acc-1': 'blue', 'acc-2': 'green', 'acc-3': 'purple' }

const KF_CSS = `<style>
.kf-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:.35rem 0}
.kf-box{border:1.5px solid var(--border2);border-radius:8px;padding:.45rem .6rem;background:var(--bg2);font-size:12.5px;min-width:118px;line-height:1.45}
.kf-box.dead{border-style:dashed;opacity:.65}
.kf-box.hi{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-bg)}
.kf-box small,.kf-lane-h small{color:var(--muted);font-size:11px}
.kf-lane{display:flex;align-items:center;gap:3px;padding:4px 0;border-bottom:1px dashed var(--border);min-height:46px}
.kf-lane-h{min-width:70px;font-size:11.5px;font-weight:700;color:var(--muted);flex:0 0 auto;line-height:1.25}
.kf-cell{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:40px;height:40px;border-radius:6px;border:1.5px solid var(--border2);background:var(--bg3);color:var(--text);font-size:11.5px;font-weight:700;line-height:1.1;flex:0 0 auto}
.kf-cell small{font-weight:500;font-size:9px;opacity:.8}
.kf-cell.done{opacity:.4}
.kf-bm{font-size:10.5px;font-weight:700;padding:1px 4px;border-radius:4px;background:var(--amber-bg);color:var(--amber);border:1px solid var(--amber-lt);flex:0 0 auto;white-space:nowrap}
.kf-tbl{width:100%;border-collapse:collapse;font-size:12px;margin-top:.5rem}
.kf-tbl th,.kf-tbl td{border-bottom:1px solid var(--border);padding:3px 6px;text-align:left}
.kf-tbl th{color:var(--muted);font-weight:700;font-size:11px}
.kf-panel{border-left:3px solid var(--accent);background:var(--bg2);padding:.5rem .75rem;border-radius:6px;font-size:13px;line-height:1.6;margin-bottom:.5rem}
.kf-chip-new{border-color:var(--accent);color:var(--accent)}
.kf-banner{padding:.55rem .8rem;border-radius:8px;font-weight:600;font-size:13px;margin:.5rem 0;border:1.5px solid;line-height:1.55}
.kf-ok{background:var(--green-bg);color:var(--green);border-color:var(--green-lt)}
.kf-bad{background:var(--red-bg);color:var(--red);border-color:var(--red-lt)}
.kf-warn{background:var(--amber-bg);color:var(--amber);border-color:var(--amber-lt)}
.kf-st{font-size:11.5px;padding:.35rem .5rem;border-radius:6px;border:1.5px solid var(--border2);background:var(--bg2);min-width:86px;text-align:center;line-height:1.35}
.kf-st.cur{border-color:var(--accent);background:var(--accent-bg);font-weight:700}
.kf-st.next{border-style:dashed;border-color:var(--accent)}
.kf-st.past{opacity:.55}
.kf-lbl{font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin:.6rem 0 .2rem}
.kf-set-l{font-size:12px;font-weight:700;color:var(--muted);min-width:170px}
.kf-svg{display:block;width:100%;height:auto;max-width:900px}
.kf-svg g[data-k]{cursor:pointer}
.kf-svg g[data-k]:focus{outline:none}
.kf-svg g[data-k]:focus rect{stroke:var(--accent);stroke-width:2.5px}
.kf-ol{margin:.3rem 0 .3rem 1.2rem;font-size:13px;line-height:1.6}
</style>`

function kfKeyStyle(k){ if (!k) return ''; const c = KF_COL[k]; return `border-color:var(--${c});background:var(--${c}-bg);color:var(--${c})` }
function kfBtn(k, label, o){
  o = o || {}
  return `<button class="viz-btn${o.on ? ' on' : ''}${o.bad ? ' bad' : ''}${o.ok ? ' viz-btn-ok' : ''}" data-k="${k}"` +
    (o.a !== undefined ? ` data-a="${o.a}"` : '') + (o.dis ? ' disabled' : '') +
    (o.pressed !== undefined ? ` aria-pressed="${o.pressed ? 'true' : 'false'}"` : '') + `>${label}</button>`
}
// One delegated listener for buttons and keyboard-focusable SVG nodes.
function kfBind(el, fn){
  el.addEventListener('click', ev => {
    const tg = ev.target
    const b = tg && tg.closest ? tg.closest('[data-k],[data-vz],[data-speed]') : null
    if (!b || b.disabled) return
    fn(b.getAttribute('data-k'), b.getAttribute('data-a'), b.getAttribute('data-vz'), b.getAttribute('data-speed'), b)
  })
  el.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return
    const tg = ev.target
    if (!tg || !tg.getAttribute || tg.tagName === 'BUTTON') return
    const k = tg.getAttribute('data-k')
    if (!k) return
    ev.preventDefault()
    fn(k, tg.getAttribute('data-a'), null, null, tg)
  })
}
// Play / pause / speed wrapper around vzTick.
function kfPlayer(el, stepFn, isDone){
  let timer = null, speed = 'normal'
  const P = {
    playing(){ return timer !== null },
    label(){ const b = el.querySelector('[data-vz="play"]'); if (b) b.textContent = timer !== null ? t('vz_pause') : t('vz_play') },
    stop(){ if (timer !== null) { clearInterval(timer); timer = null } P.label() },
    start(){
      if (timer !== null) clearInterval(timer)
      timer = vzTick(el, () => { if (isDone()) { P.stop(); return } stepFn() }, vzSpeedMs(1100, speed))
      P.label()
    },
    toggle(){ if (timer !== null) P.stop(); else P.start() },
    setSpeed(s, b){
      speed = s
      el.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b))
      if (timer !== null) P.start()
    },
  }
  return P
}

// ═════════════════════════════════════════════════════════════
// VIZ["kafka-sandbox"]
// ═════════════════════════════════════════════════════════════
const KF_LEVEL_TERMS = [
  ['sync', 'buffer'],
  ['producer', 'topic', 'message', 'offset', 'replay'],
  ['partition'],
  ['key'],
  ['consumer', 'group', 'rebalance', 'lag'],
  ['broker', 'cluster'],
]

VIZ["kafka-sandbox"] = function(el){
  const MAX = 6, SHOW = 12
  let S = fresh(1), cap = ''

  function fresh(level){
    const parts = level >= 3 ? 3 : 1
    return {
      level, parts, seq: 0, rr: 0, key: level >= 5 ? 'none' : 'acc-1', stopped: false, ok: 0, fail: 0,
      logs: Array.from({ length: parts }, () => []),
      commA: new Array(parts).fill(0), commB: new Array(parts).fill(0),
      cons: [{ id: 1, active: true, slow: false, skip: 0, rr: 0 }],
      groupB: false, bRr: 0, rebal: 0, brokers: [true, true, true],
    }
  }
  const leaderOf = p => p % 3
  const online = p => S.level < 6 || S.brokers[leaderOf(p)]
  const lagA = () => S.logs.reduce((n, l, p) => n + l.length - S.commA[p], 0)
  function owners(){
    const act = S.cons.filter(c => c.active)
    const o = []
    for (let p = 0; p < S.parts; p++) o.push(act.length ? act[p % act.length].id : null)
    return o
  }
  function levelCap(){ return t('kafka_sb_cap_level', { n: S.level, name: t('kafka_sb_l' + S.level + '_name') }) }

  function send(){
    if (S.level === 1) {
      if (S.stopped) { S.fail++; cap = t('kafka_sb_cap_l1_fail', { n: S.fail }) }
      else { S.ok++; cap = t('kafka_sb_cap_l1_ok') }
      return true
    }
    if (S.logs.some(l => l.length >= 40)) { cap = t('kafka_sb_cap_full'); return false }
    const key = S.level >= 4 && S.key !== 'none' ? S.key : null
    let p, how = ''
    if (S.parts === 1) p = 0
    else if (key) { p = KF_HASH[key] % S.parts; how = t('kafka_sb_cap_hash', { key, h: KF_HASH[key], n: S.parts, p }) }
    else { p = S.rr % S.parts; S.rr++; how = t('kafka_sb_cap_nokey', { p }) }
    if (!online(p)) { cap = t('kafka_sb_cap_send_down', { p, b: leaderOf(p) + 1 }); return false }
    S.seq++
    S.logs[p].push({ k: key, n: S.seq })
    cap = t('kafka_sb_cap_sent', { n: S.seq, p, o: S.logs[p].length - 1 }) + (how ? ' ' + how : '')
    return true
  }

  function tick(){
    if (S.level === 1) { cap = t('kafka_sb_cap_l1_step'); return }
    let done = 0, blocked = 0, skipped = 0
    const rebalancing = S.rebal > 0
    if (rebalancing) S.rebal--
    else if (!(S.level < 5 && S.stopped)) {
      const own = owners()
      S.cons.forEach(c => {
        if (!c.active) return
        const mine = []
        own.forEach((id, p) => { if (id === c.id) mine.push(p) })
        if (!mine.length) return
        if (c.slow) { c.skip = (c.skip + 1) % 3; if (c.skip !== 1) { skipped++; return } }
        for (let k = 0; k < mine.length; k++) {
          const p = mine[(c.rr + k) % mine.length]
          if (S.commA[p] < S.logs[p].length) {
            if (!online(p)) { blocked++; continue }
            S.commA[p]++; c.rr = (c.rr + k + 1) % mine.length; done++; break
          }
        }
      })
    }
    if (S.groupB) {
      for (let k = 0; k < S.parts; k++) {
        const p = (S.bRr + k) % S.parts
        if (S.commB[p] < S.logs[p].length && online(p)) { S.commB[p]++; S.bRr = (p + 1) % S.parts; done++; break }
      }
    }
    const lag = lagA()
    if (rebalancing) cap = t(S.rebal > 0 ? 'kafka_sb_cap_rebal_wait' : 'kafka_sb_cap_rebal_done', { lag })
    else if (done) cap = t('kafka_sb_cap_step', { n: done, lag })
    else if (S.level < 5 && S.stopped) cap = t('kafka_sb_cap_stopped', { lag })
    else if (blocked) cap = t('kafka_sb_cap_blocked', { lag })
    else if (lag) cap = t('kafka_sb_cap_waiting', { lag })
    else cap = t('kafka_sb_cap_idle')
    if (skipped && !rebalancing) cap += ' ' + t('kafka_sb_cap_slowskip')
  }

  function act(k, a){
    const n = a !== null && a !== undefined ? parseInt(a, 10) : NaN
    if (k === 'next' && S.level < MAX) { P.stop(); S = fresh(S.level + 1); cap = levelCap() }
    else if (k === 'prev' && S.level > 1) { P.stop(); S = fresh(S.level - 1); cap = levelCap() }
    else if (k === 'send') send()
    else if (k === 'burst') {
      let ok = 0
      for (let i = 0; i < 5; i++) if (send()) ok++
      if (ok) cap = t('kafka_sb_cap_burst', { n: ok }) + ' ' + cap
    }
    else if (k === 'stop') { S.stopped = !S.stopped; cap = t(S.stopped ? 'kafka_sb_cap_stop' : 'kafka_sb_cap_start', { lag: lagA() }) }
    else if (k === 'rewind') { S.commA = S.commA.map(() => 0); cap = t('kafka_sb_cap_rewind', { lag: lagA() }) }
    else if (k === 'key') { S.key = a; cap = a === 'none' ? t('kafka_sb_cap_key_none') : t('kafka_sb_cap_key', { key: a, h: KF_HASH[a], n: S.parts, p: KF_HASH[a] % S.parts }) }
    else if (k === 'addpart' && S.parts < 4) {
      const before = KF_KEYS.map(x => KF_HASH[x] % S.parts)
      S.parts++; S.logs.push([]); S.commA.push(0); S.commB.push(0)
      const moved = KF_KEYS.filter((x, i) => KF_HASH[x] % S.parts !== before[i])
        .map(x => `${x}: P${before[KF_KEYS.indexOf(x)]} → P${KF_HASH[x] % S.parts}`)
      if (S.level >= 5) S.rebal = 2
      cap = t('kafka_sb_cap_addpart', { n: S.parts, list: moved.join(', ') || '-' })
    }
    else if (k === 'addc' && S.cons.length < 5) {
      S.cons.push({ id: S.cons.length + 1, active: true, slow: false, skip: 0, rr: 0 }); S.rebal = 2
      const act = S.cons.filter(c => c.active).length
      cap = t('kafka_sb_cap_addc', { id: S.cons.length }) + (act > S.parts ? ' ' + t('kafka_sb_cap_idlec', { p: S.parts }) : '')
    }
    else if (k === 'rmc') {
      const c = S.cons.find(x => x.id === n)
      if (c && c.active) { c.active = false; S.rebal = 2; cap = t('kafka_sb_cap_rmc', { id: n }) }
    }
    else if (k === 'slow') {
      const c = S.cons.find(x => x.id === n)
      if (c) { c.slow = !c.slow; c.skip = 0; cap = t(c.slow ? 'kafka_sb_cap_slow_on' : 'kafka_sb_cap_slow_off', { id: n }) }
    }
    else if (k === 'groupb') {
      S.groupB = !S.groupB; S.commB = S.commB.map(() => 0); S.bRr = 0
      cap = t(S.groupB ? 'kafka_sb_cap_groupb_on' : 'kafka_sb_cap_groupb_off')
    }
    else if (k === 'broker' && n >= 0 && n < 3) {
      S.brokers[n] = !S.brokers[n]
      const ps = []
      for (let p = 0; p < S.parts; p++) if (leaderOf(p) === n) ps.push('P' + p)
      cap = t(S.brokers[n] ? 'kafka_sb_cap_broker_up' : 'kafka_sb_cap_broker_down', { b: n + 1, list: ps.join(', ') })
    }
  }

  // ── rendering ──
  function chipsHTML(){
    let h = ''
    for (let l = 1; l <= S.level; l++) KF_LEVEL_TERMS[l - 1].forEach(x => {
      h += `<span class="vz-chip${l === S.level ? ' kf-chip-new' : ''}">${l === S.level ? '★ ' : ''}${t('kafka_term_' + x)}</span>`
    })
    return `<div class="kf-row" aria-label="${t('kafka_sb_learned')}"><span class="kf-set-l" style="min-width:0">${t('kafka_sb_learned')}</span>${h}</div>`
  }
  function laneHTML(p){
    const log = S.logs[p], len = log.length, start = Math.max(0, len - SHOW)
    const bms = []
    bms.push({ at: S.commA[p], txt: '▸' + t('kafka_sb_bm_a') })
    if (S.groupB && S.level >= 5) bms.push({ at: S.commB[p], txt: '▸' + t('kafka_sb_bm_b') })
    const mark = i => bms.filter(b => (b.at === i) || (i === start && b.at < start)).map(b => `<span class="kf-bm">${b.txt}</span>`).join('')
    let cells = start > 0 ? `<span class="kf-lane-h" style="min-width:0">…</span>` : ''
    for (let i = start; i < len; i++) {
      const m = log[i]
      cells += mark(i) + `<span class="kf-cell${i < S.commA[p] ? ' done' : ''}" style="${kfKeyStyle(m.k)}" title="offset ${i}${m.k ? ', key ' + m.k : ''}"><small>o${i}</small>#${m.n}${S.level >= 4 ? `<small>${m.k || t('kafka_sb_nokey_short')}</small>` : ''}</span>`
    }
    cells += bms.filter(b => b.at >= len).map(b => `<span class="kf-bm">${b.txt}</span>`).join('')
    if (!len) cells = `<small style="color:var(--muted)">${t('kafka_sb_empty')}</small> ` + bms.map(b => `<span class="kf-bm">${b.txt}</span>`).join('')
    const head = S.parts > 1 ? 'P' + p : t('kafka_sb_lane')
    const br = S.level >= 6 ? `<br><small>${t('kafka_sb_on_broker', { b: leaderOf(p) + 1 })}${online(p) ? '' : ' ✖ ' + t('kafka_sb_offline')}</small>` : ''
    return `<div class="kf-lane"><div class="kf-lane-h">${head}${br}</div>${cells}</div>`
  }
  function consumersHTML(){
    const L = S.level
    if (L < 5) {
      return `<div class="kf-row"><div class="kf-box${S.stopped ? ' dead' : ''}"><strong>${t('kafka_sb_billing')}</strong><br>
        <small>${S.stopped ? '✖ ' + t('kafka_sb_down') : '✓ ' + t('kafka_sb_up')}</small></div>
        ${kfBtn('stop', S.stopped ? t('kafka_sb_start_b') : t('kafka_sb_stop_b'), { bad: !S.stopped, ok: S.stopped })}</div>`
    }
    const own = owners()
    let h = `<div class="kf-lbl">${t('kafka_sb_group_a')}${S.rebal > 0 ? ' · ⟳ ' + t('kafka_sb_rebalancing') : ''}</div><div class="kf-row">`
    S.cons.forEach(c => {
      const mine = own.map((id, p) => id === c.id ? 'P' + p : null).filter(Boolean)
      const st = !c.active ? '✖ ' + t('kafka_sb_removed') : mine.length ? mine.join(', ') : '○ ' + t('kafka_sb_idle')
      h += `<div class="kf-box${c.active ? '' : ' dead'}"><strong>billing-${c.id}</strong>${c.slow && c.active ? ' 🐢' : ''}<br><small>${st}</small>`
      if (c.active) h += `<div class="kf-row">${kfBtn('slow', c.slow ? t('kafka_sb_fast') : t('kafka_sb_slow'), { a: c.id, pressed: c.slow })}${kfBtn('rmc', t('kafka_sb_remove'), { a: c.id, bad: true })}</div>`
      h += `</div>`
    })
    h += `</div>`
    if (S.groupB) h += `<div class="kf-lbl">${t('kafka_sb_group_b')}</div><div class="kf-row"><div class="kf-box"><strong>audit-1</strong><br><small>${Array.from({ length: S.parts }, (_, p) => 'P' + p).join(', ')}</small></div></div>`
    return h
  }
  function brokersHTML(){
    let h = `<div class="kf-lbl">${t('kafka_sb_cluster')}</div><div class="kf-row">`
    for (let b = 0; b < 3; b++) {
      const ps = []
      for (let p = 0; p < S.parts; p++) if (leaderOf(p) === b) ps.push('P' + p)
      h += `<div class="kf-box${S.brokers[b] ? '' : ' dead'}"><strong>broker ${b + 1}</strong> ${S.brokers[b] ? '✓' : '✖ ' + t('kafka_sb_down')}<br>
        <small>${t('kafka_sb_hosts')}: ${ps.join(', ') || '-'}</small><div class="kf-row">
        ${kfBtn('broker', S.brokers[b] ? t('kafka_sb_kill') : t('kafka_sb_restart'), { a: b, bad: S.brokers[b], ok: !S.brokers[b] })}</div></div>`
    }
    return h + `</div>`
  }
  function tableHTML(){
    const L = S.level, grpB = S.groupB && L >= 5
    let h = `<table class="kf-tbl"><thead><tr><th>${t('kafka_sb_th_part')}</th>${L >= 6 ? `<th>broker</th>` : ''}<th>${t('kafka_sb_th_end')}</th><th>${t('kafka_sb_th_comm_a')}</th>${L >= 5 ? `<th>${t('kafka_sb_th_lag_a')}</th>` : ''}${grpB ? `<th>${t('kafka_sb_th_comm_b')}</th><th>${t('kafka_sb_th_lag_b')}</th>` : ''}</tr></thead><tbody>`
    for (let p = 0; p < S.parts; p++) {
      const end = S.logs[p].length
      h += `<tr><td>P${p}</td>${L >= 6 ? `<td>${leaderOf(p) + 1}${online(p) ? '' : ' ✖'}</td>` : ''}<td>${end}</td><td>${S.commA[p]}</td>${L >= 5 ? `<td>${end - S.commA[p]}</td>` : ''}${grpB ? `<td>${S.commB[p]}</td><td>${end - S.commB[p]}</td>` : ''}</tr>`
    }
    return h + `</tbody></table>`
  }
  function actionsHTML(){
    const L = S.level
    if (L === 1) return `<div class="kf-row">${kfBtn('send', t('kafka_sb_send_req'))}</div>`
    let h = `<div class="kf-row">${kfBtn('send', t('kafka_sb_send'))}${kfBtn('burst', t('kafka_sb_send5'))}${kfBtn('rewind', t('kafka_sb_rewind'))}</div>`
    if (L >= 4) {
      h += `<div class="kf-row"><span class="kf-set-l">${t('kafka_sb_key_label')}</span>` +
        KF_KEYS.concat(['none']).map(k => kfBtn('key', k === 'none' ? t('kafka_sb_nokey') : k, { a: k, on: S.key === k, pressed: S.key === k })).join('') +
        kfBtn('addpart', t('kafka_sb_addpart'), { dis: S.parts >= 4 }) + `</div>`
      h += `<div class="kf-row"><small style="color:var(--muted)">${t('kafka_sb_hashline', { n: S.parts, map: KF_KEYS.map(k => `${k}: ${KF_HASH[k]} % ${S.parts} = P${KF_HASH[k] % S.parts}`).join(' · ') })}</small></div>`
    }
    if (L >= 5) h += `<div class="kf-row">${kfBtn('addc', t('kafka_sb_addc'), { dis: S.cons.length >= 5 })}${kfBtn('groupb', S.groupB ? t('kafka_sb_groupb_off') : t('kafka_sb_groupb_on'), { pressed: S.groupB })}</div>`
    return h
  }
  function render(){
    const L = S.level
    let h = `<div class="kf-panel"><strong>${t('kafka_sb_concept', { n: L, total: MAX })}: ${t('kafka_sb_l' + L + '_name')}</strong><br>${t('kafka_sb_l' + L + '_text')}<br>
      <strong>${t('vz_try')}</strong> ${t('kafka_sb_l' + L + '_try')}<br><strong>${t('vz_expect')}</strong> ${t('kafka_sb_l' + L + '_expect')}</div>`
    h += chipsHTML()
    h += `<div class="kf-row">${kfBtn('prev', '◀ ' + t('kafka_sb_prev'), { dis: L === 1 })}${kfBtn('next', t('kafka_sb_next') + ' ▶', { dis: L === MAX })}</div>`
    h += actionsHTML()
    if (L === 1) {
      h += `<div class="kf-row" style="margin-top:.6rem"><div class="kf-box"><strong>${t('kafka_sb_payment')}</strong><br><small>${t('kafka_sb_l1_counts', { ok: S.ok, fail: S.fail })}</small></div>
        <span style="font-size:12px;color:var(--muted)">— ${t('kafka_sb_http')} →</span></div>` + consumersHTML()
    } else {
      h += `<div class="kf-row" style="margin-top:.6rem"><div class="kf-box"><strong>${t('kafka_sb_payment')}</strong> (producer)</div>
        <span style="font-size:12px;color:var(--muted)">→ ${t('kafka_sb_appends')} →</span></div>`
      h += `<div class="kf-lbl">topic: payments</div>`
      for (let p = 0; p < S.parts; p++) h += laneHTML(p)
      h += consumersHTML()
      if (L >= 6) h += brokersHTML()
      h += tableHTML()
    }
    const dyn = el.querySelector('.kf-dyn')
    if (dyn) dyn.innerHTML = h
    vzCaption(el, cap)
  }

  el.innerHTML = vzShell(t('kafka_sb_title'), KF_CSS + `<div class="kf-dyn"></div>` + vzControls({ play: true, step: true, speed: true }), t('kafka_sb_try'), t('kafka_sb_expect'))
  const P = kfPlayer(el, () => { tick(); render() }, () => false)
  kfBind(el, (k, a, vz, sp, b) => {
    if (vz === 'play') { P.toggle(); cap = t(P.playing() ? 'kafka_sb_cap_play' : 'kafka_sb_cap_pause'); render(); return }
    if (vz === 'step') { P.stop(); tick(); render(); return }
    if (vz === 'reset') { P.stop(); S = fresh(S.level); cap = t('kafka_sb_cap_reset'); render(); return }
    if (sp) { P.setSpeed(sp, b); cap = t('kafka_sb_cap_speed', { s: t('vz_' + sp) }); render(); return }
    if (k) { act(k, a); render() }
  })
  cap = levelCap()
  render()
}

// ═════════════════════════════════════════════════════════════
// VIZ["kafka-journey"]
// ═════════════════════════════════════════════════════════════
const KF_NODES = {
  producer: [90, 40], key: [90, 130], acks: [90, 220], minisr: [90, 310],
  topic: [300, 40], partition: [300, 130], replica: [300, 220], isr: [300, 310], hw: [300, 400],
  broker: [510, 40], offset: [510, 130], leader: [510, 220], follower: [510, 310], dlq: [510, 400],
  consumer: [740, 40], group: [740, 130], commit: [740, 220], lag: [740, 310], rebalance: [740, 400],
}
// [from, to, label key, bend]
const KF_EDGES = [
  ['topic', 'partition', 'has_many'], ['producer', 'topic', 'writes_to'], ['producer', 'key', 'attaches'],
  ['key', 'partition', 'decides'], ['partition', 'offset', 'numbers'], ['partition', 'replica', 'copied_as'],
  ['broker', 'replica', 'hosts'], ['replica', 'leader', 'one_is'], ['replica', 'follower', 'others_are'],
  ['follower', 'leader', 'fetches_from'], ['isr', 'replica', 'subset_of'], ['isr', 'hw', 'determines'],
  ['acks', 'isr', 'waits_for'], ['minisr', 'isr', 'min_size'], ['hw', 'offset', 'marks'],
  ['group', 'consumer', 'splits'], ['consumer', 'partition', 'reads'], ['commit', 'group', 'stored_per'],
  ['commit', 'offset', 'saves'], ['lag', 'commit', 'measured'], ['dlq', 'commit', 'lets_commit'],
  ['rebalance', 'group', 'reassigns', 150],
]
const KF_SYMPTOMS = {
  order: ['key', 'partition', 'consumer', 'producer'],
  lag: ['lag', 'consumer', 'group', 'partition', 'rebalance'],
  loss: ['acks', 'minisr', 'isr', 'leader', 'commit'],
  rebal: ['rebalance', 'consumer', 'group', 'commit'],
  dup: ['commit', 'rebalance', 'producer', 'consumer'],
}
const KF_STATION_CHIPS = {
  send: ['producer'], partition: ['key', 'partition'], append: ['leader', 'offset'], replicate: ['follower'],
  hw: ['isr', 'hw'], ack: ['acks'], fetch: ['group'], process: ['consumer'], commit: ['commit'], done: [],
}

VIZ["kafka-journey"] = function(el){
  let mode = 'journey', cap = ''
  let J = freshJ(null)
  let M = { sel: null, shown: 0 }
  let D = { sym: null, shown: 0 }

  function buildSeq(o){
    const prod = o.acks === '1' ? ['send', 'partition', 'append', 'ack', 'replicate', 'hw'] : ['send', 'partition', 'append', 'replicate', 'hw', 'ack']
    const cons = o.order === 'after' ? ['fetch', 'process', 'commit'] : ['fetch', 'commit', 'process']
    return prod.concat(cons, ['done'])
  }
  function freshJ(keep){
    const o = keep ? { acks: keep.acks, minIsr: keep.minIsr, keyOn: keep.keyOn, order: keep.order, crash: keep.crash, slow: keep.slow }
                   : { acks: 'all', minIsr: 2, keyOn: true, order: 'after', crash: false, slow: false }
    return Object.assign(o, {
      seq: buildSeq(o), i: 0, last: -1, started: false,
      rep: [0, 1, 2].map(() => ({ alive: true, has: false })), leader: 0, isr: [0, 1, 2],
      hw: false, acked: false, part: null,
      cons: [{ alive: true }, { alive: true }], owner: 0,
      processed: 0, committed: false, fetched: false, crashDone: false, slowDone: false, killedC: false,
      dupCause: null, outcome: null, cause: null,
    })
  }
  const idx = ph => J.seq.indexOf(ph)
  const other = () => (J.owner === 0 ? 1 : 0)
  function moveAway(kill){
    const was = J.owner, o = other()
    if (J.cons[o].alive) { if (kill) J.cons[was].alive = false; J.owner = o }
    return was
  }
  function outcomeLine(){ return `<strong>${t('kafka_jr_out_' + J.outcome)}</strong>` }
  function end(out, cause, text){ J.outcome = out; J.cause = cause; cap = text + ' ' + outcomeLine() }

  function jStep(){
    if (J.outcome) { cap = t('kafka_jr_cap_over'); return }
    J.started = true
    const ph = J.seq[J.i]
    J.last = J.i
    J.i++
    if (ph === 'send') cap = t('kafka_jr_cap_send')
    else if (ph === 'partition') { J.part = J.keyOn ? 1 : 2; cap = t(J.keyOn ? 'kafka_jr_cap_part_key' : 'kafka_jr_cap_part_nokey') }
    else if (ph === 'append') {
      if (J.acks === 'all' && J.isr.length < J.minIsr) return end('rejected', 'minisr', t('kafka_jr_cap_rej_before', { isr: J.isr.length, min: J.minIsr }))
      J.rep[J.leader].has = true
      cap = t('kafka_jr_cap_append', { b: J.leader + 1 })
    }
    else if (ph === 'replicate') {
      const got = J.isr.filter(b => b !== J.leader && J.rep[b].alive)
      got.forEach(b => { J.rep[b].has = true })
      cap = got.length ? t('kafka_jr_cap_repl', { list: got.map(b => 'B' + (b + 1)).join(', ') }) : t('kafka_jr_cap_repl_none')
    }
    else if (ph === 'hw') {
      if (J.acks === 'all' && J.isr.length < J.minIsr) return end('rejected', 'minisr', t('kafka_jr_cap_rej_after', { isr: J.isr.length, min: J.minIsr }))
      J.hw = true
      cap = t('kafka_jr_cap_hw', { n: J.isr.length, list: J.isr.map(b => 'B' + (b + 1)).join(', ') })
    }
    else if (ph === 'ack') { J.acked = true; cap = t(J.acks === '1' ? 'kafka_jr_cap_ack1' : 'kafka_jr_cap_ackall') }
    else if (ph === 'fetch') { J.fetched = true; cap = t('kafka_jr_cap_fetch', { c: J.owner + 1 }) }
    else if (ph === 'process') {
      J.processed++
      cap = t(J.processed > 1 ? 'kafka_jr_cap_proc_again' : 'kafka_jr_cap_proc', { c: J.owner + 1, n: J.processed })
      if (J.slow && !J.slowDone) {
        J.slowDone = true
        const was = moveAway(false)
        if (!J.committed) { J.dupCause = 'maxpoll'; J.i = idx('fetch'); J.fetched = false; cap += ' ' + t('kafka_jr_cap_slow_dup', { c: was + 1, c2: J.owner + 1 }) }
        else cap += ' ' + t('kafka_jr_cap_slow_safe', { c: was + 1, c2: J.owner + 1 })
      } else if (J.crash && !J.crashDone && J.order === 'after') {
        J.crashDone = true
        const was = moveAway(true)
        J.dupCause = 'commit'; J.i = idx('fetch'); J.fetched = false
        cap += ' ' + t('kafka_jr_cap_crash_dup', { c: was + 1, c2: J.owner + 1 })
      }
    }
    else if (ph === 'commit') {
      J.committed = true
      cap = t('kafka_jr_cap_commit', { c: J.owner + 1 })
      if (J.crash && !J.crashDone && J.order === 'before') {
        J.crashDone = true
        const was = moveAway(true)
        J.i = idx('done')
        cap += ' ' + t('kafka_jr_cap_crash_lost', { c: was + 1, c2: J.owner + 1 })
      }
    }
    else if (ph === 'done') {
      if (J.processed > 1) end('dup', J.dupCause || 'commit', t('kafka_jr_cap_done'))
      else if (J.processed === 0) end('lost', 'commit', t('kafka_jr_cap_done'))
      else if (!J.keyOn) end('reordered', 'key', t('kafka_jr_cap_done'))
      else end('ok', 'none', t('kafka_jr_cap_done'))
    }
  }

  function killLeader(){
    if (J.outcome) return
    J.started = true
    const old = J.leader
    J.rep[old].alive = false
    J.isr = J.isr.filter(b => b !== old)
    const cand = J.isr.filter(b => J.rep[b].alive)
    const had = J.rep[old].has
    if (!cand.length) {
      if (had && J.acked) return end('lost', J.acks === '1' ? 'acks' : 'minisr', t('kafka_jr_cap_lost_only', { b: old + 1 }))
      return end('offline', 'replica', t('kafka_jr_cap_offline', { b: old + 1 }))
    }
    J.leader = cand[0]
    if (had && !J.rep[J.leader].has) {
      if (J.acked) return end('lost', 'acks', t('kafka_jr_cap_lost_acks1', { old: old + 1, b: J.leader + 1 }))
      J.hw = false
      J.i = idx('append')
      cap = t('kafka_jr_cap_retry', { old: old + 1, b: J.leader + 1 })
      return
    }
    cap = t('kafka_jr_cap_failover', { old: old + 1, b: J.leader + 1 })
  }
  function killFollower(){
    if (J.outcome) return
    const f = [0, 1, 2].find(b => b !== J.leader && J.rep[b].alive)
    if (f === undefined) return
    J.started = true
    J.rep[f].alive = false
    J.isr = J.isr.filter(b => b !== f)
    cap = t('kafka_jr_cap_kill_follower', { b: f + 1, n: J.isr.length, min: J.minIsr })
  }
  function killConsumer(){
    if (J.outcome || J.killedC) return
    J.started = true
    J.killedC = true
    const was = moveAway(true)
    const v = { c: was + 1, c2: J.owner + 1 }
    if (J.processed > 0 && !J.committed) { J.dupCause = 'commit'; J.i = idx('fetch'); J.fetched = false; cap = t('kafka_jr_cap_killc_dup', v) }
    else if (J.committed && J.processed === 0) { J.i = idx('done'); cap = t('kafka_jr_cap_killc_lost', v) }
    else { if (J.fetched && !J.processed) { J.i = idx('fetch'); J.fetched = false } cap = t('kafka_jr_cap_killc_safe', v) }
  }
  function setOpt(a){
    if (J.started) { cap = t('kafka_jr_cap_locked'); return }
    const [key, v] = String(a).split(':')
    const val = key === 'minIsr' ? parseInt(v, 10) : (v === 'true' ? true : v === 'false' ? false : v)
    const keep = Object.assign({}, J, { [key]: val })
    J = freshJ(keep)
    cap = t('kafka_jr_cap_set', { k: key === 'minIsr' ? 'min.insync.replicas' : key === 'acks' ? 'acks' : t('kafka_jr_set_' + key), v: optLabel(key, val) })
  }
  function optLabel(key, v){
    if (key === 'keyOn') return t(v ? 'kafka_jr_key_on' : 'kafka_jr_key_off')
    if (key === 'order') return t(v === 'after' ? 'kafka_jr_order_after' : 'kafka_jr_order_before')
    if (key === 'crash' || key === 'slow') return t(v ? 'kafka_jr_on' : 'kafka_jr_off')
    return String(v)
  }

  // ── map / diagnose steps ──
  function mStep(){
    if (M.shown >= KF_EDGES.length) { cap = t('kafka_jr_cap_map_all'); return }
    M.sel = null
    const e = KF_EDGES[M.shown++]
    cap = t('kafka_jr_cap_edge', { n: M.shown, total: KF_EDGES.length }) + ' ' + edgeSentence(e)
  }
  function dStep(){
    if (!D.sym) { cap = t('kafka_jr_cap_pick'); return }
    const list = KF_SYMPTOMS[D.sym]
    if (D.shown >= list.length) { cap = t('kafka_jr_cap_diag_done'); return }
    D.shown++
    cap = `<strong>${D.shown}. ${t('kafka_jr_n_' + list[D.shown - 1])}</strong>: ${t('kafka_jr_dq_' + D.sym + '_' + D.shown)}`
  }
  function edgeSentence(e){ return `<strong>${t('kafka_jr_n_' + e[0])}</strong> — ${t('kafka_jr_e_' + e[2])} → <strong>${t('kafka_jr_n_' + e[1])}</strong>` }
  function selectNode(id){
    M.sel = id
    const rel = KF_EDGES.filter(e => e[0] === id || e[1] === id).map(edgeSentence)
    cap = `<strong>${t('kafka_jr_n_' + id)}</strong>: ${t('kafka_jr_def_' + id)}` + (rel.length ? '<br>' + rel.join(' · ') : '')
  }
  function stepAny(){ if (mode === 'journey') jStep(); else if (mode === 'map') mStep(); else dStep() }
  function doneAny(){
    if (mode === 'journey') return !!J.outcome
    if (mode === 'map') return M.shown >= KF_EDGES.length
    return !D.sym || D.shown >= KF_SYMPTOMS[D.sym].length
  }
  function resetAny(){
    if (mode === 'journey') { J = freshJ(J); cap = t('kafka_jr_cap_reset_j') }
    else if (mode === 'map') { M = { sel: null, shown: 0 }; cap = t('kafka_jr_cap_reset_m') }
    else { D = { sym: null, shown: 0 }; cap = t('kafka_jr_cap_reset_d') }
  }
  function modeCap(){ return t('kafka_jr_cap_mode_' + mode) }

  // ── rendering ──
  function svgMap(active, hl, badges){
    let lines = '', labels = '', nodes = ''
    const dimOthers = active.size > 0
    KF_EDGES.forEach((e, i) => {
      const a = KF_NODES[e[0]], b = KF_NODES[e[1]], on = active.has(i)
      let d, lx, ly
      if (e[3]) {
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1
        const cx = (a[0] + b[0]) / 2 + (-dy / len) * e[3], cy = (a[1] + b[1]) / 2 + (dx / len) * e[3]
        d = `M${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}`
        lx = 0.25 * a[0] + 0.5 * cx + 0.25 * b[0]; ly = 0.25 * a[1] + 0.5 * cy + 0.25 * b[1]
      } else { d = `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`; lx = (a[0] + b[0]) / 2; ly = (a[1] + b[1]) / 2 }
      lines += `<path d="${d}" style="fill:none;stroke:${on ? 'var(--accent)' : 'var(--border2)'};stroke-width:${on ? 2.4 : 1.2};opacity:${dimOthers && !on ? 0.35 : 1}"/>`
      if (on) labels += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" style="font-size:11px;font-weight:700;fill:var(--accent);paint-order:stroke;stroke:var(--bg);stroke-width:4px">${vzEsc(t('kafka_jr_e_' + e[2]))}</text>`
    })
    Object.keys(KF_NODES).forEach(id => {
      const [x, y] = KF_NODES[id], sel = M.sel === id && mode === 'map', h = hl.has(id)
      const stroke = sel ? 'var(--accent)' : h ? 'var(--amber)' : 'var(--border2)'
      const fill = sel ? 'var(--accent-bg)' : h ? 'var(--amber-bg)' : 'var(--bg2)'
      const name = t('kafka_jr_n_' + id)
      nodes += `<g data-k="node" data-a="${id}" role="button" tabindex="0" aria-label="${vzEsc(name)}">
        <rect x="${x - 54}" y="${y - 15}" width="108" height="30" rx="8" style="fill:${fill};stroke:${stroke};stroke-width:${sel || h ? 2.2 : 1.3}"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" style="font-size:11.5px;font-weight:${sel || h ? 700 : 500};fill:var(--text)">${vzEsc(name)}</text>
        ${badges[id] ? `<circle cx="${x + 50}" cy="${y - 13}" r="10" style="fill:var(--amber);stroke:var(--bg);stroke-width:2"/><text x="${x + 50}" y="${y - 9}" text-anchor="middle" style="font-size:11px;font-weight:700;fill:#fff">${badges[id]}</text>` : ''}
      </g>`
    })
    return `<svg class="kf-svg" viewBox="0 0 880 440" role="group" aria-label="${t('kafka_jr_map_aria')}">${lines}${nodes}${labels}</svg>`
  }
  function settingsHTML(){
    const lock = J.started
    const grp = (label, key, opts) => `<div class="kf-row"><span class="kf-set-l">${label}</span>` +
      opts.map(([v, txt]) => kfBtn('set', txt, { a: key + ':' + v, on: J[key] === v, pressed: J[key] === v, dis: lock })).join('') + `</div>`
    return `<div class="kf-lbl">${t('kafka_jr_settings')}${lock ? ' · 🔒 ' + t('kafka_jr_locked') : ''}</div>` +
      grp('acks', 'acks', [['1', '1'], ['all', 'all']]) +
      grp('min.insync.replicas', 'minIsr', [[1, '1'], [2, '2']]) +
      grp(t('kafka_jr_set_keyOn'), 'keyOn', [[true, t('kafka_jr_key_on')], [false, t('kafka_jr_key_off')]]) +
      grp(t('kafka_jr_set_order'), 'order', [['after', t('kafka_jr_order_after')], ['before', t('kafka_jr_order_before')]]) +
      grp(t('kafka_jr_set_crash'), 'crash', [[false, t('kafka_jr_off')], [true, t('kafka_jr_on')]]) +
      grp(t('kafka_jr_set_slow'), 'slow', [[false, t('kafka_jr_off')], [true, t('kafka_jr_on')]])
  }
  function journeyHTML(){
    const over = !!J.outcome
    let h = settingsHTML()
    h += `<div class="kf-lbl">${t('kafka_jr_faults')}</div><div class="kf-row">` +
      kfBtn('kleader', t('kafka_jr_kill_leader'), { bad: true, dis: over }) +
      kfBtn('kfollower', t('kafka_jr_kill_follower'), { bad: true, dis: over || ![0, 1, 2].some(b => b !== J.leader && J.rep[b].alive) }) +
      kfBtn('kconsumer', t('kafka_jr_kill_consumer'), { bad: true, dis: over || J.killedC }) + `</div>`
    h += `<div class="kf-lbl">${t('kafka_jr_stations')}</div><div class="kf-row">` + J.seq.map((ph, n) => {
      const cls = n === J.last ? ' cur' : (n === J.i && !over) ? ' next' : n < J.last ? ' past' : ''
      const chips = KF_STATION_CHIPS[ph].map(c => t('kafka_jr_n_' + c)).join(', ')
      return `<div class="kf-st${cls}">${n + 1}. ${t('kafka_jr_st_' + ph)}${chips ? `<br><small>${chips}</small>` : ''}</div>`
    }).join('<span aria-hidden="true">→</span>') + `</div>`
    // producer
    const pst = J.outcome === 'rejected' ? '✖ ' + t('kafka_jr_p_error') : J.acked ? '✓ ' + t('kafka_jr_p_acked') : J.started ? '… ' + t('kafka_jr_p_waiting') : t('kafka_jr_p_ready')
    h += `<div class="kf-lbl">${t('kafka_jr_replicas', { p: J.part === null ? (J.keyOn ? 1 : 2) : J.part })}</div><div class="kf-row">`
    h += `<div class="kf-box"><strong>producer</strong> (acks=${J.acks})<br><small>${t('kafka_jr_msg', { k: J.keyOn ? 'acc-1' : t('kafka_jr_key_off') })}</small><br><small>${pst}</small></div>`
    for (let b = 0; b < 3; b++) {
      const r = J.rep[b], isLeader = b === J.leader, inIsr = J.isr.includes(b)
      const old = `<span class="kf-cell" style="${J.keyOn ? kfKeyStyle('acc-1') : ''}"><small>o0</small>#1</span>`
      const mine = r.has ? `<span class="kf-cell" style="${J.keyOn ? kfKeyStyle('acc-1') : ''}"><small>o1</small>#2</span>` : ''
      const hw = isLeader && r.alive ? `<span class="kf-bm">HW</span>` : ''
      const cells = J.hw ? old + mine + hw : old + hw + mine
      h += `<div class="kf-box${r.alive ? '' : ' dead'}${isLeader && r.alive ? ' hi' : ''}"><strong>broker ${b + 1}</strong> · ${!r.alive ? '✖ ' + t('kafka_jr_dead') : isLeader ? 'leader' : 'follower'}<br>
        <small>ISR: ${inIsr ? '✓' : '✗'}</small><div class="kf-row">${cells}</div></div>`
    }
    h += `</div><div class="kf-lbl">${t('kafka_jr_group')}</div><div class="kf-row">`
    for (let c = 0; c < 2; c++) {
      const cs = J.cons[c], own = J.owner === c
      h += `<div class="kf-box${cs.alive ? '' : ' dead'}${own ? ' hi' : ''}"><strong>consumer c${c + 1}</strong>${cs.alive ? '' : ' ✖ ' + t('kafka_jr_crashed')}<br><small>${own ? t('kafka_jr_owns', { p: J.part === null ? (J.keyOn ? 1 : 2) : J.part }) : t('kafka_jr_standby')}</small></div>`
    }
    h += `<div class="kf-box"><strong>${t('kafka_jr_ledger')}</strong><br><small>${t('kafka_jr_applied', { n: J.processed })}</small><br><small>${t('kafka_jr_committed')}: ${J.committed ? '2 ✓' : '1'}</small></div></div>`
    if (J.outcome) {
      const cls = J.outcome === 'ok' ? 'kf-ok' : (J.outcome === 'lost' || J.outcome === 'dup') ? 'kf-bad' : 'kf-warn'
      const icon = { ok: '✓', lost: '✖', dup: '⧉', reordered: '⇅', rejected: '⛔', offline: '⏸' }[J.outcome]
      const cause = J.cause && J.cause !== 'none' ? ` — ${t('kafka_jr_cause')}: <code>${t('kafka_jr_c_' + J.cause)}</code>` : ''
      h += `<div class="kf-banner ${cls}" role="status">${icon} ${t('kafka_jr_out_' + J.outcome)}${cause}<br><span style="font-weight:400">${t('kafka_jr_fix_' + J.outcome + '_' + J.cause)}</span></div>`
    }
    return h
  }
  function mapHTML(){
    const active = new Set()
    if (M.sel) KF_EDGES.forEach((e, i) => { if (e[0] === M.sel || e[1] === M.sel) active.add(i) })
    else for (let i = 0; i < M.shown; i++) active.add(i)
    const hl = new Set()
    active.forEach(i => { hl.add(KF_EDGES[i][0]); hl.add(KF_EDGES[i][1]) })
    if (M.sel) hl.delete(M.sel)
    const chips = Object.keys(KF_NODES).map(id => kfBtn('node', t('kafka_jr_n_' + id), { a: id, on: M.sel === id, pressed: M.sel === id })).join('')
    return svgMap(active, hl, {}) + `<div class="kf-row">${chips}</div>`
  }
  function diagHTML(){
    let h = `<div class="kf-row"><span class="kf-set-l">${t('kafka_jr_symptom')}</span>` +
      Object.keys(KF_SYMPTOMS).map(s => kfBtn('sym', t('kafka_jr_sym_' + s), { a: s, on: D.sym === s, pressed: D.sym === s })).join('') + `</div>`
    const badges = {}, hl = new Set()
    let list = ''
    if (D.sym) {
      KF_SYMPTOMS[D.sym].slice(0, D.shown).forEach((id, i) => {
        if (!badges[id]) badges[id] = i + 1
        hl.add(id)
        list += `<li><strong>${t('kafka_jr_n_' + id)}</strong>: ${t('kafka_jr_dq_' + D.sym + '_' + (i + 1))}</li>`
      })
    }
    h += svgMap(new Set(), hl, badges)
    if (list) h += `<ol class="kf-ol">${list}</ol>`
    else if (D.sym) h += `<p style="font-size:13px;color:var(--muted)">${t('kafka_jr_press_step')}</p>`
    return h
  }
  function render(){
    let h = `<div class="kf-row" role="tablist">` + ['journey', 'map', 'diagnose'].map(m =>
      `<button class="viz-btn${mode === m ? ' on' : ''}" role="tab" aria-selected="${mode === m}" data-k="mode" data-a="${m}">${t('kafka_jr_mode_' + m)}</button>`).join('') + `</div>`
    h += `<div class="kf-panel">${t('kafka_jr_intro_' + mode)}<br><strong>${t('vz_try')}</strong> ${t('kafka_jr_try_' + mode)}<br><strong>${t('vz_expect')}</strong> ${t('kafka_jr_expect_' + mode)}</div>`
    h += mode === 'journey' ? journeyHTML() : mode === 'map' ? mapHTML() : diagHTML()
    const dyn = el.querySelector('.kf-dyn')
    if (dyn) dyn.innerHTML = h
    vzCaption(el, cap)
  }

  el.innerHTML = vzShell(t('kafka_jr_title'), KF_CSS + `<div class="kf-dyn"></div>` + vzControls({ play: true, step: true, speed: true }), t('kafka_jr_try'), t('kafka_jr_expect'))
  const P = kfPlayer(el, () => { stepAny(); render() }, doneAny)
  kfBind(el, (k, a, vz, sp, b) => {
    if (vz === 'play') { P.toggle(); cap = t(P.playing() ? 'kafka_sb_cap_play' : 'kafka_sb_cap_pause'); render(); return }
    if (vz === 'step') { P.stop(); stepAny(); render(); return }
    if (vz === 'reset') { P.stop(); resetAny(); render(); return }
    if (sp) { P.setSpeed(sp, b); cap = t('kafka_sb_cap_speed', { s: t('vz_' + sp) }); render(); return }
    if (k === 'mode') { P.stop(); mode = a; cap = modeCap() }
    else if (k === 'set') setOpt(a)
    else if (k === 'kleader') killLeader()
    else if (k === 'kfollower') killFollower()
    else if (k === 'kconsumer') killConsumer()
    else if (k === 'node') { if (mode === 'map') selectNode(a); else cap = `<strong>${t('kafka_jr_n_' + a)}</strong>: ${t('kafka_jr_def_' + a)}` }
    else if (k === 'sym') { P.stop(); D = { sym: a, shown: 0 }; cap = t('kafka_jr_cap_sym', { s: t('kafka_jr_sym_' + a) }) }
    else return
    render()
  })
  cap = modeCap()
  render()
}

// ═════════════════════════════════════════════════════════════
// Strings (EN / VI). Technical terms and config names stay English in both.
// ═════════════════════════════════════════════════════════════
const KF_EN = {
  // terms (recap chips)
  kafka_term_sync: 'sync call', kafka_term_buffer: 'buffer', kafka_term_producer: 'producer', kafka_term_topic: 'topic',
  kafka_term_message: 'message', kafka_term_offset: 'offset', kafka_term_replay: 'replay', kafka_term_partition: 'partition',
  kafka_term_key: 'key', kafka_term_consumer: 'consumer', kafka_term_group: 'consumer group', kafka_term_rebalance: 'rebalance',
  kafka_term_lag: 'lag', kafka_term_broker: 'broker', kafka_term_cluster: 'cluster',
  // sandbox chrome
  kafka_sb_title: 'Kafka sandbox — one concept at a time',
  kafka_sb_try: 'Start at concept 1 and press Next concept when the "Expect" line has happened. Each layer adds one idea to the same picture.',
  kafka_sb_expect: 'By concept 6 you can explain why a message waits, where it lands, who reads it, and what a dead broker takes down.',
  kafka_sb_concept: 'Concept {n} of {total}', kafka_sb_learned: 'Terms so far:',
  kafka_sb_prev: 'Previous concept', kafka_sb_next: 'Next concept',
  kafka_sb_send_req: 'Send request', kafka_sb_send: 'Send message', kafka_sb_send5: 'Send 5', kafka_sb_rewind: 'Rewind billing to offset 0',
  kafka_sb_key_label: 'Key of next message:', kafka_sb_nokey: 'no key', kafka_sb_nokey_short: 'no key', kafka_sb_addpart: '+ partition',
  kafka_sb_hashline: 'partition = hash(key) % {n} (toy hash; Kafka uses murmur2) → {map}',
  kafka_sb_addc: '+ consumer', kafka_sb_groupb_on: 'Add group "audit"', kafka_sb_groupb_off: 'Remove group "audit"',
  kafka_sb_payment: 'Payment service', kafka_sb_billing: 'Billing service', kafka_sb_http: 'synchronous HTTP call',
  kafka_sb_appends: 'appends to', kafka_sb_up: 'running', kafka_sb_down: 'down', kafka_sb_stop_b: 'Stop billing', kafka_sb_start_b: 'Start billing',
  kafka_sb_l1_counts: 'succeeded: {ok} · failed: {fail}',
  kafka_sb_lane: 'log', kafka_sb_empty: 'empty', kafka_sb_bm_a: 'billing', kafka_sb_bm_b: 'audit',
  kafka_sb_on_broker: 'on broker {b}', kafka_sb_offline: 'offline',
  kafka_sb_group_a: 'Consumer group "billing"', kafka_sb_group_b: 'Consumer group "audit"', kafka_sb_rebalancing: 'rebalancing, paused',
  kafka_sb_removed: 'removed', kafka_sb_idle: 'idle (no partition)', kafka_sb_slow: 'Make slow', kafka_sb_fast: 'Make normal', kafka_sb_remove: 'Remove',
  kafka_sb_cluster: 'Cluster (replication factor 1)', kafka_sb_hosts: 'hosts', kafka_sb_kill: 'Kill', kafka_sb_restart: 'Restart',
  kafka_sb_th_part: 'partition', kafka_sb_th_end: 'end offset', kafka_sb_th_comm_a: 'billing committed', kafka_sb_th_lag_a: 'billing lag',
  kafka_sb_th_comm_b: 'audit committed', kafka_sb_th_lag_b: 'audit lag',
  // levels
  kafka_sb_l1_name: 'The problem: a direct call',
  kafka_sb_l1_text: 'The payment service calls billing synchronously for every payment. Both must be up at the same moment.',
  kafka_sb_l1_try: 'Press Stop billing, then Send request a few times.',
  kafka_sb_l1_expect: 'Every request fails while billing is down, and nothing keeps the work for later. We need a buffer between the two services.',
  kafka_sb_l2_name: 'The log: topic, message, offset',
  kafka_sb_l2_text: 'Put a log in between. The topic "payments" is an append-only list; each message gets the next offset (o0, o1, …). Billing keeps a bookmark: the next offset it will read. Reading does not delete anything.',
  kafka_sb_l2_try: 'Stop billing, Send 5, start billing and press Step a few times. Then press Rewind billing to offset 0 and Step again.',
  kafka_sb_l2_expect: 'Messages wait while billing is down and are processed in order afterwards. Rewind replays them: a queue that deletes on read could not.',
  kafka_sb_l3_name: 'Partition: parallel lanes',
  kafka_sb_l3_text: 'One log is one lane: within a group only one reader can work on it. A topic is therefore split into partitions, independent logs each with their own offsets. Order exists only inside a partition.',
  kafka_sb_l3_try: 'Send 5 a couple of times and watch which lane each message lands in (no key yet).',
  kafka_sb_l3_expect: 'Messages spread over P0–P2. #1 and #2 are in different lanes, so nothing guarantees #1 is processed before #2.',
  kafka_sb_l4_name: 'Key → partition',
  kafka_sb_l4_text: 'The producer can attach a key, here an account id. partition = hash(key) % partition count, so one key always lands in one lane and keeps its order there.',
  kafka_sb_l4_try: 'Send several messages for acc-2, a few for acc-3, then some with no key. Then press + partition and send acc-2 again.',
  kafka_sb_l4_expect: 'All acc-2 messages sit in one lane in send order. After + partition, acc-2 and acc-3 map to other lanes: their new messages are separated from the old ones, so per-account order is no longer guaranteed.',
  kafka_sb_l5_name: 'Consumer group',
  kafka_sb_l5_text: 'Billing now runs as several consumers sharing one consumer group. The group splits partitions: each partition is read by exactly one member. Joining or leaving triggers a rebalance (the group pauses). Lag = end offset − committed offset.',
  kafka_sb_l5_try: 'Send 5 a few times, add consumers until there are 5, make one slow, then add group "audit" and press Play.',
  kafka_sb_l5_expect: 'With 3 partitions, two consumers are idle. The slow consumer\'s partition lag grows. "audit" reads everything from offset 0 with its own bookmarks and does not change billing\'s.',
  kafka_sb_l6_name: 'Broker and cluster',
  kafka_sb_l6_text: 'Partitions live on brokers (Kafka servers); several brokers form a cluster. Here every partition has a single copy (replication factor 1).',
  kafka_sb_l6_try: 'Send a few messages with each key (acc-1 → P0, acc-2 → P1, acc-3 → P2), Kill broker 2, then send acc-2 again and press Step.',
  kafka_sb_l6_expect: 'P1 lives only on broker 2, so writes to it fail and its reader stalls, while P0 and P2 keep working. One copy is not enough: week 18 adds replicas.',
  // captions
  kafka_sb_cap_level: 'Concept {n}: {name}. Read the box above, then try it.',
  kafka_sb_cap_l1_ok: 'Request succeeded: billing was up, so the payment service waited for its answer and got it.',
  kafka_sb_cap_l1_fail: 'Request failed (failures so far: {n}). Billing is down; the payment service must retry, store the work somewhere, or fail its own user.',
  kafka_sb_cap_l1_step: 'Nothing to step: with a direct call there is no stored work to process later.',
  kafka_sb_cap_full: 'This demo log is full; press Reset.',
  kafka_sb_cap_hash: 'Key {key}: hash {h} % {n} = P{p}.',
  kafka_sb_cap_nokey: 'No key, so the demo spreads messages round-robin (P{p}). Real producers fill a batch for one partition, then switch ("sticky").',
  kafka_sb_cap_send_down: 'Write failed: P{p} lives only on broker {b}, which is down. A real producer buffers and retries until delivery.timeout.ms, then reports an error.',
  kafka_sb_cap_sent: 'Message #{n} appended to P{p} at offset {o}. The producer is done; nobody had to be online to receive it.',
  kafka_sb_cap_burst: '{n} messages sent. Last one:',
  kafka_sb_cap_step: 'Step: {n} message(s) processed. Each reader takes the message at its bookmark, processes it and moves the bookmark forward (commit). Billing lag now: {lag}.',
  kafka_sb_cap_stopped: 'Billing is stopped, so nothing is consumed. The {lag} waiting message(s) are safe in the log.',
  kafka_sb_cap_blocked: 'Some readers are stuck: their partition\'s broker is down. Billing lag: {lag}.',
  kafka_sb_cap_waiting: 'Nothing was processed this step (slow or idle readers). Billing lag: {lag}.',
  kafka_sb_cap_idle: 'Nothing to process: every bookmark is at the end of its lane (lag 0). Send more messages.',
  kafka_sb_cap_slowskip: 'The slow consumer only processes every third step, so its lag grows.',
  kafka_sb_cap_stop: 'Billing stopped. New messages will wait in the log (lag: {lag}).',
  kafka_sb_cap_start: 'Billing started. Press Step or Play: it resumes at its bookmark and works through the {lag} waiting message(s).',
  kafka_sb_cap_rewind: 'Billing\'s bookmarks moved back to offset 0. The messages are still in the log, so the next steps replay {lag} message(s). (In real Kafka: kafka-consumer-groups.sh --reset-offsets.)',
  kafka_sb_cap_key: 'Next messages carry key {key}: hash {h} % {n} = P{p}. Every message with this key goes to the same lane.',
  kafka_sb_cap_key_none: 'Next messages have no key: they are spread over partitions and have no order relative to each other.',
  kafka_sb_cap_addpart: 'Now {n} partitions. hash % {n} changes the result for some keys ({list}). Old messages stay where they were; new ones go to the new lane, so per-key order across the two lanes is gone.',
  kafka_sb_cap_addc: 'billing-{id} joins the group: rebalance. All members pause while partitions are reassigned.',
  kafka_sb_cap_idlec: 'There are more consumers than partitions ({p}): the extra members get nothing and stay idle.',
  kafka_sb_cap_rmc: 'billing-{id} leaves: rebalance. Its partitions move to the remaining members, who resume from the committed offsets.',
  kafka_sb_cap_slow_on: 'billing-{id} is now slow (e.g. a slow database call). Watch its partitions\' lag in the table.',
  kafka_sb_cap_slow_off: 'billing-{id} is back to normal speed.',
  kafka_sb_cap_groupb_on: 'Group "audit" subscribes. It has no committed offsets yet, so it starts from the earliest offset and keeps its own bookmarks. Billing is unaffected.',
  kafka_sb_cap_groupb_off: 'Group "audit" removed. Billing\'s offsets did not change.',
  kafka_sb_cap_broker_down: 'Broker {b} is down. It was the only copy of {list}: those partitions are offline for writes and reads until it returns.',
  kafka_sb_cap_broker_up: 'Broker {b} is back; {list} are online again and stalled readers continue from their bookmarks.',
  kafka_sb_cap_rebal_wait: 'Rebalancing: billing consumers are paused while partitions are reassigned. Lag: {lag}.',
  kafka_sb_cap_rebal_done: 'Rebalance finished: each partition has a new owner. Lag: {lag}. Press Step to continue.',
  kafka_sb_cap_play: 'Playing: one step per tick. Press Pause to stop.',
  kafka_sb_cap_pause: 'Paused. Press Step to advance by hand.',
  kafka_sb_cap_reset: 'This concept was reset to an empty state.',
  kafka_sb_cap_speed: 'Speed: {s}.',
  // journey chrome
  kafka_jr_title: 'Kafka end to end — journey, concept map, diagnose',
  kafka_jr_try: 'Start in Journey: press Step to follow one message through every station, then Reset, change one setting or inject one fault, and run it again.',
  kafka_jr_expect: 'The banner names the outcome (ok / lost / duplicated / reordered / rejected / offline) and the concept responsible.',
  kafka_jr_mode_journey: 'Journey of one message', kafka_jr_mode_map: 'Concept map', kafka_jr_mode_diagnose: 'Diagnose',
  kafka_jr_intro_journey: 'Message #2 for account acc-1 travels producer → leader → followers → consumer. Message #1 of the same account is already in the log. Settings lock once the journey starts; Reset keeps them.',
  kafka_jr_try_journey: 'Set acks = 1, Step until "ack" is done, then press Kill leader. Reset, set acks = all and repeat.',
  kafka_jr_expect_journey: 'acks = 1: the producer was told "saved", the new leader never had the copy → LOST. acks = all: no ack yet, the producer retries on the new leader → OK.',
  kafka_jr_intro_map: 'Every concept from weeks 17–18 and how they relate. Click a concept (or use the buttons below) to see its definition and its relations, or press Step to reveal the relations one by one.',
  kafka_jr_try_map: 'Click "high watermark", then "ISR", then "committed offset".',
  kafka_jr_expect_map: 'You can say each relation as a sentence, e.g. "ISR determines the high watermark".',
  kafka_jr_intro_diagnose: 'Pick a production symptom. Each Step highlights the next concept to check, in the order an experienced engineer would check it, with the question to ask.',
  kafka_jr_try_diagnose: 'Pick "Loss when a broker dies" and Step through all checks.',
  kafka_jr_expect_diagnose: 'Producer settings first (acks, min.insync.replicas), then replication state, then the consumer side.',
  kafka_jr_settings: 'Settings', kafka_jr_locked: 'locked during the journey (Reset to change)',
  kafka_jr_set_keyOn: 'Message key', kafka_jr_key_on: 'accountId', kafka_jr_key_off: 'none',
  kafka_jr_set_order: 'Consumer commits', kafka_jr_order_after: 'after processing', kafka_jr_order_before: 'before processing',
  kafka_jr_set_crash: 'Consumer crashes between the two', kafka_jr_set_slow: 'Processing > max.poll.interval.ms',
  kafka_jr_on: 'on', kafka_jr_off: 'off',
  kafka_jr_faults: 'Inject a fault (any time)', kafka_jr_kill_leader: 'Kill leader broker', kafka_jr_kill_follower: 'Kill a follower', kafka_jr_kill_consumer: 'Kill consumer',
  kafka_jr_stations: 'Stations',
  kafka_jr_st_send: 'send', kafka_jr_st_partition: 'partitioner', kafka_jr_st_append: 'leader append', kafka_jr_st_replicate: 'followers fetch',
  kafka_jr_st_hw: 'HW advances', kafka_jr_st_ack: 'ack', kafka_jr_st_fetch: 'consumer fetch', kafka_jr_st_process: 'process',
  kafka_jr_st_commit: 'commit offset', kafka_jr_st_done: 'outcome',
  kafka_jr_replicas: 'Partition P{p}: replicas on 3 brokers (replication factor 3)',
  kafka_jr_msg: 'msg #2 (account acc-1), key: {k}', kafka_jr_p_ready: 'ready', kafka_jr_p_waiting: 'waiting for ack', kafka_jr_p_acked: 'ack received', kafka_jr_p_error: 'got an error',
  kafka_jr_dead: 'dead', kafka_jr_group: 'Consumer group "ledger"', kafka_jr_crashed: 'crashed', kafka_jr_owns: 'owns P{p}', kafka_jr_standby: 'standby (no partition)',
  kafka_jr_ledger: 'Side effect', kafka_jr_applied: 'payment applied {n}×', kafka_jr_committed: 'committed offset',
  kafka_jr_cause: 'responsible concept',
  kafka_jr_out_ok: 'OK: delivered once, in order', kafka_jr_out_lost: 'LOST', kafka_jr_out_dup: 'DUPLICATED: applied twice',
  kafka_jr_out_reordered: 'REORDERED', kafka_jr_out_rejected: 'REJECTED: producer got an error (nothing silently lost)', kafka_jr_out_offline: 'OFFLINE: partition unavailable',
  kafka_jr_c_acks: 'acks', kafka_jr_c_minisr: 'min.insync.replicas', kafka_jr_c_commit: 'committed offset', kafka_jr_c_maxpoll: 'max.poll.interval.ms',
  kafka_jr_c_key: 'key', kafka_jr_c_replica: 'replication.factor',
  kafka_jr_fix_ok_none: 'Every station did its job. Now Reset and break one thing.',
  kafka_jr_fix_lost_acks: 'The ack came before any follower had a copy. Fix: acks=all (plus min.insync.replicas=2).',
  kafka_jr_fix_lost_minisr: 'acks=all only waits for the replicas currently in ISR; with min.insync.replicas=1 that can be the leader alone. Fix: min.insync.replicas=2 with replication.factor=3.',
  kafka_jr_fix_lost_commit: 'The offset was committed before the work was done (at-most-once). Fix: commit after processing and make processing idempotent.',
  kafka_jr_fix_dup_commit: 'Processed, then crashed before committing: the next owner re-reads from the last committed offset (at-least-once). Fix: an idempotent consumer (dedupe on a message id).',
  kafka_jr_fix_dup_maxpoll: 'Processing took longer than max.poll.interval.ms, so the group removed the consumer and gave the partition away before the commit. Fix: fewer records per poll, faster processing, or a larger interval; plus an idempotent consumer.',
  kafka_jr_fix_reordered_key: 'Without a key, #1 and #2 of the same account landed in different partitions, read by different consumers: #2 was applied before #1. Fix: key = accountId.',
  kafka_jr_fix_rejected_minisr: 'ISR had fewer members than min.insync.replicas, so the write was refused (NotEnoughReplicas). You lose availability, not data; the producer can retry later.',
  kafka_jr_fix_offline_replica: 'No replica in ISR is alive. With unclean.leader.election.enable=false Kafka waits for one to return instead of electing a stale copy. Fix: more replicas on independent machines.',
  kafka_jr_cap_mode_journey: 'Journey mode. Press Step to send message #2 for acc-1.',
  kafka_jr_cap_mode_map: 'Concept map. Click a concept or press Step to reveal relations one by one.',
  kafka_jr_cap_mode_diagnose: 'Diagnose mode. Pick a symptom, then press Step.',
  kafka_jr_cap_over: 'This journey is over. Press Reset (your settings are kept) to run it again.',
  kafka_jr_cap_locked: 'Settings are locked while the journey runs. Press Reset to change them.',
  kafka_jr_cap_set: '{k} = {v}. Press Step to start the journey.',
  kafka_jr_cap_send: 'The producer calls send(). The record goes into a batch in the producer\'s memory; nothing is on a broker yet.',
  kafka_jr_cap_part_key: 'Partitioner: key acc-1 → hash % partitions → P1, the same partition as message #1, so the two stay in order.',
  kafka_jr_cap_part_nokey: 'Partitioner: no key, so the producer picks a partition by batch: P2. Message #1 of the same account is in P0.',
  kafka_jr_cap_append: 'Broker {b} (the leader of this partition) appends the record to the active segment of its log at offset 1.',
  kafka_jr_cap_repl: 'Followers {list} fetch from the leader and append the same record at the same offset.',
  kafka_jr_cap_repl_none: 'No live follower is in ISR, so nobody copies the record. Only the leader has it.',
  kafka_jr_cap_hw: 'All {n} ISR members ({list}) have offset 1, so the high watermark moves past it. Only now can consumers read it.',
  kafka_jr_cap_ack1: 'acks=1: the leader acknowledges right after its own append. The followers have not copied it yet, but the producer already believes it is safe.',
  kafka_jr_cap_ackall: 'acks=all: the leader acknowledges now that every ISR member has the record (it is below the high watermark).',
  kafka_jr_cap_fetch: 'Consumer c{c}, which owns this partition in its group, fetches from its committed offset (1) up to the high watermark and receives #2.',
  kafka_jr_cap_proc: 'c{c} processes #2: the payment is applied to the ledger (applied {n}×).',
  kafka_jr_cap_proc_again: 'c{c} processes #2 again: applied {n}×. Kafka delivered it twice because its offset was never committed.',
  kafka_jr_cap_slow_dup: 'Processing took longer than max.poll.interval.ms: c{c} is removed from the group, a rebalance gives the partition to c{c2}, and c{c}\'s commit will be rejected. c{c2} starts from the last committed offset.',
  kafka_jr_cap_slow_safe: 'Processing was slow and c{c} was removed from the group (rebalance to c{c2}), but the offset had already been committed, so c{c2} does not re-read #2.',
  kafka_jr_cap_crash_dup: 'c{c} crashes after processing but before committing. After the rebalance c{c2} starts from the last committed offset, which still points at #2.',
  kafka_jr_cap_commit: 'c{c} commits offset 2 for its group (to __consumer_offsets): "next time, start after #2".',
  kafka_jr_cap_crash_lost: 'c{c} crashes after committing but before processing. c{c2} takes over at the committed offset 2, so #2 is never processed.',
  kafka_jr_cap_done: 'Journey complete.',
  kafka_jr_cap_rej_before: 'acks=all, but ISR has {isr} member(s) and min.insync.replicas is {min}: the leader refuses the write (NotEnoughReplicas).',
  kafka_jr_cap_rej_after: 'ISR shrank to {isr} after the append, below min.insync.replicas = {min}: the producer gets NotEnoughReplicasAfterAppend. The record may be in the log, so a retry needs the idempotent producer to avoid a duplicate.',
  kafka_jr_cap_lost_only: 'Broker {b} died and it held the only in-sync copy, which had already been acknowledged.',
  kafka_jr_cap_offline: 'Broker {b} died and no in-sync replica is left: the partition is offline. The producer\'s record was never acknowledged, so it knows it failed.',
  kafka_jr_cap_lost_acks1: 'Leader broker {old} died. Broker {b} becomes leader without the record and the other replicas truncate to match it. The producer had already been acknowledged.',
  kafka_jr_cap_retry: 'Leader broker {old} died before followers copied the record. Broker {b} becomes leader without it, but the producer has no ack yet, so it refreshes metadata and retries on broker {b}. The idempotent producer makes the retry safe.',
  kafka_jr_cap_failover: 'Leader broker {old} died. Broker {b}, an ISR member, becomes leader; it already has everything below the high watermark.',
  kafka_jr_cap_kill_follower: 'Broker {b} died. After replica.lag.time.max.ms the leader drops it from ISR: ISR now has {n} member(s) (min.insync.replicas = {min}).',
  kafka_jr_cap_killc_dup: 'c{c} died after processing, before committing. c{c2} takes over at the old committed offset and will process #2 again.',
  kafka_jr_cap_killc_lost: 'c{c} died after committing, before processing. c{c2} starts after #2: it is skipped.',
  kafka_jr_cap_killc_safe: 'c{c} died. A rebalance moves the partition to c{c2}, which continues from the committed offset. Nothing processed was left uncommitted, so no harm.',
  kafka_jr_cap_reset_j: 'Journey reset with the same settings. Press Step.',
  kafka_jr_cap_reset_m: 'Map reset. Press Step or click a concept.',
  kafka_jr_cap_reset_d: 'Diagnose reset. Pick a symptom.',
  kafka_jr_cap_map_all: 'All relations shown. Click a concept to focus on it, or Reset.',
  kafka_jr_cap_edge: 'Relation {n}/{total}:',
  kafka_jr_cap_pick: 'Pick a symptom first.',
  kafka_jr_cap_diag_done: 'All checks shown for this symptom. Pick another or Reset.',
  kafka_jr_cap_sym: 'Symptom: {s}. Press Step for the first thing to check.',
  kafka_jr_symptom: 'Symptom:', kafka_jr_press_step: 'Press Step to see the first check.',
  kafka_jr_map_aria: 'Concept map of Kafka terms and their relations',
  kafka_jr_sym_order: 'Messages out of order', kafka_jr_sym_lag: 'Lag keeps growing', kafka_jr_sym_loss: 'Loss when a broker dies',
  kafka_jr_sym_rebal: 'Constant rebalancing', kafka_jr_sym_dup: 'Duplicates',
  // nodes
  kafka_jr_n_producer: 'producer', kafka_jr_n_key: 'key', kafka_jr_n_acks: 'acks', kafka_jr_n_minisr: 'min.insync', kafka_jr_n_topic: 'topic',
  kafka_jr_n_partition: 'partition', kafka_jr_n_replica: 'replica', kafka_jr_n_isr: 'ISR', kafka_jr_n_hw: 'high watermark', kafka_jr_n_broker: 'broker',
  kafka_jr_n_offset: 'offset', kafka_jr_n_leader: 'leader', kafka_jr_n_follower: 'follower', kafka_jr_n_dlq: 'DLT / DLQ', kafka_jr_n_consumer: 'consumer',
  kafka_jr_n_group: 'consumer group', kafka_jr_n_commit: 'committed offset', kafka_jr_n_lag: 'lag', kafka_jr_n_rebalance: 'rebalance',
  kafka_jr_def_producer: 'Client that sends records; chooses the partition and decides how long to wait for acknowledgement.',
  kafka_jr_def_key: 'Optional value on a record; hash(key) % partitions picks the partition, so equal keys stay in order.',
  kafka_jr_def_acks: 'Producer setting: 0 = no wait, 1 = leader wrote it, all = every ISR member has it.',
  kafka_jr_def_minisr: 'min.insync.replicas: with acks=all, the write is refused if ISR is smaller than this.',
  kafka_jr_def_topic: 'Named stream of records; a logical name over its partitions.',
  kafka_jr_def_partition: 'One ordered, append-only log. Unit of ordering, parallelism and replication.',
  kafka_jr_def_replica: 'A copy of a partition on one broker; replication.factor says how many exist.',
  kafka_jr_def_isr: 'In-sync replicas: the leader plus followers that are caught up (within replica.lag.time.max.ms).',
  kafka_jr_def_hw: 'Offset up to which every ISR member has the data. Consumers only read below it; it is what survives a failover.',
  kafka_jr_def_broker: 'A Kafka server. Hosts replicas of many partitions; leader for some, follower for others.',
  kafka_jr_def_offset: 'Position of a record in a partition: 0, 1, 2… never reused.',
  kafka_jr_def_leader: 'The replica that takes all writes and serves reads for a partition.',
  kafka_jr_def_follower: 'A replica that keeps fetching from the leader so it can take over.',
  kafka_jr_def_dlq: 'Dead-letter topic: where a record that keeps failing is parked so the partition can move on.',
  kafka_jr_def_consumer: 'Client that polls records from its assigned partitions and processes them.',
  kafka_jr_def_group: 'Consumers sharing a group.id. Each partition goes to exactly one member; each group has its own offsets.',
  kafka_jr_def_commit: 'The offset a group has saved per partition: where a new owner resumes after a restart or rebalance.',
  kafka_jr_def_lag: 'End offset minus committed offset: how far a group is behind on a partition.',
  kafka_jr_def_rebalance: 'Reassigning partitions when a member joins, leaves or misses its deadlines; consumption pauses meanwhile.',
  // edges
  kafka_jr_e_has_many: 'has many', kafka_jr_e_writes_to: 'writes to', kafka_jr_e_attaches: 'attaches a', kafka_jr_e_decides: 'decides the',
  kafka_jr_e_numbers: 'numbers records by', kafka_jr_e_copied_as: 'is copied as', kafka_jr_e_hosts: 'hosts', kafka_jr_e_one_is: 'one is the',
  kafka_jr_e_others_are: 'the others are', kafka_jr_e_fetches_from: 'fetches from', kafka_jr_e_subset_of: 'is the caught-up subset of',
  kafka_jr_e_determines: 'determines the', kafka_jr_e_waits_for: 'all = waits for every', kafka_jr_e_min_size: 'sets the minimum size of',
  kafka_jr_e_marks: 'is the last safe', kafka_jr_e_splits: 'splits partitions among', kafka_jr_e_reads: 'reads a',
  kafka_jr_e_stored_per: 'is stored per', kafka_jr_e_saves: 'saves an', kafka_jr_e_measured: 'is end offset minus the',
  kafka_jr_e_lets_commit: 'lets you move past a poison record by advancing the', kafka_jr_e_reassigns: 'reassigns partitions in',
  // diagnose questions
  kafka_jr_dq_order_1: 'Is the key the entity id (accountId, orderId)? A null or random key spreads one entity over several partitions.',
  kafka_jr_dq_order_2: 'Did the partition count change recently? hash % N sends some keys to a new partition while old records stay in the old one.',
  kafka_jr_dq_order_3: 'Does the listener hand records to a thread pool, or use non-blocking retry topics (@RetryableTopic)? Both let later records overtake earlier ones.',
  kafka_jr_dq_order_4: 'Producer retries with several requests in flight and idempotence off can reorder records. Is enable.idempotence=true?',
  kafka_jr_dq_lag_1: 'Which partitions lag (kafka-consumer-groups.sh --describe)? One partition: a hot key or a stuck record. All partitions: consumers are too slow overall.',
  kafka_jr_dq_lag_2: 'What does one record cost? Slow database or HTTP calls inside the listener usually dominate.',
  kafka_jr_dq_lag_3: 'Are there idle members? Consumers (or concurrency) beyond the partition count add nothing.',
  kafka_jr_dq_lag_4: 'Is more parallelism needed? Add partitions (mind key ordering) or process faster per record.',
  kafka_jr_dq_lag_5: 'Are frequent rebalances pausing the group? Look for members joining and leaving in the logs.',
  kafka_jr_dq_loss_1: 'Producer acks=all? With acks=1 a leader crash can drop records that were already acknowledged.',
  kafka_jr_dq_loss_2: 'min.insync.replicas = 2 with replication.factor = 3? Otherwise acks=all may mean "the leader alone".',
  kafka_jr_dq_loss_3: 'Was ISR shrinking before the crash (under-replicated partitions)? Find out why followers fell behind.',
  kafka_jr_dq_loss_4: 'unclean.leader.election.enable=false? Electing an out-of-sync replica cuts the log back to what it had.',
  kafka_jr_dq_loss_5: 'Is it really consumer-side loss? Committing before processing, or async hand-off with auto-commit, skips records.',
  kafka_jr_dq_rebal_1: 'What triggers it? Logs say whether members left (shutdown, crash), timed out, or new members joined.',
  kafka_jr_dq_rebal_2: 'Does processing one poll\'s records take longer than max.poll.interval.ms? Lower max.poll.records or speed up the work. Heartbeats missed (session.timeout.ms) point to GC pauses or network trouble instead.',
  kafka_jr_dq_rebal_3: 'Rolling deploys? Static membership (group.instance.id) and the cooperative-sticky assignor reduce the churn.',
  kafka_jr_dq_rebal_4: 'After each rebalance, do you see CommitFailedException and reprocessing? That is the cost: duplicates.',
  kafka_jr_dq_dup_1: 'Commit after processing means a crash between the two replays records: expected with at-least-once.',
  kafka_jr_dq_dup_2: 'Were partitions revoked before their offsets were committed (rebalance mid-batch)?',
  kafka_jr_dq_dup_3: 'Can the producer write the same record twice on retry? enable.idempotence=true removes producer-side duplicates.',
  kafka_jr_dq_dup_4: 'Is processing idempotent? Dedupe on a message or business id (unique constraint, inbox table) inside the same transaction as the effect.',
}

const KF_VI = {
  kafka_term_sync: 'sync call', kafka_term_buffer: 'buffer (bộ đệm)', kafka_term_producer: 'producer', kafka_term_topic: 'topic',
  kafka_term_message: 'message', kafka_term_offset: 'offset', kafka_term_replay: 'replay', kafka_term_partition: 'partition',
  kafka_term_key: 'key', kafka_term_consumer: 'consumer', kafka_term_group: 'consumer group', kafka_term_rebalance: 'rebalance',
  kafka_term_lag: 'lag', kafka_term_broker: 'broker', kafka_term_cluster: 'cluster',
  kafka_sb_title: 'Kafka sandbox — từng khái niệm một',
  kafka_sb_try: 'Bắt đầu từ khái niệm 1, chỉ bấm Khái niệm tiếp khi điều ở dòng "Kỳ vọng" đã xảy ra. Mỗi lớp thêm đúng một ý vào cùng một bức tranh.',
  kafka_sb_expect: 'Đến khái niệm 6 bạn giải thích được vì sao message phải chờ, nó nằm ở đâu, ai đọc nó, và một broker chết thì kéo theo những gì.',
  kafka_sb_concept: 'Khái niệm {n}/{total}', kafka_sb_learned: 'Thuật ngữ đã học:',
  kafka_sb_prev: 'Khái niệm trước', kafka_sb_next: 'Khái niệm tiếp',
  kafka_sb_send_req: 'Gửi request', kafka_sb_send: 'Gửi message', kafka_sb_send5: 'Gửi 5', kafka_sb_rewind: 'Tua billing về offset 0',
  kafka_sb_key_label: 'Key của message tiếp theo:', kafka_sb_nokey: 'không key', kafka_sb_nokey_short: 'không key', kafka_sb_addpart: '+ partition',
  kafka_sb_hashline: 'partition = hash(key) % {n} (hash minh họa; Kafka dùng murmur2) → {map}',
  kafka_sb_addc: '+ consumer', kafka_sb_groupb_on: 'Thêm group "audit"', kafka_sb_groupb_off: 'Bỏ group "audit"',
  kafka_sb_payment: 'Payment service', kafka_sb_billing: 'Billing service', kafka_sb_http: 'gọi HTTP đồng bộ',
  kafka_sb_appends: 'ghi nối vào', kafka_sb_up: 'đang chạy', kafka_sb_down: 'chết', kafka_sb_stop_b: 'Dừng billing', kafka_sb_start_b: 'Chạy billing',
  kafka_sb_l1_counts: 'thành công: {ok} · thất bại: {fail}',
  kafka_sb_lane: 'log', kafka_sb_empty: 'trống', kafka_sb_bm_a: 'billing', kafka_sb_bm_b: 'audit',
  kafka_sb_on_broker: 'trên broker {b}', kafka_sb_offline: 'offline',
  kafka_sb_group_a: 'Consumer group "billing"', kafka_sb_group_b: 'Consumer group "audit"', kafka_sb_rebalancing: 'đang rebalance, tạm dừng',
  kafka_sb_removed: 'đã rời group', kafka_sb_idle: 'ngồi không (không có partition)', kafka_sb_slow: 'Cho chạy chậm', kafka_sb_fast: 'Chạy bình thường', kafka_sb_remove: 'Bỏ',
  kafka_sb_cluster: 'Cluster (replication factor 1)', kafka_sb_hosts: 'chứa', kafka_sb_kill: 'Tắt', kafka_sb_restart: 'Bật lại',
  kafka_sb_th_part: 'partition', kafka_sb_th_end: 'end offset', kafka_sb_th_comm_a: 'billing đã commit', kafka_sb_th_lag_a: 'lag của billing',
  kafka_sb_th_comm_b: 'audit đã commit', kafka_sb_th_lag_b: 'lag của audit',
  kafka_sb_l1_name: 'Vấn đề: gọi trực tiếp',
  kafka_sb_l1_text: 'Payment service gọi billing đồng bộ cho mỗi giao dịch. Cả hai phải cùng sống ở cùng một thời điểm.',
  kafka_sb_l1_try: 'Bấm Dừng billing, rồi bấm Gửi request vài lần.',
  kafka_sb_l1_expect: 'Mọi request đều lỗi khi billing chết, và không có gì giữ lại việc cần làm để xử lý sau. Ta cần một buffer giữa hai service.',
  kafka_sb_l2_name: 'Log: topic, message, offset',
  kafka_sb_l2_text: 'Đặt một log ở giữa. Topic "payments" là một danh sách chỉ ghi thêm vào cuối; mỗi message nhận offset kế tiếp (o0, o1, …). Billing giữ một bookmark: offset tiếp theo nó sẽ đọc. Đọc không xóa gì cả.',
  kafka_sb_l2_try: 'Dừng billing, bấm Gửi 5, chạy lại billing và bấm Bước vài lần. Sau đó bấm Tua billing về offset 0 rồi bấm Bước tiếp.',
  kafka_sb_l2_expect: 'Message nằm chờ trong lúc billing chết và được xử lý đúng thứ tự sau đó. Tua lại thì chúng được replay: một queue xóa message khi đọc không làm được điều này.',
  kafka_sb_l3_name: 'Partition: các làn song song',
  kafka_sb_l3_text: 'Một log là một làn: trong một group chỉ một consumer được đọc nó. Vì thế topic được chia thành nhiều partition, mỗi partition là một log độc lập với offset riêng. Thứ tự chỉ tồn tại bên trong một partition.',
  kafka_sb_l3_try: 'Bấm Gửi 5 vài lần và xem mỗi message rơi vào làn nào (chưa có key).',
  kafka_sb_l3_expect: 'Message rải ra P0–P2. #1 và #2 nằm ở hai làn khác nhau, nên không có gì đảm bảo #1 được xử lý trước #2.',
  kafka_sb_l4_name: 'Key → partition',
  kafka_sb_l4_text: 'Producer có thể gắn key, ở đây là account id. partition = hash(key) % số partition, nên một key luôn rơi vào cùng một làn và giữ được thứ tự trong làn đó.',
  kafka_sb_l4_try: 'Gửi vài message cho acc-2, vài cái cho acc-3, rồi vài cái không key. Sau đó bấm + partition và gửi acc-2 lần nữa.',
  kafka_sb_l4_expect: 'Mọi message của acc-2 nằm cùng một làn, đúng thứ tự gửi. Sau + partition, acc-2 và acc-3 trỏ sang làn khác: message mới bị tách khỏi message cũ, nên thứ tự theo account không còn được đảm bảo.',
  kafka_sb_l5_name: 'Consumer group',
  kafka_sb_l5_text: 'Billing giờ chạy nhiều consumer chung một consumer group. Group chia partition: mỗi partition chỉ do đúng một thành viên đọc. Khi có thành viên vào hoặc rời group sẽ xảy ra rebalance (cả group tạm dừng). Lag = end offset − committed offset.',
  kafka_sb_l5_try: 'Bấm Gửi 5 vài lần, thêm consumer cho đến khi có 5, cho một consumer chạy chậm, rồi thêm group "audit" và bấm Chạy.',
  kafka_sb_l5_expect: 'Với 3 partition, hai consumer ngồi không. Lag ở partition của consumer chậm tăng dần. "audit" đọc mọi thứ từ offset 0 bằng bookmark riêng và không ảnh hưởng tới billing.',
  kafka_sb_l6_name: 'Broker và cluster',
  kafka_sb_l6_text: 'Partition nằm trên broker (server Kafka); nhiều broker tạo thành một cluster. Ở đây mỗi partition chỉ có một bản (replication factor 1).',
  kafka_sb_l6_try: 'Gửi vài message cho mỗi key (acc-1 → P0, acc-2 → P1, acc-3 → P2), Tắt broker 2, rồi gửi acc-2 lần nữa và bấm Bước.',
  kafka_sb_l6_expect: 'P1 chỉ nằm trên broker 2, nên ghi vào P1 thất bại và consumer của nó đứng im, trong khi P0 và P2 vẫn chạy. Một bản là không đủ: tuần 18 thêm replica.',
  kafka_sb_cap_level: 'Khái niệm {n}: {name}. Đọc khung phía trên rồi thử.',
  kafka_sb_cap_l1_ok: 'Request thành công: billing đang sống nên payment service chờ câu trả lời và nhận được nó.',
  kafka_sb_cap_l1_fail: 'Request thất bại (số lần lỗi: {n}). Billing đang chết; payment service phải retry, tự lưu việc ở đâu đó, hoặc báo lỗi cho chính người dùng của nó.',
  kafka_sb_cap_l1_step: 'Không có gì để chạy: với lời gọi trực tiếp, không có việc nào được lưu lại để xử lý sau.',
  kafka_sb_cap_full: 'Log của bản demo đã đầy; bấm Đặt lại.',
  kafka_sb_cap_hash: 'Key {key}: hash {h} % {n} = P{p}.',
  kafka_sb_cap_nokey: 'Không có key nên bản demo rải message xoay vòng (P{p}). Producer thật thì lấp đầy một batch cho một partition rồi mới đổi ("sticky").',
  kafka_sb_cap_send_down: 'Ghi thất bại: P{p} chỉ nằm trên broker {b} và broker này đang chết. Producer thật sẽ giữ trong buffer và retry đến hết delivery.timeout.ms rồi mới báo lỗi.',
  kafka_sb_cap_sent: 'Message #{n} được ghi vào P{p} tại offset {o}. Producer xong việc; không cần ai online để nhận nó.',
  kafka_sb_cap_burst: 'Đã gửi {n} message. Cái cuối cùng:',
  kafka_sb_cap_step: 'Bước: xử lý {n} message. Mỗi consumer lấy message ở vị trí bookmark, xử lý rồi dời bookmark lên (commit). Lag của billing: {lag}.',
  kafka_sb_cap_stopped: 'Billing đang dừng nên không có gì được consume. {lag} message đang chờ vẫn an toàn trong log.',
  kafka_sb_cap_blocked: 'Một số consumer bị kẹt: broker chứa partition của chúng đang chết. Lag của billing: {lag}.',
  kafka_sb_cap_waiting: 'Bước này không xử lý được message nào (consumer chậm hoặc ngồi không). Lag của billing: {lag}.',
  kafka_sb_cap_idle: 'Không còn gì để xử lý: mọi bookmark đã ở cuối làn (lag 0). Hãy gửi thêm message.',
  kafka_sb_cap_slowskip: 'Consumer chậm chỉ xử lý được sau mỗi ba bước, nên lag của nó tăng.',
  kafka_sb_cap_stop: 'Billing đã dừng. Message mới sẽ nằm chờ trong log (lag: {lag}).',
  kafka_sb_cap_start: 'Billing chạy lại. Bấm Bước hoặc Chạy: nó tiếp tục từ bookmark và xử lý {lag} message đang chờ.',
  kafka_sb_cap_rewind: 'Bookmark của billing được dời về offset 0. Message vẫn còn trong log nên các bước sau sẽ replay {lag} message. (Kafka thật: kafka-consumer-groups.sh --reset-offsets.)',
  kafka_sb_cap_key: 'Các message tiếp theo mang key {key}: hash {h} % {n} = P{p}. Mọi message có key này đều vào cùng một làn.',
  kafka_sb_cap_key_none: 'Các message tiếp theo không có key: chúng bị rải ra nhiều partition và không có thứ tự gì với nhau.',
  kafka_sb_cap_addpart: 'Giờ có {n} partition. hash % {n} cho kết quả khác với một số key ({list}). Message cũ vẫn nằm chỗ cũ; message mới vào làn mới, nên thứ tự theo key giữa hai làn không còn.',
  kafka_sb_cap_addc: 'billing-{id} vào group: rebalance. Mọi thành viên tạm dừng trong lúc partition được chia lại.',
  kafka_sb_cap_idlec: 'Số consumer nhiều hơn số partition ({p}): các thành viên thừa không nhận được gì và ngồi không.',
  kafka_sb_cap_rmc: 'billing-{id} rời group: rebalance. Partition của nó chuyển sang các thành viên còn lại, họ tiếp tục từ committed offset.',
  kafka_sb_cap_slow_on: 'billing-{id} giờ chạy chậm (ví dụ gọi database chậm). Theo dõi lag ở partition của nó trong bảng.',
  kafka_sb_cap_slow_off: 'billing-{id} chạy lại tốc độ bình thường.',
  kafka_sb_cap_groupb_on: 'Group "audit" subscribe. Nó chưa có committed offset nên bắt đầu từ offset sớm nhất và giữ bookmark riêng. Billing không bị ảnh hưởng.',
  kafka_sb_cap_groupb_off: 'Đã bỏ group "audit". Offset của billing không đổi.',
  kafka_sb_cap_broker_down: 'Broker {b} chết. Nó giữ bản duy nhất của {list}: các partition này không ghi và không đọc được cho tới khi nó quay lại.',
  kafka_sb_cap_broker_up: 'Broker {b} đã quay lại; {list} online trở lại và các consumer bị kẹt tiếp tục từ bookmark của mình.',
  kafka_sb_cap_rebal_wait: 'Đang rebalance: các consumer của billing tạm dừng trong lúc partition được chia lại. Lag: {lag}.',
  kafka_sb_cap_rebal_done: 'Rebalance xong: mỗi partition có chủ mới. Lag: {lag}. Bấm Bước để tiếp tục.',
  kafka_sb_cap_play: 'Đang chạy: mỗi nhịp một bước. Bấm Tạm dừng để dừng.',
  kafka_sb_cap_pause: 'Đã tạm dừng. Bấm Bước để đi tay từng bước.',
  kafka_sb_cap_reset: 'Khái niệm này đã được đặt lại về trạng thái trống.',
  kafka_sb_cap_speed: 'Tốc độ: {s}.',
  kafka_jr_title: 'Kafka từ đầu đến cuối — hành trình, sơ đồ khái niệm, chẩn đoán',
  kafka_jr_try: 'Bắt đầu ở chế độ Hành trình: bấm Bước để theo một message qua từng trạm, rồi Đặt lại, đổi một setting hoặc gây một lỗi, và chạy lại.',
  kafka_jr_expect: 'Banner ghi rõ kết quả (ok / mất / trùng / sai thứ tự / bị từ chối / offline) và khái niệm chịu trách nhiệm.',
  kafka_jr_mode_journey: 'Hành trình của một message', kafka_jr_mode_map: 'Sơ đồ khái niệm', kafka_jr_mode_diagnose: 'Chẩn đoán',
  kafka_jr_intro_journey: 'Message #2 của account acc-1 đi qua producer → leader → follower → consumer. Message #1 của cùng account đã nằm trong log. Setting bị khóa khi hành trình bắt đầu; Đặt lại sẽ giữ nguyên setting.',
  kafka_jr_try_journey: 'Chọn acks = 1, bấm Bước cho đến khi xong trạm "ack", rồi bấm Tắt broker leader. Đặt lại, chọn acks = all và làm lại.',
  kafka_jr_expect_journey: 'acks = 1: producer đã được báo "đã lưu", leader mới chưa từng có bản sao → MẤT. acks = all: chưa có ack, producer retry sang leader mới → OK.',
  kafka_jr_intro_map: 'Mọi khái niệm của tuần 17–18 và quan hệ giữa chúng. Bấm vào một khái niệm (hoặc dùng các nút bên dưới) để xem định nghĩa và các quan hệ, hoặc bấm Bước để hiện từng quan hệ một.',
  kafka_jr_try_map: 'Bấm "high watermark", rồi "ISR", rồi "committed offset".',
  kafka_jr_expect_map: 'Bạn đọc được mỗi quan hệ thành một câu, ví dụ "ISR quyết định high watermark".',
  kafka_jr_intro_diagnose: 'Chọn một triệu chứng trên production. Mỗi Bước tô sáng khái niệm cần kiểm tra tiếp theo, theo thứ tự một kỹ sư có kinh nghiệm sẽ kiểm tra, kèm câu hỏi cần đặt ra.',
  kafka_jr_try_diagnose: 'Chọn "Mất message khi broker chết" và bấm Bước qua hết các mục.',
  kafka_jr_expect_diagnose: 'Kiểm tra setting của producer trước (acks, min.insync.replicas), rồi trạng thái replication, rồi tới phía consumer.',
  kafka_jr_settings: 'Setting', kafka_jr_locked: 'bị khóa trong hành trình (Đặt lại để đổi)',
  kafka_jr_set_keyOn: 'Key của message', kafka_jr_key_on: 'accountId', kafka_jr_key_off: 'không có',
  kafka_jr_set_order: 'Consumer commit', kafka_jr_order_after: 'sau khi xử lý', kafka_jr_order_before: 'trước khi xử lý',
  kafka_jr_set_crash: 'Consumer crash giữa hai việc đó', kafka_jr_set_slow: 'Xử lý > max.poll.interval.ms',
  kafka_jr_on: 'bật', kafka_jr_off: 'tắt',
  kafka_jr_faults: 'Gây lỗi (bất cứ lúc nào)', kafka_jr_kill_leader: 'Tắt broker leader', kafka_jr_kill_follower: 'Tắt một follower', kafka_jr_kill_consumer: 'Tắt consumer',
  kafka_jr_stations: 'Các trạm',
  kafka_jr_st_send: 'send', kafka_jr_st_partition: 'partitioner', kafka_jr_st_append: 'leader ghi', kafka_jr_st_replicate: 'follower fetch',
  kafka_jr_st_hw: 'HW tiến lên', kafka_jr_st_ack: 'ack', kafka_jr_st_fetch: 'consumer fetch', kafka_jr_st_process: 'xử lý',
  kafka_jr_st_commit: 'commit offset', kafka_jr_st_done: 'kết quả',
  kafka_jr_replicas: 'Partition P{p}: replica trên 3 broker (replication factor 3)',
  kafka_jr_msg: 'msg #2 (tài khoản acc-1), key: {k}', kafka_jr_p_ready: 'sẵn sàng', kafka_jr_p_waiting: 'đang chờ ack', kafka_jr_p_acked: 'đã nhận ack', kafka_jr_p_error: 'nhận lỗi',
  kafka_jr_dead: 'chết', kafka_jr_group: 'Consumer group "ledger"', kafka_jr_crashed: 'đã crash', kafka_jr_owns: 'giữ P{p}', kafka_jr_standby: 'dự phòng (không có partition)',
  kafka_jr_ledger: 'Side effect', kafka_jr_applied: 'đã ghi nhận thanh toán {n} lần', kafka_jr_committed: 'committed offset',
  kafka_jr_cause: 'khái niệm chịu trách nhiệm',
  kafka_jr_out_ok: 'OK: giao đúng một lần, đúng thứ tự', kafka_jr_out_lost: 'MẤT', kafka_jr_out_dup: 'TRÙNG: xử lý hai lần',
  kafka_jr_out_reordered: 'SAI THỨ TỰ', kafka_jr_out_rejected: 'BỊ TỪ CHỐI: producer nhận lỗi (không mất âm thầm)', kafka_jr_out_offline: 'OFFLINE: partition không dùng được',
  kafka_jr_c_acks: 'acks', kafka_jr_c_minisr: 'min.insync.replicas', kafka_jr_c_commit: 'committed offset', kafka_jr_c_maxpoll: 'max.poll.interval.ms',
  kafka_jr_c_key: 'key', kafka_jr_c_replica: 'replication.factor',
  kafka_jr_fix_ok_none: 'Trạm nào cũng làm đúng việc. Giờ Đặt lại và phá thử một thứ.',
  kafka_jr_fix_lost_acks: 'Ack được gửi trước khi có follower nào chép xong. Cách sửa: acks=all (kèm min.insync.replicas=2).',
  kafka_jr_fix_lost_minisr: 'acks=all chỉ chờ các replica đang nằm trong ISR; với min.insync.replicas=1 thì có thể chỉ là một mình leader. Cách sửa: min.insync.replicas=2 với replication.factor=3.',
  kafka_jr_fix_lost_commit: 'Offset được commit trước khi làm xong việc (at-most-once). Cách sửa: commit sau khi xử lý và làm cho việc xử lý idempotent.',
  kafka_jr_fix_dup_commit: 'Đã xử lý rồi crash trước khi commit: chủ mới đọc lại từ committed offset cuối (at-least-once). Cách sửa: idempotent consumer (dedupe theo message id).',
  kafka_jr_fix_dup_maxpoll: 'Xử lý lâu hơn max.poll.interval.ms nên group loại consumer và trao partition cho người khác trước khi kịp commit. Cách sửa: ít record hơn mỗi lần poll, xử lý nhanh hơn, hoặc tăng interval; kèm idempotent consumer.',
  kafka_jr_fix_reordered_key: 'Không có key nên #1 và #2 của cùng account rơi vào hai partition khác nhau, do hai consumer khác nhau đọc: #2 được áp dụng trước #1. Cách sửa: key = accountId.',
  kafka_jr_fix_rejected_minisr: 'ISR có ít thành viên hơn min.insync.replicas nên lần ghi bị từ chối (NotEnoughReplicas). Bạn mất availability chứ không mất dữ liệu; producer có thể retry sau.',
  kafka_jr_fix_offline_replica: 'Không còn replica nào trong ISR sống. Với unclean.leader.election.enable=false, Kafka chờ một replica quay lại thay vì bầu một bản cũ. Cách sửa: thêm replica trên các máy độc lập.',
  kafka_jr_cap_mode_journey: 'Chế độ Hành trình. Bấm Bước để gửi message #2 của acc-1.',
  kafka_jr_cap_mode_map: 'Sơ đồ khái niệm. Bấm vào một khái niệm hoặc bấm Bước để hiện từng quan hệ.',
  kafka_jr_cap_mode_diagnose: 'Chế độ Chẩn đoán. Chọn một triệu chứng rồi bấm Bước.',
  kafka_jr_cap_over: 'Hành trình đã kết thúc. Bấm Đặt lại (setting được giữ nguyên) để chạy lại.',
  kafka_jr_cap_locked: 'Setting bị khóa trong lúc hành trình đang chạy. Bấm Đặt lại để đổi.',
  kafka_jr_cap_set: '{k} = {v}. Bấm Bước để bắt đầu hành trình.',
  kafka_jr_cap_send: 'Producer gọi send(). Record vào một batch trong bộ nhớ của producer; chưa có gì nằm trên broker.',
  kafka_jr_cap_part_key: 'Partitioner: key acc-1 → hash % số partition → P1, cùng partition với message #1, nên hai message giữ đúng thứ tự.',
  kafka_jr_cap_part_nokey: 'Partitioner: không có key nên producer chọn partition theo batch: P2. Message #1 của cùng account lại nằm ở P0.',
  kafka_jr_cap_append: 'Broker {b} (leader của partition này) ghi record vào segment đang mở của log, tại offset 1.',
  kafka_jr_cap_repl: 'Follower {list} fetch từ leader và ghi cùng record đó tại cùng offset.',
  kafka_jr_cap_repl_none: 'Không còn follower sống nào trong ISR nên không ai chép record. Chỉ leader có nó.',
  kafka_jr_cap_hw: 'Cả {n} thành viên ISR ({list}) đều có offset 1, nên high watermark tiến qua nó. Chỉ đến lúc này consumer mới đọc được.',
  kafka_jr_cap_ack1: 'acks=1: leader ack ngay sau khi tự ghi xong. Follower chưa chép, nhưng producer đã tin là dữ liệu an toàn.',
  kafka_jr_cap_ackall: 'acks=all: leader ack lúc này vì mọi thành viên ISR đã có record (nó đã nằm dưới high watermark).',
  kafka_jr_cap_fetch: 'Consumer c{c}, đang giữ partition này trong group, fetch từ committed offset (1) đến high watermark và nhận được #2.',
  kafka_jr_cap_proc: 'c{c} xử lý #2: thanh toán được ghi vào sổ (đã ghi {n} lần).',
  kafka_jr_cap_proc_again: 'c{c} xử lý #2 thêm lần nữa: đã ghi {n} lần. Kafka giao nó hai lần vì offset của nó chưa từng được commit.',
  kafka_jr_cap_slow_dup: 'Xử lý lâu hơn max.poll.interval.ms: c{c} bị loại khỏi group, rebalance trao partition cho c{c2}, và lần commit của c{c} sẽ bị từ chối. c{c2} bắt đầu từ committed offset cuối.',
  kafka_jr_cap_slow_safe: 'Xử lý chậm và c{c} bị loại khỏi group (rebalance sang c{c2}), nhưng offset đã được commit từ trước, nên c{c2} không đọc lại #2.',
  kafka_jr_cap_crash_dup: 'c{c} crash sau khi xử lý nhưng trước khi commit. Sau rebalance, c{c2} bắt đầu từ committed offset cuối, vẫn đang trỏ vào #2.',
  kafka_jr_cap_commit: 'c{c} commit offset 2 cho group của nó (vào __consumer_offsets): "lần sau bắt đầu sau #2".',
  kafka_jr_cap_crash_lost: 'c{c} crash sau khi commit nhưng trước khi xử lý. c{c2} tiếp quản ở committed offset 2, nên #2 không bao giờ được xử lý.',
  kafka_jr_cap_done: 'Hành trình hoàn tất.',
  kafka_jr_cap_rej_before: 'acks=all, nhưng ISR chỉ có {isr} thành viên còn min.insync.replicas là {min}: leader từ chối ghi (NotEnoughReplicas).',
  kafka_jr_cap_rej_after: 'ISR co lại còn {isr} sau khi ghi, thấp hơn min.insync.replicas = {min}: producer nhận NotEnoughReplicasAfterAppend. Record có thể đã nằm trong log, nên retry cần idempotent producer để không bị trùng.',
  kafka_jr_cap_lost_only: 'Broker {b} chết trong khi nó giữ bản in-sync duy nhất, và bản đó đã được ack.',
  kafka_jr_cap_offline: 'Broker {b} chết và không còn replica in-sync nào: partition offline. Record của producer chưa từng được ack, nên producer biết là đã thất bại.',
  kafka_jr_cap_lost_acks1: 'Broker leader {old} chết. Broker {b} lên làm leader mà không có record, các replica khác cắt log cho khớp với nó. Producer thì đã được ack từ trước.',
  kafka_jr_cap_retry: 'Broker leader {old} chết trước khi follower chép record. Broker {b} lên leader mà không có record, nhưng producer chưa nhận ack, nên nó cập nhật metadata và retry sang broker {b}. Idempotent producer làm cho lần retry an toàn.',
  kafka_jr_cap_failover: 'Broker leader {old} chết. Broker {b}, một thành viên ISR, lên làm leader; nó đã có mọi thứ nằm dưới high watermark.',
  kafka_jr_cap_kill_follower: 'Broker {b} chết. Sau replica.lag.time.max.ms leader loại nó khỏi ISR: ISR còn {n} thành viên (min.insync.replicas = {min}).',
  kafka_jr_cap_killc_dup: 'c{c} chết sau khi xử lý, trước khi commit. c{c2} tiếp quản ở committed offset cũ và sẽ xử lý #2 lần nữa.',
  kafka_jr_cap_killc_lost: 'c{c} chết sau khi commit, trước khi xử lý. c{c2} bắt đầu sau #2: nó bị bỏ qua.',
  kafka_jr_cap_killc_safe: 'c{c} chết. Rebalance chuyển partition sang c{c2}, tiếp tục từ committed offset. Không có việc nào đã xử lý mà chưa commit, nên không sao.',
  kafka_jr_cap_reset_j: 'Đã đặt lại hành trình, giữ nguyên setting. Bấm Bước.',
  kafka_jr_cap_reset_m: 'Đã đặt lại sơ đồ. Bấm Bước hoặc bấm vào một khái niệm.',
  kafka_jr_cap_reset_d: 'Đã đặt lại phần chẩn đoán. Chọn một triệu chứng.',
  kafka_jr_cap_map_all: 'Đã hiện mọi quan hệ. Bấm vào một khái niệm để tập trung vào nó, hoặc Đặt lại.',
  kafka_jr_cap_edge: 'Quan hệ {n}/{total}:',
  kafka_jr_cap_pick: 'Hãy chọn một triệu chứng trước.',
  kafka_jr_cap_diag_done: 'Đã hiện hết các mục cần kiểm tra cho triệu chứng này. Chọn triệu chứng khác hoặc Đặt lại.',
  kafka_jr_cap_sym: 'Triệu chứng: {s}. Bấm Bước để xem mục cần kiểm tra đầu tiên.',
  kafka_jr_symptom: 'Triệu chứng:', kafka_jr_press_step: 'Bấm Bước để xem mục kiểm tra đầu tiên.',
  kafka_jr_map_aria: 'Sơ đồ các khái niệm Kafka và quan hệ giữa chúng',
  kafka_jr_sym_order: 'Message sai thứ tự', kafka_jr_sym_lag: 'Lag tăng mãi', kafka_jr_sym_loss: 'Mất message khi broker chết',
  kafka_jr_sym_rebal: 'Rebalance liên tục', kafka_jr_sym_dup: 'Message bị trùng',
  kafka_jr_n_producer: 'producer', kafka_jr_n_key: 'key', kafka_jr_n_acks: 'acks', kafka_jr_n_minisr: 'min.insync', kafka_jr_n_topic: 'topic',
  kafka_jr_n_partition: 'partition', kafka_jr_n_replica: 'replica', kafka_jr_n_isr: 'ISR', kafka_jr_n_hw: 'high watermark', kafka_jr_n_broker: 'broker',
  kafka_jr_n_offset: 'offset', kafka_jr_n_leader: 'leader', kafka_jr_n_follower: 'follower', kafka_jr_n_dlq: 'DLT / DLQ', kafka_jr_n_consumer: 'consumer',
  kafka_jr_n_group: 'consumer group', kafka_jr_n_commit: 'committed offset', kafka_jr_n_lag: 'lag', kafka_jr_n_rebalance: 'rebalance',
  kafka_jr_def_producer: 'Client gửi record; chọn partition và quyết định chờ xác nhận đến mức nào.',
  kafka_jr_def_key: 'Giá trị tùy chọn trên record; hash(key) % số partition chọn partition, nên cùng key thì giữ thứ tự.',
  kafka_jr_def_acks: 'Setting của producer: 0 = không chờ, 1 = leader đã ghi, all = mọi thành viên ISR đã có.',
  kafka_jr_def_minisr: 'min.insync.replicas: với acks=all, lần ghi bị từ chối nếu ISR nhỏ hơn giá trị này.',
  kafka_jr_def_topic: 'Luồng record có tên; chỉ là tên logic phủ lên các partition.',
  kafka_jr_def_partition: 'Một log có thứ tự, chỉ ghi thêm vào cuối. Đơn vị của thứ tự, song song và replication.',
  kafka_jr_def_replica: 'Một bản sao của partition trên một broker; replication.factor cho biết có bao nhiêu bản.',
  kafka_jr_def_isr: 'In-sync replicas: leader cùng các follower đang theo kịp (trong replica.lag.time.max.ms).',
  kafka_jr_def_hw: 'Offset mà tới đó mọi thành viên ISR đều có dữ liệu. Consumer chỉ đọc phần dưới nó; đây là phần sống sót qua failover.',
  kafka_jr_def_broker: 'Một server Kafka. Chứa replica của nhiều partition; là leader cho một số, follower cho số khác.',
  kafka_jr_def_offset: 'Vị trí của record trong partition: 0, 1, 2… không bao giờ dùng lại.',
  kafka_jr_def_leader: 'Replica nhận mọi lần ghi và phục vụ đọc cho một partition.',
  kafka_jr_def_follower: 'Replica liên tục fetch từ leader để có thể thay thế khi cần.',
  kafka_jr_def_dlq: 'Dead-letter topic: nơi gửi record cứ lỗi mãi, để partition đi tiếp được.',
  kafka_jr_def_consumer: 'Client poll record từ các partition được giao và xử lý chúng.',
  kafka_jr_def_group: 'Các consumer chung group.id. Mỗi partition giao cho đúng một thành viên; mỗi group có offset riêng.',
  kafka_jr_def_commit: 'Offset mà group đã lưu cho từng partition: nơi chủ mới tiếp tục sau restart hoặc rebalance.',
  kafka_jr_def_lag: 'End offset trừ committed offset: group đang chậm bao xa trên một partition.',
  kafka_jr_def_rebalance: 'Chia lại partition khi có thành viên vào, rời hoặc trễ hạn; trong lúc đó việc consume tạm dừng.',
  kafka_jr_e_has_many: 'có nhiều', kafka_jr_e_writes_to: 'ghi vào', kafka_jr_e_attaches: 'gắn một', kafka_jr_e_decides: 'quyết định',
  kafka_jr_e_numbers: 'đánh số record bằng', kafka_jr_e_copied_as: 'được sao thành', kafka_jr_e_hosts: 'chứa', kafka_jr_e_one_is: 'một bản là',
  kafka_jr_e_others_are: 'các bản còn lại là', kafka_jr_e_fetches_from: 'fetch từ', kafka_jr_e_subset_of: 'là tập con theo kịp của',
  kafka_jr_e_determines: 'quyết định', kafka_jr_e_waits_for: 'all = chờ đủ mọi', kafka_jr_e_min_size: 'đặt kích thước tối thiểu cho',
  kafka_jr_e_marks: 'là vạch an toàn cuối của', kafka_jr_e_splits: 'chia partition cho các', kafka_jr_e_reads: 'đọc một',
  kafka_jr_e_stored_per: 'được lưu theo từng', kafka_jr_e_saves: 'lưu một', kafka_jr_e_measured: 'là end offset trừ',
  kafka_jr_e_lets_commit: 'cho phép đi qua record độc bằng cách đẩy', kafka_jr_e_reassigns: 'chia lại partition trong',
  kafka_jr_dq_order_1: 'Key có phải là id của entity (accountId, orderId) không? Key null hoặc ngẫu nhiên làm một entity bị rải ra nhiều partition.',
  kafka_jr_dq_order_2: 'Số partition có vừa thay đổi không? hash % N đưa một số key sang partition mới trong khi record cũ vẫn ở partition cũ.',
  kafka_jr_dq_order_3: 'Listener có đẩy record sang thread pool, hay dùng retry topic không chặn (@RetryableTopic) không? Cả hai đều cho record sau vượt record trước.',
  kafka_jr_dq_order_4: 'Producer retry với nhiều request đang bay và tắt idempotence có thể đảo thứ tự record. enable.idempotence=true chưa?',
  kafka_jr_dq_lag_1: 'Partition nào bị lag (kafka-consumer-groups.sh --describe)? Một partition: hot key hoặc một record bị kẹt. Mọi partition: consumer nói chung quá chậm.',
  kafka_jr_dq_lag_2: 'Một record tốn bao lâu? Lời gọi database hoặc HTTP chậm trong listener thường chiếm phần lớn.',
  kafka_jr_dq_lag_3: 'Có thành viên ngồi không không? Consumer (hoặc concurrency) vượt quá số partition không giúp gì.',
  kafka_jr_dq_lag_4: 'Có cần song song hơn không? Thêm partition (cẩn thận thứ tự theo key) hoặc xử lý mỗi record nhanh hơn.',
  kafka_jr_dq_lag_5: 'Rebalance thường xuyên có đang làm group tạm dừng không? Tìm trong log các lần thành viên vào và rời.',
  kafka_jr_dq_loss_1: 'Producer dùng acks=all chưa? Với acks=1, leader crash có thể làm mất record đã được ack.',
  kafka_jr_dq_loss_2: 'min.insync.replicas = 2 với replication.factor = 3 chưa? Nếu không, acks=all có thể chỉ có nghĩa là "một mình leader".',
  kafka_jr_dq_loss_3: 'ISR có co lại trước lúc crash không (under-replicated partitions)? Tìm hiểu vì sao follower bị tụt lại.',
  kafka_jr_dq_loss_4: 'unclean.leader.election.enable=false chưa? Bầu một replica không in-sync sẽ cắt log về đúng những gì nó có.',
  kafka_jr_dq_loss_5: 'Có thật là mất ở phía consumer không? Commit trước khi xử lý, hoặc đẩy sang xử lý async khi bật auto-commit, sẽ bỏ qua record.',
  kafka_jr_dq_rebal_1: 'Cái gì kích hoạt nó? Log cho biết thành viên rời đi (shutdown, crash), bị timeout, hay có thành viên mới vào.',
  kafka_jr_dq_rebal_2: 'Xử lý record của một lần poll có lâu hơn max.poll.interval.ms không? Giảm max.poll.records hoặc làm việc nhanh hơn. Nếu là trễ heartbeat (session.timeout.ms) thì nghi GC pause hoặc mạng.',
  kafka_jr_dq_rebal_3: 'Có rolling deploy không? Static membership (group.instance.id) và assignor cooperative-sticky giúp giảm xáo trộn.',
  kafka_jr_dq_rebal_4: 'Sau mỗi lần rebalance có thấy CommitFailedException và xử lý lại không? Đó là cái giá: message bị trùng.',
  kafka_jr_dq_dup_1: 'Commit sau khi xử lý nghĩa là crash ở giữa hai việc sẽ replay record: điều bình thường với at-least-once.',
  kafka_jr_dq_dup_2: 'Partition có bị thu hồi trước khi offset kịp commit không (rebalance giữa batch)?',
  kafka_jr_dq_dup_3: 'Producer có thể ghi cùng một record hai lần khi retry không? enable.idempotence=true loại bỏ trùng phía producer.',
  kafka_jr_dq_dup_4: 'Việc xử lý có idempotent không? Dedupe theo message id hoặc business id (unique constraint, bảng inbox) trong cùng transaction với side effect.',
}

vzI18n(KF_EN, KF_VI)
})()
