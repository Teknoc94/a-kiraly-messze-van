# SPDX-License-Identifier: AGPL-3.0-only
"""A bevezető képei és hangja: python scripts/intro_1241.py (numpy, opencv). Ki: web/public/m/intro/
kelet.webp: a keleti táj éjjel, 14–46. hosszúság, 46–60. szélesség, a saját térképünkből (ETOPO, közkincs); a partok és a folyók a Natural Earth (közkincs) vonalaiból, teljes élességgel. level.webp: Güjük levele (24-es kép), csak a szélét vágjuk le.
A két hangfájl változatlan másolat az adatok/zenek/intro-hang mappából."""
import json, os, shutil
import numpy as np, cv2
KI, R, AD = 'web/public/m/intro/', 'media-regi/terkep/', 'adatok/terkep/'; os.makedirs(KI, exist_ok=True)
L0, L1, B0, B1, F, KX = 14, 46, 46, 60, 170, .64; W, H = int((L1 - L0) * F * KX), (B1 - B0) * F
def be(n):
    k = cv2.imread(R + n); h, w = k.shape[:2]; return cv2.resize(k[0:int(14 / 36 * h), int(25 / 57 * w):], (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
def px(a): a = np.array(a, float); return np.round(np.stack([(a[:, 0] - L0) * F * KX, (B1 - a[:, 1]) * F], 1) * 8).astype(np.int32)
def lap(n, szur=lambda x: True):
    m = np.zeros((H, W), np.uint8)
    for x in json.load(open(AD + n))['features']:
        g = x['geometry']
        if not g or not szur(x['properties']): continue
        for P in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): t = np.zeros_like(m); cv2.fillPoly(t, [px(r) for r in P], 255, cv2.LINE_AA, 3); m = np.maximum(m, t)
    return m.astype(np.float32)[..., None] / 255
s, n = be('szin.webp'), be('normal.webp')[..., ::-1] * 2 - 1
n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6; f = np.clip(n @ np.array([.55, .45, .70], np.float32), 0, 1.3) / .70; g = s.mean(2, keepdims=True)
k = (g + (s - g) * .45) * (.10 + .90 * f[..., None] ** 2.0) * np.array([.58, .50, .44])
viz = np.maximum(1 - lap('ne_10m_land.geojson'), lap('ne_10m_lakes.geojson', lambda p: p.get('featurecla') in ('Lake', 'Alkaline Lake'))); part = np.abs(viz - cv2.GaussianBlur(viz, (0, 0), 5)[..., None])
fo = np.zeros((H, W), np.uint8)
for x in json.load(open(AD + 'ne_10m_rivers_lake_centerlines.geojson'))['features']:
    g = x['geometry']; r = x['properties'].get('scalerank', 9)
    if not g or r > 8: continue
    for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']): cv2.polylines(fo, [px(l)], False, int(255 - r * 14), 4 if r < 4 else 3 if r < 7 else 2, cv2.LINE_AA, 3)
fo = fo.astype(np.float32)[..., None] / 255
k = k * (1 - viz) + np.array([.17, .115, .065]) * viz + part * .10; k = k * (1 - fo * .8) + np.array([.34, .24, .15]) * fo * .8
assert cv2.imwrite(KI + 'kelet.webp', np.clip(k * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(W, H)
L = cv2.imread('tatarjaras-csomag/adatok/kepek/24_gujuk_level.jpg'); h, w = L.shape[:2]; assert cv2.imwrite(KI + 'level.webp', L[int(.013 * h):int(.44 * h), int(.075 * w):int(.915 * w)], [cv2.IMWRITE_WEBP_QUALITY, 92])
for a, b in (('intro_hu_MINTA_zenevel', 'intro_hu'), ('zene_Suonatore_di_Liuto', 'lant')): shutil.copyfile(f'adatok/zenek/intro-hang/{a}.mp3', f'{KI}{b}.mp3')
print({x: os.path.getsize(KI + x) // 1024 for x in os.listdir(KI)})
