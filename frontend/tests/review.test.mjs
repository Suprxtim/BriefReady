import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergeReview,isDeliverable,exportDraft,remainingQuestions} from '../src/review.ts';
const item={id:'a',text:'Contact form',quote:'Contact form',status:'Confirmed',slot:'features',kind:'requirement',start:0,end:12,reason:'Explicit'};
const review={source:'Contact form',items:[item],questions:[{id:'q',text:'When?',slot:'deadline'}],provider:'Test',notice:'',brief:'Generated brief'};
test('review regeneration preserves manually edited content and clears omitted checklist completion',()=>{
 const draft={review,brief:'My edits',questions:'My questions',checked:['a'],briefEdited:true,questionsEdited:true};
 const next=mergeReview(draft,{...review,items:[{...item,included:false}]},{a:'omit'});
 assert.equal(next.brief,'My edits');assert.equal(next.questions,'My questions');assert.deepEqual(next.checked,[]);assert.equal(next.decisions.a,'omit');
});
test('untouched content tracks review decisions',()=>{
 const next=mergeReview({review,brief:'Old',questions:'Old',checked:[]},{...review,brief:'New'},{});
 assert.equal(next.brief,'New');assert.equal(next.questions,'1. When?');
});
test('exclusions, constraints and dismissed requirements are never deliverables',()=>{
 assert.ok(isDeliverable(item));for(const override of [{kind:'exclusion'},{kind:'constraint'},{included:false},{status:'Unclear'}])assert.equal(isDeliverable({...item,...override}),false);
});
test('export preserves edits, human attribution and omits excluded checklist entries',()=>{
 const draft={review:{...review,items:[{...item,included:false,review_action:'omit',original_status:'Confirmed'}]},brief:'Custom brief',questions:'Custom questions',checked:[]};
 const text=exportDraft(draft,[]);assert.ok(text.startsWith('Custom brief'));assert.ok(text.includes('Custom questions'));assert.ok(!text.includes('- [ ] Contact form'));assert.ok(text.includes('Human action: omit'));
});
test('restored additional questions are not appended twice',()=>{
 const extra={id:'extra',text:'Who supplies hosting?',slot:'hosting'};
 const draft={review:{...review,all_questions:[...review.questions,extra]},brief:'My brief',questions:'1. When?\n\n2. Who supplies hosting?',checked:[]};
 assert.deepEqual(remainingQuestions(draft),[]);
 assert.deepEqual(remainingQuestions({...draft,questions:'1. When?'}),[extra]);
});
