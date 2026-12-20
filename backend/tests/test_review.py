import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.engine import Extraction, validate
from backend.review import compose, ReviewAction

SOURCE='Include a contact form. Maybe add booking.'
EXTRACTION=Extraction.model_validate({'items':[
    {'text':'contact form','quote':'Include a contact form.','status':'Confirmed','slot':'features','reason':'Explicit.'},
    {'text':'booking','quote':'Maybe add booking.','status':'Unclear','slot':'booking','reason':'Optional.'},
]})

def test_omitting_scope_updates_brief_and_undo_restores_it():
    baseline=validate(SOURCE,EXTRACTION,'Test')
    item=next(i for i in baseline['items'] if i['status']=='Confirmed')
    changed=compose(SOURCE,EXTRACTION,[ReviewAction(id=item['id'],action='omit')],'Test')
    assert 'Include a contact form.' not in changed['brief']
    assert next(i for i in changed['items'] if i['id']==item['id'])['included'] is False
    assert compose(SOURCE,EXTRACTION,[],'Test')['brief']==baseline['brief']

def test_not_applicable_is_not_confirmation_and_removes_its_question():
    baseline=validate(SOURCE,EXTRACTION,'Test')
    item=next(i for i in baseline['items'] if i['text']=='Budget')
    changed=compose(SOURCE,EXTRACTION,[ReviewAction(id=item['id'],action='not_applicable')],'Test')
    dismissed=next(i for i in changed['items'] if i['id']==item['id'])
    assert dismissed['status']=='Missing' and dismissed['included'] is False
    assert not any(q['slot']=='budget' for q in changed['all_questions'])

def test_missing_cannot_be_promoted_to_fact():
    item=next(i for i in validate(SOURCE,EXTRACTION,'Test')['items'] if i['status']=='Missing')
    with pytest.raises(ValueError,match='cannot be confirmed'):
        compose(SOURCE,EXTRACTION,[ReviewAction(id=item['id'],action='confirm')],'Test')

def test_human_confirmation_keeps_original_quote_label_and_attribution():
    item=next(i for i in validate(SOURCE,EXTRACTION,'Test')['items'] if i['status']=='Unclear')
    changed=compose(SOURCE,EXTRACTION,[ReviewAction(id=item['id'],action='confirm')],'Test')
    reviewed=next(i for i in changed['items'] if i['id']==item['id'])
    assert reviewed['original_status']=='Unclear' and reviewed['human_confirmed']
    assert reviewed['quote']==item['quote'] and reviewed['start']==item['start']
    assert 'Human-confirmed' in changed['brief']

def test_downgrading_confirmed_removes_it_from_confirmed_brief():
    item=next(i for i in validate(SOURCE,EXTRACTION,'Test')['items'] if i['status']=='Confirmed')
    changed=compose(SOURCE,EXTRACTION,[ReviewAction(id=item['id'],action='uncertain')],'Test')
    assert next(i for i in changed['items'] if i['id']==item['id'])['status']=='Unclear'
    assert '- Include a contact form.' not in changed['brief']
    assert any(q['slot']=='features' for q in changed['all_questions'])

def test_unknown_or_duplicate_actions_rejected():
    with pytest.raises(ValueError): compose(SOURCE,EXTRACTION,[ReviewAction(id='000000000000',action='omit')],'Test')
    item=validate(SOURCE,EXTRACTION,'Test')['items'][0]
    action=ReviewAction(id=item['id'],action='omit')
    with pytest.raises(ValueError): compose(SOURCE,EXTRACTION,[action,action],'Test')

def test_compose_api_never_calls_model_and_revalidates_quotes(monkeypatch):
    async def forbidden(*args): raise AssertionError('Compose must not call Gemini')
    monkeypatch.setattr('backend.main.gemini',forbidden)
    response=TestClient(app).post('/api/compose',json={'source':SOURCE,'extraction':EXTRACTION.model_dump(),'actions':[]})
    assert response.status_code==200
    data=EXTRACTION.model_dump();data['items'][0]['quote']='Invented dashboard'
    response=TestClient(app).post('/api/compose',json={'source':SOURCE,'extraction':data,'actions':[]})
    assert len(response.json()['rejected'])==1
    assert 'Invented dashboard' not in response.json()['brief']

def test_uncertain_exclusion_remains_visible_as_unresolved():
    source='No online payments.'
    extraction=Extraction.model_validate({'items':[{'text':source,'quote':source,'status':'Confirmed','slot':'payments','reason':'Explicit exclusion.'}]})
    item=validate(source,extraction,'Test')['items'][0]
    result=compose(source,extraction,[ReviewAction(id=item['id'],action='uncertain')],'Test')
    assert 'Clarify “No online payments.”' in result['brief']
