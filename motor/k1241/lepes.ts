// SPDX-License-Identifier: AGPL-3.0-only
/** A játékos lépései. Előbb a tiltás (okkal), aztán az ár, végül a hatás: aki tiltott lépést kér, annál semmi nem változik. */
import { clamp, removeArmy } from '../engine/helpers';
import type { ActionResult } from '../engine/actions';
import type { Army, GameState } from '../engine/types';
import { AR, BEL, EPITES, FRIGYES, HAGO_KAPUK, KIRALY, KOTONY, NEM_ADHATO, SIET, SZAM, SZOMSZED, TARTOMANYOK, URAK, korAdat } from './adat';
import { csataNyit, urRng } from './harc';
import { VALASZOK, valasztJelenet } from './jelenetek';
import { korVege, vegeHa } from './kor';
import { HIRKOR, ajanlatTilt, ideer, igerve } from './kulhon';
import { birtok, eloSereg, epitMunka, jobbPart, otthona, esely, falEro, fazis, feltetel, hir, jarhat, jeg, jonne, k, kapu, kedv, kiralyiHad, kivalaszt, korona, oszlopa, raktarMax, szintje, tatarJarhat, tatarok, terjed, tett, ut, rontasHoz } from './szabaly';
import { levelKiderul } from './level';
import { tervAr, tervKor, tervTilt } from './terv';
import type { Lepes } from './tipus';

const INGYEN = new Set<Lepes['t']>(['szo', 'korVege', 'valaszt', 'allas', 'kinevez', 'megall', 'hazakuld']);
/** Hány lépésbe kerül? A királyi sereg első vonulása körönként ingyen van. */
export const lepesAr = (l: Lepes, s?: GameState): number => (INGYEN.has(l.t) ? 0 : s && (l.t === 'mozog' || l.t === 'utba') && (k(s).vonult !== s.turn || (l.t === 'utba' && marMozgott(s))) ? 0 : 1);
const marMozgott = (s: GameState): boolean => { const a = eloSereg(s, k(s).kiraly.sereg); return !!a?.moved && korAdat(s.turn).tempo < 4; };
/** A királyi sereg útja a célig, tatár állta föld nélkül. Null, ha nincs. */
export function seregUt(s: GameState, hova: number): number[] | null { const l = ut(s, k(s).kiraly.hol, hova); return l && l.length && !l.some((p) => tatarok(s, p).length) ? l : null; }
export const penzAr = (l: Lepes): number => (l.t === 'terv' ? tervAr(l.id) : l.t === 'maraszt' ? (l.mivel === 'penz' ? SZAM.maraszt : l.mivel === 'ajandek' ? AR.megnyer : 0) : l.t === 'epit' ? Math.round(EPITES[l.mi].ar * (l.siet ? SIET.ar : 1)) : ((AR as Record<string, number>)[l.t] ?? 0));
/** Ezeknek csak háborúban vagy a készülés idején van értelme. */
const HADI = new Set<Lepes['t']>(['hivas', 'kiurit', 'feleget', 'torlasz', 'felderit', 'duna', 'tisza', 'karpat', 'targyal', 'urKuld', 'cafol', 'rend']);

/** Miért nem lehet? Null, ha lehet. A kulcshoz a mondat a felület nyelvi fájljában van. */
export function tilt(s: GameState, l: Lepes): string | null {
  const q = k(s);
  if (q.vege) return 'k.vege';
  if (l.t === 'szo') return q.szolt.includes(l.id) ? 'k.marSzolt' : null;
  if (l.t === 'valaszt') return !q.jelenetek.length ? 'k.nincsJelenet' : VALASZOK[q.jelenetek[0]!.id][l.n] ? null : 'k.nincsIlyen';
  if (q.jelenetek.length) return 'k.elobbValassz';
  if (l.t === 'korVege') return null;
  if (s.turn < 1 && HADI.has(l.t) && l.t !== 'torlasz' && l.t !== 'felderit') return 'k.megBeke';
  if (lepesAr(l, s) > q.lepes) return 'k.nincsLepes';
  if (penzAr(l) > s.players[KIRALY]!.gold) return 'k.nincsPenz';
  if (HADI.has(l.t) && fazis(s) === 'epit') return 'k.beke';
  if ('tart' in l) {
    const t = q.t[l.tart], a = TARTOMANYOK[l.tart];
    if (!t || !a) return 'k.nincsIlyen';
    if (l.t === 'felderit') return null;
    if (!a.bel) return 'k.nemOrszag';
    if (tatarok(s, l.tart).length) return 'k.tatarVanOtt';
    const o = s.provinces[l.tart]!.owner;
    switch (l.t) {
      case 'adomany': return NEM_ADHATO.includes(l.tart) ? 'k.szekhely' : (korona(s).enyem - 1) * 6 < korona(s).mind ? 'k.nincsKiraly' : o !== KIRALY ? 'k.nemTied' : !URAK.includes(l.ur) || !q.urak[l.ur]?.el ? 'k.nemAdhato' : null;
      case 'visszavesz': if (fazis(s) === 'epit' && q.atadva.some((x) => x.p === l.tart)) return null; return o === KIRALY ? 'k.marTied' : !URAK.includes(o) ? 'k.nemVeheted' : null;
      case 'epit': {
        const e = EPITES[l.mi]; if (!e) return 'k.nincsIlyen'; if (q.adofizeto && e.szint >= 3) return 'k.kanTiltja'; if (o !== KIRALY) return 'k.urFolde'; if (t.epul) return 'k.marEpul';
        if (e.szint) return e.szint <= szintje(t) ? 'k.marVar' : l.mi === 'hegyivar' && !['mountain', 'hills'].includes(a.terep) ? 'k.nincsHegy' : null;
        return falEro(t) <= 0 ? 'k.nincsVar' : (t.kieg as string[]).includes(l.mi) ? 'k.marMegvan' : null;
      }
      case 'urEpit': return q.adofizeto && fazis(s) === 'epit' ? 'k.kanTiltja' : !URAK.includes(o) || !q.urak[o]?.el ? 'k.nemAdhato' : t.epul ? 'k.marEpul' : szintje(t) >= (fazis(s) === 'epit' ? 3 : 2) ? 'k.marVar' : kedv(s, o) < (fazis(s) === 'epit' ? 5 : 18) ? 'k.nemEpit' : null;
      case 'telepit': return fazis(s) !== 'epit' ? 'k.csakBeke' : t.elveszett < 8 ? 'k.nincsHely' : null;
      case 'orseg': return szintje(t) < 1 ? 'k.nincsVar' : t.orseg >= 3 ? 'k.teleOrseg' : null;
      case 'raktar': return szintje(t) < 1 ? 'k.nincsVar' : t.elelem < 1 ? 'k.nincsGabona' : t.raktar >= raktarMax(t) ? 'k.teleRaktar' : null;
      case 'kiurit': return t.otthon < 10 ? 'k.nincsNep' : null;
      case 'feleget': return t.elelem < 1 ? 'k.nincsGabona' : null;
      case 'torlasz': return !kapu(l.tart) ? 'k.nincsHago' : t.torlasz >= 2 ? 'k.teleTorlasz' : null;
    }
  }
  const sereg = eloSereg(s, q.kiraly.sereg), h = q.kiraly.hol;
  switch (l.t) {
    case 'hivas': return !TARTOMANYOK[l.hova]?.bel ? 'k.nemOrszag' : tatarok(s, l.hova).length ? 'k.tatarVanOtt' : null;
    case 'megnyer': return q.urak[l.ur]?.el ? null : 'k.halott';
    case 'duna': return q.dunaOr && !q.dunaRes ? 'k.marOrzik' : jeg(s) && q.jegKor === s.turn ? 'k.maTortek' : null;
    case 'tisza': return q.tiszaOr && !q.tiszaRes && !q.tiszaAt ? 'k.tiszaOrzik' : null;
    case 'karpat': return q.karpatOr ? 'k.karpatOrzik' : q.horda.oszlopok.every((o) => TARTOMANYOK[o.hol]!.bel) ? 'k.keso' : null;
    case 'targyal': return s.turn < 4 ? 'k.korai' : q.kovetKor !== null ? 'k.kovetUton' : q.lezajlott.filter((x) => x.startsWith('kan:')).length >= 2 ? 'k.nemTargyal' : null;
    case 'ajanlat': return ajanlatTilt(s, l.orszag, l.ker, l.ad) ?? igerve(s, l.orszag, l.ad);
    case 'ado': return s.provinces.some((p) => p.owner === KIRALY) ? null : 'k.nincsFold';
    case 'terv': return fazis(s) === 'epit' ? 'k.beke' : tervTilt(s, l.id);
    case 'penzront': return (q.rontas ?? 0) >= SZAM.rontasMax ? 'k.nemRonthato' : null;
    case 'rend': return q.rendek?.[l.rend] !== undefined ? 'k.marRend' : null;
    case 'cafol': return q.hamisLevel ? null : 'k.nincsLevel';
    case 'kunElkuld': return q.kunok === 'vendeg' || q.kunok === 'veled' ? null : 'k.nincsKun';
    case 'kinevez': return q.nador !== null ? 'k.vanNador' : URAK.includes(l.ur) && q.urak[l.ur]?.el ? null : 'k.halott';
    case 'mozog': return !sereg ? 'k.nincsSereg' : sereg.moved && korAdat(s.turn).tempo < 4 ? 'k.marMozgott' : !SZOMSZED[h]!.includes(l.hova) ? 'k.messze' : !TARTOMANYOK[l.hova]!.bel ? 'k.hataronTul' : !jarhat(h, l.hova) ? 'k.nincsUt' : null;
    case 'utba': return !sereg ? 'k.nincsSereg' : !TARTOMANYOK[l.hova]?.bel ? 'k.hataronTul' : l.hova === h ? 'k.marOtt' : tatarok(s, l.hova).length ? 'k.elobbMelle' : seregUt(s, l.hova) ? null : 'k.utElall';
    case 'megall': return q.utcel == null ? 'k.nincsUton' : null;
    case 'hazakuld': return !eloSereg(s, q.urak[l.ur]?.sereg ?? null) ? 'k.nincsItt' : hazaUt(s, l.ur) === null ? 'k.nincsHova' : null;
    case 'maraszt': { const u = q.urak[l.ur]; return !u?.el || !eloSereg(s, u.sereg) || u.cel !== null || eloSereg(s, u.sereg)!.province !== h ? 'k.nincsItt' : l.mivel === 'igeret' && (q.igeretek ?? []).some((x) => x.ur === l.ur) ? 'k.marIgerted' : null; }
    case 'kiralyMegy': return sereg ? 'k.seregNelNem' : !SZOMSZED[h]!.includes(l.hova) ? 'k.messze' : !TARTOMANYOK[l.hova]!.bel ? 'k.hataronTul' : tatarok(s, l.hova).length ? 'k.tatarVanOtt' : null;
    case 'urKuld': return !q.urak[l.ur]?.el || l.ur === FRIGYES ? 'k.nemKuldheted' : l.ur === KOTONY && q.kunok !== 'veled' && q.kunok !== 'vendeg' ? 'k.nincsKun' : jonne(s, l.ur).db < 1 ? 'k.nemJon' : !TARTOMANYOK[l.hova]?.bel ? 'k.nemOrszag' : null;
    case 'allas': return sereg ? null : 'k.nincsSereg';
    default: return null;
  }
}

/** Mekkora eséllyel térnek ki a csata elől, ha `e` az esélyed, és szabad az útjuk? */
export const kiterEsely = (e: number): number => (e <= .5 ? 0 : Math.min(.8, .3 + (e - .5) * 1.2));
export interface Kiteres { esely: number; /** Merre mehetnek. */ hova: number[]; okok: ('bekeritve' | 'egyUt' | 'uldozott' | 'ostromol')[] }
/**
 * Kitérnek-e, és merre? A színlelt vagy valódi visszavonulás a tatár harcmód része, ezért nyílt terepen gyakori.
 * De meg lehet fogni őket: ha minden út zárva (a te hadaid, őrzött folyó), nincs hová menniük; egyetlen kijáraton,
 * várostrom közben vagy rögtön egy előző kitérés után nehezebben szabadulnak. A felület is ezt írja ki.
 */
export function kiteres(s: GameState, hova: number, t: Army[], e: number): Kiteres {
  const honnan = k(s).kiraly.hol, ovek = t[0]!.owner, l = SZOMSZED[hova]!.filter((n) => n !== honnan && tatarJarhat(s, hova, n, false) && !Object.values(s.armies).some((a) => a.province === n && a.units.length && a.owner !== ovek)), okok: Kiteres['okok'] = [], fo = t.map((a) => oszlopa(s, a.id)).find((o, i) => o?.fo === t[i]!.id);
  let p = kiterEsely(e); if (p === 0) return { esely: 0, hova: l, okok }; if (!l.length) return { esely: 0, hova: l, okok: ['bekeritve'] };
  if (l.length === 1) { p *= .5; okok.push('egyUt'); }
  if (t.some((a) => { const o = oszlopa(s, a.id); return o?.kitert !== undefined && s.turn - o.kitert <= 1; })) { p *= .4; okok.push('uldozott'); }
  if (fo && k(s).t[hova]!.ostrom > 0) { p *= .5; okok.push('ostromol'); }
  return { esely: p, hova: l, okok };
}

/** Hová mehet haza: a saját, tatár nélküli földjére; ha az nincs, a legközelebbi nyugodt helyre a jobb parton. */
export function hazaUt(s: GameState, ur: number): number | null {
  const jo = (p: number): boolean => !tatarok(s, p).length, h = otthona(s, ur); if (TARTOMANYOK[h]?.bel && jo(h)) return h;
  return birtok(s, ur).find(jo) ?? BEL.find((p) => jobbPart(p) && jo(p)) ?? null;
}
/** Az úr hada hazaér: ha otthon is maradt embere, összeállnak, így legközelebb egyben hívható. */
export function hazaer(s: GameState, ur: number, p: number): void {
  const u = k(s).urak[ur]!, a = eloSereg(s, u.sereg); u.sereg = null; u.cel = null; u.var = 0; if (!a) return; a.province = p;
  const otthon = Object.values(s.armies).find((x) => x.owner === ur && x.id !== a.id && x.units.length > 0); if (otthon) { otthon.units.push(...a.units); a.units = []; removeArmy(s, a.id); }
}

/** Elindít egy urat a hadával. Visszaadja, hány csapat indult el. */
export function indul(s: GameState, ur: number, hova: number): number {
  const q = k(s), u = q.urak[ur]!, van = eloSereg(s, u.sereg);
  u.hivtad = true;
  if (van) { u.cel = van.province === hova ? null : hova; return van.units.length; }
  const n = jonne(s, ur).db, a = kivalaszt(s, ur, n);
  if (!a) { hir(s, { f: 'nemJon', ki: ur }); return 0; }
  if (a.province !== hova && !ut(s, a.province, hova)) { hir(s, { f: 'nincsUt', ki: ur }); return 0; }
  u.sereg = a.id; u.igert = a.units.length; u.cel = a.province === hova ? null : hova; u.var = 0;
  if (ur === KOTONY) q.kunok = 'veled';
  hir(s, { f: 'elindult', ki: ur, p: hova, honnan: a.province, n: a.units.length });
  return a.units.length;
}

function hat(s: GameState, l: Lepes): void {
  const q = k(s), rang = (u: number): string => `${l.t}-${u}-${s.turn}`;
  switch (l.t) {
    case 'szo': q.szolt.push(l.id); if (l.megis) q.dontesek.push({ kor: s.turn, mi: `akkoris:${l.id}` }); return;
    case 'korVege': korVege(s); return;
    case 'valaszt': valasztJelenet(s, l.n); vegeHa(s); return;
    case 'hivas': q.gyuleko = l.hova; { const nem = URAK.filter((u) => q.urak[u]!.el && kedv(s, u) < -8 && !q.lezajlott.some((x) => x === `megtagadta:${u}`)).sort((a, b) => kedv(s, a) - kedv(s, b))[0]; if (nem !== undefined) { q.lezajlott.push(`megtagadta:${nem}`); q.jelenetek.push({ id: 'megtagad', ki: nem }); } }
      for (const u of URAK) if (q.urak[u]!.el && !q.jelenetek.some((j) => j.id === 'megtagad' && j.ki === u)) indul(s, u, l.hova); if (q.kunok === 'vendeg' && kedv(s, KOTONY) > 0) indul(s, KOTONY, l.hova); return;
    case 'megnyer': tett(s, l.ur, rang(l.ur), SZAM.ajandek, 'ajandek'); q.urak[l.ur]!.hisz = clamp(q.urak[l.ur]!.hisz + 15, 0, 100); terjed(s, l.ur, SZAM.ajandek, rang(l.ur)); return;
    case 'adomany': {
      s.provinces[l.tart]!.owner = l.ur; tett(s, l.ur, rang(l.tart), SZAM.adomany, 'adomany'); terjed(s, l.ur, SZAM.adomany, rang(l.tart));
      for (const u of URAK) if (u !== l.ur) tett(s, u, `irigy-${rang(l.tart)}`, SZAM.irigyseg, 'irigyseg');
      hir(s, { f: 'adomany', p: l.tart, ki: l.ur }); return;
    }
    case 'visszavesz': {
      const at = q.atadva.find((x) => x.p === l.tart); if (at) { const c = q.kul[at.ki]; c.kedv -= at.vegleg ? 45 : 25; if (at.vegleg) c.viszony = 'ellenseg'; q.atadva = q.atadva.filter((x) => x !== at); s.provinces[l.tart]!.owner = KIRALY; for (const x of URAK) tett(s, x, rang(l.tart), 6, 'visszaszerez'); hir(s, { f: 'visszaszerez', p: l.tart, orszag: at.ki }); return; }
      const u = s.provinces[l.tart]!.owner; q.dontesek.push({ kor: s.turn, mi: `vissza:${u}`, p: l.tart }); s.provinces[l.tart]!.owner = KIRALY; tett(s, u, rang(l.tart), SZAM.visszavetel, 'visszavetel');
      for (const x of URAK) if (x !== u) tett(s, x, `felelem-${rang(l.tart)}`, SZAM.visszavetelMasok, 'felelem');
      hir(s, { f: 'visszavett', p: l.tart, ki: u }); return;
    }
    case 'epit': q.t[l.tart]!.epul = { mi: l.mi, kell: epitMunka(l.mi, l.siet), kesz: 0 }; hir(s, { f: 'epitkezik', p: l.tart, ok: l.mi }); return;
    case 'urEpit': { const o = s.provinces[l.tart]!.owner, mi = fazis(s) === 'epit' ? 'kovar' as const : 'foldvar' as const; q.t[l.tart]!.epul = { mi, kell: epitMunka(mi), kesz: 0 }; tett(s, o, rang(l.tart), -5, 'urEpit'); hir(s, { f: 'urEpit', p: l.tart, ki: o, ok: mi }); return; }
    case 'telepit': { const t = q.t[l.tart]!, n = Math.min(t.elveszett, 22); t.elveszett -= n; t.otthon += n; hir(s, { f: 'telepitett', p: l.tart, n }); return; }
    case 'orseg': q.t[l.tart]!.orseg++; q.t[l.tart]!.ijasz = true; return;
    case 'raktar': q.t[l.tart]!.elelem--; q.t[l.tart]!.raktar = Math.min(raktarMax(q.t[l.tart]!), q.t[l.tart]!.raktar + 2); return;
    case 'kiurit': { const t = q.t[l.tart]!, n = Math.round(t.otthon * .7); t.otthon -= n; t.rejtve += n; const o = s.provinces[l.tart]!.owner; if (o > KIRALY && q.urak[o]) tett(s, o, rang(l.tart), -6, 'kiurit'); hir(s, { f: 'kiurit', p: l.tart, n }); return; }
    case 'feleget': { q.t[l.tart]!.elelem = 0; const o = s.provinces[l.tart]!.owner; if (o > KIRALY && q.urak[o]) tett(s, o, rang(l.tart), -12, 'feleget'); hir(s, { f: 'feleget', p: l.tart }); return; }
    case 'torlasz': q.t[l.tart]!.torlasz++; return;
    case 'felderit': for (const p of [l.tart, ...SZOMSZED[l.tart]!]) q.latja[p] = s.turn + 1; levelKiderul(s); return;
    case 'duna':
      // jégen nem elég az őrség: naponta törni kell, és nem mindig sikerül
      if (jeg(s)) q.jegKor = s.turn;
      if (jeg(s) && q.dunaOr && !urRng(s).chance(SZAM.jegTores)) { hir(s, { f: 'jegNem', fontos: true }); return; } q.dunaOr = true; q.dunaRes = false; q.jelek = q.jelek.filter((j) => j.f !== 'atkeles'); return;
    case 'tisza': q.tiszaOr = true; q.tiszaRes = q.tiszaAt = false; q.jelek = q.jelek.filter((j) => j.f !== 'tiszaAt'); return;
    case 'karpat': q.karpatOr = true; for (const p of HAGO_KAPUK) if (!tatarok(s, p).length) q.t[p]!.torlasz = Math.min(2, q.t[p]!.torlasz + 1); return;
    case 'rend': q.rendek = { ...q.rendek, [l.rend]: s.turn + 1 }; hir(s, { f: 'rendHivva', ok: l.rend }); return;
    case 'targyal': q.kovetKor = s.turn + 1; hir(s, { f: 'kovetIndul' }); return;
    case 'ajanlat': q.kertek = [...(q.kertek ?? []).filter((x) => s.turn - x.kor < HIRKOR), { kor: s.turn, ki: l.orszag }]; q.kul[l.orszag].kovet = { ker: [...l.ker], ad: structuredClone(l.ad), kor: s.turn + ideer(s, l.orszag), fordulo: 1 }; hir(s, { f: 'kulKovet', orszag: l.orszag, n: ideer(s, l.orszag) }); return;
    case 'ado': s.players[KIRALY]!.gold += SZAM.ado; for (const u of URAK) tett(s, u, rang(u), SZAM.adoHarag, 'ado'); return;
    case 'terv': q.terv = { id: l.id, kesz: s.turn + tervKor(l.id) }; return;
    case 'penzront': s.players[KIRALY]!.gold += rontasHoz(s); q.rontas = (q.rontas ?? 0) + 1; for (const u of URAK) tett(s, u, 'rontas', SZAM.rontasHarag, 'rontas'); q.kul.velence.kedv -= 6; q.kul.ausztria.kedv -= 4; hir(s, { f: 'penzront' }); return;
    case 'cafol': q.hamisLevel = false; hir(s, { f: 'cafolat' }); return;
    case 'kunElkuld': q.kunok = 'elment'; q.dontesek.push({ kor: s.turn, mi: 'kunElkuld' }); for (const a of Object.values(s.armies)) if (a.owner === KOTONY) delete s.armies[a.id]; q.urak[KOTONY]!.sereg = null; q.urak[KOTONY]!.cel = null; hir(s, { f: 'kunElment', ki: KOTONY, fontos: true }); return;
    case 'kinevez': q.nador = l.ur; tett(s, l.ur, rang(l.ur), 18, 'nador'); terjed(s, l.ur, 18, rang(l.ur)); hir(s, { f: 'nador', ki: l.ur }); return;
    case 'urKuld': indul(s, l.ur, l.hova); return;
    case 'hazakuld': { const u = q.urak[l.ur]!, a = eloSereg(s, u.sereg)!, p = hazaUt(s, l.ur)!, n = a.units.length; hir(s, { f: 'hazakuldve', ki: l.ur, p, honnan: a.province, n }); hazaer(s, l.ur, p); u.hivtad = true; if (l.ur === KOTONY) q.kunok = 'vendeg'; return; }
    case 'allas': q.allas = l.allas; return;
    case 'megall': q.utcel = null; return;
    case 'maraszt': {
      const u = q.urak[l.ur]!; u.var = -2; if (l.mivel === 'penz') tett(s, l.ur, rang(l.ur), 6, 'maraszt'); if (l.mivel === 'ajandek') hat(s, { t: 'megnyer', ur: l.ur });
      if (l.mivel === 'igeret') { tett(s, l.ur, rang(l.ur), 10, 'maraszt'); q.igeretek = [...(q.igeretek ?? []), { ur: l.ur, kor: s.turn + 4, fold: birtok(s, l.ur).length }]; } hir(s, { f: 'maradt', ki: l.ur }); return;
    }
    case 'utba': { const p = seregUt(s, l.hova)!; if (!marMozgott(s)) hat(s, { t: 'mozog', hova: p[0]! }); q.utcel = q.kiraly.hol === l.hova ? null : l.hova; return; }
    case 'kiralyMegy': q.kiraly.hol = l.hova; return;
    case 'mozog': {
      q.vonult = s.turn; q.utcel = null;
      const honnan = q.kiraly.hol, had = kiralyiHad(s, honnan), t = tatarok(s, l.hova);
      if (t.length) {
        const o = oszlopa(s, t[0]!.id)!, fosereg = t.some((a) => a.id === o.fo), csali = q.horda.fogas?.f === 'csali' && q.horda.fogas.hol === l.hova;
        for (const a of had) a.moved = true;
        // a rossz csatát kerülik: ha gyengébbnek érzik magukat, elvonulnak előled, ha van hová
        const e = esely(s, had, t, l.hova, feltetel(s, false, honnan, l.hova, { kiralyi: true, csali, batu: o.id === 'batu' && fosereg }), 60).esely, ki = kiteres(s, l.hova, t, e);
        if (!csali && ki.esely > 0 && urRng(s).chance(ki.esely)) { const h = urRng(s).pick(ki.hova); for (const a of t) { a.province = h; const x = oszlopa(s, a.id); if (x && x.fo === a.id) x.hol = h; if (x) x.kitert = s.turn; } hir(s, { f: 'kitert', p: h, honnan: l.hova, oszlop: o.id, fontos: true }); }
        else { csataNyit(s, { hol: l.hova, honnan, tatarTamadt: false, oszlop: o.id, tatarok: t.map((a) => a.id), fosereg, bek: false, csali }); return; }
      }
      for (const a of had) if (s.armies[a.id]) { a.province = l.hova; a.moved = true; }
      q.kiraly.hol = l.hova; return;
    }
  }
}

export function lepes1241(s: GameState, l: Lepes): ActionResult {
  const ok = tilt(s, l); if (ok) return { ok: false, error: ok, effects: [] };
  const q = k(s), elott = q.hirek.length, kor = s.turn;
  q.lepes -= lepesAr(l, s); s.players[KIRALY]!.gold -= penzAr(l); hat(s, l);
  // korváltáskor a hírek listája újraindul, ezért ott az egészet adjuk vissza
  const uj = s.turn !== kor ? q.hirek : q.hirek.slice(elott);
  return { ok: true, effects: uj.map((h) => ({ e: 'k1241' as const, hir: h })) };
}
