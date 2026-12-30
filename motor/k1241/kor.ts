// SPDX-License-Identifier: AGPL-3.0-only
/** A világ köre: hadak jönnek, a tatár lép, élelem, pénz, jelek, vége. */
import { removeArmy } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { KORONA_KEZDET, BEL, EPITES, HABORU_VEGE, KIRALY, KOROK, KOTONY, SZAM, SZOMSZED, T, TARTOMANYOK, TATAR, TISZA_KERULO, URAK, hatar, korAdat } from './adat';
import { hadaOszlik, urRng } from './harc';
import { hordaKor } from './horda';
import { ujJelenetek } from './jelenetek';
import { kulKor, rendKor } from './kulhon';
import { TISZA_NYUGAT, db, elfogEsely, eloSereg, evszak, fazis, hir, itt, jarhat, jeg, jobbPart, k, kedv, kovarak, kiralyiHad, oszlop, oszlopErek, tatarok, tett, tiszaVonal, ut, vanTerv } from './szabaly';
import { hullam } from './hullam';
import { hazaUt, hazaer, seregUt } from './lepes';
import { levelJon, levelKiderul } from './level';
import { tervKorre } from './terv';
import type { Donto, Haboru, Kieg, Kimenet, OszlopId } from './tipus';

function hadakJonnek(s: GameState): void {
  const q = k(s), tempo = korAdat(s.turn).tempo;
  for (const u of [...URAK, KOTONY]) if (!q.urak[u]!.el) hadaOszlik(s, u); // régi mentések
  for (const key of Object.keys(q.urak)) {
    const ur = +key, u = q.urak[ur]!, a = eloSereg(s, u.sereg); if (!a) { u.sereg = null; u.cel = null; continue; }
    if (u.cel === null) {
      if (a.province !== q.kiraly.hol) continue; u.var++;
      // aki nem szeret és tétlenül áll a táborban, hazamegy
      if (u.var === 1 && kedv(s, ur) < -10) hir(s, { f: 'hazakeszul', ki: ur, n: a.units.length, fontos: true });
      if (u.var >= 2 && kedv(s, ur) < -10) { const n = a.units.length; hazaer(s, ur, hazaUt(s, ur) ?? a.province); hir(s, { f: 'hazament', ki: ur, n }); }
      continue;
    }
    const honnan = a.province, l = ut(s, honnan, u.cel); if (!l) { hir(s, { f: 'nincsUt', ki: ur }); u.cel = null; continue; }
    for (const p of l.slice(0, tempo)) { if (tatarok(s, p).length) break; a.province = p; }
    if (a.province === u.cel) { u.cel = null; u.var = 0; hir(s, { f: 'megjott', ki: ur, p: a.province, honnan, n: a.units.length }); }
    else if (a.province === honnan) hir(s, { f: 'elzarva', ki: ur, p: honnan }); else hir(s, { f: 'uton', ki: ur, p: a.province, honnan, n: a.units.length });
  }
}
/** Amit a táborban földben ígértél: ha négy kör alatt nem kapta meg, számon kéri. */
function igeretek(s: GameState): void {
  const q = k(s); q.igeretek = (q.igeretek ?? []).filter((x) => { if (!q.urak[x.ur]?.el || BEL.filter((p) => s.provinces[p]!.owner === x.ur).length > x.fold) return false; if (s.turn < x.kor) return true; tett(s, x.ur, `igeret-${x.kor}`, -22, 'szoszeges'); hir(s, { f: 'igeretTort', ki: x.ur, fontos: true }); return false; });
}
/** A több körös út következő szakasza. Megáll, ha tatár állna elé vagy mellé. */
function utKovet(s: GameState): void {
  const q = k(s), a = eloSereg(s, q.kiraly.sereg), cel = q.utcel ?? null; if (cel === null) return; if (!a || fazis(s) === 'epit' || !q.kiraly.szabad || q.csata || q.kiraly.hol === cel) { q.utcel = null; return; }
  const l = seregUt(s, cel), kov = l?.[0]; if (kov === undefined || SZOMSZED[kov]!.some((p) => TARTOMANYOK[p]!.bel && jarhat(p, kov) && tatarok(s, p).length)) { q.utcel = null; hir(s, { f: 'utMegall', p: q.kiraly.hol, fontos: true }); return; }
  const honnan = q.kiraly.hol; for (const x of kiralyiHad(s)) { x.province = kov; x.moved = true; } q.kiraly.hol = kov; q.vonult = s.turn; if (kov === cel) q.utcel = null; hir(s, { f: kov === cel ? 'utMegjott' : 'utMegy', p: kov, honnan, n: l!.length - 1 });
}
/** Mennyivel változik a kincstár a kör végén? Ugyanez a szám látszik a felületen. */
export function varhatoPenz(s: GameState): number {
  const q = k(s), n = BEL.filter((p) => s.provinces[p]!.owner === KIRALY && q.t[p]!.dult < 2 && !tatarok(s, p).length).length, /* minden királyi föld hoz valamit: kilencig egy kilencedet, afölött kevesebbet, a kezdeti birtok másfélszeres bevétel */ fold = n <= 9 ? n / 9 : 1 + .5 * (n - 9) / (KORONA_KEZDET - 9), nep = fazis(s) === 'epit' ? .35 + .65 * nepMutato(s) / 100 : 1;
  return Math.round(korAdat(s.turn).bev * Math.min(1.5, fold) * nep) - Math.round(db(kiralyiHad(s)) * SZAM.zsold) - q.vamKedv * 3 - (q.rontas ?? 0) * SZAM.rontasBev - (q.adofizeto ? 22 : 0);
}
function elelemPenz(s: GameState): void {
  const q = k(s), had = kiralyiHad(s), n = db(had), t = q.t[q.kiraly.hol]!, gazda = s.players[KIRALY]!;
  if (!evszak(s) && n >= 5) {
    if (t.elelem > 0) t.elelem--; else if (t.raktar > 0) t.raktar--;
    else { const a = had.reduce((x, y) => (y.units.length > x.units.length ? y : x)); a.units.pop(); if (!a.units.length) removeArmy(s, a.id); hir(s, { f: 'eheztek', p: q.kiraly.hol, n: 1 }); }
  }
  gazda.gold += varhatoPenz(s);
  if (gazda.gold < 0) { gazda.gold = 0; hir(s, { f: 'nincsZsold', fontos: true }); for (const u of URAK) tett(s, u, 'zsold', -10, 'zsold'); }
}
/** Az erdőbe, mocsárba húzódott nép élelem nélkül fogy. Békében hazajön, és lassan újra benépesül a föld. */
function rejtekek(s: GameState): void {
  if (fazis(s) === 'epit') { for (const p of BEL) { const t = k(s).t[p]!, uj = Math.min(t.elveszett, Math.round(2 + t.elveszett * .05)); t.otthon += t.rejtve + uj; t.rejtve = 0; t.elveszett -= uj; t.dult = Math.max(0, t.dult - 1); t.elelem = Math.min(3, t.elelem + 1); t.ostrom = 0; } return; }
  if (evszak(s)) return;
  for (const p of BEL) { const t = k(s).t[p]!; if (s.turn === 9 && !tatarok(s, p).length && t.dult < 3) t.elelem = Math.min(3, t.elelem + 1); if (t.rejtve < 1 || t.raktar > 0) continue; const el = Math.round(t.rejtve * (t.elelem > 0 ? .04 : .11) * (vanTerv(s, 'menekites') ? .5 : 1)); t.rejtve -= el; t.elveszett += el; }
}
function epites(s: GameState): void {
  const m = korAdat(s.turn).munka;
  k(s).t.forEach((t, p) => {
    const e = t.epul; if (!e) return; if (tatarok(s, p).length) { hir(s, { f: 'epitesOda', p }); return; }
    e.kesz += m; if (e.kesz < e.kell) return; const uj = EPITES[e.mi].szint; t.epul = null;
    if (uj) { t.szint = uj; t.elesett = false; t.ostrom = 0; t.orseg = Math.max(t.orseg, uj >= 3 ? 1 : 0); } else if (!t.kieg.includes(e.mi as Kieg)) t.kieg.push(e.mi as Kieg);
    hir(s, { f: 'felepult', p, ok: e.mi });
  });
}
/** Hány vár vigyázza a folyót ezen a szakaszon? A folyó menti vár segíti az őrséget. */
export const partiVar = (s: GameState, p: number, f: 'duna' | 'tisza'): number => SZOMSZED[p]!.filter((n) => (f === 'duna' ? hatar(p, n) === 'duna' && jobbPart(n) : tiszaVonal(p, n) && TISZA_NYUGAT.includes(n)) && k(s).t[n]!.szint >= 2 && !k(s).t[n]!.elesett).length;
/** Mekkora eséllyel találnak rést ezen a szakaszon a következő körben? A felület is ezt írja ki. */
export function resEsely(s: GameState, p: number, f: 'duna' | 'tisza'): number {
  const q = k(s), ott = db(kiralyiHad(s)), kozel = [q.kiraly.hol, ...SZOMSZED[q.kiraly.hol]!].includes(p) && (f === 'duna' ? jobbPart(q.kiraly.hol) || q.kiraly.hol === p : true); if (ott >= 6 && kozel) return 0;
  const alap = (f === 'duna' ? .55 : .36) + (jeg(s) ? .25 : 0) + (f === 'tisza' && p === T[TISZA_KERULO[0]] ? .15 : 0); return Math.max(.1, alap - partiVar(s, p, f) * .1 - (f === 'duna' && vanTerv(s, 'orhelyek') ? .08 : 0) - (ott >= 3 && kozel ? .2 : 0));
}
/** A csel jele: hol és mi látszik belőle. Biztosat csak a felderítő mond. */
function jelek(s: GameState): void {
  const q = k(s), f = q.horda.fogas, rng = urRng(s), lat = (p: number): boolean => (q.latja[p] ?? 0) >= s.turn; q.jelek = [];
  if (f) q.jelek.push({ f: f.f, hol: f.hol, biztos: lat(oszlop(s, f.oszlop).hol) });
  for (const o of q.horda.oszlopok) if (eloSereg(s, o.fo) && !TARTOMANYOK[o.hol]!.bel && o.belep === s.turn) q.jelek.push({ f: 'kozel', hol: o.kapu, biztos: lat(o.hol) });
  // ahol őrzik a folyót, ott rést keresnek rajta; a rés helye egy körrel előbb látszik
  const csapatok = q.horda.oszlopok.flatMap((o) => [o.fo, o.portya].flatMap((i) => { const a = eloSereg(s, i); return a ? [{ p: a.province, fo: i === o.fo }] : []; }));
  q.dunaRes = false; q.tiszaRes = false;
  if (q.dunaOr && (s.turn >= 6)) { const l = csapatok.filter((a) => !jobbPart(a.p) && (jeg(s) || !a.fo) && SZOMSZED[a.p]!.some((n) => hatar(a.p, n) === 'duna' && TARTOMANYOK[n]!.bel)); if (l.length) { const p = rng.pick(l).p; if (rng.chance(resEsely(s, p, 'duna'))) { q.dunaRes = true; q.dunaHol = p; q.jelek.push({ f: 'atkeles', hol: p, biztos: lat(p) }); } } }
  if (q.tiszaOr && !q.tiszaAt) { const l = csapatok.filter((a) => !TISZA_NYUGAT.includes(a.p) && SZOMSZED[a.p]!.some((n) => tiszaVonal(a.p, n))); if (l.length) { const p = rng.pick(l).p; if (rng.chance(resEsely(s, p, 'tisza'))) { q.tiszaRes = true; q.tiszaHol = p; q.jelek.push({ f: 'tiszaAt', hol: p, biztos: lat(p) }); } } }
  if (jeg(s) && fazis(s) === 'haboru') q.jelek.push({ f: 'jeg', hol: T.Esztergom!, biztos: true });
  if (q.hamisLevel) { q.jelek.push({ f: 'level', hol: q.kiraly.hol, biztos: false }); for (const p of BEL) { const t = q.t[p]!, n = Math.round(t.rejtve * .3); if (t.dult > 0 && n) { t.rejtve -= n; t.otthon += n; } } }
}
export function nepMutato(s: GameState, l: number[] = BEL): number {
  const suly = l.reduce((n, p) => n + TARTOMANYOK[p]!.nepsuly, 0); return l.reduce((n, p) => n + (100 - k(s).t[p]!.elveszett) * TARTOMANYOK[p]!.nepsuly, 0) / suly;
}
/** Ez alatt az ország szétesett. A felület is ezt írja ki. */
export const NEP_HATAR = 55;
/** Hogyan állna a háború, ha most érne véget? A felület ebből mondja meg, mi hiányzik még. */
export function merleg(s: GameState): Haboru {
  const q = k(s), ny = BEL.filter(jobbPart), ke = BEL.filter((p) => !jobbPart(p)), nep = nepMutato(s), nyugat = nepMutato(s, ny), kelet = nepMutato(s, ke), koz = nepMutato(s, TISZA_NYUGAT), varak = BEL.filter((p) => q.t[p]!.szint > 0 && !q.t[p]!.elesett).length;
  const veszt = Object.fromEntries(q.horda.oszlopok.map((o) => [o.id, o.elment ? 0 : 1 - oszlopErek(s, o) / o.kezdo])) as Record<OszlopId, number>, itt_ = q.horda.oszlopok.filter((o) => !o.elment), ossz = Math.max(1, itt_.reduce((n, o) => n + o.kezdo, 0)), maradt = itt_.reduce((n, o) => n + oszlopErek(s, o), 0);
  const benn = itt_.filter((o) => oszlopErek(s, o) > 0 && TARTOMANYOK[o.hol]!.bel).length, volt = BEL.filter((p) => q.t[p]!.szint > 0).length, tort = q.horda.oszlopok.filter((o) => o.elment || oszlopErek(s, o) === 0).length, kimenet: Kimenet = !q.kiraly.szabad ? 'elfogva' : q.adofizeto ? 'hodolt' : itt_.length && maradt / ossz <= .24 ? 'megallitva' : nep < NEP_HATAR ? 'szetesett' : q.karpatOr && (benn <= 1 || (benn <= 2 && nep >= 66)) ? 'karpatTart' : q.tiszaOr && koz >= 65 && (!q.tiszaAt || !TISZA_NYUGAT.some((p) => tatarok(s, p).length)) ? 'tiszaTart' : !q.atkelt && nyugat >= 90 ? 'dunaTart' : nep >= 66 && (varak >= volt * .75 || tort >= 2) ? 'megmaradt' : 'romokon';
  // mi döntött? A jó végnél az, ami megfogta őket, a rossznál az, ami elveszett
  const megsemm = q.horda.oszlopok.filter((o) => !o.elment && oszlopErek(s, o) === 0).length, fordult = q.horda.oszlopok.filter((o) => o.elment).length, d: Donto[] = [], sereg = db(kiralyiHad(s)), be = (ha: boolean, mi: Donto['mi'], n: number): void => { if (ha) d.push({ mi, n }); };
  be(kimenet === 'elfogva', 'fogoly', 0); be(kimenet === 'hodolt', 'hodolat', 0); be(megsemm > 0, 'oszlop', megsemm); be(fordult > 0, 'fordult', fordult); be(kimenet === 'karpatTart', 'karpat', 0); be(kimenet === 'tiszaTart', 'tisza', 0); be(kimenet === 'dunaTart', 'duna', 0);
  if (['romokon', 'szetesett', 'elfogva'].includes(kimenet)) { be(nep < 66, 'nep', Math.round(100 - nep)); be(q.atkelt, 'atkelt', 0); be(varak < volt * .75, 'varveszt', volt - varak); be(sereg < 3, 'sereg0', sereg); } be(varak >= volt * .75, 'var', varak);
  return { kimenet, kor: s.turn, nep, kelet, nyugat, varak, oszlopVeszt: veszt, donto: d.slice(0, 3) };
}
/** Vége a háborúnak: a tatár kivonul, a hadak hazamennek, jön az újjáépítés. */
export function haboruVege(s: GameState): void {
  const q = k(s); q.haboru = merleg(s); for (const a of Object.values(s.armies)) if (a.owner === TATAR) removeArmy(s, a.id);
  q.dunaOr = q.tiszaOr = q.karpatOr = false; q.jelek = []; q.csata = null; q.dunaRes = q.tiszaRes = q.hamisLevel = false; q.horda.fogas = null; q.kovetKor = null; q.jelenetek = q.jelenetek.filter((j) => !['futas', 'csata1', 'csata2', 'csata3', 'szokott', 'ugrin', 'jeg', 'sziget', 'kan', 'menekultek', 'erzsebet', 'rusz', 'pereg', 'haditanacs', 'ketur'].includes(j.id));
  for (const u of Object.values(q.urak)) { u.sereg = null; u.cel = null; } for (const x of q.segedhad) { const a = eloSereg(s, q.kiraly.sereg); if (a) a.units.splice(Math.max(1, a.units.length - x.db)); } q.segedhad = [];
  s.turn = HABORU_VEGE + 1; hir(s, { f: 'kivonultak', fontos: true });
  if (q.haboru.kimenet !== 'szetesett') q.jelenetek.push({ id: 'kivonulas' });
}
export function vegeHa(s: GameState): void {
  const q = k(s); if (q.vege) return; if (q.kiraly.szabad && !q.haboru && fazis(s) === 'haboru' && q.horda.oszlopok.length && merleg(s).kimenet === 'megallitva' && !q.jelenetek.length) haboruVege(s);
  if (q.kiraly.szabad && q.haboru?.kimenet !== 'szetesett' && (s.turn <= KOROK.length || q.jelenetek.length)) return;
  const h = q.haboru ?? merleg(s), nyomas = Object.entries(q.nyomas).filter(([, n]) => n > 0).map(([mi, n]) => ({ mi, n })).sort((a, b) => b.n - a.n), kovar = kovarak(s), nep = nepMutato(s);
  q.vege = { kimenet: q.kiraly.szabad ? h.kimenet : 'elfogva', nep: h.nep, kelet: h.kelet, nyugat: h.nyugat, varak: h.varak, oszlopVeszt: h.oszlopVeszt, ...(h.donto ? { donto: h.donto } : {}), nyomas, epult: { kovar, elotte: q.kovarElotte, nep, fok: kovar >= q.kovarElotte + 8 && nep >= 75 ? 2 : kovar >= q.kovarElotte + 4 ? 1 : 0 } }; if (s.turn > KOROK.length) { const w = q.vege.hullam = hullam(s), veg = (['h85Vege0', 'h85Vege1', 'h85Vege2'] as const)[w.fok]; hir(s, { f: 'h85Be', p: w.ut[0]!.p, fontos: true }); for (const x of w.ut.slice(0, 9)) hir(s, x.tart ? { f: 'h85Tart', p: x.p } : { f: 'h85Dul', p: x.p }); hir(s, { f: veg, fontos: true }); } s.phase = 'ended';
}
export function korVege(s: GameState): void {
  const q = k(s); q.vallalt = { hol: q.kiraly.hol, e: Math.max(elfogEsely(s), q.vallalt?.e ?? 0), zsold: s.players[KIRALY]!.gold < db(kiralyiHad(s)) - 4 }; q.hirek = []; q.szolt = []; const hab = fazis(s) !== 'epit';
  hadakJonnek(s); if (hab && s.turn > 0) hordaKor(s);
  if (q.kiraly.szabad) {
    elelemPenz(s); epites(s); rejtekek(s);
    if (q.kunok === 'vendeg' && kedv(s, KOTONY) <= -30 && s.turn >= 3 && hab) { q.kunok = 'elment'; for (const a of itt(s, T.Csanád!)) if (a.owner === KOTONY) removeArmy(s, a.id); hir(s, { f: 'kunElment', ki: KOTONY, fontos: true }); }
    for (const a of Object.values(s.armies)) a.moved = false;
    if (hab && s.turn >= HABORU_VEGE) haboruVege(s); else s.turn++;
    q.lepes = q.nador === null ? SZAM.lepes - 1 : SZAM.lepes; igeretek(s); utKovet(s);
    if (s.turn <= KOROK.length && q.haboru?.kimenet !== 'szetesett') { if (fazis(s) === 'haboru') { levelKiderul(s); jelek(s); levelJon(s); } kulKor(s); rendKor(s); tervKorre(s); if (s.turn === -4) hir(s, { f: 'vlagyimir' }); if (s.turn === -1) hir(s, { f: 'csernyihiv' }); ujJelenetek(s); }
  }
  vegeHa(s);
}
