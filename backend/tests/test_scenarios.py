import pytest
from fastapi.testclient import TestClient

from backend.engine import uid
from backend.main import app


BOOKING = 'Visitors can request class bookings.'
PAYMENTS = 'Do not include online payments.'


def body():
    return {
        'source': f'{BOOKING} {PAYMENTS}',
        'extraction': {'items': [
            {'text': quote, 'quote': quote, 'slot': slot, 'status': 'Confirmed', 'reason': ''}
            for quote, slot in [(BOOKING, 'booking'), (PAYMENTS, 'payments')]
        ]},
    }


@pytest.mark.parametrize('anchor', [uid('booking', BOOKING), uid('payments', PAYMENTS), '000000000000'])
def test_stress_test_only_returns_scenarios_anchored_to_active_requirements(monkeypatch, anchor):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')

    async def generate(prompt, context, model):
        assert context['exclusions'] == [PAYMENTS]
        assert [row['quote'] for row in context['requirements']] == [BOOKING]
        return model(scenarios=[{
            'requirement_id': anchor,
            'situation': 'Two visitors ask for the last place.',
            'question': 'How should the studio choose which request gets the last place?',
        }])

    monkeypatch.setattr('backend.main.generate_structured', generate)
    response = TestClient(app).post('/api/stress-test', json=body())
    if anchor == uid('booking', BOOKING):
        assert response.status_code == 200
        assert set(response.json()) == {'scenarios'}
        assert response.json()['scenarios'][0]['requirement_id'] == anchor
    else:
        assert response.status_code == 503


def test_stress_test_skips_ai_when_all_requirements_are_omitted(monkeypatch):
    async def unexpected(*args):
        pytest.fail('No active requirement to stress test')

    monkeypatch.setattr('backend.main.generate_structured', unexpected)
    data = body()
    data['actions'] = [{'id': uid('booking', BOOKING), 'action': 'omit'}]
    response = TestClient(app).post('/api/stress-test', json=data)
    assert response.status_code == 200
    assert response.json() == {'scenarios': []}


def test_round_three_tools_have_separate_request_allowances(monkeypatch):
    monkeypatch.setenv('API_ANALYZE_PER_MINUTE', '1')
    client = TestClient(app)
    routes = ['/api/analyze', '/api/explore-ambiguity', '/api/stress-test']
    for route in routes:
        assert client.post(route, json={}).status_code == 422
    for route in routes:
        assert client.post(route, json={}).status_code == 429
