// ── Kafka visuals (weeks 17–18) ───────────────────────────────
// Eight focused diagrams, each teaching ONE idea by showing messages move:
//   kafka-log, kafka-partitions, kafka-keys, kafka-groups, kafka-brokers   (week 17)
//   kafka-acks, kafka-commit, kafka-journey                                (week 18)
// One visual language: producers = rounded squares (left), topic = labelled container with one
// lane per partition holding offset cells, brokers = machine boxes, consumers = circles, consumer
// groups = coloured dashed enclosures, message tokens coloured by key fly along the arrows.
// Ideas (not code) credited in the week refs: live "what's happening" caption
// (idsulik/kafka-concepts-visualizer); end/committed/lag table and keys shown on messages
// (martin-mazzini/kafka-visualizer); replica copies per broker (Aiven Kafka visualizer).
;(function(){

const NS = 'http://www.w3.org/2000/svg'
const CW = 30, CH = 30, PITCH = 36
let UID = 0

// ═════════════════════════════════════════════════════════════
// Styles (scoped by .kfv, injected once)
// ═════════════════════════════════════════════════════════════
const CSS = `
.kfv .vz-stage{padding:.7rem .6rem}
.kfv .viz-btn{min-height:40px;padding:8px 14px;font-size:13px}
.kfv .viz-btn.bad.vz-primary{background:var(--red);border-color:var(--red);color:var(--bg2)}
.kfv-wrap{position:relative}
.kfv-box{position:relative;margin:0 auto;max-width:880px}
.kfv-svg{display:block;width:100%;height:auto;overflow:visible}
.kfv-over{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.kfv-svg text,.kfv-over text{font-family:inherit;font-size:13px;fill:var(--text)}
.kfv-svg .b{font-weight:700}
.kfv-svg .sub{font-size:11px;fill:var(--muted)}
.kfv-svg .lbl{font-size:10.5px;font-weight:800;fill:var(--muted);letter-spacing:.06em}
.kfv-svg .note{font-size:11.5px;font-weight:700;fill:var(--accent)}
.kfv-svg .warn{font-size:12px;font-weight:700;fill:var(--amber)}
.kfv-svg .bad{font-size:12px;font-weight:700;fill:var(--red)}
.kfv-svg .good{font-size:12px;font-weight:700;fill:var(--green)}
.kfv-svg [data-t]{cursor:pointer}
.kfv-svg [data-t]:hover>rect:not(.kfv-hit):not(.kfv-sq),.kfv-svg [data-t]:hover>circle{stroke:var(--accent)}
.kfv-hit{fill:transparent;stroke:none}
.kfv-shape{fill:var(--bg2);stroke:var(--border2);stroke-width:1.5;filter:drop-shadow(0 1px 2px rgba(0,0,0,.10))}
.kfv-prod>rect{fill:var(--bg2);stroke:var(--accent);stroke-width:1.8;filter:drop-shadow(0 1px 3px rgba(0,0,0,.12))}
.kfv-topic>rect{fill:var(--bg3);stroke:var(--border2);stroke-width:1.2}
.kfv-slot{fill:none;stroke:var(--border2);stroke-dasharray:3 3}
.kfv-svg .kfv-ofs{font-size:10px;fill:var(--hint)}
.kfv-cell rect{stroke-width:1.5}
.kfv-svg .kfv-cell text{font-size:11px;font-weight:700}
.k-N rect,.k-N circle{fill:var(--teal-bg);stroke:var(--teal)} .kfv-svg .k-N text{fill:var(--teal)}
.k-A rect,.k-A circle{fill:var(--blue-bg);stroke:var(--blue)} .kfv-svg .k-A text{fill:var(--blue)}
.k-B rect,.k-B circle{fill:var(--green-bg);stroke:var(--green)} .kfv-svg .k-B text{fill:var(--green)}
.k-C rect,.k-C circle{fill:var(--purple-bg);stroke:var(--purple)} .kfv-svg .k-C text{fill:var(--purple)}
.k-X rect,.k-X circle{fill:var(--red-bg);stroke:var(--red)} .kfv-svg .k-X text{fill:var(--red)}
.kfv-cell.read{opacity:.35}
.kfv-cell.wait rect{stroke-dasharray:4 3}
.kfv-cell.lost rect{fill:none;stroke:var(--red);stroke-dasharray:4 3}
.kfv-tok circle{stroke:var(--bg2);stroke-width:2;filter:drop-shadow(0 2px 3px rgba(0,0,0,.28))}
.kfv-over .kfv-tok text{font-size:10.5px;font-weight:800;fill:var(--bg2)}
.kfv-tok.k-N circle{fill:var(--teal)} .kfv-tok.k-A circle{fill:var(--blue)} .kfv-tok.k-B circle{fill:var(--green)}
.kfv-tok.k-C circle{fill:var(--purple)} .kfv-tok.k-X circle{fill:var(--red)} .kfv-tok.k-ok circle{fill:var(--green)}
.kfv-cons>circle{fill:var(--bg2);stroke:var(--text);stroke-width:2;filter:drop-shadow(0 1px 3px rgba(0,0,0,.12))}
.kfv-cons.g-a>circle{stroke:var(--teal)} .kfv-cons.g-b>circle{stroke:var(--amber)}
.kfv-cons.down>circle{stroke:var(--red);stroke-dasharray:4 3}
.kfv-cons.idle>circle{stroke-dasharray:4 3;opacity:.7}
.kfv-cons.dead{opacity:.4}
.kfv-grp>rect{stroke-width:1.6;stroke-dasharray:7 5}
.kfv-grp.g-a>rect{fill:var(--teal-bg);stroke:var(--teal)} .kfv-grp.g-b>rect{fill:var(--amber-bg);stroke:var(--amber)}
.kfv-svg .t-a{fill:var(--teal)} .kfv-svg .t-b{fill:var(--amber)}
.kfv-mark line{stroke-width:2}
.kfv-mark.g-a line{stroke:var(--teal)} .kfv-mark.g-a path{fill:var(--teal)} .kfv-svg .kfv-mark.g-a text{fill:var(--teal)}
.kfv-mark.g-b line{stroke:var(--amber)} .kfv-mark.g-b path{fill:var(--amber)} .kfv-svg .kfv-mark.g-b text{fill:var(--amber)}
.kfv-mark.g-c line{stroke:var(--accent)} .kfv-mark.g-c path{fill:var(--accent)} .kfv-svg .kfv-mark.g-c text{fill:var(--accent)}
.kfv-svg .kfv-mark text{font-size:10.5px;font-weight:800}
.kfv-ar{fill:none;stroke:var(--hint);stroke-width:1.6}
.kfv-ar.c-a{stroke:var(--teal)} .kfv-ar.c-b{stroke:var(--amber)} .kfv-ar.c-r{stroke:var(--red)} .kfv-ar.c-k{stroke:var(--accent)} .kfv-ar.c-g{stroke:var(--green)}
.kfv-ar.dash{stroke-dasharray:5 4}
.kfv-mk-n{fill:var(--hint)} .kfv-mk-a{fill:var(--teal)} .kfv-mk-b{fill:var(--amber)} .kfv-mk-r{fill:var(--red)} .kfv-mk-k{fill:var(--accent)} .kfv-mk-g{fill:var(--green)}
.kfv-brk>rect.body{fill:var(--bg2);stroke:var(--border2);stroke-width:1.5;filter:drop-shadow(0 1px 3px rgba(0,0,0,.10))}
.kfv-brk .hd{fill:var(--bg4)}
.kfv-dot{fill:var(--green)} .kfv-dot.off{fill:var(--red)}
.kfv-dead{opacity:.42}
.kfv-pill>rect:not(.kfv-sq){stroke-width:1.6}
.kfv-pill.lead>rect:not(.kfv-sq){fill:var(--amber-bg);stroke:var(--amber)}
.kfv-pill.fol>rect:not(.kfv-sq){fill:var(--bg2);stroke:var(--border2);stroke-dasharray:4 3}
.kfv-pill.fol{opacity:.75}
.kfv-sq{fill:var(--amber);stroke:none} .kfv-pill.fol .kfv-sq{fill:var(--hint)}
.kfv-hw line{stroke:var(--accent);stroke-width:2.2;stroke-dasharray:6 4}
.kfv-hw rect{fill:var(--accent)}
.kfv-svg .kfv-hw text{fill:var(--bg2);font-size:10.5px;font-weight:800}
.kfv-comm{fill:var(--green-bg)}
.kfv-db>rect{fill:var(--bg2);stroke:var(--border2);stroke-width:1.5}
.kfv-row rect{stroke-width:1.2}
.kfv-row.ok rect{fill:var(--green-bg);stroke:var(--green-lt)} .kfv-svg .kfv-row.ok text{fill:var(--green)}
.kfv-row.dup rect{fill:var(--amber-bg);stroke:var(--amber-lt)} .kfv-svg .kfv-row.dup text{fill:var(--amber)}
.kfv-row.miss rect{fill:var(--red-bg);stroke:var(--red-lt)} .kfv-svg .kfv-row.miss text{fill:var(--red)}
.kfv-svg .kfv-row text{font-size:11.5px;font-weight:700}
.kfv-chip rect{fill:var(--bg2);stroke:var(--border2)} .kfv-svg .kfv-chip text{font-size:11px;font-weight:700}
.kfv-on :is(rect,circle,line):not(.kfv-hit):not(.kfv-slot):not(.hd):not(.kfv-sq){stroke:var(--accent)!important;stroke-width:3!important}
.kfv-on{animation:kfv-loop 1.4s ease-in-out infinite}
.kfv-sus :is(rect,circle,line,path):not(.kfv-hit):not(.kfv-slot):not(.hd):not(.kfv-sq){stroke:var(--red)!important;stroke-width:3!important}
.kfv-sus{animation:kfv-redloop 1.4s ease-in-out infinite}
.kfv-pop{transform-box:fill-box;transform-origin:center;animation:kfv-pop .45s cubic-bezier(.3,1.5,.5,1)}
@keyframes kfv-pop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
.kfv-glow{animation:kfv-glow 1.2s ease-out}
@keyframes kfv-glow{0%,100%{filter:none}25%{filter:drop-shadow(0 0 7px var(--amber))}}
.kfv-shim{animation:kfv-shim .4s ease-in-out 4 alternate}
@keyframes kfv-shim{to{opacity:.3}}
@keyframes kfv-loop{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 6px var(--accent))}}
@keyframes kfv-redloop{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 6px var(--red))}}
.kfv-shake{transform-box:fill-box;animation:kfv-shake .35s 2}
@keyframes kfv-shake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.kfv-bub{position:absolute;z-index:6;max-width:250px;padding:.5rem 1.8rem .55rem .75rem;border-radius:9px;background:var(--text);color:var(--bg2);font-size:12.5px;line-height:1.45;box-shadow:0 6px 18px rgba(0,0,0,.22);animation:kfv-in .2s ease-out}
.kfv-bub b{color:inherit}
.kfv-bub::after{content:"";position:absolute;left:var(--ax,50%);bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:var(--text)}
.kfv-bub.below::after{bottom:auto;top:-6px;border:6px solid transparent;border-top:0;border-bottom-color:var(--text)}
.kfv-bx{position:absolute;right:3px;top:1px;background:none;border:0;color:inherit;font-size:17px;line-height:1;cursor:pointer;min-width:26px;min-height:26px;opacity:.75;font-family:inherit}
@keyframes kfv-in{from{opacity:0;transform:translateY(4px)}}
.kfv-pred{margin:.7rem 0 0;padding:.65rem .8rem;border-radius:var(--radius);border:1.5px dashed var(--accent);background:var(--accent-bg);animation:kfv-in .25s}
.kfv-pq{font-size:14px;line-height:1.5;margin-bottom:.5rem;color:var(--text)}
.kfv-po{display:flex;flex-wrap:wrap;gap:8px}
.kfv .viz-btn.kfv-opt{background:var(--bg2);color:var(--text);border-color:var(--border2);font-weight:600;text-align:left}
.kfv .viz-btn.kfv-opt:hover{border-color:var(--accent);background:var(--bg2);color:var(--accent)}
.kfv-opt::before{content:"○ ";color:var(--accent)}
.kfv-ban{margin:.7rem 0 0;padding:.6rem .85rem;border-radius:var(--radius);border:1.5px solid;font-size:13.5px;line-height:1.5;color:var(--text);animation:kfv-in .25s}
.kfv-ban.ok{background:var(--green-bg);border-color:var(--green-lt)}
.kfv-ban.warn{background:var(--amber-bg);border-color:var(--amber-lt)}
.kfv-ban.bad{background:var(--red-bg);border-color:var(--red-lt)}
.kfv-ban .you{display:block;font-size:12.5px;color:var(--muted);margin-top:3px;font-weight:600}
.kfv-score{position:absolute;right:8px;top:6px;z-index:3;font-size:11.5px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--bg3);color:var(--muted);border:1px solid var(--border2)}
.kfv-hint{display:none;font-size:11px;color:var(--hint);text-align:center;margin-top:4px}
.kfv-under:empty{display:none}
.kfv-under{margin-top:.6rem}
.kfv-acts{display:inline-flex;flex-wrap:wrap;gap:6px}
.kfv-acts.busy{opacity:.55;pointer-events:none}
.kfv-cmp{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kfv-cp{border:1.5px solid var(--border2);border-radius:10px;padding:.5rem .7rem;background:var(--bg2)}
.kfv-cp.win{border-color:var(--green-lt)}
.kfv-cp.lose{border-color:var(--red-lt)}
.kfv-cp h5{margin:0;font-size:13px;color:var(--text)}
.kfv-cp p{margin:0 0 .4rem;font-size:12px;color:var(--muted)}
.kfv-mini{display:flex;gap:5px;align-items:center;flex-wrap:wrap;min-height:28px}
.kfv-mc{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:26px;padding:0 4px;border-radius:6px;font-size:11px;font-weight:700;border:1.5px solid var(--teal);background:var(--teal-bg);color:var(--teal)}
.kfv-mc.gone{border-style:dashed;border-color:var(--border2);background:none;color:var(--hint);text-decoration:line-through}
.kfv-mc.k-A{border-color:var(--blue);background:var(--blue-bg);color:var(--blue)}
.kfv-mc.k-B{border-color:var(--green);background:var(--green-bg);color:var(--green)}
.kfv-mc.k-C{border-color:var(--purple);background:var(--purple-bg);color:var(--purple)}
.kfv-mk{font-size:11px;font-weight:800;color:var(--accent)}
.kfv-res{font-weight:700;font-size:13px}
.kfv-res.ok{color:var(--green)} .kfv-res.bad{color:var(--red)}
.kfv-tbl{width:100%;border-collapse:collapse;font-size:12.5px;background:var(--bg2);border:1px solid var(--border);border-radius:8px}
.kfv-tbl th,.kfv-tbl td{padding:5px 8px;border-bottom:1px solid var(--border);text-align:left}
.kfv-tbl th{font-size:11px;color:var(--muted)}
.kfv-tbl .z{color:var(--green);font-weight:700} .kfv-tbl .n{color:var(--amber);font-weight:700}
@media(max-width:640px){.kfv-hint{display:block}}
@media(max-width:520px){.kfv-cmp{grid-template-columns:1fr}}
@media (prefers-reduced-motion: reduce){.kfv-pop,.kfv-glow,.kfv-shim,.kfv-on,.kfv-sus,.kfv-bub,.kfv-ban,.kfv-pred,.kfv-shake{animation:none}}
`
function kfCss(){
  if (typeof document === 'undefined' || !document.getElementById || document.getElementById('kfv-css')) return
  const s = document.createElement('style'); s.id = 'kfv-css'; s.textContent = CSS
  ;(document.head || document.body).appendChild(s)
}

// i18n: kfI18n('kf1_', { key: [en, vi] }) keeps EN/VI key sets identical by construction.
function kfI18n(prefix, obj){
  const en = {}, vi = {}
  Object.keys(obj).forEach(k => { en[prefix + k] = obj[k][0]; vi[prefix + k] = obj[k][1] })
  vzI18n(en, vi)
}

// ═════════════════════════════════════════════════════════════
// Shared drawing helpers (SVG strings)
// ═════════════════════════════════════════════════════════════
const cx0 = (x, lw) => x + (lw == null ? 34 : lw)
const cellC = (x, y, i, lw) => [cx0(x, lw) + i * PITCH + CW / 2, y + CH / 2]
const tx = (x, y, s, cls, anchor, extra) => `<text x="${x}" y="${y}"${cls ? ` class="${cls}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${extra || ''}>${s}</text>`

function defs(uid){
  return `<defs>${['n', 'a', 'b', 'r', 'k', 'g'].map(c => `<marker id="${uid}-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="kfv-mk-${c}"/></marker>`).join('')}</defs>`
}
function arrow(uid, x1, y1, x2, y2, c, dash){
  c = c || 'n'
  return `<line class="kfv-ar c-${c}${dash ? ' dash' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#${uid}-${c})"/>`
}
function curve(uid, d, c, dash, extra){
  c = c || 'n'
  return `<path class="kfv-ar c-${c}${dash ? ' dash' : ''}" d="${d}" marker-end="url(#${uid}-${c})"${extra || ''}/>`
}
function prod(x, y, w, h, name, sub, extra){
  const cx = x + w / 2, cy = y + h / 2
  return `<g class="kfv-prod" data-t="producer"${extra || ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>${tx(cx, cy + (sub ? -1 : 5), name, 'b', 'middle')}${sub ? tx(cx, cy + 14, sub, 'sub', 'middle') : ''}</g>`
}
function cons(cx, cy, r, name, o){
  o = o || {}
  return `<g class="kfv-cons${o.cls ? ' ' + o.cls : ''}" data-t="${o.t || 'consumer'}"${o.id ? ` data-id="${o.id}"` : ''}><circle cx="${cx}" cy="${cy}" r="${r}"/>${tx(cx, cy + 4.5, name, 'b', 'middle', o.small ? ' style="font-size:11.5px"' : '')}${o.sub ? tx(cx, cy + r + 15, o.sub, o.subCls || 'sub', 'middle') : ''}</g>`
}
function topic(x, y, w, h, label, t){
  return `<g class="kfv-topic" data-t="${t || 'topic'}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>${tx(x + 12, y + 18, label, 'lbl')}</g>`
}
function group(x, y, w, h, label, g, o){
  o = o || {}
  return `<g class="kfv-grp g-${g}${o.cls ? ' ' + o.cls : ''}" data-t="group"${o.id ? ` data-id="${o.id}"` : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${tx(x + 12, y + 18, label, 'lbl t-' + g)}</g>`
}
function broker(x, y, w, h, name, dead, o){
  o = o || {}
  return `<g class="kfv-brk${dead ? ' kfv-dead' : ''}" data-t="broker"${o.id ? ` data-id="${o.id}"` : ''}${o.st ? ` data-st="${o.st}"` : ''}><rect class="body" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><path class="hd" d="M${x + 1},${y + 25} V${y + 10} a9,9 0 0 1 9,-9 H${x + w - 10} a9,9 0 0 1 9,9 V${y + 25} z"/>${tx(x + 12, y + 17, name, 'b', '', ' style="font-size:12px"')}<circle class="kfv-dot${dead ? ' off' : ''}" cx="${x + w - 14}" cy="${y + 13}" r="4.5"/></g>`
}
// One partition lane: label, offset cells (empty slots dashed), offsets under, bookmarks as flags.
function lane(x, y, o){
  const lw = o.lw == null ? 34 : o.lw, n = o.n, cells = o.cells || []
  let s = `<g class="kfv-lane${o.cls ? ' ' + o.cls : ''}"${o.t ? ` data-t="${o.t}"` : ''}${o.id ? ` data-id="${o.id}"` : ''}>`
  s += `<rect class="kfv-hit" x="${x - 4}" y="${y - 6}" width="${lw + n * PITCH + 4}" height="${CH + 12}" rx="8"/>`
  if (o.label) s += tx(x, y + CH / 2 + (o.sub ? 0 : 5), o.label, 'b')
  if (o.sub) s += tx(x, y + CH / 2 + 13, o.sub, 'sub')
  for (let i = 0; i < n; i++) {
    const c = cells[i], X = cx0(x, lw) + i * PITCH
    if (c) {
      s += `<g class="kfv-cell k-${c.k}${c.cls ? ' ' + c.cls : ''}${c.pop ? ' kfv-pop' : ''}"><rect x="${X}" y="${y}" width="${CW}" height="${CH}" rx="6"/>${tx(X + CW / 2, y + CH / 2 + 4, c.txt, '', 'middle')}</g>`
      c.pop = false
    } else s += `<rect class="kfv-slot" x="${X + 1}" y="${y + 1}" width="${CW - 2}" height="${CH - 2}" rx="6"/>`
    if (o.ofs !== false && (o.ofsN == null || i < o.ofsN)) s += tx(X + CW / 2, y + CH + 12, i, 'kfv-ofs', 'middle')
  }
  for (const m of (o.marks || [])) {
    const X = cx0(x, lw) + m.at * PITCH - 3
    const cls = `kfv-mark g-${m.g}${m.glow ? ' kfv-glow' : ''}`
    if (m.side === 'bot') s += `<g class="${cls}" data-t="${m.t || 'bookmark'}"><line x1="${X}" y1="${y - 2}" x2="${X}" y2="${y + CH + 14}"/><path d="M${X},${y + CH + 5} l11,5 l-11,5 z"/>${m.txt ? tx(X + 14, y + CH + 14, m.txt) : ''}</g>`
    else s += `<g class="${cls}" data-t="${m.t || 'bookmark'}"><line x1="${X}" y1="${y - 15}" x2="${X}" y2="${y + CH + 2}"/><path d="M${X},${y - 16} l11,5 l-11,5 z"/>${m.txt ? tx(X + 14, y - 7, m.txt) : ''}</g>`
  }
  return s + '</g>'
}
const mc = (txt, cls) => `<span class="kfv-mc${cls ? ' ' + cls : ''}">${txt}</span>`
const assign3 = n => n <= 0 ? [-1, -1, -1] : n === 1 ? [0, 0, 0] : n === 2 ? [0, 0, 1] : [0, 1, 2]

// ═════════════════════════════════════════════════════════════
// Lesson engine: shell, phases, buttons, tokens, bubbles, predictions, autoplay
// ═════════════════════════════════════════════════════════════
function kfUI(el, o){
  kfCss()
  const uid = 'kfv' + (++UID)
  el.innerHTML = `<div class="kfv">${vzShell(o.title, `<div class="kfv-score" hidden></div><div class="kfv-wrap"><div class="kfv-box" style="min-width:${o.minW || 520}px"><div class="kfv-main"></div><svg class="kfv-over" viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true"></svg><div class="kfv-bub" hidden role="status"></div></div></div><div class="kfv-hint">${t('kfv_swipe')}</div><div class="kfv-under"></div>`, o.goal)}</div>`
  const q = s => el.querySelector(s)
  const stage = q('.vz-stage')
  if (stage && stage.insertAdjacentHTML) stage.insertAdjacentHTML('afterend',
    `<div class="kfv-ban" hidden aria-live="polite"></div><div class="kfv-pred" hidden></div><div class="vz-controls"><span class="kfv-acts"></span><button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>`)
  const reduced = vzReducedMotion()
  const quick = () => reduced || !!el.__vzSilent
  const U = {
    uid, el, q, gen: 0, busy: false, score: [0, 0], _next: '', ph: null, PH: {},
    draw(inner){ const m = q('.kfv-main'); if (m) m.innerHTML = `<svg class="kfv-svg" viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${vzEsc(o.title)}">${defs(uid)}${inner}</svg>` },
    under(html){ const u = q('.kfv-under'); if (u) u.innerHTML = html || '' },
    steps(i){ vzSteps(el, o.steps.map(k => t(k)), i) },
    next(html){ U._next = html; if (el.__vzAuto && el.__vzAuto.running()) return; vzNext(el, html) },
    cap(html){ vzCaption(el, html) },
    acts(list){
      const a = q('.kfv-acts'); if (!a) return
      a.innerHTML = list.map(([k, label, f]) => `<button class="viz-btn${(f || '').includes('x') ? ' bad' : ''}" data-k="${k}"${(f || '').includes('d') ? ' disabled' : ''}>${label}</button>`).join('')
      const p = list.find(x => (x[2] || '').includes('p'))
      vzPrimary(el, p ? a.querySelector(`[data-k="${p[0]}"]`) : null)
    },
    // Phase table entry: { s: stepIdx, a: [[key, label, flags 'p'rimary 'x'bad 'd'isabled]], n?: NEXT html }
    go(id){
      U.ph = id
      const p = U.PH[id]
      U.steps(p.s)
      const a = (typeof p.a === 'function' ? p.a() : p.a) || []
      U.acts(a)
      const pr = a.find(x => (x[2] || '').includes('p'))
      U.next(p.n ? (typeof p.n === 'function' ? p.n() : p.n) : !pr ? t('kfv_done') : t((pr[2] || '').includes('x') ? 'kfv_click_brk' : 'kfv_click', { b: pr[1] }))
    },
    banner(kind, html, you){
      const b = q('.kfv-ban'); if (!b) return
      if (!kind) { b.setAttribute('hidden', ''); b.innerHTML = ''; return }
      b.className = 'kfv-ban ' + kind
      b.innerHTML = `${{ ok: '✅', warn: '⚠️', bad: '❌' }[kind]} ${html}${you ? `<span class="you">${you}</span>` : ''}`
      b.removeAttribute('hidden')
    },
    glow(sel){ el.querySelectorAll('.kfv-main ' + sel).forEach(n => { n.classList.remove('kfv-glow'); n.classList.add('kfv-glow') }) },
    hideBub(){ const b = q('.kfv-bub'); if (b) b.setAttribute('hidden', '') },
    bubble(term, node){
      const box = q('.kfv-box'), b = q('.kfv-bub')
      if (!box || !b || !box.getBoundingClientRect) return
      node = node || box.querySelector(`.kfv-main [data-t="${term}"]`)
      if (!node || !node.getBoundingClientRect) return
      b.innerHTML = `<button class="kfv-bx" aria-label="${vzEsc(t('kfv_close'))}">×</button>${t('kfv_t_' + term)}`
      b.removeAttribute('hidden')
      const st = q('.vz-stage')
      let br = box.getBoundingClientRect(), nr = node.getBoundingClientRect()
      if (st && st.scrollWidth > st.clientWidth + 2) {   // narrow screen: bring the anchor into view
        const sr = st.getBoundingClientRect()
        st.scrollLeft += (nr.left + nr.width / 2) - (sr.left + sr.width / 2)
        br = box.getBoundingClientRect(); nr = node.getBoundingClientRect()
      }
      const sr2 = st ? st.getBoundingClientRect() : br
      const lo = Math.max(0, sr2.left - br.left) + 4, hi = Math.min(br.width, sr2.right - br.left) - 4
      const bw = b.offsetWidth, bh = b.offsetHeight
      const mid = nr.left - br.left + nr.width / 2
      let x = Math.max(lo, Math.min(mid - bw / 2, hi - bw))
      let y = nr.top - br.top - bh - 9, below = false
      if (y < 2) { y = nr.bottom - br.top + 9; below = true }
      b.style.left = x + 'px'; b.style.top = y + 'px'
      b.classList.toggle('below', below)
      b.style.setProperty('--ax', Math.max(12, Math.min(bw - 12, mid - x)) + 'px')
    },
    wait(ms){ const g = U.gen; return new Promise(res => setTimeout(() => { if (g === U.gen) res() }, quick() ? 20 : ms)) },
    // A message token travels along pts (SVG user units) in the overlay; redraws never interrupt it.
    fly(pts, k, txt, ms){
      const g = U.gen
      ms = Math.max(ms || 700, 700)
      return new Promise(res => {
        const done = () => { if (g === U.gen) res() }
        const svg = q('.kfv-over')
        if (quick() || !svg || !svg.appendChild || !document.createElementNS) { setTimeout(done, 20); return }
        const tok = document.createElementNS(NS, 'g')
        tok.setAttribute('class', 'kfv-tok k-' + k)
        tok.innerHTML = `<circle r="13"/><text y="4" text-anchor="middle">${txt}</text>`
        const L = [0]
        for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
        const tot = L[L.length - 1] || 1
        tok.style.transform = `translate(${pts[0][0]}px,${pts[0][1]}px)`
        svg.appendChild(tok)
        if (tok.animate) tok.animate(pts.map((p, i) => ({ transform: `translate(${p[0]}px,${p[1]}px)`, offset: pts.length > 1 ? L[i] / tot : 0 })), { duration: ms, easing: 'ease-in-out', fill: 'forwards' })
        setTimeout(() => { tok.remove(); done() }, ms)
      })
    },
    showScore(){
      const s = q('.kfv-score'); if (!s) return
      if (!U.score[1]) { s.setAttribute('hidden', ''); return }
      s.textContent = t('kfv_score', { ok: U.score[0], n: U.score[1] }); s.removeAttribute('hidden')
    },
    // Predict-before-click: resolves with true/false once the learner picks.
    ask(question, opts, correct){
      return new Promise(res => {
        const p = q('.kfv-pred'), a = q('.kfv-acts')
        if (!p) { res(true); return }
        if (a) a.setAttribute('hidden', '')
        vzPrimary(el, null)
        p.innerHTML = `<div class="kfv-pq">🤔 <b>${t('kfv_predict')}</b> ${question}</div><div class="kfv-po">${opts.map((x, i) => `<button class="viz-btn kfv-opt" data-p="${i}">${x}</button>`).join('')}</div>`
        p.removeAttribute('hidden')
        U.next(t('kfv_pick'))
        U._pick = i => {
          U._pick = null
          p.setAttribute('hidden', ''); if (a) a.removeAttribute('hidden')
          const ok = i === correct
          U.score[1]++; if (ok) U.score[0]++
          U.showScore()
          U._you = ok ? t('kfv_right') : t('kfv_wrong', { a: opts[correct] })
          U.next(t('kfv_watch'))
          res(ok)
        }
      })
    },
    verdict(kind, html){ U.banner(kind, html, U._you); U._you = '' },
    // Returns a Promise (resolved when the action is finished) or false when refused.
    fire(k, fromDemo){
      if (U.busy || !o.on) return false
      if (!fromDemo && U.ctl) U.ctl.notify(k)
      U.busy = true
      U.hideBub(); U.banner('')
      const a = q('.kfv-acts'); if (a) a.classList.add('busy')
      const g = U.gen
      return Promise.resolve().then(() => o.on(k)).catch(e => { console.error(e) }).then(() => {
        if (g !== U.gen) return
        U.busy = false
        const a2 = q('.kfv-acts'); if (a2) a2.classList.remove('busy')
      })
    },
    reset(){
      U.gen++; U.busy = false; U._pick = null; U._you = ''
      const a = q('.kfv-acts'); if (a) { a.classList.remove('busy'); a.removeAttribute('hidden') }
      const p = q('.kfv-pred'); if (p) p.setAttribute('hidden', '')
      const ov = q('.kfv-over'); if (ov) ov.innerHTML = ''
      U.banner(''); U.hideBub(); U.under('')
      U.score = [0, 0]; U.showScore()
      if (o.reset) o.reset()
    },
    // Guided demo of the happy path: list of action keys (manual Back/Next, opt-in Play; see vzAutoplay).
    auto(list){
      U.ctl = vzAutoplay(el, list.map(k => ({ key: k, run: () => U.fire(k, true) })), {
        sync: true, reset: () => U.reset(),
        extraText: () => { const b = q('.kfv-bub'); return b && !b.hasAttribute('hidden') ? b.textContent : '' },
        onStop: () => { vzNext(el, U._next) },
      })
    },
  }
  el.addEventListener('click', ev => {
    const tg = ev.target
    if (!tg || !tg.closest) return
    const b = tg.closest('button')
    if (b) {
      if (b.classList.contains('kfv-bx')) { U.hideBub(); return }
      if (b.getAttribute('data-vz') === 'reset') { U.reset(); return }
      const p = b.getAttribute('data-p')
      if (p !== null && U._pick) { U._pick(+p); return }
      const k = b.getAttribute('data-k')
      if (k && !b.disabled) U.fire(k)
      return
    }
    const tn = tg.closest('[data-t]')
    if (tn && tn.closest('.kfv-main')) { U.bubble(tn.getAttribute('data-t'), tn); return }
    if (!tg.closest('.kfv-bub')) U.hideBub()
  })
  return U
}

// ═════════════════════════════════════════════════════════════
// Shared strings: engine + tap-for-definition bubbles (≤ 12 words each)
// ═════════════════════════════════════════════════════════════
kfI18n('kfv_', {
  click: ['click <b>{b}</b>.', 'bấm <b>{b}</b>.'],
  click_brk: ['click <b>{b}</b>, then predict the result.', 'bấm <b>{b}</b>, rồi đoán kết quả.'],
  done: ['Done. Tap any part for its meaning, or press <b>↺ Reset</b>.', 'Xong. Chạm vào từng phần để xem nghĩa, hoặc bấm <b>↺ Đặt lại</b>.'],
  pick: ['pick what you think will happen.', 'chọn điều bạn nghĩ sẽ xảy ra.'],
  watch: ['watch the diagram.', 'xem sơ đồ.'],
  predict: ['What will happen?', 'Điều gì sẽ xảy ra?'],
  right: ['🎯 You predicted it.', '🎯 Bạn đoán đúng.'],
  wrong: ['Not quite: the answer was “{a}”.', 'Chưa đúng: đáp án là “{a}”.'],
  score: ['🎯 {ok}/{n} predicted', '🎯 đoán đúng {ok}/{n}'],
  swipe: ['↔ Swipe to see the whole diagram', '↔ Vuốt ngang để xem cả sơ đồ'],
  close: ['Close', 'Đóng'],
  t_producer: ['<b>Producer</b> — the app that sends messages into Kafka.', '<b>Producer</b> — app gửi message vào Kafka.'],
  t_consumer: ['<b>Consumer</b> — the app that reads messages and does the work.', '<b>Consumer</b> — app đọc message và làm việc thật.'],
  t_log: ['<b>Log</b> — messages appended in order and kept. Reading deletes nothing.', '<b>Log</b> — message ghi nối tiếp theo thứ tự và được giữ lại. Đọc không xóa gì.'],
  t_offset: ['<b>Offset</b> — a message’s line number inside its partition.', '<b>Offset</b> — số thứ tự dòng của message trong partition.'],
  t_bookmark: ['<b>Committed offset</b> — a reader’s bookmark: the next offset it will read.', '<b>Committed offset</b> — bookmark của người đọc: offset sẽ đọc tiếp.'],
  t_topic: ['<b>Topic</b> — a named stream, like <i>payments</i>, split into partitions.', '<b>Topic</b> — một luồng có tên, như <i>payments</i>, chia thành các partition.'],
  t_partition: ['<b>Partition</b> — one ordered lane of a topic. One reader per group.', '<b>Partition</b> — một làn có thứ tự của topic. Mỗi group một người đọc.'],
  t_key: ['<b>Key</b> — e.g. account id. Same key, same partition.', '<b>Key</b> — ví dụ account id. Cùng key thì cùng partition.'],
  t_partitioner: ['<b>Partitioner</b> — picks the lane: hash(key) % number of partitions.', '<b>Partitioner</b> — chọn làn: hash(key) % số partition.'],
  t_group: ['<b>Consumer group</b> — apps sharing work. Each lane goes to one member.', '<b>Consumer group</b> — nhóm app chia việc. Mỗi làn giao cho một thành viên.'],
  t_rebalance: ['<b>Rebalance</b> — lanes are reassigned when a member joins or leaves.', '<b>Rebalance</b> — chia lại làn khi có thành viên vào hoặc rời group.'],
  t_lag: ['<b>Lag</b> — written but not yet read: end offset minus committed.', '<b>Lag</b> — đã ghi nhưng chưa đọc: end offset trừ committed.'],
  t_broker: ['<b>Broker</b> — one Kafka server. A cluster has several.', '<b>Broker</b> — một server Kafka. Cluster có nhiều broker.'],
  t_leader: ['<b>Leader</b> — the replica that takes all writes and reads.', '<b>Leader</b> — bản sao nhận mọi lệnh ghi và đọc.'],
  t_follower: ['<b>Follower</b> — copies the leader. Takes over if the leader dies.', '<b>Follower</b> — chép theo leader. Thay leader khi leader chết.'],
  t_hw: ['<b>High watermark</b> — the offset every in-sync copy has. Readers stop here.', '<b>High watermark</b> — offset mà mọi bản sao in-sync đều có. Người đọc dừng ở đây.'],
  t_acks: ['<b>acks</b> — when the producer hears “saved”: 1 = leader only, all = every ISR copy.', '<b>acks</b> — lúc producer nhận “đã lưu”: 1 = chỉ leader, all = mọi bản ISR.'],
  t_commit: ['<b>Commit</b> — save the bookmark after the work is done.', '<b>Commit</b> — lưu bookmark sau khi làm xong việc.'],
  t_db: ['<b>Side effect</b> — the real work, e.g. charging a card in the database.', '<b>Side effect</b> — việc thật, ví dụ trừ tiền thẻ trong database.'],
  t_poison: ['<b>Poison message</b> — fails every time it is processed.', '<b>Poison message</b> — message lần nào xử lý cũng lỗi.'],
  t_dlt: ['<b>Dead-letter topic</b> — a parking lot for messages that keep failing.', '<b>Dead-letter topic</b> — bãi đỗ cho message cứ xử lý là lỗi.'],
})

// ═════════════════════════════════════════════════════════════
// 1. VIZ["kafka-log"] — why a log: direct call dies, the log keeps messages, bookmark, replay
// ═════════════════════════════════════════════════════════════
kfI18n('kf1_', {
  title: ['Kafka 1 · Why a log', 'Kafka 1 · Vì sao cần log'],
  goal: ['See why a log survives an outage that kills a direct call.', 'Xem vì sao log sống sót sự cố làm chết lời gọi trực tiếp.'],
  s0: ['Call directly', 'Gọi trực tiếp'], s1: ['Billing goes down', 'Billing chết'], s2: ['Add a log', 'Thêm log'], s3: ['Billing returns', 'Billing quay lại'], s4: ['Replay from 0', 'Replay từ 0'],
  b_send: ['Send payment', 'Gửi payment'], b_kill: ['Billing goes down', 'Cho billing chết'], b_log: ['Put a log between', 'Đặt log ở giữa'],
  b_m1: ['Send one payment', 'Gửi một payment'], b_off: ['Number it', 'Đánh số nó'], b_m23: ['Send 2 more', 'Gửi thêm 2'],
  b_up: ['Bring billing back', 'Bật lại billing'], b_bm: ['Give billing a bookmark', 'Cho billing một bookmark'], b_read: ['Billing reads', 'Billing đọc'],
  b_brk: ['💥 Break it: fee bug, replay', '💥 Phá: lỗi phí, cần replay'],
  pay: ['Payments', 'Payments'], producer: ['producer', 'producer'], billing: ['Billing', 'Billing'],
  down: ['✕ DOWN', '✕ CHẾT'], ndone: ['✓ {n} done', '✓ xong {n}'], nfail: ['✕ {n} failed', '✕ lỗi {n}'],
  direct: ['direct call', 'gọi trực tiếp'], logl: ['LOG · TOPIC payments', 'LOG · TOPIC payments'], bm: ['billing', 'billing'],
  c_start: ['Payments calls billing directly for every payment.', 'Payments gọi thẳng billing cho mỗi payment.'],
  c_call: ['A <b>direct call</b>: payments waits until billing answers. Both must be up.', '<b>Gọi trực tiếp</b>: payments chờ billing trả lời. Cả hai phải sống.'],
  c_kill: ['Billing crashed at 2am. Payments still has customers to charge.', 'Billing chết lúc 2 giờ sáng. Payments vẫn còn khách cần trừ tiền.'],
  c_fail: ['Billing is down, so the call <b>fails</b>. The payment must retry, or it is lost.', 'Billing chết nên lời gọi <b>thất bại</b>. Payment phải retry, không thì mất.'],
  c_log: ['A <b>log</b> now sits between them. Payments appends; nobody waits for billing.', 'Giờ có <b>log</b> ở giữa. Payments ghi nối vào; không ai chờ billing.'],
  c_m1: ['A payment arrives and is <b>appended to the end</b> of the log. Billing is still down, so it just waits there.', 'Một payment đến và được <b>ghi nối vào cuối</b> log. Billing vẫn chết nên nó chỉ nằm chờ ở đó.'],
  c_off: ['Each message in the log gets a position number, its <b>offset</b>. The first one is offset 0.', 'Mỗi message trong log có một số vị trí, gọi là <b>offset</b>. Message đầu tiên là offset 0.'],
  c_m23: ['Two more arrive and take the next numbers: 1 and 2. An offset <b>never changes</b> and is never reused.', 'Hai message nữa đến và lấy số kế tiếp: 1 và 2. Offset <b>không bao giờ đổi</b> và không dùng lại.'],
  c_up: ['Billing is back. Nothing was lost: all 3 payments are still in the log.', 'Billing quay lại. Không mất gì: cả 3 payment vẫn nằm trong log.'],
  c_bm: ['Billing keeps a <b>bookmark</b>: the offset it will read next. It starts at 0.', 'Billing giữ một <b>bookmark</b>: offset sẽ đọc tiếp. Ban đầu là 0.'],
  c_read: ['Billing caught up. Messages <b>stay in the log</b>; only the bookmark moved.', 'Billing đã đọc kịp. Message <b>vẫn nằm trong log</b>; chỉ bookmark di chuyển.'],
  q: ['A fee bug: billing must re-read all 3 payments.', 'Lỗi tính phí: billing phải đọc lại cả 3 payment.'],
  o0: ['Replay works: the log kept them', 'Replay được: log vẫn giữ'], o1: ['They are gone: read means deleted', 'Mất rồi: đọc là xóa'],
  v: ['<b>Replay</b> = move the bookmark back to 0. A queue had already deleted them.', '<b>Replay</b> = kéo bookmark về 0. Queue thì đã xóa chúng rồi.'],
  cq: ['Queue', 'Queue'], cqs: ['message deleted after read', 'message bị xóa sau khi đọc'], cl: ['Log', 'Log'], cls: ['message stays, bookmark moves', 'message ở lại, bookmark di chuyển'],
  empty: ['nothing left to replay', 'không còn gì để replay'],
})
VIZ['kafka-log'] = function(el){
  const W = 640, H = 200
  const AMT = ['€10', '€25', '€7']
  let S
  const U = kfUI(el, { title: t('kf1_title'), goal: t('kf1_goal'), w: W, h: H, minW: 500,
    steps: ['kf1_s0', 'kf1_s1', 'kf1_s2', 'kf1_s3', 'kf1_s4'], on: act, reset: init })
  U.PH = {
    call: { s: 0, a: [['send', t('kf1_b_send'), 'p']] },
    down: { s: 1, a: [['kill', t('kf1_b_kill'), 'p']] },
    down2: { s: 1, a: [['send2', t('kf1_b_send'), 'p']] },
    addlog: { s: 2, a: [['log', t('kf1_b_log'), 'p']] },
    m1: { s: 2, a: [['m1', t('kf1_b_m1'), 'p']] },
    off: { s: 2, a: [['off', t('kf1_b_off'), 'p']] },
    m23: { s: 2, a: [['m23', t('kf1_b_m23'), 'p']] },
    up: { s: 3, a: [['up', t('kf1_b_up'), 'p']] },
    bm: { s: 3, a: [['bm', t('kf1_b_bm'), 'p']] },
    read: { s: 3, a: [['read', t('kf1_b_read'), 'p']] },
    brk: { s: 4, a: [['brk', t('kf1_b_brk'), 'px']] },
    done: { s: 5, a: [] },
  }
  const LX = 166, LY = 84
  function draw(){
    let s = ''
    s += prod(16, 70, 96, 60, t('kf1_pay'), t('kf1_producer'))
    if (S.fail) s += tx(64, 150, t('kf1_nfail', { n: S.fail }), 'bad', 'middle')
    if (!S.log) {
      s += arrow(U.uid, 112, 100, 552, 100, S.up ? 'n' : 'r', !S.up)
      s += tx(332, 92, t('kf1_direct'), 'sub', 'middle')
    } else {
      s += arrow(U.uid, 112, 100, 148, 100)
      s += arrow(U.uid, 500, 100, 552, 100, S.up ? 'n' : 'r', !S.up)
      s += `<g class="${S.logPop ? 'kfv-pop' : ''}">` + topic(150, 40, 350, 106, t('kf1_logl'), 'log')
      const cells = S.cells.map((c, i) => c ? { k: 'N', txt: AMT[i], pop: c.pop } : null)
      S.cells.forEach(c => { if (c) c.pop = false })
      s += lane(LX, LY, { n: 8, cells, label: '', lw: 34, t: 'offset', ofsN: S.ofs ? S.n : 0, marks: S.up && S.bmShow ? [{ at: S.bm, g: 'c', txt: t('kf1_bm'), glow: S.bmGlow }] : [] }) + '</g>'
      S.logPop = false; S.bmGlow = false
    }
    s += cons(588, 100, 32, t('kf1_billing'), { cls: S.up ? '' : 'down', sub: S.up ? (S.done ? t('kf1_ndone', { n: S.done }) : '') : t('kf1_down'), subCls: S.up ? 'good' : 'bad', id: 'bill' })
    U.draw(s)
    if (S.cmp) {
      const q = AMT.map((a, i) => mc(a, i < S.done ? 'gone' : '')).join('')
      const l = AMT.map(a => mc(a)).join('')
      U.under(`<div class="kfv-cmp"><div class="kfv-cp${S.replayed ? ' lose' : ''}"><h5>${t('kf1_cq')}</h5><p>${t('kf1_cqs')}</p><div class="kfv-mini">${q}${S.replayed ? ` <span class="kfv-res bad">✕ ${t('kf1_empty')}</span>` : ''}</div></div><div class="kfv-cp${S.replayed ? ' win' : ''}"><h5>${t('kf1_cl')}</h5><p>${t('kf1_cls')}</p><div class="kfv-mini">${l} <span class="kfv-mk">⚑ ${t('kf1_bm')} @${S.bm}</span></div></div></div>`)
    }
  }
  function init(){
    S = { log: false, ofs: false, up: true, cells: Array(8).fill(null), n: 0, bm: 0, bmShow: false, done: 0, fail: 0, cmp: false, replayed: false }
    draw(); U.go('call'); U.cap(t('kf1_c_start'))
  }
  const P = [112, 100], B = [556, 100]
  const toCell = i => [P, [150, 100], cellC(LX, LY, i)]
  const fromCell = i => [cellC(LX, LY, i), [500, 100], B]
  async function readAll(){
    for (let i = S.bm; i < S.n; i++) {
      await U.fly(fromCell(i), 'N', AMT[i], 520)
      S.bm = i + 1; S.done = Math.max(S.done, i + 1); S.bmGlow = true; draw()
      await U.wait(700)
    }
  }
  async function act(k){
    if (k === 'send') {
      await U.fly([P, B], 'N', '€', 700)
      S.done++; draw(); U.glow('[data-id="bill"]'); U.cap(t('kf1_c_call')); U.go('down')
    } else if (k === 'kill') {
      S.up = false; draw(); U.glow('[data-id="bill"]'); U.cap(t('kf1_c_kill')); U.go('down2')
    } else if (k === 'send2') {
      await U.fly([P, [540, 100]], 'N', '€', 650)
      await U.fly([[540, 100], [540, 100]], 'X', '✕', 350)
      S.fail++; S.done = 0; draw(); U.cap(t('kf1_c_fail')); U.go('addlog')
    } else if (k === 'log') {
      S.log = true; S.logPop = true; draw(); U.cap(t('kf1_c_log')); U.go('m1')
      U.bubble('log')
    } else if (k === 'm1') {
      await U.fly(toCell(0), 'N', AMT[0], 900)
      S.cells[0] = { pop: true }; S.n = 1; draw(); U.cap(t('kf1_c_m1')); U.go('off')
    } else if (k === 'off') {
      S.ofs = true; draw(); U.glow('.kfv-ofs'); U.cap(t('kf1_c_off')); U.go('m23')
      U.bubble('offset', el.querySelector('.kfv-main .kfv-ofs'))
    } else if (k === 'm23') {
      for (let i = 1; i < 3; i++) {
        await U.fly(toCell(i), 'N', AMT[i], 800)
        S.cells[i] = { pop: true }; S.n = i + 1; draw()
        await U.wait(600)
      }
      U.glow('.kfv-ofs'); U.cap(t('kf1_c_m23')); U.go('up')
    } else if (k === 'up') {
      S.up = true; draw(); U.glow('[data-id="bill"]'); U.cap(t('kf1_c_up')); U.go('bm')
    } else if (k === 'bm') {
      S.bmShow = true; S.bmGlow = true; draw(); U.cap(t('kf1_c_bm')); U.go('read')
      U.bubble('bookmark')
    } else if (k === 'read') {
      S.cmp = true; draw()
      await readAll()
      U.cap(t('kf1_c_read')); U.go('brk')
    } else if (k === 'brk') {
      const ok = await U.ask(t('kf1_q'), [t('kf1_o0'), t('kf1_o1')], 0)
      S.bm = 0; S.bmGlow = true; S.replayed = true; draw()
      await U.wait(450)
      await readAll()
      U.verdict('ok', t('kf1_v')); U.cap(t('kf1_v')); U.go('done')
      void ok
    }
  }
  init()
  U.auto(['send', 'kill', 'send2', 'log', 'm1', 'off', 'm23', 'up', 'bm', 'read'])
}

// ═════════════════════════════════════════════════════════════
// 2. VIZ["kafka-partitions"] — one lane is a bottleneck; 3 lanes in parallel; order only per lane
// ═════════════════════════════════════════════════════════════
kfI18n('kf2_', {
  title: ['Kafka 2 · Partitions', 'Kafka 2 · Partition'],
  goal: ['See how splitting a topic into lanes lets readers work in parallel.', 'Xem chia topic thành nhiều làn giúp người đọc làm song song ra sao.'],
  s0: ['Send a burst', 'Gửi một loạt'], s1: ['Split into 3', 'Chia làm 3'], s2: ['Send again', 'Gửi lại'], s3: ['Read the order', 'Xem thứ tự đọc'], s4: ['Add a reader', 'Thêm người đọc'],
  b_send: ['Send 6 messages', 'Gửi 6 message'], b_split: ['Split into 3 partitions', 'Chia thành 3 partition'], b_read: ['Read all', 'Đọc hết'],
  b_brk: ['💥 Break it: a 4th consumer', '💥 Phá: consumer thứ 4'],
  app: ['Orders', 'Orders'], producer: ['producer', 'producer'], topic: ['TOPIC · orders', 'TOPIC · orders'],
  order: ['READ ORDER', 'THỨ TỰ ĐỌC'], waiting: ['⏳ {n} waiting for 1 reader', '⏳ {n} message chờ 1 người đọc'], idle: ['idle', 'rảnh'],
  c_start: ['One topic with one lane, read by one consumer.', 'Một topic chỉ có một làn, một consumer đọc.'],
  c_queue: ['6 messages arrive and line up in the one lane. One reader (C1) will take them one at a time.', '6 message đến và xếp hàng trong một làn. Một người đọc (C1) sẽ lấy từng cái một.'],
  b_slow: ['Reader C1 reads', 'Reader C1 đọc'],
  c_burst: ['One lane, one reader: the rest wait in line. That lane is the <b>bottleneck</b>.', 'Một làn, một người đọc: số còn lại xếp hàng chờ. Làn đó là <b>nút thắt</b>.'],
  c_split: ['The topic now has 3 <b>partitions</b>: 3 lanes, each with its own reader.', 'Topic giờ có 3 <b>partition</b>: 3 làn, mỗi làn một người đọc.'],
  c_send: ['Messages spread across the lanes. 3 readers can now work <b>in parallel</b>.', 'Message rải đều ra các làn. 3 người đọc giờ làm <b>song song</b>.'],
  c_read: ['Order holds inside a lane (m1 before m4), not across lanes: <b>no global order</b>.', 'Thứ tự đúng trong một làn (m1 trước m4), không đúng giữa các làn: <b>không có thứ tự toàn cục</b>.'],
  q: ['A 4th consumer joins this group. 3 lanes.', 'Consumer thứ 4 vào group này. Có 3 làn.'],
  o0: ['Reads get faster', 'Đọc nhanh hơn'], o1: ['It sits idle', 'Nó ngồi không'],
  v: ['A lane has one reader per group, so <b>partitions cap parallelism</b>: 3 lanes, 3 busy readers.', 'Mỗi làn chỉ một người đọc trong group, nên <b>số partition giới hạn song song</b>: 3 làn, 3 người bận.'],
})
VIZ['kafka-partitions'] = function(el){
  const W = 640, H = 250
  let S
  const U = kfUI(el, { title: t('kf2_title'), goal: t('kf2_goal'), w: W, h: H, minW: 500,
    steps: ['kf2_s0', 'kf2_s1', 'kf2_s2', 'kf2_s3', 'kf2_s4'], on: act, reset: init })
  U.PH = {
    burst: { s: 0, a: [['burst', t('kf2_b_send'), 'p']] },
    slow: { s: 0, a: [['slow', t('kf2_b_slow'), 'p']] },
    split: { s: 1, a: [['split', t('kf2_b_split'), 'p']] },
    send3: { s: 2, a: [['send3', t('kf2_b_send'), 'p']] },
    read3: { s: 3, a: [['read3', t('kf2_b_read'), 'p']] },
    brk: { s: 4, a: [['brk', t('kf2_b_brk'), 'px']] },
    done: { s: 5, a: [] },
  }
  const LX = 162
  const laneY = i => S.parts === 1 ? 110 : [62, 110, 158][i]
  const consY = i => laneY(i) + CH / 2
  function draw(){
    let s = prod(16, 95, 96, 60, t('kf2_app'), t('kf2_producer'))
    s += arrow(U.uid, 112, 125, 146, 125)
    s += topic(148, 28, 272, 190, t('kf2_topic'))
    for (let i = 0; i < S.parts; i++) {
      s += lane(LX, laneY(i), { n: 6, label: 'P' + i, cells: S.lanes[i], t: 'partition', cls: S.splitPop ? 'kfv-pop' : '' })
      s += arrow(U.uid, 420, consY(i), 470, consY(i))
      s += cons(490, consY(i), 19, 'C' + (i + 1), { small: true })
    }
    S.splitPop = false
    if (S.parts === 1 && S.waiting) s += tx(LX, 168, t('kf2_waiting', { n: S.waiting }), 'warn')
    if (S.idle) s += `<g class="kfv-pop">${cons(490, 222, 19, 'C4', { small: true, cls: 'idle' })}${tx(516, 226, t('kf2_idle'), 'warn')}</g>`
    s += tx(548, 44, t('kf2_order'), 'lbl')
    S.out.forEach((m, j) => {
      s += `<g class="kfv-cell k-N${m.pop ? ' kfv-pop' : ''}"><rect x="548" y="${54 + j * 26}" width="78" height="21" rx="6"/>${tx(587, 54 + j * 26 + 15, `${j + 1}. ${m.txt} · P${m.p}`, '', 'middle', ' style="font-size:11px"')}</g>`
    })
    S.out.forEach(m => { m.pop = false })
    U.draw(s)
  }
  function init(){
    S = { parts: 1, lanes: [[], [], []], out: [], waiting: 0, idle: false }
    draw(); U.go('burst'); U.cap(t('kf2_c_start'))
  }
  const P = [112, 125]
  const toCell = (p, i) => [P, [148, 125], [LX - 4, consY(p)], cellC(LX, laneY(p), i)]
  const toCons = (p, i) => [cellC(LX, laneY(p), i), [420, consY(p)], [478, consY(p)]]
  async function act(k){
    if (k === 'burst') {
      const fl = []
      for (let i = 0; i < 6; i++) {
        fl.push(U.fly(toCell(0, i), 'N', 'm' + (i + 1), 650).then(() => { S.lanes[0][i] = { k: 'N', txt: 'm' + (i + 1), pop: true }; draw() }))
        await U.wait(160)
      }
      await Promise.all(fl)
      U.cap(t('kf2_c_queue')); U.go('slow')
    } else if (k === 'slow') {
      await U.fly(toCons(0, 0), 'N', 'm1', 800)
      S.lanes[0][0].cls = 'read'; S.out.push({ txt: 'm1', p: 0, pop: true }); S.waiting = 5; draw()
      U.cap(t('kf2_c_burst')); U.go('split')
    } else if (k === 'split') {
      S.parts = 3; S.lanes = [[], [], []]; S.out = []; S.waiting = 0; S.splitPop = true; draw()
      U.cap(t('kf2_c_split')); U.go('send3'); U.bubble('partition')
    } else if (k === 'send3') {
      const fl = []
      for (let i = 0; i < 6; i++) {
        const p = i % 3, j = Math.floor(i / 3)
        fl.push(U.fly(toCell(p, j), 'N', 'm' + (i + 1), 650).then(() => { S.lanes[p][j] = { k: 'N', txt: 'm' + (i + 1), pop: true }; draw() }))
        await U.wait(170)
      }
      await Promise.all(fl)
      U.cap(t('kf2_c_send')); U.go('read3')
    } else if (k === 'read3') {
      const ev = [[1, 0], [0, 0], [2, 0], [1, 1], [0, 1], [2, 1]]
      const fl = []
      for (const [p, j] of ev) {
        const c = S.lanes[p][j]
        fl.push(U.fly(toCons(p, j), 'N', c.txt, 480).then(() => { c.cls = 'read'; S.out.push({ txt: c.txt, p, pop: true }); draw() }))
        await U.wait(260)
      }
      await Promise.all(fl)
      U.cap(t('kf2_c_read')); U.go('brk')
    } else if (k === 'brk') {
      await U.ask(t('kf2_q'), [t('kf2_o0'), t('kf2_o1')], 1)
      S.idle = true; draw()
      await U.wait(500)
      U.verdict('ok', t('kf2_v')); U.cap(t('kf2_v')); U.go('done')
    }
  }
  init()
  U.auto(['burst', 'slow', 'split', 'send3', 'read3'])
}

// ═════════════════════════════════════════════════════════════
// 3. VIZ["kafka-keys"] — hash(key) % 3 picks the lane; same key same lane; no key → out of order
// ═════════════════════════════════════════════════════════════
kfI18n('kf3_', {
  title: ['Kafka 3 · Keys', 'Kafka 3 · Key'],
  goal: ['See how a key keeps one account’s events in order.', 'Xem key giữ các event của một account đúng thứ tự ra sao.'],
  s0: ['Send with a key', 'Gửi kèm key'], s1: ['Send more', 'Gửi thêm'], s2: ['Read in order', 'Đọc đúng thứ tự'], s3: ['Drop the key', 'Bỏ key'],
  b_one: ['Send A1 (key = A)', 'Gửi A1 (key = A)'], b_more: ['Send 5 more', 'Gửi thêm 5'], b_read: ['Read the lanes', 'Đọc các làn'],
  b_brk: ['💥 Break it: send without a key', '💥 Phá: gửi không có key'],
  pay: ['Payments', 'Payments'], producer: ['producer', 'producer'], topic: ['TOPIC · payments', 'TOPIC · payments'],
  part: ['partitioner', 'partitioner'], formula: ['hash(key) % 3', 'hash(key) % 3'], nokey: ['no key → P{p}', 'không key → P{p}'],
  acct: ['account {k}', 'account {k}'], reads: ['Account {k} is read as:', 'Account {k} được đọc theo thứ tự:'],
  c_start: ['Each event carries a key: the account id. Colour = account.', 'Mỗi event mang một key: account id. Màu = account.'],
  c_one: ['The <b>key</b> (account A) is hashed: hash(A) % 3 = 1. So A1 must go to lane P1.', '<b>Key</b> (account A) được hash: hash(A) % 3 = 1. Nên A1 phải vào làn P1.'],
  c_route: ['A1 is appended to lane P1, the lane its key chose.', 'A1 được ghi nối vào làn P1, làn mà key đã chọn.'],
  b_route: ['Send it to its lane', 'Gửi nó vào làn của nó'],
  c_more: ['Same key → same partition, every time. All of A’s events queue in P1, in order.', 'Cùng key → cùng partition, lần nào cũng vậy. Mọi event của A xếp trong P1, đúng thứ tự.'],
  c_read: ['One reader per lane reads A1, A2, A3 in sending order: <b>per-key order</b> holds.', 'Mỗi làn một người đọc, đọc A1, A2, A3 đúng thứ tự gửi: <b>thứ tự theo key</b> được giữ.'],
  q: ['Same 3 events for account A, now with no key.', 'Vẫn 3 event của account A, giờ không có key.'],
  o0: ['Still read in order', 'Vẫn đọc đúng thứ tự'], o1: ['They can be read out of order', 'Có thể bị đọc sai thứ tự'],
  v: ['No key → A’s events land in different lanes and are read <b>out of order</b>.', 'Không key → event của A vào các làn khác nhau và bị đọc <b>sai thứ tự</b>.'],
})
VIZ['kafka-keys'] = function(el){
  const W = 680, H = 250
  const LANE = { A: 1, B: 0, C: 2 }
  let S
  const U = kfUI(el, { title: t('kf3_title'), goal: t('kf3_goal'), w: W, h: H, minW: 520,
    steps: ['kf3_s0', 'kf3_s1', 'kf3_s2', 'kf3_s3'], on: act, reset: init })
  U.PH = {
    one: { s: 0, a: [['one', t('kf3_b_one'), 'p']] },
    route: { s: 0, a: [['route', t('kf3_b_route'), 'p']] },
    more: { s: 1, a: [['more', t('kf3_b_more'), 'p']] },
    read: { s: 2, a: [['read', t('kf3_b_read'), 'p']] },
    brk: { s: 3, a: [['brk', t('kf3_b_brk'), 'px']] },
    done: { s: 4, a: [] },
  }
  const LX = 294, LYS = [62, 110, 158]
  const cy = p => LYS[p] + CH / 2
  function draw(){
    let s = prod(16, 95, 96, 60, t('kf3_pay'), t('kf3_producer'))
    ;['A', 'B', 'C'].forEach((k, i) => { s += `<g class="kfv-cell k-${k}"><circle cx="26" cy="${184 + i * 20}" r="6"/></g>` + tx(38, 188 + i * 20, t('kf3_acct', { k }), 'sub') })
    s += arrow(U.uid, 112, 125, 134, 125)
    s += `<g class="kfv-shape-g${S.prGlow ? ' kfv-glow' : ''}" data-t="partitioner"><rect class="kfv-shape" x="136" y="92" width="118" height="66" rx="10"/>${tx(195, 111, t('kf3_part'), 'b', 'middle', ' style="font-size:12px"')}${tx(195, 129, t('kf3_formula'), 'sub', 'middle')}${S.pr ? tx(195, 148, S.pr, 'note', 'middle') : ''}</g>`
    S.prGlow = false
    LYS.forEach((y, p) => { s += curve(U.uid, `M254,125 C268,125 266,${cy(p)} 280,${cy(p)}`) })
    s += topic(280, 28, 272, 190, t('kf3_topic'))
    for (let p = 0; p < 3; p++) {
      s += lane(LX, LYS[p], { n: 6, label: 'P' + p, cells: S.lanes[p], t: 'partition' })
      s += arrow(U.uid, 552, cy(p), 584, cy(p))
      s += cons(605, cy(p), 19, 'C' + (p + 1), { small: true })
    }
    U.draw(s)
    if (S.seen.A) {
      const row = k => S.seen[k] && S.seen[k].length ? `<div class="kfv-mini" style="margin:2px 0"><span style="min-width:170px;font-size:12px;color:var(--muted)">${t('kf3_reads', { k })}</span>${S.seen[k].map((x, i) => (i ? '<span class="kfv-mk">→</span>' : '') + mc(x, 'k-' + k)).join('')} ${S.seen[k].length > 1 ? (S.bad && k === 'A' ? '<span class="kfv-res bad">✕</span>' : '<span class="kfv-res ok">✓</span>') : ''}</div>` : ''
      U.under(row('A') + row('B') + row('C'))
    } else U.under('')
  }
  function init(){
    S = { lanes: [[], [], []], pr: '', seen: {}, bad: false }
    draw(); U.go('one'); U.cap(t('kf3_c_start'))
  }
  const P = [112, 125], PR = [195, 125]
  const fill = p => S.lanes[p].filter(Boolean).length
  async function send(key, txt, lanePick, slow){
    await U.fly([P, PR], key, txt, slow ? 520 : 300)
    const p = lanePick
    S.pr = lanePick === null ? '' : (S.nokey ? t('kf3_nokey', { p }) : `hash(${key}) % 3 = ${p} → P${p}`); S.prGlow = true; draw()
    if (slow) await U.wait(650)
    const j = fill(p)
    await U.fly([PR, [254, 125], [280, cy(p)], cellC(LX, LYS[p], j)], key, txt, slow ? 520 : 380)
    S.lanes[p][j] = { k: key, txt, pop: true }; draw()
  }
  async function readOrder(ev){
    const fl = []
    for (const [p, j] of ev) {
      const c = S.lanes[p][j]
      fl.push(U.fly([cellC(LX, LYS[p], j), [552, cy(p)], [590, cy(p)]], c.k, c.txt, 460).then(() => {
        c.cls = 'read'; (S.seen[c.k] = S.seen[c.k] || []).push(c.txt); if (!S.seen.A) S.seen.A = []; draw()
      }))
      await U.wait(280)
    }
    await Promise.all(fl)
  }
  async function act(k){
    if (k === 'one') {
      await U.fly([P, PR], 'A', 'A1', 800)
      S.pr = 'hash(A) % 3 = 1 → P1'; S.prGlow = true; draw()
      U.cap(t('kf3_c_one')); U.go('route'); U.bubble('key', el.querySelector('.kfv-main .kfv-cell'))
    } else if (k === 'route') {
      await U.fly([PR, [254, 125], [280, cy(1)], cellC(LX, LYS[1], 0)], 'A', 'A1', 900)
      S.lanes[1][0] = { k: 'A', txt: 'A1', pop: true }; draw()
      U.cap(t('kf3_c_route')); U.go('more')
    } else if (k === 'more') {
      for (const [key, txt] of [['B', 'B1'], ['C', 'C1'], ['A', 'A2'], ['B', 'B2'], ['A', 'A3']]) await send(key, txt, LANE[key], false)
      U.cap(t('kf3_c_more')); U.go('read')
    } else if (k === 'read') {
      S.seen = { A: [] }
      await readOrder([[1, 0], [0, 0], [2, 0], [1, 1], [0, 1], [1, 2]])
      U.cap(t('kf3_c_read')); U.go('brk')
    } else if (k === 'brk') {
      await U.ask(t('kf3_q'), [t('kf3_o0'), t('kf3_o1')], 1)
      S.lanes = [[], [], []]; S.seen = {}; S.nokey = true; S.pr = ''; draw()
      await send('A', 'A1', 0, false); await send('A', 'A2', 1, false); await send('A', 'A3', 2, false)
      S.seen = { A: [] }; S.bad = true
      await readOrder([[1, 0], [2, 0], [0, 0]])
      U.verdict('bad', t('kf3_v')); U.cap(t('kf3_v')); U.go('done')
    }
  }
  init()
  U.auto(['one', 'route', 'more', 'read'])
}

// ═════════════════════════════════════════════════════════════
// 4. VIZ["kafka-groups"] — flagship: one topic, two groups reading independently, rebalance, lag
// ═════════════════════════════════════════════════════════════
kfI18n('kf4_', {
  title: ['Kafka 4 · Consumer groups', 'Kafka 4 · Consumer group'],
  goal: ['Watch two groups read the same messages, each at its own pace.', 'Xem hai group đọc cùng một loạt message, mỗi group một tốc độ.'],
  s0: ['Send messages', 'Gửi message'], s1: ['Billing reads', 'Billing đọc'], s2: ['Add analytics', 'Thêm analytics'], s3: ['Scale billing', 'Tăng billing'], s4: ['Check lag', 'Xem lag'],
  b_send: ['Send 6 messages', 'Gửi 6 message'], b_readA: ['Billing reads', 'Billing đọc'], b_addB: ['Add group analytics', 'Thêm group analytics'], b_readB: ['Analytics reads', 'Analytics đọc'],
  b_scale: ['+ consumer in billing', '+ consumer cho billing'], b_scale2: ['+ one more', '+ thêm một'], b_lag: ['Send 6 more', 'Gửi thêm 6'],
  b_brk: ['💥 Break it: kill consumer A2', '💥 Phá: giết consumer A2'], b_add: ['+ consumer', '+ consumer'], b_rm: ['− consumer', '− consumer'],
  pay: ['Payments', 'Payments'], producer: ['producer', 'producer'], topic: ['TOPIC · payments', 'TOPIC · payments'],
  gA: ['GROUP billing', 'GROUP billing'], gB: ['GROUP analytics', 'GROUP analytics'],
  enter: ['① enters here', '① vào ở đây'], stored: ['② stored here, in order', '② lưu ở đây, theo thứ tự'], readh: ['③ read here, by each group', '③ đọc ở đây, bởi từng group'],
  idle: ['idle', 'rảnh'], rebal: ['⏸ rebalancing…', '⏸ đang rebalance…'], none: ['—', '—'],
  th_p: ['Partition', 'Partition'], th_end: ['end', 'end'], th_a: ['billing committed', 'billing committed'], th_b: ['analytics committed', 'analytics committed'], lag: ['lag {n}', 'lag {n}'],
  c_start: ['One topic with 3 partitions. Group billing has one consumer.', 'Một topic 3 partition. Group billing có một consumer.'],
  c_send: ['Messages <b>enter</b> from the producer and are <b>stored</b> in 3 partitions, in order.', 'Message <b>vào</b> từ producer và được <b>lưu</b> trong 3 partition, theo thứ tự.'],
  c_readA: ['Billing’s one consumer reads all 3 lanes. Its bookmarks (<b>committed offsets</b>) reach the end.', 'Consumer duy nhất của billing đọc cả 3 làn. Bookmark (<b>committed offset</b>) tới cuối.'],
  c_addB: ['A second <b>consumer group</b>, analytics. Its own bookmarks start at 0.', 'Một <b>consumer group</b> thứ hai, analytics. Bookmark riêng của nó bắt đầu từ 0.'],
  c_readB: ['Analytics got the <b>same</b> 6 messages. Groups read independently; nothing is deleted.', 'Analytics nhận <b>đúng</b> 6 message đó. Các group đọc độc lập; không gì bị xóa.'],
  c_scale: ['<b>Rebalance</b>: lanes are dealt out again. In a group, each lane has exactly one consumer.', '<b>Rebalance</b>: chia lại làn. Trong một group, mỗi làn đúng một consumer.'],
  c_scale2: ['3 consumers, 3 lanes: one each. Analytics is untouched: still one consumer.', '3 consumer, 3 làn: mỗi người một làn. Analytics không bị ảnh hưởng: vẫn một consumer.'],
  c_more: ['6 more messages arrive. Neither group has read them yet.', '6 message nữa đến. Chưa group nào đọc chúng.'],
  b_more: ['Send 6 more', 'Gửi thêm 6'],
  c_lag: ['<b>Lag</b> = end − committed. Billing caught up; analytics is 6 behind.', '<b>Lag</b> = end − committed. Billing đã kịp; analytics chậm 6 message.'],
  q: ['Consumer A2 owns P1. Kill it: what happens to P1?', 'Consumer A2 giữ P1. Giết nó: P1 ra sao?'],
  o0: ['Its messages are lost', 'Message của nó bị mất'], o1: ['A survivor takes P1 over', 'Người còn lại nhận P1'], o2: ['P1 stops for good', 'P1 dừng luôn'],
  v: ['A <b>rebalance</b> gave P1 to A1. It resumes from P1’s committed offset: nothing lost.', '<b>Rebalance</b> giao P1 cho A1. Nó đọc tiếp từ committed offset của P1: không mất gì.'],
  n_free: ['Done. Now try <b>+ consumer</b> up to 5: extra ones sit idle.', 'Xong. Giờ thử <b>+ consumer</b> tới 5: người dư sẽ ngồi không.'],
  c_idle: ['{n} consumers, 3 lanes: {i} sit <b>idle</b>. Partitions cap a group’s parallelism.', '{n} consumer, 3 làn: {i} người <b>ngồi không</b>. Số partition giới hạn song song của group.'],
  c_rm: ['A consumer left: <b>rebalance</b>. Its lanes moved to the others.', 'Một consumer rời đi: <b>rebalance</b>. Làn của nó chuyển cho người khác.'],
})
VIZ['kafka-groups'] = function(el){
  const W = 760, H = 380
  const LANE = { A: 1, B: 0, C: 2 }
  let S
  const U = kfUI(el, { title: t('kf4_title'), goal: t('kf4_goal'), w: W, h: H, minW: 600,
    steps: ['kf4_s0', 'kf4_s1', 'kf4_s2', 'kf4_s3', 'kf4_s4'], on: act, reset: init })
  U.PH = {
    send: { s: 0, a: [['send', t('kf4_b_send'), 'p']] },
    readA: { s: 1, a: [['readA', t('kf4_b_readA'), 'p']] },
    addB: { s: 2, a: [['addB', t('kf4_b_addB'), 'p']] },
    readB: { s: 2, a: [['readB', t('kf4_b_readB'), 'p']] },
    scale: { s: 3, a: [['scale', t('kf4_b_scale'), 'p']] },
    scale2: { s: 3, a: [['scale2', t('kf4_b_scale2'), 'p']] },
    more: { s: 4, a: [['more', t('kf4_b_lag'), 'p']] },
    lag: { s: 4, a: [['lag', t('kf4_b_readA'), 'p']] },
    brk: { s: 5, a: [['brk', t('kf4_b_brk'), 'px']] },
    free: { s: 5, a: () => [['add', t('kf4_b_add'), alive('A').length >= 5 ? 'd' : 'p'], ['rm', t('kf4_b_rm'), alive('A').length <= 1 ? 'd' : '']], n: () => t('kf4_n_free') },
  }
  const LX = 164, LYS = [110, 180, 250]
  const lcy = p => LYS[p] + CH / 2
  const GY = { A: 115, B: 295 }
  const alive = g => (S.g[g] || []).filter(c => !c.dead)
  const cpos = (g, j) => { const n = S.g[g].length; return [630 + (j - (n - 1) / 2) * 40, GY[g]] }
  const owner = (g, p) => { const al = alive(g), a = assign3(al.length)[p]; return a < 0 ? null : al[a] }
  function draw(){
    let s = ''
    s += tx(64, 140, t('kf4_enter'), 'note', 'middle')
    s += prod(16, 150, 96, 60, t('kf4_pay'), t('kf4_producer'))
    s += arrow(U.uid, 112, 180, 148, 180, 'k')
    s += topic(150, 60, 290, 250, t('kf4_topic'))
    s += tx(295, 330, t('kf4_stored'), 'note', 'middle')
    for (let p = 0; p < 3; p++) {
      const marks = [{ at: S.c.A[p], g: 'a', txt: S.g.B && p === 0 ? 'billing' : '', glow: S.glowA }]
      if (S.g.B) marks.push({ at: S.c.B[p], g: 'b', side: 'bot', txt: p === 2 ? 'analytics' : '', glow: S.glowB })
      s += lane(LX, LYS[p], { n: 6, label: 'P' + p, cells: S.lanes[p], t: 'partition', ofs: false, marks })
    }
    S.glowA = S.glowB = false
    // lane → consumer arrows, coloured by group
    for (const g of ['A', 'B']) {
      if (!S.g[g] || S.shim[g]) continue
      for (let p = 0; p < 3; p++) {
        const c = owner(g, p); if (!c) continue
        const [x, y] = cpos(g, S.g[g].indexOf(c))
        s += curve(U.uid, `M420,${lcy(p)} C470,${lcy(p)} ${x - 60},${y} ${x - 18},${y}`, g.toLowerCase())
      }
    }
    // groups and consumers
    for (const g of ['A', 'B']) {
      if (!S.g[g]) continue
      const gy = g === 'A' ? 30 : 210
      s += `<g class="${S.pop[g] ? 'kfv-pop' : ''}">` + group(520, gy, 220, 150, t('kf4_g' + g), g.toLowerCase(), { cls: S.shim[g] ? 'kfv-shim' : '', id: 'g' + g })
      S.g[g].forEach((c, j) => {
        const [x, y] = cpos(g, j)
        const lanes = S.shim[g] ? [] : [0, 1, 2].filter(p => owner(g, p) === c)
        const idle = !c.dead && !S.shim[g] && !lanes.length
        s += cons(x, y, 17, c.id, { cls: `g-${g.toLowerCase()}${c.dead ? ' dead' : ''}${idle ? ' idle' : ''}${c.pop ? ' kfv-pop' : ''}`, small: true, id: c.id })
        c.pop = false
        s += tx(x, y + 32, c.dead ? '✕' : idle ? t('kf4_idle') : lanes.map(p => 'P' + p).join(' '), c.dead ? 'bad' : idle ? 'warn' : 'sub', 'middle', ' style="font-size:10.5px"')
      })
      if (S.shim[g]) s += tx(630, gy + 112, t('kf4_rebal'), 'warn', 'middle')
      s += '</g>'
      S.pop[g] = false
    }
    s += tx(630, 199, t('kf4_readh'), 'note', 'middle')
    U.draw(s)
    if (S.lagShown) {
      const row = p => { const e = S.lanes[p].length, a = S.c.A[p], b = S.c.B[p]; const lg = (v) => `<span class="${e - v ? 'n' : 'z'}">${t('kf4_lag', { n: e - v })}</span>`; return `<tr><td><b>P${p}</b></td><td>${e}</td><td>${a} · ${lg(a)}</td><td>${b} · ${lg(b)}</td></tr>` }
      U.under(`<table class="kfv-tbl"><tr><th>${t('kf4_th_p')}</th><th>${t('kf4_th_end')}</th><th>${t('kf4_th_a')}</th><th>${t('kf4_th_b')}</th></tr>${row(0)}${row(1)}${row(2)}</table>`)
    }
  }
  function init(){
    S = { lanes: [[], [], []], g: { A: [{ id: 'A1' }], B: null }, c: { A: [0, 0, 0], B: [0, 0, 0] }, shim: {}, pop: {}, lagShown: false, nA: 1 }
    draw(); U.go('send'); U.cap(t('kf4_c_start'))
  }
  const P = [112, 180]
  async function sendBatch(list){
    const fl = []
    for (const [k, txt, forceLane] of list) {
      const p = forceLane != null ? forceLane : LANE[k], j = S.lanes[p].length
      S.lanes[p].push(null)
      fl.push(U.fly([P, [150, 180], [LX - 4, lcy(p)], cellC(LX, LYS[p], j)], k, txt, 600).then(() => { S.lanes[p][j] = { k, txt, pop: true }; draw() }))
      await U.wait(150)
    }
    await Promise.all(fl)
  }
  async function readGroup(g, ms){
    const runs = [0, 1, 2].map(async p => {
      while (S.c[g][p] < S.lanes[p].length) {
        const c = owner(g, p); if (!c) return
        const j = S.c[g][p], cell = S.lanes[p][j]
        const [x, y] = cpos(g, S.g[g].indexOf(c))
        await U.fly([cellC(LX, LYS[p], j), [420, lcy(p)], [x - 16, y]], cell.k, cell.txt, ms || 480)
        S.c[g][p] = j + 1
        if (g === 'A') S.glowA = true; else S.glowB = true
        draw()
      }
    })
    await Promise.all(runs)
  }
  async function rebalance(g, change){
    S.shim[g] = true; draw()
    await U.wait(900)
    if (change) change()
    S.shim[g] = false; draw()
  }
  const addA = () => { S.g.A = S.g.A.filter(c => !c.dead); S.nA++; S.g.A.push({ id: 'A' + S.nA, pop: true }) }
  async function act(k){
    if (k === 'send') {
      await sendBatch([['A', 'A1'], ['B', 'B1'], ['C', 'C1'], ['A', 'A2'], ['B', 'B2'], ['C', 'C2']])
      U.cap(t('kf4_c_send')); U.go('readA'); U.bubble('partition')
    } else if (k === 'readA') {
      await readGroup('A', 420)
      U.cap(t('kf4_c_readA')); U.go('addB'); U.bubble('bookmark')
    } else if (k === 'addB') {
      S.g.B = [{ id: 'B1' }]; S.pop.B = true; draw()
      U.cap(t('kf4_c_addB')); U.go('readB'); U.bubble('group', el.querySelector('.kfv-main [data-id="gB"]'))
    } else if (k === 'readB') {
      await readGroup('B', 420)
      U.cap(t('kf4_c_readB')); U.go('scale')
    } else if (k === 'scale') {
      await rebalance('A', addA)
      U.cap(t('kf4_c_scale')); U.go('scale2'); U.bubble('rebalance', el.querySelector('.kfv-main [data-id="gA"]'))
    } else if (k === 'scale2') {
      await rebalance('A', addA)
      U.cap(t('kf4_c_scale2')); U.go('more')
    } else if (k === 'more') {
      await sendBatch([['A', 'A3'], ['B', 'B3'], ['C', 'C3'], ['A', 'A4'], ['B', 'B4'], ['C', 'C4']])
      U.cap(t('kf4_c_more')); U.go('lag')
    } else if (k === 'lag') {
      await readGroup('A', 700)
      S.lagShown = true; draw()
      U.cap(t('kf4_c_lag')); U.go('brk'); U.bubble('lag', el.querySelector('.kfv-main .kfv-mark.g-b'))
    } else if (k === 'brk') {
      await U.ask(t('kf4_q'), [t('kf4_o0'), t('kf4_o1'), t('kf4_o2')], 1)
      const a2 = S.g.A.find(c => c.id === 'A2'); if (a2) a2.dead = true
      draw()
      await U.wait(500)
      await rebalance('A')
      await sendBatch([['A', 'A5']])
      await readGroup('A', 480)
      S.lagShown = true; draw()
      U.verdict('ok', t('kf4_v')); U.cap(t('kf4_v')); U.go('free')
    } else if (k === 'add') {
      await rebalance('A', addA)
      const n = alive('A').length
      U.cap(n > 3 ? t('kf4_c_idle', { n, i: n - 3 }) : t('kf4_c_scale')); U.go('free')
    } else if (k === 'rm') {
      await rebalance('A', () => { S.g.A = S.g.A.filter(c => !c.dead); S.g.A.pop() })
      U.cap(t('kf4_c_rm')); U.go('free')
    }
  }
  init()
  U.auto(['send', 'readA', 'addB', 'readB', 'scale', 'scale2', 'more', 'lag'])
}

// ═════════════════════════════════════════════════════════════
// 5. VIZ["kafka-brokers"] — 3 brokers, each partition = leader + 2 followers; kill a broker
// ═════════════════════════════════════════════════════════════
kfI18n('kf5_', {
  title: ['Kafka 5 · Brokers & replicas', 'Kafka 5 · Broker & replica'],
  goal: ['See how copies on other brokers keep a partition alive.', 'Xem bản sao trên broker khác giữ partition sống ra sao.'],
  s0: ['Add copies', 'Thêm bản sao'], s1: ['Write to a leader', 'Ghi vào leader'], s2: ['Spread the load', 'Chia tải'], s3: ['Kill a broker', 'Giết một broker'], s4: ['Bring it back', 'Bật lại'],
  b_copies: ['Add 2 copies of each', 'Thêm 2 bản sao mỗi partition'], b_w0: ['Write to P0', 'Ghi vào P0'], b_w12: ['Write to P1 and P2', 'Ghi vào P1 và P2'],
  b_brk: ['💥 Break it: kill Broker 1', '💥 Phá: giết Broker 1'], b_up: ['Restart Broker 1', 'Khởi động lại Broker 1'],
  broker: ['Broker {n}', 'Broker {n}'], lead: ['★ leader', '★ leader'], fol: ['follower', 'follower'], down: ['✕ down', '✕ chết'],
  app: ['App', 'App'], producer: ['producer', 'producer'], writes: ['writes', 'ghi'], repl: ['replication', 'replication'],
  c_start: ['3 brokers (servers). Each holds the leader of one partition.', '3 broker (server). Mỗi broker giữ leader của một partition.'],
  c_copies: ['Each partition now has 3 copies: a <b>leader</b> (solid) and 2 <b>followers</b> (faded) on other brokers.', 'Mỗi partition giờ có 3 bản: một <b>leader</b> (đậm) và 2 <b>follower</b> (mờ) trên broker khác.'],
  c_w0a: ['Producers write only to the <b>leader</b>. So far just one machine holds this message.', 'Producer chỉ ghi vào <b>leader</b>. Hiện mới một máy giữ message này.'],
  c_w0: ['The followers copy it from the leader, so 3 machines now hold the message.', 'Follower chép từ leader, nên giờ 3 máy giữ message.'],
  b_rep: ['Followers copy it', 'Follower chép theo'],
  c_w12: ['Each broker leads one partition, so writes are <b>spread</b> over all three machines.', 'Mỗi broker làm leader một partition, nên lệnh ghi được <b>chia đều</b> cho cả ba máy.'],
  q: ['Broker 1 held P0’s leader. Kill it: what happens to P0?', 'Broker 1 giữ leader của P0. Giết nó: P0 ra sao?'],
  o0: ['P0 is offline until Broker 1 returns', 'P0 ngừng cho tới khi Broker 1 quay lại'], o1: ['A follower becomes P0’s leader', 'Một follower lên làm leader của P0'],
  v: ['An in-sync follower on Broker 2 was promoted: <b>failover</b>. P0 keeps taking writes.', 'Follower in-sync trên Broker 2 được đề bạt: <b>failover</b>. P0 vẫn nhận ghi.'],
  c_up: ['Broker 1 rejoins as a follower and catches up. Leadership stays on Broker 2 for now.', 'Broker 1 quay lại làm follower và chép bù. Leader vẫn ở Broker 2 lúc này.'],
})
VIZ['kafka-brokers'] = function(el){
  const W = 720, H = 300
  let S
  const U = kfUI(el, { title: t('kf5_title'), goal: t('kf5_goal'), w: W, h: H, minW: 580,
    steps: ['kf5_s0', 'kf5_s1', 'kf5_s2', 'kf5_s3', 'kf5_s4'], on: act, reset: init })
  U.PH = {
    copies: { s: 0, a: [['copies', t('kf5_b_copies'), 'p']] },
    w0: { s: 1, a: [['w0', t('kf5_b_w0'), 'p']] },
    rep0: { s: 1, a: [['rep0', t('kf5_b_rep'), 'p']] },
    w12: { s: 2, a: [['w12', t('kf5_b_w12'), 'p']] },
    brk: { s: 3, a: [['brk', t('kf5_b_brk'), 'px']] },
    up: { s: 4, a: [['up', t('kf5_b_up'), 'p']] },
    done: { s: 5, a: [] },
  }
  const BX = [150, 340, 530], BY = 44, BW = 170, BH = 222, RY = [84, 146, 208]
  const pill = (b, p) => [BX[b] + 12, RY[p]]
  const pillC = (b, p) => [BX[b] + 85, RY[p] + 20]
  function draw(){
    let s = prod(16, 125, 92, 60, t('kf5_app'), t('kf5_producer'))
    s += `<line class="kfv-ar dash" x1="108" y1="26" x2="${BX[2] + BW}" y2="26"/>` + tx(116, 20, t('kf5_writes'), 'sub')
    s += `<line class="kfv-ar dash" x1="${BX[0]}" y1="284" x2="${BX[2] + BW}" y2="284"/>` + tx(BX[0], 298, t('kf5_repl'), 'sub')
    s += curve(U.uid, 'M62,125 C62,60 70,26 108,26', 'n', true)
    for (let b = 0; b < 3; b++) {
      const dead = S.dead === b
      s += broker(BX[b], BY, BW, BH, t('kf5_broker', { n: b + 1 }) + (dead ? '  ' + t('kf5_down') : ''), dead, { id: 'b' + b })
      for (let p = 0; p < 3; p++) {
        const isL = S.lead[p] === b
        if (!isL && !S.copies) continue
        const [x, y] = pill(b, p)
        const cls = `kfv-pill ${isL && !dead ? 'lead' : 'fol'}${S.pop[b + '' + p] ? ' kfv-pop' : ''}${S.glow === b + '' + p ? ' kfv-glow' : ''}${dead ? ' kfv-dead' : ''}`
        S.pop[b + '' + p] = false
        let sq = ''
        for (let i = 0; i < Math.min(S.cnt[b][p], 4); i++) sq += `<rect class="kfv-sq" x="${x + 92 + i * 12}" y="${y + 14}" width="9" height="12" rx="2"/>`
        s += `<g class="${cls}" data-t="${isL ? 'leader' : 'follower'}"><rect x="${x}" y="${y}" width="146" height="40" rx="10"/>${tx(x + 12, y + 18, 'P' + p, 'b')}${tx(x + 12, y + 32, isL ? t('kf5_lead') : t('kf5_fol'), 'sub', '', ' style="font-size:10.5px"')}${sq}</g>`
      }
    }
    S.glow = null
    U.draw(s)
  }
  function init(){
    S = { lead: [0, 1, 2], copies: false, dead: -1, cnt: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], pop: {} }
    draw(); U.go('copies'); U.cap(t('kf5_c_start'))
  }
  async function writeLeader(p){
    const L = S.lead[p], [lx, ly] = pillC(L, p)
    await U.fly([[62, 125], [66, 56], [108, 26], [lx, 26], [lx, ly]], 'N', 'P' + p, 900)
    S.cnt[L][p]++; S.glow = L + '' + p; draw()
  }
  async function replicate(p){
    const L = S.lead[p], [lx, ly] = pillC(L, p)
    const fs = [0, 1, 2].filter(b => b !== L && b !== S.dead)
    await Promise.all(fs.map(b => { const [fx, fy] = pillC(b, p); return U.fly([[lx, ly], [lx, 284], [fx, 284], [fx, fy]], 'N', 'P' + p, 800).then(() => { S.cnt[b][p]++; draw() }) }))
  }
  async function write(p){ await writeLeader(p); await replicate(p) }
  async function act(k){
    if (k === 'copies') {
      S.copies = true
      for (let b = 0; b < 3; b++) for (let p = 0; p < 3; p++) if (S.lead[p] !== b) S.pop[b + '' + p] = true
      draw(); U.cap(t('kf5_c_copies')); U.go('w0'); U.bubble('follower', el.querySelector('.kfv-main .kfv-pill.fol'))
    } else if (k === 'w0') {
      await writeLeader(0)
      U.cap(t('kf5_c_w0a')); U.go('rep0'); U.bubble('leader', el.querySelector('.kfv-main .kfv-pill.lead'))
    } else if (k === 'rep0') {
      await replicate(0)
      U.cap(t('kf5_c_w0')); U.go('w12')
    } else if (k === 'w12') {
      await Promise.all([write(1), U.wait(250).then(() => write(2))])
      U.cap(t('kf5_c_w12')); U.go('brk')
    } else if (k === 'brk') {
      await U.ask(t('kf5_q'), [t('kf5_o0'), t('kf5_o1')], 1)
      S.dead = 0; draw()
      await U.wait(800)
      S.lead[0] = 1; S.glow = '10'; draw()
      await U.wait(500)
      await write(0)
      U.verdict('ok', t('kf5_v')); U.cap(t('kf5_v')); U.go('up')
    } else if (k === 'up') {
      S.dead = -1; draw()
      const [sx, sy] = pillC(1, 0), [dx, dy] = pillC(0, 0)
      await U.fly([[sx, sy], [sx, 284], [dx, 284], [dx, dy]], 'N', 'P0', 700)
      S.cnt[0][0] = S.cnt[1][0]; S.glow = '00'; draw()
      U.cap(t('kf5_c_up')); U.go('done')
    }
  }
  init()
  U.auto(['copies', 'w0', 'rep0', 'w12'])
}

// ═════════════════════════════════════════════════════════════
// 6. VIZ["kafka-acks"] — one partition, 3 copies, high watermark; acks=1 vs acks=all under a crash
// ═════════════════════════════════════════════════════════════
kfI18n('kf6_', {
  title: ['Kafka 6 · Acks & high watermark', 'Kafka 6 · Acks & high watermark'],
  goal: ['See when a message is really safe, and when an ack lies.', 'Xem khi nào message thật sự an toàn, và khi nào ack nói dối.'],
  s0: ['Send', 'Gửi'], s1: ['Copy & commit', 'Chép & commit'], s2: ['Read below the line', 'Đọc dưới vạch'], s3: ['acks=1 + crash', 'acks=1 + sập'], s4: ['acks=all + crash', 'acks=all + sập'],
  b_send: ['Send offset 0', 'Gửi offset 0'], b_copy: ['Followers copy it', 'Follower chép'], b_more: ['Send 2 more', 'Gửi thêm 2'],
  b_brk1: ['💥 Break it: acks=1, kill the leader', '💥 Phá: acks=1, giết leader'], b_brk2: ['💥 Same crash with acks=all', '💥 Cùng cú sập với acks=all'],
  app: ['App', 'App'], part: ['PARTITION P0 · 3 COPIES', 'PARTITION P0 · 3 BẢN SAO'], leader: ['Leader', 'Leader'], follower: ['Follower', 'Follower'], dead: ['✕ dead', '✕ chết'],
  broker: ['Broker {n}', 'Broker {n}'], insync: ['in sync', 'in sync'], hw: ['high watermark', 'high watermark'], consumer: ['Reader', 'Reader'],
  reads: ['reads 0–{n}', 'đọc 0–{n}'], readsnone: ['nothing yet', 'chưa đọc'], ack: ['✓ ack', '✓ ack'], acklost: ['✓ acked… but gone', '✓ đã ack… nhưng mất'],
  c_start: ['One partition stored 3 times: a leader and 2 followers on other brokers.', 'Một partition lưu 3 lần: một leader và 2 follower trên broker khác.'],
  c_send: ['The leader wrote offset 0. Followers don’t have it yet, so it is <b>not committed</b>.', 'Leader đã ghi offset 0. Follower chưa có, nên nó <b>chưa commit</b>.'],
  c_copy1: ['The followers copy offset 0 from the leader. Now all 3 copies have it.', 'Các follower chép offset 0 từ leader. Giờ cả 3 bản đều có.'],
  b_hw: ['Move the line, send the ack', 'Dịch vạch, gửi ack'], b_readl: ['Reader reads', 'Reader đọc'],
  c_copy: ['Every <b>in-sync replica</b> has it, so the <b>high watermark</b> moved. Only now the producer gets its ack.', 'Mọi <b>in-sync replica</b> đã có, nên <b>high watermark</b> dịch lên. Giờ producer mới nhận ack.'],
  c_more1: ['Two more messages are written and copied. The line moves right after each.', 'Hai message nữa được ghi và chép. Vạch dịch phải sau mỗi cái.'],
  c_more: ['Readers only see offsets below the line, so never a message that could vanish.', 'Người đọc chỉ thấy offset dưới vạch, nên không bao giờ thấy message có thể biến mất.'],
  q1: ['With acks=1 the leader acks offset 3, then dies before copying.', 'Với acks=1, leader ack offset 3 rồi chết trước khi follower chép.'],
  o_safe: ['The message is safe', 'Message an toàn'], o_lost: ['It is lost, although acked', 'Mất, dù đã ack'],
  v1: ['With <b>acks=1</b> the ack came before any follower had a copy.', 'Với <b>acks=1</b>, ack đến trước khi follower nào có bản sao.'],
  q2: ['Same crash right after the send, but acks=all.', 'Cùng cú sập ngay sau khi gửi, nhưng acks=all.'],
  v2: ['<b>acks=all</b> waits for every in-sync copy before the ack. Cost: one extra round trip.', '<b>acks=all</b> chờ mọi bản in-sync rồi mới ack. Giá: thêm một vòng mạng.'],
  r1: ['acks=1', 'acks=1'], r1s: ['❌ acked, then lost', '❌ đã ack, rồi mất'], r2: ['acks=all', 'acks=all'], r2s: ['✅ safe on 2 brokers', '✅ an toàn trên 2 broker'],
  rs: ['same crash, two settings', 'cùng cú sập, hai cấu hình'],
})
VIZ['kafka-acks'] = function(el){
  const W = 700, H = 290
  let S
  const U = kfUI(el, { title: t('kf6_title'), goal: t('kf6_goal'), w: W, h: H, minW: 560,
    steps: ['kf6_s0', 'kf6_s1', 'kf6_s2', 'kf6_s3', 'kf6_s4'], on: act, reset: init })
  U.PH = {
    send: { s: 0, a: [['send', t('kf6_b_send'), 'p']] },
    copy: { s: 1, a: [['copy', t('kf6_b_copy'), 'p']] },
    hw: { s: 1, a: [['hw', t('kf6_b_hw'), 'p']] },
    more: { s: 2, a: [['more', t('kf6_b_more'), 'p']] },
    readl: { s: 2, a: [['readl', t('kf6_b_readl'), 'p']] },
    brk1: { s: 3, a: [['brk1', t('kf6_b_brk1'), 'px']] },
    brk2: { s: 4, a: [['brk2', t('kf6_b_brk2'), 'px']] },
    done: { s: 5, a: [] },
  }
  const LX = 152, LW = 104, RY = [70, 130, 190]
  const rcy = r => RY[r] + CH / 2
  const hwX = n => cx0(LX, LW) + n * PITCH - 3
  function draw(){
    let s = prod(16, 110, 96, 64, t('kf6_app'), 'producer')
    s += `<g class="kfv-chip" data-t="acks"><rect x="26" y="184" width="76" height="22" rx="11"/>${tx(64, 199, 'acks=' + S.acks, 'b', 'middle')}</g>`
    if (S.ackMsg) s += tx(64, 226, S.ackMsg, S.ackBad ? 'bad' : 'good', 'middle')
    s += arrow(U.uid, 112, 142, 138, 142)
    s += topic(140, 30, 380, 228, t('kf6_part'), 'partition')
    if (S.hw > 0) s += `<rect class="kfv-comm" x="${cx0(LX, LW) - 5}" y="62" width="${hwX(S.hw) - cx0(LX, LW) + 5}" height="170" rx="6"/>`
    for (let r = 0; r < 3; r++) {
      const dead = S.dead[r], isL = S.lead === r
      const cells = S.rows[r].map(c => c ? { k: c.k || 'N', txt: c.txt, pop: c.pop, cls: c.cls } : null)
      S.rows[r].forEach(c => { if (c) c.pop = false })
      const lbl = dead ? t('kf6_dead') : isL ? t('kf6_leader') : t('kf6_follower')
      s += lane(LX, RY[r], { n: 6, lw: LW, cells, label: lbl, sub: t('kf6_broker', { n: r + 1 }) + (!dead && !isL ? ' · ' + t('kf6_insync') : ''), t: isL ? 'leader' : 'follower', cls: dead ? 'kfv-dead' : S.glowRow === r ? 'kfv-glow' : '' })
    }
    S.glowRow = -1
    const hx = hwX(S.hw)
    s += `<g class="kfv-hw${S.hwGlow ? ' kfv-glow' : ''}" data-t="hw"><line x1="${hx}" y1="56" x2="${hx}" y2="236"/><rect x="${hx - 52}" y="236" width="104" height="18" rx="9"/>${tx(hx, 249, t('kf6_hw'), '', 'middle')}</g>`
    S.hwGlow = false
    s += arrow(U.uid, 520, 142, 576, 142)
    s += cons(608, 142, 30, t('kf6_consumer'), { sub: S.read ? t('kf6_reads', { n: S.read - 1 }) : t('kf6_readsnone'), id: 'rd', small: true })
    U.draw(s)
    if (S.r1 || S.r2) {
      U.under(`<div class="kfv-cmp"><div class="kfv-cp lose"><h5>${t('kf6_r1')}</h5><p>${t('kf6_rs')}</p><div class="kfv-res bad">${t('kf6_r1s')}</div></div><div class="kfv-cp${S.r2 ? ' win' : ''}"><h5>${t('kf6_r2')}</h5><p>${t('kf6_rs')}</p><div class="kfv-res ok">${S.r2 ? t('kf6_r2s') : '…'}</div></div></div>`)
    }
  }
  function base(n){
    S.rows = [0, 1, 2].map(() => Array(6).fill(null))
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) S.rows[r][i] = { txt: 'm' + i }
    S.dead = [false, false, false]; S.lead = 0; S.hw = n; S.read = n
  }
  function init(){
    S = { acks: 'all', ackMsg: '', ackBad: false, r1: false, r2: false }
    base(0); draw(); U.go('send'); U.cap(t('kf6_c_start'))
  }
  const P = [112, 142]
  const toLead = i => [P, [140, rcy(S.lead)], cellC(LX, RY[S.lead], i, LW)]
  async function sendTo(i){ await U.fly(toLead(i), 'N', 'm' + i, 600); S.rows[S.lead][i] = { txt: 'm' + i, pop: true }; draw() }
  async function copy(i){
    const src = cellC(LX, RY[S.lead], i, LW)
    await Promise.all([0, 1, 2].filter(r => r !== S.lead && !S.dead[r]).map(r => U.fly([src, cellC(LX, RY[r], i, LW)], 'N', 'm' + i, 550).then(() => { S.rows[r][i] = { txt: 'm' + i, pop: true }; draw() })))
  }
  async function ackBack(bad){
    await U.fly([cellC(LX, RY[S.lead], S.hw > 0 ? S.hw - 1 : 0, LW), [140, rcy(S.lead)], P], 'ok', '✓', 500)
    S.ackMsg = bad ? t('kf6_acklost') : t('kf6_ack'); S.ackBad = !!bad; draw()
  }
  async function readUpTo(n){
    for (let i = S.read; i < n; i++) { await U.fly([cellC(LX, RY[S.lead], i, LW), [520, rcy(S.lead)], [580, 142]], 'N', 'm' + i, 420); S.read = i + 1; draw() }
  }
  async function act(k){
    if (k === 'send') {
      await sendTo(0)
      U.cap(t('kf6_c_send')); U.go('copy')
    } else if (k === 'copy') {
      await copy(0)
      U.cap(t('kf6_c_copy1')); U.go('hw')
    } else if (k === 'hw') {
      S.hw = 1; S.hwGlow = true; draw()
      await U.wait(700)
      await ackBack(false)
      U.cap(t('kf6_c_copy')); U.go('more'); U.bubble('hw')
    } else if (k === 'more') {
      S.ackMsg = ''
      for (const i of [1, 2]) { await sendTo(i); await copy(i); S.hw = i + 1; S.hwGlow = true; draw() }
      U.cap(t('kf6_c_more1')); U.go('readl')
    } else if (k === 'readl') {
      await readUpTo(3)
      U.cap(t('kf6_c_more')); U.go('brk1')
    } else if (k === 'brk1') {
      await U.ask(t('kf6_q1'), [t('kf6_o_safe'), t('kf6_o_lost')], 1)
      S.acks = '1'; S.ackMsg = ''; draw()
      await sendTo(3)
      await U.fly([cellC(LX, RY[0], 3, LW), [140, rcy(0)], P], 'ok', '✓', 450)
      S.ackMsg = t('kf6_ack'); draw()
      S.dead[0] = true; S.rows[0][3].cls = 'lost'; draw()
      await U.wait(700)
      S.lead = 1; S.glowRow = 1; S.rows[1][3] = { k: 'X', txt: '?', cls: 'lost', pop: true }; S.ackMsg = t('kf6_acklost'); S.ackBad = true; S.r1 = true; draw()
      U.verdict('bad', t('kf6_v1')); U.cap(t('kf6_v1')); U.go('brk2')
    } else if (k === 'brk2') {
      await U.ask(t('kf6_q2'), [t('kf6_o_lost'), t('kf6_o_safe')], 1)
      base(3); S.acks = 'all'; S.ackMsg = ''; S.ackBad = false; draw()
      await U.wait(300)
      await sendTo(3); await copy(3)
      S.hw = 4; S.hwGlow = true; draw()
      await ackBack(false)
      S.dead[0] = true; draw()
      await U.wait(700)
      S.lead = 1; S.glowRow = 1; S.r2 = true; draw()
      await readUpTo(4)
      U.verdict('ok', t('kf6_v2')); U.cap(t('kf6_v2')); U.go('done')
    }
  }
  init()
  U.auto(['send', 'copy', 'hw', 'more', 'readl'])
}

// ═════════════════════════════════════════════════════════════
// 7. VIZ["kafka-commit"] — commit after work; crash before commit (dup), auto-commit (lost), poison → DLT
// ═════════════════════════════════════════════════════════════
kfI18n('kf7_', {
  title: ['Kafka 7 · Commits & failures', 'Kafka 7 · Commit & sự cố'],
  goal: ['See where a crash causes duplicates, losses or a stuck partition.', 'Xem cú sập ở đâu gây trùng, mất, hoặc kẹt partition.'],
  s0: ['Process, then commit', 'Xử lý rồi commit'], s1: ['Crash before commit', 'Sập trước commit'], s2: ['Commit too early', 'Commit quá sớm'], s3: ['Poison message', 'Poison message'], s4: ['Park it in a DLT', 'Đưa vào DLT'],
  b_p0: ['Read and process m0', 'Đọc và xử lý m0'], b_commit: ['Commit', 'Commit'], b_b1: ['💥 Crash before commit', '💥 Sập trước khi commit'], b_b2: ['💥 Auto-commit, then crash', '💥 Auto-commit rồi sập'],
  b_poison: ['💥 Send a broken message', '💥 Gửi message hỏng'], b_dlq: ['Park it in the DLT', 'Đưa nó vào DLT'],
  part: ['PARTITION · payments', 'PARTITION · payments'], committed: ['committed', 'committed'], consumer: ['Consumer', 'Consumer'],
  db: ['CHARGES (DB)', 'CHARGES (DB)'], dlt: ['DEAD-LETTER TOPIC · payments.DLT', 'DEAD-LETTER TOPIC · payments.DLT'],
  st_proc: ['processing {m}…', 'đang xử lý {m}…'], st_crash: ['💥 crashed', '💥 sập'], st_restart: ['restart → offset {n}', 'khởi động lại → offset {n}'],
  st_auto: ['auto-commit!', 'auto-commit!'], st_retry: ['✕ retry {i}/3', '✕ retry {i}/3'], st_ok: ['idle', 'rảnh'], blocked: ['⛔ partition blocked behind m3', '⛔ partition kẹt sau m3'],
  r_ok: ['{m} charged ✓', '{m} đã trừ ✓'], r_dup: ['{m} charged ×2', '{m} bị trừ ×2'], r_miss: ['{m} never charged', '{m} chưa bao giờ trừ'],
  c_start: ['A consumer charges a card for each payment message.', 'Một consumer trừ tiền thẻ cho mỗi message payment.'],
  c_p0a: ['The consumer reads m0 and does the work: the card is charged. The bookmark has not moved yet.', 'Consumer đọc m0 và làm việc: thẻ bị trừ tiền. Bookmark chưa di chuyển.'],
  c_p0: ['Process first, then <b>commit</b>: the bookmark now says the next read is offset 1.', 'Xử lý trước, rồi <b>commit</b>: bookmark giờ nói lần đọc tới là offset 1.'],
  q1: ['m1 gets charged, then the consumer crashes before it commits.', 'm1 đã bị trừ tiền, rồi consumer sập trước khi commit.'],
  o_skip: ['m1 is skipped', 'm1 bị bỏ qua'], o_dup: ['m1 is charged twice', 'm1 bị trừ hai lần'], o_fine: ['All fine', 'Không sao'],
  v1: ['A crash before the commit replays m1: <b>at-least-once</b>. Make the charge idempotent.', 'Sập trước commit thì m1 bị đọc lại: <b>at-least-once</b>. Làm việc trừ tiền idempotent.'],
  q2: ['Auto-commit saves the bookmark while m2 is still processing. Then a crash.', 'Auto-commit lưu bookmark khi m2 còn đang xử lý. Rồi sập.'],
  o_twice: ['m2 is charged twice', 'm2 bị trừ hai lần'], o_never: ['m2 is never charged', 'm2 không bao giờ được trừ'],
  v2: ['The commit ran before the work finished: <b>at-most-once</b>. m2 is lost.', 'Commit chạy trước khi xong việc: <b>at-most-once</b>. m2 bị mất.'],
  q3: ['m3 is broken JSON and fails every time. What about m4 and m5?', 'm3 là JSON hỏng, lần nào cũng lỗi. Còn m4 và m5?'],
  o_norm: ['They are processed normally', 'Được xử lý bình thường'], o_wait: ['They wait behind m3', 'Phải chờ sau m3'],
  v3: ['A <b>poison message</b> fails every retry and blocks everything behind it.', '<b>Poison message</b> lỗi mọi lần retry và chặn mọi thứ phía sau.'],
  c_dlq: ['After 3 tries m3 is parked in the <b>dead-letter topic</b>. The lane moves on; fix m3 later.', 'Sau 3 lần thử, m3 được đỗ vào <b>dead-letter topic</b>. Làn chạy tiếp; sửa m3 sau.'],
})
VIZ['kafka-commit'] = function(el){
  const W = 700, H = 290
  let S
  const U = kfUI(el, { title: t('kf7_title'), goal: t('kf7_goal'), w: W, h: H, minW: 560,
    steps: ['kf7_s0', 'kf7_s1', 'kf7_s2', 'kf7_s3', 'kf7_s4'], on: act, reset: init })
  U.PH = {
    p0: { s: 0, a: [['p0', t('kf7_b_p0'), 'p']] },
    commit: { s: 0, a: [['commit', t('kf7_b_commit'), 'p']] },
    b1: { s: 1, a: [['b1', t('kf7_b_b1'), 'px']] },
    b2: { s: 2, a: [['b2', t('kf7_b_b2'), 'px']] },
    poison: { s: 3, a: [['poison', t('kf7_b_poison'), 'px']] },
    dlq: { s: 4, a: [['dlq', t('kf7_b_dlq'), 'p']] },
    done: { s: 5, a: [] },
  }
  const LX = 28, LY = 82, CX = 404, CY = 97
  function draw(){
    let s = topic(16, 38, 300, 98, t('kf7_part'), 'partition')
    const cells = S.cells.map(c => c ? Object.assign({}, c) : null)
    S.cells.forEach(c => { if (c) c.pop = false })
    s += lane(LX, LY, { n: 6, label: 'P0', cells, marks: [{ at: S.bm, g: 'c', txt: t('kf7_committed'), glow: S.bmGlow, t: 'commit' }] })
    S.bmGlow = false
    if (S.blocked) s += tx(LX, 158, t('kf7_blocked'), 'bad')
    s += arrow(U.uid, 316, 97, 370, 97)
    s += cons(CX, CY, 32, t('kf7_consumer'), { cls: S.crashed ? 'down' : '', small: true, id: 'cons', sub: S.st, subCls: S.stCls || 'sub' })
    s += arrow(U.uid, 436, 97, 476, 97)
    s += `<g class="kfv-db" data-t="db"><rect x="478" y="38" width="206" height="160" rx="10"/>${tx(490, 56, t('kf7_db'), 'lbl')}</g>`
    S.rows.forEach((r, i) => {
      s += `<g class="kfv-row ${r.cls}${r.pop ? ' kfv-pop' : ''}"><rect x="490" y="${66 + i * 25}" width="182" height="21" rx="6"/>${tx(500, 66 + i * 25 + 15, r.txt)}</g>`
      r.pop = false
    })
    if (S.dlt) {
      s += `<g class="${S.dltPop ? 'kfv-pop' : ''}">` + topic(16, 186, 300, 84, t('kf7_dlt'), 'dlt') + lane(LX, 222, { n: 3, label: 'P0', cells: S.dcells, ofs: false }) + '</g>'
      S.dltPop = false
    }
    U.draw(s)
  }
  function init(){
    S = { cells: [0, 1, 2].map(i => ({ k: 'N', txt: 'm' + i })), bm: 0, rows: [], st: t('kf7_st_ok'), stCls: '', crashed: false, dlt: false, dcells: [] }
    draw(); U.go('p0'); U.cap(t('kf7_c_start'))
  }
  const C = [CX, CY]
  const read = i => U.fly([cellC(LX, LY, i), [316, 97], [CX - 20, CY]], S.cells[i].k, S.cells[i].txt, 480)
  const charge = m => U.fly([[CX + 20, CY], [478, 97], [560, 97]], 'N', m, 420)
  const status = (st, cls) => { S.st = st; S.stCls = cls || ''; draw() }
  const row = (txt, cls) => { S.rows.push({ txt, cls, pop: true }); draw() }
  async function crashRestart(from){
    S.crashed = true; status(t('kf7_st_crash'), 'bad'); U.glow('[data-id="cons"]')
    await U.wait(700)
    S.crashed = false; status(t('kf7_st_restart', { n: from }), 'warn')
    await U.wait(600)
  }
  async function act(k){
    if (k === 'p0') {
      await read(0); status(t('kf7_st_proc', { m: 'm0' }))
      await U.wait(350); await charge('m0'); row(t('kf7_r_ok', { m: 'm0' }), 'ok')
      await U.wait(250); status(t('kf7_st_ok'))
      U.cap(t('kf7_c_p0a')); U.go('commit')
    } else if (k === 'commit') {
      S.bm = 1; S.bmGlow = true; draw()
      U.cap(t('kf7_c_p0')); U.go('b1'); U.bubble('commit')
    } else if (k === 'b1') {
      await U.ask(t('kf7_q1'), [t('kf7_o_skip'), t('kf7_o_dup'), t('kf7_o_fine')], 1)
      await read(1); status(t('kf7_st_proc', { m: 'm1' }))
      await U.wait(300); await charge('m1'); row(t('kf7_r_ok', { m: 'm1' }), 'ok')
      await crashRestart(1)
      await read(1); status(t('kf7_st_proc', { m: 'm1' }))
      await U.wait(300); await charge('m1')
      S.rows[S.rows.length - 1] = { txt: t('kf7_r_dup', { m: 'm1' }), cls: 'dup', pop: true }
      S.bm = 2; S.bmGlow = true; status(t('kf7_st_ok'))
      U.verdict('warn', t('kf7_v1')); U.cap(t('kf7_v1')); U.go('b2')
    } else if (k === 'b2') {
      await U.ask(t('kf7_q2'), [t('kf7_o_twice'), t('kf7_o_never')], 1)
      await read(2); status(t('kf7_st_proc', { m: 'm2' }))
      await U.wait(400); S.bm = 3; S.bmGlow = true; status(t('kf7_st_auto'), 'warn')
      await U.wait(600)
      await crashRestart(3)
      row(t('kf7_r_miss', { m: 'm2' }), 'miss'); status(t('kf7_st_ok'))
      U.verdict('bad', t('kf7_v2')); U.cap(t('kf7_v2')); U.go('poison')
    } else if (k === 'poison') {
      await U.ask(t('kf7_q3'), [t('kf7_o_norm'), t('kf7_o_wait')], 1)
      S.cells[3] = { k: 'X', txt: 'm3', pop: true }; S.cells[4] = { k: 'N', txt: 'm4', pop: true, cls: 'wait' }; S.cells[5] = { k: 'N', txt: 'm5', pop: true, cls: 'wait' }; draw()
      await U.wait(400)
      for (let i = 1; i <= 3; i++) {
        await read(3); status(t('kf7_st_retry', { i }), 'bad'); U.glow('[data-id="cons"]')
        await U.wait(380)
      }
      S.blocked = true; draw(); U.bubble('poison', el.querySelector('.kfv-main .kfv-cell.k-X'))
      U.verdict('warn', t('kf7_v3')); U.cap(t('kf7_v3')); U.go('dlq')
    } else if (k === 'dlq') {
      S.dlt = true; S.dltPop = true; draw()
      await U.wait(350)
      await U.fly([[CX, CY + 32], [CX, 237], [316, 237], cellC(LX, 222, 0)], 'X', 'm3', 800)
      S.dcells[0] = { k: 'X', txt: 'm3', pop: true }; S.cells[3].cls = 'read'; S.bm = 4; S.bmGlow = true; S.blocked = false
      S.cells[4].cls = ''; S.cells[5].cls = ''; status(t('kf7_st_ok'))
      for (const i of [4, 5]) {
        await read(i); await charge('m' + i); row(t('kf7_r_ok', { m: 'm' + i }), 'ok'); S.bm = i + 1; S.bmGlow = true; draw()
      }
      U.cap(t('kf7_c_dlq')); U.go('done'); U.bubble('dlt')
    }
  }
  init()
  U.auto(['p0', 'commit'])
}

// ═════════════════════════════════════════════════════════════
// 8. VIZ["kafka-journey"] — capstone: one message through the whole cluster, then diagnose
// ═════════════════════════════════════════════════════════════
kfI18n('kf8_', {
  title: ['Kafka 8 · Journey of one message', 'Kafka 8 · Hành trình của một message'],
  goal: ['Follow one payment through every station, then diagnose real failures.', 'Theo một payment qua từng trạm, rồi chẩn đoán sự cố thật.'],
  s0: ['Send', 'Gửi'], s1: ['Store & copy', 'Lưu & chép'], s2: ['Commit & ack', 'Commit & ack'], s3: ['Consume', 'Tiêu thụ'], s4: ['Commit offset', 'Commit offset'],
  b_go: ['Next station ▸ ({i}/9)', 'Trạm tiếp ▸ ({i}/9)'], b_diag: ['Diagnose a symptom', 'Chẩn đoán triệu chứng'],
  app: ['Payments', 'Payments'], producer: ['producer', 'producer'], part: ['partitioner', 'partitioner'], formula: ['hash(key) % 3', 'hash(key) % 3'],
  b1: ['Broker 1 · P0 leader', 'Broker 1 · P0 leader'], b2: ['Broker 2 · P0 follower', 'Broker 2 · P0 follower'], b3: ['Broker 3 · P0 follower', 'Broker 3 · P0 follower'],
  hw: ['high watermark', 'high watermark'], ack: ['ack', 'ack'], group: ['GROUP billing', 'GROUP billing'], proc: ['process', 'xử lý'], procs: ['DB write', 'ghi DB'],
  off: ['committed offsets', 'committed offsets'], offs: ['billing · P0 → {n}', 'billing · P0 → {n}'], commit: ['commit', 'commit'],
  st1: ['① The <b>producer</b> sends a payment with key acct-7.', '① <b>Producer</b> gửi một payment với key acct-7.'],
  st2: ['② The <b>partitioner</b> hashes the key: hash(acct-7) % 3 = 0, so partition P0.', '② <b>Partitioner</b> hash key: hash(acct-7) % 3 = 0, nên vào partition P0.'],
  st3: ['③ It is appended to P0’s <b>leader</b> on Broker 1, at offset 0.', '③ Nó được ghi nối vào <b>leader</b> của P0 trên Broker 1, ở offset 0.'],
  st4: ['④ <b>Followers</b> on Brokers 2 and 3 copy it. Together they are the ISR.', '④ <b>Follower</b> trên Broker 2 và 3 chép nó. Cùng nhau họ là ISR.'],
  st5: ['⑤ Every in-sync copy has it: the <b>high watermark</b> moves. It is committed.', '⑤ Mọi bản in-sync đều có: <b>high watermark</b> dịch lên. Nó đã commit.'],
  st6: ['⑥ With acks=all the producer gets its <b>ack</b> only now.', '⑥ Với acks=all, producer chỉ nhận <b>ack</b> lúc này.'],
  st7: ['⑦ A <b>consumer</b> in group billing polls P0 and gets the message.', '⑦ Một <b>consumer</b> trong group billing poll P0 và nhận message.'],
  st8: ['⑧ It does the real work: writes the charge to the database.', '⑧ Nó làm việc thật: ghi khoản trừ tiền vào database.'],
  st9: ['⑨ Then it <b>commits</b> offset 1, the group’s bookmark. Journey done.', '⑨ Rồi nó <b>commit</b> offset 1, bookmark của group. Hết hành trình.'],
  c_start: ['One payment is about to travel through the whole cluster.', 'Một payment sắp đi qua cả cluster.'],
  c_map: ['That is the whole journey. Every part is tappable for its meaning.', 'Đó là toàn bộ hành trình. Chạm vào từng phần để xem nghĩa.'],
  n_map: ['tap any part for its meaning, or click <b>Diagnose a symptom</b>.', 'chạm vào từng phần để xem nghĩa, hoặc bấm <b>Chẩn đoán triệu chứng</b>.'],
  n_diag: ['pick a symptom, then guess where to look first.', 'chọn một triệu chứng, rồi đoán nên xem chỗ nào trước.'],
  c_diag: ['Production symptoms. Each one points at a station on the map.', 'Triệu chứng trên production. Mỗi cái chỉ về một trạm trên sơ đồ.'],
  y0: ['Lag keeps growing', 'Lag tăng mãi'], y1: ['Acked messages lost after a crash', 'Message đã ack bị mất sau sự cố'], y2: ['Duplicates after a restart', 'Bị trùng sau khi restart'], y3: ['One account out of order', 'Một account sai thứ tự'],
  where: ['“{y}”: where do you look first?', '“{y}”: nên xem chỗ nào trước?'],
  n_part: ['Partitioner / key', 'Partitioner / key'], n_fol: ['Followers', 'Follower'], n_cons: ['Consumers', 'Consumer'], n_ack: ['acks setting', 'Cấu hình acks'], n_commit: ['Offset commit', 'Commit offset'], n_lead: ['Leader', 'Leader'],
  a0: ['Consumers are too few or too slow. Add consumers (up to partitions) or speed up processing.', 'Consumer quá ít hoặc quá chậm. Thêm consumer (tối đa bằng số partition) hoặc xử lý nhanh hơn.'],
  a1: ['acks=1 acked before followers copied. Use acks=all with min.insync.replicas=2.', 'acks=1 ack trước khi follower chép. Dùng acks=all với min.insync.replicas=2.'],
  a2: ['A crash between processing and commit replays messages. Make processing idempotent.', 'Sập giữa xử lý và commit thì message bị đọc lại. Làm xử lý idempotent.'],
  a3: ['A missing or changed key, or new partitions, split one account across lanes.', 'Thiếu key, đổi key, hoặc thêm partition làm một account rải ra nhiều làn.'],
})
VIZ['kafka-journey'] = function(el){
  const W = 760, H = 320
  let S
  const U = kfUI(el, { title: t('kf8_title'), goal: t('kf8_goal'), w: W, h: H, minW: 620,
    steps: ['kf8_s0', 'kf8_s1', 'kf8_s2', 'kf8_s3', 'kf8_s4'], on: act, reset: init })
  const STRIP = [0, 0, 1, 1, 2, 2, 3, 3, 4]
  const SYM = [
    { opts: ['n_part', 'n_cons', 'n_fol'], ok: 1, hl: ['cons', 'proc'] },
    { opts: ['n_part', 'n_ack', 'n_commit'], ok: 1, hl: ['ack', 'follow', 'hw'] },
    { opts: ['n_commit', 'n_lead', 'n_part'], ok: 0, hl: ['proc', 'commit'] },
    { opts: ['n_fol', 'n_ack', 'n_part'], ok: 2, hl: ['part'] },
  ]
  U.PH = {
    journey: { s: 0, a: () => [['go', t('kf8_b_go', { i: S.st + 1 }), 'p']] },
    map: { s: 5, a: [['diag', t('kf8_b_diag'), 'p']], n: () => t('kf8_n_map') },
    diag: { s: 5, a: () => SYM.map((x, i) => ['y' + i, (S.solved[i] ? '✓ ' : '') + t('kf8_y' + i), S.solved.indexOf(false) === i ? 'p' : '']), n: () => S.solved.every(Boolean) ? t('kfv_done') : t('kf8_n_diag') },
  }
  const BX = 262, BW = 232, BYS = [20, 124, 228], BH = 74
  const LX = 274, LYS = BYS.map(y => y + 34)
  const hwX = n => cx0(LX) + n * PITCH - 3
  const cls = st => (S.on === st ? ' kfv-on' : '') + (S.sus.includes(st) ? ' kfv-sus' : '')
  function draw(){
    let s = ''
    s += `<g class="${cls('send')}">${prod(16, 128, 90, 60, t('kf8_app'), t('kf8_producer'))}</g>`
    s += arrow(U.uid, 106, 158, 126, 158)
    s += `<g class="${cls('part')}" data-t="partitioner"><rect class="kfv-shape" x="128" y="133" width="100" height="50" rx="10"/>${tx(178, 154, t('kf8_part'), 'b', 'middle', ' style="font-size:12px"')}${tx(178, 170, t('kf8_formula'), 'sub', 'middle')}</g>`
    s += curve(U.uid, 'M228,150 C250,150 244,69 270,69')
    s += `<g class="${cls('ack')}" data-t="acks">${curve(U.uid, 'M262,34 C170,8 74,36 61,124', S.step >= 6 ? 'g' : 'n', true)}${tx(150, 24, t('kf8_ack'), S.step >= 6 ? 'good' : 'sub', 'middle')}</g>`
    for (let b = 0; b < 3; b++) {
      const st = b === 0 ? 'leader' : 'follow'
      s += `<g class="${cls(st)}">${broker(BX, BYS[b], BW, BH, t('kf8_b' + (b + 1)))}</g>`
      const has = b === 0 ? S.step >= 3 : S.step >= 4
      s += lane(LX, LYS[b], { n: 5, label: 'P0', cells: has ? [{ k: 'A', txt: 'A' }] : [], ofs: false, t: b === 0 ? 'leader' : 'follower' })
    }
    s += curve(U.uid, 'M494,76 C528,100 528,150 497,170', S.step >= 4 ? 'k' : 'n', true)
    s += curve(U.uid, 'M494,76 C546,140 546,240 497,274', S.step >= 4 ? 'k' : 'n', true)
    const hx = hwX(S.step >= 5 ? 1 : 0)
    s += `<g class="kfv-hw${cls('hw')}" data-t="hw"><line x1="${hx}" y1="18" x2="${hx}" y2="304"/><rect x="${hx - 50}" y="2" width="100" height="17" rx="8.5"/>${tx(hx, 14.5, t('kf8_hw'), '', 'middle')}</g>`
    s += `<g class="${cls('cons')}">${group(560, 36, 184, 268, t('kf8_group'), 'a')}</g>`
    s += curve(U.uid, 'M494,64 C540,64 560,120 588,120', S.step >= 7 ? 'a' : 'n')
    s += `<g class="${cls('cons')}">${cons(612, 120, 22, 'C1', { cls: 'g-a', small: true })}</g>`
    s += arrow(U.uid, 634, 120, 658, 120)
    s += `<g class="${cls('proc')}" data-t="db"><rect class="kfv-shape" x="660" y="96" width="76" height="48" rx="10"/>${tx(698, 117, t('kf8_proc'), 'b', 'middle', ' style="font-size:12px"')}${tx(698, 133, t('kf8_procs'), 'sub', 'middle')}</g>`
    s += arrow(U.uid, 612, 142, 612, 210, S.step >= 9 ? 'a' : 'n') + tx(620, 182, t('kf8_commit'), 'sub')
    s += `<g class="${cls('commit')}" data-t="commit"><rect class="kfv-shape" x="572" y="212" width="164" height="48" rx="10"/>${tx(654, 232, t('kf8_off'), 'b', 'middle', ' style="font-size:12px"')}${tx(654, 249, t('kf8_offs', { n: S.step >= 9 ? 1 : 0 }), S.step >= 9 ? 'good' : 'sub', 'middle')}</g>`
    U.draw(s)
  }
  function init(){
    S = { st: 0, step: 0, on: '', sus: [], solved: [false, false, false, false] }
    draw(); U.go('journey'); U.cap(t('kf8_c_start'))
  }
  const L0 = cellC(LX, LYS[0], 0), L1 = cellC(LX, LYS[1], 0), L2 = cellC(LX, LYS[2], 0)
  const STATIONS = [
    ['send', () => U.fly([[16, 158], [61, 158]], 'A', 'A', 450)],
    ['part', () => U.fly([[106, 158], [178, 158]], 'A', 'A', 500)],
    ['leader', () => U.fly([[178, 158], [228, 150], [250, 110], [270, 69], L0], 'A', 'A', 650)],
    ['follow', () => Promise.all([U.fly([L0, [494, 76], [521, 122], [497, 170], L1], 'A', 'A', 750), U.fly([L0, [494, 76], [534, 176], [497, 274], L2], 'A', 'A', 850)])],
    ['hw', () => U.wait(900)],
    ['ack', () => U.fly([[262, 34], [170, 14], [90, 46], [61, 124]], 'ok', '✓', 700)],
    ['cons', () => U.fly([L0, [494, 64], [560, 100], [612, 120]], 'A', 'A', 650)],
    ['proc', () => U.fly([[612, 120], [698, 120]], 'A', 'A', 450)],
    ['commit', () => U.fly([[612, 142], [612, 236]], 'ok', '1', 450)],
  ]
  async function act(k){
    if (k === 'go') {
      const i = S.st, [st, run] = STATIONS[i]
      S.on = st; draw(); U.steps(STRIP[i])
      await run()
      S.step = i + 1; S.st = i + 1; draw()
      U.cap(t('kf8_st' + (i + 1)))
      if (S.st >= 9) { S.on = ''; draw(); U.cap(t('kf8_c_map')); U.go('map') }
      else { U.go('journey'); U.steps(STRIP[S.st]) }
    } else if (k === 'diag') {
      U.cap(t('kf8_c_diag')); U.go('diag')
    } else if (k[0] === 'y') {
      const i = +k.slice(1), sy = SYM[i]
      S.sus = []; draw(); U.banner('')
      const opts = sy.opts.map(o => t('kf8_' + o))
      await U.ask(t('kf8_where', { y: t('kf8_y' + i) }), opts, sy.ok)
      S.sus = sy.hl; S.solved[i] = true; draw()
      U.verdict('ok', `<b>${opts[sy.ok]}.</b> ${t('kf8_a' + i)}`); U.cap(t('kf8_a' + i)); U.go('diag')
    }
  }
  init()
  U.auto(STATIONS.map(() => 'go'))
}

})()
