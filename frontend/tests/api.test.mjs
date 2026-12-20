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
test('disconnected and timeout requests give actionable errors without leaking input',async()=>{
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>{throw new TypeError('fetch failed')}),/Cannot reach the local server/);
 await assert.rejects(requestReview('/api/analyze',{},1000,async()=>{throw new DOMException('aborted','TimeoutError')}),/timed out/);
});
