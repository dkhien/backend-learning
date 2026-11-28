// ── i18n core (plain script; inlined by build.js before renderer.js) ──
const I18N_KEEP = new Set(['id','module','type','lang','code','url','content','os','tagClasses','tagClass','color','icon'])

const I18N_UI = {
  en: {
    overview: 'Overview', interview_prep: 'Interview Prep', theme: 'Theme', language: 'Language',
    what_you_learn: 'What you will learn', lab_exercises: 'Lab exercises', lab_steps: 'Lab steps',
    hints: 'Hints', solution: 'Solution',
    show_solution: 'Show complete solution — try it yourself first', solution_note: 'Only look after a genuine attempt.',
    show_code: 'Show code — write it yourself first', hide_solution: 'Hide solution',
    references: 'References', week_checklist: 'Week checklist',
    optional_badge: '⭐ Optional — do after rotation starts',
    modules: 'Modules', validated_against: 'Plan validated against',
    validated_note: 'Curriculum and lab approach cross-referenced with these widely-respected resources:',
    weeks_count: '{n} weeks', weeks_count_one: '{n} week', progress: '{done}/{total} complete ({pct}%)', loading: 'Loading…',
    story: 'The problem', intuition: 'Intuition', analogy_breaks: 'Where the analogy breaks',
    naming: 'Naming the pieces', foundations: 'Foundations from DDIA', read_section: 'Read:',
    go_deeper: 'Go deeper', recall: 'Recall', predict: 'Predict first', show_answer: 'Show answer',
    ip_intro: 'Practice recalling and explaining — not re-reading. Questions come from every week.',
    ip_scenarios: 'Cross-topic scenarios',
    ip_design: 'System design checklist', ip_redflags: 'Common red flags',
    ip_cards: 'Flashcards', ip_bank: 'Question bank by week', ip_no_qa: 'No questions yet.',
    cards_start: 'Start review', cards_due: '{n} cards due', cards_none: 'Nothing due — come back later.',
    cards_know: 'Know it', cards_unsure: 'Unsure', cards_forgot: 'Forgot', cards_done: 'Session complete.',
    cards_from: 'From {week}', cards_reveal: 'Show answer',
  },
  vi: {
    overview: 'Tổng quan', interview_prep: 'Ôn phỏng vấn', theme: 'Giao diện', language: 'Ngôn ngữ',
    what_you_learn: 'Bạn sẽ học được gì', lab_exercises: 'Bài lab', lab_steps: 'Các bước',
    hints: 'Gợi ý', solution: 'Lời giải',
    show_solution: 'Xem lời giải đầy đủ — hãy tự làm trước', solution_note: 'Chỉ xem sau khi đã thử nghiêm túc.',
    show_code: 'Xem code — hãy tự viết trước', hide_solution: 'Ẩn lời giải',
    references: 'Tài liệu tham khảo', week_checklist: 'Checklist tuần',
    optional_badge: '⭐ Tùy chọn — làm sau khi vào rotation',
    modules: 'Các module', validated_against: 'Kế hoạch được đối chiếu với',
    validated_note: 'Chương trình và cách làm lab được đối chiếu với các nguồn uy tín sau:',
    weeks_count: '{n} tuần', weeks_count_one: '{n} tuần', progress: 'Hoàn thành {done}/{total} ({pct}%)', loading: 'Đang tải…',
    story: 'Vấn đề', intuition: 'Trực giác', analogy_breaks: 'Chỗ ẩn dụ không còn đúng',
    naming: 'Gọi tên các phần', foundations: 'Nền tảng từ DDIA', read_section: 'Đọc:',
    go_deeper: 'Đào sâu', recall: 'Nhớ lại', predict: 'Dự đoán trước', show_answer: 'Xem đáp án',
    ip_intro: 'Luyện nhớ lại và giải thích thành tiếng, không phải đọc lại. Câu hỏi lấy từ mọi tuần.',
    ip_scenarios: 'Tình huống chéo chủ đề',
    ip_design: 'Checklist system design', ip_redflags: 'Lỗi hay mắc',
    ip_cards: 'Flashcard', ip_bank: 'Ngân hàng câu hỏi theo tuần', ip_no_qa: 'Chưa có câu hỏi.',
    cards_start: 'Bắt đầu ôn', cards_due: '{n} thẻ cần ôn', cards_none: 'Chưa có thẻ nào đến hạn — quay lại sau.',
    cards_know: 'Nhớ', cards_unsure: 'Mơ hồ', cards_forgot: 'Quên', cards_done: 'Đã xong phiên ôn.',
    cards_from: 'Từ {week}', cards_reveal: 'Xem đáp án',
  },
}

let I18N_LANG = 'en'
function i18nSetLang(l){ I18N_LANG = (l === 'vi') ? 'vi' : 'en' }
function i18nGetLang(){ return I18N_LANG }

function t(key, vars){
  const cur = I18N_UI[I18N_LANG] || I18N_UI.en
  let s = cur[key] !== undefined ? cur[key] : (I18N_UI.en[key] !== undefined ? I18N_UI.en[key] : key)
  if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])) })
  return s
}

// Overlay merge: strings are replaced; arrays align by index; KEEP keys never change.
function i18nMerge(base, ov){
  if (ov === undefined || ov === null) return base
  if (Array.isArray(base)) {
    if (!Array.isArray(ov)) return base
    return base.map((b, i) => i18nMerge(b, ov[i]))
  }
  if (base && typeof base === 'object') {
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) return base
    const out = {}
    Object.keys(base).forEach(k => { out[k] = I18N_KEEP.has(k) ? base[k] : i18nMerge(base[k], ov[k]) })
    return out
  }
  if (typeof base === 'string') return typeof ov === 'string' ? ov : base
  return base
}

function i18nLocalize(plan, overlays, lang){
  if (lang !== 'vi' || !overlays) return plan
  const modules = plan.modules.map(m => {
    const mo = overlays.modules && overlays.modules[m.id]
    const weeks = m.weeks.map(w => {
      const wo = mo && mo.weeks && mo.weeks[w.id]
      return wo ? i18nMerge(w, wo) : Object.assign({}, w, { _fallback: true })
    })
    const out = Object.assign({}, m, { weeks })
    if (mo && typeof mo.title === 'string') out.title = mo.title
    if (mo && typeof mo.desc === 'string') out.desc = mo.desc
    return out
  })
  return Object.assign({}, plan, {
    meta: i18nMerge(plan.meta, overlays.meta),
    quality_refs: i18nMerge(plan.quality_refs, overlays.quality_refs),
    interview: i18nMerge(plan.interview, overlays.interview),
    modules,
  })
}

function i18nShape(base, ov, path, out){
  if (ov === undefined || ov === null) return
  if (typeof base === 'string' && typeof ov !== 'string') { out.push(path + ': expected string'); return }
  if (base && typeof base === 'object' && typeof ov === 'string') { out.push(path + ': expected ' + (Array.isArray(base) ? 'array' : 'object') + ', got string'); return }
  if (Array.isArray(base)) {
    if (!Array.isArray(ov)) { out.push(path + ': expected array'); return }
    if (base.length !== ov.length) out.push(path + ': length ' + ov.length + ' (vi) != ' + base.length + ' (en)')
    base.forEach((b, i) => i18nShape(b, ov[i], path + '[' + i + ']', out))
    return
  }
  if (base && typeof base === 'object') {
    if (typeof ov !== 'object' || Array.isArray(ov)) { out.push(path + ': expected object'); return }
    Object.keys(ov).forEach(k => {
      if (!(k in base)) { out.push(path + '.' + k + ': unknown key'); return }
      if (!I18N_KEEP.has(k)) i18nShape(base[k], ov[k], path + '.' + k, out)
    })
  }
}

function i18nValidate(plan, overlays){
  const out = []
  if (!overlays || !overlays.modules) return out
  Object.keys(overlays.modules).forEach(id => {
    const m = plan.modules.find(x => x.id === id)
    if (!m) { out.push('vi module "' + id + '": no such module'); return }
    const mo = overlays.modules[id]
    if (!mo || typeof mo !== 'object') { out.push('vi module "' + id + '": overlay is not an object'); return }
    const weeks = mo.weeks || {}
    Object.keys(weeks).forEach(wid => {
      const w = m.weeks.find(x => x.id === wid)
      if (!w) { out.push('vi week "' + wid + '": no such week in module ' + id); return }
      i18nShape(w, weeks[wid], wid, out)
    })
  })
  return out
}
