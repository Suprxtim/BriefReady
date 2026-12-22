import {Check,HelpCircle,Plus,ArrowUpRight} from 'lucide-react';
import type {Item} from './review';
export function ReviewSummary({items,selected,onSelect}:{items:Item[];selected:string;onSelect:(status:string)=>void}){
 return <div className="review-summary" role="group" aria-label="Review summary">{[
  {status:'Confirmed',title:'Explicitly stated',icon:Check},
  {status:'Unclear',title:'Needs a conversation',icon:HelpCircle},
  {status:'Missing',title:'Open decisions',icon:Plus},
 ].map(({status,title,icon:Icon})=><button key={status} type="button" className="summary-card" aria-label={`${status} ${items.filter(item=>item.status===status&&item.included!==false).length} · ${title}`} data-status={status} aria-pressed={selected===status} onPointerMove={event=>{
  if(event.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const box=event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--spot-x',`${event.clientX-box.left}px`);
  event.currentTarget.style.setProperty('--spot-y',`${event.clientY-box.top}px`);
 }} onClick={()=>onSelect(status)}><span className="summary-top"><Icon size={17}/><span>{status}</span><ArrowUpRight size={15}/></span><span className="summary-count">{items.filter(item=>item.status===status&&item.included!==false).length}</span><span className="summary-description">{title}</span></button>)}</div>;
}
