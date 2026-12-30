#!/usr/bin/env python3
"""A T2 táblája: 25 királysági és 13 külső terület rácsa, folyóval mint fallal.
Be: motor/k1241/tabla.json (kutatas/tatar_terkep.md alapján), adatok/hatarok_1241.geojson, Natural Earth folyók és szárazföld
Ki: adatok/racs_1241.json (futamhossz-kódolt; 0 = nincs terület, különben azonosító + 1) és egy ellenőrző kép
A belső határok JÁTÉKRAJZOK: minden pont ahhoz a székhelyhez tartozik, amelyhez a Dunán és a Tiszán át nem kelve a legközelebb van."""
import json, heapq, sys, numpy as np, cv2
L0, L1, B0, B1, F = 9, 34, 41, 53, 60
W, H, K = (L1 - L0) * F, (B1 - B0) * F, np.cos(np.radians(47))
T = json.load(open('motor/k1241/tabla.json'))['tartomanyok']
px = lambda l, b: (int(round((l - L0) * F)), int(round((B1 - b) * F)))
def polik(g): return g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
def fest(m, g, v=1):
    for P in polik(g):
        for k, r in enumerate(P): cv2.fillPoly(m, [np.array([px(*c[:2]) for c in r], np.int32)], 0 if k else v)
orsz = {}
for f in json.load(open('adatok/hatarok_1241.geojson'))['features']:
    m = orsz.setdefault(f['properties']['Name'], np.zeros((H, W), np.uint8)); fest(m, f['geometry'])
fold = np.zeros((H, W), np.uint8)
for f in json.load(open('adatok/terkep/ne_10m_land.geojson'))['features']: fest(fold, f['geometry'])
fal = np.zeros((H, W), np.uint8)
for f in json.load(open('adatok/terkep/ne_10m_rivers_lake_centerlines.geojson'))['features']:
    if not f['geometry']: continue
    n, g = f['properties'].get('name_en') or f['properties'].get('name') or '', f['geometry']; ll = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
    if not n and abs(ll[0][0][0] - 24.2556) < .01 and abs(ll[0][0][1] - 48.3217) < .01: n = 'Tisza'  # a Felső-Tisza névtelen a Natural Earth-ben
    if n in ('Danube', 'Tisza', 'Tisa'):
        for l in ll: cv2.polylines(fal, [np.array([px(*c[:2]) for c in l], np.int32)], False, 1, 2)
# A Cliopatria 1241-es mongol területe benyúlik Verecke és Újvár közé: ez a hadjárat útja, nem országhatár. A Szerémség hiányzik belőle.
# Mindkettőt az 1217-es királysági vonallal pótoljuk (a Szerémséget csak a Száváig, 44,85 foktól északra).
regi = np.zeros((H, W), np.uint8)
for f in json.load(open('adatok/hatarok_1217.geojson'))['features']:
    if f['properties']['Name'] == 'Kingdom of Hungary': fest(regi, f['geometry'])
eszak = np.arange(H)[:, None] < (B1 - 44.85) * F; kelet = np.arange(W)[None, :] > (18.6 - L0) * F
magyar = ((orsz['Kingdom of Hungary'] > 0) | ((regi > 0) & eszak & kelet)) & (fold > 0)
def terjeszt(m, magok):
    D = np.full((H, W), np.inf); I = np.full((H, W), -1); h = []
    for t in magok:
        x, y = px(*t.get('mag', [t['lon'], t['lat']]))
        assert m[y, x] and not fal[y, x], (t['nev'], bool(m[y, x]), bool(fal[y, x]))
        D[y, x] = 0; I[y, x] = t['id']; h.append((0., y, x))
    heapq.heapify(h)
    while h:
        d, y, x = heapq.heappop(h)
        if d > D[y, x]: continue
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, c = y + dy, x + dx
            if 0 <= a < H and 0 <= c < W and m[a, c] and not fal[a, c]:
                e = d + np.hypot(dy, dx * K)
                if e < D[a, c]: D[a, c] = e; I[a, c] = I[y, x]; heapq.heappush(h, (e, a, c))
    for _ in range(8):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            r = np.roll(I, (dy, dx), (0, 1)); q = (I < 0) & m & (r >= 0); I[q] = r[q]
    return I, D
bel = terjeszt(magyar, [t for t in T if t['bel']])[0]
ki = np.zeros((H, W), np.uint8); ki[bel >= 0] = bel[bel >= 0] + 1
foglalt = magyar.copy(); kul = [t for t in T if not t['bel']]
for t in kul:
    if 'orszag' in t:
        m = np.zeros((H, W), bool)
        for n in t['orszag']: m |= orsz[n] > 0
        m &= (fold > 0) & ~foglalt
        if 'sugar' in t:
            yy, xx = np.mgrid[0:H, 0:W]; x, y = px(t['lon'], t['lat']); m &= np.hypot((xx - x) * K, yy - y) < t['sugar'] * F
        ki[m] = t['id'] + 1; foglalt |= m
sz = [t for t in kul if 'orszag' not in t]; m = (fold > 0) & ~foglalt; I, D = terjeszt(m, sz)
for t in sz: q = (I == t['id']) & (D < t['sugar'] * F); ki[q] = t['id'] + 1
# A Cliopatria itt is a hadjárat útját rajzolja területnek, ezért lyukas a lengyel föld. Mazóvia (Łęczycával, Kujáviával) kézi, elnagyolt vonal: JÁTÉKRAJZ; a maradék lyuk a legközelebbi hercegségé.
N0 = {t['nev']: t['id'] + 1 for t in T}; pl = [N0[n] for n in ('Szilézia', 'Kis-Lengyelország', 'Mazóvia')]; mz = np.zeros((H, W), np.uint8)
cv2.fillPoly(mz, [np.array([px(*c) for c in ((18.3, 53), (18.1, 52.3), (18.55, 51.8), (19.2, 51.5), (19.8, 51.42), (20.35, 51.55), (20.8, 51.8), (21.4, 51.72), (21.9, 51.9), (22.6, 52.0), (23.0, 52.35), (23.1, 53))], np.int32)], 1)
ki[(ki == pl[2]) & (mz == 0)] = pl[1]; ki[(mz > 0) & (fold > 0) & ((ki == 0) | np.isin(ki, pl))] = pl[2]
lyuk = np.zeros((H, W), bool); (x0, y0), (x1, y1) = px(15.6, 52.6), px(23.4, 49.3); lyuk[y0:y1, x0:x1] = True; lyuk &= (ki == 0) & (fold > 0)
_, lb = cv2.distanceTransformWithLabels((~np.isin(ki, pl)).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); hv = np.zeros(lb.max() + 1, np.uint8); jp = np.isin(ki, pl); hv[lb[jp]] = ki[jp]; ki[lyuk] = hv[lb[lyuk]]
ny = np.arange(W)[None, :] < (18 - L0) * F; ki[(ki == pl[1]) & ny] = pl[0]  # Nagy-Lengyelország Henriké volt
s = ki.ravel(); v = np.flatnonzero(np.diff(s)) + 1; k0 = np.concatenate([[0], v]); hossz = np.diff(np.concatenate([k0, [s.size]]))
json.dump(dict(w=W, h=H, l0=L0, l1=L1, b0=B0, b1=B1, futam=np.stack([s[k0], hossz], 1).ravel().tolist()), open('adatok/racs_1241.json', 'w'), separators=(',', ':'))
print({t['nev']: int((ki == t['id'] + 1).sum()) for t in T})
er = {}
for A, B in ((ki[:, :-1], ki[:, 1:]), (ki[:-1], ki[1:])):
    q = (A != B) & (A > 0) & (B > 0)
    for a, b in zip(A[q].tolist(), B[q].tolist()): er[tuple(sorted((a - 1, b - 1)))] = er.get(tuple(sorted((a - 1, b - 1))), 0) + 1
N = {t['nev']: t['id'] for t in T}; tabla = {tuple(sorted((N[a], N[b]))) for a, b, _ in json.load(open('motor/k1241/tabla.json'))['hatarok']}
nev = [t['nev'] for t in T]
print('a táblán szomszéd, a rácson nem ér össze:', [(nev[a], nev[b]) for a, b in tabla if er.get((a, b), 0) < 4])
print('a rácson összeér, a táblán nem szomszéd:', [(nev[a], nev[b], n) for (a, b), n in er.items() if n >= 14 and (a, b) not in tabla])
if len(sys.argv) > 1:
    tab = np.array([[40, 44, 48]] + [[80 + (i * 67) % 150, 80 + (i * 41) % 150, 80 + (i * 97) % 150] for i in range(len(T))], np.uint8); kep = tab[ki]; kep[fal > 0] = (230, 140, 30)
    kep = cv2.resize(kep, (int(W * K), H))
    for t in T: x, y = px(t['lon'], t['lat']); cv2.circle(kep, (int(x * K), y), 3, (255, 255, 255), -1); cv2.putText(kep, str(t['id']), (int(x * K) + 4, y), 0, .5, (255, 255, 255), 1)
    cv2.imwrite(sys.argv[1], kep)
