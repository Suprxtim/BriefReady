"""Check recorded synthetic live responses; makes no network calls."""
import json
import sys
from pathlib import Path

def assess(path):
    cases=json.loads(Path(path).read_text(encoding='utf-8'))
    checks=[]
    def check(name,condition):
        checks.append((name,bool(condition)))
    for case in cases:
        d=case.get('result',{})
        check(case['id']+': successful Gemini response',case.get('status_code')==200 and d.get('provider')=='Gemini')
        encoded=case['source'].encode('utf-16-le')
        quoted=[i for i in d.get('items',[]) if i.get('quote')]
        check(case['id']+': every evidence span exact',all(encoded[i['start']*2:i['end']*2].decode('utf-16-le')==i['quote'] for i in quoted))
        check(case['id']+': no fabricated missing evidence',all(i['quote'] is None and i['start'] is None for i in d.get('items',[]) if i['status']=='Missing'))
        check(case['id']+': short question list',0<len(d.get('questions',[]))<=7)
        if case['id']=='clear-scope':
            check('clear-scope: budget and revisions stay confirmed',all(any(i['slot']==slot and i['status']=='Confirmed' for i in quoted) for slot in ['budget','acceptance']))
            check('clear-scope: payment exclusion separated','## Explicitly excluded' in d.get('brief','') and any(i.get('kind')=='exclusion' and 'payments' in i['quote'] for i in quoted))
            check('clear-scope: no questions about excluded payments',not any(q['slot']=='payments' for q in d['questions']))
        if case['id']=='conflicting-dates':
            dates=[i for i in quoted if i['slot']=='deadline']
            check('conflicts: both dates visible',any('15 March' in i['quote'] for i in dates) and any('20 March' in i['quote'] for i in dates))
            check('conflicts: neither date confirmed',all(i['status']=='Unclear' for i in dates))
        if case['id']=='partial-decisions':
            check('partial: known domain plus missing hosting',any(i['slot']=='hosting' and i['status']=='Confirmed' for i in quoted) and any(i['text']=='Hosting responsibility' and i['status']=='Missing' for i in d['items']))
            check('partial: UPI confirmed, refunds not invented',any(i['status']=='Confirmed' and 'UPI' in i['quote'] for i in quoted) and any(i['text']=='Refund and failure rules' for i in d['items']))
        if case['id']=='conditional':
            check('conditional: booking not confirmed',not any(i['status']=='Confirmed' and 'booking' in i['quote'] for i in quoted))
    return checks

if __name__=='__main__':
    results=assess(sys.argv[1] if len(sys.argv)>1 else 'tmp/live-final.json')
    for label,passed in results: print(('PASS ' if passed else 'FAIL ')+label)
    print(f'{sum(passed for _,passed in results)}/{len(results)} checks passed')
    sys.exit(0 if all(passed for _,passed in results) else 1)
