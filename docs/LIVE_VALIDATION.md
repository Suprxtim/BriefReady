# Local Gemini validation

Six realistic, synthetic project requests were sent through the local HTTP API to Gemini using the server-side key. These are live model calls, not mocked responses or client research. No deployment was performed.

Model: `gemini-3.5-flash-lite`. Final recorded suite: 6/6 HTTP 200, 32/32 scenario/provenance checks. Backend regression suite: 26 passed. Frontend TypeScript and production build passed.

| Request | Seconds | Confirmed | Unclear | Missing | Rejected quotes |
| --- | ---: | ---: | ---: | ---: | ---: |
| vague-gym | 2.65 | 2 | 4 | 15 | 0 |
| clear-scope | 2.53 | 8 | 0 | 3 | 0 |
| conditional | 2.4 | 2 | 4 | 9 | 0 |
| conflicting-dates | 1.68 | 3 | 2 | 8 | 0 |
| partial-decisions | 2.22 | 6 | 2 | 9 | 0 |
| emoji-exclusions | 1.98 | 6 | 0 | 8 | 0 |

Recorded request latency ranged from 1.68 to 2.65 seconds. This is one small local run, not a performance guarantee.

## Findings and fixes

- The previous model returned 404 for this account. The configured replacement works with the existing REST endpoint.
- Provider rejected the original schema because length bounds made its grammar too complex. Wire schema now constrains structure/types; Pydantic still enforces string and array limits on every response.
- Nearby negation contaminated independent facts. Validation now uses sentence boundaries.
- Clear exclusions are confirmed and preserved in their own brief section; exclusions and technical constraints never become deliverables checklist entries.
- Missing decisions are checked individually: photos do not settle copy responsibility or delivery dates; domain ownership does not settle hosting.
- Optional booking needs an inclusion decision before detailed business-rule questions.
- Relative and yearless deadlines remain unclear. Unrepresented explicit launch dates are surfaced for review.
- Conflicting dates are both visible and excluded from confirmed brief scope.
- Nested duplicate quotes are removed. Questions avoid repeating broad model questions over specific booking/payment templates.
- Brief assembly is now centralised and testable on the backend. Mixed sections retain both known facts and unresolved fields. A subsequent compiler-only refinement moves technical choices into their own section.

## Browser checks

Live Gemini example produced eight Confirmed facts, zero Unclear items and three Missing decisions. Payment exclusion was visibly labelled Explicitly excluded. Checklist had two deliverables and correctly recorded completion. Questions asked only about acceptance and hosting/domain. The brief and questions editors remained usable. A visual check was performed at the existing browser width.

## Reproduce

Start the local server with `.env`, then:

```powershell
python -X utf8 -m backend.live_check --output tmp/live-final.json
python -m backend.assess_live tmp/live-final.json
python -m pytest backend/tests -q
```

Full recorded synthetic responses: `live-results.json`. Model output may differ on another run.

## Remaining limits

These checks do not establish a general false-confirmation rate, missing-decision recall, or user-task completion time. Missing-decision detection uses English keyword templates and can miss paraphrases or propose irrelevant questions. Negation/hedge checks remain conservative within a sentence. Contradiction detection beyond the timing safeguards still relies on model interpretation. Some model quotes are grammatical fragments; the compiler preserves their exact wording rather than silently rewriting them. Category-level questions are capped at seven, so lower-priority questions may be omitted. Users must review applicability and meaning before sharing.
