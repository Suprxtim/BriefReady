import {useState} from 'react';
import type {ReactNode} from 'react';
import {Check,HelpCircle,Plus,ArrowUpRight,RotateCcw} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {LABELS} from './review';
import type {Item,Action} from './review';

export function canExploreItem(item:Item){
 return item.status==='Unclear'&&!!item.quote&&item.included!==false;
}

export function ReviewCards({items,filter,active,onSource,onAction,disabled,legacy,exploring,onExplore,renderExplorer}:{items:Item[];filter:string;active:string|undefined;onSource:(i:Item)=>void;onAction:(i:Item,action:Action|null)=>void;disabled:boolean;legacy:boolean;exploring?:string|null;onExplore?:(id:string|null)=>void;renderExplorer?:(item:Item)=>ReactNode}){
 const [expanded,setExpanded]=useState(false);
 const matches=items.filter(i=>filter==='Dismissed'?i.included===false:i.included!==false&&(filter==='All'||i.status===filter));
 const known=matches.filter(i=>i.status!=='Missing');
 const missing=matches.filter(i=>i.status==='Missing');
 function card(item:Item, grouped=false){
  const Heading=grouped?'h4':'h3';
  return <article id={'review-item-'+item.id} tabIndex={-1} className={`review-card ${active===item.id?'active':''} ${item.included===false?'dismissed-card':''}`} key={item.id}>
  <div className="card-top"><span className={`status ${item.status}`}>{item.status==='Confirmed'?<Check size={12}/>:item.status==='Unclear'?<HelpCircle size={12}/>:<Plus size={12}/>} {item.status}{item.human_confirmed?' · by you':''}</span><span className="slot">{item.kind==='exclusion'?'Explicitly excluded':LABELS[item.slot]}</span></div>
  <span className="review-origin">{item.review_action?'Reviewed by you':'Initial review'}</span>
  <Heading>{item.text}</Heading><p>{item.reason}</p>
  {item.quote?<div className="evidence-block"><span className="evidence-label">ORIGINAL WORDING</span><Button variant="ghost" className="quote" aria-label={`Show source for ${item.text}`} aria-pressed={active===item.id} onClick={()=>onSource(item)}><span>“{item.quote}”</span><ArrowUpRight size={15}/></Button><small>{active===item.id?'Highlighted in the original request':'Select to locate this quote in the request'}</small></div>:<div className="decision-context">Project checklist · no source quote</div>}
  {item.review_action&&<div className="human-note"><strong>Your decision: {{uncertain:'Needs clarification',confirm:'Confirmed after review',omit:'Omitted from draft',not_applicable:'Not applicable'}[item.review_action]}.</strong><span>Original label: {item.original_status}.</span></div>}
  <div className="card-controls">{item.review_action?<Button variant="outline" size="sm" disabled={disabled} onClick={()=>onAction(item,null)}><RotateCcw size={12}/>Undo review decision</Button>:!legacy?<>
    {item.status==='Missing'?<Button variant="outline" size="sm" disabled={disabled} onClick={()=>onAction(item,'not_applicable')}>Not applicable</Button>:<>
      {item.status==='Confirmed'?<Button variant="outline" size="sm" disabled={disabled} onClick={()=>onAction(item,'uncertain')}>Needs clarification</Button>:<Button variant="outline" size="sm" disabled={disabled} onClick={()=>onAction(item,'confirm')}>Confirm after review</Button>}
      <Button variant="outline" size="sm" disabled={disabled} onClick={()=>onAction(item,'omit')}>Omit from draft</Button>
    </>}
  </>:<small>Run a new review to enable review decisions for this older saved draft.</small>}
  {renderExplorer&&canExploreItem(item)&&
   <Button variant="outline" size="sm" disabled={disabled} aria-expanded={exploring===item.id} aria-controls={exploring===item.id?`explorer-${item.id}`:undefined} onClick={()=>onExplore?.(exploring===item.id?null:item.id)}>
    {exploring===item.id?'Close Ambiguity Explorer':'Explore interpretations'}
   </Button>}</div>
  {renderExplorer&&exploring===item.id&&canExploreItem(item)&&<div id={`explorer-${item.id}`} tabIndex={-1}>{renderExplorer(item)}</div>}
 </article>}
 return <div className="cards" tabIndex={0} role="region" aria-label="Review items">
  {known.map(item=>card(item))}
  {missing.length>0&&<><div className="missing-heading"><strong>Open decisions · {missing.length}</strong><span>Check which ones apply.</span></div>{expanded||filter==='Missing'||filter==='Dismissed'?Object.entries(LABELS).filter(([slot])=>missing.some(i=>i.slot===slot)).map(([slot,label])=><section className="decision-group" key={slot}><h3>{label} · {missing.filter(i=>i.slot===slot).length}</h3>{missing.filter(i=>i.slot===slot).map(item=>card(item,true))}</section>):missing.slice(0,3).map(item=>card(item))}
  {!expanded&&filter==='All'&&missing.length>3&&<Button variant="outline" className="more-decisions" onClick={()=>setExpanded(true)}>Show {missing.length-3} more open decisions</Button>}
  </>}
  {!matches.length&&<div className="empty"><h3>No {filter.toLowerCase()} items</h3><p>{filter==='Dismissed'?'Omitted requirements and decisions marked not applicable appear here.':'Try another filter to continue reviewing.'}</p></div>}
 </div>
}
