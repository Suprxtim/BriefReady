from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
import json
import sqlite3
import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from backend.engine import Extraction
from backend.limits import Ledger, Policy, get_ledger
from backend.main import app


def test_request_windows_expire_and_store_no_raw_ip(tmp_path):
    clock=[86401.0]
    policy=replace(Policy.environment(),path=str(tmp_path/'usage.db'),analyze_minute=1)
    ledger=Ledger(policy,lambda:clock[0])
    ledger.request('203.0.113.9','analyze')
    with pytest.raises(HTTPException) as exc: ledger.request('203.0.113.9','analyze')
    assert exc.value.status_code==429 and exc.value.headers['Retry-After']=='60'
    ledger.request('203.0.113.9','compose')
    clock[0]+=61
    ledger.request('203.0.113.9','analyze')
    with ledger.connect() as db:
        rows=db.execute('SELECT client FROM requests').fetchall()
    assert rows and all('203.0.113.9' not in row[0] for row in rows)
    assert ledger.client('203.0.113.9',86401)!=ledger.client('203.0.113.9',172801)


def test_global_daily_allowance_survives_new_ledger_instance(tmp_path):
    policy=replace(Policy.environment(),path=str(tmp_path/'usage.db'),global_daily=1)
    ledger=Ledger(policy,lambda:86401)
    ledger.reserve('client-a',{})
    restarted=Ledger(policy,lambda:86402)
    with pytest.raises(HTTPException) as exc: restarted.reserve('client-b',{})
    assert exc.value.status_code==503
    assert restarted.client('client-a',86401)==ledger.client('client-a',86401)
    Ledger(policy,lambda:172801).reserve('client-b',{})


def test_budget_reserves_before_dispatch_and_never_refunds_failed_calls(tmp_path):
    policy=replace(Policy.environment(),path=str(tmp_path/'usage.db'),budget_micros=1)
    ledger=Ledger(policy)
    with pytest.raises(HTTPException): ledger.reserve('client',{})
    with ledger.connect() as db: assert db.execute('SELECT count(*) FROM attempts').fetchone()[0]==0
    ledger=Ledger(replace(policy,budget_micros=1000000))
    attempt=ledger.reserve('client',{})
    with ledger.connect() as db: reserved=db.execute('SELECT charged_micros FROM attempts').fetchone()[0]
    ledger.finish(attempt)
    with ledger.connect() as db: assert db.execute('SELECT charged_micros FROM attempts').fetchone()[0]==reserved
    ledger.finish(attempt,{'promptTokenCount':100000,'candidatesTokenCount':100000,'thoughtsTokenCount':1000},'responded')
    with ledger.connect() as db:
        charge,output=db.execute('SELECT charged_micros,output_tokens FROM attempts').fetchone()
    assert charge>reserved and output==101000


def test_concurrent_reservations_cannot_overrun_global_call_limit(tmp_path):
    ledger=Ledger(replace(Policy.environment(),path=str(tmp_path/'usage.db'),global_daily=2))
    def reserve(index):
        try: ledger.reserve(str(index),{}); return True
        except HTTPException: return False
    with ThreadPoolExecutor(max_workers=8) as pool: accepted=list(pool.map(reserve,range(8)))
    assert sum(accepted)==2


def test_client_and_global_minute_limits(tmp_path):
    policy=replace(Policy.environment(),path=str(tmp_path/'usage.db'),client_daily=1,global_minute=2)
    ledger=Ledger(policy,lambda:86401)
    ledger.reserve('a',{})
    with pytest.raises(HTTPException) as exc: ledger.reserve('a',{})
    assert exc.value.status_code==429
    ledger.reserve('b',{})
    with pytest.raises(HTTPException): ledger.reserve('c',{})


def test_retry_is_charged_and_output_is_capped(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','fake-key')
    monkeypatch.setenv('AI_CLIENT_DAILY_CALLS','1')
    calls=[]
    async def fake_post(self,url,**kwargs):
        calls.append(kwargs)
        return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':'invalid'}]}}]},request=httpx.Request('POST',url))
    monkeypatch.setattr(httpx.AsyncClient,'post',fake_post)
    response=TestClient(app).post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code==429 and len(calls)==1
    assert calls[0]['json']['generationConfig']['maxOutputTokens']==8192
    assert calls[0]['json']['generationConfig']['candidateCount']==1
    with get_ledger().connect() as db: assert db.execute('SELECT count(*) FROM attempts').fetchone()[0]==1


def test_budget_exhaustion_and_kill_switch_never_call_provider(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','fake-key')
    async def forbidden(*args,**kwargs): raise AssertionError('provider must not be called')
    monkeypatch.setattr(httpx.AsyncClient,'post',forbidden)
    monkeypatch.setenv('AI_DAILY_BUDGET_USD','0.000001')
    assert TestClient(app).post('/api/analyze',json={'source':'Build a website.'}).status_code==503
    monkeypatch.setenv('AI_ENABLED','false')
    assert TestClient(app).post('/api/analyze',json={'source':'Build a website.'}).status_code==503


def test_unwritable_ledger_and_invalid_policy_fail_closed(monkeypatch,tmp_path):
    monkeypatch.setenv('USAGE_DB_PATH',str(tmp_path))
    assert TestClient(app).post('/api/analyze',json={'source':'Build a website.'}).status_code==503
    monkeypatch.setenv('AI_DAILY_BUDGET_USD','NaN')
    assert TestClient(app).post('/api/analyze',json={'source':'Build a website.'}).status_code==503


def test_cross_site_requests_and_untrusted_hosts_are_rejected():
    client=TestClient(app)
    assert client.post('/api/analyze',json={'source':'Build a website.'},headers={'Origin':'https://other.example'}).status_code==403
    assert client.post('/api/compose',json={},headers={'Sec-Fetch-Site':'cross-site'}).status_code==403
    assert client.get('/api/health',headers={'Host':'attacker.example'}).status_code==400


def test_forged_forwarded_header_does_not_bypass_client_limit(monkeypatch):
    monkeypatch.setenv('API_ANALYZE_PER_MINUTE','1')
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    client=TestClient(app)
    assert client.post('/api/analyze',json={'source':'Build a website.'},headers={'X-Forwarded-For':'1.2.3.4'}).status_code==200
    assert client.post('/api/analyze',json={'source':'Build a website.'},headers={'X-Forwarded-For':'5.6.7.8'}).status_code==429


def test_security_headers_and_ready_probe():
    response=TestClient(app).get('/api/ready')
    assert response.status_code==200
    assert response.headers['X-Frame-Options']=='DENY'
    assert "connect-src 'self'" in response.headers['Content-Security-Policy']
    assert 'GEMINI_API_KEY' not in response.text


def test_compose_does_not_consume_ai_budget(monkeypatch):
    monkeypatch.setenv('AI_DAILY_BUDGET_USD','0.000001')
    response=TestClient(app).post('/api/compose',json={'source':'Build a website.','extraction':Extraction(items=[]).model_dump(),'actions':[]})
    assert response.status_code==200
    with get_ledger().connect() as db: assert db.execute('SELECT count(*) FROM attempts').fetchone()[0]==0
