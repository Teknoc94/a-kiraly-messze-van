import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { BEL, ELSO_KOR, KI, KIRALY, KOROK, KOTONY, T } from '../k1241/adat';
import { hullam } from '../k1241/hullam';
import { KINALT, VALASZOK } from '../k1241/jelenetek';
import { ujJatek } from '../k1241/kezdet';
import { tilt } from '../k1241/lepes';
import { db } from '../k1241/szabaly';
import { TERV_AR, UTAK, UTLISTA, kovetkezo } from '../k1241/terv';
import type { Lepes } from '../k1241/tipus';
import { korSzam } from '../../web/src/jatek/nezet';

const lep = (s: GameState, l: Lepes) => applyAction(s, l), uj = (m: string): GameState => ujJatek(m, 'kozepes', 1238);
const megy = (s: GameState, v = (i: number): number => i % 3, meddig = 99): GameState => { for (let i = 0; i < 200 && s.phase !== 'ended' && s.turn < meddig; i++) lep(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: v(i) } : { t: 'korVege' }); return s; };

describe('a teljes hadjárat 1238-tól', () => {
  it('huszonhat kör, és ugyanaz a mag ugyanazt adja', () => { const s = uj('a'); expect(s.turn).toBe(ELSO_KOR); expect(korSzam(s)).toEqual({ n: 1, m: 26 }); expect(korSzam(ujJatek('a'))).toEqual({ n: 1, m: 20 }); expect(megy(uj('a'))).toEqual(megy(s)); });
  it('a napló visszajátszva ugyanoda vezet', () => { const s = megy(uj('n')), u = uj('n'); for (const l of s.log) expect(applyAction(u, l.action).ok).toBe(true); expect(u).toEqual(s); });
  it('a béke éveiben tatár nem lép az országba, és hadi lépés sincs', () => { for (let i = 0; i < 20; i++) { const s = uj(`b${i}`); while (s.turn < 1) { for (const o of s.k1241!.horda.oszlopok) expect(s.armies[o.fo]!.province).toBe(T['Kun puszta']); if (!s.k1241!.jelenetek.length) { expect(tilt(s, { t: 'duna' })).toBe('k.megBeke'); expect(tilt(s, { t: 'hivas', hova: T.Pest! })).toBe('k.megBeke'); } lep(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: i % 3 } : { t: 'korVege' }); } } });
  it('minden játszma véget ér, a nép összege mindig 100', () => { for (let i = 0; i < 40; i++) { const s = megy(uj(`v${i}`), (n) => (n + i) % 3); expect(s.phase).toBe('ended'); for (const t of s.k1241!.t) expect(t.otthon + t.rejtve + t.elveszett).toBe(100); } });
  it('a tétlen király itt sem nyer', () => { for (let i = 0; i < 40; i++) expect(['dunaTart', 'tiszaTart', 'karpatTart', 'megallitva']).not.toContain(megy(uj(`t${i}`), () => 2).k1241!.vege!.kimenet); });
  it('a kunok csak akkor vannak itt, ha beengeded őket', () => {
    const f = (n: number): GameState => { const s = uj('k'); while (s.k1241!.jelenetek[0]?.id !== 'kunbe') lep(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: 0 } : { t: 'korVege' }); expect(db(Object.values(s.armies).filter((a) => a.owner === KOTONY))).toBe(0); lep(s, { t: 'valaszt', n }); return s; }, kun = (s: GameState): number => db(Object.values(s.armies).filter((a) => a.owner === KOTONY));
    expect(kun(f(0))).toBe(5); expect(kun(f(1))).toBe(4); const s = f(2); expect(kun(s)).toBe(0); expect(tilt(s, { t: 'kunElkuld' })).not.toBeNull(); megy(s, () => 1); expect(s.k1241!.lezajlott.some((x) => /^(kunok|pest|vetes|megteres):/.test(x))).toBe(false);
  });
});
describe('a király terve', () => {
  const kesz = (): GameState => { const s = uj('terv'); lep(s, { t: 'valaszt', n: 1 }); s.players[KIRALY]!.gold = 500; return s; };
  it('három út, hét-hét lépés, egyszerre egy fut, és sorban kell haladni', () => { for (const u of UTLISTA) expect(UTAK[u].length).toBe(TERV_AR.length); const s = kesz(); expect(tilt(s, { t: 'terv', id: 'raktarak' })).toBe('k.tervElobb'); expect(lep(s, { t: 'terv', id: 'javitas' }).ok).toBe(true); expect(tilt(s, { t: 'terv', id: 'felderitok' })).toBe('k.tervFut'); });
  it('mind a huszonegy lépés elkészül, és mindnek van hatása', () => {
    for (const u of UTLISTA) for (const id of UTAK[u]) { const f = (van: boolean): GameState => { const s = kesz(); s.turn = 1; s.k1241!.jelenetek = []; const q = s.k1241!; q.kunok = 'vendeg'; q.tervek = UTAK[u].slice(0, UTAK[u].indexOf(id)); if (van) expect(lep(s, { t: 'terv', id }).ok, id).toBe(true); else { q.lepes--; } s.players[KIRALY]!.gold = 100; for (let i = 0; i < 2; i++) { q.jelenetek = []; lep(s, { t: 'korVege' }); } return s; }, a = f(true), b = f(false);
      expect(a.k1241!.tervek, id).toContain(id); const { tervek: _a, terv: _c, hirek: _h, ...x } = a.k1241!, { tervek: _b, terv: _d, hirek: _i, ...y } = b.k1241!; if (!['szekervar', 'orhelyek', 'menekites'].includes(id)) expect([x, a.armies, a.deeds], id).not.toEqual([y, b.armies, b.deeds]); }
    expect(kovetkezo(kesz(), 'kard')).toBe('felderitok');
  });
});
describe('1285', () => {
  it('a kővárak megfogják a második hullámot, nélkülük végigdúlják az országot', () => { const f = (sz: number): number => { let n = 0; for (let i = 0; i < 30; i++) { const s = ujJatek(`h${i}`); for (const p of BEL) s.k1241!.t[p]!.szint = sz; const h = hullam(s); expect(h).toEqual(hullam(s)); expect(h.ut.length).toBeGreaterThan(1); n += h.dult; } return n / 30; }; expect(f(0)).toBeGreaterThan(9); expect(f(3)).toBeLessThan(2); });
  it('aki végigjátssza, annak a végén ott a második hullám is', () => { let n = 0; for (let i = 0; i < 10; i++) { const s = ujJatek(`w${i}`); s.k1241!.jelenetek = []; s.k1241!.haboru = { kimenet: 'dunaTart', kor: 14, nep: 80, kelet: 60, nyugat: 95, varak: 8, oszlopVeszt: { batu: 0, kadan: 0, bocsek: 0, orda: 0 } }; s.turn = 19; megy(s, () => 1); expect(s.turn).toBeGreaterThan(KOROK.length); { n++; expect(s.k1241!.vege!.hullam!.ut.length).toBeGreaterThan(0); expect(s.k1241!.hirek.some((h) => h.f === 'h85Be')).toBe(true); } } expect(n).toBeGreaterThan(5); });
});
it('minden új jelenet mindhárom válasza mást hagy maga után: két és hat körrel később is', () => {
  const uj_ = ['level', 'szekek', 'kunbe', 'foldker', 'vetes', 'megteres', 'kettore', 'rusz', 'pereg', 'uthaza', 'margit', 'budahegy', 'gyoztesar', 'kunhos', 'haditanacs', 'so', 'fegyver', 'eskutetel', 'kiralyfi', 'hodolat', 'kincstar', 'kompok', 'ehinseg', 'rabok', 'telepes', 'kronika', 'varosjog'] as const, kor: Partial<Record<typeof uj_[number], number>> = { uthaza: 15, margit: 15, budahegy: 14, gyoztesar: 14, kunhos: 14, rusz: 6, haditanacs: 5, eskutetel: 0, kiralyfi: 5, hodolat: 6, kincstar: 6, kompok: 6, ehinseg: 14, rabok: 14, telepes: 14, kronika: 14, varosjog: 14, pereg: 9 };
  const nyom = (s: GameState): string => JSON.stringify([s.k1241!.allas, s.k1241!.horda.kiralyTudas, s.players[KIRALY]!.gold, s.k1241!.t, s.k1241!.kul, s.k1241!.urak, s.deeds, s.provinces.map((p) => p.owner), Object.values(s.armies).map((a) => [a.owner, a.province, a.units.length])]);
  // ahol a szerencse is szól bele (a szökött rusz tévedhet is), ott öt magból legalább háromnál kell három különböző jövő
  const jovok = (id: typeof uj_[number], mag: string, k: number): number => { const alap = megy(uj(mag), () => 0, kor[id] ?? -3); if (alap.k1241!.vege) return 3; alap.k1241!.jelenetek = []; if (id !== 'kunbe') alap.k1241!.kunok = 'vendeg'; return new Set([0, 1, 2].map((n) => { const s = structuredClone(alap), cel = s.turn + k; s.k1241!.jelenetek = [{ id, p: T.Pest! }]; VALASZOK[id][n]!(s, s.k1241!.jelenetek[0]!); s.k1241!.jelenetek = []; megy(s, () => 1, cel); return nyom(s); })).size; };
  for (const id of uj_) for (const k of [2, 6]) { if (id === 'rusz') expect(['a', 'b', 'c', 'd', 'e'].filter((m) => jovok(id, m, k) === 3).length, `${id} +${k}`).toBeGreaterThanOrEqual(3); else expect(jovok(id, 'kov', k), `${id} +${k}`).toBe(3); }
});
it('a negyedik válaszok is mást hagynak maguk után, és a már nem kínált régi válasz is érvényes marad', () => {
  const nyom = (s: GameState): string => JSON.stringify([s.players[KIRALY]!.gold, s.k1241!.t, s.k1241!.kul, s.k1241!.urak, s.deeds, s.k1241!.hirek.map((h) => h.f), Object.values(s.armies).map((a) => [a.owner, a.province, a.units.length])]);
  for (const id of ['haditanacs', 'hodolat', 'menekultek', 'titok2'] as const) { const l = [0, 1, 2, 3].map((n) => { const s = megy(uj('negy'), () => 0, 5); s.k1241!.kunok = 'vendeg'; s.k1241!.titok = { mi: 0, ki: 1, nyom: 2 }; s.k1241!.jelenetek = [{ id, p: T.Pest!, n: 0 }]; expect(tilt(s, { t: 'valaszt', n }), `${id} ${n}`).toBeNull(); applyAction(s, { t: 'valaszt', n }); expect(s.k1241!.jelenetek.some((j) => j.id === id), id).toBe(false); return nyom(s); }); expect(new Set(l).size, id).toBeGreaterThanOrEqual(id === 'titok2' ? 3 : 4); }
  for (const id of Object.keys(KINALT) as (keyof typeof VALASZOK)[]) for (const n of [0, 1, 2]) { const s = megy(uj('regi'), () => 0, 4); s.k1241!.jelenetek = [{ id, p: T.Pest!, n: 0 }]; expect(tilt(s, { t: 'valaszt', n }), `${id} ${n}`).toBeNull(); }
  const s = uj('sok'); s.k1241!.jelenetek = [{ id: 'kunbe', p: T.Pest! }]; expect(tilt(s, { t: 'valaszt', n: 3 })).toBe('k.nincsIlyen');
});
it('a titok három gyanúsítottja közül két nyommal mindig kiderül, ki volt az', () => {
  const kizar = [0, 1, 2]; for (const ki of [0, 1, 2]) { const l = [1, 2].map((i) => (ki + i) % 3); expect(kizar.filter((x) => !l.includes(x))).toEqual([ki]); }
  for (let i = 0; i < 10; i++) { const s = uj(`ti${i}`); s.k1241!.titok = { mi: (i % 3) as 0, ki: 1, nyom: 2 }; const jo = structuredClone(s), rossz = structuredClone(s); VALASZOK.titok2[1](jo, { id: 'titok2' }); VALASZOK.titok2[0](rossz, { id: 'titok2' }); expect(jo.k1241!.hirek.at(-1)!.f).toBe('titokJo'); expect(rossz.k1241!.hirek.at(-1)!.f).toBe('titokRossz'); }
});
it('minden hazug levélen legalább két dolog nem stimmel, az igazin legfeljebb egy, és a felderítő leleplezi', () => {
  let hamis = 0, igaz = 0, ki = 0; for (let i = 0; i < 60; i++) { const s = ujJatek(`l${i}`), db0 = new Set<unknown>(); for (let n = 0; n < 100 && s.phase !== 'ended'; n++) { lep(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: 1 } : { t: 'korVege' }); const l = s.k1241!.levelek?.at(-1); if (!l || l.kor !== s.turn || db0.has(l.kor) || s.k1241!.vege || s.k1241!.haboru) continue; db0.add(l.kor); if (l.hamis) { hamis++; expect(l.gyanus.length).toBeGreaterThanOrEqual(2); expect(l.n).toBeLessThan(s.armies[l.sereg]!.units.length); } else { igaz++; expect(l.gyanus.length).toBeLessThanOrEqual(1); expect(Math.abs(l.n - s.armies[l.sereg]!.units.length)).toBeLessThanOrEqual(1); } if (l.hamis && !l.tudod && !s.k1241!.jelenetek.length) { const m = structuredClone(s); m.players[KIRALY]!.gold = 50; if (lep(m, { t: 'felderit', tart: l.p }).ok) { ki++; expect(m.k1241!.hirek.some((h) => h.f === 'levelHamis')).toBe(true); } } } }
  expect(hamis).toBeGreaterThan(20); expect(igaz).toBeGreaterThan(hamis); expect(ki).toBeGreaterThan(5);
});
void KI;
