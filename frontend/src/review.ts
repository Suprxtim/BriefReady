export type Item = {id:string;text:string;quote:string|null;status:'Confirmed'|'Unclear'|'Missing';kind?:string;slot:string;reason:string;start:number|null;end:number|null;included?:boolean;original_status?:string;review_action?:Action;human_confirmed?:boolean};
export type Question = {id:string;text:string;slot:string};
export type Review = {source:string;items:Item[];rejected:{text:string;quote:string;reason:string}[];questions:Question[];all_questions?:Question[];provider:string;notice:string;brief?:string;extraction?:unknown};
export type Action = 'uncertain'|'confirm'|'omit'|'not_applicable';
export type Draft = {review:Review;brief:string;questions:string;checked:string[];decisions?:Record<string,Action>;briefEdited?:boolean;questionsEdited?:boolean};
export const LABELS:Record<string,string>={scope:'Pages & deliverables',features:'Feature behaviour',deadline:'Delivery date',content:'Content responsibility',budget:'Budget & constraints',acceptance:'Definition of done',hosting:'Hosting & domain',payments:'Payment rules',booking:'Booking rules'};
export function questionText(review:Review){return review.questions.map((q,i)=>`${i+1}. ${q.text}`).join('\n\n')}
export function remainingQuestions(draft:Draft){return (draft.review.all_questions||[]).slice(draft.review.questions.length).filter(q=>!draft.questions.includes(q.text))}
export function isDeliverable(item:Item){return item.included!==false&&item.status==='Confirmed'&&(!item.kind||item.kind==='requirement')&&['scope','features','payments','booking'].includes(item.slot)}
export function mergeReview(draft:Draft,review:Review,decisions:Record<string,Action>):Draft {
 return {...draft,review,decisions,brief:draft.briefEdited?draft.brief:review.brief||draft.brief,questions:draft.questionsEdited?draft.questions:questionText(review),checked:draft.checked.filter(id=>review.items.some(i=>i.id===id&&isDeliverable(i)))};
}
export function exportDraft(draft:Draft,excluded:string[]){
 const checklist=draft.review.items.filter(i=>isDeliverable(i)&&!excluded.includes(i.id));
 return `${draft.brief}\n\n## Deliverables checklist\n${checklist.map(i=>`- [${draft.checked.includes(i.id)?'x':' '}] ${i.text}`).join('\n')||'To be confirmed'}\n\n## Questions for the client\n${draft.questions}\n\n## Original request\n${draft.review.source}\n\n## Evidence and review decisions\n${draft.review.items.map(i=>`- ${i.status}${i.human_confirmed?' (confirmed by reviewer)':''}${i.included===false?' (omitted from draft)':''}: ${i.text}${i.quote?` | Source: “${i.quote}”`:''}${i.review_action?` | Human action: ${i.review_action}; original label: ${i.original_status}`:''}`).join('\n')}\n\nProvider: ${draft.review.provider==='Gemini'?'AI':draft.review.provider}. Human edits may differ from source; review before sharing.\n`;
}
