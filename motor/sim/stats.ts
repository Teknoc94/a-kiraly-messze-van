// Eredet: Realms in Embers 0.7.3 (michael-chipmates), https://github.com/michael-chipmates/realms-in-embers, cc8c0b5
// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Shared statistics for the sim harness and scripts/pool-reports.mjs: the
 * seeded RNG, the game-block bootstrap, and the seat-weighted per-lord
 * accumulators. One implementation, used by the nightly gate and by the
 * pooled-nightlies judge alike, so the two can never drift apart.
 * (ROPE_PP itself stays in harness.ts: the doc-gate test pins it there.)
 */

/** The fields of a sim-report game record the accumulators need. */
export interface SeatGame {
  players: number;
  seatLords: string[];
  winnerLord: string | null;
  path: string | null;
}

export const BOOTSTRAP_ROUNDS = 1000;

/** Seeded LCG so nightly reports are reproducible from their seed prefix. */
export function makeRand(seedStr: string): () => number {
  let s = 0x811c9dc5;
  for (let i = 0; i < seedStr.length; i++) {
    s ^= seedStr.charCodeAt(i);
    s = Math.imul(s, 0x01000193);
  }
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Game-block bootstrap: resample whole GAMES (the correlated unit; one
 * game contributes several seats and exactly one winner), and read a 95%
 * interval off the resampled statistic. */
export function bootstrapCi<T>(records: T[], stat: (sample: T[]) => number, rand: () => number): { lo: number; hi: number } {
  const values: number[] = [];
  for (let b = 0; b < BOOTSTRAP_ROUNDS; b++) {
    const sample: T[] = [];
    for (let i = 0; i < records.length; i++) sample.push(records[Math.floor(rand() * records.length)]);
    values.push(stat(sample));
  }
  values.sort((a, b) => a - b);
  return { lo: values[Math.floor(0.025 * values.length)], hi: values[Math.floor(0.975 * values.length)] };
}

export interface LordTally {
  wins: number;
  seats: number;
  /** Sum of 1/players over this lord's seats: the seat-weighted expectation. */
  expected: number;
  /** Sum of p(1-p) over this lord's seats, for the normal-approximation z. */
  variance: number;
}

/** Seat-weighted per-lord tallies: a seat at an n-player table contributes
 * 1/n expected wins, so mixed table sizes share one honest baseline. */
export function perLordStats(games: SeatGame[]): Map<string, LordTally> {
  const perLord = new Map<string, LordTally>();
  for (const g of games) {
    for (const lord of g.seatLords) {
      const s = perLord.get(lord) ?? { wins: 0, seats: 0, expected: 0, variance: 0 };
      s.seats += 1;
      const p = 1 / g.players;
      s.expected += p;
      s.variance += p * (1 - p);
      perLord.set(lord, s);
    }
    if (g.winnerLord) perLord.get(g.winnerLord)!.wins += 1;
  }
  return perLord;
}

export interface CellTally {
  wins: number;
  seats: number;
}

/** Per-lord × table-size cells. Individual cells are small (15-30 seats in
 * a 300-game sweep) — a lens for pooled judgment, never a gate. */
export function perLordBySize(games: SeatGame[]): Map<string, Map<number, CellTally>> {
  const bySize = new Map<string, Map<number, CellTally>>();
  for (const g of games) {
    for (const lord of g.seatLords) {
      const row = bySize.get(lord) ?? new Map<number, CellTally>();
      const cell = row.get(g.players) ?? { wins: 0, seats: 0 };
      cell.seats += 1;
      if (g.winnerLord === lord) cell.wins += 1;
      row.set(g.players, cell);
      bySize.set(lord, row);
    }
  }
  return bySize;
}
