import React,{useRef,useState} from 'react';
import type {Draft,Review} from './review';
import {LABELS,mergeReview} from './review';
import {requestReview,COMPOSE_TIMEOUT,ReviewError} from './api';
import {followUpCandidates,reconciliationActions,reconciliationBody,type Choice} from './followUp';
import {Button} from './components/ui/button';
import {Textarea} from './components/ui/textarea';
import {useRetryDelay} from './useRetryDelay';
import './reconciliation.css';

type FollowUpChange =
 | {id:string;slot:string;kind:'replaced';before:string;after:string}
 | {id:string;slot:string;kind:'added'|'rejected';wording:string};

export type FollowUpSummary = FollowUpChange[];

export function ReconciliationSummary({changes,briefEdited,guided,onViewBrief}:{
 changes:FollowUpSummary;briefEdited?:boolean;guided?:boolean;onViewBrief:()=>void;
}){
 return <section id="follow-up-applied" className="follow-up-summary" tabIndex={-1} aria-labelledby="follow-up-summary-title">
  <div className="follow-up-summary-heading">
   <h3 id="follow-up-summary-title">Latest follow-up changes</h3>
   <Button variant="outline" onClick={onViewBrief}>{guided?'Next: View updated brief':'View updated brief'}</Button>
  </div>
  <p className="sr-only" role="status">Follow-up applied. Review the updated wording and rejected proposals.</p>
  {briefEdited&&<p>Your manual brief edits were kept. Review them against the updated evidence.</p>}
  <ul className="follow-up-changes">
   {changes.map(change=><li key={change.id}>
    <div className="follow-up-change-label">
     <h4>{LABELS[change.slot] ?? change.slot}</h4>
     <span className={`follow-up-change-badge ${change.kind}`}>{change.kind==='replaced'?'Replaced':change.kind==='added'?'Added':'Rejected'}</span>
    </div>
    {change.kind==='replaced'?<dl className="follow-up-comparison">
     <div><dt>Before</dt><dd>{change.before}</dd></div>
     <div><dt>After</dt><dd>{change.after}</dd></div>
    </dl>:<p>{change.wording}</p>}
   </li>)}
  </ul>
 </section>;
}

export function Reconciliation({draft,disabled,sampleFollowUp,onBusy,onApply,onSkip}:{draft:Draft;disabled:boolean;sampleFollowUp?:string;onBusy:(busy:boolean)=>void;onApply:(draft:Draft,summary:FollowUpSummary)=>void;onSkip?:()=>void}){
 const [text,setText]=useState(''),[reply,setReply]=useState<Review|null>(null),[choices,setChoices]=useState<Record<string,Choice>>({}),[error,setError]=useState('');
 const [cooldown,setCooldown]=useState<{until:number;apply:boolean}|null>(null);
 const pending=useRef(false);
 const candidates=reply?followUpCandidates(draft.review,reply):[];
 const retryLabel=useRetryDelay(cooldown?.until);
 async function run(apply=false){
  if(disabled||pending.current||Date.now()<(cooldown?.until??0))return;
  pending.current=true;
  onBusy(true);setError('');
  try{
   if(apply&&reply){
    const {decisions:existing,...body}=reconciliationBody(draft,reply,choices);
    const preview=await requestReview('/api/compose',{...body,actions:[]},COMPOSE_TIMEOUT);
    const decisions=reconciliationActions(draft.review,reply,preview,choices,existing);
    const actions=Object.entries(decisions).map(([id,action])=>({id,action}));
    const review=actions.length?await requestReview('/api/compose',{...body,actions},COMPOSE_TIMEOUT):preview;
    const changes:FollowUpSummary=candidates.map(item=>{
     const choice=choices[item.id];
     const wording=item.quote||item.text;
     const entry={id:item.id,slot:item.slot};
     if(choice.decision==='reject')return {...entry,kind:'rejected',wording};
     const earlier=draft.review.items.find(previous=>previous.id===choice.replace);
     return earlier
      ? {...entry,kind:'replaced',before:earlier.quote||earlier.text,after:wording}
      : {...entry,kind:'added',wording};
    });
    onApply(mergeReview(draft,review,decisions),changes);
   }else{
    const review=await requestReview('/api/analyze',{source:text},110000);
    setReply(review);setChoices({});
   }
  }catch(e){
   setError(e instanceof Error?e.message:apply?'Unable to apply these changes.':'Unable to review this follow-up.');
   setCooldown(e instanceof ReviewError&&e.retryAt?{until:e.retryAt,apply}:null);
  }finally{pending.current=false;onBusy(false)}
 }
 function changeText(value:string){
  setText(value);
  setReply(null);
  setChoices({});
  setError('');
 }
 return <section id="brief-reconciliation" className="reconciliation" aria-labelledby="reconciliation-title" tabIndex={-1}>
  {sampleFollowUp&&<p className="sample-step">3 of 3 · Review the reply</p>}
  <h2 id="reconciliation-title">Brief Reconciliation</h2>
  <p>Bring in a client reply. Review each proposed change before updating the brief. Earlier evidence stays in the project. Follow-up proposals are temporary until applied; save your project after applying changes.</p>
  {sampleFollowUp&&<p className="sample-context">The reply clarifies booking and capacity, moves the launch date, and raises an optional gallery. Decide which changes belong in the brief.</p>}
  <div className="follow-up-entry"><label htmlFor="follow-up">Client follow-up</label>
   {sampleFollowUp&&<Button variant="outline" size="sm" disabled={disabled||!!text} onClick={()=>{changeText(sampleFollowUp);document.getElementById('follow-up')?.focus()}}>Load sample follow-up</Button>}
  </div>
  <Textarea id="follow-up" value={text} disabled={disabled} maxLength={Math.max(0,12000-draft.review.source.length-22)} onChange={e=>changeText(e.target.value)} placeholder="Paste the client’s clarification or revised deadline…"/>
  <Button disabled={disabled||!!retryLabel||text.trim().length<10} onClick={()=>run()}>{retryLabel&&(!cooldown?.apply||!reply)?retryLabel:'Review follow-up'}</Button>
  {disabled&&<p role="status">Updating or reviewing evidence. Your existing draft stays available.</p>}
  {error&&<div role="alert"><p>{error}</p><p>Your existing draft is unchanged.</p></div>}
  {reply&&<div><h3>Proposed changes</h3><p>Approval includes this evidence; it does not turn an Unclear label into a confirmed requirement. Same-category evidence may conflict: choose explicitly what to keep or replace.</p>
   {sampleFollowUp&&reply.source===sampleFollowUp&&<p className="sample-context">To follow the sample, replace the original booking wording with instant confirmation, keep the waitlist rule alongside it, replace the old launch date, and reject the optional gallery.</p>}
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
   {!!candidates.length&&<><p>Manual brief and question edits will be preserved. Review them after applying changes; reset from evidence only when you choose.</p><Button disabled={disabled||!!retryLabel||candidates.some(i=>!choices[i.id]||(choices[i.id].decision==='approve'&&!choices[i.id].replace))||!candidates.some(i=>choices[i.id]?.decision==='approve')} onClick={()=>run(true)}>{retryLabel&&cooldown?.apply?retryLabel:'Apply approved changes'}</Button></>}
  </div>}
  {onSkip&&<Button type="button" variant="outline" className="sample-next-step" disabled={disabled} onClick={onSkip}>Skip to the current brief</Button>}
 </section>;
}
