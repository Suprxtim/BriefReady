"""Read-only repository/build scan. Never prints credential values or matches."""
import argparse
import os
from pathlib import Path
import re
import subprocess
from dotenv import dotenv_values

PATTERNS=[re.compile(r'AIza[0-9A-Za-z_-]{30,}'),
          re.compile(r'sk-(?:proj-)?[0-9A-Za-z_-]{40,}'),
          re.compile(r'-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----')]

def git(root,*args):
    return subprocess.check_output(['git',*args],cwd=root,stderr=subprocess.DEVNULL)

def secret_values(root):
    values={}
    for file in root.glob('.env*'):
        if file.is_file() and not file.name.endswith('.example'): values.update(dotenv_values(file))
    names={'GEMINI_API_KEY','UPSTASH_REDIS_REST_TOKEN','USAGE_CLIENT_SALT'}
    values.update({name:os.environ[name] for name in names if os.getenv(name)})
    return [value for name,value in values.items() if name in names and value and len(value)>=16]


def contains_secret(data,values):
    return bool(any(value in data for value in values) or any(p.search(data) for p in PATTERNS))


def scan_artifacts(root):
    failures=[]; values=secret_values(root)
    for directory in ['frontend/dist','public','backend/web']:
        for file in (root/directory).rglob('*'):
            if file.is_file() and contains_secret(file.read_bytes().decode('utf-8',errors='replace'),values):
                failures.append('Credential-shaped value in frontend build: '+file.name)
    return failures


def scan(root):
    failures=[]; values=secret_values(root)
    tracked=git(root,'ls-files','-z').decode().split('\0')
    for name in filter(None,tracked):
        path=Path(name)
        if path.name.startswith('.env') and path.name not in {'.env.example','.env.production.example','.env.vercel.example'}:
            failures.append('Tracked environment file: '+name)
        file=root/path
        if file.is_file() and contains_secret(file.read_bytes().decode('utf-8',errors='replace'),values):
            failures.append('Credential-shaped value in tracked file: '+name)
    history=git(root,'log','--all','--format=','-p').decode('utf-8',errors='replace')
    if contains_secret(history,values): failures.append('Credential-shaped value in Git history; inspect privately.')
    failures.extend(scan_artifacts(root))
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
