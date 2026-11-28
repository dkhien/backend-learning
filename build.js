#!/usr/bin/env node
/**
 * Build script for Backend Engineer Learning Plan.
 * Run: node build.js
 * Output: index.html
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(HERE, f), 'utf8');

function check(label, code) {
  const r = spawnSync('node', ['--check', '-'], { input: code, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`❌ Syntax error in ${label}:\n${r.stderr.slice(0, 400)}`);
    process.exit(1);
  }
  console.log(`✓ ${label}`);
}

// ── Import module data files ─────────────────────────────────────
const moduleFiles = readdirSync(join(HERE, 'data'))
  .filter(f => /^\d{2}_.+\.js$/.test(f))
  .sort();

if (!moduleFiles.length) { console.error('❌ No files found in data/'); process.exit(1); }
console.log(`Importing ${moduleFiles.length} module files: [${moduleFiles.join(', ')}]`);

const modules = await Promise.all(
  moduleFiles.map(f => import(`./data/${f}`).then(m => m.default))
);

const PLAN_CONTEXT = "A hands-on learning plan for backend engineers working with Java, Spring Boot, and cloud-native banking platforms. Covers database internals, JVM performance, Spring internals, Kubernetes, networking, caching, Kafka, reliability and observability.";
const QUALITY_REFS = [
    { name: "roadmap.sh/backend",                   note: "Plan covers 90%+ of the backend roadmap core topics in the right priority order" },
    { name: "DDIA by Kleppmann",                    note: "DB internals, replication, partitioning, transactions and distributed systems, woven into the weeks" },
    { name: "High Performance Browser Networking",  note: "TCP, TLS, HTTP chapters map directly to Weeks 14–15" },
    { name: "Use the Index, Luke (Winand)",          note: "Weeks 1–3 implement this book's curriculum as hands-on labs" },
    { name: "Java Performance (Scott Oaks)",         note: "JVM/GC tuning in Weeks 5–6 follows this book's methodology" },
    { name: "ByteByteGo System Design",             note: "System design topics align with ByteByteGo foundations" }
  ];

// ── Assemble PLAN ────────────────────────────────────────────────
const totalWeeks = modules.filter(m => Array.isArray(m.weeks)).flatMap(m => m.weeks).length;

const interviewPath = join(HERE, 'data', 'interview.js');
const interview = existsSync(interviewPath) ? (await import('./data/interview.js')).default : undefined;

const PLAN = {
  meta: {
    title: "Backend Engineer Learning Plan",
    subtitle: `${totalWeeks} weeks · Java / Spring Boot · Banking platforms`,
    context: PLAN_CONTEXT,
  },
  quality_refs: QUALITY_REFS,
  modules,
  ...(interview ? { interview } : {})
};

// ── Vietnamese overlays (data/vi) ────────────────────────────────
const OVERLAYS = { modules: {} };
const viDir = join(HERE, 'data', 'vi');
if (existsSync(viDir)) {
  for (const f of readdirSync(viDir).filter(f => f.endsWith('.js')).sort()) {
    const ov = (await import(`./data/vi/${f}`)).default;
    if (ov === undefined || ov === null) { console.error(`❌ data/vi/${f} must export default`); process.exit(1); }
    if (f === '_meta.js') { if (ov.meta) OVERLAYS.meta = ov.meta; if (ov.quality_refs) OVERLAYS.quality_refs = ov.quality_refs; }
    else if (f === '_interview.js') OVERLAYS.interview = ov;
    else if (f.startsWith('_')) continue;
    else {
      if (OVERLAYS.modules[ov.id]) console.warn(`⚠ i18n: duplicate module id "${ov.id}" in data/vi/${f}`);
      OVERLAYS.modules[ov.id] = ov;
    }
  }
}
const i18nSrc = read('i18n.js');
const { i18nValidate } = new Function(`${i18nSrc}\nreturn { i18nValidate }`)();
const warnings = i18nValidate(PLAN, OVERLAYS);
warnings.forEach(w => console.warn('⚠ i18n: ' + w));
console.log(`✓ vi overlays: ${Object.keys(OVERLAYS.modules).length} module(s), ${warnings.length} warning(s)`);

const safeJson = o => JSON.stringify(o).replace(/</g, '\\u003c');
const combined = `const PLAN = ${safeJson(PLAN)};\nconst PLAN_VI = ${safeJson(OVERLAYS)};`;
console.log('✓ all module data files');

// ── Validate and gather hand-written scripts ─────────────────────
const renderer = read('renderer.js');
const baseViz  = read('interactive_visuals.js');
const css      = read('styles.css');
const cardsSrc = existsSync(join(HERE, 'cards.js')) ? read('cards.js') : '';
const vizDir = join(HERE, 'viz');
const vizFiles = existsSync(vizDir) ? readdirSync(vizDir).filter(f => f.endsWith('.js')).sort() : [];
const viz = [baseViz, ...vizFiles.map(f => read(`viz/${f}`))].join('\n');

check('i18n.js', i18nSrc);
if (cardsSrc) check('cards.js', cardsSrc);
check('renderer.js', renderer);
check('interactive_visuals.js + viz/*.js', viz);

// ── Embed starter zip ────────────────────────────────────────────
const zipPath = join(HERE, 'banking-app-starter.zip');
let dlJs;
if (existsSync(zipPath)) {
  const zipB64 = readFileSync(zipPath).toString('base64');
  dlJs = `function downloadStarterZip(){
  const b64='${zipB64}';
  const binary=atob(b64);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const a=Object.assign(document.createElement('a'),{
    href:URL.createObjectURL(new Blob([bytes],{type:'application/zip'})),
    download:'banking-app-starter.zip'
  });
  a.click();
}`;
  console.log(`✓ banking-app-starter.zip embedded (${Math.floor(zipB64.length / 1024)}KB base64)`);
} else {
  dlJs = "function downloadStarterZip(){alert('starter zip not found in build directory');}";
  console.warn('⚠ banking-app-starter.zip not found — download button will show alert');
}

// ── HTML shell ───────────────────────────────────────────────────
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Backend Engineer Learning Plan</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🌟</text></svg>">
<style>${css}</style>
</head>
<body>
<div class="layout">
  <nav class="sidebar">
    <div class="sb-logo">
      <div class="sb-logo-title">Backend Engineer Plan</div>
      <div class="sb-logo-sub" id="sb-logo-sub">${totalWeeks} weeks · Java / Spring Boot</div>
      <div class="sb-progress" id="sb-progress">Loading…</div>
    </div>
    <div style="padding:.4rem 0 0">
      <a class="sb-item" href="#overview">
        <span class="sb-dot" style="background:var(--sb-muted)"></span><span id="sb-overview-label">Overview</span>
      </a>
    </div>
    <div style="padding:.4rem 1.25rem .25rem">
      <button onclick="downloadStarterZip()" class="sb-download-btn"
              title="Download banking-app starter project (ZIP)">
        ⬇ Starter project (.zip)
      </button>
    </div>
    <div id="sidebar-nav"></div>
  </nav>
  <main>
    <div class="section-wrapper" id="overview">
      <div id="overview-content"></div>
    </div>
    <div id="main-content"></div>
  </main>
</div>
<script>
${dlJs}
${combined}
${i18nSrc}
${cardsSrc}
${viz}
${renderer}
</script>
</body>
</html>`;

writeFileSync(join(HERE, 'index.html'), html);
console.log(`\n✅ Built: index.html (${Math.floor(html.length / 1024)} KB)`);
