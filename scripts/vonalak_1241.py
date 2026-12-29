"""Az őrvonalak pontjai a térképre: Duna, Tisza (és a Sajó menti kerülő), valamint a hágók.
Be: Natural Earth folyók, adatok/racs_1241.json, motor/k1241/tabla.json   Ki: adatok/vonalak_1241.json — [hosszúság, szélesség, a támadó oldali tartomány]"""
import json, math
import numpy as np
R = json.load(open('adatok/racs_1241.json')); T = json.load(open('motor/k1241/tabla.json')); N = {t['nev']: t['id'] for t in T['tartomanyok']}
W, H, l0, l1, b0, b1 = (R[k] for k in ('w', 'h', 'l0', 'l1', 'b0', 'b1')); c = []
for i in range(0, len(R['futam']), 2): c += [R['futam'][i]] * R['futam'][i + 1]
C = np.array(c).reshape(H, W) - 1; JJ, II = np.mgrid[0:H, 0:W]; LON = l0 + (II + .5) / W * (l1 - l0); LAT = b1 - (JJ + .5) / H * (b1 - b0)
par = {(f, frozenset((N[a], N[b]))) for a, b, f in T['hatarok']}
nyugat = {'duna': {N[x] for x in ('Győr–Moson', 'Sopron', 'Vas', 'Zala', 'Veszprém', 'Fehérvár', 'Somogy', 'Baranya', 'Esztergom', 'Valkó–Szerém', 'Zágráb–Szlavónia')}, 'tisza': {N[x] for x in ('Borsod–Újvár', 'Pest', 'Kalocsa–Bács')}}
bel = {t['id'] for t in T['tartomanyok'] if t['bel']}; vonal = {'duna': [], 'tisza': []}
for f in json.load(open('adatok/terkep/ne_10m_rivers_lake_centerlines.geojson'))['features']:
    if not f['geometry']: continue
    p, g = f['properties'], f['geometry']; n = p.get('name_en') or p.get('name') or ''; ll = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
    if not n and abs(ll[0][0][0] - 24.2556) < .01 and abs(ll[0][0][1] - 48.3217) < .01: n = 'Tisza'
    if n in ('Danube', 'Tisza', 'Tisa'): vonal['duna' if n == 'Danube' else 'tisza'] += ll
def kozel(l, b):
    d = np.hypot((LON - l) * .68, LAT - b); return {int(x) for x in np.unique(C[d < .11]) if x in bel}
ki = {'duna': [], 'tisza': [], 'hago': []}
for f, ll in vonal.items():
    for l in ll:
        ut = 9.
        for a, b in zip(l, l[1:]):
            h = math.hypot((b[0] - a[0]) * .68, b[1] - a[1]); m = max(1, int(h / .01))
            for i in range(m):
                x, y = a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m; ut += h / m
                if ut < .075: continue
                kor = kozel(x, y); ny = kor & nyugat[f]; ke = [q for q in kor - nyugat[f] if any((f, frozenset((q, z))) in par for z in ny)]
                if ke: ki[f].append([round(x, 3), round(y, 3), ke[0]]); ut = 0
def hatarpont(a, b):
    r = [(LON[j, i], LAT[j, i]) for j in range(1, H - 1) for i in range(1, W - 1) if C[j, i] == a and b in (C[j-1, i], C[j+1, i], C[j, i-1], C[j, i+1])]; return sorted(r)
u = hatarpont(N['Ung–Borsova'], N['Borsod–Újvár']); ki['tisza'] += [[round(float(x), 3), round(float(y), 3), N['Ung–Borsova']] for x, y in u[::max(1, len(u) // 9)]]
for a, b, f in T['hatarok']:
    if f == 'hago' and (N[a] in bel) != (N[b] in bel):
        x, y = (N[a], N[b]) if N[a] in bel else (N[b], N[a]); r = hatarpont(x, y); q = r[len(r) // 2]; ki['hago'].append([round(float(q[0]), 3), round(float(q[1]), 3), x])
json.dump(ki, open('adatok/vonalak_1241.json', 'w')); print({k: (len(v), sorted({q[2] for q in v})) for k, v in ki.items()})
