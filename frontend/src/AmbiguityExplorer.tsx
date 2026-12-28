import {useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {requestAmbiguity, ReviewError, type AmbiguityResult} from './api';
import {ClientQuestionActions} from './ClientQuestionActions';
import {useRetryDelay} from './useRetryDelay';
import type {Draft, Item} from './review';

export function AmbiguityExplorer({draft,item,disabled,onAddQuestion,onViewQuestions,onNext}:{
 draft:Draft;item:Item;disabled:boolean;onAddQuestion:(question:string)=>void;onViewQuestions?:()=>void;onNext?:()=>void;
}){
 const [result,setResult]=useState<AmbiguityResult|null>(null);
 const [error,setError]=useState<ReviewError|null>(null);
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 const retryLabel=useRetryDelay(error?.retryAt);

 async function explore(){
  if(pending.current||disabled||error?.retryable===false||(error&&error.retryAt>Date.now()))return;
  pending.current=true;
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
  }finally{
   pending.current=false;
   setBusy(false);
  }
 }

 return <section className="ambiguity-panel" aria-label={`Ambiguity Explorer for ${item.text}`} aria-busy={busy}>
  {onNext&&<p className="sample-step">1 of 3 · Clarify booking</p>}
  <p>Consider possible meanings before asking the client what they intend.</p>
  {!result&&(!error||error.retryable)&&<Button type="button" size="sm" variant="outline" data-explore-generation disabled={disabled||busy||!!retryLabel} onClick={explore}>
   {busy?'Exploring…':retryLabel??(error?'Retry exploration':'Generate interpretations')}
  </Button>}
  {busy&&<span role="status">Exploring this requirement.</span>}
  {error&&<p role="alert">{error.message}</p>}
  {result&&<div aria-live="polite">
   {result.alternatives.length?<><h4>Hypothetical interpretations</h4><ul>{result.alternatives.map(option=><li key={option.interpretation}>
    <strong>{option.interpretation}</strong><p>{option.scope_impact}</p>
   </li>)}</ul></>:<p>There isn’t enough detail to suggest distinct interpretations. Start with this question.</p>}
   <h4>Question for the client</h4>
   <p>{result.question}</p>
   <ClientQuestionActions question={result.question} existingQuestions={draft.questions} disabled={disabled}
    onAddQuestion={onAddQuestion} onViewQuestions={onViewQuestions}/>
  </div>}
  {onNext&&<Button type="button" size="sm" variant={result?'default':'outline'} className="sample-next-step" disabled={disabled||busy} onClick={onNext}>
   {result?'Next: Check booking edge cases':'Skip to booking edge cases'}
  </Button>}
 </section>;
}
