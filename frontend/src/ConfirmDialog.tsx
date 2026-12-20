import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,X} from 'lucide-react';

type Confirmation={title:string;description:string;confirmLabel:string;quote?:string;note?:string};

export function useConfirmation(){
 const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
 const pending=useRef<((accepted:boolean)=>void)|null>(null);
 useEffect(()=>()=>{pending.current?.(false);pending.current=null},[]);
 function ask(options:Confirmation):Promise<boolean>{
  if(pending.current)return Promise.resolve(false);
  return new Promise(resolve=>{pending.current=resolve;setConfirmation(options)});
 }
 function finish(accepted:boolean){const resolve=pending.current;pending.current=null;setConfirmation(null);resolve?.(accepted)}
 return {ask,confirmation,finish};
}

export function ConfirmDialog({options,onResult}:{options:Confirmation;onResult:(accepted:boolean)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);const cancel=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const el=dialog.current;const previous=document.activeElement as HTMLElement|null;
  el?.showModal();cancel.current?.focus();
  return()=>{el?.close();requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus({preventScroll:true})})};
 },[]);
 return <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description" onCancel={e=>{e.preventDefault();onResult(false)}}>
  <div className="confirm-heading"><span className="confirm-icon"><ShieldCheck size={23}/></span><button className="confirm-close" aria-label="Close confirmation" onClick={()=>onResult(false)}><X size={18}/></button></div>
  <div className="confirm-body"><span className="confirm-eyebrow">REVIEW BEFORE YOU CONTINUE</span><h2 id="confirm-title">{options.title}</h2><p id="confirm-description">{options.description}</p>{options.quote&&<blockquote><span>ORIGINAL WORDING</span><p>“{options.quote}”</p></blockquote>}{options.note&&<p className="confirm-note">{options.note}</p>}</div>
  <div className="confirm-actions"><button ref={cancel} onClick={()=>onResult(false)}>Cancel</button><button className="primary" onClick={()=>onResult(true)}>{options.confirmLabel}</button></div>
 </dialog>
}
