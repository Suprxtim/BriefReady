import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reconciliationActions,reconciliationBody,followUpCandidates} from '../src/followUp.ts';
const old={id:'old',quote:'Launch in May.',slot:'deadline',status:'Confirmed'};
const added={id:'new',quote:'Launch in June.',slot:'deadline',status:'Confirmed'};
const base={source:old.quote,items:[old],extraction:{items:[old]}};
const reply={source:added.quote,items:[added],extraction:{items:[added]}};
test('follow-up requires explicit approval and replacement choice',()=>{
 const draft={review:base,decisions:{}};
 assert.throws(()=>reconciliationBody(draft,reply,{}),/every/);
 assert.throws(()=>reconciliationBody(draft,reply,{new:{decision:'approve',replace:''}}),/Choose/);
 const body=reconciliationBody(draft,reply,{new:{decision:'approve',replace:'old'}});
 assert.equal(body.source,base.source+'\n\nClient follow-up:\n'+reply.source);
 assert.deepEqual(body.actions,[{id:'old',action:'omit'}]);
 assert.equal(body.extraction.items.length,2);
 assert.equal(draft.review,base);
});
test('rejected or duplicate follow-up cannot overwrite a draft',()=>{
 assert.throws(()=>reconciliationBody({review:base},reply,{new:{decision:'reject',replace:''}}),/unchanged/);
 assert.deepEqual(followUpCandidates(base,{...reply,items:[old]}),[]);
});

test('two approved alternatives cannot silently replace the same deadline',()=>{
 const alternative={...added,id:'alternative',quote:'Launch in July.'};
 const proposed={source:added.quote+' '+alternative.quote,items:[added,alternative],extraction:{items:[added,alternative]}};
 const approve={decision:'approve',replace:'old'};
 assert.throws(()=>reconciliationBody({review:base},proposed,{new:approve,alternative:approve}),/replace the same requirement/);
 const body=reconciliationBody({review:base},proposed,{new:approve,alternative:{decision:'reject',replace:'old'}});
 assert.deepEqual(body.decisions,{old:'omit'});
 assert.deepEqual(body.extraction.items,[old,added,alternative]);
});

test('a replacement cannot target a dismissed or unrelated requirement',()=>{
 for(const item of [{...old,included:false},{...old,slot:'features'}]){
  assert.throws(()=>reconciliationBody({review:{...base,items:[item]}},reply,{new:{decision:'approve',replace:'old'}}),/Choose whether/);
 }
});

test('a rejected recovered phrase stays dismissed when its source offset and ID change',()=>{
 const vague={id:'vague-in-reply',quote:'modern',slot:'features',status:'Unclear',start:16,end:22};
 const dated={...added,start:0,end:15};
 const proposed={source:'Launch in June. modern',items:[dated,vague],extraction:{items:[dated]}};
 const choices={new:{decision:'approve',replace:'old'},[vague.id]:{decision:'reject',replace:''}};
 const body=reconciliationBody({review:base,decisions:{gone:'not_applicable'}},proposed,choices);
 const offset=body.source.length-proposed.source.length;
 const recovered={...vague,id:'vague-in-combined',start:offset+16,end:offset+22};
 const preview={items:[old,{...dated,start:offset,end:offset+15},recovered]};
 assert.deepEqual(reconciliationActions(base,proposed,preview,choices,body.decisions),{old:'omit',[recovered.id]:'omit'});
 assert.throws(()=>reconciliationActions(base,proposed,{items:[old,recovered]},choices,body.decisions),/approved proposal/);
 assert.throws(()=>reconciliationActions(base,proposed,{items:[...preview.items,{...recovered,id:'surprise',start:999}]},choices,body.decisions),/not reviewed/);
});
