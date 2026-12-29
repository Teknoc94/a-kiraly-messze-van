// SPDX-License-Identifier: AGPL-3.0-only
/** Kész állások a böngészős próbához: `npx tsx tools/allapotok.ts ki.json`. Minden állás valódi lépésekkel áll elő; csak a jelenet-állásoknál tesszük oda kézzel a jelenetet. */
import { writeFileSync } from 'node:fs';
import { applyAction } from '../motor/engine/actions';
import type { GameState } from '../motor/engine/types';
import { BEL, KI, T } from '../motor/k1241/adat';
import { VALASZOK } from '../motor/k1241/jelenetek';
import { ujJatek } from '../motor/k1241/kezdet';
import { tilt } from '../motor/k1241/lepes';
import type { JelenetId, Lepes } from '../motor/k1241/tipus';
const lep = (s: GameState, ...l: Lepes[]): void => { for (const x of l) { while (s.k1241!.jelenetek.length) applyAction(s, { t: 'valaszt', n: s.k1241!.jelenetek[0]!.id === 'tanacs' ? 0 : 1 }); if (!tilt(s, x)) applyAction(s, x); } };
const jatsz = (mag: string, meddig: (s: GameState) => boolean, terv: (s: GameState) => Lepes[]): GameState | null => { const s = ujJatek(mag); for (let i = 0; i < 200 && !s.k1241!.vege; i++) { if (meddig(s)) return s; const j = s.k1241!.jelenetek[0]; if (j) { applyAction(s, { t: 'valaszt', n: j.id === 'kan' ? 2 : 1 }); if (meddig(s)) return s; continue; } lep(s, ...terv(s)); if (meddig(s)) return s; if (!s.k1241!.jelenetek.length) lep(s, { t: 'korVege' }); } return meddig(s) ? s : null; };
const keres = (meddig: (s: GameState) => boolean, terv: (s: GameState) => Lepes[]): GameState => { for (let i = 0; i < 300; i++) { const s = jatsz(`a${i}`, meddig, terv); if (s) return s; } throw new Error('nincs ilyen állás'); };
const alap = (s: GameState): Lepes[] => (s.turn === 1 ? [{ t: 'epit', tart: T.Pest!, mi: 'foldvar' }, { t: 'megnyer', ur: KI.nyugat! }] : s.turn === 2 ? [{ t: 'hivas', hova: T.Esztergom! }, { t: 'tisza' }] : [{ t: 'tisza' }, { t: 'duna' }, ...BEL.map((p): Lepes => ({ t: 'epit', tart: p, mi: s.turn > 14 ? 'kovar' : 'sanc' }))]);
const szabad = (s: GameState): boolean => !s.k1241!.jelenetek.length, ki: Record<string, GameState> = {
  kezdes: keres((s) => s.turn === 1 && szabad(s), alap), epites: keres((s) => s.turn === 2 && szabad(s) && !!s.k1241!.t[T.Pest!]!.epul, (s) => (s.turn === 1 ? [{ t: 'epit', tart: T.Pest!, mi: 'kovar' }] : [])),
  tisza: keres((s) => s.k1241!.tiszaRes && szabad(s), alap), duna: keres((s) => s.turn >= 7 && s.k1241!.dunaRes && szabad(s), alap),
  tel: keres((s) => s.turn === 12 && szabad(s), alap), csata: keres((s) => s.k1241!.jelenetek[0]?.id === 'csata1', (s) => (s.turn < 3 ? [{ t: 'hivas', hova: T.Pest! }, { t: 'mozog', hova: T.Pest! }] : [])),
  epit: keres((s) => s.turn === 18 && szabad(s), alap), vege: keres((s) => !!s.k1241!.vege && s.turn > 20, alap),
};
for (const id of Object.keys(VALASZOK) as JelenetId[]) { if (id.startsWith('csata') || id === 'futas') continue; const s = structuredClone(ki.tel!); s.k1241!.jelenetek = [{ id, p: T.Pest!, n: 1, ki: KI.nyugat!, orszag: 'ausztria', ad: { f: 'zalog', tart: T['Győr–Moson']! } }]; if (id === 'ellenajanlat') s.k1241!.kul.ausztria.kovet = { ker: ['sereg'], ad: [], kor: 99, fordulo: 2 }; ki[`j_${id}`] = s; }
writeFileSync(process.argv[2]!, JSON.stringify(ki)); console.log(Object.keys(ki).length, 'állás');
