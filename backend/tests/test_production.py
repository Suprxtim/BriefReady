import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.production import validate_production

@pytest.fixture
def production(monkeypatch,tmp_path):
    monkeypatch.setenv('APP_ENV','production')
    monkeypatch.setenv('GEMINI_API_KEY','fake-key-for-config-test')
    monkeypatch.setenv('ALLOW_LOCAL_MODE','false')
    monkeypatch.setenv('APP_ALLOWED_HOSTS','localhost,127.0.0.1')
    monkeypatch.setenv('AI_INPUT_USD_PER_MILLION','1')
    monkeypatch.setenv('AI_OUTPUT_USD_PER_MILLION','5')
    return monkeypatch

def test_production_profile_and_readiness(production):
    validate_production()
    with TestClient(app) as client: assert client.get('/api/ready').status_code==200

@pytest.mark.parametrize('name',['GEMINI_API_KEY','USAGE_DB_PATH','APP_ALLOWED_HOSTS','AI_INPUT_USD_PER_MILLION','AI_OUTPUT_USD_PER_MILLION'])
def test_required_settings_cannot_be_omitted(production,name):
    production.delenv(name)
    with pytest.raises(RuntimeError,match='Missing production configuration'): validate_production()

@pytest.mark.parametrize('name,value',[
    ('ALLOW_LOCAL_MODE','true'),('USAGE_DB_PATH','relative/usage.db'),
    ('APP_ALLOWED_HOSTS','*'),('AI_MAX_OUTPUT_TOKENS','100000')])
def test_unsafe_production_settings_fail_startup(production,name,value):
    production.setenv(name,value)
    with pytest.raises(RuntimeError): validate_production()
