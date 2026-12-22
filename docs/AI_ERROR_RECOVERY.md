# AI error recovery

## Investigation

The earlier public review returned HTTP 503 with a generic verification error;
a subsequent public review succeeded. A separate local provider diagnostic
returned HTTP 503 followed by HTTP 200 with valid structured output. This is
evidence of a transient provider failure during testing, but it does not prove
the original public request had the same cause: its runtime logs were unavailable.

The confirmed code issue was that provider outages, connection errors, timeouts
and invalid output all collapsed into the same verification message. The UI
kept the existing draft but offered no explicit retry action and described live
connection failures as a problem reaching a local server.

## Recovery behavior

- Temporary failures receive distinct messages and a short retry cooldown.
  The server makes at most two charged attempts, with a 750 ms pause between
  them. Existing quota reservations, request limits and fail-closed behavior apply.
- Quota errors wait 60 seconds before offering retry. Daily application limits
  retain their longer `Retry-After` values. Retrying does not guarantee availability.
- Paused/unconfigured AI, blocked input and truncated output offer guidance
  instead of an immediate identical retry.
- Diagnostic warnings record only an allowlisted category, attempt and numeric
  HTTP status. They exclude request text, keys, provider bodies and exception text.
- The in-page recovery panel preserves request text, draft edits, checklist
  progress and existing decisions on failure. It focuses for keyboard users.
- Retry analysis reuses the failed request only while the input still matches.
  Changed input uses the normal Review request action. Edited drafts still need
  confirmation before replacement; cancelling leaves them intact.
- Retry decision update calls `/api/compose`, never AI, and merges into the
  current draft so manual edits survive. Successful omission/clarification still
  updates the deliverables checklist normally.

Draft preservation is in the open workspace. It does not automatically save
unsaved work across a refresh; browser save and Markdown download remain available.

## Local verification

Backend: 134 tests passed, including classified failures, bounded retries,
redacted diagnostics, quota accounting and paused-service behavior. Two existing
dependency deprecation warnings remain (AnyIO/pytest and Starlette/httpx).

Frontend: 17 unit tests plus four real-component DOM interaction tests cover
cooldowns, invalid responses, connection errors, draft preservation, cancellation,
changed input and retrying a decision without another AI call. Run with Node 24:

```powershell
cd frontend
npm ci
npm test
npm run build
```

The component tests use jsdom and fixture HTTP responses, including real shadcn
confirmation dialogs. They do not establish visual rendering, browser download
behavior or live-provider reliability. No production requests, pushes or
deployments were made for this change.
