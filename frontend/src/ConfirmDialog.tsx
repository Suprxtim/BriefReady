import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,X} from 'lucide-react';
import {AlertDialog,AlertDialogContent,AlertDialogTitle,AlertDialogDescription,AlertDialogAction,AlertDialogCancel} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';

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
 const cancel=useRef<HTMLButtonElement>(null);const previous=useRef<HTMLElement|null>(document.activeElement as HTMLElement|null);
 return <AlertDialog open onOpenChange={open=>{if(!open)onResult(false)}}><AlertDialogContent className="shadcn-confirm" onOpenAutoFocus={e=>{e.preventDefault();cancel.current?.focus()}} onCloseAutoFocus={e=>{e.preventDefault();requestAnimationFrame(()=>{if(previous.current?.isConnected)previous.current.focus({preventScroll:true})})}}>
  <div className="confirm-heading"><span className="confirm-icon"><ShieldCheck size={23}/></span><Button variant="ghost" size="icon" className="confirm-close" aria-label="Close confirmation" onClick={()=>onResult(false)}><X size={18}/></Button></div>
  <div className="confirm-body"><span className="confirm-eyebrow">REVIEW BEFORE YOU CONTINUE</span><AlertDialogTitle>{options.title}</AlertDialogTitle><AlertDialogDescription>{options.description}</AlertDialogDescription>{options.quote&&<blockquote><span>ORIGINAL WORDING</span><p>“{options.quote}”</p></blockquote>}{options.note&&<p className="confirm-note">{options.note}</p>}</div>
  <div className="confirm-actions"><AlertDialogCancel ref={cancel} onClick={()=>onResult(false)}>Cancel</AlertDialogCancel><AlertDialogAction onClick={()=>onResult(true)}>{options.confirmLabel}</AlertDialogAction></div>
 </AlertDialogContent></AlertDialog>
}
