"""Read-only repository/build scan. Never prints credential values or matches."""
import argparse
from pathlib import Path
import re
import subprocess
from dotenv import dotenv_values

PATTERNS=[re.compile(r'AIza[0-9A-Za-z_-]{30,}'),
          re.compile(r'sk-(?:proj-)?[0-9A-Za-z_-]{40,}'),
          re.compile(r'-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----')]

def git(root,*args):
    return subprocess.check_output(['git',*args],cwd=root,stderr=subprocess.DEVNULL)

def scan(root):
    failures=[]
    tracked=git(root,'ls-files','-z').decode().split('\0')
    key=dotenv_values(root/'.env').get('GEMINI_API_KEY') or ''
    def contains_secret(data):
        return bool((len(key)>=16 and key in data) or any(p.search(data) for p in PATTERNS))
    for name in filter(None,tracked):
        path=Path(name)
        if path.name.startswith('.env') and path.name not in {'.env.example','.env.production.example'}:
            failures.append('Tracked environment file: '+name)
        file=root/path
        if file.is_file() and contains_secret(file.read_bytes().decode('utf-8',errors='replace')):
            failures.append('Credential-shaped value in tracked file: '+name)
    history=git(root,'log','--all','--format=','-p').decode('utf-8',errors='replace')
    if contains_secret(history): failures.append('Credential-shaped value in Git history; inspect privately.')
    for file in (root/'frontend/dist').rglob('*'):
        if file.is_file() and contains_secret(file.read_bytes().decode('utf-8',errors='replace')):
            failures.append('Credential-shaped value in frontend build: '+file.name)
    if (root/'.env').exists():
        ignored=subprocess.run(['git','check-ignore','--quiet','.env'],cwd=root).returncode==0
        if not ignored: failures.append('Local .env is not ignored.')
    return failures

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
    args=parser.parse_args()
    failures=scan(args.root)
    for failure in failures: print('FAIL:',failure)
    if failures: raise SystemExit(1)
    print('PASS: tracked files, Git history and frontend build contain no detected credentials; local .env remains ignored.')
