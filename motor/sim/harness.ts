// Eredet: Realms in Embers 0.7.3 (michael-chipmates), https://github.com/michael-chipmates/realms-in-embers, cc8c0b5
// SPDX-License-Identifier: AGPL-3.0-only
/**
 * The proving ground: plays full AI-vs-AI games headless and checks that
 * nothing crashes, every game terminates, victory paths actually occur,
 * invariants hold every round, and no lord or creed dominates unfairly.
 *
 *   npm run sim              # standard sweep (60 games)
 *   npm run sim -- --games 200
 *   npm run sim -- --seed-prefix nightly
 */
import { aiTakeTurn } from '../engine/ai';
import { createGame, serializeGame, deserializeGame, replayGame } from '../engine/engine';
import { LORD_BY_ID } from '../engine/content/lords';
import { defaultSettings, RULES_VERSION } from '../engine/state';
import { checkInvariants } from './invariants';
import { BOOTSTRAP_ROUNDS, bootstrapCi, makeRand, perLordBySize, perLordStats } from './stats';
import type { CellTally } from './stats';
import type { Difficulty, GameSettings, GameState, MapSize } from '../engine/types';
import { writeFileSync } from 'node:fs';

interface GameRecord {
  seed: string;
  players: number;
  size: MapSize;
  rounds: number;
  winner: string | null;
  winnerLord: string | null;
  winnerDifficulty: string | null;
  seatDifficulties: string[];
  seatLords: string[];
  path: string | null;
  battles: number;
  rebellions: number;
  eliminations: number;
  chronicleEntries: number;
  /** Signature uses by lord id; the balance gate wants all twelve alive. */
  signatureUses: Record<string, number>;
  /** QA-030: which gated victory routes were genuinely ATTEMPTED this game
   * (a streak begun, a saga chapter reached), so a route's rarity is a
   * choice we can see, never an accident nobody pursued. */
  attempts: { dominion: boolean; goldenAge: boolean; legend: boolean };
  /** v15 co-attack proof: rounds in which two different players struck the
   * same defender: converging pressure, not parallel private wars. */
  convergedAttacks: number;
  wallMs: number;
}

/** QA-030: the statistical policy, in one place. The harness JUDGES and
 * never tunes: no constant in the engine is ever adjusted from here.
 * ROPE_PP is the region of practical equivalence around each lord's
 * seat-weighted expected win share: a lord whose bootstrap CI lies wholly
 * outside expectation ± ROPE_PP is conclusively unbalanced and fails the
 * gate; a CI that straddles the band is reported, not failed. */
const ROPE_PP = 0.05;
/** The signature floor: every lord's signature must stay alive in play, on
 * average at least SIGNATURE_FLOOR uses per seat. It is judged the way the
 * fairness gate is judged: on the game-block bootstrap CI, and only a rate
 * whose 95% interval lies wholly below the floor fails; a straddle is
 * printed, not failed. (A point-estimate floor had no tolerance for
 * sampling noise: since v18 slowed the Royal Muster, Aldric's true rate sits
 * near 1.08/seat, and 100 seats a night read it ±0.2, so nightlies #35 and
 * #41 went red at 0.93 and 0.96 on noise alone.) */
const SIGNATURE_FLOOR = 1.0;

const args = process.argv.slice(2);
function argOf(name: string, fallback: string): string {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const GAMES = parseInt(argOf('games', '60'), 10);
const SEED_PREFIX = argOf('seed-prefix', 'sim');
const REPLAY_EVERY = parseInt(argOf('replay-every', '10'), 10);
/** --mirror: the confound-free balance referee (review night, 2026-07-11).
 * Every seat plays knight, lords deal round-robin in consecutive blocks so
 * each gets equal seats at every table size, and statistical gates judge
 * the result: per-lord two-sided test vs the seat-weighted baseline,
 * ending-share bands, and a signature-use floor. The old mixed sweep hid a
 * 44%-Corvas / 4%-Maera spread inside difficulty noise. */
const MIRROR = args.includes('--mirror');
/** --players N: diagnostic slice. Plays only the indices whose table size
 * is N, keeping the seed↔index mapping of the full rotation, so
 * `--games 1500 --players 3` is exactly the 300 3p games a full 1500-game
 * sweep would contain. Sliced runs print everything and gate nothing: the
 * ending bands and the ≥300 threshold were calibrated on the full 2-6
 * rotation. */
const PLAYERS_ONLY = args.includes('--players') ? parseInt(argOf('players', '0'), 10) : null;

const SIZES: MapSize[] = ['small', 'medium', 'large'];
const DIFFS: Difficulty[] = ['squire', 'knight', 'warlord'];
const LORD_IDS = Object.keys(LORD_BY_ID);

function settingsFor(i: number): GameSettings {
  const s = defaultSettings();
  s.seed = `${SEED_PREFIX}-${i}`;
  const playerCount = 2 + (i % 5); // 2..6
  // MIRROR fixes every condition but the lords: fog and size once cycled
  // with the game index and therefore with the lord rotation, a confound
  // the round-2 audit caught (per-lord fog exposure ranged 15-35%)
  s.mapSize = MIRROR ? 'medium' : SIZES[i % 3];
  if (playerCount > 4 && s.mapSize === 'small') s.mapSize = 'medium';
  s.players = Array.from({ length: playerCount }, (_, p) => ({
    kind: 'ai' as const,
    lordId: MIRROR ? LORD_IDS[(i * 5 + p) % LORD_IDS.length] : 'random',
    difficulty: MIRROR ? 'knight' : DIFFS[(i + p) % 3],
  }));
  s.maxTurns = 60;
  s.fogOfWar = MIRROR ? false : i % 4 === 0;
  return s;
}

// ------------------------------------------------------------------- run

function playGame(i: number): GameRecord {
  const settings = settingsFor(i);
  const started = performance.now();
  const { state } = createGame(settings);
  const maxSteps = (settings.maxTurns + 4) * settings.players.length + 40;
  let steps = 0;
  let battles = 0;
  let rebellions = 0;
  const signatureUses: Record<string, number> = {};
  const attempts = { dominion: false, goldenAge: false, legend: false };
  const struckBy = new Map<string, Set<number>>();
  let lastTurnSeen = state.turn;
  let stuckCounter = 0;

  while (state.phase === 'playing') {
    if (++steps > maxSteps) {
      throw new Error(`[${settings.seed}] game did not terminate (${steps} player-turns, turn ${state.turn})`);
    }
    const effects = aiTakeTurn(state);
    for (const e of effects) {
      if (e.e === 'battle') {
        battles++;
        if (e.report.attacker.player >= 0 && e.report.defender.player >= 0) {
          const key = `${state.turn}:${e.report.defender.player}`;
          const prev = struckBy.get(key) ?? new Set<number>();
          prev.add(e.report.attacker.player);
          struckBy.set(key, prev);
        }
      }
      if (e.e === 'rebellion') rebellions++;
      if (e.e === 'signature') {
        const lord = state.players[e.by].lordId;
        signatureUses[lord] = (signatureUses[lord] ?? 0) + 1;
      }
    }
    if (state.turn !== lastTurnSeen) {
      lastTurnSeen = state.turn;
      stuckCounter = 0;
      checkInvariants(state, settings.seed);
      // QA-030 route attempts: a streak genuinely begun, a late saga chapter
      attempts.dominion ||= Object.values(state.victory.dominionStreak).some((n) => n >= 2);
      attempts.goldenAge ||= Object.values(state.victory.goldenStreak).some((n) => n >= 2);
      attempts.legend ||= state.players.some((p) => p.alive && p.sagaChapter >= 4);
    } else if (++stuckCounter > settings.players.length + 2) {
      throw new Error(`[${settings.seed}] round counter stuck at ${state.turn}`);
    }
  }
  checkInvariants(state, settings.seed);
  if (state.victory.winner === null) throw new Error(`[${settings.seed}] ended without a winner`);

  // save/load spot check
  const reloaded = deserializeGame(serializeGame(state));
  if (JSON.stringify(reloaded) !== JSON.stringify(state)) {
    throw new Error(`[${settings.seed}] save/load round-trip mismatch`);
  }
  // full replay determinism spot check (expensive: every Nth game)
  if (i % REPLAY_EVERY === 0) {
    const replayed = replayGame(state.settings, state.log);
    if (JSON.stringify(replayed) !== JSON.stringify(state)) {
      throw new Error(`[${settings.seed}] replay mismatch`);
    }
  }

  const winner = state.victory.winner;
  const eliminations = state.players.filter((p) => !p.alive).length;
  return {
    seed: settings.seed,
    players: settings.players.length,
    size: settings.mapSize,
    rounds: state.turn,
    winner: winner !== null ? `P${winner}` : null,
    winnerLord: winner !== null ? state.players[winner].lordId : null,
    winnerDifficulty: winner !== null ? (state.players[winner].difficulty ?? 'knight') : null,
    seatDifficulties: settings.players.map((p) => p.difficulty),
    seatLords: state.players.map((p) => p.lordId),
    path: state.victory.winPath,
    battles,
    rebellions,
    eliminations,
    chronicleEntries: state.chronicle.length,
    signatureUses,
    attempts,
    convergedAttacks: [...struckBy.values()].filter((set) => set.size >= 2).length,
    wallMs: Math.round(performance.now() - started),
  };
}

function pct(n: number, of: number): string {
  return of === 0 ? '-' : `${Math.round((n / of) * 100)}%`;
}

function main(): void {
  console.log(`Realms in Embers simulation sweep: ${GAMES} games${PLAYERS_ONLY !== null ? ` (indices filtered to ${PLAYERS_ONLY}p tables)` : ''}\n`);
  const records: GameRecord[] = [];
  const failures: string[] = [];
  let attempted = 0;
  const t0 = performance.now();
  for (let i = 0; i < GAMES; i++) {
    if (PLAYERS_ONLY !== null && 2 + (i % 5) !== PLAYERS_ONLY) continue;
    attempted++;
    try {
      const rec = playGame(i);
      records.push(rec);
      const marker = rec.path === 'conquest' ? '⚔' : rec.path === 'dominion' ? '♛' : rec.path === 'goldenAge' ? '⛁' : rec.path === 'legend' ? '★' : '✎';
      process.stdout.write(
        `  ${String(i).padStart(3)}  ${rec.seed.padEnd(14)} ${String(rec.players)}p ${rec.size.padEnd(6)} ` +
        `${String(rec.rounds).padStart(2)} rounds  ${marker} ${String(rec.path).padEnd(9)} ${(rec.winnerLord ?? '-').padEnd(10)} ` +
        `${String(rec.battles).padStart(3)} battles  ${String(rec.wallMs).padStart(5)}ms\n`,
      );
    } catch (err) {
      failures.push(err instanceof Error ? err.message : String(err));
      process.stdout.write(`  ${String(i).padStart(3)}  FAILED: ${failures[failures.length - 1]}\n`);
    }
  }
  const wallTotal = performance.now() - t0;

  console.log(`\n${'═'.repeat(72)}`);
  console.log(`Games: ${records.length}/${attempted} completed in ${(wallTotal / 1000).toFixed(1)}s`);
  if (records.length > 0) {
    const rounds = records.map((r) => r.rounds).sort((a, b) => a - b);
    console.log(`Rounds: min ${rounds[0]}, median ${rounds[Math.floor(rounds.length / 2)]}, max ${rounds[rounds.length - 1]}`);
    const byPath = new Map<string, number>();
    for (const r of records) byPath.set(String(r.path), (byPath.get(String(r.path)) ?? 0) + 1);
    console.log('Victory paths:');
    for (const [path, n] of [...byPath.entries()].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${path.padEnd(10)} ${String(n).padStart(3)}  ${pct(n, records.length)}`);
    }
    const byLordWins = new Map<string, number>();
    const byLordGames = new Map<string, number>();
    for (const r of records) {
      if (r.winnerLord) byLordWins.set(r.winnerLord, (byLordWins.get(r.winnerLord) ?? 0) + 1);
      for (const lord of r.seatLords) byLordGames.set(lord, (byLordGames.get(lord) ?? 0) + 1);
    }
    console.log('Wins by lord (wins / seats at the table):');
    const lords = [...byLordGames.entries()].sort((a, b) => (byLordWins.get(b[0]) ?? 0) - (byLordWins.get(a[0]) ?? 0));
    for (const [lord, games] of lords) {
      const wins = byLordWins.get(lord) ?? 0;
      console.log(`  ${(LORD_BY_ID[lord]?.name ?? lord).padEnd(24)} ${String(wins).padStart(3)} / ${String(games).padStart(3)}  ${pct(wins, games)}`);
    }
    // difficulty fairness: wins per seat at each handicap tier
    const diffSeats = new Map<string, number>();
    const diffWins = new Map<string, number>();
    for (const r of records) {
      for (const d of r.seatDifficulties) diffSeats.set(d, (diffSeats.get(d) ?? 0) + 1);
      if (r.winnerDifficulty) diffWins.set(r.winnerDifficulty, (diffWins.get(r.winnerDifficulty) ?? 0) + 1);
    }
    console.log('Win rate by AI difficulty (wins / seats):');
    for (const d of ['squire', 'knight', 'warlord']) {
      const seats = diffSeats.get(d) ?? 0;
      const wins = diffWins.get(d) ?? 0;
      console.log(`  ${d.padEnd(8)} ${String(wins).padStart(3)} / ${String(seats).padStart(3)}  ${seats > 0 ? Math.round((wins / seats) * 100) : 0}%`);
    }
    const avgBattles = records.reduce((s, r) => s + r.battles, 0) / records.length;
    const avgChron = records.reduce((s, r) => s + r.chronicleEntries, 0) / records.length;
    console.log(`Average battles/game: ${avgBattles.toFixed(1)}, chronicle entries/game: ${avgChron.toFixed(0)}`);
    // signature usage: the balance gate wants every lord firing theirs
    const sigUses = new Map<string, number>();
    for (const r of records) {
      for (const [lord, n] of Object.entries(r.signatureUses ?? {})) {
        sigUses.set(lord, (sigUses.get(lord) ?? 0) + n);
      }
    }
    console.log('Signature uses (total / per seat at the table):');
    for (const [lord, games] of [...byLordGames.entries()].sort()) {
      const uses = sigUses.get(lord) ?? 0;
      console.log(`  ${(LORD_BY_ID[lord]?.name ?? lord).padEnd(24)} ${String(uses).padStart(4)}   ${(uses / Math.max(1, games)).toFixed(2)}/seat`);
    }
  }
  // ---- the mirror gates: statistics, not vibes -------------------------
  const gateFailures: string[] = [];
  const ropeVerdicts: Record<string, { lo: number; hi: number; verdict: string }> = {};
  const signatureRates: Record<string, { rate: number; lo: number; hi: number; verdict: string }> = {};
  const byTableSize: Record<string, Record<string, CellTally>> = {};
  if (MIRROR && records.length > 0) {
    // below 300 games, or on a --players slice: print, don't judge
    const gate = records.length >= 300 && PLAYERS_ONLY === null;
    console.log(`\nMirror gates (${gate ? 'ENFORCED' : PLAYERS_ONLY !== null ? `advisory: --players ${PLAYERS_ONLY} slice` : `advisory below 300 games; ${records.length} played`}):`);
    // Φ via Abramowitz-Stegun 7.1.26, plenty for a 1% gate
    const phi = (z: number): number => {
      const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
      const x = Math.abs(z) / Math.SQRT2;
      const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
      return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
    };
    const perLord = perLordStats(records);
    // QA-030: game-block bootstrap CIs + ROPE equivalence verdicts. The
    // bootstrap resamples whole games (the correlated unit); the ROPE asks
    // the practical question (is this lord within ±5pp of expectation?),
    // and only a CI wholly outside the band is a conclusive imbalance.
    const rand = makeRand(SEED_PREFIX);
    console.log('  Lord fairness (two-sided p + game-block bootstrap CI vs ROPE ±5pp):');
    for (const [lord, s] of [...perLord.entries()].sort()) {
      const z = s.variance > 0 ? (s.wins - s.expected) / Math.sqrt(s.variance) : 0;
      const p = 2 * (1 - phi(Math.abs(z)));
      const expectedShare = s.expected / Math.max(1, s.seats);
      const ci = bootstrapCi(records, (sample) => {
        let wins = 0; let seats = 0;
        for (const r of sample) {
          for (const sl of r.seatLords) if (sl === lord) seats++;
          if (r.winnerLord === lord) wins++;
        }
        return seats > 0 ? wins / seats : expectedShare;
      }, rand);
      const ropeLo = expectedShare - ROPE_PP;
      const ropeHi = expectedShare + ROPE_PP;
      const outside = ci.lo > ropeHi || ci.hi < ropeLo;
      const inside = ci.lo >= ropeLo && ci.hi <= ropeHi;
      const verdict = outside ? '✗ OUTSIDE ROPE' : inside ? '✓ equivalent' : '~ inconclusive';
      ropeVerdicts[lord] = { ...ci, verdict };
      console.log(`    ${(LORD_BY_ID[lord]?.name ?? lord).padEnd(24)} ${String(s.wins).padStart(3)}/${String(s.seats).padEnd(3)} exp ${(100 * expectedShare).toFixed(0)}%  CI ${(100 * ci.lo).toFixed(0)}-${(100 * ci.hi).toFixed(0)}%  p=${p.toFixed(3)} ${verdict}`);
      // The per-lord HARD gate is the ROPE-conclusive test alone. Twelve
      // simultaneous binomial tests at p<0.01 would false-alarm roughly one
      // sweep in nine by construction; the p stays printed as evidence,
      // never as a gate. (Morrikan's 41% was ROPE-conclusive; the gate has
      // teeth exactly where imbalance is real.)
      if (gate && outside) gateFailures.push(`${lord}: bootstrap CI ${(100 * ci.lo).toFixed(0)}-${(100 * ci.hi).toFixed(0)}% lies wholly outside expectation ±5pp: a conclusive imbalance (p=${p.toFixed(4)})`);
    }
    // Lord × table size: the lens the v17 round lacked — an aggregate share
    // can sit green while one table size is conclusively broken (Aldric won
    // 50% of 3p seats across nightlies 28-32 under a ~29% aggregate). Cells
    // are 15-30 seats per 300 games: advisory here, judged pooled across
    // nightlies by scripts/pool-reports.mjs.
    const bySize = perLordBySize(records);
    const sizesSeen = [...new Set(records.map((r) => r.players))].sort((a, b) => a - b);
    console.log(`  Lord × table size, win share (advisory; fair = ${sizesSeen.map((n) => `${n}p:${Math.round(100 / n)}%`).join(' ')}):`);
    for (const [lord, row] of [...bySize.entries()].sort()) {
      const cells = sizesSeen.map((n) => {
        const cell = row.get(n) ?? { wins: 0, seats: 0 };
        return `${String(cell.wins).padStart(3)}/${String(cell.seats).padEnd(3)} ${cell.seats > 0 ? String(Math.round((100 * cell.wins) / cell.seats)).padStart(3) : '  -'}%`;
      });
      console.log(`    ${(LORD_BY_ID[lord]?.name ?? lord).padEnd(24)} ${cells.join('  ')}`);
      byTableSize[lord] = Object.fromEntries([...row.entries()].sort((a, b) => a[0] - b[0]).map(([n, cell]) => [String(n), cell]));
    }
    const byPath2 = new Map<string, number>();
    for (const r of records) byPath2.set(String(r.path), (byPath2.get(String(r.path)) ?? 0) + 1);
    const share = (path: string): number => (byPath2.get(path) ?? 0) / records.length;
    if (gate && share('dominion') > 0.40) gateFailures.push(`dominion carries ${Math.round(share('dominion') * 100)}% of endings (gate: ≤40%)`);
    for (const path of ['conquest', 'legend', 'chronicle']) {
      if (gate && share(path) < 0.04) gateFailures.push(`${path} at ${Math.round(share(path) * 100)}% of endings (gate: ≥4%)`);
    }
    // Golden Age is a rare-prestige ending by decision (ROADMAP §2.1); it
    // must stay reachable, not common
    if (gate && (byPath2.get('goldenAge') ?? 0) === 0) gateFailures.push('goldenAge never occurred (gate: ≥1 per 300)');
    // QA-030: ending shares with game-block bootstrap intervals, and the
    // gated routes' attempts beside their wins: rarity as a visible choice
    console.log('  Ending shares (game-block bootstrap 95% CI):');
    for (const path of ['dominion', 'chronicle', 'legend', 'conquest', 'goldenAge']) {
      const ci = bootstrapCi(records, (sample) => sample.filter((r) => r.path === path).length / Math.max(1, sample.length), rand);
      console.log(`    ${path.padEnd(10)} ${(100 * share(path)).toFixed(0).padStart(3)}%  CI ${(100 * ci.lo).toFixed(0)}-${(100 * ci.hi).toFixed(0)}%`);
    }
    const attemptsOf = (route: 'dominion' | 'goldenAge' | 'legend'): number => records.filter((r) => r.attempts?.[route]).length;
    console.log('  Route attempts vs wins (gated routes):');
    for (const route of ['dominion', 'goldenAge', 'legend'] as const) {
      const att = attemptsOf(route);
      const wins = byPath2.get(route) ?? 0;
      console.log(`    ${route.padEnd(10)} attempted in ${att}/${records.length} games, won ${wins} (${att > 0 ? Math.round((wins / att) * 100) : 0}% of attempts)`);
    }
    // v15 co-attacks: converging pressure must actually occur in play
    const converged = records.reduce((s, r) => s + (r.convergedAttacks ?? 0), 0);
    console.log(`  Converging attacks (two lords, one defender, one round): ${converged} across ${records.length} games (${(converged / Math.max(1, records.length)).toFixed(1)}/game)`);
    const sigUses2 = new Map<string, number>();
    const sigSeats = new Map<string, number>();
    for (const r of records) {
      for (const lord of r.seatLords) sigSeats.set(lord, (sigSeats.get(lord) ?? 0) + 1);
      for (const [lord, n] of Object.entries(r.signatureUses ?? {})) sigUses2.set(lord, (sigUses2.get(lord) ?? 0) + n);
    }
    // The signature floor, judged like the fairness gate: bootstrap CI,
    // conclusive-only. A straddle is a lord to watch, never a red night.
    console.log(`  Signature floor (uses per seat, game-block bootstrap 95% CI vs ≥${SIGNATURE_FLOOR.toFixed(1)}):`);
    for (const [lord, seats] of [...sigSeats.entries()].sort()) {
      const rate = (sigUses2.get(lord) ?? 0) / seats;
      const ci = bootstrapCi(records, (sample) => {
        let uses = 0; let n = 0;
        for (const r of sample) {
          for (const sl of r.seatLords) if (sl === lord) n++;
          uses += r.signatureUses?.[lord] ?? 0;
        }
        return n > 0 ? uses / n : rate;
      }, rand);
      const below = ci.hi < SIGNATURE_FLOOR;
      const verdict = below ? '✗ BELOW FLOOR' : ci.lo < SIGNATURE_FLOOR ? '~ straddles' : '✓ alive';
      signatureRates[lord] = { rate, ...ci, verdict };
      console.log(`    ${(LORD_BY_ID[lord]?.name ?? lord).padEnd(24)} ${rate.toFixed(2)}/seat  CI ${ci.lo.toFixed(2)}-${ci.hi.toFixed(2)}  ${verdict}`);
      if (gate && below) gateFailures.push(`${lord} fires their signature ${rate.toFixed(2)}×/seat, CI ${ci.lo.toFixed(2)}-${ci.hi.toFixed(2)} wholly below the floor (gate: ≥${SIGNATURE_FLOOR.toFixed(1)} uses/seat)`);
    }
    if (gateFailures.length > 0) {
      console.log('  ✗ GATES FAILED:');
      for (const g of gateFailures) console.log(`    ${g}`);
    } else {
      console.log(`  ✓ Gates ${gate ? 'pass' : 'would pass (advisory)'}: fairness, ending bands, signature floor.`);
    }
  }

  if (failures.length > 0) {
    console.log(`\n✗ ${failures.length} FAILURES:`);
    for (const f of failures) console.log(`  ${f}`);
  } else {
    console.log('\n✓ No crashes. Every game terminated with a winner. Invariants held every round.');
  }
  writeFileSync('sim-report.json', JSON.stringify({
    when: new Date().toISOString(),
    rulesVersion: RULES_VERSION,
    mirror: MIRROR,
    config: { games: GAMES, seedPrefix: SEED_PREFIX, playersOnly: PLAYERS_ONLY },
    // QA-030: the harness judges, it never tunes; no engine constant is
    // ever written from here, and any tuning is a human decision refereed
    // by a fresh sweep.
    policy: 'no-auto-tune',
    stats: { ropePp: ROPE_PP, bootstrapRounds: BOOTSTRAP_ROUNDS, ropeVerdicts, byTableSize, signatureFloor: SIGNATURE_FLOOR, signatureRates },
    completed: records.length,
    attempted,
    games: records,
    failures,
    gateFailures,
  }, null, 2));
  console.log('Report written to sim-report.json');
  if (failures.length > 0 || gateFailures.length > 0) process.exit(1);
}

main();
