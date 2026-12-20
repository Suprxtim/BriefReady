import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serializeDraft,restoreDraft,isReview,writeSaved,readSaved} from '../src/persistence.ts';
const source='Include a contact form.';
const item={id:'abc',text:source,quote:source,status:'Confirmed',slot:'features',kind:'requirement',start:0,end:source.length,reason:'Explicit',review_action:'uncertain',original_status:'Confirmed'};
const draft={review:{source,items:[item],questions:[],rejected:[],provider:'Test',notice:''},brief:'# Edited brief\n\nKeep my changes.',questions:'My own questions',checked:['abc'],decisions:{abc:'uncertain'},briefEdited:true,questionsEdited:true};
test('save and restore preserve edits, review decisions, completion and removals',()=>{
 const saved=restoreDraft(serializeDraft(draft,['abc']));assert.deepEqual(saved.draft,draft);assert.deepEqual(saved.excluded,['abc']);
});
test('older valid envelopes retain content and conservatively protect edits',()=>{
 const old={...draft};delete old.briefEdited;delete old.questionsEdited;
 const restored=restoreDraft(JSON.stringify({draft:old,excluded:[]}));assert.equal(restored.draft.brief,draft.brief);assert.equal(restored.draft.briefEdited,true);
});
test('corrupt or incomplete storage is rejected before replacing the current draft',()=>{
 for(const raw of [null,'{','null',JSON.stringify({version:2,draft,excluded:[]}),JSON.stringify({draft:{...draft,questions:null},excluded:[]}),JSON.stringify({draft:{...draft,checked:'abc'},excluded:[]}),JSON.stringify({draft:{...draft,decisions:{abc:'invalid'}},excluded:[]}),JSON.stringify({draft,excluded:['unknown']})])assert.throws(()=>restoreDraft(raw));
 assert.equal(draft.brief,'# Edited brief\n\nKeep my changes.');
});
test('damaged evidence spans and missing question fields cannot crash the workspace',()=>{
 assert.equal(isReview({...draft.review,items:[{...item,start:1}]}),false);
 assert.equal(isReview({...draft.review,questions:[{id:'q'}]}),false);
 assert.equal(isReview({...draft.review,rejected:[null]}),false);
});
test('snapshot includes checklist and decisions for unsaved-change protection',()=>{
 const before=serializeDraft(draft,[]);
 assert.notEqual(before,serializeDraft({...draft,checked:[]},[]));
 assert.notEqual(before,serializeDraft({...draft,decisions:{}},[]));
 assert.notEqual(before,serializeDraft(draft,['abc']));
});
test('storage denial is reported and a failed save does not produce a saved snapshot',()=>{
 const denied={getItem(){throw new DOMException('Blocked','SecurityError')},setItem(){throw new DOMException('Full','QuotaExceededError')}};
 assert.throws(()=>readSaved(denied),/storage is unavailable/);
 assert.throws(()=>writeSaved(denied,draft,[]));
 assert.equal(draft.questions,'My own questions');
});
