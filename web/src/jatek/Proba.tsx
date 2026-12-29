// SPDX-License-Identifier: AGPL-3.0-only
/** Fejlesztői csatapróba, a menüből nem érhető el: ?proba=hid | mezo | erdo | hegy, évszak, gyoz | veszt, tatár, magyar csapatszám. Például ?proba=mezo,tel,gyoz,6,9. A `?proba` egyedül a körbejáró Sajó-híd. */
import { useEffect, useRef } from 'react';
import { Sajo, type CsataLeiras } from './sajo';
export default function Proba({ allo, finom, bezar }: { allo: boolean; finom: boolean; bezar: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const [hol, ev = 'tavasz', ki = 'veszt', t = '14', m = '9'] = (new URLSearchParams(location.search).get('proba') ?? '').split(','), nyert = ki === 'gyoz', c = cv.current!;
    const x = new Sajo(c, allo, finom, hol ? { hid: hol === 'hid', evszak: ev as CsataLeiras['evszak'], erdo: hol === 'erdo', hegy: hol === 'hegy', tatar: +t, magyar: +m, tVeszt: nyert ? 5 : 1, mVeszt: nyert ? 1 : 6, nyert, mag: 11 } : null), meret = (): void => x.meret(innerWidth, innerHeight);
    meret(); x.indul(); addEventListener('resize', meret); (window as unknown as { __hid?: Sajo }).__hid = x; return () => { removeEventListener('resize', meret); x.bezar(); };
  }, []);
  return <div className="proba" role="dialog" aria-modal="true" data-proba><canvas ref={cv} aria-hidden="true" /><button type="button" data-g="bezar" style={{ position: 'absolute', right: 16, top: 16 }} onClick={bezar}>×</button></div>;
}
