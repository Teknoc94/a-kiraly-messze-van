"""Pecsétek, érmék és uralkodóképek a kutatas/cimerek_1241.json alapján, a Wikimedia Commonsról. Csak letölt; a licencadatot a képtár licencek.json fájljába írja.
Használat: python scripts/cimerek_letoltese.py"""
import json, os, re, sys, time, urllib.request
B = 'tatarjaras-csomag/adatok/kepek/'
KELL = {'61_bela_pecset': ('magyar', 'IV. Béla király (1235-1270) első'), '62_frigyes_pecset': ('ausztria', 'File:Frederick II, Duke of Austria.jpg'), '63_vencel_sas': ('cseh', 'PecetprinceVaclavaI'), '64_henrik_pecset': ('szilezia', 'Pobożny seal'),
 '65_boleszlav_pecset': ('krakko', 'Boleslav Stydlin'), '66_danyiil': ('halics', 'Галицкий'), '67_tiepolo_bulla': ('velence', 'Bolla Jacopo'), '68_vladiszlav_pecset': ('szerbia', 'Seal of Stefan'), '69_vladiszlav_fresko': ('szerbia', 'Fresco of Stefan'),
 '70_aszen_erme': ('bulgaria', 'Coin of Ivan'), '71_ninoszlav_pecset': ('bosznia', 'Seal of Ban'), '72_augustalis': ('csaszar', 'Gold augustalis'), '74_gergely_bulla': ('papa', '548302'), '75_gergely_mozaik': ('papa', 'Ritratto di gregorio'), '76_batu_bnf': ('tatar', 'Batu Khan on the Throne')}
A = json.load(open('kutatas/cimerek_1241.json')); L = json.load(open(B + 'licencek.json')); van = {x['id'] for x in L}
for id, (o, resz) in KELL.items():
    x = next(x for x in A if x['orszag'] == o and x['fajl'] and resz in x['fajl']); url = x['url'].split('?')[0]; w0 = int((x['meret'] or '0x0').split('x')[0]); kit = '.png' if url.lower().endswith('png') else '.jpg'; f = B + id + kit
    # a Wikimedia a szabványos méretű előnézetet kéri az eredeti helyett
    n = next((m for m in (1280, 960, 500) if m < w0), None)
    if n: t = url.replace('/commons/', '/commons/thumb/'); url = f"{t}/{n}px-{t.rsplit('/', 1)[1]}"
    if not os.path.exists(f) and '--csak-adat' not in sys.argv:
        for p in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90) as r: b = r.read()
                assert b[:2] == b'\xff\xd8' or b[1:4] == b'PNG'; open(f, 'wb').write(b); break
            except Exception as e: v = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 0); print(id, 'újra:', str(e)[:40], 'várj', v, url[-60:]); time.sleep(max(30, v))
        time.sleep(5)
    if os.path.exists(f) and id not in van:
        w, h = (x['meret'] or '0x0').split('x'); L.append({'id': id, 'mit': x['mit'], 'mit_en': x['mit_en'], 'keszult': x['kor'], 'szerzo': re.sub(r'^Unknown author\s*|Unknown author\s*', '', x['szerzo'] or '').strip(' /'), 'forras': 'Wikimedia Commons', 'licenc': x['licenc'], 'lap': x['lap'], 'szel': int(w), 'mag': int(h)})
    json.dump(L, open(B + 'licencek.json', 'w'), ensure_ascii=False, indent=2)
    print(id, os.path.getsize(f) if os.path.exists(f) else 'HIÁNYZIK', x['licenc'], x['meret'], '|', x['itelet'], '|', x['jegyzet'][:150])
json.dump(L, open(B + 'licencek.json', 'w'), ensure_ascii=False, indent=2)
