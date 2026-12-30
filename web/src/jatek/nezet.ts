// SPDX-License-Identifier: AGPL-3.0-only
/** Amit a felület a motor állapotából kiolvas. Szabályt nem dönt el. */
import VONAL from '../../../adatok/vonalak_1241.json';
import kepAdat from '../../../adatok/kepek_1241.json';
import type { GameState, PlayerId } from '../../../motor/engine/types';
import { BEL, ELSO_KOR, EMBEREK, EPITES, FRIGYES, HABORU_VEGE, HAGO_KAPUK, KIRALY, KOROK, KOTONY, SZOMSZED, TARTOMANYOK, TATAR } from '../../../motor/k1241/adat';
import { csataEsely } from '../../../motor/k1241/harc';
import { boleszlavVan, engedFold, ORSZAGOK, ajanlatEsely, papaVan } from '../../../motor/k1241/kulhon';
import { keturEsely } from '../../../motor/k1241/jelenetek';
import { JEGYEK, levelSzerint } from '../../../motor/k1241/level';
import { ostromUtem } from '../../../motor/k1241/horda';
import { applyAction } from '../../../motor/engine/actions';
import { db, eloSereg, evszak, falEro, fazis, jeg, karpatAll, kovarak, k, kedv, kiralyiHad, latott, oszlopa, partos, tatarok, vanTerv } from '../../../motor/k1241/szabaly';
import type { Ad, EpitMi, Hir, K1241, Lepes, OrszagId } from '../../../motor/k1241/tipus';
import { UT } from '../ut';
import { nyelv, sz, szk, van, type Kulcs } from './szoveg';
import type { TablaAdat } from './tabla';
import type { Evszak } from './fenyek';

export interface KepAdat { kep: string; mit: string; mit_en?: string; keszult: string; szerzo: string; licenc: string; lap: string; rola: boolean; rovid?: string; rovid_en?: string }
export const KEPEK = kepAdat as Record<string, KepAdat>;
export const arc = (id: string): string => UT(`arc/arc_${id}.webp`), jelkep = (id: string): string => UT(`arc/jel_${id}.webp`);
/** Ahol a motor munkaneve nem az, amit a játékosnak írunk. Szörény 1241-es helyzete vitatott: kutatas/orszagok_1241.md */
const MASNEV: Record<string, [string, string]> = { 'Kun puszta': ['a tatár szállásai', 'the Tatar camps'], Ausztria: ['Osztrák Hercegség', 'Duchy of Austria'], Csehország: ['Cseh Királyság', 'Kingdom of Bohemia'], 'Kis-Lengyelország': ['Krakkó–Sandomir', 'Kraków–Sandomierz'], 'Szörényi bánság': ['Szörényi bánság (vitatott)', 'Banate of Severin (disputed)'] };
export const tnev = (p: number): string => { const t = TARTOMANYOK[p]!, m = MASNEV[t.nev]; return nyelv() === 'hu' ? (m?.[0] ?? t.nev) : (m?.[1] ?? t.en); };
/** Mondat elején, címként. */
export const nagyBetu = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
/** A hágó neve úgy, ahogy a táblája a térképen, mögötte a tartomány. */
export const hagoNev = (p: number): string => (HAGO_KAPUK.includes(p) ? sz('hagoHely', { h: szk(`hg_${TARTOMANYOK[p]!.nev}`), p: tnev(p) }) : tnev(p));
/** Az oszlop vezére, és ha vele együtt mások is lecsaphatnak, hányan. */
export const oszlopNev = (o: { id: string }, tobben: number): string => (tobben ? sz('megOszlop', { o: unev(o.id), n: tobben }) : unev(o.id));
export const unev = (u: PlayerId | string): string => szk(`n_${typeof u === 'string' ? u : EMBEREK[u]!.id}`);
export const tiszt = (s: GameState, u: PlayerId): string => (k(s).nador === u ? sz('nadorjel') + (EMBEREK[u]!.id === 'denes' ? '' : `, ${szk(`t_${EMBEREK[u]!.id}`)}`) : EMBEREK[u]!.id === 'denes' ? sz('voltnador') : szk(`t_${EMBEREK[u]!.id}`));
export const kedvSzo = (n: number): string => szk(`kedv${n <= -40 ? 0 : n < -8 ? 1 : n < 18 ? 2 : n < 50 ? 3 : 4}`), hiszSzo = (n: number): string => szk(`hisz${n < 35 ? 0 : n < 68 ? 1 : 2}`);
export const elojel = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const tettSzo = (id: string, label: string): string => { const l = `d_${label || id}`; return id === 'alap' ? sz('d_alap') : van(l) ? szk(l) : sz('d_egyeb'); };
/** Hány körig bírja egy tízcsapatos ostrom? Null: nincs mit tartani; 9: valószínűleg megkerülik. */
export function kitart(s: GameState, p: number): number | null { const t = k(s).t[p]!; if (falEro(t) <= 0) return null; const u = ostromUtem(s, p, 10); return u < .24 ? 9 : Math.ceil((1 - t.ostrom) / u); }
/** Meddig bírná, ha ez már kész volna? */
export function kitartKesz(s: GameState, p: number, mi: EpitMi): number | null {
  const m = structuredClone(s), t = k(m).t[p]!, e = EPITES[mi]; t.epul = null; if (e.szint) { t.szint = e.szint; t.elesett = false; t.ostrom = 0; if (e.szint >= 3) t.orseg = Math.max(1, t.orseg); } else if (mi !== 'sanc' && mi !== 'foldvar' && mi !== 'kovar' && mi !== 'hegyivar') t.kieg.push(mi); return kitart(m, p);
}
export const ut_kep = (kulcs: string): string => UT(`arc/${kulcs}.webp`);
/** Pecsét vagy érme az adott korból. Akinek nincs igazolt jele, annak nincs képe. */
export const cimer = (o: OrszagId | 'magyar'): string | null => (KEPEK[`cim_${o}`] ? `cim_${o}` : null);
/** Ki uralkodik ott most? A halálesetek dátuma: kutatas/tatar_szereplok.md, cimerek_1241.md. */
export function uralkodo(s: GameState, o: OrszagId): { nev: string; kep: string | null } {
  const t = s.turn, v = o === 'papa' ? (!papaVan(s) ? '0' : t >= 16 ? '2' : '') : o === 'szilezia' ? (t >= 7 ? '2' : '') : o === 'krakko' ? (!boleszlavVan(s) ? '0' : t >= 16 ? '2' : '') : o === 'bulgaria' ? (t >= 9 ? '2' : '') : o === 'szerbia' ? (t >= 16 ? '2' : '') : o === 'ausztria' ? (t >= 20 ? '2' : '') : '', kep = `ur_${o === 'krakko' ? o : `${o}${v}`}`; return { nev: szk(`ou_${o}${v}`), kep: KEPEK[kep] ? kep : null };
}
/** Melyik hatalomé ez a külső mező? */
export const orszaga = (p: number): OrszagId | null => ORSZAGOK.find((o) => o.tart === TARTOMANYOK[p]!.nev)?.id ?? null;
/** A viszony szava. Bosznia bánja papíron a korona embere volt, a gyakorlatban nem. */
export const viszKulcs = (s: GameState, o: OrszagId): string => { const v = k(s).kul[o].viszony; return o === 'bosznia' && v === 'semleges' ? 'huberes' : v; };
export const orszagNev = (o: OrszagId): string => szk(`or_${o}`);
/** "zálog: Győr–Moson" */
export const adSzo = (a: Ad): string => `${szk(`ad_${a.f}`)}${a.tart === undefined ? '' : `: ${tnev(a.tart)}`}`;
/** Amit egy jelenet szövegébe be kell írni: ki, hol, mennyi. */
export function jelenetPar(s: GameState, j: K1241['jelenetek'][number]): Record<string, string | number> {
  const r: Record<string, string | number> = { p: j.p === undefined ? '' : tnev(j.p), ki: j.ki === undefined ? '' : unev(j.ki), orszag: j.orszag ? orszagNev(j.orszag) : '', mi: '', e: '', n: '' };
  if (j.id === 'keres') r.mi = j.n === 0 && j.p !== undefined ? tnev(j.p) : nyelv() === 'hu' ? '15 márka' : '15 marks'; if (j.id === 'csata1' || j.id === 'csata2') r.e = sz('csataE', { n: Math.round(csataEsely(s) * 100) });
  if (j.id === 'megtagad') { const p = engedFold(s); r.mi = p === null ? (nyelv() === 'hu' ? '20 márka' : '20 marks') : sz('tieLesz', { p: tnev(p) }); }
  if (j.id === 'ketur') r.e = Math.round(keturEsely(s) * 100); if (j.id === 'eskuter' && k(s).esku) r.mi = szk(`eskuMi${k(s).esku!.mi}`, { n: Math.max(0, kovarak(s) - k(s).esku!.alap) });
  const t = k(s).titok; if (t && j.id === 'titok1') { r.mi = szk(`ti_mi${t.mi}`); r.kar = szk(`ti_kar${t.mi}`); } if (t && j.id === 'titok2') { r.kar = szk(`ti_kar${t.mi}`); for (const x of ['a', 'b', 'c'] as const) r[x] = szk(`ti_${x}${t.mi}`); r.nyom = [1, 2].slice(0, t.nyom).map((i) => szk(`ti_n${(t.ki + i) % 3}`)).join(' '); }
  if (j.id === 'ellenajanlat' && j.orszag) { r.mi = j.ad ? adSzo(j.ad) : ''; const v = k(s).kul[j.orszag].kovet; if (v) r.n = Math.round(ajanlatEsely(s, j.orszag, v.ker, v.ad).esely * 80); } return r;
}
/** A lépés után mennyi lenne? Másolaton próbálja ki. */
export function utana(s: GameState, l: Lepes): GameState | null { const m = structuredClone(s); return applyAction(m, l).ok ? m : null; }

/** Mit ír a legutóbbi levél, és mi látszik rajta? */
export function levelSzoveg(s: GameState, hol: number): string[] { const l = k(s).levelek?.findLast((x) => x.p === hol && x.kor === s.turn); return l ? [szk(`lev_${l.ki}`, { p: tnev(l.p) }), sz('lev_szoveg', { n: l.n }), ...JEGYEK.map((x) => szk(`${l.gyanus.includes(x) ? 'lr' : 'lj'}_${x}`)), sz('lev_tipp')] : []; }
/** `kb`: ennyit állít róla egy levél. */
export interface Babu { kb?: number | null; id: string; p: number; kep: string; szin: string; n: number | null; nev: string; ellen: boolean; kiraly: boolean; cel: number | null; ur: PlayerId | null }
const SORREND = ['kiraly', 'ur', 'tatar'];
export function babuk(s: GameState, hol?: Record<number, number>): Babu[] {
  const q = k(s), l: Babu[] = [], had = kiralyiHad(s), sajat = eloSereg(s, q.kiraly.sereg);
  if (q.kiraly.szabad) l.push({ id: 'kiraly', p: sajat ? (hol?.[sajat.id] ?? q.kiraly.hol) : q.kiraly.hol, kep: 'bela', szin: EMBEREK[0]!.szin, n: db(had), nev: sz('n_bela'), ellen: false, kiraly: true, cel: null, ur: null });
  for (const a of Object.values(s.armies)) {
    if (!a.units.length || a === sajat) continue; const p = hol?.[a.id] ?? a.province;
    if (a.owner === TATAR) { const v = latott(s, a), o = oszlopa(s, a.id); if (!v || !o) continue; const f = o.fo === a.id; l.push({ id: `a${a.id}`, p, kep: f ? o.id : 'kadan', szin: '#17191c', n: v.n, kb: v.n === null ? levelSzerint(s, a.id) : null, nev: f ? unev(o.id) : `${unev(o.id)} · ${nyelv() === 'hu' ? 'portya' : 'raiders'}`, ellen: true, kiraly: false, cel: null, ur: null }); continue; }
    if (had.includes(a) && p === q.kiraly.hol) continue; if (!TARTOMANYOK[p]!.bel && a.owner !== KOTONY && a.owner !== FRIGYES) continue;
    const u = q.urak[a.owner]; l.push({ id: `a${a.id}`, p, kep: EMBEREK[a.owner]!.id, szin: EMBEREK[a.owner]!.szin, n: a.units.length, nev: unev(a.owner), ellen: false, kiraly: false, cel: u?.sereg === a.id ? u.cel : null, ur: a.owner });
  }
  return l.sort((a, b) => SORREND.indexOf(a.kiraly ? 'kiraly' : a.ellen ? 'tatar' : 'ur') - SORREND.indexOf(b.kiraly ? 'kiraly' : b.ellen ? 'tatar' : 'ur'));
}
/** Merre menekül a nép? Ahol tatár van és még élnek, a legbiztosabb szomszéd felé. */
export function menekulok(s: GameState): [number, number][] {
  if (fazis(s) !== 'haboru') return []; return BEL.filter((p) => tatarok(s, p).length && k(s).t[p]!.otthon > 8).flatMap((p): [number, number][] => { const l = SZOMSZED[p]!.filter((n) => TARTOMANYOK[n]!.bel && !tatarok(s, n).length && k(s).t[n]!.dult < 2).sort((a, b) => TARTOMANYOK[a]!.lon - TARTOMANYOK[b]!.lon); return l[0] === undefined ? [] : [[p, l[0]]]; }).slice(0, 6);
}
/** Milyen évszak van a tájon? A körök valódi idejéből (szoveg.ts, k-5…k20). */
export const tajEvszak = (kor: number): Evszak => (kor < 1 ? (kor === 0 ? 'nyar' : kor % 2 ? 'tavasz' : 'osz') : [1, 10].includes(kor) ? 'osz' : [2, 3, 11, 12, 13].includes(kor) ? 'tel' : [8, 9, 15].includes(kor) || kor >= 18 ? 'nyar' : 'tavasz');
/** I. készülés, II. háború, III. újjáépítés. */
export const felvonas = (s: GameState): 1 | 2 | 3 => (fazis(s) === 'keszul' ? 1 : fazis(s) === 'haboru' ? 2 : 3);
export function tablaAdat(s: GameState, kij: number | null, celok: number[], diplo = false, jelek?: Map<number, number>): TablaAdat {
  const q = k(s), i = Math.min(KOROK.length, s.turn) - 1, hideg = [.05, .75, .55, .5, .4, .25, .12, 0, 0, .1, .7, .9, .85, .4][i] ?? 0, tel = [0, .8, .3, .16, .08, 0, 0, 0, 0, 0, .65, 1, .9, .3][i] ?? 0;
  return {
    mezok: TARTOMANYOK.map((t, p) => { const o = t.bel ? null : orszaga(p), oi = o ? ORSZAGOK.findIndex((x) => x.id === o) : -1, v = o ? q.kul[o].viszony : null; return { orszag: t.bel ? 0 : oi >= 0 ? oi + 1 : 20 + p, hatalom: oi >= 0, szin: diplo && !t.bel ? (v === 'szovetseg' ? '#4f9a63' : v === 'ellenseg' ? '#b03a2c' : '#8b8676') : oi >= 0 ? ORSZAGOK[oi]!.szin : t.bel ? (EMBEREK[s.provinces[p]!.owner]?.szin ?? '#777777') : t.birtokos ? '#6f6f69' : '#59564d', bel: t.bel, jel: (jelek?.get(p) ?? (celok.includes(p) ? 1 : kij === p ? 2 : 0)) as TablaAdat['mezok'][number]['jel'], dult: q.t[p]!.dult, sotet: !t.bel && (t.nev === 'Kun puszta' || (t.nev === 'Kunország' && s.turn >= -2) || (t.nev === 'Kijev' && s.turn >= (q.kezdet ? 2 : 1))) }; }),
    diplo, tel, hideg, jeg: jeg(s), evszak: tajEvszak(s.turn), felvonas: felvonas(s), halad: Math.min(1, Math.max(0, (s.turn - HABORU_VEGE) / Math.max(1, KOROK.length - HABORU_VEGE))), ho: tel > .6 ? .4 + tel * .6 : tel > .25 ? .16 : 0, nep: TARTOMANYOK.map((_, p) => q.t[p]!.otthon), fust: TARTOMANYOK.flatMap((t, p): [number, number, number][] => (q.t[p]!.dult > 0 ? [[t.lon, t.lat, q.t[p]!.dult]] : [])),
    or: [...(q.dunaOr ? VONAL.duna.filter((_, i) => i % 2 === 0).map(([l, b, p]) => [l!, b!, q.dunaRes && p === q.dunaHol] as [number, number, boolean]) : []), ...(q.tiszaOr && !q.tiszaAt ? VONAL.tisza.filter((_, i) => i % 2 === 0).map(([l, b, p]) => [l!, b!, q.tiszaRes && p === q.tiszaHol] as [number, number, boolean]) : []), ...(q.karpatOr ? VONAL.hago.flatMap(([l, b, p]) => (q.t[p!]!.torlasz > 0 ? [[l!, b!, false], [l! + .07, b! + .03, false], [l! - .07, b! - .03, false]] as [number, number, boolean][] : [])) : [])],
    tuz: Object.values(s.armies).filter((a) => a.owner === TATAR && a.units.length && (latott(s, a) || !TARTOMANYOK[a.province]!.bel)).map((a) => [TARTOMANYOK[a.province]!.lon, TARTOMANYOK[a.province]!.lat]),
  };
}
/** Fut-e a király? Nincs mellette sereg, és a tatár már az országban van: ilyenkor a térkép csak körülötte világos. */
export const futAKiraly = (s: GameState): boolean => fazis(s) === 'haboru' && k(s).kiraly.szabad && !k(s).vege && db(kiralyiHad(s)) <= 1 && BEL.some((p) => tatarok(s, p).length);
/** Vesztett csata után egy teljes körig nem szól zene, csak a táj hangja. */
export const gyaszCsend = (s: GameState): boolean => !k(s).vege && !k(s).csata && !k(s).jelenetek[0]?.id.startsWith('csata') && k(s).hirek.some((h) => h.f === 'csataVeszt');
/** Milyen zene illik ide? */
export function hangulat(s: GameState): 'beke' | 'kozeleg' | 'betores' | 'ostrom' | 'gyozelem' | 'gyasz' {
  const q = k(s); if (q.vege) return ['megallitva', 'dunaTart', 'tiszaTart', 'karpatTart', 'megmaradt'].includes(q.vege.kimenet) ? 'gyozelem' : 'gyasz'; if (fazis(s) !== 'haboru') return 'beke';
  if (q.hirek.some((h) => ['csataVeszt', 'elesett'].includes(h.f))) return 'gyasz'; if (BEL.some((p) => q.t[p]!.ostrom > 0 && tatarok(s, p).length)) return 'ostrom'; return BEL.some((p) => tatarok(s, p).length) ? 'betores' : 'kozeleg';
}
/** Mit hallani a király körül? */
export function kornyekHang(s: GameState): ('szel' | 'folyo' | 'tuz' | 'lovak')[] {
  const q = k(s), p = q.kiraly.hol, tuz = q.t[p]!.dult > 0 || tatarok(s, p).length > 0; return ['szel', ...(!jeg(s) && (partos(p, 'duna') || partos(p, 'tisza')) ? ['folyo' as const] : []), ...(tuz ? ['tuz' as const] : []), ...(fazis(s) === 'haboru' && db(kiralyiHad(s)) > 0 ? ['lovak' as const] : [])];
}
/** Mikor érnek ide? Becslés, nem kiírt titok: a hírszerzés terve szűkíti. `bent`: ennyi tartományban állnak most. */
export type Tamadas = { a: number; b: number } | { most: true } | { bent: number; marad: number } | null;
export function tamadas(s: GameState): Tamadas {
  const d = 3 - s.turn, h = vanTerv(s, 'hirszerzes'); if (d > 0) return { a: Math.max(1, d - (h ? 1 : 2)), b: d + (h ? 1 : 3) };
  if (fazis(s) !== 'haboru') return null; const n = BEL.filter((p) => tatarok(s, p).length).length; return n || s.turn > 5 ? { bent: n, marad: Math.max(0, HABORU_VEGE - s.turn) } : { most: true };
}
/** Hol járnak a tatárok a hozzád eljutott hírek szerint? `kor`: mikori a hír. Amit senki nem jelentett, az nincs rajta. A keleti események: kutatas/hadjarat_1238.md, tatar_esemenyek.md. */
export interface TatarHir { id: string; l: number; b: number; kor: number; nev: string; n?: number | null }
export function tatarHirek(s: GameState): TatarHir[] {
  const t = s.turn, q = k(s), r: TatarHir[] = [{ id: 'volga', l: 45.2, b: 54.6, kor: -5, nev: sz('th_volga') }];
  if (t >= -4) r.push({ id: 'vlagyimir', l: 40.4, b: 56.1, kor: -4, nev: sz('th_vlagyimir') }); if (t >= -1) r.push({ id: 'csernyihiv', l: 31.3, b: 51.5, kor: -1, nev: sz('th_csernyihiv') });
  if (t >= 3 || q.lezajlott.includes('kijev')) r.push({ id: 'kijev', l: 30.5, b: 50.4, kor: 3, nev: sz('th_kijev') });
  // 1240 ősze előtt a seregek csak a motorban állnak készen: ott még nincs miről hírt adni
  if (t >= 1 && fazis(s) !== 'epit') for (const a of Object.values(s.armies)) { if (a.owner !== TATAR || !a.units.length) continue; const v = latott(s, a), o = oszlopa(s, a.id), x = TARTOMANYOK[a.province]!; if (!v || !o) continue; const nev = `${unev(o.id)}: ${tnev(a.province)}`, van = r.find((h) => h.nev === nev); if (van) van.n = van.n == null || v.n == null ? null : van.n + v.n; else r.push({ id: `a${a.id}`, l: x.lon, b: x.lat, kor: t, nev, n: v.n }); }
  return r;
}
export { most, celSzoveg } from './most';
const CELOK = new Set(['kiraly', 'sereg', 'elelem', 'gyenge', 'egyesul', 'pihen']);
/** Egy hír szövege. Hogy mire készül a tatár, azt csak akkor írjuk ki, ha a szomszédodban áll: máskor úgysem tudnál mit kezdeni vele. */
export function hirSzoveg(h: Hir, s?: GameState): string {
  const o = h.oszlop ? unev(h.oszlop) : '', kulcs = h.f === 'fo' && h.ok === 'pihen' ? 'f_foPihen' : `f_${h.f}`;
  return szk(kulcs, { p: h.p === undefined ? '' : tnev(h.p), ki: h.ki === undefined ? '' : unev(h.ki), n: h.n ?? 0, m: h.m ?? 0, o, orszag: h.orszag ? orszagNev(h.orszag) : '', ok: h.ok && CELOK.has(h.ok) ? (s && h.p !== undefined && SZOMSZED[k(s).kiraly.hol]!.includes(h.p) ? szk(`o_${h.ok}`) : '') : h.ok && van(h.ok) ? szk(h.ok) : '' }).trim();
}
/** Hányadik kör ez, és hány van összesen? A hosszú hadjárat hat körrel korábban indul. */
export const korSzam = (s: GameState): { n: number; m: number } => { const e = k(s).kezdet ? 1 - ELSO_KOR : 0; return { n: Math.min(KOROK.length, s.turn) + e, m: KOROK.length + e }; };
/** A motor körszáma úgy, ahogy a fejlécben látszik. Minden kiírt kör ezen megy át. */
export const korKi = (s: GameState, kor: number): number => Math.min(KOROK.length, kor) + (k(s).kezdet ? 1 - ELSO_KOR : 0);
/** Egy sorban: melyik vonalat őrzik most, és hol a baj. */
export function vonalSzo(s: GameState): string {
  const q = k(s); if (q.dunaRes || q.tiszaRes) return sz('all_res', { p: tnev(q.dunaRes ? q.dunaHol : q.tiszaHol) }); const kar = karpatAll(s), jo = [kar === 'tart' && sz('l_karpat'), q.tiszaOr && !q.tiszaAt && sz('l_tisza'), q.dunaOr && !q.atkelt && sz('l_duna')].filter(Boolean), at = [kar === 'attort' && sz('l_karpat'), q.tiszaOr && q.tiszaAt && sz('l_tisza'), q.dunaOr && q.atkelt && sz('l_duna')].filter(Boolean);
  return [jo.length ? `${jo.join(', ')}: ${sz('all_tart')}` : '', at.length ? `${at.join(', ')}: ${sz('all_attort')}` : ''].filter(Boolean).join(' · ') || sz('all_nincs');
}
export const evszakKulcs = (s: GameState, kor = s.turn): Kulcs => `k${Math.min(KOROK.length, kor)}` as Kulcs;
export { fazis, kovarak, BEL, KIRALY, db, evszak, k, kedv, tatarok };
