# SPDX-License-Identifier: AGPL-3.0-only
"""A bevezető 3–5. jelenetének anyagai: python scripts/intro_kepek2.py polyhaven_mappa etopok_mappa [kelet,level,pecset,targy]   (numpy, opencv). Ki: web/public/m/intro/
kelet_*: ETOPO 2022 (NOAA, közkincs), folyók és tavak: Natural Earth (közkincs); az erdő sávja zajból, közelítés. level_m: Güjük 1246-os levelének alsó része: a tinta és a vörös pecsét rajza a képből, alatta saját papír.
pecset: IV. Béla kettős pecsétjének fényképe, domborzattal. ko, penge: Poly Haven (CC0)."""
import json, os, sys
import numpy as np, cv2
PH, EK = [x + '/' for x in sys.argv[1:3]]; CSAK = sys.argv[3].split(',') if len(sys.argv) > 3 else ['kelet', 'level', 'pecset', 'targy']; KI = 'web/public/m/intro/'; f4 = np.float32
def ment(n, k, q=92): assert cv2.imwrite(KI + n, np.clip(k, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, k.shape, os.path.getsize(KI + n) // 1024, 'kB')
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def sima(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

if 'kelet' in CSAK:
    L0, L1, B0, B1 = 22, 52, 44, 60
    def dods(n, a, b): q = open(EK + n + '.dods', 'rb').read(); i = q.index(b'\nData:\n') + 7; m = int.from_bytes(q[i:i + 4], 'big'); return np.frombuffer(q, '>f4', m, i + 8).reshape(a, b).astype(f4)[::-1]
    T = np.vstack([np.hstack([dods('N60' + e, 1200, w) for e, w in (('E015', 640), ('E030', 1200), ('E045', 560))]), np.hstack([dods('N45' + e, 80, w) for e, w in (('E015', 640), ('E030', 1200), ('E045', 560))])]); print(T.shape, T.max())
    H = cv2.resize(blur(np.maximum(T, 0), 1.3), (1800, 960), interpolation=cv2.INTER_AREA); np.round(H).astype('<u2').tofile(KI + 'kelet_h.bin')
    F = 150; KX = .68; W, M = int(30 * F * KX), 16 * F; rng = np.random.default_rng(4)
    def px(a): a = np.array(a, float); return np.round(np.stack([(a[:, 0] - L0) * F * KX, (B1 - a[:, 1]) * F], 1) * 8).astype(np.int32)
    def lap(n, sz=lambda p: True):
        m = np.zeros((M, W), np.uint8)
        for x in json.load(open('adatok/terkep/' + n))['features']:
            g = x['geometry']
            if not g or not sz(x['properties']): continue
            for P in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): t = np.zeros_like(m); cv2.fillPoly(t, [px(r) for r in P], 255, cv2.LINE_AA, 3); m = np.maximum(m, t)
        return m
    viz = np.maximum(255 - lap('ne_10m_land.geojson'), lap('ne_10m_lakes.geojson', lambda p: p.get('featurecla') in ('Lake', 'Alkaline Lake'))); fo = np.zeros((M, W), np.uint8)
    for x in json.load(open('adatok/terkep/ne_10m_rivers_lake_centerlines.geojson'))['features']:
        g = x['geometry']; r = x['properties'].get('scalerank', 9)
        if not g or r > 9: continue
        for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']): cv2.polylines(fo, [px(l)], False, 255, 5 if r < 3 else 4 if r < 5 else 3 if r < 7 else 2, cv2.LINE_AA, 3)
    def fbm(c, o):
        r = np.zeros((M, W), f4); a = 1.
        for k in range(o): n = min(c * 2 ** k, W); z = cv2.resize(rng.standard_normal((int(n * M / W) + 3, n + 3)).astype(f4), (W, M), interpolation=cv2.INTER_CUBIC); r += f4(a) * z; a *= .6
        return r / 1.4
    lat = np.linspace(B1, B0, M, dtype=f4)[:, None]; lon = np.linspace(L0, L1, W, dtype=f4)[None]; e = sima(-1.6, 1.6, (lat - 51.6 - (lon - 32) * .10) * .9 + fbm(26, 6) * 1.35) * (1 - .55 * sima(.2, 1.4, fbm(60, 5)) * 1.0)
    part = blur(np.maximum(fo, viz).astype(f4) / 255, 9) * 1.5; e = np.maximum(e, np.clip(part, 0, 1) * sima(-.3, .8, fbm(120, 4)) * .9)
    ment('kelet_m.webp', np.stack([viz, np.clip(e, 0, 1) * 255, np.where(viz > 60, 0, fo)], -1), 94)

if 'level' in CSAK:
    A = cv2.imread('tatarjaras-csomag/adatok/kepek/24_gujuk_level.jpg')[1560:2593].astype(f4); N = 4; h, w = A.shape[:2]
    # a nyomdai raszter pontjai eltűnnek, a vonalak széle éles marad; új vonal nem keletkezik
    S = cv2.resize(blur(A, 1.15), (w * N, h * N), interpolation=cv2.INTER_LANCZOS4); b, g, r = [S[..., i] for i in range(3)]; L = .11 * b + .59 * g + .3 * r; Lh = blur(L, 60); lapm = sima(0, 1, (r - b - 14) / 26); lapm = blur(cv2.morphologyEx((lapm > .5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8)).astype(f4), 2)
    tinta = sima(.70, .50, L / Lh) if False else 1 - sima(.52, .74, L / Lh); voros = sima(.10, .22, (r - g) / (r + 1) - blur((r - g) / (r + 1), 70)) * (1 - tinta); er = cv2.erode((lapm > .5).astype(np.uint8), np.ones((25, 25), np.uint8)).astype(f4); ment('level_m.webp', np.stack([lapm * 255, blur(voros * er, 1) * 255, blur(tinta * er, .8) * 255], -1), 93)

if 'pecset' in CSAK:
    A = cv2.imread('web/public/m/arc/jel_foldker.webp').astype(f4); L = A.mean(2); m = blur(L, 1.2) - blur(L, 26); dom = blur(m, 1.6) * .11; gx = cv2.Sobel(dom, cv2.CV_32F, 1, 0) / 8; gy = cv2.Sobel(dom, cv2.CV_32F, 0, 1) / 8; q = 1 / np.sqrt(gx * gx + gy * gy + 1); ment('pecset.webp', A, 93); ment('pecset_n.webp', np.stack([np.clip(L / blur(L, 40) * 128, 0, 255), gy * q * 127.5 + 127.5, -gx * q * 127.5 + 127.5], -1), 94)

def bin3(n, P, N, U, I): open(KI + n, 'wb').write(np.array([len(P), len(I)], '<u4').tobytes() + P.astype('<f4').tobytes() + np.round(N * 127).astype('i1').tobytes() + b'\0' * (-N.size % 4) + U.astype('<f4').tobytes() + I.astype('<u4').tobytes()); print(n, len(P), len(I) // 3, P.min(0), P.max(0))
if 'targy' in CSAK:
    j = json.load(open(PH + 'b3.gltf')); B = open(PH + 'b3_namaqualand_boulder_03.bin', 'rb').read(); ac, bv = j['accessors'], j['bufferViews']; pr = j['meshes'][0]['primitives'][0]; print(j['nodes'], ac[pr['indices']]['componentType'])
    def ol(i, t, n): return np.frombuffer(B, t, ac[i]['count'] * n, bv[ac[i]['bufferView']].get('byteOffset', 0) + ac[i].get('byteOffset', 0))
    a = pr['attributes']; P = ol(a['POSITION'], '<f4', 3).reshape(-1, 3); m = (P.max(0) + P.min(0)) / 2; k = 1 / (P.max(0) - P.min(0)).max(); bin3('ko.bin', (P - m) * k, ol(a['NORMAL'], '<f4', 3).reshape(-1, 3), ol(a['TEXCOORD_0'], '<f4', 2), ol(pr['indices'], '<u4' if ac[pr['indices']]['componentType'] == 5125 else '<u2', 1))
    for x, y in (('diff', 'a'), ('nor_gl', 'n'), ('arm', 'r')): ment(f'ko_{y}.webp', cv2.imread(f'{PH}b3_namaqualand_boulder_03_{x}_2k.jpg'), 90)
    # penge: a Poly Haven „Antique Estoc” pengéje, a 16. századi markolat nélkül; 1,5-szer szélesebb és laposabb, mint az eredeti
    j = json.load(open(PH + 'e.gltf')); B = open(PH + 'e_antique_estoc.bin', 'rb').read(); ac, bv = j['accessors'], j['bufferViews']; pr = j['meshes'][0]['primitives'][0]; a = pr['attributes']; P = ol(a['POSITION'], '<f4', 3).reshape(-1, 3); N = ol(a['NORMAL'], '<f4', 3).reshape(-1, 3); U = ol(a['TEXCOORD_0'], '<f4', 2).reshape(-1, 2); I = ol(pr['indices'], '<u2', 1).reshape(-1, 3); jo = (np.abs(P[:, 0]) < .0215) & (P[:, 2] < -.12); I = I[jo[I].all(1)]; hs, uj = np.unique(I, return_inverse=True)
    P, N, U = P[hs], N[hs], U[hs]; P = np.stack([-P[:, 2] - .12, P[:, 1] * .42, P[:, 0] * 1.5], 1); N = np.stack([-N[:, 2], N[:, 1] / .42, N[:, 0] / 1.5], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); bin3('penge.bin', P, N, U, uj.ravel())
    for x, y in (('diff', 'a'), ('nor_gl', 'n'), ('arm', 'r')): k = cv2.imread(f'{PH}e_antique_estoc_{x}_4k.jpg'); ment(f'penge_{y}.webp', k if y != 'r' else cv2.resize(k, (2048, 2048), interpolation=cv2.INTER_AREA), 88)
