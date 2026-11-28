# Learning features — CORE ONLY now (renderer.js, styles.css, i18n.js, tests/*, CLAUDE.md). Real-browser verify (Playwright in scratchpad pw/), look at screenshots at 1280 and 390 wide.
CORE (do now):
1. Resume: localStorage `pe-resume` {week, tab, lab, step, ts}; restore on load; Overview shows a "Continue: <week> · <tab> · step n" card (hidden if nothing saved). Never touch `pe-v3`, `pe-theme`, `pe-lang`, `pe-cards`.
2. Progress: small bar per week in the sidebar (checklist ticks + labs opened + Review viewed, simple weighted %), overall % in overview.
3. Recap ("Remember this"): if `week.recap` (exactly 3 short strings) exists show it at the end of tab ① and top of tab ③; also feed them as extra flashcards (id `${weekId}:r${i}`; existing card ids unchanged). Another agent is adding `recap` to data now; code must work when absent.
4. Cards-due badge on Interview Prep in the sidebar.
LATER (do NOT do now): sidebar search, per-tab time chips, extra keyboard shortcuts.
Tests for pure logic (resume serialisation, progress %, recap cards) + boot test green; update CLAUDE.md; report ≤10 lines to .superpowers/sdd/phase1/13-features.md.
