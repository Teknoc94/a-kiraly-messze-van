import { describe, expect, it } from 'vitest';
import type { GameState } from '../engine/types';
import { BEL, KI, KOTONY } from '../k1241/adat';
import { keturEsely, ujJelenetek, valasztJelenet } from '../k1241/jelenetek';
import { ujJatek } from '../k1241/kezdet';
import { ajanlatEsely } from '../k1241/kulhon';
import { kedv, kovarak } from '../k1241/szabaly';

const nyit = (id: 'eskud' | 'eskuter' | 'ketur', n: number, mag = 'esku', kor = 2): GameState => { const s = ujJatek(mag); s.turn = kor; s.k1241!.jelenetek = [{ id }]; valasztJelenet(s, n); return s; };
const kerdez = (s: GameState, kor: number): string[] => { s.turn = kor; s.k1241!.jelenetek = []; s.k1241!.hirek = []; if (kor > 14) s.k1241!.haboru = { kimenet: 'romokon', nep: 60 } as never; ujJelenetek(s); return s.k1241!.jelenetek.map((j) => j.id); };
describe('a király esküje', () => {
  it('a kunok érkezése után felkínálják, a harmadik válasz nem köt semmire', () => { const s = ujJatek('e'); expect(kerdez(s, 2)).toContain('eskud'); expect(nyit('eskud', 2).k1241!.esku ?? null).toBeNull(); });
  it('ha a kunok elmennek, rögtön számon kérik; ha maradnak, a háború után megjegyzik', () => {
    const s = nyit('eskud', 0); expect(kerdez(s, 6)).not.toContain('eskuter'); s.k1241!.kunok = 'elment'; expect(kerdez(s, 7)).toContain('eskuter'); expect(kerdez(s, 8).filter((x) => x === 'eskuter').length).toBe(1);
    const j = nyit('eskud', 0), e = kedv(j, KI.matyas!); kerdez(j, 16); expect(j.k1241!.hirek.map((h) => h.f)).toContain('eskuAllt'); expect(j.k1241!.esku).toBeNull(); expect(kedv(j, KI.matyas!)).toBeGreaterThan(e);
  });
  it('ha Kötöny meghalt, nincs mit számon kérni', () => { const s = nyit('eskud', 0); s.k1241!.urak[KOTONY]!.el = false; s.k1241!.kunok = 'elment'; expect(kerdez(s, 8)).not.toContain('eskuter'); expect(s.k1241!.esku).toBeNull(); });
  it('a várakat meg kell építeni: három új kővár elég, kettő nem', () => { for (const n of [2, 3]) { const s = nyit('eskud', 1); for (const p of BEL.filter((x) => s.k1241!.t[x]!.szint < 3).slice(0, n)) { s.k1241!.t[p]!.szint = 3; s.k1241!.t[p]!.elesett = false; } expect(kovarak(s) - s.k1241!.esku!.alap).toBe(n); expect(kerdez(s, 18)).not.toContain('eskuter'); expect(kerdez(s, 19).includes('eskuter')).toBe(n === 2); } });
  it('a megszegés minden válasza lezárja az ügyet, és mást hagy maga után', () => { const l = [0, 1, 2].map((n) => { const s = ujJatek('t'); s.turn = 17; s.k1241!.esku = { mi: 1, kor: 2, alap: 0 }; s.k1241!.jelenetek = [{ id: 'eskuter' }]; valasztJelenet(s, n); expect(s.k1241!.esku).toBeNull(); return JSON.stringify([s.deeds, s.players[0]!.gold, s.k1241!.kul]); }); expect(new Set(l).size).toBe(3); });
});
describe('pápa és császár', () => {
  it('a kibékítés ritkán sikerül, de ha igen, mindkettő segítőkészebb', () => {
    let jo = 0; for (let i = 0; i < 60; i++) { const s = nyit('ketur', 0, `k${i}`, 7); if (s.k1241!.egyhazBeke) { jo++; expect(ajanlatEsely(s, 'csaszar', ['penz'], []).okok.map((o) => o.id)).toContain('egyhazBeke'); } } expect(jo).toBeGreaterThan(3); expect(jo).toBeLessThan(35); expect(keturEsely(ujJatek('x'))).toBeLessThan(.5);
  });
  it('aki az egyik mellé áll, a másikat veszíti el', () => { const a = ujJatek('esku'), p = nyit('ketur', 1, 'esku', 7), c = nyit('ketur', 2, 'esku', 7); expect(p.k1241!.kul.papa.kedv).toBeGreaterThan(a.k1241!.kul.papa.kedv); expect(p.k1241!.kul.csaszar.kedv).toBeLessThan(a.k1241!.kul.csaszar.kedv); expect(c.k1241!.kul.papa.kedv).toBeLessThan(a.k1241!.kul.papa.kedv); });
});
