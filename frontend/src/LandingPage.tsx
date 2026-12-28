import {Link} from 'react-router-dom';
import {useEffect,useRef,useState} from 'react';
import {installScrollReveals} from './scrollReveal';
import './scroll-reveal.css';
import {ArrowRight,ArrowUpRight,Check,CheckCheck,ChevronRight,FileText,HelpCircle,Layers3,LockKeyhole,Menu,MessageSquare,Plus,Quote,ShieldCheck,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Card,CardContent} from '@/components/ui/card';
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from '@/components/ui/accordion';
import {Sheet,SheetContent,SheetTrigger,SheetClose,SheetHeader,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {SiteBrand} from './SiteBrand';
import './landing.css';
import {InteractivePreview} from './InteractivePreview';
import {GUIDED_EXAMPLE_URL} from './guidedExample';

const faq=[
 ['Do I need an account?','No. Open the workspace and review a request straight away. You can edit, copy and download your draft without signing in.'],
 ['What does “Confirmed” mean?','The requirement is explicitly stated in the request and has a matching source quote. A quote verifies where the words came from; you should still check their meaning and context before committing to the work.'],
 ['What happens to my request?','Your request is analysed by AI. BriefReady does not automatically save it. You can explicitly save a draft on your browser, restore it later, or download a Markdown copy. Avoid pasting confidential information.'],
 ['Can I change the result?','Yes. Review the labels, mark irrelevant decisions as not applicable, edit your brief and questions, and undo review decisions. Human confirmations are labelled separately from the original analysis.'],
 ['Will it send questions to my client?','You stay in charge of sharing. BriefReady prepares questions you can edit and copy; it does not contact your client.'],
];

const reviewFeatures = [
 {title:'Ambiguity Explorer', icon:HelpCircle, description:'Compare interpretations and ask what the client means.',
  preview:<><q>Make class booking simple.</q><ul><li>Request a spot by email</li><li>Reserve a spot instantly</li></ul></>},
 {title:'Scenario Stress Test', icon:ShieldCheck, description:'Find edge cases while there’s still time to agree on a rule.',
  preview:<><strong>What if a class is full?</strong><p>Should visitors join a waitlist or choose another class?</p></>},
 {title:'Brief Reconciliation', icon:FileText, description:'Approve changes from a client reply and keep the earlier evidence.',
  preview:<dl><div><dt>Before</dt><dd>Launch 20 February</dd></div><div><dt>After</dt><dd>Launch 27 February</dd></div></dl>},
];

function ReviewFeatures(){
 return <section className="review-features section-shell" id="review-features" aria-labelledby="review-features-title">
  <div className="landing-section-heading">
   <h2 id="review-features-title">Turn open questions into decisions.</h2>
  </div>
  <div className="review-features-grid">
   {reviewFeatures.map(({title,icon:Icon,description,preview})=><Card key={title} className="review-feature-card">
    <CardContent><Icon size={23} strokeWidth={1.7} aria-hidden="true"/><h3>{title}</h3><p>{description}</p>
     <div className="review-feature-preview">{preview}</div>
    </CardContent>
   </Card>)}
  </div>
 </section>;
}

const contactFormQuote = 'include a contact form';

function ProductPreview() {
 const preview = useRef<HTMLDivElement>(null);
 const source = useRef<HTMLElement>(null);
 const target = useRef<HTMLSpanElement>(null);
 const [connection, setConnection] = useState('');

 useEffect(() => {
  const frame = preview.current;
  const quote = source.current;
  const check = target.current;
  if (!frame || !quote || !check) return;

  const updateConnection = () => {
   const bounds = frame.getBoundingClientRect();
   const start = quote.getBoundingClientRect();
   const end = check.getBoundingClientRect();
   const x = Math.round(start.left - bounds.left + 8);
   const y = Math.round(start.bottom - bounds.top + 3);
   const tipX = Math.round(end.left - bounds.left - 5);
   const tipY = Math.round(end.top + end.height / 2 - bounds.top);
   const gutter = 5;
   setConnection(`M ${x} ${y}
    C ${x - 14} ${y + 7}, ${gutter + 3} ${y + 13}, ${gutter} ${y + 38}
    C ${gutter - 4} ${tipY - 38}, ${gutter + 4} ${tipY + 6}, ${tipX} ${tipY}
    M ${tipX - 9} ${tipY - 5} Q ${tipX - 5} ${tipY - 3} ${tipX} ${tipY} L ${tipX - 8} ${tipY + 6}`);
  };

  updateConnection();
  const observer = new ResizeObserver(updateConnection);
  observer.observe(frame);
  observer.observe(quote);
  observer.observe(check);
  return () => observer.disconnect();
 }, []);

 return <div ref={preview} className="hero-preview" aria-label="Illustrative preview of a reviewed project request">
  <div className="preview-grid" aria-hidden="true"/>
  <div className="request-note">
   <div><span className="note-avatar"><MessageSquare size={15}/></span><span>THE CLIENT MESSAGE<small>A familiar starting point</small></span><span className="note-dot"/></div>
   <p>“Build a site for our design studio. Keep it minimal and <mark ref={source} className="sample-evidence">{contactFormQuote}</mark>.”</p>
  </div>
  <Card className="sample-review">
   <div className="sample-review-header"><span className="mini-brand"><Layers3 size={15}/>BriefReady</span><Badge variant="secondary" className="sample-badge"><ShieldCheck size={11}/>Evidence first</Badge></div>
   <CardContent className="sample-content">
    <div className="sample-title"><span>SAMPLE REVIEW</span><h3>A clearer starting point.</h3></div>
    <div className="sample-row">
     <span ref={target} className="sample-check"><Check size={14}/></span>
     <div><strong>Contact form</strong><small>“<mark className="sample-evidence">{contactFormQuote}</mark>”</small></div>
     <Badge className="sample-status confirmed-badge">Confirmed</Badge>
    </div>
    <div className="sample-row"><span className="sample-unclear"><HelpCircle size={14}/></span><div><strong>Define “minimal”</strong><small>Agree on a design direction.</small></div><Badge className="sample-status unclear-badge">Unclear</Badge></div>
    <div className="sample-row"><span className="sample-missing"><Plus size={14}/></span><div><strong>Launch date</strong><small>The request doesn’t specify a deadline.</small></div><Badge className="sample-status missing-badge">Missing</Badge></div>
    <div className="sample-next"><span><FileText size={15}/>Your next step</span><p>“What exact date do you need it live?”</p></div>
   </CardContent>
  </Card>
  <svg className="hero-evidence-line" aria-hidden="true" focusable="false"><path d={connection}/></svg>
  <div className="preview-caption"><CheckCheck size={16}/>Less guessing. A better conversation.</div>
 </div>;
}

export default function LandingPage(){
 const landingRoot=useRef<HTMLDivElement>(null);
 useEffect(()=>landingRoot.current?installScrollReveals(landingRoot.current):undefined,[]);
 useEffect(()=>{document.title='BriefReady — Clarity before commitment';window.scrollTo(0,0)},[]);
 return <div className="landing" ref={landingRoot}><a href="#landing-content" className="skip-link">Skip to content</a>
 <header className="site-header"><div className="site-nav"><SiteBrand/><nav className="desktop-nav" aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#review-features">Features</a><a href="#faq">FAQs</a></nav><div className="site-nav-actions"><Button asChild className="nav-cta"><Link to="/workspace">Review your own request<ArrowUpRight size={15}/></Link></Button><Sheet><SheetTrigger asChild><Button variant="outline" size="icon" className="mobile-nav-trigger" aria-label="Open navigation"><Menu/></Button></SheetTrigger><SheetContent className="bg-background"><SheetHeader><SheetTitle>BriefReady</SheetTitle><SheetDescription>Clarity before commitment.</SheetDescription></SheetHeader><nav className="mobile-nav" aria-label="Mobile navigation">{[['How it works','#how-it-works'],['Features','#review-features'],['FAQs','#faq']].map(([label,href])=><SheetClose asChild key={href}><a href={href}>{label}<ChevronRight size={16}/></a></SheetClose>)}<SheetClose asChild><Link to="/workspace">Review your own request<ArrowUpRight size={16}/></Link></SheetClose></nav></SheetContent></Sheet></div></div></header>
 <main id="landing-content" className="landing-main" tabIndex={-1}>
 <section className="landing-hero section-shell"><div className="hero-copy"><Badge variant="outline" className="hero-eyebrow"><span/>CLARITY BEFORE COMMITMENT</Badge><h1>Good projects start<br/>with a <em>clearer brief.</em></h1><p>Turn vague client requests into clear project briefs for freelancers and small teams. See what’s agreed, what’s uncertain, and what to ask before the work begins.</p><div className="hero-ctas"><Button asChild size="lg" className="landing-cta"><Link to={GUIDED_EXAMPLE_URL}>Try a sample request<ArrowRight size={18}/></Link></Button><Button asChild size="lg" variant="outline" className="hero-secondary"><Link to="/workspace">Review your own request</Link></Button></div><div className="hero-reassurance"><Check size={14}/>No account needed<span>·</span>Your judgement, always</div></div><ProductPreview/></section>
 <section className="how-section section-shell" id="how-it-works"><div data-scroll-reveal className="landing-section-heading"><div><span className="section-kicker">A LITTLE STRUCTURE. A LOT LESS GUESSWORK.</span><h2>From “can you build this?”<br/>to “here’s what we agreed.”</h2></div><p>A focused workflow for the conversation<br className="desktop"/> that should happen before the project.</p></div><div className="how-grid">{[{n:'01',icon:MessageSquare,title:'Paste the original request',text:'A client message, an email, or a few rough notes. Start with their actual words.'},{n:'02',icon:ShieldCheck,title:'Review what’s really there',text:'Check confirmed requirements, unclear wording and decisions that are still missing.'},{n:'03',icon:FileText,title:'Make the next step clear',text:'Edit your brief, check the deliverables, and copy the questions that move things forward.'}].map(({n,icon:Icon,title,text})=><Card key={n} data-scroll-reveal data-reveal-order={Number(n)-1} className="how-card"><CardContent><div className="how-card-top"><Icon size={24} strokeWidth={1.5}/><span>{n}</span></div><h3>{title}</h3><p>{text}</p></CardContent></Card>)}</div></section>
 <InteractivePreview/>
 <ReviewFeatures/>
 <section className="principles-section section-shell" id="why-briefready"><div data-scroll-reveal className="principle-copy"><span className="section-kicker">BUILT AROUND TRUST, NOT GUESSWORK</span><h2>Never write a requirement<br/>you can’t <em>point to.</em></h2><p>AI helps interpret the request. Code checks the evidence. You decide what makes it into the brief.</p></div><div className="principle-list">{[{icon:Quote,title:'A source, not an assumption',text:'Confirmed and unclear items link back to the original wording. Missing decisions stay clearly marked.'},{icon:FileText,title:'A draft you can actually use',text:'A readable brief, a deliverables checklist and prioritised questions. Edit, copy or download your work.'},{icon:LockKeyhole,title:'Saving is your choice',text:'Work without an account. Save a draft on this browser only when you choose.'}].map(({icon:Icon,title,text},index)=><div data-scroll-reveal data-reveal-order={index} key={title}><span><Icon size={21} strokeWidth={1.5}/></span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div></section>
 <section data-scroll-reveal className="privacy-note section-shell" id="privacy"><ShieldCheck size={18}/><p><strong>Human review is part of the process.</strong> Exact quotes verify the source, not the interpretation. Requests are processed by AI; avoid confidential information. Saving is optional and browser-local.</p></section>
 <section className="faq-section section-shell" id="faq"><div data-scroll-reveal><span className="section-kicker">GOOD QUESTIONS, CLEAR ANSWERS</span><h2>A few things<br/>you might be wondering.</h2></div><Accordion type="single" collapsible className="landing-faq">{faq.map(([q,a],i)=><AccordionItem data-scroll-reveal data-reveal-order={Math.min(i,2)} value={'faq-'+i} key={q}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}</AccordionContent></AccordionItem>)}</Accordion></section>
 <section data-scroll-reveal className="closing-section section-shell"><div><span className="section-kicker">BEFORE THE QUOTE. BEFORE THE BUILD.</span><h2>Start with clarity.<br/><em>Build with confidence.</em></h2><p>Your next project deserves more than a guess.</p></div><div><Button asChild size="lg" className="closing-button"><Link to="/workspace">Review your own request<ArrowRight size={18}/></Link></Button><span>No sign-up. Just a clearer starting point.</span></div></section>
 </main><footer className="site-footer"><div className="section-shell"><SiteBrand/><nav aria-label="Footer navigation"><Link to="/workspace">Workspace</Link><a href="#privacy">Privacy</a></nav></div></footer>
 </div>
}
