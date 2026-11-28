// ── Kubernetes simulations (weeks infra-w9b and infra-w13) ──
// VIZ['k8s-cluster']  progressive layers: Pod → ReplicaSet → Deployment → Service → Ingress → Config/Namespace
// VIZ['k8s-request']  capstone: control loop · concept map · request path with faults · diagnose
// VIZ['k8s-gitops']   bootstrap (app-of-apps) · sync · drift/self-heal · rollback via git revert · pull vs push
;(function(){

function reg(o){ const en = {}, vi = {}; Object.keys(o).forEach(k => { en[k] = o[k][0]; vi[k] = o[k][1] }); vzI18n(en, vi) }
function onClick(el, fn){ el.addEventListener('click', e => { const b = e.target && e.target.closest ? e.target.closest('button') : null; if (b && el.contains(b)) fn(b) }) }

// Play/pause runner around vzTick; stepFn returns false to stop.
function runner(el, stepFn, baseMs){
  let id = null, speed = 'normal'
  const label = () => { const b = el.querySelector('[data-vz="play"]'); if (b) b.textContent = id !== null ? t('vz_pause') : t('vz_play') }
  const stop = () => { if (id !== null) clearInterval(id); id = null; label() }
  const start = () => { if (id !== null) clearInterval(id); id = vzTick(el, () => { if (stepFn() === false) stop() }, vzSpeedMs(baseMs, speed)); label() }
  return {
    toggle(){ id !== null ? stop() : start() }, stop,
    speed(s, b){ speed = s; el.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b)); if (id !== null) start() },
  }
}

const BOX = 'border:1.5px solid var(--border2);border-radius:8px;padding:6px 9px;background:var(--bg2);font-size:12px;line-height:1.5'
const ROW = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0'
const MONO = 'font-family:ui-monospace,Menlo,Consolas,monospace'
const btn = (act, label, arg, cls) => `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${act}"${arg !== undefined ? ` data-arg="${vzEsc(arg)}"` : ''}>${label}</button>`
const chip = (label, on) => `<span class="vz-chip" style="${on ? 'background:var(--accent);color:#fff;border-color:var(--accent)' : ''}">${label}</span>`
const tone = k => ({ ok: 'var(--green)', bad: 'var(--red)', warn: 'var(--amber)', info: 'var(--blue)', mute: 'var(--hint)' }[k] || 'var(--border2)')

// =====================================================================
// 1) k8s-cluster
// =====================================================================
reg({
  k8sc_title: ['Kubernetes, one layer at a time', 'Kubernetes, từng lớp một'],
  k8sc_try: ['Layer 1: delete the Pod. Layer 2: delete a Pod again, then press Step a few times (or Play).', 'Lớp 1: xoá Pod. Lớp 2: xoá một Pod nữa rồi bấm Bước vài lần (hoặc Chạy).'],
  k8sc_expect: ['At layer 1 the Pod is simply gone. From layer 2 on, a controller sees “desired 3, actual 2” and creates a replacement, with a new name and a new IP.', 'Ở lớp 1, Pod mất hẳn. Từ lớp 2, controller thấy “desired 3, actual 2” và tạo Pod thay thế, với tên mới và IP mới.'],
  k8sc_L1: ['1 · Pod', '1 · Pod'], k8sc_L2: ['2 · ReplicaSet', '2 · ReplicaSet'], k8sc_L3: ['3 · Deployment', '3 · Deployment'],
  k8sc_L4: ['4 · Service', '4 · Service'], k8sc_L5: ['5 · Ingress', '5 · Ingress'], k8sc_L6: ['6 · Config & Namespace', '6 · Config & Namespace'],
  k8sc_i1: ['A <b>Pod</b> is one or more containers that run together on one node and share one IP. This Pod has no owner. Delete it, or create another one and press Step to watch the scheduler and kubelet work.', '<b>Pod</b> là một hoặc vài container chạy cùng nhau trên một node và dùng chung một IP. Pod này không có owner. Hãy xoá nó, hoặc tạo Pod mới rồi bấm Bước để xem scheduler và kubelet làm việc.'],
  k8sc_i2: ['A <b>ReplicaSet</b> keeps N Pods with a matching label alive. Delete a Pod or scale, then press <b>Step</b> to run one control loop. Then edit the template image: do the running Pods change?', '<b>ReplicaSet</b> giữ cho N Pod có label khớp luôn sống. Xoá một Pod hoặc scale, rồi bấm <b>Bước</b> để chạy một vòng control loop. Sau đó sửa image trong template: các Pod đang chạy có đổi không?'],
  k8sc_i3: ['A <b>Deployment</b> owns ReplicaSets. A new image creates a new ReplicaSet that scales up while the old one scales down (here maxSurge 1, maxUnavailable 0). The old ReplicaSet stays at 0 for rollback. Try the bad image, then roll back.', '<b>Deployment</b> sở hữu các ReplicaSet. Đổi image sẽ tạo ReplicaSet mới, scale lên trong khi cái cũ scale xuống (ở đây maxSurge 1, maxUnavailable 0). ReplicaSet cũ được giữ ở 0 để rollback. Thử image lỗi, rồi rollback.'],
  k8sc_i4: ['Pods come and go and get a new IP each time. A <b>Service</b> keeps one stable address and forwards to the Ready Pods its <b>label selector</b> matches (its endpoints). Delete a Pod, send requests, then break the selector.', 'Pod sinh ra rồi mất đi và mỗi lần lại có IP mới. <b>Service</b> giữ một địa chỉ cố định và chuyển request tới các Pod Ready mà <b>label selector</b> của nó khớp (endpoints). Xoá một Pod, gửi request, rồi làm hỏng selector.'],
  k8sc_i5: ['An <b>Ingress</b> is only a list of HTTP rules (host + path → Service). An <b>ingress controller</b>, a proxy running in its own Pods, reads those rules and does the routing. Send each request, then remove the controller.', '<b>Ingress</b> chỉ là danh sách rule HTTP (host + path → Service). <b>Ingress controller</b>, một proxy chạy trong Pod riêng, đọc các rule đó và thực hiện việc định tuyến. Gửi từng request, rồi gỡ controller.'],
  k8sc_i6: ['Everything here lives in a <b>Namespace</b> (<code>shop</code>). Settings come from a <b>ConfigMap</b>, credentials from a <b>Secret</b>. Edit the ConfigMap: env vars in running Pods do not change until the Pods are recreated.', 'Mọi thứ ở đây nằm trong một <b>Namespace</b> (<code>shop</code>). Cấu hình lấy từ <b>ConfigMap</b>, thông tin đăng nhập lấy từ <b>Secret</b>. Sửa ConfigMap: env var trong Pod đang chạy không đổi cho tới khi Pod được tạo lại.'],
  k8sc_b_next: ['Next layer ▸', 'Lớp tiếp ▸'],
  k8sc_b_create: ['Create bare Pod', 'Tạo Pod trần'], k8sc_b_del: ['✕ delete', '✕ xoá'], k8sc_b_relabel: ['relabel → debug', 'đổi label → debug'],
  k8sc_b_scaledn: ['Scale −', 'Scale −'], k8sc_b_scaleup: ['Scale +', 'Scale +'],
  k8sc_b_rsimg: ['Edit ReplicaSet template → nginx:1.27', 'Sửa template ReplicaSet → nginx:1.27'],
  k8sc_b_img: ['Set image {i}', 'Đặt image {i}'], k8sc_b_bad: ['⚠ Set bad image (typo)', '⚠ Đặt image lỗi (gõ sai)'],
  k8sc_b_undo: ['Rollback (rollout undo)', 'Rollback (rollout undo)'], k8sc_b_rs5: ['Scale the ReplicaSet directly to 5', 'Scale thẳng ReplicaSet lên 5'],
  k8sc_b_req: ['Send request to Service', 'Gửi request tới Service'], k8sc_b_break: ['⚠ Break selector', '⚠ Làm hỏng selector'], k8sc_b_fix: ['Fix selector', 'Sửa selector'],
  k8sc_b_ctrl_off: ['⚠ Remove ingress controller', '⚠ Gỡ ingress controller'], k8sc_b_ctrl_on: ['Install ingress controller', 'Cài ingress controller'],
  k8sc_b_cm: ['Edit ConfigMap GREETING', 'Sửa ConfigMap GREETING'], k8sc_b_restart: ['kubectl rollout restart', 'kubectl rollout restart'], k8sc_b_decode: ['Decode Secret (base64)', 'Giải mã Secret (base64)'],
  k8sc_unsched: ['Not scheduled yet', 'Chưa được xếp lịch'], k8sc_nopods: ['no Pods', 'không có Pod'],
  k8sc_owner: ['owner', 'owner'], k8sc_owner_none: ['none (bare Pod)', 'không có (Pod trần)'],
  k8sc_ep: ['endpoint', 'endpoint'], k8sc_hit: ['← this request', '← request này'], k8sc_stale: ['stale', 'cũ'],
  k8sc_ph_Pending: ['… Pending', '… Pending'], k8sc_ph_Creating: ['… ContainerCreating', '… ContainerCreating'], k8sc_ph_Running: ['✓ Running · Ready', '✓ Running · Ready'],
  k8sc_ph_ImagePullBackOff: ['✗ ImagePullBackOff', '✗ ImagePullBackOff'], k8sc_ph_Terminating: ['⌛ Terminating', '⌛ Terminating'],
  k8sc_rs_line: ['desired {d} · current {c} · ready {r}', 'desired {d} · hiện có {c} · ready {r}'],
  k8sc_rs_old: ['old, kept at 0 for rollback', 'cũ, giữ ở 0 để rollback'],
  k8sc_dep_line: ['replicas {n} · image {i} · revision {v}', 'replicas {n} · image {i} · revision {v}'],
  k8sc_dep_ok: ['✓ Rollout complete: every replica updated and available', '✓ Rollout xong: mọi replica đã cập nhật và sẵn sàng'],
  k8sc_dep_prog: ['… Progressing: {u}/{n} updated replicas ready', '… Đang tiến hành: {u}/{n} replica mới đã Ready'],
  k8sc_dep_stuck: ['✗ Stuck: the new Pods never become Ready. A real cluster marks ProgressDeadlineExceeded after progressDeadlineSeconds (default 600 s) but does not roll back by itself.', '✗ Kẹt: Pod mới không bao giờ Ready. Cluster thật sẽ đánh dấu ProgressDeadlineExceeded sau progressDeadlineSeconds (mặc định 600 s) nhưng không tự rollback.'],
  k8sc_loop_h: ['Control loop: desired vs actual', 'Control loop: desired so với actual'],
  k8sc_loop_none: ['No controller owns this Pod: nothing compares desired with actual.', 'Không controller nào sở hữu Pod này: không ai so sánh desired với actual.'],
  k8sc_loop_rs: ['{rs}: desired {d}, actual {a}', '{rs}: desired {d}, actual {a}'],
  k8sc_loop_up: ['→ next loop creates {n}', '→ vòng sau sẽ tạo {n}'], k8sc_loop_dn: ['→ next loop deletes {n}', '→ vòng sau sẽ xoá {n}'], k8sc_loop_ok: ['→ nothing to do', '→ không cần làm gì'],
  k8sc_loop_last: ['Last loop:', 'Vòng vừa rồi:'],
  k8sc_actor_kubelet: ['kubelet', 'kubelet'], k8sc_actor_scheduler: ['scheduler', 'scheduler'], k8sc_actor_rs: ['replicaset-controller', 'replicaset-controller'],
  k8sc_actor_dep: ['deployment-controller', 'deployment-controller'], k8sc_actor_all: ['controllers', 'controllers'],
  k8sc_l_stopped: ['{p} stopped and removed', '{p} đã dừng và bị xoá'], k8sc_l_running: ['{p} Running, IP {ip}', '{p} Running, IP {ip}'],
  k8sc_l_pulling: ['pulling {i} for {p}', 'đang pull {i} cho {p}'], k8sc_l_pullfail: ['cannot pull {i} for {p} → ImagePullBackOff', 'không pull được {i} cho {p} → ImagePullBackOff'],
  k8sc_l_bind: ['placed {p} on {n}', 'đặt {p} lên {n}'],
  k8sc_l_create: ['{rs} wants {d}, sees {a} → creates {n} Pod(s)', '{rs} muốn {d}, thấy {a} → tạo {n} Pod'],
  k8sc_l_delete: ['{rs} wants {d}, sees {a} → deletes {n} Pod(s)', '{rs} muốn {d}, thấy {a} → xoá {n} Pod'],
  k8sc_l_newrs: ['template changed → created ReplicaSet {rs} ({i})', 'template đổi → tạo ReplicaSet {rs} ({i})'],
  k8sc_l_scale: ['scaled {rs} to {d}', 'scale {rs} về {d}'],
  k8sc_l_steady: ['desired = actual, nothing to do (still watching)', 'desired = actual, không có gì để làm (vẫn đang theo dõi)'],
  k8sc_l_paused: ['press Step to run one loop', 'bấm Bước để chạy một vòng'],
  k8sc_m_layer: ['Layer {n}. Read the hint above the canvas, then use the buttons.', 'Lớp {n}. Đọc gợi ý phía trên, rồi dùng các nút.'],
  k8sc_m_bare_del: ['Bare Pod {p} deleted. No controller owns it, so nothing will ever recreate it. This is why you never run bare Pods in production.', 'Đã xoá Pod trần {p}. Không controller nào sở hữu nó nên sẽ không ai tạo lại. Đây là lý do không bao giờ chạy Pod trần trên production.'],
  k8sc_m_bare_new: ['Created a bare Pod object (just a record in the API). Press Step: the scheduler picks a node, then that node’s kubelet starts it.', 'Đã tạo một object Pod trần (chỉ là bản ghi trong API). Bấm Bước: scheduler chọn node, rồi kubelet trên node đó khởi động nó.'],
  k8sc_m_del: ['Deleted {p}. Actual is now below desired. Press Step (or Play) and let the controller close the gap.', 'Đã xoá {p}. Actual giờ thấp hơn desired. Bấm Bước (hoặc Chạy) để controller bù lại.'],
  k8sc_m_scale: ['Desired replicas = {d}. Press Step: the controller compares and acts.', 'Desired replicas = {d}. Bấm Bước: controller so sánh rồi hành động.'],
  k8sc_m_rsimg: ['The ReplicaSet template now says nginx:1.27, yet the running Pods keep their old image. A ReplicaSet only counts Pods; it never updates them. Delete one Pod: its replacement gets the new image. Rolling out a change is the Deployment’s job.', 'Template của ReplicaSet giờ là nginx:1.27, nhưng các Pod đang chạy vẫn giữ image cũ. ReplicaSet chỉ đếm Pod, không bao giờ cập nhật chúng. Xoá một Pod: Pod thay thế sẽ có image mới. Việc rollout thay đổi là của Deployment.'],
  k8sc_m_img: ['Deployment template changed to {i}. Press Step repeatedly: new ReplicaSet +1, wait until that Pod is Ready, old ReplicaSet −1, repeat.', 'Template của Deployment đổi sang {i}. Bấm Bước nhiều lần: ReplicaSet mới +1, chờ Pod đó Ready, ReplicaSet cũ −1, lặp lại.'],
  k8sc_m_same: ['The template already uses {i}: no change, so no rollout.', 'Template đã dùng {i}: không có thay đổi nên không có rollout.'],
  k8sc_m_bad: ['Image {i} does not exist. Step a few times: the new Pod cannot pull, and because maxUnavailable is 0 the old Pods keep serving. Then press Rollback.', 'Image {i} không tồn tại. Bấm Bước vài lần: Pod mới không pull được, và vì maxUnavailable là 0 nên Pod cũ vẫn phục vụ. Sau đó bấm Rollback.'],
  k8sc_m_undo: ['kubectl rollout undo: the template goes back to {i}. Its old ReplicaSet still exists, so it is simply scaled back up and the broken one scaled down.', 'kubectl rollout undo: template quay về {i}. ReplicaSet cũ của nó vẫn còn nên chỉ cần scale lên lại, còn cái lỗi bị scale xuống.'],
  k8sc_m_undo_none: ['Nothing to roll back to yet: change the image first.', 'Chưa có gì để rollback: hãy đổi image trước.'],
  k8sc_m_rs5: ['You scaled the ReplicaSet directly to 5 and it reacted at once. Press Step: its owner, the Deployment, sets it back to {n}. Change the owner, not the owned object.', 'Bạn scale thẳng ReplicaSet lên 5 và nó phản ứng ngay. Bấm Bước: owner của nó là Deployment sẽ đặt lại về {n}. Hãy sửa owner, đừng sửa object bị sở hữu.'],
  k8sc_m_req_ok: ['Request to Service web ({ip}) → forwarded to {p} ({pip}). Same Service address, whichever Pod answers.', 'Request tới Service web ({ip}) → chuyển tới {p} ({pip}). Địa chỉ Service không đổi, Pod nào trả lời cũng được.'],
  k8sc_m_req_none: ['Request to web ({ip}) fails: the Service has no endpoints (no Ready Pod matches app={s}). Inside the cluster this looks like connection refused or a timeout.', 'Request tới web ({ip}) thất bại: Service không có endpoint (không Pod Ready nào khớp app={s}). Trong cluster bạn sẽ thấy connection refused hoặc timeout.'],
  k8sc_m_break: ['Selector changed to app=wbe (a typo). The Pods are healthy, but the Service matches none of them: endpoints are empty.', 'Selector đổi thành app=wbe (gõ sai). Pod vẫn khoẻ nhưng Service không khớp Pod nào: endpoints rỗng.'],
  k8sc_m_fix: ['Selector back to app=web: endpoints fill again on their own.', 'Selector về lại app=web: endpoints tự đầy lại.'],
  k8sc_m_relabel: ['{p} relabelled app=debug. The Service drops it from its endpoints and the ReplicaSet stops counting it, so the next loop creates a replacement. The old Pod keeps running, orphaned: a handy way to debug a live Pod without traffic.', '{p} được đổi label thành app=debug. Service bỏ nó khỏi endpoints và ReplicaSet không đếm nó nữa, nên vòng sau sẽ tạo Pod thay thế. Pod cũ vẫn chạy, mồ côi: cách hay để debug một Pod thật mà không có traffic.'],
  k8sc_m_ing_ok: ['{req} → rule {rule} → Service {svc} → {p}: 200 OK', '{req} → rule {rule} → Service {svc} → {p}: 200 OK'],
  k8sc_m_ing_404: ['{req} → no rule matches this host + path → the ingress controller answers 404 itself.', '{req} → không rule nào khớp host + path này → ingress controller tự trả 404.'],
  k8sc_m_ing_503: ['{req} → rule {rule} → Service {svc} has no endpoints → 503 from the ingress controller.', '{req} → rule {rule} → Service {svc} không có endpoint → ingress controller trả 503.'],
  k8sc_m_ing_down: ['{req} → nothing answers. The Ingress object still exists, but no controller acts on it. An Ingress without a controller does nothing.', '{req} → không ai trả lời. Object Ingress vẫn còn, nhưng không controller nào xử lý nó. Ingress mà không có controller thì không làm gì cả.'],
  k8sc_m_ctrl_off: ['Ingress controller removed. The Ingress rules are still stored in the API. Try a request.', 'Đã gỡ ingress controller. Rule Ingress vẫn được lưu trong API. Thử gửi request.'],
  k8sc_m_ctrl_on: ['Ingress controller running again: it watches Ingress objects and reconfigures its proxy.', 'Ingress controller chạy lại: nó theo dõi các object Ingress và cấu hình lại proxy.'],
  k8sc_m_cm: ['ConfigMap now says GREETING={v}. Containers read env vars only at start, so running Pods still have the old value. Files mounted from a ConfigMap refresh after a delay; env vars never do.', 'ConfigMap giờ là GREETING={v}. Container chỉ đọc env var lúc khởi động nên Pod đang chạy vẫn giữ giá trị cũ. File mount từ ConfigMap sẽ cập nhật sau một lúc; env var thì không bao giờ.'],
  k8sc_m_restart: ['rollout restart writes a timestamp annotation into the Pod template → new ReplicaSet → new Pods read the current ConfigMap. Press Step.', 'rollout restart ghi một annotation thời gian vào Pod template → ReplicaSet mới → Pod mới đọc ConfigMap hiện tại. Bấm Bước.'],
  k8sc_m_decode: ['Decoded: “{v}”. A Secret is base64-encoded, not encrypted. Anyone allowed to read the Secret, or etcd without encryption at rest, can read it. Protect it with RBAC and encryption at rest.', 'Đã giải mã: “{v}”. Secret chỉ được mã hoá base64, không phải encrypt. Ai có quyền đọc Secret, hoặc đọc etcd khi chưa bật encryption at rest, đều đọc được. Hãy bảo vệ bằng RBAC và encryption at rest.'],
  k8sc_svc_line: ['ClusterIP {ip} · selector app={s} · port 80 → targetPort 80', 'ClusterIP {ip} · selector app={s} · port 80 → targetPort 80'],
  k8sc_svc_eps: ['Endpoints:', 'Endpoints:'],
  k8sc_ing_ctrl: ['ingress controller (proxy Pods)', 'ingress controller (Pod proxy)'], k8sc_ing_off: ['no ingress controller installed', 'chưa cài ingress controller'],
  k8sc_ing_rules: ['Ingress shop: rules', 'Ingress shop: các rule'],
  k8sc_ns: ['namespace: shop', 'namespace: shop'],
  k8sc_restart: ['restart {n}', 'restart {n}'], k8sc_owns: ['owns ↓', 'sở hữu ↓'], k8sc_routes: ['routes to Service ↓', 'định tuyến tới Service ↓'],
  k8sc_selects: ['selects Pods by label app={s} ↓', 'chọn Pod theo label app={s} ↓'], k8sc_loop_dep: ['Deployment web: replicas {n}, template {i}', 'Deployment web: replicas {n}, template {i}'],
})

VIZ['k8s-cluster'] = function(el){
  el.innerHTML = vzShell(t('k8sc_title'), `<div data-k8s="root"></div>${vzControls({ play: true, step: true, speed: true })}`, t('k8sc_try'), t('k8sc_expect'))
  const root = el.querySelector('[data-k8s="root"]')
  const SUF = 'bcdfghjklmnpqrstvwxz2456789'
  const IMGS = ['nginx:1.26', 'nginx:1.27']
  let S

  const hash = tpl => { let h = 7; for (const c of tpl) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 0xfffff).toString(16).padStart(5, '0') }
  const sfx = () => { S.seq++; let n = S.seq * 7919 + 13, s = ''; for (let i = 0; i < 5; i++) { s += SUF[n % SUF.length]; n = Math.floor(n / SUF.length) + i * 5 } return s }
  const ipFor = node => { S.ip++; return (node === 'node-a' ? '10.244.1.' : '10.244.2.') + (10 + S.ip) }
  const onNode = n => S.pods.filter(p => p.node === n).length
  const tplOf = d => d.image + '|' + d.gen
  const live = p => p.phase !== 'Terminating'

  function mkRS(tpl, desired){ const r = { name: S.dep ? 'web-' + hash(tpl) : 'web-rs', tpl, desired }; S.rs.push(r); return r }
  function mkPod(owner, tpl, running){
    const p = { id: ++S.pid, name: owner ? owner + '-' + sfx() : (S.pid === 1 ? 'web' : 'web-' + sfx()), owner, image: tpl.split('|')[0],
      phase: 'Pending', node: null, ip: null, label: 'web', cfg: S.cfg ? S.cfg.value : null }
    if (running) { p.node = onNode('node-a') <= onNode('node-b') ? 'node-a' : 'node-b'; p.phase = 'Running'; p.ip = ipFor(p.node) }
    S.pods.push(p); return p
  }
  function fresh(layer){
    S = { layer, seq: 0, pid: 0, ip: 0, pods: [], rs: [], dep: null, svc: null, ing: null, cfg: null, log: [], msg: t('k8sc_m_layer', { n: layer }), hit: null, rr: 0, res: '' }
    if (layer >= 6) S.cfg = { value: 'hello', shown: false }
    if (layer >= 3) S.dep = { image: IMGS[0], gen: 0, replicas: 3, history: [IMGS[0] + '|0'], ticks: 0 }
    if (layer === 1) mkPod(null, IMGS[0] + '|0', true)
    else { const r = mkRS(IMGS[0] + '|0', 3); for (let i = 0; i < 3; i++) mkPod(r.name, r.tpl, true) }
    if (layer >= 4) S.svc = { ip: '10.96.0.15', broken: false }
    if (layer >= 5) S.ing = { ctrl: true }
  }

  function rsReconcile(r, say){
    const mine = S.pods.filter(p => p.owner === r.name && live(p))
    const diff = r.desired - mine.length
    if (diff > 0) { for (let i = 0; i < diff; i++) mkPod(r.name, r.tpl); say('rs', t('k8sc_l_create', { rs: r.name, d: r.desired, a: mine.length, n: diff })) }
    else if (diff < 0) {
      const rank = p => ({ Pending: 0, ImagePullBackOff: 1, Creating: 2, Running: 3 })[p.phase]
      mine.slice().sort((a, b) => rank(a) - rank(b) || b.id - a.id).slice(0, -diff).forEach(p => { p.phase = 'Terminating' })
      say('rs', t('k8sc_l_delete', { rs: r.name, d: r.desired, a: mine.length, n: -diff }))
    }
  }
  function depReconcile(say){
    const d = S.dep, tpl = tplOf(d)
    let nrs = S.rs.find(r => r.tpl === tpl)
    if (!nrs) { nrs = mkRS(tpl, 0); say('dep', t('k8sc_l_newrs', { rs: nrs.name, i: d.image })) }
    const olds = S.rs.filter(r => r !== nrs)
    const owned = S.pods.filter(p => live(p) && p.owner)
    olds.forEach(r => { // unhealthy old Pods can go at once: they serve nothing
      const bad = owned.filter(p => p.owner === r.name && p.phase !== 'Running').length
      if (bad && r.desired) { r.desired -= Math.min(bad, r.desired); say('dep', t('k8sc_l_scale', { rs: r.name, d: r.desired })) }
    })
    const oldSum = olds.reduce((s, r) => s + r.desired, 0)
    if (oldSum === 0) { if (nrs.desired !== d.replicas) { nrs.desired = d.replicas; say('dep', t('k8sc_l_scale', { rs: nrs.name, d: nrs.desired })) } return }
    const total = nrs.desired + oldSum, maxTotal = d.replicas + 1 // maxSurge 1
    if (nrs.desired < d.replicas && total < maxTotal) { nrs.desired += Math.min(d.replicas - nrs.desired, maxTotal - total); say('dep', t('k8sc_l_scale', { rs: nrs.name, d: nrs.desired })) }
    let k = owned.filter(p => p.phase === 'Running').length - d.replicas // maxUnavailable 0
    for (const r of olds) { if (k <= 0) break; const x = Math.min(k, r.desired); if (x) { r.desired -= x; k -= x; say('dep', t('k8sc_l_scale', { rs: r.name, d: r.desired })) } }
  }
  function tick(){
    const acts = []
    const say = (who, m) => acts.push(`<b>${t('k8sc_actor_' + who)}</b>: ${m}`)
    S.pods.filter(p => !live(p)).forEach(p => say('kubelet', t('k8sc_l_stopped', { p: p.name })))
    S.pods = S.pods.filter(live)
    S.pods.forEach(p => {
      if (p.phase === 'Creating') { p.phase = 'Running'; p.ip = ipFor(p.node); say('kubelet', t('k8sc_l_running', { p: p.name, ip: p.ip })) }
      else if (p.phase === 'Pending' && p.node) {
        if (/typo/.test(p.image)) { p.phase = 'ImagePullBackOff'; say('kubelet', t('k8sc_l_pullfail', { p: p.name, i: p.image })) }
        else { p.phase = 'Creating'; say('kubelet', t('k8sc_l_pulling', { p: p.name, i: p.image })) }
      }
    })
    S.pods.filter(p => p.phase === 'Pending' && !p.node).forEach(p => { const n = onNode('node-a') <= onNode('node-b') ? 'node-a' : 'node-b'; p.node = n; say('scheduler', t('k8sc_l_bind', { p: p.name, n })) })
    if (S.dep) { depReconcile(say); S.dep.ticks++ }
    if (S.layer >= 2) S.rs.forEach(r => rsReconcile(r, say))
    if (!acts.length) say('all', t('k8sc_l_steady'))
    S.log = acts; S.hit = null
    draw(); return true
  }

  // ── derived views ──
  const selector = () => (S.svc && S.svc.broken ? 'wbe' : 'web')
  const endpoints = () => S.pods.filter(p => p.phase === 'Running' && p.label === selector())
  function depStatus(){
    const d = S.dep, nrs = S.rs.find(r => r.tpl === tplOf(d))
    const upd = nrs ? S.pods.filter(p => p.owner === nrs.name && p.phase === 'Running').length : 0
    const oldLeft = S.rs.some(r => r !== nrs && (r.desired > 0 || S.pods.some(p => p.owner === r.name)))
    if (upd >= d.replicas && !oldLeft) return [t('k8sc_dep_ok'), 'ok']
    if (S.pods.some(p => p.phase === 'ImagePullBackOff') && d.ticks > 5) return [t('k8sc_dep_stuck'), 'bad']
    return [t('k8sc_dep_prog', { u: upd, n: d.replicas }), 'warn']
  }

  function podCard(p){
    const c = { Running: 'ok', Pending: 'warn', Creating: 'warn', ImagePullBackOff: 'bad', Terminating: 'mute' }[p.phase]
    const isEp = S.layer >= 4 && endpoints().includes(p)
    const hit = S.hit === p.id
    const stale = S.cfg && p.cfg !== S.cfg.value
    return `<div style="${BOX};min-width:150px;border-color:${tone(c)};${p.phase === 'Terminating' ? 'border-style:dashed;opacity:.6;' : ''}${hit ? 'outline:3px solid var(--blue);' : ''}">
      <div style="${MONO};font-weight:700;font-size:11.5px">${p.name}</div>
      <div style="color:${tone(c)};font-weight:700">${t('k8sc_ph_' + p.phase)}</div>
      <div style="${MONO};font-size:11px;color:var(--muted)">${p.ip || '—'} · app=${p.label}</div>
      <div style="font-size:11px">${p.image}${S.layer >= 2 ? ` · ${t('k8sc_owner')}: ${p.owner || t('k8sc_owner_none')}` : ''}</div>
      ${S.cfg ? `<div style="${MONO};font-size:11px">GREETING=${p.cfg}${stale ? ` <b style="color:var(--amber)">(${t('k8sc_stale')})</b>` : ''}</div>` : ''}
      ${isEp ? chip(t('k8sc_ep')) : ''}${hit ? ` <b style="color:var(--blue)">${t('k8sc_hit')}</b>` : ''}
      ${live(p) ? `<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">${btn('del', t('k8sc_b_del'), p.id, 'bad')}${S.layer >= 4 && p.label === 'web' && p.owner ? btn('relabel', t('k8sc_b_relabel'), p.id) : ''}</div>` : ''}
    </div>`
  }
  function nodesHTML(){
    const lane = (title, pods) => `<div style="flex:1;min-width:210px;border:1px dashed var(--border2);border-radius:8px;padding:6px">
      <div style="font-size:11px;font-weight:700;color:var(--muted)">${title}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${pods.map(podCard).join('') || `<span style="font-size:11px;color:var(--hint)">${t('k8sc_nopods')}</span>`}</div></div>`
    const un = S.pods.filter(p => !p.node)
    return `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">${un.length ? lane('⏳ ' + t('k8sc_unsched'), un) : ''}${['node-a', 'node-b'].map(n => lane('🖥 ' + n + ' · kubelet', S.pods.filter(p => p.node === n))).join('')}</div>`
  }
  function rsHTML(){
    if (S.layer < 2) return ''
    const cur = S.dep ? S.rs.find(r => r.tpl === tplOf(S.dep)) : S.rs[0]
    return `<div style="${ROW}">${S.rs.map(r => {
      const mine = S.pods.filter(p => p.owner === r.name && live(p))
      const old = S.dep && r !== cur && r.desired === 0
      return `<div style="${BOX};${old ? 'opacity:.55;' : ''}"><b>ReplicaSet</b> <span style="${MONO}">${r.name}</span> · ${r.tpl.split('|')[0]}${r.tpl.split('|')[1] !== '0' ? ' (' + t('k8sc_restart', { n: r.tpl.split('|')[1] }) + ')' : ''}<br>
        ${t('k8sc_rs_line', { d: r.desired, c: mine.length, r: mine.filter(p => p.phase === 'Running').length })}${old ? ` · <i>${t('k8sc_rs_old')}</i>` : ''}</div>`
    }).join('')}</div>`
  }
  function depHTML(){
    if (!S.dep) return ''
    const [txt, c] = depStatus()
    return `<div style="${BOX};border-color:${tone(c)}"><b>Deployment</b> <span style="${MONO}">web</span> · ${t('k8sc_dep_line', { n: S.dep.replicas, i: S.dep.image, v: S.dep.history.length })}<br><span style="color:${tone(c)};font-weight:700">${txt}</span></div>
      <div style="font-size:11px;color:var(--muted);margin:2px 0 0 10px">${t('k8sc_owns')}</div>`
  }
  function svcHTML(){
    if (!S.svc) return ''
    const eps = endpoints()
    return `<div style="${BOX};border-color:${tone(eps.length ? 'info' : 'bad')}"><b>Service</b> <span style="${MONO}">web</span> · <span style="${MONO}">${t('k8sc_svc_line', { ip: S.svc.ip, s: selector() })}</span><br>
      ${t('k8sc_svc_eps')} <span style="${MONO}">${eps.length ? eps.map(p => p.ip + ':80').join(', ') : '&lt;none&gt;'}</span></div>
      <div style="font-size:11px;color:var(--muted);margin:2px 0 0 10px">${t('k8sc_selects', { s: selector() })}</div>`
  }
  function ingHTML(){
    if (!S.ing) return ''
    return `<div style="display:flex;flex-wrap:wrap;gap:8px">
      <div style="${BOX};border-color:${tone(S.ing.ctrl ? 'ok' : 'bad')}">🔀 <b>${S.ing.ctrl ? t('k8sc_ing_ctrl') : t('k8sc_ing_off')}</b></div>
      <div style="${BOX}"><b>${t('k8sc_ing_rules')}</b><div style="${MONO};font-size:11px">shop.local /api → web:80<br>shop.local /admin → admin:80</div></div>
      ${S.res ? `<div style="${BOX};flex:1;min-width:200px">${S.res}</div>` : ''}</div>
      <div style="font-size:11px;color:var(--muted);margin:2px 0 0 10px">${t('k8sc_routes')}</div>`
  }
  function cfgHTML(){
    if (!S.cfg) return ''
    return `<div style="${ROW}"><div style="${BOX}"><b>ConfigMap</b> <span style="${MONO}">app-config</span><div style="${MONO};font-size:11px">GREETING=${S.cfg.value}</div></div>
      <div style="${BOX}"><b>Secret</b> <span style="${MONO}">db-cred</span><div style="${MONO};font-size:11px">password: ${S.cfg.shown ? 's3cr3t' : 'czNjcjN0'}</div></div></div>`
  }
  function loopHTML(){
    let lines
    if (S.layer < 2) lines = `<div>${t('k8sc_loop_none')}</div>`
    else {
      const view = S.rs.map(r => { const a = S.pods.filter(p => p.owner === r.name && live(p)).length, g = r.desired - a
        return `<div>${t('k8sc_loop_rs', { rs: r.name, d: r.desired, a })} ${g > 0 ? t('k8sc_loop_up', { n: g }) : g < 0 ? t('k8sc_loop_dn', { n: -g }) : t('k8sc_loop_ok')}</div>` }).join('')
      lines = (S.dep ? `<div>${t('k8sc_loop_dep', { n: S.dep.replicas, i: S.dep.image })}</div>` : '') + view
    }
    return `<div style="${BOX};margin-top:8px;background:var(--bg3)"><b>${t('k8sc_loop_h')}</b>${lines}
      <div style="margin-top:4px;color:var(--muted)">${t('k8sc_loop_last')} ${S.log.length ? S.log.join(' · ') : t('k8sc_l_paused')}</div></div>`
  }
  function controlsHTML(){
    const L = S.layer, b = []
    if (L === 1) b.push(btn('create', t('k8sc_b_create')))
    if (L === 2) b.push(btn('scale', t('k8sc_b_scaledn'), -1), btn('scale', t('k8sc_b_scaleup'), 1), btn('rsimg', t('k8sc_b_rsimg')))
    if (L === 3) { IMGS.forEach(i => b.push(btn('img', t('k8sc_b_img', { i }), i))); b.push(btn('bad', t('k8sc_b_bad'), undefined, 'bad'), btn('undo', t('k8sc_b_undo')), btn('rs5', t('k8sc_b_rs5')), btn('scale', t('k8sc_b_scaledn'), -1), btn('scale', t('k8sc_b_scaleup'), 1)) }
    if (L === 4 || L === 5) b.push(btn('req', t('k8sc_b_req')), S.svc.broken ? btn('fix', t('k8sc_b_fix'), undefined, 'viz-btn-ok') : btn('break', t('k8sc_b_break'), undefined, 'bad'))
    if (L === 5) { ['shop.local/api', 'shop.local/admin', 'shop.local/blog', 'other.local/api'].forEach(r => b.push(btn('ing', 'GET ' + r, r))); b.push(S.ing.ctrl ? btn('ctrl', t('k8sc_b_ctrl_off'), undefined, 'bad') : btn('ctrl', t('k8sc_b_ctrl_on'), undefined, 'viz-btn-ok')) }
    if (L === 6) b.push(btn('cm', t('k8sc_b_cm')), btn('restart', t('k8sc_b_restart')), btn('decode', t('k8sc_b_decode')))
    return `<div style="${ROW}">${b.join('')}</div>`
  }
  function draw(){
    const chips = [1, 2, 3, 4, 5, 6].map(n => `<button class="viz-btn${n === S.layer ? ' on' : ''}" data-act="layer" data-arg="${n}" aria-pressed="${n === S.layer}">${t('k8sc_L' + n)}</button>`).join('')
    const inner = ingHTML() + svcHTML() + depHTML() + rsHTML() + cfgHTML() + nodesHTML()
    root.innerHTML = `<div style="${ROW}">${chips}${S.layer < 6 ? btn('next', t('k8sc_b_next')) : ''}</div>
      <div style="font-size:13px;line-height:1.55;margin:6px 0">${t('k8sc_i' + S.layer)}</div>
      ${controlsHTML()}
      ${S.layer >= 6 ? `<div style="border:2px dashed var(--purple-lt);border-radius:10px;padding:8px"><div style="font-size:11px;font-weight:700;color:var(--purple)">${t('k8sc_ns')}</div>${inner}</div>` : inner}
      ${loopHTML()}`
    vzCaption(el, S.msg + (S.log.length ? `<br><span style="color:var(--muted)">${S.log.join(' · ')}</span>` : ''))
  }

  const run = runner(el, tick, 1100)
  const act = {
    layer(a){ fresh(+a) }, next(){ fresh(Math.min(6, S.layer + 1)) },
    create(){ mkPod(null, IMGS[0] + '|0'); S.msg = t('k8sc_m_bare_new') },
    del(a){ const p = S.pods.find(x => x.id === +a); if (!p) return; p.phase = 'Terminating'; S.msg = t(p.owner ? 'k8sc_m_del' : 'k8sc_m_bare_del', { p: p.name }) },
    scale(a){ if (S.dep) { S.dep.replicas = Math.max(0, Math.min(6, S.dep.replicas + +a)); S.msg = t('k8sc_m_scale', { d: S.dep.replicas }) } else { const r = S.rs[0]; r.desired = Math.max(0, Math.min(6, r.desired + +a)); S.msg = t('k8sc_m_scale', { d: r.desired }) } },
    rsimg(){ S.rs[0].tpl = 'nginx:1.27|0'; S.msg = t('k8sc_m_rsimg') },
    img(a){ const d = S.dep; if (d.image === a) { S.msg = t('k8sc_m_same', { i: a }); return } d.image = a; d.history.push(tplOf(d)); d.ticks = 0; S.msg = t('k8sc_m_img', { i: a }) },
    bad(){ const d = S.dep; d.image = 'nginx:1.27-typo'; d.history.push(tplOf(d)); d.ticks = 0; S.msg = t('k8sc_m_bad', { i: d.image }) },
    undo(){ const d = S.dep, h = d.history; if (h.length < 2) { S.msg = t('k8sc_m_undo_none'); return } const prev = h[h.length - 2]; [d.image, d.gen] = [prev.split('|')[0], +prev.split('|')[1]]; h.push(prev); d.ticks = 0; S.msg = t('k8sc_m_undo', { i: d.image }) },
    rs5(){ const r = S.rs.find(x => x.tpl === tplOf(S.dep)); if (!r) return; r.desired = 5; rsReconcile(r, () => {}); S.msg = t('k8sc_m_rs5', { n: S.dep.replicas }) },
    req(){ const eps = endpoints(); if (!eps.length) { S.hit = null; S.msg = t('k8sc_m_req_none', { ip: S.svc.ip, s: selector() }); return } const p = eps[S.rr++ % eps.length]; S.hit = p.id; S.msg = t('k8sc_m_req_ok', { ip: S.svc.ip, p: p.name, pip: p.ip }) },
    break(){ S.svc.broken = true; S.msg = t('k8sc_m_break') }, fix(){ S.svc.broken = false; S.msg = t('k8sc_m_fix') },
    relabel(a){ const p = S.pods.find(x => x.id === +a); if (!p) return; p.label = 'debug'; p.owner = null; S.msg = t('k8sc_m_relabel', { p: p.name }) },
    ing(a){
      const [host, path] = [a.split('/')[0], '/' + a.split('/').slice(1).join('/')], req = 'GET ' + a
      let m
      if (!S.ing.ctrl) m = t('k8sc_m_ing_down', { req })
      else if (host !== 'shop.local' || !(path.startsWith('/api') || path.startsWith('/admin'))) m = t('k8sc_m_ing_404', { req })
      else if (path.startsWith('/admin')) m = t('k8sc_m_ing_ok', { req, rule: 'shop.local/admin', svc: 'admin', p: 'admin-6d9f8-x2k4q' })
      else { const eps = endpoints(); if (!eps.length) m = t('k8sc_m_ing_503', { req, rule: 'shop.local/api', svc: 'web' }); else { const p = eps[S.rr++ % eps.length]; S.hit = p.id; m = t('k8sc_m_ing_ok', { req, rule: 'shop.local/api', svc: 'web', p: p.name }) } }
      S.msg = m; S.res = m
    },
    ctrl(){ S.ing.ctrl = !S.ing.ctrl; S.msg = t(S.ing.ctrl ? 'k8sc_m_ctrl_on' : 'k8sc_m_ctrl_off') },
    cm(){ S.cfg.value = S.cfg.value === 'hello' ? 'bonjour' : 'hello'; S.msg = t('k8sc_m_cm', { v: S.cfg.value }) },
    restart(){ const d = S.dep; d.gen++; d.history.push(tplOf(d)); d.ticks = 0; S.msg = t('k8sc_m_restart') },
    decode(){ S.cfg.shown = !S.cfg.shown; S.msg = S.cfg.shown ? t('k8sc_m_decode', { v: 's3cr3t' }) : t('k8sc_m_layer', { n: 6 }) },
  }
  onClick(el, b => {
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), a = b.getAttribute('data-act')
    if (vz === 'play') return run.toggle()
    if (vz === 'step') { run.stop(); tick(); return }
    if (vz === 'reset') { run.stop(); fresh(S.layer); draw(); return }
    if (sp) return run.speed(sp, b)
    if (a && act[a]) { if (a === 'layer' || a === 'next') run.stop(); S.hit = null; act[a](b.getAttribute('data-arg')); if (a !== 'req' && a !== 'ing') S.log = []; draw() }
  })
  fresh(1); draw()
}

// =====================================================================
// 2) k8s-request: control loop · map · request path · diagnose
// =====================================================================
reg({
  k8sr_title: ['Kubernetes: how the pieces connect', 'Kubernetes: các mảnh ghép nối với nhau thế nào'],
  k8sr_try: ['In “Request path”, switch on one fault at a time and press Step until the request finishes.', 'Ở “Đường đi request”, bật từng lỗi một rồi bấm Bước cho tới khi request kết thúc.'],
  k8sr_expect: ['Each fault fails at a different station with a different symptom: 404 at the ingress, 503 when the Service has no endpoints, 502 when the Pod refuses the connection, 504 when the app is too slow.', 'Mỗi lỗi hỏng ở một trạm khác nhau với triệu chứng khác nhau: 404 ở ingress, 503 khi Service không có endpoint, 502 khi Pod từ chối kết nối, 504 khi app quá chậm.'],
  k8sr_m_loop: ['Control loop', 'Control loop'], k8sr_m_map: ['Map', 'Bản đồ'], k8sr_m_path: ['Request path', 'Đường đi request'], k8sr_m_diag: ['Diagnose', 'Chẩn đoán'],
  // loop
  k8sr_l_intro: ['Like a thermostat: you set the target once; the loop keeps measuring and correcting. Step through one pass, then kill Pods or take the API server down.', 'Giống máy điều nhiệt: bạn đặt mục tiêu một lần, vòng lặp liên tục đo và điều chỉnh. Bấm Bước qua một vòng, rồi giết Pod hoặc tắt API server.'],
  k8sr_st_apply: ['You: kubectl apply', 'Bạn: kubectl apply'], k8sr_st_api: ['API server + etcd', 'API server + etcd'], k8sr_st_ctrl: ['Controller', 'Controller'], k8sr_st_sched: ['Scheduler', 'Scheduler'], k8sr_st_kubelet: ['kubelet', 'kubelet'],
  k8sr_desired: ['Desired', 'Desired'], k8sr_actual: ['Actual (Running)', 'Actual (Running)'],
  k8sr_lb_kill: ['⚠ Kill a Pod', '⚠ Giết một Pod'], k8sr_lb_want5: ['Change desired to 5', 'Đổi desired thành 5'], k8sr_lb_want3: ['Change desired to 3', 'Đổi desired thành 3'],
  k8sr_lb_apidown: ['⚠ Take API server down', '⚠ Tắt API server'], k8sr_lb_apiup: ['Bring API server back', 'Bật lại API server'],
  k8sr_lc_apply: ['You send the desired state (a Deployment with replicas {d}) to the API server. You describe <i>what</i>, not <i>how</i>.', 'Bạn gửi desired state (một Deployment với replicas {d}) tới API server. Bạn mô tả <i>cái gì</i>, không mô tả <i>làm thế nào</i>.'],
  k8sr_lc_api: ['The API server validates the object and stores it in etcd. It starts nothing itself; everything else watches the API server.', 'API server kiểm tra object rồi lưu vào etcd. Nó không tự khởi động gì cả; mọi thành phần khác đều theo dõi API server.'],
  k8sr_lc_ctrl_gap: ['The controller compares: desired {d}, actual {a} (+{p} on the way). It creates {n} new Pod object(s), with no node yet.', 'Controller so sánh: desired {d}, actual {a} (+{p} đang tạo). Nó tạo {n} object Pod mới, chưa có node.'],
  k8sr_lc_ctrl_extra: ['The controller compares: desired {d}, actual {a}. Too many, so it deletes {n} Pod(s).', 'Controller so sánh: desired {d}, actual {a}. Thừa, nên nó xoá {n} Pod.'],
  k8sr_lc_ctrl_ok: ['The controller compares: desired {d}, actual {a}. Equal, nothing to do. It does not need to have seen any “Pod died” event: each pass looks at the current level, so a missed event is fixed on the next pass (level-triggered).', 'Controller so sánh: desired {d}, actual {a}. Bằng nhau, không làm gì. Nó không cần thấy sự kiện “Pod chết”: mỗi vòng nó nhìn trạng thái hiện tại, nên sự kiện bị lỡ sẽ được sửa ở vòng sau (level-triggered).'],
  k8sr_lc_sched: ['The scheduler finds Pods without a node and picks one with enough free CPU/memory for their requests. {n} Pod(s) assigned.', 'Scheduler tìm các Pod chưa có node và chọn node còn đủ CPU/memory cho request của chúng. Đã gán {n} Pod.'],
  k8sr_lc_sched_none: ['The scheduler finds no unassigned Pods. Nothing to place.', 'Scheduler không thấy Pod nào chưa có node. Không cần xếp.'],
  k8sr_lc_kubelet: ['Each node’s kubelet starts the containers for Pods assigned to it and reports status back. Actual is now {a}. Then the loop starts again.', 'kubelet trên mỗi node khởi động container cho các Pod được gán cho nó rồi báo trạng thái về. Actual giờ là {a}. Rồi vòng lặp bắt đầu lại.'],
  k8sr_lc_down: ['API server is down: controllers and the scheduler cannot read or write, so no repair happens. Already running Pods keep serving: the control plane being down does not stop the data plane.', 'API server ngừng: controller và scheduler không đọc/ghi được nên không có gì được sửa. Pod đang chạy vẫn phục vụ: control plane ngừng không làm data plane ngừng.'],
  k8sr_lc_kill: ['A Pod died. Actual {a} &lt; desired {d}. Nobody has to call anyone: the next controller pass sees the gap.', 'Một Pod đã chết. Actual {a} &lt; desired {d}. Không ai cần gọi ai: lần chạy kế tiếp của controller sẽ thấy khoảng chênh.'],
  k8sr_lc_want: ['Desired changed to {d} (as if you edited the YAML and applied it again). Step to watch the loop converge.', 'Desired đổi thành {d} (như thể bạn sửa YAML rồi apply lại). Bấm Bước để xem vòng lặp hội tụ.'],
  // map
  k8sr_map_intro: ['Click a kind to see what it is and how it connects. Dashed box = namespaced objects; Node lives outside namespaces.', 'Bấm vào một kind để xem nó là gì và nối với gì. Khung nét đứt = object thuộc namespace; Node nằm ngoài namespace.'],
  k8sr_rel_routes: ['routes to', 'định tuyến tới'], k8sr_rel_selects: ['selects by label', 'chọn theo label'], k8sr_rel_owns: ['owns', 'sở hữu'],
  k8sr_rel_scales: ['scales', 'scale'], k8sr_rel_env: ['env / files', 'env / file'], k8sr_rel_runs: ['runs on', 'chạy trên'],
  k8sr_k_Ingress: ['Ingress: HTTP rules (host + path → Service). Needs an ingress controller to do anything.', 'Ingress: các rule HTTP (host + path → Service). Cần ingress controller thì mới có tác dụng.'],
  k8sr_k_Service: ['Service: a stable virtual IP and DNS name in front of the Ready Pods matched by its label selector.', 'Service: IP ảo và tên DNS cố định đứng trước các Pod Ready được label selector của nó chọn.'],
  k8sr_k_Deployment: ['Deployment: desired state for a stateless app. Owns ReplicaSets and performs rolling updates and rollbacks.', 'Deployment: desired state cho app stateless. Sở hữu các ReplicaSet, thực hiện rolling update và rollback.'],
  k8sr_k_ReplicaSet: ['ReplicaSet: keeps N Pods matching its selector alive. You rarely touch it directly.', 'ReplicaSet: giữ cho N Pod khớp selector luôn sống. Bạn hiếm khi đụng trực tiếp vào nó.'],
  k8sr_k_Pod: ['Pod: one or more containers sharing an IP on one node. Disposable: it gets a new name and IP when replaced.', 'Pod: một hoặc vài container dùng chung IP trên một node. Dùng xong bỏ: khi bị thay sẽ có tên và IP mới.'],
  k8sr_k_ConfigMap: ['ConfigMap: non-secret settings injected into Pods as env vars or files.', 'ConfigMap: cấu hình không bí mật, đưa vào Pod dưới dạng env var hoặc file.'],
  k8sr_k_Secret: ['Secret: like a ConfigMap for credentials. base64-encoded, not encrypted by default.', 'Secret: giống ConfigMap nhưng cho thông tin nhạy cảm. Mã hoá base64, mặc định không được encrypt.'],
  k8sr_k_HPA: ['HorizontalPodAutoscaler: changes a Deployment’s replicas based on metrics (Week 11).', 'HorizontalPodAutoscaler: thay đổi replicas của Deployment dựa trên metric (Tuần 11).'],
  k8sr_k_Node: ['Node: a machine (VM) running kubelet and a container runtime. Cluster-scoped, not in any namespace.', 'Node: một máy (VM) chạy kubelet và container runtime. Thuộc phạm vi cluster, không nằm trong namespace nào.'],
  k8sr_map_aria: ['Map of Kubernetes object kinds and how they relate', 'Bản đồ các kind object Kubernetes và quan hệ giữa chúng'],
  k8sr_k_Namespace: ['Namespace: a name scope and a unit for access control and quotas. Names are unique per namespace.', 'Namespace: một phạm vi tên, đồng thời là đơn vị phân quyền và quota. Tên chỉ cần duy nhất trong mỗi namespace.'],
  // path
  k8sr_p_intro: ['A browser calls https://shop.local/api/orders. Switch on faults, then Step (or Play) through the stations.', 'Trình duyệt gọi https://shop.local/api/orders. Bật lỗi, rồi bấm Bước (hoặc Chạy) qua từng trạm.'],
  k8sr_s_browser: ['Browser', 'Trình duyệt'], k8sr_s_ing: ['Ingress controller', 'Ingress controller'], k8sr_s_svc: ['Service web', 'Service web'], k8sr_s_pod: ['Pod', 'Pod'], k8sr_s_app: ['App', 'App'],
  k8sr_f_path: ['Wrong host/path', 'Sai host/path'], k8sr_f_sel: ['Selector mismatch', 'Selector không khớp'], k8sr_f_ready: ['No Pod Ready', 'Không Pod nào Ready'],
  k8sr_f_port: ['Wrong targetPort', 'Sai targetPort'], k8sr_f_slow: ['App hangs', 'App bị treo'],
  k8sr_send: ['Send new request', 'Gửi request mới'],
  k8sr_pc0: ['Request leaves the browser for shop.local. DNS points to the ingress controller’s load balancer.', 'Request rời trình duyệt tới shop.local. DNS trỏ tới load balancer của ingress controller.'],
  k8sr_pc1: ['Ingress controller matches Host + path against the Ingress rules: shop.local /api → Service web port 80.', 'Ingress controller so Host + path với các rule Ingress: shop.local /api → Service web port 80.'],
  k8sr_pc1_bad: ['Ingress controller finds no rule for this Host/path (e.g. the rule says /api but the request is /v1/api, or the host differs).', 'Ingress controller không tìm thấy rule cho Host/path này (vd. rule là /api nhưng request là /v1/api, hoặc host khác).'],
  k8sr_pc2: ['Service web looks up its endpoints: Ready Pods whose labels match app=web → 10.244.1.12:8080, 10.244.2.13:8080.', 'Service web tra endpoints: các Pod Ready có label khớp app=web → 10.244.1.12:8080, 10.244.2.13:8080.'],
  k8sr_pc2_sel: ['Service selector says app=wbe; Pods are labelled app=web. Endpoints: &lt;none&gt;.', 'Selector của Service là app=wbe; Pod có label app=web. Endpoints: &lt;none&gt;.'],
  k8sr_pc2_ready: ['Labels match, but every Pod fails its readiness probe, so none is listed as a Ready endpoint.', 'Label khớp, nhưng mọi Pod đều fail readiness probe nên không Pod nào là endpoint Ready.'],
  k8sr_pc3: ['Proxy connects to Pod IP:targetPort 8080, where the container listens.', 'Proxy kết nối tới Pod IP:targetPort 8080, nơi container đang lắng nghe.'],
  k8sr_pc3_bad: ['Service targetPort is 8081 but the container listens on 8080: the connection is refused.', 'targetPort của Service là 8081 nhưng container lắng nghe ở 8080: kết nối bị từ chối.'],
  k8sr_pc4: ['The Spring app handles GET /api/orders and answers.', 'App Spring xử lý GET /api/orders và trả lời.'],
  k8sr_pc4_bad: ['The app accepts the connection but never answers (e.g. a thread pool or DB pool is exhausted).', 'App nhận kết nối nhưng không bao giờ trả lời (vd. thread pool hoặc DB pool cạn).'],
  k8sr_r200: ['200 OK. Every station passed.', '200 OK. Mọi trạm đều qua.'],
  k8sr_r404: ['404 Not Found from the ingress controller itself (the app never saw it). Check: <code>kubectl describe ingress</code>, the request’s Host header, pathType.', '404 Not Found do chính ingress controller trả (app không hề nhận). Kiểm tra: <code>kubectl describe ingress</code>, header Host của request, pathType.'],
  k8sr_r503: ['503 Service Unavailable: the route exists but there is nobody to send to. Check: <code>kubectl get endpoints web</code>, then compare <code>kubectl get pods --show-labels</code> with the selector, and readiness events in <code>kubectl describe pod</code>.', '503 Service Unavailable: có route nhưng không có ai để gửi tới. Kiểm tra: <code>kubectl get endpoints web</code>, rồi so <code>kubectl get pods --show-labels</code> với selector, và sự kiện readiness trong <code>kubectl describe pod</code>.'],
  k8sr_r502: ['502 Bad Gateway: endpoints exist but the upstream connection failed. Check: Service targetPort vs containerPort, whether the app listens on 0.0.0.0, and the controller logs.', '502 Bad Gateway: có endpoint nhưng kết nối upstream thất bại. Kiểm tra: targetPort của Service so với containerPort, app có lắng nghe trên 0.0.0.0 không, và log của controller.'],
  k8sr_r504: ['504 Gateway Timeout after the proxy read timeout (ingress-nginx default: 60 s). Kubernetes routing is fine; the app is slow. Check app logs, thread dumps, DB pool metrics.', '504 Gateway Timeout sau proxy read timeout (mặc định của ingress-nginx: 60 s). Định tuyến Kubernetes ổn; app chậm. Kiểm tra log app, thread dump, metric của DB pool.'],
  // diagnose
  k8sr_d_intro: ['Pick a symptom, then press Step to reveal the checks in the order you would run them.', 'Chọn một triệu chứng, rồi bấm Bước để lần lượt hiện các bước kiểm tra theo đúng thứ tự.'],
  k8sr_d_pick: ['Choose a symptom above.', 'Chọn một triệu chứng ở trên.'],
  k8sr_d_more: ['Press Step for the next check ({i}/{n}).', 'Bấm Bước để xem bước tiếp theo ({i}/{n}).'], k8sr_d_done: ['All checks shown.', 'Đã hiện hết các bước.'],
  k8sr_sy_502: ['502 from ingress', '502 từ ingress'], k8sr_sy_503: ['503 from ingress', '503 từ ingress'], k8sr_sy_pending: ['Pod stuck Pending', 'Pod kẹt ở Pending'],
  k8sr_sy_crash: ['CrashLoopBackOff', 'CrashLoopBackOff'], k8sr_sy_nochange: ['Changed the image, nothing happened', 'Đã đổi image mà không có gì xảy ra'],
  k8sr_d_502_1: ['Which Service and port does the rule point to? A wrong service port also shows up here.', 'Rule trỏ tới Service và port nào? Sai port của Service cũng lộ ra ở đây.'],
  k8sr_d_502_2: ['Endpoints exist (otherwise you would see 503). Note the port they list.', 'Có endpoint (nếu không bạn sẽ thấy 503). Để ý port được liệt kê.'],
  k8sr_d_502_3: ['Compare Service targetPort with the port the container really listens on.', 'So targetPort của Service với port mà container thật sự lắng nghe.'],
  k8sr_d_502_4: ['Controller logs name the failing upstream (connection refused / reset).', 'Log của controller cho biết upstream nào lỗi (connection refused / reset).'],
  k8sr_d_502_5: ['App logs: crashing mid-request, or bound to 127.0.0.1 instead of 0.0.0.0.', 'Log app: crash giữa request, hoặc bind vào 127.0.0.1 thay vì 0.0.0.0.'],
  k8sr_d_503_1: ['Empty endpoints = nobody to route to. This is the key check.', 'Endpoints rỗng = không có ai để định tuyến tới. Đây là bước kiểm tra chính.'],
  k8sr_d_503_2: ['Compare the Service selector with the Pod labels, character by character.', 'So selector của Service với label của Pod, từng ký tự.'],
  k8sr_d_503_3: ['Labels match? Then the Pods are not Ready: look for “Readiness probe failed” in Events.', 'Label khớp? Vậy là Pod chưa Ready: tìm “Readiness probe failed” trong Events.'],
  k8sr_d_503_4: ['Are there Pods at all? A Deployment scaled to 0 or a stuck rollout also leaves no endpoints.', 'Có Pod nào không? Deployment scale về 0 hoặc rollout bị kẹt cũng làm endpoints rỗng.'],
  k8sr_d_pen_1: ['NODE column empty → the scheduler could not place it.', 'Cột NODE trống → scheduler không xếp được.'],
  k8sr_d_pen_2: ['Events show the reason: FailedScheduling with Insufficient cpu/memory, untolerated taints, or an unbound PersistentVolumeClaim.', 'Events cho biết lý do: FailedScheduling do Insufficient cpu/memory, taint không được tolerate, hoặc PersistentVolumeClaim chưa bound.'],
  k8sr_d_pen_3: ['Compare allocatable capacity with the sum of requests on each node.', 'So dung lượng allocatable với tổng request trên mỗi node.'],
  k8sr_d_pen_4: ['Fix: lower requests that are oversized, add nodes, or fix the PVC/StorageClass.', 'Cách sửa: giảm request quá lớn, thêm node, hoặc sửa PVC/StorageClass.'],
  k8sr_d_cr_1: ['RESTARTS keeps growing: the container starts, then exits; Kubernetes waits longer between restarts.', 'RESTARTS tăng dần: container khởi động rồi thoát; Kubernetes chờ lâu dần giữa các lần restart.'],
  k8sr_d_cr_2: ['Last State shows the reason and exit code: 137 + OOMKilled = memory limit (Week 11), 1 = application error.', 'Last State cho biết lý do và exit code: 137 + OOMKilled = vượt memory limit (Tuần 11), 1 = lỗi ứng dụng.'],
  k8sr_d_cr_3: ['Logs of the crashed instance, not the new one that just started.', 'Log của lần chạy đã crash, không phải lần vừa khởi động.'],
  k8sr_d_cr_4: ['Typical causes: missing env/ConfigMap/Secret value, DB unreachable at startup, or a liveness probe killing a slow-starting app (“Liveness probe failed” in Events).', 'Nguyên nhân hay gặp: thiếu env/ConfigMap/Secret, không kết nối được DB lúc khởi động, hoặc liveness probe giết app khởi động chậm (“Liveness probe failed” trong Events).'],
  k8sr_d_nc_1: ['Is a rollout running, finished, or waiting?', 'Rollout đang chạy, đã xong hay đang chờ?'],
  k8sr_d_nc_2: ['Did the Deployment template really change? Same tag (e.g. :latest re-pushed) = same template = no new ReplicaSet.', 'Template của Deployment có thật sự đổi không? Cùng tag (vd. push lại :latest) = cùng template = không có ReplicaSet mới.'],
  k8sr_d_nc_3: ['A new ReplicaSet exists but is not ready? Then its Pods are failing: ImagePullBackOff, CrashLoopBackOff, readiness.', 'Có ReplicaSet mới nhưng chưa ready? Vậy là Pod của nó đang lỗi: ImagePullBackOff, CrashLoopBackOff, readiness.'],
  k8sr_d_nc_4: ['Wrong cluster or namespace? You may have applied somewhere else. With GitOps, the change must land in Git and be synced (Week 13).', 'Sai cluster hoặc namespace? Có thể bạn đã apply chỗ khác. Với GitOps, thay đổi phải vào Git và được sync (Tuần 13).'],
})

const SVG_NODES = { Ingress: [360, 34], HPA: [110, 34], Service: [360, 118], Deployment: [110, 118], ReplicaSet: [110, 202], Pod: [360, 262], ConfigMap: [590, 200], Secret: [590, 300], Node: [360, 360] }
const SVG_EDGES = [['Ingress', 'Service', 'routes'], ['Service', 'Pod', 'selects'], ['Deployment', 'ReplicaSet', 'owns'], ['ReplicaSet', 'Pod', 'owns'], ['HPA', 'Deployment', 'scales'], ['ConfigMap', 'Pod', 'env'], ['Secret', 'Pod', 'env'], ['Pod', 'Node', 'runs']]
const DIAG = {
  '502': [['k8sr_d_502_1', 'kubectl describe ingress shop'], ['k8sr_d_502_2', 'kubectl get endpoints web'], ['k8sr_d_502_3', "kubectl get svc web -o yaml | grep -A3 ports\nkubectl get pod <pod> -o jsonpath='{.spec.containers[0].ports}'"], ['k8sr_d_502_4', 'kubectl -n ingress-nginx logs deploy/ingress-nginx-controller'], ['k8sr_d_502_5', 'kubectl logs <pod>']],
  '503': [['k8sr_d_503_1', 'kubectl get endpoints web'], ['k8sr_d_503_2', 'kubectl get svc web -o wide\nkubectl get pods --show-labels'], ['k8sr_d_503_3', 'kubectl describe pod <pod>'], ['k8sr_d_503_4', 'kubectl get deploy,rs,pods -l app=web']],
  pending: [['k8sr_d_pen_1', 'kubectl get pods -o wide'], ['k8sr_d_pen_2', 'kubectl describe pod <pod>'], ['k8sr_d_pen_3', 'kubectl describe nodes | grep -A8 "Allocated resources"'], ['k8sr_d_pen_4', 'kubectl get pvc']],
  crash: [['k8sr_d_cr_1', 'kubectl get pods'], ['k8sr_d_cr_2', 'kubectl describe pod <pod>'], ['k8sr_d_cr_3', 'kubectl logs <pod> --previous'], ['k8sr_d_cr_4', 'kubectl describe pod <pod> | grep -A10 Events']],
  nochange: [['k8sr_d_nc_1', 'kubectl rollout status deploy/web'], ['k8sr_d_nc_2', "kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[0].image}'\nkubectl get rs -l app=web"], ['k8sr_d_nc_3', 'kubectl get pods -l app=web'], ['k8sr_d_nc_4', 'kubectl config current-context\nkubectl get deploy -A | grep web']],
}
const SYM = { '502': 'k8sr_sy_502', '503': 'k8sr_sy_503', pending: 'k8sr_sy_pending', crash: 'k8sr_sy_crash', nochange: 'k8sr_sy_nochange' }

VIZ['k8s-request'] = function(el){
  el.innerHTML = vzShell(t('k8sr_title'), `<div data-k8s="root"></div>${vzControls({ play: true, step: true, speed: true })}`, t('k8sr_try'), t('k8sr_expect'))
  const root = el.querySelector('[data-k8s="root"]')
  let mode = 'loop', L, P, D, sel = null
  const resetLoop = () => { L = { i: 0, last: -1, desired: 3, actual: 3, pending: 0, unplaced: 0, apiDown: false, msg: t('k8sr_l_intro') } }
  const resetPath = (keepFaults) => { P = { i: -1, f: keepFaults && P ? P.f : { path: false, sel: false, ready: false, port: false, slow: false }, done: false, msg: t('k8sr_p_intro') } }
  const resetDiag = () => { D = { sym: null, shown: 0 } }
  resetLoop(); resetPath(); resetDiag()

  function loopStep(){
    const order = ['apply', 'api', 'ctrl', 'sched', 'kubelet']
    if (L.apiDown && L.i !== 4) { L.msg = t('k8sr_lc_down'); return true }
    const st = order[L.i]
    L.last = L.i
    if (st === 'apply') L.msg = t('k8sr_lc_apply', { d: L.desired })
    if (st === 'api') L.msg = t('k8sr_lc_api')
    if (st === 'ctrl') {
      const have = L.actual + L.pending
      if (have < L.desired) { const n = L.desired - have; L.pending += n; L.unplaced += n; L.msg = t('k8sr_lc_ctrl_gap', { d: L.desired, a: L.actual, p: L.pending - n, n }) }
      else if (have > L.desired) { const n = have - L.desired; L.actual -= n; L.msg = t('k8sr_lc_ctrl_extra', { d: L.desired, a: have, n }) }
      else L.msg = t('k8sr_lc_ctrl_ok', { d: L.desired, a: L.actual })
    }
    if (st === 'sched') { L.msg = L.unplaced ? t('k8sr_lc_sched', { n: L.unplaced }) : t('k8sr_lc_sched_none'); L.unplaced = 0 }
    if (st === 'kubelet') { if (L.apiDown) { L.msg = t('k8sr_lc_down'); return true } L.actual += L.pending; L.pending = 0; L.msg = t('k8sr_lc_kubelet', { a: L.actual }) }
    L.i = L.i === 4 ? 2 : L.i + 1 // after the first pass, the loop is ctrl → sched → kubelet → ctrl …
    return true
  }
  function outcome(){
    const f = P.f
    if (f.path) return { at: 1, r: 'k8sr_r404', code: '404' }
    if (f.sel) return { at: 2, r: 'k8sr_r503', code: '503', why: 'k8sr_pc2_sel' }
    if (f.ready) return { at: 2, r: 'k8sr_r503', code: '503', why: 'k8sr_pc2_ready' }
    if (f.port) return { at: 3, r: 'k8sr_r502', code: '502' }
    if (f.slow) return { at: 4, r: 'k8sr_r504', code: '504' }
    return { at: 5, r: 'k8sr_r200', code: '200' }
  }
  function pathStep(){
    if (P.done) return false
    const o = outcome()
    P.i++
    if (P.i >= o.at) {
      const failMsg = { 1: 'k8sr_pc1_bad', 2: o.why, 3: 'k8sr_pc3_bad', 4: 'k8sr_pc4_bad' }[o.at]
      P.done = true; P.msg = (failMsg ? t(failMsg) + '<br>' : '') + `<b>${t(o.r)}</b>`
      return false
    }
    P.msg = t('k8sr_pc' + P.i)
    return true
  }
  function stepAll(){ let r = true; if (mode === 'loop') r = loopStep(); else if (mode === 'path') r = pathStep(); else if (mode === 'diag') { if (D.sym && D.shown < DIAG[D.sym].length) D.shown++; r = !!D.sym && D.shown < DIAG[D.sym].length } else r = false; draw(); return r }

  function loopHTML(){
    const st = ['apply', 'api', 'ctrl', 'sched', 'kubelet'], cur = L.last
    const dots = (n, c) => Array.from({ length: Math.max(n, 0) }, () => `<span style="color:${c}">●</span>`).join('') || '—'
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:6px 0">${st.map((s, i) => `<div style="${BOX};${i === cur ? 'border-color:var(--accent);outline:2px solid var(--accent);' : ''}${L.apiDown && i > 0 && i < 4 ? 'opacity:.45;' : ''}">${i + 1}. ${t('k8sr_st_' + s)}${L.apiDown && i === 1 ? ' ✗' : ''}</div>${i < 4 ? '<span>→</span>' : '<span title="loop">↺</span>'}`).join('')}</div>
      <div style="${BOX};display:inline-block;min-width:260px">${t('k8sr_desired')}: ${dots(L.desired, 'var(--blue)')} ${L.desired}<br>${t('k8sr_actual')}: ${dots(L.actual, 'var(--green)')}${L.pending ? dots(L.pending, 'var(--amber)') : ''} ${L.actual}${L.pending ? ' (+' + L.pending + ' …)' : ''}</div>
      <div style="${ROW}">${btn('kill', t('k8sr_lb_kill'), undefined, 'bad')}${btn('want', L.desired === 3 ? t('k8sr_lb_want5') : t('k8sr_lb_want3'))}${btn('api', L.apiDown ? t('k8sr_lb_apiup') : t('k8sr_lb_apidown'), undefined, L.apiDown ? 'viz-btn-ok' : 'bad')}</div>`
  }
  function mapHTML(){
    const hl = (a, b) => sel && (a === sel || b === sel)
    const edges = SVG_EDGES.map(([a, b, r]) => { const [x1, y1] = SVG_NODES[a], [x2, y2] = SVG_NODES[b], on = hl(a, b)
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? 'var(--accent)' : 'var(--border2)'}" stroke-width="${on ? 3 : 1.5}" marker-end="url(#k8s-arr)"/>
        <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}" text-anchor="middle" font-size="11" fill="${on ? 'var(--accent)' : 'var(--muted)'}" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px" font-weight="${on ? 700 : 400}">${t('k8sr_rel_' + r)}</text>` }).join('')
    const nodes = Object.keys(SVG_NODES).map(k => { const [x, y] = SVG_NODES[k], on = k === sel || (sel && SVG_EDGES.some(([a, b]) => (a === sel && b === k) || (b === sel && a === k)))
      return `<rect x="${x - 58}" y="${y - 15}" width="116" height="30" rx="7" fill="${k === sel ? 'var(--accent-bg)' : 'var(--bg2)'}" stroke="${on ? 'var(--accent)' : 'var(--border2)'}" stroke-width="${on ? 2.5 : 1.5}"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">${k}</text>` }).join('')
    const kinds = Object.keys(SVG_NODES).concat('Namespace')
    return `<div style="font-size:13px;margin:6px 0">${t('k8sr_map_intro')}</div>
      <div style="${ROW}">${kinds.map(k => `<button class="viz-btn${k === sel ? ' on' : ''}" data-act="kind" data-arg="${k}" aria-pressed="${k === sel}">${k}</button>`).join('')}</div>
      <svg viewBox="0 0 720 390" width="100%" style="max-width:760px;display:block" role="img" aria-label="${t('k8sr_map_aria')}">
        <defs><marker id="k8s-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>
        <rect x="30" y="8" width="660" height="320" rx="12" fill="none" stroke="${sel === 'Namespace' ? 'var(--accent)' : 'var(--purple-lt)'}" stroke-width="${sel === 'Namespace' ? 3 : 1.5}" stroke-dasharray="6 5"/>
        <text x="682" y="24" text-anchor="end" font-size="11" fill="var(--purple)">namespace</text>
        ${edges}${nodes}</svg>`
  }
  function pathHTML(){
    const st = ['browser', 'ing', 'svc', 'pod', 'app'], o = outcome()
    const fs = ['path', 'sel', 'ready', 'port', 'slow']
    return `<div style="${ROW}">${fs.map(f => `<button class="viz-btn${P.f[f] ? ' bad' : ''}" data-act="fault" data-arg="${f}" aria-pressed="${P.f[f]}">${P.f[f] ? '☑' : '☐'} ${t('k8sr_f_' + f)}</button>`).join('')}${btn('send', t('k8sr_send'))}</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:8px 0">${st.map((s, i) => {
        const failed = P.done && i === o.at && o.code !== '200', passed = i <= P.i && !failed, cur = i === P.i && !P.done
        const c = failed ? 'bad' : passed ? 'ok' : 'mute'
        return `<div style="${BOX};border-color:${tone(c)};${cur ? 'outline:2px solid var(--accent);' : ''}">${failed ? '✗' : passed ? '✓' : '○'} ${t('k8sr_s_' + s)}</div>${i < 4 ? '<span>→</span>' : ''}`
      }).join('')}${P.done ? `<span class="vz-chip" style="font-size:13px;border-color:${tone(o.code === '200' ? 'ok' : 'bad')}">HTTP ${o.code}</span>` : ''}</div>`
  }
  function diagHTML(){
    const steps = D.sym ? DIAG[D.sym].slice(0, D.shown) : []
    return `<div style="font-size:13px;margin:6px 0">${t('k8sr_d_intro')}</div>
      <div style="${ROW}">${Object.keys(SYM).map(k => `<button class="viz-btn${k === D.sym ? ' on' : ''}" data-act="sym" data-arg="${k}" aria-pressed="${k === D.sym}">${t(SYM[k])}</button>`).join('')}</div>
      <ol style="margin:6px 0 0 1.2rem;padding:0;font-size:13px">${steps.map(([k, cmd]) => `<li style="margin-bottom:6px"><code style="${MONO};white-space:pre-wrap;display:block;background:var(--cmd-bg);color:var(--cmd-text);padding:4px 8px;border-radius:6px">${vzEsc(cmd)}</code>${t(k)}</li>`).join('')}</ol>`
  }
  function draw(){
    const modes = ['loop', 'map', 'path', 'diag'].map(m => `<button class="viz-btn${m === mode ? ' on' : ''}" data-act="mode" data-arg="${m}" aria-pressed="${m === mode}">${t('k8sr_m_' + m)}</button>`).join('')
    const body = { loop: loopHTML, map: mapHTML, path: pathHTML, diag: diagHTML }[mode]()
    root.innerHTML = `<div style="${ROW}">${modes}</div>${body}`
    let cap
    if (mode === 'loop') cap = L.msg
    else if (mode === 'map') cap = sel ? t('k8sr_k_' + sel) : t('k8sr_map_intro')
    else if (mode === 'path') cap = P.msg
    else cap = !D.sym ? t('k8sr_d_pick') : D.shown < DIAG[D.sym].length ? t('k8sr_d_more', { i: D.shown, n: DIAG[D.sym].length }) : t('k8sr_d_done')
    vzCaption(el, cap)
  }
  const run = runner(el, stepAll, 1200)
  onClick(el, b => {
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), a = b.getAttribute('data-act'), arg = b.getAttribute('data-arg')
    if (vz === 'play') return run.toggle()
    if (vz === 'step') { run.stop(); stepAll(); return }
    if (vz === 'reset') { run.stop(); if (mode === 'loop') resetLoop(); else if (mode === 'path') resetPath(); else if (mode === 'diag') resetDiag(); else sel = null; draw(); return }
    if (sp) return run.speed(sp, b)
    if (a === 'mode') { run.stop(); mode = arg }
    if (a === 'kill') { if (L.actual > 0) L.actual--; L.msg = t('k8sr_lc_kill', { a: L.actual, d: L.desired }) }
    if (a === 'want') { L.desired = L.desired === 3 ? 5 : 3; L.msg = t('k8sr_lc_want', { d: L.desired }) }
    if (a === 'api') { L.apiDown = !L.apiDown; L.msg = L.apiDown ? t('k8sr_lc_down') : t('k8sr_lc_api') }
    if (a === 'kind') sel = sel === arg ? null : arg
    if (a === 'fault') { P.f[arg] = !P.f[arg]; resetPath(true) }
    if (a === 'send') { run.stop(); resetPath(true) }
    if (a === 'sym') { D.sym = arg; D.shown = 1 }
    draw()
  })
  draw()
}

// =====================================================================
// 3) k8s-gitops: bootstrap · sync · drift · rollback · pull vs push
// =====================================================================
reg({
  k8sg_title: ['GitOps with Argo CD: Git is the desired state', 'GitOps với Argo CD: Git là desired state'],
  k8sg_try: ['Walk through each stage with Step. In stage 3, inject drift with self-heal off, then on.', 'Đi qua từng giai đoạn bằng nút Bước. Ở giai đoạn 3, tạo drift khi tắt self-heal, rồi khi bật.'],
  k8sg_expect: ['With self-heal off the app stays OutOfSync with replicas 5; with self-heal on Argo CD puts it back to 2 within seconds.', 'Khi tắt self-heal, app vẫn OutOfSync với replicas 5; khi bật self-heal, Argo CD đưa về 2 trong vài giây.'],
  k8sg_s1: ['1 · Bootstrap', '1 · Bootstrap'], k8sg_s2: ['2 · Sync a change', '2 · Sync thay đổi'], k8sg_s3: ['3 · Drift & self-heal', '3 · Drift & self-heal'], k8sg_s4: ['4 · Rollback', '4 · Rollback'], k8sg_s5: ['5 · Pull vs push, secrets', '5 · Pull vs push, secret'],
  k8sg_git: ['Git repo (desired)', 'Git repo (desired)'], k8sg_argo: ['Argo CD', 'Argo CD'], k8sg_cluster: ['Cluster (live)', 'Cluster (live)'],
  k8sg_none: ['nothing yet', 'chưa có gì'], k8sg_noargo: ['not installed', 'chưa cài'],
  k8sg_b_drift: ['⚠ kubectl scale --replicas=5 (drift)', '⚠ kubectl scale --replicas=5 (drift)'], k8sg_b_heal_on: ['self-heal: ON', 'self-heal: BẬT'], k8sg_b_heal_off: ['self-heal: OFF', 'self-heal: TẮT'],
  k8sg_b_badtag: ['⚠ Use a tag that does not exist', '⚠ Dùng tag không tồn tại'], k8sg_b_push: ['Push model', 'Mô hình push'], k8sg_b_pull: ['Pull model', 'Mô hình pull'],
  k8sg_b_uirb: ['Rollback in Argo CD UI instead', 'Rollback trên UI Argo CD thay vì thế'],
  k8sg_1_0: ['Empty cluster. The Git repo already holds everything: <code>apps/</code> (one Application per component) and the manifests for payments, ingress and monitoring. Press Step.', 'Cluster trống. Git repo đã chứa mọi thứ: <code>apps/</code> (mỗi thành phần một Application) và manifest cho payments, ingress, monitoring. Bấm Bước.'],
  k8sg_1_1: ['Manual step 1 of 2: install Argo CD into its own namespace (<code>kubectl apply -n argocd -f install.yaml</code>). Its controller now watches Application objects.', 'Bước thủ công 1/2: cài Argo CD vào namespace riêng (<code>kubectl apply -n argocd -f install.yaml</code>). Controller của nó giờ theo dõi các object Application.'],
  k8sg_1_2: ['Manual step 2 of 2: apply the <b>root Application</b>, which points at <code>apps/</code>. Argo CD compares that folder with the cluster: OutOfSync.', 'Bước thủ công 2/2: apply <b>root Application</b>, trỏ tới <code>apps/</code>. Argo CD so thư mục đó với cluster: OutOfSync.'],
  k8sg_1_3: ['Root syncs. The files in <code>apps/</code> are themselves Application manifests, so syncing root creates three child Applications. This is <b>app-of-apps</b>.', 'Root được sync. Các file trong <code>apps/</code> chính là manifest Application, nên sync root sẽ tạo ra ba Application con. Đây là <b>app-of-apps</b>.'],
  k8sg_1_4: ['Each child syncs its own path: payments Deployment + Service, ingress controller, monitoring stack. From now on, nobody runs kubectl apply: a commit to Git is the deployment.', 'Mỗi app con sync path của nó: Deployment + Service của payments, ingress controller, bộ monitoring. Từ giờ không ai chạy kubectl apply: một commit vào Git chính là một lần deploy.'],
  k8sg_2_0: ['All Synced and Healthy. payments runs image 1.4.0. Press Step to merge a pull request that bumps the tag.', 'Tất cả Synced và Healthy. payments chạy image 1.4.0. Bấm Bước để merge pull request nâng tag.'],
  k8sg_2_1: ['PR merged: Git now says <code>image: payments:{tag}</code>. The cluster has not changed yet.', 'PR đã merge: Git giờ ghi <code>image: payments:{tag}</code>. Cluster chưa thay đổi.'],
  k8sg_2_2: ['Argo CD notices the new commit (it polls the repo, every 3 minutes by default, or gets a webhook). Live ≠ Git → <b>OutOfSync</b>; the diff shows the image line.', 'Argo CD phát hiện commit mới (nó poll repo, mặc định mỗi 3 phút, hoặc nhận webhook). Live ≠ Git → <b>OutOfSync</b>; diff hiện dòng image.'],
  k8sg_2_3: ['Sync (automatic here; production often requires a manual click): Argo CD applies the manifest, the Deployment template changes, a new ReplicaSet rolls out. Health: <b>Progressing</b>.', 'Sync (ở đây tự động; production thường cần bấm tay): Argo CD apply manifest, template của Deployment đổi, ReplicaSet mới được rollout. Health: <b>Progressing</b>.'],
  k8sg_2_4: ['Rollout finished: <b>Synced + Healthy</b>. The cluster matches Git and Git history says who changed what and when.', 'Rollout xong: <b>Synced + Healthy</b>. Cluster khớp Git, và lịch sử Git cho biết ai đổi gì, khi nào.'],
  k8sg_2_4bad: ['The tag does not exist: Pods are in ImagePullBackOff. Once the rollout passes its progress deadline, Argo CD shows <b>Synced but Degraded</b>: Git and cluster match, and the app is still broken. Sync status and health are two different questions.', 'Tag không tồn tại: Pod rơi vào ImagePullBackOff. Khi rollout quá progress deadline, Argo CD hiện <b>Synced nhưng Degraded</b>: Git và cluster khớp nhau, mà app vẫn hỏng. Trạng thái sync và health là hai câu hỏi khác nhau.'],
  k8sg_3_0: ['Git says replicas 2 and the cluster has 2. Choose self-heal on or off, then inject drift: someone runs kubectl scale during an incident.', 'Git ghi replicas 2 và cluster có 2. Chọn bật hoặc tắt self-heal, rồi tạo drift: ai đó chạy kubectl scale giữa sự cố.'],
  k8sg_3_1: ['Live replicas = 5, Git = 2 → Argo CD marks the app <b>OutOfSync</b>. Press Step.', 'Live replicas = 5, Git = 2 → Argo CD đánh dấu app <b>OutOfSync</b>. Bấm Bước.'],
  k8sg_3_2on: ['Self-heal is on: Argo CD re-applies Git and replicas go back to 2. The manual fix is silently undone; if 5 was right, it has to go into Git.', 'Self-heal bật: Argo CD apply lại theo Git và replicas về 2. Thao tác tay bị lặng lẽ hoàn tác; nếu 5 là đúng thì phải đưa vào Git.'],
  k8sg_3_2off: ['Self-heal is off: auto-sync only reacts to new commits, so the drift stays and the app stays OutOfSync until someone syncs or Git changes. Visible, but not corrected.', 'Self-heal tắt: auto-sync chỉ phản ứng với commit mới, nên drift vẫn còn và app vẫn OutOfSync cho tới khi có người sync hoặc Git thay đổi. Thấy được, nhưng không được sửa.'],
  k8sg_3_need: ['Inject drift first (the red button).', 'Hãy tạo drift trước (nút đỏ).'],
  k8sg_4_0: ['Release 1.4.2 shipped and errors spiked. Git says 1.4.2. Press Step to roll back the GitOps way.', 'Bản 1.4.2 lên và lỗi tăng vọt. Git ghi 1.4.2. Bấm Bước để rollback theo cách GitOps.'],
  k8sg_4_1: ['<code>git revert</code> creates a new commit that sets the tag back to 1.4.1. History keeps both the bad release and its revert.', '<code>git revert</code> tạo commit mới đặt tag về 1.4.1. Lịch sử giữ cả bản lỗi lẫn commit revert.'],
  k8sg_4_2: ['Argo CD sees the commit, syncs, the Deployment rolls back to 1.4.1. Synced + Healthy, and Git still describes reality. Note: this reverts manifests, not database migrations that 1.4.2 already ran.', 'Argo CD thấy commit, sync, Deployment quay về 1.4.1. Synced + Healthy, và Git vẫn mô tả đúng thực tế. Lưu ý: việc này chỉ revert manifest, không revert database migration mà 1.4.2 đã chạy.'],
  k8sg_4_ui: ['Argo CD’s own History → Rollback deploys an older revision, but it is refused while auto-sync is enabled, and afterwards the cluster no longer matches Git. Fine for an emergency; follow it with a Git revert.', 'Chức năng History → Rollback của Argo CD deploy lại revision cũ, nhưng bị từ chối khi đang bật auto-sync, và sau đó cluster không còn khớp Git. Dùng khi khẩn cấp; sau đó vẫn phải revert trong Git.'],
  k8sg_5_push: ['<b>Push</b>: the CI pipeline holds cluster credentials and runs kubectl/helm at the end of the build. Simple, but CI can change production, and nobody notices later drift.', '<b>Push</b>: pipeline CI giữ credential của cluster và chạy kubectl/helm ở cuối build. Đơn giản, nhưng CI có quyền sửa production, và không ai phát hiện drift về sau.'],
  k8sg_5_pull: ['<b>Pull</b>: an agent inside the cluster (Argo CD, Flux) pulls Git and applies. Cluster credentials never leave the cluster, and drift is detected continuously. CI only builds the image and opens a PR that bumps the tag.', '<b>Pull</b>: một agent trong cluster (Argo CD, Flux) kéo Git về rồi apply. Credential của cluster không bao giờ rời cluster, và drift được phát hiện liên tục. CI chỉ build image và mở PR nâng tag.'],
  k8sg_5_sec0: ['If everything is in Git, where do secrets go? Press Step to see the options.', 'Nếu mọi thứ nằm trong Git thì secret để đâu? Bấm Bước để xem các lựa chọn.'],
  k8sg_sec_plain: ['Plain Secret YAML in Git: ✗ base64 is readable by anyone with repo access.', 'Secret YAML thường trong Git: ✗ ai có quyền đọc repo cũng đọc được base64.'],
  k8sg_sec_sealed: ['Sealed Secrets: Git stores an encrypted SealedSecret; only the in-cluster controller holds the key to turn it into a Secret.', 'Sealed Secrets: Git lưu SealedSecret đã encrypt; chỉ controller trong cluster có key để biến nó thành Secret.'],
  k8sg_sec_eso: ['External Secrets Operator: Git stores only a reference; values come from Vault or a cloud secret manager.', 'External Secrets Operator: Git chỉ lưu tham chiếu; giá trị lấy từ Vault hoặc secret manager của cloud.'],
  k8sg_sec_sops: ['SOPS: files encrypted with KMS/age keys, decrypted at deploy time by a plugin.', 'SOPS: file được encrypt bằng key KMS/age, giải mã lúc deploy bởi plugin.'],
  k8sg_done: ['End of this stage. Pick another stage or press Reset.', 'Hết giai đoạn này. Chọn giai đoạn khác hoặc bấm Đặt lại.'],
  k8sg_live_rolling: [' (rolling…)', ' (đang rolling…)'], k8sg_live_pull: [' (new Pod ImagePullBackOff, old Pods still serving)', ' (Pod mới ImagePullBackOff, Pod cũ vẫn phục vụ)'],
  k8sg_live_ci: ['CI runner → kubectl apply (holds cluster credentials)', 'CI runner → kubectl apply (giữ credential của cluster)'], k8sg_live_argo: ['argocd (inside the cluster) ← pulls Git', 'argocd (trong cluster) ← kéo Git về'],
  k8sg_synced: ['Synced', 'Synced'], k8sg_oos: ['OutOfSync', 'OutOfSync'], k8sg_healthy: ['Healthy', 'Healthy'], k8sg_prog: ['Progressing', 'Progressing'], k8sg_degraded: ['Degraded', 'Degraded'], k8sg_missing: ['Missing', 'Missing'],
})

VIZ['k8s-gitops'] = function(el){
  el.innerHTML = vzShell(t('k8sg_title'), `<div data-k8s="root"></div>${vzControls({ play: true, step: true, speed: true })}`, t('k8sg_try'), t('k8sg_expect'))
  const root = el.querySelector('[data-k8s="root"]')
  const LAST = { 1: 4, 2: 4, 3: 2, 4: 2, 5: 4 }
  let G
  function fresh(stage){
    const heal = G ? G.heal : true, push = G ? G.push : false
    G = { stage, f: 0, heal, push, bad: false, drift: false, ui: false, msg: '' }
    G.msg = stage === 5 ? t(push ? 'k8sg_5_push' : 'k8sg_5_pull') + '<br>' + t('k8sg_5_sec0') : t('k8sg_' + stage + '_0')
  }
  // Derive the three panes from (stage, frame).
  function model(){
    const s = G.stage, f = G.f
    const m = { git: [], argo: null, apps: [], live: [] }
    const synced = (name, sync, health) => ({ name, sync, health })
    if (s === 1) {
      m.git = ['apps/payments.yaml', 'apps/ingress.yaml', 'apps/monitoring.yaml', 'services/payments/', 'platform/ingress/', 'platform/monitoring/']
      if (f >= 1) { m.argo = true; m.live.push('ns argocd: argocd-server, repo-server, application-controller') }
      if (f >= 2) m.apps.push(synced('root', f >= 3 ? 'Synced' : 'OutOfSync', f >= 3 ? 'Healthy' : 'Missing'))
      if (f >= 3) ['payments', 'ingress', 'monitoring'].forEach(n => m.apps.push(synced(n, f >= 4 ? 'Synced' : 'OutOfSync', f >= 4 ? 'Healthy' : 'Missing')))
      if (f >= 4) m.live.push('ns payments: Deployment payments (2/2), Service', 'ns ingress-nginx: ingress controller', 'ns monitoring: Prometheus, Grafana')
      return m
    }
    m.argo = true
    if (s === 2) {
      const tag = G.bad ? '1.4.1-typo' : '1.4.1', gitTag = f >= 1 ? tag : '1.4.0', liveTag = f >= 3 ? tag : '1.4.0'
      m.git = ['services/payments/deployment.yaml → image: payments:' + gitTag]
      const sync = f === 2 ? 'OutOfSync' : 'Synced'
      const health = f === 3 ? 'Progressing' : f >= 4 && G.bad ? 'Degraded' : 'Healthy'
      m.apps.push(synced('payments', sync, health))
      m.live.push('Deployment payments → payments:' + liveTag + (f === 3 ? t('k8sg_live_rolling') : f >= 4 && G.bad ? t('k8sg_live_pull') : ''))
    }
    if (s === 3) {
      m.git = ['services/payments/deployment.yaml → replicas: 2']
      const liveRep = G.drift && !(f >= 2 && G.heal) ? 5 : 2
      m.apps.push(synced('payments', liveRep !== 2 ? 'OutOfSync' : 'Synced', 'Healthy'))
      m.live.push('Deployment payments → replicas: ' + liveRep + (liveRep === 5 ? ' (kubectl scale)' : ''))
    }
    if (s === 4) {
      const gitTag = f >= 1 && !G.ui ? '1.4.1' : '1.4.2', liveTag = f >= 2 || G.ui ? '1.4.1' : '1.4.2'
      m.git = ['a1b2c3 release 1.4.2', ...(f >= 1 && !G.ui ? ['d4e5f6 Revert "release 1.4.2"'] : []), 'image: payments:' + gitTag]
      m.apps.push(synced('payments', f === 1 && !G.ui ? 'OutOfSync' : (G.ui ? 'OutOfSync' : 'Synced'), liveTag === '1.4.2' ? 'Degraded' : 'Healthy'))
      m.live.push('Deployment payments → payments:' + liveTag)
    }
    if (s === 5) {
      m.git = ['services/payments/', 'secrets/: ?']
      m.argo = !G.push
      m.apps.push(synced('payments', 'Synced', 'Healthy'))
      m.live.push(G.push ? t('k8sg_live_ci') : t('k8sg_live_argo'))
    }
    return m
  }
  function stateChip(v){ const c = { Synced: 'ok', Healthy: 'ok', OutOfSync: 'warn', Progressing: 'warn', Degraded: 'bad', Missing: 'mute' }[v]; const key = { Synced: 'synced', OutOfSync: 'oos', Healthy: 'healthy', Progressing: 'prog', Degraded: 'degraded', Missing: 'missing' }[v]
    return `<span class="vz-chip" style="border-color:${tone(c)};color:${tone(c)}">${{ ok: '✓', warn: '…', bad: '✗', mute: '○' }[c]} ${t('k8sg_' + key)}</span>` }
  function step(){
    const s = G.stage
    if (s === 3 && !G.drift) { G.msg = t('k8sg_3_need'); draw(); return false }
    if (G.f >= LAST[s]) { G.msg = t('k8sg_done'); draw(); return false }
    G.f++
    if (s === 1 || s === 2) G.msg = G.f === 4 && s === 2 && G.bad ? t('k8sg_2_4bad') : t('k8sg_' + s + '_' + G.f, { tag: G.bad ? '1.4.1-typo' : '1.4.1' })
    if (s === 3) G.msg = G.f === 1 ? t('k8sg_3_1') : t(G.heal ? 'k8sg_3_2on' : 'k8sg_3_2off')
    if (s === 4) G.msg = t('k8sg_4_' + G.f)
    if (s === 5) G.msg = t('k8sg_sec_' + ['plain', 'sealed', 'eso', 'sops'][G.f - 1])
    draw(); return G.f < LAST[s]
  }
  function draw(){
    const m = model(), s = G.stage
    const pane = (title, inner) => `<div style="${BOX};flex:1;min-width:190px"><div style="font-weight:700;margin-bottom:4px">${title}</div>${inner}</div>`
    const git = pane('📁 ' + t('k8sg_git'), `<div style="${MONO};font-size:11px">${m.git.map(vzEsc).join('<br>')}</div>`)
    const argo = pane('🐙 ' + t('k8sg_argo'), !m.argo ? `<i style="color:var(--hint)">${t('k8sg_noargo')}</i>` : (m.apps.length ? m.apps.map(a => `<div style="margin:2px 0"><span style="${MONO}">${a.name}</span> ${stateChip(a.sync)} ${stateChip(a.health)}</div>`).join('') : `<i style="color:var(--hint)">${t('k8sg_none')}</i>`))
    const live = pane('☸ ' + t('k8sg_cluster'), m.live.length ? `<div style="font-size:11.5px">${m.live.map(vzEsc).join('<br>')}</div>` : `<i style="color:var(--hint)">${t('k8sg_none')}</i>`)
    const flow = s === 5 && G.push ? `${git}<span style="align-self:center">→ CI →</span>${live}` : `${git}<span style="align-self:center">${s === 5 ? '← pull' : '→'}</span>${argo}<span style="align-self:center">→</span>${live}`
    const extra = []
    if (s === 2) extra.push(btn('badtag', (G.bad ? '☑ ' : '☐ ') + t('k8sg_b_badtag'), undefined, G.bad ? 'bad' : ''))
    if (s === 3) extra.push(btn('drift', t('k8sg_b_drift'), undefined, 'bad'), btn('heal', G.heal ? t('k8sg_b_heal_on') : t('k8sg_b_heal_off'), undefined, G.heal ? 'viz-btn-ok' : ''))
    if (s === 4) extra.push(btn('uirb', t('k8sg_b_uirb')))
    if (s === 5) extra.push(btn('model', t('k8sg_b_pull'), 'pull', G.push ? '' : 'on'), btn('model', t('k8sg_b_push'), 'push', G.push ? 'on' : ''))
    const secrets = s === 5 ? `<div style="${ROW}">${['plain', 'sealed', 'eso', 'sops'].slice(0, G.f).map((k, i) => `<div style="${BOX};border-color:${tone(i === 0 ? 'bad' : 'ok')};flex:1;min-width:180px">${t('k8sg_sec_' + k)}</div>`).join('')}</div>` : ''
    root.innerHTML = `<div style="${ROW}">${[1, 2, 3, 4, 5].map(n => `<button class="viz-btn${n === s ? ' on' : ''}" data-act="stage" data-arg="${n}" aria-pressed="${n === s}">${t('k8sg_s' + n)}</button>`).join('')}</div>
      ${extra.length ? `<div style="${ROW}">${extra.join('')}</div>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${flow}</div>${secrets}`
    vzCaption(el, G.msg)
  }
  const run = runner(el, step, 1500)
  onClick(el, b => {
    const vz = b.getAttribute('data-vz'), sp = b.getAttribute('data-speed'), a = b.getAttribute('data-act'), arg = b.getAttribute('data-arg')
    if (vz === 'play') return run.toggle()
    if (vz === 'step') { run.stop(); step(); return }
    if (vz === 'reset') { run.stop(); const bad = G.bad; fresh(G.stage); G.bad = bad; draw(); return }
    if (sp) return run.speed(sp, b)
    if (a === 'stage') { run.stop(); fresh(+arg) }
    if (a === 'badtag') { G.bad = !G.bad; G.f = 0; G.msg = t('k8sg_2_0') }
    if (a === 'drift') { G.drift = true; G.f = 0; G.msg = t('k8sg_3_1') }
    if (a === 'heal') { G.heal = !G.heal; G.drift = false; G.f = 0; G.msg = t('k8sg_3_0') }
    if (a === 'uirb') { G.ui = true; G.f = LAST[4]; G.msg = t('k8sg_4_ui') }
    if (a === 'model') { G.push = arg === 'push'; G.msg = t(G.push ? 'k8sg_5_push' : 'k8sg_5_pull') }
    draw()
  })
  fresh(1); draw()
}

})()
