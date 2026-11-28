// ── Helpers ──────────────────────────────────────────────────
// ── Language state ───────────────────────────────────────────
let PLAN_ACTIVE = PLAN
function PLAN_ACTIVE_GET(){ return PLAN_ACTIVE }   // test hook
function applyLang(lang){
  i18nSetLang(lang)
  PLAN_ACTIVE = i18nLocalize(PLAN, typeof PLAN_VI !== 'undefined' ? PLAN_VI : null, i18nGetLang())
  document.documentElement.lang = i18nGetLang()
  localStorage.setItem('pe-lang', i18nGetLang())
}
function enBadge(w){ return (i18nGetLang()==='vi' && w._fallback) ? '<span class="tag tag-en">EN</span>' : '' }

// ── UI strings owned by the renderer (EN/VI key parity is tested) ──
const RENDER_UI = {
  en: {
    tab_understand: '① Understand', tab_lab: '② Do the lab', tab_review: '③ Review', tabs_label: 'Week sections',
    goals: 'Goals', time_chip: '⏱ ~{n} h', optional: 'Optional',
    why_matters: 'Why this matters (DDIA {ch})', key_terms: 'Key terms — tap one',
    steps_n: '{n} steps', step_of: 'Step {i} of {n}', step_back: '◂ Back', step_next: 'Done, next ▸', step_finish: 'Done ✓',
    show_all_steps: 'Show all steps', show_one_step: 'One step at a time',
    lab_done: '✓ Lab complete.', lab_next: 'Open the next lab ▸', go_review: 'Go to ③ Review ▸',
    setup_title: '⚙ Setup — run this first',
    qa_prev: '◂ Prev', qa_next: 'Next ▸', qa_count: 'Card {i} of {n}',
  },
  vi: {
    tab_understand: '① Hiểu bài', tab_lab: '② Làm lab', tab_review: '③ Ôn tập', tabs_label: 'Các phần của tuần',
    goals: 'Mục tiêu', time_chip: '⏱ ~{n} giờ', optional: 'Tùy chọn',
    why_matters: 'Vì sao quan trọng (DDIA {ch})', key_terms: 'Thuật ngữ chính — chạm để xem',
    steps_n: '{n} bước', step_of: 'Bước {i}/{n}', step_back: '◂ Quay lại', step_next: 'Xong, tiếp ▸', step_finish: 'Xong ✓',
    show_all_steps: 'Hiện tất cả bước', show_one_step: 'Từng bước một',
    lab_done: '✓ Đã xong bài lab.', lab_next: 'Mở bài lab tiếp theo ▸', go_review: 'Sang ③ Ôn tập ▸',
    setup_title: '⚙ Chuẩn bị — chạy trước',
    qa_prev: '◂ Trước', qa_next: 'Tiếp ▸', qa_count: 'Thẻ {i}/{n}',
  },
}
Object.assign(I18N_UI.en, RENDER_UI.en); Object.assign(I18N_UI.vi, RENDER_UI.vi)

// ── In-memory UI state (never persisted): active tab, open lab, current step… per week ──
const UI_STATE = { tab: {}, lab: {}, step: {}, done: {}, all: {}, qa: {}, qaShown: {}, term: {} }
function uiGet(map, key, def){ return Object.prototype.hasOwnProperty.call(UI_STATE[map], key) ? UI_STATE[map][key] : def }
function clampIdx(i, n){ return n <= 0 ? 0 : Math.max(0, Math.min(n - 1, i)) }
function nextTabIdx(key, i, n){
  if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % n
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (i + n - 1) % n
  if (key === 'Home') return 0
  if (key === 'End') return n - 1
  return -1
}

function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') }

function weeksLabel(n){ return t(n===1?'weeks_count_one':'weeks_count',{n}) }

function tag(cls,label){ return `<span class="tag ${cls}">${label}</span>` }

function callout(type,title,body){
  return `<div class="callout ${type}"><div class="callout-title">${title}</div>${body}</div>`
}

// ── Code block — language sets the dark theme ──
function codeBlock(code, lang){
  const themeMap = {bash:'bash',shell:'bash',sh:'bash',sql:'sql',java:'java',kotlin:'java',yaml:'yaml',yml:'yaml',dockerfile:'dockerfile',output:'output'}
  const theme = themeMap[(lang||'').toLowerCase()] || 'default'
  const label = lang || 'code'
  if (!code) return ''
  return `<div class="code-wrap">
    <div class="code-header ${theme}">${esc(label.toUpperCase())}<button class="copy-btn" onclick="copyCode(this)">copy</button></div>
    <pre class="${theme}"><code>${esc(String(code).trim())}</code></pre>
  </div>`
}

// ── OS-aware tab block ──
function osTabs(id, tabs){
  // tabs = [{os:'Linux/macOS', lang:'bash', code:''}, {os:'Windows', lang:'bash', code:''}]
  const tabBtns = tabs.map((t,i)=>
    `<div class="os-tab${i===0?' active':''}" onclick="switchTab('${id}',${i})">${esc(t.os)}</div>`
  ).join('')
  const panels = tabs.map((t,i)=>
    `<div class="os-tab-panel${i===0?' active':''}" id="${id}-panel-${i}">${codeBlock(t.code, t.lang)}</div>`
  ).join('')
  return `<div class="os-tabs" id="${id}-tabs">${tabBtns}</div>${panels}`
}


// ── Setup block (boilerplate before lab exercises) — collapsible, copyable code kept ──
function setupBlock(setup, open) {
  if (!setup) return ''
  let html = `<details class="setup-block"${open ? ' open' : ''}>
    <summary class="setup-block-title">${t('setup_title')}</summary>`
  if (setup.desc) html += `<p>${setup.desc}</p>`
  if (setup.steps) {
    setup.steps.forEach(step => {
      if (step.text) html += `<p>${step.text}</p>`
      if (step.code) html += codeBlock(step.code, step.lang || 'bash')
      if (step.os_tabs) html += osTabs('setup-' + Math.random().toString(36).slice(2,6), step.os_tabs)
    })
  }
  if (setup.code) html += codeBlock(setup.code, setup.lang || 'bash')
  return html + '</details>'
}
// Old-format week setup ({label, note, code}) rendered the same collapsible way.
function legacySetupHTML(s, open){
  if (!s || !s.label) return ''
  return `<details class="setup-block"${open ? ' open' : ''}><summary class="setup-block-title">⚙ ${esc(s.label)}</summary>${
    s.note ? `<p>${s.note}</p>` : ''}${s.code ? codeBlock(s.code, s.lang) : ''}</details>`
}

// ── Explore step — each item is {text, code?, lang?, os_tabs?, predict?, note?} ──
function revealBlock(code, lang) {
  const id = 'rev-' + Math.random().toString(36).slice(2,8)
  return `<div class="reveal-wrap">
    <button class="reveal-toggle" onclick="toggleReveal(this,'${id}')">
      <span class="rev-icon">👁</span> ${t('show_code')}
    </button>
    <div class="reveal-body" id="${id}">${codeBlock(code, lang)}</div>
  </div>`
}

function exploreItem(item, idx, cur){
  if (!item || !item.text) return ''
  let inner = `<div class="explore-text">${item.text}</div>`
  if(item.predict) inner += predictHTML(item.predict)
  if(item.code) {
    inner += item.reveal ? revealBlock(item.code, item.lang||'bash') : codeBlock(item.code, item.lang||'bash')
  }
  if(item.os_tabs) inner += osTabs(`ex-${Math.random().toString(36).slice(2,7)}`, item.os_tabs)
  if(item.note)   inner += `<p class="explore-note">${item.note}</p>`
  return `<li class="explore-item step${cur ? ' cur' : ''}" data-step="${idx}">
    <div class="explore-num">${idx+1}</div>
    <div class="explore-content">${inner}</div>
  </li>`
}

function labSteps(lab){ return (lab.explore||[]).map(e => typeof e === 'string' ? { text: e } : e).filter(e => e && e.text) }

function stepDotsHTML(n, cur, wid, li){
  return Array.from({ length: n }, (_, k) =>
    `<button type="button" class="step-dot${k === cur ? ' cur' : ''}${k < cur ? ' seen' : ''}" data-step="${k}" aria-label="${esc(t('step_of', { i: k + 1, n }))}"${
      k === cur ? ' aria-current="step"' : ''} onclick="stepTo('${wid}',${li},${k})"></button>`).join('')
}

// One step at a time: progress dots, Back / "Done, next", optional "Show all steps".
function stepperHTML(wid, li, steps, opts){
  const o = opts || {}
  const n = steps.length
  const cur = clampIdx(o.cur || 0, n)
  return `<div class="stepper${o.all ? ' all' : ''}">
    <div class="stepper-top">
      <div class="step-dots" role="group">${stepDotsHTML(n, cur, wid, li)}</div>
      <span class="step-count" aria-live="polite">${t('step_of', { i: cur + 1, n })}</span>
      <button type="button" class="step-all" aria-pressed="${!!o.all}" onclick="stepAll('${wid}',${li})">${t(o.all ? 'show_one_step' : 'show_all_steps')}</button>
    </div>
    <ol class="explore-list">${steps.map((s, k) => exploreItem(s, k, k === cur)).join('')}</ol>
    <div class="step-nav">
      <button type="button" class="step-back" onclick="stepGo('${wid}',${li},-1)"${cur === 0 ? ' disabled' : ''}>${t('step_back')}</button>
      <button type="button" class="step-next" onclick="stepGo('${wid}',${li},1)">${t(cur === n - 1 ? 'step_finish' : 'step_next')}</button>
    </div>
    <div class="lab-done"${o.done ? '' : ' hidden'}>${t('lab_done')}
      ${o.last
        ? `<button type="button" class="step-next" onclick="weekTab('${wid}',2)">${t('go_review')}</button>`
        : `<button type="button" class="step-next" onclick="labToggle('${wid}',${li + 1})">${t('lab_next')}</button>`}
    </div>
  </div>`
}

// Lab = accordion item. Header: number, title, goal, "n steps". Body: setup, stepper, hints, solution.
function labHTML(lab, color, wid, li, opts){
  wid = wid || 'lab'; li = li || 0
  const o = opts || {}
  const key = wid + ':' + li
  const steps = labSteps(lab)
  const n = steps.length
  const open = uiGet('lab', wid, 0) === li
  const id = `${wid}-lab-${li}`
  const hints = (lab.hints||[]).map(h=>`
    <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${esc(h.label)}</button>
    <div class="hint-body">${h.body}${h.code?codeBlock(h.code,h.lang||'bash'):''}</div>
  `).join('')
  const sol = lab.solution ? `
    <button class="solution-toggle" onclick="toggleSolution(this)">
      📦 ${t('show_solution')} <span class="arr">▼</span>
    </button>
    <div class="solution-body">
      <p class="solution-note">${t('solution_note')}</p>
      ${lab.solution.content ? codeBlock(lab.solution.content, lab.solution.lang||'bash') : ''}
    </div>` : ''
  const opt = lab.optional ? `<span class="optional-badge">${t('optional')}</span>` : ''
  return `<div class="lab${open ? ' open' : ''}" id="${id}">
    <button type="button" class="lab-header" aria-expanded="${open}" aria-controls="${id}-body" onclick="labToggle('${wid}',${li})">
      <span class="lab-num" style="background:${color}">${esc(lab.num)}</span>
      <span class="lab-head"><span class="lab-title">${esc(lab.title)}${opt}</span>${lab.goal ? `<span class="lab-goal">${esc(lab.goal)}</span>` : ''}</span>
      <span class="lab-meta">${t('steps_n', { n })}<span class="lab-arr" aria-hidden="true">▾</span></span>
    </button>
    <div class="lab-body" id="${id}-body"${open ? '' : ' hidden'}>
      ${setupBlock(lab.setup, !!o.setupOpen)}
      ${n ? stepperHTML(wid, li, steps, { cur: uiGet('step', key, 0), all: !!UI_STATE.all[key], done: !!UI_STATE.done[key], last: !!o.last }) : ''}
      ${hints?`<div class="section-label">${t('hints')}</div>${hints}`:''}
      ${sol?`<div class="section-label">${t('solution')}</div>${sol}`:''}
    </div>
  </div>`
}

function refsHTML(refs){
  if(!refs||!refs.length) return ''
  return `<h3>${t('references')}</h3><ul class="refs-list">${refs.map(r=>`
    <li>${r.url?`<a class="ref-name" href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>`:`<span class="ref-name">${esc(r.name)}</span>`}
      <span class="ref-type">${esc(r.type)}</span><span class="ref-desc">${esc(r.desc)}</span></li>`).join('')}</ul>`
}

function checklistHTML(id, items){
  return `<h3>${t('week_checklist')}</h3><ul class="checklist">${items.map((item,i)=>`
    <li><input type="checkbox" id="${id}-c${i}"><label for="${id}-c${i}">${esc(item)}</label></li>
  `).join('')}</ul>`
}

// ── Learning-ladder blocks ───────────────────────────────────
function storyHTML(s){
  if(!s) return ''
  return `<div class="wk-story"><strong>${t('story')}:</strong> ${s}</div>`
}
function intuitionHTML(i){
  if(!i) return ''
  return `<div class="wk-intuition"><div class="ladder-label">💡 ${t('intuition')}</div><p>${i.analogy}</p>${
    i.breaks ? `<button type="button" class="chip-btn breaks-chip" aria-expanded="false" onclick="breaksToggle(this)">🔍 ${t('analogy_breaks')}</button>
      <div class="breaks-body" hidden>${i.breaks}</div>` : ''}</div>`
}
function vizSlotsHTML(names){
  return (names||[]).map(n=>`<div class="viz-slot viz-container" data-viz="${esc(n)}"></div>`).join('')
}
// Terms = compact chips; one definition open at a time, shown below the chip row.
function termsHTML(terms, wid){
  if(!terms || !terms.length) return ''
  wid = wid || 'terms'
  const open = uiGet('term', wid, -1)
  return `<div class="term-block" id="${wid}-terms"><div class="ladder-label">${t('key_terms')}</div>
    <div class="term-chips">${terms.map((x, i) =>
      `<button type="button" class="term-chip${i === open ? ' open' : ''}" data-i="${i}" aria-expanded="${i === open}" onclick="termChip('${wid}',${i})">${esc(x.term)}</button>`).join('')}</div>
    ${terms.map((x, i) => `<div class="term-def" data-i="${i}"${i === open ? '' : ' hidden'}><strong>${esc(x.term)}</strong>${
      x.analogy ? ` <em>≈ ${esc(x.analogy)}</em>` : ''} — ${x.def}</div>`).join('')}</div>`
}
function foundationsHTML(f){
  if(!f) return ''
  return `<details class="wk-why"><summary>📖 ${t('why_matters', { ch: esc(f.chapter) })}</summary>
    <ul>${f.ideas.map(i=>`<li>${i}</li>`).join('')}</ul>${f.read?`<p><em>${t('read_section')} ${esc(f.read)}</em></p>`:''}</details>`
}
// Recall = one flip card at a time: question → "Show answer" → Prev / Next.
function qaHTML(qa, wid){
  if(!qa || !qa.length) return ''
  wid = wid || 'qa'
  const n = qa.length
  const cur = clampIdx(uiGet('qa', wid, 0), n)
  const shown = !!UI_STATE.qaShown[wid]
  return `<h3>${t('recall')}</h3><div class="qa-flip fc" id="${wid}-qa">
    <div class="ladder-label qa-count">${t('qa_count', { i: cur + 1, n })}</div>
    ${qa.map((x, i) => `<div class="qa-card" data-i="${i}"${i === cur ? '' : ' hidden'}>
      <div class="fc-q">${x.q}</div>
      <button type="button" class="fc-btn qa-show" onclick="qaShow('${wid}')"${i === cur && shown ? ' hidden' : ''}>${t('show_answer')}</button>
      <div class="fc-a qa-a"${i === cur && shown ? '' : ' hidden'}>${x.a}</div></div>`).join('')}
    <div class="fc-row qa-nav">
      <button type="button" class="fc-btn qa-prev" onclick="qaGo('${wid}',-1)"${cur === 0 ? ' disabled' : ''}>${t('qa_prev')}</button>
      <button type="button" class="fc-btn qa-next" onclick="qaGo('${wid}',1)"${cur === n - 1 ? ' disabled' : ''}>${t('qa_next')}</button>
    </div></div>`
}
function predictHTML(p){
  if(!p) return ''
  return `<div class="predict-box"><div class="ladder-label">${t('predict')}</div><p>${p.ask}</p>
    <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${t('show_answer')}</button>
    <div class="hint-body">${p.answer}</div></div>`
}
function mountVizSlots(){
  document.querySelectorAll('.viz-slot').forEach(el=>{
    const name = el.getAttribute('data-viz')
    if (typeof VIZ !== 'undefined' && VIZ[name]) { VIZ[name](el); if (typeof vzGuide === 'function') vzGuide(el) }
    else el.textContent = 'Missing visualisation: ' + name
  })
}


// ── Diagrams ──────────────────────────────────────────────────
function diagramHTML(d){
  if(!d) return ''
  const intro = d.intro ? `<p class="diagram-intro">${esc(d.intro)}</p>` : ''
  const inner = DIAGRAMS[d.type] ? DIAGRAMS[d.type]() : `<p>Diagram: ${d.type}</p>`
  return `<div class="diagram-wrap">${intro}<div class="diagram-title">${esc(d.caption)}</div>${inner}</div>`
}

const DIAGRAMS = {
  btree(){
    return `<div class="flow">
      <div class="flow-row"><div class="flow-node db" style="min-width:200px">Root page<small>sorted index pointers</small></div></div>
      <div class="flow-down">↓</div>
      <div class="flow-row">
        <div class="flow-node db">Branch [100–299]</div>
        <div class="flow-node db">Branch [300–499]</div>
        <div class="flow-node db">Branch [500–699]</div>
      </div>
      <div class="flow-down">↓</div>
      <div class="flow-row"><div class="flow-node" style="min-width:240px">Leaf page (sorted)<small>(101 → page 4/slot 2) &nbsp; (102 → page 4/slot 8) &nbsp; …</small></div></div>
      <div class="flow-down">↓ heap fetch</div>
      <div class="flow-row"><div class="flow-node good">Heap page — actual row data<small>id, account_id, amount, status …</small></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px;width:100%">
        <div class="flow-node bad">Seq scan<small>Reads all 500 k rows → ~4 400 page reads</small></div>
        <div class="flow-node good">Index scan<small>Root → branch → leaf → heap → ~4 reads total</small></div>
      </div></div>`
  },
  partition(){
    return `<div class="flow-node db" style="margin:0 auto 14px;max-width:280px">transactions_part<small>Parent partitioned table (invisible to queries)</small></div>
      <div class="flow-row" style="gap:6px;flex-wrap:wrap">
        ${['2025-01','2025-02','2025-03'].map(m=>`<div class="flow-node" style="font-size:11.5px;min-width:0">transactions_part_${m}<small>skipped ✓</small></div>`).join('')}
        <div class="flow-node good" style="font-size:11.5px;min-width:0">transactions_part_2025-04<small>← query scans here only</small></div>
        <div class="flow-node" style="font-size:11.5px;min-width:0">2025-05 … 12<small>skipped ✓</small></div>
      </div>
      <div style="margin-top:14px;padding:10px 14px;background:var(--green-bg);border:1px solid var(--green-lt);border-radius:var(--radius);font-size:13px;color:var(--green)">
        <strong>WHERE created_at BETWEEN '2025-04-01' AND '2025-04-30'</strong><br>Planner reads partition bounds → prunes 11 partitions → zero reads on 11/12 months
      </div>`
  },
  hikari(){
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Pool (size = 5) — all in use</div>
        ${[1,2,3,4,5].map(i=>`<div class="flow-node good" style="margin-bottom:6px;font-size:12px">Connection ${i} — IN USE</div>`).join('')}
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Requests 6+ — waiting queue</div>
        ${[6,7,8,9,10].map(i=>`<div class="flow-node bad" style="margin-bottom:6px;font-size:12px">Thread ${i} — WAITING… (3 000 ms timeout)</div>`).join('')}
      </div>
    </div>
    <div style="margin-top:12px;padding:10px 14px;background:var(--red-bg);border:1px solid var(--red-lt);border-radius:var(--radius);font-size:12.5px;color:var(--red);font-family:monospace">
      HikariPool-1 — Connection is not available, request timed out after 3000ms
    </div>`
  },
  isolation(){
    return `<table class="compare-table">
      <thead><tr><th>Level</th><th>Dirty read</th><th>Non-repeatable</th><th>Phantom</th><th>Banking note</th></tr></thead>
      <tbody>
        <tr><td><strong>Read Uncommitted</strong></td><td class="bad">Possible</td><td class="bad">Possible</td><td class="bad">Possible</td><td>Never use in banking</td></tr>
        <tr><td><strong>Read Committed</strong> <em>(Postgres default)</em></td><td class="good">Prevented</td><td class="bad">Possible</td><td class="bad">Possible</td><td>OK for single-read operations</td></tr>
        <tr><td><strong>Repeatable Read</strong></td><td class="good">Prevented</td><td class="good">Prevented</td><td class="bad">Possible</td><td>Multi-step financial reads</td></tr>
        <tr><td><strong>Serializable</strong></td><td class="good">Prevented</td><td class="good">Prevented</td><td class="good">Prevented</td><td>Max safety — use for critical txns</td></tr>
      </tbody>
    </table>`
  },
  jvm(){
    return `<div class="mem-grid">
      <div class="mem-box" style="flex:2">
        <div class="mem-box-title" style="background:var(--blue-bg);color:var(--blue)">Heap — GC managed</div>
        <div class="mem-box-body">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <div class="flow-node db" style="flex:1;min-width:0">Eden<small>New objects born here</small></div>
            <div class="flow-node" style="flex:1;min-width:0">S0 / S1<small>Survive minor GC</small></div>
            <div class="flow-node warn" style="flex:2;min-width:0">Old Gen<small>Long-lived objects. Full GC here = slow</small></div>
          </div>
        </div>
      </div>
      <div class="mem-box">
        <div class="mem-box-title">Off-heap (not GC managed)</div>
        <div class="mem-box-body">
          <div class="mem-row">Metaspace — class definitions</div>
          <div class="mem-row">Thread stacks — ~1 MB × N threads</div>
          <div class="mem-row">Direct buffers — Netty / NIO</div>
        </div>
      </div>
    </div>
    <div style="margin-top:10px;padding:9px 14px;background:var(--amber-bg);border:1px solid var(--amber-lt);border-radius:var(--radius);font-size:13px;color:var(--amber)">
      Object path: <code style="background:rgba(0,0,0,.08);border:none;color:inherit">new Object()</code> → Eden → [minor GC survives] → S0/S1 → [age ≥ threshold] → Old Gen → [Old Gen full] → Full GC pause → API latency spike
    </div>`
  },
  memleak(){
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Normal — heap stabilises after GC</div>
        <div style="height:90px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);display:flex;align-items:flex-end;overflow:hidden">
          <div style="height:40%;width:100%;background:var(--green-bg);border-top:2px solid var(--green);display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--green);font-weight:600">Heap usage — flat line ✓</div>
        </div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Leaking — heap grows → OOMError</div>
        <div style="height:90px;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);position:relative;overflow:hidden">
          <div style="position:absolute;bottom:0;left:0;right:0;height:100%;background:linear-gradient(135deg, var(--amber-bg) 0%, var(--red-bg) 100%);border-top:2px solid var(--red);clip-path:polygon(0 100%,100% 100%,100% 5%,0 60%)"></div>
          <div style="position:absolute;bottom:6px;right:8px;font-size:11.5px;color:var(--red);font-weight:700">→ OOMError</div>
        </div>
      </div>
    </div>`
  },
  'spring-lifecycle'(){
    return `<div class="flow">
      <div class="flow-row"><div class="flow-node">@SpringBootApplication starts</div></div>
      <div class="flow-down">↓</div>
      <div class="flow-row">
        <div class="flow-node db">Component scan<small>@Service @Repository @Controller</small></div>
        <div class="flow-arrow">+</div>
        <div class="flow-node db">@Configuration</div>
        <div class="flow-arrow">+</div>
        <div class="flow-node db">AutoConfiguration<small>@Conditional checks</small></div>
      </div>
      <div class="flow-down">↓ for each bean definition</div>
      <div class="flow-row">
        <div class="flow-node">1. Instantiate<small>constructor</small></div>
        <div class="flow-arrow">→</div>
        <div class="flow-node">2. Inject<small>@Autowired</small></div>
        <div class="flow-arrow">→</div>
        <div class="flow-node">3. @PostConstruct</div>
        <div class="flow-arrow">→</div>
        <div class="flow-node good">4. Ready</div>
      </div>
      <div class="flow-down">↓ on shutdown</div>
      <div class="flow-row"><div class="flow-node">@PreDestroy → garbage collected</div></div>
    </div>`
  },
  aop(){
    return `<div class="flow">
      <div class="flow-row"><div class="flow-node">External caller — calls paymentService.processPayment()</div></div>
      <div class="flow-down">↓</div>
      <div class="flow-row"><div class="flow-node db">CGLIB Proxy wraps the real bean<small>Intercepts the call → starts transaction</small></div></div>
      <div class="flow-down">↓ delegates to real object</div>
      <div class="flow-row"><div class="flow-node warn">Real PaymentService.processPayment()<small>"this" = the real bean, NOT the proxy</small></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;width:100%">
        <div>
          <div style="font-size:11.5px;font-weight:700;color:var(--red);margin-bottom:7px">❌ Self-invocation — broken</div>
          <div class="flow-node bad">this.validateAndNotify()<small>Calls real bean directly → proxy never intercepts → no transaction</small></div>
        </div>
        <div>
          <div style="font-size:11.5px;font-weight:700;color:var(--green);margin-bottom:7px">✓ External call — works</div>
          <div class="flow-node good">auditService.logAudit()<small>Goes through auditService's proxy → transaction applied</small></div>
        </div>
      </div>
    </div>`
  },
  'docker-layers'(){
    const layers = [
      {label:'Base JRE image — eclipse-temurin:21-jre-alpine',freq:'Never changes',cls:'good'},
      {label:'Maven dependencies (~100 MB)',freq:'Rarely — only when pom.xml changes',cls:'good'},
      {label:'spring-boot-loader',freq:'Never changes',cls:'good'},
      {label:'Snapshot dependencies',freq:'Occasionally',cls:''},
      {label:'Your application classes',freq:'Every build',cls:'bad'},
    ]
    return `<div style="display:flex;flex-direction:column;gap:4px;max-width:480px;margin:0 auto">
      ${layers.map(l=>`
        <div class="flow-node ${l.cls}" style="display:flex;justify-content:space-between;min-width:0;text-align:left;padding:8px 14px">
          <span style="font-size:12.5px">${l.label}</span>
          <span style="font-size:11px;opacity:.65;margin-left:12px;white-space:nowrap;font-style:italic">${l.freq}</span>
        </div>`).join('')}
    </div>
    <p style="margin-top:12px;font-size:13px;color:var(--muted);text-align:center">Change source code → only the last tiny layer rebuilds → 30 s build becomes 3 s</p>`
  },
  'k8s-probes'(){
    return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px">
      ${[
        {cls:'db',title:'Startup probe',fail:'Restart container',body:'Runs once at startup until first success, then hands off to liveness. Use for slow-starting Backbase services (give 5 min).'},
        {cls:'good',title:'Readiness probe',fail:'Remove from Service endpoints — NO restart',body:'Runs continuously. If DB is down, pod goes NotReady (no traffic), but K8s does not restart it.'},
        {cls:'warn',title:'Liveness probe',fail:'Restart container',body:'Runs continuously. Only check that the JVM is alive — not DB connectivity (see danger note below).'},
      ].map(p=>`
        <div class="flow-node ${p.cls}" style="flex-direction:column;align-items:flex-start;padding:12px 14px;text-align:left">
          <div style="font-weight:800;margin-bottom:6px">${p.title}</div>
          <div style="font-size:12px;opacity:.85;margin-bottom:8px;line-height:1.55">${p.body}</div>
          <div style="font-size:11px;font-weight:700">Failure → ${p.fail}</div>
        </div>`).join('')}
    </div>
    <div style="padding:10px 14px;background:var(--red-bg);border:1px solid var(--red-lt);border-radius:var(--radius);font-size:13px;color:var(--red)">
      <strong>⚠ Common mistake:</strong> liveness checks DB connectivity. DB goes down → liveness fails → K8s restarts all pods → none can connect → all restart again → cascading failure.
    </div>`
  },
  'tcp-tls'(){
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">TCP 3-way handshake — adds 1 RTT</div>
        ${['Client → SYN','Server → SYN-ACK','Client → ACK  (connected)'].map(s=>`<div class="flow-node" style="margin-bottom:5px;font-size:12.5px">${s}</div>`).join('')}
        <div style="font-size:12px;color:var(--hint);margin-top:7px">50 ms datacenter RTT = 50 ms before any data flows</div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">TLS 1.3 on top — 1 more RTT</div>
        ${['Client → ClientHello + key share','Server → ServerHello + Cert + Finished','Encrypted data flows'].map(s=>`<div class="flow-node" style="margin-bottom:5px;font-size:12.5px">${s}</div>`).join('')}
        <div style="font-size:12px;color:var(--hint);margin-top:7px">TLS 1.2 = 2 extra RTTs. Connection pool avoids ALL handshake cost on reuse.</div>
      </div>
    </div>`
  },
  'http-evolution'(){
    return `<div style="display:flex;flex-direction:column;gap:14px">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:7px">HTTP/1.1 — sequential, 6 parallel connections max</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          <div class="flow-node bad" style="flex:1;min-width:0;font-size:12px">Conn 1: [Req A ——— Res A]</div>
          <div class="flow-node" style="flex:1;min-width:0;font-size:12px">Conn 2: [Req B ——————— Res B]</div>
          <div class="flow-node" style="flex:1;min-width:0;font-size:12px">Conn 3: [Req C — Res C]</div>
        </div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:7px">HTTP/2 — multiplexed streams on 1 TCP connection</div>
        <div style="display:flex;flex-direction:column;gap:3px">
          ${['Stream 1: [Req A] ————————————— [Res A]','Stream 2:   [Req B] ———————————————————— [Res B]','Stream 3:       [Req C] — [Res C]'].map(s=>`<div class="flow-node good" style="text-align:left;font-size:12.5px;min-width:0">${s}</div>`).join('')}
        </div>
        <div style="font-size:12px;color:var(--amber);margin-top:5px;font-weight:600">Still: a lost TCP packet blocks ALL streams (TCP head-of-line blocking)</div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:7px">HTTP/3 — QUIC over UDP, per-stream loss recovery</div>
        <div style="padding:10px 14px;background:var(--green-bg);border:1px solid var(--green-lt);border-radius:var(--radius);font-size:13px;color:var(--green)">Lost packet on Stream 1 → only Stream 1 pauses. Streams 2 and 3 continue unaffected.</div>
      </div>
    </div>`
  },
  osi(){
    const layers = [
      {num:7,name:'Application',color:'#1558a2',protocols:'HTTP, HTTPS, DNS, SMTP, FTP',tools:'curl, wget, browser devtools, nslookup/dig',banking:'API calls, TLS-secured REST endpoints'},
      {num:6,name:'Presentation',color:'#2a6614',protocols:'TLS/SSL, encoding (UTF-8, JSON)',tools:'openssl s_client, Wireshark (TLS decode)',banking:'Encryption of JSON payloads, certificate validation'},
      {num:5,name:'Session',color:'#2a6614',protocols:'TCP sessions, WebSocket',tools:'ss, netstat (connection state)',banking:'Persistent banking API connections, session management'},
      {num:4,name:'Transport',color:'#7a4806',protocols:'TCP, UDP',tools:'netstat, ss, nc (netcat), tcpdump',banking:'HikariCP pool (TCP to DB), timeouts, retransmission'},
      {num:3,name:'Network',color:'#7a4806',protocols:'IP, ICMP, routing',tools:'ping, tracert/traceroute, ip route',banking:'Routing between datacentres, IP whitelisting for payment gateways'},
      {num:2,name:'Data Link',color:'#952020',protocols:'Ethernet, ARP, MAC addresses',tools:'arp -a, ip link',banking:'Switch-level isolation, VLAN segmentation'},
      {num:1,name:'Physical',color:'#952020',protocols:'Cables, Wi-Fi, signals',tools:'ethtool (Linux)',banking:'Rarely relevant — handled by infrastructure team'},
    ]
    return `<table class="osi-table">
      <thead><tr><th>Layer</th><th>Protocol / What travels here</th><th>Debug tools</th><th>Banking relevance</th></tr></thead>
      <tbody>${layers.map(l=>`
        <tr>
          <td><span class="osi-num" style="background:${l.color}">${l.num}</span> &nbsp;<strong>${l.name}</strong></td>
          <td style="font-size:12.5px">${l.protocols}</td>
          <td style="font-size:12.5px;font-family:monospace">${l.tools}</td>
          <td style="font-size:12.5px;color:var(--muted)">${l.banking}</td>
        </tr>`).join('')}
      </tbody>
    </table>`
  },
  'k8s-arch'(){
    return `<div style="display:flex;flex-direction:column;gap:12px">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Control Plane — the brain (you never run workloads here)</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
          ${[
            {t:'API Server',b:'Single entry point for all cluster changes. Every kubectl command hits here.'},
            {t:'etcd',b:'Distributed key-value store. Holds all cluster state. The source of truth.'},
            {t:'Scheduler',b:'Decides which node runs each new pod based on resource availability.'},
            {t:'Controller Manager',b:'Runs reconciliation loops — e.g. keeps 3 replicas running, restarts failed pods.'},
          ].map(c=>`<div class="flow-node db" style="flex-direction:column;align-items:flex-start;padding:10px 12px;text-align:left"><div style="font-weight:700;margin-bottom:5px;font-size:12.5px">${c.t}</div><div style="font-size:11.5px;opacity:.85;line-height:1.5">${c.b}</div></div>`).join('')}
        </div>
      </div>
      <div style="text-align:center;font-size:13px;color:var(--muted)">↓ kubelet on each worker node watches API Server for pod assignments</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        ${['Worker Node 1','Worker Node 2'].map((n,i)=>`
          <div style="border:1px solid var(--border);border-radius:var(--radius);padding:10px 12px;background:var(--bg2)">
            <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">${n}</div>
            <div class="flow-node good" style="margin-bottom:6px;font-size:12px">Pod: banking-app-${i+1}<small>container running your Docker image</small></div>
            <div class="flow-node" style="font-size:12px">kubelet + kube-proxy<small>node agent + in-cluster network rules</small></div>
          </div>`).join('')}
      </div>
      <div style="padding:10px 14px;background:var(--teal-bg);border:1px solid var(--teal-lt);border-radius:var(--radius);font-size:13px;color:var(--teal)">
        <strong>Key insight:</strong> You describe <em>desired state</em> in YAML and apply it to the API Server. The control plane continuously reconciles the real cluster to match what you declared — automatically restarting pods, rescheduling after node failure, and scaling to meet your spec.
      </div>
    </div>`
  },
  cap(){
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div class="flow-node db" style="flex-direction:column;align-items:flex-start;padding:16px;text-align:left">
        <div style="font-weight:800;font-size:14px;margin-bottom:8px">CP — Consistency + Partition Tolerance</div>
        <div style="font-size:13px;line-height:1.65;margin-bottom:10px">When a network split occurs: <strong>refuse the request</strong> rather than return potentially stale data.<br><br>Banking example: account balance query returns an error rather than a possibly wrong number.</div>
        <div style="font-size:12px;font-weight:700">Use for: account balances, transfers, transaction records</div>
      </div>
      <div class="flow-node good" style="flex-direction:column;align-items:flex-start;padding:16px;text-align:left">
        <div style="font-weight:800;font-size:14px;margin-bottom:8px">AP — Availability + Partition Tolerance</div>
        <div style="font-size:13px;line-height:1.65;margin-bottom:10px">When a network split occurs: <strong>return possibly stale data</strong> rather than fail the request.<br><br>Banking example: product catalogue serves cached data during a DB outage.</div>
        <div style="font-size:12px;font-weight:700">Use for: product listings, exchange rates, branch info</div>
      </div>
    </div>
    <div style="margin-top:10px;padding:10px 14px;background:var(--teal-bg);border:1px solid var(--teal-lt);border-radius:var(--radius);font-size:13px;color:var(--teal)">
      Networks always partition eventually — so CA (no partition tolerance) is not achievable in practice. The real design decision is: <strong>CP vs AP when partitions occur</strong>.
    </div>`
  }
}

// ── Sidebar ──
function buildSidebar(){
  const nav = document.getElementById('sidebar-nav')
  let html = ''
  PLAN_ACTIVE.modules.forEach(mod=>{
    html += `<div class="sb-group">
      <div class="sb-group-label" style="color:${mod.color}">${mod.title}</div>`
    mod.weeks.forEach(w=>{
      html += `<a class="sb-item${w.optional?' sb-optional':''}" href="#${w.id}" onclick="weekTab('${w.id}',0)">
        <span class="sb-dot" style="background:${mod.color}${w.optional?';opacity:.55':''}"></span>${w.num} · ${w.title}${w.optional?' <span style="font-size:9px;opacity:.7">(opt)</span>':''} ${enBadge(w)}
      </a>`
    })
    html += '</div>'
  })
  html += `<div class="sb-group"><a class="sb-item" href="#interview"><span class="sb-dot" style="background:var(--sb-muted)"></span>${t('interview_prep')}</a></div>`
  nav.innerHTML = html
  const ovl = document.getElementById('sb-overview-label')
  if (ovl) ovl.textContent = t('overview')
  const old = document.querySelector('.theme-switcher')
  if (old) old.remove()
  const sw = document.createElement('div')
  sw.className = 'theme-switcher'
  const lang = i18nGetLang()
  sw.innerHTML = `
    <div class="theme-label">${t('language')}</div>
    <div class="lang-btns">
      <div class="lang-btn${lang==='en'?' active':''}" onclick="setLang('en')">EN</div>
      <div class="lang-btn${lang==='vi'?' active':''}" onclick="setLang('vi')">VI</div>
    </div>
    <div class="theme-label" style="margin-top:.6rem">${t('theme')}</div>
    <div class="theme-btns">
      <div class="theme-btn slate active" onclick="setTheme('slate',this)">Slate</div>
      <div class="theme-btn pink" onclick="setTheme('pink',this)" id="theme-btn-pink">✿ Pink</div>
      <div class="theme-btn dark" onclick="setTheme('dark',this)">Dark</div>
    </div>`
  document.querySelector('.sidebar').appendChild(sw)
  const sub = document.getElementById('sb-logo-sub')
  if (sub) sub.textContent = weeksLabel(PLAN_ACTIVE.modules.reduce((n,m)=>n+m.weeks.length,0)) + ' · Java / Spring Boot'
}

// ── Main content ──
// Week = compact header + 3 tabs: ① Understand (story, intuition, viz, terms, why) · ② Lab · ③ Review.
const WEEK_TABS = ['tab_understand', 'tab_lab', 'tab_review']
function tabsHTML(wid, active){
  return `<div class="wk-tabs" role="tablist" id="${wid}-tabs" aria-label="${esc(t('tabs_label'))}">${WEEK_TABS.map((k, i) =>
    `<button type="button" class="wk-tab${i === active ? ' active' : ''}" role="tab" id="${wid}-tab-${i}" aria-controls="${wid}-panel-${i}" aria-selected="${i === active}" tabindex="${i === active ? 0 : -1}" onclick="weekTab('${wid}',${i})" onkeydown="weekTabKey(event,'${wid}',${i})">${t(k)}</button>`).join('')}</div>`
}
function panelHTML(wid, i, active, inner){
  return `<div class="wk-panel" role="tabpanel" id="${wid}-panel-${i}" aria-labelledby="${wid}-tab-${i}"${i === active ? '' : ' hidden'}>${inner}</div>`
}
function weekTimeLabel(week){
  if (week.hours) return t('time_chip', { n: week.hours })
  const i = (week.tagClasses || []).indexOf('tag-time')
  return i >= 0 ? (week.tagLabels || [])[i] || '' : ''
}
function weekHeaderHTML(week, mod){
  const time = weekTimeLabel(week)
  const objs = week.objectives || []
  return `<div class="week-header">
    <div class="week-accent" style="background:${mod.color}"></div>
    <div class="week-meta">
      <div class="week-num">${week.num} · ${mod.title}</div>
      <div class="week-title">${esc(week.title)} ${enBadge(week)}</div>
      <div class="week-subtitle">${esc(week.subtitle)}</div>
      <div class="week-chips">${time ? `<span class="tag tag-time">${esc(time)}</span>` : ''}${week.optional ? `<span class="optional-badge" title="${esc(t('optional_badge'))}">${t('optional')}</span>` : ''}
        ${objs.length ? `<details class="wk-goals"><summary>🎯 ${t('goals')} (${objs.length})</summary>
          <ul>${objs.map(o=>`<li>${o}</li>`).join('')}</ul>
          <div class="week-tags">${(week.tagClasses||[]).map((c,i)=>tag(c,(week.tagLabels||[])[i])).join('')}</div></details>` : ''}
      </div>
    </div>
  </div>`
}
function understandHTML(week){
  return storyHTML(week.story) + intuitionHTML(week.intuition) + vizSlotsHTML(week.viz) +
    (week.diagram ? diagramHTML(week.diagram) : '') +
    '<div class="wk-legacy-anchor"></div>' +
    termsHTML(week.terms, week.id) + foundationsHTML(week.ddiaFoundations)
}
function labTabHTML(week, mod){
  let html = ''
  const hasWeekSetup = !!week.setup
  if (week.setup && week.setup.label) html += legacySetupHTML(week.setup, true)
  else if (week.setup) html += setupBlock(week.setup, true)
  if (week.setup2 && week.setup2.label) html += legacySetupHTML(week.setup2, false)
  html += `<h3 class="labs-h">${t('lab_exercises')}</h3><div class="lab-acc">`
  week.labs.forEach((lab, li) => { html += labHTML(lab, mod.color, week.id, li, { last: li === week.labs.length - 1, setupOpen: li === 0 && !hasWeekSetup }) })
  return html + '</div>'
}
function reviewHTML(week){
  let html = qaHTML(week.qa, week.id) + checklistHTML(week.id, week.checklist) + refsHTML(week.refs)
  if (week.ddia) html += `<details class="wk-deeper"><summary>📖 ${t('go_deeper')} — DDIA ${esc(week.ddia.chapter)}</summary><p>${week.ddia.note}</p></details>`
  return html
}
function weekHTML(week, mod){
  const wid = week.id
  const active = clampIdx(uiGet('tab', wid, 0), 3)
  return `<div class="section-wrapper wk" id="${wid}">` + weekHeaderHTML(week, mod) + tabsHTML(wid, active) +
    panelHTML(wid, 0, active, understandHTML(week)) +
    panelHTML(wid, 1, active, labTabHTML(week, mod)) +
    panelHTML(wid, 2, active, reviewHTML(week)) + '</div>'
}

function buildContent(){
  const main = document.getElementById('main-content')
  let html = ''
  PLAN_ACTIVE.modules.forEach(mod=>{
    mod.weeks.forEach(week=>{ html += weekHTML(week, mod) })
  })
  html += interviewHTML()
  main.innerHTML = html
  mountVizSlots()
  cardsRender()

  // Legacy interactive visualisations (interactive_visuals.js), all mounted inside tab ① Understand
  const vizMap = {
    'db-w1': 'btree',
    'db-w4': 'deadlock',
    'db-w3': 'n1',
    'java-w5': 'gc',
    'spring-w8': 'proxy',
    'net-w14': 'tcp',
    'infra-w11': 'oomkill',
  }
  // Weeks with multiple viz — mount directly
  const multiViz = {
    'infra-w11': ['hpa'],
    'infra-w12': ['deploy', 'expandcontract'],
    'infra-w13': ['gitops'],
  }
  const guide = el => { if (typeof vzGuide === 'function') vzGuide(el) }
  Object.entries(vizMap).forEach(([weekId, type]) => {
    const wrap = document.querySelector('#'+weekId+' .diagram-wrap')
    if (wrap && VIZ[type]) {
      const el = document.createElement('div')
      el.className = 'viz-container'
      wrap.appendChild(el)
      VIZ[type](el)
      guide(el)
    }
  })
  // Additional viz: inserted at the legacy anchor (end of the viz area in tab ①)
  Object.entries(multiViz).forEach(([weekId, types]) => {
    const week = document.getElementById(weekId)
    if (!week) return
    const anchor = week.querySelector('.wk-legacy-anchor')
    types.forEach(type => {
      if (!VIZ[type]) return
      const el = document.createElement('div')
      el.className = 'viz-container'
      if (anchor) anchor.parentNode.insertBefore(el, anchor)
      else week.appendChild(el)
      VIZ[type](el)
      guide(el)
    })
  })
}

// ── Week interactions (tabs, lab accordion, stepper, term chips, flip cards) ──
function stickyOffset(wid){
  const bar = document.getElementById(wid + '-tabs')
  return (bar && bar.getBoundingClientRect ? bar.getBoundingClientRect().height : 0) + 8
}
// Scroll so el sits just under the sticky tab bar when it is off-screen above (or far below).
function bringIntoView(el, wid){
  if (!el || !el.getBoundingClientRect || typeof window === 'undefined' || typeof window.scrollTo !== 'function') return
  const top = el.getBoundingClientRect().top, off = stickyOffset(wid)
  if (top < off || top > (window.innerHeight || 800) - 120) window.scrollTo({ top: (window.scrollY || 0) + top - off, behavior: 'auto' })
}
function weekTab(wid, i, focus){
  UI_STATE.tab[wid] = i
  for (let k = 0; k < WEEK_TABS.length; k++) {
    const tb = document.getElementById(`${wid}-tab-${k}`), p = document.getElementById(`${wid}-panel-${k}`)
    if (tb) { tb.classList.toggle('active', k === i); tb.setAttribute('aria-selected', String(k === i)); tb.setAttribute('tabindex', k === i ? '0' : '-1') }
    if (p) { if (k === i) p.removeAttribute('hidden'); else p.setAttribute('hidden', '') }
  }
  const tb = document.getElementById(`${wid}-tab-${i}`)
  if (focus && tb && tb.focus) tb.focus()
  const sec = document.getElementById(wid)
  if (sec && sec.getBoundingClientRect && sec.getBoundingClientRect().top < 0) bringIntoView(document.getElementById(`${wid}-panel-${i}`), wid)
}
function weekTabKey(ev, wid, i){
  const j = nextTabIdx(ev.key, i, WEEK_TABS.length)
  if (j < 0) return
  if (ev.preventDefault) ev.preventDefault()
  weekTab(wid, j, true)
}
function labToggle(wid, li){
  const open = uiGet('lab', wid, 0)
  const next = open === li ? -1 : li
  UI_STATE.lab[wid] = next
  for (let k = 0; ; k++) {
    const lab = document.getElementById(`${wid}-lab-${k}`)
    if (!lab || k > 50) break
    const isOpen = k === next
    lab.classList.toggle('open', isOpen)
    const head = lab.querySelector('.lab-header'), body = lab.querySelector('.lab-body')
    if (head) head.setAttribute('aria-expanded', String(isOpen))
    if (body) { if (isOpen) body.removeAttribute('hidden'); else body.setAttribute('hidden', '') }
  }
  if (next >= 0) bringIntoView(document.getElementById(`${wid}-lab-${next}`), wid)
}
function syncStepper(wid, li){
  const key = wid + ':' + li
  const lab = document.getElementById(`${wid}-lab-${li}`)
  if (!lab) return
  const steps = lab.querySelectorAll('.step'), n = steps.length
  const cur = clampIdx(uiGet('step', key, 0), n), all = !!UI_STATE.all[key], done = !!UI_STATE.done[key]
  steps.forEach((s, k) => s.classList.toggle('cur', k === cur))
  lab.querySelectorAll('.step-dot').forEach((d, k) => {
    d.classList.toggle('cur', k === cur); d.classList.toggle('seen', k < cur || (done && k <= cur))
    if (k === cur) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current')
  })
  const st = lab.querySelector('.stepper'); if (st) st.classList.toggle('all', all)
  const cnt = lab.querySelector('.step-count'); if (cnt) cnt.textContent = t('step_of', { i: cur + 1, n })
  const back = lab.querySelector('.step-back'); if (back) back.disabled = cur === 0
  const nx = lab.querySelector('.step-nav .step-next'); if (nx) nx.textContent = t(cur === n - 1 ? 'step_finish' : 'step_next')
  const ab = lab.querySelector('.step-all'); if (ab) { ab.textContent = t(all ? 'show_one_step' : 'show_all_steps'); ab.setAttribute('aria-pressed', String(all)) }
  const dn = lab.querySelector('.lab-done'); if (dn) { if (done) dn.removeAttribute('hidden'); else dn.setAttribute('hidden', '') }
}
function stepGo(wid, li, d){
  const key = wid + ':' + li
  const lab = document.getElementById(`${wid}-lab-${li}`)
  const n = lab ? lab.querySelectorAll('.step').length : 0
  const cur = clampIdx(uiGet('step', key, 0), n)
  if (d > 0 && cur >= n - 1) UI_STATE.done[key] = true
  else { UI_STATE.step[key] = clampIdx(cur + d, n); if (d < 0) UI_STATE.done[key] = false }
  syncStepper(wid, li)
  const target = lab && (UI_STATE.done[key] && d > 0 ? lab.querySelector('.lab-done') : lab.querySelector('.stepper-top'))
  bringIntoView(target, wid)
}
function stepTo(wid, li, k){ UI_STATE.step[wid + ':' + li] = k; syncStepper(wid, li) }
function stepAll(wid, li){ const key = wid + ':' + li; UI_STATE.all[key] = !UI_STATE.all[key]; syncStepper(wid, li) }
function termChip(wid, i){
  const next = uiGet('term', wid, -1) === i ? -1 : i
  UI_STATE.term[wid] = next
  const box = document.getElementById(wid + '-terms')
  if (!box) return
  box.querySelectorAll('.term-chip').forEach((c, k) => { c.classList.toggle('open', k === next); c.setAttribute('aria-expanded', String(k === next)) })
  box.querySelectorAll('.term-def').forEach((d, k) => { if (k === next) d.removeAttribute('hidden'); else d.setAttribute('hidden', '') })
}
function breaksToggle(btn){
  const body = btn.nextElementSibling
  const open = btn.getAttribute('aria-expanded') !== 'true'
  btn.setAttribute('aria-expanded', String(open))
  if (body) { if (open) body.removeAttribute('hidden'); else body.setAttribute('hidden', '') }
}
function syncQa(wid){
  const box = document.getElementById(wid + '-qa')
  if (!box) return
  const cards = box.querySelectorAll('.qa-card'), n = cards.length
  const cur = clampIdx(uiGet('qa', wid, 0), n), shown = !!UI_STATE.qaShown[wid]
  cards.forEach((c, k) => {
    if (k === cur) c.removeAttribute('hidden'); else c.setAttribute('hidden', '')
    const a = c.querySelector('.qa-a'), b = c.querySelector('.qa-show')
    const vis = k === cur && shown
    if (a) { if (vis) a.removeAttribute('hidden'); else a.setAttribute('hidden', '') }
    if (b) { if (vis) b.setAttribute('hidden', ''); else b.removeAttribute('hidden') }
  })
  const cnt = box.querySelector('.qa-count'); if (cnt) cnt.textContent = t('qa_count', { i: cur + 1, n })
  const p = box.querySelector('.qa-prev'); if (p) p.disabled = cur === 0
  const nx = box.querySelector('.qa-next'); if (nx) nx.disabled = cur >= n - 1
}
function qaShow(wid){ UI_STATE.qaShown[wid] = true; syncQa(wid) }
function qaGo(wid, d){
  const box = document.getElementById(wid + '-qa')
  const n = box ? box.querySelectorAll('.qa-card').length : 0
  UI_STATE.qa[wid] = clampIdx(uiGet('qa', wid, 0) + d, n); UI_STATE.qaShown[wid] = false
  syncQa(wid)
}
// Deep links (#week-id) and sidebar clicks always land on tab ①.
function onWeekHash(){
  const id = (typeof location !== 'undefined' && location.hash || '').slice(1)
  if (id && document.getElementById(id + '-tab-0')) weekTab(id, 0)
}

// ── Overview ──
function buildOverview(){
  const el = document.getElementById('overview-content')
  const total = PLAN_ACTIVE.modules.reduce((n,m)=>n+m.weeks.length,0)
  const cards = PLAN_ACTIVE.modules.map(m=>`
    <div class="module-card">
      <div class="module-card-top">
        <div class="module-icon" style="background:${m.color}18;color:${m.color}">${m.icon}</div>
        <h4>${m.title} · ${weeksLabel(m.weeks.length)}</h4>
      </div>
      <p>${esc(m.desc)}</p>
      <div class="module-weeks">${m.weeks.map(w=>w.num+': '+w.title).join(' &middot; ')}</div>
    </div>`).join('')
  const qrefs = PLAN_ACTIVE.quality_refs.map(r=>`
    <div class="q-ref"><div class="q-dot"></div>
      <span><strong>${esc(r.name)}</strong> — ${esc(r.note)}</span>
    </div>`).join('')
  el.innerHTML = `
    <h1>${esc(PLAN_ACTIVE.meta.title)}</h1>
    <div class="week-tags" style="margin-bottom:1.5rem">
      <span class="tag tag-db">${weeksLabel(total)}</span>
      <span class="tag tag-java">Java / Spring Boot</span>
      <span class="tag tag-infra">Backbase · Banking</span>
    </div>
    <p>${esc(PLAN_ACTIVE.meta.context)}</p>
    <h3>${t('modules')}</h3><div class="module-grid">${cards}</div>
    <h3>${t('validated_against')}</h3>
    <p style="font-size:14px;color:var(--muted)">${t('validated_note')}</p>
    <div class="quality-bar">${qrefs}</div>`
}

// ── Interactions ──
function toggleReveal(btn, id) {
  const body = document.getElementById(id)
  const open = body.classList.toggle('open')
  if (open) btn.innerHTML = '<span class="rev-icon">🙈</span> ' + t('hide_solution')
  else btn.innerHTML = '<span class="rev-icon">👁</span> ' + t('show_code')
}

function toggleHint(btn){
  const body = btn.nextElementSibling
  const open = body.classList.toggle('open')
  btn.classList.toggle('open', open)
  btn.querySelector('.arr').textContent = open ? '▼' : '▶'
}
function toggleSolution(btn){
  const body = btn.nextElementSibling
  const open = body.classList.toggle('open')
  btn.classList.toggle('open', open)
}
function switchTab(id, idx){
  document.querySelectorAll(`#${id}-tabs .os-tab`).forEach((t,i)=>t.classList.toggle('active',i===idx))
  document.querySelectorAll(`[id^="${id}-panel-"]`).forEach((p,i)=>p.classList.toggle('active',i===idx))
}
function copyCode(btn){
  const code = btn.closest('.code-wrap').querySelector('code')
  navigator.clipboard.writeText(code.textContent).then(()=>{
    btn.textContent='copied!'; setTimeout(()=>btn.textContent='copy',1800)
  })
}

// ── Persist checkboxes ──
const saved = JSON.parse(localStorage.getItem('pe-v3')||'{}')
function initChecks(){
  document.querySelectorAll('.checklist input').forEach(cb=>{
    if(saved[cb.id]) cb.checked=true
    cb.addEventListener('change',()=>{ saved[cb.id]=cb.checked; localStorage.setItem('pe-v3',JSON.stringify(saved)); updateProgress() })
  })
  updateProgress()
}
function updateProgress(){
  const total=document.querySelectorAll('.checklist input').length
  const done=document.querySelectorAll('.checklist input:checked').length
  const el=document.getElementById('sb-progress')
  if(el) el.textContent=t('progress',{done,total,pct:total?Math.round(done/total*100):0})
}

// ── Scroll spy ──
let scrollSpyOn = false
// Highlight the sidebar item of the last section whose top has passed the upper part of the viewport.
function scrollSpyUpdate(){
  const secs = document.querySelectorAll('.section-wrapper[id]')
  let cur = null
  secs.forEach(s => { if (s.getBoundingClientRect && s.getBoundingClientRect().top <= 140) cur = s.id })
  if (!cur && secs.length) cur = secs[0].id
  document.querySelectorAll('.sb-item[href^="#"]').forEach(n => n.classList.toggle('active', n.getAttribute('href') === '#' + cur))
}
function initScrollSpy(){
  if (!scrollSpyOn && typeof window !== 'undefined' && window.addEventListener) {
    scrollSpyOn = true
    let raf = 0
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; scrollSpyUpdate() }) }, { passive: true })
  }
  scrollSpyUpdate()
}

function bloomParticles(btn) {
  const rect = btn.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const flowers = ['🌸']
  const count = 16
  const dur = 850

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div')
    el.textContent = flowers[i % flowers.length]
    const size = 11 + Math.random() * 12
    const angle = (i / count) * 2 * Math.PI + (Math.random() - .5) * .8
    const dist  = 40 + Math.random() * 60
    const tx = Math.cos(angle) * dist
    const ty = Math.sin(angle) * dist - 15
    const rot = (Math.random() - .5) * 360
    const delay = Math.random() * 150

    Object.assign(el.style, {
      position: 'fixed',
      left: cx + 'px',
      top:  cy + 'px',
      fontSize: size + 'px',
      lineHeight: '1',
      pointerEvents: 'none',
      zIndex: '9999',
      userSelect: 'none',
      transform: 'translate(-50%,-50%) scale(0) rotate(0deg)',
      opacity: '1',
      transition: 'none',
      willChange: 'transform,opacity',
    })
    document.body.appendChild(el)

    // Force reflow then animate
    el.getBoundingClientRect()
    setTimeout(() => {
      el.style.transition = `transform ${dur}ms cubic-bezier(.2,.8,.3,1) ${delay}ms, opacity ${dur*0.6}ms ease ${delay + dur*0.35}ms`
      el.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(1) rotate(${rot}deg)`
      el.style.opacity = '0'
    }, 10)

    setTimeout(() => el.remove(), dur + delay + 50)
  }
}

function setTheme(name, btn) {
  document.documentElement.setAttribute('data-theme', name === 'slate' ? '' : name)
  if (name === 'slate') document.documentElement.removeAttribute('data-theme')
  localStorage.setItem('pe-theme', name)
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'))
  if (btn) {
    btn.classList.add('active')
    if (name === 'pink') bloomParticles(btn)
  } else {
    const b = document.querySelector('.theme-btn.' + name)
    if (b) b.classList.add('active')
  }
}

// ── Interview Prep ───────────────────────────────────────────
const CARDS_KEY = 'pe-cards'
let cardsSession = null
function cardsState(){ try { return JSON.parse(localStorage.getItem(CARDS_KEY)||'{}') } catch(e){ return {} } }

function interviewHTML(){
  const iv = PLAN_ACTIVE.interview
  const cards = collectCards(PLAN_ACTIVE)
  let html = `<div class="section-wrapper" id="interview">
    <div class="week-header"><div class="week-accent" style="background:var(--accent)"></div>
    <div class="week-meta"><div class="week-title">${t('interview_prep')}</div><div class="week-subtitle">${t('ip_intro')}</div></div></div>`
  html += `<h3>${t('ip_cards')}</h3><div id="cards-area"></div>`
  if (iv) {
    html += `<h3>${esc(iv.framework.title)}</h3><p>${iv.framework.intro}</p>
      <div class="terms-grid">${iv.framework.steps.map(s=>`<div class="term-card"><strong>${esc(s.label)}</strong>${s.text}</div>`).join('')}</div>
      <div class="ladder intuition"><p>${iv.framework.example}</p></div>`
    html += `<h3>${esc(iv.story.title)}</h3><p>${iv.story.intro}</p>
      <div class="terms-grid">${iv.story.fields.map(f=>`<div class="term-card"><strong>${esc(f.label)}</strong><em>${f.hint}</em></div>`).join('')}</div>`
    html += `<h3>${t('ip_scenarios')}</h3><div class="qa-list">${iv.scenarios.map(s=>`
      <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${esc(s.title)}</button>
      <div class="hint-body"><p><strong>${s.prompt}</strong></p><ul>${s.hints.map(h=>`<li>${h}</li>`).join('')}</ul></div>`).join('')}</div>`
    html += `<h3>${t('ip_design')}</h3><div class="terms-grid">${iv.designChecklist.map(g=>`
      <div class="term-card"><strong>${esc(g.label)}</strong><ul>${g.items.map(i=>`<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>`
    html += `<h3>${t('ip_redflags')}</h3><ul>${iv.redFlags.map(r=>`<li>${r}</li>`).join('')}</ul>`
  }
  const byWeek = {}
  cards.forEach(c=>{ (byWeek[c.weekId] = byWeek[c.weekId] || {title:c.weekTitle, items:[]}).items.push(c) })
  html += `<h3>${t('ip_bank')}</h3>` + (cards.length
    ? Object.keys(byWeek).map(id=>`<h4>${esc(byWeek[id].title)}</h4><div class="qa-list">${byWeek[id].items.map(c=>`
        <button class="hint-toggle" onclick="toggleHint(this)"><span class="arr">▶</span> ${c.q}</button><div class="hint-body">${c.a}</div>`).join('')}</div>`).join('')
    : `<p>${t('ip_no_qa')}</p>`)
  return html + '</div>'
}

function cardsRender(){
  const area = document.getElementById('cards-area')
  if (!area) return
  const cards = collectCards(PLAN_ACTIVE)
  const due = cardsDue(cards, cardsState(), Date.now())
  if (!cardsSession) {
    area.innerHTML = due.length
      ? `<p>${t('cards_due',{n:due.length})}</p><button class="fc-btn" onclick="cardsStart()">${t('cards_start')}</button>`
      : `<p>${t('cards_none')}</p>`
    return
  }
  const s = cardsSession
  if (s.idx >= s.queue.length) { cardsSession = null; area.innerHTML = `<p>${t('cards_done')}</p>`; return }
  const c = s.queue[s.idx]
  area.innerHTML = `<div class="fc">
    <div class="ladder-label">${t('cards_from',{week:esc(c.weekTitle)})} · ${s.idx+1}/${s.queue.length}</div>
    <div class="fc-q">${c.q}</div>
    ${s.revealed
      ? `<div class="fc-a">${c.a}</div><div class="fc-row">
          <button class="fc-btn good" onclick="cardsGrade('know')">${t('cards_know')}</button>
          <button class="fc-btn" onclick="cardsGrade('unsure')">${t('cards_unsure')}</button>
          <button class="fc-btn bad" onclick="cardsGrade('forgot')">${t('cards_forgot')}</button></div>`
      : `<button class="fc-btn" onclick="cardsReveal()">${t('cards_reveal')}</button>`}
  </div>`
}
function cardsStart(){
  const due = cardsDue(collectCards(PLAN_ACTIVE), cardsState(), Date.now())
  cardsSession = { queue: due, idx: 0, revealed: false }
  cardsRender()
}
function cardsReveal(){ cardsSession.revealed = true; cardsRender() }
function cardsGrade(g){
  const c = cardsSession.queue[cardsSession.idx]
  localStorage.setItem(CARDS_KEY, JSON.stringify(cardGrade(cardsState(), c.id, g, Date.now())))
  cardsSession.idx++; cardsSession.revealed = false
  cardsRender()
}

function rebuildAll(){
  cardsSession = null
  buildOverview(); buildSidebar(); buildContent(); initChecks(); initScrollSpy()
  setTheme(localStorage.getItem('pe-theme') || 'slate', null)
}
function setLang(lang){
  const act = document.querySelector('.sb-item.active')
  const href = act && act.getAttribute && act.getAttribute('href')
  applyLang(lang)
  rebuildAll()
  const target = href && document.getElementById(href.slice(1))
  if (target && target.scrollIntoView) target.scrollIntoView()
}

document.addEventListener('DOMContentLoaded',()=>{
  applyLang(localStorage.getItem('pe-lang') || 'en')
  rebuildAll()
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', onWeekHash)
})
