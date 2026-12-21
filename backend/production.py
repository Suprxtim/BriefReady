"""Startup validation shared by the server and offline deployment preflight."""
import os
from pathlib import Path
from .limits import Policy, get_ledger

ROOT=Path(__file__).resolve().parents[1]


def validate_production():
    if os.getenv('APP_ENV','development')!='production': return
    required=['GEMINI_API_KEY','USAGE_DB_PATH','APP_ALLOWED_HOSTS','AI_INPUT_USD_PER_MILLION','AI_OUTPUT_USD_PER_MILLION']
    missing=[name for name in required if not os.getenv(name,'').strip()]
    if missing: raise RuntimeError('Missing production configuration: '+', '.join(missing))
    if os.getenv('ALLOW_LOCAL_MODE','true').lower()!='false':
        raise RuntimeError('Production requires ALLOW_LOCAL_MODE=false.')
    if not Path(os.environ['USAGE_DB_PATH']).is_absolute():
        raise RuntimeError('Production USAGE_DB_PATH must be absolute and use persistent storage.')
    if any('*' in host for host in os.environ['APP_ALLOWED_HOSTS'].split(',')):
        raise RuntimeError('Production requires explicit allowed hostnames.')
    if not (ROOT/'frontend/dist/index.html').is_file():
        raise RuntimeError('Production frontend build is missing.')
    if Policy.environment().output_tokens>32768:
        raise RuntimeError('AI_MAX_OUTPUT_TOKENS must not exceed 32768.')
    # Open the persistent ledger now; startup must fail if it cannot be used.
    with get_ledger().connect() as db: db.execute('SELECT 1')


if __name__=='__main__':
    from dotenv import load_dotenv
    load_dotenv('.env')
    if os.getenv('APP_ENV')!='production':
        raise SystemExit('Set APP_ENV=production to check the production profile.')
    validate_production()
    print('Production configuration, frontend and writable usage ledger: PASS')
