import {useId} from 'react';
import {Button} from '@/components/ui/button';
import {findSimilarClientQuestion,hasClientQuestion} from './clientQuestions';

export function ClientQuestionActions({question,existingQuestions,disabled,onAddQuestion,onViewQuestions}:{
 question:string;existingQuestions:string;disabled:boolean;onAddQuestion:(question:string)=>void;onViewQuestions?:()=>void;
}){
 const overlapId=useId();
 const added=hasClientQuestion(existingQuestions,question);
 const similar=added?undefined:findSimilarClientQuestion(existingQuestions,question);
 return <>
  {similar&&<aside className="similar-question" id={overlapId}>
   <strong>Similar question already in your draft</strong>
   <blockquote>{similar}</blockquote>
  </aside>}
  <div className="card-controls">
   <Button type="button" size="sm" variant="outline" disabled={disabled||added}
    aria-describedby={similar?overlapId:undefined} onClick={()=>onAddQuestion(question)}>
    {added?'Question added':similar?'Add anyway':'Add to client questions'}
   </Button>
   {(added||similar)&&onViewQuestions&&<Button type="button" size="sm" variant="ghost" onClick={onViewQuestions}>View client questions</Button>}
  </div>
 </>;
}
