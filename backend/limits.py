"""Persistent abuse/cost controls. Stores counters, never request or response text."""
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_CEILING
from functools import lru_cache
from contextlib import contextmanager
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import sqlite3
import time
from fastapi import HTTPException


@dataclass(frozen=True)
class Policy:
    path: str
    analyze_minute: int
    compose_minute: int
    global_minute: int
    client_daily: int
    global_daily: int
    budget_micros: int
    input_price: Decimal
    output_price: Decimal
    output_tokens: int

    @classmethod
    def environment(cls):
        def integer(name, default):
            value=int(os.getenv(name,str(default)))
            if not 1 <= value <= 1000000: raise ValueError(name)
            return value
        def price(name, default):
            value=Decimal(os.getenv(name,default))
            if not value.is_finite() or value <= 0 or value > 10000: raise ValueError(name)
            return value
        return cls(os.getenv('USAGE_DB_PATH','var/usage.sqlite3'),
                   integer('API_ANALYZE_PER_MINUTE',3),integer('API_COMPOSE_PER_MINUTE',30),
                   integer('AI_GLOBAL_PER_MINUTE',10),integer('AI_CLIENT_DAILY_CALLS',10),
                   integer('AI_GLOBAL_DAILY_CALLS',100),
                   int(price('AI_DAILY_BUDGET_USD','2')*1000000),
                   price('AI_INPUT_USD_PER_MILLION','1'),price('AI_OUTPUT_USD_PER_MILLION','5'),
                   integer('AI_MAX_OUTPUT_TOKENS',8192))


def unavailable():
    return HTTPException(503,'Usage protection is unavailable. Please try again later.')


def charge_for(policy, input_tokens, output_tokens):
    return max(1,int((input_tokens*policy.input_price+output_tokens*policy.output_price).to_integral_value(rounding=ROUND_CEILING)))


def estimated_charge(policy, payload):
    # Includes system instructions/schema and deliberate framing headroom.
    # This remains an estimate, not a provider-certified token upper bound.
    return charge_for(policy,len(json.dumps(payload,ensure_ascii=False).encode('utf-8'))+4096,policy.output_tokens)


def usage_counts(usage):
    usage=usage if isinstance(usage,dict) else {}
    def count(name):
        value=usage.get(name,0)
        return value if isinstance(value,int) and not isinstance(value,bool) and value>=0 else 0
    input_tokens=count('promptTokenCount')
    return input_tokens,max(count('candidatesTokenCount')+count('thoughtsTokenCount'),count('totalTokenCount')-input_tokens)


class Ledger:
    def __init__(self, policy, clock=time.time):
        self.policy=policy
        self.clock=clock
        if policy.path==':memory:': raise ValueError('Usage counters require a persistent file')
        Path(policy.path).parent.mkdir(parents=True,exist_ok=True)
        with self.connect() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS metadata (name TEXT PRIMARY KEY, value TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS requests (stamp REAL NOT NULL, client TEXT NOT NULL, route TEXT NOT NULL);
                CREATE INDEX IF NOT EXISTS request_window ON requests(client,route,stamp);
                CREATE TABLE IF NOT EXISTS attempts (
                    id INTEGER PRIMARY KEY, stamp REAL NOT NULL, client TEXT NOT NULL,
                    charged_micros INTEGER NOT NULL, input_tokens INTEGER, output_tokens INTEGER,
                    outcome TEXT NOT NULL DEFAULT 'reserved');
                CREATE INDEX IF NOT EXISTS attempt_window ON attempts(stamp,client);
            ''')
            db.execute('INSERT OR IGNORE INTO metadata VALUES (?,?)',('client_salt',secrets.token_hex(32)))
            self.salt=bytes.fromhex(db.execute('SELECT value FROM metadata WHERE name=?',('client_salt',)).fetchone()[0])

    @contextmanager
    def connect(self):
        db=sqlite3.connect(self.policy.path,timeout=2)
        try:
            with db: yield db
        finally:
            db.close()

    def client(self, address, now):
        # Rotate pseudonymous client identity each UTC day. Never store raw IPs.
        return hmac.new(self.salt,f'{int(now//86400)}|{address}'.encode(),hashlib.sha256).hexdigest()

    def check(self):
        with self.connect() as db: db.execute('SELECT count(*) FROM attempts')

    def request(self, address, route):
        now=self.clock(); client=self.client(address,now)
        limit=self.policy.analyze_minute if route=='analyze' else self.policy.compose_minute
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM requests WHERE stamp<=?',(now-60,))
            db.execute('DELETE FROM attempts WHERE stamp<?',(now-8*86400,))
            count=db.execute('SELECT count(*) FROM requests WHERE client=? AND route=? AND stamp>?',(client,route,now-60)).fetchone()[0]
            if count >= limit:
                raise HTTPException(429,'Too many requests. Wait a minute, then retry.',headers={'Retry-After':'60'})
            db.execute('INSERT INTO requests VALUES (?,?,?)',(now,client,route))

    def cost(self, input_tokens, output_tokens):
        return charge_for(self.policy,input_tokens,output_tokens)

    def reserve(self, address, payload):
        now=self.clock(); day=int(now//86400)*86400; client=self.client(address,now)
        charge=estimated_charge(self.policy,payload)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            count,total=db.execute('SELECT count(*),coalesce(sum(charged_micros),0) FROM attempts WHERE stamp>=?',(day,)).fetchone()
            client_count=db.execute('SELECT count(*) FROM attempts WHERE stamp>=? AND client=?',(day,client)).fetchone()[0]
            minute=db.execute('SELECT count(*) FROM attempts WHERE stamp>?',(now-60,)).fetchone()[0]
            if minute>=self.policy.global_minute:
                raise HTTPException(429,'AI review is busy. Wait a minute, then retry.',headers={'Retry-After':'60'})
            if client_count>=self.policy.client_daily:
                raise HTTPException(429,'Your daily AI review allowance is reached. Try again tomorrow.',headers={'Retry-After':str(int(day+86400-now)+1)})
            if count>=self.policy.global_daily or total+charge>self.policy.budget_micros:
                raise HTTPException(503,'The daily AI review allowance is reached. Please try again tomorrow.',headers={'Retry-After':str(int(day+86400-now)+1)})
            return db.execute('INSERT INTO attempts(stamp,client,charged_micros) VALUES (?,?,?)',(now,client,charge)).lastrowid

    def finish(self, attempt, usage=None, outcome='failed'):
        input_tokens,output_tokens=usage_counts(usage)
        # Errors/timeouts retain their full reservation. Missing metadata does
        # too. Never refund an ambiguous provider attempt or an invalid reply.
        charge=self.cost(input_tokens,output_tokens)
        with self.connect() as db:
            db.execute('UPDATE attempts SET charged_micros=max(charged_micros,?),input_tokens=?,output_tokens=?,outcome=? WHERE id=?',
                       (charge,input_tokens,output_tokens,outcome,attempt))


@lru_cache(maxsize=8)
def ledger(policy):
    return Ledger(policy)


def get_ledger():
    try:
        backend=os.getenv('USAGE_BACKEND','sqlite')
        if backend=='upstash':
            from .redis_limits import RedisConfig, redis_ledger
            return redis_ledger(Policy.environment(),RedisConfig.environment())
        if backend!='sqlite' or os.getenv('VERCEL')=='1': raise ValueError('Persistent shared storage is required')
        return ledger(Policy.environment())
    except (ValueError,InvalidOperation,OSError,sqlite3.Error):
        raise unavailable() from None


def enforce_request(address, route):
    try: get_ledger().request(address,route)
    except (OSError,sqlite3.Error): raise unavailable() from None


def reserve_attempt(address, payload):
    if os.getenv('AI_ENABLED','true').lower()!='true':
        raise HTTPException(503,'AI review is temporarily paused. Please try again later.',
                            headers={'X-Review-Error':'ai_paused','X-Review-Retryable':'false'})
    try: return get_ledger().reserve(address,payload)
    except (OSError,sqlite3.Error): raise unavailable() from None


def finish_attempt(attempt, usage=None, outcome='failed'):
    try: get_ledger().finish(attempt,usage,outcome)
    except (OSError,sqlite3.Error): raise unavailable() from None
