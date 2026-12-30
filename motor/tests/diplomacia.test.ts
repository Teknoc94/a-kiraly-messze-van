// SPDX-License-Identifier: AGPL-3.0-only
/** Három lengyel hercegség, Orda feltartása, a javaslat, a lovagrendek és a régi mentések. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { SZOMSZED, T, TARTOMANYOK } from '../k1241/adat';
import { ujJatek } from '../k1241/kezdet';
import { ORSZAGOK, adErtek, adTilt, ajanlatEsely, ajanlatTilt, javaslat, kerTilt, megallapodas } from '../k1241/kulhon';
import { tilt } from '../k1241/lepes';
import { regiMentes } from '../k1241/regi';
import type { AdId, KerId } from '../k1241/tipus';

const lep = (s: GameState, n: number): void => { for (let i = 0; i < n && s.phase !== 'ended'; i++) { let v = 0; while (s.k1241!.jelenetek.length && v++ < 20) applyAction(s, { t: 'valaszt', n: 1 }); applyAction(s, { t: 'korVege' }); } while (s.k1241!.jelenetek.length) applyAction(s, { t: 'valaszt', n: 1 }); };
const orda = (s: GameState) => s.k1241!.horda.oszlopok.find((x) => x.id === 'orda')!;
describe('a három lengyel hercegség', () => {
  it('külön partner, külön tartomány, és egymás mellett vannak', () => { for (const id of ['szilezia', 'krakko', 'mazovia']) expect(ORSZAGOK.some((o) => o.id === id)).toBe(true); expect(new Set(ORSZAGOK.map((o) => o.tart).filter(Boolean)).size).toBe(ORSZAGOK.filter((o) => o.tart).length); expect(SZOMSZED[T['Kis-Lengyelország']!]).toContain(T['Mazóvia']!); expect(TARTOMANYOK[T['Mazóvia']!]!.bel).toBe(false); });
  it('aki vállalja, egyszer egy körrel lassítja Ordát; ketten legfeljebb kettővel', () => {
    let sikeres = 0; for (let i = 0; i < 40; i++) { const s = ujJatek(`fe${i}`); const b = orda(s).belep; megallapodas(s, 'szilezia', ['feltart'], [{ f: 'penz' }]); const k = orda(s).belep - b; expect([0, 1]).toContain(k); sikeres += k; expect(kerTilt(s, 'szilezia', 'feltart')).toBe('k.marFeltart'); megallapodas(s, 'krakko', ['feltart'], []); expect(orda(s).belep - b).toBeLessThanOrEqual(2); expect(kerTilt(s, 'mazovia', 'feltart')).toBe('k.eleggeFeltart'); } expect(sikeres).toBeGreaterThan(20); expect(sikeres).toBeLessThan(40);
  });
  it('a feltartott Orda nem lép vissza, és később ér a kapuhoz', () => { for (let i = 0; i < 12; i++) { const a = ujJatek(`or${i}`), b = structuredClone(a), eredeti = orda(a).belep; lep(b, 2); if (b.phase === 'ended') continue; orda(b).belep++; const utja: number[] = [orda(b).hol]; while (b.turn < eredeti && (b as GameState).phase !== 'ended') { lep(b, 1); utja.push(orda(b).hol); } if ((b as GameState).phase === 'ended' || b.k1241!.haboru) continue; expect(TARTOMANYOK[orda(b).hol]!.bel, `mag or${i}: ${utja.map((p) => TARTOMANYOK[p]!.nev).join(' → ')}`).toBe(false); expect(utja.every((p, n) => n === 0 || p === utja[n - 1] || !utja.slice(0, n - 1).includes(p))).toBe(true); } });
  it('Boleszláv elmenekül, Henrik elesik: utánuk nincs kitől kérni, a háború után van', () => { const s = ujJatek('hb'); s.turn = 4; expect(kerTilt(s, 'krakko', 'sereg')).toBeNull(); s.turn = 5; expect(kerTilt(s, 'krakko', 'sereg')).toBe('k.boleszlavFut'); expect(kerTilt(s, 'szilezia', 'sereg')).toBeNull(); s.turn = 7; expect(kerTilt(s, 'szilezia', 'sereg')).toBe('k.henrikElesett'); });
});
describe('az alku segítsége', () => {
  it('az ajánlat értéke pontosan annyi, amennyivel az esély változik', () => { const s = ujJatek('ert'); for (const o of ORSZAGOK) for (const f of ['penz', 'kesobb', 'hazassag', 'zalog'] as AdId[]) { const ker: KerId[] = [o.adhat[0]!]; expect(adErtek(s, o.id, ker, [], f)).toBe(Math.round(ajanlatEsely(s, o.id, ker, [{ f }]).esely * 100) - Math.round(ajanlatEsely(s, o.id, ker, []).esely * 100)); } });
  it('amit javasol, az elküldhető, és 60% fölött van; különben nem javasol semmit', () => { let volt = 0; for (const mag of ['j1', 'j2', 'j3']) for (const kezdet of [1238, 1240] as const) { const s = ujJatek(mag, 'kozepes', kezdet); s.players[0]!.gold = 60; for (const o of ORSZAGOK) for (const x of [null, ...o.adhat]) { const j = javaslat(s, o.id, x); if (!j) continue; volt++; expect(ajanlatTilt(s, o.id, j.ker, j.ad)).toBeNull(); expect(ajanlatEsely(s, o.id, j.ker, j.ad).esely).toBeGreaterThanOrEqual(.6); } } expect(volt).toBeGreaterThan(20); });
  it('a tiltott kérés és ajánlat az elejétől megmondja az okát', () => { const s = ujJatek('ti', 'kozepes', 1238); expect(s.turn).toBeLessThan(1); expect(kerTilt(s, 'cseh', 'sereg')).toBe('k.megBeke'); expect(kerTilt(s, 'szilezia', 'feltart')).toBe('k.megBeke'); s.players[0]!.gold = 5; expect(adTilt(s, 'cseh', 'penz')).toBe('k.nincsPenz'); });
});
describe('a lovagrendek', () => {
  it('egyszer hívhatók, a következő körre egy csapat jön', () => { const s = ujJatek('lr'); while (s.k1241!.jelenetek.length) applyAction(s, { t: 'valaszt', n: 1 }); s.players[0]!.gold = 80; const db = (): number => Object.values(s.armies).filter((a) => a.owner === 0).flatMap((a) => a.units).length, elott = db(); expect(applyAction(s, { t: 'rend', rend: 'templomos' }).ok).toBe(true); expect(tilt(s, { t: 'rend', rend: 'templomos' })).toBe('k.marRend'); expect(tilt(s, { t: 'rend', rend: 'johannita' })).toBeNull(); expect(db()).toBe(elott); applyAction(s, { t: 'korVege' }); expect(db()).toBeGreaterThanOrEqual(elott + 1); });
  it('békében nem hívhatók', () => { const s = ujJatek('lb', 'kozepes', 1238); while (s.k1241!.jelenetek.length) applyAction(s, { t: 'valaszt', n: 1 }); expect(tilt(s, { t: 'rend', rend: 'templomos' })).toBe('k.megBeke'); });
});
describe('régi mentés', () => {
  it('a „lengyel” partnerrel mentett játék betölthető, és végigjátszható', () => { const regi = JSON.parse(readFileSync(new URL('./fixtures/regi-mentes-lengyel.json', import.meta.url), 'utf8')) as GameState; expect('lengyel' in regi.k1241!.kul).toBe(true); const kedv = (regi.k1241!.kul as Record<string, { kedv: number }>).lengyel!.kedv, s = regiMentes(regi); expect('lengyel' in s.k1241!.kul).toBe(false); expect(s.k1241!.kul.szilezia.kedv).toBe(kedv); for (const o of ORSZAGOK) expect(s.k1241!.kul[o.id]).toBeTruthy(); expect(s.provinces.length).toBe(TARTOMANYOK.length); expect(s.k1241!.t.length).toBe(TARTOMANYOK.length); lep(s, 40); expect(s.phase).toBe('ended'); });
  it('az új mentéshez nem nyúl', () => { const s = ujJatek('ujm'); expect(JSON.stringify(regiMentes(structuredClone(s)))).toBe(JSON.stringify(s)); });
});
