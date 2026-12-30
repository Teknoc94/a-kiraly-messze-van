// SPDX-License-Identifier: AGPL-3.0-only
/** A király terve: három út, egyszerre egy lépés fut. Minden út a saját sorrendjében halad, de keverni lehet őket. Az árak és hatások: JÁTÉKRAJZ. */
import { clamp, makeUnits } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { BEL, HAGO_KAPUK, KIRALY, KOTONY, T, URAK } from './adat';
import { eloSereg, epitMunka, hir, jobbPart, k, raktarMax, szintje, tatarok, tett, vanTerv } from './szabaly';
import type { OrszagId, TervId, Ut } from './tipus';

export const UTAK: Record<Ut, readonly TervId[]> = {
  kard: ['felderitok', 'ijaszok', 'hagoorseg', 'gyakorlat', 'nehezlovasok', 'kunbarat', 'szekervar'],
  ko: ['javitas', 'szamszerijak', 'raktarak', 'orhelyek', 'pestfala', 'menekites', 'varengedely'],
  kovet: ['hirszerzes', 'roma', 'udvar', 'frigyeskotes', 'csehek', 'halicsut', 'kozosugy'],
};
export const UTLISTA = Object.keys(UTAK) as Ut[];
/** Ennyi márka és ennyi kör az út első, második… lépése. */
export const TERV_AR = [10, 12, 15, 18, 20, 22, 25] as const, TERV_KOR = [1, 1, 1, 1, 2, 2, 2] as const;
export const utja = (id: TervId): Ut => UTLISTA.find((u) => UTAK[u].includes(id))!;
export const kovetkezo = (s: GameState, u: Ut): TervId | null => UTAK[u].find((x) => !vanTerv(s, x)) ?? null;
export const tervAr = (id: TervId): number => TERV_AR[UTAK[utja(id)].indexOf(id)]!;
export const tervKor = (id: TervId): number => TERV_KOR[UTAK[utja(id)].indexOf(id)]!;
export function tervTilt(s: GameState, id: TervId): string | null {
  const q = k(s); if (q.terv) return 'k.tervFut'; if (vanTerv(s, id)) return 'k.tervKesz'; if (!UTLISTA.some((u) => kovetkezo(s, u) === id)) return 'k.tervElobb';
  if (id === 'kunbarat' && !['vendeg', 'veled'].includes(q.kunok)) return 'k.nincsKun'; return null;
}
const kul = (s: GameState, l: OrszagId[], kedv_: number, felelem = 0): void => { for (const o of l) { const u = k(s).kul[o]; u.kedv += kedv_; u.felelem = clamp(u.felelem + felelem, 0, 100); } };
const hisz = (s: GameState, n: number): void => { for (const u of URAK) { const x = k(s).urak[u]!; x.hisz = clamp(x.hisz + n, 0, 100); } };
const HAT: Record<TervId, (s: GameState) => void> = {
  felderitok: (s) => lat(s), ijaszok: (s) => { eloSereg(s, k(s).kiraly.sereg)?.units.push(...makeUnits('lovasijasz', 1)); },
  hagoorseg: (s) => { for (const p of HAGO_KAPUK) { const t = k(s).t[p]!; t.orseg = Math.min(3, t.orseg + 1); t.torlasz = Math.min(2, t.torlasz + 1); } },
  gyakorlat: (s) => { hisz(s, 10); for (const u of URAK) tett(s, u, 'gyakorlat', 4, 'gyakorlat'); }, nehezlovasok: (s) => { eloSereg(s, k(s).kiraly.sereg)?.units.push(...makeUnits('knights', 1)); },
  kunbarat: (s) => tett(s, KOTONY, 'kunbarat', 16, 'kunbarat'), szekervar: () => {},
  javitas: (s) => { for (const p of BEL) { const t = k(s).t[p]!; if (szintje(t) >= 3 && s.provinces[p]!.owner === KIRALY) t.orseg = Math.min(3, t.orseg + 1); } },
  szamszerijak: (s) => { for (const p of BEL) { const t = k(s).t[p]!; if (jobbPart(p) && szintje(t) >= 2) t.ijasz = true; } }, raktarak: (s) => { for (const p of BEL) { const t = k(s).t[p]!; if (szintje(t) >= 2 && t.raktar < raktarMax(t)) t.raktar++; } },
  orhelyek: () => {}, pestfala: (s) => { const t = k(s).t[T.Pest!]!; if (szintje(t) < 1 && !tatarok(s, T.Pest!).length) { t.szint = 1; t.elesett = false; t.orseg = Math.max(1, t.orseg); } }, menekites: () => {},
  varengedely: (s) => { let n = 0; for (const p of BEL) { const o = s.provinces[p]!.owner, t = k(s).t[p]!; if (n < 2 && URAK.includes(o) && k(s).urak[o]!.el && !t.epul && szintje(t) < 3 && !tatarok(s, p).length) { t.epul = { mi: 'kovar', kell: epitMunka('kovar'), kesz: 0 }; tett(s, o, 'tervvar', 6, 'varengedely'); n++; } } },
  hirszerzes: (s) => hisz(s, 10), roma: (s) => kul(s, ['papa'], 14, 15), udvar: (s) => kul(s, ['csaszar'], 14, 15),
  frigyeskotes: (s) => kul(s, ['ausztria'], 14, 10), csehek: (s) => kul(s, ['cseh', 'szilezia', 'krakko'], 12, 10), halicsut: (s) => kul(s, ['halics'], 16), kozosugy: (s) => kul(s, ['ausztria', 'cseh', 'szilezia', 'krakko', 'mazovia', 'velence', 'szerbia', 'bulgaria', 'bosznia'], 6, 15),
};
/** A kiképzett felderítők minden körben jelentenek a hágókról. */
function lat(s: GameState): void { for (const p of HAGO_KAPUK) k(s).latja[p] = Math.max(k(s).latja[p] ?? -99, s.turn + 1); }
export function tervKorre(s: GameState): void {
  const q = k(s); if (vanTerv(s, 'felderitok')) lat(s); if (!q.terv || q.terv.kesz > s.turn) return;
  const id = q.terv.id; q.terv = null; (q.tervek ??= []).push(id); HAT[id](s); hir(s, { f: 'tervKesz', ok: `terv_${id}`, fontos: true });
}
