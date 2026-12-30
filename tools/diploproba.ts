// SPDX-License-Identifier: AGPL-3.0-only
/** Lehet-e egyetlen gombbal nyerni? Négy stratégia: `gomb` (minden körben csak a „Mire mondanának igent?”), `nincs` (értelmes játék diplomácia nélkül), `vegyes` (ugyanaz, saját alkuval), `bolond` (véletlen lépések).
 * npx tsx tools/diploproba.ts [darab] [konnyu|kozepes|nehez] [stratégia|mind] [1238|1240] */
import { applyAction } from '../motor/engine/actions';
import type { GameState } from '../motor/engine/types';
import { BEL, HAGO_KAPUK, KI, KIRALY, SZOMSZED, T, TARTOMANYOK, URAK } from '../motor/k1241/adat';
import { ujJatek } from '../motor/k1241/kezdet';
import { AD_ERTEK, ORSZAG, ORSZAGOK, adKesz, adTilt, ajanlatEsely, javaslat, kerTilt } from '../motor/k1241/kulhon';
import { tilt } from '../motor/k1241/lepes';
import { db, fazis, jarhat, jeg, jobbPart, kiralyiHad, latott, szintje, tatarTav, tatarok } from '../motor/k1241/szabaly';
import { kovetkezo } from '../motor/k1241/terv';
import type { AdId, KerId, Lepes, Nehezseg } from '../motor/k1241/tipus';

const N = Number(process.argv[2] ?? 200), NEH = (process.argv[3] ?? 'kozepes') as Nehezseg, MIT = process.argv[4] ?? 'mind', KEZDET = process.argv[5] === '1240' ? 1240 : 1238;
/** Az értelmes játékos ennyi pénz alatt nem alkudozik: előbb a várak, a Duna és a zsold. */
const TARTALEK = Number(process.argv[6] ?? 60);
let vel = 7; const r = (n: number): number => { vel = (vel * 48271) % 2147483647; return vel % n; };
const arany = (s: GameState): number => s.players[KIRALY]!.gold, enyem = (s: GameState): number[] => BEL.filter((p) => s.provinces[p]!.owner === KIRALY);
/** A gomb: országról országra megy, mindenütt azt küldi, amit a gomb kitett. */
const gomb = (s: GameState): Lepes[] => { const l = [...ORSZAGOK]; const e = ((s.turn + 20) * 3) % l.length; return [...l.slice(e), ...l.slice(0, e)].flatMap((o): Lepes[] => { if (s.k1241!.kul[o.id].kovet) return []; const j = javaslat(s, o.id, null); return j ? [{ t: 'ajanlat', orszag: o.id, ker: j.ker, ad: j.ad }] : []; }); };
const fuss = (s: GameState): Lepes[] => {
  const q = s.k1241!, h = q.kiraly.hol, tatar = Object.values(s.armies).filter((a) => a.owner === KI.tatar && latott(s, a)), tav = (p: number): number => Math.min(99, ...tatar.map((a) => tatarTav(s, a.province, p))); if (fazis(s) !== 'haboru' || tav(h) > 1 || db(kiralyiHad(s)) >= 9) return [];
  const l = SZOMSZED[h]!.filter((p) => TARTOMANYOK[p]!.bel && jarhat(h, p) && !tatarok(s, p).length).sort((a, b) => tav(b) + (jobbPart(b) ? 2 : 0) - tav(a) - (jobbPart(a) ? 2 : 0)); return l[0] === undefined ? [] : [{ t: 'mozog', hova: l[0] }, { t: 'kiralyMegy', hova: l[0] }];
};
/** Értelmes játék: tervek, várak, torlaszok a békében, a háborúban a Duna vonala és a nép kimenekítése. */
const nincs = (s: GameState): Lepes[] => {
  const q = s.k1241!, t = (u: 'ko' | 'kard'): Lepes[] => { const id = kovetkezo(s, u); return id ? [{ t: 'terv', id }] : []; };
  if (fazis(s) === 'epit') return enyem(s).filter((p) => szintje(q.t[p]!) < 3).map((p) => ({ t: 'epit' as const, tart: p, mi: 'kovar' as const }));
  if (s.turn < 1) return [...t('ko'), ...t('kard'), ...(arany(s) >= 30 ? enyem(s).map((p): Lepes => ({ t: 'epit', tart: p, mi: szintje(q.t[p]!) < 2 ? 'foldvar' : 'kovar' })) : []), ...(arany(s) >= 45 ? [{ t: 'torlasz', tart: HAGO_KAPUK[(s.turn + 9) % HAGO_KAPUK.length]! } as Lepes] : [])];
  return [...t('ko'), ...(s.turn === 1 ? [{ t: 'megnyer', ur: KI.nyugat! } as Lepes] : []), ...fuss(s), ...(s.turn >= 5 && (q.dunaRes || !q.dunaOr) ? [{ t: 'duna' } as Lepes] : []), ...(jeg(s) && q.dunaRes ? [{ t: 'duna' } as Lepes] : []), ...(arany(s) >= 45 ? BEL.filter((p) => !jobbPart(p) && q.t[p]!.otthon > 40).slice(0, 8).map((p): Lepes => ({ t: 'kiurit', tart: p })) : [])];
};
/** Saját alku: kiválasztja a kérést, és egyenként próbálja az ajánlatokat, amíg jó esélyt lát. Körönként egy követ. */
const alku = (s: GameState): Lepes[] => {
  if (fazis(s) === 'epit' || arany(s) < TARTALEK || (s.turn >= 5 && (!s.k1241!.dunaOr || s.k1241!.dunaRes) && arany(s) < TARTALEK + 20)) return []; const l: [KerId, ('szilezia' | 'krakko' | 'ausztria' | 'cseh' | 'velence' | 'szerbia' | 'bosznia')][] = s.turn < 1 ? [['nemtamad', 'ausztria'], ['gabona', 'szerbia'], ['gabona', 'velence']] : [['feltart', 'krakko'], ['feltart', 'szilezia'], ['szamszerij', 'velence'], ['sereg', 'bosznia'], ['lovagok', 'cseh'], ['nepmenedek', 'ausztria']];
  for (const [ker, o] of l) { if (s.k1241!.kul[o].kovet || s.k1241!.kul[o].viszony === 'szovetseg' || kerTilt(s, o, ker) || !ORSZAG[o].adhat.includes(ker)) continue; const olcso: AdId[] = ['kesobb', 'penz', 'kereskedelem', 'hazassag'].filter((f) => !adTilt(s, o, f as AdId)) as AdId[]; for (const cs of [[], ...olcso.map((x) => [x]), ...olcso.flatMap((x, i) => olcso.slice(i + 1).map((y) => [x, y]))]) { const ad = cs.map((f) => adKesz(s, o, f)); if (ajanlatEsely(s, o, [ker], ad).esely >= .5) return [{ t: 'ajanlat', orszag: o, ker: [ker], ad }]; } } return [];
};
const bolond = (s: GameState): Lepes[] => { const p = BEL[r(BEL.length)]!, u = URAK[r(URAK.length)]!, o = ORSZAGOK[r(ORSZAGOK.length)]!, f = Object.keys(AD_ERTEK)[r(7)] as AdId, mind: Lepes[] = [{ t: 'ado' }, { t: 'penzront' }, { t: 'feleget', tart: p }, { t: 'kiurit', tart: p }, { t: 'megnyer', ur: u }, { t: 'torlasz', tart: HAGO_KAPUK[r(HAGO_KAPUK.length)]! }, { t: 'hivas', hova: p }, { t: 'duna' }, { t: 'karpat' }, { t: 'orseg', tart: p }, { t: 'epit', tart: p, mi: 'foldvar' }, { t: 'mozog', hova: SZOMSZED[s.k1241!.kiraly.hol]![r(SZOMSZED[s.k1241!.kiraly.hol]!.length)]! }, { t: 'ajanlat', orszag: o.id, ker: [o.adhat[r(o.adhat.length)]!], ad: [adKesz(s, o.id, f)] }]; return Array.from({ length: 5 }, () => mind[r(mind.length)]!); };
const STRAT: Record<string, (s: GameState) => Lepes[]> = { gomb, nincs, vegyes: (s) => { const l = nincs(s).filter((x) => !tilt(s, x)); return l.length && s.k1241!.lepes > 1 ? l : [...alku(s), ...l]; }, bolond };
const valasz = (s: GameState, i: number): number => { const j = s.k1241!.jelenetek[0]!; return j.id === 'kan' ? 2 : j.id === 'csata1' ? (s.k1241!.csata!.bek ? 2 : 0) : j.id === 'csata2' ? (s.k1241!.csata!.fosereg ? 2 : 0) : j.id === 'csata3' ? 0 : j.id === 'futas' ? 1 : i % 3; };
const JO = ['megallitva', 'karpatTart', 'tiszaTart', 'dunaTart', 'megmaradt'];
for (const [nev, st] of Object.entries(STRAT)) {
  if (MIT !== 'mind' && MIT !== nev) continue; const ki: Record<string, number> = {}; let nep = 0, elve = 0, jo = 0, csapat = 0, kovet = 0, igen = 0; vel = 7;
  for (let i = 0; i < N; i++) {
    const s = ujJatek(`d${i}`, NEH, KEZDET); let g = 0; const nez = (e: { e: string; hir?: { f: string; n?: number } }[]): void => { for (const x of e) if (x.e === 'k1241' && x.hir) { if (x.hir.f === 'kulMegjott' || x.hir.f === 'kulKevesebb') csapat += x.hir.n ?? 0; if (x.hir.f === 'kulIgen') igen++; } };
    while (s.phase !== 'ended' && g++ < 500) {
      if (s.k1241!.jelenetek.length) { nez(applyAction(s, { t: 'valaszt', n: valasz(s, i + g) }).effects as never); continue; }
      for (let n = 0; n < 4; n++) { const l = st(s).find((x) => !tilt(s, x)); if (!l || s.k1241!.jelenetek.length || s.k1241!.vege) break; if (l.t === 'ajanlat') kovet++; const e = applyAction(s, l); nez(e.effects as never); if (!e.ok) break; }
      if (!s.k1241!.jelenetek.length && !s.k1241!.vege) { const e = applyAction(s, { t: 'korVege' }); if (!e.ok) throw new Error(e.error); nez(e.effects as never); }
    }
    if (g >= 500) throw new Error('nem ér véget'); const v = s.k1241!.vege!; ki[v.kimenet] = (ki[v.kimenet] ?? 0) + 1; nep += v.nep; if (!['elfogva', 'szetesett', 'hodolt'].includes(v.kimenet)) elve++; if (JO.includes(v.kimenet)) jo++;
  }
  console.log(`${NEH.padEnd(8)} ${nev.padEnd(7)} győz ${Math.round(jo / N * 100)}% · túlél ${Math.round(elve / N * 100)}% · nép ${Math.round(nep / N)}% · segédcsapat ${(csapat / N).toFixed(1)} · követ ${(kovet / N).toFixed(1)}, igen ${(igen / N).toFixed(1)} | ${Object.entries(ki).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${Math.round(b / N * 100)}%`).join(', ')}`);
}
