$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path -LiteralPath 'frontend/dist/index.html')) {
    Push-Location frontend
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
    Pop-Location
}
if (Test-Path -LiteralPath '.env') {
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --env-file .env --no-access-log
} else {
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
}
