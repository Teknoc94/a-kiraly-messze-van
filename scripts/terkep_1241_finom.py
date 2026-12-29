"""A tábla finom alapja: domborzat ETOPO 2022, 15 ívmásodperc (NOAA, közkincs), partok, tavak, folyók Natural Earth (közkincs).
Futtatás: python scripts/terkep_1241_finom.py etopo15_mappa   (numpy, opencv-python-headless). A nyers kivágatokat a scripts/etopo15_letoltese.sh hozza le.
Ki: web/public/m/terkep/ t41_normal.webp (6000×2880), t41_szin.webp (4500×2160), t41_maszk.webp (6000×2880: R víz, G folyó, B erdő), t41_magas.bin (1100×528).
A színkeverés ugyanaz, mint a terkep_epites.py-ban. A domborzat nem kitalált; zaj csak a növényzet foltjaiban van."""
import json, os, re, sys
import numpy as np, cv2
BE, AD, KI = sys.argv[1] + '/', 'adatok/terkep/', 'web/public/m/terkep/'
L0, L1, B0, B1, F = 9, 34, 41, 53, 240
W, H = (L1 - L0) * F, (B1 - B0) * F; f4 = np.float32; K = F / (4864 / 57)
def dods(n, a, b):
    q = open(BE + n + '.dods', 'rb').read(); i = q.index(b'\nData:\n') + 7; m = int.from_bytes(q[i:i + 4], 'big'); assert m == a * b, (n, m, a * b)
    return np.frombuffer(q, '>f4', m, i + 8).reshape(a, b).astype(f4)[::-1]
T = np.vstack([np.hstack([dods('N60' + e, 1920, w) for e, w in (('E000', 1440), ('E015', 3600), ('E030', 960))]), np.hstack([dods('N45' + e, 960, w) for e, w in (('E000', 1440), ('E015', 3600), ('E030', 960))])]); assert T.shape == (H, W)
def ment(n, k, q): assert cv2.imwrite(KI + n, k, [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, k.shape, os.path.getsize(KI + n) // 1024, 'kB')
def edt(b): return cv2.distanceTransform(b.astype(np.uint8), cv2.DIST_L2, 5).astype(f4)
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def px(a): return np.round(np.stack([(a[:, 0] - L0) * F, (B1 - a[:, 1]) * F], 1) * 8).astype(np.int32)
kint = lambda a: a[:, 0].max() < L0 or a[:, 0].min() > L1 or a[:, 1].max() < B0 or a[:, 1].min() > B1
def kitolt(l):
    m = np.zeros((H, W), np.uint8)
    for x in l:
        g = x['geometry']
        for P in ([] if not g else [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            if kint(np.array(P[0])): continue
            t = np.zeros_like(m); cv2.fillPoly(t, [px(np.array(r)) for r in P], 255, cv2.LINE_AA, 3); m = np.maximum(m, t)
    return m
be = lambda n: json.load(open(AD + n))['features']
land = kitolt(be('ne_10m_land.geojson')); land = np.minimum(land, 255 - kitolt([x for x in be('ne_10m_lakes.geojson') if x['properties'].get('featurecla') in ('Lake', 'Alkaline Lake')]))
sz = land > 127; dl, dw = edt(sz), edt(~sz)
riv = np.zeros((H, W), np.uint8)
for x in be('ne_10m_rivers_lake_centerlines.geojson'):
    g, p = x['geometry'], x['properties']; r = p.get('scalerank', 9)
    if not g or r > 8 or re.search('anal', f"{p.get('featurecla')} {p.get('name')}"): continue  # csatorna 1241-ben nem volt
    for v in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        a = np.array(v)
        if not kint(a): cv2.polylines(riv, [px(a)], False, 255, 11 if r <= 3 else 7 if r <= 5 else 5 if r <= 7 else 3, cv2.LINE_AA, 3)
rv = riv.astype(f4) / 255 * sz
E = np.where(sz, np.maximum(T, 4) * np.clip(dl / (6 * K), .25, 1) + 14, np.minimum(-dw * 6 / K, np.minimum(T, 0) * .3)).astype(f4); E -= blur(rv, 3 * K) * np.clip(E, 0, 120) * .5
h = cv2.resize(E, (1100, 528), interpolation=cv2.INTER_AREA); np.clip(np.round(h + 3000), 0, 65535).astype('<u2').tofile(KI + 't41_magas.bin')
En = blur(np.maximum(E, 0), .7); gx = cv2.Sobel(En, cv2.CV_32F, 1, 0) / (620 / K); gy = cv2.Sobel(En, cv2.CV_32F, 0, 1) / (620 / K); n = np.sqrt(gx * gx + gy * gy + 1)
ment('t41_normal.webp', (np.stack([1 / n, gy / n, -gx / n], -1) * 127.5 + 127.5).astype(np.uint8), 93); del gx, gy, n, En
rng = np.random.default_rng(7)
def zaj(c, w, h): return cv2.resize(rng.random((max(2, int(c * h / w)) + 3, c + 3), dtype=f4), (w, h), interpolation=cv2.INTER_CUBIC)
def fbm(c, o, w, h):
    r = np.zeros((h, w), f4); a = 1.; t = 0.
    for k in range(o): r += f4(a) * zaj(min(c * 2 ** k, w), w, h); t += a; a *= .52
    return r / f4(t)
w, h = 4500, 2160; ki = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); E0, k = ki(np.maximum(T, 0)), K * .75
LAT = np.linspace(B1, B0, h, dtype=f4)[:, None] * np.ones((1, w), f4); LON = np.linspace(L0, L1, w, dtype=f4)[None] * np.ones((h, 1), f4); nb, nf = fbm(10, 7, w, h), fbm(640, 3, w, h)
c = lambda x: np.array([int(x[i:i + 2], 16) for i in (1, 3, 5)], f4)
mix = lambda a, b, t: a + (b - a) * np.asarray(t, f4)[..., None]
med = np.clip((44.5 - LAT) / 6, 0, 1); st = np.clip((LON - 29) / 6, 0, 1) * np.clip((50 - LAT) / 3, 0, 1) * np.clip((LAT - 43) / 2, 0, 1)
lejt = blur(np.hypot(cv2.Sobel(E0, cv2.CV_32F, 1, 0), cv2.Sobel(E0, cv2.CV_32F, 0, 1)) / 8 * k, 5 * k)
erdo = np.clip((fbm(40, 7, w, h) - .50 + np.clip(lejt / 34, 0, .24) + np.clip((LAT - 47) * .012, 0, .1)) * 7, 0, 1) * np.clip(1.2 - med * .7, 0, 1) * np.clip((1850 - E0) / 300, 0, 1) * (1 - st * .8)
o = np.ones((h, w, 3), f4); col = mix(o * c('#66693f'), o * c('#85804f'), np.clip((nb - .35) * 3, 0, 1)); col = mix(col, o * c('#93845a'), np.clip(med * .7 + st * .5, 0, 1) * np.clip(nb * 1.5, 0, 1)); col = mix(col, o * c('#39452b'), erdo * .72); col = mix(col, o * c('#75674f'), np.clip((E0 - 1100) / 900, 0, 1) * .75); col = mix(col, o * c('#8f887c'), np.clip((E0 - 1900) / 700, 0, 1))
col *= (.84 + .32 * nf)[..., None]; col *= np.clip(1 + (E0 - blur(E0, 14 * k)) / 1500, .72, 1.3)[..., None]
r2, d2 = ki(rv), ki(dl); col = mix(col, o * c('#2b4a52'), np.clip(r2 * 1.2, 0, 1) * .92); col = mix(col, o * c('#c4ae82'), np.clip(1 - d2 / (5 * K), 0, 1) * .5)
mely = np.clip(-np.minimum(ki(T), 0) / 3200, 0, 1) ** .55; ten = mix(o * c('#35767a'), o * c('#143a48'), np.clip(np.maximum(mely, np.clip(ki(dw) / (60 * K), 0, 1) * .45), 0, 1)); ten = mix(ten, o * c('#0b2331'), np.clip((mely - .5) * 2, 0, 1)); lm = ki(land).astype(f4)[..., None] / 255
ment('t41_szin.webp', np.clip(col * lm + ten * (1 - lm), 0, 255).astype(np.uint8)[..., ::-1], 90); del col, ten, o
lm = land.astype(f4) / 255; part = np.clip(1 - dw / (26 * K), 0, 1) * (1 - lm); er = cv2.resize(erdo, (W, H), interpolation=cv2.INTER_LINEAR)
ment('t41_maszk.webp', np.clip(np.stack([er * lm * 255, rv * 255, (1 - lm) * 200 + part * 55], -1), 0, 255).astype(np.uint8), 90)
