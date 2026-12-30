// SPDX-License-Identifier: AGPL-3.0-only
/** A tulajdonos próbajátszmáiban talált 11 hiba (2026. december 30.). Mindegyik előbb pirosan futott, csak utána lett javítva. */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import { makeUnits, newArmy, removeArmy } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { BEL, KI, KIRALY, KOTONY, T, TATAR } from '../k1241/adat';
import { csataFelek, csataUtan, meghal } from '../k1241/harc';
import { hordaKor } from '../k1241/horda';
import { tamadasTerv } from '../k1241/latvany';
import { ujJatek } from '../k1241/kezdet';
import { korVege, merleg } from '../k1241/kor';
import { tilt } from '../k1241/lepes';
import { db, k, karpatAll } from '../k1241/szabaly';
import { celSzoveg, hirSzoveg, korKi, vonalSzo } from '../../web/src/jatek/nezet';
import { huzas } from '../../web/src/jatek/eger';

const uj = (mag = 'h', kezdet: 1238 | 1240 = 1240): GameState => { const s = ujJatek(mag, 'kozepes', kezdet); k(s).jelenetek = []; return s; };
/** Matyás kiküldött hada Biharban, a király Esztergomban, mellette Batu. */
function bihar(mag: string): GameState {
  const s = uj(mag), q = k(s); s.turn = 5; const B = T['Bihar–Szabolcs']!, a = newArmy(s, KI.matyas!, B, makeUnits('spears', 2)); q.urak[KI.matyas!]!.sereg = a.id;
  eloKiraly(s, 16); const o = q.horda.oszlopok[0]!; o.belep = 3; o.hol = B; for (const i of [o.fo, o.portya]) s.armies[i]!.province = B; return s;
}
const eloKiraly = (s: GameState, n: number): void => { s.armies[k(s).kiraly.sereg!]!.units = makeUnits('knights', n); };

describe('a tizenegy hiba', () => {
  it('1. távoli csatában a király serege nem fogy, és nem kap csatadöntést', () => {
    for (let i = 0; i < 25; i++) { const s = bihar(`tav${i}`), elott = s.armies[k(s).kiraly.sereg!]!.units.length; hordaKor(s); expect(k(s).csata).toBeNull(); expect(k(s).jelenetek.some((j) => j.id.startsWith('csata'))).toBe(false); expect(s.armies[k(s).kiraly.sereg!]!.units.length).toBe(elott); }
  });
  it('1c. a távoli csata híre a helyben állók létszámát írja, nem a királyi seregét', () => {
    let volt = 0; for (let i = 0; i < 25; i++) { const s = bihar(`szam${i}`); eloKiraly(s, 18); hordaKor(s); for (const h of k(s).hirek.filter((x) => ['csataVeszt', 'csataNyer'].includes(x.f))) { volt++; expect(h.mi).toBeLessThan(18); expect(h.mi).toBeGreaterThanOrEqual(h.n!); expect(h.ti).toBeGreaterThanOrEqual(h.m!); } } expect(volt).toBeGreaterThan(0);
  });
  it('1b. régi mentésben félbemaradt távoli csata sem viszi a királyi sereget', () => {
    const s = bihar('regi'), q = k(s); q.csata = { hol: T['Bihar–Szabolcs']!, honnan: T['Észak-Erdély']!, tatarTamadt: true, oszlop: 'batu', tatarok: [q.horda.oszlopok[0]!.fo], fosereg: true, bek: false, csali: false, mult: 1, hatral: 'valodi', terv: [] };
    expect(csataFelek(s).mieink.some((a) => a.owner === KIRALY)).toBe(false);
  });
  it('2. az elesett úr hada nem marad a térképen', () => {
    const s = bihar('halal'); meghal(s, KI.matyas!, T['Bihar–Szabolcs']!); expect(Object.values(s.armies).filter((a) => a.owner === KI.matyas && a.units.length)).toHaveLength(0);
    // aki a király mellett esik el, annak az emberei a királynál maradnak
    const m = uj('halal2'), q = k(m), a = newArmy(m, KI.ugrin!, q.kiraly.hol, makeUnits('knights', 3)); q.urak[KI.ugrin!]!.sereg = a.id; const e = m.armies[q.kiraly.sereg!]!.units.length; meghal(m, KI.ugrin!, q.kiraly.hol); expect(m.armies[q.kiraly.sereg!]!.units.length).toBe(e + 3);
  });
  it('2b. régi mentésből a kör végén eltűnik az elesett úr hada', () => {
    const s = uj('regi2'), u = k(s).urak[KI.posa!]!; u.el = false; korVege(s); expect(Object.values(s.armies).some((a) => a.owner === KI.posa)).toBe(false);
  });
  it('3. a befejezett terv neve benne van a hírben', () => { expect(hirSzoveg({ f: 'tervKesz', ok: 'terv_ijaszok' })).toContain('Lovasíjászok'); });
  it('4. a követ válaszának körszáma ugyanaz a számozás, mint a fejlécé', () => { const s = uj('kov', 1238); s.turn = 2; expect(korKi(s, 3)).toBe(9); const r = uj('kov2'); expect(korKi(r, 3)).toBe(3); });
  it('5. áttört hágónál az alsó sáv sem írja, hogy őrzik', () => {
    const s = uj('karp'), q = k(s); s.turn = 4; q.karpatOr = true; expect(karpatAll(s)).toBe('tart'); expect(vonalSzo(s)).toContain('őrizve'); const o = q.horda.oszlopok[0]!; o.hol = T['Ung–Borsova']!; s.armies[o.fo]!.province = o.hol; expect(karpatAll(s)).toBe('attort'); expect(vonalSzo(s)).not.toContain('őrizve'); expect(vonalSzo(s)).toContain('áttörték');
  });
  it('6. a tanács a hágóban álló nagy seregről beszél, nem a Dunáról', () => {
    const s = uj('tan'), q = k(s); s.turn = 4; q.karpatOr = true; q.kiraly.hol = T['Észak-Erdély']!; const a = s.armies[q.kiraly.sereg!]!; a.province = q.kiraly.hol; eloKiraly(s, 30); q.t[q.kiraly.hol]!.torlasz = 2; const m = celSzoveg(s); expect(m).not.toContain('Duna'); expect(m).toContain('30');
  });
  it('7. a jó védekezés nem kapja ugyanazt a véget, mint az összeomlás', () => {
    const jo = uj('veg1'), q = k(jo); jo.turn = 14; q.atkelt = true; for (const p of BEL) q.t[p]!.elveszett = 23; const [a, b] = q.horda.oszlopok; for (const o of [a!, b!]) for (const i of [o.fo, o.portya]) if (jo.armies[i]) removeArmy(jo, i); for (const o of q.horda.oszlopok.slice(2)) { o.hol = T['Bihar–Szabolcs']!; }
    const rossz = uj('veg2'), r = k(rossz); rossz.turn = 14; r.atkelt = true; for (const p of BEL) { r.t[p]!.elveszett = 37; if (p % 2) r.t[p]!.elesett = true; } for (const o of r.horda.oszlopok) o.hol = T.Pest!; if (r.kiraly.sereg !== null) removeArmy(rossz, r.kiraly.sereg); r.kiraly.sereg = null;
    expect(merleg(jo).kimenet).not.toBe('romokon'); expect(merleg(rossz).kimenet).toBe('romokon'); expect(merleg(jo).kimenet).not.toBe(merleg(rossz).kimenet);
  });
  it('8. összecsapás nélkül nincs csatahír', () => {
    const s = bihar('nulla'), q = k(s), t = [s.armies[q.horda.oszlopok[0]!.portya]!], m = [s.armies[q.urak[KI.matyas!]!.sereg!]!], j = { winner: 'defender', attacker: { units: [] }, defender: { units: [] } } as never;
    csataUtan(s, j, t, m, { hol: T['Bihar–Szabolcs']!, tatarTamadt: true, oszlop: 'batu', fosereg: false, bekerites: false, honnan: T['Észak-Erdély']! }); expect(q.hirek.some((h) => h.f === 'csataNyer' || h.f === 'csataVeszt')).toBe(false); expect(q.hirek.some((h) => h.f === 'nemCsaptak')).toBe(true);
  });
  it('9. a térkép húzása után nincs kattintás, akkor sem, ha közben nem jött mozgásjelzés', () => { const h = huzas(); h.le(1, 100, 100); expect(h.fel(1, 160, 100)).toBe(false); h.le(1, 100, 100); expect(h.fel(1, 102, 101)).toBe(true); h.le(1, 100, 100); h.megy(1, 150, 100); expect(h.fel(1, 100, 100)).toBe(false); h.le(1, 0, 0); h.le(2, 50, 50); h.fel(1, 0, 0); expect(h.fel(2, 50, 50)).toBe(false); });
  it('10. rossz támadásnál is van előre kiírt esély, ismeretlen létszámnál becslés', () => {
    const s = bihar('tam'), q = k(s); eloKiraly(s, 2); q.kiraly.hol = T.Pest!; s.armies[q.kiraly.sereg!]!.province = T.Pest!; const t = tamadasTerv(s, T['Bihar–Szabolcs']!)!; expect(t.esely).toBeLessThan(.4); expect(t.becsles).toBe(false); expect(t.okok.length).toBeGreaterThan(0); expect(t.okok.length).toBeLessThan(4);
    q.kiraly.hol = T.Zala!; expect(tamadasTerv(s, T['Bihar–Szabolcs']!)).toBeNull();
  });
  it('11. Halicsra nem azt írja, hogy nem szomszédos', () => { const s = uj('hal'), q = k(s); q.kiraly.hol = T['Ung–Borsova']!; s.armies[q.kiraly.sereg!]!.province = q.kiraly.hol; expect(tilt(s, { t: 'mozog', hova: T['Halics–Volhínia']! })).toBe('k.hataronTul'); expect(tilt(s, { t: 'mozog', hova: T.Zala! })).toBe('k.messze'); void applyAction; void db; void KOTONY; void TATAR; });
});
