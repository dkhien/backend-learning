// ================================================================
// INTERACTIVE VISUALISATIONS (legacy set, guided)
// btree, gc, deadlock, n1, tcp, proxy, oomkill, hpa, deploy, expandcontract, gitops.
// Each one: goal sentence, step strip, NEXT line, one pulsing primary button, a short
// caption (what just happened). All text goes through t() / vzI18n (keys prefixed lg_).
// Rules: docs/superpowers/guides/visual-guide.md. Helpers: viz/_common.js (hoisted).
// ================================================================

const VIZ = {}

vzI18n({
  lg_next_pick: 'Click <b>{b}</b>.', lg_next_try: 'Try <b>{b}</b>, or press Reset.', lg_next_done: 'Done. Press <b>↺ Reset</b> to replay.',
  lg_watch: 'Watching the animation…', lg_reset: 'Reset',
  // btree
  lg_bt_title: 'B-tree index', lg_bt_goal: 'Search a value and count the page reads the index needs.',
  lg_bt_s1: 'Pick a value', lg_bt_s2: 'Walk the tree', lg_bt_s3: 'Compare cost', lg_bt_pick: 'a value',
  lg_bt_label: 'Search for:', lg_bt_root: 'Root', lg_bt_leaf: 'Leaf', lg_bt_heap: 'Heap page',
  lg_bt_c0: 'The tree narrows the range at each level, so it never scans the table.',
  lg_bt_c1: 'Root page: {v} is inside 1–700, so follow the matching branch.',
  lg_bt_c2: 'Branch {l}: the range still holds {v}, so go down to a leaf.',
  lg_bt_c3: 'Leaf {l}: it holds a pointer to the row.',
  lg_bt_c4: 'Heap fetch: read the row itself from disk.',
  lg_bt_c5: 'Done in {n} page reads. A seq scan reads all ~4400 pages.',
  lg_bt_chip: 'Page reads: {n}',
  // gc
  lg_gc_title: 'JVM heap and GC', lg_gc_goal: 'Fill the heap, then watch garbage collection clean it.',
  lg_gc_s1: 'Allocate', lg_gc_s2: 'Minor GC', lg_gc_s3: 'Promote to Old', lg_gc_s4: 'Full GC',
  lg_gc_alloc: 'Allocate objects', lg_gc_minor: 'Minor GC', lg_gc_full: 'Full GC',
  lg_gc_eden: 'Eden (new objects)', lg_gc_surv: 'Survivor', lg_gc_old: 'Old Gen (long-lived)',
  lg_gc_c0: 'The heap is empty. New objects are born in <b>Eden</b>.',
  lg_gc_c_alloc: 'Allocation filled Eden to {n}%.',
  lg_gc_c_full: 'Eden is full. A Minor GC has to run now.',
  lg_gc_c_minor: '<b>Minor GC</b> dropped {g}% garbage; {s}% survived into Survivor.',
  lg_gc_c_promote: 'Survivors aged {a} cycles and moved to <b>Old Gen</b> ({p}%).',
  lg_gc_c_old: 'Old Gen is above 85%. A Full GC is due.',
  lg_gc_c_pause: '<b>Full GC</b>: every thread is paused. Wait…',
  lg_gc_c_fulldone: 'Full GC freed {f}% of Old Gen. The pause shows up as an API latency spike.',
  lg_gc_why_minor: 'Allocate objects first: Eden is nearly empty.', lg_gc_why_full: 'Nothing in Old Gen yet.',
  // deadlock
  lg_dl_title: 'Deadlock', lg_dl_goal: 'Step two transactions into a deadlock, then see the fix.',
  lg_dl_s1: 'Take locks', lg_dl_s2: 'Cross-wait', lg_dl_s3: 'Deadlock', lg_dl_s4: 'Fix it',
  lg_dl_next: '▶ Next step', lg_dl_a: 'Transaction A', lg_dl_b: 'Transaction B', lg_dl_row: 'Row {n}', lg_dl_acct: 'acct {n}',
  lg_dl_wait: '⏳ waiting for row {n}',
  lg_dl_c0: 'Both transactions have begun. No locks yet.',
  lg_dl_c1: 'A locks row 1 and carries on.',
  lg_dl_c2: 'B locks row 2. Each holds one lock.',
  lg_dl_c3: 'B wants row 1, which A holds, so B waits.',
  lg_dl_c4: 'A wants row 2, which B holds. Each waits for the other: a <b>circular wait</b>.',
  lg_dl_c5: '🔴 Postgres detects the <b>deadlock</b>, rolls A back, and B proceeds.',
  lg_dl_c6: '✓ <b>Fix</b>: always lock the lower id first. A circular wait becomes impossible.',
  lg_dl_t0: 'BEGIN', lg_dl_t1: 'UPDATE account 1\n(lock row 1 ✓)', lg_dl_t2: 'BEGIN\nUPDATE account 2\n(lock row 2 ✓)',
  lg_dl_t3: 'UPDATE account 1\n⏳ waiting…', lg_dl_t4: 'UPDATE account 2\n⏳ waiting…', lg_dl_tA6: 'ROLLBACK ✗', lg_dl_tB6: 'COMMIT ✓',
  lg_dl_tA7: 'ORDER BY id\nlock row 1 first ✓', lg_dl_tB7: 'ORDER BY id\nwaits for row 1…',
  // n1
  lg_n1_title: 'N+1 queries', lg_n1_goal: 'Compare how many SQL queries two fetch styles send.',
  lg_n1_s1: 'Run LAZY', lg_n1_s2: 'Run JOIN FETCH', lg_n1_s3: 'Compare',
  lg_n1_bad: '▶ Run with LAZY (N+1)', lg_n1_good: '▶ Run with JOIN FETCH', lg_n1_code: 'App code', lg_n1_log: 'SQL log',
  lg_n1_logbad: 'SQL log: watch it scroll', lg_n1_loggood: 'SQL log: just 1 query', lg_n1_chip: 'Queries: {n}',
  lg_n1_c0: 'Ten accounts, each with transactions. Same result, two ways to load it.',
  lg_n1_c_bad: 'LAZY loads the transactions of each account on demand: 1 query plus one per account.',
  lg_n1_c_badend: '🔴 11 queries for 10 accounts. With 1000 accounts that is 1001 queries.',
  lg_n1_c_good: '<b>JOIN FETCH</b> loads accounts and transactions in one query.',
  lg_n1_c_goodend: '✓ 1 query, however many accounts. The N+1 problem is gone.',
  // tcp
  lg_tcp_title: 'TCP and TLS handshake', lg_tcp_goal: 'See how many round trips pass before the first byte of data.',
  lg_tcp_s1: 'Connect (TCP)', lg_tcp_s2: 'Encrypt (TLS)', lg_tcp_s3: 'Send data',
  lg_tcp_go: '▶ Animate connection', lg_tcp_client: 'Client', lg_tcp_server: 'Server',
  lg_tcp_c1: '<b>SYN</b>: the client asks to connect.', lg_tcp_c2: '<b>SYN-ACK</b>: the server says it is listening.',
  lg_tcp_c3: '<b>ACK</b>: connection established. One round trip spent.',
  lg_tcp_c4: '<b>ClientHello</b>: supported ciphers and a key share.',
  lg_tcp_c5: 'ServerHello + certificate: TLS 1.3 needs one more round trip.',
  lg_tcp_c6: 'Finally the first HTTP request, after two round trips of setup.',
  lg_tcp_c7: 'The response arrives. Reusing the connection skips all the setup.',
  // proxy
  lg_px_title: 'Spring proxy', lg_px_goal: 'Follow a call through the proxy, then see how a self-call skips it.',
  lg_px_s1: 'External call', lg_px_s2: 'Self-call', lg_px_ext: 'External call (works)', lg_px_self: 'Self-invocation (broken)',
  lg_px_caller: 'External caller', lg_px_proxy: 'CGLIB proxy', lg_px_real: 'Real bean',
  lg_px_e1: 'OtherService calls processPayment().', lg_px_e2: 'The proxy intercepts and starts the transaction.',
  lg_px_e3: 'The real method runs inside the transaction.', lg_px_e4: 'The proxy commits or rolls back. ✓ Done.',
  lg_px_f3: 'processPayment() then calls this.validateAndNotify().',
  lg_px_f4: '⚠ <b>this</b> is the real bean, not the proxy. The proxy is bypassed.',
  lg_px_f5: '🔴 validateAndNotify() runs with no transaction.',
  // oomkill
  lg_oom_title: 'Container memory budget', lg_oom_goal: 'Add up the whole JVM footprint and compare it with the limit.',
  lg_oom_s1: 'Small limit', lg_oom_s2: 'Bigger limit', lg_oom_s3: 'Read QoS',
  lg_oom_b1: 'Check the 512 MB limit', lg_oom_b2: 'Check the 768 MB limit',
  lg_oom_lim: 'Container memory limit: {n} MB', lg_oom_heap: 'Heap', lg_oom_meta: 'Metaspace', lg_oom_thr: 'Thread stacks',
  lg_oom_buf: 'Netty buffers', lg_oom_over: '⚠ Over limit', lg_oom_bad: 'Total ~574 MB > 512 MB limit → OOMKill (exit 137)',
  lg_oom_good: 'Total ~766 MB < 768 MB → safe ✓',
  lg_oom_c0: 'Heap is not the whole picture: metaspace, stacks and buffers count too.',
  lg_oom_c1: 'Heap 384 MB plus the rest is about 574 MB. The kernel kills the container.',
  lg_oom_c2: 'With a bigger limit the same JVM fits, so it survives.',
  lg_oom_c3: '<b>QoS</b> decides who is evicted first under memory pressure. Production should be Guaranteed.',
  lg_oom_qb: 'BestEffort', lg_oom_qm: 'Burstable', lg_oom_qg: 'Guaranteed',
  lg_oom_qbd: 'no requests or limits<br>First evicted', lg_oom_qmd: 'requests &lt; limits<br>Evicted second',
  lg_oom_qgd: 'requests = limits<br>Last evicted. Use in production',
  // hpa
  lg_hpa_title: 'Autoscaling (HPA)', lg_hpa_goal: 'Watch a load spike make Kubernetes add pods, then remove them.',
  lg_hpa_s1: 'Load rises', lg_hpa_s2: 'Scale up', lg_hpa_s3: 'Scale down',
  lg_hpa_go: '▶ Simulate load spike', lg_hpa_cpu: 'CPU %', lg_hpa_pods: 'Pods', lg_hpa_phase: 'Phase', lg_hpa_unit: '{n} pods',
  lg_hpa_p0: 'Normal', lg_hpa_p1: 'Load rising', lg_hpa_p2: '▲ HPA triggers (>50%)', lg_hpa_p3: 'Scaling up…', lg_hpa_p4: 'Load handled',
  lg_hpa_p5: 'Load drops: 5 min window starts', lg_hpa_p6: 'Stabilising (5 min)…', lg_hpa_p7: '▼ Scale down after window',
  lg_hpa_c0: 'CPU is 15% on 2 pods.', lg_hpa_c1: 'CPU rises as traffic grows.', lg_hpa_c2: 'CPU passes the 50% target, so <b>HPA</b> decides to add pods.',
  lg_hpa_c3: 'Pods go from 2 to 4 and CPU falls.', lg_hpa_c4: 'The extra pods absorb the load.', lg_hpa_c5: 'Load drops, but HPA waits.',
  lg_hpa_c6: 'A stabilisation window avoids flapping.', lg_hpa_c7: 'After the window it scales back to 2.',
  lg_hpa_warn: '⚠ CPU-based HPA misses DB-bound services: they idle at &lt;5% CPU while saturated. Scale on <code>hikaricp_connections_pending</code> (KEDA).',
  // deploy
  lg_dp_title: 'Deployment strategies', lg_dp_goal: 'Compare three rollout strategies and which migrations each allows.',
  lg_dp_s1: 'Rolling', lg_dp_s2: 'Blue-Green', lg_dp_s3: 'Canary',
  lg_dp_rolling: 'Rolling', lg_dp_bluegreen: 'Blue-Green', lg_dp_canary: 'Canary',
  lg_dp_c_rolling: '<b>Rolling</b> swaps pods gradually. V1 and V2 overlap, so migrations must keep V1 working.',
  lg_dp_c_bluegreen: '<b>Blue-Green</b> runs two full environments and switches at once. No overlap, but double cost.',
  lg_dp_c_canary: '<b>Canary</b> sends a small share of traffic to V2 first. Both versions share one DB.',
  lg_dp_safe: '✓ Safe migrations', lg_dp_unsafe: '✗ Risky migrations', lg_dp_mig: 'Migration safety for this strategy',
  lg_dp_t0: 't=0', lg_dp_t1: 't=30s', lg_dp_t2: 't=60s (done)', lg_dp_v1: 'V1 pods', lg_dp_v2: 'V2 pods', lg_dp_overlap: '⚠ V1+V2 overlap',
  lg_dp_both: 'Both versions serve traffic', lg_dp_ran: 'Migration already ran on V2',
  lg_dp_r_safe: 'Add nullable column|Add index (CONCURRENTLY)|Add new table', lg_dp_r_unsafe: 'Rename column|Drop column|Change column type',
  lg_dp_b_safe: 'Anything: no overlap window|Destructive renames|Schema changes run on green while blue serves', lg_dp_b_unsafe: 'Double infra cost during cutover',
  lg_dp_c_safe: 'Only backward-compatible migrations', lg_dp_c_unsafe: 'Destructive migrations: V1 still uses the DB',
  lg_dp_lb: 'Load balancer', lg_dp_blue: '🔵 Blue (live)', lg_dp_green: '🟢 Green (staging)', lg_dp_blueb: 'V1 pods serving<br>DB: current schema',
  lg_dp_greenb: 'V2 pods ready<br>Migration already ran', lg_dp_ptb: '↓ pointing to Blue', lg_dp_ptg: '↓ pointing to Green ✓',
  lg_dp_switch: 'Switch traffic → Green', lg_dp_v1c: 'V1 pods (90%)', lg_dp_v2c: 'V2 canary (10%)', lg_dp_ing: 'Load balancer / Ingress',
  lg_dp_cnote: 'Both versions hit the same DB. Traffic weights are set by the infra team.',
  lg_dp_c_switched: 'Traffic switched in one step. Blue stays ready for instant rollback.',
  // expand-contract
  lg_ec_title: 'Expand-contract', lg_ec_goal: 'Rename a column in a live system without breaking old pods.',
  lg_ec_s1: 'Expand', lg_ec_s2: 'Migrate', lg_ec_s3: 'Contract',
  lg_ec_b1: 'Phase 1: Expand', lg_ec_b2: 'Phase 2: Migrate', lg_ec_b3: 'Phase 3: Contract',
  lg_ec_c1: 'Add the new column beside the old one. V2 writes both, V1 keeps reading the old. Rolling deploy is safe.',
  lg_ec_c2: 'Backfill every row so both columns are filled. V2 reads only the new column.',
  lg_ec_c3: 'V3 reads only the new column. Drop the old one once no old pod runs.',
  lg_ec_read: 'read', lg_ec_rw: 'read/write', lg_ec_w: 'write only', lg_ec_ign: 'ignored', lg_ec_gone: 'gone', lg_ec_drop: 'DROPPED',
  // gitops
  lg_go_title: 'GitOps pipeline', lg_go_goal: 'Click each step to see who owns it, from push to pods.',
  lg_go_s1: 'Code and CI', lg_go_s2: 'Config repo', lg_go_s3: 'Cluster',
  lg_go_owner: 'Owned by: {o}', lg_go_nextstep: 'step <b>{n}</b>',
  lg_go_l0: 'Code push', lg_go_l1: 'Jenkins', lg_go_l2: 'Values file update', lg_go_l3: 'ArgoCD detects drift', lg_go_l4: 'helm upgrade', lg_go_l5: 'K8s rolls out pods',
  lg_go_o0: 'You', lg_go_o1: 'CI pipeline', lg_go_o2: 'Pipeline', lg_go_o3: 'Platform infra', lg_go_o4: 'ArgoCD', lg_go_o5: 'Kubernetes',
  lg_go_d0: 'You write code and tests and open a PR. Merging to main starts the pipeline.',
  lg_go_d1: 'Jenkins tests, builds and pushes the image, tagged with the commit SHA. Never :latest.',
  lg_go_d2: 'The pipeline commits the new image.tag to the config repo. That Git commit is the deployment record.',
  lg_go_d3: 'ArgoCD compares Git with the cluster. Any difference is drift; it alerts or syncs.',
  lg_go_d4: 'ArgoCD runs helm upgrade with the new values. You never run it by hand in production.',
  lg_go_d5: 'K8s replaces pods by the Deployment strategy. Readiness probes pass, then traffic moves.'
}, {
  lg_next_pick: 'Bấm <b>{b}</b>.', lg_next_try: 'Thử <b>{b}</b>, hoặc bấm Đặt lại.', lg_next_done: 'Xong. Bấm <b>↺ Đặt lại</b> để xem lại.',
  lg_watch: 'Đang chạy animation…', lg_reset: 'Đặt lại',
  lg_bt_title: 'B-tree index', lg_bt_goal: 'Tìm một giá trị và đếm số page index phải đọc.',
  lg_bt_s1: 'Chọn giá trị', lg_bt_s2: 'Đi xuống cây', lg_bt_s3: 'So chi phí', lg_bt_pick: 'một giá trị',
  lg_bt_label: 'Tìm:', lg_bt_root: 'Root', lg_bt_leaf: 'Leaf', lg_bt_heap: 'Heap page',
  lg_bt_c0: 'Mỗi tầng cây thu hẹp khoảng tìm, nên không bao giờ quét cả bảng.',
  lg_bt_c1: 'Root page: {v} nằm trong 1–700, đi theo nhánh phù hợp.',
  lg_bt_c2: 'Branch {l}: khoảng này vẫn chứa {v}, đi xuống leaf.',
  lg_bt_c3: 'Leaf {l}: chứa con trỏ tới row.',
  lg_bt_c4: 'Heap fetch: đọc chính row từ đĩa.',
  lg_bt_c5: 'Xong sau {n} lần đọc page. Seq scan đọc cả ~4400 page.',
  lg_bt_chip: 'Số lần đọc page: {n}',
  lg_gc_title: 'Heap JVM và GC', lg_gc_goal: 'Làm đầy heap rồi xem garbage collection dọn dẹp.',
  lg_gc_s1: 'Cấp phát', lg_gc_s2: 'Minor GC', lg_gc_s3: 'Lên Old', lg_gc_s4: 'Full GC',
  lg_gc_alloc: 'Cấp phát object', lg_gc_minor: 'Minor GC', lg_gc_full: 'Full GC',
  lg_gc_eden: 'Eden (object mới)', lg_gc_surv: 'Survivor', lg_gc_old: 'Old Gen (sống lâu)',
  lg_gc_c0: 'Heap đang trống. Object mới sinh ra ở <b>Eden</b>.',
  lg_gc_c_alloc: 'Cấp phát làm Eden đầy {n}%.',
  lg_gc_c_full: 'Eden đầy. Phải chạy Minor GC ngay.',
  lg_gc_c_minor: '<b>Minor GC</b> bỏ {g}% rác; {s}% còn sống chuyển sang Survivor.',
  lg_gc_c_promote: 'Object sống qua {a} chu kỳ được đưa sang <b>Old Gen</b> ({p}%).',
  lg_gc_c_old: 'Old Gen trên 85%. Sắp phải Full GC.',
  lg_gc_c_pause: '<b>Full GC</b>: mọi thread bị dừng. Chờ…',
  lg_gc_c_fulldone: 'Full GC giải phóng {f}% Old Gen. Thời gian dừng hiện ra thành đỉnh latency của API.',
  lg_gc_why_minor: 'Hãy cấp phát object trước: Eden gần như trống.', lg_gc_why_full: 'Old Gen chưa có gì.',
  lg_dl_title: 'Deadlock', lg_dl_goal: 'Bước hai transaction vào deadlock, rồi xem cách sửa.',
  lg_dl_s1: 'Lấy lock', lg_dl_s2: 'Chờ chéo', lg_dl_s3: 'Deadlock', lg_dl_s4: 'Sửa',
  lg_dl_next: '▶ Bước tiếp', lg_dl_a: 'Transaction A', lg_dl_b: 'Transaction B', lg_dl_row: 'Row {n}', lg_dl_acct: 'acct {n}',
  lg_dl_wait: '⏳ đang chờ row {n}',
  lg_dl_c0: 'Hai transaction đã bắt đầu. Chưa có lock nào.',
  lg_dl_c1: 'A khoá row 1 và chạy tiếp.',
  lg_dl_c2: 'B khoá row 2. Mỗi bên giữ một lock.',
  lg_dl_c3: 'B cần row 1 đang do A giữ, nên B chờ.',
  lg_dl_c4: 'A cần row 2 đang do B giữ. Hai bên chờ nhau: <b>circular wait</b>.',
  lg_dl_c5: '🔴 Postgres phát hiện <b>deadlock</b>, rollback A, B chạy tiếp.',
  lg_dl_c6: '✓ <b>Cách sửa</b>: luôn khoá id nhỏ trước. Không thể có circular wait.',
  lg_dl_t0: 'BEGIN', lg_dl_t1: 'UPDATE account 1\n(khoá row 1 ✓)', lg_dl_t2: 'BEGIN\nUPDATE account 2\n(khoá row 2 ✓)',
  lg_dl_t3: 'UPDATE account 1\n⏳ đang chờ…', lg_dl_t4: 'UPDATE account 2\n⏳ đang chờ…', lg_dl_tA6: 'ROLLBACK ✗', lg_dl_tB6: 'COMMIT ✓',
  lg_dl_tA7: 'ORDER BY id\nkhoá row 1 trước ✓', lg_dl_tB7: 'ORDER BY id\nchờ row 1…',
  lg_n1_title: 'N+1 query', lg_n1_goal: 'So sánh số câu SQL của hai cách load dữ liệu.',
  lg_n1_s1: 'Chạy LAZY', lg_n1_s2: 'Chạy JOIN FETCH', lg_n1_s3: 'So sánh',
  lg_n1_bad: '▶ Chạy với LAZY (N+1)', lg_n1_good: '▶ Chạy với JOIN FETCH', lg_n1_code: 'Code ứng dụng', lg_n1_log: 'SQL log',
  lg_n1_logbad: 'SQL log: xem nó cuộn', lg_n1_loggood: 'SQL log: chỉ 1 query', lg_n1_chip: 'Query: {n}',
  lg_n1_c0: 'Mười account, mỗi cái có transaction. Cùng kết quả, hai cách load.',
  lg_n1_c_bad: 'LAZY load transaction của từng account khi cần: 1 query cộng thêm một query mỗi account.',
  lg_n1_c_badend: '🔴 11 query cho 10 account. Với 1000 account là 1001 query.',
  lg_n1_c_good: '<b>JOIN FETCH</b> load account và transaction trong một query.',
  lg_n1_c_goodend: '✓ 1 query dù bao nhiêu account. Hết N+1.',
  lg_tcp_title: 'Handshake TCP và TLS', lg_tcp_goal: 'Xem bao nhiêu round trip trôi qua trước byte dữ liệu đầu tiên.',
  lg_tcp_s1: 'Kết nối (TCP)', lg_tcp_s2: 'Mã hoá (TLS)', lg_tcp_s3: 'Gửi dữ liệu',
  lg_tcp_go: '▶ Chạy animation kết nối', lg_tcp_client: 'Client', lg_tcp_server: 'Server',
  lg_tcp_c1: '<b>SYN</b>: client xin kết nối.', lg_tcp_c2: '<b>SYN-ACK</b>: server báo đang lắng nghe.',
  lg_tcp_c3: '<b>ACK</b>: đã thiết lập kết nối. Tốn một round trip.',
  lg_tcp_c4: '<b>ClientHello</b>: các cipher hỗ trợ và key share.',
  lg_tcp_c5: 'ServerHello + certificate: TLS 1.3 tốn thêm một round trip.',
  lg_tcp_c6: 'Cuối cùng mới tới HTTP request đầu tiên, sau hai round trip chuẩn bị.',
  lg_tcp_c7: 'Response về. Tái sử dụng connection bỏ qua toàn bộ phần chuẩn bị.',
  lg_px_title: 'Proxy của Spring', lg_px_goal: 'Theo dõi một lời gọi qua proxy, rồi xem self-call bỏ qua proxy.',
  lg_px_s1: 'Gọi từ ngoài', lg_px_s2: 'Self-call', lg_px_ext: 'Gọi từ ngoài (chạy đúng)', lg_px_self: 'Self-invocation (hỏng)',
  lg_px_caller: 'Caller bên ngoài', lg_px_proxy: 'CGLIB proxy', lg_px_real: 'Bean thật',
  lg_px_e1: 'OtherService gọi processPayment().', lg_px_e2: 'Proxy chặn lại và mở transaction.',
  lg_px_e3: 'Method thật chạy bên trong transaction.', lg_px_e4: 'Proxy commit hoặc rollback. ✓ Xong.',
  lg_px_f3: 'processPayment() rồi gọi this.validateAndNotify().',
  lg_px_f4: '⚠ <b>this</b> là bean thật, không phải proxy. Proxy bị bỏ qua.',
  lg_px_f5: '🔴 validateAndNotify() chạy không có transaction.',
  lg_oom_title: 'Ngân sách bộ nhớ của container', lg_oom_goal: 'Cộng toàn bộ bộ nhớ JVM rồi so với limit.',
  lg_oom_s1: 'Limit nhỏ', lg_oom_s2: 'Limit lớn hơn', lg_oom_s3: 'Đọc QoS',
  lg_oom_b1: 'Xem limit 512 MB', lg_oom_b2: 'Xem limit 768 MB',
  lg_oom_lim: 'Limit bộ nhớ container: {n} MB', lg_oom_heap: 'Heap', lg_oom_meta: 'Metaspace', lg_oom_thr: 'Thread stack',
  lg_oom_buf: 'Netty buffer', lg_oom_over: '⚠ Vượt limit', lg_oom_bad: 'Tổng ~574 MB > limit 512 MB → OOMKill (exit 137)',
  lg_oom_good: 'Tổng ~766 MB < 768 MB → an toàn ✓',
  lg_oom_c0: 'Heap không phải tất cả: metaspace, stack và buffer cũng tính.',
  lg_oom_c1: 'Heap 384 MB cộng phần còn lại khoảng 574 MB. Kernel giết container.',
  lg_oom_c2: 'Limit lớn hơn thì cùng JVM đó vừa, nên sống được.',
  lg_oom_c3: '<b>QoS</b> quyết định ai bị đuổi trước khi thiếu bộ nhớ. Production nên là Guaranteed.',
  lg_oom_qb: 'BestEffort', lg_oom_qm: 'Burstable', lg_oom_qg: 'Guaranteed',
  lg_oom_qbd: 'không có request/limit<br>Bị đuổi đầu tiên', lg_oom_qmd: 'requests &lt; limits<br>Bị đuổi thứ hai',
  lg_oom_qgd: 'requests = limits<br>Đuổi sau cùng. Dùng cho production',
  lg_hpa_title: 'Autoscaling (HPA)', lg_hpa_goal: 'Xem tải tăng đột biến làm Kubernetes thêm pod rồi bớt pod.',
  lg_hpa_s1: 'Tải tăng', lg_hpa_s2: 'Scale up', lg_hpa_s3: 'Scale down',
  lg_hpa_go: '▶ Mô phỏng tải tăng đột biến', lg_hpa_cpu: 'CPU %', lg_hpa_pods: 'Pod', lg_hpa_phase: 'Giai đoạn', lg_hpa_unit: '{n} pod',
  lg_hpa_p0: 'Bình thường', lg_hpa_p1: 'Tải đang tăng', lg_hpa_p2: '▲ HPA kích hoạt (>50%)', lg_hpa_p3: 'Đang scale up…', lg_hpa_p4: 'Đã chịu được tải',
  lg_hpa_p5: 'Tải giảm: bắt đầu cửa sổ 5 phút', lg_hpa_p6: 'Đang ổn định (5 phút)…', lg_hpa_p7: '▼ Scale down sau cửa sổ',
  lg_hpa_c0: 'CPU 15% trên 2 pod.', lg_hpa_c1: 'CPU tăng khi traffic tăng.', lg_hpa_c2: 'CPU vượt mục tiêu 50%, nên <b>HPA</b> quyết định thêm pod.',
  lg_hpa_c3: 'Pod tăng từ 2 lên 4 và CPU giảm.', lg_hpa_c4: 'Các pod thêm gánh được tải.', lg_hpa_c5: 'Tải giảm nhưng HPA vẫn chờ.',
  lg_hpa_c6: 'Cửa sổ ổn định tránh co giãn liên tục.', lg_hpa_c7: 'Hết cửa sổ thì quay về 2 pod.',
  lg_hpa_warn: '⚠ HPA theo CPU bỏ sót service nghẽn DB: chúng chỉ dùng &lt;5% CPU dù đã quá tải. Hãy scale theo <code>hikaricp_connections_pending</code> (KEDA).',
  lg_dp_title: 'Chiến lược deploy', lg_dp_goal: 'So sánh ba cách rollout và migration nào hợp với từng cách.',
  lg_dp_s1: 'Rolling', lg_dp_s2: 'Blue-Green', lg_dp_s3: 'Canary',
  lg_dp_rolling: 'Rolling', lg_dp_bluegreen: 'Blue-Green', lg_dp_canary: 'Canary',
  lg_dp_c_rolling: '<b>Rolling</b> thay pod dần dần. V1 và V2 chạy chồng nhau, nên migration phải giữ V1 chạy được.',
  lg_dp_c_bluegreen: '<b>Blue-Green</b> chạy hai môi trường đầy đủ và chuyển một lần. Không chồng nhau, nhưng tốn gấp đôi.',
  lg_dp_c_canary: '<b>Canary</b> gửi một phần nhỏ traffic tới V2 trước. Hai phiên bản dùng chung một DB.',
  lg_dp_safe: '✓ Migration an toàn', lg_dp_unsafe: '✗ Migration rủi ro', lg_dp_mig: 'Độ an toàn của migration với chiến lược này',
  lg_dp_t0: 't=0', lg_dp_t1: 't=30s', lg_dp_t2: 't=60s (xong)', lg_dp_v1: 'Pod V1', lg_dp_v2: 'Pod V2', lg_dp_overlap: '⚠ V1+V2 chạy chồng',
  lg_dp_both: 'Cả hai phiên bản đều phục vụ', lg_dp_ran: 'Migration đã chạy trên V2',
  lg_dp_r_safe: 'Thêm cột nullable|Thêm index (CONCURRENTLY)|Thêm bảng mới', lg_dp_r_unsafe: 'Đổi tên cột|Xoá cột|Đổi kiểu cột',
  lg_dp_b_safe: 'Mọi thứ: không có cửa sổ chồng|Đổi tên phá huỷ|Đổi schema trên green khi blue vẫn phục vụ', lg_dp_b_unsafe: 'Tốn gấp đôi hạ tầng lúc chuyển',
  lg_dp_c_safe: 'Chỉ migration tương thích ngược', lg_dp_c_unsafe: 'Migration phá huỷ: V1 vẫn dùng DB',
  lg_dp_lb: 'Load balancer', lg_dp_blue: '🔵 Blue (đang chạy)', lg_dp_green: '🟢 Green (staging)', lg_dp_blueb: 'Pod V1 phục vụ<br>DB: schema hiện tại',
  lg_dp_greenb: 'Pod V2 sẵn sàng<br>Migration đã chạy', lg_dp_ptb: '↓ đang trỏ vào Blue', lg_dp_ptg: '↓ đang trỏ vào Green ✓',
  lg_dp_switch: 'Chuyển traffic → Green', lg_dp_v1c: 'Pod V1 (90%)', lg_dp_v2c: 'Canary V2 (10%)', lg_dp_ing: 'Load balancer / Ingress',
  lg_dp_cnote: 'Cả hai phiên bản dùng chung DB. Tỷ lệ traffic do team infra đặt.',
  lg_dp_c_switched: 'Traffic chuyển trong một bước. Blue vẫn sẵn sàng để rollback ngay.',
  lg_ec_title: 'Expand-contract', lg_ec_goal: 'Đổi tên cột trên hệ thống đang chạy mà không làm hỏng pod cũ.',
  lg_ec_s1: 'Expand', lg_ec_s2: 'Migrate', lg_ec_s3: 'Contract',
  lg_ec_b1: 'Phase 1: Expand', lg_ec_b2: 'Phase 2: Migrate', lg_ec_b3: 'Phase 3: Contract',
  lg_ec_c1: 'Thêm cột mới bên cạnh cột cũ. V2 ghi cả hai, V1 vẫn đọc cột cũ. Rolling deploy an toàn.',
  lg_ec_c2: 'Backfill mọi row để cả hai cột đều có dữ liệu. V2 chỉ đọc cột mới.',
  lg_ec_c3: 'V3 chỉ đọc cột mới. Xoá cột cũ khi không còn pod cũ nào chạy.',
  lg_ec_read: 'đọc', lg_ec_rw: 'đọc/ghi', lg_ec_w: 'chỉ ghi', lg_ec_ign: 'bỏ qua', lg_ec_gone: 'đã hết', lg_ec_drop: 'ĐÃ XOÁ',
  lg_go_title: 'GitOps pipeline', lg_go_goal: 'Bấm từng bước để biết ai sở hữu nó, từ push tới pod.',
  lg_go_s1: 'Code và CI', lg_go_s2: 'Config repo', lg_go_s3: 'Cluster',
  lg_go_owner: 'Do: {o}', lg_go_nextstep: 'bước <b>{n}</b>',
  lg_go_l0: 'Push code', lg_go_l1: 'Jenkins', lg_go_l2: 'Cập nhật values file', lg_go_l3: 'ArgoCD phát hiện drift', lg_go_l4: 'helm upgrade', lg_go_l5: 'K8s rollout pod',
  lg_go_o0: 'Bạn', lg_go_o1: 'CI pipeline', lg_go_o2: 'Pipeline', lg_go_o3: 'Platform infra', lg_go_o4: 'ArgoCD', lg_go_o5: 'Kubernetes',
  lg_go_d0: 'Bạn viết code, test và mở PR. Merge vào main sẽ khởi động pipeline.',
  lg_go_d1: 'Jenkins test, build và push image, gắn tag là commit SHA. Không bao giờ dùng :latest.',
  lg_go_d2: 'Pipeline commit image.tag mới vào config repo. Commit Git đó chính là bản ghi deploy.',
  lg_go_d3: 'ArgoCD so Git với cluster. Khác nhau là drift; nó cảnh báo hoặc sync.',
  lg_go_d4: 'ArgoCD chạy helm upgrade với values mới. Bạn không chạy tay trên production.',
  lg_go_d5: 'K8s thay pod theo chiến lược của Deployment. Readiness probe qua rồi traffic mới chuyển.'
})

// ── shared bits ───────────────────────────────────────────────
const lgxCSS = `<style>
.lgx-goal{display:block;text-transform:none;letter-spacing:0;font-size:15px;font-weight:700;color:var(--text);margin-top:4px;line-height:1.4}
.lgx .viz-btn{min-height:40px}.lgx .viz-val-btn{min-height:36px}
.lgx .viz-btn:disabled{opacity:.4}
.lgx .vz-primary{animation:vz-pulse 1.6s ease-out infinite}
.lgx .viz-val-btn.vz-primary{background:var(--accent);color:#fff;border-color:var(--accent)}
.lgx .viz-gitops-step.vz-primary{border-color:var(--accent)!important;animation:vz-pulse 1.6s ease-out infinite}
.lgx .viz-oom-grid,.lgx .viz-qos-grid{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
@media (prefers-reduced-motion:reduce){.lgx .vz-primary{animation:none}}
</style>`
function lgxShell(el, k, body) {
  el.innerHTML = vzShell(`${t('lg_' + k + '_title')}<span class="lgx-goal">${t('lg_' + k + '_goal')}</span>`, lgxCSS + body)
  if (el.classList) el.classList.add('lgx')
  return { $: s => el.querySelector(s), $$: s => [...el.querySelectorAll(s)] }
}
const lgxSay = (el, html) => vzNext(el, `<span>${html}</span>`)   // .vz-next is a flex row
const lgxPick = (b, label) => t('lg_next_pick', { b: label || b })
// Timer helper: tasks stop when the visual is re-mounted or removed.
function lgxTimer(el) {
  let run = 0
  const later = (fn, ms) => setTimeout(() => { if (token !== run || !el.isConnected) return; fn() }, ms)
  let token = 0
  return { start() { token = ++run }, later, stop() { token = ++run } }
}
const lgxLines = s => String(s).replace(/\n/g, '<br>')

Object.assign(VIZ, {

  // ── B-tree traversal ───────────────────────────────────────
  btree(el) {
    const { $, $$ } = lgxShell(el, 'bt', `
      <div class="viz-search-row"><span class="viz-label">${t('lg_bt_label')}</span>
        ${[42, 155, 302, 487, 601].map(v => `<button type="button" class="viz-val-btn" data-v="${v}">${v}</button>`).join('')}
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
      <div id="btree-svg-wrap"></div>
      <div class="vz-controls" style="margin-top:6px"><span class="vz-chip" data-chip>${t('lg_bt_chip', { n: 0 })}</span></div>`)
    const nodes = {
      root: { label: t('lg_bt_root'), range: [1, 700], x: 300, y: 20, ch: ['b1', 'b2', 'b3'] },
      b1: { label: '1–200', range: [1, 200], x: 100, y: 110, ch: ['l1', 'l2'] },
      b2: { label: '201–450', range: [201, 450], x: 300, y: 110, ch: ['l3', 'l4'] },
      b3: { label: '451–700', range: [451, 700], x: 500, y: 110, ch: ['l5', 'l6'] },
      l1: { label: '1–100', range: [1, 100], x: 40, y: 200, ch: [] }, l2: { label: '101–200', range: [101, 200], x: 140, y: 200, ch: [] },
      l3: { label: '201–325', range: [201, 325], x: 240, y: 200, ch: [] }, l4: { label: '326–450', range: [326, 450], x: 340, y: 200, ch: [] },
      l5: { label: '451–570', range: [451, 570], x: 440, y: 200, ch: [] }, l6: { label: '571–700', range: [571, 700], x: 540, y: 200, ch: [] }
    }
    let svg = '<svg viewBox="0 0 640 295" style="width:100%;font-family:inherit">'
    for (const n of Object.values(nodes)) for (const c of n.ch) svg += `<line x1="${n.x + 40}" y1="${n.y + 22}" x2="${nodes[c].x + 40}" y2="${nodes[c].y}" stroke="var(--border2)" stroke-width="1.5"/>`
    for (const [id, n] of Object.entries(nodes)) {
      const leaf = !n.ch.length
      svg += `<g id="bn-${id}"><rect x="${n.x}" y="${n.y}" width="80" height="22" rx="5" fill="var(${leaf ? '--green-bg' : '--blue-bg'})" stroke="var(${leaf ? '--green-lt' : '--blue-lt'})" stroke-width="1.5"/>
        <text x="${n.x + 40}" y="${n.y + 15}" text-anchor="middle" font-size="10" fill="var(${leaf ? '--green' : '--blue'})" font-weight="600">${n.label}</text></g>`
    }
    svg += `<g id="bn-heap"><rect x="240" y="260" width="120" height="22" rx="5" fill="var(--amber-bg)" stroke="var(--amber-lt)" stroke-width="1.5"/>
      <text x="300" y="275" text-anchor="middle" font-size="10" fill="var(--amber)" font-weight="600">${t('lg_bt_heap')}</text></g></svg>`
    $('#btree-svg-wrap').innerHTML = svg
    const T = lgxTimer(el)
    let busy = false, used = 0
    const g = id => el.querySelector('#bn-' + id)
    function guide() {
      const btns = $$('.viz-val-btn')
      btns.forEach(b => { b.disabled = busy })
      vzSteps(el, [t('lg_bt_s1'), t('lg_bt_s2'), t('lg_bt_s3')], busy ? 1 : used ? 2 : 0)
      if (busy) { lgxSay(el, t('lg_watch')); vzPrimary(el, null) }
      else if (!used) { lgxSay(el, lgxPick('', t('lg_bt_pick'))); vzPrimary(el, btns[0]) }
      else { lgxSay(el, t('lg_next_try', { b: t('lg_bt_pick') })); vzPrimary(el, btns[(used) % btns.length]) }
    }
    function search(v, btn) {
      T.start(); busy = true
      $$('.viz-val-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active')
      Object.keys(nodes).concat('heap').forEach(id => { g(id).style.opacity = '.3'; g(id).style.transition = 'opacity .3s' })
      const branch = v <= 200 ? 'b1' : v <= 450 ? 'b2' : 'b3'
      const leaf = Object.keys(nodes).find(id => id[0] === 'l' && v >= nodes[id].range[0] && v <= nodes[id].range[1])
      const seq = [['root', t('lg_bt_c1', { v })], [branch, t('lg_bt_c2', { v, l: nodes[branch].label })], [leaf, t('lg_bt_c3', { l: nodes[leaf].label })], ['heap', t('lg_bt_c4')]]
      $('[data-chip]').textContent = t('lg_bt_chip', { n: 0 })
      const at = vzSchedule(seq.map(x => x[1]))
      seq.forEach(([id, cap], i) => T.later(() => {
        g(id).style.opacity = '1'; vzFlash(g(id).querySelector('rect'))
        vzCaption(el, cap); $('[data-chip]').textContent = t('lg_bt_chip', { n: i + 1 })
        if (i === seq.length - 1) T.later(() => { vzCaption(el, t('lg_bt_c5', { n: seq.length })); busy = false; used++; guide() }, 900)
      }, at[i]))
      guide()
    }
    function reset() { T.stop(); busy = false; used = 0; $$('.viz-val-btn').forEach(b => b.classList.remove('active')); Object.keys(nodes).concat('heap').forEach(id => { g(id).style.opacity = '1' }); $('[data-chip]').textContent = t('lg_bt_chip', { n: 0 }); vzCaption(el, t('lg_bt_c0')); guide() }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('.viz-val-btn'), r = e.target.closest && e.target.closest('[data-vz="reset"]')
      if (b && !busy) search(Number(b.dataset.v), b); else if (r) reset()
    })
    reset()
  },

  // ── GC heap ────────────────────────────────────────────────
  gc(el) {
    const bar = (id, key, color) => `<div class="viz-heap-region"><div class="viz-region-label">${t('lg_gc_' + key)}</div>
      <div class="viz-region-bar"><div class="viz-fill" data-fill="${id}" style="background:var(${color})"></div></div><div class="viz-region-pct" data-pct="${id}">0%</div></div>`
    const { $, $$ } = lgxShell(el, 'gc', `
      <div class="vz-controls" style="margin:0 0 .8rem">
        <button type="button" class="viz-btn" data-a="alloc">${t('lg_gc_alloc')}</button>
        <button type="button" class="viz-btn" data-a="minor">${t('lg_gc_minor')}</button>
        <button type="button" class="viz-btn" data-a="full">${t('lg_gc_full')}</button>
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
      <div class="viz-gc-grid">${bar('eden', 'eden', '--blue')}${bar('surv', 'surv', '--teal')}${bar('old', 'old', '--amber')}</div>`)
    const T = lgxTimer(el)
    let s, paused = false, minors = 0
    const init = () => { s = { eden: 0, surv: 0, old: 0, age: 0 }; paused = false; minors = 0 }
    const col = { eden: '--blue', surv: '--teal', old: '--amber' }
    function refresh(flash) {
      ;['eden', 'surv', 'old'].forEach(k => {
        const f = $(`[data-fill="${k}"]`), p = s[k]
        f.style.width = Math.min(100, p) + '%'
        f.style.background = `var(${p > 85 ? '--red' : p > 60 ? '--amber' : col[k]})`
        $(`[data-pct="${k}"]`).textContent = Math.round(p) + '%'
        if (flash === k) vzFlash(f.parentNode)
      })
    }
    function guide() {
      const A = $('[data-a="alloc"]'), M = $('[data-a="minor"]'), F = $('[data-a="full"]')
      A.disabled = paused || s.eden >= 100; M.disabled = paused || s.eden < 20; F.disabled = paused || s.old < 10
      M.title = M.disabled ? t('lg_gc_why_minor') : ''; F.title = F.disabled ? t('lg_gc_why_full') : ''
      const phase = s.old > 85 || minors >= 3 ? 3 : s.old > 0 ? 2 : minors ? 1 : 0
      vzSteps(el, [t('lg_gc_s1'), t('lg_gc_s2'), t('lg_gc_s3'), t('lg_gc_s4')], phase)
      let pri = A, lab = t('lg_gc_alloc')
      if (paused) { lgxSay(el, t('lg_watch')); vzPrimary(el, null); return }
      if (s.old > 85) { pri = F; lab = t('lg_gc_full') }
      else if (s.eden >= 60 && !M.disabled) { pri = M; lab = t('lg_gc_minor') }
      lgxSay(el, lgxPick('', lab)); vzPrimary(el, pri)
    }
    function alloc() { s.eden = Math.min(100, s.eden + 20); refresh('eden'); vzCaption(el, s.eden >= 100 ? t('lg_gc_c_full') : t('lg_gc_c_alloc', { n: Math.round(s.eden) })); guide() }
    function minor() {
      const surv = s.eden * .15, garb = s.eden - surv
      s.eden = 0; s.surv = Math.min(100, s.surv + surv); s.age++; minors++
      let cap = t('lg_gc_c_minor', { g: Math.round(garb), s: Math.round(surv) })
      if (s.age >= 3 && s.surv > 10) {
        const p = s.surv * .5; s.old = Math.min(100, s.old + p); s.surv -= p
        cap = t('lg_gc_c_promote', { a: s.age, p: Math.round(s.old) })
      }
      if (s.old > 85) cap += ' ' + t('lg_gc_c_old')
      refresh('surv'); vzCaption(el, cap); guide()
    }
    function full() {
      T.start(); paused = true; vzCaption(el, t('lg_gc_c_pause')); guide()
      const freed = s.old * .6
      T.later(() => { s.old -= freed; s.surv *= .3; s.eden = 0; paused = false; refresh('old'); vzCaption(el, t('lg_gc_c_fulldone', { f: Math.round(freed) })); guide() }, 800)
    }
    function reset() { T.stop(); init(); refresh(); vzCaption(el, t('lg_gc_c0')); guide() }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-a],[data-vz="reset"]')
      if (!b || b.disabled) return
      const a = b.dataset.a
      if (a === 'alloc') alloc(); else if (a === 'minor') minor(); else if (a === 'full') full(); else reset()
    })
    reset()
  },

  // ── Deadlock ───────────────────────────────────────────────
  deadlock(el) {
    const { $ } = lgxShell(el, 'dl', `
      <div class="vz-controls" style="margin:0 0 .8rem"><button type="button" class="viz-btn" data-vz="step"></button>
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
      <div class="viz-dl-grid" id="dl-grid"></div>`)
    const S = [
      { a: 't0', b: '', la: [], lb: [], wa: 0, wb: 0 },
      { a: 't1', b: '', la: [1], lb: [], wa: 0, wb: 0 },
      { a: 't1', b: 't2', la: [1], lb: [2], wa: 0, wb: 0 },
      { a: 't1', b: 't2|t3', la: [1], lb: [2], wa: 0, wb: 1 },
      { a: 't1|t4', b: 't2|t3', la: [1], lb: [2], wa: 2, wb: 1 },
      { a: 'tA6', b: 'tB6', la: [], lb: [], wa: 0, wb: 0, dead: true },
      { a: 'tA7', b: 'tB7', la: [1], lb: [], wa: 0, wb: 0, fix: true }
    ]
    const phase = [0, 0, 0, 1, 1, 2, 3]
    let i = 0
    const txt = k => k.split('|').map(x => t('lg_dl_' + x)).join('\n')
    function render() {
      const s = S[i]
      const tx = (label, body, lock, wait, cls) => `<div class="viz-tx ${wait ? 'viz-tx-wait' : ''} ${cls}"><div class="viz-tx-label">${t(label)}</div>
        <div class="viz-tx-body">${lgxLines(body ? txt(body) : '')}</div>${lock.map(r => `<div class="viz-lock">🔒 ${t('lg_dl_row', { n: r })}</div>`).join('')}
        ${wait ? `<div class="viz-wait">${t('lg_dl_wait', { n: wait })}</div>` : ''}</div>`
      const row = n => `<div class="viz-row ${s.la.includes(n) ? 'viz-row-locked-a' : ''} ${s.lb.includes(n) ? 'viz-row-locked-b' : ''}">${t('lg_dl_row', { n })}<br><span>${t('lg_dl_acct', { n })}</span></div>`
      $('#dl-grid').innerHTML = tx('lg_dl_a', s.a, s.la, s.wa, s.dead ? 'viz-tx-dead' : s.fix ? 'viz-tx-ok' : '') + `<div class="viz-rows">${row(1)}${row(2)}</div>` +
        tx('lg_dl_b', s.b, s.lb, s.wb, s.dead || s.fix ? 'viz-tx-ok' : '')
      vzCaption(el, t('lg_dl_c' + i))
      vzSteps(el, [1, 2, 3, 4].map(n => t('lg_dl_s' + n)), phase[i])
      const b = $('[data-vz="step"]'), done = i === S.length - 1
      b.textContent = t('lg_dl_next'); b.disabled = done
      if (done) { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
      else { lgxSay(el, lgxPick('', t('lg_dl_next'))); vzPrimary(el, b) }
    }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-vz]'); if (!b || b.disabled) return
      i = b.dataset.vz === 'reset' ? 0 : Math.min(i + 1, S.length - 1); render()
    })
    render()
  },

  // ── N+1 ────────────────────────────────────────────────────
  n1(el) {
    const { $ } = lgxShell(el, 'n1', `
      <div class="vz-controls" style="margin:0 0 .8rem"><button type="button" class="viz-btn" data-m="bad">${t('lg_n1_bad')}</button>
        <button type="button" class="viz-btn viz-btn-ok" data-m="good">${t('lg_n1_good')}</button>
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button>
        <span class="vz-chip" data-chip></span></div>
      <div class="viz-n1-grid">
        <div class="viz-n1-col"><div class="viz-n1-header bad">${t('lg_n1_code')}</div><div class="viz-n1-body" data-code></div></div>
        <div class="viz-n1-col"><div class="viz-n1-header" data-hdr>${t('lg_n1_log')}</div><div class="viz-n1-body" data-q></div></div></div>`)
    const T = lgxTimer(el)
    let ran = { bad: false, good: false }, busy = false, count = 0
    function guide() {
      const B = $('[data-m="bad"]'), G = $('[data-m="good"]')
      B.disabled = G.disabled = busy
      vzSteps(el, [t('lg_n1_s1'), t('lg_n1_s2'), t('lg_n1_s3')], ran.bad && ran.good ? 3 : ran.bad ? 1 : 0)
      if (busy) { lgxSay(el, t('lg_watch')); vzPrimary(el, null) }
      else if (!ran.bad) { lgxSay(el, lgxPick('', t('lg_n1_bad'))); vzPrimary(el, B) }
      else if (!ran.good) { lgxSay(el, lgxPick('', t('lg_n1_good'))); vzPrimary(el, G) }
      else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
      $('[data-chip]').textContent = count ? t('lg_n1_chip', { n: count }) : ''
    }
    function clear() { $('[data-code]').innerHTML = ''; $('[data-q]').innerHTML = ''; $('[data-hdr]').textContent = t('lg_n1_log'); $('[data-hdr]').className = 'viz-n1-header'; count = 0 }
    function run(mode) {
      T.start(); clear(); busy = true
      const q = $('[data-q]'), line = (txt, c) => { const d = document.createElement('div'); d.className = 'viz-query-line'; d.style.color = c; d.textContent = txt; q.appendChild(d); q.scrollTop = q.scrollHeight; count++; $('[data-chip]').textContent = t('lg_n1_chip', { n: count }) }
      if (mode === 'bad') {
        $('[data-code]').innerHTML = '<code>accountRepo.findAll()\n.stream()\n.map(a -> a.getTransactions()\n          .size())</code>'
        $('[data-hdr]').textContent = t('lg_n1_logbad'); $('[data-hdr]').className = 'viz-n1-header bad'
        vzCaption(el, t('lg_n1_c_bad'))
        for (let i = 0; i <= 10; i++) T.later(() => { line(i === 0 ? 'SELECT * FROM accounts;' : `SELECT * FROM transactions WHERE account_id = ${i};`, i === 0 ? 'var(--blue)' : 'var(--red)')
          if (i === 10) { vzCaption(el, t('lg_n1_c_badend')); busy = false; ran.bad = true; guide() } }, 150 + i * 200)
      } else {
        $('[data-code]').innerHTML = '<code>@Query("SELECT a FROM Account a\nLEFT JOIN FETCH\na.transactions")\nList&lt;Account&gt; findAll();</code>'
        $('[data-hdr]').textContent = t('lg_n1_loggood'); $('[data-hdr]').className = 'viz-n1-header good'
        vzCaption(el, t('lg_n1_c_good'))
        T.later(() => { line('SELECT a.*, t.* FROM accounts a LEFT OUTER JOIN transactions t ON t.account_id = a.id;', 'var(--green)'); vzCaption(el, t('lg_n1_c_goodend')); busy = false; ran.good = true; guide() }, 400)
      }
      guide()
    }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-m],[data-vz="reset"]'); if (!b || b.disabled) return
      if (b.dataset.m) run(b.dataset.m); else { T.stop(); busy = false; ran = { bad: false, good: false }; clear(); vzCaption(el, t('lg_n1_c0')); guide() }
    })
    vzCaption(el, t('lg_n1_c0')); guide()
  },

  // ── TCP + TLS handshake ────────────────────────────────────
  tcp(el) {
    const { $ } = lgxShell(el, 'tcp', `
      <div class="vz-controls" style="margin:0"><button type="button" class="viz-btn" data-vz="step">${t('lg_tcp_go')}</button>
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
      <div class="viz-tcp-grid"><div class="viz-tcp-side">${t('lg_tcp_client')}</div>
        <div class="viz-tcp-timeline" id="tcp-timeline"><div class="viz-tcp-line"></div></div><div class="viz-tcp-side">${t('lg_tcp_server')}</div></div>
      <div class="viz-tcp-legend"><span class="viz-legend-item" style="color:var(--blue)">■ TCP</span> <span class="viz-legend-item" style="color:var(--purple)">■ TLS</span> <span class="viz-legend-item" style="color:var(--green)">■ Data</span></div>`)
    const ev = [
      ['→', 'SYN', 60, '--blue', 0], ['←', 'SYN-ACK', 100, '--teal', 0], ['→', 'ACK', 140, '--blue', 0],
      ['→', 'ClientHello', 190, '--purple', 1], ['←', 'ServerHello + Cert + Finished', 240, '--purple', 1],
      ['→', 'HTTP Request', 290, '--green', 2], ['←', 'HTTP Response', 330, '--green', 2]]
    const T = lgxTimer(el)
    let busy = false, ran = false
    function guide(ph) {
      const b = $('[data-vz="step"]'); b.disabled = busy
      vzSteps(el, [t('lg_tcp_s1'), t('lg_tcp_s2'), t('lg_tcp_s3')], ph === undefined ? (ran ? 3 : 0) : ph)
      if (busy) { lgxSay(el, t('lg_watch')); vzPrimary(el, null) }
      else if (!ran) { lgxSay(el, lgxPick('', t('lg_tcp_go'))); vzPrimary(el, b) }
      else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
    }
    function clear() { el.querySelectorAll('.viz-arrow').forEach(a => a.remove()) }
    function go() {
      T.start(); clear(); busy = true
      const tcpAt = vzSchedule(ev.map((e, i) => t('lg_tcp_c' + (i + 1))), 150)
      ev.forEach(([dir, label, y, c, ph], i) => T.later(() => {
        const a = document.createElement('div'); a.className = 'viz-arrow'
        a.style.cssText = `position:absolute;top:${y}px;left:0;right:0;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:var(${c})`
        const line = dir === '→' ? `<div style="flex:1;height:1.5px;background:var(${c})"></div><div>▶</div>` : `<div>◀</div><div style="flex:1;height:1.5px;background:var(${c})"></div>`
        a.innerHTML = dir === '→' ? `<span style="white-space:nowrap">${label}</span>${line}` : `${line}<span style="white-space:nowrap">${label}</span>`
        $('#tcp-timeline').appendChild(a); vzFlash(a)
        vzCaption(el, t('lg_tcp_c' + (i + 1)))
        if (i === ev.length - 1) T.later(() => { busy = false; ran = true; guide() }, 500); else guide(ph)
      }, tcpAt[i]))
      guide(0)
    }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-vz]'); if (!b || b.disabled) return
      if (b.dataset.vz === 'step') go(); else { T.stop(); busy = false; ran = false; clear(); vzCaption(el, ''); guide() }
    })
    vzCaption(el, t('lg_tcp_c1')); guide()
  },

  // ── CGLIB proxy ────────────────────────────────────────────
  proxy(el) {
    const { $, $$ } = lgxShell(el, 'px', `
      <div class="vz-controls" style="margin:0 0 .8rem"><button type="button" class="viz-btn" data-m="external">${t('lg_px_ext')}</button>
        <button type="button" class="viz-btn bad" data-m="self">${t('lg_px_self')}</button>
        <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
      <div class="viz-proxy-row">
        <div class="viz-proxy-box caller">${t('lg_px_caller')}<br><small>OtherService</small></div><div class="viz-proxy-arrow">→</div>
        <div class="viz-proxy-box proxy">${t('lg_px_proxy')}<br><small>PaymentService$$Proxy</small></div><div class="viz-proxy-arrow">→</div>
        <div class="viz-proxy-box real">${t('lg_px_real')}<br><small>PaymentService</small></div></div>`)
    const T = lgxTimer(el)
    const SC = {
      external: [['caller', 'e1', '--blue'], ['proxy', 'e2', '--purple'], ['real', 'e3', '--green'], ['proxy', 'e4', '--green']],
      self: [['caller', 'e1', '--blue'], ['proxy', 'e2', '--purple'], ['real', 'f3', '--amber'], ['real', 'f4', '--red'], ['real', 'f5', '--red']]
    }
    let busy = false, ran = { external: false, self: false }
    function guide() {
      $$('[data-m]').forEach(b => { b.disabled = busy })
      vzSteps(el, [t('lg_px_s1'), t('lg_px_s2')], ran.external && ran.self ? 2 : ran.external ? 1 : 0)
      if (busy) { lgxSay(el, t('lg_watch')); vzPrimary(el, null) }
      else if (!ran.external) { lgxSay(el, lgxPick('', t('lg_px_ext'))); vzPrimary(el, '[data-m="external"]') }
      else if (!ran.self) { lgxSay(el, lgxPick('', t('lg_px_self'))); vzPrimary(el, '[data-m="self"]') }
      else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
    }
    const clear = () => $$('.viz-proxy-box').forEach(b => { b.style.boxShadow = '' })
    function run(m) {
      T.start(); clear(); busy = true
      const pxAt = vzSchedule(SC[m].map(x => t('lg_px_' + x[1])))
      SC[m].forEach(([who, key, c], i) => T.later(() => {
        clear(); const b = $('.viz-proxy-box.' + who); b.style.boxShadow = `0 0 0 2px var(${c})`; vzFlash(b)
        vzCaption(el, t('lg_px_' + key))
        if (i === SC[m].length - 1) { busy = false; ran[m] = true; guide() }
      }, pxAt[i]))
      guide()
    }
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-m],[data-vz="reset"]'); if (!b || b.disabled) return
      if (b.dataset.m) run(b.dataset.m); else { T.stop(); busy = false; ran = { external: false, self: false }; clear(); vzCaption(el, ''); guide() }
    })
    guide()
  }
})

// ── OOMKill and JVM memory budget ─────────────────────────────
VIZ.oomkill = function (el) {
  const seg = (grow, color, name, mb) => `<div class="viz-oom-seg" style="flex-grow:${grow};background:var(${color});color:#fff"><span>${name}</span><small>${mb}</small></div>`
  const { $, $$ } = lgxShell(el, 'oom', `
    <div class="vz-controls" style="margin:0 0 .8rem"><button type="button" class="viz-btn bad" data-c="small">${t('lg_oom_b1')}</button>
      <button type="button" class="viz-btn viz-btn-ok" data-c="big">${t('lg_oom_b2')}</button>
      <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
    <div class="viz-oom-grid">
      <div data-case="small"><div class="viz-oom-label">${t('lg_oom_lim', { n: 512 })}</div><div class="viz-oom-bar-wrap">
        ${seg(57, '--blue', t('lg_oom_heap'), '384 MB (75%)')}${seg(20, '--amber', t('lg_oom_meta'), '~100 MB')}${seg(10, '--teal', t('lg_oom_thr'), '~50 MB')}${seg(8, '--purple', t('lg_oom_buf'), '~40 MB')}
        <div class="viz-oom-seg viz-oom-over" style="flex-grow:5;background:var(--red)"><span>${t('lg_oom_over')}</span></div></div>
        <div class="viz-oom-footer bad" data-foot hidden>${t('lg_oom_bad')}</div></div>
      <div data-case="big"><div class="viz-oom-label">${t('lg_oom_lim', { n: 768 })}</div><div class="viz-oom-bar-wrap">
        ${seg(75, '--blue', t('lg_oom_heap'), '576 MB (75%)')}${seg(13, '--amber', t('lg_oom_meta'), '~100 MB')}${seg(6, '--teal', t('lg_oom_thr'), '~50 MB')}${seg(5, '--purple', t('lg_oom_buf'), '~40 MB')}</div>
        <div class="viz-oom-footer good" data-foot hidden>${t('lg_oom_good')}</div></div></div>
    <div class="viz-qos-grid" data-qos hidden>
      ${[['bad', 'qb'], ['mid', 'qm'], ['good', 'qg']].map(([c, k]) => `<div class="viz-qos-card"><div class="viz-qos-title ${c}">${t('lg_oom_' + k)}</div><div class="viz-qos-body">${t('lg_oom_' + k + 'd')}</div></div>`).join('')}</div>`)
  let n = 0
  function render() {
    $$('[data-case]').forEach(c => { const on = (c.dataset.case === 'small' && n >= 1) || (c.dataset.case === 'big' && n >= 2); c.style.opacity = on || n === 0 ? 1 : .35; c.querySelector('[data-foot]').hidden = !on })
    $('[data-qos]').hidden = n < 3
    $('[data-c="small"]').disabled = n >= 1; $('[data-c="big"]').disabled = n < 1 || n >= 2
    vzCaption(el, t('lg_oom_c' + n)); vzSteps(el, [t('lg_oom_s1'), t('lg_oom_s2'), t('lg_oom_s3')], Math.max(0, n - 0) > 2 ? 3 : n)
    if (n === 0) { lgxSay(el, lgxPick('', t('lg_oom_b1'))); vzPrimary(el, '[data-c="small"]') }
    else if (n === 1) { lgxSay(el, lgxPick('', t('lg_oom_b2'))); vzPrimary(el, '[data-c="big"]') }
    else if (n === 2) { lgxSay(el, lgxPick('', t('lg_oom_s3'))); vzPrimary(el, '[data-c="qos"]') }
    else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
  }
  // the third step is its own button, shown only when reached
  const q = document.createElement('button'); q.type = 'button'; q.className = 'viz-btn'; q.dataset.c = 'qos'; q.textContent = t('lg_oom_s3')
  $('.vz-controls').insertBefore(q, $('[data-vz="reset"]'))
  const upd = render; render = () => { upd(); q.hidden = n < 2 || n >= 3 }
  el.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-c],[data-vz="reset"]'); if (!b || b.disabled) return
    n = b.dataset.vz === 'reset' ? 0 : n + 1; render()
  })
  render()
}

// ── HPA timeline ───────────────────────────────────────────────
VIZ.hpa = function (el) {
  const { $ } = lgxShell(el, 'hpa', `
    <div class="vz-controls" style="margin:0 0 .8rem"><button type="button" class="viz-btn" data-vz="step">${t('lg_hpa_go')}</button>
      <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
    <div class="viz-hpa-grid"><div class="viz-hpa-row-label">${t('lg_hpa_cpu')}</div><div class="viz-hpa-timeline" data-l="cpu"></div>
      <div class="viz-hpa-row-label">${t('lg_hpa_pods')}</div><div class="viz-hpa-timeline" data-l="pod"></div>
      <div class="viz-hpa-row-label">${t('lg_hpa_phase')}</div><div class="viz-hpa-timeline" data-l="ph"></div></div>
    <div data-warn hidden style="margin-top:.6rem;padding:8px 12px;background:var(--amber-bg);border:1px solid var(--amber-lt);border-radius:var(--radius);font-size:12.5px;color:var(--amber)">${t('lg_hpa_warn')}</div>`)
  const P = [[15, 2, '--green'], [30, 2, '--teal'], [62, 2, '--amber'], [55, 4, '--amber'], [30, 4, '--green'], [10, 4, '--blue'], [10, 4, '--blue'], [10, 2, '--green']]
  const stage = [0, 0, 1, 1, 1, 2, 2, 2]
  const T = lgxTimer(el)
  let busy = false, ran = false
  function guide(ph) {
    const b = $('[data-vz="step"]'); b.disabled = busy
    vzSteps(el, [t('lg_hpa_s1'), t('lg_hpa_s2'), t('lg_hpa_s3')], ph === undefined ? (ran ? 3 : 0) : ph)
    if (busy) { lgxSay(el, t('lg_watch')); vzPrimary(el, null) }
    else if (!ran) { lgxSay(el, lgxPick('', t('lg_hpa_go'))); vzPrimary(el, b) }
    else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
  }
  const cell = (txt, c, bg) => { const d = document.createElement('div'); d.className = 'viz-hpa-cell'; d.style.cssText = `color:var(${c});background:${bg || 'var(--bg2)'};border-color:var(${c})`; d.textContent = txt; return d }
  function clear() { ;['cpu', 'pod', 'ph'].forEach(k => { $(`[data-l="${k}"]`).innerHTML = '' }); $('[data-warn]').hidden = true }
  function go() {
    T.start(); clear(); busy = true
    const hpaAt = vzSchedule(P.map((x, i) => t('lg_hpa_c' + i)), 150)
    P.forEach(([cpu, pods, c], i) => T.later(() => {
      $('[data-l="cpu"]').appendChild(cell(cpu + '%', cpu > 50 ? '--red' : cpu > 30 ? '--amber' : '--green', cpu > 50 ? 'var(--red-bg)' : ''))
      $('[data-l="pod"]').appendChild(cell(t('lg_hpa_unit', { n: pods }), pods > 2 ? '--blue' : '--muted'))
      const ph = cell(t('lg_hpa_p' + i), c); $('[data-l="ph"]').appendChild(ph); vzFlash(ph)
      vzCaption(el, t('lg_hpa_c' + i))
      if (i === P.length - 1) T.later(() => { busy = false; ran = true; $('[data-warn]').hidden = false; guide() }, 500); else guide(stage[i])
    }, hpaAt[i]))
    guide(0)
  }
  el.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-vz]'); if (!b || b.disabled) return
    if (b.dataset.vz === 'step') go(); else { T.stop(); busy = false; ran = false; clear(); vzCaption(el, ''); guide() }
  })
  guide()
}

// ── Rolling vs Blue-Green vs Canary ───────────────────────────
VIZ.deploy = function (el) {
  const { $, $$ } = lgxShell(el, 'dp', `
    <div class="viz-deploy-tabs">${['rolling', 'bluegreen', 'canary'].map(k => `<button type="button" class="viz-btn" data-mode="${k}">${t('lg_dp_' + k)}</button>`).join('')}
      <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>
    <div id="deploy-content"></div><div id="deploy-migration-table" style="margin-top:.8rem"></div>`)
  const list = k => t('lg_dp_' + k).split('|')
  const diagrams = {
    rolling: () => `<div class="viz-deploy-timeline"><div class="viz-dt-label">${t('lg_dp_t0')}</div><div class="viz-dt-label">${t('lg_dp_t1')}</div><div class="viz-dt-label">${t('lg_dp_t2')}</div></div>
      <div class="viz-deploy-rows"><div class="viz-dr-label">${t('lg_dp_v1')}</div><div class="viz-dr-bars"><div class="viz-dr-bar" style="background:var(--blue);width:100%">●●●●</div><div class="viz-dr-bar" style="background:var(--blue);width:50%;opacity:.5">●●</div><div class="viz-dr-bar" style="background:var(--blue);width:0"></div></div>
      <div class="viz-dr-label">${t('lg_dp_v2')}</div><div class="viz-dr-bars"><div class="viz-dr-bar" style="background:var(--green);width:0"></div><div class="viz-dr-bar" style="background:var(--green);width:50%">●●</div><div class="viz-dr-bar" style="background:var(--green);width:100%">●●●●</div></div>
      <div class="viz-dr-label viz-dr-overlap">${t('lg_dp_overlap')}</div><div class="viz-dr-bars"><div class="viz-dr-bar" style="background:transparent"></div><div class="viz-dr-bar" style="background:var(--amber-bg);border:1px solid var(--amber-lt);color:var(--amber);font-size:11px">${t('lg_dp_both')}<br>${t('lg_dp_ran')}</div><div class="viz-dr-bar" style="background:transparent"></div></div></div>`,
    bluegreen: () => `<div class="viz-bg-grid"><div class="viz-bg-lb"><div class="viz-flow-node db">${t('lg_dp_lb')}</div><div style="font-size:12px;color:var(--muted);margin-top:6px" id="bg-arrow">${t('lg_dp_ptb')}</div></div>
      <div class="viz-bg-envs"><div class="viz-bg-env active" id="bg-blue"><div class="viz-bg-env-label">${t('lg_dp_blue')}</div><div class="viz-bg-env-body">${t('lg_dp_blueb')}</div></div>
      <div class="viz-bg-env" id="bg-green"><div class="viz-bg-env-label">${t('lg_dp_green')}</div><div class="viz-bg-env-body">${t('lg_dp_greenb')}</div></div></div>
      <button type="button" class="viz-btn" data-sw>${t('lg_dp_switch')}</button></div>`,
    canary: () => `<div class="viz-canary-grid"><div class="viz-flow-node db" style="margin:0 auto 12px">${t('lg_dp_ing')}</div><div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap">
      <div class="viz-flow-node" style="background:var(--blue-bg);border-color:var(--blue-lt);color:var(--blue)">${t('lg_dp_v1c')}</div>
      <div class="viz-flow-node" style="background:var(--green-bg);border-color:var(--green-lt);color:var(--green)">${t('lg_dp_v2c')}</div></div>
      <div style="margin-top:10px;font-size:12.5px;color:var(--purple)">${t('lg_dp_cnote')}</div></div>`
  }
  const rows = { rolling: ['r_safe', 'r_unsafe'], bluegreen: ['b_safe', 'b_unsafe'], canary: ['c_safe', 'c_unsafe'] }
  const seen = new Set(); let cur = null, switched = false
  const ORDER = ['rolling', 'bluegreen', 'canary']
  function show(mode) {
    cur = mode; seen.add(mode); switched = false
    $$('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode))
    $('#deploy-content').innerHTML = `<div class="viz-deploy-diagram">${diagrams[mode]()}</div>`
    const item = (k, c) => list(k).map(m => `<div style="font-size:13px;padding:5px 8px;background:var(--${c}-bg);border-radius:4px;margin-bottom:4px;color:var(--${c})">${m}</div>`).join('')
    $('#deploy-migration-table').innerHTML = `<div style="font-size:11px;font-weight:700;color:var(--hint);text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px">${t('lg_dp_mig')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px"><div><div style="font-size:11px;font-weight:800;color:var(--green);margin-bottom:6px">${t('lg_dp_safe')}</div>${item(rows[mode][0], 'green')}</div>
      <div><div style="font-size:11px;font-weight:800;color:var(--red);margin-bottom:6px">${t('lg_dp_unsafe')}</div>${item(rows[mode][1], 'red')}</div></div>`
    guide(); vzCaption(el, t('lg_dp_c_' + mode)); vzFlash($('#deploy-content'))
  }
  function guide() {
    const todo = ORDER.find(m => !seen.has(m))
    vzSteps(el, [1, 2, 3].map(n => t('lg_dp_s' + n)), seen.size)
    const sw = $('[data-sw]')
    if (cur === 'bluegreen' && !switched && sw && !seen.has('canary')) { lgxSay(el, lgxPick('', t('lg_dp_switch'))); vzPrimary(el, sw) }
    else if (todo) { lgxSay(el, lgxPick('', t('lg_dp_' + todo))); vzPrimary(el, `[data-mode="${todo}"]`) }
    else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
  }
  el.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-mode],[data-sw],[data-vz="reset"]'); if (!b) return
    if (b.dataset.mode) show(b.dataset.mode)
    else if (b.hasAttribute('data-sw')) {
      switched = true; $('#bg-blue').classList.remove('active'); $('#bg-green').classList.add('active')
      const a = $('#bg-arrow'); a.textContent = t('lg_dp_ptg'); a.style.color = 'var(--green)'; vzCaption(el, t('lg_dp_c_switched')); guide()
    } else { seen.clear(); show('rolling'); seen.clear(); seen.add('rolling'); guide() }
  })
  show('rolling')
}

// ── Expand-contract pattern ────────────────────────────────────
VIZ.expandcontract = function (el) {
  const { $, $$ } = lgxShell(el, 'ec', `
    <div class="viz-ec-controls">${[0, 1, 2].map(i => `<button type="button" class="viz-btn" data-p="${i}">${t('lg_ec_b' + (i + 1))}</button>`).join('')}
      <button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div><div id="ec-content"></div>`)
  const R = k => t('lg_ec_' + k)
  const phases = [
    [['id', 'BIGINT', { v1: R('read'), v2: R('read') }], ['txn_status', 'VARCHAR', { v1: R('rw'), v2: R('w') }, 'old'], ['status', 'VARCHAR', { v1: R('ign'), v2: R('rw') }, 'new']],
    [['id', 'BIGINT', { v1: R('read'), v2: R('read') }], ['txn_status', 'VARCHAR', { v1: R('read'), v2: R('ign') }, 'old'], ['status', 'VARCHAR', { v1: R('ign'), v2: R('rw') }, 'new']],
    [['id', 'BIGINT', { v1: R('gone'), v2: R('read'), v3: R('read') }], ['txn_status', 'VARCHAR', { v1: R('gone'), v2: R('gone'), v3: R('drop') }, 'drop'], ['status', 'VARCHAR', { v1: R('gone'), v2: R('read'), v3: R('rw') }, 'new']]
  ]
  let at = -1, max = -1
  function show(i) {
    at = i; max = Math.max(max, i)
    $$('[data-p]').forEach(b => b.classList.toggle('active', Number(b.dataset.p) === i))
    $('#ec-content').innerHTML = `<div class="viz-ec-table">${phases[i].map(([n, ty, use, k]) => `<div class="viz-ec-col ${k === 'drop' ? 'viz-ec-col-dropped' : k === 'new' ? 'viz-ec-col-new' : k === 'old' ? 'viz-ec-col-old' : ''}" data-k="${n}${i}">
      <div class="viz-ec-col-name">${n}</div><div class="viz-ec-col-type">${ty}</div>${Object.entries(use).map(([v, u]) => `<div class="viz-ec-usage"><span class="viz-ec-ver">${v.toUpperCase()}</span>${u}</div>`).join('')}</div>`).join('')}</div>`
    vzFlash($('#ec-content')); vzCaption(el, t('lg_ec_c' + (i + 1))); guide()
  }
  function guide() {
    $$('[data-p]').forEach(b => { b.disabled = Number(b.dataset.p) > max + 1 })
    vzSteps(el, [1, 2, 3].map(n => t('lg_ec_s' + n)), max + 1)
    if (max < 2) { lgxSay(el, lgxPick('', t('lg_ec_b' + (max + 2)))); vzPrimary(el, `[data-p="${max + 1}"]`) }
    else { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
  }
  el.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-p],[data-vz="reset"]'); if (!b || b.disabled) return
    if (b.dataset.p !== undefined) show(Number(b.dataset.p)); else { at = max = -1; $('#ec-content').innerHTML = ''; $$('[data-p]').forEach(x => x.classList.remove('active')); vzCaption(el, ''); guide() }
  })
  show(0)
}

// ── GitOps pipeline flow ───────────────────────────────────────
VIZ.gitops = function (el) {
  const { $, $$ } = lgxShell(el, 'go', `<div class="viz-gitops-flow" id="gitops-flow"></div><div id="gitops-detail" class="viz-gitops-detail"></div>
    <div class="vz-controls"><button type="button" class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button></div>`)
  const S = [['📝', '--blue'], ['🔨', '--amber'], ['📄', '--amber'], ['🔄', '--teal'], ['⎈', '--teal'], ['☸', '--green']]
  const phase = [0, 0, 1, 2, 2, 2]
  const seen = new Set()
  const flow = $('#gitops-flow')
  S.forEach(([icon, c], i) => {
    const d = document.createElement('div')
    d.className = 'viz-gitops-step'; d.dataset.i = i; d.style.cssText = `border-color:var(${c});cursor:pointer`; d.setAttribute('role', 'button'); d.tabIndex = 0
    d.innerHTML = `<div class="viz-gitops-icon" style="background:var(${c});color:#fff">${icon}</div><div class="viz-gitops-label">${t('lg_go_l' + i)}</div><div class="viz-gitops-owner" style="color:var(${c})">${t('lg_go_o' + i)}</div>`
    flow.appendChild(d)
    if (i < S.length - 1) { const a = document.createElement('div'); a.className = 'viz-gitops-arrow'; a.textContent = '→'; flow.appendChild(a) }
  })
  function show(i) {
    seen.add(i); const [icon, c] = S[i]
    $$('.viz-gitops-step').forEach(b => b.classList.toggle('active', Number(b.dataset.i) === i))
    $('#gitops-detail').innerHTML = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:22px">${icon}</span><strong style="font-size:15px">${t('lg_go_l' + i)}</strong>
      <span class="optional-badge" style="background:var(${c});color:#fff;border-color:var(${c})">${t('lg_go_owner', { o: t('lg_go_o' + i) })}</span></div>`
    vzFlash($('#gitops-detail')); vzCaption(el, t('lg_go_d' + i)); guide(i)
  }
  function guide(i) {
    const next = S.findIndex((_, k) => !seen.has(k))
    vzSteps(el, [t('lg_go_s1'), t('lg_go_s2'), t('lg_go_s3')], next < 0 ? 3 : phase[next])
    if (next < 0) { lgxSay(el, t('lg_next_done')); vzPrimary(el, '[data-vz="reset"]') }
    else { lgxSay(el, lgxPick('', t('lg_go_l' + next))); vzPrimary(el, `.viz-gitops-step[data-i="${next}"]`) }
  }
  const act = e => {
    const s = e.target.closest && e.target.closest('.viz-gitops-step'), r = e.target.closest && e.target.closest('[data-vz="reset"]')
    if (s) show(Number(s.dataset.i)); else if (r) { seen.clear(); $$('.viz-gitops-step').forEach(b => b.classList.remove('active')); $('#gitops-detail').innerHTML = ''; vzCaption(el, ''); guide() }
  }
  el.addEventListener('click', act)
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('viz-gitops-step')) { e.preventDefault(); act(e) } })
  show(0)
}

// Mount visualisations onto diagram-wrap elements
function mountViz(weekId, type) {
  const wrap = document.querySelector(`#${weekId} .diagram-wrap`)
  if (!wrap || !VIZ[type]) return
  const el = document.createElement('div')
  el.className = 'viz-container'
  wrap.appendChild(el)
  VIZ[type](el)
}
