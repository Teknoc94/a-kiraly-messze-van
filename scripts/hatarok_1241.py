#!/usr/bin/env python3
"""Országhatárok 1241-re a Cliopatria adatból (Seshat Global History Databank, CC BY 4.0).
Használat: python scripts/hatarok_1241.py cliopatria.geojson  → adatok/hatarok_1241.geojson
Forrás: https://github.com/Seshat-Global-History-Databank/cliopatria (cliopatria.geojson.zip). Ugyanaz a módszer, mint az 1217-es szűrésnél."""
import json, sys
EV = 1241
def kerek(x): return [round(v, 4) for v in x] if isinstance(x[0], (int, float)) else [kerek(y) for y in x]
def bbox(c, b):
    if isinstance(c[0], (int, float)): b[0] = min(b[0], c[0]); b[1] = max(b[1], c[0]); b[2] = min(b[2], c[1]); b[3] = max(b[3], c[1])
    else:
        for y in c: bbox(y, b)
    return b
ki = []
for f in json.load(open(sys.argv[1]))['features']:
    p = f['properties']
    if not (p['FromYear'] <= EV <= p['ToYear']) or p.get('Type', 'POLITY') != 'POLITY' or not f['geometry']: continue
    b = bbox(f['geometry']['coordinates'], [999, -999, 999, -999])
    if b[1] < 5 or b[0] > 46 or b[3] < 36 or b[2] > 58: continue
    f['geometry']['coordinates'] = kerek(f['geometry']['coordinates'])
    ki.append({'type': 'Feature', 'properties': {k: p.get(k) for k in ('Name', 'FromYear', 'ToYear', 'Wikipedia')}, 'geometry': f['geometry']})
    print(p['Name'], p['FromYear'], p['ToYear'], [round(x, 1) for x in b])
json.dump({'type': 'FeatureCollection', 'name': 'hatarok_1241', 'forras': 'Cliopatria (Seshat Global History Databank), CC BY 4.0; szűrve 1241-re és Közép-Európára, koordináták 4 tizedesre kerekítve', 'features': ki}, open('adatok/hatarok_1241.geojson', 'w'), ensure_ascii=False)
