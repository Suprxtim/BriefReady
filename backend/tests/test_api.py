from fastapi.testclient import TestClient
import httpx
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
    assert client.post('/api/analyze',json={'source':'Build a website.'}).status_code == 503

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
