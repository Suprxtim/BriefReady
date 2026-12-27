import {useEffect, useState} from 'react';
import {Button} from '@/components/ui/button';
import {requestAmbiguity, ReviewError, type AmbiguityResult} from './api';
import {hasClientQuestion} from './clientQuestions';
import type {Draft, Item} from './review';

export function AmbiguityExplorer({draft,item,disabled,onAddQuestion,onViewQuestions}:{
 draft:Draft;item:Item;disabled:boolean;onAddQuestion:(question:string)=>void;onViewQuestions?:()=>void;
}){
 const [result,setResult]=useState<AmbiguityResult|null>(null);
 const [error,setError]=useState<ReviewError|null>(null);
 const [busy,setBusy]=useState(false);
 const [now,setNow]=useState(Date.now);
 const waiting=!!error&&error.retryAt>now;

 useEffect(()=>{
  if(!error||error.retryAt<=Date.now())return;
  const timer=setTimeout(()=>setNow(Date.now()),error.retryAt-Date.now());
  return ()=>clearTimeout(timer);
 },[error]);

 async function explore(){
  if(busy||disabled||(error&&error.retryAt>Date.now()))return;
  setBusy(true);
  setError(null);
  try{
   setResult(await requestAmbiguity({
    source:draft.review.source,
    extraction:draft.review.extraction,
    provider:draft.review.provider,
    actions:Object.entries(draft.decisions||{}).map(([id,action])=>({id,action})),
    item_id:item.id,
   }));
  }catch(error){
   setError(error instanceof ReviewError?error:new ReviewError('Could not explore this requirement. Please try again.'));
   setNow(Date.now());
  }finally{
   setBusy(false);
  }
 }

 return <section className="ambiguity-panel" aria-label={`Ambiguity Explorer for ${item.text}`} aria-busy={busy}>
  <p>Consider possible meanings before asking the client what they intend.</p>
  {!result&&(!error||error.retryable)&&<Button type="button" size="sm" variant="outline" disabled={disabled||busy||waiting} onClick={explore}>
   {busy?'Exploring…':waiting?'Retry available shortly':error?'Retry exploration':'Generate interpretations'}
  </Button>}
  {busy&&<span role="status">Exploring this requirement.</span>}
  {error&&<p role="alert">{error.message}</p>}
  {result&&<div aria-live="polite">
   {result.alternatives.length?<><h4>Hypothetical interpretations</h4><ul>{result.alternatives.map(option=><li key={option.interpretation}>
    <strong>{option.interpretation}</strong><p>{option.scope_impact}</p>
   </li>)}</ul></>:<p>There isn’t enough detail to suggest distinct interpretations. Start with this question.</p>}
   <h4>Question for the client</h4>
   <p>{result.question}</p>
   <div className="card-controls">
    <Button type="button" size="sm" variant="outline" disabled={disabled||hasClientQuestion(draft.questions,result.question)} onClick={()=>onAddQuestion(result.question)}>
     {hasClientQuestion(draft.questions,result.question)?'Question added':'Add to client questions'}
    </Button>
    {hasClientQuestion(draft.questions,result.question)&&onViewQuestions&&<Button type="button" size="sm" variant="ghost" onClick={onViewQuestions}>View client questions</Button>}
   </div>
  </div>}
 </section>;
}
