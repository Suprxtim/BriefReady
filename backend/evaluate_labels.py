"""Live, opt-in evaluation against pre-authored synthetic expectations.

These checks are selected semantic assertions, not a full human-labelled recall benchmark.
Run from the repository root: python -m backend.evaluate_labels --output tmp/labels-before.json
"""
import argparse
import asyncio
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv
from .engine import validate
from .main import gemini

def assess(case, result):
    checks=[]
    items=result['items']
    for anchor, status in case.get('expect',[]):
        matching=[i for i in items if anchor.casefold() in (i.get('quote') or '').casefold()]
        checks.append({'expect':f'{anchor} → {status}','passed':any(i['status']==status for i in matching) and not any(i['status']=='Confirmed' for i in matching if status=='Unclear')})
    for title in case.get('must_missing',[]):
        checks.append({'expect':f'Missing: {title}','passed':any(i['status']=='Missing' and i['text']==title for i in items)})
    for title in case.get('absent_missing',[]):
        checks.append({'expect':f'No irrelevant missing: {title}','passed':not any(i['status']=='Missing' and i['text']==title for i in items)})
    for anchor in case.get('not_exclusion',[]):
        checks.append({'expect':f'Not exclusion: {anchor}','passed':not any(anchor.casefold() in (i.get('quote') or '').casefold() and i.get('kind')=='exclusion' for i in items)})
    encoded=case['source'].encode('utf-16-le')
    checks.append({'expect':'Exact evidence spans','passed':all(encoded[i['start']*2:i['end']*2].decode('utf-16-le')==i['quote'] for i in items if i.get('quote'))})
    return checks

async def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',default='tmp/labels-before.json');parser.add_argument('--cases',default='backend/tests/label_cases.json');parser.add_argument('--delay',type=float,default=4);parser.add_argument('--resume',action='store_true');args=parser.parse_args()
    load_dotenv('.env')
    if not os.getenv('GEMINI_API_KEY'): raise SystemExit('A local Gemini key is required.')
    cases=json.loads(Path(args.cases).read_text(encoding='utf-8'))
    path=Path(args.output)
    results=json.loads(path.read_text(encoding='utf-8')) if args.resume and path.exists() else []
    for case in cases:
        if any(r['id']==case['id'] and 'error' not in r for r in results): continue
        try:
            extraction=await gemini(case['source'])
            result=validate(case['source'],extraction,'Gemini')
            checks=assess(case,result)
            row={**case,'checks':checks,'extraction':extraction.model_dump(),'result':result,'evaluated_at':datetime.now(timezone.utc).isoformat(),'model':os.getenv('GEMINI_MODEL','gemini-3.5-flash-lite')}
            failures=[c['expect'] for c in checks if not c['passed']]
            print(case['id'], 'PASS' if not failures else 'FAIL: '+'; '.join(failures),flush=True)
        except Exception as exc:
            row={**case,'error':getattr(exc,'detail',type(exc).__name__)}
            print(case['id'],'ERROR',row['error'],flush=True)
        results=[r for r in results if r['id']!=case['id']]+[row]
        path=Path(args.output);path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
        await asyncio.sleep(args.delay)
    checks=[c for r in results for c in r.get('checks',[])]
    print(f'{sum(c["passed"] for c in checks)}/{len(checks)} assertions; {sum("error" in r for r in results)} request errors')

if __name__=='__main__':asyncio.run(main())
