// ── Database simulations ─────────────────────────────────────
// isolation-timeline: two sessions, one timeline, PostgreSQL isolation semantics.

vzI18n({
  iso_title: 'Isolation timeline: two sessions touching the same data',
  iso_lbl_scn: 'Scenario', iso_lbl_lvl: 'Isolation level', iso_lbl_fix: 'Fix (lost update only)',
  iso_scn_dirty: 'Dirty read', iso_scn_nonrep: 'Non-repeatable read', iso_scn_phantom: 'Phantom read',
  iso_scn_lost: 'Lost update', iso_scn_skew: 'Write skew',
  iso_lvl_rc: 'READ COMMITTED', iso_lvl_rr: 'REPEATABLE READ', iso_lvl_ser: 'SERIALIZABLE',
  iso_fix_none: 'None (read, compute in app, write)', iso_fix_atomic: 'Atomic UPDATE (balance = balance - x)',
  iso_fix_lock: 'SELECT ... FOR UPDATE', iso_fix_version: 'Version column (optimistic)',
  iso_try: 'Pick Lost update at READ COMMITTED with no fix and step to the end. Then switch the fix to Atomic UPDATE, or the level to REPEATABLE READ, and compare.',
  iso_expect: 'With no fix at READ COMMITTED the final balance is 50 although 80 was withdrawn from 100. Each fix prevents the loss differently: by computing in the database, by waiting on a lock, by detecting a stale version, or by aborting with 40001.',
  iso_db: 'Committed value in the database', iso_hist: 'Over time', iso_unc: 'Uncommitted', iso_none: '(unchanged)',
  iso_start: 'Two sessions share one row. Run the statements one by one and watch the row value.',
  iso_blocked: 'blocked: waiting for the other session', iso_bad: 'Anomaly', iso_ok: 'No anomaly',
  iso_snap_stmt: 'READ COMMITTED takes a fresh snapshot for every statement.',
  iso_snap_txn: 'The snapshot is taken at the first query and kept until the end of the transaction.',
  iso_c_begin: '{w} opens a transaction at {lvl}.', iso_c_commit: '{w} commits.',
  iso_c_d_upd: 'T1 changes the balance to 0 but has not committed. The new row version is invisible to every other session.',
  iso_c_d_read: 'T2 reads 100, the last committed value. PostgreSQL never exposes uncommitted data: even READ UNCOMMITTED behaves like READ COMMITTED, so dirty reads cannot happen at any level.',
  iso_c_d_rb: 'T1 rolls back, so the balance was never 0. A dirty read would have let T2 act on a balance that never really existed.',
  iso_c_n_read1: 'T1 reads 100.',
  iso_c_n_upd: 'T2 sets the balance to 150 and commits. The change is now committed and visible to any new snapshot.',
  iso_c_n_read2_rc: 'Same query, different answer: 150. Each statement under READ COMMITTED gets a fresh snapshot, so T1 sees T2\'s commit in the middle of its transaction. That is a non-repeatable read.',
  iso_c_n_read2_snap: 'Still 100. T1 keeps the snapshot from its first query, so T2\'s committed change stays invisible and the read is repeatable.',
  iso_c_p_read1: 'T1 counts accounts with balance >= 100: 1 row.',
  iso_c_p_ins: 'T2 inserts a second matching account and commits.',
  iso_c_p_read2_rc: 'Same predicate, now 2 rows. A phantom row appeared in the middle of T1\'s transaction because the new statement used a new snapshot.',
  iso_c_p_read2_snap: 'Still 1. In PostgreSQL, REPEATABLE READ is snapshot isolation, so rows committed later stay invisible. This is stricter than the SQL standard, which allows phantoms at that level.',
  iso_c_l_read: '{w} reads balance 100 into application memory. Whatever it computes next is based on this possibly stale value.',
  iso_c_l_none_t1: 'T1 writes 70 (computed in the app as 100 - 30) and commits.',
  iso_c_l_none_t2_rc: 'T2 writes 50 (computed as 100 - 50) from its stale read. Nothing stops it: T1\'s withdrawal is silently overwritten. That is a lost update.',
  iso_c_l_snap_err: 'PostgreSQL sees that the row was changed by a transaction that committed after this snapshot and aborts T2 with 40001 (could not serialize access due to concurrent update). Nothing is lost, but the application must retry.',
  iso_c_l_retry: 'T2 retries the whole transaction: it re-reads 70, writes 20 and commits. The correct result, paid for with a retry.',
  iso_c_l_at_t1: 'T1 subtracts inside the database, so the new value comes from the current row, not from a stale copy. It commits: 70.',
  iso_c_l_at_t2_rc: 'T2 runs the same statement and works on the latest committed row (70): 70 - 50 = 20. If T1 had still been open, T2 would have waited on the row lock and then re-evaluated the same way.',
  iso_c_l_at_t2_snap: 'T2\'s snapshot is only taken at its first statement, which runs after T1 committed, so it sees 70 and writes 20. Had T2 read the row earlier, or had T1 still been open when T2 started its statement, this level would abort with 40001 instead.',
  iso_c_l_lk_sel1: 'T1 reads 100 and takes a row lock with FOR UPDATE.',
  iso_c_l_lk_sel2: 'T2 asks for the same lock and blocks until T1 finishes. It cannot take a stale read forward.',
  iso_c_l_lk_t1: 'T1 writes 70 and commits, which releases the lock.',
  iso_c_l_lk_t2_rc: 'T2\'s lock is granted and it re-reads the latest committed row: 70. It writes 20. Correct, at the cost of waiting.',
  iso_c_l_v_read: '{w} reads balance 100 and version 1.',
  iso_c_l_v_t1: 'T1 updates only if the version is still 1 and bumps it to 2. One row changed: success.',
  iso_c_l_v_t2_rc: 'T2 tries with version 1, but the row is now version 2, so the UPDATE matches 0 rows. The app sees UPDATE 0, knows someone got there first, and retries with fresh data.',
  iso_c_l_v_err: 'At this level PostgreSQL aborts T2 with 40001 even before the version check matters. The version column is what protects you at READ COMMITTED.',
  iso_c_s_read: '{w} checks that the combined balance of both accounts is 200, enough to withdraw 150 from its own account.',
  iso_c_s_upd1: 'T1 withdraws 150 from account 1.',
  iso_c_s_upd2: 'T2 withdraws 150 from account 2. Different row, so no lock conflict and no waiting. Each transaction alone respected the rule "combined balance >= 0".',
  iso_c_s_c1: 'T1 commits. The combined balance is 50.',
  iso_c_s_c2_bad: 'T2 commits too. Both decided on a snapshot that is no longer true: the combined balance is now -100 and the rule is broken. This is write skew, and snapshot isolation does not prevent it.',
  iso_c_s_c2_ser: 'SERIALIZABLE (SSI) notices that each transaction read data the other one wrote and aborts T2 with 40001.',
  iso_c_s_retry: 'T2 retries, now sees a combined balance of 50 and correctly refuses the withdrawal.',
  iso_v_dirty: 'No dirty read: PostgreSQL never shows uncommitted data at any isolation level.',
  iso_v_nonrep_bad: 'Non-repeatable read: the same query returned 100, then 150.',
  iso_v_nonrep_ok: 'Both reads returned 100.',
  iso_v_phantom_bad: 'Phantom read: the same predicate returned 1 row, then 2.',
  iso_v_phantom_ok: 'Both counts returned 1.',
  iso_v_lost_bad: 'Lost update: the final balance is 50, but 80 was withdrawn from 100 (expected 20).',
  iso_v_lost_ok: 'Final balance 20, as expected.',
  iso_v_lost_ok_retry: 'Final balance 20. The conflicting transaction was rejected and its retry succeeded; the cost is that the application must handle 40001 and retry.',
  iso_v_lost_ok_retry0: 'Final balance 20. The version check returned 0 rows and the retry succeeded; the cost is a retry path in the application.',
  iso_v_skew_bad: 'Write skew: the combined balance ended at -100 and the rule was broken.',
  iso_v_skew_ok: 'The rule held: T2 was rejected with 40001 and its retry refused the withdrawal. The cost is retry logic.',
  iso_goal: 'Watch two sessions touch one row, and see when the data goes wrong.',
  iso_s1: 'Run the timeline', iso_s2: 'Spot the anomaly', iso_s3: 'Fix it', iso_s4: 'Break it',
  iso_b_next: 'Run next statement', iso_b_fix: 'Fix: raise the level to {lvl}',
  iso_b_scn_lost: '💥 Lost update', iso_b_scn_skew: '💥 Write skew', iso_brk: '💥 Break it (you predict first):',
  iso_n_run: 'Click <b>{b}</b>.', iso_n_fix: 'Anomaly found. Click <b>{b}</b> and replay.', iso_n_brk: 'Pick a <b>💥 Break it</b> scenario, then predict the result.',
  iso_n_pick: 'Choose what you think will happen.', iso_n_watch: 'Watching the transactions run…', iso_n_done: 'Done. Press Reset, or try another 💥 scenario.',
  iso_q: 'At READ COMMITTED, how does this end?', iso_q_ok: 'Data correct', iso_q_bad: 'Data wrong (anomaly)', iso_q_abort: 'One transaction aborted',
  iso_yes: 'You predicted it.', iso_no: 'Not quite.', iso_score: '{a}/{b} predicted',
  iso_lane: 'Session', iso_row: 'Row in the database', iso_committed: 'committed', iso_uncommitted: 'uncommitted',
  iso_free: 'Explore freely: any scenario, level or fix', iso_ghost: 'next…',
  iso_d_T1: 'T1 — one client session running one transaction.', iso_d_T2: 'T2 — a second client session at the same time.',
  iso_d_lvl: 'Isolation level — how much of the other session you may see.', iso_d_row: 'The committed row everyone agrees on. Uncommitted changes are hidden.',
  iso_d_anom: 'Anomaly — a result a single-user run could never produce.'
}, {
  iso_title: 'Isolation timeline: hai session cùng đụng vào một dữ liệu',
  iso_lbl_scn: 'Kịch bản', iso_lbl_lvl: 'Isolation level', iso_lbl_fix: 'Cách sửa (chỉ cho lost update)',
  iso_scn_dirty: 'Dirty read', iso_scn_nonrep: 'Non-repeatable read', iso_scn_phantom: 'Phantom read',
  iso_scn_lost: 'Lost update', iso_scn_skew: 'Write skew',
  iso_lvl_rc: 'READ COMMITTED', iso_lvl_rr: 'REPEATABLE READ', iso_lvl_ser: 'SERIALIZABLE',
  iso_fix_none: 'Không (đọc, tính ở app, rồi ghi)', iso_fix_atomic: 'UPDATE nguyên tử (balance = balance - x)',
  iso_fix_lock: 'SELECT ... FOR UPDATE', iso_fix_version: 'Cột version (optimistic)',
  iso_try: 'Chọn Lost update ở READ COMMITTED, không fix, rồi bấm Step đến cuối. Sau đó đổi fix sang Atomic UPDATE, hoặc đổi level sang REPEATABLE READ và so sánh.',
  iso_expect: 'Không fix ở READ COMMITTED thì số dư cuối là 50 dù đã rút 80 từ 100. Mỗi cách sửa chặn mất dữ liệu theo một kiểu: tính trong database, chờ lock, phát hiện version cũ, hoặc abort với 40001.',
  iso_db: 'Giá trị đã commit trong database', iso_hist: 'Theo thời gian', iso_unc: 'Chưa commit', iso_none: '(không đổi)',
  iso_start: 'Hai session dùng chung một row. Chạy từng câu lệnh và xem giá trị của row.',
  iso_blocked: 'bị chặn: đang chờ session kia', iso_bad: 'Có anomaly', iso_ok: 'Không có anomaly',
  iso_snap_stmt: 'READ COMMITTED lấy snapshot mới cho mỗi câu lệnh.',
  iso_snap_txn: 'Snapshot được lấy ở câu query đầu tiên và giữ đến hết transaction.',
  iso_c_begin: '{w} mở transaction ở mức {lvl}.', iso_c_commit: '{w} commit.',
  iso_c_d_upd: 'T1 đổi số dư thành 0 nhưng chưa commit. Phiên bản row mới này vô hình với mọi session khác.',
  iso_c_d_read: 'T2 đọc được 100, giá trị đã commit gần nhất. PostgreSQL không bao giờ lộ dữ liệu chưa commit: kể cả READ UNCOMMITTED cũng chạy như READ COMMITTED, nên dirty read không xảy ra ở bất kỳ level nào.',
  iso_c_d_rb: 'T1 rollback, tức là số dư chưa từng là 0. Nếu có dirty read, T2 đã hành động dựa trên một trạng thái tiền chưa từng tồn tại.',
  iso_c_n_read1: 'T1 đọc được 100.',
  iso_c_n_upd: 'T2 đặt số dư thành 150 và commit. Thay đổi này đã commit và mọi snapshot mới đều thấy.',
  iso_c_n_read2_rc: 'Cùng câu query nhưng kết quả khác: 150. Ở READ COMMITTED mỗi câu lệnh có snapshot mới, nên T1 thấy commit của T2 ngay giữa transaction. Đó là non-repeatable read.',
  iso_c_n_read2_snap: 'Vẫn là 100. T1 giữ snapshot từ câu query đầu tiên, nên thay đổi đã commit của T2 không hiện ra và việc đọc lặp lại cho cùng kết quả.',
  iso_c_p_read1: 'T1 đếm các account có balance >= 100: 1 dòng.',
  iso_c_p_ins: 'T2 chèn thêm một account thỏa điều kiện và commit.',
  iso_c_p_read2_rc: 'Cùng điều kiện, giờ là 2 dòng. Một dòng phantom xuất hiện giữa transaction của T1 vì câu lệnh mới dùng snapshot mới.',
  iso_c_p_read2_snap: 'Vẫn là 1. Trong PostgreSQL, REPEATABLE READ chính là snapshot isolation nên các dòng commit sau đó vẫn không hiện ra. Điều này chặt hơn chuẩn SQL, vốn cho phép phantom ở level này.',
  iso_c_l_read: '{w} đọc số dư 100 vào bộ nhớ của ứng dụng. Mọi thứ nó tính tiếp theo đều dựa trên giá trị có thể đã cũ này.',
  iso_c_l_none_t1: 'T1 ghi 70 (app tính 100 - 30) và commit.',
  iso_c_l_none_t2_rc: 'T2 ghi 50 (tính 100 - 50) từ lần đọc đã cũ. Không gì chặn được: khoản rút của T1 bị ghi đè âm thầm. Đó là lost update.',
  iso_c_l_snap_err: 'PostgreSQL thấy row đã bị một transaction commit sau snapshot này sửa, và abort T2 với 40001 (could not serialize access due to concurrent update). Không mất dữ liệu, nhưng ứng dụng phải retry.',
  iso_c_l_retry: 'T2 retry toàn bộ transaction: đọc lại 70, ghi 20 và commit. Kết quả đúng, đổi lại bằng một lần retry.',
  iso_c_l_at_t1: 'T1 trừ ngay trong database nên giá trị mới tính từ row hiện tại, không phải từ bản sao đã cũ. Commit: 70.',
  iso_c_l_at_t2_rc: 'T2 chạy cùng câu lệnh và làm việc trên row đã commit mới nhất (70): 70 - 50 = 20. Nếu T1 còn mở, T2 sẽ chờ row lock rồi cũng tính lại theo cách đó.',
  iso_c_l_at_t2_snap: 'Snapshot của T2 chỉ được lấy ở câu lệnh đầu tiên, và câu đó chạy sau khi T1 đã commit, nên nó thấy 70 và ghi 20. Nếu T2 đã đọc row từ trước, hoặc T1 còn mở khi T2 chạy câu lệnh, level này sẽ abort với 40001.',
  iso_c_l_lk_sel1: 'T1 đọc 100 và giữ row lock bằng FOR UPDATE.',
  iso_c_l_lk_sel2: 'T2 xin cùng lock và bị chặn đến khi T1 xong. Nó không thể mang một giá trị cũ đi tiếp.',
  iso_c_l_lk_t1: 'T1 ghi 70 và commit, nhờ đó lock được nhả.',
  iso_c_l_lk_t2_rc: 'T2 được cấp lock và đọc lại row đã commit mới nhất: 70. Nó ghi 20. Đúng, đổi lại bằng thời gian chờ.',
  iso_c_l_v_read: '{w} đọc balance 100 và version 1.',
  iso_c_l_v_t1: 'T1 chỉ update nếu version vẫn là 1 và tăng nó lên 2. Một row thay đổi: thành công.',
  iso_c_l_v_t2_rc: 'T2 thử với version 1 nhưng row giờ là version 2, nên UPDATE khớp 0 dòng. App thấy UPDATE 0, biết đã có người làm trước, và retry với dữ liệu mới.',
  iso_c_l_v_err: 'Ở level này PostgreSQL abort T2 với 40001 trước cả khi kiểm tra version có tác dụng. Cột version là thứ bảo vệ bạn ở READ COMMITTED.',
  iso_c_s_read: '{w} kiểm tra tổng số dư của hai account là 200, đủ để rút 150 từ account của mình.',
  iso_c_s_upd1: 'T1 rút 150 từ account 1.',
  iso_c_s_upd2: 'T2 rút 150 từ account 2. Row khác nhau nên không xung đột lock và không phải chờ. Mỗi transaction đứng riêng đều giữ đúng quy tắc "tổng số dư >= 0".',
  iso_c_s_c1: 'T1 commit. Tổng số dư là 50.',
  iso_c_s_c2_bad: 'T2 cũng commit. Cả hai quyết định dựa trên một snapshot không còn đúng: tổng số dư giờ là -100 và quy tắc bị phá. Đây là write skew, và snapshot isolation không ngăn được nó.',
  iso_c_s_c2_ser: 'SERIALIZABLE (SSI) phát hiện mỗi transaction đã đọc dữ liệu mà transaction kia ghi, và abort T2 với 40001.',
  iso_c_s_retry: 'T2 retry, lần này thấy tổng số dư là 50 và từ chối khoản rút một cách đúng đắn.',
  iso_v_dirty: 'Không có dirty read: PostgreSQL không bao giờ lộ dữ liệu chưa commit ở bất kỳ isolation level nào.',
  iso_v_nonrep_bad: 'Non-repeatable read: cùng một query trả 100 rồi 150.',
  iso_v_nonrep_ok: 'Cả hai lần đọc đều trả 100.',
  iso_v_phantom_bad: 'Phantom read: cùng một điều kiện trả 1 dòng rồi 2 dòng.',
  iso_v_phantom_ok: 'Cả hai lần đếm đều trả 1.',
  iso_v_lost_bad: 'Lost update: số dư cuối là 50, nhưng đã rút 80 từ 100 (đáng lẽ phải là 20).',
  iso_v_lost_ok: 'Số dư cuối là 20, đúng như mong đợi.',
  iso_v_lost_ok_retry: 'Số dư cuối là 20. Transaction xung đột bị từ chối và lần retry thành công; cái giá là ứng dụng phải xử lý 40001 và retry.',
  iso_v_lost_ok_retry0: 'Số dư cuối là 20. Kiểm tra version trả 0 dòng và lần retry thành công; cái giá là ứng dụng cần đường retry.',
  iso_v_skew_bad: 'Write skew: tổng số dư cuối là -100 và quy tắc bị phá.',
  iso_v_skew_ok: 'Quy tắc được giữ: T2 bị từ chối với 40001 và lần retry đã từ chối khoản rút. Cái giá là phải có logic retry.',
  iso_goal: 'Xem hai session cùng đụng vào một row và khi nào dữ liệu bị sai.',
  iso_s1: 'Chạy timeline', iso_s2: 'Nhận ra anomaly', iso_s3: 'Sửa lại', iso_s4: 'Phá thử',
  iso_b_next: 'Chạy câu lệnh tiếp', iso_b_fix: 'Sửa: nâng level lên {lvl}',
  iso_b_scn_lost: '💥 Lost update', iso_b_scn_skew: '💥 Write skew', iso_brk: '💥 Phá thử (đoán trước nhé):',
  iso_n_run: 'Bấm <b>{b}</b>.', iso_n_fix: 'Đã thấy anomaly. Bấm <b>{b}</b> rồi chạy lại.', iso_n_brk: 'Chọn một kịch bản <b>💥 Phá thử</b>, rồi đoán kết quả.',
  iso_n_pick: 'Chọn điều bạn nghĩ sẽ xảy ra.', iso_n_watch: 'Đang chạy các transaction…', iso_n_done: 'Xong. Bấm Đặt lại, hoặc thử kịch bản 💥 khác.',
  iso_q: 'Ở READ COMMITTED, kết quả sẽ ra sao?', iso_q_ok: 'Dữ liệu đúng', iso_q_bad: 'Dữ liệu sai (anomaly)', iso_q_abort: 'Một transaction bị abort',
  iso_yes: 'Bạn đoán đúng.', iso_no: 'Chưa đúng.', iso_score: '{a}/{b} đoán đúng',
  iso_lane: 'Session', iso_row: 'Row trong database', iso_committed: 'đã commit', iso_uncommitted: 'chưa commit',
  iso_free: 'Tự do khám phá: kịch bản, level hay fix bất kỳ', iso_ghost: 'tiếp theo…',
  iso_d_T1: 'T1 — một session client chạy một transaction.', iso_d_T2: 'T2 — session client thứ hai chạy cùng lúc.',
  iso_d_lvl: 'Isolation level — bạn được thấy bao nhiêu thứ của session kia.', iso_d_row: 'Row đã commit mà mọi người đều thấy. Thay đổi chưa commit bị ẩn.',
  iso_d_anom: 'Anomaly — kết quả mà chạy từng người một không bao giờ cho ra.'
})

VIZ['isolation-timeline'] = function (el) {
  const LV = { rc: 'READ COMMITTED', rr: 'REPEATABLE READ', ser: 'SERIALIZABLE' }
  const SCN = ['dirty', 'nonrep', 'phantom', 'lost', 'skew']
  const FIX = ['none', 'atomic', 'lock', 'version']
  const R = (txt, kind) => ({ txt, kind })
  let scn = 'nonrep', lvl = 'rc', fix = 'none', cur = -1, model = null

  // Build the whole timeline for (scenario, level, fix): every step carries the
  // statement, who runs it, the committed state after it, a result and a caption.
  function build() {
    const snap = lvl !== 'rc'
    const steps = []
    let db
    const st = (w, sql, cap, res, unc, newDb) => {
      if (newDb) db = newDb
      steps.push({ w, sql, cap, res: res || null, unc: unc || '', db: Object.assign({}, db) })
    }
    const begin = w => st(w, `BEGIN ISOLATION LEVEL ${LV[lvl]};`,
      t('iso_c_begin', { w, lvl: LV[lvl] }) + ' ' + t(snap ? 'iso_snap_txn' : 'iso_snap_stmt'))
    const commit = w => st(w, 'COMMIT;', t('iso_c_commit', { w }))
    const SEL = 'SELECT balance FROM accounts WHERE id = 1;'
    let init, verdict
    if (scn === 'dirty') {
      init = db = { 'id=1': 100 }
      begin('T1')
      st('T1', 'UPDATE accounts SET balance = 0 WHERE id = 1;', t('iso_c_d_upd'), R('UPDATE 1', 'ok'), 'id=1 = 0')
      begin('T2')
      st('T2', SEL, t('iso_c_d_read'), R('100', 'ok'))
      st('T1', 'ROLLBACK;', t('iso_c_d_rb'))
      verdict = { bad: false, txt: t('iso_v_dirty') }
    } else if (scn === 'nonrep') {
      init = db = { 'id=1': 100 }
      begin('T1')
      st('T1', SEL, t('iso_c_n_read1'), R('100', 'ok'))
      st('T2', 'UPDATE accounts SET balance = 150 WHERE id = 1; COMMIT;', t('iso_c_n_upd'), R('UPDATE 1', 'ok'), '', { 'id=1': 150 })
      st('T1', SEL, t(snap ? 'iso_c_n_read2_snap' : 'iso_c_n_read2_rc'), R(snap ? '100' : '150', 'ok'))
      commit('T1')
      verdict = snap ? { bad: false, txt: t('iso_v_nonrep_ok') } : { bad: true, txt: t('iso_v_nonrep_bad') }
    } else if (scn === 'phantom') {
      init = db = { 'id=1': 100 }
      const CNT = 'SELECT count(*) FROM accounts WHERE balance >= 100;'
      begin('T1')
      st('T1', CNT, t('iso_c_p_read1'), R('1', 'ok'))
      st('T2', "INSERT INTO accounts (customer_id, account_no, balance,\n  branch_id, opened_at)\nVALUES (7, 'ACC-NEW', 200, 1, now()); COMMIT;",
        t('iso_c_p_ins'), R('INSERT 0 1', 'ok'), '', { 'id=1': 100, 'id=2': 200 })
      st('T1', CNT, t(snap ? 'iso_c_p_read2_snap' : 'iso_c_p_read2_rc'), R(snap ? '1' : '2', 'ok'))
      commit('T1')
      verdict = snap ? { bad: false, txt: t('iso_v_phantom_ok') } : { bad: true, txt: t('iso_v_phantom_bad') }
    } else if (scn === 'lost') {
      init = db = fix === 'version' ? { balance: 100, version: 1 } : { balance: 100 }
      const ERR = R('ERROR 40001: could not serialize access due to concurrent update', 'err')
      let retried = false, zero = false
      const retry = () => { retried = true; st('T2', 'ROLLBACK;\n-- retry: BEGIN; re-read; write; COMMIT;', t('iso_c_l_retry'), R('balance 70 -> 20', 'ok'), '', fix === 'version' ? { balance: 20, version: 3 } : { balance: 20 }) }
      if (fix === 'none') {
        begin('T1'); st('T1', SEL, t('iso_c_l_read', { w: 'T1' }), R('100', 'ok'))
        begin('T2'); st('T2', SEL, t('iso_c_l_read', { w: 'T2' }), R('100', 'ok'))
        st('T1', 'UPDATE accounts SET balance = 70 WHERE id = 1;\nCOMMIT;', t('iso_c_l_none_t1'), R('UPDATE 1', 'ok'), '', { balance: 70 })
        if (snap) { st('T2', 'UPDATE accounts SET balance = 50 WHERE id = 1;', t('iso_c_l_snap_err'), ERR); retry() }
        else st('T2', 'UPDATE accounts SET balance = 50 WHERE id = 1;\nCOMMIT;', t('iso_c_l_none_t2_rc'), R('UPDATE 1', 'ok'), '', { balance: 50 })
      } else if (fix === 'atomic') {
        const U = n => `UPDATE accounts SET balance = balance - ${n}\nWHERE id = 1 AND balance >= ${n};`
        begin('T1'); begin('T2')
        st('T1', U(30) + '\nCOMMIT;', t('iso_c_l_at_t1'), R('UPDATE 1', 'ok'), '', { balance: 70 })
        st('T2', U(50) + '\nCOMMIT;', t(snap ? 'iso_c_l_at_t2_snap' : 'iso_c_l_at_t2_rc'), R('UPDATE 1', 'ok'), '', { balance: 20 })
      } else if (fix === 'lock') {
        const SFU = SEL.replace(';', ' FOR UPDATE;')
        begin('T1'); st('T1', SFU, t('iso_c_l_lk_sel1'), R('100', 'ok'))
        begin('T2'); st('T2', SFU, t('iso_c_l_lk_sel2'), R(t('iso_blocked'), 'wait'))
        st('T1', 'UPDATE accounts SET balance = 70 WHERE id = 1;\nCOMMIT;', t('iso_c_l_lk_t1'), R('UPDATE 1', 'ok'), '', { balance: 70 })
        if (snap) { st('T2', '-- lock granted, but the row changed after the snapshot', t('iso_c_l_snap_err'), ERR); retry() }
        else st('T2', '-- lock granted, returns 70\nUPDATE accounts SET balance = 20 WHERE id = 1;\nCOMMIT;', t('iso_c_l_lk_t2_rc'), R('70 -> UPDATE 1', 'ok'), '', { balance: 20 })
      } else {
        const SV = 'SELECT balance, version FROM accounts WHERE id = 1;'
        const UV = (b) => `UPDATE accounts SET balance = ${b}, version = version + 1\nWHERE id = 1 AND version = 1;`
        begin('T1'); st('T1', SV, t('iso_c_l_v_read', { w: 'T1' }), R('100, version 1', 'ok'))
        begin('T2'); st('T2', SV, t('iso_c_l_v_read', { w: 'T2' }), R('100, version 1', 'ok'))
        st('T1', UV(70) + '\nCOMMIT;', t('iso_c_l_v_t1'), R('UPDATE 1', 'ok'), '', { balance: 70, version: 2 })
        if (snap) { st('T2', UV(50), t('iso_c_l_v_err'), ERR); retry() }
        else { zero = true; st('T2', UV(50), t('iso_c_l_v_t2_rc'), R('UPDATE 0', 'err')); retry() }
      }
      const final = db.balance
      verdict = final !== 20 ? { bad: true, txt: t('iso_v_lost_bad') }
        : { bad: false, txt: t(retried ? (zero ? 'iso_v_lost_ok_retry0' : 'iso_v_lost_ok_retry') : 'iso_v_lost_ok') }
    } else {
      init = db = { 'id=1': 100, 'id=2': 100 }
      const SUM = 'SELECT sum(balance) FROM accounts WHERE id IN (1, 2);'
      begin('T1'); st('T1', SUM, t('iso_c_s_read', { w: 'T1' }), R('200', 'ok'))
      begin('T2'); st('T2', SUM, t('iso_c_s_read', { w: 'T2' }), R('200', 'ok'))
      st('T1', 'UPDATE accounts SET balance = balance - 150\nWHERE id = 1;', t('iso_c_s_upd1'), R('UPDATE 1', 'ok'), 'id=1 = -50')
      st('T2', 'UPDATE accounts SET balance = balance - 150\nWHERE id = 2;', t('iso_c_s_upd2'), R('UPDATE 1', 'ok'), 'id=2 = -50')
      st('T1', 'COMMIT;', t('iso_c_s_c1'), null, '', { 'id=1': -50, 'id=2': 100 })
      if (lvl === 'ser') {
        st('T2', 'COMMIT;', t('iso_c_s_c2_ser'), R('ERROR 40001: could not serialize access due to read/write dependencies', 'err'))
        st('T2', 'ROLLBACK;\n-- retry: re-read, rule check fails, withdrawal refused', t('iso_c_s_retry'), R('sum = 50 < 150, refused', 'ok'))
        verdict = { bad: false, txt: t('iso_v_skew_ok') }
      } else {
        st('T2', 'COMMIT;', t('iso_c_s_c2_bad'), null, '', { 'id=1': -50, 'id=2': -50})
        verdict = { bad: true, txt: t('iso_v_skew_bad') }
      }
    }
    return { steps, verdict, init }
  }

  const dbStr = d => Object.keys(d).map(k => `${k}: ${d[k]}`).join('   ')
  const optList = (arr, pre, sel) => arr.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${vzEsc(t(pre + k))}</option>`).join('')
  const FIXLVL = () => scn === 'skew' ? 'ser' : 'rr'
  const outcome = () => { const m = model; const abort = m.steps.some(s => s.res && s.res.kind === 'err'); return m.verdict.bad ? 'bad' : abort ? 'abort' : 'ok' }
  let phase = 'run', pred = null, picked = null, ban = '', busy = false, auto = null, score = { a: 0, b: 0 }, introduced = false, gen = 0

  el.innerHTML = vzShell(t('iso_title'), `
    <style>
      .iso-w{position:relative}
      .iso-lv{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;font-size:12px}
      .iso-chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid var(--border2);background:var(--bg3);cursor:pointer}
      .iso-lanes{display:grid;grid-template-columns:1fr 1fr;gap:0 18px;position:relative;margin-bottom:8px}
      .iso-lanes:before{content:'';position:absolute;left:50%;top:26px;bottom:0;border-left:2px dashed var(--border2)}
      .iso-h{font-weight:800;font-size:13px;padding:3px 8px;border-radius:8px;text-align:center;cursor:pointer}
      .iso-h.t1{background:var(--blue-bg);color:var(--blue);border:1.5px solid var(--blue)}
      .iso-h.t2{background:var(--amber-bg);color:var(--amber);border:1.5px solid var(--amber)}
      .iso-cell{min-width:0;margin-top:6px;position:relative;z-index:1}
      .iso-step{border:1.5px solid var(--border2);border-left-width:5px;border-radius:8px;background:var(--bg2);padding:4px 8px;transition:all .35s;animation:iso-in .4s ease-out}
      @keyframes iso-in{0%{opacity:0;transform:translateY(-6px)}100%{opacity:1;transform:none}}
      .iso-step.t1{border-left-color:var(--blue)}.iso-step.t2{border-left-color:var(--amber)}
      .iso-step.past{opacity:.62}
      .iso-step.now{opacity:1;outline:3px solid var(--accent);background:var(--accent-bg)}
      .iso-step.ghost{border-style:dashed;opacity:.4;font-size:12px;color:var(--muted)}
      .iso-step pre{margin:2px 0 0;white-space:pre-wrap;word-break:break-word;font-size:11.5px;font-family:ui-monospace,Menlo,Consolas,monospace;background:none;border:0;padding:0;color:inherit}
      .iso-n{font-size:11px;color:var(--muted);font-weight:800}
      .iso-res{font-size:12px;margin-top:2px;font-weight:700}
      .iso-res.ok{color:var(--green)}.iso-res.err{color:var(--red)}.iso-res.wait{color:var(--amber)}
      .iso-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:1.5px solid var(--border2);border-radius:10px;background:var(--bg2);padding:7px 10px;margin-bottom:8px}
      .iso-val{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:800;font-size:14px;padding:3px 12px;border-radius:999px;background:var(--green-bg);border:2px solid var(--green);transition:all .3s;cursor:pointer}
      .iso-unc{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;padding:2px 10px;border-radius:999px;border:2px dashed var(--amber);background:var(--amber-bg)}
      .iso-hist{font-size:11.5px;color:var(--muted)}
      .iso-ban{padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.5;border:2px solid;margin-top:6px;cursor:pointer}
      .iso-ban.bad{border-color:var(--red);background:var(--red-bg)}.iso-ban.ok{border-color:var(--green);background:var(--green-bg)}
      .iso-pred{border:1.5px dashed var(--amber);background:var(--amber-bg);border-radius:10px;padding:8px 10px;margin-top:8px}
      .iso-pred-o{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
      .iso-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
      .iso-ctl .viz-btn,.iso-pred .viz-btn{min-height:40px}
      .iso-brkl{width:100%;font-size:12px;font-weight:700;color:var(--red)}
      .viz-btn.iso-brk:not(.vz-primary){border-color:var(--red-lt);color:var(--red)}
      .iso-sc{font-size:11.5px;color:var(--muted);margin-left:auto}
      .iso-bub{position:absolute;z-index:6;max-width:260px;background:var(--bg2);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none}
      .iso-bub[hidden]{display:none}
      .iso-free{margin-top:8px;font-size:12.5px}.iso-free summary{cursor:pointer;color:var(--muted);min-height:32px;line-height:32px}
      .iso-sel{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
      .iso-sel label{display:flex;flex-direction:column;font-size:12px;color:var(--muted);gap:3px}
      .iso-sel select{font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--bg2);color:var(--text)}
      .iso-sel select:disabled{opacity:.45}
      @media (max-width:560px){.iso-lanes{gap:0 8px}.iso-step pre{font-size:10.5px}}
    </style>
    <div class="iso-w">
      <div class="iso-lv"><span class="iso-chip" data-term="lvl"></span><span class="iso-hist"></span></div>
      <div class="iso-row"><span class="iso-hist" data-term="row">${t('iso_row')}</span><span class="iso-val" data-term="row"></span><span class="iso-unc" hidden></span></div>
      <div class="iso-lanes"><div class="iso-h t1" data-term="T1">T1</div><div class="iso-h t2" data-term="T2">T2</div><div class="iso-tl" style="display:contents"></div></div>
      <div class="iso-bx"></div>
      <div class="iso-bub" hidden></div>
    </div>
    <div class="vz-controls iso-foot"><button class="viz-btn viz-btn-reset" data-vz="reset">${t('vz_reset')}</button><span class="iso-sc"></span></div>
    <details class="iso-free"><summary>${t('iso_free')}</summary><div class="iso-sel">
      <label>${t('iso_lbl_scn')}<select class="iso-scn">${optList(SCN, 'iso_scn_', scn)}</select></label>
      <label>${t('iso_lbl_lvl')}<select class="iso-lvl">${optList(['rc', 'rr', 'ser'], 'iso_lvl_', lvl)}</select></label>
      <label>${t('iso_lbl_fix')}<select class="iso-fix" disabled>${optList(FIX, 'iso_fix_', fix)}</select></label>
      <button class="viz-btn" data-vz="step">${t('vz_step')}</button></div></details>`, t('iso_goal'))

  const q = s => el.querySelector(s)
  const demo = () => !!(el.__vzAuto && el.__vzAuto.running())
  const bub = (anchor, html) => {
    const w = q('.iso-w'), b = q('.iso-bub'); if (!anchor || !w) return
    b.innerHTML = html; b.hidden = false
    const wr = w.getBoundingClientRect(), ar = anchor.getBoundingClientRect()
    b.style.left = Math.max(4, Math.min(ar.left - wr.left, wr.width - 264)) + 'px'
    b.style.top = (ar.bottom - wr.top + 6) + 'px'
    clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true }, 6000)
  }
  const term = (k, anchor) => bub(anchor, '<b>' + vzEsc(t('iso_d_' + k).split(' — ')[0]) + '</b> — ' + vzEsc(t('iso_d_' + k).split(' — ').slice(1).join(' — ')))
  const btn = (a, label, prim, cls) => `<button class="viz-btn${cls ? ' ' + cls : ''}" data-act="${a}"${prim ? ' data-primary' : ''}>${label}</button>`
  const last = () => model.steps.length - 1

  function controls() {
    if (busy) return `<div class="iso-ctl"><span style="color:var(--muted);font-style:italic;font-size:12.5px">⏳ ${t('iso_n_watch')}</span></div>`
    if (pred) return `<div class="iso-pred"><b>🤔 ${t('iso_q')}</b><div class="iso-pred-o">${['ok', 'bad', 'abort'].map(k => `<button class="viz-btn" data-pick="${k}">${t('iso_q_' + k)}</button>`).join('')}</div></div>`
    if (cur < last()) return `<div class="iso-ctl">${btn('next', t('iso_b_next') + ' (' + (cur + 2) + '/' + (last() + 1) + ')', true)}</div>`
    if (model.verdict.bad && lvl === 'rc') return `<div class="iso-ctl">${btn('fix', t('iso_b_fix', { lvl: LV[FIXLVL()] }), true)}</div>`
    const bk = ['lost', 'skew'].map((k, i) => btn('brk', t('iso_b_scn_' + k), i === 0 && !ban.includes('data-brk'), 'iso-brk')).join('')
    return `<div class="iso-ctl"><div class="iso-brkl">${t('iso_brk')}</div>${bk}</div>`
  }
  function nextLine() {
    if (demo()) return
    let nx
    if (busy) nx = t('iso_n_watch')
    else if (pred) nx = t('iso_n_pick')
    else if (cur < last()) nx = t('iso_n_run', { b: t('iso_b_next') })
    else if (model.verdict.bad && lvl === 'rc') nx = t('iso_n_fix', { b: t('iso_b_fix', { lvl: LV[FIXLVL()] }) })
    else nx = ban ? t('iso_n_done') : t('iso_n_brk')
    vzNext(el, '<span>' + nx + '</span>')
  }

  function render() {
    const L = last()
    q('.iso-chip').innerHTML = '🔒 ' + LV[lvl]
    q('.iso-tl').innerHTML = model.steps.map((s, i) => {
      const cls = i < cur ? 'past' : i === cur ? 'now' : i === cur + 1 && !busy ? 'ghost' : null
      const mine = s.w === 'T1'
      let cell = ''
      if (cls) {
        const res = i <= cur && s.res ? `<div class="iso-res ${s.res.kind}">${s.res.kind === 'err' ? '✖ ' : s.res.kind === 'wait' ? '⏳ ' : '→ '}${vzEsc(s.res.txt)}</div>` : ''
        cell = cls === 'ghost'
          ? `<div class="iso-cell"><div class="iso-step ghost t${mine ? 1 : 2}">#${i + 1} ${t('iso_ghost')}</div></div>`
          : `<div class="iso-cell"><div class="iso-step ${s.w.toLowerCase()} ${cls}" data-i="${i}"><span class="iso-n">#${i + 1}</span><pre>${vzEsc(s.sql)}</pre>${res}</div></div>`
      } else cell = '<div class="iso-cell"></div>'
      return mine ? cell + '<div class="iso-cell"></div>' : '<div class="iso-cell"></div>' + cell
    }).join('')
    const d = cur >= 0 ? model.steps[cur].db : model.init
    const vEl = q('.iso-val'), nv = dbStr(d)
    if (vEl.textContent !== nv) { vEl.textContent = nv; vzFlash(vEl) }
    const u = cur >= 0 ? model.steps[cur].unc : ''
    const uEl = q('.iso-unc'); uEl.hidden = !u; uEl.textContent = u ? t('iso_uncommitted') + ': ' + u : ''
    const hist = [dbStr(model.init)]
    for (let i = 0; i <= cur; i++) { const x = dbStr(model.steps[i].db); if (x !== hist[hist.length - 1]) hist.push(x) }
    q('.iso-lv .iso-hist').textContent = hist.length > 1 ? t('iso_hist') + ': ' + hist.join(' → ') : ''
    const fin = cur === L && !busy
    const v = model.verdict
    q('.iso-bx').innerHTML = (fin ? `<div class="iso-ban ${v.bad ? 'bad' : 'ok'}" data-term="anom" role="status">${ban ? vzEsc(ban) + ' ' : ''}${v.bad ? '⚠️ ' : '✅ '}<b>${t(v.bad ? 'iso_bad' : 'iso_ok')}</b>: ${vzEsc(v.txt)}</div>` : '') + controls()
    q('.iso-sc').textContent = score.b ? t('iso_score', score) : ''
    vzSteps(el, ['iso_s1', 'iso_s2', 'iso_s3', 'iso_s4'].map(k => t(k)), cur < L ? 0 : v.bad && lvl === 'rc' ? 1 : lvl !== 'rc' || !v.bad ? (ban || scn === 'lost' || scn === 'skew' ? 3 : 2) : 2)
    vzCaption(el, cur >= 0 ? model.steps[cur].cap : t('iso_start'))
    nextLine()
    vzPrimary(el, '[data-primary]')
    if (cur >= 0 && !introduced && !demo()) { introduced = true; term('lvl', q('.iso-chip')) }
  }

  function rebuild(keep) {
    gen++; busy = false
    cur = -1; pred = null; picked = null; if (!keep) ban = ''
    q('.iso-fix').disabled = scn !== 'lost'
    q('.iso-scn').value = scn; q('.iso-lvl').value = lvl; q('.iso-fix').value = fix
    model = build()
    render()
  }
  function play() {   // animate the whole timeline, then banner
    const g = ++gen; busy = true; cur = -1; render()
    const tick = () => {
      if (g !== gen || !el.isConnected) return
      cur++; busy = cur < last(); render()
      if (cur < last()) setTimeout(tick, vzReadMs(model.steps[cur].cap))
      else { busy = false; render() }
    }
    setTimeout(tick, 300)
  }

  el.addEventListener('click', e => {
    const tg = e.target; if (!tg || !tg.closest) return
    const b = tg.closest('button')
    if (b && el.contains(b)) {
      const a = b.getAttribute('data-act'), pk = b.getAttribute('data-pick'), vz = b.getAttribute('data-vz')
      q('.iso-bub').hidden = true
      if (vz === 'reset') { scn = 'nonrep'; lvl = 'rc'; fix = 'none'; rebuild(); return }
      if (vz === 'step') { cur = Math.min(cur + 1, last()); render(); return }
      if (busy) return
      if (a === 'next') { cur = Math.min(cur + 1, last()); render(); return }
      if (a === 'fix') { lvl = FIXLVL(); rebuild(true); ban = ''; play(); return }
      if (a === 'brk') { scn = b.getAttribute('data-act') === 'brk' && /skew|Write/.test(b.textContent) ? 'skew' : 'lost'; lvl = 'rc'; fix = 'none'; rebuild(); pred = true; render(); return }
      if (pk) {
        const right = outcome() === pk; score.b++; if (right) score.a++
        ban = (right ? '✅ ' + t('iso_yes') : '⚠️ ' + t('iso_no'))
        pred = null; play(); return
      }
      return
    }
    const sel = tg.closest('[data-term]')
    if (sel) term(sel.getAttribute('data-term'), sel); else q('.iso-bub').hidden = true
  })
  el.addEventListener('change', e => {
    const c = e.target && e.target.className
    if (c === 'iso-scn') scn = e.target.value
    else if (c === 'iso-lvl') lvl = e.target.value
    else if (c === 'iso-fix') fix = e.target.value
    else return
    rebuild()
  })

  rebuild()
  const run = () => { cur = Math.min(cur + 1, last()); render() }
  auto = vzAutoplay(el, model.steps.map(() => ({ run: () => { if (busy) return false; run() } })), { reset(){ scn = 'nonrep'; lvl = 'rc'; fix = 'none'; rebuild() }, onStop(){ render() }, where: () => cur + 1 })
}
