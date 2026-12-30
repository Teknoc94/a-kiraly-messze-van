// SPDX-License-Identifier: AGPL-3.0-only
/** Régi mentések átalakítása. 2026. december végéig egy „lengyel” partner volt, és nem volt a táblán Mazóvia. */
import type { GameState } from '../engine/types';
import { TARTOMANYOK } from './adat';
import { ujJatek } from './kezdet';
import { kulKezdet } from './kulhon';

export function regiMentes(s: GameState): GameState {
  if (!s.k1241) return s; let uj = s;
  if ('lengyel' in s.k1241.kul) uj = JSON.parse(JSON.stringify(s).replaceAll('"lengyel"', '"szilezia"').replaceAll(':lengyel"', ':szilezia"')) as GameState;
  const q = uj.k1241!; q.kul = { ...kulKezdet(), ...q.kul };
  if (uj.provinces.length < TARTOMANYOK.length) {
    const m = ujJatek('minta'); for (let i = uj.provinces.length; i < TARTOMANYOK.length; i++) { uj.provinces.push(m.provinces[i]!); q.t.push(m.k1241!.t[i]!); for (const p of uj.players) if (!p.seen.includes(i)) p.seen.push(i); }
    for (const p of uj.provinces) p.neighbors = [...m.provinces[p.id]!.neighbors];
  }
  return uj;
}
