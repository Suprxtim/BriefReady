# BriefReady

Clarity before commitment. An evidence-backed project brief workspace by ASTRA.

## Run locally on Windows

Requires Node.js 22+; Python 3.13 is the verified production runtime.

```powershell
python -m pip install -r backend/requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env in your editor. Set GEMINI_API_KEY; never commit the key.
.\start.ps1
```

Open http://127.0.0.1:8000. The server serves the compiled frontend and API on one origin.
The homepage introduces BriefReady; `/workspace` opens the review product directly. The example CTA prefills a synthetic request without calling Gemini.
After frontend changes, run `npm run build` inside `frontend`, then restart the server.
`start.ps1` builds automatically only when no frontend build exists.

For live frontend development, start the backend with `python -m uvicorn backend.main:app --reload --env-file .env --no-access-log`, then run `npm run dev` inside `frontend`. Open the Vite URL. Its `/api` proxy forwards to the backend.

## AI configuration

`.env` is gitignored. `GEMINI_API_KEY` stays on the server; never use a `VITE_` prefix for secrets. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`; change it to a model available to your account that supports structured output. Live calls have been verified on six synthetic requests; see `docs/LIVE_VALIDATION.md`.

With no key, the app explicitly enters **Local review** mode: sentence extraction and vague-word detection work, but every extracted item is Unclear. It never fabricates confirmed requirements or pretends to call an AI model. Set `ALLOW_LOCAL_MODE=false` to require Gemini. Provider errors do not silently switch modes.

## What works

- Paste a request; original wording remains visible.
- Gemini structured extraction, schema validation and one retry.
- Exact quote verification with original source offsets; rejected quotes quarantined.
- Vague, conditional and negated wording downgraded for human review.
- Project-sensitive missing decisions and prioritised client questions.
- Brief assembled from confirmed **original phrases**, with unresolved fields marked To be confirmed.
- Reversible human label corrections, omissions and not-applicable decisions; preserved evidence and human attribution.
- Readable brief preview, editable brief/questions, checklist completion/removal, clipboard and Markdown export.
- Manual edits survive review changes; generated content stays in sync when untouched. Lower-priority questions are accessible.
- Opt-in browser save, restore and delete. No account, database or automatic saving.
- Responsive layout, text status labels, focus states and reduced-motion support.
- Separate cream-and-green landing page and workspace, mobile navigation, FAQ accordion and in-app confirmation dialogs using shadcn/ui.

## Architecture

React + TypeScript → same-origin FastAPI → Gemini REST structured output → Pydantic → exact quote / sentence guards → individual decision templates → deterministic brief assembly on the server; user edits stay in the browser.

`backend/engine.py` is the validation and slot layer. `backend/main.py` handles HTTP and provider failures. `frontend/src/main.tsx` defines React Router routes; `LandingPage.tsx` introduces the product and `Workspace.tsx` holds the review workflow. FastAPI serves both page routes, including direct workspace reloads, without masking unknown API endpoints. No fuzzy quote matching is used: exact source matches are required.

The frontend uses Tailwind CSS 4 and locally owned shadcn/ui components in `frontend/src/components/ui`. Shared cream/green tokens live in `theme.css`; page styling lives in `landing.css` and `workspace.css`. Leaving an unsaved workspace through an app link opens a confirmation dialog. Closing or reloading the browser still uses the browser's standard unsaved-work safeguard.

## Verification

```powershell
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
cd frontend
npm test
npm run build
```

Backend tests exercise provenance, negation, conditional language, input/body limits, provider retry/quota failures and local mode. Twenty synthetic live requests were evaluated; final recorded responses pass 94 selected checks after validation fixes. See `docs/LABEL_EVALUATION.md` for baseline failures, quota interruptions and the distinction between live calls and replayed validation. Broader model-quality evaluation, real-user feedback and deployment checks remain pending. See `docs/ROUND2_PLAN.md` and `docs/ROUND2_SUBMISSION.md`.

## Privacy and limitations

The application does not store request bodies server-side or use analytics. The operational ledger (SQLite locally, Upstash Redis for Vercel) stores usage counters, token totals and daily pseudonymous client identifiers, never request text or the AI key. Gemini mode transmits the request to Google; its service terms and retention policies apply. Avoid confidential material in testing. Uvicorn access logging is disabled in provided run commands. Browser saving uses unencrypted localStorage on this browser profile; it is unsuitable for sensitive content. Downloaded files are user-managed. Google Fonts is an external font request, with system fonts as fallback.

Exact quotes demonstrate provenance, not semantic correctness. Context rules are deliberately conservative within a sentence and can still over-label ambiguous clauses. Clear exclusions are retained as confirmed exclusions and kept out of the deliverables checklist. Individual decision templates preserve unanswered details within partially known categories. Contradiction detection relies on model interpretation; sophisticated contradictions can be missed. Model errors, provider availability and quota limits remain possible. Source text is not truncated or normalised before verification, preserving offsets. The local reviewer is a limited development aid, not an AI replacement.

This build is local only. Persistent request/provider-call limits, an estimated-spend cutoff, output-token caps and production startup checks are implemented. See `docs/DEPLOYMENT_PREP.md` for defaults, privacy, proxy/persistent-volume requirements and observed checks. The spend estimate is not a guaranteed provider billing cap. The selected free-hosting target is Vercel + Upstash; see docs/VERCEL_UPSTASH.md for local checks and the remaining live deployment checks. Nothing has been deployed.

## AI assistance disclosure

OpenAI Codex assisted with planning, source code, UI styling, tests and documentation. Gemini is the runtime extraction provider. React, React Router, Vite, Tailwind CSS, Radix UI, shadcn/ui, FastAPI, Pydantic, httpx and Lucide are external dependencies or component sources. Figma Community landing pages informed the layout direction; no template assets or layouts were imported. Participant contribution statements must distinguish assisted implementation from personal review, testing and decisions. Do not claim research, test metrics or deployment that has not happened.

## Label evaluation and review tests

```powershell
python -X utf8 -m backend.evaluate_labels --output tmp/labels-new.json --delay 4
cd frontend
npm test
```

Live evaluation calls Gemini using the local key. It is opt-in, uses only synthetic fixtures, and may hit quota limits. `--resume` retries only failed requests from an existing result file. Review decisions use the local `/api/compose` endpoint and make no model calls. Older saved drafts remain readable; rerun analysis to enable review controls on drafts without extraction metadata.

## Persistence, recovery and keyboard checks

The workflow pass includes versioned/validated saved drafts, dirty-state protection, clipboard fallback, safe downloads, actionable API errors, keyboard tabs and phone layout checks. See `docs/WORKFLOW_VALIDATION.md` for observed browser/file results, fault injection and remaining device/accessibility limits. The optional QA harness runs separately on loopback port 8001 and is never imported by the production app.

## Fresh Round 2 quality evaluation

Twelve new synthetic requests were evaluated with real AI calls before and after fixes. Selected checks improved from 62/71 to 71/71; three final live spot checks and a local HTTP analysis call also passed. Fixes cover non-software applicability, fee instalments, explicit failure behaviour, mixed-language exclusions, readable brief fragments and shorter individual questions. That milestone passed 69 backend and 14 frontend tests; deployment preparation expanded the backend suite to 121. See `docs/FRESH_EVALUATION.md` for recordings, replay distinctions and remaining limitations; these checks are not a general accuracy score or independent user research.
