import json
from pathlib import Path
import tomllib
import os
import shutil
import subprocess
import sys
import pytest
from starlette.requests import Request
from fastapi import HTTPException
from backend.production import allowed_hosts, validate_production
from backend.security import SECURITY_HEADERS, client_ip
from scripts.build_vercel import stage_frontend
from scripts.check_secrets import scan_artifacts

ROOT=Path(__file__).resolve().parents[2]


def test_vercel_python_manifest_contains_the_complete_runtime_lock():
    project=tomllib.loads((ROOT/'pyproject.toml').read_text())['project']
    requirements={line.strip() for line in (ROOT/'backend/requirements.txt').read_text().splitlines()
                  if line.strip() and not line.lstrip().startswith('#')}
    assert set(project['dependencies'])==requirements
    assert 'python-dotenv==1.2.2' in project['dependencies']
    assert project['requires-python']=='>=3.13,<3.14'


def test_vercel_routes_assets_and_security_headers_are_explicit():
    config=json.loads((ROOT/'vercel.json').read_text())
    project=tomllib.loads((ROOT/'pyproject.toml').read_text())
    assert config['framework']=='fastapi'
    assert project['tool']['vercel']['entrypoint']=='backend.main:app'
    assert 'scripts/build_vercel.py' in project['tool']['vercel']['scripts']['build']
    assert config['functions']['backend/main.py']['maxDuration']==120
    assert config['functions']['backend/main.py']['includeFiles']=='backend/web/**'
    assert {r['source'] for r in config['rewrites']}=={'/','/workspace','/workspace/'}
    assert all(r['destination']=='/index.html' for r in config['rewrites'])
    assert {h['key']:h['value'] for h in config['headers'][0]['headers']}==SECURITY_HEADERS
    assert any(h['source']=='/assets/(.*)' and 'immutable' in h['headers'][0]['value'] for h in config['headers'])
    excluded=config['functions']['backend/main.py']['excludeFiles']
    assert all(path in excluded for path in ['.env.*','tmp/**','var/**','backend/tests/**','frontend/**','public/**'])
    ignored=(ROOT/'.vercelignore').read_text().splitlines()
    assert all(path in ignored for path in ['.env','.env.*','tmp','var','frontend/node_modules'])
    assert 'backend/web' not in ignored


def test_function_bundle_serves_pages_and_assets_without_frontend_source(tmp_path):
    source=ROOT/'frontend/dist'
    if not (source/'index.html').exists(): pytest.skip('Build the frontend before testing its runtime bundle.')
    backend=tmp_path/'backend'; backend.mkdir()
    for name in ['__init__.py','main.py','engine.py','review.py','ambiguity.py','scenarios.py','limits.py','redis_limits.py','production.py','security.py']:
        shutil.copyfile(ROOT/'backend'/name,backend/name)
    shutil.copytree(source,backend/'web')
    code='''
from pathlib import Path
import re
from fastapi.testclient import TestClient
from backend.main import app
assert not Path('frontend').exists()
client=TestClient(app)
for route in ['/', '/workspace', '/workspace/', '/index.html']:
    response=client.get(route)
    assert response.status_code==200, (route,response.status_code)
    assert '<div id="root">' in response.text
html=client.get('/index.html').text
asset=re.search(r'src="(/assets/[^\"]+\\.js)"',html).group(1)
assert client.get(asset).status_code==200
assert client.get('/api/not-real').status_code==404
print('Isolated function bundle: PASS')
'''
    env=os.environ.copy()
    env.pop('VERCEL',None)
    env['APP_ALLOWED_HOSTS']='testserver'
    result=subprocess.run([sys.executable,'-c',code],cwd=tmp_path,env=env,capture_output=True,text=True)
    assert result.returncode==0,result.stdout+result.stderr


def test_frontend_staging_rebuilds_only_its_own_output(tmp_path):
    source=tmp_path/'frontend/dist'; source.mkdir(parents=True)
    (source/'index.html').write_text('<html>built</html>')
    stage_frontend(tmp_path)
    (tmp_path/'public/stale.js').write_text('old artifact')
    stage_frontend(tmp_path)
    assert (tmp_path/'public/index.html').read_text()=='<html>built</html>'
    assert (tmp_path/'backend/web/index.html').read_text()=='<html>built</html>'
    assert not (tmp_path/'public/stale.js').exists()
    (tmp_path/'public/.briefready-generated').unlink()
    with pytest.raises(RuntimeError,match='not generated'): stage_frontend(tmp_path)
    assert (tmp_path/'public/index.html').exists()


def test_frontend_staging_blocks_environment_secret_values(tmp_path,monkeypatch):
    source=tmp_path/'frontend/dist'; source.mkdir(parents=True)
    secret='synthetic-rest-token-for-test-only'
    monkeypatch.setenv('UPSTASH_REDIS_REST_TOKEN',secret)
    (source/'index.html').write_text('<html>'+secret+'</html>')
    with pytest.raises(RuntimeError,match='Credential scan failed'): stage_frontend(tmp_path)
    assert not (tmp_path/'public').exists()
    assert all(secret not in message for message in scan_artifacts(tmp_path))


def request(headers):
    return Request({'type':'http','headers':[(k.encode(),v.encode()) for k,v in headers.items()],
                    'client':('127.0.0.1',1234),'method':'POST','path':'/api/analyze','scheme':'https',
                    'server':('testserver',443),'query_string':b''})


def test_only_vercel_platform_identity_is_trusted(monkeypatch):
    headers={'x-vercel-forwarded-for':'203.0.113.10','x-forwarded-for':'203.0.113.99'}
    assert client_ip(request(headers))=='127.0.0.1'
    monkeypatch.setenv('VERCEL','1')
    assert client_ip(request(headers))=='203.0.113.10'
    with pytest.raises(HTTPException): client_ip(request({'x-forwarded-for':'203.0.113.99'}))
    with pytest.raises(HTTPException): client_ip(request({'x-vercel-forwarded-for':'invalid,203.0.113.10'}))


def test_vercel_generated_domains_are_added_without_a_broad_wildcard(monkeypatch):
    monkeypatch.setenv('VERCEL','1')
    monkeypatch.setenv('APP_ALLOWED_HOSTS','briefready.example,localhost')
    monkeypatch.setenv('VERCEL_URL','briefready-unique-user.vercel.app')
    monkeypatch.setenv('VERCEL_BRANCH_URL','https://invalid.example')
    assert allowed_hosts()==['briefready.example','localhost','briefready-unique-user.vercel.app']


def test_vercel_profile_uses_shared_storage_without_a_frontend_filesystem(monkeypatch,tmp_path):
    monkeypatch.setenv('APP_ENV','production')
    monkeypatch.setenv('VERCEL','1')
    monkeypatch.setenv('USAGE_BACKEND','upstash')
    monkeypatch.setenv('ALLOW_LOCAL_MODE','false')
    for name,value in {'GEMINI_API_KEY':'fake-key','APP_ALLOWED_HOSTS':'localhost',
                       'AI_INPUT_USD_PER_MILLION':'1','AI_OUTPUT_USD_PER_MILLION':'5',
                       'UPSTASH_REDIS_REST_URL':'https://test.upstash.io','UPSTASH_REDIS_REST_TOKEN':'fake-token',
                       'USAGE_CLIENT_SALT':'x'*32}.items(): monkeypatch.setenv(name,value)
    monkeypatch.setattr('backend.production.ROOT',tmp_path)
    class SharedLedger:
        checked=False
        def check(self): self.checked=True
    shared=SharedLedger()
    monkeypatch.setattr('backend.production.get_ledger',lambda:shared)
    validate_production()
    assert shared.checked
    monkeypatch.setenv('USAGE_BACKEND','sqlite')
    with pytest.raises(RuntimeError,match='upstash'): validate_production()
    monkeypatch.setenv('APP_ENV','development')
    with pytest.raises(RuntimeError,match='APP_ENV'): validate_production()
