import json
import httpx
from fastapi.testclient import TestClient
from backend.main import app
from backend.redis_limits import UpstashLedger
from backend.tests.test_redis_limits import RedisRestHarness


def serverless(monkeypatch):
    rest=RedisRestHarness()
    values={
        'APP_ENV':'production','VERCEL':'1','USAGE_BACKEND':'upstash',
        'ALLOW_LOCAL_MODE':'false','GEMINI_API_KEY':'fake-provider-key-for-local-test',
        'APP_ALLOWED_HOSTS':'testserver','UPSTASH_REDIS_REST_URL':'https://test-local.upstash.io',
        'UPSTASH_REDIS_REST_TOKEN':'test-rest-token','USAGE_CLIENT_SALT':'x'*32,
        'AI_INPUT_USD_PER_MILLION':'1','AI_OUTPUT_USD_PER_MILLION':'5',
        'AI_GLOBAL_DAILY_CALLS':'2',
    }
    for name,value in values.items(): monkeypatch.setenv(name,value)
    # Each lookup constructs a fresh instance; only Redis state is shared.
    monkeypatch.setattr('backend.redis_limits.redis_ledger',lambda policy,config:UpstashLedger(policy,config,transport=rest.transport))
    return rest


def test_serverless_api_instances_share_budget_and_keep_compose_available(monkeypatch):
    rest=serverless(monkeypatch); provider_calls=[]
    source='Build a one-page website.'
    async def provider(self,url,**kwargs):
        provider_calls.append(kwargs)
        extraction={'items':[{'text':source,'quote':source,'status':'Confirmed','slot':'scope','reason':'Explicit.'}]}
        return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':json.dumps(extraction)}]}}],
                                       'usageMetadata':{'promptTokenCount':100,'candidatesTokenCount':100}},
                              request=httpx.Request('POST',url))
    monkeypatch.setattr(httpx.AsyncClient,'post',provider)
    with TestClient(app) as first,TestClient(app) as second:
        headers={'x-vercel-forwarded-for':'203.0.113.20'}
        assert first.get('/api/ready').status_code==200
        a=first.post('/api/analyze',json={'source':source},headers=headers)
        b=second.post('/api/analyze',json={'source':source},headers={'x-vercel-forwarded-for':'203.0.113.21'})
        blocked=first.post('/api/analyze',json={'source':source},headers=headers)
        assert a.status_code==b.status_code==200
        assert blocked.status_code==503 and len(provider_calls)==2
        assert 'one-page website' in a.json()['brief']
        composed=second.post('/api/compose',json={'source':source,'extraction':a.json()['extraction'],'actions':[]},headers=headers)
        assert composed.status_code==200 and len(provider_calls)==2
    encoded=json.dumps(rest.commands)
    assert source not in encoded and 'fake-provider-key-for-local-test' not in encoded
    assert '203.0.113.20' not in encoded


def test_shared_storage_outage_blocks_ai_before_dispatch(monkeypatch):
    rest=serverless(monkeypatch)
    async def forbidden(*args,**kwargs): raise AssertionError('AI must not be called during a storage outage')
    monkeypatch.setattr(httpx.AsyncClient,'post',forbidden)
    # Do not open a lifespan context: readiness would intentionally reject this
    # outage at startup. Exercise the request-time fail-closed path instead.
    rest.transport.handler=lambda request:httpx.Response(503,json={'error':'storage unavailable'})
    response=TestClient(app).post('/api/analyze',json={'source':'Build a website.'},headers={'x-vercel-forwarded-for':'203.0.113.22'})
    assert response.status_code==503
