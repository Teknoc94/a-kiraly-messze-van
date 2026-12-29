// SPDX-License-Identifier: AGPL-3.0-only
/** 1285: a második hullám. A gép lejátssza a támadást a játékos váraival. Tény: a várak többsége kitartott, a támadók éheztek. Az út és a számok: JÁTÉKRAJZ. */
import { Rng } from '../engine/rng';
import type { GameState } from '../engine/types';
import { BEL, SZOMSZED, T } from './adat';
import { jarhat, jobbPart, k, szintje } from './szabaly';
import type { Hullam } from './tipus';

/** Milyen erővel érnek ide, és mennyit vesz el tőlük egy-egy vár és a kifosztott, üres föld. */
const ERO = 9, KO = 1.7, HEGY = 2.2, FOLD = .7, EHSEG = .35;
export function hullam(s: GameState): Hullam {
  const q = k(s), rng = new Rng(s.rng).fork('1285'), sor = [T['Ung–Borsova']!, T['Szeben és Barcaság']!], volt = new Set(sor), ut: Hullam['ut'] = []; let ero = ERO;
  while (sor.length && ero > 0) {
    const p = sor.shift()!, t = q.t[p]!, sz = szintje(t), tart = sz >= 3 ? rng.chance(sz === 4 ? .95 : .86) : sz === 2 ? rng.chance(.4) : false;
    ero -= (tart ? (sz === 4 ? HEGY : sz === 3 ? KO : FOLD) : 0) + EHSEG; ut.push({ p, tart });
    // ahol a vár kitart, ott megállnak; a Dunán ekkor már nem jutnak át
    if (!tart) for (const n of SZOMSZED[p]!) if (BEL.includes(n) && !volt.has(n) && !jobbPart(n) && jarhat(p, n)) { volt.add(n); sor.push(n); }
  }
  const dult = ut.filter((x) => !x.tart).length, elertek = ut.some((x) => x.p === T.Pest && !x.tart); return { ut, dult, pest: elertek, fok: dult <= 4 ? 2 : dult <= 8 ? 1 : 0 };
}
