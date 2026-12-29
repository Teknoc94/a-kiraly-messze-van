import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { BEL, EPITES, HABORU_VEGE, KI, KIRALY, KOROK, T, TATAR } from '../k1241/adat';
import { csataEsely } from '../k1241/harc';
import { ostromUtem } from '../k1241/horda';
import { ujJatek } from '../k1241/kezdet';
import { ajanlatEsely, ORSZAGOK } from '../k1241/kulhon';
import { tilt } from '../k1241/lepes';
import { falEro, fazis, szintje, tatarJarhat, TISZA_NYUGAT, tiszaVonal } from '../k1241/szabaly';
import { SZOMSZED } from '../k1241/adat';
import type { AdId, Lepes } from '../k1241/tipus';

const lep = (s: GameState, l: Lepes): void => { const r = applyAction(s, l); expect(r.ok, `${l.t}: ${r.error}`).toBe(true); };
const dont = (s: GameState): void => { while (s.k1241!.jelenetek.length) lep(s, { t: 'valaszt', n: 1 }); };
const kor = (s: GameState): void => { dont(s); lep(s, { t: 'korVege' }); dont(s); };
describe('várépítés', () => {
  it('csak királyi földön építhet a király, és hegyi vár csak hegyen', () => { const s = ujJatek('v'); dont(s); s.players[KIRALY]!.gold = 500;
    for (const p of BEL) { const sajat = s.provinces[p]!.owner === KIRALY; expect(tilt(s, { t: 'epit', tart: p, mi: 'kovar' }) === 'k.urFolde').toBe(!sajat); } expect(tilt(s, { t: 'epit', tart: T.Pest!, mi: 'hegyivar' })).toBe('k.nincsHegy'); });
  it('a sánc egy kör alatt áll, a kővár több kör, a siettetett hamarabb kész', () => { const kesz = (mi: 'sanc' | 'kovar', siet: boolean): number => { const s = ujJatek('v2'); dont(s); s.players[KIRALY]!.gold = 500; s.k1241!.t[T.Pest!]!.szint = 0; lep(s, { t: 'epit', tart: T.Pest!, mi, siet }); for (let i = 1; i < 14; i++) { for (const a of Object.values(s.armies)) if (a.owner === TATAR) delete s.armies[a.id]; kor(s); if (!s.k1241!.t[T.Pest!]!.epul) { expect(szintje(s.k1241!.t[T.Pest!]!)).toBe(EPITES[mi].szint); return i; } } return 99; };
    expect(kesz('sanc', false)).toBe(1); const l = kesz('kovar', false), gy = kesz('kovar', true); expect(l).toBeGreaterThan(3); expect(gy).toBeLessThan(l); });
  it('a félkész fal is véd, a nagyobb fokozat tovább bírja', () => { const s = ujJatek('v3'), t = s.k1241!.t[T.Pest!]!; t.szint = 0; t.epul = { mi: 'kovar', kell: 8, kesz: 0 }; expect(falEro(t)).toBe(0); t.epul.kesz = 6; expect(falEro(t)).toBeGreaterThan(0); t.epul = null; const u = [1, 2, 3, 4].map((z) => { t.szint = z; return ostromUtem(s, T.Pest!, 10); }); expect([...u].sort((a, b) => b - a)).toEqual(u); });
});
describe('a Tisza vonala', () => {
  it('őrizve csak a jelzett résnél jutnak át rajta', () => { let at = 0; for (let i = 0; i < 40; i++) { const s = ujJatek(`t${i}`); for (let g = 0; g < 14 && !s.k1241!.vege && fazis(s) !== 'epit'; g++) { dont(s); if (s.k1241!.vege || fazis(s) === 'epit') break; s.players[KIRALY]!.gold = 60; if (!tilt(s, { t: 'tisza' }) && !s.k1241!.tiszaOr && s.turn < 3) lep(s, { t: 'tisza' }); const q = s.k1241!; if (q.tiszaOr) for (const a of BEL) for (const b of SZOMSZED[a]!) if (tiszaVonal(a, b) && !TISZA_NYUGAT.includes(a) && tatarJarhat(s, a, b, false)) expect(q.tiszaRes && q.tiszaHol === a, `${a}->${b}`).toBe(true); const elott = q.tiszaRes, volt = q.tiszaAt; lep(s, { t: 'korVege' }); if (!volt && s.k1241!.tiszaAt) { at++; expect(elott).toBe(true); } } } expect(at).toBeGreaterThan(0); });
});
describe('csata és szövetség', () => {
  it('soha nincs biztos csata, és a csel két irányba mehet', () => { let n = 0; const h = new Set<string>(); for (let i = 0; i < 60; i++) { const s = ujJatek(`c${i}`, 'konnyu'); for (let g = 0; g < 80 && !s.k1241!.vege; g++) { const j = s.k1241!.jelenetek[0]; if (j) { if (j.id === 'csata1' || j.id === 'csata2') { const e = csataEsely(s); n++; h.add(s.k1241!.csata!.hatral); expect(e).toBeLessThanOrEqual(.95); expect(e).toBeGreaterThanOrEqual(0); } lep(s, { t: 'valaszt', n: 0 }); continue; } if (s.turn === 2 && !tilt(s, { t: 'hivas', hova: T.Pest! })) lep(s, { t: 'hivas', hova: T.Pest! }); dont(s); if (!s.k1241!.vege) lep(s, { t: 'korVege' }); } } expect(n).toBeGreaterThan(20); expect(h.size).toBe(2); });
  it('többet adva nő az esély, többet kérve csökken, és sosem biztos', () => { const s = ujJatek('d'); for (const o of ORSZAGOK) { const ker = [o.adhat[0]!], e = ajanlatEsely(s, o.id, ker, []).esely; expect(ajanlatEsely(s, o.id, o.adhat.slice(0, 3), []).esely).toBeLessThanOrEqual(e); for (const f of Object.keys(o.kedvel) as AdId[]) expect(ajanlatEsely(s, o.id, ker, [{ f }]).esely).toBeGreaterThanOrEqual(e); const m = ajanlatEsely(s, o.id, ker, (Object.keys(o.kedvel) as AdId[]).map((f) => ({ f }))).esely; expect(m).toBeLessThan(1); expect(m).toBeGreaterThan(0); } });
  it('a követ válasza időbe telik, és előbb-utóbb megjön', () => { let igen = 0, nem = 0; for (let i = 0; i < 40; i++) { const s = ujJatek(`k${i}`); dont(s); lep(s, { t: 'ajanlat', orszag: 'cseh', ker: ['lovagok'], ad: [{ f: 'hazassag' }] }); expect(s.k1241!.kul.cseh.kovet).not.toBeNull(); lep(s, { t: 'korVege' }); while (s.k1241!.jelenetek.length) lep(s, { t: 'valaszt', n: 0 }); const q = s.k1241!; expect(q.kul.cseh.kovet).toBeNull(); if (q.kul.cseh.viszony === 'szovetseg') igen++; else nem++; } expect(igen).toBeGreaterThan(3); expect(nem).toBeGreaterThan(3); });
  it('az újjáépítés 1247-ig tart, és a behódolónak nincs kővára', () => { const s = ujJatek('h'); while (s.turn < 4) kor(s); if (!tilt(s, { t: 'targyal' })) lep(s, { t: 'targyal' }); while (s.k1241!.jelenetek[0]?.id !== 'kan') { if (s.k1241!.jelenetek.length) lep(s, { t: 'valaszt', n: 1 }); else lep(s, { t: 'korVege' }); } lep(s, { t: 'valaszt', n: 0 }); expect(fazis(s)).toBe('epit'); expect(s.turn).toBe(HABORU_VEGE + 1); dont(s); s.players[KIRALY]!.gold = 200; const p = BEL.find((x) => s.provinces[x]!.owner === KIRALY && s.k1241!.t[x]!.szint < 3)!; expect(tilt(s, { t: 'epit', tart: p, mi: 'kovar' })).toBe('k.kanTiltja'); while (!s.k1241!.vege) kor(s); expect(s.k1241!.vege.kimenet).toBe('hodolt'); expect(s.turn).toBe(KOROK.length + 1); });
});
void KI;
