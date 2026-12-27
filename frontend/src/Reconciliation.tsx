import React,{useState} from 'react';
import type {Draft,Review} from './review';
import {LABELS,mergeReview} from './review';
import {requestReview,COMPOSE_TIMEOUT,ReviewError} from './api';
import {followUpCandidates,reconciliationActions,reconciliationBody,type Choice} from './followUp';
import {Button} from './components/ui/button';
import {Textarea} from './components/ui/textarea';
import './reconciliation.css';

export function Reconciliation({draft,disabled,sampleFollowUp,onBusy,onApply}:{draft:Draft;disabled:boolean;sampleFollowUp?:string;onBusy:(busy:boolean)=>void;onApply:(draft:Draft)=>void}){
 const [text,setText]=useState(''),[reply,setReply]=useState<Review|null>(null),[choices,setChoices]=useState<Record<string,Choice>>({}),[error,setError]=useState(''),[wait,setWait]=useState(0);
 const candidates=reply?followUpCandidates(draft.review,reply):[];
 async function run(apply=false){
  if(disabled||Date.now()<wait)return;
  onBusy(true);setError('');
  try{
   if(apply&&reply){
    const {decisions:existing,...body}=reconciliationBody(draft,reply,choices);
    const preview=await requestReview('/api/compose',{...body,actions:[]},COMPOSE_TIMEOUT);
    const decisions=reconciliationActions(draft.review,reply,preview,choices,existing);
    const actions=Object.entries(decisions).map(([id,action])=>({id,action}));
    const review=actions.length?await requestReview('/api/compose',{...body,actions},COMPOSE_TIMEOUT):preview;
    onApply(mergeReview(draft,review,decisions));
   }else{
    const review=await requestReview('/api/analyze',{source:text},110000);
    setReply(review);setChoices({});
   }
  }catch(e){setError(e instanceof Error?e.message:'Unable to review this follow-up. Your draft is unchanged.');if(e instanceof ReviewError)setWait(e.retryAt)}
  finally{onBusy(false)}
 }
 function changeText(value:string){
  setText(value);
  setReply(null);
  setChoices({});
  setError('');
 }
 return <section id="brief-reconciliation" className="reconciliation" aria-labelledby="reconciliation-title" tabIndex={-1}>
  <h2 id="reconciliation-title">Brief Reconciliation</h2>
  <p>Bring in a client reply. Review each proposed change before updating the brief. Earlier evidence stays in the project. Follow-up proposals are temporary until applied; save your project after applying changes.</p>
  <div className="follow-up-entry"><label htmlFor="follow-up">Client follow-up</label>
   {sampleFollowUp&&<Button variant="outline" size="sm" disabled={disabled||!!text} onClick={()=>{changeText(sampleFollowUp);document.getElementById('follow-up')?.focus()}}>Load sample follow-up</Button>}
  </div>
  <Textarea id="follow-up" value={text} disabled={disabled} maxLength={Math.max(0,12000-draft.review.source.length-22)} onChange={e=>changeText(e.target.value)} placeholder="Paste the client’s clarification or revised deadline…"/>
  <Button disabled={disabled||text.trim().length<10} onClick={()=>run()}>Review follow-up</Button>
  {disabled&&<p role="status">Updating or reviewing evidence. Your existing draft stays available.</p>}
  {error&&<div role="alert"><p>{error}</p><p>Your existing draft is unchanged. Retry after any indicated waiting period.</p></div>}
  {reply&&<div><h3>Proposed changes</h3><p>Approval includes this evidence; it does not turn an Unclear label into a confirmed requirement. Same-category evidence may conflict: choose explicitly what to keep or replace.</p>
   {!!reply.rejected.length&&<p>{reply.rejected.length} unverified item(s) excluded from these proposals.</p>}
   {!candidates.length&&<p>No new verified requirements found. Nothing was changed.</p>}
   {candidates.map(item=><article key={item.id}>
    <h4>{item.text}</h4><p>{LABELS[item.slot]} · {item.status}</p><blockquote>{item.quote}</blockquote>
    <fieldset disabled={disabled}><legend>Decision for {item.text}</legend>
     {(['approve','reject'] as const).map(decision=><label key={decision}><input type="radio" name={'proposal-'+item.id} checked={choices[item.id]?.decision===decision} onChange={()=>setChoices(c=>({...c,[item.id]:{decision,replace:c[item.id]?.replace||''}}))}/>{decision==='approve'?'Approve':'Reject'}</label>)}
    </fieldset>
    {choices[item.id]?.decision==='approve'&&<label>Earlier evidence for this change<select value={choices[item.id].replace} disabled={disabled} onChange={e=>setChoices(c=>({...c,[item.id]:{...c[item.id],replace:e.target.value}}))}>
     <option value="">Choose explicitly…</option><option value="keep">Keep earlier requirements alongside this addition</option>
     {draft.review.items.filter(old=>old.quote&&old.slot===item.slot&&old.included!==false).map(old=><option key={old.id} value={old.id}>Replace: {old.text}</option>)}
    </select></label>}
   </article>)}
   {!!candidates.length&&<><p>Manual brief and question edits will be preserved. Review them after applying changes; reset from evidence only when you choose.</p><Button disabled={disabled||candidates.some(i=>!choices[i.id]||(choices[i.id].decision==='approve'&&!choices[i.id].replace))||!candidates.some(i=>choices[i.id]?.decision==='approve')} onClick={()=>run(true)}>Apply approved changes</Button></>}
  </div>}
 </section>;
}
