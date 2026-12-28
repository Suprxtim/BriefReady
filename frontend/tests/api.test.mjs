import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestReview} from '../src/api.ts';
test('quota and busy errors preserve the useful server message',async()=>{
 for(const status of [429,503])await assert.rejects(requestReview('/api/analyze',{source:'Build a site.'},1000,async()=>Response.json({detail:'Please retry shortly.'},{status})),/Please retry shortly/);
});
test('non-JSON responses and malformed successful reviews fail clearly',async()=>{
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>new Response('<html>Bad gateway</html>',{status:502})),/server could not complete/);
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>Response.json({items:[]})),/invalid review/);
});
test('a Stress Test validation failure explains how to generate scenarios again',async()=>{
 await assert.rejects(requestReview('/api/stress-test',{},1000,async()=>Response.json({detail:[]},{status:422})),error=>{
  assert.match(error.message,/Stress Test could not use this review/);
  assert.equal(error.retryable,false);
  return true;
 });
});
test('disconnected and timeout requests give actionable errors without leaking input',async()=>{
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>{throw new TypeError('fetch failed')}),/Cannot reach BriefReady/);
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>{throw new DOMException('aborted','TimeoutError')}),/timed out/);
});
test('recovery respects server cooldowns and non-retryable errors',async()=>{
 const before=Date.now();
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>Response.json({detail:'AI quota reached.'},{status:503,headers:{'Retry-After':'60','X-Review-Error':'ai_quota','X-Review-Retryable':'true'}})),error=>{
  assert.equal(error.retryable,true);assert.equal(error.code,'ai_quota');assert.ok(error.retryAt>=before+60000);return true;
 });
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>Response.json({detail:'Revise this request.'},{status:503,headers:{'X-Review-Retryable':'false'}})),error=>{assert.equal(error.retryable,false);return true});
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>Response.json({detail:[]},{status:422})),error=>{assert.equal(error.retryable,false);return true});
});
test('gateway errors retain cooldowns even with a non-JSON body',async()=>{
 const before=Date.now();
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>new Response('Bad gateway',{status:503,headers:{'Retry-After':'30'}})),error=>{assert.equal(error.retryable,true);assert.ok(error.retryAt>=before+30000);return true});
});
test('HTTP-date Retry-After works and malformed values do not block retries forever',async()=>{
 const when=Math.floor(Date.now()/1000)*1000+60000;
 for(const header of [new Date(when).toUTCString(),'not a date','-10','Infinity']){
  await assert.rejects(requestReview('/api/analyze',{},1000,async()=>Response.json({detail:'Busy'},{status:429,headers:{'Retry-After':header}})),error=>{
   assert.equal(error.retryable,true);assert.equal(header===new Date(when).toUTCString()?error.retryAt:0,header===new Date(when).toUTCString()?when:0);
   if(header!==new Date(when).toUTCString())assert.ok(error.retryAt<=Date.now());return true;
  });
 }
});
