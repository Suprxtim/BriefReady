# BriefReady: Round 2 execution plan

## Goal

A judge pastes a new request, understands its evidence and uncertainty, edits a usable draft, and copies questions without assistance. Preserve the Round 1 principle: AI interprets, code validates, humans decide.

Source proposal: D:/Downloads/BriefReady_ASTRA_Round1.pdf (15 pages).
Event requirements verified on 19 December 2026 using the Round 2 tab at https://wecodecoders.in/events/codewarriors-india.

## Evaluation and delivery map

| Criterion | Points | Evidence to prepare |
| --- | ---: | --- |
| Core workflow runs end to end | 30 | Fresh request → evidence review → edit → checklist → copied questions |
| Technical depth and reliability | 25 | Live Gemini, schema/quote validation, failure handling, meaningful tests |
| Progress against plan | 20 | Feature matrix and explicit explanations of scope changes |
| Three Round 3 improvements | 15 | Substantial work with measurable acceptance criteria |
| Usability | 10 | Unassisted tests on desktop and phone; accessible labels |

Required submission: functioning project link, source repository, updated project PDF, completed feature list, technology/implementation details, proposal changes, three Round 3 commitments, personal role and contribution in the participant's own words. A reliable executable is the event's stated fallback if deployment is impossible. No submission or deployment is authorised by this plan; user has requested local polishing first.

The page says 19–22 December and 72 hours from 10:00, IST. Use the organiser's announced submission cutoff as the final authority; do not infer a late window.

## Current position

The local core works with live Gemini. Last recorded verification: 26 backend tests passed, production frontend build passed, six synthetic live requests succeeded, and 32 recorded scenario/provenance checks passed. Browser checks verified the live review, brief, questions and checklist. This is a baseline, not evidence of general semantic accuracy or user-task success.

The main remaining risks are label correctness on unseen requests, overwhelming missing-decision lists, fragmentary brief wording, incomplete human review controls, unverified edge-case browser behaviour, and unfinished submission materials. The baseline and improvements are now recorded in focused local commits. The supplied GitHub remote is connected; no code has been pushed.

## Progress update

Label evaluation and the first review-control/brief-quality pass are complete; see LABEL_EVALUATION.md. Twenty synthetic live requests were evaluated, final recorded validation passes 94 selected assertions, 38 backend and 4 frontend tests pass, and core review actions were browser-checked. Independent label adjudication, broader workflow/accessibility testing, user feedback and submission packaging remain. The numbered stages below retain the full acceptance checklist rather than implying every item is finished.

## Workflow validation update

Save/restore, copying, downloaded-file contents, error recovery and phone/keyboard checks are complete for the current browser pass. Observed failures were fixed; 38 backend and 14 frontend tests pass. See WORKFLOW_VALIDATION.md for methods and limitations. Next priorities are independent user feedback, physical-device/screen-reader checks where available, and local preparation of the Round 2 submission materials. Deployment remains deferred.

## Remaining work, in execution order

Estimates are planning ranges for focused work, not a promise or an event deadline. Follow the actual organiser cutoff. Keep all implementation and testing local until the owner requests deployment.

### 1. Establish a reproducible baseline — 30–60 minutes

- Review the current working tree and make the first truthful local source commit; never backdate history.
- Keep `.env` out of Git. Commit dependency lockfiles and record Python dependency versions for reproducibility.
- Verify startup from a clean environment. Fix startup instructions so rerunning setup cannot overwrite an existing key.
- Keep plan/submission notes consistent with the current implementation rather than old pending-integration statements.

Done when: a fresh local checkout can install, build and start using documented steps; the history records actual work and contains no secrets.

### 2. Strengthen requirement interpretation — 4–6 hours

- Assemble 20–25 varied requests: websites, mobile apps, design work, edits to an existing product, concrete and vague inputs, long messages, paraphrases, exclusions, conditional features, contradictions, relative dates and budget limits. Include at least ten requests not used during implementation.
- Label expected facts, uncertainty, exclusions and absent decisions BEFORE comparing model output. User review or another human reviewer should check a subset independently.
- Fix known over-conservative cases: a vague adjective must not erase an explicit project type; polite wording must not automatically make a clear requirement uncertain.
- Extend contradiction handling beyond dates, especially features versus exclusions, incompatible budgets and changed responsibilities.
- Improve missing-decision applicability so non-web projects do not receive irrelevant website questions and a stated fact is not mistaken for a fully answered category.
- Record false confirmations and missing-decision recall on the labelled set. Keep quote-verification coverage separate from semantic accuracy.

Done when: the selected set has no known unsupported confirmed requirements; all observed failures are fixed or explicitly documented. Report actual measured results, not the original targets as achievements.

### 3. Make human review and the brief useful — 3–5 hours

- Group missing decisions by category; show the most important first and let users expand the rest.
- Add an explicit reviewed/not-applicable control for missing decisions, with undo. Do not silently convert dismissed decisions into confirmed requirements.
- Let users flag a confirmed item as uncertain or omit it from the generated scope, while retaining the original source and recording the human decision. Promoting an item must preserve evidence and clearly identify human confirmation.
- Keep brief/checklist/questions consistent after review changes; protect existing user edits from regeneration.
- Present complete, readable brief sections while retaining exact evidence. Avoid repeated fragments, redundant pending fields and contradictory scope/exclusions.
- Improve the brief reading experience, ideally a readable preview alongside an explicit edit mode. This is usability work, not a prerequisite for adding more AI features.
- Keep client questions short and specific to unanswered details; expose lower-priority questions rather than silently losing them beyond the first seven.

Done when: someone can review a mixed request, remove irrelevant questions, edit the result and copy a brief whose scope and outstanding decisions match those choices.

### 4. Finish workflow reliability and accessibility — 2–4 hours

- Browser-check edited brief and questions through tab switches, copy, Markdown export, save, refresh and restore. Check the actual downloaded file.
- Add protection against accidentally replacing unsaved edits with a new review or saved draft.
- Exercise unavailable network, timeout, quota, malformed provider output, long input and unavailable browser storage/clipboard. Preserve the request and existing draft on failure.
- Check keyboard navigation, focus after analysis/errors, labelled controls, readable contrast and small-screen overflow. Test specific phone and desktop widths, not only the current browser panel.
- Make the local launch/restart workflow dependable. Check that the UI reflects current provider configuration after restart.

Done when: the core journey and failure recovery work in a browser without developer assistance, and exports match visible edits and review decisions.

### 5. Collect actual usability evidence — 1–2 hours plus participant availability

- Ask 3–5 freelancers, students or small-team builders to try the local app with non-sensitive requests.
- Observe paste → review → edit → copied questions without coaching.
- Record time, misunderstood labels, irrelevant decisions, missed requirements and whether the brief is useful.
- Fix the most consequential issues; retain anonymised notes and truthful before/after evidence.

Done when: feedback is documented and at least the blocking problems are resolved. If no testers are available, disclose that limitation rather than describing internal checks as user research.

### 6. Prepare the Round 2 submission locally — 2–3 hours

- Finalise the implemented-feature matrix and explain browser-only saving, exact-source validation, and other changes from Round 1.
- Create the updated PDF using final screenshots, architecture, actual validation results, responsible-design notes and known limitations.
- Finalise three substantial Round 3 commitments with acceptance criteria: Brief Reconciliation, Ambiguity Explorer and Scenario Stress Test.
- Prepare dependency/API/AI assistance disclosures and a contribution statement for the participant to review and write in their own words.
- Prepare repository contents, setup instructions and a brief self-demo script. A demo video is not required by the event page.

Done when: all submission content is ready locally except the final externally accessible links and participant submission.

### 7. Release and submit — only when the owner is ready

- Choose hosting and add appropriate request/cost limits for a public Gemini-backed endpoint; the current concurrency cap is not rate limiting.
- Publish the source repository with actual history and a judge-usable product link. Verify clean installation/deployment, secrets, health checks and browser use from another device.
- Replace provisional links/screenshots in the PDF and verify every submitted link.
- Submit the participant's required individual entry before the organiser cutoff.

Done when: judges can use the product and inspect its source, and the participant has completed the required entry. This stage remains deferred under the owner's local-only instruction.

## Scope boundaries and fallback

Required Round 2 outcome: a reliable end-to-end core and complete submission materials. Human review controls and a readable brief are the highest-value product additions. Preview styling is optional if time is tight; semantic correctness, copying/export and submission completeness take priority.

Keep accounts, cloud saving, team sharing, integrations, browser extension, local models, additional languages and product PDF export out of the current scope. The updated project submission PDF is a separate requirement from exporting a user's project brief as PDF.

Preserve Reconciliation, Ambiguity Explorer and Scenario Stress Test as substantive Round 3 work. No implementation of those features is needed merely to name credible commitments in Round 2.

Suggested effort before release: about 13–21 hours plus user-testing availability, adjusted to remaining official time. Freeze feature additions early enough to leave time for submission checks.

## Round 2 scope

Core: source request; Confirmed / Unclear / Missing; exact source links; quarantine; deterministic draft; checklist; prioritised questions; editing/copy; Markdown export; browser-only opt-in save. Runtime Gemini integration has passed a small live test set; broader semantic evaluation and workflow testing remain before submission readiness.

Defer account creation, cloud database and sharing. Browser-only save is an explicit reduction from the proposal's opt-in account database. Explain that it reduces privacy and implementation complexity while preserving the central workflow. No external client contact or integrations.

## Three Round 3 commitments

1. **Brief Reconciliation.** Paste a client reply as a separate source. Stable requirement IDs, proposed changes, conflict flags and explicit approval. Acceptance: updating the deadline does not silently change booking; old and new source evidence remain inspectable; conflicting replies require a decision. Tests cover approve/reject and unchanged requirements.
2. **Ambiguity Explorer.** Offer context-specific interpretations for ambiguous phrases, with consequences and a targeted question. Acceptance: “booking” offers enquiry versus live reservation alternatives; every option says hypothetical; no alternative enters confirmed scope without a client answer and approval. Test relevance against labelled examples.
3. **Scenario Stress Test.** Generate project-relevant hypothetical edge cases linked to unsettled business decisions. Acceptance: booking clashes, payment failures or content delays produce useful questions where relevant; scenarios cannot become confirmed requirements; irrelevant templates can be dismissed. Record reviewer relevance feedback.

These extend ideas already in Round 1 and remain substantial unfinished features for Round 3. Do not list superficial styling changes as the commitments.

## Quality gates before deployment

- Live Gemini handles all three examples and at least ten unseen requests.
- No fabricated quote reaches a confirmed item; every highlighted span matches original text.
- Explicit negation/conditions never become positive commitments in the compiled draft.
- Clarification questions include important project-specific decisions.
- Original source stays intact when the input is edited for a subsequent review.
- API failure preserves input and allows retry; invalid JSON retries once.
- Brief edits survive switching tabs and browser save/restore.
- Copied and exported output match visible edits; removed checklist items remain removed.
- Narrow screen has no horizontal overflow; keyboard journey is usable.
- No real secrets enter Git, frontend bundles, logs or screenshots.
- Round 2 PDF accurately distinguishes implemented, tested and planned features.

## Measurement sheet (not results)

Record request ID, reviewer labels, model/version, false confirmations, absent decisions found, missed decisions, elapsed user time, failure and fix. Round 1 targets were 100% verified quote coverage, at most 5% false confirmations, at least 80% missing-slot recall and under 2 minutes to copied questions. Automated tests alone do not establish these metrics.
