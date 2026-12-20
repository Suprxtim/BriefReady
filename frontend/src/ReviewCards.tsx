import {useState} from 'react';
import {Check,HelpCircle,Plus,ArrowUpRight,RotateCcw} from 'lucide-react';
import {LABELS} from './review';
import type {Item,Action} from './review';

export function ReviewCards({items,filter,active,onSource,onAction,disabled,legacy}:{items:Item[];filter:string;active:string|undefined;onSource:(i:Item)=>void;onAction:(i:Item,action:Action|null)=>void;disabled:boolean;legacy:boolean}){
 const [expanded,setExpanded]=useState(false);
 const matches=items.filter(i=>filter==='Dismissed'?i.included===false:i.included!==false&&(filter==='All'||i.status===filter));
 const known=matches.filter(i=>i.status!=='Missing');
 const missing=matches.filter(i=>i.status==='Missing');
 function card(item:Item){return <article id={'review-item-'+item.id} tabIndex={-1} className={`review-card ${active===item.id?'active':''} ${item.included===false?'dismissed-card':''}`} key={item.id}>
  <div className="card-top"><span className={`status ${item.status}`}>{item.status==='Confirmed'?<Check size={12}/>:item.status==='Unclear'?<HelpCircle size={12}/>:<Plus size={12}/>} {item.status}{item.human_confirmed?' · by you':''}</span><span className="slot">{item.kind==='exclusion'?'Explicitly excluded':LABELS[item.slot]}</span></div>
  <h3>{item.text}</h3><p>{item.reason}</p>
  {item.quote&&<button className="quote" onClick={()=>onSource(item)}><span>“{item.quote}”</span><ArrowUpRight size={15}/></button>}
  {item.review_action&&<div className="human-note">Your decision: {item.review_action.replace('_',' ')}. Original label: {item.original_status}.</div>}
  <div className="card-controls">{item.review_action?<button disabled={disabled} onClick={()=>onAction(item,null)}><RotateCcw size={12}/>Undo review decision</button>:!legacy?<>
    {item.status==='Missing'?<button disabled={disabled} onClick={()=>onAction(item,'not_applicable')}>Not applicable</button>:<>
      {item.status==='Confirmed'?<button disabled={disabled} onClick={()=>onAction(item,'uncertain')}>Needs clarification</button>:<button disabled={disabled} onClick={()=>onAction(item,'confirm')}>Confirm after review</button>}
      <button disabled={disabled} onClick={()=>onAction(item,'omit')}>Omit from draft</button>
    </>}
  </>:<small>Run a new review to enable review decisions for this older saved draft.</small>}</div>
 </article>}
 return <div className="cards" tabIndex={0} role="region" aria-label="Review items">
  {known.map(card)}
  {missing.length>0&&<><div className="missing-heading"><strong>Open decisions · {missing.length}</strong><span>Check which ones apply.</span></div>{expanded||filter==='Missing'||filter==='Dismissed'?Object.entries(LABELS).filter(([slot])=>missing.some(i=>i.slot===slot)).map(([slot,label])=><section className="decision-group" key={slot}><h4>{label} · {missing.filter(i=>i.slot===slot).length}</h4>{missing.filter(i=>i.slot===slot).map(card)}</section>):missing.slice(0,3).map(card)}
  {!expanded&&filter==='All'&&missing.length>3&&<button className="more-decisions" onClick={()=>setExpanded(true)}>Show {missing.length-3} more open decisions</button>}
  </>}
  {!matches.length&&<div className="empty"><h3>No {filter.toLowerCase()} items</h3><p>{filter==='Dismissed'?'Omitted requirements and decisions marked not applicable appear here.':'Try another filter to continue reviewing.'}</p></div>}
 </div>
}
