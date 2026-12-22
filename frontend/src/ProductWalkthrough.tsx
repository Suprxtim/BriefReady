import {useId,useState} from 'react';
import {ArrowDown,ArrowRight,Check,FileText,HelpCircle,MessageSquare,Plus,Quote} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {examples} from './previewExamples';
import './walkthrough.css';

export function ProductWalkthrough(){
 const id=useId();
 const [quote,setQuote]=useState<string|null>(null);
 const sample=examples[0];
 const start=quote?sample.source.indexOf(quote):-1;
 const sourceId=`${id}-source`;
 const stages=['Review','Brief','Client questions'];
 const stageId=(index:number)=>`${id}-step-${index}`;
 return <section className="product-walkthrough section-shell" id="walkthrough" aria-labelledby={`${id}-heading`}>
  <div className="walkthrough-heading" data-scroll-reveal><div><span className="section-kicker">FOLLOW ONE REQUEST THROUGH</span><h2 id={`${id}-heading`}>From their message<br/>to your next conversation.</h2></div><p>Scroll through the review, the draft and the questions that move the project forward.</p></div>
  <div className="walkthrough-layout">
   <div className="walkthrough-source-column"><aside className="walkthrough-source" id={sourceId} aria-labelledby={`${id}-source-label`} tabIndex={-1}>
    <span className="walkthrough-eyebrow" id={`${id}-source-label`}><MessageSquare size={16}/>THE ORIGINAL REQUEST</span>
    <Quote size={25} className="walkthrough-quote-icon" aria-hidden="true"/>
    <blockquote>{start>=0&&quote?<>{sample.source.slice(0,start)}<mark>{quote}</mark>{sample.source.slice(start+quote.length)}</>:sample.source}</blockquote>
    <p className="walkthrough-source-hint" role="status">{quote?`Source highlighted: “${quote}”.`:'The words stay the same. The decisions become clearer.'}</p>
    <nav aria-label="Walkthrough stages">{stages.map((stage,index)=><a href={`#${stageId(index)}`} key={stage}><span>0{index+1}</span>{stage}<ArrowDown size={14}/></a>)}</nav>
    <small>Curated example · no AI call</small>
   </aside></div>
   <div className="walkthrough-stages">
    <section id={stageId(0)} className="walkthrough-stage" aria-labelledby={`${id}-review-heading`} tabIndex={-1}>
     <div className="walkthrough-stage-heading" data-scroll-reveal><span>01 / REVIEW</span><h3 id={`${id}-review-heading`}>Separate the facts from the open decisions.</h3><p>Booking is requested. Its behaviour, the design direction and the deadline still need agreement.</p></div>
     <div className="walkthrough-review">{sample.items.map(item=><article key={item.label}><span className={`walkthrough-label ${item.status}`}>{item.status==='Confirmed'?<Check size={13}/>:item.status==='Unclear'?<HelpCircle size={13}/>:<Plus size={13}/>} {item.status}</span><h4>{item.label}</h4><p>{item.note}</p>{item.quote&&<Button variant="ghost" aria-pressed={quote===item.quote} onClick={()=>setQuote(item.quote!)}>“{item.quote}”<Quote size={13}/></Button>}</article>)}</div>
     <a className="walkthrough-source-link" href={`#${sourceId}`}>View original request<ArrowRight size={14}/></a>
    </section>
    <section id={stageId(1)} className="walkthrough-stage" aria-labelledby={`${id}-brief-heading`} tabIndex={-1}>
     <div className="walkthrough-stage-heading" data-scroll-reveal><span>02 / BRIEF</span><h3 id={`${id}-brief-heading`}>A useful draft, with uncertainty intact.</h3><p>Requested scope stays distinct from the details that still need a client answer.</p></div>
     <div className="walkthrough-document"><span className="walkthrough-eyebrow"><FileText size={16}/>DRAFT PROJECT BRIEF</span><h4>Gym website</h4><h5>Requested scope</h5><ul>{sample.scope.map(line=><li key={line}>{line}</li>)}</ul><h5>Open decisions</h5><ul>{sample.open.map(line=><li key={line}>{line}</li>)}</ul><p className="walkthrough-document-note">Review with your client before committing.</p></div>
    </section>
    <section id={stageId(2)} className="walkthrough-stage" aria-labelledby={`${id}-questions-heading`} tabIndex={-1}>
     <div className="walkthrough-stage-heading" data-scroll-reveal><span>03 / CLIENT QUESTIONS</span><h3 id={`${id}-questions-heading`}>Give the conversation somewhere to go.</h3><p>Ask about the unresolved decisions before they become assumptions in a quote.</p></div>
     <ol className="walkthrough-questions">{sample.questions.map((question,index)=><li key={question}><span aria-hidden="true">0{index+1}</span><p>{question}</p></li>)}</ol>
     <div className="walkthrough-next"><p>Explore a second request and switch between outputs in the interactive preview.</p><a href="#example">Explore the examples<ArrowRight size={16}/></a></div>
    </section>
   </div>
  </div>
 </section>;
}
