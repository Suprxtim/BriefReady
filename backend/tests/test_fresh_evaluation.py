"""Regression checks against recorded real extractions, with no network calls."""
import json
from pathlib import Path
import pytest
from backend.engine import Extraction, Proposal, validate
from backend.evaluate_labels import assess

ROOT=Path(__file__).resolve().parents[2]
ROWS=[row for name in ['fresh-evaluation-baseline.json','fresh-evaluation-live.json'] for row in json.loads((ROOT/'docs'/name).read_text(encoding='utf-8'))]

@pytest.mark.parametrize('row',ROWS,ids=lambda row:row['id'])
def test_fresh_recorded_expectations(row):
    result=validate(row['source'],Extraction.model_validate(row['extraction']),'Gemini')
    assert all(c['passed'] for c in assess(row,result)), [c['expect'] for c in assess(row,result) if not c['passed']]

def test_each_open_decision_has_a_short_independent_question():
    source='Build a website with booking and payments.'
    result=validate(source,Extraction(items=[]),'Test')
    all_questions=result['all_questions']
    assert len(all_questions)>len(result['questions'])
    assert any(q['text']=='What cancellation and rescheduling rules apply?' for q in all_questions)
    assert all(q['text'].count('?')==1 for q in all_questions)
    assert len({q['id'] for q in all_questions})==len(all_questions)

def test_optional_feature_stays_unclear_but_failure_response_is_confirmed():
    source='If the form fails to send, show a retry message. Include booking if approved.'
    quotes=[('If the form fails to send, show a retry message.','features'),('Include booking if approved.','booking')]
    extraction=Extraction(items=[Proposal(text=q,quote=q,slot=s,status='Confirmed',reason='Explicit.') for q,s in quotes])
    result=validate(source,extraction,'Test')
    assert result['items'][0]['status']=='Confirmed'
    assert result['items'][1]['status']=='Unclear'

def test_exclusions_do_not_enter_the_positive_deliverables_section():
    source='Do not change data flows, add screens, or build new features. New features are excluded.'
    extraction=Extraction(items=[Proposal(text=q,quote=q,slot='scope',status='Confirmed',reason='Exclusion.') for q in ['Do not change data flows, add screens, or build new features.','New features are excluded.']])
    result=validate(source,extraction,'Test')
    assert all(i['kind']=='exclusion' for i in result['items'] if i['status']=='Confirmed')
    assert '## Explicitly excluded' in result['brief']
    assert '## Pages and deliverables\n-' not in result['brief']

def test_adjacent_and_fragment_forms_one_readable_brief_bullet():
    source='Deliver two edited JPG photographs per mug and all original RAW files.'
    extraction=Extraction(items=[Proposal(text=q,quote=q,slot='scope',status='Confirmed',reason='Explicit.') for q in ['Deliver two edited JPG photographs per mug','and all original RAW files.']])
    result=validate(source,extraction,'Gemini')
    assert '- '+source in result['brief']
    assert '\n- and ' not in result['brief']
    assert len([i for i in result['items'] if i['status']=='Confirmed'])==2

def test_transliterated_hindi_exclusion_stays_out_of_positive_scope():
    source='Online ordering abhi nahi chahiye.'
    extraction=Extraction(items=[Proposal(text=source,quote=source,slot='features',status='Confirmed',reason='Explicit exclusion.')])
    result=validate(source,extraction,'Gemini')
    assert result['items'][0]['kind']=='exclusion'
    assert '## Explicitly excluded\n- '+source in result['brief']
    assert '## Feature behaviour' not in result['brief']
    short=Extraction(items=[Proposal(text='Online ordering',quote='Online ordering',slot='features',status='Confirmed',reason='Short quote.')])
    assert validate(source,short,'Gemini')['items'][0]['status']=='Unclear'

def test_static_scope_does_not_invent_a_feature_behaviour_question():
    source='Build a three-page portfolio website.'
    extraction=Extraction(items=[Proposal(text=source,quote=source,slot='scope',status='Confirmed',reason='Explicit.')])
    result=validate(source,extraction,'Gemini')
    assert not any(q['slot']=='features' for q in result['all_questions'])
