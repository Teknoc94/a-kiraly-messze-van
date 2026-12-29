// SPDX-License-Identifier: AGPL-3.0-only
/** A szomszédok és a távoli hatalmak: mit akarnak, mit adnak, mikor ér ide, és betartják-e. Kik ők: docs/t1_kiegeszites.md, kutatas/tatar_esemenyek.md 2. rész. Minden szám JÁTÉKRAJZ. */
import { clamp, makeUnits, newArmy } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { BEL, FRIGYES, KIRALY, NEM_ADHATO, SZOMSZED, T, TARTOMANYOK, URAK, hatar, korAdat } from './adat';
import { urRng } from './harc';
import { eloSereg, evszak, fazis, hir, k, kedv, korona, tatarok, tett } from './szabaly';
import type { Ad, AdId, KerId, Kul, OrszagId } from './tipus';

export interface OrszagAdat { id: OrszagId; tart: string | null; lon: number; lat: number; ero: number; kedv: number; felelem: number; tav: number; megbizhato: number; kedvel: Partial<Record<AdId, number>>; adhat: KerId[]; szin: string }
/** `tart`: melyik mező a térképen; akinek nincs, az a térkép szélén jelenik meg. `megbizhato`: milyen gyakran küldi, amit ígért. `tav`: rövid háborús körökben ennyi kör a követ útja. */
export const ORSZAGOK: OrszagAdat[] = [
  { id: 'ausztria', tart: 'Ausztria', lon: 16.0, lat: 48.25, ero: 3, kedv: -15, felelem: 30, tav: 1, megbizhato: .55, kedvel: { zalog: 1.5, fold: 1.5, penz: 1 }, adhat: ['sereg', 'lovagok', 'szamszerij', 'menedek', 'nepmenedek', 'atvonulas', 'nemtamad'], szin: '#a8434a' },
  { id: 'cseh', tart: 'Csehország', lon: 15.2, lat: 49.75, ero: 4, kedv: 0, felelem: 45, tav: 2, megbizhato: .6, kedvel: { hazassag: 1.2, kesobb: 1.2, fold: .7, zalog: .7 }, adhat: ['sereg', 'lovagok', 'szamszerij', 'menedek', 'nepmenedek', 'atvonulas', 'nemtamad'], szin: '#8a7fb0' },
  { id: 'lengyel', tart: 'Kis-Lengyelország', lon: 19.9, lat: 50.25, ero: 3, kedv: 25, felelem: 80, tav: 2, megbizhato: .35, kedvel: { kesobb: 1.4, hazassag: 1.3, penz: .8 }, adhat: ['sereg', 'lovagok', 'gabona', 'menedek', 'nepmenedek', 'atvonulas'], szin: '#b5774f' },
  { id: 'halics', tart: 'Halics–Volhínia', lon: 24.6, lat: 49.2, ero: 2, kedv: -20, felelem: 95, tav: 2, megbizhato: .4, kedvel: { hazassag: 1.5, kesobb: 1.1, penz: 1 }, adhat: ['sereg', 'menedek', 'atvonulas', 'nemtamad'], szin: '#5f8f7a' },
  { id: 'velence', tart: 'Velence', lon: 12.6, lat: 45.75, ero: 2, kedv: -10, felelem: 10, tav: 2, megbizhato: .8, kedvel: { penz: 1.4, kereskedelem: 1.7, fold: 1.1, zalog: 1.1 }, adhat: ['szamszerij', 'penz', 'gabona', 'menedek', 'nemtamad'], szin: '#c49a45' },
  { id: 'szerbia', tart: 'Szerbia', lon: 20.6, lat: 43.3, ero: 2, kedv: 0, felelem: 35, tav: 2, megbizhato: .6, kedvel: { penz: 1.2, hazassag: 1.2 }, adhat: ['sereg', 'gabona', 'menedek', 'nepmenedek', 'nemtamad'], szin: '#7a8f55' },
  { id: 'bulgaria', tart: 'Bulgária', lon: 25.4, lat: 43.2, ero: 3, kedv: 10, felelem: 50, tav: 2, megbizhato: .5, kedvel: { hazassag: 1.3, penz: 1, zalog: .8 }, adhat: ['sereg', 'gabona', 'menedek', 'nemtamad'], szin: '#6d86a8' },
  { id: 'bosznia', tart: 'Boszniai bánság', lon: 18.0, lat: 44.2, ero: 2, kedv: -5, felelem: 25, tav: 1, megbizhato: .6, kedvel: { penz: 1.1, kesobb: 1.2, kereskedelem: 1.1 }, adhat: ['sereg', 'menedek', 'nepmenedek', 'nemtamad'], szin: '#9a7d5e' },
  { id: 'papa', tart: null, lon: 12.5, lat: 41.9, ero: 1, kedv: 15, felelem: 25, tav: 3, megbizhato: .2, kedvel: { huberesku: .8, kesobb: 1, penz: .7 }, adhat: ['penz', 'lovagok', 'nemtamad'], szin: '#d6c06a' },
  { id: 'csaszar', tart: null, lon: 9.5, lat: 49.5, ero: 5, kedv: 0, felelem: 30, tav: 3, megbizhato: .15, kedvel: { huberesku: 1.6, hazassag: .8 }, adhat: ['sereg', 'lovagok', 'szamszerij', 'penz'], szin: '#c7a13a' },
];
export const ORSZAG = Object.fromEntries(ORSZAGOK.map((o) => [o.id, o])) as Record<OrszagId, OrszagAdat>;
/** Mennyibe kerül neki a kérésed, és mennyit ér neki, amit adsz. */
export const KER_AR: Record<KerId, number> = { sereg: .42, lovagok: .5, szamszerij: .3, penz: .34, gabona: .22, menedek: .1, nepmenedek: .2, atvonulas: .08, nemtamad: .16 };
export const AD_ERTEK: Record<AdId, number> = { penz: .2, zalog: .3, fold: .45, hazassag: .26, kereskedelem: .22, huberesku: .36, kesobb: .16 };
export const AD_PENZ = 20, HADKER: KerId[] = ['sereg', 'lovagok', 'szamszerij'];

export const kulKedv = (s: GameState, o: OrszagId): number => clamp(k(s).kul[o].kedv + (o === 'ausztria' ? kedv(s, FRIGYES) : 0), -100, 100);
/** Van-e most kitől kérni? 1241 augusztusától 1243-ig üres a pápai szék (rövid megszakítással); Henrik Legnicánál elesik. */
export const papaVan = (s: GameState): boolean => s.turn < 10 || s.turn >= 16;
export const lengyelVan = (s: GameState): boolean => s.turn < 7 || fazis(s) === 'epit';
export const kulKezdet = (): Record<OrszagId, Kul> => Object.fromEntries(ORSZAGOK.map((o) => [o.id, { kedv: o.id === 'ausztria' ? 0 : o.kedv, felelem: o.felelem, ero: o.ero, viszony: 'semleges', kovet: null, jon: [], menedek: false, bekes: false, atvonulas: false, tartozol: false, naplo: [] }])) as unknown as Record<OrszagId, Kul>;
/** Hol jön be, és onnan mennyi idő, míg ideér. */
export const ideer = (s: GameState, o: OrszagId): number => (evszak(s) || korAdat(s.turn).tempo >= 4 ? 1 : Math.max(1, ORSZAG[o].tav - (k(s).kul.ausztria.atvonulas && ['cseh', 'csaszar'].includes(o) ? 1 : 0)));

export interface Ok { id: string; n: number }
/** Mennyire valószínű az igen, és miért? Ezt a játékos is látja, tételesen, küldés előtt. */
export function ajanlatEsely(s: GameState, o: OrszagId, ker: KerId[], ad: Ad[]): { esely: number; okok: Ok[] } {
  const a = ORSZAG[o], u = k(s).kul[o], okok: Ok[] = [{ id: 'alap', n: .34 }, { id: 'kedv', n: kulKedv(s, o) * .0045 }];
  for (const x of ker) okok.push({ id: `k_${x}`, n: -KER_AR[x] }); for (const x of ad) okok.push({ id: `a_${x.f}`, n: AD_ERTEK[x.f] * (a.kedvel[x.f] ?? .6) });
  if (ker.some((x) => HADKER.includes(x))) { if (u.felelem >= 60) okok.push({ id: 'magaFel', n: -.004 * (u.felelem - 40) }); else if (fazis(s) !== 'epit' && u.felelem >= 30) okok.push({ id: 'kozosVeszely', n: .1 }); if (u.jon.length || k(s).segedhad.some((x) => x.ki === o)) okok.push({ id: 'marKuldott', n: -.3 }); }
  if (k(s).egyhazBeke && (o === 'csaszar' || o === 'papa')) okok.push({ id: 'egyhazBeke', n: .15 }); else if (o === 'csaszar' && ['szovetseg'].includes(k(s).kul.papa.viszony)) okok.push({ id: 'papaval', n: -.2 }); else if (o === 'papa' && k(s).kul.csaszar.viszony === 'szovetseg') okok.push({ id: 'csaszarral', n: -.25 });
  if (u.tartozol) okok.push({ id: 'tartozol', n: -.2 });
  return { esely: clamp(okok.reduce((n, x) => n + x.n, 0), .03, .92), okok: okok.map((x) => ({ ...x, n: Math.round(x.n * 100) })).filter((x) => x.n !== 0) };
}
/** Miért nem küldheted el így? */
export function ajanlatTilt(s: GameState, o: OrszagId, ker: KerId[], ad: Ad[]): string | null {
  const q = k(s), a = ORSZAG[o], u = q.kul[o]; if (!a || !u) return 'k.nincsIlyen';
  if (o === 'papa' && !papaVan(s)) return 'k.nincsPapa'; if (o === 'lengyel' && !lengyelVan(s)) return 'k.henrikElesett'; if (u.kovet) return 'k.kovetUton'; if (u.viszony === 'ellenseg' && ker.some((x) => x !== 'nemtamad')) return 'k.ellenseg';
  if (!ker.length) return 'k.nincsKeres'; if (ker.some((x) => !a.adhat.includes(x)) || new Set(ker).size !== ker.length || new Set(ad.map((x) => x.f)).size !== ad.length) return 'k.nincsIlyen'; if (ker.length > 3) return 'k.sokKeres';
  if (fazis(s) === 'epit' && ker.some((x) => ['menedek', 'nepmenedek'].includes(x))) return 'k.beke';
  if (s.turn < 1 && ker.some((x) => HADKER.includes(x) || ['menedek', 'nepmenedek'].includes(x))) return 'k.megBeke';
  if (ad.some((x) => x.f === 'penz') && s.players[KIRALY]!.gold < AD_PENZ + 5) return 'k.nincsPenz'; if (ad.some((x) => x.f === 'hazassag') && q.lany < 1) return 'k.nincsLany';
  for (const x of ad) if (x.f === 'zalog' || x.f === 'fold') { const p = x.tart; if (p === undefined || !BEL.includes(p) || s.provinces[p]!.owner !== KIRALY) return 'k.nemTied'; if (NEM_ADHATO.includes(p)) return 'k.szekhely'; if ((korona(s).enyem - 1) * 6 < korona(s).mind) return 'k.nincsKiraly'; if (tatarok(s, p).length) return 'k.tatarVanOtt'; }
  return null;
}
/** Mely tartományát adhatná oda? */
export const adhatoTart = (s: GameState): number[] => BEL.filter((p) => s.provinces[p]!.owner === KIRALY && !NEM_ADHATO.includes(p) && !tatarok(s, p).length);

function teljesit(s: GameState, o: OrszagId, ad: Ad[]): void {
  const q = k(s), u = q.kul[o];
  for (const x of ad) switch (x.f) {
    case 'penz': s.players[KIRALY]!.gold = Math.max(0, s.players[KIRALY]!.gold - AD_PENZ); break;
    case 'zalog': case 'fold': {
      const p = x.tart!; if (s.provinces[p]!.owner !== KIRALY) break; s.provinces[p]!.owner = o === 'ausztria' ? FRIGYES : -1; q.atadva.push({ p, ki: o, vegleg: x.f === 'fold' });
      for (const r of URAK) tett(s, r, `atad-${p}`, x.f === 'fold' ? -12 : -7, 'atadott'); hir(s, { f: x.f === 'fold' ? 'foldAtadva' : 'zalogAdva', p, orszag: o }); break;
    }
    case 'hazassag': q.lany--; u.kedv += 20; break;
    case 'kereskedelem': q.vamKedv++; break;
    case 'huberesku': for (const r of URAK) tett(s, r, 'huberes', -12, 'huberes'); q.dontesek.push({ kor: s.turn, mi: `huberes:${o}` }); break;
    case 'kesobb': u.tartozol = true; break;
  }
}
/** Igent mondott: elveszi, amit kap, és elindítja, amit ígért. */
export function megallapodas(s: GameState, o: OrszagId, ker: KerId[], ad: Ad[]): void {
  const q = k(s), u = q.kul[o], rng = urRng(s), a = ORSZAG[o]; teljesit(s, o, ad); u.viszony = 'szovetseg'; u.kedv += 6; u.naplo.push({ kor: s.turn, f: 'igen' }); q.dontesek.push({ kor: s.turn, mi: `szovetseg:${o}` });
  if (ker.includes('menedek')) u.menedek = true; if (ker.includes('nemtamad')) u.bekes = true; if (ker.includes('atvonulas')) u.atvonulas = true;
  const had = ker.filter((x) => HADKER.includes(x)), igert = had.length * 2, targy = ker.filter((x) => x === 'penz' || x === 'gabona' || x === 'nepmenedek');
  if (igert || targy.length) {
    // betartja? Az ígéretnél kevesebb is jöhet, késhet is, vagy semmi
    const bizt = clamp(a.megbizhato + kulKedv(s, o) * .002 - (u.felelem >= 80 ? .15 : 0), .05, .9), hu = rng.chance(bizt), keses = hu || rng.chance(.5) ? 0 : 1, valodi = hu ? igert : rng.chance(.55) ? Math.floor(igert / 2) : 0;
    u.jon.push({ kor: s.turn + ideer(s, o) + keses, ker: [...had, ...targy], igert, valodi: Math.min(u.ero, valodi) });
  }
  hir(s, { f: 'kulIgen', orszag: o, fontos: true });
}
function megerkezik(s: GameState, o: OrszagId, j: Kul['jon'][number]): void {
  const q = k(s), u = q.kul[o];
  if (j.ker.includes('penz')) { s.players[KIRALY]!.gold += j.igert && !j.valodi ? 10 : 30; hir(s, { f: 'kulPenz', orszag: o }); }
  if (j.ker.includes('gabona')) { for (const p of BEL) { const t = q.t[p]!; if (s.provinces[p]!.owner === KIRALY && !tatarok(s, p).length) t.elelem = Math.min(3, t.elelem + 1); } hir(s, { f: 'kulGabona', orszag: o }); }
  if (j.ker.includes('nepmenedek')) { for (const p of BEL) { const t = q.t[p]!, n = Math.round(t.otthon * .15); if ([p, ...SZOMSZED[p]!].some((x) => tatarok(s, x).length) || SZOMSZED[p]!.includes(T[ORSZAG[o].tart ?? ''] ?? -1)) { t.otthon -= n; t.rejtve += n; } } hir(s, { f: 'kulNep', orszag: o }); }
  if (!j.igert) return;
  if (!j.valodi) { u.kedv -= 5; u.naplo.push({ kor: s.turn, f: 'nemKuldott' }); hir(s, { f: 'kulNemJott', orszag: o, n: j.igert, fontos: true }); return; }
  const h = q.kiraly.hol, uj = [...(j.ker.includes('lovagok') || j.ker.includes('sereg') ? makeUnits('knights', Math.ceil(j.valodi / 2)) : []), ...(j.ker.includes('szamszerij') ? makeUnits('szamszerijasz', 1) : [])]; while (uj.length < j.valodi) uj.push(...makeUnits('riders', 1)); uj.length = j.valodi;
  const sajat = eloSereg(s, q.kiraly.sereg); if (sajat) sajat.units.push(...uj); else q.kiraly.sereg = newArmy(s, KIRALY, h, uj).id;
  q.segedhad.push({ ki: o, db: j.valodi, meddig: s.turn + (evszak(s) ? 2 : 4) }); u.ero -= j.valodi; u.naplo.push({ kor: s.turn, f: j.valodi < j.igert ? 'kevesebb' : 'kuldott' }); hir(s, { f: j.valodi < j.igert ? 'kulKevesebb' : 'kulMegjott', orszag: o, n: j.valodi, m: j.igert, p: h, fontos: true });
}
const kulPart = (s: GameState): number => BEL.filter((p) => tatarok(s, p).length).length;
/** Kör végén, a körváltás után: válaszok, érkezők, hazatérők, hátbatámadás. */
export function kulKor(s: GameState): void {
  const q = k(s), rng = urRng(s);
  for (const a of ORSZAGOK) {
    const u = q.kul[a.id], ajto = a.tart ? T[a.tart]! : -1;
    if (ajto >= 0 && fazis(s) === 'haboru') { if (tatarok(s, ajto).length) u.felelem = Math.min(100, u.felelem + 25); else if (SZOMSZED[ajto]!.some((p) => tatarok(s, p).length)) u.felelem = Math.min(100, u.felelem + 10); }
    if (a.id === 'lengyel' && s.turn === 7) { u.ero = Math.min(u.ero, 1); u.jon = []; if (u.kovet) u.kovet = null; hir(s, { f: 'henrik', fontos: true }); }
    if (a.id === 'papa' && s.turn === 10) { u.jon = []; if (u.kovet) u.kovet = null; hir(s, { f: 'papaMeghalt', fontos: true }); }
    if (u.kovet && u.kovet.kor <= s.turn) {
      const aj = u.kovet, e = ajanlatEsely(s, a.id, aj.ker, aj.ad).esely; u.kovet = null;
      if (ajanlatTilt(s, a.id, aj.ker, aj.ad)) { hir(s, { f: 'kulNem', orszag: a.id }); continue; }
      if (rng.chance(e)) megallapodas(s, a.id, aj.ker, aj.ad);
      else if (aj.fordulo < 2 && rng.chance(.6)) {
        // mást is kér: azt, amit a legjobban szeret, és még nem ajánlottad
        const l = (Object.entries(a.kedvel) as [AdId, number][]).filter(([f]) => !aj.ad.some((x) => x.f === f) && (f !== 'hazassag' || q.lany > 0) && (f !== 'fold' || !aj.ad.some((x) => x.f === 'zalog')) && (f !== 'zalog' || !aj.ad.some((x) => x.f === 'fold'))).sort((x, y) => y[1] - x[1]), f = l[0]?.[0];
        const t = f === 'zalog' || f === 'fold' ? kertFold(s, a.id) : undefined;
        if (f && !((f === 'zalog' || f === 'fold') && t === undefined)) { u.kovet = { ...aj, kor: 999, fordulo: aj.fordulo + 1 }; q.jelenetek.push({ id: 'ellenajanlat', orszag: a.id, ad: { f, ...(t === undefined ? {} : { tart: t }) } }); } else { u.kedv -= 2; hir(s, { f: 'kulNem', orszag: a.id }); }
      } else { u.kedv -= 3; u.naplo.push({ kor: s.turn, f: 'nem' }); hir(s, { f: 'kulNem', orszag: a.id, fontos: true }); }
    }
    for (const j of u.jon.filter((x) => x.kor <= s.turn)) megerkezik(s, a.id, j); u.jon = u.jon.filter((x) => x.kor > s.turn);
  }
  for (const x of q.segedhad.filter((y) => y.meddig <= s.turn)) { const a = eloSereg(s, q.kiraly.sereg), n = Math.min(x.db, Math.max(0, (a?.units.length ?? 0) - 1)); if (a && n) a.units.splice(a.units.length - n, n); q.kul[x.ki].ero += n; hir(s, { f: 'kulHazament', orszag: x.ki, n }); } q.segedhad = q.segedhad.filter((y) => y.meddig > s.turn);
  // aki nem ígérte meg, hogy békén hagy, az a bajban elveheti, ami közel van hozzá
  const f = q.kul.ausztria; if (fazis(s) === 'haboru' && s.turn >= 8 && !f.bekes && f.viszony !== 'ellenseg' && kulKedv(s, 'ausztria') < 0 && kulPart(s) >= 2 && rng.chance(.28)) {
    const l = ['Győr–Moson', 'Sopron', 'Vas', 'Pozsony'].map((n) => T[n]!).filter((p) => s.provinces[p]!.owner !== FRIGYES && !tatarok(s, p).length && k(s).t[p]!.orseg < 2 && q.kiraly.hol !== p); if (l.length) { const p = rng.pick(l); s.provinces[p]!.owner = FRIGYES; q.atadva.push({ p, ki: 'ausztria', vegleg: false }); f.viszony = 'ellenseg'; f.naplo.push({ kor: s.turn, f: 'hatba' }); hir(s, { f: 'hatba', p, orszag: 'ausztria', fontos: true }); }
  }
}
/** Melyik földedet kérné? A hozzá legközelebbit. */
export function kertFold(s: GameState, o: OrszagId): number | undefined { const a = ORSZAG[o], t = (p: number): number => Math.hypot((TARTOMANYOK[p]!.lon - a.lon) * .68, TARTOMANYOK[p]!.lat - a.lat); return adhatoTart(s).sort((x, y) => t(x) - t(y))[0]; }
/** Menedék: van-e, aki befogad, ha a király a határ közelében jár? */
export function menedekhely(s: GameState, p: number): OrszagId | null { for (const a of ORSZAGOK) if (k(s).kul[a.id].menedek && a.tart) { const t = T[a.tart]!; if (SZOMSZED[t]!.includes(p) && hatar(p, t) !== 'tenger' && !tatarok(s, t).length) return a.id; if (SZOMSZED[p]!.some((n) => TARTOMANYOK[n]!.bel && SZOMSZED[n]!.includes(t) && !tatarok(s, n).length)) return a.id; } return null; }
