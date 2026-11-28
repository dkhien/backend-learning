# Retrofit + translate old weeks (Phase 2+3, merged). Be economical with tokens: read only what you need.
Rules: follow docs/superpowers/guides/content-guide.md. Touch ONLY your files. No git. `node build.js` and full npm test are NOT to be run (others work in parallel); verify with `node --check` and `node --test tests/viz.test.mjs tests/content.test.mjs` (read only your lines).
For each OLD week you own:
1. Light retrofit (EN): add `story` (2-4 lines), `intuition` {analogy, breaks}, `qa` (5-6, short answers with trade-off), 1-2 `predict` on main lab steps — only where missing. Do not rewrite existing labs.
2. Setup: apply the matching block from docs/superpowers/guides/lab-setup-snippets.md (one-command lab kit in labs/), keeping old manual commands as a fallback note. If a later lab step depends on old container names/passwords, align it with the kit.
3. Replace the listed static `diagram` with an interactive simulation (contract in viz/_common.js): new viz file, strings via vzI18n en+vi, step/reset; set `viz:[...]` and delete that week's `diagram` key. Keep it compact (~100-150 lines per sim). Existing interactive diagrams (mounted by renderer vizMap) keep their `diagram` key — do not remove those.
4. Complete VI overlay `data/vi/<file>` for EVERY week you own, including module title/desc (technical terms stay English; code never translated).
Report ≤30 lines to .superpowers/sdd/phase1/<your report name>; final reply ≤6 lines.
