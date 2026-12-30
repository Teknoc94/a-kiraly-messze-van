// SPDX-License-Identifier: AGPL-3.0-only
/** Döntések. Minden válasznak ára van. A szövegek a felület nyelvi fájljában, a források: kutatas/tatar_esemenyek.md. A számok: JÁTÉKRAJZ. */
import { clamp, makeUnits, newArmy } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { BEL, FRIGYES, HAGO_KAPUK, KI, KIRALY, KOTONY, NEM_ADHATO, SZOMSZED, T, URAK, hatar } from './adat';
import { csataDont, csataUtanDont, elfog, fut, urRng } from './harc';
import { haboruVege } from './kor';
import { ajanlatEsely, ajanlatTilt, adhatoTart, engedFold, megallapodas, papaVan } from './kulhon';
import { indul } from './lepes';
import { birtok, db, eloSereg, fazis, hir, jobbPart, k, kedv, kiralyiHad, kovarak, kivalaszt, korona, otthona, szintje, tatarTav, tatarok, tett, vanTerv } from './szabaly';
import type { JelenetId, K1241 } from './tipus';

const penz = (s: GameState, n: number): void => { s.players[KIRALY]!.gold = Math.max(0, s.players[KIRALY]!.gold + n); };
const hisz = (s: GameState, n: number): void => { for (const u of URAK) { const x = k(s).urak[u]!; x.hisz = clamp(x.hisz + n, 0, 100); } };
const mind = (s: GameState, id: string, n: number): void => { for (const u of URAK) tett(s, u, id, n, id); };
export const kunElmegy = (s: GameState, pusztit: boolean): void => {
  const q = k(s); q.kunok = pusztit ? 'pusztit' : 'elment';
  if (pusztit) for (const n of ['Csanád', 'Kalocsa–Bács', 'Valkó–Szerém']) { const t = q.t[T[n]!]!, el = Math.round(t.otthon * .2); t.otthon -= el; t.elveszett += el; t.elelem = Math.max(0, t.elelem - 1); t.dult = Math.max(1, t.dult); }
  for (const a of Object.values(s.armies)) if (a.owner === KOTONY) delete s.armies[a.id];
  q.urak[KOTONY]!.sereg = null; q.urak[KOTONY]!.cel = null; hir(s, { f: pusztit ? 'kunPusztit' : 'kunElment', ki: KOTONY, fontos: true });
};
/** A kunok átjönnek a határon: innentől a Tisza mellett legeltetnek. */
function kunBejon(s: GameState, n: number): void { const q = k(s); q.kunok = 'vendeg'; newArmy(s, KOTONY, T.Csanád!, makeUnits('lovasijasz', n)); hir(s, { f: 'kunBe', ki: KOTONY, fontos: true }); }
/** Amit a megtalálatlan titok elront: a kunok ügye, Frigyes levelei, vagy az eltűnt jövedelem. */
function titokKar(s: GameState): void { const t = k(s).titok!; if (t.mi === 0) tett(s, KOTONY, 'titok', -12, 'titok'); else if (t.mi === 1) k(s).kul.ausztria.kedv -= 12; else penz(s, -15); }
function vadol(s: GameState, n: 0 | 1 | 2): void {
  const t = k(s).titok!; if (t.ki === n) { if (t.mi === 0) { tett(s, KOTONY, 'titok', 15, 'titokJo'); mind(s, 'titokJo', 3); } else if (t.mi === 1) { k(s).kul.ausztria.felelem = clamp(k(s).kul.ausztria.felelem + 20, 0, 100); mind(s, 'titokJo', 5); } else penz(s, 35); hir(s, { f: 'titokJo', fontos: true }); }
  else { titokKar(s); mind(s, 'titokRossz', -7); hir(s, { f: 'titokRossz', fontos: true }); }
}
type Valasz = (s: GameState, j: K1241['jelenetek'][number]) => void;
/** Melyik válaszok közül választhat a játékos? Ahol nincs felsorolva, mind közül. Amit itt kihagyunk, azt a motor továbbra is érti: a régi mentések és a gépi játszmák hivatkozhatnak rá. */
export const KINALT: Partial<Record<JelenetId, readonly number[]>> = { kompok: [0, 1], pereg: [0, 1], margit: [0, 1], titok1: [0, 1], kunhos: [0, 2], halics: [0, 2], megteres: [0, 2], kunvissza: [0, 2], ugrin: [0, 1] };
export const kinalt = (id: JelenetId): readonly number[] => KINALT[id] ?? VALASZOK[id].map((_, i) => i);
export const VALASZOK: Record<JelenetId, [Valasz, Valasz, Valasz, Valasz?]> = {
  tanacs: [(s) => { hisz(s, 18); penz(s, -15); }, (s) => { hisz(s, 28); mind(s, 'parancs', -8); }, (s) => { mind(s, 'nyugalom', 6); hisz(s, -8); }],
  kunok: [(s) => { tett(s, KOTONY, 'orizet', -30, 'orizet'); mind(s, 'kunOrizet', 8); }, (s) => { tett(s, KOTONY, 'vedelem', 20, 'vedelem'); mind(s, 'kunVedelem', -7); }, (s) => { penz(s, -15); tett(s, KOTONY, 'szetoszt', -6, 'szetoszt'); mind(s, 'kunSzetoszt', 3); }],
  kijev: [(s) => { hisz(s, 25); }, (s) => { hisz(s, 40); penz(s, -10); }, (s) => { hisz(s, -5); penz(s, 10); }],
  denes: [
    (s) => { const a = Object.values(s.armies).find((x) => x.owner === KI.denes && x.units.length), sajat = eloSereg(s, k(s).kiraly.sereg); if (a && sajat && sajat.units.length > 1) a.units.push(sajat.units.pop()!); tett(s, KI.denes!, 'segitseg', 15, 'segitseg'); },
    (s) => { tett(s, KI.denes!, 'magara', -10, 'magara'); },
    (s) => { const q = k(s), hova = q.kiraly.hol, a = kivalaszt(s, KI.denes!, 9); if (a) { const u = q.urak[KI.denes!]!; u.sereg = a.id; u.igert = a.units.length; u.cel = a.province === hova ? null : hova; } },
  ],
  szokott: [(s) => { for (const p of ['Pest', 'Borsod–Újvár', 'Bihar–Szabolcs']) { const t = k(s).t[T[p]!]!, n = Math.round(t.otthon * .3); t.otthon -= n; t.rejtve += n; } }, (s) => { for (const o of k(s).horda.oszlopok) { const a = eloSereg(s, o.fo); if (a) for (const x of [a.province, ...SZOMSZED[a.province]!]) k(s).latja[x] = s.turn + 1; } }, (s) => { hisz(s, 15); }],
  ugrin: [
    (s) => { const l = kiralyiHad(s).filter((a) => a.owner === KI.ugrin), rng = urRng(s); if (rng.chance(.7)) { for (const a of l) if (a.units.length > 1) a.units.pop(); hir(s, { f: 'ugrinLep', ki: KI.ugrin!, fontos: true }); } else { for (const o of k(s).horda.oszlopok) { const p = eloSereg(s, o.portya); if (p && p.units.length > 1) { p.units.pop(); hir(s, { f: 'ugrinNyer', ki: KI.ugrin! }); break; } } } tett(s, KI.ugrin!, 'engedte', 12, 'engedte'); },
    (s) => { tett(s, KI.ugrin!, 'tiltotta', -14, 'tiltotta'); },
    (s) => { k(s).allas = 'orseg'; tett(s, KI.ugrin!, 'orsegre', -5, 'orsegre'); },
  ],
  pest: [
    (s) => { const e = urRng(s).chance(.35); mind(s, 'pestiTomeg', -5); if (e) kunElmegy(s, true); else tett(s, KOTONY, 'megvedte', 25, 'megvedte'); },
    (s) => { kunElmegy(s, true); mind(s, 'kunNelkul', 6); },
    (s) => { kunElmegy(s, false); },
  ],
  frigyes: [
    (s) => { s.provinces[T['Győr–Moson']!]!.owner = FRIGYES; k(s).atadva.push({ p: T['Győr–Moson']!, ki: 'ausztria', vegleg: false }); k(s).kul.ausztria.viszony = 'szovetseg'; tett(s, FRIGYES, 'zalog', 30, 'zalog'); mind(s, 'zalogban', -8); const a = kivalaszt(s, FRIGYES, 2), q = k(s); if (a) { q.urak[FRIGYES]!.sereg = a.id; q.urak[FRIGYES]!.cel = q.kiraly.hol; } },
    (s) => { penz(s, -20); tett(s, FRIGYES, 'arany', 8, 'arany'); k(s).kul.ausztria.bekes = true; },
    (s) => { tett(s, FRIGYES, 'elutasit', -15, 'elutasit'); },
  ],
  futas: [(s, j) => { fut(s, j.p!, j.n === 1, 0); }, (s, j) => { fut(s, j.p!, j.n === 1, 1); }, (s, j) => { fut(s, j.p!, j.n === 1, 2); }],
  csata1: [(s) => csataDont(s, 0), (s) => csataDont(s, 1), (s) => csataDont(s, 2)],
  csata2: [(s) => csataDont(s, 0), (s) => csataDont(s, 1), (s) => csataDont(s, 2)],
  csata3: [(s, j) => csataUtanDont(s, 0, j.n!, j.p!), (s, j) => csataUtanDont(s, 1, j.n!, j.p!), (s, j) => csataUtanDont(s, 2, j.n!, j.p!)],
  // egy nagyúr kér valamit: föld (n = 0) vagy pénz (n = 1)
  keres: [
    (s, j) => { if (j.n === 0 && j.p !== undefined && s.provinces[j.p]!.owner === KIRALY) { s.provinces[j.p]!.owner = j.ki!; tett(s, j.ki!, 'kerteMegkapta', 26, 'adomany'); for (const u of URAK) if (u !== j.ki) tett(s, u, 'irigyKeres', -4, 'irigyseg'); hir(s, { f: 'adomany', p: j.p, ki: j.ki! }); } else { penz(s, -15); tett(s, j.ki!, 'kerteMegkapta', 14, 'ajandek'); } },
    (s, j) => { if (urRng(s).chance(kedv(s, j.ki!) >= 0 ? .75 : .4)) { penz(s, -8); tett(s, j.ki!, 'alku', 5, 'alku'); hir(s, { f: 'alkuJo', ki: j.ki! }); } else { tett(s, j.ki!, 'alku', -8, 'alku'); hir(s, { f: 'alkuRossz', ki: j.ki! }); } },
    (s, j) => { tett(s, j.ki!, 'elutasitva', -14, 'elutasitva'); },
  ],
  // egy nagyúr megtagadja a hadba hívást
  megtagad: [
    (s, j) => { const u = j.ki!, p = engedFold(s); tett(s, u, 'engedtel', 24, 'engedtel'); if (p !== null) { s.provinces[p]!.owner = u; hir(s, { f: 'adomany', p, ki: u }); } else penz(s, -20); indul(s, u, k(s).gyuleko); },
    (s, j) => { const u = j.ki!; if (urRng(s).chance(.5)) { k(s).urak[u]!.hisz = clamp(k(s).urak[u]!.hisz + 25, 0, 100); indul(s, u, k(s).gyuleko); tett(s, u, 'fenyeget', -8, 'fenyeget'); } else { tett(s, u, 'fenyeget', -16, 'fenyeget'); hir(s, { f: 'otthonMarad', ki: u, fontos: true }); } },
    (s, j) => { hir(s, { f: 'otthonMarad', ki: j.ki! }); },
  ],
  // Batu válasza a követednek
  kan: [
    (s) => { const q = k(s); q.adofizeto = true; mind(s, 'hodolat', -30);
      // a behódolás ára: tized emberben is, a haragos urak elszakadnak, a tél a már megszállt földön telik el
      for (const p of BEL) { const t = q.t[p]!, r = Math.round(t.otthon * (tatarok(s, p).length ? .4 : t.dult > 0 ? .25 : .12)); t.otthon -= r; t.elveszett += r; } if (q.lany > 0) q.lany--;
      for (const u of URAK) if (q.urak[u]!.el && kedv(s, u) < -25) { q.urak[u]!.el = false; hir(s, { f: 'urElszakad', ki: u, fontos: true }); } q.kul.papa.kedv -= 40; q.kul.csaszar.kedv -= 20; hir(s, { f: 'hodolat', fontos: true }); haboruVege(s); },
    (s) => { if (urRng(s).chance(.45)) { for (const o of k(s).horda.oszlopok) o.megtorpan = Math.max(o.megtorpan, 1); penz(s, -10); hir(s, { f: 'kanVar', fontos: true }); } else { const o = k(s).horda.oszlopok[0]!; o.megtorpan = 0; k(s).horda.kiralyTudas = { hol: k(s).kiraly.hol, kor: s.turn }; penz(s, -10); hir(s, { f: 'kanTudja', fontos: true }); } },
    (s) => { mind(s, 'kiallt', 6); },
  ],
  menekultek: [
    (s) => { penz(s, -20); for (const p of BEL) { const t = k(s).t[p]!; if (!jobbPart(p)) { const n = Math.round(t.otthon * .35); t.otthon -= n; t.rejtve += n; } } hir(s, { f: 'atjottek' }); },
    (s) => { for (const p of BEL) if (jobbPart(p)) k(s).t[p]!.elelem = Math.max(0, k(s).t[p]!.elelem - 1); for (const p of BEL) { const t = k(s).t[p]!; if (!jobbPart(p)) { const n = Math.round(t.otthon * .25); t.otthon -= n; t.rejtve += n; } } mind(s, 'befogad', -5); hir(s, { f: 'atjottek' }); },
    (s) => { mind(s, 'elzar', 3); for (const p of BEL) { const t = k(s).t[p]!; if (!jobbPart(p) && t.dult > 0) { const n = Math.round(t.otthon * .1); t.otthon -= n; t.elveszett += n; } } },
    (s) => { const a = eloSereg(s, k(s).kiraly.sereg); if (a) a.units.push(...makeUnits('spears', 1)); for (const p of BEL) { const t = k(s).t[p]!; if (!jobbPart(p)) { const n = Math.round(t.otthon * .1); t.otthon -= n; t.rejtve += n; } } mind(s, 'befogad', -3); hir(s, { f: 'atjottek' }); },
  ],
  jeg: [
    (s) => { k(s).dunaOr = true; penz(s, -15); for (const p of BEL) if (jobbPart(p) && SZOMSZED[p]!.some((n) => !jobbPart(n))) { const t = k(s).t[p]!; t.orseg = Math.min(3, t.orseg + 1); } hir(s, { f: 'jegTorik' }); },
    (s) => { for (const p of BEL) if (jobbPart(p)) { const t = k(s).t[p]!, n = Math.round(t.otthon * .4); t.otthon -= n; t.rejtve += n; } hir(s, { f: 'nyugatRejt' }); },
    (s) => { const q = k(s); for (const u of URAK) if (q.urak[u]!.el && kedv(s, u) > 0) indul(s, u, jobbPart(q.kiraly.hol) ? q.kiraly.hol : T.Esztergom!); },
  ],
  sziget: [
    (s) => { const q = k(s); q.horda.kiralyTudas = null; for (const o of q.horda.oszlopok) o.megtorpan = Math.max(o.megtorpan, 1); penz(s, -10); q.nyomas.kiraly = (q.nyomas.kiraly ?? 0) + 1; hir(s, { f: 'szigeten', fontos: true }); },
    (s) => { const t = k(s).t[k(s).kiraly.hol]!; t.orseg = Math.min(3, t.orseg + 2); t.ijasz = true; },
    (s) => { const q = k(s), h = q.kiraly.hol; if (urRng(s).chance(.3)) elfog(s, h); else { q.horda.kiralyTudas = null; hir(s, { f: 'attort', p: h, fontos: true }); } },
  ],
  kivonulas: [
    (s) => { for (const p of BEL) { const t = k(s).t[p]!; t.elelem = Math.min(3, t.elelem + 1); } penz(s, -20); mind(s, 'vetomag', 6); },
    (s) => { penz(s, 25); mind(s, 'szigor', -10); },
    (s) => { for (const u of URAK) if (k(s).urak[u]!.el && k(s).urak[u]!.hivtad) tett(s, u, 'jutalom', 12, 'jutalom'); for (const u of URAK) if (k(s).urak[u]!.el && !k(s).urak[u]!.hivtad) tett(s, u, 'szamonkert', -10, 'szamonkert'); },
  ],
  hazater: [
    (s) => { const l = BEL.filter((p) => !jobbPart(p)).sort((a, b) => k(s).t[b]!.elveszett - k(s).t[a]!.elveszett).slice(0, 5); for (const p of l) { const t = k(s).t[p]!, n = Math.min(t.elveszett, 12); t.elveszett -= n; t.otthon += n; } penz(s, -20); hir(s, { f: 'vendegek' }); },
    (s) => { mind(s, 'jobbagyok', 8); },
    (s) => { penz(s, 20); mind(s, 'uresFold', -8); },
  ],
  varurak: [
    (s) => { let n = 0; for (const u of URAK) { if (!k(s).urak[u]!.el) continue; const p = birtok(s, u).find((x) => szintje(k(s).t[x]!) < 3 && !k(s).t[x]!.epul); if (p !== undefined && n < 3) { k(s).t[p]!.epul = { mi: 'kovar', kell: 8, kesz: 0 }; n++; } tett(s, u, 'varengedely', 12, 'varengedely'); } hir(s, { f: 'urakEpitenek', n }); },
    (s) => { mind(s, 'csakKiraly', -10); penz(s, 15); },
    (s) => { let n = 0; for (const u of URAK) { if (!k(s).urak[u]!.el || kedv(s, u) < 0) continue; const p = birtok(s, u).find((x) => HAGO_KAPUK.includes(x) && szintje(k(s).t[x]!) < 3 && !k(s).t[x]!.epul); if (p !== undefined) { k(s).t[p]!.epul = { mi: 'kovar', kell: 6, kesz: 0 }; n++; } } mind(s, 'hatarvar', -3); hir(s, { f: 'urakEpitenek', n }); },
  ],
  halics: [
    (s) => { const a = eloSereg(s, k(s).kiraly.sereg); if (a && a.units.length > 2) a.units.splice(-2); penz(s, -10); k(s).kul.halics.viszony = 'ellenseg'; k(s).kul.halics.kedv -= 30; hir(s, { f: 'jaroszlav', fontos: true }); },
    (s) => { penz(s, -10); },
    (s) => { k(s).kul.halics.viszony = 'szovetseg'; k(s).kul.halics.kedv += 25; if (k(s).lany > 0) k(s).lany--; hir(s, { f: 'halicsBeke' }); },
  ],
  lajta: [
    (s) => { const q = k(s), a = eloSereg(s, q.kiraly.sereg), n = a?.units.length ?? 0, nyer = urRng(s).chance(Math.min(.75, .2 + n * .07)); q.kul.ausztria.viszony = 'ellenseg'; if (nyer) { for (const x of [...q.atadva]) if (x.ki === 'ausztria') { s.provinces[x.p]!.owner = KIRALY; q.atadva = q.atadva.filter((y) => y !== x); } hir(s, { f: 'lajtaNyer', fontos: true }); mind(s, 'lajta', 10); } else { if (a) a.units.splice(Math.max(1, Math.ceil(n * .6))); hir(s, { f: 'lajtaVeszt', fontos: true }); } q.urak[FRIGYES]!.el = false; },
    (s) => { penz(s, -25); k(s).kul.ausztria.viszony = 'semleges'; },
    (s) => { const q = k(s); q.kul.cseh.viszony = 'szovetseg'; q.kul.cseh.kedv += 15; q.kul.ausztria.viszony = 'ellenseg'; penz(s, -10); },
  ],
  kunvissza: [
    (s) => { const t = k(s).t[T.Csanád!]!, n = Math.min(35, t.elveszett); t.elveszett -= n; t.otthon += n; mind(s, 'kunVissza', -9); hir(s, { f: 'kunVissza', fontos: true }); },
    (s) => { const t = k(s).t[T.Csanád!]!, n = Math.min(18, t.elveszett); t.elveszett -= n; t.otthon += n; mind(s, 'kunVissza', -3); hir(s, { f: 'kunVissza' }); },
    (s) => { mind(s, 'kunNelkul', 6); },
  ],
  johannita: [
    (s) => { const t = k(s).t[T['Szeben és Barcaság']!]!; if (!k(s).adofizeto && szintje(t) < 3) { t.szint = 3; t.elesett = false; t.epul = null; } mind(s, 'lovagok', -4); hir(s, { f: 'johannitak', fontos: true }); },
    (s) => { const p = HAGO_KAPUK.find((x) => szintje(k(s).t[x]!) < 3 && s.provinces[x]!.owner === KIRALY); penz(s, -25); if (p !== undefined) { const t = k(s).t[p]!; t.szint = 3; t.elesett = false; t.epul = null; hir(s, { f: 'felepult', p, ok: 'kovar' }); } },
    (s) => { mind(s, 'magunk', 6); },
  ],
  ellenajanlat: [
    (s, j) => { const u = k(s).kul[j.orszag!], v = u.kovet!; u.kovet = null; const ad = [...v.ad, j.ad!]; if (ajanlatTilt(s, j.orszag!, v.ker, ad)) { u.kedv -= 4; hir(s, { f: 'kulNem', orszag: j.orszag! }); } else megallapodas(s, j.orszag!, v.ker, ad); },
    (s, j) => { const u = k(s).kul[j.orszag!], v = u.kovet!; u.kovet = null; if (!ajanlatTilt(s, j.orszag!, v.ker, v.ad) && urRng(s).chance(ajanlatEsely(s, j.orszag!, v.ker, v.ad).esely * .8)) megallapodas(s, j.orszag!, v.ker, v.ad); else { u.kedv -= 3; hir(s, { f: 'kulNem', orszag: j.orszag!, fontos: true }); } },
    (s, j) => { k(s).kul[j.orszag!].kovet = null; },
  ],
  igeret: [
    (s, j) => { penz(s, -20); const u = k(s).kul[j.orszag!]; u.tartozol = false; u.kedv += 15; hir(s, { f: 'igeretAllt', orszag: j.orszag! }); },
    (s, j) => { penz(s, -8); k(s).kul[j.orszag!].kedv -= 5; },
    (s, j) => { const u = k(s).kul[j.orszag!]; u.tartozol = false; u.kedv -= 40; u.viszony = 'ellenseg'; for (const x of Object.values(k(s).kul)) x.kedv -= 5; k(s).dontesek.push({ kor: s.turn, mi: `szoszego:${j.orszag}` }); },
  ],
  // tíz éve halt meg Erzsébet, a király húga (1231. november 17.)
  erzsebet: [
    (s) => { penz(s, -15); const l = BEL.filter((p) => !tatarok(s, p).length).sort((a, b) => k(s).t[b]!.rejtve - k(s).t[a]!.rejtve).slice(0, 4); for (const p of l) k(s).t[p]!.raktar++; mind(s, 'kenyer', 4); hir(s, { f: 'kenyer' }); },
    (s) => { k(s).fogadalom = true; mind(s, 'fogadalom', 6); },
    (s) => { k(s).kul.csaszar.kedv += 18; k(s).kul.papa.kedv -= 8; hir(s, { f: 'csaszarLevel', orszag: 'csaszar' }); },
  ],
  fogadalom: [
    (s) => { penz(s, -25); for (const p of BEL.slice().sort((a, b) => k(s).t[b]!.elveszett - k(s).t[a]!.elveszett).slice(0, 4)) { const t = k(s).t[p]!, n = Math.min(t.elveszett, 8); t.elveszett -= n; t.otthon += n; } mind(s, 'ispotaly', 8); k(s).kul.papa.kedv += 15; k(s).fogadalom = false; hir(s, { f: 'ispotaly', fontos: true }); },
    (s) => { penz(s, -10); k(s).kul.papa.kedv += 4; k(s).fogadalom = false; hir(s, { f: 'kapolna' }); },
    (s) => { mind(s, 'szavaszegett', -10); k(s).kul.papa.kedv -= 20; k(s).fogadalom = false; },
  ],
  rosszpenz: [
    (s) => { penz(s, -20); k(s).rontas = 0; mind(s, 'jopenz', 8); k(s).kul.velence.kedv += 8; hir(s, { f: 'jopenz', fontos: true }); },
    (s) => { k(s).rontas = Math.max(0, (k(s).rontas ?? 0) - 1); mind(s, 'idegenpenz', 2); },
    (s) => { penz(s, 20); mind(s, 'rontas', -8); k(s).rontas = Math.min(3, (k(s).rontas ?? 0) + 1); },
  ],
  // ---- 1238–1240: a készülés évei
  level: [(s) => { hisz(s, 6); k(s).kul.papa.kedv += 5; }, (s) => { hisz(s, 14); mind(s, 'parancs', -3); }, (s) => { penz(s, -10); if (!vanTerv(s, 'hirszerzes')) { (k(s).tervek ??= []).push('hirszerzes'); hisz(s, 10); } hir(s, { f: 'julianus' }); }],
  szekek: [(s) => { mind(s, 'szekek', 12); penz(s, -10); }, (s) => { mind(s, 'szekek', -8); penz(s, 12); }, (s) => { for (const u of URAK) tett(s, u, 'szekek', k(s).urak[u]!.rang === 1 ? 10 : -7, 'szekek'); }],
  kunbe: [
    (s) => { kunBejon(s, 5); tett(s, KOTONY, 'befogadtad', 14, 'befogadtad'); mind(s, 'kunBefogad', -7); },
    (s) => { kunBejon(s, 4); tett(s, KOTONY, 'kezesek', -10, 'kezesek'); mind(s, 'kunBefogad', -3); },
    (s) => { mind(s, 'kunNelkul', 8); hir(s, { f: 'kunKivul' }); },
  ],
  foldker: [
    (s) => { penz(s, -8); mind(s, 'ozvegy', 4); k(s).kul.papa.kedv += 4; },
    (s) => { const p = adhatoTart(s)[0]; if (p === undefined) { penz(s, -15); tett(s, KI.nyugat!, 'engedtel', 16, 'engedtel'); return; } s.provinces[p]!.owner = KI.nyugat!; tett(s, KI.nyugat!, 'kerteMegkapta', 30, 'adomany'); for (const u of URAK) if (u !== KI.nyugat) tett(s, u, 'irigyKeres', -3, 'irigyseg'); hir(s, { f: 'adomany', p, ki: KI.nyugat! }); },
    (s) => { penz(s, 18); mind(s, 'kemeny', -7); },
  ],
  vetes: [(s) => { tett(s, KOTONY, 'vetesPer', -14, 'vetesPer'); mind(s, 'vetesParaszt', 5); }, (s) => { tett(s, KOTONY, 'vetesKun', 12, 'vetesKun'); mind(s, 'vetesKun', -8); const t = k(s).t[T.Csanád!]!; t.elelem = Math.max(0, t.elelem - 1); }, (s) => { penz(s, -15); tett(s, KOTONY, 'vetesFizet', 4, 'vetesFizet'); mind(s, 'vetesFizet', 2); }],
  megteres: [(s) => { tett(s, KOTONY, 'komasag', 18, 'komasag'); k(s).kul.papa.kedv += 8; mind(s, 'komasag', -4); }, (s) => { tett(s, KOTONY, 'puspok', 6, 'puspok'); k(s).kul.papa.kedv += 5; }, (s) => { tett(s, KOTONY, 'halogat', -8, 'halogat'); mind(s, 'halogat', 4); }],
  kettore: [
    (s) => { penz(s, -15); for (const p of HAGO_KAPUK) { const t = k(s).t[p]!; t.torlasz = Math.min(2, t.torlasz + 1); } hir(s, { f: 'hagoZarva' }); },
    (s) => { penz(s, -15); for (const p of BEL) if (jobbPart(p) && SZOMSZED[p]!.some((n) => hatar(p, n) === 'duna' && !jobbPart(n))) { const t = k(s).t[p]!; t.orseg = Math.min(3, t.orseg + 1); } },
    (s) => { penz(s, -15); const t = k(s).t[T.Esztergom!]!; t.orseg = 3; t.raktar = Math.min(3, t.raktar + 2); if (!t.kieg.includes('kut')) t.kieg.push('kut'); },
  ],
  so: [(s) => { penz(s, 25); mind(s, 'soAdo', -5); }, (s) => { penz(s, 8); mind(s, 'soRend', 2); }, (s) => { mind(s, 'soNekik', 7); }],
  fegyver: [
    (s) => { penz(s, -20); const a = eloSereg(s, k(s).kiraly.sereg); if (a) a.units.push(...makeUnits('szamszerijasz', 1)); k(s).kul.velence.kedv += 6; },
    (s) => { penz(s, -12); for (const n of ['Pest', 'Esztergom', 'Fehérvár']) { const t = k(s).t[T[n]!]; if (t) t.orseg = Math.min(3, t.orseg + 1); } },
    (s) => { k(s).kul.velence.kedv -= 4; penz(s, 5); },
  ],
  eskutetel: [
    (s) => { hisz(s, 12); mind(s, 'esku', -3); }, (s) => { hisz(s, 20); mind(s, 'kezes', -10); }, (s) => { mind(s, 'szavukra', 6); },
  ],
  kiralyfi: [
    (s) => { penz(s, -8); k(s).t[T['Dalmácia–Horvátország']!]!.orseg = Math.min(3, k(s).t[T['Dalmácia–Horvátország']!]!.orseg + 1); mind(s, 'fiaTenger', -2); },
    (s) => { k(s).kul.ausztria.kedv += 14; tett(s, FRIGYES, 'fiaNala', 12, 'fiaNala'); mind(s, 'fiaFrigyesnel', -7); },
    (s) => { hisz(s, 8); mind(s, 'fiaItt', 8); k(s).t[k(s).kiraly.hol]!.elelem = Math.max(0, k(s).t[k(s).kiraly.hol]!.elelem - 1); },
  ],
  hodolat: [
    (s) => { k(s).kul.csaszar.kedv += 25; k(s).kul.papa.kedv -= 22; mind(s, 'csHodolat', -6); },
    (s) => { k(s).kul.papa.kedv += 18; k(s).kul.csaszar.kedv -= 14; penz(s, 10); },
    (s) => { k(s).kul.papa.kedv -= 5; k(s).kul.csaszar.kedv -= 5; mind(s, 'nemTerdel', 5); },
    (s) => { const e = urRng(s).chance(.5) ? 14 : -14; k(s).kul.papa.kedv += e; k(s).kul.csaszar.kedv += e; hir(s, { f: e > 0 ? 'ketIgenJo' : 'ketIgenRossz', fontos: true }); },
  ],
  kincstar: [
    (s) => { penz(s, 45); k(s).kul.papa.kedv -= 12; tett(s, KI.matyas!, 'beolvaszt', -16, 'beolvaszt'); },
    (s) => { penz(s, -10); k(s).kul.papa.kedv += 8; tett(s, KI.matyas!, 'kimentve', 12, 'kimentve'); },
    (s) => { const t = k(s).t[T.Fehérvár!]!; t.orseg = Math.min(3, t.orseg + 1); mind(s, 'ottmarad', 3); },
  ],
  kompok: [
    (s, j) => { const t = k(s).t[j.p!]!, n = Math.round(t.otthon * .2); t.otthon -= n; t.elveszett += n; for (const p of BEL) if (jobbPart(p) && SZOMSZED[p]!.includes(j.p!)) k(s).t[p]!.orseg = Math.min(3, k(s).t[p]!.orseg + 1); mind(s, 'kompEg', -4); },
    (s, j) => { const t = k(s).t[j.p!]!, n = Math.round(t.otthon * .45); t.otthon -= n; t.rejtve += n; const q = k(s); if (q.dunaOr) { q.dunaRes = true; q.dunaHol = j.p!; if (!q.jelek.some((x) => x.f === 'atkeles')) q.jelek.push({ f: 'atkeles', hol: j.p!, biztos: true }); } mind(s, 'kompVar', 4); },
    (s, j) => { penz(s, -15); const t = k(s).t[j.p!]!, n = Math.round(t.otthon * .25); t.otthon -= n; t.rejtve += n; },
  ],
  // ---- az újjáépítés
  ehinseg: [
    (s) => { penz(s, -30); for (const p of BEL) k(s).t[p]!.elelem = k(s).t[p]!.elelem + 1; mind(s, 'magot', 4); },
    (s) => { mind(s, 'magtarak', -9); for (const p of BEL) { const t = k(s).t[p]!; if (t.dult > 0) t.elelem += 1; } },
    (s) => { for (const p of BEL) { const t = k(s).t[p]!; if (t.dult <= 0) continue; const n = Math.round(t.otthon * .08); t.otthon -= n; t.elveszett += n; } penz(s, 5); },
  ],
  rabok: [
    (s) => { penz(s, -25); for (const p of BEL) { const t = k(s).t[p]!, n = Math.min(3, t.elveszett); t.elveszett -= n; t.otthon += n; } }, (s) => { penz(s, -8); mind(s, 'nemesRab', 9); const t = k(s).t[T.Pest!]!, n = Math.min(2, t.elveszett); t.elveszett -= n; t.otthon += n; }, (s) => { mind(s, 'rabokOtt', -8); },
  ],
  telepes: [
    (s) => { penz(s, -20); for (const p of BEL.filter((x) => k(s).t[x]!.elveszett > 15).slice(0, 5)) { const t = k(s).t[p]!, n = Math.min(7, t.elveszett); t.elveszett -= n; t.otthon += n; } mind(s, 'vendegek', -4); },
    (s) => { for (const p of BEL.filter((x) => k(s).t[x]!.elveszett > 15).slice(0, 3)) { const t = k(s).t[p]!, n = Math.min(4, t.elveszett); t.elveszett -= n; t.otthon += n; } mind(s, 'uraknak', 7); },
    (s) => { penz(s, 10); mind(s, 'csakmieink', 2); },
  ],
  kronika: [(s) => { k(s).kul.papa.kedv += 14; mind(s, 'megirta', -5); }, (s) => { penz(s, -12); k(s).kul.papa.kedv += 5; mind(s, 'szebben', 5); }, (s) => { k(s).kul.papa.kedv -= 12; mind(s, 'elhallgat', 2); }],
  varosjog: [
    (s) => { const t = k(s).t[T.Zágráb!] ?? k(s).t[T.Pest!]!; t.szint = Math.max(t.szint, 2); t.orseg = Math.min(3, t.orseg + 1); penz(s, -10); mind(s, 'varosok', -4); },
    (s) => { penz(s, 30); mind(s, 'varosPenz', -2); }, (s) => { mind(s, 'varosNem', 6); penz(s, -5); },
  ],
  titok1: [(s) => { penz(s, -10); k(s).titok!.nyom = 2; }, (s) => { k(s).titok!.nyom = 1; }, (s) => { titokKar(s); delete k(s).titok; }],
  titok2: [(s) => vadol(s, 0), (s) => vadol(s, 1), (s) => vadol(s, 2), (s) => titokKar(s)],
  // ---- a király esküje és a számonkérése
  eskud: [
    (s) => { k(s).esku = { mi: 0, kor: s.turn, alap: 0 }; tett(s, KOTONY, 'eskuKun', 18, 'eskuKun'); mind(s, 'eskuKunnak', -4); },
    (s) => { k(s).esku = { mi: 1, kor: s.turn, alap: kovarak(s) }; mind(s, 'eskuVar', 7); tett(s, KOTONY, 'eskuNem', -4, 'eskuNem'); },
    (s) => { hisz(s, 5); mind(s, 'eskuNem', -3); tett(s, KOTONY, 'eskuNem', -6, 'eskuNem'); },
  ],
  eskuter: [
    (s) => { penz(s, -25); mind(s, 'eskuBanja', -3); k(s).kul.papa.kedv += 6; k(s).esku = null; },
    (s) => { mind(s, 'eskuKenyszer', -10); tett(s, KOTONY, 'eskuKenyszer', -15, 'eskuKenyszer'); k(s).esku = null; },
    (s) => { penz(s, -10); if (papaVan(s)) { k(s).kul.papa.kedv -= 10; mind(s, 'eskuOldas', -1); hir(s, { f: 'eskuOldva' }); } else { mind(s, 'eskuOldas', -7); hir(s, { f: 'eskuNincsPapa' }); } k(s).esku = null; },
  ],
  ketur: [
    (s) => { const p = k(s).kul.papa, c = k(s).kul.csaszar; penz(s, -12); if (urRng(s).chance(keturEsely(s))) { k(s).egyhazBeke = true; p.kedv += 12; c.kedv += 12; hir(s, { f: 'keturBeke', fontos: true }); } else { p.kedv -= 6; c.kedv -= 6; hir(s, { f: 'keturNem' }); } },
    (s) => { k(s).kul.papa.kedv += 16; k(s).kul.csaszar.kedv -= 14; mind(s, 'keturPapa', 2); },
    (s) => { k(s).kul.csaszar.kedv += 16; k(s).kul.papa.kedv -= 14; mind(s, 'keturCsaszar', -2); },
  ],
  // ---- a háború
  haditanacs: [
    (s) => { k(s).allas = 'roham'; tett(s, KI.ugrin!, 'haditanacs', 12, 'haditanacs'); tett(s, KI.kalman!, 'haditanacs', -6, 'haditanacs'); hisz(s, 4); },
    (s) => { k(s).allas = 'orseg'; tett(s, KI.kalman!, 'haditanacs', 8, 'haditanacs'); tett(s, KI.ugrin!, 'haditanacs', -8, 'haditanacs'); },
    (s) => { penz(s, -15); for (const p of BEL) if (jobbPart(p) && SZOMSZED[p]!.some((n) => hatar(p, n) === 'duna' && !jobbPart(n))) { const t = k(s).t[p]!; t.orseg = Math.min(3, t.orseg + 1); } tett(s, KI.matyas!, 'haditanacs', 8, 'haditanacs'); tett(s, KI.ugrin!, 'haditanacs', -14, 'haditanacs'); tett(s, KI.kalman!, 'haditanacs', -3, 'haditanacs'); },
    (s) => { for (const p of BEL.filter((x) => !jobbPart(x) && !tatarok(s, x).length && k(s).t[x]!.szint > 0 && k(s).t[x]!.orseg < 3).sort((x, y) => k(s).t[y]!.szint - k(s).t[x]!.szint || x - y).slice(0, 5)) k(s).t[p]!.orseg++; tett(s, KI.ugrin!, 'haditanacs', -10, 'haditanacs'); tett(s, KI.kalman!, 'haditanacs', -6, 'haditanacs'); hisz(s, -8); },
  ],
  rusz: [
    (s, j) => { const q = k(s), o = q.horda.oszlopok.find((x) => x.hol === j.p) ?? q.horda.oszlopok[0]!, a = eloSereg(s, o.fo); hisz(s, 3); q.allas = 'orseg'; q.latja[j.p!] = s.turn + 1; if (urRng(s).chance(.75)) { if (a && a.units.length > 1) a.units.pop(); hir(s, { f: 'ruszIgaz', p: q.kiraly.hol, fontos: true }); } else { q.horda.kiralyTudas = { hol: q.kiraly.hol, kor: s.turn }; hir(s, { f: 'ruszHamis', fontos: true }); } },
    (s) => { const a = eloSereg(s, k(s).kiraly.sereg); if (urRng(s).chance(.75)) { if (a && a.units.length > 1) a.units.pop(); hir(s, { f: 'ruszMegis', p: k(s).kiraly.hol, fontos: true }); } },
    (s, j) => { k(s).latja[j.p!] = s.turn + 1; k(s).allas = 'orseg'; const t = k(s).t[k(s).kiraly.hol]!; t.orseg = Math.min(3, t.orseg + 1); mind(s, 'ovatos', -4); },
  ],
  pereg: [
    (s, j) => { const t = k(s).t[j.p!]!; penz(s, -15); t.orseg = Math.min(3, t.orseg + 1); const n = Math.round(t.otthon * .35); t.otthon -= n; t.rejtve += n; t.raktar++; },
    (s, j) => { const t = k(s).t[j.p!]!, n = Math.round(t.otthon * .7); t.otthon -= n; t.rejtve += n; },
    (s, j) => { const t = k(s).t[j.p!]!, n = Math.round(t.otthon * .25); t.otthon -= n; t.elveszett += n; hir(s, { f: 'peregElesett', p: j.p!, fontos: true }); },
  ],
  // ---- ami maradt
  uthaza: [
    (s) => { penz(s, -10); for (const p of BEL.slice().sort((a, b) => k(s).t[b]!.elveszett - k(s).t[a]!.elveszett).slice(0, 4)) { const t = k(s).t[p]!, n = Math.min(6, t.elveszett); t.elveszett -= n; t.otthon += n; t.elelem = Math.min(3, t.elelem + 1); } mind(s, 'velukvolt', 4); },
    (s) => { penz(s, 15); mind(s, 'egyenesen', -3); },
    (s) => { for (const p of BEL) { const t = k(s).t[p]!; if (t.dult > 0) t.elelem = Math.min(3, t.elelem + 1); } mind(s, 'rend', -5); },
  ],
  margit: [(s) => { k(s).kul.papa.kedv += 15; mind(s, 'margitfogadalom', 4); }, (s) => { k(s).kul.cseh.kedv += 20; k(s).kul.cseh.viszony = 'szovetseg'; k(s).kul.papa.kedv -= 15; }, (s) => { k(s).kul.papa.kedv -= 5; penz(s, 5); }],
  gyoztesar: [(s) => { penz(s, -25); mind(s, 'gyoztesar', 10); }, (s) => { const p = adhatoTart(s)[0]; if (p !== undefined) { s.provinces[p]!.owner = KI.nyugat!; hir(s, { f: 'adomany', p, ki: KI.nyugat! }); } tett(s, KI.nyugat!, 'gyoztesFold', 30, 'adomany'); }, (s) => { mind(s, 'gyoztesar', -10); }],
  kunhos: [(s) => { tett(s, KOTONY, 'kunhos', 20, 'kunhos'); mind(s, 'kunhos', -6); }, (s) => { penz(s, -15); tett(s, KOTONY, 'kunhos', 10, 'kunhos'); }, (s) => { tett(s, KOTONY, 'kunhos', -20, 'kunhos'); mind(s, 'kunhos', 5); }],
  budahegy: [
    (s) => { penz(s, -30); const t = k(s).t[T.Pest!]!; if (k(s).adofizeto) { hir(s, { f: 'kanNemEngedi' }); return; } t.szint = Math.max(3, t.szint); t.elesett = false; t.epul = null; t.orseg = Math.max(2, t.orseg); hir(s, { f: 'budavara', p: T.Pest!, fontos: true }); },
    (s) => { penz(s, -10); const t = k(s).t[T.Pest!]!, n = Math.min(18, t.elveszett); t.elveszett -= n; t.otthon += n; hir(s, { f: 'pestVendeg' }); },
    (s) => { mind(s, 'alloVaros', 3); },
  ],
  hainburg: [
    (s, j) => { const q = k(s); s.players[KIRALY]!.gold = 0; for (const n of ['Győr–Moson', 'Sopron', 'Vas']) { const p = T[n]!; if (j.orszag === 'ausztria' && s.provinces[p]!.owner !== FRIGYES && !tatarok(s, p).length) { s.provinces[p]!.owner = FRIGYES; q.atadva.push({ p, ki: 'ausztria', vegleg: false }); } } mind(s, 'zalogban', -8); menekul(s); hir(s, { f: 'kiengedtek', p: q.kiraly.hol, orszag: j.orszag!, fontos: true }); },
    (s, j) => { s.players[KIRALY]!.gold = Math.floor(s.players[KIRALY]!.gold / 2); k(s).kul[j.orszag!].kedv -= 10; k(s).kul[j.orszag!].tartozol = true; menekul(s); hir(s, { f: 'kiengedtek', p: k(s).kiraly.hol, orszag: j.orszag!, fontos: true }); },
    (s, j) => { if (urRng(s).chance(.35)) { k(s).kiraly.szabad = false; hir(s, { f: 'elfogtak', p: k(s).kiraly.hol, ki: KIRALY, fontos: true }); } else { menekul(s); k(s).kul[j.orszag!].viszony = 'ellenseg'; hir(s, { f: 'kisiklott', p: k(s).kiraly.hol, honnan: j.p!, ki: KIRALY, fontos: true }); } },
  ],
};
/** Mekkora eséllyel hallgat rád a pápa és a császár? A felület is ezt írja ki. JÁTÉKRAJZ. */
export const keturEsely = (s: GameState): number => clamp(.22 + (k(s).kul.papa.kedv + k(s).kul.csaszar.kedv) * .004, .08, .7);
/** Hány új kővárat ígért a király az eskü szerint, és mikorra. */
export const ESKU_VAR = 3, ESKU_VARKOR = 19, ESKU_KUNKOR = 16;
function eskuKor(s: GameState): void {
  const q = k(s), e = q.esku; if (!e || q.jelenetek.some((j) => j.id === 'eskuter')) return;
  const all = (): void => { q.esku = null; mind(s, 'eskuAllt', 8); if (e.mi === 0) tett(s, KOTONY, 'eskuAllt', 15, 'eskuAllt'); q.dontesek.push({ kor: s.turn, mi: 'eskuAllt' }); hir(s, { f: 'eskuAllt', fontos: true }); };
  if (e.mi === 0) { if (!q.urak[KOTONY]!.el) { q.esku = null; return; } const itt_ = q.kunok === 'vendeg' || q.kunok === 'veled'; if (itt_ && s.turn >= ESKU_KUNKOR) return all(); if (itt_) return; }
  else { if (s.turn < ESKU_VARKOR) return; if (kovarak(s) >= e.alap + ESKU_VAR) return all(); }
  if (q.jelenetek.length < 2) q.jelenetek.push({ id: 'eskuter' });
}
/** Menedékről hazatérve a tatártól legtávolabbi királyi földön bukkan fel. */
function menekul(s: GameState): void {
  const q = k(s), had = Object.values(s.armies).filter((a) => a.owner === KI.tatar).map((a) => a.province), tav = (p: number): number => Math.min(20, ...had.map((h) => tatarTav(s, h, p))), l = BEL.filter((p) => !tatarok(s, p).length); if (!l.length) return;
  q.kiraly.hol = l.reduce((a, b) => (tav(b) + (jobbPart(b) ? 1 : 0) > tav(a) + (jobbPart(a) ? 1 : 0) ? b : a)); const a = eloSereg(s, q.kiraly.sereg); if (a) a.province = q.kiraly.hol; q.horda.kiralyTudas = null;
}
export function valasztJelenet(s: GameState, n: number): void {
  const q = k(s), j = q.jelenetek.shift()!; q.lezajlott.push(`${j.id}:${n}`); q.dontesek.push({ kor: s.turn, mi: `${j.id}:${n}`, ...(j.ki === undefined ? {} : { ki: j.ki }), ...(j.orszag === undefined ? {} : { orszag: j.orszag }) });
  VALASZOK[j.id][n]!(s, j);
}
/** Mi vár a játékosra a kör elején? Csak az, aminek a helyzet megágyazott. */
export function ujJelenetek(s: GameState): void {
  const q = k(s), volt = (id: JelenetId): boolean => q.lezajlott.some((x) => x.startsWith(`${id}:`)) || q.jelenetek.some((j) => j.id === id), be = (id: JelenetId): void => { if (!volt(id) && q.jelenetek.length < 2) q.jelenetek.push({ id }); };
  const bennVan = q.horda.oszlopok.some((o) => { const a = eloSereg(s, o.fo); return a !== null && q.t[a.province]!.dult > 0; }), kozel = SZOMSZED[q.kiraly.hol]!.some((p) => tatarok(s, p).length);
  if (s.turn < 1) { const kun = q.kunok === 'vendeg'; if (s.turn === -4) { be('szekek'); be('so'); } if (s.turn === -3) { be('kunbe'); be('fegyver'); } if (s.turn === -2) { be('foldker'); if (kun) be('vetes'); } if (s.turn === -1 && kun) be('megteres'); if (s.turn === -1) { const r = urRng(s); q.titok = { mi: r.int(kun ? 3 : 2) as 0 | 1 | 2, ki: r.int(3) as 0 | 1 | 2, nyom: 0 }; if (!kun) q.titok.mi++; be('titok1'); } if (s.turn === 0) { be('kettore'); be('eskutetel'); } }
  eskuKor(s); if (s.turn === 1) be('tanacs'); if (s.turn === 1 && q.titok?.nyom) be('titok2');
  if (s.turn === 2 && (q.kunok === 'vendeg' || q.kunok === 'veled')) be('kunok'); if (s.turn === 2 && q.kunok === 'vendeg') be('eskud');
  if (s.turn === 3) { be('kijev'); const d = q.urak[KI.denes!]!; if (d.el && d.sereg === null && otthona(s, KI.denes!) === T['Ung–Borsova']) be('denes'); }
  if (s.turn >= 4 && fazis(s) === 'haboru' && s.turn <= 9 && db(kiralyiHad(s)) >= 6 && !q.csata) be('haditanacs');
  if (s.turn >= 4 && bennVan) { if (q.kunok === 'vendeg' || q.kunok === 'veled') be('pest'); be('szokott'); }
  if (s.turn >= 4 && kozel && kiralyiHad(s).some((a) => a.owner === KI.ugrin) && db(kiralyiHad(s)) > 2) be('ugrin');
  if (s.turn >= 5 && s.turn <= 9 && q.csatak > 0 && q.kul.ausztria.viszony === 'semleges' && !q.kul.ausztria.kovet) be('frigyes');
  if (q.kovetKor !== null && q.kovetKor <= s.turn && fazis(s) === 'haboru') { q.kovetKor = null; q.jelenetek.push({ id: 'kan' }); }
  if (fazis(s) === 'haboru' && bennVan) { if (s.turn >= 5) be('kiralyfi'); if (s.turn >= 6) be('hodolat'); if (s.turn >= 7 && s.turn < 10) be('ketur'); if (s.turn >= 7 && s.provinces[T.Fehérvár!]!.owner === KIRALY && !tatarok(s, T.Fehérvár!).length) be('kincstar'); if (s.turn >= 7 && s.turn < q.jegTol && !volt('kompok') && q.jelenetek.length < 2) { const p = BEL.find((x) => !jobbPart(x) && q.t[x]!.otthon > 20 && SZOMSZED[x]!.some((n) => hatar(x, n) === 'duna' && BEL.includes(n)) && SZOMSZED[x]!.some((n) => tatarok(s, n).length)); if (p !== undefined) q.jelenetek.push({ id: 'kompok', p }); } }
  if (s.turn === 8 && BEL.some((p) => !jobbPart(p) && q.t[p]!.dult > 0)) be('menekultek');
  { const o = q.horda.oszlopok.find((x) => eloSereg(s, x.fo) && SZOMSZED[q.kiraly.hol]!.includes(x.hol) && q.t[x.hol]!.dult > 0); if (s.turn >= 4 && fazis(s) === 'haboru' && o && db(kiralyiHad(s)) >= 5 && !volt('rusz') && q.jelenetek.length < 2) q.jelenetek.push({ id: 'rusz', p: o.hol }); }
  if (s.turn === 9 && fazis(s) === 'haboru') { const p = BEL.filter((x) => q.t[x]!.dult > 0 && q.t[x]!.otthon > 20).sort((a, b) => q.t[b]!.otthon - q.t[a]!.otthon)[0]; if (p !== undefined && !volt('pereg') && q.jelenetek.length < 2) q.jelenetek.push({ id: 'pereg', p }); }
  if (s.turn === 10 && fazis(s) === 'haboru') be('erzsebet');
  if (s.turn === 11 && fazis(s) === 'haboru') be('jeg');
  if (s.turn >= 12 && fazis(s) === 'haboru' && q.kiraly.hol === T['Dalmácia–Horvátország'] && SZOMSZED[q.kiraly.hol]!.some((p) => tatarok(s, p).length)) be('sziget');
  if (fazis(s) === 'epit') {
    if (s.turn >= 17 && q.fogadalom) be('fogadalom'); if (s.turn >= 18 && q.rontas) be('rosszpenz');
    if (s.turn === 15 && q.haboru && q.haboru.nep < 90) be('uthaza'); { const gy = q.haboru && ['megallitva', 'dunaTart', 'tiszaTart', 'karpatTart', 'megmaradt'].includes(q.haboru.kimenet); if (gy && s.turn === 15) be('gyoztesar'); if (gy && s.turn === 16 && q.urak[KOTONY]?.el && ['veled', 'vendeg'].includes(q.kunok)) be('kunhos'); } if (s.turn === 17) be('margit');
    if (s.turn === 16) { be('hazater'); be('varurak'); } if (s.turn >= 18) be('halics'); if (s.turn === 19 && q.urak[FRIGYES]!.el) be('lajta'); if (s.turn === 20) { if (q.kunok !== 'veled' && q.kunok !== 'vendeg' && q.kunok !== 'kivul') be('kunvissza'); be('johannita'); }
    if (s.turn === 17 || s.turn === 19) for (const [o, u] of Object.entries(q.kul)) if (u.tartozol && q.jelenetek.length < 2) q.jelenetek.push({ id: 'igeret', orszag: o as keyof typeof q.kul });
  }
  if (fazis(s) === 'epit') { const puszta = BEL.some((p) => q.t[p]!.elveszett > 15); if (s.turn >= 14 && puszta) be('ehinseg'); if (s.turn >= 16 && puszta) be('rabok'); if (s.turn >= 17) be('varosjog'); if (s.turn >= 18) be('budahegy'); if (s.turn >= 18 && puszta) be('telepes'); if (s.turn >= 19 && puszta) be('kronika'); }
  // a nagyuraknak saját akaratuk van: kérnek, és számon tartják a választ
  if (q.jelenetek.length < 1 && s.turn !== 1) {
    const rng = urRng(s), n = q.lezajlott.filter((x) => x.startsWith('keres:')).length; if (n < (q.kezdet ? 6 : 4) && rng.chance(fazis(s) === 'haboru' ? .22 : .5)) {
      const l = URAK.filter((u) => q.urak[u]!.el && q.utolsoKero !== u); if (l.length) { const ki = rng.pickWeighted(l, (u) => (kedv(s, u) < 10 ? 3 : 1)), fold = BEL.filter((p) => s.provinces[p]!.owner === KIRALY && !NEM_ADHATO.includes(p) && !tatarok(s, p).length && SZOMSZED[p]!.some((m) => s.provinces[m]!.owner === ki)); q.utolsoKero = ki; q.jelenetek.push({ id: 'keres', ki, ...(fold.length && rng.chance(.6) ? { n: 0, p: rng.pick(fold) } : { n: 1 }) }); }
    }
  }
}
