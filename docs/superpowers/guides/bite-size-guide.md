# Bite-size rewrite rules (binding; overrides length in content-guide.md)

Learner has a very short attention span. Research basis: one concept per unit, learner-paced segments, remove extraneous text, cue attention, reveal progressively. A week must feel light: **Learn tab ≤ 2 screens, nothing is a wall of text.**

## Hard word budgets (count words in the EN text; VI must be equally short)
| Field | Max |
|---|---|
| title | 6 words; subtitle 12 |
| objectives | exactly 4, ≤ 10 words each (verb first) |
| story | ≤ 30 words, ONE concrete failure ("At 2am the payment service ... ") |
| intuition.analogy | ≤ 25 words; intuition.breaks ≤ 18 |
| terms | 4–8 items; `def` ≤ 14 words, plain words, no jargon chains; drop `analogy` unless it truly helps (≤ 6 words) |
| ddiaFoundations | exactly 3 ideas, each ≤ 14 words, written as "why it matters" in your own plain words (what breaks / what trade-off); `read` ≤ 6 words. NEVER paraphrase paragraphs |
| lab.goal | ≤ 14 words |
| explore step `text` | ≤ 22 words, ONE action + ONE thing to look for; split a step that does two things |
| explore `note` | ≤ 20 words, only the single takeaway; delete if obvious |
| predict.ask ≤ 14, predict.answer ≤ 20 | |
| hint body | ≤ 35 words |
| qa | q ≤ 14 words, a ≤ 35 words (lead with the answer, then one trade-off) |
| checklist | 5–6 items, ≤ 9 words each |
| refs | 3–4 (best ones), desc ≤ 10 words |
| setup desc | ≤ 14 words; setup should be ONE command from the lab kit where possible |

## Style
Plain, spoken language (as if explaining to a colleague at a whiteboard). Short sentences. Concrete numbers and names, not abstractions. No stacked parentheticals, no lists inside sentences, no "it is important to note". Remove anything the learner can discover by doing the step or seeing the visual. A fact appears once. Do NOT delete commands, code, lab steps that are needed to reproduce the lesson — shorten the words around them, keep code intact. Keep gates in tests/content.test.mjs satisfied (≥4 objectives, ≥4 terms, ≥3 ddia ideas, ≥6 qa, ≥5 checklist, ≥3 refs, ≥2 predict steps, ≥4 explore steps per lab); if you remove a step, merge it, do not drop below the gate.
VI: rewrite the Vietnamese from the new short EN (not a translation of the old text); keep arrays the same length as EN; technical terms stay English.
For weeks with a `viz` list, the learner meets the visual BEFORE any term list, so story/intuition must point at it ("Try it below").
