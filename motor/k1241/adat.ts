// SPDX-License-Identifier: AGPL-3.0-only
/** A tábla és az emberek. Források: kutatas/tatar_terkep.md, tatar_szereplok.md, tatar_esemenyek.md. Ami szám, az JÁTÉKRAJZ. */
import tabla from './tabla.json';
import type { Terrain, UnitTypeId } from '../engine/types';
import type { HatarFajta, OszlopId } from './tipus';

export interface TartAdat { id: number; nev: string; en: string; szekhely: string; lon: number; lat: number; terep: Terrain; szint: number; termeszet: number; nepsuly: number; elelem: number; birtokos: string | null; bel: boolean }
export const TARTOMANYOK = tabla.tartomanyok as unknown as TartAdat[];
export const T = Object.fromEntries(TARTOMANYOK.map((t) => [t.nev, t.id])) as Record<string, number>;
export const BEL = TARTOMANYOK.filter((t) => t.bel).map((t) => t.id);
const HATAR = new Map<string, HatarFajta>();
export const SZOMSZED: number[][] = TARTOMANYOK.map(() => []);
for (const [a, b, f] of tabla.hatarok as [string, string, HatarFajta][]) { const i = T[a]!, j = T[b]!; HATAR.set(`${Math.min(i, j)}:${Math.max(i, j)}`, f); SZOMSZED[i]!.push(j); SZOMSZED[j]!.push(i); }
export const hatar = (a: number, b: number): HatarFajta | null => HATAR.get(`${Math.min(a, b)}:${Math.max(a, b)}`) ?? null;
/** A Duna jobb partja: ide a tatár fősereg jég nélkül nem jut át. */
export const JOBB_PART = ['Győr–Moson', 'Sopron', 'Vas', 'Zala', 'Veszprém', 'Fehérvár', 'Somogy', 'Baranya', 'Esztergom', 'Valkó–Szerém', 'Zágráb–Szlavónia', 'Dalmácia–Horvátország'].map((n) => T[n]!);
export const HAGO_KAPUK = ['Ung–Borsova', 'Észak-Erdély', 'Szeben és Barcaság', 'Szepes', 'Trencsén–Zólyom'].map((n) => T[n]!);
/** Ennyi föld a királyé a játék elején (a bevétel ehhez mér). */
export const KORONA_KEZDET = 16;
export const NEM_ADHATO = ['Fehérvár', 'Esztergom'].map((n) => T[n]!);

export interface Ember { id: string; rang: 1 | 2 | 3; fajta: 'kiraly' | 'ur' | 'kun' | 'szomszed' | 'tatar'; szekhely: string; had: UnitTypeId[]; alap: number; hisz: number; szin: string }
const L = 'knights', R = 'riders', S = 'spears', X = 'szamszerijasz', K = 'lovasijasz';
/** A sorrend a motor játékos-sorszáma. A bábuk száma és a kezdő vélemény JÁTÉKRAJZ. */
export const EMBEREK: Ember[] = [
  { id: 'bela', rang: 1, fajta: 'kiraly', szekhely: 'Esztergom', had: [L, L, L, R, X], alap: 0, hisz: 100, szin: '#b8322a' },
  { id: 'kalman', rang: 1, fajta: 'ur', szekhely: 'Zágráb–Szlavónia', had: [L, L, R, S], alap: 60, hisz: 90, szin: '#2f6f9f' },
  { id: 'denes', rang: 1, fajta: 'ur', szekhely: 'Ung–Borsova', had: [L, R, S], alap: 25, hisz: 70, szin: '#7a5a9e' },
  { id: 'ugrin', rang: 1, fajta: 'ur', szekhely: 'Kalocsa–Bács', had: [L, L, R], alap: 15, hisz: 75, szin: '#d09a2c' },
  { id: 'matyas', rang: 1, fajta: 'ur', szekhely: 'Esztergom', had: [L, S], alap: 30, hisz: 60, szin: '#e0d3b0' },
  { id: 'posa', rang: 1, fajta: 'ur', szekhely: 'Gyulafehérvár', had: [L, R, S], alap: 35, hisz: 55, szin: '#4f8a57' },
  { id: 'nyugat', rang: 3, fajta: 'ur', szekhely: 'Vas', had: [L, L, R, R, S], alap: -22, hisz: 20, szin: '#8f6b45' },
  { id: 'szaszok', rang: 3, fajta: 'ur', szekhely: 'Szeben és Barcaság', had: [S, X], alap: 5, hisz: 45, szin: '#5b8f8f' },
  { id: 'kotony', rang: 2, fajta: 'kun', szekhely: 'Csanád', had: [K, K, K, K, K], alap: 15, hisz: 100, szin: '#c96f3b' },
  { id: 'frigyes', rang: 2, fajta: 'szomszed', szekhely: 'Ausztria', had: [L, L], alap: -15, hisz: 30, szin: '#9a9a92' },
  { id: 'tatar', rang: 1, fajta: 'tatar', szekhely: 'Kun puszta', had: [], alap: 0, hisz: 0, szin: '#17191c' },
];
export const KIRALY = 0, KI = Object.fromEntries(EMBEREK.map((e, i) => [e.id, i])) as Record<string, number>, TATAR = KI.tatar!, KOTONY = KI.kotony!, FRIGYES = KI.frigyes!;
export const URAK = EMBEREK.flatMap((e, i) => (e.fajta === 'ur' ? [i] : []));

const N = 'nehezlovas';
/** A négy oszlop. Irány és időrend: forrásolt; létszám és csúszás: JÁTÉKRAJZ. `ut`: a határon kívüli út, az utolsó előtti elem az a hely, ahonnan betör. */
export const OSZLOPOK: { id: OszlopId; honnan: string; kapuElott: string; kapu: string; belep: number; fo: UnitTypeId[]; portya: UnitTypeId[] }[] = [
  { id: 'batu', honnan: 'Kijev', kapuElott: 'Halics–Volhínia', kapu: 'Ung–Borsova', belep: 3, fo: [K, K, K, K, K, K, K, K, N, N, N, N, N], portya: [K, K] },
  { id: 'kadan', honnan: 'Kun puszta', kapuElott: 'Kunország', kapu: 'Észak-Erdély', belep: 5, fo: [K, K, K, K, N, N, N], portya: [K] },
  { id: 'bocsek', honnan: 'Kun puszta', kapuElott: 'Kunország', kapu: 'Szeben és Barcaság', belep: 5, fo: [K, K, K, K, N, N], portya: [K] },
  { id: 'orda', honnan: 'Halics–Volhínia', kapuElott: 'Csehország', kapu: 'Trencsén–Zólyom', belep: 7, fo: [K, K, K, K, N, N], portya: [K] },
];
export interface KorAdat { evszak: boolean; ho: number; tempo: number; munka: number; bev: number }
/** 1240 ősze és tele; 1241 márciusa és áprilisa öt rövid körben; kora nyár, nyárutó, ősz, december; 1242 januárja, februárja, márciusa; 1242 nyara; 1243–1247 évenként.
 *  `munka`: mennyit halad egy építkezés a kör alatt; `bev`: a kincstár alapbevétele. JÁTÉKRAJZ. */
export const KOROK: KorAdat[] = [
  { evszak: true, ho: 6, tempo: 9, munka: 2, bev: 38 }, { evszak: true, ho: 8, tempo: 9, munka: 1.5, bev: 38 },
  { evszak: false, ho: 7, tempo: 3, munka: .5, bev: 6 }, { evszak: false, ho: 0, tempo: 2, munka: .5, bev: 6 }, { evszak: false, ho: 0, tempo: 2, munka: .5, bev: 6 }, { evszak: false, ho: 1, tempo: 2, munka: .5, bev: 6 }, { evszak: false, ho: 2, tempo: 3, munka: .5, bev: 6 },
  { evszak: false, ho: 0, tempo: 5, munka: 1, bev: 24 }, { evszak: false, ho: 0, tempo: 5, munka: 1, bev: 24 }, { evszak: false, ho: 0, tempo: 5, munka: 1, bev: 28 }, { evszak: false, ho: 2, tempo: 3, munka: .5, bev: 14 }, { evszak: false, ho: 4, tempo: 3, munka: .5, bev: 12 }, { evszak: false, ho: 3, tempo: 3, munka: .5, bev: 12 }, { evszak: false, ho: 1, tempo: 3, munka: .5, bev: 12 },
  { evszak: true, ho: 0, tempo: 9, munka: 2.5, bev: 40 }, ...Array.from({ length: 5 }, () => ({ evszak: true, ho: 0, tempo: 9, munka: 5, bev: 55 })),
];
/** A hosszú hadjárat hat békeköre: 1238 tavasza és ősze, 1239 tavasza és ősze, 1240 tavasza és nyara. A körszám itt -5 és 0 közti, így 1240 ősze mindig az 1. kör. */
export const ELO_KOROK: KorAdat[] = Array.from({ length: 6 }, () => ({ evszak: true, ho: 0, tempo: 9, munka: 2, bev: 20 }));
export const ELSO_KOR = 1 - ELO_KOROK.length;
export const korAdat = (kor: number): KorAdat => (kor < 1 ? ELO_KOROK[Math.max(0, kor - ELSO_KOR)]! : KOROK[Math.min(KOROK.length, kor) - 1]!);
/** Az utolsó háborús kör (1242 márciusa) és a csatatéri tél vége. */
export const HABORU_VEGE = 14, JEG_VEGE = 13;
/** A Tisza vonalának gyenge pontja: a Felső-Tiszától északra, Ung felől nincs folyó, ott a Sajó mentén kell őrizni. */
export const TISZA_KERULO: readonly [string, string] = ['Ung–Borsova', 'Borsod–Újvár'];
/** Mennyit ér a fal fokozatonként: semmi, sánc és palánk, földvár, kővár, hegyi kővár. */
export const FAL = [0, .6, 1, 2.5, 4.2] as const;
/** Az építkezések: ár, munka, és a vár új fokozata. A valóságban egy kővár évekig épült. JÁTÉKRAJZ. */
export const EPITES = { sanc: { ar: 8, munka: .5, szint: 1 }, foldvar: { ar: 18, munka: 2, szint: 2 }, kovar: { ar: 45, munka: 8, szint: 3 }, hegyivar: { ar: 60, munka: 9, szint: 4 }, torony: { ar: 12, munka: 2, szint: 0 }, arok: { ar: 6, munka: 1, szint: 0 }, kut: { ar: 5, munka: .5, szint: 0 }, magtar: { ar: 8, munka: 1, szint: 0 } } as const;
export const SIET = { ar: 1.6, munka: .5 } as const;

export const AR = { orseg: 12, raktar: 5, kiurit: 5, feleget: 0, torlasz: 10, felderit: 5, duna: 20, tisza: 30, karpat: 25, megnyer: 20, hivas: 5, ajanlat: 5, telepit: 15, targyal: 5, rend: 10 } as const;
/** Nehézség: kezdő pénz, az urak hite a veszélyben, és hogy oszloponként hány csapattal több vagy kevesebb a tatár. A közepes az alap. */
export const NEHEZ = { konnyu: { penz: 25, hisz: 12, had: -1, portya: 0 }, kozepes: { penz: 0, hisz: 0, had: 0, portya: 0 }, nehez: { penz: -15, hisz: -12, had: 2, portya: 1 } } as const;
export const SZAM = {
  maraszt: 10,
  penz: 55, zsold: 1, ado: 30, lepes: 3,
  adomany: 26, irigyseg: -4, visszavetel: -30, visszavetelMasok: -7, ajandek: 12, adoHarag: -7,
  /** Pénzrontás: elsőre ennyi, minden újabb rontás ennyivel kevesebb; utána körönként ennyi bevétel vész el. */
  rontas: 40, rontasLe: 10, rontasBev: 4, rontasHarag: -4, rontasMax: 3,
  tamTanc: 1.15, bekerites: 1.22, csali: 1.3, hago: 1.3, torlasz: .2, tabor: 1.12, orseg: 1.05, roham: 1.06, jegTores: .5,
} as const;
