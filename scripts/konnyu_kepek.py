# SPDX-License-Identifier: AGPL-3.0-only
"""Kisebb képek telefonra (web/public/m/k). Csak telefon és tablet tölti be: a nagyokhoz ott nincs elég memória. A gépi változat képei nem változnak. python scripts/konnyu_kepek.py"""
import os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
KI = 'web/public/m/k'
# fájl: legnagyobb oldal képpontban
M = {'intro/asztal_a.webp': 1024, 'intro/asztal_n.webp': 1024, 'intro/asztal_r.webp': 512, 'intro/kelet_m.webp': 1530, 'intro/ko_a.webp': 512, 'intro/ko_n.webp': 512, 'intro/ko_r.webp': 512,
     'intro/kodex_a.webp': 1368, 'intro/kodex_n.webp': 1368, 'intro/kodex_h.webp': 1005, 'intro/kodex_m.webp': 684, 'intro/level_m.webp': 2066, 'intro/pecset.webp': 746, 'intro/pecset_n.webp': 746,
     'intro/penge_a.webp': 1024, 'intro/penge_n.webp': 1024, 'intro/penge_r.webp': 512, 'intro/tarto_a.webp': 1024, 'intro/tarto_n.webp': 1024, 'intro/tarto_r.webp': 512,
     'terkep/t41_maszk.webp': 3000, 'terkep/t41_normal.webp': 3000, 'terkep/t41_szin.webp': 2250, 'terkep/t41_hatar.webp': 1496, 'terkep/t41_europa.webp': 1200, 'terkep/t41_talaj.webp': 3072,
     '3d/fak.webp': 1024, '3d/targyak.webp': 1024, **{f'3d/{b}{i}.webp': 512 for b, n in (('m', 7), ('t', 8)) for i in range(1, n + 1)}}
for f, m in M.items():
    k = Image.open('web/public/m/' + f); a = m / max(k.size); u = (round(k.width * a), round(k.height * a)); cel = f'{KI}/{f}'; os.makedirs(os.path.dirname(cel), exist_ok=True)
    k = k.resize(u, Image.Resampling.LANCZOS if f != '3d/fak.webp' else Image.Resampling.BOX)
    adat = any(x in f for x in ('_n.', '_r.', '_m.', '_h.', 'maszk', 'normal', 'hatar')); k.save(cel, 'WEBP', quality=94 if adat else 88, method=6, exact=True)
open('web/src/konnyu.json', 'w').write('[' + ', '.join(f'"{f}"' for f in M) + ']\n')
print(len(M), 'kép', round(sum(os.path.getsize(f'{KI}/{f}') for f in M) / 1e6, 1), 'MB')
