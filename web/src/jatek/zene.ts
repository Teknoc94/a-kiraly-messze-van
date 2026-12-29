// SPDX-License-Identifier: AGPL-3.0-only
/** Zene: Kevin MacLeod tizenkilenc felvétele az előző játékból, hangulatokhoz rendelve (CC BY 4.0). Véletlen sorrend, áttűnés, rövid csend; ami szólt, az a lista fordulásáig nem jön újra. */
import { Howl } from 'howler';
import { UT } from '../ut';
import SZINT from './szintek.json';
import { introIndul, introVege, lantAll, lantCsend, lantEgyszer, lantEro, lantHallgat, lantIdo, lantSzol, lantUj } from './lant';
type Szam = keyof typeof SZINT;
export const LISTA = {
  cim: ['focim__virtutes-vocis', 'focim__virtutes-instrumenti'],
  beke: ['terkep_udvar__angevin', 'terkep_udvar__lord-of-the-land', 'terkep_udvar__teller-of-the-tales', 'asztal_ejszaka__suonatore-di-liuto', 'velence_kikoto__folk-round', 'roma__rites', 'focim__virtutes-instrumenti'],
  kozeleg: ['ostrom_elott__the-pyre', 'asztal_ejszaka__heavy-heart', 'roma__gregorian-chant', 'roma__rites', 'asztal_ejszaka__suonatore-di-liuto', 'focim__virtutes-vocis'],
  betores: ['ostrom_elott__drums-of-the-deep', 'ostrom_elott__the-pyre', 'csata__crossing-the-chasm', 'vereseg_halal__oppressive-gloom', 'asztal_ejszaka__heavy-heart', 'roma__gregorian-chant'],
  ostrom: ['ostrom_elott__drums-of-the-deep', 'csata__prelude-and-action', 'csata__crossing-the-chasm', 'ostrom_elott__the-pyre', 'vereseg_halal__oppressive-gloom'],
  csata: ['csata__five-armies', 'csata__prelude-and-action', 'csata__crossing-the-chasm'],
  gyozelem: ['lakoma_siker__master-of-the-feast', 'lakoma_siker__pippin-the-hunchback', 'velence_kikoto__folk-round'],
  gyasz: ['vereseg_halal__death-of-kings', 'vereseg_halal__oppressive-gloom', 'asztal_ejszaka__heavy-heart', 'roma__gregorian-chant'],
} as const satisfies Record<string, readonly Szam[]>;
export type Hangulat = keyof typeof LISTA;
/** "drums-of-the-deep" → "Drums of the Deep" */
export const szamCim = (f: string): string => f.split('__')[1]!.split('-').map((x, i) => (i && ['of', 'the', 'and', 'di'].includes(x) ? x : x[0]!.toUpperCase() + x.slice(1))).join(' ');
export const CIMEK = [...new Set(Object.values(LISTA).flat())].map(szamCim);
/** Melyik jöjjön? Véletlen azok közül, amelyek a legrégebben szóltak; az imént szólt sosem. `szolt`: szám → hanyadikként szólt utoljára. */
export function kovSzam(h: Hangulat, szolt: ReadonlyMap<string, number>, r: number): Szam {
  const l: Szam[] = [...LISTA[h]], uj = l.filter((f) => !szolt.has(f)), sor = l.sort((a, b) => (szolt.get(a) ?? -1) - (szolt.get(b) ?? -1)), jelolt = uj.length ? uj : sor.slice(0, Math.max(1, Math.ceil(sor.length / 2))); return jelolt[Math.min(jelolt.length - 1, Math.floor(r * jelolt.length))]!;
}
/** Ennyi másodperc után a hosszú szám is átadja a helyét. */
const LEGFELJEBB = 150, ATTUNES = 4000;
const szolt = new Map<string, number>(); let hany = 0, most: { h: Howl; f: Szam } | null = null, mi: Hangulat | null = null, ero = .5, indult = false, ido: ReturnType<typeof setTimeout> | undefined; const figyel = new Set<() => void>();
const szint = (f: Szam): number => Math.min(1, ero * SZINT[f]), jelez = (): void => figyel.forEach((f) => f());
function kovetkezo(var_: number): void { clearTimeout(ido); ido = setTimeout(jatsz, var_); }
function kiuszik(ms: number): void { const m = most; most = null; if (m) { m.h.fade(m.h.volume(), 0, ms); setTimeout(() => m.h.unload(), ms + 200); } }
/** A játék dallama: új játéknál a lant szól, az első kör végéig, de legalább három percig. */
const LANT: Szam = 'asztal_ejszaka__suonatore-di-liuto', LEGALABB = 180; let bevezet = false, lant = false, este = 0, lagy = false;
const lantos = (): boolean => lant && (mi === 'beke' || mi === 'kozeleg' || mi === 'cim');
/** Szól-e (vagy épp szólna) a bevezetőből átvett lant? */
export const lantBe = (): boolean => lant;
/** Kattintásra hívandó. `jatekba`: utána a játék jön, nem a főmenü. */
export function bevezetoIndul(jatekba: boolean): void { bevezet = true; lant = false; clearTimeout(ido); kiuszik(700); introIndul(jatekba); jelez(); }
export function bevezetoVege(jatekba: boolean, uszas?: number): void { bevezet = false; introVege(uszas); if (jatekba) { lant = true; szolt.set(LANT, ++hany); if (!lantos()) lantVege(2); } else kovetkezo(1200); jelez(); }
/** Új játék bevezető nélkül: ugyanaz a lant, lágyan felúszva. */
export function lantJatek(): void { lantUj(); bevezet = false; lant = true; este = 0; szolt.set(LANT, ++hany); clearTimeout(ido); kiuszik(1500); lantSzol(3.5, 0); jelez(); }
function lantVege(s: number): void { lant = false; lantHallgat(s); lagy = true; kovetkezo(50); jelez(); }
/** Mentett játék, főmenü: a rendes zene jön. */
export function lantKi(): void { if (lant) lantVege(2); }
/** Minden kör végén: évszakváltásnál átadja a helyét, később pedig néha visszatér egy nyugodt estén. */
export function korZene(evszakValt: boolean): void {
  if (lant) { este = 0; if (evszakValt && lantIdo() >= LEGALABB) lantVege(4.5); return; }
  if (++este >= 5 && mi === 'beke' && most && ero > 0) { este = 0; lant = true; szolt.set(LANT, ++hany); lantUj(); clearTimeout(ido); kiuszik(4500); lantEgyszer(4, () => { lant = false; kovetkezo(1500); jelez(); }); jelez(); }
}
function jatsz(): void {
  if (nema || bevezet || lantos() || !indult || !mi || ero === 0) return; const f = kovSzam(mi, szolt, Math.random()); szolt.set(f, ++hany); kiuszik(ATTUNES);
  const h = new Howl({ src: [UT(`zene/${f}.m4a`)], html5: true, volume: 0, onend: () => { if (most?.h === h) { h.unload(); most = null; jelez(); kovetkezo(1500 + Math.random() * 2500); } }, onloaderror: () => { if (most?.h === h) { most = null; jelez(); kovetkezo(4000); } } }); most = { h, f };
  const lassan = lagy; lagy = false; h.once('play', () => { if (lassan) { h.fade(0, szint(f) * .6, 4500); setTimeout(() => { if (most?.h === h) h.fade(szint(f) * .6, szint(f), 9000); }, 4700); } else h.fade(0, szint(f), ATTUNES * .7); if (h.duration() > LEGFELJEBB + 25) kovetkezo((LEGFELJEBB - 25 + Math.random() * 40) * 1000); }); h.play(); jelez();
}
/** Hangulatváltás: ha a szóló szám az új hangulathoz is illik, marad, különben áttűnéssel vált. */
export function zene(h: Hangulat): void { if (h === mi) return; mi = h; if (bevezet) return; if (lantos()) { clearTimeout(ido); kiuszik(ATTUNES); lantSzol(3); jelez(); return; } if (lant && lantAll()) { lantHallgat(3); jelez(); } if (most && (LISTA[h] as readonly Szam[]).includes(most.f)) return; kovetkezo(500); }
export function kovetkezoSzam(): void { nema = false; if (!indult) indult = true; if (lant) lantVege(1.5); kovetkezo(0); }
/** A böngésző csak az első kattintás után enged hangot. */
export function zeneIndul(): void { if (!indult) { indult = true; kovetkezo(200); } }
export function hangero(v: number): void { ero = v; lantEro(v); if (v === 0) { clearTimeout(ido); kiuszik(300); jelez(); } else if (most) most.h.volume(szint(most.f)); else if (mi && !bevezet && !lantos()) kovetkezo(300); }
/** Vesztett csata után teljes csend, amíg a következő kör el nem jön. A táj hangja marad. */
let nema = false;
export function zeneNema(b: boolean): void { if (b === nema) return; nema = b; if (b) { clearTimeout(ido); if (lantos()) lantHallgat(3); kiuszik(2500); jelez(); } else if (lantos()) lantSzol(3); else { lagy = true; kovetkezo(900); } }
/** Nagy pillanatban a zene elhallgat egy lélegzetre, aztán visszaúszik. */
let csendT: ReturnType<typeof setTimeout> | undefined;
export function csend(ms: number): void { if (lantos()) { lantCsend(ms); return; } const m = most; if (!m || ero === 0) return; clearTimeout(csendT); m.h.fade(m.h.volume(), 0, 350); csendT = setTimeout(() => { if (most === m) m.h.fade(0, szint(m.f), 1800); }, ms); }
export const szol = (): string | null => (lantos() && lantAll() ? LANT : most?.h.playing() ? most.f : null);
export const mostSzol = (): string => (lantos() ? szamCim(LANT) : most ? szamCim(most.f) : '');
export const zeneFigyel = (f: () => void): (() => void) => { figyel.add(f); return () => { figyel.delete(f); }; };
