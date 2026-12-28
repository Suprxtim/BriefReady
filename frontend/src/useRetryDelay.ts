import {useEffect,useState} from 'react';

const shortWait=60_000;
const localDateTime=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'medium'});

export function useRetryDelay(retryAt=0){
 const [now,setNow]=useState(Date.now);
 const remaining=retryAt-Math.max(now,Date.now());

 useEffect(()=>{
  if(!retryAt)return;
  let timer:ReturnType<typeof setTimeout>;
  function update(){
   const current=Date.now();
   const delay=retryAt-current;
   setNow(current);
   if(delay>0)timer=setTimeout(update,delay>shortWait?Math.min(delay-shortWait,3_600_000):Math.min(delay,1000));
  }
  update();
  return ()=>clearTimeout(timer);
 },[retryAt]);

 if(remaining<=0)return null;
 return remaining<=shortWait?`Retry in ${Math.ceil(remaining/1000)}s`:`Retry after ${localDateTime.format(retryAt)}`;
}
