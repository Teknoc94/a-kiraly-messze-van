# SPDX-License-Identifier: AGPL-3.0-only
"""A seregek zászlóképe: python scripts/zaszlok.py kimappa (Pillow, numpy, opencv). Egyszínű vászon az úr színében; jel csak ott van rajta, ahol 1241 körülről igazolt (kutatas/cimerek_1241.md):
Béla kettős keresztje a pecsétjéről (a színe a Képes Krónikából, 14. század), Harcias Frigyes pólyája (színe az 1232-es tudósítás szerint). A két érsek sima keresztje egyházi jel, nem címer. A többi úr jele nem ismert, ezért üres a zászlaja."""
import sys, cv2, numpy as np
from PIL import Image, ImageDraw
KI = sys.argv[1]; W, H = 600, 500
Z = {'bela': ('#a02a20', 'kettos', '#efe6d0'), 'kalman': ('#2f5f8c', None, None), 'denes': ('#6d4f8c', None, None), 'ugrin': ('#c08d2e', 'kereszt', '#efe6d0'), 'matyas': ('#ddd0ac', 'kereszt', '#6b2a22'), 'posa': ('#47784d', None, None), 'nyugat': ('#80603f', None, None), 'szaszok': ('#517f80', None, None), 'kotony': ('#b5632f', None, None), 'frigyes': ('#a83a2c', 'polya', '#efe6d0')}
r = np.random.default_rng(1241); szo = r.normal(0, 1, (H, W)); szo = cv2.GaussianBlur(szo.astype(np.float32), (0, 0), 1.1) * 9 + np.sin(np.arange(W) * 2.1)[None] * 2 + np.sin(np.arange(H) * 2.1)[:, None] * 2
for n, (a, j, sz) in Z.items():
    im = Image.new('RGB', (W, H), a); d = ImageDraw.Draw(im); R = lambda x0, y0, x1, y1: d.rectangle((x0 * W, y0 * H, x1 * W, y1 * H), fill=sz)
    if j == 'kettos': R(.46, .1, .54, .92); R(.35, .24, .65, .34); R(.27, .46, .73, .56)
    if j == 'kereszt': R(.46, .12, .54, .9); R(.3, .33, .7, .43)
    if j == 'polya': R(0, .34, 1, .66)
    x = np.asarray(im).astype(np.float32) + szo[..., None]; x *= (1 - .16 * np.clip((np.abs(np.arange(H) / H - .5) * 2 - .93) / .07, 0, 1))[:, None, None]
    al = np.full((H, W), 255, np.uint8); sz_ = (cv2.GaussianBlur(r.normal(0, 1, (H, 1)).astype(np.float32), (0, 0), 3) * 40).ravel()
    for y in range(H): al[y, int(min(W, W - 8 + sz_[y])):] = 0
    Image.fromarray(np.dstack([np.clip(x, 0, 255).astype(np.uint8), al])).save(f'{KI}/z_{n}.png')
print(len(Z), 'zászló')
