// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Józan ész-szabály (TELJES_PROMPT 2. rész). Fokozat: 1 egy sor a gombon, 2 tanácsadó tiltakozik, 3 lehetetlen, okkal.
 * A tanácsadónak lehet saját érdeke, de a szám mindig igaz. Csak abból beszél, amit a játékos is tudhat.
 */
import type { GameState, PlayerId } from '../engine/types';
import { BEL, EPITES, KI, KIRALY, KOTONY, SZOMSZED, URAK, hatar, SZAM } from './adat';
import { varhatoPenz } from './kor';
import { kiteres, penzAr, tilt } from './lepes';
import { birtok, db, elfogEsely, eloSereg, epitMunka, esely, evszak, fazis, feltetel, jarhat, k, kapu, kedv, keszKor, kiralyiHad, korona, latott, oszlopa, tatarok, vedok, veszely, rontasHoz } from './szabaly';
import type { Lepes } from './tipus';

export interface Szo { fok: 1 | 2 | 3; id: string; ki?: PlayerId | 'maria' | 'tarnok'; n?: number; m?: number; p?: number }

/** Aki szól: az első élő, akinek a dolga; ha nincs, a tárnokmester. */
const szolo = (s: GameState, ...l: PlayerId[]): PlayerId | 'tarnok' => l.find((u) => k(s).urak[u]?.el) ?? 'tarnok';
const adas = (s: GameState, tart: number, ur: PlayerId): Szo[] => {
  const r: Szo[] = [], c = korona(s), m = c.enyem - 1, ov = birtok(s, ur).length + 1, ki = szolo(s, KI.kalman!, KI.matyas!);
  if (m * 3 < c.mind) r.push({ fok: 2, id: 'koronaFogy', ki, n: m, m: c.mind });
  if (ov * 4 > c.mind) r.push({ fok: 2, id: 'tulNagyUr', ki, n: ov, m: c.mind });
  if (kapu(tart) && kedv(s, ur) < 0) r.push({ fok: 2, id: 'hagoHaragosnak', ki, n: kedv(s, ur), p: tart });
  return r;
};
/** Minden szó, amit erről a lépésről el kell mondani, a legsúlyosabb elöl. */
export function jozan(s: GameState, l: Lepes): Szo[] {
  const t = tilt(s, l); if (t) return [{ fok: 3, id: t }];
  const q = k(s), r: Szo[] = [], had = kiralyiHad(s), n = db(had), penz = s.players[KIRALY]!.gold - penzAr(l), nador = q.nador ?? KI.kalman!;
  switch (l.t) {
    case 'adomany': r.push(...adas(s, l.tart, l.ur)); break;
    case 'visszavesz': {
      if (q.atadva.some((x) => x.p === l.tart)) { r.push({ fok: 1, id: 'szoszeges' }); break; }
      const u = s.provinces[l.tart]!.owner, ove = db(vedok(s, l.tart).filter((a) => a.owner === u)), kiket = new Set(q.dontesek.filter((d) => d.mi.startsWith('vissza:')).map((d) => d.mi)); kiket.add(`vissza:${u}`);
      if (ove > n) r.push({ fok: 2, id: 'erosebbNalad', ki: szolo(s, KI.matyas!, KI.kalman!), n: ove, m: n });
      if (kiket.size >= 3) r.push({ fok: 2, id: 'mindenkitol', ki: szolo(s, KI.kalman!), n: kiket.size });
      else r.push({ fok: 1, id: 'harag', n: 30 }); break;
    }
    case 'mozog': {
      const ell = tatarok(s, l.hova);
      if (ell.length && had.length) {
        const h = q.kiraly.hol, o = oszlopa(s, ell[0]!.id)!, ismert = ell.every((a) => latott(s, a)?.n != null), fo = ell.some((a) => a.id === o.fo), e = esely(s, had, ell, l.hova, feltetel(s, false, h, l.hova, { kiralyi: true, batu: o.id === 'batu' && fo }));
        const hivott = URAK.filter((u) => q.urak[u]!.el && q.urak[u]!.cel !== null).length, folyo = ['duna', 'tisza'].includes(hatar(h, l.hova)!);
        // amit nem láttatok, arról nem mond biztosat
        if (!ismert) r.push({ fok: 2, id: 'nemLattatok', ki: szolo(s, nador), p: l.hova });
        else if (fo && hivott > 0) r.push({ fok: 2, id: 'felHad', ki: szolo(s, nador), n: Math.round(e.esely * 100), m: hivott });
        else if (e.esely < .4) r.push({ fok: 2, id: folyo ? 'folyonAt' : 'tulero', ki: szolo(s, nador), n: Math.round(e.esely * 100), m: Math.round(e.tamVeszt * 100) });
        else r.push({ fok: 1, id: 'esely', n: Math.round(e.esely * 100), m: Math.round(kiteres(s, l.hova, ell, e.esely).esely * 100) });
      } else if (!evszak(s) && n >= 5 && q.t[l.hova]!.elelem + q.t[l.hova]!.raktar < 1) r.push({ fok: 2, id: 'nincsElelem', ki: 'tarnok', p: l.hova, n });
      break;
    }
    case 'kiralyMegy': if (SZOMSZED[l.hova]!.some((p) => jarhat(p, l.hova) && tatarok(s, p).length)) r.push({ fok: 2, id: 'vadasznak', ki: 'maria', p: l.hova }); break;
    case 'kunElkuld': { const kun = db(Object.values(s.armies).filter((a) => a.owner === KOTONY)), mind = kun + db(Object.values(s.armies).filter((a) => URAK.includes(a.owner) || a.owner === KIRALY)); r.push({ fok: 2, id: 'kunNelkul', ki: szolo(s, KI.kalman!), n: kun, m: mind }); break; }
    case 'urKuld': if (kapu(l.hova)) { const van = db(vedok(s, l.hova)) + (eloSereg(s, q.urak[l.ur]!.sereg)?.units.length ?? 0); if (van <= 1) r.push({ fok: 2, id: 'hagoEgyedul', ki: szolo(s, nador), n: Math.max(1, van), p: l.hova }); } break;
    case 'penzront': if (q.rontas) r.push({ fok: 2, id: 'rosszPenz', ki: 'tarnok', n: rontasHoz(s), m: (q.rontas + 1) * SZAM.rontasBev }); else r.push({ fok: 1, id: 'rontas', n: rontasHoz(s), m: SZAM.rontasBev }); break;
    case 'ado': { const legrosszabb = URAK.filter((u) => q.urak[u]!.el).reduce((a, b) => (kedv(s, b) < kedv(s, a) ? b : a)), pusztul = BEL.filter((p) => s.provinces[p]!.owner === KIRALY && q.t[p]!.dult > 0).length; if (kedv(s, legrosszabb) < -30 || pusztul) r.push({ fok: 2, id: 'adoLazit', ki: 'tarnok', n: kedv(s, legrosszabb), m: pusztul }); else r.push({ fok: 1, id: 'adoHarag', n: 7 }); break; }
    case 'epit': {
      const e = EPITES[l.mi], kesz = keszKor(s, epitMunka(l.mi, l.siet)); if (fazis(s) !== 'epit' && e.szint >= 3 && (kesz === null || kesz >= 3)) r.push({ fok: 2, id: 'keson', ki: 'tarnok', n: kesz ?? 20, p: l.tart });
      else if (fazis(s) === 'haboru' && e.szint >= 2 && (kesz === null || kesz > s.turn + 2)) r.push({ fok: 2, id: 'nemLeszKesz', ki: 'tarnok', p: l.tart, n: kesz ?? 20 }); break;
    }
    case 'feleget': { const marad = BEL.filter((p) => p !== l.tart && q.t[p]!.elelem > 0).length; if (marad < 5) r.push({ fok: 2, id: 'mindElegett', ki: szolo(s, KI.matyas!), n: marad }); else r.push({ fok: 1, id: 'ehseg', n: q.t[l.tart]!.elelem }); break; }
    case 'korVege': {
      const v = veszely(s), e = elfogEsely(s);
      if (v >= 2 && e > 0) r.push({ fok: q.vallalt && q.vallalt.e > 0 && e <= q.vallalt.e + .1 ? 1 : 2, id: 'elfoghatnak', ki: 'maria', n: Math.round(e * 100), p: q.kiraly.hol });
      const zsold = n; // a befolyó pénzt is nézi: ne ijesztgessen, ha a zsold kijön belőle
      if (!evszak(s) && s.players[KIRALY]!.gold < zsold - 4 && s.players[KIRALY]!.gold + varhatoPenz(s) < 5) r.push({ fok: q.vallalt?.zsold ? 1 : 2, id: 'nincsZsold', ki: 'tarnok', n: s.players[KIRALY]!.gold, m: zsold });
      if (q.tiszaRes) r.push({ fok: 2, id: 'tiszaRes', ki: szolo(s, nador), p: q.tiszaHol });
      if (q.dunaRes) r.push({ fok: 2, id: 'dunaRes', ki: szolo(s, KI.matyas!, KI.kalman!), p: q.jelek.find((j) => j.f === 'atkeles')!.hol });
      if (q.lepes > 0) r.push({ fok: 1, id: 'vanLepes', n: q.lepes });
      break;
    }
  }
  if (penzAr(l) >= 10 && !evszak(s) && penz < n - 6) r.push({ fok: 2, id: 'zsoldElmegy', ki: 'tarnok', n: penz, m: n });
  return r.sort((a, b) => b.fok - a.fok);
}
/** Ami most ténylegesen megállítja a játékost: ugyanaz a szó körönként egyszer. */
export const tiltakozas = (s: GameState, l: Lepes): Szo | null => jozan(s, l).find((x) => x.fok === 2 && !k(s).szolt.includes(x.id)) ?? null;
