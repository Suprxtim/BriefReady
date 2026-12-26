# Round 3 local development

This note records the Round 3 implementation and its local verification. Production verification is pending.

## Review-update timeout

The observed live compose request exceeded its 10-second browser deadline. Production request timing/logs were not available to establish the precise cause. Composition itself makes no AI request, but runs behind a remote usage check and serverless startup.

- Browser composition timeout is now 30 seconds.
- Usage checks have an eight-second deadline and return a specific retryable 503 with a five-second cooldown on timeout.
- Existing recovery preserves the current draft and retries the decision.
- A regression test simulates a stalled check. The deployed timeout remains unverified until these changes are eventually deployed and checked with production logs.

## Brief Reconciliation: initial working flow

After reviewing a request, use the reconciliation section below the outputs:

1. Paste a client follow-up and review it. This uses the existing AI analysis endpoint and usage limits.
2. Approve or reject every verified proposal. For approved proposals explicitly choose to keep earlier requirements or replace one earlier requirement in the same category.
3. Apply approved changes. Two composition calls may be used: validate the combined evidence, then apply still-relevant human decisions. Neither calls AI.
4. Inspect the updated review/brief/questions, then explicitly save or export.

Original text remains an unchanged prefix; the follow-up is appended with a separator. Replaced and rejected evidence remains available as omitted items. Unrelated original extraction is preserved. Existing manual edits remain intact, with generated output available through the existing reset controls. Missing decisions are recalculated.

Bounds: 12,000 combined source characters and 60 extraction proposals. Matching by category highlights possible conflicts but does not establish semantic equivalence. Replacing multiple old requirements requires subsequent manual review actions. Pending follow-up text/choices are temporary and are not part of saved drafts until applied. No cross-device storage or automatic messaging is added.

## Validation

- Backend suite: 137 passing tests.
- Frontend: 22 unit tests and 12 DOM interaction tests passing.
- Production frontend build passes, with the existing large-chunk advisory.
- New coverage includes retryable storage timeout, explicit follow-up approvals, rejection/duplicate safeguards, evidence-retaining deadline replacement and manual-edit preservation through failed application and retry.

This is the first reconciliation increment, not a claim that the entire Round 3 roadmap is complete. Further live-provider evaluation, mobile visual review and production verification are still needed.


## Real-provider browser smoke test

Tested the local app on port 8010 using two real AI requests. Original: a three-page pottery-studio website, contact form, supplied content due 10 February 2027, launch 20 February, INR 20000, two revision rounds, no online payments. Follow-up: launch 27 February, add a twelve-photo gallery, conditional class booking.

Approved the new deadline as a replacement and gallery as an addition; rejected booking. The resulting brief used only the new launch date, retained all unrelated commitments and excluded booking. Both source messages remained intact. A fresh tab restored the saved result with both replaced/rejected items dismissed. No compose timeout occurred in this local run.

The check also exposed a stale source baseline after saving a reconciliation. Save now updates that baseline when the input matches the saved review; a DOM regression verifies the unsaved indicator clears. Production was not changed.

Conflict and rejection regressions cover competing replacements, invalid targets, and preserving rejected phrases as dismissed evidence when combining messages changes their IDs.
