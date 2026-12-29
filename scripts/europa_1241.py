# SPDX-License-Identifier: AGPL-3.0-only
"""A kis Európa-térkép alapja: python scripts/europa_1241.py (numpy, opencv). A régi, saját készítésű nagy térképből (ETOPO, Natural Earth, közkincs: media-regi/terkep) és a t41_hatar.webp határmezőből.
Ki: web/public/m/terkep/t41_europa.webp, nyugati hossz 11 – keleti 46, 34–60 fok. Határ csak ott van rajta, ahol a játék is ismer: a tábla területén."""
import os
import numpy as np, cv2
W, H, L0, L1, B0, B1 = 2400, 1610, -11, 46, 34, 60; R, KI = 'media-regi/terkep/', 'web/public/m/terkep/'
def be(n):
    k = cv2.imread(R + n); h, w = k.shape[:2]; k = k[int((60 - B1) / 36 * h):int((60 - B0) / 36 * h)]; return cv2.resize(k, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
s, n = be('szin.webp'), be('normal.webp')[..., ::-1] * 2 - 1
n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6; f = np.clip(n @ np.array([-.55, .5, .67], np.float32), 0, 1.2) / .67; g = s.mean(2, keepdims=True); k = (g + (s - g) * .7) * (.35 + .75 * f[..., None]) * np.array([.90, 1.0, 1.06])
h = cv2.imread(KI + 't41_hatar.webp').astype(np.float32); x0, x1 = [int((l - L0) / (L1 - L0) * W) for l in (9, 34)]; y0, y1 = [int((B1 - b) / (B1 - B0) * H) for b in (53, 41)]
# előbb vonal, aztán kicsinyítés: így nem szakad meg
def vonal(c, v): return cv2.resize(np.clip(v + .5 - h[..., c] * 72 / 255, 0, 1), (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)[..., None]
T = cv2.imread(KI + 't41_maszk.webp')[..., 2]; sz = 1 - cv2.resize(T, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)[..., None] / 255.; q = k[y0:y1, x0:x1]
for c, v, a, szin in ((2, 5, .6, (.03, .05, .08)), (2, 2.4, .85, (.62, .78, .86)), (0, 8, .8, (.02, .04, .07)), (0, 4.6, 1, (.30, .74, 1.0))): m = vonal(c, v) * a * sz; q = q * (1 - m) + np.array(szin) * m
k[y0:y1, x0:x1] = q; assert cv2.imwrite(KI + 't41_europa.webp', np.clip(k * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(os.path.getsize(KI + 't41_europa.webp') // 1024, 'kB')
