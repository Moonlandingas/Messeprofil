#!/usr/bin/env python3
"""Leser Christians prisliste (xlsx) og skriver import/prisliste.json med KUN de offentlige kolonnene.

Bruk:  python3 import/prisliste-fra-xlsx.py <sti til xlsx>

Kolonner som begynner med «INTERNT» (innkjøpspris, intern kost, leverandørlenke) leses aldri,
og selve regnearket skal ikke legges i repoet. Bare rader merket «Ja» i «Klar for automatisk kjøp» tas med.
"""
import json, os, sys
import openpyxl

OFFENTLIG = ['Kategori', 'Produktfamilie', 'Artikkelnr (SKU)', 'HUB-ID', 'Produktnavn', 'Konfigurasjon',
             'Mål', 'Trykk', 'Lys', 'Salgspris eks. mva']
IMP = os.path.dirname(os.path.abspath(__file__))

def main():
    wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
    rader = list(wb['Produkter'].iter_rows(values_only=True))
    hode = list(rader[0])
    assert not any(k.startswith('INTERNT') for k in OFFENTLIG)
    ut = []
    for r in rader[1:]:
        d = dict(zip(hode, r))
        if not d.get('Kategori') or d.get('Klar for automatisk kjøp') != 'Ja':
            continue
        pris = d.get('Salgspris eks. mva')
        if not isinstance(pris, (int, float)) or pris <= 0:
            continue
        ut.append({k: d.get(k) for k in OFFENTLIG})
    les = {str(a): b for a, b in wb['Les meg'].iter_rows(values_only=True) if a}
    meta = {'kilde': os.path.basename(sys.argv[1]), 'liste_laget': str(les.get('Liste laget', ''))[:10],
            'mva': les.get('Mva-sats', 0.25), 'antall': len(ut)}
    json.dump({'meta': meta, 'varer': ut}, open(os.path.join(IMP, 'prisliste.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=0)
    print(f'skrevet import/prisliste.json: {len(ut)} varer')

if __name__ == '__main__':
    main()
