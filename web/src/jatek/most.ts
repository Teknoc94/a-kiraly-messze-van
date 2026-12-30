// SPDX-License-Identifier: AGPL-3.0-only
/** Mit csináljak most? Egy mondat, egy megtehető dolog a mostani helyzetből, és az a hely és gomb, ahol megteheted. Szabályt nem dönt el. */
import type { GameState } from '../../../motor/engine/types';
import { BEL, EPITES, HAGO_KAPUK, KIRALY, OSZLOPOK, SZOMSZED, TARTOMANYOK, URAK } from '../../../motor/k1241/adat';
import { ORSZAGOK, ajanlatTilt, kulKedv } from '../../../motor/k1241/kulhon';
import { elelemHova, elelemIg, helyJoslat, kikMehetnek, kiralyKorok, taborIdo } from '../../../motor/k1241/latvany';
import { tilt } from '../../../motor/k1241/lepes';
import { db, eloSereg, fazis, jeg, jobbPart, jonne, k, kedv, kiralyiHad, latott, szintje, ut } from '../../../motor/k1241/szabaly';
import { UTLISTA, kovetkezo, tervAr } from '../../../motor/k1241/terv';
import type { Lepes } from '../../../motor/k1241/tipus';
import { sz, szk } from './szoveg';
import { hagoNev, nagyBetu, orszagNev, oszlopNev, tnev, unev } from './nezet';

export interface Most { szoveg: string; hol: number | null; /** Mit nyisson meg kattintásra: `vonal`, `diplo`, `hago:12`, `ur:2`, `tart:4`, `kiraly`, `orszag`, `duna`… */ nyit?: string; /** Melyik gombot mutassa a reflektor? */ cel?: string[]; /** Lépést kér, és most meg is tehető: a kör vége előtt is szólunk róla. */ lehet?: boolean }
const HAGOK = [...OSZLOPOK].sort((a, b) => a.belep - b.belep).map((o) => TARTOMANYOK.findIndex((t) => t.nev === o.kapu)).filter((p, i, l) => HAGO_KAPUK.includes(p) && l.indexOf(p) === i);
const gomb = (l: string, hol = '.helylap'): string => `${hol} [data-l=${l}]:not([disabled])`;
/** A nyugodt idő teendői, fontossági sorrendben: az első, ami most tényleg megtehető. */
export function tennivalo(s0: GameState): Most {
  const s = { ...s0, k1241: { ...k(s0), jelenetek: [] } } as GameState, q = k(s), lehet = (l: Lepes): boolean => !tilt(s, l), m = (szoveg: string, nyit: string, cel: string[], hol: number | null = null): Most => ({ szoveg, hol, nyit, cel, lehet: true }), h = q.kiraly.hol, haboru = fazis(s) !== 'epit';
  if (q.nador === null) { const u = URAK.filter((x) => lehet({ t: 'kinevez', ur: x })).sort((a, b) => kedv(s, b) - kedv(s, a))[0]; if (u !== undefined) return m(sz('c_nador'), `ur:${u}`, [gomb('kinevez', '[data-lap=ember]')]); }
  if (!haboru) {
    const var_ = BEL.filter((p) => lehet({ t: 'epit', tart: p, mi: 'kovar' }))[0], nep = BEL.filter((p) => lehet({ t: 'telepit', tart: p })).sort((a, b) => q.t[b]!.elveszett - q.t[a]!.elveszett)[0];
    if (var_ !== undefined && s.players[KIRALY]!.gold >= EPITES.kovar.ar) return m(sz('c_kovar', { p: tnev(var_) }), `tart:${var_}`, ['[data-lap=tartomany] [data-cs=epit]'], var_); if (nep !== undefined) return m(sz('c_telepit', { p: tnev(nep) }), `tart:${nep}`, [gomb('telepit', '[data-lap=tartomany]')], nep);
    return { szoveg: sz('c_zard'), hol: null, nyit: '', cel: ['[data-g=korvege]'] };
  }
  const hivhato = s.turn >= 1 && s.turn <= 3 && !Object.values(q.urak).some((u) => u.hivtad || u.sereg !== null) && lehet({ t: 'hivas', hova: h }); if (hivhato && s.turn >= 2) return m(sz('c_hiv'), '', ['[data-g=hivas]']);
  const cel = HAGOK[0]!; if (s.turn >= -1 && s.turn <= 3 && !HAGO_KAPUK.includes(h) && q.utcel == null && db(kiralyiHad(s)) > 0 && lehet({ t: 'utba', hova: cel })) return m(sz('c_sereg', { h: hagoNev(cel) }), 'kiraly', [`[data-hagoj="${cel}"]`], cel);
  const nyitott = HAGOK.find((p) => q.t[p]!.torlasz < 1 && lehet({ t: 'torlasz', tart: p })); if (nyitott !== undefined && s.turn <= 5) return m(nagyBetu(sz('c_torlasz', { h: szk(`hn_${TARTOMANYOK[nyitott]!.nev}`) })), `hago:${nyitott}`, [gomb('torlasz')], nyitott);
  const terv = UTLISTA.map((u) => kovetkezo(s, u)).filter((x) => x !== null).filter((id) => lehet({ t: 'terv', id })).sort((a, b) => tervAr(a) - tervAr(b))[0]; if (terv && s.turn <= 3) return m(sz('c_terv', { mi: szk(`terv_${terv}`) }), 'vonal', [`[data-ut=${UTLISTA.find((u) => kovetkezo(s, u) === terv)!}] [data-l=terv]:not([disabled])`]);
  if (hivhato) return m(sz('c_hiv'), '', ['[data-g=hivas]']);
  const ijasz = [...HAGOK, ...HAGO_KAPUK].find((p) => !q.t[p]!.ijasz && szintje(q.t[p]!) > 0 && lehet({ t: 'orseg', tart: p })); if (ijasz !== undefined) return m(sz('c_ijasz', { p: tnev(ijasz) }), `tart:${ijasz}`, [gomb('orseg', '[data-lap=tartomany]')], ijasz);
  const ur = URAK.filter((u) => q.urak[u]!.el && q.urak[u]!.sereg === null && jonne(s, u).db < jonne(s, u).mind && lehet({ t: 'megnyer', ur: u })).sort((a, b) => jonne(s, b).mind - jonne(s, b).db - jonne(s, a).mind + jonne(s, a).db)[0]; if (ur !== undefined && s.turn <= 5) return m(sz('c_ajandek', { ki: unev(ur) }), `ur:${ur}`, [gomb('megnyer', '[data-lap=ember]')]);
  const o = ORSZAGOK.filter((x) => q.kul[x.id].viszony === 'semleges' && lehet({ t: 'ajanlat', orszag: x.id, ker: ['nemtamad'], ad: [] }) && ajanlatTilt(s, x.id, ['nemtamad'], []) === null).sort((a, b) => Number(b.id === 'ausztria') - Number(a.id === 'ausztria') || kulKedv(s, b.id) - kulKedv(s, a.id))[0]; if (o) return m(sz('c_kovet', { o: orszagNev(o.id) }), 'diplo', [`[data-orszag=${o.id}]`]);
  return { szoveg: sz('c_zard'), hol: null, nyit: '', cel: ['[data-g=korvege]'] };
}
export function most(s: GameState): Most {
  const q = k(s), h = q.kiraly.hol, had = kiralyiHad(s), n = db(had), lehet = (l: Lepes): boolean => !tilt({ ...s, k1241: { ...q, jelenetek: [] } } as GameState, l), m = (szoveg: string, hol: number | null = null, nyit = '', cel?: string[], jo = false): Most => ({ szoveg, hol, nyit, ...(cel ? { cel } : {}), lehet: jo });
  const BABU = ['[data-babu=kiraly]'], ALLAS = ['.allasok'];
  if (q.hamisLevel) return m(sz('c_level'), null, 'orszag', ['[data-l=cafol]', '[data-g=orszag]'], lehet({ t: 'cafol' })); if (s.turn < 1 || fazis(s) === 'epit') return tennivalo(s);
  const nincsPenz = tilt({ ...s, k1241: { ...q, jelenetek: [] } } as GameState, { t: 'duna' }) === 'k.nincsPenz';
  if (q.dunaRes && n > 0 && nincsPenz) return lehet({ t: 'ado' }) ? m(sz('mo_nincsRa', { p: tnev(q.dunaHol) }), null, 'orszag', ['[data-l=ado]:not([disabled])', '[data-g=orszag]'], true) : m(sz('mo_nincsRaVar', { p: tnev(q.dunaHol) }), q.dunaHol, 'duna', ['[data-g=korvege]']); if (q.dunaRes) return m(sz('c_duna', { p: tnev(q.dunaHol) }), q.dunaHol, 'duna', [gomb('duna')], lehet({ t: 'duna' })); if (q.tiszaRes) return m(sz('c_tiszaR', { p: tnev(q.tiszaHol) }), q.tiszaHol, 'tisza', [gomb('tisza')], lehet({ t: 'tisza' }));
  const t = taborIdo(s), megy = t.urak.filter((x) => x.kor <= 1); if (megy.length && !(['penz', 'ajandek', 'igeret'] as const).some((mivel) => lehet({ t: 'maraszt', ur: megy[0]!.ki, mivel }))) return m(sz('mo_hazaMegy', { ki: megy.map((x) => unev(x.ki)).join(', ') }), h, 'kiraly', ['[data-g=korvege]']); if (megy.length) return m(sz(megy.length > 1 ? 'mo_hazaTobb' : 'mo_haza', { ki: megy.map((x) => unev(x.ki)).join(', ') }), h, 'kiraly', ['[data-maraszt]', ...BABU], q.lepes > 0); const haza = kikMehetnek(s); if (haza) return m(sz('mo_kivar', { o: unev(haza.oszlop.id), n: haza.marad }), h, 'kiraly', ['[data-hazakuld]', ...BABU], true); if (t.penz !== null && t.penz <= 1 && n > 4 && had.length > 1) return m(sz('mo_zsold'), h, 'kiraly', ['[data-hazakuld]', ...BABU], true);
  // akit a legközelebb tud: a hágón kívül lévő, vagy az országban járó oszlop
  const l = q.horda.oszlopok.flatMap((o) => { const a = eloSereg(s, o.fo); if (!a || o.elment || !latott(s, a)) return []; const bent = TARTOMANYOK[a.province]!.bel, cel = bent ? a.province : o.kapu, kor = kiralyKorok(s, cel) ?? ut(s, h, cel)?.length ?? null; return [{ o, p: a.province, bent, cel, kor: kor ?? 99, tavol: bent ? 0 : Math.max(0, o.belep - s.turn) }]; }).sort((a, b) => a.tavol - b.tavol || a.kor - b.kor);
  const jo = helyJoslat(s); /* az éhezésnél is sürgősebb, ha itt letörnek */ if (jo && n >= 3 && (elelemIg(s) !== 0 || jo.mi === 'attor')) {
    const a = { n: jo.n, o: oszlopNev(jo.o, jo.tobben), p: tnev(h) }; if (!jo.hago) return m(sz(`mo_all_${jo.mi}` as const, a), h, 'kiraly', jo.mi === 'kerdes' ? ALLAS : BABU);
    if (jo.mi === 'fordul') { const x = tennivalo(s); return x.lehet && s.turn <= 3 ? x : m(sz('mo_hago_fordul', a), h, 'kiraly', ALLAS); }
    if (lehet({ t: 'torlasz', tart: h })) return m(sz(jo.mi === 'kerdes' ? 'mo_hago_kerdes' : 'mo_hago_attor', a), h, jo.mi === 'kerdes' ? `hago:${h}` : 'kiraly', jo.mi === 'kerdes' ? [gomb('torlasz')] : ['[data-g=hivas]'], jo.mi === 'kerdes'); return m(sz(jo.mi === 'kerdes' ? 'mo_hago_kerdesT' : 'mo_hago_attor', a), h, 'kiraly', jo.mi === 'kerdes' ? ALLAS : ['[data-g=hivas]']); }
  if (elelemIg(s) === 0) { const e = elelemHova(s); return jo?.hago && jo.mi === 'fordul' ? m(sz('mo_ehesHago'), h, 'kiraly', ['[data-g=korvege]']) : e !== null ? m(sz('mo_ehesIde', { p: tnev(e) }), e, 'kiraly', [`.varjel[data-p="${e}"]`], true) : m(sz('mo_ehes'), h, 'kiraly', BABU); }
  const bent = l.find((x) => x.bent); if (n < 3 && bent) return m(sz(jobbPart(h) ? 'mo_rejt' : 'mo_fuss', { p: tnev(h) }), h, 'kiraly', BABU);
  const x = l[0]; if (x) {
    const a = { o: unev(x.o.id), p: tnev(x.p), h: x.bent ? tnev(x.cel) : hagoNev(x.cel), n: x.kor };
    if (!x.bent) { const elobb = s.turn < 3 ? tennivalo(s) : null; if (elobb?.lehet) return elobb; return x.kor === 0 ? m(sz('mo_joItt', a), x.cel, 'kiraly', BABU) : m(sz('mo_jon', a), x.cel, 'kiraly', [`[data-hagoj="${x.cel}"]`]); }
    if (SZOMSZED[h]!.includes(x.p) || x.p === h) return m(sz('mo_mellett', a), x.p, 'kiraly', BABU);
    if (lehet({ t: 'duna' }) && (jeg(s) || (q.tiszaAt && !q.dunaOr))) return m(sz(jeg(s) ? 'mo_jeg' : 'c_orDuna', a), null, 'duna', [gomb('duna')], true); if (lehet({ t: 'tisza' }) && !q.tiszaAt) return m(sz('c_orTisza', a), null, 'tisza', [gomb('tisza')], true);
    return m(sz('mo_bent', a), x.p, '', [`.varjel[data-p="${x.p}"]`]);
  }
  if (s.turn <= 3) return tennivalo(s); if (s.turn >= 13) return m(sz('c_vege'), h, 'kiraly', BABU); const f = HAGOK.find((p) => lehet({ t: 'felderit', tart: p })); return f === undefined ? m(sz('c_zard'), null, '', ['[data-g=korvege]']) : m(sz('mo_csend'), f, `tart:${f}`, [gomb('felderit', '[data-lap=tartomany]')], true);
}
export const celSzoveg = (s: GameState): string => most(s).szoveg;
