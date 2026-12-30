// SPDX-License-Identifier: AGPL-3.0-only
/** Amit a játékos a döntés előtt megkérdezhet: mennyi az esély, meddig tart az út, meddig marad az úr. Semmit nem változtat az állapoton. */
import { AR, HAGO_KAPUK, KIRALY, KOROK, KOTONY, OSZLOPOK, SZAM, SZOMSZED, TARTOMANYOK, URAK, hatar, korAdat } from './adat';
import type { Army, GameState, PlayerId } from '../engine/types';
import { csataEsely } from './harc';
import { varhatoPenz } from './kor';
import { levelSzerint } from './level';
import { hazaUt, hazaer, kiteres, seregUt, tilt } from './lepes';
import type { Kiteres } from './lepes';
import { applyAction } from '../engine/actions';
import { jozan, type Szo } from './jozan';
import { ORSZAG, kerTilt, kertFold } from './kulhon';
import { BEL } from './adat';
import { db, elfogEsely, eloSereg, esely, evszak, fazis, feltetel, jobbPart, jonne, k, kedv, kiralyiHad, latott, oszlopa, otthona, partos, tatarJarhat, tatarok, ut, vedok, veszely } from './szabaly';
import type { KerId, OrszagId, Oszlop } from './tipus';

/** Egy tatár had úgy, ahogy a király tudja: a látott szám, a levélé, vagy az induláskor mondott erő. */
export function ismert(s: GameState, a: Army): { had: Army; becsles: boolean } {
  const n = latott(s, a)?.n; if (n != null) return { had: a, becsles: false };
  const o = oszlopa(s, a.id), alap = OSZLOPOK.find((x) => x.id === o?.id), l = o && alap ? (o.fo === a.id ? alap.fo : alap.portya) : [], m = levelSzerint(s, a.id) ?? Math.max(1, l.length), minta = a.units[0]!;
  return { had: { ...a, units: Array.from({ length: m }, (_, i) => ({ ...minta, type: l[Math.floor(i / m * l.length)] ?? minta.type })) }, becsles: true };
}
export interface Ok2 { id: string; jo: boolean; n?: number; ki?: PlayerId }
export interface Segito { ki: PlayerId; n: number; kor: number }
export interface Tamadasterv { /** Ha ott maradsz: hány csapat csaphat le rád a szomszédból még ebben a körben, és mekkora eséllyel vernek meg. */ utana: { n: number; esely: number } | null; hova: number; esely: number; becsles: boolean; kiter: Kiteres; mieink: Army[]; ovek: Army[]; vesztnk: number; okok: Ok2[]; segit: Segito[] }
/** Kik csapnának le együtt ide, ha ez az oszlop támad? Az országban a szomszédos főseregek külön vonulnak, de együtt ütnek (ugyanaz a szabály, mint a hordánál). */
function egyuttUt(s: GameState, o: Oszlop, hova: number): Army[] {
  const a = eloSereg(s, o.fo)!, p = eloSereg(s, o.portya), bel = TARTOMANYOK[a.province]!.bel, l = p && (!bel || p.province === hova || p.province === a.province) ? [a, p] : [a]; if (!bel) return l;
  for (const x of k(s).horda.oszlopok) { const b = eloSereg(s, x.fo); if (x !== o && b && !x.elment && x.megtorpan < 1 && TARTOMANYOK[b.province]!.bel && (b.province === hova || (SZOMSZED[hova]!.includes(b.province) && tatarJarhat(s, b.province, hova, false)))) l.push(b); }
  return l;
}
/** Hány másik oszlop jönne ezzel együtt? */
const tarsak = (s: GameState, o: Oszlop, had: Army[]): number => had.filter((a) => { const x = oszlopa(s, a.id); return x && x.id !== o.id && x.fo === a.id; }).length;
/** Az állapot úgy, mintha a király és serege már `hova` tartományban állna. */
function odaleptetve(s: GameState, hova: number): GameState { const m = structuredClone(s); k(m).kiraly.hol = hova; for (const a of kiralyiHad(s)) m.armies[a.id]!.province = hova; return m; }
/** A legrosszabb csapás, amit a szomszédból ott kaphat. `kozel`: aki már ott van, és elvonulva visszajöhet. */
function csapas(m: GameState, hova: number, kozel: Army[] = []): { esely: number; ki: Oszlop | null; n: number; tobben: number } {
  let r: { esely: number; ki: Oszlop | null; n: number; tobben: number } = { esely: 0, ki: null, n: 0, tobben: 0 }; const v = vedok(m, hova);
  for (const o of k(m).horda.oszlopok) {
    const a = eloSereg(m, o.fo); if (!a || o.elment || !TARTOMANYOK[a.province]!.bel || !SZOMSZED[hova]!.includes(a.province) || !tatarJarhat(m, a.province, hova, false)) continue;
    const had = [...egyuttUt(m, o, hova).filter((x) => x.province !== hova), ...kozel], lat = had.map((x) => ismert(m, x).had), e = v.length ? esely(m, lat, v, hova, feltetel(m, true, a.province, hova, { kiralyi: true, batu: o.id === 'batu' }), 80).esely : 1; if (e > r.esely) r = { esely: e, ki: o, n: db(lat), tobben: tarsak(m, o, had) };
  }
  return r;
}
/** A támadás esélye és három legfontosabb oka; mindig van szám, legfeljebb becslés. */
export function tamadasTerv(s: GameState, hova: number): Tamadasterv | null {
  const q = k(s), h = q.kiraly.hol, had = kiralyiHad(s), t = tatarok(s, hova); if (!t.length || !had.length) return null;
  const o = oszlopa(s, t[0]!.id), i = t.map((a) => ismert(s, a)), ovek = i.map((x) => x.had), fo = !!o && t.some((a) => a.id === o.fo), f = feltetel(s, false, h, hova, { kiralyi: true, batu: o?.id === 'batu' && fo }), e = esely(s, had, ovek, hova, f, 120), okok: Ok2[] = [], a = TARTOMANYOK[hova]!;
  if (f.folyon) okok.push({ id: 'folyon', jo: false });
  if (['meadow', 'moor'].includes(a.terep)) okok.push({ id: 'nyilt', jo: false }); else okok.push({ id: a.terep === 'forest' ? 'erdo' : 'hegyes', jo: true });
  if (o?.id === 'batu' && fo) okok.push({ id: 'szubeetej', jo: false }); const kun = had.find((x) => x.owner === KOTONY); if (kun) okok.unshift({ id: 'kunVeled', jo: true, ki: KOTONY, n: kun.units.length });
  if (db(had) >= db(ovek) * 1.6) okok.unshift({ id: 'tobben', jo: true, n: db(had) - db(ovek) }); else if (db(ovek) > db(had)) okok.unshift({ id: 'kevesebben', jo: false, n: db(ovek) - db(had) });
  if (q.allas === 'roham') okok.push({ id: 'rohamra', jo: true });
  const segit = Object.entries(q.urak).flatMap(([u, x]): Segito[] => { const sereg = eloSereg(s, x.sereg); return x.el && sereg && x.cel !== null && sereg.province !== h ? [{ ki: +u, n: sereg.units.length, kor: korokIg(s, sereg.province, x.cel) ?? 99 }] : []; }).filter((x) => x.kor < 99).sort((x, y) => x.kor - y.kor);
  const kiter = kiteres(s, hova, t, e.esely), cs = csapas(odaleptetve(s, hova), hova, kiter.esely > .5 ? t : []);
  return { hova, utana: cs.ki ? { n: cs.n, esely: cs.esely } : null, esely: e.esely, becsles: i.some((x) => x.becsles), kiter, mieink: had, ovek, vesztnk: e.tamVeszt, okok: okok.slice(0, 3), segit };
}
/** Hány kör alatt ér oda egy úr hada? 0: már ott van. Null: nincs út. */
export function korokIg(s: GameState, a: number, b: number): number | null { if (a === b) return 0; const l = ut(s, a, b); if (!l) return null; let m = l.length, n = 0; while (m > 0 && n < 30) { m -= korAdat(s.turn + n).tempo; n++; } return n; }

/** Hány kör alatt ér oda a király serege? Ő körönként egy tartományt lép, az urak hada gyorsabb. Null, ha nem vezet oda út. */
export function kiralyKorok(s: GameState, hova: number): number | null { if (k(s).kiraly.hol === hova) return 0; const u = seregUt(s, hova); return u ? u.length + (tilt({ ...s, k1241: { ...k(s), jelenetek: [] } } as GameState, { t: 'mozog', hova: u[0]! }) ? 1 : 0) : null; }

/** Hány körre elég a királyi seregnek az élelem ott, ahol áll? 0: a kör végén elszéled egy csapat. Null, ha most nem fogyaszt (kis had, vagy évszakos körök). */
export function elelemIg(s: GameState): number | null { const q = k(s), t = q.t[q.kiraly.hol]!; return evszak(s) || db(kiralyiHad(s)) < 5 ? null : t.elelem + t.raktar; }

/** Hová vigye a sereget, ha itt elfogyott az élelem? Oda, ahol most odaérhet, nincs tatár a közelben, és a legtöbb az élelem. */
export function elelemHova(s: GameState): number | null {
  const q = k(s), h = q.kiraly.hol, kaja = (p: number): number => q.t[p]!.elelem + q.t[p]!.raktar, veszely = (p: number): number => SZOMSZED[p]!.filter((x) => tatarok(s, x).length).length;
  return SZOMSZED[h]!.filter((p) => BEL.includes(p) && kaja(p) > 0 && !tatarok(s, p).length && !tilt(s, { t: 'mozog', hova: p })).sort((a, b) => veszely(a) - veszely(b) || kaja(b) - kaja(a))[0] ?? null;
}
export interface Hivott { ki: PlayerId; n: number; mind: number; kor: number | null; baj: 'otthonBaj' | 'haragszik' | 'nemHiszi' | null }
/** Ha ide hívnád őket: ki mennyivel jön, mikorra, és kinek van más baja. */
export function hivottak(s: GameState, hova: number): Hivott[] {
  const q = k(s); return [...URAK, ...(q.kunok === 'vendeg' || q.kunok === 'veled' ? [KOTONY] : [])].filter((u) => q.urak[u]!.el).map((u) => { const x = q.urak[u]!, van = eloSereg(s, x.sereg), j = jonne(s, u), honnan = van?.province ?? otthona(s, u), kor = korokIg(s, honnan, hova); return { ki: u, n: van ? van.units.length : j.db, mind: van ? van.units.length : j.mind, kor, baj: van ? null : j.otthonBaj ? 'otthonBaj' as const : kedv(s, u) < -8 ? 'haragszik' as const : x.hisz < 35 ? 'nemHiszi' as const : null }; }).sort((a, b) => b.n - a.n);
}
/** Meddig marad együtt a tábor? `urak`: aki menni készül, és hány kör múlva. `zsold`: ennyi márka körönként, `penz`: ennyi körre elég. */
export function taborIdo(s: GameState): { zsold: number; penz: number | null; urak: { ki: PlayerId; kor: number }[] } {
  const q = k(s), n = db(kiralyiHad(s)) * SZAM.zsold, valt = varhatoPenz(s);
  const urak = Object.entries(q.urak).flatMap(([u, x]) => { const a = eloSereg(s, x.sereg); return x.el && a && x.cel === null && a.province === q.kiraly.hol && kedv(s, +u) < -10 ? [{ ki: +u, kor: Math.max(1, 2 - x.var) }] : []; }).sort((a, b) => a.kor - b.kor);
  return { zsold: n, penz: valt >= 0 ? null : penzIdo(s), urak };
}
/** Mi lenne, ha a tatár most ezen a helyen támadna a királyra? A hágónál az is kiderül, visszafordul-e. */
export function helyJoslat(s: GameState): { /** ennyi másik oszlop jöhet vele együtt */ tobben: number; o: Oszlop; mi: 'fordul' | 'kerdes' | 'attor'; tartas: number; n: number; hago: boolean } | null {
  const q = k(s), h = q.kiraly.hol, v = vedok(s, h); if (!v.length) return null; const hago = HAGO_KAPUK.includes(h);
  const jo = q.horda.oszlopok.filter((o) => { const a = eloSereg(s, o.fo); return a && !o.elment && (TARTOMANYOK[a.province]!.bel ? SZOMSZED[h]!.includes(a.province) : hago); }); if (!jo.length) return null;
  const l = jo.map((o) => { const a = eloSereg(s, o.fo)!, l0 = egyuttUt(s, o, h), had = l0.map((x) => ismert(s, x).had), honnan = TARTOMANYOK[a.province]!.bel ? a.province : (SZOMSZED[h]!.find((x) => hatar(x, h) === 'hago') ?? a.province); return { o, tobben: tarsak(s, o, l0), celja: o.kapu === h, e: esely(s, had, v, h, feltetel(s, true, honnan, h, { kiralyi: kiralyiHad(s).length > 0, batu: o.id === 'batu' }), 120).esely }; }).sort((x, y) => Number(y.celja) - Number(x.celja) || y.e - x.e)[0]!;
  return { o: l.o, tobben: l.tobben, mi: l.e < .42 ? 'fordul' : l.e < .55 ? 'kerdes' : 'attor', tartas: 1 - l.e, n: db(v), hago };
}
/** Hova illik beásni magát? Folyónál az átkelőt őrzi, máshol szoros tábort ver. */
export const beasas = (s: GameState): 'orseg' | 'tabor' => { const h = k(s).kiraly.hol; return !HAGO_KAPUK.includes(h) && (partos(h, 'tisza') || partos(h, 'duna')) ? 'orseg' : 'tabor'; };
/** Mennyi az esély a csata három válasza után? Ahol rejtett dolog dönt, ott a két lehetséges szám van. */
export function csataEselyek(s: GameState): ([number] | [number, number])[] {
  const q = k(s), c = q.csata; if (!c) return []; const p = (m: number, bek = c.bek): number => { const r = { ...s, k1241: { ...q, csata: { ...c, mult: c.mult * m, bek } } } as GameState; return csataEsely(r); }, folyo = ['duna', 'tisza'].includes(hatar(c.honnan, c.hol) ?? ''), terep = TARTOMANYOK[c.hol]!.terep;
  if (c.terv.length === 0) { const m1 = folyo && !c.tatarTamadt ? .84 : ['meadow', 'moor', 'hills'].includes(terep) ? 1.12 : .94; return [[p(c.tatarTamadt ? 1.08 : .98)], folyo && !c.tatarTamadt ? [p(m1)] : [p(.84), p(m1)], [p(c.tatarTamadt ? 1.02 : .95, false)]]; }
  return [[p(.78), p(1.22)], [p(1.03)], [p(1.05), p(1.12)]];
}


/** Egy tartomány a kijelölt sereg szemével. `jo`: ebben a körben odaér; `ut`: `kor` kör múlva; `tamad`: ellenség áll ott, `esely` az esély; `nem`: az ok kulcsa. */
export interface Cel { f: 'jo' | 'ut' | 'tamad' | 'nem'; kor?: number; esely?: number; becsles?: boolean; ok?: string }
/** Hová mehet ez a had? `ki` null: a király. Minden tartományra ad választ, hogy a szürke mező is megmondhassa, miért nem. */
export function celok(s: GameState, ki: PlayerId | null): Map<number, Cel> {
  const q = k(s), r = new Map<number, Cel>(), h = q.kiraly.hol, sereg = eloSereg(s, q.kiraly.sereg), nem = (p: number, ok: string): void => { r.set(p, { f: 'nem', ok }); };
  for (let p = 0; p < TARTOMANYOK.length; p++) {
    if (ki !== null) {
      const x = q.urak[ki], van = eloSereg(s, x?.sereg ?? null), honnan = van?.province ?? otthona(s, ki); if (p === honnan) continue; const t = tilt(s, { t: 'urKuld', ur: ki, hova: p }); if (t) { nem(p, t === 'k.nemOrszag' ? 'k.hataronTul' : t); continue; }
      if (tatarok(s, p).length) { nem(p, 'k.urNemTamad'); continue; } const n = korokIg(s, honnan, p); if (n === null) nem(p, 'k.nincsUt'); else r.set(p, { f: n <= 1 ? 'jo' : 'ut', kor: n }); continue;
    }
    if (p === h) continue; const szom = SZOMSZED[h]!.includes(p);
    if (!sereg) { const t = tilt(s, { t: 'kiralyMegy', hova: p }); if (t) nem(p, t); else r.set(p, { f: 'jo', kor: 1 }); continue; }
    if (!TARTOMANYOK[p]!.bel) { nem(p, 'k.hataronTul'); continue; }
    if (tatarok(s, p).length) { const t = szom ? tilt(s, { t: 'mozog', hova: p }) : 'k.elobbMelle', e = t ? null : tamadasTerv(s, p); if (e) r.set(p, { f: 'tamad', esely: e.esely, becsles: e.becsles }); else nem(p, t ?? 'k.nincsUt'); continue; }
    if (szom && !tilt(s, { t: 'mozog', hova: p })) { r.set(p, { f: 'jo', kor: 1 }); continue; }
    const t = tilt(s, { t: 'utba', hova: p }), kozvetlen = szom ? tilt(s, { t: 'mozog', hova: p }) : null; if (t || kozvetlen === 'k.nincsUt') { const u = t ? null : seregUt(s, p); if (!u) { nem(p, kozvetlen ?? t!); continue; } }
    r.set(p, { f: 'ut', kor: kiralyKorok(s, p)! });
  }
  return r;
}
/** Veszélybe kerül-e a király, ha ide lép? A legnagyobb ismert esély, amivel ott megverhetik (0–1), és hogy ki. */
export function lepesVeszely(s: GameState, hova: number): { esely: number; ki: Oszlop | null; tobben: number; elfog: number } {
  if (tatarok(s, hova).length) return { esely: 0, ki: null, tobben: 0, elfog: 0 }; const m = odaleptetve(s, hova), { esely: e, ki, tobben } = csapas(m, hova);
  return { esely: e, ki, tobben, elfog: veszely(m) >= 2 ? elfogEsely(m) : 0 };
}

/** Mi történik, ha ezt a földet ennek az úrnak adod? Kipróbálja egy másolaton: ezt írja ki a felület az „Odaadom” előtt. */
export interface Foldterv { p: number; /** Ennyivel kevesebb márka körönként. */ penz: number; kedv: number; /** Ennyivel több csapatot hozna. */ csapat: number; /** A többi úr kedve ennyivel csökken. */ irigy: number; /** Aki emiatt kevesebb csapatot hozna. */ kevesebb: PlayerId[]; szo: Szo | null }
export function foldTervek(s: GameState, ur: PlayerId): Foldterv[] {
  const tobbi = URAK.filter((u) => u !== ur && k(s).urak[u]!.el), alap = { ...s, k1241: { ...k(s), jelenetek: [] } } as GameState;
  return BEL.filter((p) => !tilt(alap, { t: 'adomany', tart: p, ur })).map((p) => { const c = structuredClone(alap); applyAction(c, { t: 'adomany', tart: p, ur }); return { p, penz: varhatoPenz(s) - varhatoPenz(c), kedv: Math.round(kedv(c, ur) - kedv(s, ur)), csapat: jonne(c, ur).db - jonne(s, ur).db, irigy: Math.max(0, ...tobbi.map((u) => Math.round(kedv(s, u) - kedv(c, u)))), kevesebb: tobbi.filter((u) => jonne(c, u).db < jonne(s, u).db), szo: jozan(alap, { t: 'adomany', tart: p, ur }).find((x) => x.fok >= 2) ?? null }; });
}
/** A legkisebb veszteséggel odaadható föld: nem hágó, gyenge vár, kevés nép. */
export function ajanlottFold(s: GameState, l: Foldterv[]): number | null { const suly = (t: Foldterv): number => (t.szo ? 1000 : 0) + t.kevesebb.length * 100 + t.penz * 40 + (HAGO_KAPUK.includes(t.p) ? 200 : 0) + (t.p === k(s).gyuleko || t.p === k(s).kiraly.hol ? 60 : 0) + k(s).t[t.p]!.szint * 12 + TARTOMANYOK[t.p]!.nepsuly - t.csapat * 60; return [...l].sort((a, b) => suly(a) - suly(b) || a.p - b.p)[0]?.p ?? null; }

/** Hány körre elég a pénz, ha ennyivel több csapatot fizetsz, és most ennyit kiadsz? Előre látja, mennyi jön be a következő évszakokban. Null, ha tizenkét körig nem fogy el. */
export function penzIdo(s: GameState, csapat = 0, kiad = 0): number | null {
  let g = s.players[KIRALY]!.gold - kiad; for (let i = 0; i < 12; i++) { if (s.turn + i > KOROK.length) return null; g += varhatoPenz({ ...s, turn: s.turn + i } as GameState) - Math.round(csapat * SZAM.zsold); if (g < 0) return i; } return null;
}
/** A hadba hívás ára, mielőtt kiadnád: hány csapat lesz együtt a királlyal, mennyi a zsoldjuk, és hány körre elég a pénzed. */
export function hivasTerv(s: GameState, hova: number): { n: number; zsold: number; korok: number | null } {
  const van = kiralyiHad(s), uj = hivottak(s, hova).filter((x) => !van.some((a) => a.id === k(s).urak[x.ki]!.sereg)).reduce((n, x) => n + x.n, 0), n = db(van) + uj;
  return { n, zsold: Math.round(n * SZAM.zsold), korok: penzIdo(s, uj, AR.hivas) };
}
/** Fogy a pénz, a tatár pedig a határon túl vár: kik mehetnek haza úgy, hogy a tábor ettől nem lesz védtelen? A hágóban addig, amíg a jóslat szerint még visszafordulnak; máshol tizenkét csapat marad. Null, ha senkit nem érdemes hazaküldeni. */
export function kikMehetnek(s: GameState): { kik: PlayerId[]; marad: number; oszlop: Oszlop } | null {
  const q = k(s), p0 = penzIdo(s); if (s.turn < 1 || fazis(s) === 'epit' || p0 === null || p0 > 5 || BEL.some((p) => tatarok(s, p).length)) return null;
  const var_ = [...q.horda.oszlopok].filter((o) => !o.elment && eloSereg(s, o.fo)).sort((a, b) => Number(b.id === 'batu') - Number(a.id === 'batu'))[0]; if (!var_) return null;
  const jo = helyJoslat(s), kell = jo?.hago && jo.mi === 'fordul'; let c = structuredClone(s); const kik: PlayerId[] = [];
  for (const u of URAK.filter((x) => { const a = eloSereg(s, q.urak[x]!.sereg); return a && a.province === q.kiraly.hol && hazaUt(s, x) !== null; }).sort((a, b) => kedv(s, a) - kedv(s, b))) {
    const m = structuredClone(c); hazaer(m, u, hazaUt(m, u)!); const n = db(kiralyiHad(m)); if (n < (kell ? 8 : 12) || (kell && helyJoslat(m)?.mi !== 'fordul')) continue; c = m; kik.push(u); const ido = penzIdo(c); if (ido === null || ido > 6) break;
  }
  // csak akkor tanács, ha érezhetően tovább tart tőle a pénz, vagy legalább a sereg negyede hazamehet
  const uj = penzIdo(c); return kik.length && (uj === null || uj >= p0 + 2 || db(kiralyiHad(c)) * 4 <= db(kiralyiHad(s)) * 3) ? { kik, marad: db(kiralyiHad(c)), oszlop: var_ } : null;
}

/** Vesztett csata után: miért, mi maradt, mi a teendő. Null, ha nem volt, vagy már nincs mit tenni. */
export function vereseg(s: GameState): { kulcs: string; p: number; ok: string; mi: number; ti: number; veled: number; hivhato: number; tedd: 'hago' | 'duna' | 'orizd' | 'tovabb' } | null {
  const q = k(s), x = [...q.hirek].reverse().find((h) => h.f === 'csataVeszt'); if (!x || q.vege || !q.kiraly.szabad || fazis(s) === 'epit') return null; const h = q.kiraly.hol;
  return { kulcs: `${s.turn}-${x.p}-${x.n}-${x.mi}`, p: x.p!, ok: x.ok ?? 'balsors', mi: x.mi ?? 0, ti: x.ti ?? 0, veled: db(kiralyiHad(s)), hivhato: URAK.filter((u) => q.urak[u]!.el && !eloSereg(s, q.urak[u]!.sereg)).reduce((n, u) => n + jonne(s, u).db, 0), tedd: helyJoslat(s)?.hago && helyJoslat(s)?.mi === 'fordul' ? 'hago' : !jobbPart(h) ? 'duna' : q.dunaRes || !q.dunaOr ? 'orizd' : 'tovabb' };
}

/** A kérések hasznosság szerint: előbb, ami most a legtöbbet ér. Amit most nem kérhetsz, a sor végére kerül. */
const HASZNOS: { beke: KerId[]; haboru: KerId[] } = { beke: ['nemtamad', 'gabona', 'penz', 'atvonulas'], haboru: ['sereg', 'feltart', 'szamszerij', 'lovagok', 'gabona', 'nepmenedek', 'menedek', 'penz', 'nemtamad', 'atvonulas'] };
export function kerSorrend(s: GameState, o: OrszagId): KerId[] {
  const r = s.turn < 1 ? HASZNOS.beke : HASZNOS.haboru, h = (x: KerId): number => (kerTilt(s, o, x) ? 100 : 0) + (r.includes(x) ? r.indexOf(x) : 50); return [...ORSZAG[o].adhat].sort((a, b) => h(a) - h(b));
}
/** Ennyi márkával lesz kevesebb körönként, ha odaadod azt a földet, amelyet kérnének. */
export function foldAra(s: GameState, o: OrszagId, tart?: number): number { const p = tart ?? kertFold(s, o); if (p === undefined) return 0; const c = { ...s, provinces: s.provinces.map((x, i) => (i === p && x ? { ...x, owner: -1 } : x)) } as GameState; return varhatoPenz(s) - varhatoPenz(c); }
