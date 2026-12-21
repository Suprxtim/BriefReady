# Local deployment preparation

Status: prepared and tested locally; no hosting resources created, no deployment and no push. Docker is not installed on this machine, so the image itself has not been built, run or scanned.

## Usage and spend controls

The selected free-hosting route is now **Vercel + Upstash**, documented in `VERCEL_UPSTASH.md`. The persistent-disk instructions here describe the retained Docker/SQLite alternative. Serverless production uses shared Redis and needs neither a disk nor Docker.

| Setting | Default | Meaning |
| --- | ---: | --- |
| `API_ANALYZE_PER_MINUTE` | 3 | Review submissions per client address in a rolling minute |
| `API_COMPOSE_PER_MINUTE` | 30 | Non-AI recompositions per client in a rolling minute |
| `AI_GLOBAL_PER_MINUTE` | 10 | Provider attempts across all clients in a rolling minute |
| `AI_CLIENT_DAILY_CALLS` | 10 | Provider attempts per client per UTC day |
| `AI_GLOBAL_DAILY_CALLS` | 100 | Provider attempts across the app per UTC day |
| `AI_DAILY_BUDGET_USD` | 2 | Daily estimated-spend reservation allowance |
| `AI_MAX_OUTPUT_TOKENS` | 8192 | Output-token cap sent on each provider call |
| `AI_ENABLED` | true | Set false to pause provider calls while keeping review/edit/export available |

Every provider attempt reserves allowance before dispatch, including the one permitted retry. Failed requests, timeouts, missing usage metadata and invalid AI replies retain their reservation. Returned token counts, including reported thinking tokens, can increase the charge above the reservation; they never reduce it. Requests stop before another attempt when the call allowance or estimated-spend allowance is exhausted. A missing/unwritable/corrupt ledger blocks AI rather than resetting counters or silently continuing.

The reservation estimates input tokens from the complete JSON payload's UTF-8 length plus framing headroom and reserves the configured maximum output. Prices are configurable through `AI_INPUT_USD_PER_MILLION` and `AI_OUTPUT_USD_PER_MILLION`. Example rates 1 and 5 are conservative planning values, not quoted provider pricing. This is an application-side estimated-spend cutoff, not a guaranteed billing ceiling: token estimation, provider accounting, outstanding requests, prices, other apps sharing the same key and multiple deployments can affect the final bill. Verify the chosen model's prices and provider-side quotas before release. [Provider token documentation](https://ai.google.dev/gemini-api/docs/tokens), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [generation configuration](https://ai.google.dev/api/generate-content).

Rate-limit responses include a useful message and `Retry-After`. The existing frontend preserves requests and drafts when an API call fails. Shared public IPs share a client allowance; this is abuse control rather than user authentication. Distributed abuse can exhaust the global allowance, so hosting edge controls should also be configured before public release.

## Persistence and privacy

SQLite stores only timestamps, daily pseudonymous client identifiers, counters, token totals and attempt outcomes. It never stores request/response text or the AI key. IP addresses are transformed with a persistent random key and a UTC-day component before storage. Request-window rows are pruned after a minute; attempt rows are retained for up to eight days and pruned on API activity. These operational counters are separate from the optional project draft saved in the browser.

`USAGE_DB_PATH` defaults to ignored `var/usage.sqlite3` locally. Production requires an explicit absolute path on a writable **persistent volume**. Restarting the process preserves allowances. Replacing/deleting the database or starting a new replica with a separate database resets that replica's history. Use one instance and one worker for the initial release; do not deploy this ledger to ephemeral/serverless storage or scale to independent instances. A shared quota service is needed before multi-instance deployment.

## Production configuration

Use `.env.production.example` as a configuration reference. Keep `.env` unchanged and supply real values through the hosting platform's secret/environment settings when deploying later.

- `APP_ENV=production`, `ALLOW_LOCAL_MODE=false`, and a server-only `GEMINI_API_KEY` are required. Production disables interactive API docs/schema routes.
- Set `APP_ALLOWED_HOSTS` to the exact public hostname, plus `127.0.0.1,localhost` for readiness probes. Do not include schemes, ports or wildcards.
- Set `USAGE_DB_PATH` to the persistent volume, with write permissions for the container's non-root `appuser`.
- Set and verify both token prices, the model, the daily budget and call limits. Set provider-side quotas/restrictions for this project's key. A dedicated key/project avoids other workloads sharing its allowance.
- The server reads the client address supplied by ASGI; it does not parse forwarded headers itself. Configure Uvicorn's `FORWARDED_ALLOW_IPS` only for the actual hosting proxy addresses. Do not trust arbitrary forwarded headers. Ensure direct traffic cannot bypass the trusted proxy. Choose this configuration with the hosting provider.
- Serve HTTPS at the hosting proxy, forward the correct scheme/host, and configure its request-size, time and traffic limits. Same-origin browser checks reject cross-site requests; they are not authentication or protection against direct API clients.

Startup rejects missing configuration, local fallback, wildcard hosts, a relative ledger path, an excessive output cap, a missing frontend build or an unusable ledger. `/api/health` is liveness; `/api/ready` verifies startup prerequisites and ledger access. Readiness does not make a paid AI call or prove provider credentials/quota availability.

The multi-stage Dockerfile uses the frontend lockfile and pinned Python runtime dependencies, runs one worker as a non-root user, includes a readiness health check and copies only backend runtime modules plus compiled assets. Test fixtures, evaluation recordings, environment files and local ledgers are excluded. The base-image tags are not immutable digests; resolve/pin and scan the chosen image when Docker is available.

## Local checks completed

- Fresh dependency installation, all 92 backend tests and `pip check` passed on Python 3.13, matching the container's minor version. Tests also passed on Python 3.14 before final dependency patches; the final runtime verification used 3.13.
- 14 frontend tests and the production frontend build passed.
- Python runtime audit initially flagged AnyIO, Certifi and Starlette. Pins were updated to 4.14.2, 2026.10.18 and 1.3.1. A repeat `pip-audit` reported no known vulnerabilities. `npm audit --omit=dev` reported no vulnerabilities. These are advisory-database results, not guarantees; image and build-tool auditing remain release checks.
- The production smoke script ran the real server on loopback with a fake key and AI paused. SPA routes/assets, readiness, hidden docs/environment paths, allowed hosts, compose, paused AI and request limits across a server restart passed. No provider call was made by that script.
- A separate real AI request through the restarted local application succeeded with the 8192 output-token cap and ledger active. It retained the original source, five confirmed items and the payment exclusion. The workspace and landing page loaded under the new security policy without observed browser console errors.
- Secret scanner passed over tracked files, Git history and the compiled frontend without printing matches or key values. `.env`, environment variants and operational ledgers remain ignored. Only empty environment examples are tracked. Pattern scanning can miss unknown credential formats; repeat it before release.

```powershell
python -m pip install -r backend/requirements-dev.txt
cd frontend
npm ci
npm test
npm run build
cd ..
python -m pytest backend/tests -q
python scripts/check_secrets.py
python scripts/production_smoke.py
```

`production_smoke.py` uses a disposable ledger and does not modify `.env` or publish a port beyond loopback. Live evaluation scripts also use the provider budget guard now; large intentional evaluations need deliberately configured allowances and will otherwise stop at the default client/day limit.

## Release checks still required

1. Choose a single-instance host with persistent storage; configure the real hostname, trusted proxy, HTTPS, key restrictions and provider quotas.
2. Build/run the container, verify non-root volume permissions and health checks, and audit its image/build dependencies.
3. Confirm model availability and output quality with a synthetic live review on the hosted configuration, including its output cap and budget ledger.
4. Use the public link from a separate device: landing → workspace → review → edit → save/restore → copy/export. Exercise rate/budget messages without consuming the whole judge allowance.
5. Repeat secret/dependency scans; add the verified public link and limitations to the Round 2 PDF. Keep the repository and app release in sync.
