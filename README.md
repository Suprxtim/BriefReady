# BriefReady

Clarity before commitment. An evidence-backed project brief workspace by ASTRA.

## Run locally on Windows

Requires Node.js 22+ and Python 3.11+.

```powershell
python -m pip install -r backend/requirements.txt
Copy-Item .env.example .env
# Edit .env in your editor. Set GEMINI_API_KEY; never commit the key.
.\start.ps1
```

Open http://127.0.0.1:8000. The server serves the compiled frontend and API on one origin.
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
- Editable brief and questions; checklist completion/removal; clipboard and Markdown export.
- Opt-in browser save, restore and delete. No account, database or automatic saving.
- Responsive layout, text status labels, focus states and reduced-motion support.

## Architecture

React + TypeScript → same-origin FastAPI → Gemini REST structured output → Pydantic → exact quote / sentence guards → individual decision templates → deterministic brief assembly on the server; user edits stay in the browser.

`backend/engine.py` is the validation and slot layer. `backend/main.py` handles HTTP and provider failures. `frontend/src/main.tsx` is the review workspace. No fuzzy quote matching is used: exact source matches are required.

## Verification

```powershell
python -m pytest backend/tests -q
cd frontend
npm run build
```

Backend tests exercise provenance, negation, conditional language, input/body limits, provider retry/quota failures and local mode. Six live Gemini scenarios and 32 provenance/scenario checks passed. Broader model-quality evaluation, real-user feedback and deployment checks remain pending. See `docs/ROUND2_PLAN.md` and `docs/ROUND2_SUBMISSION.md`.

## Privacy and limitations

The application does not store request bodies server-side or use analytics. Gemini mode transmits the request to Google; its service terms and retention policies apply. Avoid confidential material in testing. Uvicorn access logging is disabled in provided run commands. Browser saving uses unencrypted localStorage on this browser profile; it is unsuitable for sensitive content. Downloaded files are user-managed. Google Fonts is an external font request, with system fonts as fallback.

Exact quotes demonstrate provenance, not semantic correctness. Context rules are deliberately conservative within a sentence and can still over-label ambiguous clauses. Clear exclusions are retained as confirmed exclusions and kept out of the deliverables checklist. Individual decision templates preserve unanswered details within partially known categories. Contradiction detection relies on model interpretation; sophisticated contradictions can be missed. Model errors, provider availability and quota limits remain possible. Source text is not truncated or normalised before verification, preserving offsets. The local reviewer is a limited development aid, not an AI replacement.

This build is local only. Before public deployment add persistent cost/rate controls, verify model access and quotas, and run the deployment smoke checklist. The concurrency cap is per-process and is not public abuse protection. `Dockerfile` packages frontend and API for later deployment; it has not yet been built or deployed.

## AI assistance disclosure

OpenAI Codex assisted with planning, source code, UI styling, tests and documentation. Gemini is the planned runtime extraction provider. React, Vite, FastAPI, Pydantic, httpx and Lucide are external dependencies. No pre-existing product template was used. Participant contribution statements must distinguish assisted implementation from personal review, testing and decisions. Do not claim research, test metrics or deployment that has not happened.
