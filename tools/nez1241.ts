// SPDX-License-Identifier: AGPL-3.0-only
/** Egy tétlen játszma körönkénti naplója: `npx tsx tools/nez1241.ts mag`. */
import { applyAction } from '../motor/engine/actions';
import { TARTOMANYOK } from '../motor/k1241/adat';
import { ujJatek } from '../motor/k1241/kezdet';
const s = ujJatek(process.argv[2] ?? 'p0'), n = (p?: number): string => (p === undefined ? '' : TARTOMANYOK[p]!.nev);
while (s.phase !== 'ended') { if (s.k1241!.jelenetek.length) { console.log('  jelenet', s.k1241!.jelenetek[0]!.id); applyAction(s, { t: 'valaszt', n: 1 }); continue; } const k = s.turn; applyAction(s, { t: 'korVege' }); console.log(`${k}. kör`, s.k1241!.hirek.map((h) => `${h.f}${h.oszlop ? `/${h.oszlop}` : ''} ${h.honnan !== undefined ? `${n(h.honnan)}→` : ''}${n(h.p)}${h.ok ? ` (${h.ok})` : ''}`).join(' · '), '| jel:', s.k1241!.jelek.map((j) => `${j.f} ${n(j.hol)}`).join(', ')); }
console.log(JSON.stringify(s.k1241!.vege));
