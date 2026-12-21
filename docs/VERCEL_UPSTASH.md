# Vercel + Upstash: local preparation

Status: implemented and checked locally. No accounts, databases, Vercel projects, deployments or public URLs were created. No source or credentials were uploaded. No new live AI calls were made during this migration.

## Architecture

Vercel's native FastAPI integration loads `backend.main:app` using `pyproject.toml`. Its project dependencies declare the complete runtime pins; `uv.lock` records their resolution. A regression check keeps them synchronized with `backend/requirements.txt`, also referenced by the root requirements file. Python is pinned to the verified 3.13 minor version. The build script installs/builds the locked frontend and stages compiled files in ignored `public/`. Vercel serves public files from its CDN; explicit homepage/workspace rewrites leave API routes and API 404s intact. `vercel.json` applies security headers to CDN responses, immutable caching to hashed assets, and HTML revalidation. The Python bundle excludes secrets, local data, tests, recordings and frontend source/assets.

Production selects `USAGE_BACKEND=upstash`. Local development retains `USAGE_BACKEND=sqlite`. Vercel mode refuses SQLite instead of creating temporary counters. Browser project saving stays unchanged. Redis stores operational usage metadata, never project messages, drafts, AI output, the AI key or raw client addresses.

The build also creates an ignored `backend/web/` runtime copy, explicitly included in the Python function. FastAPI serves this copy for `/`, `/workspace`, `/workspace/`, `/index.html` and `/assets/*` if the request reaches the function rather than the CDN. The `/index.html` route is essential because internal rewrites use their destination path. No frontend source or secrets are included in this copy.

[FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi), [Python runtime](https://vercel.com/docs/functions/runtimes/python), [Upstash REST API](https://upstash.com/docs/redis/features/restapi).

## Shared usage controls

One atomic Lua script checks/increments each request allowance. Another checks/reserves all provider call and estimated-spend allowances before dispatch. Independent instances cannot race past these reservations. Every provider attempt, including a retry, counts. Finalization is idempotent and can increase the charge for reported usage; it never refunds uncertain attempts. Network errors are not automatically retried, since an unknown reservation outcome must not trigger AI.

Scripts use Redis server time and reject disagreement about the UTC day. Request windows expire after two minutes, attempt metadata after eight days and aggregate daily/client counters after nine days. Client identifiers are pseudonymous and rotate daily using a stable secret salt. Only counters, hashes and token totals enter Redis command bodies; credentials are sent in authorization headers, never URLs.

Keep eviction **disabled**, which is Upstash's default. Otherwise removed quota keys could reset allowances. Storage exhaustion then blocks operations. Clearing the database, changing its namespace or switching databases resets limits; changing the salt resets client identity. Keep the production namespace and salt stable across instances/releases. [Eviction behaviour](https://upstash.com/docs/redis/features/eviction).

The dollar allowance remains an estimated-spend cutoff, not a guaranteed provider billing cap. Verify the model's prices and provider-side quotas before release. Free hosting does not make separate AI usage free. Shared public IPs share the client allowance, and Lua's internal Redis operations also consume command quota.

## Configure later, when deployment is authorised

`.env.vercel.example` is the full reference and contains no credentials. Do not overwrite the working local `.env`.

1. Create an Upstash Redis database on its **Free** plan, with eviction disabled and near the chosen Vercel function region. Use its writable REST URL/token, not the read-only token.
2. Import this repository into Vercel at its root using the FastAPI preset. Keep the checked-in build settings; do not select the nested frontend as project root.
3. Enter server-only AI credentials, Upstash credentials, `APP_ENV=production`, `ALLOW_LOCAL_MODE=false`, `USAGE_BACKEND=upstash`, the usage/pricing settings and a stable random `USAGE_CLIENT_SALT`. Generate the salt privately with `python -c "import secrets; print(secrets.token_urlsafe(32))"`, then enter it directly in hosting settings rather than chat/Git.
4. Keep a single production namespace. Keep preview AI paused (`AI_ENABLED=false`) until deliberately tested; separate namespaces sharing an AI key can multiply its effective allowance.
5. Add custom domains to `APP_ALLOWED_HOSTS` without schemes/ports. Exact valid system-provided `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL` hosts are added automatically; no broad `*.vercel.app` allowance is used.
6. Initially keep AI paused. Check public pages, `/api/ready`, logs, build exclusions and protection settings, then enable one synthetic AI review. Readiness verifies connectivity, not writable permissions or provider credentials.

Only Vercel mode trusts the platform's `x-vercel-forwarded-for` header; missing/invalid identity blocks API requests. Outside Vercel, the application uses the normal ASGI peer and ignores that header. Do not reuse this mode behind another untrusted gateway. [Vercel request headers](https://vercel.com/docs/headers/request-headers).

## Local verification

```powershell
python -m pip install -r backend/requirements-dev.txt
python scripts/build_vercel.py
python -m pytest backend/tests -q
python scripts/production_smoke.py
python scripts/check_secrets.py
cd frontend
npm test
```

- 123 backend and 14 frontend tests passed on the verified Python 3.13 environment.
- Complete locked frontend build/staging passed, with no detected credential values in either output directory. Cleanup refuses symlinks/junctions and unrelated unmarked public folders.
- `vercel.json` passed the published configuration schema. This checks configuration fields, not Vercel's final generated routing bundle.
- Shared-instance tests execute the actual Lua through a local REST adapter and fakeredis/Lua. Racing requests, call caps, budgets, expiry, non-refunding/idempotent finalization, clock-day disagreement and malformed/network failures are covered. These are emulator tests, not live Upstash tests.
- API tests combine real validation/composition with mocked AI and emulated shared Redis. Exhausted global allowance blocks more AI while compose remains usable; outages block AI before dispatch.
- SQLite production smoke checks still pass across restart. Secret scanning covers tracked files, Git history, both output directories, and local/process-environment AI/Redis/salt values. Secret files, `.vercel/`, generated public files and ledgers stay ignored.

## Required deployment verification

Real Upstash URL/token, writable permissions, service-side Lua/TTL behaviour, eviction settings and free-plan limits still need checking against the actual database. Vercel's platform packaging/build and public CDN/API routing need verification once a project is linked. Local compilation/schema checks and emulator tests do not prove those facts.

After that, test from another device: landing and direct workspace reload, review/source labels, recomposition, editing, save/restore, copy/export and useful quota errors. Ensure judges can access the product without deployment protection. Add only the verified public link to the Round 2 PDF.

The earlier Docker/persistent-disk setup in `DEPLOYMENT_PREP.md` remains an alternative, not the selected free-hosting route.

## First deployment build correction

The initial Vercel build selected `pyproject.toml`, which previously contained only platform settings. It did not install the dependencies in the separate requirements file, and the build script failed while importing `dotenv`. Runtime dependencies are now declared in the selected manifest, with a uv lockfile and a manifest/pins consistency test. A clean `uv sync` installed all runtime dependencies; importing the build helper and backend, and running the full frontend build/staging script from that clean environment passed. Actual cloud build/runtime verification still follows redeployment.

The first successful deployment returned HTTP 200 for `/api/ready`, but homepage/workspace requests reached FastAPI as `/index.html` and returned 404. The function excluded both previous frontend output paths. The generated runtime copy and explicit HTML route fix this fallback. A regression test copies only backend runtime modules and the compiled web files into an isolated directory, then checks HTML routes, the referenced JS asset and an unknown API 404 without any `frontend/` source directory.
