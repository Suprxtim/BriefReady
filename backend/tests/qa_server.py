"""Local-only browser QA harness. Never loaded by the production application.

python -m uvicorn backend.tests.qa_server:app --host 127.0.0.1 --port 8001 --no-access-log
Recorded synthetic responses avoid Gemini costs. Prefix new input with QA_QUOTA,
QA_BUSY, QA_BAD_GATEWAY, QA_INVALID, or QA_SLOW to exercise failure/retry paths.
"""
import asyncio
import json
from pathlib import Path
from fastapi import FastAPI,Request
from fastapi.responses import JSONResponse,PlainTextResponse,HTMLResponse
from fastapi.staticfiles import StaticFiles
from backend.engine import validate,Extraction
from backend.review import compose,ReviewAction

app=FastAPI()
root=Path(__file__).resolve().parents[2]

@app.middleware('http')
async def block_automatic_copy_for_qa(request:Request,call_next):
    response=await call_next(request)
    response.headers['Permissions-Policy']='clipboard-write=()'
    return response

@app.get('/api/health')
def health(): return {'status':'ok','provider':'Local QA fixtures'}

@app.get('/')
@app.get('/workspace')
@app.get('/workspace/')
def index(request:Request):
    # Faults exist only on the explicitly started loopback QA harness. They do
    # not touch real browser storage or alter the production application's API.
    script=''
    if request.query_params.get('clipboard')=='blocked':
        script+="Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('QA clipboard denied'))},configurable:true});"
    if request.query_params.get('storage')=='blocked':
        script+="Object.defineProperty(window,'localStorage',{get:()=>{throw new DOMException('QA storage denied','SecurityError')},configurable:true});"
    if request.query_params.get('storage')=='corrupt':
        script+="const originalStorage=window.localStorage;Object.defineProperty(window,'localStorage',{value:{getItem:k=>k==='briefready-draft'?'{broken':originalStorage.getItem(k),setItem:(k,v)=>originalStorage.setItem(k,v),removeItem:k=>originalStorage.removeItem(k)},configurable:true});"
    html=(root/'frontend/dist/index.html').read_text(encoding='utf-8')
    return HTMLResponse(html.replace('<head>','<head><script>'+script+'</script>',1))

@app.post('/api/analyze')
async def analyze(request:Request):
    source=(await request.json())['source']
    if source.startswith('QA_QUOTA'):return JSONResponse({'detail':'AI quota reached. Please try again later.'},status_code=503)
    if source.startswith('QA_BUSY'):return JSONResponse({'detail':'Reviewer is busy. Try again shortly.'},status_code=429)
    if source.startswith('QA_BAD_GATEWAY'):return PlainTextResponse('<html>Bad gateway</html>',status_code=502)
    if source.startswith('QA_INVALID'):return {'items':[]}
    if source.startswith('QA_SLOW'):await asyncio.sleep(5)
    rows=json.loads((root/'docs/label-evaluation-results.json').read_text(encoding='utf-8'))
    row=next((r for r in rows if r['source']==source),None)
    if row:return validate(source,Extraction.model_validate(row['extraction']),'Local QA fixtures')
    # Unknown QA input stays uncertain rather than pretending a recorded source fits.
    from backend.engine import local_extract
    return validate(source,local_extract(source),'Local review')

@app.post('/api/compose')
async def recompose(request:Request):
    body=await request.json()
    return compose(body['source'],Extraction.model_validate(body['extraction']),[ReviewAction.model_validate(a) for a in body['actions']],body['provider'])

app.mount('/',StaticFiles(directory=root/'frontend/dist',html=True),name='web')
