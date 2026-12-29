// SPDX-License-Identifier: AGPL-3.0-only
/** Csatajelenet a játékban: valódi 3D, kész modellekből (sajo.ts). A kimenetet és a veszteséget a motor már eldöntötte, ez csak megmutatja.
 *  Amíg a modellek betöltődnek, vagy ha a gép nem tud 3D-t, egy korabeli csatakép látszik, rajzolt alakok nélkül. */
import { useEffect, useRef, useState } from 'react';
import { KONNYU } from '../ut';
import { jelkep } from './nezet';
import type { CsataLeiras } from './sajo';
import { sz } from './szoveg';

interface Prop { mienk: number; ovek: number; veszt: number; tveszt: number; nyert: boolean; hely: string; allo: boolean; finom: boolean; kep: string; le: Omit<CsataLeiras, 'tatar' | 'magyar' | 'tVeszt' | 'mVeszt' | 'nyert'> }
export function CsataKep({ mienk, ovek, veszt, tveszt, nyert, hely, allo, finom, kep, le }: Prop) {
  const cv = useRef<HTMLCanvasElement>(null), [kesz, setKesz] = useState(false);
  useEffect(() => {
    let el = true, x: import('./sajo').Sajo | null = null; const c = cv.current!, m = (): void => x?.meret(c.clientWidth, c.clientHeight);
    void import('./sajo').then(async ({ Sajo }) => {
      if (!el) return; x = new Sajo(c, allo, finom && !KONNYU, { ...le, tatar: ovek, magyar: mienk, tVeszt: tveszt, mVeszt: veszt, nyert }); (window as unknown as { __hid?: unknown }).__hid = x; m(); addEventListener('resize', m);
      await x.kesz; if (!el) return; x.indul(); setKesz(true);
    }).catch(() => { /* nincs WebGL vagy nem jött le a modell: marad a korabeli kép */ });
    return () => { el = false; removeEventListener('resize', m); x?.bezar(); };
  }, []);
  return <figure className={`csatakep${allo ? ' allo' : ''}${kesz ? ' kesz' : ''}`} data-csatakep data-harom={kesz}><img src={jelkep(kep)} alt="" /><canvas ref={cv} aria-hidden="true" /><figcaption><b>{sz(nyert ? 'csNyert' : 'csVeszt')} · {hely}</b><span><i className="mi" />{sz('csMi', { n: mienk, v: veszt })}</span><span><i className="ok" />{sz('csOk', { n: ovek, v: tveszt })}</span></figcaption></figure>;
}
