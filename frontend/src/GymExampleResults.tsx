import {Button} from '@/components/ui/button';
import {BriefPreview} from './BriefPreview';
import results from './gymExampleResults.json';

export function GymExampleResults({onClose}:{onClose:()=>void}){
 return <section id="gym-example-results" className="reconciliation gym-example-results" aria-labelledby="gym-example-title" tabIndex={-1}>
  <div className="follow-up-summary-heading">
   <h2 id="gym-example-title">Sample review results</h2>
   <Button variant="outline" onClick={onClose}>Close example results</Button>
  </div>
  <p>These saved sample results are read-only. Your draft stays intact.</p>
  <details open>
   <summary>Requirement review</summary>
   <ul className="gym-example-items">{results.review_items.map(item=><li key={item.status+item.text}>
    <span className={`status ${item.status}`}>{item.status}</span>
    {item.quote?<q>{item.quote}</q>:<span>{item.text}</span>}
   </li>)}</ul>
  </details>
  <details>
   <summary>Draft brief and client questions</summary>
   <BriefPreview text={results.brief}/>
   <ol>{results.questions.map(question=><li key={question}>{question}</li>)}</ol>
  </details>
  <details>
   <summary>Ambiguity Explorer</summary>
   <blockquote>{results.ambiguity.quote}</blockquote>
   {results.ambiguity.alternatives.map(option=><article key={option.interpretation}>
    <h3>Possible interpretation</h3><p>{option.interpretation}</p><p>{option.scope_impact}</p>
   </article>)}
   <p><strong>Question for the client</strong></p><p>{results.ambiguity.question}</p>
  </details>
  <details>
   <summary>Scenario Stress Test</summary>
   {results.scenarios.map(scenario=><article key={scenario.question}>
    <h3>Hypothetical scenario</h3><p>{scenario.situation}</p><blockquote>{scenario.quote}</blockquote>
    <p><strong>Question for the client</strong></p><p>{scenario.question}</p>
   </article>)}
  </details>
  <details>
   <summary>Brief Reconciliation</summary>
   <p>Sample client reply</p><blockquote>{results.follow_up}</blockquote>
   <p><strong>Approved booking decisions</strong></p>
   <ul className="sample-booking-decisions">{results.reconciliation.booking.map(rule=><li key={rule}>{rule}</li>)}</ul>
   <dl className="follow-up-comparison">
    <div><dt>Before</dt><dd>{results.reconciliation.before}</dd></div>
    <div><dt>After</dt><dd>{results.reconciliation.after}</dd></div>
   </dl>
   <p><strong>Rejected proposal</strong></p><blockquote>{results.reconciliation.rejected}</blockquote>
   <BriefPreview text={results.reconciliation.brief}/>
  </details>
 </section>;
}
