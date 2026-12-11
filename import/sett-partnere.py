#!/usr/bin/env python3
"""
Setter riktig produktpartner-logo i bunnlinjen (<span class="as-credit">) på hver side,
styrt av import/partnere.json. adSystem-logoen skal ikke stå på Stand-ON-sider og omvendt;
generelle sider er nøytrale. Kjør etter at nye sider er lagt til.
"""
import json, os, re, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = json.load(open(os.path.join(ROOT, 'import', 'partnere.json'), encoding='utf-8'))
PAT = re.compile(r'<span class="as-credit">.*?</span>(?=\s*(?:<div class="socials"|</div>|<a |$))', re.S)

def regel(rel):
    for r in K['sider']:
        if rel == r['sti'] or (r['sti'].endswith('/') and rel.startswith(r['sti'])):
            return r
    return {'vis': []}

n = collections = 0
teller = {}
for f in sorted(glob.glob(os.path.join(ROOT, '**', '*.html'), recursive=True)):
    rel = os.path.relpath(f, ROOT).replace(os.sep, '/')
    if rel.startswith('import/'):
        continue
    s = open(f, encoding='utf-8').read()
    if 'class="as-credit"' not in s:
        continue
    r = regel(rel); opp = '../' * rel.count('/')
    deler = []
    if r.get('tittel') and r['vis']:
        deler.append('<span class="as-lbl">%s</span>' % r['tittel'])
    for p in r['vis']:
        x = K['partnere'][p]
        deler.append('<img src="%s%s" alt="%s" class="as-logo" style="height:%dpx">' % (opp, x['logo'], x['alt'], x['hoyde']))
    ny = '<span class="as-credit">%s</span>' % ''.join(deler)
    s2, k = PAT.subn(ny, s, count=1)
    if k and s2 != s:
        open(f, 'w', encoding='utf-8').write(s2); n += 1
    teller['+'.join(r['vis']) or 'nøytral'] = teller.get('+'.join(r['vis']) or 'nøytral', 0) + 1
print('sider oppdatert:', n, teller)
