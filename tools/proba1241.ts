// SPDX-License-Identifier: AGPL-3.0-only
/** Gépi játszmák: `npx tsx tools/proba1241.ts [darab] [konnyu|kozepes|nehez] [stílus] [1238]`. Stílusonként kiírja a befejezések eloszlását. */
import { applyAction } from '../motor/engine/actions';
import type { GameState } from '../motor/engine/types';
import { BEL, HAGO_KAPUK, KI, KIRALY, KOTONY, SZOMSZED, T, TARTOMANYOK } from '../motor/k1241/adat';
import { csataEsely } from '../motor/k1241/harc';
import { jozan } from '../motor/k1241/jozan';
import { ujJatek } from '../motor/k1241/kezdet';
import { ajanlatEsely, kertFold } from '../motor/k1241/kulhon';
import { tilt } from '../motor/k1241/lepes';
import { db, eloSereg, fazis, jarhat, jeg, jobbPart, kedv, kiralyiHad, latott, szintje, tatarTav, tatarok } from '../motor/k1241/szabaly';
import { kovetkezo, tervAr } from '../motor/k1241/terv';
import type { Lepes, Nehezseg, Ut } from '../motor/k1241/tipus';

type Stilus = (s: GameState) => Lepes[];
const TIPP = ['Bihar–Szabolcs', 'Borsod–Újvár', 'Pest', 'Észak-Erdély', 'Csanád', 'Kalocsa–Bács', 'Gyulafehérvár', 'Ung–Borsova'];
/** Takarékos: a Duna őrségére és a zsoldra mindig hagy pénzt, különben a több lépés csak hamarabb üríti ki a kincstárat. */
const el = (s: GameState): Lepes[] => s.players[KIRALY]!.gold < 45 ? [] : TIPP.filter((n) => s.k1241!.t[T[n]!]!.otthon > 40).map((n) => ({ t: 'kiurit' as const, tart: T[n]! }));
/** Okos kitérés: ha a tatár közel van és gyenge a had, a legtávolabbi szomszéd felé megy. */
const fuss = (s: GameState): Lepes[] => {
  const q = s.k1241!, h = q.kiraly.hol, tatar = Object.values(s.armies).filter((a) => a.owner === KI.tatar && latott(s, a)), tav = (p: number): number => Math.min(99, ...tatar.map((a) => tatarTav(s, a.province, p))); if (fazis(s) !== 'haboru' || tav(h) > 1 || db(kiralyiHad(s)) >= 9) return [];
  const l = SZOMSZED[h]!.filter((p) => TARTOMANYOK[p]!.bel && jarhat(h, p) && !tatarok(s, p).length).sort((a, b) => tav(b) + (jobbPart(b) ? 2 : 0) - tav(a) - (jobbPart(a) ? 2 : 0)); return l[0] === undefined ? [] : [{ t: 'mozog', hova: l[0] }, { t: 'kiralyMegy', hova: l[0] }];
};
const epit = (s: GameState): Lepes[] => (fazis(s) !== 'epit' ? [] : [...BEL.filter((p) => s.provinces[p]!.owner === KIRALY && szintje(s.k1241!.t[p]!) < 3).map((p) => ({ t: 'epit' as const, tart: p, mi: 'kovar' as const })), ...BEL.map((p) => ({ t: 'urEpit' as const, tart: p }))]);
const duna = (s: GameState): Lepes[] => (s.turn >= 5 ? [{ t: 'duna' }] : []);
const kezd: Lepes[] = [{ t: 'megnyer', ur: KI.nyugat! }, { t: 'ado' }], hiv: Lepes[] = [{ t: 'hivas', hova: T.Pest! }, { t: 'mozog', hova: T.Pest! }, { t: 'megnyer', ur: KI.nyugat! }];
const tamad = (s: GameState, kuszob: number): Lepes[] => SZOMSZED[s.k1241!.kiraly.hol]!.filter((p) => tatarok(s, p).length && TARTOMANYOK[p]!.bel).flatMap((p) => { const l: Lepes = { t: 'mozog', hova: p }, e = jozan(s, l).find((x) => ['esely', 'tulero', 'folyonAt', 'felHad'].includes(x.id)); return e && (e.n ?? 0) >= kuszob ? [l] : []; });
let vel = 7; const gazdag = (s: GameState, n: number): boolean => s.players[KIRALY]!.gold >= n;
/** A megadott utak közül a legkevésbé előrehaladt következő lépése. */
const terv = (s: GameState, l: Ut[]): Lepes[] => l.map((u) => kovetkezo(s, u)).filter((x) => x !== null).sort((a, b) => tervAr(a) - tervAr(b)).map((id): Lepes => ({ t: 'terv', id }));
const STILUS: Record<string, Stilus> = {
  tetlen: () => [],
  csakDuna: (s) => (s.turn === 5 ? duna(s) : []),
  muhi: (s) => (s.turn === 1 ? kezd : s.turn === 2 ? hiv : s.turn === 5 ? [{ t: 'mozog', hova: T['Borsod–Újvár']! }] : []),
  // a tulajdonos próbajátéka: hadba hívás, aztán támadás, ahol csak lehet
  tamado: (s) => (s.turn === 1 ? kezd : s.turn === 2 ? hiv : fazis(s) === 'epit' ? epit(s) : [...tamad(s, 50), ...tamad(s, 50), ...fuss(s)]),
  duna: (s) => (s.turn === 1 ? [{ t: 'ado' }, { t: 'megnyer', ur: KI.nyugat! }] : fazis(s) === 'epit' ? epit(s) : [...fuss(s), ...(s.k1241!.dunaRes || !s.k1241!.dunaOr ? duna(s) : []), ...(jeg(s) && s.k1241!.dunaRes ? duna(s) : []), ...el(s)]),
  // ugyanaz, mint a duna, de közben háromszor rontja a pénzt
  rontas: (s) => (s.turn === 1 ? [{ t: 'penzront' }, { t: 'megnyer', ur: KI.nyugat! }] : s.turn === 2 || s.turn === 3 ? [{ t: 'penzront' }, ...STILUS.duna!(s)] : STILUS.duna!(s)),
  // had a Duna mögött, várak a parton
  dunaHad: (s) => (s.turn === 1 ? [{ t: 'megnyer', ur: KI.nyugat! }, { t: 'epit', tart: T['Győr–Moson']!, mi: 'foldvar' }] : s.turn === 2 ? [{ t: 'hivas', hova: T.Esztergom! }, { t: 'epit', tart: T.Baranya!, mi: 'foldvar' }] : fazis(s) === 'epit' ? epit(s) : [...(!s.k1241!.dunaOr && s.turn >= 5 ? duna(s) : []), ...(s.k1241!.dunaRes ? [...duna(s), ...duna(s)] : []), ...el(s)]),
  tisza: (s) => (s.turn === 1 ? [{ t: 'megnyer', ur: KI.nyugat! }, { t: 'epit', tart: T['Borsod–Újvár']!, mi: 'foldvar' }] : s.turn === 2 ? [{ t: 'hivas', hova: T['Borsod–Újvár']! }, { t: 'mozog', hova: T.Pest! }, { t: 'tisza' }] : fazis(s) === 'epit' ? epit(s) : [...(s.turn === 3 && s.k1241!.kiraly.hol === T.Pest ? [{ t: 'mozog', hova: T['Borsod–Újvár']! } as Lepes] : []), ...(s.k1241!.tiszaRes || !s.k1241!.tiszaOr ? [{ t: 'tisza' } as Lepes] : []), ...(s.k1241!.dunaRes || (s.turn === 10 && !s.k1241!.dunaOr) ? duna(s) : []), ...tamad(s, 65), ...el(s)]),
karpat: (s) => (s.turn === 1 ? [{ t: 'karpat' }, { t: 'megnyer', ur: KI.nyugat! }] : s.turn === 2 ? [...HAGO_KAPUK.slice(0, 3).map((p): Lepes => ({ t: 'torlasz', tart: p }))] : fazis(s) === 'epit' ? epit(s) : [...s.k1241!.horda.oszlopok.filter((o) => !TARTOMANYOK[o.hol]!.bel && !o.elment).map((o): Lepes => ({ t: 'torlasz', tart: o.kapu })), ...(s.turn === 3 ? [{ t: 'hivas', hova: T.Pest! } as Lepes] : []), ...tamad(s, 60), ...fuss(s), ...el(s)]),
  // a sereg ott várja Batut, ahol be akar törni: hadba hívás a hágóba, torlasz, szoros tábor
  hago: (s) => { const q = s.k1241!, cel = T['Ung–Borsova']!, kapuja = q.horda.oszlopok[0]!.kapu ?? cel, h = q.kiraly.hol, lep = SZOMSZED[h]!.filter((p) => TARTOMANYOK[p]!.bel && jarhat(h, p) && !tatarok(s, p).length).sort((a, b) => tatarTav(s, a, kapuja, false) - tatarTav(s, b, kapuja, false))[0]; return s.turn === 1 ? [{ t: 'karpat' }, { t: 'megnyer', ur: KI.nyugat! }, ...(h !== kapuja && lep !== undefined ? [{ t: 'mozog', hova: lep } as Lepes] : [])] : fazis(s) === 'epit' ? epit(s) : [...(h !== kapuja && lep !== undefined && s.turn < 6 ? [{ t: 'mozog', hova: lep } as Lepes] : []), ...(s.turn === 2 ? [{ t: 'hivas', hova: kapuja } as Lepes] : []), ...q.horda.oszlopok.filter((o) => !TARTOMANYOK[o.hol]!.bel && !o.elment).map((o): Lepes => ({ t: 'torlasz', tart: o.kapu })), ...tamad(s, 60), ...el(s)]; },
  // minden szomszédtól segítséget kér, közben a Dunát tartja
  kovetek: (s) => { const f = kertFold(s, 'ausztria'), l: Lepes[] = [{ t: 'ajanlat', orszag: 'ausztria', ker: ['sereg'], ad: f === undefined ? [] : [{ f: 'zalog', tart: f }] }, { t: 'ajanlat', orszag: 'cseh', ker: ['lovagok'], ad: [{ f: 'hazassag' }] }, { t: 'ajanlat', orszag: 'velence', ker: ['szamszerij'], ad: [{ f: 'kereskedelem' }] }]; return s.turn === 1 ? l : s.turn === 2 ? hiv : fazis(s) === 'epit' ? epit(s) : [...(!s.k1241!.dunaOr || s.k1241!.dunaRes ? duna(s) : []), ...fuss(s), ...el(s)]; },
  // ---- a teljes hadjárat gépi királyai (1238-tól)
  epito: (s) => (s.turn < 1 ? [...terv(s, ['ko', 'kard']), ...(gazdag(s, 30) ? BEL.filter((p) => s.provinces[p]!.owner === KIRALY).map((p): Lepes => ({ t: 'epit', tart: p, mi: szintje(s.k1241!.t[p]!) < 2 ? 'foldvar' : 'kovar' })) : [])] : [...terv(s, ['ko']), ...STILUS.duna!(s)]),
  harcos: (s) => (s.turn < 1 ? [...terv(s, ['kard']), { t: 'megnyer', ur: KI.nyugat! }, { t: 'megnyer', ur: KI.posa! }] : [...terv(s, ['kard']), ...STILUS.tamado!(s)]),
  kovetes: (s) => (s.turn < 1 ? [...terv(s, ['kovet']), { t: 'megnyer', ur: KI.nyugat! }] : [...terv(s, ['kovet']), ...(s.turn === 1 ? STILUS.kovetek!(s) : STILUS.duna!(s))]),
  // véletlenül nyomkod
  bolond: (s) => { const r = (n: number): number => { vel = (vel * 48271) % 2147483647; return vel % n; }, p = BEL[r(BEL.length)]!; return [{ t: 'ado' }, { t: 'penzront' }, { t: 'visszavesz', tart: p }, { t: 'feleget', tart: p }, { t: 'mozog', hova: SZOMSZED[s.k1241!.kiraly.hol]![0]! }, { t: 'kunElkuld' }, { t: 'kiurit', tart: p }, { t: 'terv', id: 'ijaszok' }].sort(() => r(3) - 1).slice(0, 2) as Lepes[]; },
  hodol: (s) => (s.turn >= 3 && fazis(s) === 'haboru' ? [{ t: 'targyal' }] : epit(s)),
};
const KEZDET = process.argv[5] === '1238' ? 1238 : 1240, N = Number(process.argv[2] ?? 60), NEH = (process.argv[3] ?? 'kozepes') as Nehezseg;
const valasz = (s: GameState, stil: string, i: number): number => { const j = s.k1241!.jelenetek[0]!; if (stil === 'tetlen') return 2; if (stil === 'hodol' && j.id === 'kan') return 0; if (j.id === 'kan') return 2; if (j.id === 'csata1') return s.k1241!.csata!.bek ? 2 : 0; if (j.id === 'csata2') return s.k1241!.csata!.fosereg ? 2 : 0; if (j.id === 'csata3') return 0; if (j.id === 'futas') return 1; return i % 3; };
for (const [nev, st] of Object.entries(STILUS)) {
  if (process.argv[4] && process.argv[4] !== nev) continue; if (!process.argv[4] && ['epito', 'harcos', 'kovetes', 'bolond'].includes(nev)) continue;
  const ki: Record<string, number> = {}; let nep = 0, csata = 0, at = 0, gy = 0, sum = 0, tobb = 0, roham = 0, kitert = 0; const ke: number[] = [];
  for (let i = 0; i < N; i++) {
    const s = ujJatek(`p${i}`, NEH, KEZDET); let g = 0;
    while (s.phase !== 'ended' && g++ < 400) {
      if (s.k1241!.jelenetek.length) { if (s.k1241!.jelenetek[0]!.id === 'csata1') { const e = csataEsely(s); sum += e; tobb = Math.max(tobb, e); gy++; } applyAction(s, { t: 'valaszt', n: valasz(s, nev, i + g) }); continue; }
      for (const l of st(s)) if (!s.k1241!.jelenetek.length && !tilt(s, l)) { const tam = l.t === 'mozog' && tatarok(s, l.hova).length > 0, r = applyAction(s, l); if (tam) { roham++; if (r.effects.some((x) => x.e === 'k1241' && x.hir.f === 'kitert')) kitert++; } }
      if (!s.k1241!.jelenetek.length && !s.k1241!.vege) { const r = applyAction(s, { t: 'korVege' }); if (!r.ok) throw new Error(r.error); }
    }
    if (g >= 400) throw new Error('nem ér véget'); const v = s.k1241!.vege!, kulcs = v.kimenet + (s.turn > 20 ? `+${v.epult.fok}` : ''); ki[kulcs] = (ki[kulcs] ?? 0) + 1; nep += v.nep; ke.push(v.nep); if (s.k1241!.atkelt) at++; csata += s.k1241!.csatak;
  }
  const rend = Object.entries(ki).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${Math.round(b / N * 100)}%`).join(', '), p = (x: number): string => ke.sort((a, b) => a - b)[Math.floor(N * x)]!.toFixed(0);
  console.log(`${nev.padEnd(9)} ${rend}\n          nép 10/50/90%: ${p(.1)}/${p(.5)}/${p(.9)} · csata ${(csata / N).toFixed(1)} · átkelt ${Math.round(at / N * 100)}% · nagy csata ${(gy / N).toFixed(1)}, kezdő esély átlag ${gy ? Math.round(sum / gy * 100) : 0}%, legnagyobb ${Math.round(tobb * 100)}% · te támadsz ${(roham / N).toFixed(1)}, kitérnek ${roham ? Math.round(kitert / roham * 100) : 0}%`);
}
void KIRALY; void KOTONY; void ajanlatEsely; void eloSereg; void kedv;
