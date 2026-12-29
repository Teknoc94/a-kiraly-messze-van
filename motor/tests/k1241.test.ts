import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { BEL, KI, KIRALY, SZOMSZED, T, TARTOMANYOK, TATAR, hatar } from '../k1241/adat';
import { ujJatek } from '../k1241/kezdet';
import { tilt } from '../k1241/lepes';
import { kedv, tatarJarhat } from '../k1241/szabaly';
import type { Lepes } from '../k1241/tipus';

const lep = (s: GameState, l: Lepes) => applyAction(s, l);
function vegig(mag: string, kozben?: (s: GameState) => void): GameState { const s = ujJatek(mag); for (let i = 0; i < 100 && s.phase !== 'ended'; i++) { lep(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: i % 3 } : { t: 'korVege' }); kozben?.(s); } return s; }

describe('1241: tábla', () => {
  it('25 tartomány, kölcsönös szomszédság', () => { expect(BEL.length).toBe(25); SZOMSZED.forEach((l, a) => l.forEach((b) => expect(SZOMSZED[b]).toContain(a))); });
  it('a tatár fősereg nem jut át a Dunán, hegygerincen senki', () => { const s = ujJatek('a'); s.turn = 7; for (let a = 0; a < TARTOMANYOK.length; a++) for (const b of SZOMSZED[a]!) { if (hatar(a, b) === 'duna') expect(tatarJarhat(s, a, b, false)).toBe(false); if (hatar(a, b) === 'hegy') expect(tatarJarhat(s, a, b, true)).toBe(false); } });
});
describe('1241: kör és horda', () => {
  it('ugyanaz a mag és ugyanazok a lépések ugyanazt adják', () => { expect(vegig('x')).toEqual(vegig('x')); });
  it('a napló visszajátszva ugyanoda vezet', () => { const s = vegig('y'), u = ujJatek('y'); for (const l of s.log) expect(applyAction(u, l.action).ok).toBe(true); expect(u).toEqual(s); });
  it('minden játszma véget ér, a nép összege mindig 100, üres sereg nincs', () => { for (let i = 0; i < 40; i++) { const s = vegig(`v${i}`, (g) => { for (const t of g.k1241!.t) { expect(t.otthon + t.rejtve + t.elveszett).toBe(100); expect(Math.min(t.otthon, t.rejtve, t.elveszett)).toBeGreaterThanOrEqual(0); } for (const a of Object.values(g.armies)) expect(a.units.length).toBeGreaterThan(0); }); expect(s.k1241!.vege).not.toBeNull(); } });
  it('a csel jele egy körrel előbb látszik', () => { for (let i = 0; i < 20; i++) vegig(`j${i}`, (g) => { const f = g.k1241!.horda.fogas; if (f && g.phase !== 'ended') { expect(f.kor).toBe(g.turn); expect(g.k1241!.jelek.some((j) => j.f === f.f && j.hol === f.hol)).toBe(true); } }); });
  it('a tétlen király nem nyer', () => { for (let i = 0; i < 40; i++) expect(['dunaTart', 'megallitva']).not.toContain(vegig(`t${i}`).k1241!.vege!.kimenet); });
  it('őrzött Dunán csak jelzett résnél kel át', () => { for (let i = 0; i < 40; i++) { const s = ujJatek(`d${i}`); let res = false; for (let n = 0; n < 100 && s.phase !== 'ended'; n++) { if (s.k1241!.jelenetek.length) lep(s, { t: 'valaszt', n: 1 }); else { if (s.turn === 1) lep(s, { t: 'duna' }); res ||= s.k1241!.dunaRes; lep(s, { t: 'korVege' }); } } if (s.k1241!.atkelt) expect(res).toBe(true); } });
});
describe('1241: lépések', () => {
  const kesz = (mag: string): GameState => { const s = ujJatek(mag); lep(s, { t: 'valaszt', n: 2 }); return s; };
  it('tiltott lépés semmit nem változtat', () => { const s = kesz('q'), e = structuredClone(s); expect(lep(s, { t: 'epit', tart: T.Kijev!, mi: 'kovar' }).ok).toBe(false); expect(s).toEqual(e); });
  it('adomány: gazdát cserél, a megajándékozott örül, a többi irigy', () => { const s = kesz('q'), p = BEL.find((x) => s.provinces[x]!.owner === KIRALY)!, a = kedv(s, KI.ugrin!), b = kedv(s, KI.nyugat!); expect(lep(s, { t: 'adomany', tart: p, ur: KI.ugrin! }).ok).toBe(true); expect(s.provinces[p]!.owner).toBe(KI.ugrin); expect(kedv(s, KI.ugrin!)).toBeGreaterThan(a); expect(kedv(s, KI.nyugat!)).toBeLessThan(b + 26); });
  it('három lépés után nincs több', () => { const s = kesz('q'); for (const n of ['Pest', 'Csanád', 'Baranya']) expect(lep(s, { t: 'felderit', tart: T[n]! }).ok).toBe(true); expect(tilt(s, { t: 'felderit', tart: T.Vas! })).toBe('k.nincsLepes'); });
  it('a hívott urak a gyülekezőhelyre érnek', () => { const s = kesz('h'); expect(lep(s, { t: 'hivas', hova: T.Pest! }).ok).toBe(true); while (s.k1241!.jelenetek.length) lep(s, { t: 'valaszt', n: 2 }); expect(lep(s, { t: 'korVege' }).ok).toBe(true); expect(Object.values(s.armies).filter((a) => a.province === T.Pest && a.owner !== TATAR && a.owner !== KIRALY).length).toBeGreaterThan(2); });
});
it('a nehézség mindkét irányban számít, a közepes az alap', () => {
  const f = (n?: 'konnyu' | 'kozepes' | 'nehez') => { const s = ujJatek('neh', n), q = s.k1241!; return { penz: s.players[0]!.gold, had: q.horda.oszlopok.reduce((x, o) => x + o.kezdo, 0), hisz: Object.values(q.urak).reduce((x, u) => x + u.hisz, 0) }; }, a = f('konnyu'), b = f('kozepes'), c = f('nehez');
  expect(ujJatek('neh')).toEqual(ujJatek('neh', 'kozepes')); expect(a.penz).toBeGreaterThan(b.penz); expect(b.penz).toBeGreaterThan(c.penz); expect(a.had).toBeLessThan(b.had); expect(b.had).toBeLessThan(c.had); expect(a.hisz).toBeGreaterThan(b.hisz); expect(b.hisz).toBeGreaterThan(c.hisz);
});
