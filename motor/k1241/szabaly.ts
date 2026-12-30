// SPDX-License-Identifier: AGPL-3.0-only
/** Az 1241-es kampány közös kérdései: ki mit gondol, ki hova mehet, ki hol áll, mi mennyibe kerül. */
import { mezeiCsata, mezeiEsely, type MezeiFeltetel } from '../engine/combat';
import { addDeed, armiesIn, clamp, deedsOf, newArmy } from '../engine/helpers';
import { Rng } from '../engine/rng';
import type { Army, BattleReport, GameState, OddsModifier, PlayerId } from '../engine/types';
import { BEL, EMBEREK, EPITES, FAL, HABORU_VEGE, HAGO_KAPUK, JEG_VEGE, JOBB_PART, KIRALY, KOROK, KOTONY, SZAM, SZOMSZED, T, TARTOMANYOK, TATAR, TISZA_KERULO, URAK, hatar, korAdat } from './adat';
import type { EpitMi, Hir, K1241, Oszlop, OszlopId, Tart, TervId } from './tipus';

export const k = (s: GameState): K1241 => s.k1241!;
export const evszak = (s: GameState): boolean => korAdat(s.turn).evszak;
/** Készülés, háború vagy újjáépítés. */
export const fazis = (s: GameState): 'keszul' | 'haboru' | 'epit' => (s.turn > HABORU_VEGE || k(s).haboru ? 'epit' : s.turn <= 2 ? 'keszul' : 'haboru');
export const eloSereg = (s: GameState, id: number | null): Army | null => (id === null ? null : (s.armies[id] ?? null));
export const itt = (s: GameState, p: number): Army[] => armiesIn(s, p).filter((a) => a.units.length > 0);
export const tatarok = (s: GameState, p: number): Army[] => itt(s, p).filter((a) => a.owner === TATAR);
/** Megvan-e már a király tervének ez a lépése? */
export const vanTerv = (s: GameState, id: TervId): boolean => k(s).tervek?.includes(id) ?? false;
export const db = (l: Army[]): number => l.reduce((n, a) => n + a.units.length, 0);
export const hir = (s: GameState, h: Hir): void => { k(s).hirek.push(h); };

// ------------------------------------------------------------------ vélemény
export interface Tetel { id: string; label: string; n: number }
/** Mit gondol rólad, tételesen. Saját számítás: az eredeti motor hitből és nagyságból is von le, az itt nem való. */
export function kedvTetelek(s: GameState, ki: PlayerId): Tetel[] {
  const u = k(s).urak[ki]; if (!u) return [];
  return [{ id: 'alap', label: '', n: u.alap }, ...deedsOf(s, ki, KIRALY).map((d) => ({ id: d.id, label: d.label, n: Math.round(d.delta) })).filter((d) => d.n !== 0)];
}
/** Mennyit hoz most a pénz rontása? */
export const rontasHoz = (s: GameState): number => SZAM.rontas - (k(s).rontas ?? 0) * SZAM.rontasLe;
export const kedv = (s: GameState, ki: PlayerId): number => clamp(kedvTetelek(s, ki).reduce((n, t) => n + t.n, 0), -100, 100);
export function tett(s: GameState, ki: PlayerId, id: string, delta: number, label = ''): void { if (k(s).urak[ki]?.el) addDeed(s, ki, KIRALY, { id, label, delta, decay: .4 }); }
/** A főméltóság haragja és öröme a kisebbekre is átragad: ettől ér többet a nádor, nem egy titkos szorzótól. */
export function terjed(s: GameState, ki: PlayerId, delta: number, id: string): void {
  if (k(s).urak[ki]?.rang !== 1) return; const m = ki === k(s).nador ? .5 : .25;
  for (const u of URAK) if (u !== ki && k(s).urak[u]!.rang > 1) tett(s, u, id, Math.round(delta * m), EMBEREK[ki]!.id);
}

// -------------------------------------------------------------------- korona
export const korona = (s: GameState): { enyem: number; mind: number } => ({ enyem: BEL.filter((p) => s.provinces[p]!.owner === KIRALY).length, mind: BEL.length });
export const birtok = (s: GameState, ki: PlayerId): number[] => BEL.filter((p) => s.provinces[p]!.owner === ki);

// ------------------------------------------------------------------- mozgás
/** A magyar oldal bármelyik folyón átkel hajóval; hegygerincen és tengeren sereg nem megy át. */
export const jarhat = (a: number, b: number): boolean => { const f = hatar(a, b); return f !== null && f !== 'hegy' && f !== 'tenger'; };
/** Befagyott-e a Duna és a Tisza? */
export const jeg = (s: GameState): boolean => s.turn >= k(s).jegTol && s.turn <= JEG_VEGE;
/** A Tisza vonala: a folyó, és fölötte a Sajó mente, ahol nincs folyó Ung felől. */
export const tiszaVonal = (a: number, b: number): boolean => hatar(a, b) === 'tisza' || [a, b].every((x) => x === T[TISZA_KERULO[0]] || x === T[TISZA_KERULO[1]]);
/** A Tisza innenső (nyugati) oldala: ezt menti meg, aki tartja a vonalat. */
export const TISZA_NYUGAT = ['Borsod–Újvár', 'Pest', 'Kalocsa–Bács'].map((n) => T[n]!);
export const partos = (p: number, f: 'duna' | 'tisza'): boolean => SZOMSZED[p]!.some((n) => (f === 'duna' ? hatar(p, n) === 'duna' && TARTOMANYOK[n]!.bel : tiszaVonal(p, n)));
/** A tatár: hegyen, tengeren nem. A Dunán jég nélkül csak portya. Ahol őrség áll, csak a résen át. Ausztriába nem lép: így a Dunát kerülni sem lehet. */
export function tatarJarhat(s: GameState, a: number, b: number, portya: boolean): boolean {
  if (!jarhat(a, b) || TARTOMANYOK[b]!.nev === 'Ausztria') return false;
  const q = k(s); if (hatar(a, b) === 'duna') return (jeg(s) || (portya && s.turn >= 6)) && (!q.dunaOr || (q.dunaRes && a === q.dunaHol) || jobbPart(a));
  if (q.tiszaOr && tiszaVonal(a, b)) return (q.tiszaRes && a === q.tiszaHol) || TISZA_NYUGAT.includes(a);
  return true;
}
/** Legrövidebb út a magyar oldalnak; kerüli a tatárt, ha lehet. */
export function ut(s: GameState, a: number, b: number): number[] | null {
  for (const kerul of [true, false]) {
    const el = new Map<number, number>([[a, -1]]), sor = [a];
    while (sor.length) { const x = sor.shift()!; if (x === b) { const r: number[] = []; for (let q = b; q !== a; q = el.get(q)!) r.unshift(q); return r; } for (const n of SZOMSZED[x]!) if (!el.has(n) && jarhat(x, n) && (TARTOMANYOK[n]!.bel || n === b) && !(kerul && n !== b && tatarok(s, n).length)) { el.set(n, x); sor.push(n); } }
  }
  return null;
}
/** Hány lépésre van onnan a másik (a tatár útjain)? 99, ha sehogy. */
export function tatarTav(s: GameState, a: number, b: number, portya = true): number {
  const t = new Map([[a, 0]]), sor = [a]; while (sor.length) { const x = sor.shift()!; if (x === b) return t.get(x)!; for (const n of SZOMSZED[x]!) if (!t.has(n) && tatarJarhat(s, x, n, portya)) { t.set(n, t.get(x)! + 1); sor.push(n); } } return 99;
}

// ------------------------------------------------------------------- várak
/** A vár fokozata most; az elesett vár nem ér semmit. */
export const szintje = (t: Tart): number => (t.elesett ? 0 : t.szint);
/** Mennyit ér a fal. A félkész fal is véd valamennyit. */
export function falEro(t: Tart): number { const v = FAL[szintje(t)]!, e = t.epul, cel = e ? EPITES[e.mi].szint : 0; return e && cel ? v + Math.max(0, FAL[cel]! - v) * .5 * (e.kesz / e.kell) : v; }
export const raktarMax = (t: Tart): number => (t.kieg.includes('magtar') ? 5 : 3);
export const epitMunka = (mi: EpitMi, siet = false): number => EPITES[mi].munka * (siet ? .5 : 1);
/** Melyik kör végére készül el, ha most kezdik (vagy `kesz` már megvan)? Null, ha a játék végéig sem. */
export function keszKor(s: GameState, kell: number, kesz = 0): number | null { let m = kesz; for (let i = s.turn; i <= KOROK.length; i++) { m += korAdat(i).munka; if (m >= kell) return i; } return null; }
/** Hány kővár áll? */
export const kovarak = (s: GameState): number => BEL.filter((p) => szintje(k(s).t[p]!) >= 3).length;

// ---------------------------------------------------------------- a királyi had
/** Akik a királlyal egy helyen állnak és vele tartanak. */
export function kiralyiHad(s: GameState, hol = k(s).kiraly.hol): Army[] {
  const q = k(s), sajat = eloSereg(s, q.kiraly.sereg); return itt(s, hol).filter((a) => a === sajat || (a.owner > 0 && a.owner !== TATAR && q.urak[a.owner]?.sereg === a.id));
}
/** Ott van-e maga a király, sereggel? Csak ilyenkor az ő csatája; a messzi hadak maguk harcolnak. */
export const kiralyOtt = (s: GameState, p: number): boolean => k(s).kiraly.szabad && k(s).kiraly.hol === p && kiralyiHad(s, p).length > 0;
/** Tart-e a Kárpátok vonala? Egy betört, élő oszlop már áttörés. */
export const karpatAll = (s: GameState): 'nincs' | 'tart' | 'attort' => (!k(s).karpatOr ? 'nincs' : k(s).horda.oszlopok.some((o) => { const a = eloSereg(s, o.fo) ?? eloSereg(s, o.portya); return a !== null && TARTOMANYOK[a.province]!.bel; }) ? 'attort' : 'tart');
/** Minden magyar oldali had egy helyen (az otthon maradtak is védik a földjüket). */
export const vedok = (s: GameState, p: number): Army[] => itt(s, p).filter((a) => a.owner >= 0 && a.owner !== TATAR && (a.owner !== KOTONY || k(s).kunok === 'veled'));
export const oszlop = (s: GameState, id: OszlopId): Oszlop => k(s).horda.oszlopok.find((o) => o.id === id)!;
export const oszlopa = (s: GameState, sereg: number): Oszlop | undefined => k(s).horda.oszlopok.find((o) => o.fo === sereg || o.portya === sereg);
export const oszlopErek = (s: GameState, o: Oszlop): number => (s.armies[o.fo]?.units.length ?? 0) + (s.armies[o.portya]?.units.length ?? 0);

/** Mennyit hozna magával, ha most hívnád, és mitől függ. */
export function jonne(s: GameState, ki: PlayerId): { db: number; mind: number; arany: number; otthonBaj: boolean } {
  const u = k(s).urak[ki]!, had = itt(s, EMBER_HELY(s, ki)).filter((a) => a.owner === ki && a.id !== u.sereg), mind = db(had);
  const fold = birtok(s, ki), otthonBaj = !['kalman', 'denes', 'ugrin', 'matyas'].includes(EMBEREK[ki]!.id) && fold.some((p) => tatarok(s, p).length > 0 || SZOMSZED[p]!.some((n) => jarhat(p, n) && tatarok(s, n).length > 0));
  if (ki === KOTONY && ['elment', 'pusztit', 'kivul'].includes(k(s).kunok)) return { db: 0, mind, arany: 0, otthonBaj: false };
  const arany = clamp(.12 + kedv(s, ki) * .006 + u.hisz * .006, 0, 1) * (otthonBaj ? .34 : 1);
  return { db: kedv(s, ki) <= -40 ? 0 : Math.round(mind * arany), mind, arany, otthonBaj };
}
const EMBER_HELY = (s: GameState, ki: PlayerId): number => { const a = Object.values(s.armies).find((x) => x.owner === ki && x.units.length > 0 && x.id !== k(s).urak[ki]?.sereg); return a?.province ?? T[EMBEREK[ki]!.szekhely]!; };
export const otthona = EMBER_HELY;
/** Kettéválasztja az úr hadát: `n` csapat elindul, a többi otthon marad. */
export function kivalaszt(s: GameState, ki: PlayerId, n: number): Army | null {
  const had = Object.values(s.armies).find((a) => a.owner === ki && a.units.length > 0 && a.id !== k(s).urak[ki]!.sereg); if (!had || n < 1) return null;
  if (n >= had.units.length) return had;
  return newArmy(s, ki, had.province, had.units.splice(0, n));
}

// --------------------------------------------------------------------- csata
export const nyilt = (p: number): boolean => ['meadow', 'moor'].includes(TARTOMANYOK[p]!.terep);
/** A két fél szorzói. Mind látszik a játékosnak, amit a felderítés igazol. */
export function feltetel(s: GameState, tatarTamad: boolean, honnan: number, hol: number, opt: { csali?: boolean; bekerites?: boolean; kiralyi?: boolean; batu?: boolean } = {}): MezeiFeltetel {
  const q = k(s), f = hatar(honnan, hol), mi: OddsModifier[] = [], ok: OddsModifier[] = [];
  if (opt.batu) ok.push({ label: 'k.szubeetej', mult: SZAM.tamTanc });
  if (opt.csali) ok.push({ label: 'k.csali', mult: SZAM.csali });
  if (opt.bekerites) ok.push({ label: q.allas === 'orseg' && opt.kiralyi ? 'k.bekeritesNem' : 'k.bekerites', mult: q.allas === 'orseg' && opt.kiralyi ? 1 : SZAM.bekerites });
  if (opt.kiralyi) { if (tatarTamad && q.allas === 'tabor') mi.push({ label: 'k.tabor', mult: SZAM.tabor + (vanTerv(s, 'szekervar') ? .1 : 0) }); if (tatarTamad && q.allas === 'orseg') mi.push({ label: 'k.orseg', mult: SZAM.orseg }); if (q.allas === 'roham') mi.push({ label: 'k.roham', mult: tatarTamad ? .92 : SZAM.roham }); }
  if (tatarTamad && f === 'hago') mi.push({ label: 'k.hago', mult: SZAM.hago + q.t[hol]!.torlasz * SZAM.torlasz + (q.karpatOr ? .35 : 0) });
  return tatarTamad ? { folyon: f === 'tisza' || f === 'duna', tam: ok, ved: mi } : { folyon: f === 'tisza' || f === 'duna', tam: mi, ved: ok };
}
export const csata = (s: GameState, tam: Army[], ved: Army[], hol: number, f: MezeiFeltetel): BattleReport => { k(s).csatak++; return mezeiCsata(s, new Rng(s.rng), tam, ved, hol, f); };
export const esely = mezeiEsely;

/** Mit lát ott a játékos? Null: semmit. `n` null: tudja, hogy ott vannak, de nem tudja, hányan. */
export function latott(s: GameState, a: Army): { n: number | null } | null {
  const q = k(s), p = a.province, friss = (q.latja[p] ?? 0) >= s.turn; if (a.owner !== TATAR) return { n: a.units.length };
  if (friss) return { n: a.units.length };
  const kunLat = (q.kunok === 'vendeg' || q.kunok === 'veled') && ['Kun puszta', 'Kunország', 'Halics–Volhínia'].includes(TARTOMANYOK[p]!.nev);
  if (q.kiraly.hol === p || SZOMSZED[p]!.includes(q.kiraly.hol)) return { n: a.units.length };
  return TARTOMANYOK[p]!.bel || kunLat ? { n: null } : null;
}
export const jobbPart = (p: number): boolean => JOBB_PART.includes(p);
export const kapu = (p: number): boolean => HAGO_KAPUK.includes(p);
/** Hány tartományra van tőled a legközelebbi tatár, akiről tudsz? */
export function legkozelebb(s: GameState): { tav: number; hol: number } | null {
  let b: { tav: number; hol: number } | null = null;
  for (const a of Object.values(s.armies)) if (a.owner === TATAR && a.units.length && latott(s, a)) { const t = tatarTav(s, a.province, k(s).kiraly.hol); if (!b || t < b.tav) b = { tav: t, hol: a.province }; }
  return b;
}
/** Mekkora a veszély, hogy a kör végén rád találnak: 0 nincs, 1 a közelben, 2 elérhetnek, 3 rajtad vannak. */
export function veszely(s: GameState): 0 | 1 | 2 | 3 { const l = legkozelebb(s); return !l || l.tav > 4 ? 0 : l.tav === 0 ? 3 : l.tav <= 2 ? 2 : 1; }
/** Mekkora eséllyel fognak el, ha a portya eléri a királyt. Nyílt szám: a játékos is ezt látja. */
export function elfogEsely(s: GameState): number {
  const q = k(s), h = q.kiraly.hol, had = db(vedok(s, h)), t = q.t[h]!; if (had >= 4) return 0;
  const vedett = t.elesett ? 0 : falEro(t) * .1 + t.termeszet * .12 + Math.min(2, t.orseg) * .08; return clamp(.62 - had * .1 - vedett, .05, .62);
}
