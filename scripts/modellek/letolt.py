# SPDX-License-Identifier: AGPL-3.0-only
"""A csatakép kész modelljeinek letöltése (CC BY-SA 3.0): python3 letolt.py célmappa (a projekten KÍVÜL). Csak a fajlok.json-ban felsorolt art-fájlok jönnek, program nem.
A .dds és a talaj-, részecske- és víztextúrák átalakításához Pillow kell. Utána: node scripts/modellek/epit.mjs célmappa"""
import concurrent.futures as cf, json, os, sys, urllib.parse, urllib.request
from PIL import Image
G = 'https://raw.githubusercontent.com/'
B = {'pub': G + '0ad/0ad/master/binaries/data/mods/public/', 'mod': G + '0ad/0ad/master/binaries/data/mods/mod/', 'ma': G + '0ADMods/millenniumad/master/', 'tm': G + '0ADMods/terra_magna/master/', 'de': G + '0ADMods/delenda_est/master/'}
ITT = os.path.dirname(os.path.abspath(__file__)); KI = os.path.join(ITT, '../../web/public/m/3d'); CEL = sys.argv[1]
VIZ = ['mod/art/textures/animated/water/default/normal01.dds', 'mod/art/textures/animated/water/default/normal05.dds']
def le(p):
    f = os.path.join(CEL, p)
    if os.path.exists(f): return
    cs, u = p.split('/', 1); d = urllib.request.urlopen(urllib.request.Request(B[cs] + urllib.parse.quote(u), headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60).read()
    os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(d)
L = json.load(open(os.path.join(ITT, 'fajlok.json'))) + VIZ
with cf.ThreadPoolExecutor(8) as x: list(x.map(le, L))
for p in L:
    if p.endswith('.dds'): Image.open(os.path.join(CEL, p)).convert('RGBA').save(os.path.join(CEL, p + '.png'))
os.makedirs(KI, exist_ok=True); T = os.path.join(CEL, 'pub/art/textures/')
for n in ('smoke_256a', 'flame', 'water_splash', 'dust_cav'): Image.open(T + f'particles/{n}.png').convert('RGBA').save(f'{KI}/r_{n}.webp', quality=90)
for n, f in {'fu': 'temp_grass_1.png', 'sar': 'temp_dirt_mud_mk2.dds.png', 'sar2': 'steppe/grass_mud_01.png'}.items():
    im = Image.open(T + 'terrain/types/' + f).convert('RGB'); im.thumbnail((1024, 1024)); im.save(f'{KI}/f_{n}.jpg', quality=84)
for p in VIZ: Image.open(os.path.join(CEL, p)).convert('RGB').save(f'{KI}/viz_{os.path.basename(p)[:-4]}.png')
print(len(L), 'fájl rendben')
