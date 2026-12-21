"""Startup validation shared by the server and offline deployment preflight."""
import os
import re
from pathlib import Path
from .limits import Policy, get_ledger

ROOT=Path(__file__).resolve().parents[1]


def validate_production(check_storage=True):
    if os.getenv('VERCEL')=='1' and os.getenv('APP_ENV')!='production':
        raise RuntimeError('Vercel requires APP_ENV=production.')
    if os.getenv('APP_ENV','development')!='production': return
    backend=os.getenv('USAGE_BACKEND','sqlite')
    if backend not in ('sqlite','upstash') or (os.getenv('VERCEL')=='1' and backend!='upstash'):
        raise RuntimeError('Vercel production requires USAGE_BACKEND=upstash.')
    required=['GEMINI_API_KEY','APP_ALLOWED_HOSTS','AI_INPUT_USD_PER_MILLION','AI_OUTPUT_USD_PER_MILLION']
    required += ['UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','USAGE_CLIENT_SALT'] if backend=='upstash' else ['USAGE_DB_PATH']
    missing=[name for name in required if not os.getenv(name,'').strip()]
    if missing: raise RuntimeError('Missing production configuration: '+', '.join(missing))
    if os.getenv('ALLOW_LOCAL_MODE','true').lower()!='false':
        raise RuntimeError('Production requires ALLOW_LOCAL_MODE=false.')
    if backend=='sqlite' and not Path(os.environ['USAGE_DB_PATH']).is_absolute():
        raise RuntimeError('Production USAGE_DB_PATH must be absolute and use persistent storage.')
    if any('*' in host for host in os.environ['APP_ALLOWED_HOSTS'].split(',')):
        raise RuntimeError('Production requires explicit allowed hostnames.')
    if os.getenv('VERCEL')!='1' and not (ROOT/'frontend/dist/index.html').is_file():
        raise RuntimeError('Production frontend build is missing.')
    if Policy.environment().output_tokens>32768:
        raise RuntimeError('AI_MAX_OUTPUT_TOKENS must not exceed 32768.')
    # Open the persistent ledger now; startup must fail if it cannot be used.
    if check_storage: get_ledger().check()


def allowed_hosts():
    hosts=[h.strip() for h in os.getenv('APP_ALLOWED_HOSTS','localhost,127.0.0.1,testserver').split(',') if h.strip()]
    if os.getenv('VERCEL')=='1':
        for name in ['VERCEL_URL','VERCEL_BRANCH_URL','VERCEL_PROJECT_PRODUCTION_URL']:
            host=os.getenv(name,'')
            if re.fullmatch(r'[a-zA-Z0-9-]+\.vercel\.app',host): hosts.append(host)
    return list(dict.fromkeys(hosts))


if __name__=='__main__':
    from dotenv import load_dotenv
    load_dotenv('.env')
    if os.getenv('APP_ENV')!='production':
        raise SystemExit('Set APP_ENV=production to check the production profile.')
    validate_production()
    print('Production configuration, frontend and writable usage ledger: PASS')
