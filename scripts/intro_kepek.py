# SPDX-License-Identifier: AGPL-3.0-only
"""A bevezető 1–2. jelenetének anyagai: python scripts/intro_kepek.py polyhaven_mappa etopo15_mappa   (numpy, opencv). Ki: web/public/m/intro/
kodex_*: a Képes Krónika koronázási iniciáléja (02-es kép) rétegekre bontva. A rajz és az arcok képpontjai változatlanok; csak a mélység, az aranyazás felülete és az alakok mögötti, élőben alig pár képpontnyi takart rész készül hozzá.
terkep_*: domborzat ETOPO 2022-ből, birtokfoltok és a tinta útja a játék tartományaiból. asztal/tarto: Poly Haven (CC0)."""
import heapq, json, os, shutil, sys
import numpy as np, cv2
PH, ET, KI = sys.argv[1] + '/', sys.argv[2] + '/', 'web/public/m/intro/'; os.makedirs(KI, exist_ok=True); f4 = np.float32
CSAK = sys.argv[3].split(',') if len(sys.argv) > 3 else ['kodex', 'terkep', 'targy']
def ment(n, k, q=92): assert cv2.imwrite(KI + n, np.clip(k, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, k.shape, os.path.getsize(KI + n) // 1024, 'kB')
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def simit(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

if 'kodex' in CSAK:
    A = cv2.imread('tatarjaras-csomag/adatok/kepek/02_bela_koronazas.jpg'); H, W = A.shape[:2]; hsv = cv2.cvtColor(A, cv2.COLOR_BGR2HSV); h, s, v = [hsv[..., i].astype(f4) for i in range(3)]
    def poly(*l):
        m = np.zeros((H, W), np.uint8)
        for p in l: cv2.fillPoly(m, [np.array(p, np.int32)], 255, cv2.LINE_AA)
        return m
    # aranyazott mezők: körbekerítve, a pontos határt a szín adja
    G = poly([(295, 240), (500, 220), (640, 270), (700, 420), (705, 1000), (690, 1230), (665, 1200), (640, 1080), (560, 990), (440, 995), (420, 1030), (300, 1035), (300, 880), (370, 720), (520, 690), (620, 590), (630, 500), (560, 425), (470, 425), (400, 455), (300, 390)], [(675, 275), (815, 215), (915, 305), (770, 475)],
             [(325, 1560), (450, 1500), (520, 1350), (620, 1370), (705, 1500), (705, 1900), (640, 2060), (540, 2155), (340, 2130), (350, 1900)], [(595, 2160), (725, 1995), (790, 2170)], [(1660, 280), (1985, 265), (1945, 560), (1910, 560), (1850, 450)], [(1655, 1100), (1960, 690), (2235, 790), (2205, 1000), (2200, 1330), (1950, 1180)],
             [(2150, 1630), (2190, 1650), (2200, 1830), (2300, 1860), (2370, 1960), (2360, 2090), (2240, 2175), (2080, 2175), (1970, 2070), (1960, 1960), (2040, 1820)])
    sarga = ((h > 14) & (h < 33) & (s > 95) & (v > 55)).astype(np.uint8) * 255
    ar = cv2.bitwise_and(cv2.morphologyEx(cv2.bitwise_and(sarga, G), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))), G); ar = cv2.morphologyEx(ar, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    vir = poly([(2025, 1950), (2130, 1885), (2170, 1960), (2225, 2000), (2160, 2055), (2130, 2100), (2070, 2060), (2030, 2000)]); ar[(vir > 0) & ~((h > 18) & (h < 30) & (s > 150))] = 0
    kis = poly([(1465, 945), (1480, 925), (1650, 960), (1645, 1090), (1490, 1080)], [(770, 1435), (965, 1455), (960, 1515), (770, 1480)], [(1455, 1300), (1510, 1300), (1515, 1450), (1490, 1650), (1450, 1650)], [(1600, 1440), (1650, 1440), (1650, 1530), (1600, 1530)]); cv2.circle(kis, (1612, 1592), 58, 255, -1)
    kis = cv2.morphologyEx(cv2.bitwise_and(kis, ((h > 12) & (h < 30) & (s > 95) & (v > 70)).astype(np.uint8) * 255), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    arf = blur(ar.astype(f4) / 255, 1.6); kf = blur(kis.astype(f4) / 255, 1.4) * .6; fem = np.maximum(arf, kf)
    # az arany saját színe: a fényképen látható fény és árnyék lassú része kikerül, a karcok és repedések maradnak
    Af = A.astype(f4); L = Af @ np.array([.11, .59, .3], f4); w = ar.astype(f4) / 255 + 1e-3; La = blur(L * w, 60) / blur(w, 60); reszlet = np.clip(L / La, .35, 1.5); sima_ = blur(reszlet, 5)
    aranyszin = np.array([74, 168, 222], f4) * np.clip(.62 + .38 * sima_, .4, 1.1)[..., None]; ment('kodex_a.webp', Af * (1 - arf[..., None]) + aranyszin * arf[..., None], 93)
    # felület: párnásan kidomborodó aranyazás, repedések, a festék és a pergamen finom bordái
    d = cv2.distanceTransform(cv2.morphologyEx(ar, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.DIST_L2, 5).astype(f4); u = np.clip(d / 34, 0, 1); parna = np.sqrt(np.clip(1 - (1 - u) ** 2, 0, 1)) * 15 * (d > 0); hull = blur(np.random.default_rng(3).standard_normal((H, W)).astype(f4), 26) * 26 * 2.4
    mag = parna + arf * (hull + np.clip(blur(L, 1.2) - blur(L, 9), -40, 40) * .085) + (1 - arf) * np.clip(blur(L, .9) - blur(L, 5), -30, 30) * .035; mag = blur(mag, 1.1); gx = cv2.Sobel(mag, cv2.CV_32F, 1, 0) / 8; gy = cv2.Sobel(mag, cv2.CV_32F, 0, 1) / 8; q = 1 / np.sqrt(gx * gx + gy * gy + 1)
    ment('kodex_n.webp', np.stack([fem * 255, gy * q * 127.5 + 127.5, -gx * q * 127.5 + 127.5], -1), 95)
    # fülke az iniciálé keretén belül, benne az alakok
    abl = poly([(1000, 292), (1150, 266), (1300, 272), (1450, 312), (1580, 372), (1670, 452), (1728, 560), (1748, 680), (1732, 800), (1690, 900), (1640, 985), (1648, 1130), (1720, 1140), (1850, 1200), (1950, 1310), (2000, 1430), (2002, 1550), (1984, 1655), (1925, 1790), (1893, 1930), (1897, 2050), (1945, 2148), (1890, 2160), (1540, 2164), (1290, 2162), (940, 2185), (915, 2180), (835, 2095), (806, 2000), (780, 1800), (775, 1500), (785, 1290), (752, 1230), (735, 1100), (760, 1000), (800, 800), (826, 700), (858, 600), (880, 470), (925, 370)])
    fig = poly([(772, 1440), (800, 1290), (815, 1190), (850, 1090), (950, 1010), (990, 930), (985, 880), (1040, 850), (1160, 770), (1230, 790), (1390, 880), (1400, 960), (1370, 1040), (1420, 1040), (1470, 1005), (1466, 940), (1530, 925), (1650, 960), (1645, 1090), (1660, 1180), (1740, 1230), (1800, 1290), (1845, 1500), (1855, 1605), (1995, 1655), (1965, 1710), (1930, 1790), (1900, 1930), (1890, 2060), (1850, 2115), (1740, 2164), (1290, 2162), (1284, 2085), (1200, 2072), (1060, 2095), (830, 2092), (806, 2050), (806, 1750), (772, 1722)])
    kek = ((h > 98) & (h < 126) & (s > 85)).astype(np.uint8) * 255; luk = cv2.bitwise_and(cv2.morphologyEx(cv2.bitwise_and(kek, poly([(1350, 1235), (1395, 1110), (1480, 1080), (1486, 1200), (1515, 1290), (1565, 1310), (1560, 1430), (1420, 1425), (1370, 1345)])), cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8)), 255); luk = cv2.morphologyEx(luk, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    fig[luk > 127] = 0; laz = poly([(960, 740), (1420, 740), (1420, 1060), (960, 1060)]).astype(f4) / 255; laz = blur(laz, 14); fe = fig.astype(f4) / 255; F = blur(fe, 1.4) * (1 - laz) + simit(.25, .75, blur(fe, 16)) * laz
    # ami az alakok és a keret mögé kerül: csak a szélükön, néhány képpontnyira látszik
    kell = cv2.dilate(np.maximum((F > .03).astype(np.uint8) * 255, 255 - cv2.erode(abl, np.ones((7, 7), np.uint8))), np.ones((5, 5), np.uint8)); x0, y0, x1, y1 = 690, 220, 2060, 2230; k = cv2.resize(A[y0:y1, x0:x1], None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); hz = cv2.inpaint(k, (cv2.resize(kell[y0:y1, x0:x1], (k.shape[1], k.shape[0]), interpolation=cv2.INTER_LINEAR) > 8).astype(np.uint8), 5, cv2.INPAINT_TELEA)
    hz = cv2.resize(hz, (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC).astype(f4); hz += np.random.default_rng(5).standard_normal(hz.shape[:2]).astype(f4)[..., None] * 5; t = blur(kell[y0:y1, x0:x1].astype(f4) / 255, 2)[..., None]; ment('kodex_h.webp', Af[y0:y1, x0:x1] * (1 - t) + hz * t, 92)
    fel = lambda m: cv2.resize(m, (W // 2, H // 2), interpolation=cv2.INTER_AREA); ment('kodex_m.webp', np.stack([fel(blur(L, 2)), fel(blur(abl.astype(f4), 1.5)), fel(F * 255)], -1), 96)

if 'terkep' in CSAK:
    L0, L1, B0, B1 = 9, 34, 41, 53
    def dods(n, a, b): q = open(ET + n + '.dods', 'rb').read(); i = q.index(b'\nData:\n') + 7; m = int.from_bytes(q[i:i + 4], 'big'); return np.frombuffer(q, '>f4', m, i + 8).reshape(a, b).astype(f4)[::-1]
    T = np.vstack([np.hstack([dods('N60' + e, 1920, w) for e, w in (('E000', 1440), ('E015', 3600), ('E030', 960))]), np.hstack([dods('N45' + e, 960, w) for e, w in (('E000', 1440), ('E015', 3600), ('E030', 960))])])
    T = np.maximum(cv2.resize(blur(T, 5), (2000, 960), interpolation=cv2.INTER_AREA), 0); np.round(T).astype('<u2').tofile(KI + 'terkep_h.bin'); print('terkep_h.bin', T.shape, T.max())
    J = json.load(open(sys.argv[4] if len(sys.argv) > 4 else 'web/public/m/intro/_tart.json')); idk = cv2.imread('web/public/m/terkep/t41_id.png', -1); w, h = 2000, 960
    # sima határok: minden tartomány foltja külön nagyítva, a legerősebb nyer
    leg = np.zeros((h, w), f4); ID = np.zeros((h, w), np.uint8); mas = np.zeros((h, w), f4)
    for p in range(1, 26):
        m = blur(cv2.resize((idk == p).astype(f4), (w, h), interpolation=cv2.INTER_AREA), 2.2); j = m > leg; mas = np.where(j, leg, np.maximum(mas, m)); leg = np.where(j, m, leg); ID = np.where(j, p, ID).astype(np.uint8)
    ID[leg < .5 * 1.0] = 0; rng = np.random.default_rng(11)
    def fbm(c, o):
        r = np.zeros((h, w), f4); a = 1.
        for k in range(o): n = min(c * 2 ** k, w); r += f4(a) * cv2.resize(rng.standard_normal((int(n * h / w) + 3, n + 3)).astype(f4), (w, h), interpolation=cv2.INTER_CUBIC); a *= .55
        return r
    z = fbm(90, 5); rost = np.exp(np.clip(z * .55, -1.6, 1.6)); hatar = np.ones((h, w), f4)
    for dx, dy in ((1, 0), (0, 1)): e = (ID != np.roll(ID, (dy, dx), (0, 1))); hatar[e] = 1; hatar[cv2.dilate(e.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 9
    # a tinta útja: a királyi székhelytől terjed, a határoknál megtorpan; a rostok mentén gyorsabb
    sor = {p + 1 for p in J['sor']}; be = np.isin(ID, list(sor)); ks, ms = 1000, 480; kis = lambda a: cv2.resize(a, (ks, ms), interpolation=cv2.INTER_AREA); C = (kis(rost) * kis(hatar)).astype(float); ok = kis(be.astype(f4)) > .4; D = np.full((ms, ks), 1e9); pq = []
    x, y = int((18.75 - L0) / 25 * ks), int((B1 - 47.6) / 12 * ms); D[y, x] = 0; pq = [(0., y, x)]
    while pq:
        d, y, x = heapq.heappop(pq)
        if d > D[y, x]: continue
        for dy, dx, l in ((0, 1, 1), (1, 0, 1), (0, -1, 1), (-1, 0, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
            a, b = y + dy, x + dx
            if 0 <= a < ms and 0 <= b < ks and ok[a, b] and d + l * C[a, b] < D[a, b]: D[a, b] = d + l * C[a, b]; heapq.heappush(pq, (D[a, b], a, b))
    j = D < 1e8; r = np.zeros_like(D); o = np.argsort(D[j]); rang = np.empty(o.size); rang[o] = np.linspace(0, 1, o.size); dn = D[j] / D[j].max(); r[j] = .5 * dn + .5 * rang; r8 = r.astype(f4)
    m = j.astype(np.uint8); r8 = cv2.inpaint((r8 * 250).astype(np.uint8), 1 - m, 4, cv2.INPAINT_NS) if True else r8; r8 = cv2.resize(blur(r8.astype(f4), .8), (w, h), interpolation=cv2.INTER_CUBIC)
    perem = np.clip(cv2.distanceTransform((hatar < 2).astype(np.uint8), cv2.DIST_L2, 5) / 22, 0, 1) * 255; ment('terkep_t.webp', np.stack([blur(be.astype(f4), 1.6) * 255, perem, r8], -1), 97)
    foltok = lambda sz: blur(np.array([[0, 0, 0]] + [[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in sz], f4)[np.minimum(ID, len(sz))], 1.3); bel = blur((ID > 0).astype(f4), 1.6)
    for n, sz in (('e', J['elott']), ('u', J['utan'])): ment(f'terkep_{n}.webp', foltok(sz), 95)

if 'targy' in CSAK:
    for a, b, n, q in (('wt_diff', 'asztal_a', 4096, 90), ('wt_nor_gl', 'asztal_n', 4096, 90), ('wt_arm', 'asztal_r', 2048, 88), ('cs_diff', 'tarto_a', 2048, 90), ('cs_nor_gl', 'tarto_n', 2048, 92), ('cs_arm', 'tarto_r', 2048, 88)): k = cv2.imread(PH + a + '.jpg'); ment(b + '.webp', k if k.shape[0] == n else cv2.resize(k, (n, n), interpolation=cv2.INTER_AREA), q)
    shutil.copyfile(PH + 'cellar.hdr', KI + 'pince.hdr'); j = json.load(open(PH + 'cs.gltf')); B = open(PH + 'wooden_candlestick.bin', 'rb').read(); ac, bv = j['accessors'], j['bufferViews']; be = lambda i, t, n: np.frombuffer(B, t, ac[i]['count'] * n, bv[ac[i]['bufferView']].get('byteOffset', 0) + ac[i].get('byteOffset', 0))
    P, N, U = be(0, '<f4', 3), be(1, '<f4', 3), be(2, '<f4', 2); I = be(3, '<u4' if ac[3]['componentType'] == 5125 else '<u2', 1).astype('<u4'); open(KI + 'tarto.bin', 'wb').write(np.array([P.size // 3, I.size], '<u4').tobytes() + P.tobytes() + np.round(N * 127).astype('i1').tobytes() + b'\0' * (-N.size % 4) + U.tobytes() + I.tobytes()); print('tarto.bin', os.path.getsize(KI + 'tarto.bin') // 1024, 'kB', P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0))
