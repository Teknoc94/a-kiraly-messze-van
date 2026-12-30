// SPDX-License-Identifier: AGPL-3.0-only
/** Az események négy formája: nagy lap képpel, levél, valaki a tanácsban, hír a térképen. Hogy melyik eseményhez melyik tartozik, a jelenetek.ts mondja meg. */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type { GameState } from '../../../motor/engine/types';
import { EMBEREK, T, TARTOMANYOK } from '../../../motor/k1241/adat';
import { csataEselyek } from '../../../motor/k1241/latvany'; import { futasOpciok } from '../../../motor/k1241/harc';
import { kinalt } from '../../../motor/k1241/jelenetek';
import { k } from '../../../motor/k1241/szabaly';
import type { K1241 } from '../../../motor/k1241/tipus';
import { Kovetkezmeny } from './Ikon';
import { kepRovid } from './Lapok';
import { KEPEK, jelenetPar, jelkep, tnev, unev } from './nezet'; import { UT } from '../ut';
import { FUTAS, JELENETEK, ir, sz, szk, van } from './szoveg';
import type { Tabla } from './tabla';

type J = K1241['jelenetek'][number];
interface Prop { s: GameState; j: J; allo: boolean; tabla: Tabla; valaszt: (n: number) => void }
const KESKENY = 700, CEDULA = 24;

const pecsetje = (o: string): string => (KEPEK[`pecs_${o}`] ? `pecs_${o}` : `cim_${o}`);
/** A cédula a hely mellé kerül, és követi, ha a térkép mozog. Keskeny kijelzőn a képernyő alján ül. */
function Cedula({ tabla, hol, children, allo }: { tabla: Tabla; hol: number; children: ReactNode; allo: boolean }) {
  const el = useRef<HTMLDivElement>(null), szar = useRef<HTMLElement>(null), t = TARTOMANYOK[hol]!;
  useEffect(() => { const [x, y] = [t.lon, t.lat]; if (allo) tabla.visz(x, y, 8); else tabla.repul(x, y, 8); }, [tabla, hol, allo]);
  useLayoutEffect(() => {
    let r = 0; const lep = (): void => {
      r = requestAnimationFrame(lep); const e = el.current, z = szar.current; if (!e || !z) return;
      if (innerWidth < KESKENY) { e.style.transform = ''; z.style.display = 'none'; return; }
      const [x, y] = tabla.vetit(t.lon, t.lat), w = e.offsetWidth, h = e.offsetHeight, fent = 70, lent = (document.querySelector('.teendo') ?? document.querySelector('.lent'))?.getBoundingClientRect().top ?? innerHeight;
      let l = x + 90; if (l + w > innerWidth - 12) l = x - w - 90; l = Math.max(12, Math.min(innerWidth - w - 12, l)); const f = Math.max(fent, Math.min(lent - h - 10, y - h * .4));
      e.style.transform = `translate(${Math.round(l)}px,${Math.round(f)}px)`;
      // vékony tintavonal a helytől a céduláig
      const vx = x < l ? l : l + w, vy = Math.max(f + CEDULA, Math.min(f + h - CEDULA, y)), d = Math.hypot(vx - x, vy - y); z.style.display = x > l && x < l + w && y > f && y < f + h ? 'none' : ''; z.style.width = `${d}px`; z.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(vy - y, vx - x)}rad)`;
    }; lep(); return () => cancelAnimationFrame(r);
  }, [tabla, hol]);
  return <><i ref={szar} className="cedulaszar" aria-hidden="true" /><div ref={el} className="esem hir">{children}</div></>;
}

export function JelenetLap({ s, j, allo, tabla, valaszt }: Prop) {
  const jt = JELENETEK[j.id]!, forma = jt.forma, q = k(s), par = jelenetPar(s, j);
  const futA = j.id === 'futas' ? Object.fromEntries(futasOpciok(s, j.p!, j.n === 1).map((o, i) => [String(i), ir(FUTAS, { r: Math.round(o.kockazat * 100), v: Math.round(o.veszt * 100), p: tnev(o.hova ?? j.p!) })])) : {};
  const esely = useMemo(() => (j.id === 'csata1' || j.id === 'csata2' ? csataEselyek(s) : null), [s, j.id]), szaz = (n: number): number => Math.round(n * 100);
  const valaszok = <div className="valaszok" data-db={kinalt(j.id).length}>{kinalt(j.id).map((i) => { const [n, h] = jt.valaszok[i]!, e = esely?.[i]; return <button type="button" className="valasz" key={i} data-v={i} onClick={() => valaszt(i)}><b>{ir(n, par)}</b><Kovetkezmeny t={ir(h, { ...par, ...futA })} />{e && <em className="csesely" data-csesely>{e.length > 1 && szaz(e[0]!) !== szaz(e[1]!) ? sz('csEsely2', { n: szaz(e[0]!), m: szaz(e[1]!) }) : sz('csEsely', { n: szaz(e[0]!) })}</em>}</button>; })}</div>;
  const cim = ir(jt.cim, par), szoveg = ir(jt.szoveg, par), fedo = (belso: ReactNode) => <div className={`fedo f-${forma.f}`} role="dialog" aria-modal="true" aria-label={cim} data-jelenet={j.id} data-forma={forma.f}>{belso}</div>;
  if (forma.f === 'nagy') { const kep = `jel_${j.id}`; return fedo(<div key={j.id} className={`esem nagylap${allo ? '' : ' nyilik'}`}><figure><img src={jelkep(j.id)} alt="" /><figcaption>{kepRovid(kep)}{j.id === 'pest' ? `. ${sz('kotonyKep')}` : ''}</figcaption></figure><div><h2>{cim}</h2><p className="proza">{szoveg}</p>{valaszok}</div></div>); }
  if (forma.f === 'level') {
    const pecset = (forma.pecset ?? []).map((x) => pecsetje(x === 'orszag' ? j.orszag! : x)).filter((x) => KEPEK[x]);
    return fedo(<div key={j.id} className="levelallo"><div className={`esem level${allo ? '' : ' bont'}`}><p className="cimzes">{ir(forma.tol, par)}</p><p className="proza">{szoveg}</p>{pecset.length > 0 && <div className="fuggo">{pecset.map((x) => <img key={x} src={UT(`arc/${x}.webp`)} alt="" title={kepRovid(x)} />)}</div>}</div><div className="esem valaszlap">{valaszok}</div></div>);
  }
  if (forma.f === 'tanacs') {
    const ki = forma.ki === 'ki' ? EMBEREK[j.ki!]!.id : forma.ki, kep = forma.kep === 'ur' ? [`ur_${j.orszag}`, pecsetje(j.orszag!)].find((x) => KEPEK[x]) : (forma.kep ?? (ki === 'orszag' ? pecsetje(j.orszag!) : ki ? `arc_${ki}` : '')), van_ = kep && KEPEK[kep];
    const nev = forma.nev ? ir(forma.nev, par) : unev(ki), tiszt = !forma.nev && van(`t_${ki}`) ? szk(`t_${ki}`) : '';
    return fedo(<div key={j.id} className={`esem tanacs${allo ? '' : ' bejon'}`}>{van_ && <figure className={/^(cim|pecs)_/.test(kep) ? 'pecsetkep' : kep.startsWith('jel_') ? 'targykep' : ''}><img src={UT(`arc/${kep}.webp`)} alt="" /></figure>}<div><p className="beszel"><b>{nev}</b>{tiszt && <span>{tiszt}</span>}</p><p className="mondat">{szoveg}</p>{van_ && <p className="kepsor">{kepRovid(kep)}</p>}</div>{valaszok}</div>);
  }
  const hol = forma.hol === 'kiraly' ? q.kiraly.hol : forma.hol === 'p' ? (j.p ?? q.kiraly.hol) : (T[forma.hol] ?? q.kiraly.hol);
  return fedo(<Cedula key={j.id} tabla={tabla} hol={hol} allo={allo}><p className="holvan">{tnev(hol)}</p><h2>{cim}</h2><p className="proza">{szoveg}</p>{valaszok}</Cedula>);
}
