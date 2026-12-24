# BriefReady

**Clarity before commitment.**

BriefReady helps freelancers and small teams turn informal client requests into evidence-backed project briefs. See what is explicitly stated, what needs clarification and which decisions are missing, then edit a brief, check deliverables and prepare the next client conversation.

**[Open BriefReady](https://brief-ready-six-drab.vercel.app/) · [Launch the workspace](https://brief-ready-six-drab.vercel.app/workspace)**

Built by **ASTRA · Supratim Haldar**, a solo project for **CodeWarriors India 2026**.

![BriefReady's deployed cream-and-green landing page](docs/assets/landing.jpg)

## How it works

1. **Paste the original request.** Its wording stays intact beside the review.
2. **Inspect the evidence.** Select a quoted item to highlight its exact source.
3. **Review the decisions.** Confirm, flag uncertainty, omit an item or mark a missing decision not applicable. Actions can be undone.
4. **Make the draft useful.** Edit the brief and questions, check deliverables, then copy or download the result.
5. **Save only if you choose.** Draft saving is optional and local to the current browser.

| Label | Meaning |
| --- | --- |
| **Confirmed** | An explicit requirement or exclusion supported by a matching source quote. |
| **Unclear** | Relevant wording exists, but its meaning, conditions or interpretation need review. |
| **Missing** | A potentially relevant project decision has not been stated. There is no fabricated source quote. |

**Exact quotes verify provenance, not interpretation.** Check context and applicability before treating a draft as agreed scope.

![Live review showing status summaries and an exact source highlight on a synthetic request](docs/assets/review.jpg)

## What is available

- AI-assisted requirement extraction with structured response validation.
- Exact quote checks, source highlighting and a separate area for unverified evidence.
- Conservative handling of vague wording, conditional scope, negation and explicit exclusions.
- Project-sensitive missing-decision checks and prioritised clarification questions.
- Reversible human review actions, with original evidence and reviewer attribution preserved.
- Editable project brief and questions, plus a deliverables checklist with completion and removal controls.
- Clipboard copying, a manual-copy fallback and Markdown export.
- Optional browser save, restore and delete, with unsaved-work safeguards.
- Clear AI failure messages, bounded retries and cooldowns that preserve the existing request and draft on failure.
- Separate landing page and workspace, interactive examples, a product walkthrough, responsive layouts and reduced-motion support.

The public build uses the cream-and-green design on `main`.

## Architecture

```mermaid
flowchart LR
    Browser["React workspace"] -->|Analyze request| API["FastAPI"]
    API --> Limits["Reserve usage allowance"]
    Limits --> AI["Gemini structured extraction"]
    AI --> Validate["Pydantic + exact evidence checks"]
    Validate --> Assemble["Decision slots + brief assembly"]
    Assemble --> Browser
    Browser -->|Review decision| Compose["Compose endpoint: no AI call"]
    Compose --> Validate
```

AI proposes requirements and labels. Server-side code checks the schema and exact source spans, applies evidence/uncertainty guards, identifies relevant open decisions and assembles the brief. Human review updates use `/api/compose` without another model request. Manual brief and question edits remain in the browser and survive review updates.

| Layer | Implementation |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router |
| UI | Tailwind CSS 4, shadcn/ui, Radix UI, Lucide |
| Backend | FastAPI, Pydantic, httpx |
| Runtime AI | Google Gemini API with structured JSON output |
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

Open `.env` in your editor and set `GEMINI_API_KEY`. Keep it server-side; do not use a `VITE_` prefix or commit the file. `GEMINI_MODEL` must name a model available to your account that supports the application's structured output.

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

With no AI key and `ALLOW_LOCAL_MODE=true`, the app explicitly identifies itself as **Local review**. It uses limited sentence/word checks and keeps extracted requirements Unclear rather than pretending they were confirmed by AI. Set `ALLOW_LOCAL_MODE=false` to require AI. Provider failures never silently switch an AI review to local mode.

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
5. Keep AI paused initially, check public routes/readiness, then enable AI and verify a synthetic request.

Add custom domains to `APP_ALLOWED_HOSTS` without a scheme or port. Exact valid Vercel deployment hostnames are added automatically. Keep the production namespace and salt stable across releases; changing them can reset operational allowances.

See [Vercel/Upstash implementation notes](docs/VERCEL_UPSTASH.md) and [deployment protection details](docs/DEPLOYMENT_PREP.md) for architecture, storage and verification history.

## API overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Report configured review mode; does not verify AI credentials. |
| `GET /api/ready` | Check application/storage readiness; does not perform an AI review. |
| `POST /api/analyze` | Analyse a 10-12,000-character source request; whitespace-only or too-short text is rejected. |
| `POST /api/compose` | Apply review decisions to an existing extraction without another AI call. |

Review endpoints enforce same-origin browser access, body-size limits and usage allowances. Local FastAPI docs are available at `/docs`; production API documentation routes are disabled.

## Testing and evaluation

With the backend virtual environment active:

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
cd frontend
npm test
npm run build
cd ..
python scripts/check_secrets.py
```

Latest verified `main` results: **134 backend tests and 27 frontend tests passed**. Frontend tests include 17 unit tests and 10 DOM interaction tests. The production build passes, with a Vite advisory that the main JavaScript chunk is slightly above 500 kB before gzip.

Tests cover evidence checks, negation/conditions, review actions, edit preservation, persistence, export helpers, provider failure classifications, cooldowns, usage limits, Redis-script behavior through an emulator and serverless routing. Automated tests use recorded responses or mocked provider calls; they do not make live AI requests.

Recorded quality evaluation includes 20 synthetic requests and a later set of 12 distinct requests. On the latter set, selected checks improved from **62/71 to 71/71** after prompt/validation changes. These are targeted regression checks, **not an independently measured accuracy rate**. A subsequent live deployed request also verified the source-review-brief-question workflow.

Live evaluation is a separate, opt-in command that consumes provider allowance:

```bash
python -X utf8 -m backend.evaluate_labels --cases backend/tests/fresh_cases.json --output tmp/fresh-evaluation.json --delay 4
```

Keep evaluation inputs synthetic. See [label evaluation](docs/LABEL_EVALUATION.md), [fresh evaluation](docs/FRESH_EVALUATION.md), [workflow validation](docs/WORKFLOW_VALIDATION.md) and [AI recovery checks](docs/AI_ERROR_RECOVERY.md) for methods and limits. These reports describe their respective milestones; earlier local-only notes are historical, while current status and live links appear above.

## Privacy and current limitations

- The application does not persist project request bodies or AI outputs server-side. The usage ledger stores counters, token totals and daily pseudonymous client identifiers rather than raw addresses or project text.
- AI analysis sends requests to Google's Gemini service. Its service terms and data policies apply; avoid confidential client material.
- Browser saves use unencrypted `localStorage` on the current browser profile. There are no accounts, cloud project history or cross-device sync. Export important drafts before clearing browser data.
- Quotes establish where wording came from; interpretation and applicability can still be wrong. Complex contradictions and unusual projects may require manual correction.
- Provider errors, timeouts and quotas can prevent a new review. Recovery preserves the open request and draft, but unsaved work is not automatically persisted across a refresh.
- The product does not send messages to clients. Users decide what to copy or share.
- Broad real-user studies, physical-device coverage and screen-reader verification remain incomplete. Google Fonts is an external font request, with system fonts as fallback.

## Round 3 roadmap

These are planned capabilities, not completed Round 2 features:

1. **Brief Reconciliation** - accept a follow-up client reply, propose updates to affected requirements, preserve earlier evidence and let the user approve or reject each change.
2. **Ambiguity Explorer** - offer two or three hypothetical interpretations of selected unclear requirements, explain scope implications and suggest a focused client question.
3. **Scenario Stress Test** - suggest a small set of relevant edge cases, turn them into questions about unresolved rules and allow dismissal without adding them to confirmed scope.

## Repository map

```text
backend/
  main.py              API, provider integration and static frontend routes
  engine.py            Evidence checks, decision slots and brief assembly
  review.py            Human review actions and recomposition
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

## Tools, credits and license

Runtime AI: **Google Gemini API**. Development tooling: **OpenAI Codex**. Interface foundations include shadcn/ui, Radix UI and Lucide. Figma Community, React Bits and 21st.dev informed selected layout and interaction ideas; the current preview/spotlight treatments use project-owned implementations rather than imported template artwork.

Released under the [MIT License](LICENSE).
