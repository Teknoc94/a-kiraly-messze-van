import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { KI, KIRALY, SZAM, T } from '../k1241/adat';
import { ujJatek } from '../k1241/kezdet';
import { ujJelenetek, valasztJelenet } from '../k1241/jelenetek';
import { varhatoPenz } from '../k1241/kor';
import { tilt } from '../k1241/lepes';
import { kedv } from '../k1241/szabaly';

const uj = (): GameState => { const s = ujJatek('penz'); applyAction(s, { t: 'valaszt', n: 2 }); s.k1241!.jelenetek = []; return s; };
describe('pénzrontás', () => {
  it('most hoz, később visz, minden újabb rontás kevesebbet ér, és van vége', () => {
    const s = uj(), q = s.k1241!; let elozo = 99; q.lepes = 9;
    for (let i = 0; i < SZAM.rontasMax; i++) { const p = s.players[KIRALY]!.gold, b = varhatoPenz(s), u = kedv(s, KI.matyas!); expect(applyAction(s, { t: 'penzront' }).ok).toBe(true); const jott = s.players[KIRALY]!.gold - p; expect(jott).toBeGreaterThan(0); expect(jott).toBeLessThan(elozo); elozo = jott; expect(varhatoPenz(s)).toBe(b - SZAM.rontasBev); expect(kedv(s, KI.matyas!)).toBeLessThan(u); }
    expect(tilt(s, { t: 'penzront' })).toBe('k.nemRonthato');
  });
  it('a háború után dönteni kell róla, és a jó pénz helyreállítja a bevételt', () => {
    const s = uj(), q = s.k1241!; q.rontas = 2; s.turn = 18; q.haboru = { kimenet: 'dunaTart' } as never; ujJelenetek(s); const j = q.jelenetek.findIndex((x) => x.id === 'rosszpenz'); expect(j).toBeGreaterThanOrEqual(0);
    q.jelenetek = [q.jelenetek[j]!]; valasztJelenet(s, 0); expect(q.rontas).toBe(0);
  });
});
describe('Erzsébet emléke', () => {
  const nyit = (): GameState => { const s = uj(); s.turn = 10; ujJelenetek(s); expect(s.k1241!.jelenetek.map((j) => j.id)).toContain('erzsebet'); s.k1241!.jelenetek = [{ id: 'erzsebet' }]; return s; };
  it('a kenyér az elrejtőzött népnek jut', () => { const s = nyit(), t = s.k1241!.t[T.Pest!]!; t.otthon = 20; t.rejtve = 80; const r = t.raktar; valasztJelenet(s, 0); expect(t.raktar).toBe(r + 1); });
  it('a fogadalmat a háború után számon kérik, és a megszegésének ára van', () => {
    const s = nyit(), q = s.k1241!; valasztJelenet(s, 1); s.turn = 17; q.haboru = { kimenet: 'dunaTart' } as never; ujJelenetek(s); expect(q.jelenetek.map((j) => j.id)).toContain('fogadalom');
    q.jelenetek = [{ id: 'fogadalom' }]; const a = q.kul.papa.kedv, u = kedv(s, KI.matyas!); valasztJelenet(s, 2); expect(q.kul.papa.kedv).toBeLessThan(a); expect(kedv(s, KI.matyas!)).toBeLessThan(u);
  });
  it('fogadalom nélkül senki nem kér számon semmit', () => { const s = nyit(); valasztJelenet(s, 2); s.turn = 17; ujJelenetek(s); expect(s.k1241!.jelenetek.map((j) => j.id)).not.toContain('fogadalom'); });
});
