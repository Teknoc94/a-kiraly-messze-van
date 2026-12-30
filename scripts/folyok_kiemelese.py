# SPDX-License-Identifier: AGPL-3.0-only
"""A Duna és a Tisza a térkép legjobban olvasható vonala: python scripts/folyok_kiemelese.py (numpy, opencv, Pillow). A `terkep_1241_finom.py` után futtasd.
A folyómaszk (t41_maszk.webp, zöld csatorna) két folyója szélesebb lesz és teljes erejű, a többi folyó 0,62-szeres: a játék ebből tudja, melyik a két védvonal. Az eredeti maszk: media-regi/terkep/t41_maszk_eredeti.webp"""
import json, os, shutil, cv2, numpy as np
from PIL import Image
BE, KI = 'media-regi/terkep/t41_maszk_eredeti.webp', 'web/public/m/terkep/t41_maszk.webp'
if not os.path.exists(BE): shutil.copy(KI, BE)
m = np.asarray(Image.open(BE).convert('RGB')).copy(); H, W = m.shape[:2]; F = W / 25; V = json.load(open('adatok/vonalak_1241.json'))
g = m[..., 1]; szel = {'duna': 9, 'tisza': 11}; ki = (g * .62).astype(np.uint8)
for n, r in szel.items():
    z = np.zeros((H, W), np.uint8)
    for a, b in zip(V[n], V[n][1:]):
        if np.hypot((a[0] - b[0]) * .68, a[1] - b[1]) < .35: cv2.line(z, *[(round((p[0] - 9) * F), round((53 - p[1]) * F)) for p in (a, b)], 255, 34)
    s = cv2.dilate(np.where(z > 0, g, 0).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))); ki = np.maximum(ki, cv2.GaussianBlur(s, (0, 0), 1.2))
m[..., 1] = ki; Image.fromarray(m).save(KI, 'WEBP', quality=90, method=4); print(W, H, round(os.path.getsize(KI) / 1e6, 2), 'MB')
