import {useEffect, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';
import {hasClientQuestion} from './clientQuestions';
import {requestStressTest, ReviewError, type StressScenario} from './api';
import type {Draft} from './review';

export function ScenarioStressTest({draft,disabled,onAddQuestion,onViewQuestions}:{
 draft:Draft;disabled:boolean;onAddQuestion:(question:string)=>void;onViewQuestions?:()=>void;
}){
 const [scenarios,setScenarios]=useState<StressScenario[]|null>(null);
 const [dismissed,setDismissed]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<ReviewError|null>(null);
 const [now,setNow]=useState(Date.now);
 const pending=useRef(false);
 const waiting=!!error&&error.retryAt>now;
 const visible=scenarios?.filter(item=>!dismissed.includes(item.question));

 useEffect(()=>{
  if(!error||error.retryAt<=Date.now())return;
  const timer=setTimeout(()=>setNow(Date.now()),Math.max(0,error.retryAt-Date.now()));
  return ()=>clearTimeout(timer);
 },[error]);

 async function generate(){
  if(pending.current||disabled||(error&&error.retryAt>Date.now()))return;
  pending.current=true;
  setBusy(true);
  setError(null);
  try{
   const result=await requestStressTest({
    source:draft.review.source,
    extraction:draft.review.extraction,
    provider:draft.review.provider,
    actions:Object.entries(draft.decisions||{}).map(([id,action])=>({id,action})),
   });
   setScenarios(result.scenarios);
  }catch(failure){
   setError(failure instanceof ReviewError?failure:new ReviewError('Could not generate scenarios. Please try again.'));
   setNow(Date.now());
  }finally{
   pending.current=false;
   setBusy(false);
  }
 }

 return <section id="scenario-stress-test" className="reconciliation" aria-labelledby="stress-test-heading" aria-busy={busy} tabIndex={-1}>
  <h2 id="stress-test-heading">Scenario Stress Test</h2>
  <p>Find edge cases in your reviewed brief and ask the client how to handle them. Scenarios are hypothetical. Questions you add can be saved with your draft.</p>
  <Button type="button" disabled={disabled||busy||waiting||error?.retryable===false} onClick={generate}>
   {busy?'Checking scenarios…':waiting?'Retry available shortly':error?'Retry stress test':scenarios?'Generate new scenarios':'Generate scenarios'}
  </Button>
  {busy&&<p role="status">Checking your reviewed requirements for edge cases.</p>}
  {error&&<p role="alert">{error.message}</p>}
  {visible&&<div aria-live="polite">
   {!visible.length&&<p>{scenarios?.length?'All scenarios dismissed.':'No new edge cases were found in this review.'}</p>}
   {visible.map(item=>{
    const evidence=draft.review.items.find(requirement=>requirement.id===item.requirement_id);
    return <article key={item.question}>
     <h3>What if…</h3>
     <p>{item.situation}</p>
     {evidence?.quote&&<blockquote>{evidence.quote}</blockquote>}
     <h4>Question for the client</h4>
     <p>{item.question}</p>
     <div className="card-controls">
      <Button type="button" size="sm" variant="outline" disabled={disabled||hasClientQuestion(draft.questions,item.question)} onClick={()=>onAddQuestion(item.question)}>
       {hasClientQuestion(draft.questions,item.question)?'Question added':'Add to client questions'}
      </Button>
      {hasClientQuestion(draft.questions,item.question)&&onViewQuestions&&<Button type="button" size="sm" variant="ghost" onClick={onViewQuestions}>View client questions</Button>}
      <Button type="button" size="sm" variant="ghost" aria-label={`Dismiss scenario: ${item.situation}`} onClick={()=>setDismissed(current=>[...current,item.question])}>Dismiss</Button>
     </div>
    </article>;
   })}
  </div>}
 </section>;
}
