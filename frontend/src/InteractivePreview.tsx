import {useId,useState} from 'react';
import {Tabs} from 'radix-ui';
import {ArrowUpRight,Check,FileText,HelpCircle,MessageSquare,Plus} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import './product-preview.css';
import {examples} from './previewExamples';
import {GUIDED_EXAMPLE_URL} from './guidedExample';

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
   </div><div className="demo-footer"><p>Curated examples, not a live analysis. Your own request may produce different results.</p><Button asChild variant="outline"><Link to={selected===0?GUIDED_EXAMPLE_URL:'/workspace'}>{selected===0?'Try the guided gym sample':'Review your own request'}<ArrowUpRight size={15}/></Link></Button></div>
  </div>
 </section>;
}
