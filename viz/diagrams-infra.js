// ── Cloud/K8s simulations ──
vzI18n({
  dockc_title: 'Docker layer cache: what gets rebuilt?',
  dockc_try: 'Pick "Layered jar" + "Source code", then step. Repeat with "Fat jar", then inject the bad order.',
  dockc_expect: 'Only layers from the first changed one upwards are rebuilt.',
  dockc_df: 'Dockerfile', dockc_change: 'What changed',
  dockc_df_layered: 'Layered jar', dockc_df_fat: 'Fat jar', dockc_df_bad: '💥 Bad order',
  dockc_ch_code: 'Source code', dockc_ch_pom: 'pom.xml dependency', dockc_ch_base: 'Base image', dockc_ch_none: 'Nothing',
  dockc_pending: '… not built yet', dockc_cached: '✔ CACHED', dockc_changed: '✖ REBUILT (input changed)', dockc_after: '✖ REBUILT (layer below changed)',
  dockc_total: 'Rebuilt so far (illustrative sizes):',
  dockc_start: 'Choose a Dockerfile and a change, then press Step. Docker checks instructions from the bottom of the stack (FROM) upwards.',
  dockc_m_cached: 'Same instruction and same input files: the cached layer is reused.',
  dockc_m_changed: 'The input of this instruction changed, so the cache misses here.',
  dockc_m_after: 'Its own files may be identical, but an earlier layer was rebuilt, so this one must be rebuilt too.',
  dockc_done_none: 'Done: everything came from cache.',
  dockc_done: 'Done: {n} MB rebuilt, which also has to be pushed and pulled.'
}, {
  dockc_title: 'Docker layer cache: layer nào bị build lại?',
  dockc_try: 'Chọn "Jar chia layer" + "Source code" rồi bấm Bước. Lặp lại với "Fat jar", sau đó thử thứ tự sai.',
  dockc_expect: 'Chỉ các layer từ layer thay đổi đầu tiên trở lên bị build lại.',
  dockc_df: 'Dockerfile', dockc_change: 'Thứ đã thay đổi',
  dockc_df_layered: 'Jar chia layer', dockc_df_fat: 'Fat jar', dockc_df_bad: '💥 Thứ tự sai',
  dockc_ch_code: 'Source code', dockc_ch_pom: 'Dependency trong pom.xml', dockc_ch_base: 'Base image', dockc_ch_none: 'Không gì cả',
  dockc_pending: '… chưa build', dockc_cached: '✔ CACHED', dockc_changed: '✖ BUILD LẠI (input đổi)', dockc_after: '✖ BUILD LẠI (layer dưới đã đổi)',
  dockc_total: 'Đã build lại (kích thước minh hoạ):',
  dockc_start: 'Chọn Dockerfile và loại thay đổi rồi bấm Bước. Docker kiểm tra từng instruction từ đáy stack (FROM) lên.',
  dockc_m_cached: 'Instruction và file input không đổi: dùng lại layer trong cache.',
  dockc_m_changed: 'Input của instruction này đã đổi nên cache miss tại đây.',
  dockc_m_after: 'File của nó có thể y hệt, nhưng layer trước đã build lại nên layer này cũng phải build lại.',
  dockc_done_none: 'Xong: mọi thứ đều lấy từ cache.',
  dockc_done: 'Xong: build lại {n} MB, và chừng đó còn phải push và pull.'
})

VIZ['docker-cache'] = function(el){
  // [instruction, size MB, changes that alter its input]
  const base = ['FROM eclipse-temurin:21-jre-alpine', 70, ['base']]
  const user = ['RUN adduser appuser', 0.1, []]
  const deps = ['COPY dependencies/', 100, ['pom']]
  const loader = ['COPY spring-boot-loader/', 0.4, []]
  const snap = ['COPY snapshot-dependencies/', 0.1, []]
  const app = ['COPY application/', 0.2, ['code', 'pom']]
  const files = {
    layered: [base, user, deps, loader, snap, app],
    fat: [base, user, ['COPY myapp.jar', 100, ['code', 'pom']]],
    bad: [base, user, app, deps, loader, snap]
  }
  let df = 'layered', change = 'code', pos = 0
  const group = (kind, keys) => `<div class="vz-controls"><strong>${t('dockc_' + kind)}:</strong>
    ${keys.map(k => `<button class="viz-btn" data-${kind}="${k}">${t('dockc_' + (kind === 'df' ? 'df_' : 'ch_') + k)}</button>`).join('')}</div>`
  el.innerHTML = vzShell(t('dockc_title'),
    group('df', ['layered', 'fat', 'bad']) + group('change', ['code', 'pom', 'base', 'none']) +
    vzControls({ step: true }) +
    '<div data-vz="stack" style="display:flex;flex-direction:column-reverse;gap:4px;margin:10px 0"></div><div data-vz="total"></div>',
    t('dockc_try'), t('dockc_expect'))

  // 'cached' | 'changed' | 'after' for every instruction
  function results(){
    let miss = false
    return files[df].map(l => {
      if (miss) return 'after'
      if (l[2].includes(change) || (change === 'base' && l === base)) { miss = true; return 'changed' }
      return 'cached'
    })
  }
  function draw(){
    const res = results(), layers = files[df]
    let total = 0
    el.querySelector('[data-vz="stack"]').innerHTML = layers.map((l, i) => {
      const state = i < pos ? res[i] : 'pending'
      const color = state === 'pending' ? 'var(--border)' : state === 'cached' ? 'var(--green)' : state === 'changed' ? 'var(--red)' : 'var(--amber)'
      if (state === 'changed' || state === 'after') total += l[1]
      return `<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;padding:6px 10px;border:2px solid ${color};border-radius:6px;background:var(--bg2)">
        <code>${l[0]}</code><span>${l[1]} MB · ${t('dockc_' + state)}</span></div>`
    }).join('')
    const mb = Math.round(total * 10) / 10
    el.querySelector('[data-vz="total"]').innerHTML = `<strong>${t('dockc_total')}</strong> ${mb} MB`
    el.querySelectorAll('[data-df]').forEach(b => b.classList.toggle('on', b.getAttribute('data-df') === df))
    el.querySelectorAll('[data-change]').forEach(b => b.classList.toggle('on', b.getAttribute('data-change') === change))
    let msg = t('dockc_start')
    if (pos > 0) msg = `<code>${layers[pos - 1][0]}</code>: ${t('dockc_m_' + res[pos - 1])}`
    if (pos === layers.length) msg += ' ' + (mb ? t('dockc_done').replace('{n}', mb) : t('dockc_done_none'))
    vzCaption(el, msg)
  }
  el.querySelectorAll('[data-df]').forEach(b => { b.onclick = () => { df = b.getAttribute('data-df'); pos = 0; draw() } })
  el.querySelectorAll('[data-change]').forEach(b => { b.onclick = () => { change = b.getAttribute('data-change'); pos = 0; draw() } })
  el.querySelector('[data-vz="step"]').onclick = () => { if (pos < files[df].length) pos++; draw() }
  el.querySelector('[data-vz="reset"]').onclick = () => { df = 'layered'; change = 'code'; pos = 0; draw() }
  draw()
}
