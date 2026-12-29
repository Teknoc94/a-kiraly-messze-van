// SPDX-License-Identifier: AGPL-3.0-only
/** A levelproba.mjs állapotai: igaz és hamis levél, titok két lépésben, haditanács. */
import { applyAction } from '../motor/engine/actions';
import { T } from '../motor/k1241/adat';
import { ujJatek } from '../motor/k1241/kezdet';
import type { JelenetId } from '../motor/k1241/tipus';
const ki: Record<string, unknown> = {};
for (let i = 0; i < 300 && !(ki.igaz && ki.hamis); i++) { const s = ujJatek(`la${i}`); for (let n = 0; n < 60 && s.phase !== 'ended'; n++) { applyAction(s, s.k1241!.jelenetek.length ? { t: 'valaszt', n: 1 } : { t: 'korVege' }); const l = s.k1241!.levelek?.at(-1); if (l && l.kor === s.turn && !s.k1241!.jelenetek.length && !s.k1241!.vege && s.k1241!.jelek.some((j) => j.f === 'jelentes')) { const f = l.hamis ? 'hamis' : 'igaz'; if (!ki[f]) ki[f] = structuredClone(s); } } }
for (const id of ['titok1', 'titok2', 'haditanacs'] as JelenetId[]) { const s = ujJatek('titok', 'kozepes', 1238); s.turn = id === 'titok1' ? -1 : id === 'titok2' ? 1 : 5; s.k1241!.titok = { mi: 1, ki: 2, nyom: id === 'titok2' ? 2 : 0 }; s.k1241!.jelenetek = [{ id, p: T.Pest! }]; s.players[0]!.gold = 60; ki[id] = s; }
console.log(JSON.stringify(ki));
