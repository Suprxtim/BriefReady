import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendClientQuestion,findSimilarClientQuestion} from '../src/clientQuestions.ts';

const existing='Do staff need to approve a class booking, or can visitors reserve a spot immediately?';
const similar='Should class bookings be approved by staff or confirmed instantly?';

test('similarity finds overlapping booking questions while leaving distinct questions alone',()=>{
 const draft=`1. How far ahead can visitors book classes?\n\n2. ${existing}`;
 assert.equal(findSimilarClientQuestion(draft,similar),existing);
 assert.equal(findSimilarClientQuestion(draft,'Can customers cancel a class booking online?'),undefined);
});

test('appending keeps the exact draft text and suppresses equivalent formatting of the same question',()=>{
 const draft=`1.  ${existing}  \r\n\r\n3. My own question?  `;
 assert.equal(appendClientQuestion(draft,existing.toUpperCase().slice(0,-1)),draft);
 assert.equal(appendClientQuestion(draft,similar),`${draft}\r\n\r\n4. ${similar}`);
});
