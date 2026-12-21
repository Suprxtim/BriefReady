"""Run the production profile on loopback with AI paused and a disposable ledger.

No real key, provider calls, public port, or changes to .env are required.
"""
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
import time
import httpx
from dotenv import dotenv_values

ROOT=Path(__file__).resolve().parents[1]

def main():
    (ROOT/'tmp').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='production-smoke-',dir=ROOT/'tmp') as directory:
        env=os.environ.copy()
        env.update({k:v for k,v in dotenv_values(ROOT/'.env.production.example').items() if v is not None})
        env.pop('VERCEL',None)
        env.update(GEMINI_API_KEY='fake-local-smoke-key-never-sent',AI_ENABLED='false',USAGE_BACKEND='sqlite',
                   USAGE_DB_PATH=str(Path(directory)/'usage.sqlite3'))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
        base=f'http://127.0.0.1:{port}'
        def launch():
            log=open(Path(directory)/'server.log','w',encoding='utf-8')
            process=subprocess.Popen([sys.executable,'-m','uvicorn','backend.main:app','--host','127.0.0.1',
                                      '--port',str(port),'--workers','1','--no-access-log','--no-proxy-headers'],
                                     cwd=ROOT,env=env,stdout=log,stderr=log)
            return process,log
        def stop(process,log):
            process.terminate()
            try: process.wait(timeout=5)
            except subprocess.TimeoutExpired: process.kill(); process.wait(timeout=5)
            log.close()
        def wait_ready(process):
            for _ in range(100):
                if process.poll() is not None: raise RuntimeError('Production startup failed; inspect the local configuration.')
                try:
                    if httpx.get(base+'/api/ready',timeout=1).status_code==200: return
                except httpx.TransportError: pass
                time.sleep(.1)
            raise RuntimeError('Production readiness timed out.')
        process,log=launch()
        try:
            wait_ready(process)
            with httpx.Client(base_url=base,timeout=5) as client:
                for route in ['/','/workspace','/workspace/']:
                    response=client.get(route)
                    assert response.status_code==200 and '<div id="root">' in response.text,route
                    assert response.headers['X-Frame-Options']=='DENY'
                html=client.get('/').text
                asset=re.search(r'src="(/assets/[^"]+\.js)"',html).group(1)
                assert client.get(asset).status_code==200
                for route in ['/.env','/docs','/openapi.json','/api/not-real']:
                    assert client.get(route).status_code==404,route
                assert client.get('/api/ready',headers={'Host':'untrusted.example'}).status_code==400
                source='Build a one-page website.'
                for _ in range(3):
                    response=client.post('/api/analyze',json={'source':source})
                    assert response.status_code==503 and 'paused' in response.text
                assert client.post('/api/analyze',json={'source':source}).status_code==429
                assert client.post('/api/compose',json={'source':source,'extraction':{'items':[]},'actions':[]}).status_code==200
        finally:
            stop(process,log)
        # Restarting the application must not reset the request allowance.
        process,log=launch()
        try:
            wait_ready(process)
            response=httpx.post(base+'/api/analyze',json={'source':'Build a one-page website.'},timeout=5)
            assert response.status_code==429
        finally:
            stop(process,log)
    print('PASS: production startup, SPA routes/assets, readiness, hidden docs/secrets, allowed hosts, paused AI, compose and persisted request limits across restart.')

if __name__=='__main__': main()
