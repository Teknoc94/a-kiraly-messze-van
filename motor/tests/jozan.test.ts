import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import { makeUnits } from '../engine/helpers';
import { Rng } from '../engine/rng';
import type { GameState } from '../engine/types';
import { BEL, KI, KIRALY, KOTONY, SZOMSZED, T, TARTOMANYOK, URAK } from '../k1241/adat';
import { jozan, tiltakozas } from '../k1241/jozan';
import { ujJatek } from '../k1241/kezdet';
import { tilt } from '../k1241/lepes';
import type { Lepes } from '../k1241/tipus';

const uj = (mag = 'z', turn = 1): GameState => { const s = ujJatek(mag); s.k1241!.jelenetek = []; s.turn = turn; return s; };
const ids = (s: GameState, l: Lepes): string[] => jozan(s, l).map((x) => x.id);
const enyem = (s: GameState): number[] => BEL.filter((p) => s.provinces[p]!.owner === KIRALY && !['Fehérvár', 'Esztergom'].includes(TARTOMANYOK[p]!.nev));
const oszlop = (s: GameState, hol: string) => { const o = s.k1241!.horda.oszlopok[0]!; for (const id of [o.fo, o.portya]) s.armies[id]!.province = T[hol]!; o.hol = T[hol]!; return o; };

describe('józan ész-szabály', () => {
  it('Fehérvár és Esztergom nem adható', () => { for (const n of ['Fehérvár', 'Esztergom']) expect(tilt(uj(), { t: 'adomany', tart: T[n]!, ur: KI.ugrin! })).toBe('k.szekhely'); });
  it('a harmad alatti korona tiltakozást, a hatod alatti tiltást hoz', () => { const s = uj(), l = enyem(s); while (BEL.filter((p) => s.provinces[p]!.owner === KIRALY).length > 8) s.provinces[l.pop()!]!.owner = KI.kalman!; expect(ids(s, { t: 'adomany', tart: l[0]!, ur: KI.ugrin! })).toContain('koronaFogy'); while (BEL.filter((p) => s.provinces[p]!.owner === KIRALY).length > 4 && l.length > 1) s.provinces[l.pop()!]!.owner = KI.kalman!; if (l[0] !== undefined) expect(tilt(s, { t: 'adomany', tart: l[0], ur: KI.ugrin! })).toBe('k.nincsKiraly'); });
  it('túl nagy úr', () => { const s = uj(); let n = 0; for (const p of BEL) if (n < 6 && s.provinces[p]!.owner !== KIRALY) { s.provinces[p]!.owner = KI.ugrin!; n++; } expect(ids(s, { t: 'adomany', tart: enyem(s)[0]!, ur: KI.ugrin! })).toContain('tulNagyUr'); });
  it('hágó haragos embernek', () => { const s = uj(); s.provinces[T.Szepes!]!.owner = KIRALY; expect(ids(s, { t: 'adomany', tart: T.Szepes!, ur: KI.nyugat! })).toContain('hagoHaragosnak'); });
  it('visszavétel az erősebbtől és a harmadik úrtól', () => { const s = uj(); s.k1241!.dontesek.push({ kor: 1, mi: 'vissza:90' }, { kor: 1, mi: 'vissza:91' }); expect(ids(s, { t: 'visszavesz', tart: BEL.find((p) => s.provinces[p]!.owner === KI.nyugat)! })).toContain('mindenkitol'); const u = uj(); const a = Object.values(u.armies).find((x) => x.owner === KI.ugrin)!; a.units.push(...makeUnits('knights', 9)); expect(ids(u, { t: 'visszavesz', tart: a.province })).toContain('erosebbNalad'); });
  it('túlerő, ismeretlen ellenség, fél had, folyón át', () => {
    const s = uj('z', 5); s.k1241!.kiraly.hol = T.Pest!; s.armies[s.k1241!.kiraly.sereg!]!.province = T.Pest!; oszlop(s, 'Kalocsa–Bács'); expect(ids(s, { t: 'mozog', hova: T['Kalocsa–Bács']! })).toContain('tulero'); s.k1241!.urak[KI.ugrin!]!.cel = T.Pest!; expect(ids(s, { t: 'mozog', hova: T['Kalocsa–Bács']! })).toContain('felHad');
    const f = uj('z', 5), h = SZOMSZED[T.Pest!]!.find((p) => f.provinces[T.Pest!]!.riverBorders.includes(p))!; f.k1241!.kiraly.hol = h; f.armies[f.k1241!.kiraly.sereg!]!.province = h; oszlop(f, 'Pest'); expect(ids(f, { t: 'mozog', hova: T.Pest! })).toContain('folyonAt');
  });
  it('sereg élelem nélkül', () => { const s = uj('z', 4); s.k1241!.t[T.Pest!]!.elelem = 0; s.k1241!.t[T.Pest!]!.raktar = 0; expect(ids(s, { t: 'mozog', hova: T.Pest! })).toContain('nincsElelem'); });
  it('kunok elküldése, késő kővár, késő vár, harag az adó miatt, minden gabona felégetve', () => {
    const s = uj(); s.players[KIRALY]!.gold = 200; expect(ids(s, { t: 'kunElkuld' })).toContain('kunNelkul'); expect(ids(s, { t: 'epit', tart: T.Pest!, mi: 'kovar' })).toContain('keson'); s.k1241!.urak[KI.nyugat!]!.alap = -50; expect(ids(s, { t: 'ado' })).toContain('adoLazit');
    s.turn = 5; const v = BEL.find((p) => s.k1241!.t[p]!.szint < 2 && s.provinces[p]!.owner === KIRALY)!; expect(ids(s, { t: 'epit', tart: v, mi: 'foldvar' })).toContain('nemLeszKesz'); for (const p of BEL) if (p !== T.Pest) s.k1241!.t[p]!.elelem = 0; expect(ids(s, { t: 'feleget', tart: T.Pest! })).toContain('mindElegett');
  });
  it('őrizetlen király és üres kincstár a kör végén', () => { const s = uj('z', 5); s.k1241!.kiraly.hol = T.Pest!; delete s.armies[s.k1241!.kiraly.sereg!]; s.k1241!.kiraly.sereg = null; oszlop(s, 'Kalocsa–Bács'); expect(ids(s, { t: 'korVege' })).toContain('elfoghatnak'); const u = uj('z', 5); u.players[KIRALY]!.gold = 0; expect(ids(u, { t: 'korVege' })).toContain('nincsZsold'); });
  it('ugyanaz a szó körönként egyszer; az „Akkor is" a krónikába kerül', () => { const s = uj(), l: Lepes = { t: 'kunElkuld' }, x = tiltakozas(s, l)!; expect(x.id).toBe('kunNelkul'); applyAction(s, { t: 'szo', id: x.id, megis: true }); expect(tiltakozas(s, l)).toBeNull(); expect(s.k1241!.dontesek.some((d) => d.mi === 'akkoris:kunNelkul')).toBe(true); });
  it('a kérdezés nem változtat semmit', () => { const s = uj('z', 5), e = structuredClone(s); for (const p of BEL) for (const t of ['mozog', 'kiralyMegy'] as const) jozan(s, { t, hova: p }); jozan(s, { t: 'korVege' }); expect(s).toEqual(e); });
  it('bolond király: nagy ostobaság nem megy át szó nélkül', () => {
    const rng = new Rng('bolond'); let nagy = 0;
    for (let i = 0; i < 40; i++) { const s = ujJatek(`b${i}`); for (let g = 0; g < 150 && s.phase !== 'ended'; g++) { if (s.k1241!.jelenetek.length) { applyAction(s, { t: 'valaszt', n: rng.int(3) }); continue; }
      const p = rng.pick(BEL), l: Lepes = rng.pick([{ t: 'adomany', tart: p, ur: rng.pick(URAK) }, { t: 'visszavesz', tart: p }, { t: 'kunElkuld' }, { t: 'mozog', hova: p }, { t: 'epit', tart: p, mi: 'kovar' }, { t: 'feleget', tart: p }, { t: 'korVege' }] as Lepes[]); if (tilt(s, l)) continue;
      const szo = jozan(s, l), koronaMost = BEL.filter((x) => s.provinces[x]!.owner === KIRALY).length, kun = s.k1241!.kunok, kor = s.turn; applyAction(s, l);
      if (l.t === 'adomany' && (koronaMost - 1) * 3 < BEL.length) { nagy++; expect(szo[0]!.fok).toBe(2); } if (l.t === 'kunElkuld') { nagy++; expect(kun === 'vendeg' || kun === 'veled').toBe(true); expect(szo[0]!.fok).toBe(2); } if (l.t === 'epit' && kor < 7) { nagy++; expect(szo[0]!.fok).toBe(2); } } }
    expect(nagy).toBeGreaterThan(40); void KOTONY;
  });
  it('rendes király: a tanácsadók nem zaklatják', () => { let szo = 0, kor = 0; for (let i = 0; i < 40; i++) { const s = ujJatek(`r${i}`); for (let g = 0; g < 150 && s.phase !== 'ended'; g++) { if (s.k1241!.jelenetek.length) { applyAction(s, { t: 'valaszt', n: 1 }); continue; } const terv: Lepes[] = s.turn === 1 ? [{ t: 'megnyer', ur: KI.nyugat! }, { t: 'orseg', tart: T.Pest! }] : s.turn === 2 ? [{ t: 'hivas', hova: T.Pest! }, { t: 'mozog', hova: T.Pest! }] : [{ t: 'kiurit', tart: T.Pest! }, { t: 'felderit', tart: T.Pest! }]; for (const l of [...terv, { t: 'korVege' } as Lepes]) { if (tilt(s, l)) continue; if (tiltakozas(s, l)) szo++; applyAction(s, l); } kor++; } } expect(szo / kor * 20).toBeLessThanOrEqual(3); });
});
