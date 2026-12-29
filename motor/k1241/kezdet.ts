// SPDX-License-Identifier: AGPL-3.0-only
/** 1240 ősze: rögzített tábla, a magból csak a tatár terve, ereje és a kisebb eltérések jönnek. */
import { LORD_BY_ID, type LordDef } from '../engine/content/lords';
import { makeUnits, newArmy, setStance } from '../engine/helpers';
import { Rng, rngStateFrom } from '../engine/rng';
import { RULES_VERSION } from '../engine/state';
import { NEUTRAL, type GameState, type Province, type UnitTypeId } from '../engine/types';
import { ELSO_KOR, EMBEREK, KI, KIRALY, KOROK, NEHEZ, OSZLOPOK, SZAM, SZOMSZED, T, TARTOMANYOK, TATAR, hatar } from './adat';
import { kulKezdet } from './kulhon';
import type { K1241, Nehezseg, Oszlop, Tart } from './tipus';

for (const h of EMBEREK) LORD_BY_ID[h.id] = {
  id: h.id, name: h.id, epithet: '', creed: 'flame', blurb: '', archetype: '', complexity: 'measured', personality: { aggression: .5, greed: .5, loyalty: .5, pride: .5, mysticism: 0 }, favoredTerrain: 'meadow', color: h.szin, colorAlt: h.szin, pattern: 'plain', sigil: '',
  perk: { label: '', desc: '', fx: {} }, signature: { id: '', name: '', desc: '', flavor: '', cooldown: 99, target: 'none', fxFamily: 'bless' }, lines: { intro: '', taunt: '', gracious: '', defeat: '', victory: '' },
} satisfies LordDef;

export function ujJatek(mag: string, nehezseg: Nehezseg = 'kozepes', kezdet: 1238 | 1240 = 1240): GameState {
  const neh = NEHEZ[nehezseg];
  const rngS = rngStateFrom(`1241:${mag}`), rng = new Rng(rngS), ki = (id: string | null): number => (id === null ? NEUTRAL : KI[id]!);
  const provinces: Province[] = TARTOMANYOK.map((t) => ({
    id: t.id, name: t.nev, flavor: '', terrain: t.terep, coastal: false, site: null, folk: 'flame', cx: t.lon, cy: t.lat, cells: 1, neighbors: [...SZOMSZED[t.id]!], riverBorders: SZOMSZED[t.id]!.filter((n) => ['duna', 'tisza'].includes(hatar(t.id, n)!)), seaLinks: [],
    owner: ki(t.birtokos), order: 60, prosperity: 1, buildings: [], buildQueue: null, recruitQueue: null, seatOf: null, capturedTurn: 0, mods: [],
  }));
  const s: GameState = {
    v: RULES_VERSION, seed: mag, rng: rngS, turn: 1, phase: 'playing',
    settings: { seed: mag, mapSize: 'medium', players: EMBEREK.map((h, i) => ({ kind: i === KIRALY ? 'human' : 'ai', lordId: h.id, difficulty: 'knight' })), victoryPaths: ['conquest'], maxTurns: KOROK.length, fogOfWar: true, veteranChronicle: true },
    mapW: 0, mapH: 0, cells: [], provinces, players: [], current: KIRALY, armies: {}, nextArmyId: 1, heroes: {}, nextHeroId: 1, artifacts: {}, nextArtifactId: 1, deeds: {}, stances: {}, proposals: [], nextProposalId: 1, questOffers: {}, activeQuests: [], pendingEvents: [], nextEventId: 1, chronicle: [], battles: [], nextBattleId: 1, stats: [],
    victory: { paths: ['conquest'], maxTurns: KOROK.length, winner: null, winPath: null, dominionStreak: {}, goldenStreak: {}, coalitionTurn: null }, log: [], flags: {}, narratorUsed: {}, leaderSince: null, leaderRounds: 0,
  };
  EMBEREK.forEach((h, i) => s.players.push({
    id: i, lordId: h.id, kind: i === KIRALY ? 'human' : 'ai', ...(i === KIRALY ? {} : { difficulty: 'knight' as const }), alive: true, gold: i === KIRALY ? SZAM.penz + neh.penz : 0, emberlight: 0, tax: 'fair', spells: [], spellCooldowns: {}, rite: null, riteOffers: [],
    seatProvince: T[h.szekhely]!, vault: [], handicap: { incomeMult: 1, label: '' }, sagaChapter: 0, courtOffers: [], seen: provinces.map((p) => p.id), flags: {}, signatureCooldownLeft: 99,
  }));
  const had = (o: number, hol: number, l: UnitTypeId[], vet: 0 | 1 | 2 = 0) => newArmy(s, o, hol, l.flatMap((u) => makeUnits(u, 1)).map((u) => ({ ...u, vet })));
  const t: Tart[] = TARTOMANYOK.map((x) => ({ szint: x.szint ? x.szint + 1 : 0, termeszet: x.termeszet, orseg: x.szint >= 2 ? 1 : 0, ijasz: x.nev === 'Esztergom', raktar: x.szint >= 2 ? 1 : 0, otthon: 100, rejtve: 0, elveszett: 0, elelem: x.elelem, dult: 0, elesett: false, ostrom: 0, torlasz: x.nev === 'Ung–Borsova' ? 1 : 0, epul: null, kieg: [] }));
  const urak: K1241['urak'] = {}; let sajat = 0;
  EMBEREK.forEach((h, i) => {
    if (h.fajta === 'tatar') return; const a = had(i, T[h.szekhely]!, h.had); if (i === KIRALY) { sajat = a.id; return; }
    urak[i] = { hisz: Math.max(0, h.hisz + rng.intRange(-8, 8) + neh.hisz), alap: h.alap + rng.intRange(-6, 6), rang: h.rang, hivtad: false, igert: 0, sereg: null, cel: null, var: 0, el: true };
    setStance(s, KIRALY, i, h.fajta === 'ur' ? 'vassal' : 'peace'); setStance(s, TATAR, i, 'war');
  });
  setStance(s, KIRALY, TATAR, 'war');
  // a tatár terve: az irány valódi, a nap és az erő eltolódhat
  const erosebb = rng.intRange(0, 3);
  const oszlopok: Oszlop[] = OSZLOPOK.map((o, i) => {
    const fo = [...o.fo]; if (i === erosebb) fo.push('nehezlovas'); else if (rng.chance(.3)) fo.pop();
    for (let n = 0; n < neh.had; n++) fo.push('nehezlovas'); if (neh.had < 0) fo.pop(); const portya = [...o.portya, ...o.portya.slice(0, neh.portya)];
    let belep = o.belep, kapu = T[o.kapu]!;
    if (o.id === 'kadan' && rng.chance(.35)) belep--; if (o.id === 'bocsek' && rng.chance(.3)) belep++; if (o.id === 'orda') { if (rng.chance(.4)) { belep = 6; if (rng.chance(.5)) kapu = T.Szepes!; } }
    const f = had(TATAR, T[o.honnan]!, fo, 1), p = had(TATAR, T[o.honnan]!, portya, 1); return { id: o.id, fo: f.id, portya: p.id, hol: f.province, belep, kapu, kezdo: fo.length + portya.length, cel: 'pihen', megtorpan: 0 };
  });
  s.k1241 = {
    ...(nehezseg === 'kozepes' ? {} : { nehezseg }),
    lepes: SZAM.lepes, kiraly: { hol: T.Esztergom!, sereg: sajat, szabad: true }, gyuleko: T.Pest!, t, urak, nador: KI.denes!, horda: { oszlopok, tudas: {}, kiralyTudas: null, fogas: null }, jelek: [], latja: {}, dunaOr: false, dunaRes: false, dunaHol: -1, tiszaOr: false, tiszaRes: false, tiszaHol: -1, tiszaAt: false, karpatOr: false, jegTol: rng.chance(.5) ? 11 : 12, haboru: null, csata: null, kovetKor: null, adofizeto: false, kul: kulKezdet(), atadva: [], segedhad: [], vamKedv: 0, lany: 2, kovarElotte: t.filter((x, i) => x.szint >= 3 && TARTOMANYOK[i]!.bel).length, atkelt: false, kunok: 'vendeg', pecset: true, hamisLevel: false, allas: 'tabor',
    jelenetek: [{ id: 'tanacs' }], lezajlott: [], dontesek: [], szolt: [], hirek: [], nyomas: {}, csatak: 0, vege: null,
  };
  if (kezdet === 1238) {
    // 1238 tavasza: a kunok még a határon túl vannak, a kincstár üresebb, és kevesebben hiszik el, hogy baj lesz
    const q = s.k1241; s.turn = ELSO_KOR; q.kezdet = 1238; q.kunok = 'kivul'; q.jelenetek = [{ id: 'level' }]; s.players[KIRALY]!.gold = Math.max(10, s.players[KIRALY]!.gold - 30);
    for (const a of Object.values(s.armies)) if (a.owner === KI.kotony) delete s.armies[a.id];
    for (const o of q.horda.oszlopok) { o.hol = T['Kun puszta']!; for (const i of [o.fo, o.portya]) if (s.armies[i]) s.armies[i]!.province = o.hol; }
    for (const [i, u] of Object.entries(q.urak)) if (+i !== KI.kotony) u.hisz = Math.max(0, u.hisz - 15);
  }
  return s;
}
