"""Jelző viaszpecsétek azoknak, akikről nincs korabeli kép. NEM valódi pecsétek másolatai: nincs rajtuk felirat, csak a tisztség jele.
Kimenet: web/public/m/kep/jel_*.webp (pecsét) és web/public/m/anyag/dombor_*.webp (magasságtérkép a 3D asztalhoz)."""
import os
import numpy as np, cv2
f4 = np.float32; N = 640; C = N // 2
KI = 'web/public/m/kep/'; KA = 'web/public/m/anyag/'; os.makedirs(KI, exist_ok=True); os.makedirs(KA, exist_ok=True)
yy, xx = np.mgrid[0:N, 0:N].astype(f4); r = np.hypot(xx - C, yy - C); a = np.arctan2(yy - C, xx - C)
def P(*p): return np.array([[C + x, C + y] for x, y in p], np.int32)
def vonal(m, pts, v, zart=False): cv2.polylines(m, [P(*pts)], zart, 255, v, cv2.LINE_AA)
def tolt(m, pts): cv2.fillPoly(m, [P(*pts)], 255, cv2.LINE_AA)
def kor(m, x, y, R, v=-1): cv2.circle(m, (C + x, C + y), R, 255, v, cv2.LINE_AA)
def pasztorbot(m):   # érsek
    vonal(m, [(0, 150), (0, -60)], 16)
    t = np.linspace(np.pi, -np.pi * 1.25, 60); R = np.linspace(58, 14, 60)
    vonal(m, [(int(50 + np.cos(k) * q - 0), int(-68 - np.sin(k) * q)) for k, q in zip(t, R)], 14); kor(m, 0, -56, 15)
def mitra(m):        # kalocsai érsek
    tolt(m, [(-88, 50), (-104, -30), (0, -140), (104, -30), (88, 50)]); k = np.zeros_like(m); vonal(k, [(0, -110), (0, 44)], 12); vonal(k, [(-90, 18), (90, 18)], 10); m[k > 0] = 90
    vonal(m, [(-44, 66), (-58, 146)], 22); vonal(m, [(44, 66), (58, 146)], 22)
def kard(m):         # nádor
    tolt(m, [(-13, -60), (13, -60), (8, 130), (0, 152), (-8, 130)]); vonal(m, [(-66, -62), (66, -62)], 18); vonal(m, [(0, -66), (0, -118)], 14); kor(m, 0, -130, 18)
def torony(m):       # bán, várak ura
    tolt(m, [(-66, 130), (-56, -50), (56, -50), (66, 130)])
    for x in (-58, -20, 18): tolt(m, [(x - 6, -48), (x - 6, -96), (x + 22, -96), (x + 22, -48)])
    k = np.zeros_like(m); cv2.ellipse(k, (C, C + 88), (22, 40), 0, 180, 360, 255, -1); cv2.rectangle(k, (C - 22, C + 88), (C + 22, C + 130), 255, -1); m[k > 0] = 70
def kulcs(m):        # tárnokmester
    kor(m, 0, -86, 46, 18); vonal(m, [(0, -40), (0, 140)], 18); vonal(m, [(0, 128), (54, 128)], 20); vonal(m, [(0, 88), (40, 88)], 18)
def templomos(m):    # talpas kereszt
    for k in range(4):
        q = np.array([(-16, -14), (-58, -134), (58, -134), (16, -14)], f4); s, c = np.sin(k * np.pi / 2), np.cos(k * np.pi / 2)
        tolt(m, [(int(x * c - y * s), int(x * s + y * c)) for x, y in q])
    kor(m, 0, 0, 24)
def kapu(m):         # városi követ, kereskedő, bárki más: üres pecsét
    vonal(m, [(-70, 0), (70, 0)], 10); vonal(m, [(0, -70), (0, 70)], 10)
def kettoskereszt(m):  # királyi ház
    vonal(m, [(0, -136), (0, 110)], 20); vonal(m, [(-46, -86), (46, -86)], 18); vonal(m, [(-72, -30), (72, -30)], 20); cv2.ellipse(m, (C, C + 146), (94, 40), 0, 180, 360, 255, -1)
def liliom(m):       # királyné
    tolt(m, [(0, -140), (30, -70), (14, 40), (-14, 40), (-30, -70)]); vonal(m, [(-16, 24), (-70, -50), (-104, -20), (-84, 20)], 20); vonal(m, [(16, 24), (70, -50), (104, -20), (84, 20)], 20); vonal(m, [(-56, 52), (56, 52)], 20); vonal(m, [(0, 52), (0, 130)], 24)
def korona(m):       # cár
    tolt(m, [(-100, 70), (-112, -70), (-52, -10), (0, -110), (52, -10), (112, -70), (100, 70)]); vonal(m, [(-96, 104), (96, 104)], 20)
    for x, y in ((-112, -84), (0, -126), (112, -84)): kor(m, x, y, 16)
def kalap(m):        # bíboros követ: utazókalap és kereszt
    cv2.ellipse(m, (C, C - 40), (124, 30), 0, 0, 360, 255, -1); cv2.ellipse(m, (C, C - 50), (60, 54), 0, 180, 360, 255, -1); vonal(m, [(0, 20), (0, 146)], 18); vonal(m, [(-44, 62), (44, 62)], 18)
def merleg(m):       # nádor, bírói mérleg
    vonal(m, [(0, -130), (0, 120)], 16); vonal(m, [(-100, -90), (100, -90)], 14); vonal(m, [(-60, 132), (60, 132)], 20)
    for x in (-100, 100): vonal(m, [(x, -90), (x - 34, 6), (x + 34, 6), (x, -90)], 7); cv2.ellipse(m, (C + x, C + 6), (42, 26), 0, 0, 180, 255, -1)
def kurt(m):         # a hangos ellenzék
    t = np.linspace(.15 * np.pi, 1.05 * np.pi, 40)
    for i, k in enumerate(t): kor(m, int(np.cos(k) * 92), int(np.sin(k) * 92 - 20), int(34 - i * .55))
    vonal(m, [(40, 10), (124, 66)], 14)
def lovagkereszt(m): # német lovagrend: egyenes szárú kereszt
    vonal(m, [(0, -136), (0, 136)], 40); vonal(m, [(-110, -20), (110, -20)], 40); k = np.zeros_like(m); vonal(k, [(0, -120), (0, 120)], 14); vonal(k, [(-94, -20), (94, -20)], 14); m[k > 0] = 100
def vandorbot(m):    # szegényen járó követ
    vonal(m, [(-40, 146), (24, -110)], 16); kor(m, 28, -124, 18); vonal(m, [(4, -36), (66, -18)], 12); tolt(m, [(50, -26), (92, -16), (98, 40), (44, 34)])
JEL = dict(janos=pasztorbot, bertold=mitra, gyula=kard, bank=torony, denes=kulcs, ponc=templomos, mas=kapu, kiraly=kettoskereszt, jolanta=liliom, aszen=korona, pelagius=kalap, miklos=merleg, tivadar=kurt, salza=lovagkereszt, akonc=vandorbot)
rng = np.random.default_rng(3)
def zaj(n): return cv2.resize(rng.random((n, n), dtype=f4), (N, N), interpolation=cv2.INTER_CUBIC)
for i, (nev, f) in enumerate(JEL.items()):
    m = np.zeros((N, N), np.uint8); f(m)
    d = cv2.distanceTransform((m > 60).astype(np.uint8), cv2.DIST_L2, 5); dom = np.sqrt(np.clip(d / 12, 0, 1)) * (.55 + .45 * m / 255.)
    for R in (206, 176): dom = np.maximum(dom, np.exp(-((r - R) / 4) ** 2) * .55)
    gy = np.exp(-(((r - 191) / 6) ** 2)) * np.clip(np.cos(a * 60) * 1.6, 0, 1); dom = np.maximum(dom, gy * .7)
    dom *= 1 - .45 * np.clip((zaj(7) - .55) * 3, 0, 1)         # kopott, rosszul nyomott részek
    cv2.imwrite(KA + f'dombor_{nev}.webp', (np.clip(dom, 0, 1) * 255).astype(np.uint8)[C - 230:C + 230, C - 230:C + 230], [cv2.IMWRITE_WEBP_QUALITY, 90])
    szel = 262 * (1 + .035 * np.sin(a * 3 + i * 2) + .025 * np.sin(a * 5 + i) + .015 * np.sin(a * 11 + i * 3))
    q = r / szel
    H = dom * 15 + 26 * np.exp(-((q - .93) / .07) ** 2) * (1 + .3 * np.sin(a * 4 + i)) + (zaj(28) - .5) * 5 + (zaj(120) - .5) * 1.6
    H *= np.sqrt(np.clip((1 - q) / .1, 0, 1)); H = cv2.GaussianBlur(H.astype(f4), (0, 0), 1.6)
    gx, gyy = cv2.Sobel(H, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(H, cv2.CV_32F, 0, 1) / 8
    n = np.dstack([-gx, -gyy, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-.55, -.65, .55], f4); L /= np.linalg.norm(L); hv = L + np.array([0, 0, 1], f4); hv /= np.linalg.norm(hv)
    dif = np.clip(n @ L, 0, 1); sp = np.clip(n @ hv, 0, 1) ** 38
    ao = np.clip(1 - (cv2.GaussianBlur(H, (0, 0), 9) - H) / 16, .45, 1.15)
    alap = np.array([17, 20, 106], f4) * (0.85 + .3 * zaj(9))[..., None]          # BGR vörös viasz
    kep = alap * (.24 + 1.05 * dif * ao)[..., None] + np.array([120, 150, 225], f4) * (sp * .55)[..., None]
    alfa = np.clip((1 - q) * szel / 2.2, 0, 1) * 255
    cv2.imwrite(KI + f'jel_{nev}.webp', cv2.resize(np.dstack([np.clip(kep, 0, 255), alfa]).astype(np.uint8), (320, 320), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 90])
