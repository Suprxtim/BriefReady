# Local workflow validation

## Scope and method

Tested the production frontend against the local app at port 8000 and a separately started QA harness at port 8001. QA faults and recorded extractions exist only in `backend/tests/qa_server.py`; the production application does not import that module. No deployment or Git push was performed. A fresh Gemini request through the main app succeeded; repeat failure-path tests used synthetic inputs without Gemini calls.

## Browser checks

| Journey | Observed result |
| --- | --- |
| Save → refresh → restore | Edited brief, edited questions, `café 👋`, and a completed checklist item survived. |
| Copy brief | Clipboard text matched the restored custom brief exactly. |
| Markdown export | Actual downloaded UTF-8 file contained the custom brief, completed checklist, edited questions, original request and review evidence. All five file-content checks passed. |
| Quota / busy service | Useful error shown; existing draft and input retained. |
| Non-JSON error / malformed successful response | Clear recoverable error; invalid results did not replace the draft. |
| Local server disconnect → reconnect → retry | Request and draft remained intact; reconnecting and retrying cleared the error and focused the results. |
| Storage unavailable | Saving showed a useful message and left the workspace usable. |
| Corrupt saved data | Restore rejected the data with a clear message; page remained usable. The QA override did not damage the actual stored sample. |
| Clipboard unavailable | Manual-copy dialog opened with the exact text selected; Tab reached Close; Escape closed it and returned focus to Copy. |
| Keyboard tabs | ArrowRight advanced, ArrowLeft wrapped, Home selected the first tab, End selected the last tab, and Tab reached the selected panel. Only the selected tab was in the normal tab order. |
| Skip link | First Tab focused Skip to workspace; Enter followed by Tab reached the request input. |
| Analysis and error focus | Successful review/restore focused the results region; failures focused the error message. |
| Phone layouts | 320- and 375-pixel viewport checks showed no horizontal overflow; 320-pixel screenshot was visually inspected. Larger touch targets and 16px editor/input text added. |
| Desktop layout | 1280-pixel viewport had no horizontal overflow and retained the two-column review workspace. Temporary viewport overrides were reset. |

For geometry checks, 320px viewport/client/scroll widths were 320/305/305, 375px were 375/360/360, and desktop values were 1280/1265/1265; the 15px difference was the browser scrollbar.

The browser clipboard bridge ignored the QA Permissions-Policy header, so a QA-page-only clipboard denial shim was used to exercise the real fallback UI. Storage denial/corruption shims similarly affect only the explicitly loaded QA page, not real saved data or system settings.

## Fixes

- Versioned saved envelopes with full field/array/evidence checks, legacy support, and rejection before changing the current draft.
- Save/restore denial is caught; failed saves do not mark changes as saved.
- Dirty-state tracking includes checklist, human review decisions, removals, edited text and pending request input. New reviews/restores protect unsaved work; a beforeunload handler protects navigation where the browser supports it.
- Additional questions are derived from the editor contents so restore cannot append the same questions again.
- Validated successful API responses before use; readable network, timeout, quota, busy, malformed and non-JSON error messages.
- A shared operation guard prevents overlapping analysis/compose/restore/save operations. Mutation controls are disabled during replacement analysis to avoid losing mid-flight edits.
- Clipboard denial now offers a selected-text dialog with keyboard instructions and explicit focus return.
- Downloads attach the anchor and delay object-URL revocation; failures offer a useful recovery message.
- Added skip navigation, roving keyboard tabs, focusable scroll/panel regions, predictable result/error focus, phone layout fixes and larger touch targets.

## Automated checks

- Backend: 38 tests passed; two existing dependency deprecation warnings remain.
- Frontend: 14 tests passed, including snapshot round-trips, damaged storage, denied storage, additional-question deduplication, API errors, invalid response data and preservation of exports/manual edits.
- TypeScript and Vite production build passed.

Timeout handling was verified with an injected timeout in the frontend test suite, rather than deliberately waiting for a full provider timeout in the browser. Saved review-decision/removal round-trips were covered in the frontend suite; the browser round-trip included edited text, questions and completion state.

## Reproduce locally

```powershell
python -m pytest backend/tests -q
cd frontend
npm test
npm run build
cd ..
python -m uvicorn backend.tests.qa_server:app --host 127.0.0.1 --port 8001 --no-access-log
```

Open port 8001. Paste an exact source from `backend/tests/label_cases.json` for a recorded extraction. Prefix an input with `QA_QUOTA`, `QA_BUSY`, `QA_BAD_GATEWAY`, or `QA_INVALID` for specific errors. `QA_SLOW` delays analysis for five seconds. Add `?clipboard=blocked`, `?storage=blocked`, or `?storage=corrupt` to exercise browser capability failures. This harness requires no API key.

## Limits and remaining work

Viewport emulation is not physical-device testing. Screen readers, actual iOS/Android browsers, comprehensive contrast auditing and independent user testing remain. Browser-specific navigation-confirmation behaviour can vary; beforeunload is a safeguard, not persistence. Storage remains opt-in and browser-local. Clearing browser storage removes saved drafts; Markdown files remain separately user-managed. The submission PDF, deployment and public release remain later stages.
