// SPDX-License-Identifier: AGPL-3.0-only
/** Családfa: Béla testvérei és gyermekei, mindig annyi, amennyi az adott évig megtörtént. Források: kutatas/csalad.md. Kép csak ahhoz van, akiről maradt; a többinél kezdőbetű áll. */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { GameState } from '../../../motor/engine/types';
import { k } from '../../../motor/k1241/szabaly';
import { kepFelirat } from './Lapok';
import { ir, sz } from './szoveg';

interface Tag { id: string; nev: [string, string]; kep?: string; mi: (kor: number) => [string, string]; tol?: number; halott?: (kor: number) => boolean; kiraly?: true }
const TESTVER: Tag[] = [
  { id: 'maria', nev: ['Mária', 'Mary'], halott: () => true, mi: () => ['Bulgária cárnéja volt.', 'She was tsaritsa of Bulgaria.'] },
  { id: 'bela', nev: ['Béla', 'Béla'], kep: 'arc_bela', kiraly: true, mi: () => ['Te vagy az.', 'This is you.'] },
  { id: 'erzsebet', nev: ['Erzsébet', 'Elizabeth'], kep: 'ur_erzsebet', halott: () => true, mi: () => ['Marburgban halt meg 1231-ben. Szent.', 'Died at Marburg in 1231. A saint.'] },
  { id: 'kalman', nev: ['Kálmán', 'Coloman'], mi: () => ['Szlavónia hercege. Az öcséd.', 'Duke of Slavonia. Your brother.'] },
  { id: 'andras', nev: ['András', 'Andrew'], halott: () => true, mi: () => ['Halics hercege volt.', 'He was prince of Halych.'] },
  { id: 'jolanta', nev: ['Jolánta', 'Yolanda'], mi: () => ['Féltestvéred. Aragónia királynéja.', 'Your half-sister. Queen of Aragon.'] },
];
const GYERMEK: Tag[] = [
  { id: 'kinga', nev: ['Kinga', 'Kinga'], kep: 'ur_kinga', mi: (t) => (t < -3 ? ['A legidősebb. Boleszláv, Sandomir hercege kéri.', 'The eldest. Bolesław, duke of Sandomierz, asks for her.'] : ['1239 óta Boleszláv sandomiri herceg jegyese vagy felesége: a források nem egyeznek.', 'Since 1239 betrothed or married to Bolesław, duke of Sandomierz: sources disagree.']) },
  { id: 'margit1', nev: ['Margit', 'Margaret'], mi: (t) => (t < 15 ? ['Veletek van.', 'She is with you.'] : ['A valóságban a menekülés alatt halt meg, Dalmáciában.', 'In truth she died in flight, in Dalmatia.']) },
  { id: 'anna', nev: ['Anna', 'Anna'], mi: (t) => (t < 16 ? ['Veletek van.', 'She is with you.'] : ['Rosztyiszlav rusz herceghez megy.', 'She marries Rostislav, a prince of Rus.']) },
  { id: 'katalin', nev: ['Katalin', 'Catherine'], mi: (t) => (t < 15 ? ['Veletek van.', 'She is with you.'] : ['A valóságban a menekülés alatt halt meg, Dalmáciában.', 'In truth she died in flight, in Dalmatia.']) },
  { id: 'erzsebet2', nev: ['Erzsébet', 'Elizabeth'], mi: () => ['A nagynénje nevét kapta.', 'Named after her aunt.'] },
  { id: 'konstancia', nev: ['Konstancia', 'Constance'], mi: (t) => (t < 19 ? ['Kicsi még.', 'Still small.'] : ['Halicsba készül, Danyiil fiához.', 'Bound for Halych and Danylo’s son.']) },
  { id: 'jolan', nev: ['Jolán', 'Yolanda'], mi: () => ['Később Lengyelországba megy férjhez.', 'She will later marry into Poland.'] },
  { id: 'istvan', nev: ['István', 'Stephen'], kep: 'ur_istvan', tol: -1, mi: () => ['1239 decemberében született. Az örökös.', 'Born in December 1239. The heir.'] },
  { id: 'margit2', nev: ['Margit', 'Margaret'], tol: 13, mi: () => ['A menekülés alatt született, 1242 elején.', 'Born in flight, early in 1242.'] },
  { id: 'bela2', nev: ['Béla', 'Béla'], tol: 20, mi: () => ['A legkisebb. A születése éve vitatott.', 'The youngest. His birth year is disputed.'] },
];
function Kartya({ t, kor }: { t: Tag; kor: number }) {
  return <li className={`cst${t.halott?.(kor) ? ' oda' : ''}${t.kiraly ? ' te' : ''}`} data-tag={t.id}>{t.kep ? <img src={`${import.meta.env.BASE_URL}m/arc/${t.kep}.webp`} alt="" title={kepFelirat(t.kep)} /> : <i aria-hidden="true">{ir(t.nev)[0]}</i>}<span><b>{ir(t.nev)}{t.halott?.(kor) ? ' †' : ''}</b><small>{ir(t.mi(kor))}</small></span></li>;
}
export function Csalad({ s, bezar }: { s: GameState; bezar: () => void }) {
  useEffect(() => { const f = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); bezar(); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, [bezar]);
  const kor = s.turn, n = k(s).lany;
  return createPortal(<div className="fedo" role="dialog" aria-modal="true" aria-label={sz('csalad')}><div className="lapnagy csalad"><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><h2>{sz('csalad')}</h2>
    <p className="cssz"><b>{sz('csApa')}</b><small>{sz('csApaT')}</small></p><ul className="cssor">{TESTVER.map((t) => <Kartya key={t.id} t={t} kor={kor} />)}</ul>
    <p className="cssz"><b>{sz('csPar')}</b><small>{sz('csParT')}</small></p><ul className="cssor">{GYERMEK.filter((t) => kor >= (t.tol ?? -99)).map((t) => <Kartya key={t.id} t={t} kor={kor} />)}</ul>
    <p className="nagysor">{sz(n > 0 ? 'csLany' : 'csNincsLany', { n })}</p><p className="kepsor">{sz('csForras')}</p></div></div>, document.querySelector('.jatek') ?? document.body);
}
