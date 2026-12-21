# Fresh Round 2 evaluation

Twelve new synthetic requests were written with expected labels and missing-decision checks before the first call. They were not used in the earlier 20-request evaluation. Codex authored and reviewed this set; there has been no independent human adjudication or user study.

## Real calls and results

| Stage | Requests | Selected checks | Request errors |
| --- | ---: | ---: | ---: |
| Unchanged baseline | 12 | 62/71 | 0 |
| Revised prompt and validator, fresh live responses | 12 | 71/71 | 0 |
| Final formatting/exclusion refinements, fresh spot checks | 3 | 17/17 | 0 |
| Final running local HTTP API, brochure fee case | 1 | 9/9 | 0 |

These are 28 application-level analysis invocations over 12 distinct requests, including repeated cases. The provider helper can retry an invalid response once; HTTP attempt counts were not separately instrumented. The evaluation runner records model and UTC completion time per successful request. Requests used the configured local server key, which was never included in the results or source history. All evaluation inputs are synthetic.

Both 12-response recordings revalidated at 71/71 under the final validator. The earlier 20-request recording still passes its 94 selected checks. Recorded revalidation is offline replay, not another live run.

Files: `backend/tests/fresh_cases.json`, `fresh-evaluation-baseline.json`, `fresh-evaluation-live.json`, `fresh-evaluation-spotcheck.json`, `fresh-evaluation-http.json`. The HTTP file records the final app response; the other recordings also contain the raw structured extraction. The second live run completed before the final brief formatting and narrow Hindi-exclusion refinements; spot checks exercised those final refinements on new model responses.

## Observed issues and changes

| Case | Baseline finding | Change / final observation |
| --- | --- | --- |
| Existing WordPress form repair | Asked who writes copy, supplies images and owns hosting despite the bounded repair | Existing maintenance scope avoids unrelated ownership questions; stated form behaviour and deadline remain |
| Product photography | Asked for pages and software behaviour | Uses deliverable scope and source-material questions; adjacent JPG/RAW fragments form one readable bullet |
| CSV cleanup | Asked for images and unspecified pages/features; “never guess” remained positive scope | Removes unrelated decisions and retains the prohibition under explicit exclusions |
| Video editing | Asked for software behaviour; footage supply date appeared as project delivery | Source-material dates stay under content; final delivery and excluded music remain separate |
| Conditional salon booking | Optional booking correctly uncertain, but generic feature question added noise | Inclusion question remains; no booking conflict/cancellation checklist is assumed before inclusion |
| Brochure with fee instalments | Treated fee payment as checkout rules and asked about website hosting even though excluded | Fee stays under budget, excluded website/checkout stays excluded, no payment-method or hosting questions |
| Android prototype milestones | Generic image question despite supplied Figma; combined test-login and no-backend clause treated entirely as exclusion | Supplied-design evidence settles visual assets; revised extraction separates login behaviour and backend exclusion; both milestones remain |
| Mixed English/Hindi bakery request | Selected label checks passed, but “online ordering abhi nahi chahiye” was positive scope | Narrow transliterated Hindi exclusion/negation guards keep it excluded and reject a short quote that omits the negation |
| Conflicting copy ownership | Correctly uncertain | Both source statements stay unresolved, with a specific ownership question and separate content-date question |
| Existing dashboard styling | Asked about new behaviour and content; explicit prohibition could enter positive scope | Preserves bounded styling work, exclusions and acceptance criteria without unrelated questions |
| Measurable performance/accessibility | Confirmed measurable requirements but asked generic feature-behaviour question | Preserves objective source requirements and removes the redundant question |
| Restaurant form failure / warranty | Runtime “if the form fails” incorrectly uncertain; “photographs” not recognised as supplied images | Explicit failure response stays confirmed; optional inclusion remains uncertain; supplied photographs avoid repeated ownership question |

## Brief and question quality

Briefs retain exact sourced phrases, use a general “Scope and deliverables” heading, and keep confirmed exclusions out of positive deliverables. Adjacent `and …` quote fragments are joined only when their evidence offsets are adjacent; review cards and source quotes remain separate.

Client questions now expose each unresolved decision independently instead of concatenating several questions into one paragraph or silently retaining only the first unclear question in a category. Exact duplicate questions are removed. The first seven remain prioritised, with the remaining questions accessible through the existing interface. Static scope does not acquire an invented generic feature question.

## Verification and limits

- 69 backend tests and 14 frontend tests pass. New regressions replay both real response sets and exercise exclusion handling, question completeness, conditional behaviour and brief formatting.
- Final live spot checks passed for photography, mixed language and the conditional form. A real POST to the restarted local application returned HTTP 200 and passed all nine brochure assertions, including fee placement.
- No frontend files changed in this evaluation. The existing frontend tests were rerun. The server remains available only on loopback; nothing was deployed or pushed.

71/71 is not a population accuracy score or a measured false-confirmation/recall rate. Manual inspection found an exclusion issue that those checks missed. General multilingual support is not established by one mixed-language request. Applicability remains heuristic; supplied-menu content, unusual maintenance tasks and missing source-material dates can still require judgement. Model interpretation of contradictions and compound clauses can vary. Real users, an independent label reviewer and a larger held-out set remain important next steps.

## Reproduce

```powershell
python -X utf8 -m backend.evaluate_labels --cases backend/tests/fresh_cases.json --output tmp/fresh-live.json --delay 4
python -m pytest backend/tests -q
```

The first command makes paid/quota-consuming real AI calls using `.env`; tests use recorded data and mocks without network calls. Keep historical result files unchanged when making a new comparison.
