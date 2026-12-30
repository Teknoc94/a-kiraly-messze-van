# SPDX-License-Identifier: AGPL-3.0-only
"""A térkép seregeinek és várainak képe a játékba: python scripts/babu_kepek.py babumappa varmappa (Pillow, numpy, opencv). A `kodexalakok.py` (hadak) és a `varak.mjs` (várak) képeit vágja méretre, puha árnyékot tesz alájuk és tintavonallal körülveszi őket, a hadak színét megerősíti (a királyé arany szegélyt kap), hogy a sötét erdő előtt is olvashatók legyenek. → web/public/m/bab, web/src/jatek/babu.json (szélesség a magassághoz képest)"""
import json, os, sys, cv2, numpy as np
from multiprocessing import Pool
from PIL import Image
KI = 'web/public/m/bab'; os.makedirs(KI, exist_ok=True)
def kesz(be, nev, mag, doboz, vonal, arny, papir=0, elenk=1.0):
    k = Image.open(be).convert('RGBA'); x0, y0, x1, y1 = doboz or k.getbbox(); p = 30; T = Image.new('RGBA', (x1 - x0 + 2 * p, y1 - y0 + 2 * p)); T.paste(k.crop((x0, y0, x1, y1)), (p, p)); h, w = T.height, T.width
    a = np.asarray(T).astype(np.float32) / 255; rgb, al = a[..., :3], a[..., 3]
    if elenk != 1: l = (rgb @ np.array([.3, .59, .11], np.float32))[..., None]; rgb = ((l + (rgb - l) * elenk - .5) * 1.1 + .53).clip(0, 1)
    if papir:  # vékony pergamenszegély: ettől látszik kivágott kódexképnek, és ettől válik el az erdőtől
        sz_ = cv2.GaussianBlur(cv2.dilate(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (papir * 2 + 1,) * 2)), (0, 0), 1); rgb = (rgb * al[..., None] + np.array([1.0, .80, .30] if nev.startswith('bela') else [.97, .92, .80]) * (sz_ * (1 - al))[..., None]) / np.maximum(al + sz_ * (1 - al), 1e-4)[..., None]; al = al + sz_ * (1 - al)
    kor = cv2.GaussianBlur(cv2.dilate(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (vonal * 2 + 1,) * 2)), (0, 0), 1.2); feny = cv2.GaussianBlur(cv2.dilate(al, np.ones((3, 3))), (0, 0), 15) * .34 * arny
    # árnyék a talajon: az alak lefelé lapított, jobbra dőlő képe
    M = np.float32([[1, -.32, .32 * (h - p)], [0, .22, .78 * (h - p)]]); a2 = cv2.GaussianBlur(cv2.warpAffine(al, M, (w, h)), (0, 0), 7) * .55 * arny
    alatt = 1 - (1 - a2) * (1 - feny); ki_a = kor + alatt * (1 - kor); tinta = np.array([.10, .07, .05]); sz = np.where(ki_a[..., None] > 0, tinta, tinta); va = al + ki_a * (1 - al); c = (rgb * al[..., None] + sz * (ki_a * (1 - al))[..., None]) / np.maximum(va, 1e-4)[..., None]
    o = Image.fromarray((np.dstack([c, va]).clip(0, 1) * 255).round().astype(np.uint8)); o = o.resize((round(w * mag / h), mag), Image.LANCZOS); o.save(f'{KI}/{nev}.webp', 'WEBP', quality=90, method=6); return nev, round(o.width / o.height, 3)
def babu(ut): x0, _, x1, _ = Image.open(ut).getbbox(); return kesz(ut, os.path.basename(ut)[:-4], 440, (x0, 150, x1, 792), 6, 1.25, 9, 1.45)
def var(ut): return kesz(ut, os.path.basename(ut)[:-4], 330, None, 3, .8)
if __name__ == '__main__':
    b, v = sys.argv[1:3]; cv2.setNumThreads(1); hadak = [f'{b}/{f}' for f in sorted(os.listdir(b)) if f.endswith('.png') and not f.startswith('z_')]
    with Pool(4) as p: arany = dict(p.map(babu, hadak) + p.map(var, [f'{v}/{n}.png' for n in ['v1', 'v2', 'v3', 'v4', 'v5', 'r1', 'r2', 'r3', 'r4', 'r5', 'h10', 'h01', 'h11']]))
    json.dump(arany, open('web/src/jatek/babu.json', 'w'), separators=(',', ':')); print(len(arany), 'kép', round(sum(os.path.getsize(f'{KI}/{n}.webp') for n in arany) / 1e6, 2), 'MB')
