import {useEffect,useRef} from 'react';
export function ManualCopy({text,onClose}:{text:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);const field=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{const el=dialog.current;const previous=document.activeElement as HTMLElement|null;el?.showModal();field.current?.focus();field.current?.select();return()=>{el?.close();requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus({preventScroll:true})})}},[]);
 return <dialog ref={dialog} aria-labelledby="manual-copy-title" onCancel={onClose} className="manual-copy"><h2 id="manual-copy-title">Copy your text</h2><p>Automatic copying is unavailable. Press Ctrl+C (⌘C on Mac), or use your device’s copy menu.</p><label htmlFor="manual-copy-text">Text to copy</label><textarea ref={field} id="manual-copy-text" readOnly value={text}/><button onClick={onClose}>Close</button></dialog>
}
