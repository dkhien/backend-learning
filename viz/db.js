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
  iso_start: 'Press Step, or click any statement, to start the timeline. Statements are numbered in the order they run.',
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
  iso_v_skew_ok: 'The rule held: T2 was rejected with 40001 and its retry refused the withdrawal. The cost is retry logic.'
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
  iso_start: 'Bấm Step, hoặc bấm vào một câu lệnh bất kỳ, để bắt đầu. Các câu lệnh được đánh số theo thứ tự chạy.',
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
  iso_v_skew_ok: 'Quy tắc được giữ: T2 bị từ chối với 40001 và lần retry đã từ chối khoản rút. Cái giá là phải có logic retry.'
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
        st('T2', 'COMMIT;', t('iso_c_s_c2_bad'), null, '', { 'id=1': -50, 'id=2': -50 })
        verdict = { bad: true, txt: t('iso_v_skew_bad') }
      }
    }
    return { steps, verdict, init }
  }

  const dbStr = d => Object.keys(d).map(k => `${k}: ${d[k]}`).join('   ')
  const optList = (arr, pre, sel) => arr.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${vzEsc(t(pre + k))}</option>`).join('')

  el.innerHTML = vzShell(t('iso_title'), `
    <style>
      .iso-ctl{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}
      .iso-ctl label{display:flex;flex-direction:column;font-size:12px;color:var(--muted);gap:3px}
      .iso-ctl select{font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--bg2);color:var(--text)}
      .iso-ctl select:disabled{opacity:.45}
      .iso-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-bottom:10px}
      .iso-h{font-weight:700;font-size:13px;padding:2px 6px;border-bottom:3px solid}
      .iso-h.t1{border-color:var(--blue);color:var(--blue)}.iso-h.t2{border-color:var(--amber);color:var(--amber)}
      .iso-cell{min-width:0}
      .iso-step{display:block;width:100%;text-align:left;font:inherit;cursor:pointer;color:var(--text);background:var(--bg2);border:1px solid var(--border);border-left-width:4px;border-radius:6px;padding:5px 8px}
      .iso-step.t1{border-left-color:var(--blue)}.iso-step.t2{border-left-color:var(--amber)}
      .iso-step.off{opacity:.45}.iso-step.now{outline:2px solid var(--text);outline-offset:1px}
      .iso-step pre{margin:2px 0 0;white-space:pre-wrap;word-break:break-word;font-size:12px;font-family:ui-monospace,Menlo,Consolas,monospace;background:none;border:0;padding:0;color:inherit}
      .iso-n{font-size:11px;color:var(--muted);font-weight:700}
      .iso-res{font-size:12px;margin:3px 0 0 4px;font-weight:600}
      .iso-res.ok{color:var(--green)}.iso-res.err{color:var(--red)}.iso-res.wait{color:var(--amber)}
      .iso-state{border:1px solid var(--border);border-radius:8px;padding:8px 10px;background:var(--bg2);font-size:13px;margin-bottom:8px}
      .iso-state code{font-size:13px}
      .iso-verdict{border-radius:8px;padding:8px 10px;font-size:13px;font-weight:600;border:2px solid}
      .iso-verdict.bad{border-color:var(--red);color:var(--red)}.iso-verdict.ok{border-color:var(--green);color:var(--green)}
      @media (max-width:560px){.iso-grid{grid-template-columns:1fr}.iso-h.t2{display:none}}
    </style>
    <div class="iso-ctl">
      <label>${t('iso_lbl_scn')}<select class="iso-scn">${optList(SCN, 'iso_scn_', scn)}</select></label>
      <label>${t('iso_lbl_lvl')}<select class="iso-lvl">${optList(['rc', 'rr', 'ser'], 'iso_lvl_', lvl)}</select></label>
      <label>${t('iso_lbl_fix')}<select class="iso-fix" disabled>${optList(FIX, 'iso_fix_', fix)}</select></label>
    </div>
    ${vzControls({ step: true })}
    <div class="iso-grid"><div class="iso-h t1">T1</div><div class="iso-h t2">T2</div><div class="iso-tl" style="display:contents"></div></div>
    <div class="iso-state"><strong>${t('iso_db')}:</strong> <code class="iso-db"></code>
      <div class="iso-unc"></div><div class="iso-hist"></div></div>
    <div class="iso-verdict-box" aria-live="polite"></div>`, t('iso_try'), t('iso_expect'))

  const q = s => el.querySelector(s)

  function render() {
    const last = model.steps.length - 1
    q('.iso-tl').innerHTML = model.steps.map((s, i) => {
      const on = i <= cur
      const res = on && s.res ? `<div class="iso-res ${s.res.kind}">${s.res.kind === 'err' ? '✖ ' : s.res.kind === 'wait' ? '⏳ ' : '→ '}${vzEsc(s.res.txt)}</div>` : ''
      const cell = `<div class="iso-cell"><button class="iso-step ${s.w.toLowerCase()} ${on ? 'on' : 'off'}${i === cur ? ' now' : ''}" data-i="${i}"${i === cur ? ' aria-current="step"' : ''}><span class="iso-n">#${i + 1} ${s.w}</span><pre>${vzEsc(s.sql)}</pre></button>${res}</div>`
      return s.w === 'T1' ? cell + '<div></div>' : '<div></div>' + cell
    }).join('')
    const d = cur >= 0 ? model.steps[cur].db : model.init
    q('.iso-db').innerHTML = vzEsc(dbStr(d))
    q('.iso-unc').innerHTML = cur >= 0 && model.steps[cur].unc ? `<em>${t('iso_unc')}:</em> <code>${vzEsc(model.steps[cur].unc)}</code>` : ''
    const hist = [dbStr(model.init)]
    for (let i = 0; i <= cur; i++) { const s = dbStr(model.steps[i].db); if (s !== hist[hist.length - 1]) hist.push(s) }
    q('.iso-hist').innerHTML = hist.length > 1 ? `<em>${t('iso_hist')}:</em> <code>${vzEsc(hist.join('  →  '))}</code>` : ''
    const v = model.verdict
    q('.iso-verdict-box').innerHTML = cur === last
      ? `<div class="iso-verdict ${v.bad ? 'bad' : 'ok'}">${v.bad ? '⚠ ' : '✔ '}${t(v.bad ? 'iso_bad' : 'iso_ok')}: ${vzEsc(v.txt)}</div>` : ''
    vzCaption(el, cur >= 0 ? model.steps[cur].cap : t('iso_start'))
  }

  function rebuild() {
    cur = -1
    q('.iso-fix').disabled = scn !== 'lost'
    model = build()
    render()
  }

  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-i],[data-vz]') : null
    if (!b) return
    if (b.getAttribute('data-vz') === 'step') cur = Math.min(cur + 1, model.steps.length - 1)
    else if (b.getAttribute('data-vz') === 'reset') cur = -1
    else if (b.getAttribute('data-i') !== null) cur = Number(b.getAttribute('data-i'))
    render()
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
}
