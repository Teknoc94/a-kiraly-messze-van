// SPDX-License-Identifier: AGPL-3.0-only
/** Levelek a messzi harctérről: mennyien vannak ott? Néha hazudnak. Minden hazugságnak legalább két látható jele van. JÁTÉKRAJZ; a hamis levél mint cselfogás tény (Rogerius). */
import { Rng } from '../engine/rng';
import type { GameState } from '../engine/types';
import { TARTOMANYOK } from './adat';
import { eloSereg, hir, k, latott, vanTerv } from './szabaly';
import type { Level, LevelJegy } from './tipus';

export const JEGYEK: readonly LevelJegy[] = ['pecset', 'kelt', 'kez', 'futar'];
export const HAMIS_ESELY = .34;
/** Aki a közelben van, az lássa a saját szemével: levél csak onnan jön, ahol a szám ismeretlen. */
export function levelJon(s: GameState): void {
  const q = k(s), rng = new Rng(s.rng).fork(`level-${s.turn}`), volt = q.levelek ?? [];
  const l = q.horda.oszlopok.flatMap((o) => { const a = eloSereg(s, o.fo); return a && TARTOMANYOK[a.province]!.bel && latott(s, a)?.n === null && volt.at(-1)?.sereg !== a.id ? [a] : []; });
  if (!l.length || !rng.chance(.7)) return;
  const a = rng.pick(l), igaz = a.units.length, hamis = igaz >= 5 && rng.chance(HAMIS_ESELY * (vanTerv(s, 'hirszerzes') ? .6 : 1)), sor = [...JEGYEK].sort((x, y) => JEGYEK.indexOf(x) - JEGYEK.indexOf(y));
  for (let i = sor.length - 1; i > 0; i--) { const j = rng.int(i + 1); [sor[i], sor[j]] = [sor[j]!, sor[i]!]; }
  // a hamis levélen két vagy három dolog nem stimmel, az igazin legfeljebb egy
  const gyanus = sor.slice(0, hamis ? (rng.chance(.4) ? 3 : 2) : rng.chance(.35) ? 1 : 0), lev: Level = { kor: s.turn, p: a.province, sereg: a.id, ki: rng.pick(['ispan', 'apat', 'biro'] as const), n: hamis ? Math.max(2, Math.round(igaz * .35)) : Math.max(1, igaz + rng.intRange(-1, 1)), hamis, gyanus };
  q.levelek = [...volt, lev].slice(-12); q.jelek.push({ f: 'jelentes', hol: a.province, biztos: false });
}
/** Ha kiderül az igazság (felderítő járt ott, vagy a szemed előtt állnak), megmondja, hazudott-e a levél. */
export function levelKiderul(s: GameState): void {
  for (const l of k(s).levelek ?? []) { if (l.tudod) continue; const a = eloSereg(s, l.sereg); if (!a) { l.tudod = true; continue; } const n = latott(s, a)?.n; if (n == null || s.turn > l.kor + 2) continue; l.tudod = true; hir(s, l.hamis ? { f: 'levelHamis', p: l.p, n: l.n, m: n, fontos: true } : { f: 'levelIgaz', p: l.p, n }); }
}
/** Mit állít a legfrissebb levél erről a seregről? */
export const levelSzerint = (s: GameState, sereg: number): number | null => k(s).levelek?.findLast((l) => l.sereg === sereg && s.turn <= l.kor + 1)?.n ?? null;
