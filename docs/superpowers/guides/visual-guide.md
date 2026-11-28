# Visual clarity rules (binding for every simulation in viz/*.js)

Goal: a learner who has never seen the topic opens the visual and ALWAYS knows (1) what this is, (2) what to click first, (3) what to click next, (4) what each click just taught.

## Required anatomy (top to bottom)
1. **One-sentence goal** at the top, plain words: "Watch what happens to a message when the broker dies." (≤ 14 words)
2. **Step strip**: numbered steps 1 → 2 → 3 (≤ 5), current highlighted, done ones ticked. Each is a verb phrase ("Send a message", "Kill the leader", "Read the result").
3. **NEXT line** (use `vzNext(el, html)`): one imperative sentence naming the exact button: "Next: click **Send message**." Updates after EVERY click. When the lesson is finished: "Done. Press Reset to try again, or try breaking something."
4. **Stage**: the picture. Only elements relevant to the current step are visible/enabled; later elements appear when reached (progressive reveal). Max ~6 things on screen at once. Label every element with a word, never rely on colour alone; a tiny legend if colours are used.
5. **Controls**: only the 1–3 buttons valid NOW are enabled and visible; the next recommended one is the primary style and pulses (renderer does this for the first one; you must re-mark the new primary after each step: add class `vz-primary`). Everything else hidden or disabled with a tooltip why. Reset always present. No speed/advanced controls in the main row.
6. **Caption** ("What just happened"): 1–2 short sentences in cause → effect form, includes the new term in bold the FIRST time it matters ("The message got an **offset** = its line number in the log."). Highlight the changed element in the stage with a brief flash so the eye goes there.
7. **Break-it moment**: after the happy path, one clearly labelled button "💥 Break it: …" that injects a failure, then the NEXT line says what to look at. Outcome banner: ✅/⚠️/❌ + one sentence naming the responsible concept.

## Rules
- First screen must be understandable with ZERO reading beyond goal + NEXT line. No paragraphs inside the stage (≤ 12 words per label, ≤ 25 words per caption).
- Never present two ways to do the same thing; never show a control the learner does not need yet.
- The first click must produce a visible, satisfying change within 300 ms (animation/flash).
- Guided mode by default; an "Explore freely" toggle may unlock everything after the guided steps are done.
- Mobile 390px: stage scrolls/wraps without clipping; buttons ≥ 40px tall.
- All strings through `vzI18n` en+vi (keys prefixed by viz name; identical key sets). Language switch re-mounts; no state needed across languages.
- Test in the real browser harness (Playwright scripts in the scratchpad `pw/`): click through the guided path using ONLY the primary/NEXT button 15 times without error and screenshot step 1, a middle step and the break-it outcome at 1280×900 and 390×800; LOOK at the images and fix clutter.

## Guided demo: manual first, Play only when asked (replaces "autoplay")
- NOTHING starts by itself: no IntersectionObserver autostart, no "Watching the demo…" text. Every visual mounts at step 1 with the NEXT line naming the first action and the primary button pulsing.
- One idea per step. A step that introduces two new terms or two cause/effect links must be split (e.g. Kafka log: message appended, THEN it gets an offset, THEN the next offsets, THEN the bookmark, THEN reading moves it, THEN replay).
- `vzAutoplay` gives a control row: **◀ Back · Next ▸ · ▶ Play demo**. Next/Back step manually (Back = `reset()` then a silent replay of the earlier steps, `el.__vzSilent`; keep animations instant when it is set). The viz's own buttons stay in sync through `opts.where()` or `ctl.notify(key)`; if they cannot, the row collapses to "↺ Watch again".
- **Play** advances automatically only after the learner presses it. Per-step dwell = `max(4000 ms, 700 ms + 330 ms × words)` of the step caption (`vzDwellMs`), counted after the animation finishes. Any click/key inside the visual, scrolling it out of view or ⏸ Pause stops it (▶ Resume continues). Reaching the end shows "Done · ↺ Watch again". Under `prefers-reduced-motion` there is no Play, only Next/Back.
- A run the learner started (a button that plays a sequence) must not swap captions faster than they can be read: use `vzSchedule` / `vzPace` (`vzReadMs` = max(2500, 500 + 280 ms × words)). Token/animation travel ≥ 700 ms; a state change that teaches something stays ≥ 1.2 s before the caption changes.
- Break-it and predict parts are never auto-played (they are not in the demo step list). Ongoing-flow loops must not run on their own either.

## Terms are taught INSIDE the picture, never as a glossary
- No term tables/cards as the way to learn a term. A term is introduced when its element first appears in the diagram: the element gets a visible label chip, flashes, and a one-line definition bubble anchored to it ("**Partition** — one ordered lane of the topic. One reader per group.", ≤ 12 words). Every labelled element is tappable: tap → same bubble again (progressive disclosure, one open at a time).
- Prefer showing a relationship over defining a word: draw the arrows ("who sends to whom", "who reads which lane") and animate a message travelling along them, so the learner sees where it enters, where it is stored, who gets it.
- Use side-by-side COMPARISONS where a term only makes sense against another (queue vs log; one group vs two groups; Deployment vs bare Pod; with vs without jitter). Same data, two panels, one toggle.
- Layout is a real diagram: left→right flow, consistent shapes (producers = rounded squares, topic = a labelled container holding lane rows, brokers = machine boxes, consumers = circles/people, groups = coloured dashed enclosures), colours consistent across steps, arrows with direction, generous spacing, readable at 390px (scale via SVG viewBox or horizontal scroll hint).
- Visual quality bar: it must look designed — aligned grid, consistent spacing/stroke widths, rounded corners, theme variables, subtle shadows, smooth 300–500 ms transitions (CSS transitions/SVG animate; no jank), message "tokens" that visibly move.
- The week's `terms` array stays only as data for hover/definition bubbles and Recall; the renderer must NOT show it as a grid on the page for weeks that have a viz.

## Predict before you click (retrieval + feedback)
- Every "💥 Break it" (and every outcome that is not obvious) is preceded by a 2–3 option pick ("What will happen?  ○ lost  ○ duplicated  ○ fine"). The learner chooses, THEN the animation runs and the banner says "✅ You predicted it" / "Not quite — here is why" (≤ 20 words). Wrong guesses are fine and never block.
- Keep a tiny score of predictions ("3/4 predicted") inside the visual; no persistence needed.
