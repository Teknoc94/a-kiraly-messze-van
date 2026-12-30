import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import type { GameState } from '../engine/types';
import { T } from '../k1241/adat';
import { ujJatek } from '../k1241/kezdet';
import { tilt } from '../k1241/lepes';
import { fazis, k } from '../k1241/szabaly';
import { buborekhely, utKezd, utKor, utMost, utOlvas, utmutato, utmutatoLep, type Ut } from '../../web/src/jatek/Utmutato';
import { most } from '../../web/src/jatek/most';
import { KULCSOK } from '../../web/src/jatek/szoveg';
const H = (s: GameState, t: Partial<Parameters<typeof utmutatoLep>[1]> = {}) => ({ s, had: null, ember: null, kij: null, ...t });
const jatek = (ev: 1238 | 1240 = 1238): GameState => { const s = ujJatek('ut', 'konnyu', ev); k(s).jelenetek = []; return s; };
describe('útmutató', () => {
  it('egyik szöveg sem hosszabb 10 szónál, az indoklás 8-nál, mindkét nyelven', () => {
    const szo = (x: string): number => x.trim().split(/\s+/).length; let n = 0; for (const [id, l] of Object.entries(KULCSOK)) { const h = id.startsWith('ut_') && !id.startsWith('ut_n_') ? 10 : id.startsWith('utm_') ? 8 : 0; if (!h) continue; n++; for (const x of l) expect(szo(x), `${id}: ${x}`).toBeLessThanOrEqual(h); } expect(n).toBeGreaterThan(40);
    for (const s of [jatek(), jatek(1240)]) for (const l of utmutato(s)) for (const [, sz] of l.hol(H(s))) expect(KULCSOK[`ut_${sz ?? l.id}`], sz ?? l.id).toBeDefined();
  });
  it('a hosszú játék első hét köre: minden körnek van lépése, és mind a kör lezárásával végződik', () => { const l = utmutato(jatek()); for (let i = 1; i <= 7; i++) { const e = l.filter((x) => x.kor === i); expect(e.length).toBeGreaterThan(2); expect(e.at(-1)!.laza).toBe(true); } expect(l.map((x) => x.kor)).toEqual([...l.map((x) => x.kor)].sort((a, b) => a - b)); });
  it('amit a játékos magától megtett, azt átugorja; ami később jön, arra vár', () => {
    const s = jatek(), u: Ut = { ...utKezd(s), i: 1 }; expect(utmutato(s)[1]!.id).toBe('kiraly'); expect(utmutatoLep(u, H(s))).toBe(1); expect(applyAction(s, { t: 'torlasz', tart: T['Ung–Borsova']! }).ok).toBe(true); expect(applyAction(s, { t: 'utba', hova: T['Ung–Borsova']! }).ok).toBe(true);
    const n = utmutatoLep(u, H(s)); expect(utmutato(s)[n]!.id).toBe('kor'); expect(utMost({ ...u, i: n + 1 }, s)).toBeNull(); applyAction(s, { t: 'korVege' }); k(s).jelenetek = []; const m = utmutatoLep({ ...u, i: n }, H(s)); expect(utmutato(s)[m]!.id).toBe('penz'); expect(utKor({ ...u, i: m }, s)).toBe(2);
  });
  it('bármikor újraindítható, és a régi mentés sorszámát is érti', () => { const s = jatek(1240); s.turn = 4; const u = utKezd(s); expect(utMost(u, s)?.id).toBe('cel'); expect(utOlvas(-1, s).i).toBe(-1); expect(utOlvas(2, s).i).toBe(0); expect(utOlvas({ i: 3, t: 1 }, s)).toEqual({ i: 3, t: 1 }); expect(utmutatoLep({ i: 200, t: 1 }, H(s))).toBe(-1); });
  it('a buborék kilenc képméreten, bárhol álló célnál sem takarja a célt, és belefér a képbe', () => {
    for (const [w, h] of [[360, 740], [390, 844], [844, 390], [360, 560], [768, 1024], [1054, 556], [1440, 900], [1920, 1080], [3840, 2160]] as const) for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) for (const [cw, ch] of [[60, 60], [100, 120], [w * .85, 60]] as const) { const c = { x: (w - cw) * i / 11, y: (h - ch) * j / 11, w: cw, h: ch }, bw = Math.min(336, w - 16), bh = 128, [x, y] = buborekhely(c, bw, bh, w, h, []); expect(x >= 0 && y >= 0 && x + bw <= w && y + bh <= h).toBe(true); expect(x >= c.x + cw || x + bw <= c.x || y >= c.y + ch || y + bh <= c.y, `${w}×${h} ${JSON.stringify(c)}`).toBe(true); }
  });
});
describe('tanács', () => {
  it('mindig egyetlen mondat, és amit lehetségesnek mond, arra megmutatja a gombot is', () => {
    for (const ev of [1238, 1240] as const) for (let m = 0; m < 6; m++) { const s = ujJatek(`t${m}`, 'kozepes', ev); for (let i = 0; i < 22 && !k(s).vege; i++) { k(s).jelenetek.length = k(s).csata ? k(s).jelenetek.length : 0; const x = most(s); expect(x.szoveg.length).toBeGreaterThan(8); expect(x.szoveg.replace(/ (Szent|Sólyom|II|IV)\./g, '').match(/[.!?](?=\s|$)/g)?.length ?? 0, x.szoveg).toBeLessThanOrEqual(1); expect(x.szoveg).not.toMatch(/[{}<>|]/); if (x.lehet) expect(x.cel?.length, x.szoveg).toBeGreaterThan(0); if (k(s).jelenetek.length) applyAction(s, { t: 'valaszt', n: 0 }); else applyAction(s, { t: 'korVege' }); } }
  });
  it('a béke első körében a nyitott hágót nevezi meg, és tényleg megépíthető', () => { const s = jatek(); applyAction(s, { t: 'utba', hova: T['Ung–Borsova']! }); const x = most(s); expect(x.szoveg).toBe('A Radnai-hágón nincs torlasz.'); expect(tilt(s, { t: 'torlasz', tart: x.hol! })).toBeNull(); expect(fazis(s)).toBe('keszul'); });
});
