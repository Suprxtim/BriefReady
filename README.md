# BriefReady

**Clarity before commitment.**

BriefReady helps freelancers and small teams turn informal client requests into evidence-backed project briefs. See what is explicitly stated, what needs clarification and which decisions are missing, then edit a brief, check deliverables and prepare the next client conversation.

**[Open BriefReady](https://brief-ready-six-drab.vercel.app/) · [Try a sample request](https://brief-ready-six-drab.vercel.app/workspace?example=guided) · [Review your own request](https://brief-ready-six-drab.vercel.app/workspace)**

![BriefReady preview showing confirmed, unclear, and missing requirements](frontend/public/assets/briefready-share-v1.png)

## Try the guided sample

1. Open [the guided workspace](https://brief-ready-six-drab.vercel.app/workspace?example=guided). Choose **View sample results** to see recorded output without using AI, or **Review sample** to work through a live review.
2. In **Review**, open **Ambiguity Explorer** on the booking requirement. Compare an enquiry form with instant reservations and add a question if it would help clarify scope.
3. In **Refine**, choose **Check edge cases**. Use **Scenario Stress Test** to review cases such as a class reaching capacity. Add relevant questions or dismiss scenarios you do not need.
4. In **Refine**, choose **Update from a client reply**, then **Load sample follow-up** and **Review follow-up**. Approve or reject each proposal and select a replacement where applicable. After applying changes, compare the earlier and updated wording and review any rejected proposals.

The live guide includes next-step and skip controls. The recorded results are read-only.

## How it works

1. **Paste the original request.** Its wording stays intact beside the review.
2. **Inspect the evidence.** Select a quoted item to highlight its exact source.
3. **Review the decisions.** Confirm, flag uncertainty, omit an item or mark a missing decision not applicable. Actions can be undone.
4. **Resolve open decisions.** Explore a vague requirement, test the brief against edge cases, or review a client follow-up.
5. **Share the draft.** Edit the brief and questions, check deliverables, then copy or download the result.
6. **Save only if you choose.** Draft saving is optional and local to the current browser.

| Label | Meaning |
| --- | --- |
| **Confirmed** | An explicit requirement or exclusion supported by a matching source quote. |
| **Unclear** | Relevant wording exists, but its meaning, conditions or interpretation need review. |
| **Missing** | A potentially relevant project decision has not been stated. There is no fabricated source quote. |

**Review the wording in context.** Exact quotes establish where a requirement came from. You decide whether the interpretation belongs in the brief.

![Live review showing status summaries and an exact source highlight on a synthetic request](docs/assets/review.jpg)

## Workspace features

| Feature | What you can do |
| --- | --- |
| Evidence-backed review | Follow exact quotes back to the request, prioritise missing decisions, and undo review decisions. |
| Ambiguity Explorer | Compare plausible meanings of an unclear requirement, see how each could affect scope, and add a focused client question. |
| Scenario Stress Test | Surface edge cases in reviewed requirements, such as a class reaching capacity, and decide which questions to ask. |
| Brief Reconciliation | Review a client reply, approve or reject each proposed update, and compare the old and new wording while retaining earlier evidence. |
| Client questions | Edit and copy the list. Suggestions from either review tool flag similar wording before you add them. |
| Brief and deliverables | Edit the brief, track checklist items, and copy or export your work as Markdown. |
| Draft recovery | Save and restore a draft on the current browser. Failed AI requests preserve the open draft for retry. |

## Architecture

```mermaid
flowchart LR
    Browser["React workspace"] -->|Analyze request| API["FastAPI"]
    API --> Limits["Reserve usage allowance"]
    Limits --> AI["Structured AI responses"]
    AI --> Validate["Pydantic + exact evidence checks"]
    Validate --> Assemble["Decision slots + brief assembly"]
    Assemble --> Browser
    Browser -->|Review decision| Compose["Compose endpoint: no AI call"]
    Compose --> Validate
```

AI proposes requirements and labels. Server-side code validates the response and exact source spans, applies evidence and uncertainty rules, identifies relevant open decisions and assembles the brief. The same API also generates interpretations and edge cases from reviewed evidence. Reviewing a client reply uses the analysis endpoint. Applying approved updates uses `/api/compose`, which keeps earlier evidence traceable without calling the model again. Manual brief and question edits remain in the browser and survive review updates.

| Layer | Implementation |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router |
| UI | Tailwind CSS 4, shadcn/ui, Radix UI, Lucide |
| Backend | FastAPI, Pydantic, httpx |
| Runtime AI | Structured JSON responses validated against server-side schemas |
| Hosting | Vercel, with the frontend and API on one origin |
| Usage protection | Upstash Redis in production; SQLite for local development |
| Draft storage | Optional browser `localStorage`; user-managed Markdown exports |

Redis and SQLite store **operational usage metadata**, not project requests or saved briefs.

## Run locally

Use **Python 3.13** and **Node.js 24** for the verified development/test setup. A Gemini API key is needed for AI analysis; a deliberately limited local review mode is available without one.

### 1. Clone the repository

```bash
git clone https://github.com/Suprxtim/BriefReady.git
cd BriefReady
```

### 2. Set up the backend

**Windows PowerShell**

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

**macOS / Linux**

```bash
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
if [ ! -f .env ]; then cp .env.example .env; fi
```

For AI reviews, open `.env` and set `GEMINI_API_KEY`. Keep the key server-side in the gitignored `.env` file. `GEMINI_MODEL` must name a model available to your account that supports structured output. Leave the key blank to use the default limited local review mode or explore the recorded sample results.

### 3. Build and stage the frontend

From the repository root, with the Python environment active:

```bash
cd frontend
npm ci
npm run build
cd ..
python -c "from scripts.build_vercel import stage_frontend; stage_frontend()"
```

The staging helper copies the compiled frontend into generated `public/` and `backend/web/` directories. **Repeat this build-and-stage step after frontend changes** when using FastAPI to serve the app. Otherwise an older staged UI may still be served.

### 4. Start BriefReady

```bash
python -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000 --no-access-log
```

Open **http://127.0.0.1:8000/** or **http://127.0.0.1:8000/workspace**.

Check [local readiness](http://127.0.0.1:8000/api/ready) if the workspace cannot connect. Readiness checks the app and usage store without spending an AI call.

If port 8000 is occupied, choose another port with `--port 8002`. The Windows `start.ps1` shortcut is also available after dependencies are installed; it builds only when no frontend build exists, so it is not a substitute for rebuilding updated frontend code.

### Frontend development with hot reload

Start the backend as above. In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. Its `/api` proxy targets `127.0.0.1:8000`; keep the backend on that port for this workflow or change the proxy in `frontend/vite.config.ts`.

### Local review mode

With no AI key and `ALLOW_LOCAL_MODE=true`, the workspace shows **Local review** and labels locally extracted requirements as **Unclear**. Live interpretations, scenario generation, and follow-up analysis require AI. Recorded sample results are available in either mode. Set `ALLOW_LOCAL_MODE=false` to require AI for request analysis.

## Configuration

[`.env.example`](.env.example) defines local settings; [`.env.vercel.example`](.env.vercel.example) is the production reference. Both contain placeholders rather than real credentials.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Server-side extraction credentials and model selection. |
| `ALLOW_LOCAL_MODE` | Allow the limited local reviewer; use `false` in production. |
| `AI_ENABLED` | Pause or enable AI calls. |
| `USAGE_BACKEND` | `sqlite` locally; `upstash` on Vercel. |
| `USAGE_DB_PATH` | Local SQLite usage-ledger location. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Production Redis REST access. |
| `USAGE_CLIENT_SALT` / `USAGE_KEY_NAMESPACE` | Stable production client-pseudonymisation secret and ledger namespace. |
| `APP_ENV` / `APP_ALLOWED_HOSTS` | Production startup checks and explicit host allowlist. |
| `API_*`, `AI_GLOBAL_*`, `AI_CLIENT_DAILY_CALLS` | Request and provider-call allowances. |
| `AI_DAILY_BUDGET_USD` / `AI_MAX_OUTPUT_TOKENS` | Estimated-spend cutoff and per-response output cap. |

Each provider attempt, including a retry, consumes allowance. The spend cutoff uses configured planning rates and conservative reservations; **it is not a guaranteed provider billing cap**. AI service and hosting availability/quotas still apply.

## Deploy on Vercel with Upstash

The public deployment uses the repository root and Vercel's **FastAPI** preset. `pyproject.toml` declares the Python runtime dependencies and build command; `uv.lock` and the frontend lockfile capture dependency resolution.

1. Create an Upstash Redis database and obtain its writable REST URL/token.
2. Import the repository into Vercel with root directory `./`.
3. Add server-only variables from `.env.vercel.example`, including a stable random `USAGE_CLIENT_SALT`, `APP_ENV=production`, `ALLOW_LOCAL_MODE=false` and `USAGE_BACKEND=upstash`.
4. Retain the checked-in build configuration and rewrites. The build runs `scripts/build_vercel.py` to compile, scan and stage frontend assets.
5. Set `AI_ENABLED=false` for the first deployment. Open `/`, `/workspace`, and `/api/ready`. Once those checks pass, set `AI_ENABLED=true`, redeploy, and verify a synthetic request in the workspace.

Add custom domains to `APP_ALLOWED_HOSTS` without a scheme or port. Exact valid Vercel deployment hostnames are added automatically. Keep the production namespace and salt stable across releases; changing them can reset operational allowances.

See [Vercel/Upstash implementation notes](docs/VERCEL_UPSTASH.md) and [deployment protection details](docs/DEPLOYMENT_PREP.md) for architecture, storage and verification history.

## API overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Report configured review mode; does not verify AI credentials. |
| `GET /api/ready` | Check application/storage readiness; does not perform an AI review. |
| `POST /api/analyze` | Analyse a 10-12,000-character source request; whitespace-only or too-short text is rejected. |
| `POST /api/compose` | Apply review decisions to an existing extraction without another AI call. |
| `POST /api/explore-ambiguity` | Generate hypothetical interpretations and a question for a selected unclear requirement with source evidence. |
| `POST /api/stress-test` | Generate hypothetical edge cases and client questions from reviewed requirements. |

Review endpoints enforce same-origin browser access, body-size limits and usage allowances. Local FastAPI docs are available at `/docs`; production API documentation routes are disabled.

## Testing and evaluation

With the backend virtual environment active, run these commands from the repository root. The frontend build runs first because backend routing tests use the compiled assets.

```bash
python -m pip install -r backend/requirements-dev.txt
cd frontend
npm ci
npm run build
npm test
cd ..
python -m pytest backend/tests -q
python scripts/check_secrets.py
```

Automated tests cover evidence validation, review decisions, follow-up reconciliation, both AI review tools, draft persistence, exports, usage limits and serverless routing. Tests use fixtures or mocked AI responses. The guided sample workflow was also checked on the live deployment with real AI calls.

Live evaluation is a separate, opt-in command that consumes provider allowance:

```bash
python -X utf8 -m backend.evaluate_labels --cases backend/tests/fresh_cases.json --output tmp/fresh-evaluation.json --delay 4
```

Keep evaluation inputs synthetic. Methods and results are available in the [label evaluation](docs/LABEL_EVALUATION.md), [fresh evaluation](docs/FRESH_EVALUATION.md), [workflow validation](docs/WORKFLOW_VALIDATION.md) and [AI recovery checks](docs/AI_ERROR_RECOVERY.md).

## Privacy and current limitations

- The application does not persist project request bodies or AI outputs server-side. The usage ledger stores counters, token totals and daily pseudonymous client identifiers rather than raw addresses or project text.
- AI analysis sends requests to Google's Gemini service. Its service terms and data policies apply; avoid confidential client material.
- Browser saves use unencrypted `localStorage` on the current browser profile. There are no accounts, cloud project history or cross-device sync. Export important drafts before clearing browser data.
- Quotes establish where wording came from; interpretation and applicability can still be wrong. Complex contradictions and unusual projects may require manual correction.
- Provider errors, timeouts and quotas can prevent a new review. Recovery preserves the open request and draft, but unsaved work is not automatically persisted across a refresh.
- The product does not send messages to clients. Users decide what to copy or share.
- Broad real-user studies, physical-device coverage and screen-reader verification remain incomplete. Google Fonts is an external font request, with system fonts as fallback.

## Repository map

```text
backend/
  main.py              API, provider integration and static frontend routes
  engine.py            Evidence checks, decision slots and brief assembly
  review.py            Human review actions and recomposition
  ambiguity.py         Interpretation prompt and response schema
  scenarios.py         Stress-test prompt and response schema
  limits.py            Local operational usage protection
  redis_limits.py      Shared Upstash usage protection
  tests/               Regression tests, fixtures and local QA harness
frontend/
  src/                 Landing page, workspace and UI components
  tests/               Unit and DOM interaction tests
scripts/               Build staging, production smoke checks and secret scanning
docs/                  Implementation and evaluation records
```

`backend/web/`, `public/`, `frontend/dist/`, local ledgers, `.env` and temporary files are generated or private and remain gitignored.

## License

Released under the [MIT License](LICENSE).
