import pytest
from backend.limits import ledger

@pytest.fixture(autouse=True)
def isolated_usage_ledger(monkeypatch,tmp_path):
    monkeypatch.setenv('USAGE_DB_PATH',str(tmp_path/'usage.sqlite3'))
    monkeypatch.setenv('USAGE_BACKEND','sqlite')
    monkeypatch.delenv('VERCEL',raising=False)
    ledger.cache_clear()
    yield
    ledger.cache_clear()
