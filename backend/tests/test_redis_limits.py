from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
import json
import time
import fakeredis
import httpx
import pytest
from fastapi import HTTPException
from backend.limits import Policy, estimated_charge, get_ledger
from backend.redis_limits import RedisConfig, UpstashLedger


class RedisRestHarness:
    """Local REST contract adapter executing the actual Lua against fakeredis."""
    def __init__(self):
        self.redis=fakeredis.FakeRedis(decode_responses=True)
        self.commands=[]
        self.transport=httpx.MockTransport(self.handle)

    def handle(self,request):
        assert request.method=='POST'
        assert request.headers['Authorization']=='Bearer test-rest-token'
        assert request.url.query==b''
        command=json.loads(request.content)
        self.commands.append(command)
        try:
            result=self.redis.execute_command(*command)
            if command[0]=='PING' and result is True: result='PONG'
            return httpx.Response(200,json={'result':result})
        except Exception as exc:
            return httpx.Response(400,json={'error':str(exc)})

    def ledger(self,policy=None,**kwargs):
        config=RedisConfig('https://test-local.upstash.io','test-rest-token','local-test-salt-'+'x'*32)
        return UpstashLedger(policy or Policy.environment(),config,transport=self.transport,**kwargs)


def test_shared_concurrent_instances_cannot_exceed_call_allowance():
    rest=RedisRestHarness()
    policy=replace(Policy.environment(),global_daily=3,global_minute=100)
    instances=[rest.ledger(policy) for _ in range(12)]
    def reserve(index):
        try: return instances[index].reserve(f'client-{index}',{})
        except HTTPException as exc: assert exc.status_code==503; return None
    with ThreadPoolExecutor(max_workers=12) as pool: tickets=list(pool.map(reserve,range(12)))
    assert sum(ticket is not None for ticket in tickets)==3
    day=next(ticket.day for ticket in tickets if ticket)
    assert rest.redis.hget(day,'calls')=='3'


def test_shared_concurrent_instances_cannot_exceed_spend_reservations():
    rest=RedisRestHarness()
    policy=Policy.environment()
    charge=estimated_charge(policy,{})
    policy=replace(policy,budget_micros=charge*2,global_minute=100)
    def reserve(index):
        try: return rest.ledger(policy).reserve(f'client-{index}',{})
        except HTTPException: return None
    with ThreadPoolExecutor(max_workers=10) as pool: tickets=list(pool.map(reserve,range(10)))
    assert sum(ticket is not None for ticket in tickets)==2
    day=next(ticket.day for ticket in tickets if ticket)
    assert int(rest.redis.hget(day,'cost'))==charge*2


def test_concurrent_request_limits_are_shared():
    rest=RedisRestHarness()
    policy=replace(Policy.environment(),analyze_minute=3)
    def request(index):
        try: rest.ledger(policy).request('shared-client','analyze'); return True
        except HTTPException as exc: assert exc.status_code==429; return False
    with ThreadPoolExecutor(max_workers=12) as pool: results=list(pool.map(request,range(12)))
    assert sum(results)==3


def test_client_minute_requests_are_shared_across_instances_and_expire():
    rest=RedisRestHarness()
    policy=replace(Policy.environment(),analyze_minute=1)
    rest.ledger(policy).request('203.0.113.5','analyze')
    with pytest.raises(HTTPException) as exc: rest.ledger(policy).request('203.0.113.5','analyze')
    assert exc.value.status_code==429
    assert exc.value.headers['Retry-After']=='60'
    rest.ledger(policy).request('203.0.113.5','compose')
    for key in rest.redis.scan_iter(match='*:request:*:analyze'):
        assert 0 < rest.redis.ttl(key) <= 120
        for member in rest.redis.zrange(key,0,-1): rest.redis.zadd(key,{member:time.time()*1000-61000})
    rest.ledger(policy).request('203.0.113.5','analyze')


def test_per_client_daily_and_global_minute_limits():
    rest=RedisRestHarness()
    policy=replace(Policy.environment(),client_daily=1,global_minute=2)
    rest.ledger(policy).reserve('a',{})
    with pytest.raises(HTTPException) as exc: rest.ledger(policy).reserve('a',{})
    assert exc.value.status_code==429 and 'daily' in exc.value.detail
    rest.ledger(policy).reserve('b',{})
    with pytest.raises(HTTPException) as exc: rest.ledger(policy).reserve('c',{})
    assert exc.value.headers['Retry-After']=='60'


def test_finalize_only_increases_charge_and_is_idempotent():
    rest=RedisRestHarness(); ledger=rest.ledger()
    ticket=ledger.reserve('a',{})
    original=int(rest.redis.hget(ticket.day,'cost'))
    ledger.finish(ticket)
    assert int(rest.redis.hget(ticket.day,'cost'))==original
    usage={'promptTokenCount':100000,'candidatesTokenCount':100000,'thoughtsTokenCount':1000}
    ledger.finish(ticket,usage,'responded')
    increased=int(rest.redis.hget(ticket.day,'cost'))
    assert increased>original
    rest.ledger().finish(ticket,usage,'responded')
    assert int(rest.redis.hget(ticket.day,'cost'))==increased
    assert rest.redis.hget(ticket.attempt,'output_tokens')=='101000'
    assert 0<rest.redis.ttl(ticket.attempt)<=8*86400
    assert rest.redis.ttl(ticket.day)>rest.redis.ttl(ticket.attempt)


def test_no_raw_inputs_addresses_or_secret_salt_are_sent_to_storage():
    rest=RedisRestHarness(); ledger=rest.ledger()
    ledger.request('203.0.113.33','analyze')
    ledger.reserve('203.0.113.33',{'source':'Private project description.'})
    encoded=json.dumps(rest.commands)
    assert '203.0.113.33' not in encoded
    assert 'Private project description' not in encoded
    assert ledger.config.salt not in encoded
    assert ledger.identity('a')[1]!=ledger.identity('b')[1]
    assert 'test-rest-token' not in repr(ledger.config)


def test_missing_finalization_state_and_clock_skew_fail_closed():
    rest=RedisRestHarness(); ledger=rest.ledger()
    ticket=ledger.reserve('a',{})
    rest.redis.delete(ticket.attempt)
    with pytest.raises(HTTPException) as exc: ledger.finish(ticket)
    assert exc.value.status_code==503
    skewed=rest.ledger(clock=lambda:time.time()-86400)
    with pytest.raises(HTTPException): skewed.reserve('a',{})
    with pytest.raises(HTTPException): skewed.request('a','analyze')


@pytest.mark.parametrize('response',[
    httpx.Response(401,json={'error':'credential failure'}),
    httpx.Response(429,json={'error':'quota exceeded'}),
    httpx.Response(200,json={'error':'bad command'}),
    httpx.Response(200,json={'unexpected':'payload'}),
    httpx.Response(200,text='not JSON'),
    httpx.Response(302,headers={'Location':'https://other.example'})])
def test_rest_errors_are_sanitized_and_never_fall_back(response):
    rest=RedisRestHarness(); ledger=rest.ledger()
    ledger.transport=httpx.MockTransport(lambda request:response)
    with pytest.raises(HTTPException) as exc: ledger.reserve('a',{})
    assert exc.value.status_code==503
    assert 'test-rest-token' not in exc.value.detail
    assert 'credential failure' not in exc.value.detail


def test_network_error_does_not_retry_an_ambiguous_reservation():
    rest=RedisRestHarness(); ledger=rest.ledger(); calls=[]
    def fail(request):
        calls.append(request)
        raise httpx.ConnectError('unavailable')
    ledger.transport=httpx.MockTransport(fail)
    with pytest.raises(HTTPException): ledger.reserve('a',{})
    assert len(calls)==1


@pytest.mark.parametrize('url',['http://test.upstash.io','https://evil.example','https://a.upstash.io?token=x','https://user:secret@a.upstash.io','https://a.upstash.io/path'])
def test_credentials_cannot_be_sent_to_an_unexpected_endpoint(url):
    with pytest.raises(ValueError): RedisConfig(url,'token','x'*32).validate()


def test_vercel_cannot_silently_use_sqlite(monkeypatch):
    monkeypatch.setenv('VERCEL','1')
    with pytest.raises(HTTPException): get_ledger()
    monkeypatch.setenv('USAGE_BACKEND','upstash')
    with pytest.raises(HTTPException): get_ledger()
