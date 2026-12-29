// SPDX-License-Identifier: AGPL-3.0-only
/** A szomszédok: ki ő, mit gondol, mit akar, és mit kérhetsz tőle miért cserébe. Az esélyt és az okait a motor adja. */
import { useState } from 'react';
import type { GameState } from '../../../motor/engine/types';
import { AD_ERTEK, AD_PENZ, ORSZAG, ORSZAGOK, adhatoTart, ajanlatEsely, ideer, kertFold, kulKedv } from '../../../motor/k1241/kulhon';
import { T } from '../../../motor/k1241/adat';
import { penzAr, tilt } from '../../../motor/k1241/lepes';
import { fazis, k } from '../../../motor/k1241/szabaly';
import type { Ad, AdId, KerId, Lepes, OrszagId } from '../../../motor/k1241/tipus';
import { kepFelirat } from './Lapok';
import { cimer, elojel, evszakKulcs, kedvSzo, orszagNev, tnev, uralkodo, ut_kep } from './nezet';
import { sz, szk } from './szoveg';

export const Cimer = ({ id, n }: { id: OrszagId | 'magyar'; n?: string }) => { const c = cimer(id); return c ? <img className={`cimer ${n ?? ''}`} src={ut_kep(c)} alt="" title={kepFelirat(c)} draggable={false} /> : <span className={`cimer ures ${n ?? ''}`} title={sz('nincsCimer')} aria-hidden="true" />; };
const visz = (v: string): string => (v === 'szovetseg' ? 'jo' : v === 'ellenseg' ? 'rossz' : 'halk');
export function DiploLap({ s, bezar, nyit }: { s: GameState; bezar: () => void; nyit: (o: OrszagId) => void }) {
  const q = k(s);
  return <aside className="jobb lap" data-lap="diplo"><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><div className="gorgo"><h2>{sz('diplo')}</h2><p className="jelkulcs"><i className="v-szovetseg" />{sz('vis_szovetseg')}<i className="v-semleges" />{sz('vis_semleges')}<i className="v-ellenseg" />{sz('vis_ellenseg')}</p>
    {ORSZAGOK.map((o) => { const u = q.kul[o.id]; return <button type="button" key={o.id} className="orszagsor" data-orszag={o.id} onClick={() => nyit(o.id)}><Cimer id={o.id} /><span><b>{orszagNev(o.id)}</b><small>{uralkodo(s, o.id).nev}</small></span><small className="jobbra"><b className={visz(u.viszony)}>{szk(`vis_${u.viszony}`)}</b><br />{u.kovet ? sz('utonRovid') : u.jon.length ? sz('segitRovid') : kedvSzo(kulKedv(s, o.id))}</small></button>; })}</div></aside>;
}
export function OrszagLap({ s, o, tesz, bezar, vissza, megnez }: { s: GameState; o: OrszagId; tesz: (l: Lepes) => void; bezar: () => void; vissza: () => void; megnez: (p: number) => void }) {
  const [ker, setKer] = useState<KerId[]>([]), [ad, setAd] = useState<Ad[]>([]), a = ORSZAG[o], u = k(s).kul[o], r = uralkodo(s, o), kedv = kulKedv(s, o), fold = adhatoTart(s);
  const l: Lepes = { t: 'ajanlat', orszag: o, ker, ad }, t = tilt(s, l), e = ajanlatEsely(s, o, ker, ad), haborus = fazis(s) !== 'epit', nala = k(s).atadva.filter((x) => x.ki === o), sereg = k(s).segedhad.filter((x) => x.ki === o).reduce((n, x) => n + x.db, 0);
  const kerre = (x: KerId): void => setKer(ker.includes(x) ? ker.filter((y) => y !== x) : ker.length < 3 ? [...ker, x] : ker);
  // a zálog és a végleges átadás kizárja egymást
  const adra = (f: AdId): void => { if (ad.some((x) => x.f === f)) { setAd(ad.filter((x) => x.f !== f)); return; } const foldes = f === 'zalog' || f === 'fold', p = foldes ? kertFold(s, o) : undefined; if (foldes && p === undefined) return; setAd([...ad.filter((x) => !(foldes && x.tart !== undefined)), { f, ...(p === undefined ? {} : { tart: p }) }]); };
  const foldAd = ad.find((x) => x.tart !== undefined), kerheto = a.adhat.filter((x) => haborus || !['menedek', 'nepmenedek'].includes(x));
  return <aside className="jobb lap orszaglap" data-lap="orszag" data-orszag={o}><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><div className="gorgo">
    <div className="fej">{r.kep ? <img className="arc nagy" src={ut_kep(r.kep)} alt={r.nev} title={kepFelirat(r.kep)} /> : null}<div><h2>{orszagNev(o)}</h2><p><Cimer id={o} n="nagyobb" /> <b>{r.nev}</b></p><p className={visz(u.viszony)}><b>{szk(`vis_${u.viszony}`)}</b> · {kedvSzo(kedv)}</p></div></div>
    <p className="kepsor">{r.kep ? kepFelirat(r.kep) : sz('nincsKepe')}{!cimer(o) && <> {sz('nincsCimer')}</>}</p>
    <p className="proza">{szk(`oj_${o}`)}</p><ul className="tetel"><li><span>{sz('seregeO', { n: u.ero })}</span></li><li><span>{sz('felO')}</span><b className={u.felelem >= 60 ? 'rossz' : ''}>{sz(u.felelem < 30 ? 'fel0' : u.felelem < 60 ? 'fel1' : 'fel2')}</b></li>{sereg > 0 && <li><span>{sz('segedNalad')}</span><b className="jo">{sereg}</b></li>}</ul><p className="halk">{sz(a.megbizhato >= .55 ? 'szotart1' : 'szotart0')}</p>
    {nala.length > 0 && <p>{sz('nalaVan', { l: nala.map((x) => tnev(x.p)).join(', ') })}</p>}{u.jon.map((j, i) => <p key={i} className="jo">{j.igert ? sz('varhatoSereg', { n: j.igert, k: j.kor }) : sz('varhatoMas', { k: j.kor })}</p>)}
    {a.tart && <button type="button" className="szo" data-g="mitlatsz" onClick={() => megnez(T[a.tart!]!)}>{sz('mitLatsz')}</button>}
    {u.kovet ? <p className="nagysor">{u.kovet.kor > 90 ? sz('alkuszik') : sz('kovetUtonO', { n: u.kovet.kor })}</p> : <>
      <section><h3>{sz('mitKersz')}</h3><div className="csipek">{kerheto.map((x) => <button type="button" key={x} data-ker={x} aria-pressed={ker.includes(x)} disabled={!ker.includes(x) && ker.length >= 3} onClick={() => kerre(x)}>{szk(`ker_${x}`)}</button>)}</div></section>
      <section><h3>{sz('mitAdsz')}</h3><div className="csipek">{(Object.keys(AD_ERTEK) as AdId[]).map((f) => <button type="button" key={f} data-ad={f} aria-pressed={ad.some((x) => x.f === f)} disabled={(f === 'hazassag' && k(s).lany < 1) || ((f === 'zalog' || f === 'fold') && !fold.length)} onClick={() => adra(f)}>{szk(`ad_${f}`, { n: AD_PENZ })}</button>)}</div>
        {foldAd && <label className="fold">{sz('melyikFold')} <select value={foldAd.tart} onChange={(x) => setAd(ad.map((y) => (y === foldAd ? { ...y, tart: Number(x.target.value) } : y)))}>{fold.map((p) => <option key={p} value={p}>{tnev(p)}</option>)}</select></label>}</section></>}
    {u.naplo.length > 0 && <section><h3>{sz('naplo')}</h3><ul className="tetel">{u.naplo.slice(-5).map((x, i) => <li key={i}><span>{sz(evszakKulcs(s, x.kor))}</span><b>{szk(`na_${x.f}`)}</b></li>)}</ul></section>}</div>
    {!u.kovet && <div className="ajanlatalj">{ker.length > 0 && <><p className="nagysor" data-esely={Math.round(e.esely * 100)}>{sz('igenEsely', { n: Math.round(e.esely * 100) })}</p><ul className="okok">{e.okok.map((x) => <li key={x.id} className={x.n > 0 ? 'jo' : 'rossz'}>{szk(`ok_${x.id}`)} {elojel(x.n)}</li>)}</ul></>}
      <button type="button" className="lepes arany" data-g="kovet" disabled={!!t} onClick={() => tesz(l)}><span className="lsor"><b>{sz('kuldKovet')}</b><em>{penzAr(l)} {sz('marka')}</em><i className="pont" aria-hidden="true" /></span><small>{t ? szk(`x_${t.slice(2)}`) : sz('valaszEkkor', { n: ideer(s, o) })}</small></button><button type="button" className="szo" data-g="diplovissza" onClick={vissza}>{sz('mindOrszag')}</button></div>}
  </aside>;
}
