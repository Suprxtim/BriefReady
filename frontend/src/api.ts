import {isReview} from './persistence.ts';
import type {Review} from './review';
export class ReviewError extends Error {
 readonly retryable:boolean;
 readonly retryAt:number;
 readonly code:string;
 constructor(message:string,retryable=true,retryAt=0,code='review_failed'){
  super(message);this.name='ReviewError';this.retryable=retryable;this.retryAt=retryAt;this.code=code;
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
export async function requestReview(path:string,body:unknown,timeout:number,fetcher:typeof fetch=fetch):Promise<Review>{
 try{
  const response=await fetcher(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  const retryable=response.headers.get('X-Review-Retryable')==='false'?false:response.ok||response.status===408||response.status===429||response.status>=500;
  const fail=(message:string)=>new ReviewError(message,retryable,retryTime(response.headers.get('Retry-After')),response.headers.get('X-Review-Error')||'review_failed');
  let data:unknown;try{data=await response.json()}catch{
   throw fail(response.ok?'BriefReady received an unreadable review. Please try again.':'The server could not complete the review. Please try again shortly.');
  }
  if(!response.ok){
   const detail=data&&typeof data==='object'&&'detail' in data?(data as {detail:unknown}).detail:null;
   throw fail(typeof detail==='string'?detail:response.status===422?(path==='/api/analyze'?'Paste a request between 10 and 12,000 characters.':'This review decision could not be applied. Check the item and try again.'):'Review unavailable. Please try again later.');
  }
  if(!isReview(data)||typeof body!=='object'||body===null||!('source' in body)||data.source!==(body as {source:unknown}).source)throw fail('BriefReady received an invalid review. Please try again.');
  return data;
 }catch(error){
  if(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))throw new ReviewError('The review timed out. Please try again.',true,0,'timeout');
  if(error instanceof TypeError)throw new ReviewError('Cannot reach BriefReady. Check your connection and try again.',true,0,'connection');
  throw error;
 }
}

// Allow serverless startup plus bounded usage checks; composition makes no AI call.
export const COMPOSE_TIMEOUT = 30000;
