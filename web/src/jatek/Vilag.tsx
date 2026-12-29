// SPDX-License-Identifier: AGPL-3.0-only
/** Nagyítógombok, kis Európa-térkép a tatárokról szóló hírekkel, visszaszámláló, és ami a kurzor mellett megjelenik. Csak mutat, szabályt nem dönt el. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameState } from '../../../motor/engine/types';
import { EMBEREK, TARTOMANYOK } from '../../../motor/k1241/adat';
import { kulKedv } from '../../../motor/k1241/kulhon';
import type { OrszagId } from '../../../motor/k1241/tipus';
import { UT } from '../ut';
import { evszakKulcs, k, kedvSzo, orszagNev, tamadas, tatarHirek, tnev, unev, uralkodo } from './nezet';
import { Cimer } from './Orszag';
import { sz, szk, type Kulcs } from './szoveg';
import type { Tabla } from './tabla';

// a kép kivágása: scripts/europa_1241.py
const L0 = -11, L1 = 46, B0 = 34, B1 = 60, W = 1000, H = W * 1610 / 2400, X = (l: number): number => (l - L0) / (L1 - L0) * W, Y = (b: number): number => (B1 - b) / (B1 - B0) * H;
const NEVEK: [Kulcs, number, number][] = [['tajFrancia', 2.6, 47], ['tajAngol', -1.4, 52.6], ['tajKaszt', -4.2, 40], ['tajSzic', 15.6, 40.2], ['tajLatin', 26.6, 41.5], ['tajNikaia', 30.2, 39.2], ['tajRusz', 30.5, 57], ['magyar', 20, 47.1]];
export function Nagyito({ tabla, s, jobbra, rejt, kicsi, film }: { tabla: Tabla; s: GameState; jobbra: boolean; rejt: boolean; kicsi: boolean; film: boolean }) {
  const [mod, setMod] = useState<'csuk' | 'kicsi' | 'nagy'>(kicsi ? 'csuk' : 'kicsi'), keret = useRef<SVGPolygonElement>(null), doboz = useRef<HTMLDivElement>(null), [szel, setSzel] = useState(800), gomb = useRef<(HTMLButtonElement | null)[]>([]), t = tamadas(s), hirek = tatarHirek(s), latszik = film && mod === 'nagy' ? 'kicsi' : mod;
  // a feliratok a képernyőn mindig ugyanakkorák, akármekkora a térkép
  useEffect(() => { const d = doboz.current; if (!d) return; const o = new ResizeObserver(() => setSzel(d.clientWidth || 800)); o.observe(d); return () => o.disconnect(); }, [latszik, rejt]); const bm = W / szel;
  useEffect(() => { setMod(kicsi ? 'csuk' : 'kicsi'); }, [kicsi]);
  useEffect(() => { let volt = ''; const f = (): void => { const [a, b] = tabla.nagyithato; if (gomb.current[0]) gomb.current[0].disabled = !a; if (gomb.current[1]) gomb.current[1].disabled = !b; if (!keret.current) return; const u = [[tabla.bal, 0], [innerWidth, 0], [innerWidth, innerHeight], [tabla.bal, innerHeight]].map(([x, y]) => { const [l, c] = tabla.pont(x!, y!); return `${X(l).toFixed(1)},${Y(c).toFixed(1)}`; }).join(' '); if (u !== volt) { volt = u; keret.current.setAttribute('points', u); } }; tabla.mozdult = f; volt = ''; f(); return () => { tabla.mozdult = () => undefined; }; }, [tabla, latszik]);
  const visz = (e: React.PointerEvent<SVGSVGElement>): void => { if (e.type === 'pointermove' && !e.buttons) return; const r = e.currentTarget.getBoundingClientRect(); tabla.repul(L0 + (e.clientX - r.left) / r.width * (L1 - L0), B1 - (e.clientY - r.top) / r.height * (B1 - B0)); };
  const szo = !t ? '' : 'a' in t ? sz('vissz', t) : 'most' in t ? sz('visszMost') : t.bent ? sz('visszBent', { n: t.bent }) : sz('visszTavol'), n = latszik === 'nagy' ? 1 : 2.6;
  if (rejt) return null;
  return <div className={`vilagsav${jobbra ? ' jobbra' : ''}${film ? ' filmes' : ''}`}>
    <div className="nagyito" role="group"><button type="button" data-g="nagyit" ref={(e) => { gomb.current[0] = e; }} title={sz('nagyit')} aria-label={sz('nagyit')} onClick={() => tabla.gorget(-280)}>+</button><button type="button" data-g="kicsinyit" ref={(e) => { gomb.current[1] = e; }} title={sz('kicsinyit')} aria-label={sz('kicsinyit')} onClick={() => tabla.gorget(280)}>−</button><button type="button" data-g="egesz" title={sz('egeszOrszag')} aria-label={sz('egeszOrszag')} onClick={() => tabla.repul(20, 46.75, tabla.egesz())}><svg viewBox="0 0 16 16" width="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></svg></button></div>
    <section className={`vilag ${latszik}`} data-vilag={latszik}>
      <header>{szo ? <p className={`vissza${'a' in t! && t.a > 2 ? '' : ' kozel'}`} data-vissza title={sz('visszSugo')}><svg viewBox="0 0 14 18" width="13" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M1 1h12M1 17h12M2.500 1c0 5 4.500 5 4.500 8s-4.500 3-4.500 8M11.500 1c0 5-4.500 5-4.500 8s4.500 3 4.500 8" /><path d="M4 16l3-3 3 3z" fill="currentColor" /></svg><span>{szo}{'bent' in t! && t.marad > 0 && <small>{sz('visszMarad', { n: t.marad })}</small>}</span></p> : <p className="vissza">{sz('europa')}</p>}
        {latszik !== 'csuk' && !film && <button type="button" data-g="europanagy" title={sz(mod === 'nagy' ? 'europaKicsi' : 'europaNagy')} aria-label={sz(mod === 'nagy' ? 'europaKicsi' : 'europaNagy')} onClick={() => setMod(mod === 'nagy' ? 'kicsi' : 'nagy')}>{mod === 'nagy' ? '⤡' : '⤢'}</button>}
        <button type="button" data-g="europa" aria-expanded={latszik !== 'csuk'} title={sz(latszik === 'csuk' ? 'europaNyit' : 'europaCsuk')} aria-label={sz(latszik === 'csuk' ? 'europaNyit' : 'europaCsuk')} onClick={() => setMod(latszik === 'csuk' ? 'kicsi' : 'csuk')}>{latszik === 'csuk' ? '▴' : '▾'}</button></header>
      {latszik !== 'csuk' && <div className="europa" ref={doboz}><img src={UT('terkep/t41_europa.webp')} alt={sz('europa')} draggable={false} />
        <svg viewBox={`0 0 ${W} ${H}`} onPointerDown={visz} onPointerMove={visz}>
          {(() => { const ut = hirek.filter((h) => h.id[0] !== 'a'); return <path className="tatarut" d={ut.map((h, i) => `${i ? 'L' : 'M'}${X(h.l).toFixed(1)} ${Y(h.b).toFixed(1)}`).join('')} style={{ strokeWidth: 2.2 * n }} />; })()}
          <polygon ref={keret} className="keret" style={{ strokeWidth: 1.6 * n }} />
          {latszik === 'nagy' && NEVEK.filter(([f]) => szel > 520 || !['tajLatin', 'tajNikaia', 'tajKaszt'].includes(f)).map(([f, l, b]) => <text key={f} x={X(l)} y={Y(b)} className={`taj${f === 'magyar' ? ' mi' : ''}`} style={{ fontSize: (f === 'magyar' ? 18 : 15) * bm, strokeWidth: 3.5 * bm }}>{sz(f)}</text>)}
          {hirek.map((h) => { const friss = h.kor === s.turn && h.id[0] === 'a', x = X(h.l), y = Y(h.b), mikor = friss ? sz('frissHir') : sz('regiHir', { k: sz(evszakKulcs(s, h.kor)) }); return <g key={h.id} className={`tatarhir${friss ? ' friss' : ''}`} data-tatarhir={h.id}><title>{`${h.nev} · ${friss ? (h.n == null ? sz('kerdoCsapat') : sz('hanyCsapat', { n: h.n })) + ' · ' : ''}${mikor}`}</title><circle cx={x} cy={y} r={(friss ? 5.4 : 4.2) * n} style={{ strokeWidth: 1.5 * n }} />{latszik === 'nagy' && !friss && szel > 640 && <text style={{ fontSize: 13 * bm, strokeWidth: 3.5 * bm }} x={x} y={y + (h.id === 'csernyihiv' ? -24 : 19) * bm} textAnchor={h.l > 38 ? 'end' : 'middle'}>{h.nev}<tspan x={x} dy={14 * bm} style={{ fontSize: 12 * bm }}>{sz(evszakKulcs(s, h.kor))}</tspan></text>}</g>; })}
          {k(s).kiraly.szabad && (() => { const h = TARTOMANYOK[k(s).kiraly.hol]!, x = X(h.lon), y = Y(h.lat), r = 5.6 * n; return <path className="kiralyhely" d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} style={{ strokeWidth: 1.4 * n }}><title>{sz('n_bela')}</title></path>; })()}
        </svg></div>}
      {latszik === 'nagy' && <ul className="hirsor">{hirek.map((h) => <li key={h.id}><b>{h.nev}</b> <small>{h.id[0] === 'a' ? `${h.n == null ? sz('kerdoCsapat') : sz('hanyCsapat', { n: h.n })} · ${sz('frissHir')}` : sz('regiHir', { k: sz(evszakKulcs(s, h.kor)) })}</small></li>)}</ul>}
    </section></div>;
}
/** A kurzor mellett: melyik ország ez, ki az ura, és milyen a viszonyotok. */
export function Folott({ s, mi, x, y }: { s: GameState; mi: OrszagId | number; x: number; y: number }) {
  const e = useRef<HTMLDivElement>(null); useLayoutEffect(() => { const d = e.current!; d.style.left = `${Math.max(6, x + 20 + d.offsetWidth > innerWidth - 6 ? x - 16 - d.offsetWidth : x + 20)}px`; d.style.top = `${Math.max(6, Math.min(y + 16, innerHeight - d.offsetHeight - 6))}px`; });
  if (typeof mi === 'number') { const t = TARTOMANYOK[mi]!; return <div ref={e} className="folott" role="tooltip" data-folott={mi}><b>{tnev(mi)}</b>{t.bel && <small>{sz('magyar')}</small>}{t.bel && EMBEREK[s.provinces[mi]!.owner] && <p>{sz('kinekFold', { n: unev(s.provinces[mi]!.owner) })}</p>}</div>; }
  const u = k(s).kul[mi], r = uralkodo(s, mi);
  return <div ref={e} className={`folott f-${u.viszony}`} role="tooltip" data-folott={mi}><div className="fsor"><Cimer id={mi} /><span><b>{orszagNev(mi)}</b><small>{r.nev}</small></span></div><p>{sz('kapcs')}: <strong className={`v-${u.viszony}`}>{szk(`vis_${u.viszony}`)}</strong> · {kedvSzo(kulKedv(s, mi))}</p><p className="halk">{szk(`kapcs_${u.viszony}`)}</p>{mi !== 'papa' && <p className="halk">{sz('seregeO', { n: u.ero })}</p>}<small className="arany">{sz('kattInfo')}</small></div>;
}
