// SPDX-License-Identifier: AGPL-3.0-only
/** A játékosok visszajelzéseiből: földadás, a sereg ára, hazaküldés, a vereség oka. */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../engine/actions';
import { BEL, HAGO_KAPUK, KI, KIRALY, KOTONY, SZAM, T, URAK } from '../k1241/adat';
import { varhatoPenz } from '../k1241/kor';
import { ajanlottFold, foldTervek, hivasTerv, kikMehetnek, penzIdo, vereseg } from '../k1241/latvany';
import { tilt } from '../k1241/lepes';
import { AD_PENZ, HIRMAX, ORSZAGOK, SZAMON, ajanlatEsely, ajanlatTilt, javaslat, kulKor, masoktol, megallapodas } from '../k1241/kulhon';
import { foldAra, kerSorrend } from '../k1241/latvany';
import { db, eloSereg, jonne, k, kedv, kiralyiHad } from '../k1241/szabaly';
import { ujJatek } from '../k1241/kezdet';
import type { GameState } from '../engine/types';

const uj = (kezdet: 1238 | 1240 = 1240): GameState => { const s = ujJatek('vissza', 'konnyu', kezdet); k(s).jelenetek = []; return s; };
/** Mindenki a királynál áll, egy körrel a hívás után. */
const tabor = (): GameState => { const s = uj(); expect(applyAction(s, { t: 'hivas', hova: k(s).kiraly.hol }).ok).toBe(true); k(s).jelenetek = []; for (const u of [...URAK, KOTONY]) { const a = eloSereg(s, k(s).urak[u]!.sereg); if (a) { a.province = k(s).kiraly.hol; k(s).urak[u]!.cel = null; } } return s; };

describe('földadás', () => {
  it('az ígért nyereség és veszteség pontosan az, ami megtörténik', () => {
    const s = uj(1238), ur = KI.denes!, l = foldTervek(s, ur); expect(l.length).toBeGreaterThan(5);
    for (const t of l) { const c = structuredClone(s); expect(applyAction(c, { t: 'adomany', tart: t.p, ur }).ok).toBe(true); expect(varhatoPenz(s) - varhatoPenz(c)).toBe(t.penz); expect(Math.round(kedv(c, ur) - kedv(s, ur))).toBe(t.kedv); expect(jonne(c, ur).db - jonne(s, ur).db).toBe(t.csapat); }
  });
  it('minden királyi föld hoz valamit, és a kezdő bevétel a régi', () => {
    const s = uj(1238), v = varhatoPenz(s); expect(v).toBe(25); const c = structuredClone(s); for (const t of foldTervek(s, KI.denes!).slice(0, 5)) c.provinces[t.p]!.owner = KI.denes!; expect(varhatoPenz(c)).toBeLessThan(v - 3);
  });
  it('az ajánlott föld nem hágó és nem a király helye, és nincs nála olcsóbb', () => { const s = uj(1238), l = foldTervek(s, KI.denes!), a = ajanlottFold(s, l)!; expect(HAGO_KAPUK).not.toContain(a); expect(a).not.toBe(k(s).kiraly.hol); expect(l.find((t) => t.p === a)!.penz).toBe(Math.min(...l.map((t) => t.penz))); });
});
describe('a sereg ára és a hazaküldés', () => {
  it('a hívás előtt kiírt létszám és zsold az, amennyi összegyűlik, ha mindenki eljön', () => { const s = uj(), h = k(s).kiraly.hol, t = hivasTerv(s, h), nem = URAK.filter((u) => k(s).urak[u]!.el && kedv(s, u) < -8).sort((a, b) => kedv(s, a) - kedv(s, b))[0], c = tabor(); /* a legharagosabb úr előbb alkudozik: ő csak akkor jön, ha engedsz neki */ expect(db(kiralyiHad(c))).toBe(t.n - (nem === undefined ? 0 : jonne(s, nem).db)); expect(t.zsold).toBe(t.n * SZAM.zsold); });
  it('a „hány körre elég” a valódi fogyást mondja meg', () => {
    const s = tabor(); s.players[KIRALY]!.gold = 6; for (const p of BEL) if (p !== T.Pest) s.provinces[p]!.owner = KI.denes!; const n = penzIdo(s)!; expect(n).not.toBeNull(); let g = 6, i = 0; while (true) { g += varhatoPenz({ ...s, turn: s.turn + i } as GameState); if (g < 0) break; i++; } expect(n).toBe(i);
  });
  it('a hazaküldött úr nem sértődik meg, ingyen megy, és újra ugyanannyival hívható', () => {
    const s = tabor(), u = URAK.find((x) => eloSereg(s, k(s).urak[x]!.sereg))!, n = eloSereg(s, k(s).urak[u]!.sereg)!.units.length, elotte = kedv(s, u), lepes = k(s).lepes, osszes = db(Object.values(s.armies).filter((a) => a.owner === u)), had = db(kiralyiHad(s));
    expect(applyAction(s, { t: 'hazakuld', ur: u }).ok).toBe(true); expect(kedv(s, u)).toBe(elotte); expect(k(s).lepes).toBe(lepes); expect(db(kiralyiHad(s))).toBe(had - n); expect(db(Object.values(s.armies).filter((a) => a.owner === u))).toBe(osszes); expect(jonne(s, u).mind).toBe(osszes);
    expect(tilt(s, { t: 'hazakuld', ur: u })).toBe('k.nincsItt'); expect(applyAction(s, { t: 'urKuld', ur: u, hova: k(s).kiraly.hol }).ok).toBe(true); expect(eloSereg(s, k(s).urak[u]!.sereg)!.units.length).toBeGreaterThanOrEqual(n);
  });
  it('ha fogy a pénz, és a tatár kint vár, megmondja, kik mehetnek, és legalább nyolc csapat marad', () => {
    const s = tabor(); expect(db(kiralyiHad(s))).toBeGreaterThan(13); expect(kikMehetnek({ ...s, players: s.players.map((p, i) => (i === KIRALY ? { ...p, gold: 900 } : p)) } as GameState)).toBeNull();
    s.players[KIRALY]!.gold = 2; for (const p of BEL) if (p !== T.Pest) s.provinces[p]!.owner = KI.denes!; const m = kikMehetnek(s)!; expect(m.kik.length).toBeGreaterThan(0); expect(m.marad).toBeGreaterThanOrEqual(8); for (const u of m.kik) expect(applyAction(s, { t: 'hazakuld', ur: u }).ok).toBe(true); expect(db(kiralyiHad(s))).toBe(m.marad);
  });
});
describe('a vereség oka', () => {
  it('megmondja, miért, mi maradt, és mi a teendő', () => {
    const s = tabor(); expect(vereseg(s)).toBeNull(); k(s).hirek.push({ f: 'csataVeszt', p: T.Pest!, n: 4, m: 1, mi: 9, ti: 17, ok: 'kevesen' }); const v = vereseg(s)!; expect(v.ok).toBe('kevesen'); expect(v.veled).toBe(db(kiralyiHad(s))); expect(['duna', 'orizd', 'tovabb']).toContain(v.tedd);
    k(s).kiraly.hol = T.Zala!; k(s).dunaOr = false; expect(vereseg(s)!.tedd).toBe('orizd'); k(s).kiraly.hol = T.Csanád!; expect(vereseg(s)!.tedd).toBe('duna'); k(s).kiraly.szabad = false; expect(vereseg(s)).toBeNull();
  });
});

describe('a diplomácia súlya', () => {
  const kovet = (s: GameState, orszag: 'cseh' | 'szerbia' | 'halics' | 'bulgaria' | 'velence', ad: Parameters<typeof ajanlatTilt>[3]) => { k(s).lepes = 3; return applyAction(s, { t: 'ajanlat', orszag, ker: ['nemtamad'], ad }); };
  it('egy lány kezét, egy földet és ugyanazt a pénzt nem lehet két követtel is odaígérni', () => {
    const s = uj(1238); k(s).lany = 1; s.players[KIRALY]!.gold = 500; expect(kovet(s, 'cseh', [{ f: 'hazassag' }]).ok).toBe(true);
    expect(tilt(s, { t: 'ajanlat', orszag: 'szerbia', ker: ['nemtamad'], ad: [{ f: 'hazassag' }] })).toBe('k.lanyIgerve'); k(s).lany = 2; expect(tilt(s, { t: 'ajanlat', orszag: 'szerbia', ker: ['nemtamad'], ad: [{ f: 'hazassag' }] })).toBeNull();
    const p = foldTervek(s, KI.denes!)[0]!.p; k(s).kul.cseh.kovet!.ad = [{ f: 'zalog', tart: p }, { f: 'penz' }]; expect(tilt(s, { t: 'ajanlat', orszag: 'szerbia', ker: ['nemtamad'], ad: [{ f: 'fold', tart: p }] })).toBe('k.foldIgerve');
    s.players[KIRALY]!.gold = AD_PENZ + 10; expect(tilt(s, { t: 'ajanlat', orszag: 'szerbia', ker: ['nemtamad'], ad: [{ f: 'penz' }] })).toBe('k.penzIgerve');
  });
  it('aki sokfelé kér, annak a következő kérése nehezebb, de van alja, és a híre elül', () => {
    const s = uj(1238); s.players[KIRALY]!.gold = 500; const e = () => ajanlatEsely(s, 'bulgaria', ['nemtamad'], [{ f: 'penz' }]), kezdo = e().esely; let elozo = kezdo;
    for (const [i, o] of (['cseh', 'szerbia', 'halics', 'velence'] as const).entries()) { expect(kovet(s, o, []).ok).toBe(true); expect(masoktol(s, 'bulgaria')).toBe(i + 1); if (i) expect(e().esely).toBeLessThan(elozo); else expect(e().esely).toBe(kezdo); elozo = e().esely; }
    expect(kezdo - elozo).toBeLessThanOrEqual(HIRMAX); expect(e().okok.some((x) => x.id === 'sokatKer')).toBe(true); s.turn += 4; expect(masoktol(s, 'bulgaria')).toBe(0);
  });
  it('amit később segítesz, azt mindenki számonkéri; aki nem fizet, szószegő', () => {
    const s = uj(1238); s.players[KIRALY]!.gold = SZAMON.ar + 3; for (const o of ['cseh', 'szerbia'] as const) megallapodas(s, o, ['nemtamad'], [{ f: 'kesobb' }]);
    const papa = k(s).kul.papa.kedv; s.turn += SZAMON.kor; kulKor(s); expect(s.players[KIRALY]!.gold).toBe(3); const h = k(s).hirek.map((x) => x.f); expect(h).toContain('kulSzamon'); expect(h).toContain('kulSzoszego'); expect(k(s).kul.papa.kedv).toBeLessThan(papa); expect(k(s).kul.cseh.szamon ?? k(s).kul.szerbia.szamon).toBeUndefined();
  });
  it('a gomb csomagja drágább annál, amit magad kialkudhatsz, ha azt írja', () => {
    let draga = 0; const FAJ = { penz: 1, kesobb: 1.4, kereskedelem: 1.6, hazassag: 3, zalog: 4.5, huberesku: 7, fold: 8 };
    for (const o of ORSZAGOK) for (const x of o.adhat) { const s = uj(1238); s.players[KIRALY]!.gold = 200; const j = javaslat(s, o.id, x); if (!j?.draga) continue; draga++; const ar = j.ad.reduce((n, y) => n + FAJ[y.f], 0); /* van nála olcsóbb egy vagy két elemű csomag, ami szintén átmegy */ const f = Object.keys(FAJ) as (keyof typeof FAJ)[]; expect([[], ...f.map((a) => [a]), ...f.flatMap((a) => f.map((b) => [a, b]))].some((c) => new Set(c).size === c.length && c.reduce((n, y) => n + FAJ[y], 0) < ar && ajanlatEsely(s, o.id, j.ker, c.map((y) => ({ f: y }))).esely >= .6)).toBe(true); }
    expect(draga).toBeGreaterThan(5);
  });
  it('minden kérés szerepel a sorrendben, és a föld kiírt ára a valódi', () => {
    for (const z of [1238, 1240] as const) { const s = uj(z); for (const o of ORSZAGOK) expect([...kerSorrend(s, o.id)].sort()).toEqual([...o.adhat].sort()); }
    const s = uj(1238), t = foldTervek(s, KI.denes!)[0]!.p, c = structuredClone(s); c.provinces[t]!.owner = -1; expect(foldAra(s, 'cseh', t)).toBe(varhatoPenz(s) - varhatoPenz(c));
  });
});
