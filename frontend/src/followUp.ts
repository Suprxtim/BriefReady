import type {Action, Draft, Item, Review} from './review';
export type Choice = {decision:'approve'|'reject';replace:string};
const FOLLOW_UP_SEPARATOR = '\n\nClient follow-up:\n';
type Proposal = {text:string;quote:string;slot:string;status:string;reason:string;question?:string};
export function extractionItems(review:Review):Proposal[]{
 const value=review.extraction as {items?:Proposal[]}|undefined;
 if(!value||!Array.isArray(value.items))throw new Error('This draft has no reusable extraction. Start a new review first.');
 return value.items;
}
export function followUpCandidates(base:Review,reply:Review):Item[]{
 return reply.items.filter(i=>i.quote&&i.included!==false&&!base.items.some(old=>old.quote===i.quote&&old.slot===i.slot));
}
export function reconciliationBody(draft:Draft,reply:Review,choices:Record<string,Choice>){
 const candidates=followUpCandidates(draft.review,reply);
 if(!candidates.length)throw new Error('No new verified requirements were found. Nothing was changed.');
 const approved=candidates.filter(i=>choices[i.id]?.decision==='approve');
 if(candidates.some(i=>!choices[i.id]))throw new Error('Approve or reject every proposed change first.');
 if(!approved.length)throw new Error('All changes were rejected. The existing draft stays unchanged.');
 const source=draft.review.source+FOLLOW_UP_SEPARATOR+reply.source;
 if(source.length>12000)throw new Error('The combined request exceeds 12,000 characters. Shorten the follow-up.');
 const decisions:Record<string,Action>={...draft.decisions};
 const replaced = new Set<string>();
 for(const item of approved){
  const replace=choices[item.id].replace;
  if(replace!=='keep'){
   const old=draft.review.items.find(i=>i.id===replace&&i.slot===item.slot&&i.quote&&i.included!==false);
   if(!old)throw new Error('Choose whether to keep or replace earlier evidence for each approved change.');
   if(replaced.has(replace))throw new Error('Two approved changes replace the same requirement. Choose one replacement before applying.');
   replaced.add(replace);
   decisions[replace]='omit';
  }
 }
 const incoming=extractionItems(reply).filter(p=>candidates.some(i=>i.quote===p.quote));
 const items=[...extractionItems(draft.review),...incoming];
 if(items.length>60)throw new Error('This project has reached the 60-requirement limit. Nothing was changed.');
 return {source,extraction:{items},provider:draft.review.provider,actions:Object.entries(decisions).map(([id,action])=>({id,action})),decisions};
}

export function reconciliationActions(base:Review, reply:Review, preview:Review, choices:Record<string,Choice>, existing:Record<string,Action>){
 const offset=base.source.length+FOLLOW_UP_SEPARATOR.length;
 const candidates=followUpCandidates(base,reply);
 const decisions:Record<string,Action>={...existing};
 const originals=new Set(base.items.filter(item=>item.quote).map(item=>item.id));
 const previewIds=new Set(preview.items.map(item=>item.id));
 if([...originals].some(id=>!previewIds.has(id))){
  throw new Error('Combining these messages would change earlier evidence. Review the follow-up wording before applying.');
 }
 for(const item of preview.items){
  if(!item.quote||originals.has(item.id))continue;
  const candidate=candidates.find(candidate=>candidate.start!=null&&candidate.end!=null&&candidate.start+offset===item.start&&candidate.end+offset===item.end&&candidate.slot===item.slot&&candidate.quote===item.quote);
  if(!candidate)throw new Error('The combined review contains new wording that was not reviewed. No changes were applied.');
  if(choices[candidate.id].decision==='reject')decisions[item.id]='omit';
 }
 for(const candidate of candidates){
  if(choices[candidate.id].decision==='approve'&&!preview.items.some(item=>candidate.start!=null&&candidate.end!=null&&item.start===candidate.start+offset&&item.end===candidate.end+offset&&item.slot===candidate.slot&&item.quote===candidate.quote)){
   throw new Error('An approved proposal could not be matched to the combined evidence. No changes were applied.');
  }
 }
 // Missing checklist decisions can disappear when a follow-up supplies evidence.
 return Object.fromEntries(Object.entries(decisions).filter(([id])=>previewIds.has(id)));
}
