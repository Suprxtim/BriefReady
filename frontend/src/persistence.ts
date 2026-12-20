import type {Draft,Review,Item,Question} from './review';
export const STORAGE_KEY='briefready-draft';
export type SavedDraft={version:1;draft:Draft;excluded:string[]};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const strings=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string');
const questions=(v:unknown):v is Question[]=>Array.isArray(v)&&v.every(q=>object(q)&&typeof q.id==='string'&&typeof q.text==='string'&&typeof q.slot==='string');
const actions=['uncertain','confirm','omit','not_applicable'];
export function isReview(value:unknown):value is Review {
 if(!object(value)||typeof value.source!=='string'||typeof value.provider!=='string'||typeof value.notice!=='string'||!Array.isArray(value.items)||!questions(value.questions)||!Array.isArray(value.rejected))return false;
 if(value.all_questions!==undefined&&!questions(value.all_questions))return false;
 if(value.brief!==undefined&&typeof value.brief!=='string')return false;
 if(!value.rejected.every(r=>object(r)&&['text','quote','reason'].every(k=>typeof r[k]==='string')))return false;
 const source=value.source;
 return value.items.every(i=>{
  if(!object(i)||!['id','text','slot','reason'].every(k=>typeof i[k]==='string')||!['Confirmed','Unclear','Missing'].includes(String(i.status)))return false;
  if(i.included!==undefined&&typeof i.included!=='boolean')return false;
  if(i.kind!==undefined&&typeof i.kind!=='string')return false;
  if(i.review_action!==undefined&&!actions.includes(String(i.review_action)))return false;
  if(i.human_confirmed!==undefined&&typeof i.human_confirmed!=='boolean')return false;
  if(i.quote===null)return i.start===null&&i.end===null&&i.status==='Missing';
  return typeof i.quote==='string'&&i.quote.length>0&&Number.isInteger(i.start)&&Number.isInteger(i.end)&&(i.start as number)>=0&&(i.end as number)<=(source.length)&&source.slice(i.start as number,i.end as number)===i.quote;
 });
}
export function serializeDraft(draft:Draft,excluded:string[]):string {
 return JSON.stringify({version:1,draft,excluded} satisfies SavedDraft);
}
export function writeSaved(storage:Pick<Storage,'setItem'>,draft:Draft,excluded:string[]):string {
 const snapshot=serializeDraft(draft,excluded);
 storage.setItem(STORAGE_KEY,snapshot);
 return snapshot;
}
export function readSaved(storage:Pick<Storage,'getItem'>):SavedDraft {
 let raw:string|null;try{raw=storage.getItem(STORAGE_KEY)}catch{throw new Error('Browser storage is unavailable. Your current draft is unchanged.')}
 return restoreDraft(raw);
}
export function restoreDraft(raw:string|null):SavedDraft {
 const fail=()=>new Error('The saved draft is damaged or uses an unsupported format. Your current draft is unchanged.');
 if(!raw)throw new Error('No saved draft was found. Your current draft is unchanged.');
 let data:unknown;try{data=JSON.parse(raw)}catch{throw fail()}
 if(!object(data)||(data.version!==undefined&&data.version!==1)||!object(data.draft)||!isReview(data.draft.review)||typeof data.draft.brief!=='string'||typeof data.draft.questions!=='string'||!strings(data.draft.checked)||!strings(data.excluded))throw fail();
 const d=data.draft;
 if(d.decisions!==undefined&&(!object(d.decisions)||!Object.values(d.decisions).every(a=>actions.includes(String(a)))))throw fail();
 if(d.briefEdited!==undefined&&typeof d.briefEdited!=='boolean'||d.questionsEdited!==undefined&&typeof d.questionsEdited!=='boolean')throw fail();
 const draft={...d,briefEdited:d.briefEdited??true,questionsEdited:d.questionsEdited??true} as Draft;
 const ids=new Set(draft.review.items.map((i:Item)=>i.id));
 if(draft.checked.some(id=>!ids.has(id))||data.excluded.some(id=>!ids.has(id))||Object.keys(draft.decisions||{}).some(id=>!ids.has(id)))throw fail();
 return {version:1,draft,excluded:data.excluded};
}
