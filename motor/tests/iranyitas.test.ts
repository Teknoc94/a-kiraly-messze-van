// SPDX-License-Identifier: AGPL-3.0-only
/** B szakasz: vonulás, több körös út, marasztalás, esélyek (2026. december 30.). */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import { makeUnits, newArmy } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { BEL, KI, SZOMSZED, T, TARTOMANYOK } from '../k1241/adat';
import { celok, csataEselyek, elelemIg, helyJoslat, kiralyKorok, lepesVeszely, taborIdo, tamadasTerv } from '../k1241/latvany';
import { ujJatek } from '../k1241/kezdet';
import { engedFold } from '../k1241/kulhon';
import { most } from '../../web/src/jatek/most';
import { tilt } from '../k1241/lepes';
import { jarhat, k, tett } from '../k1241/szabaly';
import type { Oszlop } from '../k1241/tipus';
const uj = (mag = 'i'): GameState => { const s = ujJatek(mag, 'kozepes', 1240); k(s).jelenetek = []; s.turn = 4; return s; };
const kir = (s: GameState, p: number, n = 16): void => { const q = k(s); q.kiraly.hol = p; const a = s.armies[q.kiraly.sereg!]!; a.province = p; a.units = makeUnits('knights', n); };
describe('irányítás', () => {
  it('a sereg első vonulása ingyen van, a követés körönként magától megy', () => {
    const s = uj(); kir(s, T.Zala!); s.turn = 2; k(s).lepes = 3; for (const o of k(s).horda.oszlopok) o.belep = 12; const cel = T.Pest!; const c = celok(s, null).get(cel)!; expect(c.f).toBe('ut'); expect(c.kor).toBeGreaterThan(1);
    expect(applyAction(s, { t: 'utba', hova: cel }).ok).toBe(true); expect(k(s).lepes).toBe(3); expect(k(s).utcel).toBe(cel); let kor = 1; while (k(s).kiraly.hol !== cel && kor < 9) { k(s).jelenetek = []; applyAction(s, { t: 'korVege' }); kor++; } expect(k(s).kiraly.hol).toBe(cel); expect(kor).toBe(c.kor); expect(k(s).utcel).toBeNull();
  });
  it('a király útideje ugyanaz a nyílon és a teendőben: körönként egy tartomány', () => {
    const s = uj(); kir(s, T.Esztergom!); const c = celok(s, null); for (const [p, x] of c) if (x.f === 'jo' || x.f === 'ut') expect(kiralyKorok(s, p), TARTOMANYOK[p]!.nev).toBe(x.kor);
    let db_ = 0; for (const o of k(s).horda.oszlopok) { const a = s.armies[o.fo!]!; a.province = T['Halics–Volhínia']!; const n = kiralyKorok(s, o.kapu), t = most({ ...s, k1241: { ...k(s), horda: { ...k(s).horda, oszlopok: [o] } } } as GameState); if (/onnan \d+ körre/.test(t.szoveg)) expect(t.szoveg).toContain(`onnan ${n} körre`), db_++; } expect(db_).toBeGreaterThan(0);
    let m = 0; applyAction(s, { t: 'utba', hova: T['Ung–Borsova']! }); const kell = kiralyKorok(s, T['Ung–Borsova']!); expect(kell).toBeGreaterThan(1); while (k(s).kiraly.hol !== T['Ung–Borsova'] && m < 9) { k(s).jelenetek = []; applyAction(s, { t: 'korVege' }); m++; } expect(m).toBeGreaterThanOrEqual(kell! - 1);
  });
  it('az élelem előre kiírt száma igaz: annyi körig nem széled el senki, utána igen', () => {
    let volt = 0; for (let i = 0; i < 12; i++) { const s = uj(`elel${i}`), q = k(s); kir(s, T.Zala!, 16); q.t[T.Zala!]!.elelem = 1; q.t[T.Zala!]!.raktar = 0; expect(elelemIg(s)).toBe(1); applyAction(s, { t: 'korVege' }); q.jelenetek = []; if (q.csata || q.kiraly.hol !== T.Zala || elelemIg(s) === null) continue; expect(q.hirek.some((h) => h.f === 'eheztek')).toBe(false); expect(elelemIg(s)).toBe(0); expect(most(s).szoveg).toMatch(/élelem|hazaindul|rést/); applyAction(s, { t: 'korVege' }); if (q.kiraly.hol !== T.Zala) continue; expect(q.hirek.some((h) => h.f === 'eheztek')).toBe(true); volt++; } expect(volt).toBeGreaterThan(0);
  });
  it('a megállított sereg nem megy tovább', () => { const s = uj(); kir(s, T.Zala!); applyAction(s, { t: 'utba', hova: T.Pest! }); const h = k(s).kiraly.hol; expect(applyAction(s, { t: 'megall' }).ok).toBe(true); k(s).jelenetek = []; applyAction(s, { t: 'korVege' }); if (k(s).kiraly.szabad && !k(s).hirek.some((x) => x.f === 'kijutott')) expect(k(s).kiraly.hol).toBe(h); });
  it('a célok minden tartományra adnak választ, és a zöld tényleg léphető', () => { const s = uj(); kir(s, T.Pest!); const c = celok(s, null); expect(c.size).toBe(TARTOMANYOK.length - 1); for (const [p, x] of c) { if (x.f === 'jo') expect(tilt(s, { t: 'mozog', hova: p })).toBeNull(); if (x.f === 'nem') expect(x.ok).toBeTruthy(); } expect(c.get(T.Ausztria!)!.ok).toBe('k.hataronTul'); });
  it('a hazakészülő úr egy körrel előbb szól, és marasztalható', () => {
    const s = uj(), q = k(s); kir(s, T.Zala!); s.players[0]!.gold = 200; const a = newArmy(s, KI.nyugat!, T.Zala!, makeUnits('knights', 4)); q.urak[KI.nyugat!]!.sereg = a.id; tett(s, KI.nyugat!, 'x', -40, 'ado'); expect(taborIdo(s).urak[0]).toEqual({ ki: KI.nyugat, kor: 2 });
    applyAction(s, { t: 'korVege' }); q.jelenetek = []; k(s).jelenetek = []; expect(k(s).hirek.some((h) => h.f === 'hazakeszul')).toBe(true); expect(k(s).urak[KI.nyugat!]!.sereg).toBe(a.id); expect(taborIdo(s).urak[0]!.kor).toBe(1);
    expect(applyAction(s, { t: 'maraszt', ur: KI.nyugat!, mivel: 'penz' }).ok).toBe(true); k(s).jelenetek = []; applyAction(s, { t: 'korVege' }); expect(k(s).hirek.some((h) => h.f === 'hazament' && h.ki === KI.nyugat)).toBe(false);
  });
  it('a be nem tartott ígéretet számon kérik', () => { const s = uj(), q = k(s); kir(s, T.Zala!); const a = newArmy(s, KI.nyugat!, T.Zala!, makeUnits('knights', 2)); q.urak[KI.nyugat!]!.sereg = a.id; s.turn = 1; applyAction(s, { t: 'maraszt', ur: KI.nyugat!, mivel: 'igeret' }); let volt = false; for (let i = 0; i < 5; i++) { k(s).jelenetek = []; applyAction(s, { t: 'korVege' }); volt ||= k(s).hirek.some((h) => h.f === 'igeretTort'); } expect(volt).toBe(true); });
  it('nagy sereg a hágóban: azt jósolja, hogy visszafordul', () => { const s = uj(), q = k(s), o = q.horda.oszlopok[0]!; kir(s, o.kapu, 26); q.karpatOr = true; q.allas = 'tabor'; q.t[o.kapu]!.torlasz = 2; const j = helyJoslat(s)!; expect(j.mi).toBe('fordul'); expect(j.hago).toBe(true); });
  it('a nyitva lévő levél nem hosszabbítja meg az utat', () => { const s = uj('levelut'); kir(s, T.Pest!); k(s).jelenetek = []; const n = kiralyKorok(s, T['Ung–Borsova']!); k(s).jelenetek = [{ id: 'megtagad', ki: KI.nyugat! }]; expect(kiralyKorok(s, T['Ung–Borsova']!)).toBe(n); });
  it('a hadba hívás megtagadásánál a kiírt ár az, amit elvesz', () => { const s = uj('ar'), q = k(s), p = engedFold(s); q.gyuleko = T.Pest!; q.jelenetek = [{ id: 'megtagad', ki: KI.nyugat! }]; const penz = s.players[0]!.gold; expect(applyAction(s, { t: 'valaszt', n: 0 }).ok).toBe(true); if (p === null) expect(s.players[0]!.gold).toBe(Math.max(0, penz - 20)); else { expect(s.provinces[p]!.owner).toBe(KI.nyugat); expect(s.players[0]!.gold).toBe(penz); } });
  it('ha több tatár oszlop áll a szomszédban, a jóslat az együttes erejüket számolja, és a támadás előtt is szól', () => {
    const s = uj('egyutt'), q = k(s); kir(s, T.Pest!, 19); s.turn = 8; q.tiszaOr = false; const [a, b, c] = q.horda.oszlopok as [Oszlop, Oszlop, Oszlop], tedd = (o: Oszlop, p: number): void => { o.belep = 1; o.megtorpan = 0; o.hol = p; s.armies[o.fo]!.province = p; const x = s.armies[o.portya!]; if (x) x.province = p; };
    tedd(a, T['Bihar–Szabolcs']!); const egy = helyJoslat(s)!; expect(egy.tobben).toBe(0); tedd(b, T['Bihar–Szabolcs']!); tedd(c, T['Bihar–Szabolcs']!); const harom = helyJoslat(s)!; expect(harom.tobben).toBe(2); expect(harom.tartas).toBeLessThan(egy.tartas);
    tedd(b, T.Csanád!); tedd(c, T.Csanád!); const t = tamadasTerv(s, T['Bihar–Szabolcs']!)!; expect(t.utana).not.toBeNull(); expect(t.utana!.n).toBeGreaterThan(0); expect(lepesVeszely(s, T.Zala!).ki).toBeNull();
  });
  it('a kis sereg veszélyét előre jelzi, a csata válaszai más-más esélyt adnak', () => {
    const s = uj(), q = k(s), o = q.horda.oszlopok[0]!; o.belep = 3; o.hol = T['Bihar–Szabolcs']!; s.armies[o.fo]!.province = o.hol; kir(s, T.Csanád!, 2); const sz = BEL.find((p) => p === T['Borsod–Újvár'])!; expect(lepesVeszely(s, sz).esely).toBeGreaterThan(.5);
    kir(s, T.Csanád!, 14); q.csata = { hol: o.hol, honnan: T.Csanád!, tatarTamadt: false, oszlop: 'batu', tatarok: [o.fo], fosereg: true, bek: false, csali: false, mult: 1, hatral: 'valodi', terv: [] }; const e = csataEselyek(s); expect(e).toHaveLength(3); expect(new Set(e.map((x) => Math.round(x[0] * 100))).size).toBeGreaterThan(1);
  });
  it('a tatárt meg lehet fogni: a kitérés esélye csökken, ha kevés az út, üldözöd vagy ostromol, és ha nincs út, megütközik', () => {
    const s = uj('kiter'), q = k(s), o = q.horda.oszlopok[0]!, cel = T.Zala!, h = SZOMSZED[cel]!.find((n) => TARTOMANYOK[n]!.bel && jarhat(n, cel))!; for (const a of Object.values(s.armies)) if (a.id !== q.kiraly.sereg && a.id !== o.fo) delete s.armies[a.id]; for (const x of Object.values(q.urak)) { x.sereg = null; x.cel = null; } kir(s, h, 40);
    const f = s.armies[o.fo]!; f.province = cel; f.units = f.units.slice(0, 2); o.hol = cel; o.belep = 1; const alap = tamadasTerv(s, cel)!; expect(alap.esely).toBeGreaterThan(.6); expect(alap.kiter.esely).toBeGreaterThan(.3); expect(alap.kiter.okok).toEqual([]);
    o.kitert = s.turn; const uld = tamadasTerv(s, cel)!.kiter; expect(uld.esely).toBeLessThan(alap.kiter.esely); expect(uld.okok).toContain('uldozott'); delete o.kitert;
    q.t[cel]!.ostrom = .3; expect(tamadasTerv(s, cel)!.kiter.okok).toContain('ostromol'); q.t[cel]!.ostrom = 0;
    const zar = (p: number): void => { newArmy(s, KI.nyugat!, p, makeUnits('knights', 1)); }; for (const p of alap.kiter.hova.slice(1)) zar(p); const egy = tamadasTerv(s, cel)!.kiter; expect(egy.hova).toEqual([alap.kiter.hova[0]]); expect(egy.okok).toContain('egyUt'); expect(egy.esely).toBeLessThan(alap.kiter.esely);
    zar(alap.kiter.hova[0]!); const n = tamadasTerv(s, cel)!.kiter; expect(n.esely).toBe(0); expect(n.okok).toEqual(['bekeritve']); expect(applyAction(s, { t: 'mozog', hova: cel }).ok).toBe(true); expect(q.csata).not.toBeNull();
  });
});
