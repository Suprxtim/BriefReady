from fastapi.testclient import TestClient
import httpx
import pytest
from backend.main import app
from backend.engine import Extraction

client = TestClient(app)

def test_landing_and_workspace_deep_links_serve_the_app():
    from pathlib import Path
    import pytest
    if not Path('frontend/dist/index.html').exists(): pytest.skip('Build the frontend to test its served pages.')
    for route in ['/', '/workspace', '/workspace/', '/index.html']:
        response=client.get(route)
        assert response.status_code==200
        assert 'text/html' in response.headers['content-type']
        assert '<div id="root"></div>' in response.text
    assert client.get('/api/not-a-real-endpoint').status_code==404

def test_core_local_workflow(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setenv('ALLOW_LOCAL_MODE','true')
    response = client.post('/api/analyze', json={'source':'Build a modern website for my gym with booking and payments ASAP.'})
    assert response.status_code == 200
    data = response.json()
    assert data['provider'] == 'Local review'
    assert data['questions'] and data['items']
    assert response.headers['cache-control'] == 'no-store'

def test_input_validation():
    for source in ['short', ' '*20, 'a'*12001]:
        assert client.post('/api/analyze', json={'source':source}).status_code == 422

def test_body_size_limit():
    assert client.post('/api/analyze', content='x'*65537).status_code == 413

def test_missing_configuration_can_fail_closed(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    monkeypatch.setenv('ALLOW_LOCAL_MODE','false')
    response=client.post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code == 503
    assert response.headers['x-review-retryable']=='false'

def test_paused_service_does_not_offer_immediate_retry_or_call_provider(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-not-a-real-key')
    monkeypatch.setenv('AI_ENABLED','false')
    async def forbidden(*args,**kwargs): raise AssertionError('AI must remain paused')
    monkeypatch.setattr(httpx.AsyncClient,'post',forbidden)
    response=client.post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code==503
    assert response.headers['x-review-error']=='ai_paused'
    assert response.headers['x-review-retryable']=='false'

def test_gemini_path_uses_same_validator(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-not-a-real-key')
    async def fake(source):
        return Extraction.model_validate({'items':[{'text':'Add analytics','quote':'imaginary analytics','slot':'features','status':'Confirmed','reason':'fake'}]})
    monkeypatch.setattr('backend.main.gemini',fake)
    data=client.post('/api/analyze',json={'source':'Build a website.'}).json()
    assert data['provider']=='Gemini'
    assert len(data['rejected'])==1

def test_provider_retries_invalid_json_once(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-not-a-real-key')
    calls=[]
    async def fake_post(self,url,**kwargs):
        calls.append(kwargs)
        return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':'not JSON'}]}}]},request=httpx.Request('POST',url))
    monkeypatch.setattr(httpx.AsyncClient,'post',fake_post)
    response=client.post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code==503 and len(calls)==2
    assert calls[0]['headers']['x-goog-api-key']=='test-not-a-real-key'
    # Provider grammar stays small, while Pydantic keeps server-side limits.
    schema=calls[0]['json']['generationConfig']['responseJsonSchema']
    import json
    assert 'maxLength' not in json.dumps(schema)
    assert 'maxItems' not in json.dumps(schema)

def test_quota_failure_does_not_silently_use_local_mode(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-not-a-real-key')
    async def fake_post(self,url,**kwargs):
        return httpx.Response(429,request=httpx.Request('POST',url))
    monkeypatch.setattr(httpx.AsyncClient,'post',fake_post)
    response=client.post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code==503 and 'quota' in response.json()['detail'].lower()

@pytest.mark.parametrize('failure,code,retryable,attempts',[
    (503,'ai_unavailable',True,2),
    (429,'ai_quota',True,1),
    (403,'ai_configuration',False,1),
    ('timeout','ai_timeout',True,2),
    ('network','ai_connection',True,2),
    ('invalid','ai_invalid_response',True,2),
    ('empty','ai_invalid_response',True,2),
    ('blocked','ai_blocked',False,1),
    ('truncated','ai_output_limit',False,1),
])
def test_provider_failures_offer_specific_safe_recovery(monkeypatch,caplog,failure,code,retryable,attempts):
    monkeypatch.setenv('GEMINI_API_KEY','private-test-key')
    calls=[]
    async def fake_post(self,url,**kwargs):
        calls.append(kwargs)
        request=httpx.Request('POST',url)
        if failure=='timeout': raise httpx.ReadTimeout('private exception',request=request)
        if failure=='network': raise httpx.ConnectError('private exception',request=request)
        if isinstance(failure,int): return httpx.Response(failure,text='private provider body',request=request)
        data={
            'invalid':{'candidates':[{'content':{'parts':[{'text':'not json'}]}}]},
            'empty':{'candidates':[]},
            'blocked':{'promptFeedback':{'blockReason':'SAFETY'}},
            'truncated':{'candidates':[{'finishReason':'MAX_TOKENS'}]},
        }[failure]
        return httpx.Response(200,json=data,request=request)
    monkeypatch.setattr(httpx.AsyncClient,'post',fake_post)
    response=client.post('/api/analyze',json={'source':'Private client project request.'})
    assert response.status_code==503
    assert response.headers['x-review-error']==code
    assert response.headers['x-review-retryable']==str(retryable).lower()
    assert ('retry-after' in response.headers)==retryable
    assert len(calls)==attempts
    assert code in caplog.text
    for secret in ['private-test-key','Private client project','private exception','private provider body']:
        assert secret not in response.text+caplog.text

def test_transient_provider_failure_recovers_without_extra_user_request(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-not-a-real-key')
    calls=[]
    async def fake_post(self,url,**kwargs):
        calls.append(kwargs)
        return httpx.Response(503 if len(calls)==1 else 200,
            json={} if len(calls)==1 else {'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':'{"items":[]}'}]}}]},
            request=httpx.Request('POST',url))
    monkeypatch.setattr(httpx.AsyncClient,'post',fake_post)
    response=client.post('/api/analyze',json={'source':'Build a website.'})
    assert response.status_code==200
    assert response.json()['provider']=='Gemini'
    assert len(calls)==2


def test_slow_usage_check_returns_retryable_error_without_recomposing(monkeypatch):
    import asyncio

    async def slow(*args):
        await asyncio.sleep(1)
    monkeypatch.setattr('backend.main.run_in_threadpool', slow)
    monkeypatch.setattr('backend.main.USAGE_CHECK_TIMEOUT', .01)
    response=client.post('/api/compose',json={})
    assert response.status_code==503
    assert response.headers['x-review-error']=='usage_timeout'
    assert response.headers['retry-after']=='5'
    assert 'draft has not changed' in response.json()['detail']
