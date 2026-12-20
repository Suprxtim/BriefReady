"""Recompose a review with explicit human actions, without making model calls."""
from typing import Literal
from pydantic import BaseModel, Field
from .engine import Extraction, EXCLUSION, assemble_brief, questions_for, validate

class ReviewAction(BaseModel):
    id: str = Field(pattern=r'^[a-f0-9]{12}$')
    action: Literal['uncertain','confirm','omit','not_applicable']

def compose(source: str, extraction: Extraction, actions: list[ReviewAction], provider: str) -> dict:
    result=validate(source,extraction,provider)
    indexed={i['id']:i for i in result['items']}
    if len({a.id for a in actions}) != len(actions): raise ValueError('Each item can have only one review action.')
    for action in actions:
        if action.id not in indexed: raise ValueError('A review action refers to an item outside this request.')
        item=indexed[action.id]
        item['original_status']=item['status']
        item['review_action']=action.action
        if action.action=='not_applicable':
            if item['status']!='Missing': raise ValueError('Only missing decisions can be marked not applicable.')
            item['included']=False
        elif action.action=='omit': item['included']=False
        elif action.action=='uncertain':
            if not item['quote']: raise ValueError('An absent decision has no wording to reclassify.')
            item['status']='Unclear'
            item['question']=item.get('question') or 'What exactly should this requirement mean?'
        elif action.action=='confirm':
            if not item['quote']: raise ValueError('Missing decisions cannot be confirmed without new source evidence.')
            item['status']='Confirmed'
            item['kind']='exclusion' if EXCLUSION.search(item['quote']) else item['kind']
            item['human_confirmed']=True
    active=[i for i in result['items'] if i.get('included',True)]
    result['brief']=assemble_brief(active)
    result['all_questions']=questions_for(active)
    result['questions']=result['all_questions'][:7]
    return result
