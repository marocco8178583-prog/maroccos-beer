"""Builds the QR codes in site/assets/qr/ (one per bottle label).

Each code opens the beer's recipe page; a beer without a recipe opens #/beers.
Run again after adding a beer or a recipe:  pip install segno && python ops/tools/make_qr.py
"""
import json, pathlib, re
import segno

ROOT = pathlib.Path(__file__).resolve().parents[2] / 'site'
SITE = 'https://maroccobeer.netlify.app/'
labels = re.findall(r"\{ id: '([a-z-]+)'", (ROOT / 'js/features/carousel.js').read_text(encoding='utf-8'))
recipes = {r['id'] for r in json.loads((ROOT / 'data/recipes.json').read_text(encoding='utf-8'))}
recipes |= {r['id'] for r in json.loads((ROOT / 'data/photo_findings.json').read_text(encoding='utf-8')).get('draftRecipes', [])}
out = ROOT / 'assets/qr'; out.mkdir(parents=True, exist_ok=True)
for lid in labels:
    url = f'{SITE}#/recipe/{lid}' if lid in recipes else f'{SITE}#/beers'
    segno.make(url, error='q', micro=False).save(str(out / f'{lid}.svg'), scale=1, border=4, dark='#111111', light='#ffffff', svgclass=None, lineclass=None, xmldecl=False, svgns=True, omitsize=True)
    print(f'{lid}.svg -> {url}')
