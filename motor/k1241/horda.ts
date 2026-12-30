// SPDX-License-Identifier: AGPL-3.0-only
/**
 * A tatár. Négy oszlop, elöl gyors portya, mögötte lassú fősereg.
 * - Csak azt tudja, amit a portyái láttak (`tudas`, `kiralyTudas`).
 * - A legjobb célok közül választ, nem mindig a legjobbat: ezért kiszámíthatatlan.
 * - Minden csele egy körrel előbb jelet hagy: ezért érthető.
 */
import { clamp } from '../engine/helpers';
import { Rng } from '../engine/rng';
import type { Army, GameState } from '../engine/types';
import { BEL, HABORU_VEGE, KIRALY, SZOMSZED, T, TARTOMANYOK } from './adat';
import { csataNyit, csataUtan, elfog, kiut, urRng } from './harc';
import { TISZA_NYUGAT, csata, db, eloSereg, elfogEsely, esely, evszak, falEro, feltetel, jobbPart, hir, jarhat, k, kiralyiHad, kiralyOtt, latott, tatarJarhat, tatarTav, tiszaVonal, vedok } from './szabaly';
import type { CelFajta, Oszlop } from './tipus';

const KULSO_UT: Record<string, string[]> = {
  batu: ['Kijev', 'Halics–Volhínia'], kadan: ['Kun puszta', 'Kun puszta', 'Kunország'], bocsek: ['Kun puszta', 'Kun puszta', 'Kunország'], orda: ['Halics–Volhínia', 'Kis-Lengyelország', 'Szilézia', 'Csehország'], ordaSzepes: ['Halics–Volhínia', 'Halics–Volhínia', 'Kis-Lengyelország'],
};
const fo = (s: GameState, o: Oszlop): Army | null => eloSereg(s, o.fo), portya = (s: GameState, o: Oszlop): Army | null => eloSereg(s, o.portya);
export const benn = (s: GameState, o: Oszlop): boolean => TARTOMANYOK[(fo(s, o) ?? portya(s, o))?.province ?? T.Kijev!]!.bel;

/** Amit egy csapat a helyéről lát: a saját és a szomszédos tartományok. A várba húzódott királyt nem mindig veszi észre. */
function korulnez(s: GameState, p: number, rng: Rng): void {
  const q = k(s); for (const x of [p, ...SZOMSZED[p]!.filter((n) => jarhat(p, n))]) { q.horda.tudas[x] = { kor: s.turn, db: db(vedok(s, x)) }; if (q.kiraly.hol === x && rng.chance(q.kiraly.sereg !== null ? .95 : x === p ? .85 : .6)) q.horda.kiralyTudas = { hol: x, kor: s.turn }; }
}
/** Ellenállás és az ostrom üteme. A hely többet ér a falnál, a kiürített környék pedig nem ad foglyot a falak elé. */
export function ostromUtem(s: GameState, p: number, n: number): number {
  const t = k(s).t[p]!; const fal = falEro(t); if (t.elesett || fal <= 0) return 0; const foglyok = t.otthon >= 40 ? 3 : 0;
  return (n * .55 + 3 + foglyok) / (3 + fal * 4 + (t.kieg.includes('torony') ? 4 : 0) + (t.kieg.includes('arok') ? 2 : 0) + (t.kieg.includes('kut') ? 2 : 0) + t.termeszet * 5 + Math.min(3, t.orseg) * 3 + (t.ijasz ? 3 : 0) + (t.raktar > 0 ? 2 : 0));
}
/** A legjobb néhány közül, súlyozva. */
function valaszt<X extends { pont: number }>(rng: Rng, l: X[]): X { const r = [...l].sort((a, b) => b.pont - a.pont).slice(0, 3), max = r[0]!.pont, j = r.filter((x) => x.pont > max - 6); return rng.pickWeighted(j, (x) => 1 + Math.max(0, 6 - (max - x.pont))); }

/** A kör eleji helyzet a határon túl; ha eljött a napja, betör. */
/** Még egyszer feltartották. Ha a hágókat őrzik, harmadszorra elfordul, és nem jön többet. */
function feltart(s: GameState, o: Oszlop): boolean {
  o.fel = (o.fel ?? 0) + 1; if (!k(s).karpatOr || o.fel < 3) return false; o.elment = true;
  for (const i of [o.fo, o.portya]) if (s.armies[i]) delete s.armies[i]; hir(s, { f: 'elfordult', p: o.kapu, oszlop: o.id, fontos: true }); return true;
}
function kintrol(s: GameState, o: Oszlop, rng: Rng): void {
  const q = k(s), f = fo(s, o), p = portya(s, o); if (!f) return;
  if (s.turn < 1) return; // 1238–1240: még messze keleten
  if (s.turn < o.belep) {
    const ut = KULSO_UT[o.id === 'orda' && o.kapu === T.Szepes ? 'ordaSzepes' : o.id]!, hatra = o.belep - s.turn, n = Math.max(0, ut.length - hatra), hely = T[ut[n]!]!;
    if (ut.lastIndexOf(TARTOMANYOK[f.province]!.nev) > n) return; // feltartották: áll, de vissza nem megy
    if (hely !== f.province && !TARTOMANYOK[f.province]!.bel) { const honnan = f.province; f.province = hely; o.hol = hely; if (p) p.province = hely; if (latott(s, f)) hir(s, { f: 'kozeledik', p: hely, honnan, oszlop: o.id }); }
    return;
  }
  const kapu = o.kapu, v = vedok(s, kapu), had = p ? [f, p] : [f], honnan = f.province;
  if (v.length) {
    const fe = feltetel(s, true, honnan, kapu, { batu: o.id === 'batu', kiralyi: kiralyOtt(s, kapu) }), e = esely(s, had, v, kapu, fe, 60).esely;
    if (e < .42 || (q.karpatOr && q.t[kapu]!.torlasz > 0 && s.turn < o.belep + 2 && rng.chance(.4))) {
      // túl erős a hágó: vár, vagy máshol próbálkozik
      o.belep = s.turn + 1; if (feltart(s, o)) return; const masik = o.id === 'batu' ? T['Észak-Erdély']! : o.id === 'orda' ? (kapu === T.Szepes ? T['Trencsén–Zólyom']! : T.Szepes!) : kapu === T['Észak-Erdély'] ? T['Szeben és Barcaság']! : T['Észak-Erdély']!;
      if (rng.chance(.55)) { o.kapu = masik; const h = T[o.id === 'orda' ? (masik === T.Szepes ? 'Kis-Lengyelország' : 'Csehország') : 'Kunország']!; f.province = h; if (p) p.province = h; o.hol = h; hir(s, { f: 'masKapu', p: kapu, honnan: h, oszlop: o.id, fontos: true }); } else hir(s, { f: 'varKapu', p: kapu, honnan, oszlop: o.id, fontos: true });
      return;
    }
    const j = csata(s, had, v, kapu, fe); for (const a of had) if (s.armies[a.id] && a.units.length) a.province = kapu;
    if (!csataUtan(s, j, had, v, { hol: kapu, tatarTamadt: true, oszlop: o.id, fosereg: true, bekerites: false, honnan })) { o.belep = s.turn + 1; if (feltart(s, o)) return; for (const a of had) if (s.armies[a.id]) a.province = honnan; o.hol = honnan; return; }
  }
  // az őrzött hágó akkor is időt nyer, ha nem áll mögötte sereg
  else if (q.karpatOr && q.t[kapu]!.torlasz > 0 && rng.chance(.3 + q.t[kapu]!.torlasz * .2)) { o.belep = s.turn + 1; if (rng.chance(.5)) q.t[kapu]!.torlasz--; if (!feltart(s, o)) hir(s, { f: 'varKapu', p: kapu, honnan, oszlop: o.id, fontos: true }); return; }
  for (const a of had) if (s.armies[a.id]) a.province = kapu; o.hol = kapu; o.cel = 'gyenge'; hir(s, { f: 'betort', p: kapu, honnan, oszlop: o.id, fontos: true }); korulnez(s, kapu, rng);
  if (q.t[kapu]!.torlasz < 1) portyaLep(s, o, rng);
}

function portyaLep(s: GameState, o: Oszlop, rng: Rng): void {
  const q = k(s), p = portya(s, o), f = fo(s, o); if (!p) return; const honnan = p.province, kt = q.horda.kiralyTudas, friss = kt && kt.kor >= s.turn - 2 ? kt : null, vadasz = friss && (q.kiraly.sereg === null || !q.pecset) ? 1.8 : 1;
  const jeloltek = new Map<number, number>([[honnan, -1]]); for (const n of SZOMSZED[honnan]!) if (tatarJarhat(s, honnan, n, true) && TARTOMANYOK[n]!.bel) { jeloltek.set(n, honnan); if (db(vedok(s, n)) < 3) for (const m of SZOMSZED[n]!) if (!jeloltek.has(m) && tatarJarhat(s, n, m, true) && TARTOMANYOK[m]!.bel) jeloltek.set(m, n); }
  const l = [...jeloltek].map(([hol, at]) => {
    const v = db(vedok(s, hol)), t = q.t[hol]!; let pont = rng.range(0, 3) + t.elelem + t.otthon * TARTOMANYOK[hol]!.nepsuly * .004, cel: CelFajta = 'elelem';
    if (friss) { const kp = 15 * vadasz / (1 + tatarTav(s, hol, friss.hol)); pont += kp; if (kp > 5) cel = 'kiraly'; }
    if (!q.horda.tudas[hol]) pont += 3; if (v >= 3) pont -= 16; else if (v) pont -= 2; if (hol === honnan) pont -= 4; if (f && benn(s, o)) pont -= Math.max(0, tatarTav(s, f.province, hol) - 2) * 3 / vadasz;
    if (q.horda.oszlopok.some((x) => x !== o && portya(s, x)?.province === hol)) pont -= 4; return { hol, at, pont, cel };
  });
  const c = valaszt(rng, l), v = vedok(s, c.hol);
  if (c.at >= 0) q.nyomas.ut = (q.nyomas.ut ?? 0); // a portya útja nem fárasztja a fősereget
  if (v.length && c.hol !== honnan) { const j = csata(s, [p], v, c.hol, feltetel(s, true, c.at, c.hol)); const ny = csataUtan(s, j, [p], v, { hol: c.hol, tatarTamadt: true, oszlop: o.id, fosereg: false, bekerites: false, honnan }); if (!ny || !s.armies[p.id]) return; }
  p.province = c.hol; const t = q.t[c.hol]!;
  if (TARTOMANYOK[c.hol]!.bel) { if (c.hol !== honnan) hir(s, { f: 'portya', p: c.hol, honnan, oszlop: o.id, ok: c.cel }); const el = Math.round(t.otthon * .12); t.otthon -= el; t.elveszett += Math.ceil(el * .5); t.rejtve += Math.floor(el * .5); t.dult = Math.max(t.dult, 1); }
  if (TARTOMANYOK[c.hol]!.bel && c.at >= 0) { const dunaAt = [[honnan, c.at], [c.at, c.hol]].some(([a, b]) => a! >= 0 && a !== b && SZOMSZED[a!]!.includes(b!) && s.provinces[a!]!.riverBorders.includes(b!) && isDuna(a!, b!)); if (dunaAt && !q.atkelt) { q.atkelt = true; hir(s, { f: 'atkelt', p: c.hol, honnan, oszlop: o.id, fontos: true }); } tiszaJel(s, o, [[honnan, c.at], [c.at, c.hol]], c.hol); }
  korulnez(s, c.hol, rng);
}
/** Áttörték-e az őrzött Tiszát? */
function tiszaJel(s: GameState, o: Oszlop, l: number[][], p: number): void { const q = k(s); if (q.tiszaOr && !q.tiszaAt && l.some(([a, b]) => a! >= 0 && b! >= 0 && a !== b && tiszaVonal(a!, b!) && !TISZA_NYUGAT.includes(a!))) { q.tiszaAt = true; hir(s, { f: 'tiszanAt', p, oszlop: o.id, fontos: true }); } }
const isDuna = (a: number, b: number): boolean => TARTOMANYOK[a]!.bel && TARTOMANYOK[b]!.bel && !jarhatDunaNelkul(a, b);
import { hatar } from './adat';
const jarhatDunaNelkul = (a: number, b: number): boolean => hatar(a, b) !== 'duna';

/** Kik csapnak le együtt? A portya, és a szomszédban álló többi fősereg: külön vonulnak, együtt ütnek. */
function egyutt(s: GameState, o: Oszlop, c: number, hol: number): Army[] {
  const q = k(s), f = fo(s, o)!, p = portya(s, o), l = p && (p.province === c || p.province === hol) ? [f, p] : [f];
  for (const x of q.horda.oszlopok) { const a = fo(s, x); if (x !== o && a && x.megtorpan < 1 && TARTOMANYOK[a.province]!.bel && (a.province === c || (SZOMSZED[c]!.includes(a.province) && tatarJarhat(s, a.province, c, false)))) l.push(a); }
  return l;
}
function foLep(s: GameState, o: Oszlop, rng: Rng): void {
  const q = k(s), f = fo(s, o); if (!f) return; const hol = f.province; if (o.megtorpan > 0) { o.megtorpan--; hir(s, { f: 'fo', p: hol, oszlop: o.id, ok: 'pihen' }); return; }
  const kt = q.horda.kiralyTudas, friss = kt && kt.kor >= s.turn - 1 ? kt : null, fogas = q.horda.fogas;
  const eros = db(kiralyiHad(s)), kir = q.kiraly.hol;
  type J = { hol: number; pont: number; ok: CelFajta; tamad: boolean };
  const l: J[] = [hol, ...SZOMSZED[hol]!.filter((n) => TARTOMANYOK[n]!.bel && tatarJarhat(s, hol, n, false))].map((c) => {
    const t = q.t[c]!, a = TARTOMANYOK[c]!, r: [CelFajta, number][] = [], v = vedok(s, c), marad = c === hol;
    r.push(['elelem', marad ? (t.elelem > 0 ? 1 : -9) : t.elelem * 2.4 - (t.dult >= 2 ? 5 : 0)]);
    const ut = ostromUtem(s, c, f.units.length); r.push(['gyenge', (ut > .45 ? 4 : ut > .28 ? 1 : ut > 0 ? -2 : 1) + a.nepsuly * .5 * t.otthon / 100 + (marad && t.ostrom > .35 ? 6 : 0)]);
    // Batu az ország szívébe tart: a gyülekező sereg híre Pesten mindenkihez eljut
    if (o.id === 'batu') r.push(['sereg', 14 / (1 + tatarTav(s, c, k(s).dunaOr || s.turn < 7 ? T.Pest! : c, false))]);
    // nyílt csatában erős sereg elől kitér: inkább éhezteti, bekeríti, vagy a többi oszlopot várja
    if (eros >= 7 && fogas?.f !== 'bekerites' && c !== kir) r.push(['gyenge', tatarTav(s, c, kir) <= 1 ? -5 : 1.5]);
    if (jobbPart(c)) r.push(['elelem', 3]);
    if (friss) r.push(['kiraly', 11 / (1 + tatarTav(s, c, friss.hol, false))]);
    let kozel = 0; for (const x of q.horda.oszlopok) if (x !== o && fo(s, x) && benn(s, x)) kozel += 7 / (1 + tatarTav(s, c, x.hol, false)); r.push(['egyesul', Math.min(7, kozel) * (o.id === 'batu' ? .4 : 1)]);
    let alap = rng.range(0, 2.5) - (a.terep === 'mountain' ? 6 : a.terep === 'forest' ? 3 : 0), tamad = false;
    if (v.length && !marad) {
      const had = egyutt(s, o, c, hol), kir = kiralyOtt(s, c), bek = fogas?.f === 'bekerites' && fogas.hol === c, e = esely(s, had, v, c, feltetel(s, true, hol, c, { batu: o.id === 'batu', bekerites: bek, kiralyi: kir }), 60).esely;
      // nem ront neki elsőre a nagy seregnek: előbb gázlót keres, és ennek nyoma van
      if (e > .54 && s.turn < HABORU_VEGE && !(kir && q.csata) && (bek || had.length > 2 || db(v) < 5 || rng.chance(.35))) { r.push(['sereg', 9 + 10 * e + (kir ? 6 : 0)]); tamad = true; } else { alap -= 30; }
    } else if (v.length && marad && s.turn < HABORU_VEGE && !(q.csata && kiralyOtt(s, c))) { tamad = true; r.push(['sereg', 12]); }
    const fok = r.reduce((x, y) => (y[1] > x[1] ? y : x)); return { hol: c, pont: alap + r.reduce((n, x) => n + x[1], 0), ok: fok[0], tamad };
  });
  const c = valaszt(rng, l), v = vedok(s, c.hol); o.cel = c.ok; if (!c.tamad && v.length && c.hol !== hol) return; // sereg ellen csak csatával mehet be
  if (c.tamad && v.length) {
    const had = egyutt(s, o, c.hol, hol), bek = fogas?.f === 'bekerites' && fogas.hol === c.hol, kir = kiralyOtt(s, c.hol), bekHat = bek && !(kir && q.allas === 'orseg');
    // a király serege ellen nem dobókocka dönt: a két sereg szembeáll, és te vezeted a csatát
    if (kir) { if (bek && !bekHat) hir(s, { f: 'bekeritesNem', p: c.hol, fontos: true }); if (had.length > 2) hir(s, { f: 'osszefutnak', p: c.hol, oszlop: o.id, fontos: true }); csataNyit(s, { hol: c.hol, honnan: hol, tatarTamadt: true, oszlop: o.id, tatarok: had.map((a) => a.id), fosereg: true, bek: bekHat, csali: false }); return; }
    const j = csata(s, had, v, c.hol, feltetel(s, true, hol, c.hol, { batu: o.id === 'batu', bekerites: bek, kiralyi: kir })); if (bek) hir(s, { f: bekHat ? 'bekerites' : 'bekeritesNem', p: c.hol, fontos: true });
    if (s.armies[f.id] && f.units.length) f.province = c.hol;
    if (!csataUtan(s, j, had, v, { hol: c.hol, tatarTamadt: true, oszlop: o.id, fosereg: true, bekerites: bekHat, honnan: hol })) return;
  }
  if (!s.armies[f.id]) return; if (c.hol !== hol && jobbPart(c.hol) && !jobbPart(hol) && !q.atkelt) { q.atkelt = true; hir(s, { f: 'jegenAt', p: c.hol, honnan: hol, oszlop: o.id, fontos: true }); } tiszaJel(s, o, [[hol, c.hol]], c.hol); f.province = c.hol; o.hol = c.hol; hir(s, { f: 'fo', p: c.hol, ...(c.hol !== hol ? { honnan: hol } : {}), oszlop: o.id, ok: c.ok }); korulnez(s, c.hol, rng);
}

/** Dúlás és ostrom ott, ahol a fősereg áll. */
function dul(s: GameState, o: Oszlop, rng: Rng): void {
  const q = k(s), f = fo(s, o); if (!f || !TARTOMANYOK[f.province]!.bel) return; const p = f.province, t = q.t[p]!, n = f.units.length;
  const el = Math.round(t.otthon * (n >= 8 ? .55 : .42)), fut = Math.round(t.otthon * .2); t.otthon -= el + fut; t.elveszett += el; t.rejtve += fut; t.dult = Math.min(3, t.dult + (n >= 8 ? 2 : 1)); const eh = t.elelem <= 0; t.elelem = Math.max(0, t.elelem - (n >= 8 ? 2 : 1));
  if (eh) { q.nyomas.legelo = (q.nyomas.legelo ?? 0) + 1; if (rng.chance(.7)) { f.units.pop(); hir(s, { f: 'eheznek', p, oszlop: o.id }); if (!f.units.length) { delete s.armies[f.id]; return; } } }
  if (t.epul) t.epul.kesz *= .7; if (falEro(t) <= 0) { t.epul = null; return; }
  const foglyok = q.horda.fogas?.f === 'foglyok' && q.horda.fogas.hol === p && t.otthon >= 15, u = ostromUtem(s, p, n) * (foglyok ? 1.25 : 1);
  if (u < .24) { q.nyomas.varak = (q.nyomas.varak ?? 0) + 1; hir(s, { f: 'megkerul', p, oszlop: o.id }); return; }
  t.ostrom += u * rng.range(.75, 1.25); if (t.raktar > 0) t.raktar--; else if (!t.kieg.includes('kut')) t.ostrom += .12; if (t.ijasz && rng.chance(.35)) { f.units.pop(); q.nyomas.veszteseg = (q.nyomas.veszteseg ?? 0) + 1; }
  if (t.ostrom >= 1) { if (t.szint < 1) t.epul = null; else { t.elesett = true; t.kieg = []; } t.orseg = 0; t.ostrom = 0; const r = Math.round(t.rejtve * .4); t.rejtve -= r; t.elveszett += r; hir(s, { f: 'varElesett', p, oszlop: o.id, ok: foglyok ? 'foglyok' : '', fontos: true }); } else { q.nyomas.varak = (q.nyomas.varak ?? 0) + 1; hir(s, { f: 'ostrom', p, oszlop: o.id, n: Math.round(t.ostrom * 100), ok: foglyok ? 'foglyok' : '' }); }
}

/** Rátaláltak a királyra? */
function vadaszat(s: GameState, rng: Rng): void {
  const q = k(s); if (!q.kiraly.szabad || q.csata || q.jelenetek[0]?.id === 'futas') return; const h = q.kiraly.hol; if (!q.horda.oszlopok.some((o) => fo(s, o)?.province === h || portya(s, o)?.province === h)) return;
  const e = elfogEsely(s); if (e <= 0) return; if (rng.chance(e)) { elfog(s, h); return; }
  const ki = kiut(s, h); if (ki === null) { if (rng.chance(.5)) elfog(s, h); return; } q.kiraly.hol = ki; const a = eloSereg(s, q.kiraly.sereg); if (a) a.province = ki; hir(s, { f: 'kisiklott', p: ki, honnan: h, ki: KIRALY, fontos: true }); q.nyomas.kiraly = (q.nyomas.kiraly ?? 0) + 1;
}

/** A következő kör csele. Most dől el, hogy a jele egy körrel előbb látszódjon. */
function kovetkezoFogas(s: GameState, rng: Rng): void {
  const q = k(s), H = q.kiraly.hol, had = db(kiralyiHad(s)); q.horda.fogas = null; if (s.turn < 3) return;
  const l: { f: 'csali' | 'bekerites' | 'foglyok'; o: Oszlop; hol: number; pont: number }[] = [];
  for (const o of q.horda.oszlopok) {
    const f = fo(s, o), p = portya(s, o); if (!f || !benn(s, o)) continue;
    if (had >= 3 && tatarJarhat(s, f.province, H, false)) l.push({ f: 'bekerites', o, hol: H, pont: 3 + f.units.length / 4 });
    if (p && had >= 3 && jarhat(p.province, H) && tatarTav(s, f.province, p.province) <= 2) l.push({ f: 'csali', o, hol: p.province, pont: 4 });
    const t = q.t[f.province]!; if (!t.elesett && t.szint > 0 && t.otthon >= 25) l.push({ f: 'foglyok', o, hol: f.province, pont: 2 });
  }
  if (l.length) { const c = rng.pickWeighted(l, (x) => x.pont); q.horda.fogas = { f: c.f, oszlop: c.o.id, hol: c.hol, kor: s.turn + 1 }; }
}

/** A tatár teljes köre. */
export function hordaKor(s: GameState): void {
  const q = k(s), rng = urRng(s);
  for (const o of q.horda.oszlopok) { if (!q.kiraly.szabad) break; if (!benn(s, o)) kintrol(s, o, rng); else { portyaLep(s, o, rng); foLep(s, o, rng); } }
  if (!evszak(s)) for (const o of q.horda.oszlopok) dul(s, o, rng);
  vadaszat(s, rng); if (q.kiraly.szabad) kovetkezoFogas(s, rng);
  // a hamis levél csak azután jöhet, hogy a pecsét odaveszett
  if (!q.pecset && !q.hamisLevel && s.turn >= 5 && s.turn < 9) { q.hamisLevel = true; hir(s, { f: 'hamisLevel', fontos: true }); }
  void BEL; void clamp;
}
