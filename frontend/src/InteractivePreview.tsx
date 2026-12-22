import {useId,useState} from 'react';
import {Tabs} from 'radix-ui';
import {ArrowUpRight,Check,FileText,HelpCircle,MessageSquare,Plus} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import './product-preview.css';

type Example={id:string;name:string;source:string;items:{label:string;status:'Confirmed'|'Unclear'|'Missing';quote?:string;note:string}[];scope:string[];open:string[];questions:string[]};
const examples:Example[]=[
 {id:'gym',name:'A vague request',source:'Build a modern website for my gym with booking. Need it ASAP.',items:[
  {label:'Gym website with booking requested',status:'Confirmed',quote:'website for my gym with booking',note:'The feature is requested; its behaviour still needs agreement.'},
  {label:'Design direction',status:'Unclear',quote:'modern',note:'A style preference needs concrete references.'},
  {label:'Launch date',status:'Unclear',quote:'ASAP',note:'Urgency does not establish an agreed date.'},
  {label:'Page list and content ownership',status:'Missing',note:'These decisions are not stated in the message.'},
 ],scope:['A gym website with a booking feature requested.'],open:['Booking behaviour and design direction need agreement.','Page list, content ownership and launch date are to be confirmed.'],questions:['Should bookings be requests or instant reservations?','Which design references match “modern”?','What exact date should the website launch?','Which pages are needed, and who supplies the content?']},
 {id:'clear',name:'A clearer request',source:'Build Home, About and Contact pages. Include a contact form that emails our team. We will supply all copy and photos by 10 January 2027. Launch by 25 January 2027. No online payments.',items:[
  {label:'Three named pages',status:'Confirmed',quote:'Home, About and Contact',note:'The page list is explicitly stated.'},
  {label:'Contact form emails the team',status:'Confirmed',quote:'contact form that emails our team',note:'The requested behaviour is stated.'},
  {label:'Online payments excluded',status:'Confirmed',quote:'No online payments',note:'An exclusion, kept outside the deliverables.'},
  {label:'Approval criteria',status:'Missing',note:'The message does not explain who approves the finished work.'},
 ],scope:['Home, About and Contact pages.','Contact form that emails the team.','Client supplies copy and photos by 10 January 2027.','Launch by 25 January 2027.'],open:['Online payments are excluded.','Approval criteria and budget are to be confirmed.'],questions:['Who approves the finished website, and what must pass their review?','What budget has been agreed for this scope?']},
];
export function InteractivePreview(){
 const [selected,setSelected]=useState(0);
 const [quote,setQuote]=useState<string|null>(null);
 const example=examples[selected];
 const labelId=useId();
 const start=quote?example.source.indexOf(quote):-1;
 return <section className="interactive-example" id="example" aria-labelledby={labelId}>
  <div className="section-shell">
   <div data-scroll-reveal className="demo-heading"><div><span className="section-kicker">EXPLORE THE DIFFERENCE</span><h2 id={labelId}>Their words. A clearer way forward.</h2></div><p>Choose a request. Follow the evidence into a brief.</p></div>
   <div className="demo-toolbar"><div role="group" aria-label="Example request">{examples.map((entry,index)=><Button key={entry.id} variant="ghost" aria-pressed={selected===index} onClick={()=>{setSelected(index);setQuote(null)}}>{entry.name}</Button>)}</div><span>Interactive sample · no AI call</span></div>
   <div className="demo-desk">
    <aside data-scroll-reveal className="demo-source"><span className="demo-eyebrow"><MessageSquare size={16}/>01 · ORIGINAL REQUEST</span><blockquote>{start>=0&&quote?<>{example.source.slice(0,start)}<mark>{quote}</mark>{example.source.slice(start+quote.length)}</>:example.source}</blockquote><p>{quote?'Highlighted wording from the selected item.':'Select a source quote in Review to find it here.'}</p><div className="demo-source-note"><Check size={15}/>Quotes verify the source. You review the meaning.</div></aside>
    <Tabs.Root defaultValue="review" data-scroll-reveal data-reveal-order="1" className="demo-output"><Tabs.List aria-label="Sample output" className="demo-tabs"><Tabs.Trigger value="review">02 · Review</Tabs.Trigger><Tabs.Trigger value="brief">03 · Brief</Tabs.Trigger><Tabs.Trigger value="questions">Client questions</Tabs.Trigger></Tabs.List>
     <Tabs.Content value="review" className="demo-panel"><p className="demo-intro">What is stated, what needs clarity, and what is missing.</p>{example.items.map(item=><div className="demo-item" key={item.label}><span className={'demo-label '+item.status}>{item.status==='Confirmed'?<Check size={13}/>:item.status==='Unclear'?<HelpCircle size={13}/>:<Plus size={13}/>} {item.status}</span><h3>{item.label}</h3><p>{item.note}</p>{item.quote&&<Button variant="ghost" className="demo-quote" aria-pressed={quote===item.quote} onClick={()=>setQuote(item.quote!)}>“{item.quote}”<ArrowUpRight size={14}/></Button>}</div>)}</Tabs.Content>
     <Tabs.Content value="brief" className="demo-panel demo-document"><span className="demo-eyebrow"><FileText size={15}/>DRAFT PROJECT BRIEF</span><h3>{selected===0?'Gym website':'Three-page website'}</h3><h4>Requested scope</h4><ul>{example.scope.map(line=><li key={line}>{line}</li>)}</ul><h4>Boundaries & open decisions</h4><ul>{example.open.map(line=><li key={line}>{line}</li>)}</ul><p className="demo-document-note">Review with your client before committing.</p></Tabs.Content>
     <Tabs.Content value="questions" className="demo-panel demo-questions"><h3>A better next conversation</h3><p>Resolve the decisions that hold the brief open.</p><ol>{example.questions.map(question=><li key={question}>{question}</li>)}</ol></Tabs.Content>
    </Tabs.Root>
   </div><div className="demo-footer"><p>Curated examples, not a live analysis. Your own request may produce different results.</p><Button asChild variant="outline"><Link to={selected===0?'/workspace?example=gym':'/workspace'}>{selected===0?'Try this in the workspace':'Review your own request'}<ArrowUpRight size={15}/></Link></Button></div>
  </div>
 </section>;
}
