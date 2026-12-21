import subprocess
from scripts.check_secrets import scan

def test_secret_checker_detects_without_printing_values(tmp_path):
    subprocess.run(['git','init','--quiet'],cwd=tmp_path,check=True)
    # Build a synthetic credential-shaped fixture without committing a matching
    # literal in this repository. It has never been issued by a provider.
    fake='AI'+'za'+'x'*35
    (tmp_path/'leak.txt').write_text(fake)
    subprocess.run(['git','add','leak.txt'],cwd=tmp_path,check=True)
    subprocess.run(['git','-c','user.name=Test','-c','user.email=test@example.invalid','commit','--quiet','-m','fixture'],cwd=tmp_path,check=True)
    failures=scan(tmp_path)
    assert any('tracked file' in f for f in failures)
    assert any('Git history' in f for f in failures)
    assert all(fake not in f for f in failures)
