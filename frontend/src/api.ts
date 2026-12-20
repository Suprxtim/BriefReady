import {isReview} from './persistence.ts';
import type {Review} from './review';
export async function requestReview(path:string,body:unknown,timeout:number,fetcher:typeof fetch=fetch):Promise<Review>{
 try{
  const response=await fetcher(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  let data:unknown;try{data=await response.json()}catch{
   throw new Error(response.ok?'The server returned an unreadable review. Please retry.':'The server could not complete the review. Check it is running, then retry.');
  }
  if(!response.ok){
   const detail=data&&typeof data==='object'&&'detail' in data?(data as {detail:unknown}).detail:null;
   throw new Error(typeof detail==='string'?detail:response.status===422?'Paste a request between 10 and 12,000 characters.':'Review unavailable. Please retry.');
  }
  if(!isReview(data)||typeof body!=='object'||body===null||!('source' in body)||data.source!==(body as {source:unknown}).source)throw new Error('The server returned an invalid review. Please retry.');
  return data;
 }catch(error){
  if(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))throw new Error('The review timed out. Your request and current draft are unchanged. Please retry.');
  if(error instanceof TypeError)throw new Error('Cannot reach the local server. Check that BriefReady is running, then retry. Your current draft is unchanged.');
  throw error;
 }
}
