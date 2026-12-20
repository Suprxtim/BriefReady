# Label evaluation and review controls

## Method and results

Twenty synthetic requests and their expected label/absence assertions were authored before live evaluation. They cover websites, mobile apps, design deliverables, copywriting, polite requests, conditional scope, negation, minimum counts, partial responsibilities, contradictory features/dates, booking rules, emoji and acceptance criteria. Expectations were authored by Codex and have not been independently adjudicated by a human reviewer.

- Baseline: 17 successful requests, 3 quota errors; 72/77 assertions passed on successful responses. Failed checks: polite-could, nonweb feature relevance, two copywriting relevance checks, and a minimum count wrongly labelled as exclusion.
- Second live run after first fixes: all 20 requests succeeded; 93/94 assertions passed. The remaining failure was inconsistent extraction of the explicit website type beside subjective style wording.
- After narrow source-based recovery of the explicit website type: the same recorded live extractions revalidated at 94/94. This final step reuses recorded model output rather than claiming another full live run.
- A separate fresh live vague-core request through the local HTTP API passed all 4 of its assertions after that final fix.
- Regression checks: 38 backend tests and 4 frontend state/export tests passed. TypeScript and production build passed.

These are selected assertions and provenance checks, not a measured population-level accuracy rate, false-confirmation rate, or exhaustive missing-decision recall. No client data was used. Full final recorded results are in `label-evaluation-results.json`.

## Product changes

- Polite requests preserve explicit scope; minimum counts are not exclusions.
- Design/writing work avoids irrelevant website/software/image decisions where inapplicable.
- A deterministic, narrow grammar preserves the explicit website type next to a vague style adjective; the style remains uncertain. Hedged/negated and local-mode inputs are not promoted.
- Reviewers can flag wording as uncertain, omit scope, mark missing decisions not applicable, confirm an evidenced label, and undo each decision.
- Missing decisions cannot be promoted without source evidence. Every action preserves original evidence and labels; human confirmations are explicitly attributed.
- Local `/api/compose` revalidates evidence and updates generated brief/questions without calling Gemini.
- Manual edits are preserved during regeneration and clearly marked for reconciliation with the latest review. The reset controls explicitly replace edits only after confirmation.
- Missing decisions are initially limited to three; expanded decisions are grouped by category. Dismissed items remain accessible for undo.
- Brief defaults to a readable preview, with explicit editing mode. Scope, technical choices, exclusions and unresolved fields remain separate.
- Lower-priority questions are available for inspection and inclusion instead of disappearing beyond the prioritised seven.
- Markdown exports retain human review decisions and original evidence.

## Browser verification

A live clear-scope request was reviewed. Flagging scope as uncertain changed the generated brief to To be confirmed and removed it from the checklist. A manual brief edit survived marking a missing decision not applicable. The copied brief matched the edited text. The dismissed decision remained accessible and undo restored it. Reset regenerated the latest evidence-based brief. The formatted preview was visually inspected.

## Local repository

`origin` points to https://github.com/Suprxtim/BriefReady.git. The existing initial license commit was retained, and focused commits were added on local main. No push or deployment was performed. `.env` remains ignored.

## Still pending

Independent human label adjudication; more unseen and multilingual requests; general semantic metrics; full phone/keyboard/failure-path browser checks; real user feedback; final submission PDF and published links. Reconciliation, Ambiguity Explorer and Scenario Stress Test remain Round 3 work.
