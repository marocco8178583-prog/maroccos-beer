#!/usr/bin/env python3
"""Offline integrity check of site/: SHELL files exist, JS parses, imports resolve and are cached, JSON parses."""
import json, os, re, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'site')
ROOT = os.path.normpath(ROOT)
os.chdir(ROOT)
problems = []

sw = open('sw.js', encoding='utf-8').read()
version = re.search(r"const VERSION = '([^']+)'", sw).group(1)
shell_block = re.search(r'const SHELL = \[(.*?)\];', sw, re.S).group(1)
shell = [s for s in re.findall(r"['\"]([^'\"]+)['\"]", shell_block)]
shell_set = {s for s in shell if s != './'}

for s in sorted(shell_set):
    if not os.path.isfile(s):
        problems.append(f'SHELL file missing: {s}')
dups = {s for s in shell if shell.count(s) > 1}
for d in sorted(dups):
    problems.append(f'SHELL duplicate: {d}')

js_files = []
for dp, _, fs in os.walk('js'):
    js_files += [os.path.join(dp, f) for f in fs if f.endswith('.js')]
js_files.append('sw.js')

imp_re = re.compile(r"""(?:import\s[^'"]*?from\s*|import\s*\(\s*|import\s+|export\s[^'"]*?from\s*)['"](\.{1,2}/[^'"]+)['"]""")
for f in sorted(js_files):
    r = subprocess.run(['node', '--check', f], capture_output=True, text=True)
    if r.returncode:
        problems.append(f'node --check failed: {f}\n{r.stderr.strip()}')
    src = open(f, encoding='utf-8').read()
    for spec in imp_re.findall(src):
        target = os.path.normpath(os.path.join(os.path.dirname(f), spec))
        if not os.path.isfile(target):
            problems.append(f'broken import in {f}: {spec}')
        elif target not in shell_set:
            problems.append(f'imported but not in SHELL: {target} (from {f})')

for dp, _, fs in os.walk('data'):
    for fn in fs:
        if fn.endswith('.json'):
            p = os.path.join(dp, fn)
            try:
                json.load(open(p, encoding='utf-8'))
            except Exception as e:
                problems.append(f'invalid JSON: {p}: {e}')
try:
    json.load(open('manifest.webmanifest', encoding='utf-8'))
except Exception as e:
    problems.append(f'invalid manifest.webmanifest: {e}')

print(f'VERSION: {version}')
print(f'SHELL entries: {len(shell)}, JS files checked: {len(js_files)}')
if problems:
    print(f'\n{len(problems)} problem(s):')
    for p in problems:
        print(' - ' + p)
    sys.exit(1)
print('OK: no problems found')
