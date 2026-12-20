# Round 2 submission working notes

Status: live Gemini verified on synthetic requests; local only, not ready to submit. Replace this document with verified facts before making the updated PDF.

Team: ASTRA. Participant: Supratim Haldar (solo), as stated in the Round 1 proposal.

## Links

- Functioning project: pending, intentionally local while polishing.
- Repository: https://github.com/Suprxtim/BriefReady.git connected as origin; new commits remain local and unpushed.
- Updated project PDF: pending live integration validation and final screenshots.

## Implemented baseline

Source input and side-by-side source evidence; three review labels; exact quote checks; rejected-evidence quarantine; conservative vague/conditional/negation guards; project-sensitive decision slots; deterministic brief; editable brief/questions; checklist completion/removal; clipboard; Markdown download; opt-in browser save/restore/delete; responsive interface; server-only Gemini integration and explicit limited local mode.

## Validation evidence

Current backend suite: 38 tests passed; 14 frontend persistence/recovery/state/export tests passed. Frontend TypeScript and production build passed. Browser smoke checks: example input → local review → editable brief → questions → clipboard copy. Additional tests and subsequent checks should be recorded in the final validation report. Six synthetic live Gemini requests succeeded and 32 scenario/provenance checks passed; see LIVE_VALIDATION.md. Automated failure-path tests are mocked. A 20-request label evaluation is documented in LABEL_EVALUATION.md (including live-versus-replayed results). Broader quality metrics, user studies and deployment are not verified.

## Changes from Round 1

- Browser-only save replaces account/database save for the Round 2 baseline; exports give users ownership without adding accounts.
- Exact source preservation replaces text normalisation and fuzzy matching; no offsets need remapping.
- Clear exclusions are confirmed and separated from deliverables. Quotes that omit negation are sent for review.
- Reconciliation, Ambiguity Explorer and Scenario Stress Test are specified for Round 3; they are not completed in this baseline.
- Local mode supports development when Gemini is unavailable; it is visibly labelled and never auto-confirms requirements.

## Implementation and disclosures

React/TypeScript/Vite frontend; FastAPI/Pydantic/httpx backend; Gemini REST structured extraction; no server database; localStorage only on explicit save. AI extraction proposes labels; deterministic code verifies provenance and filters uncertainty. Full details and limitations are in README.md.

OpenAI Codex significantly assisted with planning, implementation, tests and documentation. Gemini is the runtime AI provider when configured. Do not claim personal manual authorship of all generated code. Describe your actual architecture decisions, review, modifications and testing in your own words.

## Round 3 work

Brief Reconciliation, Ambiguity Explorer and Scenario Stress Test. Acceptance criteria: ROUND2_PLAN.md.

## Final PDF outline

1. Product, team and one-sentence value.
2. Round 1 promise versus implemented workflow, with current screenshots.
3. Core walkthrough from an unseen request to copied questions.
4. Architecture and validation decisions.
5. Actual testing evidence and measured results, including failures.
6. Changes from the proposal and reasons.
7. Privacy, security, accessibility and known limits.
8. Three substantial Round 3 improvements and acceptance criteria.
9. Functioning link, repository and contribution/tool disclosures.

Participant must review and write the final role and contribution statement in their own words. No research results or scores should be fabricated.

## Workflow validation update

The local browser pass verified saved edits/completion across refresh, exact copied/exported content, server disconnect/retry, quota/busy/invalid-response handling, storage/clipboard fallbacks and phone/keyboard navigation. See WORKFLOW_VALIDATION.md for evidence and limits. Tests used synthetic samples; real-user studies and physical-device verification are still pending.
