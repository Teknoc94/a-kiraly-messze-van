// SPDX-License-Identifier: AGPL-3.0-only
/** Ami egy csata után történik: üldözés, sorsok, pecsét, menekülés. */
import { clamp, removeArmy } from '../engine/helpers';
import { Rng } from '../engine/rng';
import type { Army, BattleReport, GameState, PlayerId } from '../engine/types';
import { EMBEREK, KIRALY, SZOMSZED, TARTOMANYOK, TATAR, hatar } from './adat';
import { csata, db, eloSereg, esely, feltetel, hir, itt, jarhat, jobbPart, k, kiralyiHad, tatarok, terjed, tett } from './szabaly';
import { menedekhely } from './kulhon';
import type { Csata, OszlopId } from './tipus';

export const urRng = (s: GameState): Rng => new Rng(s.rng);
export function meghal(s: GameState, ki: PlayerId, hol: number): void {
  const q = k(s), u = q.urak[ki]; if (!u || !u.el) return; u.el = false; s.players[ki]!.alive = false;
  hir(s, { f: 'elesett', ki, p: hol, fontos: true }); terjed(s, ki, -10, 'halal');
  if (q.nador === ki) { q.nador = null; hir(s, { f: 'nincsNador', fontos: true }); }
  hadaOszlik(s, ki);
}
/** Az elesett úr hada: aki a királynál áll, ott marad az ő zászlaja alatt, a többi szétszéled. */
export function hadaOszlik(s: GameState, ki: PlayerId): void {
  const q = k(s), kir = eloSereg(s, q.kiraly.sereg); for (const a of Object.values(s.armies)) { if (a.owner !== ki) continue; if (kir && a.province === kir.province && q.urak[ki]?.sereg === a.id) kir.units.push(...a.units); removeArmy(s, a.id); }
  const u = q.urak[ki]; if (u) { u.sereg = null; u.cel = null; }
}
/** Hányan vesznek oda az üldözésben. */
export function uldozes(s: GameState, had: Army[], arany: number): number {
  const rng = urRng(s); let n = 0; for (const a of had) { const m = a.units.filter(() => !rng.chance(arany)); n += a.units.length - m.length; a.units = m; if (!m.length) removeArmy(s, a.id); } return n;
}
/** Hova lehet hátrálni: tatár nélküli szomszéd, lehetőleg a Duna felé. */
export function kiut(s: GameState, hol: number, hegyre = false): number | null {
  const l = SZOMSZED[hol]!.filter((n) => TARTOMANYOK[n]!.bel && jarhat(hol, n) && !tatarok(s, n).length); if (!l.length) return null;
  const pont = (n: number): number => (hegyre && ['mountain', 'hills', 'forest'].includes(TARTOMANYOK[n]!.terep) ? 20 : 0) + (jobbPart(n) ? 10 : SZOMSZED[n]!.some(jobbPart) ? 6 : 0) - SZOMSZED[n]!.filter((m) => tatarok(s, m).length).length * 3;
  return l.reduce((a, b) => (pont(b) > pont(a) ? b : a));
}
export interface FutasOpcio { kockazat: number; veszt: number; hova: number | null }
/** A három menekülőút, nyílt számokkal. `n` = 1, ha bekerítették. */
export function futasOpciok(s: GameState, hol: number, bekeritve: boolean): FutasOpcio[] {
  const a = kiut(s, hol), b = kiut(s, hol, true), r = (x: number, h: number | null): number => clamp(x + (h === null ? .3 : 0), 0, .9);
  return [{ kockazat: r(bekeritve ? .16 : .07, a), veszt: bekeritve ? .7 : .45, hova: a }, { kockazat: r(.11, b), veszt: .5, hova: b }, { kockazat: r(bekeritve ? .26 : .18, a), veszt: .25, hova: a }];
}
export interface CsataInfo { hol: number; tatarTamadt: boolean; oszlop: OszlopId; fosereg: boolean; bekerites: boolean; honnan: number }
const letszam = (o: BattleReport['attacker']): number => o.units.reduce((n, u) => n + u.count, 0);
/** Legalább hatodával kevesebben voltak-e a mieink? */
const kevesen = (i: CsataInfo, j: BattleReport): boolean => { const a = letszam(j.attacker), d = letszam(j.defender); return (i.tatarTamadt ? d : a) * 1.18 < (i.tatarTamadt ? a : d); };
/** Mindkét irányú csata utóélete. Igazat ad vissza, ha a tatár nyert. */
export function csataUtan(s: GameState, j: BattleReport, tatar: Army[], mieink: Army[], i: CsataInfo): boolean {
  const q = k(s), rng = urRng(s), nyert = (j.winner === 'attacker') === i.tatarTamadt, veszt = (i.tatarTamadt ? j.defender : j.attacker).units.reduce((n, u) => n + u.lost, 0), tVeszt = (i.tatarTamadt ? j.attacker : j.defender).units.reduce((n, u) => n + u.lost, 0);
  // akik csak farkasszemet néztek, azok nem csatáztak: se dicsőség, se gyász
  const volt = veszt + tVeszt > 0; hir(s, volt ? { f: nyert ? 'csataVeszt' : 'csataNyer', p: i.hol, n: veszt, m: tVeszt, mi: letszam(i.tatarTamadt ? j.defender : j.attacker), ti: letszam(i.tatarTamadt ? j.attacker : j.defender), oszlop: i.oszlop, honnan: i.honnan, fontos: true, ...(nyert ? { ok: i.bekerites ? 'bekeritve' : kevesen(i, j) ? 'kevesen' : ['meadow', 'moor'].includes(TARTOMANYOK[i.hol]!.terep) ? 'sikon' : 'balsors' } : {}) } : { f: 'nemCsaptak', p: i.hol, oszlop: i.oszlop, honnan: i.honnan });
  if (tVeszt) q.nyomas.veszteseg = (q.nyomas.veszteseg ?? 0) + tVeszt;
  const o = q.horda.oszlopok.find((x) => x.id === i.oszlop)!, kiralyOtt = mieink.some((a) => a.id === q.kiraly.sereg) || q.kiraly.hol === i.hol;
  for (const a of [...tatar, ...mieink]) if (!a.units.length) removeArmy(s, a.id);
  if (nyert) {
    // az elesett urak: aki sok embert veszít, az maga is veszélyben van
    for (const a of mieink) { const u = q.urak[a.owner]; if (!u || !volt) continue; const resz = 1 - a.units.length / Math.max(1, a.units.length + veszt / mieink.length); if (rng.chance(.12 + resz * .45)) meghal(s, a.owner, i.hol); }
    if (kiralyOtt && i.fosereg) { q.jelenetek.unshift({ id: 'futas', p: i.hol, n: i.bekerites ? 1 : 0 }); if (q.pecset && rng.chance(.65)) { q.pecset = false; } }
    else for (const a of mieink) if (s.armies[a.id]) { uldozes(s, [a], .35); if (s.armies[a.id] && a.province === i.hol) { const h = kiut(s, i.hol); if (h === null) removeArmy(s, a.id); else { a.province = h; if (q.kiraly.sereg === a.id) q.kiraly.hol = h; } } }
    if (volt) for (const x of Object.keys(q.urak)) tett(s, +x, 'vereseg', -6);
  } else {
    o.megtorpan = i.fosereg ? 1 : 0; const el = tatar.filter((a) => s.armies[a.id]); if (i.fosereg) uldozes(s, el, .3);
    // a megvert oszlop odahátrál, ahonnan jött
    for (const a of el) if (s.armies[a.id] && a.province === i.hol && i.tatarTamadt) a.province = i.honnan;
    if (!i.tatarTamadt) for (const a of el) if (s.armies[a.id]) { const h = SZOMSZED[i.hol]!.filter((n) => jarhat(i.hol, n) && n !== i.honnan && !itt(s, n).some((x) => x.owner !== TATAR)); if (h.length) a.province = rng.pick(h); }
    if (volt) for (const x of Object.keys(q.urak)) { tett(s, +x, 'gyozelem', i.fosereg ? 14 : 5); q.urak[+x]!.hisz = 100; }
  }
  const f = s.armies[o.fo]; if (f) o.hol = f.province;
  if (!eloSereg(s, q.kiraly.sereg)) q.kiraly.sereg = null;
  return nyert;
}
/** A választott menekülőút. Igazat ad vissza, ha a király kijutott. */
export function fut(s: GameState, hol: number, bekeritve: boolean, n: number): boolean {
  const q = k(s), o = futasOpciok(s, hol, bekeritve)[n] ?? futasOpciok(s, hol, bekeritve)[0]!, rng = urRng(s), had = kiralyiHad(s, hol), elott = db(had);
  if (rng.chance(o.kockazat)) { elfog(s, hol); return false; }
  uldozes(s, had, o.veszt); const maradt = had.filter((a) => s.armies[a.id]), hova = o.hova ?? hol;
  for (const a of maradt) a.province = hova; q.kiraly.hol = hova; if (!eloSereg(s, q.kiraly.sereg)) q.kiraly.sereg = null;
  hir(s, { f: 'kijutott', p: hova, honnan: hol, n: elott - db(maradt), m: db(maradt), fontos: true }); if (!q.pecset) hir(s, { f: 'pecsetOda', fontos: true });
  return true;
}
export function elfog(s: GameState, hol: number): void {
  const q = k(s), m = menedekhely(s, hol);
  // akivel menedékről egyeztél, az most befogad; hogy mit kér érte, azt odabent mondja meg
  if (m) { q.kul[m].menedek = false; q.jelenetek.push({ id: 'hainburg', orszag: m, p: hol }); hir(s, { f: 'menedekbe', p: hol, orszag: m, fontos: true }); return; }
  q.kiraly.szabad = false; hir(s, { f: 'elfogtak', p: hol, ki: KIRALY, fontos: true }); void EMBEREK; }

// ------------------------------------------------ a nagy csata: három döntés
/** A tatár vagy te támadsz: a seregek szemben állnak, a többi a döntéseiden múlik. */
export function csataNyit(s: GameState, c: Omit<Csata, 'mult' | 'hatral' | 'terv'>): void {
  const q = k(s), rng = urRng(s); q.csata = { ...c, mult: 1, hatral: rng.chance(c.csali ? 1 : c.fosereg ? .62 : .3) ? 'szinlelt' : 'valodi', terv: [] }; q.jelenetek.unshift({ id: 'csata1', p: c.hol });
  hir(s, { f: c.tatarTamadt ? 'szembenAll' : 'felall', p: c.hol, honnan: c.honnan, oszlop: c.oszlop, fontos: true });
}
/** Kik állnak most szemben? Ha az egyik fél közben eltűnt, nincs csata. */
export function csataFelek(s: GameState): { mieink: Army[]; tatar: Army[] } { const q = k(s), c = q.csata!; return { mieink: q.kiraly.hol === (c.tatarTamadt ? c.hol : c.honnan) ? kiralyiHad(s) : [], tatar: c.tatarok.flatMap((i) => (s.armies[i]?.units.length ? [s.armies[i]!] : [])) }; }
const csataFeltetel = (s: GameState) => { const c = k(s).csata!, f = feltetel(s, c.tatarTamadt, c.honnan, c.hol, { kiralyi: true, batu: c.oszlop === 'batu' && c.fosereg, bekerites: c.bek, csali: c.csali }); (c.tatarTamadt ? f.ved : f.tam).push({ label: 'k.terv', mult: c.mult }); return f; };
/** A te esélyed most, a döntéseiddel együtt. Ami rejtett (színlelt-e a futás), azt nem árulja el. */
export function csataEsely(s: GameState): number { const q = k(s), c = q.csata; if (!c) return 0; const { mieink, tatar } = csataFelek(s); if (!mieink.length || !tatar.length) return 0; const e = c.tatarTamadt ? esely(s, tatar, mieink, c.hol, csataFeltetel(s), 100).esely : esely(s, mieink, tatar, c.hol, csataFeltetel(s), 100).esely; return Math.min(.95, Math.max(.03, c.tatarTamadt ? 1 - e : e)); }
/** Egy döntés a csatában. Az első kettő után dől el. */
export function csataDont(s: GameState, n: number): void {
  const q = k(s), c = q.csata!, elso = c.terv.length === 0, folyo = ['duna', 'tisza'].includes(hatar(c.honnan, c.hol) ?? ''); c.terv.push(n);
  if (elso) {
    if (n === 0) c.mult *= c.tatarTamadt ? 1.08 : .98; else if (n === 1) c.mult *= c.csali || (folyo && !c.tatarTamadt) ? .84 : ['meadow', 'moor', 'hills'].includes(TARTOMANYOK[c.hol]!.terep) ? 1.12 : .94; else { c.bek = false; c.mult *= c.tatarTamadt ? 1.02 : .95; }
    q.jelenetek.unshift({ id: 'csata2', p: c.hol }); return;
  }
  if (n === 0) c.mult *= c.hatral === 'szinlelt' ? .78 : 1.22; else if (n === 1) c.mult *= 1.03; else c.mult *= c.hatral === 'szinlelt' ? 1.12 : 1.05;
  csataDol(s, n === 2);
}
function csataDol(s: GameState, tartalek: boolean): void {
  const q = k(s), c = q.csata!, { mieink, tatar } = csataFelek(s); if (!mieink.length || !tatar.length) { q.csata = null; return; }
  const j = c.tatarTamadt ? csata(s, tatar, mieink, c.hol, csataFeltetel(s)) : csata(s, mieink, tatar, c.hol, csataFeltetel(s)); if (c.bek) hir(s, { f: 'bekerites', p: c.hol, fontos: true }); if (c.csali) hir(s, { f: 'csali', p: c.hol, fontos: true });
  if (c.tatarTamadt) for (const a of tatar) if (s.armies[a.id] && a.units.length && a.province !== c.hol && j.winner === 'attacker') a.province = c.hol;
  const vesztett = csataUtan(s, j, tatar, mieink, { hol: c.hol, tatarTamadt: c.tatarTamadt, oszlop: c.oszlop, fosereg: c.fosereg, bekerites: c.bek, honnan: c.honnan }); q.csata = null;
  if (vesztett) { if (tartalek) for (const a of kiralyiHad(s)) if (a.units.length > 2) { a.units.pop(); break; } if (c.hol !== q.kiraly.hol) q.jelenetek = q.jelenetek.filter((x) => x.id !== 'futas'); if (!c.tatarTamadt) for (const a of mieink) if (s.armies[a.id]) uldozes(s, [a], .18); if (!eloSereg(s, q.kiraly.sereg)) q.kiraly.sereg = null; return; }
  if (!c.tatarTamadt) { for (const a of mieink) if (s.armies[a.id]) { a.province = c.hol; a.moved = true; } q.kiraly.hol = c.hol; }
  q.jelenetek.unshift({ id: 'csata3', p: c.hol, n: tatar[0]?.id ?? -1 });
}
/** Győzelem után: üldözöd őket, megállsz, vagy a foglyokat szabadítod ki. */
export function csataUtanDont(s: GameState, n: number, sereg: number, hol: number): void {
  const q = k(s), rng = urRng(s), a = s.armies[sereg]; if (n === 0) { if (a?.units.length) { const e = a.units.length; uldozes(s, [a], .3); const m = e - (s.armies[sereg]?.units.length ?? 0); q.nyomas.veszteseg = (q.nyomas.veszteseg ?? 0) + m; } const s0 = eloSereg(s, q.kiraly.sereg); if (s0 && s0.units.length > 2 && rng.chance(.35)) { s0.units.pop(); hir(s, { f: 'uldozoVeszt', p: hol, fontos: true }); } }
  else if (n === 1) { for (const u of Object.keys(q.urak)) tett(s, +u, `kimelte-${s.turn}`, 4, 'kimelte'); }
  else { const t = q.t[hol]!, m = Math.min(12, t.elveszett); t.elveszett -= m; t.otthon += m; hir(s, { f: 'foglyokSzabad', p: hol, n: m }); }
}
