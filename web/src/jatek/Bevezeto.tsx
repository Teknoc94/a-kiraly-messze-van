// SPDX-License-Identifier: AGPL-3.0-only
/** A bevezető (71 mp): a film.ts egyetlen, vágatlan felvétele, mondatonkénti felirattal. Az órát a hang adja (lant.ts, introIdo). Az utolsó másodpercben a kép áttűnik a játék térképébe. */
import { introSzazalek } from './elore';
import { useEffect, useRef, useState } from 'react';
import { Film } from './film';
import { kepFelirat } from './Lapok';
import { introIdo } from './lant';
import { sz, type Kulcs } from './szoveg';
import type { Tabla } from './tabla';

/** Mikor hangzik el a mondat a kész felvételen (mért adat). */
const MONDATOK: [number, number, Kulcs][] = [[2.2, 4.75, 'in1'], [5.12, 9.9, 'in2'], [10.44, 15.1, 'in3'], [15.48, 18.1, 'in4'], [18.47, 20.2, 'in5'], [20.46, 22.9, 'in6'], [24.06, 26.75, 'in7'], [27.09, 32.1, 'in8'], [32.6, 36.4, 'in9'], [37.78, 39.4, 'in10'], [39.67, 42.4, 'in11'], [42.68, 45.3, 'in12'], [46.86, 48.4, 'in13'], [48.67, 50.45, 'in14'], [50.73, 55.2, 'in15'], [55.48, 59.6, 'in16'], [60.74, 63.95, 'in17'], [64.11, 66.4, 'in18']];
/** Kis képaláírás a sarokban: mi látszik, és mikor történt. */
const KEPCIMEK: [number, number, () => string][] = [[11.2, 14.6, () => kepFelirat('jel_koronazas')], [27.5, 29, () => `${sz('inRj')}, ${sz('inRjD')}`], [29.1, 30.6, () => `${sz('inKo')}, ${sz('inKoD')}`], [30.7, 32.2, () => `${sz('inMo')}, ${sz('inMoD')}`], [32.3, 34.2, () => `${sz('inVl')}, ${sz('inVlD')}`], [37.6, 42, () => sz('inLevelKep')], [53.4, 58.6, () => kepFelirat('jel_foldker')]];
/** Innen áll a filmkép. Alatta felébred a játék térképe ugyanabban a beállításban, és rajta, még láthatatlanul, a következő ablak. Amikor már simán fut, a kép lassan beleolvad, az ablak pedig utána úszik elő (stilus.css, .attunik). Átugráskor feketéből, rövidebben. */
const ATTUNIK = 70, HOSSZ = 3500, ROVID = 1900;
const veg = (x: number): number => Math.max(0, Math.min(1, x)), hol = (l: readonly (readonly [number, number, unknown])[], t: number, a = 0, b = 0): number => l.findIndex(([k, w]) => t >= k - a && t < w + b);

export default function Bevezeto({ tabla, allo, ugras, indul, halkul, ebred, kihagy, vege }: { tabla: Tabla; allo: boolean; ugras: boolean; indul: () => void; halkul: () => void; ebred: () => void; kihagy: () => void; vege: () => void }) {
  const [szaz, setSzaz] = useState(introSzazalek), [mondat, setMondat] = useState(-1), [kepcim, setKepcim] = useState<[number, boolean]>([0, false]), [tolt, setTolt] = useState(true), gyok = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), akt = useRef({ ugras, indul, halkul, ebred, vege }); akt.current = { ugras, indul, halkul, ebred, vege };
  useEffect(() => { if (!tolt) return; const i = setInterval(() => setSzaz(introSzazalek()), 250); return () => clearInterval(i); }, [tolt]);
  useEffect(() => {
    const G = gyok.current!, film = new Film(cv.current!); film.allo = allo; film.cim = sz('cim'); const messze = (): number => Math.min(tabla.egesz(), 17.8 * innerHeight / Math.max(200, innerWidth)); let raf = 0, el = false, m = -1, kc = -1, ugrott = 0, veT = 0, tunik = 0, elozo = 0, sima = 0, fut = false; tabla.rejtve = true;
    const zar = (): void => { if (el) return; el = true; tabla.rejtve = false; akt.current.vege(); };
    const kocka = (): void => {
      if (el) return; raf = requestAnimationFrame(kocka); const most = performance.now();
      if (akt.current.ugras && !ugrott) ugrott = most; const uk = ugrott ? 1 - veg((most - ugrott) / 600) : 1; const kesz = !!ugrott && (!fut || uk === 0); if (!fut && !kesz) return;
      const t = veT ? ATTUNIK + (most - veT) / 1000 : introIdo(); G.dataset.t = t.toFixed(2); if (!veT && fut) { film.zaroT = messze(); film.igazit(innerWidth, innerHeight, devicePixelRatio); film.rajz(Math.min(t, 71), uk); }
      const i = hol(MONDATOK, t, .05, .25); if (i !== m) { m = i; setMondat(i); } const k = hol(KEPCIMEK, t); if (k !== kc) { kc = k; setKepcim((r) => [k < 0 ? r[0] : k, k >= 0]); }
      if (!veT && (kesz || t >= ATTUNIK && !ugrott)) { veT = most; if (fut) film.urit(); tabla.rejtve = false; if (!ugrott) akt.current.halkul(); akt.current.ebred(); } else if (veT && !tunik) { sima = most - elozo < 60 ? sima + 1 : 0; if (sima > 3 || most - veT > 4000) { tunik = most; G.classList.add('attunik'); if (ugrott) G.classList.add('rovid'); G.dataset.ebredes = String(Math.round(most - veT)); } } else if (tunik && most - tunik > (ugrott ? ROVID : HOSSZ)) zar(); if (veT) { const k = tunik ? veg((most - tunik - 1200) / 2100) : 0, T0 = messze(); tabla.visz(20, 46.75, T0 + (tabla.egesz() - T0) * k * k * (3 - 2 * k)); } elozo = most;
    };
    raf = requestAnimationFrame(kocka);
    film.tolt().then(async () => { if (el) return; await new Promise((r) => setTimeout(r, 30)); if (el || akt.current.ugras) return; film.bemer(innerWidth, innerHeight, devicePixelRatio); G.dataset.minoseg = `${film.minoseg} ${film.koltseg.toFixed(1)}`; G.dataset.betolt = JSON.stringify(film.idok); if (el || akt.current.ugras) return; setTolt(false); akt.current.indul(); fut = true; }).catch((e: unknown) => { console.warn('A bevezető képe nem indult el', e); zar(); });
    return () => { cancelAnimationFrame(raf); el = true; tabla.rejtve = false; film.torol(); };
  }, [tabla, allo]);
  return <div ref={gyok} className="bevezeto bfilm" role="dialog" aria-modal="true" aria-label={sz('bevezetoMenu')} data-bevezeto>
    <canvas ref={cv} aria-hidden="true" /><p className={`bkepcim${kepcim[1] ? ' lat' : ''}`}>{KEPCIMEK[kepcim[0]]![2]()}</p>
    <p className="bfelirat" aria-live="polite">{tolt && <span>{sz('introTolt')} {szaz < 100 ? `${szaz}%` : ''}</span>}{mondat >= 0 && <span key={mondat}>{sz(MONDATOK[mondat]![2])}</span>}</p>
    <button type="button" data-g="atugrom" onClick={kihagy} disabled={ugras}>{sz('atugrom')} <small>Esc</small></button>
  </div>;
}
