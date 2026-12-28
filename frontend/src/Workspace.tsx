import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, CheckCheck, ChevronRight, Clipboard, Download, FileText, HelpCircle, Layers3, LoaderCircle, LockKeyhole, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import './workspace.css';
import { Link, useBlocker, useSearchParams } from 'react-router-dom';
import { Button as UiButton } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { SiteBrand } from './SiteBrand';

import { ConfirmDialog, useConfirmation } from './ConfirmDialog';
import { ManualCopy } from './ManualCopy';
import { requestReview, ReviewError, COMPOSE_TIMEOUT } from './api';
import { STORAGE_KEY, serializeDraft, writeSaved, readSaved } from './persistence';
import { AmbiguityExplorer } from './AmbiguityExplorer';
import { appendClientQuestion } from './clientQuestions';
import { ReviewCards, canExploreItem } from './ReviewCards';
import {ReviewSummary} from './ReviewSummary';
import { ScenarioStressTest } from './ScenarioStressTest';
import { Reconciliation, ReconciliationSummary, type FollowUpSummary } from './Reconciliation';
import { GUIDED_REQUEST, GUIDED_FOLLOW_UP, findGuidedBooking } from './guidedExample';
import { GymExampleResults } from './GymExampleResults';
import { BriefPreview } from './BriefPreview';
import { LABELS, isDeliverable, mergeReview, questionText, exportDraft, remainingQuestions } from './review';
import type { Item, Review, Draft, Action } from './review';
type RetryTask={kind:'analyze';source:string}|{kind:'compose';source:string;item:Item;action:Action|null};
const serviceCopy={
 checking:{label:'Checking service…',notice:'Checking whether AI review is available.'},
 ai:{label:'AI',notice:'Analysed by AI. Avoid sensitive information.'},
 local:{label:'Local review',notice:'Local mode keeps text on this server. No AI provider is called.'},
 unavailable:{label:'Service unavailable',notice:'Review service unavailable. Try again shortly.'},
};
const workspaceTabs=['Review','Refine','Brief & checklist','Client questions'] as const;
const EXAMPLES = [
  {name:'The vague request', text:'Build a modern website for my gym with booking. Need it ASAP.'},
  {name:'A clearer scope', text:'Build a website with three pages: Home, About and Contact. Use React. I will supply all text and photos by 10 January 2027. Launch by 25 January 2027. Budget is INR 25,000. Include a contact form that emails enquiries to our team. Two revision rounds are included. No online payments.'},
  {name:'Conditions & exclusions', text:'We need a portfolio website. Maybe add booking if the budget allows. Do not include payments. We want it simple and professional. I can send photos next week, but the copy is not ready.'},
];
function assemble(review:Review){
  if(review.brief) return review.brief;
  return '# Project brief\n\nDraft — review with your client before committing.\n\n' + Object.entries(LABELS).filter(([slot])=>review.items.some(i=>i.slot===slot)).map(([slot,label])=>{
    const confirmed=review.items.filter(i=>i.slot===slot&&i.status==='Confirmed');
    return `## ${label}\n${confirmed.length?confirmed.map(i=>`- ${i.quote}`).join('\n'):'To be confirmed'}`;
  }).join('\n\n');
}
function WorkspaceButton({className,...props}:React.ComponentProps<typeof UiButton>){return <UiButton variant={className?.includes('primary')?'default':props.role==='tab'||props['aria-pressed']!==undefined||className?.includes('text-button')?'ghost':'outline'} className={className} {...props}/>}
export default function Workspace(){
 const [searchParams]=useSearchParams();
 useEffect(()=>{document.title='Workspace — BriefReady';window.scrollTo(0,0)},[]);
 const {ask,confirmation,finish}=useConfirmation();
 const [initialSource]=useState(()=>['guided','gym'].includes(searchParams.get('example')??'')?GUIDED_REQUEST:'');
 const [source,setSource]=useState(initialSource); const [draft,setDraft]=useState<Draft|null>(null);
 const [busy,setBusy]=useState(false); const [reviewBusy,setReviewBusy]=useState(false); const [preview,setPreview]=useState(true); const [manualCopy,setManualCopy]=useState<string|null>(null); const [baseline,setBaseline]=useState<string|null>(null); const [baselineSource,setBaselineSource]=useState(initialSource); const [error,setError]=useState(''); const [toast,setToast]=useState('');
 const [showExampleResults,setShowExampleResults]=useState(false);
 const sampleResultsTrigger=useRef('view-sample-results');
 const [followUpSummary,setFollowUpSummary]=useState<FollowUpSummary|null>(null);
 const [tab,setTab]=useState<(typeof workspaceTabs)[number]>('Review');
 const [refineTool,setRefineTool]=useState<'scenarios'|'follow-up'>('scenarios'); const [filter,setFilter]=useState('All'); const [active,setActive]=useState<Item|null>(null);
 const [exploring,setExploring]=useState<string|null>(null);
 const [service,setService]=useState<keyof typeof serviceCopy>('checking'); const [saved,setSaved]=useState(false); const [excluded,setExcluded]=useState<string[]>([]);
 const [recovery,setRecovery]=useState<{error:ReviewError;task:RetryTask}|null>(null);
 const [now,setNow]=useState(Date.now);
 const retryWait=Math.max(0,Math.ceil(((recovery?.error.retryAt||0)-now)/1000));
 const analysisCoolingDown=recovery?.task.kind==='analyze'&&retryWait>0;
 const retryMatches=!!recovery&&(recovery.task.kind==='analyze'?source===recovery.task.source:draft?.review.source===recovery.task.source);
 const output=useRef<HTMLElement>(null); const errorBox=useRef<HTMLDivElement>(null); const operation=useRef(false);
 const draftDirty=!!draft&&serializeDraft(draft,excluded)!==baseline;
 const dirty=draftDirty||source!==baselineSource;
 const blocker=useBlocker(({currentLocation,nextLocation})=>dirty&&currentLocation.pathname!==nextLocation.pathname);
 const navigationPrompt=useRef(false);
 useEffect(()=>{
  if(blocker.state!=='blocked'||navigationPrompt.current)return;
  navigationPrompt.current=true;
  void ask({title:'Leave the workspace?',description:'You have unsaved work. Save it on this browser or download it before leaving if you want to keep it.',confirmLabel:'Leave workspace'}).then(accepted=>{navigationPrompt.current=false;if(accepted)blocker.proceed();else blocker.reset()});
 },[blocker,ask]);
 function focusWorkspaceTarget(id:string, selector?:string){
  requestAnimationFrame(()=>{
   const container=document.getElementById(id);
   const target=(selector&&container?.querySelector<HTMLElement>(selector))||container;
   target?.focus();
  });
 }
 function focusResults(){focusWorkspaceTarget('review-results')}
 function handleTabKeyDown(event:React.KeyboardEvent<HTMLButtonElement>,index:number){
  const count=workspaceTabs.length;
  let next:number;
  switch(event.key){
   case 'ArrowRight': next=(index+1)%count; break;
   case 'ArrowLeft': next=(index+count-1)%count; break;
   case 'Home': next=0; break;
   case 'End': next=count-1; break;
   default: return;
  }
  event.preventDefault();
  setTab(workspaceTabs[next]);
  document.getElementById(`tab-${next}`)?.focus();
 }
 function viewQuestions(){setTab('Client questions');focusWorkspaceTarget('question-editor')}
 function viewBrief(){setTab('Brief & checklist');setPreview(true);focusWorkspaceTarget('tab-content')}
 function openRefineTool(tool:typeof refineTool){
  setTab('Refine');
  setRefineTool(tool);
  focusWorkspaceTarget(tool==='scenarios'?'scenario-stress-test':'brief-reconciliation');
 }
 function exploreUnclear(){
  const items=draft?.review.items??[];
  const item=guidedReview?guidedBooking:items.find(canExploreItem);
  setTab('Review');
  if(guidedReview&&(!item||!canExploreItem(item))){
   setFilter('All');
   setExploring(null);
   focusWorkspaceTarget('sample-start');
   return;
  }
  setFilter('Unclear');
  setExploring(item?.id??null);
  if(item)focusWorkspaceTarget(`explorer-${item.id}`,'[data-explore-generation]:not(:disabled)');
  else focusWorkspaceTarget('tab-content');
 }

 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty]);
 useEffect(()=>{if(error)errorBox.current?.focus()},[error]);
 useEffect(()=>{
  setNow(Date.now());
  if(!recovery||recovery.error.retryAt<=Date.now())return;
  const timer=setInterval(()=>{const time=Date.now();setNow(time);if(time>=recovery.error.retryAt)clearInterval(timer)},1000);
  return()=>clearInterval(timer);
 },[recovery]);
 useEffect(()=>{
  fetch('/api/health').then(r=>r.ok?r.json():Promise.reject()).then(data=>{
   setService(data?.provider==='Gemini'?'ai':data?.provider==='Local review'&&data.local_allowed!==false?'local':'unavailable');
  }).catch(()=>setService('unavailable'));
  try{setSaved(!!localStorage.getItem(STORAGE_KEY))}catch{/* storage may be disabled */}
 },[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t)},[toast]);
 function reportFailure(err:unknown,task:RetryTask){
  const failure=err instanceof ReviewError?err:new ReviewError('BriefReady could not complete this action. Please try again.');
  setError(failure.message);setRecovery({error:failure,task});
 }
 async function analyze(e:React.FormEvent){e.preventDefault();await runAnalysis(source)}
 async function runAnalysis(text:string){if(operation.current||(recovery?.task.kind==='analyze'&&recovery.error.retryAt>Date.now()))return;if(draftDirty&&!await ask({title:'Start a new review?',description:'This will replace your current draft and its unsaved changes. Save or download your work first if you want to keep it.',confirmLabel:'Start new review'}))return;operation.current=true;setBusy(true);setError('');setRecovery(null);try{
  const review=await requestReview('/api/analyze',{source:text},110000);
  setFollowUpSummary(null);
  setShowExampleResults(false);
  setExploring(null);
  const next:Draft={review,brief:assemble(review),questions:questionText(review),checked:[],decisions:{},briefEdited:false,questionsEdited:false};setDraft(next);setBaseline(serializeDraft(next,[]));setBaselineSource(review.source);setTab('Review');setFilter('All');setActive(null);setExcluded([]);setPreview(true);
  focusResults();
 }catch(err){reportFailure(err,{kind:'analyze',source:text})}finally{operation.current=false;setBusy(false)}}
 async function changeReview(item:Item,action:Action|null){
  if(!draft?.review.extraction||operation.current)return;
  if(action==='confirm'&&!await ask({title:'Confirm this requirement?',description:'Check the original wording and its context before including it in the confirmed brief.',quote:item.quote||item.text,note:'This records your judgement, not a new client answer. Vague or conditional wording still needs an agreed definition.',confirmLabel:'Confirm requirement'}))return;
  const decisions={...(draft.decisions||{})};if(action)decisions[item.id]=action;else delete decisions[item.id];
  operation.current=true;setReviewBusy(true);setError('');setRecovery(null);
  try{
   const data=await requestReview('/api/compose',{source:draft.review.source,extraction:draft.review.extraction,provider:draft.review.provider,actions:Object.entries(decisions).map(([id,action])=>({id,action}))},COMPOSE_TIMEOUT);
   setDraft(current=>current&&current.review.source===draft.review.source?mergeReview(current,data as Review,decisions):current);setActive(null);requestAnimationFrame(()=>{const target=document.getElementById('review-item-'+item.id)||document.querySelector<HTMLElement>('[role=tab][aria-selected=true]');target?.focus({preventScroll:true})});setToast(action?'Review updated. Your manual edits are preserved.':'Original review restored for this item.');
  }catch(err){reportFailure(err,{kind:'compose',source:draft.review.source,item,action})}finally{operation.current=false;setReviewBusy(false)}
 }
 async function retry(){
  if(!recovery||!recovery.error.retryable||recovery.error.retryAt>Date.now()||!retryMatches||operation.current)return;
  if(recovery.task.kind==='analyze')await runAnalysis(recovery.task.source);
  else await changeReview(recovery.task.item,recovery.task.action);
 }
 function addClientQuestion(question:string){
  setDraft(current=>{
   if(!current||current.review!==draft?.review)return current;
   const questions=appendClientQuestion(current.questions,question);
   return questions===current.questions?current:{...current,questions,questionsEdited:true};
  });
 }
 function update(values:Partial<Draft>){setDraft(d=>d?{...d,...values}:null)}
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setToast('Copied. Ready to share.')}catch{setManualCopy(text)}}
 function save(){if(!draft||operation.current)return;try{const snapshot=writeSaved(localStorage,draft,excluded);setBaseline(snapshot);if(source===draft.review.source)setBaselineSource(source);setSaved(true);setToast('Saved on this browser only.')}catch{setToast('Browser storage is unavailable. Use Download instead.')}}
 async function restore(){if(operation.current)return;try{const data=readSaved(localStorage);if(dirty&&!await ask({title:'Restore your saved draft?',description:'Your current unsaved changes will be replaced by the draft saved on this browser.',confirmLabel:'Restore saved draft'}))return;setDraft(data.draft);setExploring(null);setFollowUpSummary(null);setShowExampleResults(false);setBaseline(serializeDraft(data.draft,data.excluded));setSource(data.draft.review.source);setBaselineSource(data.draft.review.source);setExcluded(data.excluded);setTab('Review');setFilter('All');setPreview(true);setActive(null);setError('');setRecovery(null);setToast('Saved draft restored.');focusResults()}catch(err){setToast(err instanceof Error?err.message:'Browser storage is unavailable. Your current draft is unchanged.')}}
 function removeSaved(){if(operation.current)return;try{localStorage.removeItem(STORAGE_KEY);setSaved(false);setToast('Saved browser draft deleted. The open draft is unchanged.')}catch{setToast('Browser storage is unavailable.')}}
 function download(){if(!draft)return;try{const url=URL.createObjectURL(new Blob([exportDraft(draft,excluded)],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='briefready-project-brief.md';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setToast('Markdown download started.')}catch{setRecovery(null);setError('The download could not start. Copy the brief and questions instead.')}}
 const counts=(s:string)=>draft?.review.items.filter(i=>i.included!==false&&i.status===s).length||0;
 const sampleLoaded=source===GUIDED_REQUEST;
 const guidedReview=draft?.review.source===GUIDED_REQUEST;
 const guidedBooking=guidedReview&&draft?findGuidedBooking(draft.review.items):undefined;
 function openSampleResults(trigger='view-sample-results'){
  sampleResultsTrigger.current=trigger;
  setShowExampleResults(true);
  focusWorkspaceTarget('gym-example-results');
 }
 function toggleSampleResults(){
  if(showExampleResults)setShowExampleResults(false);
  else openSampleResults();
 }
 const canExploreAI=!!draft?.review.extraction&&service==='ai';
 const hasUnclearEvidence=draft?.review.items.some(canExploreItem);
 const checklist=draft?.review.items.filter(i=>isDeliverable(i)&&!excluded.includes(i.id))||[];
 return <div className="workspace-page">
 <a href="#workspace" className="skip-link">Skip to workspace</a><header className="workspace-topbar"><div><SiteBrand/><span className="workspace-breadcrumb"><ChevronRight size={14}/>Workspace</span></div><UiButton asChild variant="outline" className="back-overview"><Link to="/">Back to overview<ArrowUpRight size={14}/></Link></UiButton></header>
 <main className="workspace-main" tabIndex={-1}>
 <div className="workspace-heading"><div><Badge variant="outline" className="workspace-eyebrow"><span/>YOUR BRIEFING DESK</Badge><h1>A clearer starting point.</h1><p>Bring the request. Leave with the right questions.</p></div><div className="workspace-journey"><span className="current"><i>01</i>Paste</span><ChevronRight size={13}/><span className={draft?'current':''}><i>02</i>Review</span><ChevronRight size={13}/><span className={tab==='Refine'?'current':''}><i>03</i>Refine</span><ChevronRight size={14}/><span><i>04</i>Share</span></div></div>
 <section className="workspace" id="workspace" tabIndex={-1}><div className="section-heading"><div><span className="step">01</span><h2>Start with the original request</h2></div><span className="muted">A message. An email. A starting point.</span></div>
 <form onSubmit={analyze} className="input-panel"><div className="input-toolbar"><label htmlFor="request"><FileText size={17}/> CLIENT REQUEST</label><span className="service" role="status"><span className={`dot ${service==='ai'?'green':'amber'}`}/>{serviceCopy[service].label}</span></div><Textarea className="request-input min-h-[180px] max-h-[360px] resize-y rounded-none border-0 shadow-none focus-visible:ring-0" id="request" value={source} onChange={e=>{setSource(e.target.value);setShowExampleResults(false)}} maxLength={12000} placeholder={'Paste your client’s request here…\n\n“Hey! We need a modern website for our gym with booking and online payments. Can you get it done ASAP?”'} required minLength={10}/><div className="input-bottom"><span><LockKeyhole size={13}/> {serviceCopy[service].notice}</span><span>{source.length.toLocaleString()} / 12,000</span></div>{sampleLoaded&&<p className="sample-context">Clarify booking, check what happens when a class is full, then review the client’s reply.</p>}<div className="input-actions"><div className="examples"><span>TRY AN EXAMPLE</span><WorkspaceButton type="button" disabled={busy||reviewBusy||sampleLoaded} onClick={()=>{setSource(GUIDED_REQUEST);focusWorkspaceTarget('request')}}>Load sample request</WorkspaceButton>{EXAMPLES.map((ex,i)=><WorkspaceButton type="button" key={ex.name} onClick={()=>{setSource(ex.text);setShowExampleResults(false)}} disabled={busy||reviewBusy}>{i===0?<Sparkles size={13}/>:<Plus size={13}/>} {ex.name}</WorkspaceButton>)}</div><div className="sample-review-actions">{sampleLoaded&&<WorkspaceButton type="button" id="view-sample-results" aria-expanded={showExampleResults} aria-controls={showExampleResults?'gym-example-results':undefined} onClick={toggleSampleResults} disabled={busy||reviewBusy}>View sample results</WorkspaceButton>}<WorkspaceButton className="primary" type="submit" disabled={busy||reviewBusy||analysisCoolingDown||source.trim().length<10}>{busy?<LoaderCircle className="spin" size={17}/>:<Sparkles size={17}/>} {busy?'Reviewing evidence…':sampleLoaded?'Review sample':'Review request'}{!busy&&<ArrowRight size={17}/>}</WorkspaceButton></div></div></form>
 {busy&&<div className="analysis-progress" role="status"><LoaderCircle className="spin" size={15}/><span>Reading the request, checking exact quotes, and finding open decisions. Your current draft stays available below.</span></div>}
 {error&&<div className="error recovery-panel" role="alert" tabIndex={-1} ref={errorBox}>
  <div className="recovery-heading"><HelpCircle size={19}/><h3>{recovery?.task.kind==='compose'?'Review decision wasn’t updated':recovery?'Review couldn’t be completed':'Action couldn’t be completed'}</h3></div>
  <p>{error}</p><p className="recovery-preserved">{draft?'Your request, draft edits and review decisions are still here. You can keep editing, copy or download your work.':'Your request is still here. You can edit it before trying again.'}</p>
  {recovery?.task.kind==='analyze'&&!retryMatches&&<p>Your request has changed. Use Review request to review the updated text.</p>}
  {recovery?.error.retryable&&retryMatches&&<div className="recovery-actions"><WorkspaceButton type="button" onClick={retry} disabled={busy||reviewBusy||retryWait>0}><RotateCcw size={15}/>{recovery.task.kind==='compose'?'Retry decision update':'Retry review'}</WorkspaceButton>{retryWait>0&&<span aria-live="off">Try again in {retryWait>=3600?`${Math.ceil(retryWait/3600)} hours`:retryWait>=60?`${Math.ceil(retryWait/60)} minutes`:`${retryWait} seconds`}.</span>}</div>}
 </div>}
 {saved&&<div className="saved-strip"><span><FileText size={15}/> You have a saved draft on this browser.</span><WorkspaceButton disabled={busy||reviewBusy} onClick={restore}>Restore draft</WorkspaceButton><WorkspaceButton disabled={busy||reviewBusy} onClick={removeSaved} aria-label="Delete saved draft"><Trash2 size={15}/></WorkspaceButton></div>}
 </section>
 {(sampleLoaded||guidedReview)&&showExampleResults&&<GymExampleResults onClose={()=>{setShowExampleResults(false);focusWorkspaceTarget(sampleResultsTrigger.current)}}/>}
 {!draft&&<section className="explain" id="review-results"><div className="section-heading"><div><span className="step">02</span><h2>A brief you can stand behind</h2></div><span className="muted">AI interprets. Code validates. You decide.</span></div><div className="explain-grid">{[{status:'Confirmed',icon:<Check size={16}/>,title:'What’s actually agreed',body:'Explicit requirements, linked to the client’s exact words.'},{status:'Unclear',icon:<HelpCircle size={16}/>,title:'What needs a conversation',body:'Vague language and conditional scope, brought into focus.'},{status:'Missing',icon:<Plus size={16}/>,title:'What hasn’t been decided',body:'Important decisions to settle before the work begins.'}].map(c=><article key={c.status}><span className={`status ${c.status}`}>{c.icon}{c.status}</span><h3>{c.title}</h3><p>{c.body}</p></article>)}</div><div className="how-footer"><span><FileText size={17}/> One request in. An editable brief, checklist and client questions out.</span><span>You’re always in control <ArrowRight size={15}/></span></div></section>}
 {draft&&<section className="results" ref={output} id="review-results" tabIndex={-1} aria-labelledby="results-heading"><div className="section-heading"><div><span className="step">02</span><h2 id="results-heading">Your request, made clearer</h2></div><div className="result-actions"><WorkspaceButton disabled={busy||reviewBusy} onClick={save}><Clipboard size={15}/> Save on this browser</WorkspaceButton><WorkspaceButton onClick={download}><Download size={15}/> Download</WorkspaceButton></div></div>
 {guidedReview&&canExploreAI&&tab==='Review'&&(!guidedBooking||exploring!==guidedBooking.id||!['All','Unclear'].includes(filter))&&<div className="sample-guide" id="sample-start" tabIndex={-1}>
  <p className="sample-step">1 of 3 · Clarify booking</p>
  {guidedBooking&&canExploreItem(guidedBooking)?<>
   <p>Start with the unclear booking requirement, then test how it could work.</p>
   <WorkspaceButton type="button" disabled={busy||reviewBusy} onClick={exploreUnclear}>Start with Ambiguity Explorer</WorkspaceButton>
  </>:<>
   <p>{guidedBooking?(guidedBooking.review_action?'The booking requirement was confirmed in Review. To explore it, undo that decision first.':'The review marked booking as Confirmed. To explore it, choose Needs clarification on the booking card.'):'The booking wording wasn’t found in this review. You can view the saved example or continue to the next step.'}</p>
   <div className="sample-guide-actions">
    {guidedBooking?<WorkspaceButton type="button" onClick={()=>{setFilter('All');focusWorkspaceTarget(`review-item-${guidedBooking.id}`)}}>Find the booking card</WorkspaceButton>:<WorkspaceButton type="button" id="view-saved-sample-results" onClick={()=>openSampleResults('view-saved-sample-results')}>View saved sample results</WorkspaceButton>}
    <WorkspaceButton type="button" disabled={busy||reviewBusy} onClick={()=>openRefineTool('scenarios')}>Skip to booking edge cases</WorkspaceButton>
   </div>
  </>}
 </div>}
 {followUpSummary&&<ReconciliationSummary changes={followUpSummary} briefEdited={draft.briefEdited} guided={draft.review.source.startsWith(GUIDED_REQUEST+'\n\nClient follow-up:\n')} onViewBrief={viewBrief}/>}
 <ReviewSummary items={draft.review.items} selected={tab==='Review'?filter:''} onSelect={status=>{setTab('Review');setFilter(status)}}/>
 <div className="label-guide"><span><Check size={13}/><strong>Confirmed</strong> Explicitly stated</span><span><HelpCircle size={13}/><strong>Unclear</strong> Wording needs an answer</span><span><Plus size={13}/><strong>Missing</strong> Decision not stated</span></div><div className="review-notice"><ShieldCheck size={17}/><span>{draft.review.provider==='Local review'?<><strong>Local review mode.</strong> No AI is connected. All extracted wording needs human review; no requirements are automatically confirmed.</>:<><strong>Evidence checked. Human review required.</strong> Exact quotes prove where words came from, not whether the interpretation is correct.</>}</span></div>
 <div className="result-layout"><aside className="source-panel"><div className="panel-heading"><FileText size={16}/> ORIGINAL REQUEST <span>READ ONLY</span></div><div className="source-text" tabIndex={0} role="region" aria-label="Original source text">{active?.start!=null&&active.end!=null?<>{draft.review.source.slice(0,active.start)}<mark>{draft.review.source.slice(active.start,active.end)}</mark>{draft.review.source.slice(active.end)}</>:draft.review.source}</div><div className="source-foot"><ShieldCheck size={14}/> Select a quoted item to see its source.</div><div className="counts">{['Confirmed','Unclear','Missing'].map(s=><div key={s}><strong className={s.toLowerCase()}>{counts(s)}</strong><span>{s}</span></div>)}</div><div className="source-tip">Missing decisions come from a project checklist. Decide which ones apply to this project.</div></aside>
 <div className="review-panel"><div className="tabs" role="tablist" aria-label="Brief workspace" aria-orientation="horizontal">{workspaceTabs.map((name,i)=><WorkspaceButton role="tab" tabIndex={tab===name?0:-1} onKeyDown={event=>handleTabKeyDown(event,i)} aria-selected={tab===name} id={`tab-${i}`} aria-controls="tab-content" key={name} onClick={()=>setTab(name)}>{name}{name==='Review'&&<span>{draft.review.items.length}</span>}</WorkspaceButton>)}</div>
 <div role="tabpanel" tabIndex={0} id="tab-content" aria-labelledby={`tab-${workspaceTabs.indexOf(tab)}`}>
 {(tab==='Review'||exploring)&&<div hidden={tab!=='Review'}>{filter==='Unclear'&&canExploreAI&&<p className="workspace-filter-hint">{
    hasUnclearEvidence?<>Choose <strong>Explore interpretations</strong> on any unclear requirement you want to investigate.</>:<>To explore a confirmed requirement, open <strong>All</strong> and select <strong>Needs clarification</strong> on its card.</>
   }</p>}<div className="filter-row">{['All','Confirmed','Unclear','Missing','Dismissed'].map(s=><WorkspaceButton key={s} aria-pressed={filter===s} className={filter===s?'selected':''} onClick={()=>setFilter(s)}>{s}{s==='Dismissed'?` ${draft.review.items.filter(i=>i.included===false).length}`:s!=='All'?` ${counts(s)}`:''}</WorkspaceButton>)}</div><ReviewCards items={draft.review.items} filter={filter} active={active?.id} onSource={setActive} onAction={changeReview} disabled={busy||reviewBusy} legacy={!draft.review.extraction} exploring={exploring} onExplore={setExploring} renderExplorer={canExploreAI?item=><AmbiguityExplorer key={JSON.stringify([draft.review.source,item.id,draft.decisions])} draft={draft} item={item} disabled={busy||reviewBusy} onAddQuestion={addClientQuestion} onViewQuestions={viewQuestions} onNext={item.id===guidedBooking?.id?()=>openRefineTool('scenarios'):undefined}/>:undefined}/>{reviewBusy&&<div className="review-updating" role="status">Updating your draft…</div>}{draft.review.rejected.length>0&&<details className="rejected"><summary>Couldn’t verify · {draft.review.rejected.length}</summary>{draft.review.rejected.map((r,i)=><p key={i}>{r.text}<br/><small>{r.reason}</small></p>)}</details>}</div>}
 {tab==='Brief & checklist'&&<div className="editor-pane"><div className="editor-heading"><div><h3>Your draft brief</h3><p>Confirmed scope and exclusions stay separate. Unresolved decisions remain visible in the brief.</p></div><WorkspaceButton onClick={()=>copy(draft.brief)} aria-label="Copy brief"><Clipboard size={16}/></WorkspaceButton></div><div className="preview-toggle"><WorkspaceButton aria-pressed={preview} onClick={()=>setPreview(true)}>Read brief</WorkspaceButton><WorkspaceButton aria-pressed={!preview} onClick={()=>setPreview(false)}>Edit brief</WorkspaceButton>{draft.briefEdited&&<span>Edited by you</span>}</div>{draft.briefEdited&&Object.keys(draft.decisions||{}).length>0&&<div className="pending">Your edits are preserved. Check them against your latest review decisions, or reset from evidence below.</div>}{preview?<BriefPreview text={draft.brief}/>:<><label className="sr-only" htmlFor="brief-editor">Editable project brief</label><Textarea id="brief-editor" disabled={busy} className="brief-editor" value={draft.brief} onChange={e=>update({brief:e.target.value,briefEdited:true})}/></>}<WorkspaceButton className="text-button" disabled={busy||reviewBusy} onClick={async()=>{if(await ask({title:'Reset your brief?',description:'Your manual edits will be replaced with the latest draft generated from the reviewed evidence.',confirmLabel:'Reset brief'}))update({brief:assemble(draft.review),briefEdited:false})}}><RotateCcw size={13}/> Reset brief from evidence</WorkspaceButton><div className="checklist-heading"><h3>Deliverables checklist</h3><span>{draft.checked.filter(id=>checklist.some(i=>i.id===id)).length}/{checklist.length} complete</span></div>{checklist.length?checklist.map(i=><div className="checklist-item" key={i.id}><label><input type="checkbox" disabled={busy||reviewBusy} checked={draft.checked.includes(i.id)} onChange={e=>update({checked:e.target.checked?[...draft.checked,i.id]:draft.checked.filter(id=>id!==i.id)})}/><span>{i.text}</span></label><WorkspaceButton aria-label={`Remove ${i.text} from checklist`} onClick={()=>draft.review.extraction?changeReview(i,'omit'):setExcluded([...excluded,i.id])} disabled={reviewBusy||busy}><X size={15}/></WorkspaceButton></div>):<div className="pending">To be confirmed — there are no verified deliverables in this checklist yet.</div>}{excluded.length>0&&<WorkspaceButton className="text-button" onClick={()=>setExcluded([])}>Restore removed checklist items</WorkspaceButton>}</div>}
 {tab==='Client questions'&&<div className="editor-pane"><div className="editor-heading"><div><h3>A better next conversation</h3><p>Prioritised by deadline, scope and responsibilities. Edit before sending.</p></div><WorkspaceButton onClick={()=>copy(draft.questions)} aria-label="Copy client questions"><Clipboard size={16}/></WorkspaceButton></div><label htmlFor="question-editor" className="sr-only">Editable client questions</label><Textarea id="question-editor" disabled={busy} className="question-editor" value={draft.questions} onChange={e=>update({questions:e.target.value,questionsEdited:true})}/>{draft.questionsEdited&&Object.keys(draft.decisions||{}).length>0&&<div className="pending">Your question edits are preserved. Review them against the latest decisions.</div>}{(draft.review.all_questions?.length||0)>draft.review.questions.length&&<details className="additional-questions"><summary>{(draft.review.all_questions?.length||0)-draft.review.questions.length} lower-priority questions</summary>{draft.review.all_questions?.slice(draft.review.questions.length).map(q=><p key={q.id}>{q.text}</p>)}<WorkspaceButton disabled={busy||remainingQuestions(draft).length===0} onClick={()=>{update({questions:draft.questions+'\n\n'+remainingQuestions(draft).map((q,i)=>`${draft.review.questions.length+i+1}. ${q.text}`).join('\n\n'),questionsEdited:true})}}>{remainingQuestions(draft).length===0?'Added to your questions':'Include these questions'}</WorkspaceButton></details>}<WorkspaceButton className="text-button" disabled={busy||reviewBusy} onClick={async()=>{if(!draft.questionsEdited||await ask({title:'Reset your questions?',description:'Your question edits will be replaced with the latest questions generated from this review.',confirmLabel:'Reset questions'})){update({questions:questionText(draft.review),questionsEdited:false})}}}><RotateCcw size={13}/> Reset questions from review</WorkspaceButton><WorkspaceButton className="primary" onClick={()=>copy(draft.questions)}><Clipboard size={15}/> Copy questions <ArrowUpRight size={15}/></WorkspaceButton><div className="pending"><LockKeyhole size={15}/> You choose what to share. BriefReady never contacts your client.</div></div>}
 <div className="refine-pane" hidden={tab!=='Refine'}>
 <nav className="workspace-tools" aria-label="Review tools">
  {canExploreAI&&<WorkspaceButton onClick={exploreUnclear} disabled={busy||reviewBusy}><span>Explore unclear requirements</span><small>Ambiguity Explorer</small></WorkspaceButton>}
  {canExploreAI&&<WorkspaceButton aria-pressed={refineTool==='scenarios'} onClick={()=>openRefineTool('scenarios')}><span>Check edge cases</span><small>Scenario Stress Test</small></WorkspaceButton>}
  {!!draft.review.extraction&&<WorkspaceButton aria-pressed={refineTool==='follow-up'||!canExploreAI} onClick={()=>openRefineTool('follow-up')}><span>Update from a client reply</span><small>Brief Reconciliation</small></WorkspaceButton>}
 </nav>
  <div hidden={refineTool!=='scenarios'}>{draft&&canExploreAI&&<ScenarioStressTest key={JSON.stringify([draft.review.source,draft.decisions])} draft={draft} disabled={busy||reviewBusy} onAddQuestion={addClientQuestion} onViewQuestions={viewQuestions} onNext={guidedReview?()=>openRefineTool('follow-up'):undefined}/>}</div>
  <div hidden={canExploreAI&&refineTool!=='follow-up'}>{draft&&<Reconciliation key={draft.review.source} draft={draft} disabled={busy||reviewBusy} sampleFollowUp={guidedReview?GUIDED_FOLLOW_UP:undefined} onSkip={guidedReview?viewBrief:undefined} onBusy={value=>{operation.current=value;setReviewBusy(value)}} onApply={(next,summary)=>{setDraft(current=>current?mergeReview(current,next.review,next.decisions||{}):current);setSource(next.review.source);setActive(null);setExploring(null);setFollowUpSummary(summary);focusWorkspaceTarget('follow-up-applied')}}/>}</div>
 </div>
 </div></div></div><div className="result-foot"><span>{dirty?'Unsaved changes · save on this browser or download to keep them.':'Review → Refine → Share'}</span> <ChevronRight size={14}/> Your draft is held in memory unless you explicitly save it.</div></section>}
 <section className="principle"><span className="principle-icon"><ShieldCheck size={22}/></span><div><h3>Never write a requirement you can’t point to.</h3><p>A clearer starting point for freelancers, small teams, and the clients they build for.</p></div><span className="principle-tag">THE BRIEFREADY PRINCIPLE</span></section>
 </main><footer><Link to="/" className="footer-brand"><Layers3 size={17}/>BriefReady</Link><span>AI interprets. Code validates. You decide.</span><span>Less guessing. Better building.</span></footer>{confirmation&&<ConfirmDialog options={confirmation} onResult={finish}/>} {manualCopy!==null&&<ManualCopy text={manualCopy} onClose={()=>setManualCopy(null)}/>} {toast&&<div className="toast" role="status"><Check size={16}/>{toast}<WorkspaceButton aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={14}/></WorkspaceButton></div>}
 </div>
}
