// SPDX-License-Identifier: AGPL-3.0-only
/** Mit csináljak most? Egy mondat, mindig a mostani helyzetből, és az a hely, ahová a térkép odavisz. Szabályt nem dönt el. */
import type { GameState } from '../../../motor/engine/types';
import { SZOMSZED, TARTOMANYOK } from '../../../motor/k1241/adat';
import { elelemIg, helyJoslat, kiralyKorok, taborIdo } from '../../../motor/k1241/latvany';
import { db, eloSereg, fazis, jeg, jobbPart, k, kiralyiHad, latott, ut } from '../../../motor/k1241/szabaly';
import { sz } from './szoveg';
import { hagoNev, oszlopNev, tamadas, tnev, unev } from './nezet';

export interface Most { szoveg: string; hol: number | null }
/** Ha nincs nádor, az a mondat végén áll: a veszélyt nem takarhatja el. */
export function most(s: GameState): Most { const r = teendo(s); return k(s).nador === null ? { ...r, szoveg: `${r.szoveg} ${sz('c_nador')}` } : r; }
function teendo(s: GameState): Most {
  const q = k(s), h = q.kiraly.hol, n = db(kiralyiHad(s)), m = (szoveg: string, hol: number | null = null): Most => ({ szoveg, hol });
  if (s.turn < 1) return m(sz('c_elo', tamadas(s) as { a: number; b: number })); if (q.hamisLevel) return m(sz('c_level')); if (fazis(s) === 'epit') return m(sz('c_epit'));
  if (q.dunaRes) return m(sz('c_duna', { p: tnev(q.dunaHol) }), q.dunaHol); if (q.tiszaRes) return m(sz('c_tiszaR', { p: tnev(q.tiszaHol) }), q.tiszaHol);
  const t = taborIdo(s), megy = t.urak.filter((x) => x.kor <= 1); if (megy.length) return m(sz(megy.length > 1 ? 'mo_hazaTobb' : 'mo_haza', { ki: megy.map((x) => unev(x.ki)).join(', ') }), h); if (t.penz !== null && t.penz <= 1 && n > 4) return m(sz('mo_zsold', { n: t.zsold }), h);
  // akit a legközelebb tud: a hágón kívül lévő, vagy az országban járó oszlop
  const l = q.horda.oszlopok.flatMap((o) => { const a = eloSereg(s, o.fo); if (!a || o.elment || !latott(s, a)) return []; const bent = TARTOMANYOK[a.province]!.bel, cel = bent ? a.province : o.kapu, kor = kiralyKorok(s, cel) ?? ut(s, h, cel)?.length ?? null; return [{ o, p: a.province, bent, cel, kor: kor ?? 99, tavol: bent ? 0 : Math.max(0, o.belep - s.turn) }]; }).sort((a, b) => a.tavol - b.tavol || a.kor - b.kor);
  const jo = helyJoslat(s); if (jo && n >= 3) { const kulcs = jo.hago ? `mo_hago_${jo.mi}` as const : `mo_all_${jo.mi}` as const; return m(`${sz(kulcs, { n: jo.n, o: oszlopNev(jo.o, jo.tobben), p: tnev(h) })}${elelemIg(s) === 0 ? ` ${sz('mo_ehes')}` : ''}`, h); }
  if (elelemIg(s) === 0) return m(`${tnev(h)}: ${sz('mo_ehes')}`, h);
  if (n < 3 && l.some((x) => x.bent)) return m(sz(jobbPart(h) ? 'mo_rejt' : 'mo_fuss', { p: tnev(h) }), h);
  const x = l[0]; if (x) { const a = { o: unev(x.o.id), p: tnev(x.p), h: x.bent ? tnev(x.cel) : hagoNev(x.cel), n: x.kor }; if (!x.bent) return m(sz(x.kor === 0 ? 'mo_joItt' : TARTOMANYOK[x.p]!.nev === 'Kun puszta' ? 'mo_jonTabor' : 'mo_jon', a), x.cel); if (SZOMSZED[h]!.includes(x.p) || x.p === h) return m(sz('mo_mellett', a), x.p); return m(sz(jeg(s) ? 'mo_jeg' : 'mo_bent', a), x.p); }
  return m(sz(s.turn <= 2 ? 'c_keszul' : s.turn >= 13 ? 'c_vege' : 'mo_csend'));
}
export const celSzoveg = (s: GameState): string => most(s).szoveg;
