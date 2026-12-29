// Eredet: Realms in Embers 0.7.3 (michael-chipmates), https://github.com/michael-chipmates/realms-in-embers, cc8c0b5
// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Signature abilities (rules v11): each lord's one active order. The perk is
 * who a lord IS; the signature is what they DO: a cooldown decision, always
 * announced to the whole table in the chronicle, never silent.
 *
 * Magnitudes live in SIGNATURE_TUNING so the Codex and the lords' own desc
 * lines render the same truth (a test pins the descs to this table).
 */
import { makeUnits, newArmy, armiesIn, clamp, lordName, lordOf, provincesOf, seenBy } from './helpers';
import { scribe } from './narrator';
import { teach } from './teachings';
import type { Rng } from './rng';
import type { Action, Effect, GameState, PlayerId } from './types';

export const SIGNATURE_TUNING = {
  // v17: tithe 3→4 and the Vigil returns oftener (cooldown 8→6); the
  // parishes pay their keeper a little better
  seraphine: { order: 10, goldPerProvince: 4, cooldown: 6 },
  // v15: cooldown 12→16; a free knight company was the same standing-army
  // subsidy as Morrikan's doors (Aldric ran a conclusive 40% at 600 games).
  // v17: 16→20; still conclusively high (33% pooled across seven nightlies)
  // with the rest of the kit untouched, so the same dial turns once more.
  // v18: 20→24, the residual after the 3p coalition fix: with the pile-in
  // structure repaired he still held 39-40% of three-lord tables on the
  // free company's tempo alone (fair 33; probe: coalitions formed and lost).
  aldric: { knightCompanies: 1, cooldown: 24 },
  // v17: sally 12→18; the wall's counter-punch is the whole point of the
  // kit, and at 12 his defensive wins never became provinces (21% pooled)
  halvard: { defense: 0.25, sallyPct: 18, cooldown: 8 },
  // v17: the oath swears harder (15→18); her prey learned to defend
  lyra: { atkPct: 18, seasons: 3, cooldown: 12 },
  // v17: the roads open oftener (8→6); the long game needed the tempo
  ulvra: { extraMarch: 1, cooldown: 6 },
  // v17: the lights defend harder (15→18)
  maera: { defense: 0.18, atkPct: 15, seasons: 2, cooldown: 8 },
  // v17: 1.12→1.18; the quiet wood hits harder (Cormac ran 20% pooled)
  cormac: { atkMult: 1.18, cooldown: 8 },
  branwen: { incomeCutPct: 20, seasons: 2, cooldown: 10 },
  // v17: 6→5→4%; the debt economy compounds (Corvas ran 28-31% pooled
  // through the first shave)
  corvas: { treasuryPct: 4, minGold: 2, cooldown: 10 },
  nyssa: { order: 15, cooldown: 6 },
  // v15: the doors open dearer and rarer; a permanent, wage-free elite
  // company every 12 seasons made Morrikan a conclusive 41% in the mirror
  // (expected 25%). The living now bolt more than shutters (−8 order), and
  // the dead take longer to gather (cooldown 16). v17: order cost 8→10 and
  // cooldown 16→20; a warrier table (the loyalty gate fix) fed the doors
  // straight back to 33% pooled, so the subscription slows again, and the
  // living bolt harder still (10→12): his surplus lives at the big tables
  // where the maps carry more barrows.
  morrikan: { companiesPerBarrow: 1, seatFallbackCompanies: 1, orderCost: 12, cooldown: 20 },
  vaelia: { plunderMult: 3, seasons: 3, cooldown: 10 },
} as const;

type Result = { ok: true; effects: Effect[] } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });

/** Is this player's one-season signature (Cormac, Ulvra) live right now? */
export function signatureSeasonActive(state: GameState, pid: PlayerId): boolean {
  return state.players[pid].signatureTurn === state.turn;
}

export function applySignature(state: GameState, rng: Rng, pid: PlayerId, action: Action & { t: 'signature' }): Result {
  const player = state.players[pid];
  const lord = lordOf(player);
  const sig = lord.signature;
  if ((player.signatureCooldownLeft ?? 0) > 0) {
    return fail(`${sig.name} gathers strength for ${player.signatureCooldownLeft} more ${player.signatureCooldownLeft === 1 ? 'season' : 'seasons'}.`);
  }

  // ---- resolve and validate the target
  let targetPlayer: PlayerId | null = null;
  let province: number | null = null;
  if (sig.target === 'rival') {
    if (action.targetPlayer === undefined) return fail(`${sig.name} needs a rival named.`);
    const t = state.players[action.targetPlayer];
    if (!t || !t.alive || t.id === pid) return fail('Name a living rival.');
    targetPlayer = t.id;
  }
  if (sig.target === 'enemyProvince') {
    if (action.province === undefined) return fail(`${sig.name} needs a province chosen.`);
    const p = state.provinces[action.province];
    if (!p || p.owner < 0 || p.owner === pid) return fail('Choose a province a rival rules.');
    const borders = p.neighbors.some((n) => state.provinces[n].owner === pid);
    if (!borders) return fail('Whispers need ears nearby. The province must border your realm.');
    province = p.id;
    targetPlayer = p.owner;
  }

  const effects: Effect[] = [];
  const mine = provincesOf(state, pid);
  const T = SIGNATURE_TUNING;

  switch (lord.id) {
    case 'seraphine': {
      for (const p of mine) {
        p.order = clamp(p.order + T.seraphine.order, 0, 100);
        p.capturedTurn = 0; // conquered folk are grieving folk; the Vigil sits with them
      }
      const tithe = mine.length * T.seraphine.goldPerProvince;
      player.gold += tithe;
      scribe(state, { kind: 'realm', about: pid, text: `${lordName(state, pid)} called the Great Vigil: one night, every hearth in her realm tended, every district heard, the newly taken most of all, who forgot for an evening that they were taken. Order rose across her banner (+${T.seraphine.order}), and the parishes tithed ${tithe} gold to the war chest unasked.` });
      break;
    }
    case 'aldric': {
      const seat = state.provinces[player.seatProvince];
      if (seat.owner !== pid) return fail('The Royal Muster is called from your own seat. Retake it first.');
      const existing = armiesIn(state, seat.id).find((a) => a.owner === pid && a.units.length <= 10);
      if (existing) existing.units.push(...makeUnits('knights', T.aldric.knightCompanies));
      else newArmy(state, pid, seat.id, makeUnits('knights', T.aldric.knightCompanies));
      province = seat.id;
      scribe(state, { kind: 'war', about: pid, text: `${lordName(state, pid)} called the Royal Muster, and the old families answered: Banner Knights ride under the crown at ${seat.name}, unpaid and proud of it.` });
      break;
    }
    case 'halvard': {
      for (const p of mine) {
        p.mods.push({ label: 'Stand Fast', defense: T.halvard.defense, turnsLeft: 1, by: pid, fam: 'ward' });
      }
      scribe(state, { kind: 'war', about: pid, text: `${lordName(state, pid)} walked his walls once, and said nothing. Every province under his banner stands +${Math.round(T.halvard.defense * 100)}% until his next season. The realm understood.` });
      break;
    }
    case 'lyra': {
      player.crusade = { target: targetPlayer!, turnsLeft: T.lyra.seasons };
      scribe(state, { kind: 'war', about: pid, text: `${lordName(state, pid)} swore the Dawn Oath against ${lordName(state, targetPlayer!)}, at sunrise, loudly, off-key. For ${T.lyra.seasons} seasons her attacks on that banner strike +${T.lyra.atkPct}% harder. The whole realm heard the verse.` });
      break;
    }
    case 'ulvra': {
      player.signatureTurn = state.turn;
      scribe(state, { kind: 'realm', about: pid, text: `${lordName(state, pid)} opened the Deep Roads. This season her armies march a province further than any map admits is possible.` });
      break;
    }
    case 'maera': {
      for (const p of mine) {
        p.mods.push({ label: 'Fen Lights', defense: T.maera.defense, turnsLeft: T.maera.seasons, by: pid, fam: 'scry' });
      }
      // the lights also LOOK outward: reveal everything bordering the realm
      const seen = player.seen;
      for (const p of mine) {
        for (const n of p.neighbors) if (!seen.includes(n)) seen.push(n);
      }
      scribe(state, { kind: 'magic', about: pid, text: `Fen Lights walked the borders of ${lordName(state, pid)}'s realm: kindly to her own, deeply misleading to visitors (+${Math.round(T.maera.defense * 100)}% defense, ${T.maera.seasons} seasons), and the marches around her land stand revealed.` });
      break;
    }
    case 'cormac': {
      player.signatureTurn = state.turn;
      scribe(state, { kind: 'war', about: pid, text: `The deepwood went quiet around ${lordName(state, pid)}'s columns. This season his attacks strike +${Math.round((T.cormac.atkMult - 1) * 100)}% harder wherever the battle touches forest. Woodcutters took a sudden holiday.` });
      break;
    }
    case 'branwen': {
      const t = state.players[targetPlayer!];
      t.embargo = { by: pid, turnsLeft: T.branwen.seasons };
      scribe(state, { kind: 'realm', about: pid, text: `${lordName(state, pid)} closed the salt roads against ${lordName(state, targetPlayer!)}: one letter to the guilds, and for ${T.branwen.seasons} seasons that realm's provinces yield ${T.branwen.incomeCutPct}% less gold. The guilds sent their regards, and an invoice.` });
      break;
    }
    case 'corvas': {
      // Design rule (D-018): no signature scales linearly with opponent count
      // uncapped. The rate softens by 1/sqrt(rivals−1), so a six-lord table
      // pays like a three-lord one: the flavor keeps, the arithmetic bows.
      const rivals = state.players.filter((o) => o.alive && o.id !== pid);
      const pctEff = T.corvas.treasuryPct / Math.sqrt(Math.max(1, rivals.length - 1));
      let collected = 0;
      for (const o of rivals) {
        const owed = Math.max(T.corvas.minGold, Math.floor(o.gold * (pctEff / 100)));
        const paid = Math.min(o.gold, owed);
        o.gold -= paid;
        collected += paid;
      }
      player.gold += collected;
      scribe(state, { kind: 'realm', about: pid, text: `${lordName(state, pid)} called in the debts, and the realm discovered its signatures: ${Math.round(collected)} gold crossed the table to Hollowmere, accompanied by language unfit for this chronicle.` });
      break;
    }
    case 'nyssa': {
      const p = state.provinces[province!];
      p.order = clamp(p.order - T.nyssa.order, 0, 100);
      scribe(state, { kind: 'diplomacy', about: pid, text: `A whisper campaign ran through ${p.name}: three dinners, one funeral, and a rumor with excellent posture. Order fell by ${T.nyssa.order}, and ${lordName(state, p.owner)} cannot prove a thing.` });
      break;
    }
    case 'morrikan': {
      const barrows = mine.filter((p) => p.site === 'barrow');
      if (barrows.length === 0) {
        // No barrow in the realm: the doors still open, just fewer of them.
        // (Many seeds never hand him one; the signature must not sit dead.)
        const seat = state.provinces[player.seatProvince];
        if (seat.owner !== pid) return fail('The doors need a barrow, or at least your own seat. Retake it first.');
        const existing = armiesIn(state, seat.id).find((a) => a.owner === pid && a.units.length <= 10);
        if (existing) existing.units.push(...makeUnits('revenants', T.morrikan.seatFallbackCompanies));
        else newArmy(state, pid, seat.id, makeUnits('revenants', T.morrikan.seatFallbackCompanies));
        seat.order = clamp(seat.order - T.morrikan.orderCost, 0, 100);
        province = seat.id;
        scribe(state, { kind: 'magic', about: pid, text: `${lordName(state, pid)} opened what doors there were. Beneath ${seat.name} the old dead answered thinly: one company, patient as ever. The living bolted their shutters (−${T.morrikan.orderCost} order there).` });
        break;
      }
      for (const p of barrows) {
        const existing = armiesIn(state, p.id).find((a) => a.owner === pid && a.units.length <= 10);
        if (existing) existing.units.push(...makeUnits('revenants', T.morrikan.companiesPerBarrow));
        else newArmy(state, pid, p.id, makeUnits('revenants', T.morrikan.companiesPerBarrow));
        p.order = clamp(p.order - T.morrikan.orderCost, 0, 100);
      }
      province = barrows[0].id;
      scribe(state, { kind: 'magic', about: pid, text: `${lordName(state, pid)} opened the doors, all of them at once. At ${barrows.length === 1 ? 'his barrow' : `${barrows.length} barrows`} the old dead formed ranks: his constituents, voting in columns. The living bolted their shutters (−${T.morrikan.orderCost} order there).` });
      break;
    }
    case 'vaelia': {
      player.mark = { target: targetPlayer!, turnsLeft: T.vaelia.seasons };
      scribe(state, { kind: 'war', about: pid, text: `The crows learned a new sigil: ${lordName(state, targetPlayer!)}'s. For ${T.vaelia.seasons} seasons, every battle ${lordName(state, pid)} wins against that banner is plundered threefold. The crows are quick studies.` });
      break;
    }
    default:
      return fail('This lord keeps no signature, which would itself be remarkable.');
  }

  player.signatureCooldownLeft = sig.cooldown;
  teach(state, pid, 'firstSignature');
  effects.push({ e: 'signature', by: pid, province, targetPlayer });
  void rng; // reserved: no signature rolls dice today, and none should quietly start
  void seenBy;
  return { ok: true, effects };
}

/** Own-turn-begin upkeep: cooldown and timed signature states tick down. */
export function tickSignatures(state: GameState, pid: PlayerId): void {
  const player = state.players[pid];
  if ((player.signatureCooldownLeft ?? 0) > 0) player.signatureCooldownLeft -= 1;
  if (player.crusade && --player.crusade.turnsLeft <= 0) player.crusade = null;
  if (player.mark && --player.mark.turnsLeft <= 0) player.mark = null;
  if (player.embargo && --player.embargo.turnsLeft <= 0) player.embargo = null;
}
