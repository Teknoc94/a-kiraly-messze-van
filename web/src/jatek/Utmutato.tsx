// SPDX-License-Identifier: AGPL-3.0-only
/** Rövid, kihagyható útmutató az első két körben. Megmutatja, hová kattints; a lépést te teszed meg, ő csak figyeli. */
import { useEffect, useRef } from 'react';
import type { GameState, PlayerId } from '../../../motor/engine/types';
import { ELSO_KOR, KI, KIRALY, T } from '../../../motor/k1241/adat';
import { TERV_AR } from '../../../motor/k1241/terv';
import { sz, szk } from './szoveg';

export interface UtHelyzet { s: GameState; had: string | null; ember: PlayerId | null; kij: number | null }
interface UtLepes { id: string; kor: number; hol: string[]; kesz: (h: UtHelyzet) => boolean }
const PEST = T.Pest!, elt = (n: string): string => `.jobb [data-l=${n}]:not([disabled])`;
const elso = (s: GameState): number => (s.k1241!.kezdet ? ELSO_KOR : 1), ideje = (l: UtLepes, s: GameState): number => (l.kor === 1 ? elso(s) : l.kor);
/** Itt az ideje? A hadba hívást csak 1240 telén mutatja, addig csendben vár. */
export const utIdeje = (i: number, s: GameState): boolean => !!UTMUTATO[i] && ideje(UTMUTATO[i], s) <= s.turn;
/** A `hol` sorrendben próbál: az első látható helyet emeli ki. */
export const UTMUTATO: UtLepes[] = [
  { id: 'kiraly', kor: 1, hol: ['[data-babu=kiraly]'], kesz: (h) => h.had === 'kiraly' },
  { id: 'ember', kor: 1, hol: ['.ember[data-ur=nyugat]', '[data-g=emberek]'], kesz: (h) => h.ember !== null },
  { id: 'megnyer', kor: 1, hol: [elt('megnyer'), '.ember[data-ur=nyugat]', '[data-g=emberek]'], kesz: (h) => h.s.k1241!.lepes < 3 },
  { id: 'terv', kor: 1, hol: ['.jobb [data-l=terv]:not([disabled])', '[data-g=vonal]', '[data-g=orszag]'], kesz: (h) => !!h.s.k1241!.terv || h.s.players[KIRALY]!.gold < TERV_AR[0] || h.s.k1241!.lepes < 1 },
  { id: 'korvege', kor: 1, hol: ['[data-g=korvege]'], kesz: (h) => h.s.turn > elso(h.s) },
  { id: 'pest', kor: 2, hol: [`.nev[data-p="${PEST}"]`, `.varjel[data-p="${PEST}"]`], kesz: (h) => h.kij === PEST },
  { id: 'hivas', kor: 2, hol: [elt('hivas'), `.nev[data-p="${PEST}"]`, `.varjel[data-p="${PEST}"]`], kesz: (h) => h.s.k1241!.urak[KI.kalman!]!.hivtad || Object.values(h.s.k1241!.urak).some((u) => u.sereg !== null) },
  { id: 'indul', kor: 2, hol: ['[data-g=korvege]'], kesz: (h) => h.s.turn > 2 },
];
/** Hol tart? Csak előre megy, és a második kör után vége (-1). */
export function utmutatoLep(i: number, h: UtHelyzet): number {
  if (i < 0 || h.s.turn > 2) return -1; let n = i;
  while (n < UTMUTATO.length && (ideje(UTMUTATO[n]!, h.s) < h.s.turn || UTMUTATO[n]!.kesz(h))) n++; return n >= UTMUTATO.length ? -1 : n;
}
export function Utmutato({ i, kihagy }: { i: number; kihagy: () => void }) {
  const l = UTMUTATO[i]!, gy = useRef<HTMLDivElement>(null), bu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let fut = 0; const gorgetve = new WeakSet<Element>(); const rajz = (): void => {
      fut = requestAnimationFrame(rajz); const g = gy.current, b = bu.current; if (!g || !b) return;
      let r: DOMRect | null = null; for (const h of l.hol) { const e = document.querySelector<HTMLElement>(h); if (e && e.closest('.gorgo') && !gorgetve.has(e)) { gorgetve.add(e); e.scrollIntoView({ block: 'nearest' }); } const x = e?.getBoundingClientRect(); if (e && x && x.width && getComputedStyle(e).visibility !== 'hidden' && x.bottom > 0 && x.right > 0 && x.top < innerHeight && x.left < innerWidth && (!h.startsWith('.varjel') || document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2)?.tagName === 'CANVAS')) { r = x; break; } }
      const w = innerWidth, m = innerHeight, bw = b.offsetWidth, bh = b.offsetHeight; if (!r) { g.style.opacity = '0'; b.style.transform = `translate(${(w - bw) / 2}px,${m * .16}px)`; return; }
      g.style.opacity = '1'; g.style.transform = `translate(${r.left - 7}px,${r.top - 7}px)`; g.style.width = `${r.width + 14}px`; g.style.height = `${r.height + 14}px`;
      // a buborék arra megy, ahol a legtöbb hely van, és sosem takarja a célt
      const h: [number, number, number][] = [[m - r.bottom - bh, r.left + r.width / 2 - bw / 2, r.bottom + 18], [r.top - bh, r.left + r.width / 2 - bw / 2, r.top - bh - 18], [w - r.right - bw, r.right + 18, r.top + r.height / 2 - bh / 2], [r.left - bw, r.left - bw - 18, r.top + r.height / 2 - bh / 2]], [, x, y] = h.sort((a, c) => c[0] - a[0])[0]!;
      b.style.transform = `translate(${Math.max(8, Math.min(w - bw - 8, x)).toFixed(1)}px,${Math.max(8, Math.min(m - bh - 8, y)).toFixed(1)}px)`;
    }; rajz(); return () => cancelAnimationFrame(fut);
  }, [i]);
  return <><div className="utgyuru" ref={gy} aria-hidden="true" /><div className="utbub" ref={bu} role="status" data-ut={l.id}><p>{szk(`ut_${l.id}`)}</p><div><small>{i + 1} / {UTMUTATO.length}</small><button type="button" data-g="kihagy" onClick={kihagy}>{sz('kihagy')}</button></div></div></>;
}
