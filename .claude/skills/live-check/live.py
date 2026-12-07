#!/usr/bin/env python3
"""Compare the live site with site/: VERSION and every SHELL file (status 200 + identical bytes)."""
import os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://maroccobeer.netlify.app/'
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'site'))

def fetch(path):
    req = urllib.request.Request(BASE + path, headers={'User-Agent': 'site-check', 'Cache-Control': 'no-cache'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b''
    except Exception as e:
        return str(e), b''

def parse(sw):
    v = re.search(r"const VERSION = '([^']+)'", sw).group(1)
    block = re.search(r'const SHELL = \[(.*?)\];', sw, re.S).group(1)
    return v, re.findall(r"['\"]([^'\"]+)['\"]", block)

local_sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf-8').read()
local_v, _ = parse(local_sw)
st, body = fetch('sw.js')
if st != 200:
    print(f'Could not fetch live sw.js: {st}'); sys.exit(2)
live_v, shell = parse(body.decode('utf-8'))
print(f'Repo VERSION: {local_v}\nLive VERSION: {live_v}')
if live_v != local_v:
    print('-> versions differ: the repo version is not live yet (or live is newer).')

def check(p):
    path = '' if p == './' else p
    st, data = fetch(path)
    local = os.path.join(ROOT, 'index.html' if p == './' else p)
    if st != 200:
        return f'{p}: HTTP {st}'
    if not os.path.isfile(local):
        return f'{p}: live only (not in repo)'
    if open(local, 'rb').read() != data:
        return f'{p}: differs from repo'
    return None

with ThreadPoolExecutor(8) as ex:
    issues = [r for r in ex.map(check, shell) if r]
print(f'Live SHELL files: {len(shell)}')
if issues:
    print(f'{len(issues)} issue(s):'); [print(' - ' + i) for i in issues]
    if live_v != local_v:
        print('(differences are expected while the live version is older than the repo)')
    sys.exit(1)
print('OK: all live SHELL files return 200 and match the repo')
