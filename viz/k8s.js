// ── Kubernetes simulations (visual-guide anatomy) ──
// VIZ['k8s-cluster']  build the cluster piece by piece (Pod → ReplicaSet → Deployment → Service → Ingress), then break it
// VIZ['k8s-request']  follow one request Browser → Ingress → Service → Pod, then inject a fault and predict the status code
// VIZ['k8s-gitops']   Git repo → Argo CD → cluster: sync, drift/self-heal, rollback as three guided scenes
;(function(){

function reg(o){ const en = {}, vi = {}; Object.keys(o).forEach(k => { en[k] = o[k][0]; vi[k] = o[k][1] }); vzI18n(en, vi) }
function later(el, ms, fn){ setTimeout(() => { if (el.isConnected) fn() }, ms) }

// ── shared kit: bubbles, predict panel, banner, scoped CSS ──
const CSS = `<style>
.vzk-w{position:relative}
.vzk-bub{position:absolute;z-index:6;background:var(--bg2);color:var(--text);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;font-size:12.5px;line-height:1.45;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none}
.vzk-bub[hidden]{display:none}
.vzk-w [data-term]{cursor:pointer}
.vzk-w span[data-term]{text-decoration:underline dotted var(--muted);text-underline-offset:3px}
.vzk-pred{border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:10px;padding:8px 10px;margin-top:8px}
.vzk-pred-q{font-weight:700;font-size:13px;margin-bottom:6px}
.vzk-pred-o{display:flex;flex-wrap:wrap;gap:6px}
.vzk-pred-o .viz-btn{min-height:40px}
.vzk-ban{margin-top:8px;padding:7px 10px;border-radius:10px;font-size:13px;line-height:1.5;border:1.5px solid var(--border2)}
.vzk-ban.ok{background:var(--green-bg);border-color:var(--green-lt)}
.vzk-ban.warn{background:var(--amber-bg);border-color:var(--amber-lt)}
.vzk-ban.bad{background:var(--red-bg);border-color:var(--red-lt)}
.vzk-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
.vzk-ctl .viz-btn{min-height:40px}
.vzk-score{font-size:11.5px;color:var(--muted);margin-left:auto}
.vzk-foot .viz-btn{min-height:40px}
.vzk-brk-l{font-size:12px;font-weight:700;color:var(--red);width:100%}
.viz-btn.vzk-brk:not(.vz-primary){border-color:var(--red-lt);color:var(--red)}
.vzk-wait{font-size:12.5px;color:var(--muted);font-style:italic}
.vzk-box{border:1.5px solid var(--border2);border-radius:10px;padding:6px 8px;background:var(--bg2);font-size:12px;line-height:1.45;transition:border-color .3s,background .3s,opacity .3s}
.vzk-bh{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;margin-bottom:4px}
.vzk-kind{font-weight:800;font-size:12px;padding:1px 8px;border-radius:999px;background:var(--accent-bg);border:1px solid var(--accent-lt);color:var(--text)}
.vzk-nm{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px}
.vzk-cnt{margin-left:auto;font-size:11.5px;font-weight:700;color:var(--muted)}
.vzk-mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px}
.vzk-arr{text-align:center;font-size:12px;color:var(--muted);line-height:1.3;padding:2px 0;transition:color .3s}
.vzk-arr b{font-size:15px}
.vzk-arr.on{color:var(--accent);font-weight:700;animation:vzk-bl .9s ease-out}
@keyframes vzk-bl{0%{background:var(--amber-bg)}100%{background:transparent}}
.vzk-pods{display:flex;flex-wrap:wrap;gap:6px}
.vzk-pod{flex:1 1 128px;max-width:200px;border:1.5px solid var(--border2);border-radius:8px;padding:5px 7px;background:var(--bg);font-size:11.5px;line-height:1.4;transition:all .35s;animation:vzk-in .4s ease-out}
@keyframes vzk-in{0%{opacity:0;transform:scale(.88)}100%{opacity:1;transform:none}}
.vzk-pod.ok{border-color:var(--green)}.vzk-pod.warn{border-color:var(--amber)}.vzk-pod.bad{border-color:var(--red)}
.vzk-pod.dying{border-style:dashed;opacity:.55}
.vzk-pod.hit{outline:3px solid var(--blue);background:var(--blue-bg)}
.vzk-pn{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;font-size:11px;word-break:break-all}
.vzk-ps{font-weight:700;display:flex;align-items:center;gap:5px}
.vzk-dot{width:8px;height:8px;border-radius:50%;background:var(--muted);display:inline-block}
.ok .vzk-dot{background:var(--green)}.warn .vzk-dot{background:var(--amber)}.bad .vzk-dot{background:var(--red)}
.vzk-pm{color:var(--muted);font-size:10.5px}
.vzk-chip{display:inline-block;font-size:10.5px;font-weight:700;padding:0 6px;border-radius:999px;border:1px solid var(--border2);background:var(--bg3);margin:2px 3px 0 0}
.vzk-chip.ok{border-color:var(--green-lt);background:var(--green-bg)}.vzk-chip.no{border-color:var(--red-lt);background:var(--red-bg)}
.vzk-dep{border-color:var(--purple);background:var(--purple-bg)}
.vzk-rs{margin-top:5px;border-style:dashed;border-color:var(--blue);background:var(--bg)}
.vzk-rs.old{opacity:.6}
.vzk-orph{margin-top:8px;border-style:dashed;border-color:var(--red-lt)}
.vzk-ing{border-color:var(--teal);background:var(--teal-bg)}
.vzk-svc{border-color:var(--blue);background:var(--blue-bg)}
.vzk-rq{position:relative;max-width:460px;margin:0 auto;padding-left:34px}
.vzk-st{border:1.5px solid var(--border2);border-radius:10px;padding:6px 10px;background:var(--bg2);transition:all .35s;font-size:12.5px;line-height:1.45}
.vzk-st.ghost{border-style:dashed;background:transparent}
.vzk-st.ghost .vzk-sb{opacity:0}
.vzk-st.here{border-color:var(--accent);background:var(--accent-bg)}
.vzk-st.pass{border-color:var(--green)}
.vzk-st.fail{border-color:var(--red);background:var(--red-bg)}
.vzk-st .vzk-k{font-weight:800}
.vzk-st .bad{color:var(--red);font-weight:700}
.vzk-res{font-weight:700;font-size:12px;margin-top:2px}
.vzk-tok{position:absolute;left:6px;top:0;width:20px;height:20px;border-radius:50%;background:var(--accent);color:var(--bg2);font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;transition:top .8s ease,opacity .3s;opacity:0;box-shadow:0 0 0 4px var(--accent-lt)}
.vzk-tok.fail{background:var(--red);box-shadow:0 0 0 4px var(--red-lt)}
.vzk-gt{display:flex;flex-direction:column;gap:6px;align-items:stretch}
.vzk-gb{flex:1;min-width:0}
.vzk-ga{text-align:center;font-size:12px;color:var(--muted);align-self:center;padding:2px 6px;border-radius:8px;transition:all .3s}
.vzk-ga::after{content:' ↓';font-size:15px}
.vzk-ga.on{color:var(--accent);font-weight:700;background:var(--amber-bg);animation:vzk-bl 1s ease-out}
@media(min-width:760px){.vzk-gt{flex-direction:row;align-items:flex-start}.vzk-ga{align-self:center;margin-top:30px}.vzk-ga::after{content:' →'}}
.vzk-git{border-color:var(--amber)}
.vzk-argo{border-color:var(--teal);background:var(--teal-bg)}
.vzk-cl{border-color:var(--blue)}
.vzk-cm{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;display:flex;gap:6px;align-items:center;padding:1px 0}
.vzk-cm.head{font-weight:700}
.vzk-gp{display:inline-flex;flex-direction:column;align-items:center;min-width:60px;border:1.5px solid var(--border2);border-radius:8px;padding:3px 6px;margin:3px 4px 0 0;font-size:11px;font-weight:700;animation:vzk-in .4s ease-out;background:var(--bg)}
.vzk-gp small{font-weight:600;font-size:10px;color:var(--muted)}
.vzk-gp.ok{border-color:var(--green)}.vzk-gp.bad{border-color:var(--red);background:var(--red-bg)}.vzk-gp.warn{border-color:var(--amber)}
.vzk-gp.ex{border-style:dashed}
.vzk-bx{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.vzk-bx .viz-btn{min-height:40px;white-space:normal;text-align:left}
</style>`

// Definition bubble anchored to an element: beside it, else above, else below — never over a button, never eats clicks.
function bubble(el, anchor, html){
  const wrap = el.querySelector('.vzk-w'), b = el.querySelector('.vzk-bub')
  if (!wrap || !b || !anchor || !anchor.getBoundingClientRect) return
  b.innerHTML = html; b.hidden = false
  const w = wrap.getBoundingClientRect(), a = anchor.getBoundingClientRect()
  const ax = a.left - w.left, ay = a.top - w.top, room = w.width - (a.right - w.left) - 12
  const place = (width, side) => {
    b.style.width = width + 'px'
    const h = b.offsetHeight || 44
    const x = side === 'right' ? a.right - w.left + 8 : Math.max(4, Math.min(ax, w.width - width - 4))
    const y = side === 'right' ? ay - 4 : side === 'above' ? ay - h - 6 : a.bottom - w.top + 6
    return { x, y, width, h }
  }
  const full = Math.min(270, w.width - 8), cands = []
  if (room >= full) cands.push(place(full, 'right'))
  const up = place(full, 'above'); if (up.y >= -4) cands.push(up)
  if (room >= 150) cands.push(place(Math.min(full, room), 'right'))
  cands.push(place(full, 'below'))
  const btns = [...(wrap.querySelectorAll('button') || [])].map(x => x.getBoundingClientRect())
  const free = c => !btns.some(r => r.left - w.left < c.x + c.width && r.right - w.left > c.x && r.top - w.top < c.y + c.h && r.bottom - w.top > c.y)
  const c = cands.find(free) || cands[0]
  b.style.width = c.width + 'px'; b.style.left = c.x + 'px'; b.style.top = c.y + 'px'
  clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true }, 6000)
}
function hideBubble(el){ const b = el.querySelector('.vzk-bub'); if (b) b.hidden = true }
function termHTML(pre, name){ return `<b>${name}</b> — ${t(pre + '_d_' + name)}` }
function predHTML(q, opts){
  return `<div class="vzk-pred"><div class="vzk-pred-q">🤔 ${q}</div><div class="vzk-pred-o">${opts.map(o => `<button class="viz-btn" data-pick="${o.k}">${o.label}</button>`).join('')}</div></div>`
}
function banHTML(kind, html){ return html ? `<div class="vzk-ban ${kind}" role="status">${html}</div>` : '' }
function showScore(el, sc){ const n = el.querySelector('.vzk-score'); if (n) n.textContent = sc.b ? t('kb_score', { a: sc.a, b: sc.b }) : '' }
function verdict(sc, right){ sc.b++; if (right) sc.a++; return right ? '✅ ' + t('kb_yes') + '. ' : '⚠️ ' + t('kb_no') + ' ' }
function mountShell(title, goal, body){
  return vzShell(title, CSS + `<div class="vzk-w"><div class="vzk-d">${body}</div><div class="vzk-bub" hidden></div></div>
    <div class="vz-controls vzk-foot"><button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="vzk-score"></span></div>`, goal)
}
function flashAll(el, sel){ if (!sel) return; (el.querySelectorAll(sel) || []).forEach && el.querySelectorAll(sel).forEach(e => vzFlash(e)) }

reg({
  kb_pred: ['What will happen?', 'Bạn đoán điều gì sẽ xảy ra?'],
  kb_yes: ['You predicted it', 'Bạn đoán đúng'],
  kb_no: ['Not quite.', 'Chưa đúng.'],
  kb_score: ['{a}/{b} predicted', '{a}/{b} đoán đúng'],
  kb_break: ['💥 Break it (you predict first):', '💥 Phá thử (đoán trước nhé):'],
  kb_next_pick: ['Choose what you think will happen.', 'Chọn điều bạn nghĩ sẽ xảy ra.'],
  kb_click: ['Click <b>{b}</b>.', 'Bấm <b>{b}</b>.'],
  kb_again: ['Done. Press Reset to start over, or try another 💥 break.', 'Xong. Bấm Đặt lại để làm lại, hoặc thử một nút 💥 khác.'],
  kb_pickbreak: ['Pick a <b>💥 Break it</b> button, then predict the outcome.', 'Chọn một nút <b>💥 Phá thử</b>, rồi đoán kết quả.'],
  kb_watch: ['Watch the cluster react…', 'Xem cluster phản ứng…'],
})

// =====================================================================
// 1) k8s-cluster
// =====================================================================
reg({
  kc_title: ['Kubernetes cluster: from one Pod to a public URL', 'Cluster Kubernetes: từ một Pod tới URL công khai'],
  kc_goal: ['Build a tiny cluster one piece at a time, then break it.', 'Dựng một cluster nhỏ từng mảnh một, rồi thử phá nó.'],
  kc_s1: ['Run a Pod', 'Chạy một Pod'], kc_s2: ['Add a ReplicaSet', 'Thêm ReplicaSet'], kc_s3: ['Add a Deployment', 'Thêm Deployment'],
  kc_s4: ['Add a Service', 'Thêm Service'], kc_s5: ['Add an Ingress', 'Thêm Ingress'],
  kc_empty: ['Empty cluster: no Pods yet', 'Cluster trống: chưa có Pod nào'],
  kc_c0: ['This is an empty cluster. Each step adds one piece to the picture.', 'Đây là một cluster trống. Mỗi bước thêm một mảnh vào hình.'],
  kc_send: ['Send a request', 'Gửi một request'],
  kc_b_del: ['💥 Delete a Pod', '💥 Xoá một Pod'], kc_b_img: ['💥 Change the image', '💥 Đổi image'], kc_b_lbl: ['💥 Break a Pod’s label', '💥 Làm hỏng label của Pod'],
  kc_ph_Running: ['Running', 'Đang chạy'], kc_ph_Starting: ['Starting', 'Đang khởi động'], kc_ph_Terminating: ['Terminating', 'Đang dừng'],
  kc_traffic: ['gets traffic', 'nhận traffic'], kc_notraffic: ['no traffic', 'không có traffic'],
  kc_ready: ['{n}/{d} Ready', '{n}/{d} Ready'], kc_old: ['old · kept for rollback', 'cũ · giữ để rollback'],
  kc_orph: ['Orphan Pod: no owner, so nobody replaces it', 'Pod mồ côi: không ai sở hữu nên không ai thay thế'],
  kc_wait: ['Cluster is working…', 'Cluster đang xử lý…'],
  kc_route: ['routes shop.local/api', 'định tuyến shop.local/api'], kc_sel: ['picks Pods by label app=web', 'chọn Pod theo label app=web'],
  kc_svcline: ['{n} endpoint(s)', '{n} endpoint'],
  kc_c1: ['You asked for one <b>Pod</b> = a container with its own IP. Nobody watches it: if it dies, it stays dead.', 'Bạn yêu cầu một <b>Pod</b> = container có IP riêng. Không ai giám sát nó: chết là hết.'],
  kc_c2: ['The <b>ReplicaSet</b> counted 1 matching Pod but wants 3, so it created 2 more.', '<b>ReplicaSet</b> đếm được 1 Pod khớp nhưng muốn 3, nên nó tạo thêm 2 Pod.'],
  kc_c3: ['A <b>Deployment</b> owns the ReplicaSet. You edit the Deployment; it manages ReplicaSets for you.', '<b>Deployment</b> sở hữu ReplicaSet. Bạn sửa Deployment; nó tự quản lý các ReplicaSet.'],
  kc_c4: ['Pods get new IPs when replaced, so a <b>Service</b> gives them one stable address and picks Pods by label.', 'Pod bị thay sẽ đổi IP, nên <b>Service</b> cho một địa chỉ cố định và chọn Pod theo label.'],
  kc_c5: ['An <b>Ingress</b> maps the public URL shop.local/api to the Service, so outside traffic can reach the Pods.', '<b>Ingress</b> nối URL công khai shop.local/api tới Service, để traffic bên ngoài tới được Pod.'],
  kc_c_send: ['Ingress → Service → <b>{p}</b>. The Service rotates across Ready Pods labelled app=web.', 'Ingress → Service → <b>{p}</b>. Service luân phiên giữa các Pod Ready có label app=web.'],
  kc_c_del: ['Deleting {p}: the ReplicaSet now sees 2 of 3 Pods…', 'Xoá {p}: ReplicaSet thấy chỉ còn 2 trên 3 Pod…'],
  kc_c_img: ['Image changed: the Deployment creates a <b>new ReplicaSet</b> and moves Pods across one by one.', 'Đã đổi image: Deployment tạo <b>ReplicaSet mới</b> và chuyển từng Pod sang.'],
  kc_c_lbl: ['{p} now has app=debug. The Service no longer matches it, and neither does the ReplicaSet.', '{p} giờ có app=debug. Service không còn chọn nó, ReplicaSet cũng không còn đếm nó.'],
  kc_x_del: ['The ReplicaSet saw 2 of 3 and made a replacement: the <b>control loop</b>.', 'ReplicaSet thấy 2/3 nên tạo Pod thay thế: đó là <b>control loop</b>.'],
  kc_x_img: ['A new ReplicaSet rolled in as the old one drained: a <b>rolling update</b>.', 'ReplicaSet mới vào dần khi cái cũ rút đi: <b>rolling update</b>.'],
  kc_x_lbl: ['<b>Labels</b> are the glue: Service and ReplicaSet both dropped that Pod.', '<b>Label</b> là chất keo: cả Service và ReplicaSet đều bỏ Pod đó.'],
  kc_e_del: ['A new Pod with a new name and IP is Running: 3 of 3 again.', 'Pod mới với tên và IP mới đã chạy: lại đủ 3/3.'],
  kc_e_img: ['All Pods run the new image; the old ReplicaSet stays at 0 for rollback.', 'Mọi Pod chạy image mới; ReplicaSet cũ giữ ở 0 để rollback.'],
  kc_e_lbl: ['A replacement Pod joined; the app=debug Pod lingers as an orphan.', 'Pod thay thế đã vào; Pod app=debug còn lại thành mồ côi.'],
  kc_q_del: ['You delete one Pod. What happens?', 'Bạn xoá một Pod. Điều gì xảy ra?'],
  kc_q_del_a: ['It stays gone (2 Pods)', 'Mất luôn (còn 2 Pod)'], kc_q_del_b: ['A new Pod appears (3 again)', 'Pod mới xuất hiện (lại đủ 3)'], kc_q_del_c: ['The Service stops working', 'Service ngừng hoạt động'],
  kc_q_img: ['You change the image. What happens?', 'Bạn đổi image. Điều gì xảy ra?'],
  kc_q_img_a: ['All Pods restart at once', 'Mọi Pod restart cùng lúc'], kc_q_img_b: ['A new ReplicaSet rolls in, the old drains', 'ReplicaSet mới vào dần, cái cũ rút đi'], kc_q_img_c: ['Nothing until I restart Pods', 'Không gì xảy ra tới khi tôi restart Pod'],
  kc_q_lbl: ['You relabel one Pod app=debug. What happens?', 'Bạn đổi label một Pod thành app=debug. Điều gì xảy ra?'],
  kc_q_lbl_a: ['Nothing, it keeps its job', 'Không gì cả, nó vẫn làm việc'], kc_q_lbl_b: ['Service drops it; ReplicaSet adds a replacement', 'Service bỏ nó; ReplicaSet thêm Pod thay'], kc_q_lbl_c: ['The Pod is deleted', 'Pod bị xoá'],
  kc_d_Pod: ['Smallest unit: containers sharing one IP. Disposable.', 'Đơn vị nhỏ nhất: các container chung một IP. Dùng xong bỏ.'],
  kc_d_ReplicaSet: ['Keeps N Pods with a matching label running.', 'Giữ N Pod khớp label luôn chạy.'],
  kc_d_Deployment: ['Owns ReplicaSets; rolls out new versions step by step.', 'Sở hữu ReplicaSet; triển khai bản mới từng bước.'],
  kc_d_Service: ['Stable address in front of Pods chosen by label.', 'Địa chỉ cố định phía trước các Pod chọn theo label.'],
  kc_d_Ingress: ['HTTP rules sending outside URLs to Services.', 'Rule HTTP đưa URL từ ngoài tới Service.'],
  kc_d_Endpoint: ['A Ready Pod the Service sends traffic to.', 'Pod Ready mà Service gửi traffic tới.'],
  kc_d_Label: ['Key=value tag. Selectors find Pods by it.', 'Thẻ key=value. Selector tìm Pod theo nó.'],
})

VIZ['k8s-cluster'] = function(el){
  const SUF = ['x2k4q', 'm8p1z', 'h7t9c', 'b3v6n', 'r5w0d', 'k1j8f', 'q9s2a', 'd4n7e', 'w6y3u', 'c0g5i']
  const HASH = ['7d9f', '5c2b', '9a4e', '3f81', '6b0d']
  const IMGS = ['1.26', '1.27', '1.28', '1.29', '1.30']
  const STEPS = ['kc_s1', 'kc_s2', 'kc_s3', 'kc_s4', 'kc_s5']
  let S, auto = null
  const score = { a: 0, b: 0 }
  const fresh = () => { S = { step: 0, pods: [], rs: [], dep: null, svc: false, ing: false, rr: 0, hit: null, sent: false, busy: false, pred: null, ban: null, img: 0, seq: 0, nid: 1, flash: null, intro: null, cap: null, run: null } }
  const demo = () => !!(auto && auto.running())
  const after = (ms, fn) => { const s = S; later(el, ms, () => { if (S === s) fn() }) }
  const imgNow = () => IMGS[S.img]

  function mkPod(rsId, phase){
    const id = S.nid++, rs = S.rs.find(r => r.id === rsId)
    const p = { id, rs: rsId, label: 'web', image: rs ? rs.image : imgNow(), phase: phase || 'Running', ip: '10.244.' + (1 + id % 2) + '.' + (10 + id) }
    p.name = rs ? 'web-' + rs.h + '-' + SUF[S.seq++ % SUF.length] : 'web'
    S.pods.push(p); return p
  }
  const owned = r => S.pods.filter(p => p.rs === r.id && p.phase !== 'Terminating')
  function reconcile(){
    S.rs.forEach(r => {
      let have = owned(r)
      while (have.length < r.desired) {
        const p = mkPod(r.id, 'Starting'); have = owned(r)
        after(1300, () => { if (p.phase === 'Starting') { p.phase = 'Running'; draw(); settle() } })
      }
      while (have.length > r.desired) { const v = have.pop(); v.phase = 'Terminating'; kill(v) }
    })
  }
  function kill(p){ after(1200, () => { S.pods = S.pods.filter(x => x !== p); draw(); settle() }) }
  const endpoints = () => S.pods.filter(p => p.label === 'web' && p.phase === 'Running')
  const quiet = () => !S.rolling && !S.pods.some(p => p.phase !== 'Running')

  function settle(){
    if (!S.run || !quiet()) return
    const k = S.run.kind, r = S.run
    S.run = null; S.busy = false
    S.ban = banHTML(r.pick === r.right ? 'ok' : 'warn', verdict(score, r.pick === r.right) + t('kc_x_' + k))
    S.cap = t('kc_e_' + k)
    S.flash = '[data-k^="pod"]'
    draw()
  }

  const act = {
    next(){
      const n = S.step + 1
      if (n === 1) { mkPod(null); S.flash = '[data-k^="pod"]'; S.intro = 'Pod' }
      if (n === 2) {
        const bare = S.pods[0], r = { id: 1, h: HASH[0], image: imgNow(), desired: 3 }
        S.rs.push(r); bare.rs = 1; bare.name = 'web-' + r.h + '-' + SUF[S.seq++ % SUF.length]
        reconcile(); S.flash = '[data-k="rs1"]'; S.intro = 'ReplicaSet'
      }
      if (n === 3) { S.dep = { name: 'web' }; S.flash = '[data-k="dep"]'; S.intro = 'Deployment' }
      if (n === 4) { S.svc = true; S.flash = '[data-k="svc"]'; S.intro = 'Service' }
      if (n === 5) { S.ing = true; S.flash = '[data-k="ing"]'; S.intro = 'Ingress' }
      S.step = n; S.cap = t('kc_c' + n)
    },
    send(){
      const eps = endpoints(); if (!eps.length) return
      const p = eps[S.rr++ % eps.length]; S.hit = p.id; S.sent = true
      S.flash = '[data-k="pod' + p.id + '"]'; S.cap = t('kc_c_send', { p: p.name })
    },
    del(){
      const v = endpoints()[0]; if (!v) return
      v.phase = 'Terminating'; const r = S.rs.find(x => x.id === v.rs); reconcile(); kill(v)
      S.cap = t('kc_c_del', { p: v.name }); S.flash = '[data-k="rs' + (r ? r.id : 1) + '"]'
    },
    img(){
      const old = S.rs[S.rs.length - 1]; S.img = Math.min(IMGS.length - 1, S.img + 1)
      const nr = { id: old.id + 1, h: HASH[(old.id) % HASH.length], image: imgNow(), desired: 0 }
      S.rs = S.rs.filter(r => r === old || r.desired > 0)
      S.rs.push(nr); S.rolling = true; S.cap = t('kc_c_img'); S.flash = '[data-k="rs' + nr.id + '"]'
      let n = 0
      const roll = () => {
        if (n >= 3) { S.rolling = false; draw(); settle(); return }
        nr.desired++; reconcile(); draw()
        after(1500, () => { old.desired--; reconcile(); draw(); n++; after(1300, roll) })
      }
      after(500, roll)
    },
    lbl(){
      const v = endpoints()[0]; if (!v) return
      S.pods = S.pods.filter(p => p.rs || p === v)
      v.label = 'debug'; v.rs = null; reconcile()
      S.cap = t('kc_c_lbl', { p: v.name }); S.flash = '[data-k="pod' + v.id + '"]'
    },
  }
  const QS = {
    del: { right: 'b', opts: ['a', 'b', 'c'] }, img: { right: 'b', opts: ['a', 'b', 'c'] }, lbl: { right: 'b', opts: ['a', 'b', 'c'] },
  }

  function podH(p){
    const ep = S.svc && p.label === 'web' && p.phase === 'Running'
    const c = { Running: 'ok', Starting: 'warn', Terminating: 'bad' }[p.phase]
    return `<div class="vzk-pod ${c}${S.hit === p.id ? ' hit' : ''}${p.phase === 'Terminating' ? ' dying' : ''}" data-term="Pod" data-k="pod${p.id}">
      <div class="vzk-pn">${p.name}</div><div class="vzk-ps"><i class="vzk-dot"></i>${t('kc_ph_' + p.phase)}</div>
      <div class="vzk-pm">${p.ip} · nginx:${p.image}</div>
      <div><span class="vzk-chip" data-term="Label">app=${p.label}</span>${S.svc ? (ep ? `<span class="vzk-chip ok" data-term="Endpoint">◀ ${t('kc_traffic')}</span>` : `<span class="vzk-chip no">${t('kc_notraffic')}</span>`) : ''}</div></div>`
  }
  function rsH(r){
    const mine = S.pods.filter(p => p.rs === r.id), ready = mine.filter(p => p.phase === 'Running').length
    const old = S.dep && r.desired === 0 && r !== S.rs[S.rs.length - 1]
    return `<div class="vzk-box vzk-rs${old ? ' old' : ''}" data-k="rs${r.id}">
      <div class="vzk-bh"><span class="vzk-kind" data-term="ReplicaSet">ReplicaSet</span><span class="vzk-nm">web-${r.h}</span><span class="vzk-cnt">${t('kc_ready', { n: ready, d: r.desired })}</span></div>
      ${old && !mine.length ? `<div class="vzk-pm">${t('kc_old')}</div>` : ''}<div class="vzk-pods">${mine.map(podH).join('')}</div></div>`
  }
  function btn(a, label, prim, cls, extra){ return `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${a}"${prim ? ' data-primary' : ''}${extra || ''}>${label}</button>` }

  function controls(){
    if (S.busy) return `<div class="vzk-ctl"><span class="vzk-wait">⏳ ${t('kc_wait')}</span></div>`
    if (S.pred) return ''
    let out = ''
    if (S.step < 5) out = btn('next', t(STEPS[S.step]), true)
    else if (!S.sent) out = btn('send', '📨 ' + t('kc_send'), true)
    else out = `<div class="vzk-brk-l">${t('kb_break')}</div>` + ['del', 'img', 'lbl'].map((k, i) => btn('brk', t('kc_b_' + k), i === 0 && !S.ban, 'vzk-brk', ` data-arg="${k}"`)).join('')
    return `<div class="vzk-ctl">${out}</div>`
  }

  function draw(){
    const tgt = el.querySelector('.vzk-d')
    let h = ''
    if (S.ing) h += `<div class="vzk-box vzk-ing" data-k="ing"><div class="vzk-bh"><span class="vzk-kind" data-term="Ingress">Ingress</span><span class="vzk-nm">shop.local/api → web</span></div></div><div class="vzk-arr${S.hit ? ' on' : ''}"><b>↓</b> ${t('kc_route')}</div>`
    if (S.svc) h += `<div class="vzk-box vzk-svc" data-k="svc"><div class="vzk-bh"><span class="vzk-kind" data-term="Service">Service</span><span class="vzk-nm">web</span><span class="vzk-cnt">${t('kc_svcline', { n: endpoints().length })}</span></div><div class="vzk-pm">${t('kc_sel')}</div></div><div class="vzk-arr${S.hit ? ' on' : ''}"><b>↓</b></div>`
    const orph = S.pods.filter(p => !p.rs && S.step >= 2)
    if (S.step === 0) h += `<div class="vzk-box" style="border-style:dashed;text-align:center;color:var(--muted);padding:22px 8px">${t('kc_empty')}</div>`
    else if (S.step === 1) h += `<div class="vzk-pods">${S.pods.map(podH).join('')}</div>`
    else {
      const inner = S.rs.map(rsH).join('')
      h += S.dep ? `<div class="vzk-box vzk-dep" data-k="dep"><div class="vzk-bh"><span class="vzk-kind" data-term="Deployment">Deployment</span><span class="vzk-nm">web</span><span class="vzk-cnt">nginx:${imgNow()}</span></div>${inner}</div>` : inner
      if (orph.length) h += `<div class="vzk-box vzk-orph"><div class="vzk-pm">${t('kc_orph')}</div><div class="vzk-pods">${orph.map(podH).join('')}</div></div>`
    }
    if (S.pred) { const q = S.pred; h += predHTML(t('kc_q_' + q), QS[q].opts.map(k => ({ k, label: t('kc_q_' + q + '_' + k) }))) }
    h += S.ban || ''
    h += controls()
    tgt.innerHTML = h
    vzSteps(el, STEPS.map(k => t(k)), S.step)
    showScore(el, score)
    vzCaption(el, S.cap || t('kc_c0'))
    guide()
    if (S.flash) { flashAll(el, S.flash); S.flash = null }
    if (S.intro) { const a = el.querySelector('[data-term="' + S.intro + '"]'); S.intro = null; if (a) bubble(el, a, termHTML('kc', a.getAttribute('data-term'))) }
  }

  function guide(){
    if (!demo()) {
      let nx
      if (S.busy) nx = t('kb_watch')
      else if (S.pred) nx = t('kb_next_pick')
      else if (S.step < 5) nx = t('kb_click', { b: t(STEPS[S.step]) })
      else if (!S.sent) nx = t('kb_click', { b: '📨 ' + t('kc_send') })
      else nx = S.ban ? t('kb_again') : t('kb_pickbreak')
      vzNext(el, '<span>' + nx + '</span>')
    }
    vzPrimary(el, '[data-primary]')
  }

  function startBreak(k){ S.pred = k; S.ban = null; draw() }
  function pick(opt){
    const k = S.pred; if (!k) return
    S.run = { kind: k, pick: opt, right: QS[k].right }; S.pred = null; S.busy = true; S.ban = null; S.hit = null
    act[k](); draw()
    if (k === 'lbl') after(1300, settle)
  }

  el.innerHTML = mountShell(t('kc_title'), t('kc_goal'), '')
  el.addEventListener('click', ev => {
    const tg = ev.target; if (!tg || !tg.closest) return
    const b = tg.closest('button')
    if (b && el.contains(b)) {
      hideBubble(el)
      const a = b.getAttribute('data-act'), pk = b.getAttribute('data-pick')
      if (b.getAttribute('data-vz') === 'reset') { if (auto) auto.stop(); fresh(); draw(); return }
      if (pk) return pick(pk)
      if (a === 'brk') return startBreak(b.getAttribute('data-arg'))
      if (a && act[a] && !S.busy) { S.hit = null; S.ban = null; act[a](); draw() }
      return
    }
    const tm = tg.closest('[data-term]')
    if (tm) bubble(el, tm, termHTML('kc', tm.getAttribute('data-term'))); else hideBubble(el)
  })
  fresh(); draw()
  const steps = [0, 1, 2, 3, 4].map(i => ({ run(){ if (S.busy) return false; act.next(); draw() } }))
  steps.push({ run(){ if (S.busy) return false; act.send(); draw() } })
  auto = vzAutoplay(el, steps, { reset(){ fresh(); draw() }, onStop(){ guide() }, where: () => S.sent ? 6 : S.step })
}

// =====================================================================
// 2) k8s-request
// =====================================================================
reg({
  kr_title: ['Kubernetes: follow one request', 'Kubernetes: đi theo một request'],
  kr_goal: ['Follow one web request into the cluster, then break a station.', 'Đi theo một request vào cluster, rồi phá thử một trạm.'],
  kr_s1: ['Send the request', 'Gửi request'], kr_s2: ['Ingress picks a route', 'Ingress chọn route'], kr_s3: ['Service picks a Pod', 'Service chọn Pod'], kr_s4: ['Pod answers', 'Pod trả lời'],
  kr_b1: ['Send the request', 'Gửi request'], kr_b2: ['Follow it to the Ingress', 'Theo nó tới Ingress'], kr_b3: ['Follow it to the Service', 'Theo nó tới Service'], kr_b4: ['Follow it to the Pod', 'Theo nó tới Pod'],
  kr_f_path: ['💥 Wrong URL path', '💥 Sai URL path'], kr_f_sel: ['💥 Typo in Service selector', '💥 Gõ sai selector của Service'],
  kr_f_port: ['💥 Wrong targetPort', '💥 Sai targetPort'], kr_f_hang: ['💥 App hangs', '💥 App bị treo'],
  kr_st_browser: ['Browser', 'Trình duyệt'], kr_st_ing: ['Ingress', 'Ingress'], kr_st_svc: ['Service web', 'Service web'], kr_st_pod: ['Pod (your app)', 'Pod (app của bạn)'],
  kr_l_ing: ['rule: /api → web:80', 'rule: /api → web:80'], kr_l_pod: ['app=web · listens :8080 · Ready', 'app=web · lắng nghe :8080 · Ready'], kr_l_pod_hang: ['app=web · listens :8080 · stuck', 'app=web · lắng nghe :8080 · bị treo'],
  kr_ok_ing: ['✔ rule matched', '✔ khớp rule'], kr_ok_svc: ['✔ 2 endpoints, picked one', '✔ 2 endpoint, đã chọn một'], kr_ok_pod: ['✔ 200 OK', '✔ 200 OK'],
  kr_x_ing: ['✖ no rule for this path', '✖ không có rule cho path này'], kr_x_svc: ['✖ endpoints: none', '✖ endpoints: không có'],
  kr_x_port: ['✖ connection refused', '✖ kết nối bị từ chối'], kr_x_hang: ['✖ no answer', '✖ không trả lời'],
  kr_c0: ['The browser sends <b>GET /api/orders</b> to shop.local. DNS points it at the cluster entrance.', 'Trình duyệt gửi <b>GET /api/orders</b> tới shop.local. DNS trỏ nó vào cổng của cluster.'],
  kr_c1: ['The <b>Ingress</b> matches host and path to a rule: /api goes to Service web.', '<b>Ingress</b> khớp host và path với một rule: /api đi tới Service web.'],
  kr_c2: ['The <b>Service</b> finds Ready Pods whose label matches its <b>selector</b> and picks one.', '<b>Service</b> tìm các Pod Ready có label khớp <b>selector</b> của nó và chọn một Pod.'],
  kr_c3: ['The request reaches the <b>Pod</b> on its <b>targetPort</b> 8080. The app answers 200 OK.', 'Request tới <b>Pod</b> ở <b>targetPort</b> 8080. App trả lời 200 OK.'],
  kr_ok: ['✅ 200 OK. Every station passed. Now break one.', '✅ 200 OK. Mọi trạm đều qua. Giờ thử phá một trạm.'],
  kr_x404: ['404 from the Ingress itself: no rule for /v1/api, so the app never saw it. Check: kubectl describe ingress.', '404 do chính Ingress trả: không có rule cho /v1/api nên app không hề thấy request. Kiểm tra: kubectl describe ingress.'],
  kr_x503: ['503: selector app=wbe matches no Pod, so endpoints are empty. Check: kubectl get endpoints web.', '503: selector app=wbe không khớp Pod nào nên endpoints rỗng. Kiểm tra: kubectl get endpoints web.'],
  kr_x502: ['502: the Service forwards to port 8081 but the app listens on 8080: refused. Check: Service targetPort.', '502: Service chuyển tới port 8081 nhưng app lắng nghe 8080: bị từ chối. Kiểm tra: targetPort của Service.'],
  kr_x504: ['504: the app accepted the call but never answered, so the proxy gave up. Routing is fine; read the app logs.', '504: app nhận kết nối nhưng không bao giờ trả lời nên proxy bỏ cuộc. Routing ổn; hãy đọc log của app.'],
  kr_cstart: ['Four stations. A request must pass each one to get an answer.', 'Bốn trạm. Request phải qua từng trạm mới có câu trả lời.'],
  kr_q: ['Which status code will the browser get?', 'Trình duyệt sẽ nhận mã trạng thái nào?'],
  kr_o404: ['404 Not Found', '404 Not Found'], kr_o502: ['502 Bad Gateway', '502 Bad Gateway'], kr_o503: ['503 No endpoints', '503 Không có endpoint'], kr_o504: ['504 Timeout', '504 Timeout'],
  kr_n_wait: ['Watch the request travel…', 'Xem request di chuyển…'],
  kr_d_Ingress: ['HTTP rules: host + path → Service.', 'Rule HTTP: host + path → Service.'],
  kr_d_Service: ['Stable address; forwards to Ready Pods with a matching label.', 'Địa chỉ cố định; chuyển tới Pod Ready có label khớp.'],
  kr_d_Pod: ['The running app. It listens on one port.', 'App đang chạy. Nó lắng nghe một port.'],
  kr_d_Browser: ['Where the request starts.', 'Nơi request bắt đầu.'],
  kr_d_selector: ['Label query: which Pods belong to this Service.', 'Truy vấn label: Pod nào thuộc Service này.'],
  kr_d_targetPort: ['The Pod port the Service forwards to.', 'Port của Pod mà Service chuyển tới.'],
})

VIZ['k8s-request'] = function(el){
  const FAULTS = {
    path: { at: 1, code: '404', opts: ['404', '503', '502'], res: 'kr_x_ing' },
    sel: { at: 2, code: '503', opts: ['404', '503', '502'], res: 'kr_x_svc' },
    port: { at: 3, code: '502', opts: ['502', '503', '504'], res: 'kr_x_port' },
    hang: { at: 3, code: '504', opts: ['502', '503', '504'], res: 'kr_x_hang' },
  }
  let S, auto = null
  const score = { a: 0, b: 0 }
  let genSeq = 0
  const fresh = () => { S = { hop: -1, fault: null, pred: null, busy: false, ban: null, done: false, fail: -1, cap: '', gen: ++genSeq } }
  const demo = () => !!(auto && auto.running())
  let tokTop = 0

  function stHTML(i){
    const f = S.fault
    const cls = i > S.hop ? 'ghost' : (S.fail === i ? 'fail' : (i === S.hop && S.fail < 0 && !S.done ? 'here' : 'pass'))
    const here = i <= S.hop
    let title, line, res = ''
    if (i === 0) { title = `<span class="vzk-k" data-term="Browser">${t('kr_st_browser')}</span>`; line = `GET shop.local<span${f === 'path' ? ' class="bad"' : ''}>${f === 'path' ? '/v1' : ''}</span>/api/orders` }
    if (i === 1) { title = `<span class="vzk-k" data-term="Ingress">${t('kr_st_ing')}</span>`; line = t('kr_l_ing'); res = S.fail === 1 ? t('kr_x_ing') : (cls === 'pass' || (cls === 'here' && here)) ? t('kr_ok_ing') : '' }
    if (i === 2) {
      title = `<span class="vzk-k" data-term="Service">${t('kr_st_svc')}</span>`
      line = `<span data-term="selector">selector</span> app=<span${f === 'sel' ? ' class="bad"' : ''}>${f === 'sel' ? 'wbe' : 'web'}</span> · <span data-term="targetPort">targetPort</span> <span${f === 'port' ? ' class="bad"' : ''}>${f === 'port' ? '8081' : '8080'}</span>`
      res = S.fail === 2 ? t('kr_x_svc') : here ? t('kr_ok_svc') : ''
    }
    if (i === 3) {
      title = `<span class="vzk-k" data-term="Pod">${t('kr_st_pod')}</span>`; line = t(f === 'hang' ? 'kr_l_pod_hang' : 'kr_l_pod')
      res = S.fail === 3 ? t(f === 'port' ? 'kr_x_port' : 'kr_x_hang') : (S.done && here) ? t('kr_ok_pod') : ''
    }
    return `<div class="vzk-st ${cls}" data-s="${i}"><div>${title}</div><div class="vzk-sb"><span class="vzk-mono">${line}</span>${res ? `<div class="vzk-res">${res}</div>` : ''}</div></div>`
  }
  const arrow = i => `<div class="vzk-arr${S.hop >= i + 1 ? ' on' : ''}" data-a="${i}"><b>↓</b></div>`
  const btn = (a, label, prim, cls, extra) => `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${a}"${prim ? ' data-primary' : ''}${extra || ''}>${label}</button>`

  function placeTok(){
    const tok = el.querySelector('.vzk-tok'), st = el.querySelector('[data-s="' + Math.max(0, S.hop) + '"]')
    if (!tok || !st) return
    tok.style.top = tokTop + 'px'; void tok.offsetWidth   // start where it was, then glide
    tokTop = st.offsetTop + st.offsetHeight / 2 - 10
    tok.style.top = tokTop + 'px'
    tok.style.opacity = S.hop >= 0 ? '1' : '0'
    tok.className = 'vzk-tok' + (S.fail >= 0 ? ' fail' : '')
    tok.textContent = S.fail >= 0 ? '✖' : (S.done ? '✔' : '')
  }

  function draw(){
    const tgt = el.querySelector('.vzk-d')
    let ctl = ''
    if (S.pred) {
      const F = FAULTS[S.pred]
      ctl = predHTML(t('kr_q'), F.opts.map(c => ({ k: c, label: t('kr_o' + c) })))
    } else if (S.busy) ctl = `<div class="vzk-ctl"><span class="vzk-wait">⏳ ${t('kr_n_wait')}</span></div>`
    else {
      let c = ''
      if (!S.done && !S.fault) c = btn('hop', t('kr_b' + (S.hop + 2)), true)
      else c = `<div class="vzk-brk-l">${t('kb_break')}</div>` + Object.keys(FAULTS).map((k, i) => btn('brk', t('kr_f_' + k), i === 0 && !S.fault, 'vzk-brk', ` data-arg="${k}"`)).join('')
      ctl = `<div class="vzk-ctl">${c}</div>`
    }
    tgt.innerHTML = `<div class="vzk-rq">${[0, 1, 2, 3].map(i => stHTML(i) + (i < 3 ? arrow(i) : '')).join('')}<div class="vzk-tok"></div></div>${S.ban || ''}${ctl}`
    vzSteps(el, [1, 2, 3, 4].map(i => t('kr_s' + i)), S.fault || S.done ? 4 : S.hop + 1)
    showScore(el, score)
    vzCaption(el, S.cap || t('kr_cstart'))
    guide()
    placeTok()
    if (S.flashHop !== undefined && S.flashHop !== null) { vzFlash(el.querySelector('[data-s="' + S.flashHop + '"]')); S.flashHop = null }
  }

  function guide(){
    if (!demo()) {
      let nx
      if (S.busy) nx = t('kr_n_wait')
      else if (S.pred) nx = t('kb_next_pick')
      else if (!S.done && !S.fault) nx = t('kb_click', { b: t('kr_b' + (S.hop + 2)) })
      else nx = S.ban ? t('kb_again') : t('kb_pickbreak')
      vzNext(el, '<span>' + nx + '</span>')
    }
    vzPrimary(el, '[data-primary]')
  }

  function go(h){
    S.hop = h; S.cap = t('kr_c' + h); S.flashHop = h
    if (h === 3 && !S.fault) { S.done = true; S.ban = banHTML('ok', t('kr_ok')) }
  }
  function runFault(k, pick){
    const F = FAULTS[k], gen = S.gen = ++genSeq
    S.fault = k; S.pred = null; S.busy = true; S.hop = -1; S.done = false; S.fail = -1; S.ban = null
    draw()
    let h = 0
    const stepf = () => {
      if (gen !== S.gen) return
      go(h); draw()
      if (h >= F.at) {
        later(el, 700, () => {
          if (gen !== S.gen) return
          S.fail = F.at; S.busy = false; S.cap = t('kr_x' + F.code)
          S.ban = banHTML(pick === F.code ? 'ok' : 'warn', verdict(score, pick === F.code) + t('kr_x' + F.code))
          draw()
        })
        return
      }
      h++; later(el, 950, stepf)
    }
    later(el, 300, stepf)
  }

  el.innerHTML = mountShell(t('kr_title'), t('kr_goal'), '')
  el.addEventListener('click', ev => {
    const tg = ev.target; if (!tg || !tg.closest) return
    const b = tg.closest('button')
    if (b && el.contains(b)) {
      hideBubble(el)
      const a = b.getAttribute('data-act'), pk = b.getAttribute('data-pick')
      if (b.getAttribute('data-vz') === 'reset') { if (auto) auto.stop(); fresh(); draw(); return }
      if (pk) return runFault(S.pred, pk)
      if (a === 'brk') { S.pred = b.getAttribute('data-arg'); S.ban = null; draw(); return }
      if (a === 'hop' && !S.busy) {
        go(S.hop + 1); draw()
        const st = el.querySelector('[data-s="' + S.hop + '"] [data-term]')
        if (S.hop >= 1 && st) bubble(el, st, termHTML('kr', st.getAttribute('data-term')))
      }
      return
    }
    const tm = tg.closest('[data-term]')
    if (tm) bubble(el, tm, termHTML('kr', tm.getAttribute('data-term'))); else hideBubble(el)
  })
  fresh(); draw()
  auto = vzAutoplay(el, [0, 1, 2, 3].map(i => ({ run(){ if (S.busy) return false; go(i); draw() } })), { reset(){ fresh(); draw() }, onStop(){ guide() }, where: () => S.hop + 1 })
}

// =====================================================================
// 3) k8s-gitops
// =====================================================================
reg({
  kg_title: ['GitOps: Git is the truth, Argo CD makes it so', 'GitOps: Git là sự thật, Argo CD biến nó thành hiện thực'],
  kg_goal: ['Watch Argo CD keep a cluster equal to what Git says.', 'Xem Argo CD giữ cluster đúng như Git nói.'],
  kg_s1: ['Sync a commit', 'Đồng bộ một commit'], kg_s2: ['Catch drift', 'Bắt drift'], kg_s3: ['Roll back', 'Rollback'],
  kg_git: ['Git repo', 'Git repo'], kg_argo: ['Argo CD', 'Argo CD'], kg_cluster: ['Cluster', 'Cluster'],
  kg_pulls: ['pulls', 'kéo về'], kg_applies: ['applies', 'áp dụng'],
  kg_sync: ['Sync', 'Sync'], kg_health: ['Health', 'Health'],
  kg_Synced: ['Synced', 'Synced'], kg_OutOfSync: ['OutOfSync', 'OutOfSync'],
  kg_Healthy: ['Healthy', 'Healthy'], kg_Progressing: ['Progressing', 'Progressing'], kg_Degraded: ['Degraded', 'Degraded'],
  kg_b_commit: ['Commit: image v2', 'Commit: image v2'], kg_b_sync: ['Sync', 'Sync'], kg_b_drift: ['kubectl scale → 5 (hand edit)', 'kubectl scale → 5 (sửa tay)'],
  kg_b_heal: ['Self-heal', 'Self-heal'], kg_b_revert: ['git revert', 'git revert'], kg_b_bad: ['💥 Push typo tag v2-typo', '💥 Push tag gõ sai v2-typo'],
  kg_b_fix: ['git revert (fix it)', 'git revert (sửa lại)'],
  kg_head: ['HEAD', 'HEAD'], kg_replicas: ['replicas {n}', 'replicas {n}'], kg_desired: ['wants image {i}, 3 replicas', 'muốn image {i}, 3 replicas'],
  kg_ph_Running: ['Running', 'Chạy'], kg_ph_ImagePullBackOff: ['ImagePullBackOff', 'ImagePullBackOff'], kg_ph_Starting: ['Starting', 'Khởi động'],
  kg_c0: ['Git and cluster agree: both say image v1, 3 replicas. Argo CD is watching both.', 'Git và cluster khớp nhau: cùng image v1, 3 replicas. Argo CD đang theo dõi cả hai.'],
  kg_c1: ['A new commit in Git: the repo now says v2 but the cluster still runs v1, so Argo CD shows <b>OutOfSync</b>.', 'Commit mới trong Git: repo giờ nói v2 nhưng cluster vẫn chạy v1, nên Argo CD hiện <b>OutOfSync</b>.'],
  kg_c2: ['<b>Sync</b> applies Git to the cluster: Pods roll to v2 and the status turns Synced + Healthy.', '<b>Sync</b> áp Git vào cluster: Pod chuyển sang v2 và trạng thái thành Synced + Healthy.'],
  kg_c3: ['Someone scaled to 5 by hand. That is <b>drift</b>: the live cluster no longer equals Git.', 'Ai đó scale thành 5 bằng tay. Đó là <b>drift</b>: cluster thật không còn bằng Git.'],
  kg_c4: ['<b>Self-heal</b> reverts the hand edit: Argo CD scales back to the 3 replicas Git declares.', '<b>Self-heal</b> hoàn tác sửa tay: Argo CD scale về 3 replicas như Git khai báo.'],
  kg_c5: ['Rollback is just <b>git revert</b>: Git now says v1 again, so the cluster is OutOfSync.', 'Rollback chỉ là <b>git revert</b>: Git lại nói v1, nên cluster OutOfSync.'],
  kg_c6: ['Sync again: the cluster goes back to v1. The history in Git is the audit log.', 'Sync lần nữa: cluster về v1. Lịch sử Git là nhật ký kiểm toán.'],
  kg_cbad: ['Argo CD synced the typo tag: the new Pod cannot pull the image, old Pods keep serving.', 'Argo CD đã sync tag gõ sai: Pod mới không pull được image, Pod cũ vẫn phục vụ.'],
  kg_cfix: ['git revert restored v1 and Argo CD synced it: Healthy again.', 'git revert khôi phục v1 và Argo CD đã sync: lại Healthy.'],
  kg_x_bad: ['Sync means live matches Git; Health means Pods work. They are independent.', 'Sync: live khớp Git. Health: Pod chạy được. Hai thứ độc lập.'],
  kg_q: ['Git has the typo tag and Argo CD synced it. What does Argo CD show?', 'Git có tag gõ sai và Argo CD đã sync. Argo CD hiện gì?'],
  kg_q_a: ['Synced + Healthy', 'Synced + Healthy'], kg_q_b: ['Synced but Degraded', 'Synced nhưng Degraded'], kg_q_c: ['OutOfSync', 'OutOfSync'],
  kg_n_wait: ['Watch Argo CD work…', 'Xem Argo CD làm việc…'],
  kg_n: ['Click <b>{b}</b> under the {w}.', 'Bấm <b>{b}</b> dưới ô {w}.'],
  kg_d_Git: ['Source of truth: the desired state, with full history.', 'Nguồn sự thật: trạng thái mong muốn, kèm lịch sử.'],
  kg_d_Argo: ['Agent in the cluster: pulls Git and makes live match.', 'Agent trong cluster: kéo Git về và làm live khớp.'],
  kg_d_OutOfSync: ['Live state differs from Git.', 'Trạng thái live khác Git.'],
  kg_d_Synced: ['Live state equals Git.', 'Trạng thái live bằng Git.'],
  kg_d_Health: ['Are the Pods actually working? Independent of sync.', 'Pod có thật sự chạy? Độc lập với sync.'],
  kg_d_Drift: ['A live change not in Git. Self-heal reverts it.', 'Thay đổi live không có trong Git. Self-heal hoàn tác nó.'],
  kg_d_Cluster: ['Where Pods run. Argo CD applies Git here.', 'Nơi Pod chạy. Argo CD áp Git vào đây.'],
})

VIZ['k8s-gitops'] = function(el){
  const IDS = ['a1f', 'b2c', 'c3d', 'd4e', 'e5f', 'f60', '07a']
  let S, auto = null
  const score = { a: 0, b: 0 }
  const fresh = () => { S = { sub: 0, commits: [{ id: 'a1f', img: 'v1', msg: 'initial' }], live: { spec: { img: 'v1', n: 3 }, pods: [0, 1, 2].map(() => ({ img: 'v1', st: 'Running' })), health: 'Healthy' }, busy: false, pred: null, ban: null, cap: t('kg_c0'), nid: 1, arrow: null, intro: null, flash: null, bad: false } }
  const demo = () => !!(auto && auto.running())
  const after = (ms, fn) => { const s = S; later(el, ms, () => { if (S === s) fn() }) }
  const head = () => S.commits[S.commits.length - 1]
  const synced = () => S.live.spec.n === 3 && S.live.spec.img === head().img
  const addCommit = (img, msg) => { S.commits.push({ id: IDS[S.nid++ % IDS.length], img, msg }) }

  function applyHead(done){
    S.busy = true; S.arrow = 'ga2'
    const h = head().img, bad = /typo/.test(h)
    S.live.spec = { img: h, n: 3 }; S.live.health = 'Progressing'
    S.live.pods = S.live.pods.filter(p => p.st === 'Running').slice(0, 3); draw()
    let i = 0
    const stepf = () => {
      if (i >= (bad ? 1 : 3)) { S.live.health = bad ? 'Degraded' : 'Healthy'; S.busy = false; S.arrow = null; draw(); done && done(); return }
      if (bad) S.live.pods.push({ img: h, st: 'ImagePullBackOff' })   // surge Pod: old ones stay until it is Ready
      else S.live.pods[i] = { img: h, st: 'Running' }
      i++
      draw(); after(1300, stepf)
    }
    after(1000, stepf)
  }
  const act = {
    commit(){ addCommit('v2', 'image v2'); S.sub = 1; S.cap = t('kg_c1'); S.arrow = 'ga1'; S.flash = '[data-k="git"]'; S.intro = 'OutOfSync' },
    sync(){ S.cap = t(S.sub === 1 ? 'kg_c2' : 'kg_c6'); S.sub = S.sub + 1; S.flash = '[data-k="cl"]'; applyHead() },
    drift(){ S.live.spec.n = 5; S.live.pods.push({ img: head().img, st: 'Running', ex: 1 }, { img: head().img, st: 'Running', ex: 1 }); S.sub = 3; S.cap = t('kg_c3'); S.flash = '[data-k="cl"]'; S.intro = 'Drift' },
    heal(){ S.live.spec.n = 3; S.live.pods = S.live.pods.slice(0, 3).map(p => ({ img: p.img, st: p.st })); S.sub = 4; S.cap = t('kg_c4'); S.arrow = 'ga2'; S.flash = '[data-k="cl"]'; after(900, () => { S.arrow = null; draw() }) },
    revert(){ addCommit('v1', 'revert v2'); S.sub = 5; S.cap = t('kg_c5'); S.arrow = 'ga1'; S.flash = '[data-k="git"]' },
    bad(){ S.pred = 'bad'; S.ban = null },
    fix(){ addCommit('v1', 'revert v2-typo'); S.cap = t('kg_cfix'); S.sub = 9; applyHead() },
  }
  function runBad(pick){
    S.pred = null; S.ban = null
    addCommit('v2-typo', 'image v2-typo'); S.cap = t('kg_cbad'); S.sub = 8
    applyHead(() => { S.ban = banHTML(pick === 'b' ? 'ok' : 'warn', verdict(score, pick === 'b') + t('kg_x_bad')); draw() })
  }

  const btn = (a, label, prim, cls) => `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${a}"${prim ? ' data-primary' : ''}>${label}</button>`
  function valid(){   // [action, label, box] the one action allowed now, or null
    if (S.busy || S.pred) return null
    return ({ 0: ['commit', 'kg_b_commit', 'git'], 1: ['sync', 'kg_b_sync', 'argo'], 2: ['drift', 'kg_b_drift', 'cl'], 3: ['heal', 'kg_b_heal', 'argo'], 4: ['revert', 'kg_b_revert', 'git'], 5: ['sync', 'kg_b_sync', 'argo'], 6: ['bad', 'kg_b_bad', 'git'], 8: ['fix', 'kg_b_fix', 'git'] })[S.sub] || null
  }
  function podH(p){
    const c = p.st === 'Running' ? 'ok' : 'bad'
    return `<div class="vzk-gp ${c}${p.ex ? ' ex' : ''}">${p.img}<small>${t('kg_ph_' + p.st)}</small></div>`
  }
  function draw(){
    const v = valid(), sy = synced(), hd = head()
    const ctl = box => v && v[2] === box ? `<div class="vzk-ctl">${btn(v[0], t(v[1]), true, v[0] === 'bad' ? 'vzk-brk' : '')}</div>` : ''
    const sub = S.sub
    const git = `<div class="vzk-box vzk-gb vzk-git" data-k="git"><div class="vzk-bh"><span class="vzk-kind" data-term="Git">${t('kg_git')}</span></div>
      ${S.commits.slice(-3).reverse().map((c, i) => `<div class="vzk-cm${i === 0 ? ' head' : ''}">${i === 0 ? `<span class="vzk-chip ok">${t('kg_head')}</span>` : ''}${c.id} · image: ${c.img}</div>`).join('')}${ctl('git')}</div>`
    const argo = `<div class="vzk-box vzk-gb vzk-argo" data-k="argo"><div class="vzk-bh"><span class="vzk-kind" data-term="Argo">${t('kg_argo')}</span></div>
      <div><span class="vzk-chip" data-term="${sy ? 'Synced' : 'OutOfSync'}">${t('kg_sync')}: ${sy ? '✅ ' : '⚠️ '}${t(sy ? 'kg_Synced' : 'kg_OutOfSync')}</span></div>
      <div><span class="vzk-chip ${S.live.health === 'Healthy' ? 'ok' : S.live.health === 'Degraded' ? 'no' : ''}" data-term="Health">${t('kg_health')}: ${S.live.health === 'Healthy' ? '✅ ' : S.live.health === 'Degraded' ? '❌ ' : '⏳ '}${t('kg_' + S.live.health)}</span></div>
      <div class="vzk-pm">${t('kg_desired', { i: hd.img })}</div>${ctl('argo')}</div>`
    const cl = `<div class="vzk-box vzk-gb vzk-cl" data-k="cl"><div class="vzk-bh"><span class="vzk-kind" data-term="Cluster">${t('kg_cluster')}</span><span class="vzk-cnt">${t('kg_replicas', { n: S.live.spec.n })}</span></div>
      ${S.live.spec.n > 3 ? `<span class="vzk-chip no" data-term="Drift">drift: +${S.live.spec.n - 3}</span>` : ''}
      <div>${S.live.pods.map(podH).join('')}</div>${ctl('cl')}</div>`
    const body = `<div class="vzk-gt">${git}<div class="vzk-ga${S.arrow === 'ga1' ? ' on' : ''}">${t('kg_pulls')}</div>${argo}<div class="vzk-ga${S.arrow === 'ga2' ? ' on' : ''}">${t('kg_applies')}</div>${cl}</div>`
    let tail = ''
    if (S.pred) tail += predHTML(t('kg_q'), ['a', 'b', 'c'].map(k => ({ k, label: t('kg_q_' + k) })))
    tail += S.ban || ''
    if (S.busy) tail += `<div class="vzk-ctl"><span class="vzk-wait">⏳ ${t('kg_n_wait')}</span></div>`
    el.querySelector('.vzk-d').innerHTML = body + tail
    vzSteps(el, ['kg_s1', 'kg_s2', 'kg_s3'].map(k => t(k)), Math.min(3, Math.floor(sub / 2)))
    showScore(el, score)
    vzCaption(el, S.cap)
    guide()
    if (S.flash) { flashAll(el, S.flash); S.flash = null }
    if (S.intro) { const a = el.querySelector('[data-term="' + S.intro + '"]'); S.intro = null; if (a) bubble(el, a, termHTML('kg', a.getAttribute('data-term'))) }
  }
  function guide(){
    const v = valid(), sub = S.sub
    if (!demo()) {
      let nx
      if (S.busy) nx = t('kg_n_wait')
      else if (S.pred) nx = t('kb_next_pick')
      else if (v && sub <= 5) nx = t('kg_n', { b: t(v[1]), w: t('kg_' + { git: 'git', argo: 'argo', cl: 'cluster' }[v[2]]) })
      else if (v && sub === 6) nx = t('kb_pickbreak')
      else if (v && sub === 8) nx = t('kg_n', { b: t(v[1]), w: t('kg_git') })
      else nx = t('kb_again')
      vzNext(el, '<span>' + nx + '</span>')
    }
    vzPrimary(el, '[data-primary]')
  }

  el.innerHTML = mountShell(t('kg_title'), t('kg_goal'), '')
  el.addEventListener('click', ev => {
    const tg = ev.target; if (!tg || !tg.closest) return
    const b = tg.closest('button')
    if (b && el.contains(b)) {
      hideBubble(el)
      const a = b.getAttribute('data-act'), pk = b.getAttribute('data-pick')
      if (b.getAttribute('data-vz') === 'reset') { if (auto) auto.stop(); fresh(); draw(); return }
      if (pk) return runBad(pk)
      if (a && act[a] && !S.busy) { act[a](); draw() }
      return
    }
    const tm = tg.closest('[data-term]')
    if (tm) bubble(el, tm, termHTML('kg', tm.getAttribute('data-term'))); else hideBubble(el)
  })
  fresh(); draw()
  const seq = ['commit', 'sync', 'drift', 'heal', 'revert', 'sync']
  const idle = () => new Promise(res => { const f = () => (!S.busy || !el.isConnected) ? res() : setTimeout(f, 200); f() })
  auto = vzAutoplay(el, seq.map(a => ({ run(){ if (S.busy) return false; act[a](); draw(); return idle().then(draw) } })), { reset(){ fresh(); draw() }, onStop(){ guide() } })
}

})()
