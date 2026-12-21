"""Atomic Upstash REST ledger for independent serverless instances.

Only counters, pseudonymous client IDs and token totals leave the process.
Never sends request text, AI output, or the AI key to Redis.
"""
from dataclasses import dataclass, field
from functools import lru_cache
import hashlib
import hmac
import os
import re
import secrets
import time
from urllib.parse import urlsplit
import httpx
from fastapi import HTTPException
from .limits import estimated_charge, charge_for, usage_counts, unavailable


REQUEST_SCRIPT='''
local t=redis.call('TIME')
local now=tonumber(t[1])*1000+math.floor(tonumber(t[2])/1000)
if math.floor(now/86400000)~=tonumber(ARGV[1]) then return -1 end
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now-60000)
if redis.call('ZCARD',KEYS[1])>=tonumber(ARGV[2]) then return 429 end
redis.call('ZADD',KEYS[1],now,ARGV[3])
redis.call('EXPIRE',KEYS[1],120)
return 200
'''

RESERVE_SCRIPT='''
local t=redis.call('TIME')
local now=tonumber(t[1])*1000+math.floor(tonumber(t[2])/1000)
local day=math.floor(now/86400000)
if day~=tonumber(ARGV[1]) then return -1 end
local retry=math.floor(((day+1)*86400000-now)/1000)+1
redis.call('ZREMRANGEBYSCORE',KEYS[3],'-inf',now-60000)
if redis.call('ZCARD',KEYS[3])>=tonumber(ARGV[4]) then return {429,60,1} end
if tonumber(redis.call('GET',KEYS[2]) or '0')>=tonumber(ARGV[2]) then return {429,retry,2} end
local calls=tonumber(redis.call('HGET',KEYS[1],'calls') or '0')
local cost=tonumber(redis.call('HGET',KEYS[1],'cost') or '0')
local charge=tonumber(ARGV[5])
if calls>=tonumber(ARGV[3]) or cost+charge>tonumber(ARGV[6]) then return {503,retry,3} end
if redis.call('EXISTS',KEYS[4])~=0 then return -1 end
redis.call('HINCRBY',KEYS[1],'calls',1)
redis.call('HINCRBY',KEYS[1],'cost',charge)
redis.call('EXPIRE',KEYS[1],777600)
redis.call('INCR',KEYS[2])
redis.call('EXPIRE',KEYS[2],777600)
redis.call('ZADD',KEYS[3],now,ARGV[7])
redis.call('EXPIRE',KEYS[3],120)
redis.call('HSET',KEYS[4],'charge',charge,'outcome','reserved')
redis.call('EXPIRE',KEYS[4],691200)
return {200,0,0}
'''

FINISH_SCRIPT='''
local old=redis.call('HGET',KEYS[1],'charge')
if not old or redis.call('EXISTS',KEYS[2])==0 then return -1 end
local delta=math.max(tonumber(ARGV[1])-tonumber(old),0)
if delta>0 then
 redis.call('HINCRBY',KEYS[2],'cost',delta)
 redis.call('HSET',KEYS[1],'charge',ARGV[1])
end
redis.call('HSET',KEYS[1],'input_tokens',ARGV[2],'output_tokens',ARGV[3],'outcome',ARGV[4])
return 200
'''


@dataclass(frozen=True)
class RedisConfig:
    url: str = field(repr=False)
    token: str = field(repr=False)
    salt: str = field(repr=False)
    namespace: str = 'briefready'

    def validate(self):
        parsed=urlsplit(self.url)
        if (parsed.scheme!='https' or not parsed.hostname or not parsed.hostname.endswith('.upstash.io')
            or parsed.username or parsed.password or parsed.port not in (None,443)
            or parsed.path not in ('','/') or parsed.query or parsed.fragment):
            raise ValueError('Invalid Upstash REST configuration')
        if not self.token.strip() or len(self.salt)<32 or not re.fullmatch(r'[a-zA-Z0-9_-]{1,48}',self.namespace):
            raise ValueError('Invalid usage storage configuration')

    @classmethod
    def environment(cls):
        config=cls(os.getenv('UPSTASH_REDIS_REST_URL',''),os.getenv('UPSTASH_REDIS_REST_TOKEN',''),
                   os.getenv('USAGE_CLIENT_SALT',''),os.getenv('USAGE_KEY_NAMESPACE','briefready'))
        config.validate()
        return config


@dataclass(frozen=True)
class Reservation:
    attempt: str
    day: str


class UpstashLedger:
    def __init__(self,policy,config,transport=None,clock=time.time):
        config.validate()
        self.policy=policy
        self.config=config
        self.transport=transport
        self.clock=clock
        # Hash tag keeps all keys together if the Redis service uses clustering.
        self.prefix=f'br:{{{config.namespace}}}:'

    def command(self,*command):
        try:
            # Credentials stay in the header, never URL/query parameters.
            # No automatic retry: an unknown reservation outcome must not send AI.
            with httpx.Client(timeout=3,follow_redirects=False,transport=self.transport) as client:
                response=client.post(self.config.url.rstrip('/'),headers={'Authorization':'Bearer '+self.config.token},json=list(command))
                response.raise_for_status()
                data=response.json()
                if not isinstance(data,dict) or 'error' in data or 'result' not in data: raise ValueError()
                return data['result']
        except (httpx.HTTPError,ValueError,TypeError):
            raise unavailable() from None

    def check(self):
        if self.command('PING')!='PONG': raise unavailable()

    def identity(self,address):
        day=int(self.clock()//86400)
        client=hmac.new(self.config.salt.encode(),f'{day}|{address}'.encode(),hashlib.sha256).hexdigest()
        return day,client

    def request(self,address,route):
        day,client=self.identity(address)
        limit=self.policy.analyze_minute if route=='analyze' else self.policy.compose_minute
        result=self.command('EVAL',REQUEST_SCRIPT,1,self.prefix+f'request:{client}:{route}',day,limit,secrets.token_hex(16))
        if result==429:
            raise HTTPException(429,'Too many requests. Wait a minute, then retry.',headers={'Retry-After':'60'})
        if result!=200: raise unavailable()

    def reserve(self,address,payload):
        day,client=self.identity(address)
        nonce=secrets.token_hex(16)
        ticket=Reservation(self.prefix+'attempt:'+nonce,self.prefix+f'day:{day}')
        result=self.command('EVAL',RESERVE_SCRIPT,4,ticket.day,self.prefix+f'client:{day}:{client}',
                            self.prefix+'minute',ticket.attempt,day,self.policy.client_daily,
                            self.policy.global_daily,self.policy.global_minute,estimated_charge(self.policy,payload),
                            self.policy.budget_micros,nonce)
        if not isinstance(result,list) or len(result)!=3: raise unavailable()
        status,retry,reason=result
        if status==200: return ticket
        messages={1:'AI review is busy. Wait a minute, then retry.',
                  2:'Your daily AI review allowance is reached. Try again tomorrow.',
                  3:'The daily AI review allowance is reached. Please try again tomorrow.'}
        if status not in (429,503) or reason not in messages: raise unavailable()
        raise HTTPException(status,messages[reason],headers={'Retry-After':str(retry)})

    def finish(self,ticket,usage=None,outcome='failed'):
        input_tokens,output_tokens=usage_counts(usage)
        result=self.command('EVAL',FINISH_SCRIPT,2,ticket.attempt,ticket.day,
                            charge_for(self.policy,input_tokens,output_tokens),input_tokens,output_tokens,outcome)
        if result!=200: raise unavailable()


@lru_cache(maxsize=8)
def redis_ledger(policy,config):
    return UpstashLedger(policy,config)
