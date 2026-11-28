# Learning-optimisation features (renderer round 2; run after job 10-renderer is done)
Owner files: renderer.js, styles.css, i18n.js (UI strings), tests/*, CLAUDE.md. No data edits except as noted. Use real-browser harness (Playwright, scratchpad pw/) to verify, screenshots at 1280 and 390 wide; LOOK at them.
1. Resume: persist (localStorage key `pe-resume`: {week, tab, lab, step, ts}) and restore; Overview shows a "Continue: <week> · <tab> · step n" card (hidden when nothing saved). Keep `pe-v3`, `pe-theme`, `pe-lang`, `pe-cards` untouched.
2. Sidebar progress ring/bar per week (from checklist ticks + labs visited + review done: simple weighted %), tiny; and a "N cards due" badge on Interview Prep (from cards.js); overview shows overall %.
3. Takeaway card: if `week.recap` (array of exactly 3 short strings) exists, show it as "Remember this" at the end of tab 1 and top of tab 3 (and offer these 3 lines as extra flashcards: id `${weekId}:r${i}`, add to collectCards without disturbing existing ids).
4. Sidebar search box (filters weeks by title/subtitle/terms/qa text, highlights matches, keyboard `/` focuses it, Esc clears).
5. Estimated time chips per tab: derive from data (`hours` split: Understand ≈ 15%, Lab ≈ 75%, Review ≈ 10%, rounded to 5 min) shown on the tabs.
6. Keyboard: ←/→ switch step in a lab stepper and flip cards, `n` next; focus styles visible; aria-labels; honour prefers-reduced-motion in all CSS animations.
7. Tests for pure logic (resume serialisation, progress %, search filter, recap cards) + boot test still green; update CLAUDE.md. Report ≤15 lines to .superpowers/sdd/phase1/13-features.md.
