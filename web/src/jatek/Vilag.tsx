// SPDX-License-Identifier: AGPL-3.0-only
/** Nagyítógombok, kis Európa-térkép a tatárokról szóló hírekkel, visszaszámláló, és ami a kurzor mellett megjelenik. Csak mutat, szabályt nem dönt el. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameState } from '../../../motor/engine/types';
import { EMBEREK, TARTOMANYOK } from '../../../motor/k1241/adat';
import { kulKedv } from '../../../motor/k1241/kulhon';
import type { OrszagId } from '../../../motor/k1241/tipus';
import { UT } from '../ut';
import { evszakKulcs, k, kedvSzo, orszagNev, tamadas, tatarHirek, tnev, unev, uralkodo, type Babu, nagyBetu, viszKulcs } from './nezet';
import { Ikon } from './Ikon';
import { Cimer } from './Orszag';
import { sz, szk, type Kulcs } from './szoveg';
import type { Tabla } from './tabla';

// a kép kivágása: scripts/europa_1241.py
const L0 = -11, L1 = 46, B0 = 34, B1 = 60, W = 1000, H = W * 1610 / 2400, X = (l: number): number => (l - L0) / (L1 - L0) * W, Y = (b: number): number => (B1 - b) / (B1 - B0) * H;
/** A kis térkép kivágása: a királyság és a szomszédai. */
const KL0 = 11.5, KL1 = 30.5, KB0 = 42.2, KB1 = 51.4, KKX = .68;
const NEVEK: [Kulcs, number, number][] = [['tajFrancia', 2.6, 47], ['tajAngol', -1.4, 52.6], ['tajKaszt', -4.2, 40], ['tajSzic', 15.6, 40.2], ['tajLatin', 26.6, 41.5], ['tajNikaia', 30.2, 39.2], ['tajRusz', 33.5, 57.6], ['tajLitvan', 24.6, 55.3], ['tajNemetL', 20.3, 54.1], ['tajKijev', 28.6, 49.8], ['tajCsern', 36.3, 50.9], ['magyar', 20, 47.1]];
/** Nagyítógombok a térkép jobb felső sarkában. */
export function Nagyito({ tabla, jobbra, terkep, nyitva, birtok, birtokBe }: { birtok?: (() => void) | undefined; birtokBe: boolean; tabla: Tabla; jobbra: boolean; /** Telefonon ez nyitja a kis térképet. */ terkep?: (() => void) | undefined; nyitva?: boolean }) {
  const gomb = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => tabla.figyel(() => { const [a, b] = tabla.nagyithato; if (gomb.current[0]) gomb.current[0].disabled = !a; if (gomb.current[1]) gomb.current[1].disabled = !b; }), [tabla]);
  return <div className={`vilagsav${jobbra ? ' jobbra' : ''}`}><div className="nagyito" role="group">{terkep && <button type="button" data-g="kisterkep" aria-expanded={!!nyitva} title={sz('kisterkep')} aria-label={sz('kisterkep')} onClick={terkep}><svg viewBox="0 0 20 16" width="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M1 3l6-2 6 2 6-2v12l-6 2-6-2-6 2zM7 1v12M13 3v12" /></svg></button>}{birtok && <button type="button" data-g="birtokok" aria-pressed={birtokBe} title={sz('birtokNez')} aria-label={sz('birtokNez')} onClick={birtok}><svg viewBox="0 0 20 16" width="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 15V1h13l-3 4 3 4H3" /></svg></button>}<button type="button" data-g="nagyit" ref={(e) => { gomb.current[0] = e; }} title={sz('nagyit')} aria-label={sz('nagyit')} onClick={() => tabla.gorget(-280)}>+</button><button type="button" data-g="kicsinyit" ref={(e) => { gomb.current[1] = e; }} title={sz('kicsinyit')} aria-label={sz('kicsinyit')} onClick={() => tabla.gorget(280)}>−</button><button type="button" data-g="egesz" title={sz('egeszOrszag')} aria-label={sz('egeszOrszag')} onClick={() => tabla.repul(20, 47.05, tabla.egesz())}><svg viewBox="0 0 16 16" width="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></svg></button></div></div>;
}
/** Mikor várható a tatár? Csak azt mondja meg, amit a játékos már tudhat. */
export function Vissza({ s }: { s: GameState }) {
  const t = tamadas(s), szo = !t ? '' : 'a' in t ? sz('vissz', t) : 'most' in t ? sz('visszMost') : t.bent ? sz('visszBent', { n: t.bent }) : sz('visszTavol'); if (!szo) return null;
  return <span className={`vissza${'a' in t! && t.a > 2 ? '' : ' kozel'}`} data-vissza title={sz('visszSugo')}><Ikon id="ido" /> <span className="hosszu">{szo}</span><span className="rovid">{!t ? '' : 'a' in t ? sz('visszR', t) : 'most' in t ? sz('visszMostR') : t.bent ? sz('visszBentR', { n: t.bent }) : sz('visszTavolR')}</span>{'bent' in t! && t.marad > 0 && <small> {sz('visszMarad', { n: t.marad })}</small>}</span>;
}
/** Az állandó kis térkép: a földek birtokosaik színében, a saját seregek, az ismert tatárok, és amit a kamera most lát. */
export function KisTerkep({ tabla, s, babuk, europa }: { tabla: Tabla; s: GameState; babuk: Babu[]; europa: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), keret = useRef<SVGPolygonElement>(null), KW = 440, KH = Math.round(KW * (KB1 - KB0) / ((KL1 - KL0) * KKX)), kx = (l: number): number => (l - KL0) / (KL1 - KL0) * KW, ky = (b: number): number => (KB1 - b) / (KB1 - KB0) * KH, szinek = TARTOMANYOK.map((_, p) => s.provinces[p]!.owner).join();
  useEffect(() => {
    const g = cv.current!.getContext('2d', { willReadFrequently: true })!, im = tabla.azon, m = tabla.utolso?.mezok; if (!im || !m) return; const [tl0, tl1, tb0, tb1] = tabla.kiterjedes, fw = im.width, fh = im.height;
    g.imageSmoothingEnabled = false; g.drawImage(im, (KL0 - tl0) / (tl1 - tl0) * fw, (tb1 - KB1) / (tb1 - tb0) * fh, (KL1 - KL0) / (tl1 - tl0) * fw, (KB1 - KB0) / (tb1 - tb0) * fh, 0, 0, KW, KH);
    const d = g.getImageData(0, 0, KW, KH), id = new Uint8Array(KW * KH); for (let i = 0; i < id.length; i++) id[i] = d.data[i * 4]!; const c = m.map((x) => [parseInt(x.szin.slice(1, 3), 16), parseInt(x.szin.slice(3, 5), 16), parseInt(x.szin.slice(5, 7), 16), x.bel ? 1 : 0] as const), papir = [226, 214, 186], viz = [150, 168, 176];
    for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) { const i = y * KW + x, n = id[i]!, e = c[n - 1], f = e ? (e[3] ? .62 : .2) : 0, vonal = (x > 0 && id[i - 1] !== n) || (y > 0 && id[i - KW] !== n); for (let k = 0; k < 3; k++) d.data[i * 4 + k] = vonal ? 62 : e ? papir[k]! * (1 - f) + e[k]! * f : viz[k]!; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
  }, [tabla, szinek, tabla.azon]);
  useEffect(() => { let volt = ''; return tabla.figyel(() => { if (!keret.current) return; const u = [[tabla.bal, 0], [innerWidth, 0], [innerWidth, innerHeight - tabla.lent], [tabla.bal, innerHeight - tabla.lent]].map(([x, y]) => { const [l, c] = tabla.pont(x!, y!); return `${kx(l).toFixed(1)},${ky(c).toFixed(1)}`; }).join(' '); if (u !== volt) { volt = u; keret.current.setAttribute('points', u); } }); }, [tabla]);
  const visz = (e: React.PointerEvent<SVGSVGElement>): void => { if (e.type === 'pointermove' && !e.buttons) return; const r = e.currentTarget.getBoundingClientRect(); tabla.repul(KL0 + (e.clientX - r.left) / r.width * (KL1 - KL0), KB1 - (e.clientY - r.top) / r.height * (KB1 - KB0)); };
  return <div className="kisterkep" data-kisterkep><canvas ref={cv} width={KW} height={KH} /><svg viewBox={`0 0 ${KW} ${KH}`} onPointerDown={visz} onPointerMove={visz}>
    {babuk.map((x) => { const t = TARTOMANYOK[x.p]!, X = kx(t.lon), Y = ky(t.lat); return x.ellen ? <path key={x.id} data-kt="tatar" d={`M${X} ${Y - 13}L${X + 12} ${Y + 9}H${X - 12}Z`} fill="#a3251a" stroke="#fbf3df" strokeWidth="2.5" /> : x.ur !== null && !x.kiraly && !Object.values(s.armies).some((a) => a.owner === x.ur) ? null : <circle key={x.id} data-kt="sajat" cx={X} cy={Y} r={x.kiraly ? 11 : 7.5} fill={x.kiraly ? '#1f4b86' : '#4d74a6'} stroke="#fbf3df" strokeWidth="2.500" />; })}
    <polygon ref={keret} className="kkeret" /></svg><button type="button" data-g="europa" title={sz('europaNyit')} aria-label={sz('europaNyit')} onClick={europa}><svg viewBox="0 0 16 16" width="15" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9.500 2H14v4.500M14 2 9 7M6.500 14H2V9.500M2 14l5-5" /></svg></button></div>;
}
/** A nagy Európa-térkép a tatárokról szóló hírekkel. */
export function Europa({ tabla, s, bezar }: { tabla: Tabla; s: GameState; bezar: () => void }) {
  const doboz = useRef<HTMLDivElement>(null), [szel, setSzel] = useState(800), hirek = tatarHirek(s), keret = useRef<SVGPolygonElement>(null), bm = W / szel, n = 1;
  useEffect(() => { const d = doboz.current; if (!d) return; const o = new ResizeObserver(() => setSzel(d.clientWidth || 800)); o.observe(d); return () => o.disconnect(); }, []);
  useEffect(() => tabla.figyel(() => { keret.current?.setAttribute('points', [[tabla.bal, 0], [innerWidth, 0], [innerWidth, innerHeight], [tabla.bal, innerHeight]].map(([x, y]) => { const [l, c] = tabla.pont(x!, y!); return `${X(l).toFixed(1)},${Y(c).toFixed(1)}`; }).join(' ')); }), [tabla]);
  const visz = (e: React.PointerEvent<SVGSVGElement>): void => { const r = e.currentTarget.getBoundingClientRect(); tabla.repul(L0 + (e.clientX - r.left) / r.width * (L1 - L0), B1 - (e.clientY - r.top) / r.height * (B1 - B0)); bezar(); };
  return <div className="fedo" role="dialog" aria-modal="true" aria-label={sz('europa')} data-vilag="nagy"><section className="ablak vilag"><button type="button" className="x" data-g="europacsuk" onClick={bezar} aria-label={sz('bezar')}>×</button><h2>{sz('europa')}</h2><div className="europa" ref={doboz}><img src={UT('terkep/t41_europa.webp')} alt={sz('europa')} draggable={false} />
        <svg viewBox={`0 0 ${W} ${H}`} onPointerDown={visz}>
          {(() => { const ut = hirek.filter((h) => h.id[0] !== 'a'); return <path className="tatarut" d={ut.map((h, i) => `${i ? 'L' : 'M'}${X(h.l).toFixed(1)} ${Y(h.b).toFixed(1)}`).join('')} style={{ strokeWidth: 2.2 * n }} />; })()}
          <polygon ref={keret} className="keret" style={{ strokeWidth: 1.6 * n }} />
          {NEVEK.filter(([f]) => szel > 520 || !['tajLatin', 'tajNikaia', 'tajKaszt', 'tajLitvan', 'tajNemetL', 'tajKijev', 'tajCsern'].includes(f)).map(([f, l, b]) => <text key={f} x={X(l)} y={Y(b)} className={`taj${f === 'magyar' ? ' mi' : ''}`} style={{ fontSize: (f === 'magyar' ? 20 : 16) * bm, strokeWidth: 3.5 * bm }}>{sz(f)}</text>)}
          {hirek.map((h) => { const friss = h.kor === s.turn && h.id[0] === 'a', x = X(h.l), y = Y(h.b), mikor = friss ? sz('frissHir') : sz('regiHir', { k: sz(evszakKulcs(s, h.kor)) }); return <g key={h.id} className={`tatarhir${friss ? ' friss' : ''}`} data-tatarhir={h.id}><title>{`${h.nev} · ${friss ? (h.n == null ? sz('kerdoCsapat') : sz('hanyCsapat', { n: h.n })) + ' · ' : ''}${mikor}`}</title><circle cx={x} cy={y} r={(friss ? 5.4 : 4.2) * n} style={{ strokeWidth: 1.5 * n }} />{!friss && szel > 640 && <text style={{ fontSize: 16 * bm, strokeWidth: 3.5 * bm }} x={x} y={y + (h.id === 'csernyihiv' ? -11 : 21) * bm} textAnchor={h.l > 38 ? 'end' : 'middle'}>{h.nev}</text>}</g>; })}
          {k(s).kiraly.szabad && (() => { const h = TARTOMANYOK[k(s).kiraly.hol]!, x = X(h.lon), y = Y(h.lat), r = 5.6 * n; return <path className="kiralyhely" d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} style={{ strokeWidth: 1.4 * n }}><title>{sz('n_bela')}</title></path>; })()}
        </svg></div>
      <ul className="hirsor">{hirek.map((h) => <li key={h.id}><b>{h.nev}</b> <small>{h.id[0] === 'a' ? `${h.n == null ? sz('kerdoCsapat') : sz('hanyCsapat', { n: h.n })} · ${sz('frissHir')}` : sz('regiHir', { k: sz(evszakKulcs(s, h.kor)) })}</small></li>)}</ul></section></div>;
}
/** A kurzor mellett: melyik ország ez, ki az ura, és milyen a viszonyotok. */
export function Folott({ s, mi, x, y, cel }: { cel?: string; s: GameState; mi: OrszagId | number; x: number; y: number }) {
  const e = useRef<HTMLDivElement>(null); useLayoutEffect(() => { const d = e.current!; d.style.left = `${Math.max(6, x + 20 + d.offsetWidth > innerWidth - 6 ? x - 16 - d.offsetWidth : x + 20)}px`; d.style.top = `${Math.max(6, Math.min(y + 16, innerHeight - d.offsetHeight - 6))}px`; });
  if (typeof mi === 'number') { const t = TARTOMANYOK[mi]!; return <div ref={e} className="folott" role="tooltip" data-folott={mi}><b>{nagyBetu(tnev(mi))}</b>{t.bel && EMBEREK[s.provinces[mi]!.owner] && <p>{sz('kinekFold', { n: unev(s.provinces[mi]!.owner) })}</p>}{cel && <p className="cel" data-cel>{cel}</p>}</div>; }
  const u = k(s).kul[mi], r = uralkodo(s, mi);
  return <div ref={e} className={`folott f-${u.viszony}`} role="tooltip" data-folott={mi}><div className="fsor"><Cimer id={mi} /><span><b>{orszagNev(mi)}</b><small>{r.nev}</small></span></div><p>{sz('kapcs')}: <strong className={`v-${u.viszony}`}>{szk(`vis_${viszKulcs(s, mi)}`)}</strong> · {kedvSzo(kulKedv(s, mi))}</p><p className="halk">{szk(`kapcs_${viszKulcs(s, mi)}`)}</p>{mi !== 'papa' && <p className="halk">{sz('seregeO', { n: u.ero })}</p>}{cel ? <p className="cel" data-cel>{cel}</p> : <small className="arany">{sz('kattInfo')}</small>}</div>;
}
