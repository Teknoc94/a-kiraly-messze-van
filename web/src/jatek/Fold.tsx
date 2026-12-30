// SPDX-License-Identifier: AGPL-3.0-only
/** Földadás és birtoktérkép: a térképre írt nevek és hasznuk, és az egyetlen döntő lap. A számokat a motor adja (latvany.ts), itt semmi nem dől el. */
import { useEffect, useRef } from 'react';
import type { GameState, PlayerId } from '../../../motor/engine/types';
import { BEL, EMBEREK, KIRALY, TARTOMANYOK } from '../../../motor/k1241/adat';
import type { Foldterv } from '../../../motor/k1241/latvany';
import { Arc } from './Lapok';
import { tnev, unev } from './nezet';
import { sz } from './szoveg';
import type { Tabla } from './tabla';

export interface Cimke { p: number; nev?: string; also: string; /** Alacsony kijelzőn ennyi fér ki. */ rovid?: string; ajanlott?: boolean; valasztott?: boolean; halk?: boolean }
/** Név és egy sor minden megmutatott föld közepén. Ha kettő egymásra esne, szétcsúsznak. */
export function FoldCimkek({ tabla, l, valaszt }: { tabla: Tabla; l: Cimke[]; valaszt: (p: number) => void }) {
  const el = useRef(new Map<number, HTMLElement>());
  useEffect(() => tabla.figyel(() => {
    const d = [...el.current].map(([p, e]) => { const t = TARTOMANYOK[p]!, [x, y] = tabla.vetit(t.lon, t.lat); return { e, x, y, w: e.offsetWidth + 4, h: e.offsetHeight + 3 }; }).sort((a, b) => a.y - b.y);
    // a szabad rész: a fejléc, az urak sora és az alsó lap között; a nagyítógombokat is kikerülik
    const r = (x: string): DOMRect | undefined => document.querySelector(x)?.getBoundingClientRect(), ge = r('.vilagsav'), bal = tabla.bal + 4, lapr = r('.foldlap'), oldalt = !!lapr && lapr.left > innerWidth / 2, jobb = (oldalt ? lapr.left : innerWidth) - 4, fent = (r('.fent')?.bottom ?? 0) + 4, lent = (oldalt ? undefined : lapr ?? r('.lent'))?.top ?? innerHeight;
    const szorit = (): void => { for (const a of d) { a.x = Math.max(bal + a.w / 2, Math.min(jobb - a.w / 2, a.x)); a.y = Math.max(fent + a.h / 2, Math.min(lent - 4 - a.h / 2, a.y)); if (ge && a.x + a.w / 2 > ge.left - 4 && a.y - a.h / 2 < ge.bottom + 4) { if (a.x > ge.left) a.y = ge.bottom + 4 + a.h / 2; else a.x = ge.left - 4 - a.w / 2; } } };
    for (let k = 0; k < 60; k++) { szorit(); let volt = false; for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const a = d[i]!, b = d[j]!, ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y); if (ox <= .5 || oy <= .5) continue; volt = true; if (ox < oy) { const m = (a.x <= b.x ? 1 : -1) * ox / 2; a.x -= m; b.x += m; } else { const m = (a.y <= b.y ? 1 : -1) * oy / 2; a.y -= m; b.y += m; } } if (!volt) break; }
    for (const a of d) a.e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-50%)`;
  }), [tabla, l]);
  return <div className="foldcimkek">{l.map((c) => <button type="button" key={c.p} data-fold={c.p} className={`${c.ajanlott ? 'ajanlott' : ''}${c.valasztott ? ' kivalasztva' : ''}${c.halk ? ' halk' : ''}`} aria-pressed={!!c.valasztott} onClick={() => valaszt(c.p)} ref={(e) => { if (e) el.current.set(c.p, e); else el.current.delete(c.p); }}><b>{c.ajanlott ? '★ ' : ''}{c.nev ?? tnev(c.p)}</b><small>{c.rovid && <i className="csakfekvo">{c.rovid}</i>}<i className="csakallo">{c.also}</i></small></button>)}</div>;
}
/** Kié melyik föld: a birtoktérkép felirata. Kis kijelzőn gazdánként egy, a földjei közepéhez legközelebbi földön; a többit a színe mutatja. */
export const birtokCimkek = (s: GameState, kis: boolean): Cimke[] => { if (!kis) return mindBirtok(s); const g = new Map<PlayerId, number[]>(); for (const p of BEL) { const o = s.provinces[p]!.owner; g.set(o, [...(g.get(o) ?? []), p]); } return [...g].map(([o, l]) => { const x = l.reduce((n, p) => n + TARTOMANYOK[p]!.lon, 0) / l.length, y = l.reduce((n, p) => n + TARTOMANYOK[p]!.lat, 0) / l.length, t = (p: number): number => Math.hypot(TARTOMANYOK[p]!.lon - x, TARTOMANYOK[p]!.lat - y); return { p: [...l].sort((a, b) => t(a) - t(b))[0]!, nev: unev(o), also: sz('foldDb', { n: l.length }), halk: o !== KIRALY }; }); };
const mindBirtok = (s: GameState): Cimke[] => BEL.map((p) => { const o = s.provinces[p]!.owner; return { p, also: unev(o), halk: o !== KIRALY }; });

export function FoldLap({ ur, t, ajanlott, szo, add, megse }: { ur: PlayerId; t: Foldterv | null; ajanlott: boolean; szo: string; add: () => void; megse: () => void }) {
  return <section className="foldlap" data-foldlap={t?.p ?? ''} role="dialog" aria-label={sz('foldCim', { ki: unev(ur) })}>
    <Arc id={EMBEREK[ur]!.id} n="apro" />
    <div className="foldszo">
      <h2>{t ? `${tnev(t.p)} → ${unev(ur)}` : sz('foldCim', { ki: unev(ur) })}{t && ajanlott && <em> {sz('foldAjanlott')}</em>}</h2>
      {t ? <><p className="jo" data-nyer>{sz(t.csapat > 0 ? 'foldNyerCs' : 'foldNyer', { ki: unev(ur), n: t.kedv, m: t.csapat })}</p>
        <p className="rossz" data-veszt>{sz(t.penz > 0 ? 'foldVeszt' : 'foldVeszt0', { n: t.penz })} {t.kevesebb.length ? sz('foldKevesebb', { ki: t.kevesebb.map(unev).join(', ') }) : sz('foldIrigy', { n: t.irigy })}</p>
        {szo && <p className="rossz">{szo}</p>}</> : <p>{sz('foldNincs')}</p>}
    </div>
    <div className="gombok">{t && <button type="button" className="piros" data-g="odaad" onClick={add}>{sz('odaad')}</button>}<button type="button" data-g="foldmegse" onClick={megse}>{sz('megse')}</button></div>
  </section>;
}
