// SPDX-License-Identifier: AGPL-3.0-only
/** Kihagyható útmutató az első hét körben, és a reflektor, amely megmutatja, hova kell nézni. A lépést te teszed meg, ő csak figyeli. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameState, PlayerId } from '../../../motor/engine/types';
import { ELSO_KOR, HAGO_KAPUK, KI, T } from '../../../motor/k1241/adat';
import { tilt } from '../../../motor/k1241/lepes';
import { kedvTetelek, vanTerv } from '../../../motor/k1241/szabaly';
import type { Lepes } from '../../../motor/k1241/tipus';
import { hatas } from './hangok';
import { korKi } from './nezet';
import { sz, szk, van } from './szoveg';

export interface UtHelyzet { s: GameState; had: string | null; ember: PlayerId | null; kij: number | null; kulon?: string | null; hely?: string | null; hivasban?: boolean; /** Az „Értem” gombbal nyugtázott lépés. */ ertve?: string | null }
/** Hol a cél? Sorrendben próbálja, az első látható nyer; a második elem a hozzá tartozó szöveg, ha más, mint a lépésé. */
type Hol = [hol: string, szoveg?: string];
export interface UtLepes { id: string; /** Hányadik körben, az útmutató kezdetétől. */ kor: number; hol: (h: UtHelyzet) => Hol[]; kesz: (h: UtHelyzet) => boolean; /** Csak mutat valamit: az „Értem” gomb viszi tovább. */ info?: boolean; /** Nem zárja le a képernyőt: a kör végén szabad mást is csinálni. */ laza?: boolean; /** Előtte minden panel becsukódik. */ csuk?: boolean; /** Ezek legyenek láthatók a térképen. */ kamera?: (s: GameState) => number[]; /** Ha most nem tehető meg, kimarad. */ lehet?: (s: GameState) => boolean }
const UNG = T['Ung–Borsova']!, RADNA = T['Észak-Erdély']!, DENES = KI.denes!, q = (s: GameState) => s.k1241!, megy = (s: GameState, l: Lepes): boolean => !tilt({ ...s, k1241: { ...q(s), jelenetek: [] } } as GameState, l);
const hago = (p: number): string => `[data-hagoj="${p}"]`, uton = (s: GameState): boolean => q(s).utcel != null || q(s).vonult === s.turn || HAGO_KAPUK.includes(q(s).kiraly.hol), hivott = (s: GameState): boolean => Object.values(q(s).urak).some((u) => u.hivtad || u.sereg !== null);
const nyomva = (hol: string): boolean => typeof document !== 'undefined' && !!document.querySelector(`${hol}[aria-pressed=true]`), kapott = (s: GameState): boolean => kedvTetelek(s, DENES).some((t) => /^(megnyer|adomany)-/.test(t.id));
const vege = (kor: number, id = 'kor'): UtLepes => ({ id, kor, hol: () => [['[data-g=korvege]']], kesz: () => false, laza: true, csuk: true });
const ORSZ = '[data-g=orszag]';
const HIVAS = (kor: number): UtLepes[] => [
  { id: 'vonal', kor, csuk: true, hol: () => [['[data-vonalra=karpat]', 'karpat'], ['[data-g=vonal]'], [ORSZ, 'parancsok']], kesz: (h) => q(h.s).karpatOr || h.hely === 'karpat', lehet: (s) => megy(s, { t: 'karpat' }) },
  { id: 'orizd', kor, hol: () => [['.helylap [data-l=karpat]:not([disabled])'], ['[data-vonalra=karpat]', 'karpat'], ['[data-g=vonal]', 'vonal'], [ORSZ, 'parancsok']], kesz: (h) => q(h.s).karpatOr, lehet: (s) => megy(s, { t: 'karpat' }) },
  { id: 'hivas', kor, csuk: true, hol: () => [['[data-g=hivas]']], kesz: (h) => !!h.hivasban || hivott(h.s), lehet: (s) => s.turn >= 1 && megy(s, { t: 'hivas', hova: q(s).kiraly.hol }) },
  { id: 'zsold', kor, info: true, hol: () => [['[data-zsoldja]']], kesz: (h) => hivott(h.s), lehet: (s) => s.turn >= 1 && megy(s, { t: 'hivas', hova: q(s).kiraly.hol }) },
  { id: 'ide', kor, hol: () => [['[data-g=idehiv]'], ['[data-g=hivas]', 'hivas']], kesz: (h) => hivott(h.s), lehet: (s) => s.turn >= 1 && megy(s, { t: 'hivas', hova: q(s).kiraly.hol }) },
];
const ELSO: UtLepes[] = [
  { id: 'cel', kor: 1, info: true, csuk: true, hol: (h) => [['.fent .vissza', q(h.s).kezdet ? 'cel' : 'celR']], kesz: () => false },
  { id: 'kiraly', kor: 1, csuk: true, kamera: (s) => [q(s).kiraly.hol], hol: () => [['[data-babu=kiraly]']], kesz: (h) => h.had === 'kiraly' || uton(h.s) },
  { id: 'hago', kor: 1, kamera: (s) => [q(s).kiraly.hol, UNG], hol: (h) => (h.had === 'kiraly' ? [[hago(UNG)]] : [['[data-babu=kiraly]', 'kiraly']]), kesz: (h) => uton(h.s) },
  { id: 'nyisd', kor: 1, kamera: () => [UNG], hol: () => [[hago(UNG)]], kesz: (h) => h.hely === `hago:${UNG}` || q(h.s).t[UNG]!.torlasz > 1, lehet: (s) => megy(s, { t: 'torlasz', tart: UNG }) },
  { id: 'torlasz', kor: 1, kamera: () => [UNG], hol: () => [['.helylap [data-l=torlasz]:not([disabled])'], [hago(UNG), 'nyisd']], kesz: (h) => q(h.s).t[UNG]!.torlasz > 1, lehet: (s) => megy(s, { t: 'torlasz', tart: UNG }) },
];
const MASODIK = (kor: number): UtLepes[] => [
  { id: 'penz', kor, info: true, csuk: true, hol: () => [['[data-fej]']], kesz: () => false },
  { id: 'terv', kor, csuk: true, hol: () => [['[data-g=vonal]'], [ORSZ, 'parancsok']], kesz: (h) => h.kulon === 'vonal' || !!q(h.s).terv || vanTerv(h.s, 'felderitok'), lehet: (s) => megy(s, { t: 'terv', id: 'felderitok' }) },
  { id: 'felderitok', kor, hol: () => [['[data-ut=kard] [data-l=terv]:not([disabled])'], ['[data-g=vonal]', 'terv'], [ORSZ, 'parancsok']], kesz: (h) => !!q(h.s).terv || vanTerv(h.s, 'felderitok'), lehet: (s) => megy(s, { t: 'terv', id: 'felderitok' }) }, vege(kor)];
const HARMADIK = (kor: number): UtLepes[] => [
  { id: 'ur', kor, csuk: true, hol: () => [['[data-ur=denes]'], ['[data-g=emberek]', 'emberek']], kesz: (h) => h.ember === DENES, lehet: (s) => !!q(s).urak[DENES]?.el },
  { id: 'hoz', kor, info: true, hol: () => [['[data-lap=ember] [data-hoz]'], ['[data-ur=denes]', 'ur'], ['[data-g=emberek]', 'emberek']], kesz: () => false, lehet: (s) => !!q(s).urak[DENES]?.el },
  { id: 'ajandek', kor, hol: () => [['[data-lap=ember] :is([data-l=megnyer],[data-l=adomany]):not([disabled])'], ['[data-ur=denes]', 'ur'], ['[data-g=emberek]', 'emberek']], kesz: (h) => kapott(h.s), lehet: (s) => !!q(s).urak[DENES]?.el && q(s).lepes > 0 }, vege(kor)];
const kovetMent = (s: GameState): boolean => !!q(s).kul.ausztria.kovet, kovetMehet = (s: GameState): boolean => q(s).lepes > 0 && s.players[0]!.gold >= 5 && q(s).kul.ausztria.viszony !== 'ellenseg';
const AUSZ: Hol[] = [['[data-lap=diplo] [data-orszag=ausztria]', 'orszag'], ['[data-g=diplo]', 'diplo'], [ORSZ, 'parancsok']], LAP = '.orszaglap[data-orszag=ausztria]';
const NEGYEDIK = (kor: number): UtLepes[] => [
  { id: 'diplo', kor, csuk: true, hol: () => [['[data-g=diplo]'], [ORSZ, 'parancsok']], kesz: (h) => h.kulon === 'diplo' || h.kulon === 'o:ausztria' || kovetMent(h.s), lehet: kovetMehet },
  { id: 'orszag', kor, hol: () => AUSZ, kesz: (h) => h.kulon === 'o:ausztria' || kovetMent(h.s), lehet: kovetMehet },
  { id: 'ker', kor, hol: () => [[`${LAP} [data-ker]:not([disabled])`], ...AUSZ], kesz: (h) => kovetMent(h.s) || nyomva(`${LAP} [data-ker]`), lehet: kovetMehet },
  { id: 'ad', kor, hol: () => [[`${LAP} [data-ad]:not([disabled])`], ...AUSZ], kesz: (h) => kovetMent(h.s) || nyomva(`${LAP} [data-ad]`), lehet: kovetMehet },
  { id: 'kovet', kor, hol: () => [[`${LAP} [data-g=kovet]:not([disabled])`], [`${LAP} [data-ker]:not([disabled])`, 'ker'], ...AUSZ], kesz: (h) => kovetMent(h.s), lehet: kovetMehet }, vege(kor)];
const OTODIK = (kor: number): UtLepes[] => [
  { id: 'var', kor, csuk: true, kamera: () => [UNG], hol: () => [[`.varjel[data-p="${UNG}"]`]], kesz: (h) => h.kij === UNG || q(h.s).t[UNG]!.ijasz, lehet: (s) => megy(s, { t: 'orseg', tart: UNG }) },
  { id: 'ijasz', kor, kamera: () => [UNG], hol: () => [['[data-lap=tartomany] [data-l=orseg]:not([disabled])'], [`.varjel[data-p="${UNG}"]`, 'var']], kesz: (h) => q(h.s).t[UNG]!.ijasz, lehet: (s) => megy(s, { t: 'orseg', tart: UNG }) }, vege(kor)];
const HATODIK = (kor: number): UtLepes[] => [
  { id: 'radna', kor, csuk: true, kamera: () => [RADNA], hol: () => [[hago(RADNA)]], kesz: (h) => h.hely === `hago:${RADNA}` || q(h.s).t[RADNA]!.torlasz > 0, lehet: (s) => megy(s, { t: 'torlasz', tart: RADNA }) },
  { id: 'radnaT', kor, kamera: () => [RADNA], hol: () => [['.helylap [data-l=torlasz]:not([disabled])'], [hago(RADNA), 'radna']], kesz: (h) => q(h.s).t[RADNA]!.torlasz > 0, lehet: (s) => megy(s, { t: 'torlasz', tart: RADNA }) }, vege(kor)];
const HOSSZU: UtLepes[] = [...ELSO, vege(1), ...MASODIK(2), ...HARMADIK(3), ...NEGYEDIK(4), ...OTODIK(5), ...HATODIK(6), ...HIVAS(7), vege(7, 'vard')];
/** Az 1240-ben kezdődő játékban nincs hat békés kör: a hadba hívás rögtön az elsőbe kerül. */
const ROVID: UtLepes[] = [...ELSO, ...HIVAS(1), vege(1), ...MASODIK(2), ...HARMADIK(3), ...NEGYEDIK(4), ...OTODIK(5).slice(0, -1), vege(5, 'vard')];
export const utmutato = (s: GameState): UtLepes[] => (q(s).kezdet ? HOSSZU : ROVID);
/** Hol tart az útmutató: `i` a lépés (−1: nincs), `t` a kör, amelyikben elindult. */
export interface Ut { i: number; t: number }
export const UT_NINCS: Ut = { i: -1, t: 0 };
export const utKezd = (s: GameState): Ut => ({ i: 0, t: s.turn });
/** A régi mentésekben csak a lépés száma volt: −1 vagy egy régi sorszám. */
export function utOlvas(x: unknown, s: GameState): Ut { if (typeof x === 'object' && x && 'i' in x && 't' in x) return { i: Number(x.i), t: Number(x.t) }; return typeof x === 'number' && x >= 0 ? { i: 0, t: q(s).kezdet ? ELSO_KOR : 1 } : UT_NINCS; }
const ideje = (l: UtLepes, u: Ut): number => u.t + l.kor - 1;
/** Az itt lévő lépés, ha már itt az ideje. */
export const utMost = (u: Ut, s: GameState): UtLepes | null => { const l = u.i < 0 ? undefined : utmutato(s)[u.i]; return l && ideje(l, u) <= s.turn ? l : null; };
/** Hányadik útmutatós körben járunk? 99, ha nincs útmutató: akkor minden gomb látszik. */
export const utKor = (u: Ut, s: GameState): number => (u.i < 0 ? 99 : s.turn - u.t + 1);
/** Hol tart? Csak előre megy: amit megtettél, ami elmúlt vagy most nem lehet, azt átugorja. A végén −1. */
export function utmutatoLep(u: Ut, h: UtHelyzet): number {
  if (u.i < 0) return -1; const l = utmutato(h.s); let n = u.i;
  while (n < l.length) { const x = l[n]!, k = ideje(x, u); if (k > h.s.turn) return n; if (k === h.s.turn && !x.kesz(h) && !(x.info && h.ertve === `${n}`) && (x.lehet?.(h.s) ?? true)) return n; n++; } return -1;
}

/** Amíg az útmutató egy lépésre vár, a térképre kattintva semmi más nem történik. */
export const utZar = { be: false };
interface Doboz { x: number; y: number; w: number; h: number }
const gorgeto = (e: Element): Element | null => { let g = e.parentElement; while (g && !(g.scrollHeight > g.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(g).overflowY))) g = g.parentElement; return g; };
/** Látszik-e? A panelben lejjebb lévőt fel is görgeti. A térkép jele csak akkor számít, ha nincs előtte panel. */
const lathato = (e: Element): boolean => {
  let r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') return false; const terkep = !!e.closest('.reteg');
  if (!terkep) { const g = gorgeto(e); if (g) { const b = g.getBoundingClientRect(), fel = 6, m = Math.min(r.height, b.height - 2 * fel); if (r.top < b.top - 2 || r.top + m > b.bottom - 2) { g.scrollTop += r.top - b.top - Math.max(fel, (b.height - r.height) / 3); r = e.getBoundingClientRect(); } } }
  const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const f = document.elementFromPoint(x, y); if (terkep) return (r.left >= 0 && r.right <= innerWidth || r.width > innerWidth) && (!f || !f.closest('.lap,.lent,.fent,.helylap')); return !f || !f.closest('.lap,.helylap,.fent,.lent') || e.contains(f) || f.contains(e) || !!f.closest('.utbub');
};
/** Az első látható cél elemei és dobozuk. */
export function celpont(l: Hol[]): { e: Element[]; d: Doboz; szoveg: string | undefined } | null {
  for (const [hol, szoveg] of l) { const e = [...document.querySelectorAll(hol)].filter(lathato); if (!e.length) continue; const r = e.map((x) => x.getBoundingClientRect()), x = Math.min(...r.map((a) => a.left)), y = Math.min(...r.map((a) => a.top)); return { e, szoveg, d: { x, y, w: Math.max(...r.map((a) => a.right)) - x, h: Math.max(...r.map((a) => a.bottom)) - y } }; } return null;
}
const fed = (a: Doboz, b: Doboz): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Hova kerüljön a buborék? Közel a célhoz, de se azt, se a nyitott panel címét és bezárógombját ne takarja. */
export function buborekhely(cel: Doboz, w: number, h: number, ww: number, hh: number, ne: Doboz[]): [number, number] {
  const kx = cel.x + cel.w / 2 - w / 2, ky = cel.y + cel.h / 2 - h / 2, R = 26, hely: [number, number][] = []; for (const [x, y] of [[kx, cel.y + cel.h + R], [kx, cel.y - h - R], [cel.x + cel.w + R, ky], [cel.x - w - R, ky]] as const) hely.push([x, y]); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 10; j++) hely.push([8 + (ww - w - 16) * i / 6, 8 + (hh - h - 16) * j / 10]);
  let jo: [number, number] = [8, 8], ar = Infinity; const c = { x: cel.x - 10, y: cel.y - 10, w: cel.w + 20, h: cel.h + 20 };
  for (const [x0, y0] of hely) { const x = Math.max(8, Math.min(ww - w - 8, x0)), y = Math.max(8, Math.min(hh - h - 8, y0)), b = { x, y, w, h }, a = fed(b, c) * 100 + ne.reduce((n, d) => n + fed(b, d) * 8, 0) + Math.hypot(x - kx, (y - ky) * 1.1); if (a < ar) { ar = a; jo = [x, y]; } } return jo;
}
const SZUKUL = 700, UJRA = 5000;
interface RProp { hol: () => Hol[]; allo: boolean; kulcs: string; /** 0: szűkülés közben, 1: a célon */ rajta?: (c: ReturnType<typeof celpont>, bub: HTMLDivElement | null) => void; ujra: { current: () => void }; siker?: boolean; halk?: boolean }
/** Sötétítés és a célra szűkülő fényes keret. A keret minden képkockán a valódi gombot vagy térképjelet követi. */
function Reflektor({ hol, allo, kulcs, rajta, ujra, siker, halk }: RProp) {
  const gy = useRef<HTMLDivElement>(null), h = useRef(hol), r = useRef(rajta), sk = useRef(siker); h.current = hol; r.current = rajta; sk.current = siker;
  useEffect(() => {
    let fut = 0, kezd = performance.now(), d: Doboz | null = null; ujra.current = () => { kezd = performance.now(); }; const mozdul = (e: Event): void => { if (e.type !== 'pointermove' || (e as PointerEvent).buttons) kezd = Math.max(kezd, performance.now() - SZUKUL); };
    const rajz = (): void => { fut = requestAnimationFrame(rajz); const g = gy.current; if (!g) return; const c = sk.current ? null : celpont(h.current()); r.current?.(c, null); if (c) d = c.d; if (!d || (!c && !sk.current)) { g.style.opacity = '0'; return; }
      const t = performance.now(); if (t - kezd > UJRA + SZUKUL && !sk.current) kezd = t; const p = allo || sk.current ? 1 : Math.min(1, (t - kezd) / SZUKUL), u = 1 - (1 - p) ** 3, v = (a: number, b: number): number => a + (b - a) * u, x = v(0, d.x - 9), y = v(0, d.y - 9), w = v(innerWidth, d.w + 18), m = v(innerHeight, d.h + 18);
      g.style.opacity = '1'; g.classList.toggle('rajta', p === 1); g.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; g.style.width = `${w.toFixed(1)}px`; g.style.height = `${m.toFixed(1)}px`; };
    rajz(); const f = ['pointerdown', 'pointermove', 'wheel', 'keydown']; for (const x of f) addEventListener(x, mozdul, { capture: true, passive: true }); return () => { cancelAnimationFrame(fut); for (const x of f) removeEventListener(x, mozdul, { capture: true }); };
  }, [kulcs, allo]);
  return <div className={`utgyuru${allo ? ' allo' : ''}${siker ? ' siker' : ''}${halk ? ' halk' : ''}`} ref={gy} aria-hidden="true">{siker && <svg viewBox="0 0 24 24" className="pipajel"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</div>;
}
/** A tanács sorára kattintva: ugyanaz a reflektor, buborék nélkül. Bármi kattintásra vagy pár másodperc után eltűnik. */
export function Mutat({ hol, allo, vege: kesz }: { hol: string[]; allo: boolean; vege: () => void }) {
  const u = useRef<() => void>(() => undefined); useEffect(() => { const f = (): void => kesz(), i = setTimeout(f, 4600), k = setTimeout(() => addEventListener('pointerdown', f, { capture: true, once: true }), 250); return () => { clearTimeout(i); clearTimeout(k); removeEventListener('pointerdown', f, { capture: true }); }; }, [hol.join()]);
  return <Reflektor hol={() => hol.map((x) => [x])} allo={allo} kulcs={hol.join()} ujra={u} />;
}
export function Utmutato({ ut, h, allo, kihagy, lep, csuk, mutasd, sugo }: { ut: Ut; h: UtHelyzet; allo: boolean; kihagy: () => void; lep: (n: number) => void; csuk: () => void; mutasd: (p: number[]) => void; sugo: () => void }) {
  const lista = utmutato(h.s), l = lista[ut.i]!, kulcs = `${ut.t}:${ut.i}`, bu = useRef<HTMLDivElement>(null), ujra = useRef<() => void>(() => undefined), [siker, setSiker] = useState(false), [alszik, setAlszik] = useState(false), [szoveg, setSzoveg] = useState(l.id), ertve = useRef<string | null>(null), cel = useRef<ReturnType<typeof celpont>>(null);
  const akt = { h, ut, l, lep, siker, alszik, szoveg, csuk, mutasd }, a = useRef(akt); a.current = akt;
  useEffect(() => { ertve.current = null; setSiker(false); setAlszik(false); if (l.csuk) csuk(); if (l.kamera) mutasd(l.kamera(h.s)); }, [kulcs]);
  // figyeli, megtetted-e; siker után pipa és hang, aztán jön a következő
  useEffect(() => { if (siker) { const i = setTimeout(() => { const n = utmutatoLep(a.current.ut, { ...a.current.h, ertve: ertve.current }); lep(n === ut.i ? ut.i : n); setSiker(false); }, 700); return () => clearTimeout(i); } const t0 = performance.now(), i = setInterval(() => { const x = a.current, n = utmutatoLep(x.ut, { ...x.h, ertve: ertve.current }); if (n === x.ut.i) return; if (performance.now() - t0 < 200 || x.l.info || x.l.laza || (x.l.lehet && !x.l.lehet(x.h.s) && !x.l.kesz(x.h))) x.lep(n); else { hatas('pipa'); setSiker(true); } }, 90); return () => clearInterval(i); }, [siker, kulcs]);
  // csak a cél, a buborék és a nagyítás kattintható; más kattintásra a keret újra rászűkül
  useEffect(() => {
    if (l.laza) { let i: ReturnType<typeof setTimeout>; const f = (e: Event): void => { const t = e.target as Element; if (t.closest?.('.utbub') || cel.current?.e.some((x) => x.contains(t))) return; setAlszik(true); clearTimeout(i); i = setTimeout(() => setAlszik(false), 14000); }; addEventListener('pointerdown', f, true); return () => { clearTimeout(i); removeEventListener('pointerdown', f, true); }; }
    utZar.be = true; const f = (e: MouseEvent): void => { const t = e.target as Element, c = cel.current; if (t.closest?.('.utbub,.nagyito,.fedo') || (c && !a.current.siker && c.e.some((x) => x.contains(t)))) return; e.stopPropagation(); e.preventDefault(); const d = c?.d; if (c && d && !a.current.siker && e.detail > 0 && c.e.length === 1 && c.e[0] instanceof HTMLElement && !a.current.l.info && e.clientX >= d.x && e.clientX <= d.x + d.w && e.clientY >= d.y && e.clientY <= d.y + d.h) c.e[0].click(); else ujra.current(); };
    addEventListener('click', f, true); return () => { utZar.be = false; removeEventListener('click', f, true); };
  }, [kulcs]);
  const nincs = useRef(0);
  const rajta = (c: ReturnType<typeof celpont>): void => {
    if (a.current.siker) return; cel.current = c; const b = bu.current; if (!b) return; const most = performance.now();
    if (!c) { b.style.opacity = '0'; /* ha a cél a térképről kicsúszott, a kamera visszaviszi */ if (!nincs.current) nincs.current = most; else if (most - nincs.current > 1400) { nincs.current = most; if (l.csuk) a.current.csuk(); if (l.kamera) a.current.mutasd(l.kamera(a.current.h.s)); } return; }
    nincs.current = 0; const id = c.szoveg ?? l.id; if (id !== a.current.szoveg) setSzoveg(id);
    const ne = [...document.querySelectorAll('.jatek>.lap :is(.x,h2),.helylap :is(.x,h2)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })), [x, y] = buborekhely(c.d, b.offsetWidth, b.offsetHeight, innerWidth, innerHeight, ne); b.style.opacity = '1'; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  };
  const kor = useMemo(() => { const e = lista.filter((x) => x.kor === l.kor); return { a: e.indexOf(l) + 1, b: e.length }; }, [kulcs]);
  if (alszik) return null; const m = `utm_${szoveg}`;
  return <><Reflektor hol={() => l.hol(a.current.h)} allo={allo} kulcs={kulcs} rajta={rajta} ujra={ujra} siker={siker} /><div className="utbub" ref={bu} role="status" data-ut={l.id} data-szoveg={szoveg} style={{ opacity: 0 }}><p>{szk(`ut_${szoveg}`)}</p>{van(m) && <small className="miert">{szk(m)}</small>}<div><small>{sz('utHol', { k: korKi(h.s, h.s.turn), a: kor.a, b: kor.b })}</small><button type="button" className="kerdojel" data-g="ut_sugo" aria-label={sz('sugo')} title={sz('sugo')} onClick={sugo}>?</button><button type="button" data-g="kihagy" onClick={kihagy}>{sz('kihagy')}</button>{l.info && <button type="button" className="arany" data-g="ertem" onClick={() => { ertve.current = `${ut.i}`; }}>{sz('ertem')}</button>}</div></div></>;
}
