#!/usr/bin/env python3
"""Lager priser.js (window.PRISER) fra import/prisliste.json.

Hver vare (SKU) kobles til butikkproduktet via adSystem-feeden: HUB-ID = SKU-id i feeden -> item_group_id -> wp-id
(import/wp-til-feed.json). Varer som ikke finnes i butikken listes i import/priser-uten-produkt.json.
"""
import json, os, re, collections

IMP = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(IMP)
KONFIG = {'Komplett (ramme + trykk)': 'komplett', 'Kun ramme': 'ramme', 'Kun trykk': 'trykk'}
REKKEF = {'komplett': 0, 'ramme': 1, 'trykk': 2}

def main():
    pl = json.load(open(os.path.join(IMP, 'prisliste.json'), encoding='utf-8'))
    feed = open(os.path.join(IMP, 'adsystem-feed.xml'), encoding='utf-8').read()
    sku_gruppe = {}
    for m in re.finditer(r'<o\b([^>]*)>', feed):
        a = m.group(1); i = re.search(r'\bid="(\d+)"', a); g = re.search(r'item_group_id="(\d+)"', a)
        if i and g: sku_gruppe[i.group(1)] = g.group(1)
    wp_feed = json.load(open(os.path.join(IMP, 'wp-til-feed.json'), encoding='utf-8'))
    gruppe_wp = collections.defaultdict(list)
    for wp, g in wp_feed.items(): gruppe_wp[str(g)].append(str(wp))
    b = open(os.path.join(ROOT, 'butikk.html'), encoding='utf-8').read()
    navn = {str(p[0]): p[1] for p in json.loads(re.search(r'const PRODS\s*=\s*(\[.*?\]);', b, re.S).group(1))}

    oppsett = json.load(open(os.path.join(IMP, 'priser-oppsett.json'), encoding='utf-8'))
    til_salg = set(oppsett.get('kategorier_til_salg') or [])
    priser, uten = collections.defaultdict(list), []
    for v in pl['varer']:
        if til_salg and v['Kategori'] not in til_salg:
            continue
        g = sku_gruppe.get(str(v['HUB-ID']))
        wps = [w for w in gruppe_wp.get(g, []) if w in navn] if g else []
        if len(wps) > 1:
            # samme familie ligger som to butikkprodukter (med/uten LED): fordel etter lys
            led = [w for w in wps if 'LED' in navn[w]]; ikke = [w for w in wps if 'LED' not in navn[w]]
            if led and ikke and v.get('Lys'):
                wps = led if v['Lys'] == 'Med LED' else ikke
        if not wps:
            uten.append({'sku': v['Artikkelnr (SKU)'], 'navn': v['Produktnavn'], 'grunn': 'finnes ikke i feeden' if not g else 'produktet ligger ikke i butikken'})
            continue
        fam = (v['Produktfamilie'] or '').split(' / ')
        etikett = v['Produktnavn']
        # etiketten er det som står fra og med målet: «80×100×48 cm – kun trykk – uten LED»
        m = re.search(r'(?:\b(?:XL|S|M|L) \()|(?:Ø?\d+(?:[.,]\d+)?×\d)', etikett)
        if m:
            etikett = etikett[m.start():]
        else:
            for f in sorted(fam + [navn[wps[0]]], key=len, reverse=True):
                if f and etikett.startswith(f):
                    etikett = etikett[len(f):].strip(' –-'); break
        k = KONFIG.get(v['Konfigurasjon'], 'komplett')
        if k == 'komplett' and 'komplett' not in etikett.lower():
            etikett = (etikett + ' – komplett').strip(' –')
        for wp in wps:
            priser[wp].append({'s': v['Artikkelnr (SKU)'], 'n': etikett[:1].upper() + etikett[1:], 'k': k, 'p': round(float(v['Salgspris eks. mva']))})
    for wp in priser:
        priser[wp].sort(key=lambda x: (REKKEF[x['k']], x['p']))
    ut = {'mva': pl['meta'].get('mva', 0.25), 'oppdatert': pl['meta'].get('liste_laget', ''), 'v': dict(sorted(priser.items()))}
    open(os.path.join(ROOT, 'priser.js'), 'w', encoding='utf-8').write(
        '/* Generert av import/generer-priser.py – ikke rediger for hånd. Salgspriser eks. mva i NOK. */\n'
        'window.PRISER = ' + json.dumps(ut, ensure_ascii=False, separators=(',', ':')) + ';\n')
    json.dump(uten, open(os.path.join(IMP, 'priser-uten-produkt.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'priser.js: {sum(len(x) for x in priser.values())} varer på {len(priser)} produkter; uten produkt i butikken: {len(uten)}')

if __name__ == '__main__':
    main()
