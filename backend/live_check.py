"""Explicit opt-in live probe using public synthetic fixtures. Never prints secrets."""
import argparse
import json
import time
from pathlib import Path
import httpx

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output', default='tmp/live-baseline.json')
    parser.add_argument('--limit',type=int,default=6)
    args=parser.parse_args()
    cases=json.loads(Path('backend/tests/live_cases.json').read_text(encoding='utf-8'))[:args.limit]
    results=[]
    for case in cases:
        start=time.monotonic()
        try:
            r=httpx.post('http://127.0.0.1:8000/api/analyze',json={'source':case['source']},timeout=90)
            data=r.json()
            result={**case,'status_code':r.status_code,'seconds':round(time.monotonic()-start,2),'result':data}
        except Exception as exc:
            result={**case,'error':type(exc).__name__}
        results.append(result)
        path=Path(args.output);path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
        print(case['id'], result.get('status_code',result.get('error')), result.get('seconds'), flush=True)
        if result.get('status_code')==200:
            for item in data['items']:
                print(' ',item['status'],item['slot'],repr(item['text']),flush=True)
        else:
            print(' ',result.get('result',{}).get('detail','Connection failed'),flush=True)

if __name__=='__main__':main()
