import pytest
from fastapi.testclient import TestClient
from backend.ambiguity import AmbiguityResult
from backend.engine import uid
from backend.main import app


def payload(status='Unclear'):
    quote = 'Add booking'
    return {
        'source': 'Build a gym website. Add booking. No online payments.',
        'item_id': uid('booking', quote),
        'extraction': {'items': [
            {'text': quote, 'quote': quote, 'slot': 'booking', 'status': status, 'reason': 'Booking behaviour is unspecified'},
        ]},
    }


@pytest.mark.parametrize('case', ['confirmed', 'omitted', 'unknown'])
def test_explorer_rejects_ineligible_items_without_calling_ai(monkeypatch, case):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')

    async def unexpected(*args):
        pytest.fail('An ineligible item should never call the provider')

    monkeypatch.setattr('backend.main.generate_structured', unexpected)
    data = payload('Confirmed' if case == 'confirmed' else 'Unclear')
    if case == 'omitted':
        data['actions'] = [{'id': data['item_id'], 'action': 'omit'}]
    elif case == 'unknown':
        data['item_id'] = '000000000000'
    assert TestClient(app).post('/api/explore-ambiguity', json=data).status_code == 422


def test_explorer_returns_only_suggestions_and_uses_explorer_rate_limit(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')
    seen = []

    async def generate(prompt, context, model):
        assert model is AmbiguityResult
        assert context['selected_quote'] == 'Add booking'
        assert 'No online payments' in context['project_request']
        return model(alternatives=[], question='How should booking work?')

    monkeypatch.setattr('backend.main.generate_structured', generate)
    monkeypatch.setattr('backend.main.enforce_request', lambda address, route: seen.append(route))
    response = TestClient(app).post('/api/explore-ambiguity', json=payload())
    assert response.status_code == 200
    assert response.json() == {'alternatives': [], 'question': 'How should booking work?'}
    assert seen == ['explore-ambiguity']


def test_bare_placeholder_asks_for_clarification_without_inventing_options(monkeypatch):
    async def unexpected(*args):
        pytest.fail('A bare placeholder should never call the provider')

    monkeypatch.setattr('backend.main.generate_structured', unexpected)
    data = payload()
    data['source'] = 'Build a gym website. TBD.'
    data['item_id'] = uid('booking', 'TBD.')
    data['extraction']['items'][0].update(quote='TBD.', text='TBD.')
    response = TestClient(app).post('/api/explore-ambiguity', json=data)
    assert response.status_code == 200
    assert response.json() == {'alternatives': [], 'question': 'What requirement should replace this placeholder?'}
