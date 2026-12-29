"""Arcok, bábuk és jelenetképek kivágása a korabeli képekből. Csak vág és kicsinyít: nem nagyít, nem élesít, nem rajzol át.
Használat: python scripts/kepek_1241.py [ellenorzo.jpg]"""
import cv2, glob, json, os, sys, numpy as np
B = 'tatarjaras-csomag/adatok/kepek/'; KI = 'web/public/m/arc/'; os.makedirs(KI, exist_ok=True)
L = {x['id'][:2]: x for x in json.load(open(B + 'licencek.json'))}
# azonosító: kép, kivágás (bal, fent, jobb, lent arányban), róla készült-e
ARC = {'bela': ('01', .42, .08, .78, .46, 1), 'maria': ('02', .3, .25, .7, .75, 0), 'batu': ('76', .2, .18, .5, .62, 1), 'szubeetej': ('17', .15, 0, .85, .58, 1), 'kadan': ('18', .3, .04, .78, .72, 0),
 'bocsek': ('23', .28, 0, .6, .62, 0), 'orda': ('27', .28, .03, .62, .70, 0), 'kotony': ('40', .2, 0, .9, .61, 0), 'frigyes': ('32', .2, .17, .8, .92, 1), 'kalman': ('42', .36, .2, .70, .9, 0), 'denes': ('04', .05, .25, .42, .7, 0),
 'ugrin': ('43', .3, .13, .6, .42, 0), 'matyas': ('36', .55, .1, 1, .43, 0), 'posa': ('03', .62, .2, .97, .74, 0), 'nyugat': ('04', .72, .3, .97, .62, 0), 'szaszok': ('42', .68, 0, .92, .5, 0), 'tarnok': ('12', .02, .48, .46, .95, 0)}
JEL = {'tanacs': ('02', 0, 0, 1, 1), 'kunok': ('06', .17, .07, .54, .38), 'kijev': ('26', 0, 0, 1, 1), 'denes': ('03', 0, .12, 1, 1), 'ugrin': ('43', .1, .1, .87, .45), 'szokott': ('10', 0, .0, 1, 1), 'frigyes': ('32', .1, .08, .92, .92), 'futas': ('27', 0, 0, 1, 1), 'csata': ('44', .1, .05, .85, .44), 'ostrom': ('20', 0, 0, 1, 1),
 # minden jelenetnek saját képe van: egymás után ugyanaz nem térhet vissza
 'pest': ('46', 0, 0, 1, 1), 'csata1': ('29', 0, .08, 1, 1), 'csata2': ('23', 0, 0, 1, 1), 'csata3': ('45', .1, .46, .88, .84), 'keres': ('45', .1, .06, .88, .46), 'keres2': ('44', .1, .46, .88, .84), 'megtagad': ('43', .1, .46, .88, .84), 'kan': ('76', 0, 0, 1, 1), 'menekultek': ('09', 0, 0, 1, 1), 'jeg': ('19', 0, 0, 1, 1), 'sziget': ('47', 0, 0, 1, 1), 'kivonulas': ('56', 0, 0, 1, 1), 'hazater': ('57', 0, 0, 1, 1), 'varurak': ('53', 0, 0, 1, 1), 'halics': ('42', 0, 0, 1, 1), 'lajta': ('04', 0, .22, 1, 1), 'kunvissza': ('07', 0, .1, 1, .82), 'johannita': ('52', 0, 0, 1, 1), 'ellenajanlat': ('35', 0, 0, 1, 1), 'igeret': ('11', 0, 0, 1, 1), 'hainburg': ('54', 0, 0, 1, 1),
 'erzsebet': ('38', .02, .02, .33, .98), 'fogadalom': ('38', 0, 0, 1, 1), 'rosszpenz': ('12', 0, 0, 1, 1),
 # a teljes hadjárat jelenetei
 'level': ('24', 0, 0, 1, .5), 'szekek': ('05', 0, 0, 1, 1), 'kunbe': ('40', 0, 0, 1, 1), 'foldker': ('61', 0, 0, 1, 1), 'vetes': ('06', .08, .04, .6, .4), 'megteres': ('55', 0, 0, 1, 1), 'kettore': ('13', 0, 0, 1, 1), 'rusz': ('18', 0, 0, 1, 1), 'pereg': ('08', 0, 0, 1, 1), 'uthaza': ('50', 0, 0, 1, 1), 'margit': ('39', 0, 0, 1, 1), 'budahegy': ('46', 0, 0, 1, 1), 'so': ('12', 0, 0, 1, 1), 'fegyver': ('43', .08, .05, .92, .5), 'eskutetel': ('04', 0, 0, 1, 1), 'kiralyfi': ('47', 0, 0, 1, 1), 'hodolat': ('34', 0, 0, 1, 1), 'kincstar': ('14', 0, 0, 1, 1), 'kompok': ('10', 0, 0, 1, 1), 'ehinseg': ('56', 0, 0, 1, 1), 'rabok': ('27', 0, 0, 1, 1), 'telepes': ('53', 0, 0, 1, 1), 'kronika': ('09', 0, 0, 1, 1), 'varosjog': ('13', 0, 0, 1, 1), 'titok1': ('11', 0, 0, 1, 1), 'titok2': ('02', .05, .1, .95, .9), 'haditanacs': ('30', 0, 0, 1, 1), 'gyoztesar': ('45', .1, .06, .88, .46), 'kunhos': ('01', 0, 0, 1, 1), 'eskud': ('51', 0, 0, 1, 1), 'eskuter': ('36', 0, 0, 1, .54), 'ketur': ('75', 0, .03, 1, .8)}
# pecsétek, érmék (cim_) és uralkodók (ur_): kutatas/cimerek_1241.md. Az utolsó szám itt is: róla készült-e.
CIM = {'magyar': ('61', .2, .2, .8, .86), 'ausztria': ('62', .4, .17, .86, .57), 'cseh': ('63', .37, .23, .73, .62), 'lengyel': ('64', .49, .45, .81, .77), 'velence': ('67', 0, 0, .49, 1), 'szerbia': ('68', 0, 0, .49, 1), 'bulgaria': ('70', 0, 0, 1, 1), 'bosznia': ('71', .12, .08, .86, .92), 'csaszar': ('72', .51, 0, 1, 1), 'papa': ('74', 0, .03, .45, .95)}
UR = {'ausztria': ('32', .2, .17, .8, .92, 1), 'cseh': ('37', 0, 0, 1, 1, 1), 'lengyel': ('31', .3, .05, .62, .55, 1), 'lengyel2': ('65', .38, .1, .78, .68, 1), 'halics': ('66', .2, .02, .8, .55, 1), 'velence': ('67', .07, .12, .24, .9, 1), 'szerbia': ('69', .1, .1, .9, .75, 1), 'bulgaria': ('70', .25, .2, .55, .85, 1), 'csaszar': ('33', .18, 0, .8, .62, 1), 'papa': ('75', .1, 0, .9, .95, 1), 'erzsebet': ('38', .02, .02, .33, .98, 1), 'kinga': ('39', .36, .2, .8, .52, 1), 'istvan': ('05', .1, .1, .92, .7, 1), 'papa2': ('36', .35, .13, .66, .47, 1)}
def olvas(n):
    f = glob.glob(B + n + '_*')[0]; im = cv2.imdecode(np.fromfile(f, np.uint8), 1); g = glob.glob(B + 'nagy/' + n + '.*')
    # ha ugyanaz a felvétel nagyobb méretben is megvan (scripts/nagyobb_kepek.py), abból vágunk
    if g: n_ = cv2.imdecode(np.fromfile(g[0], np.uint8), 1); a, b = im.shape[1] / im.shape[0], n_.shape[1] / n_.shape[0]; return n_ if abs(a / b - 1) < .01 else im
    return im
def vag(im, r): h, w = im.shape[:2]; return im[int(r[1]*h):int(r[3]*h), int(r[0]*w):int(r[2]*w)]
def kicsi(im, m): s = min(1, m / max(im.shape[:2])); return cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA) if s < 1 else im
adat, sor = {}, []
for cs, m, T in (('arc', 800, ARC), ('jel', 2560, JEL), ('cim', 640, CIM), ('ur', 800, UR)):
    for k, v in T.items():
        if v[0] not in L or not glob.glob(B + v[0] + '_*'): print('HIÁNYZIK', cs, k, v[0]); continue
        im = kicsi(vag(olvas(v[0]), v[1:5]), m); cv2.imwrite(f'{KI}{cs}_{k}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 88])
        x = L[v[0]]; adat[f'{cs}_{k}'] = {'kep': x['id'], 'mit': x['mit'], 'keszult': x['keszult'], 'szerzo': x['szerzo'].replace('Unknown authorUnknown author', '').replace('неизвестен/unknown', ''), 'licenc': x['licenc'], 'lap': x['lap'], 'rola': bool(v[5]) if cs in ('arc', 'ur') else False}; adat[f'{cs}_{k}'].update({'mit_en': x['mit_en']} if x.get('mit_en') else {})
        c = np.zeros((300, 300, 3), np.uint8); r = kicsi(im, 270); c[:r.shape[0], :r.shape[1]] = r; cv2.putText(c, f'{cs}_{k} {im.shape[1]}x{im.shape[0]}', (4, 294), 0, .5, (255, 255, 255), 1); sor.append(c)
json.dump(adat, open('adatok/kepek_1241.json', 'w'), ensure_ascii=False, indent=1)
# a LICENCEK.md képtáblája mindig ebből készül: ami a játékban van, az ott van
F = open('LICENCEK.md', encoding='utf8').read(); a = F.index('|---|---|---|---|---|\n') + 22; b = F.index('\n\n', a); sorok = {}
for x in adat.values(): sorok[x['kep']] = f"| {x['mit']} | {x['keszult']} | {x['szerzo'] or 'ismeretlen'} | {x['licenc']} | [Commons]({x['lap'].replace('(', '%28').replace(')', '%29')}) |"
open('LICENCEK.md', 'w', encoding='utf8').write(F[:a] + '\n'.join(sorok[k] for k in sorted(sorok)) + F[b:])
while len(sor) % 7: sor.append(np.zeros((300, 300, 3), np.uint8))
if len(sys.argv) > 1: cv2.imwrite(sys.argv[1], np.vstack([np.hstack(sor[i:i+7]) for i in range(0, len(sor), 7)]))
