# SPDX-License-Identifier: AGPL-3.0-only
"""A térkép talajrétegei, fái és határmezője. python scripts/talaj_1241.py célmappa (numpy, opencv; előtte letolt.py és novenyek.mjs), vagy csak a határ: python scripts/talaj_1241.py hatar
Ki: web/public/m/terkep/ t41_talaj.webp (hat ismétlődő talaj egymás alatt), t41_fak.webp, t41_fakn.webp, t41_hatar.webp (R távolság az országhatártól, G a tartományhatártól, B a Magyar Királyság határától; 72 képpont = 255), t41_id.png (tartomány)."""
import json, os, sys
import numpy as np, cv2
C, KI = sys.argv[1] + '/', 'web/public/m/terkep/'; T = C + 'pub/art/textures/terrain/types/'
def ment(n, k, q=101): assert cv2.imwrite(KI + n, k, [cv2.IMWRITE_WEBP_QUALITY, q] if n.endswith('webp') else [cv2.IMWRITE_PNG_COMPRESSION, 9]); print(n, k.shape, os.path.getsize(KI + n) // 1024, 'kB')
def be(n): k = cv2.imread(T + n, cv2.IMREAD_COLOR); assert k is not None, n; return cv2.resize(k, (1024, 1024), interpolation=cv2.INTER_AREA)
if sys.argv[1] != 'hatar': ment('t41_talaj.webp', np.vstack([be(n) for n in ('temp_grass_mossy.png', 'steppe/grass_03.png', 'temp_farmland.png', 'temp_forestfloor_pine.png', 'temp_cliff_c.png', 'alpine_arctic/snow_01.png')]), 88)
for n in ('fak', 'fakn') if sys.argv[1] != 'hatar' else (): ment(f't41_{n}.webp', cv2.imread(C + n + '.png', cv2.IMREAD_UNCHANGED), 95)
r = json.load(open('adatok/racs_1241.json')); f = np.array(r['futam']); g = np.repeat(f[0::2], f[1::2]).reshape(r['h'], r['w']).astype(np.uint8); o = np.array(json.load(open('adatok/orszag_1241.json')))
W, H = 2992, 2112; viz = cv2.resize(cv2.imread(KI + 't41_maszk.webp')[..., 2], (r['w'], r['h']), interpolation=cv2.INTER_AREA) > 127
# a tenger a legközelebbi parté: így a parton nem lesz határ
_, lab = cv2.distanceTransformWithLabels(((g == 0) & viz).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); hol = np.zeros(lab.max() + 1, np.uint8); szf = (g > 0) | ~viz; hol[lab[szf]] = g[szf]; g = np.where((g == 0) & viz, hol[lab], g)
jo = np.full((H, W), -1, np.float32); ID = np.zeros((H, W), np.uint8)
for i in np.unique(g):
    m = cv2.GaussianBlur(cv2.resize((g == i).astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR), (0, 0), 3.2); b = m > jo; jo[b] = m[b]; ID[b] = i
def tav(k):
    e = np.zeros((H, W), bool); d = k[:, 1:] != k[:, :-1]; e[:, 1:] |= d; e[:, :-1] |= d; d = k[1:] != k[:-1]; e[1:] |= d; e[:-1] |= d
    return cv2.GaussianBlur(np.clip(cv2.distanceTransform((~e).astype(np.uint8), cv2.DIST_L2, 5) / 72 * 255, 0, 255), (0, 0), 1.2)
O = o[ID]; ment('t41_hatar.webp', np.round(np.stack([tav((O == 1).astype(np.uint8)), tav(ID), tav(O)], -1)).astype(np.uint8)); ment('t41_id.png', ID)
