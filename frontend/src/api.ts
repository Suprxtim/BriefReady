import {isReview} from './persistence.ts';
import type {Review} from './review';
export class ReviewError extends Error {
 readonly retryable:boolean;
 readonly retryAt:number;
 readonly code:string;
 readonly status?:number;
 constructor(message:string,retryable=true,retryAt=0,code='review_failed',status?:number){
  super(message);this.name='ReviewError';this.retryable=retryable;this.retryAt=retryAt;this.code=code;this.status=status;
 }
}
function retryTime(header:string|null):number{
 if(!header)return 0;
 if(/^\d+$/.test(header)){
  const seconds=Number(header);return Number.isFinite(seconds)&&seconds<=31536000?Date.now()+seconds*1000:0;
 }
 // HTTP dates, not negative numbers or permissive date parsing of numeric strings.
 const date=/^[A-Za-z]{3}, /.test(header)?Date.parse(header):NaN;
 return Number.isFinite(date)?Math.max(0,date):0;
}
const invalidRequestCopy:Record<string,string>={
 '/api/analyze':'Paste a request between 10 and 12,000 characters.',
 '/api/explore-ambiguity':'This requirement could not be explored. Refresh the review and try again.',
 '/api/stress-test':'The Stress Test could not use this review. Review the original request again, then generate scenarios.',
};
async function requestJson<T>(path:string,body:unknown,timeout:number,validate:(data:unknown)=>data is T,fetcher:typeof fetch):Promise<T>{
 try{
  const response=await fetcher(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  const retryable=response.headers.get('X-Review-Retryable')==='false'?false:response.ok||response.status===408||response.status===429||response.status>=500;
  const fail=(message:string)=>new ReviewError(message,retryable,retryTime(response.headers.get('Retry-After')),response.headers.get('X-Review-Error')||'review_failed',response.status);
  let data:unknown;try{data=await response.json()}catch{
   throw fail(response.ok?'BriefReady received an unreadable review. Please try again.':'The server could not complete the review. Please try again shortly.');
  }
  if(!response.ok){
   const detail=data&&typeof data==='object'&&'detail' in data?(data as {detail:unknown}).detail:null;
   throw fail(typeof detail==='string'?detail:response.status===422?(invalidRequestCopy[path]??'This review decision could not be applied. Check the item and try again.'):'Review unavailable. Please try again later.');
  }
  if(!validate(data))throw fail(path==='/api/explore-ambiguity'?'BriefReady received invalid interpretations. Please try again.':'BriefReady received an invalid review. Please try again.');
  return data;
 }catch(error){
  if(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))throw new ReviewError('The review timed out. Please try again.',true,0,'timeout');
  if(error instanceof TypeError)throw new ReviewError('Cannot reach BriefReady. Check your connection and try again.',true,0,'connection');
  throw error;
 }
}

export function requestReview(path:string,body:unknown,timeout:number,fetcher:typeof fetch=fetch):Promise<Review>{
 return requestJson(path,body,timeout,(data):data is Review=>isReview(data)&&typeof body==='object'&&body!==null&&'source' in body&&data.source===body.source,fetcher);
}

export type AmbiguityResult = {alternatives:{interpretation:string;scope_impact:string}[];question:string};

function isAmbiguityResult(value:unknown):value is AmbiguityResult {
 const result=value as Partial<AmbiguityResult>|null;
 return !!result&&typeof result.question==='string'&&/^[^?\r\n]+\?$/.test(result.question)&&
  Array.isArray(result.alternatives)&&[0,2,3].includes(result.alternatives.length)&&
  result.alternatives.every(item=>item&&typeof item.interpretation==='string'&&typeof item.scope_impact==='string');
}

export function requestAmbiguity(body:unknown):Promise<AmbiguityResult>{
 return requestJson('/api/explore-ambiguity',body,110000,isAmbiguityResult,fetch);
}

export type StressScenario = {requirement_id:string;situation:string;question:string};
type StressResult = {scenarios:StressScenario[]};

export function requestStressTest(body:unknown):Promise<StressResult>{
 return requestJson('/api/stress-test',body,110000,(value):value is StressResult=>{
  const result=value as Partial<StressResult>|null;
  return !!result&&Array.isArray(result.scenarios)&&result.scenarios.length<=3&&
   result.scenarios.every(item=>item&&typeof item.requirement_id==='string'&&
    typeof item.situation==='string'&&typeof item.question==='string'&&/^[^?\r\n]+\?$/.test(item.question));
 },fetch);
}

// Allow serverless startup plus bounded usage checks; composition makes no AI call.
export const COMPOSE_TIMEOUT = 30000;
