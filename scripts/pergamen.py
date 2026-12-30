# SPDX-License-Identifier: AGPL-3.0-only
"""A kezelőfelület pergamenje a Morgan-biblia egy lapjának üres alsó széléből: python scripts/pergamen.py (numpy, opencv).
Forrás: tatarjaras-csomag/adatok/kepek/79_morgan_lap.jpg (Getty, 1245 körül, közkincs). A fény lassú változását kiegyenlíti, a széleket összemossa, hogy ismételhető legyen. Mást nem rajzol rá."""
import cv2, numpy as np
im = cv2.imread('tatarjaras-csomag/adatok/kepek/79_morgan_lap.jpg').astype(np.float32); print(im.shape)
r = im[5560:6340, 1500:4560]; H, W = r.shape[:2]; M = 170
lassu = cv2.GaussianBlur(r, (0, 0), 190, borderType=cv2.BORDER_REFLECT); r = r - lassu * .9 + lassu.mean((0, 1)) * .9
def varrat(a, m, t):  # az utolsó m sor/oszlop átúszik az elsőbe
    a = a if t == 0 else a.transpose(1, 0, 2); n = a.shape[0] - m; s = np.linspace(0, 1, m, dtype=np.float32)[:, None, None]; s = s * s * (3 - 2 * s); b = a[:n].copy(); b[:m] = a[:m] * s + a[n:n + m] * (1 - s); return b if t == 0 else b.transpose(1, 0, 2)
r = varrat(varrat(r, M, 0), M, 1); at = r.mean((0, 1)); cel = np.array([205, 226, 238], np.float32)  # BGR: világosabb, hogy a tinta olvasható legyen
r = (r - at) * .6 + cel; r = np.clip(r, 0, 255).astype(np.uint8); r = cv2.resize(r, None, fx=.62, fy=.62, interpolation=cv2.INTER_AREA)
cv2.imwrite('web/src/kep/pergamen.webp', r, [cv2.IMWRITE_WEBP_QUALITY, 82]); print(r.shape)
