// SPDX-License-Identifier: AGPL-3.0-only
/** A szomszédok: ki ő, mit gondol, mit akar, és mit kérhetsz tőle miért cserébe. Az esélyt és az okait a motor adja. */
import { useRef, useState, type ReactNode } from 'react';
import type { GameState } from '../../../motor/engine/types';
import { AD_ERTEK, AD_PENZ, HADKER, ORSZAG, SZAMON, ORSZAGOK, adErtek, adKesz, adTilt, adhatoTart, ajanlatEsely, ideer, javaslat, kerTilt, kulKedv } from '../../../motor/k1241/kulhon';
import { T } from '../../../motor/k1241/adat';
import { foldAra, kerSorrend } from '../../../motor/k1241/latvany';
import { penzAr, tilt } from '../../../motor/k1241/lepes';
import { fazis, k } from '../../../motor/k1241/szabaly';
import type { Ad, AdId, KerId, Lepes, OrszagId, RendId } from '../../../motor/k1241/tipus';
import { Arc, LepesGomb, kepFelirat } from './Lapok';
import { KEPEK, cimer, elojel, evszakKulcs, kedvSzo, korKi, orszagNev, tnev, unev, uralkodo, ut_kep, viszKulcs } from './nezet';
import { sz, szk, van } from './szoveg';

export const Cimer = ({ id, n }: { id: OrszagId | 'magyar'; n?: string }) => { const c = cimer(id); return c ? <img className={`cimer ${n ?? ''}`} src={ut_kep(c)} alt="" title={kepFelirat(c)} draggable={false} /> : KEPEK[`ur_${id}`] ? <img className={`cimer ${n ?? ''}`} src={ut_kep(`ur_${id}`)} alt="" title={`${kepFelirat(`ur_${id}`)}. ${sz('nincsCimer')}`} draggable={false} /> : null; }; /* akinek nincs igazolt jele, ott az uralkodó képe áll; a lapon, ahol az arc már látszik, semmi */
const visz = (v: string): string => (v === 'szovetseg' ? 'jo' : v === 'ellenseg' ? 'rossz' : 'halk');
export function DiploLap({ s, tesz, bezar, nyit, batura }: { s: GameState; tesz: (l: Lepes) => void; bezar: () => void; nyit: (o: OrszagId) => void; batura: () => void }) {
  const q = k(s), hadban = fazis(s) !== 'epit';
  return <aside className="jobb lap" data-lap="diplo"><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><div className="gorgo"><h2>{sz('diplo')}</h2>
    {hadban && <button type="button" className="orszagsor batusor" data-g="batu" onClick={batura}><Arc id="batu" n="kis" /><span><b>{sz('batuTabor')}</b><small>{sz('batuKan')}</small></span><small className="jobbra"><b className="rossz">{sz('vis_ellenseg')}</b><br />{q.kovetKor !== null ? sz('utonRovid') : ''}</small></button>}
    {ORSZAGOK.map((o) => { const u = q.kul[o.id]; return <button type="button" key={o.id} className="orszagsor" data-orszag={o.id} onClick={() => nyit(o.id)}><Cimer id={o.id} /><span><b>{orszagNev(o.id)}</b><small>{uralkodo(s, o.id).nev}</small></span><small className="jobbra">{viszKulcs(s, o.id) !== 'semleges' && <><b className={visz(u.viszony)}>{szk(`vis_${viszKulcs(s, o.id)}`)}</b><br /></>}{u.kovet ? sz('utonRovid') : u.jon.length ? sz('segitRovid') : kedvSzo(kulKedv(s, o.id))}</small></button>; })}
    {hadban && <section data-rendek><h3>{sz('lovagrendek')}</h3><p className="halk">{sz('lovagrendekT')}</p>{(['templomos', 'johannita'] as RendId[]).map((r) => <LepesGomb key={r} s={s} l={{ t: 'rend', rend: r }} tesz={tesz} nev={szk(`rend_${r}`)} />)}</section>}</div></aside>;
}
/** A tatár nem az országok között áll, de ugyanott van, ahol a többi tárgyalópartner. */
export function BatuLap({ s, tesz, bezar, vissza }: { s: GameState; tesz: (l: Lepes) => void; bezar: () => void; vissza: () => void }) {
  const q = k(s);
  return <aside className="jobb lap" data-lap="batu"><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><div className="gorgo"><div className="fej"><Arc id="batu" n="nagy" /><div><h2>{sz('batuTabor')}</h2><p><b>{sz('batuKan')}</b></p><p className="rossz"><b>{sz('vis_ellenseg')}</b></p></div></div><p className="kepsor">{kepFelirat('arc_batu')}</p>
    <p className="proza">{sz('batuT')}</p>{q.adofizeto && <p className="rossz">{sz('batuAdo')}</p>}{s.turn < 4 && <p>{sz('batuEkkor')}</p>}{q.kovetKor !== null ? <p className="nagysor">{sz('batuUton', { n: korKi(s, q.kovetKor) })}</p> : <LepesGomb s={s} l={{ t: 'targyal' }} tesz={tesz} />}</div>
    <div className="ajanlatalj"><button type="button" className="szo" data-g="diplovissza" onClick={vissza}>{sz('mindOrszag')}</button></div></aside>;
}
/** Az egész ország hallgat, vagy csak ez az egy kérés nem megy? */
const MINDRE = ['k.nincsPapa', 'k.henrikElesett', 'k.boleszlavFut'];
const okSzo = (t: string): string => (t === 'k.megBeke' ? sz('ekkortol') : szk(`x_${t.slice(2)}`));
const Sor = ({ mi, id, nev, be, tilos, ert, le, ki, ara, zar }: { ara?: string; /** Még nem itt tartunk: előbb a kérés. */ zar?: boolean; mi: 'ker' | 'ad'; nev: string; be: boolean; tilos: string | null; ert?: ReactNode; le?: string; ki: () => void; id: string }): ReactNode => <button type="button" className="alkusor" aria-pressed={be} disabled={(!!tilos && !be) || !!zar} onClick={ki} {...{ [`data-${mi}`]: id }}><span>{nev}{tilos ? <small>{okSzo(tilos)}</small> : ara ? <small className="ara">{ara}</small> : le && be ? <small>{le}</small> : null}</span>{!tilos && ert}</button>;
const TANACS = { mas: 'mireIgenMas', nem: 'mireIgenNem', draga: 'mireIgenDraga', jo: 'mireIgenJo' } as const;
export function OrszagLap({ s, o, tesz, bezar, vissza, megnez }: { s: GameState; o: OrszagId; tesz: (l: Lepes) => void; bezar: () => void; vissza: () => void; megnez: (p: number) => void }) {
  // alapból egy kérés és egy ajánlat; a „+ még valami” enged többet
  const [ker, setKer] = useState<KerId[]>([]), [ad, setAd] = useState<Ad[]>([]), [kerMax, setKerMax] = useState(1), [adMax, setAdMax] = useState(1), [tanacs, setTanacs] = useState<'' | keyof typeof TANACS>(''), [mind, setMind] = useState(false), masodik = useRef<HTMLElement>(null);
  const a = ORSZAG[o], u = k(s).kul[o], r = uralkodo(s, o), kedv = kulKedv(s, o), fold = adhatoTart(s), l: Lepes = { t: 'ajanlat', orszag: o, ker, ad }, t = tilt(s, l), e = ajanlatEsely(s, o, ker, ad), n = Math.round(e.esely * 100), haborus = fazis(s) !== 'epit', nala = k(s).atadva.filter((x) => x.ki === o), sereg = k(s).segedhad.filter((x) => x.ki === o).reduce((m, x) => m + x.db, 0);
  const kerheto = kerSorrend(s, o).filter((x) => haborus || !['menedek', 'nepmenedek'].includes(x)), tilosak = kerheto.map((x) => kerTilt(s, o, x)), zarva = tilosak.length && tilosak.every((x) => x && MINDRE.includes(x)) ? tilosak[0]! : null, foldes = (x: AdId): boolean => x === 'zalog' || x === 'fold';
  // először a három leghasznosabb; a többi egy gomb mögött, de amit már választottál, mindig látszik
  const lathato = mind ? kerheto : kerheto.filter((x, i) => i < 3 || ker.includes(x)), val = n >= 60 ? 'valIgen' : n >= 35 ? 'valFele' : 'valNem';
  const kerre = (x: KerId): void => { setTanacs(''); setKer(ker.includes(x) ? ker.filter((y) => y !== x) : [...ker.slice(0, kerMax - 1), x]); /* kis képernyőn a második lépés a lap alján volna: odaviszi */ if (!ker.length && (innerWidth <= 700 || innerHeight <= 480)) requestAnimationFrame(() => requestAnimationFrame(() => masodik.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))); };
  // a zálog és a végleges átadás kizárja egymást
  const adra = (f: AdId): void => { setTanacs(''); if (ad.some((x) => x.f === f)) { setAd(ad.filter((x) => x.f !== f)); return; } setAd([...ad.filter((x) => !(foldes(f) && foldes(x.f))).slice(0, adMax - 1), adKesz(s, o, f)]); };
  const kitesz = (): void => { const j = javaslat(s, o, ker[0] ?? null); if (!j) { setTanacs('nem'); return; } setTanacs(ker[0] && j.ker[0] !== ker[0] ? 'mas' : j.draga ? 'draga' : 'jo'); setKer(j.ker); setAd(j.ad); setKerMax(1); setAdMax(Math.max(1, j.ad.length)); };
  const foldAd = ad.find((x) => x.tart !== undefined), ertek = (f: AdId): ReactNode => { const v = adErtek(s, o, ker, ad, f); return <b className={v > 0 ? 'jo' : v < 0 ? 'rossz' : 'halk'}>{elojel(v)}</b>; };
  return <aside className="jobb lap orszaglap" data-lap="orszag" data-orszag={o}><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><div className="gorgo">
    <div className="fej kicsi">{r.kep ? <img className="arc kis" src={ut_kep(r.kep)} alt={r.nev} title={kepFelirat(r.kep)} /> : null}<div><h2>{cimer(o) && <Cimer id={o} />} {orszagNev(o)}</h2><p><b>{r.nev}</b> · <b className={visz(u.viszony)}>{szk(`vis_${viszKulcs(s, o)}`)}</b> · {kedvSzo(kedv)}</p></div></div>
    {u.jon.map((j, i) => <p key={i} className="jo">{j.igert ? sz('varhatoSereg', { n: j.igert, k: korKi(s, j.kor) }) : sz('varhatoMas', { k: korKi(s, j.kor) })}</p>)}
    {zarva ? <p className="nagysor" data-zarva>{okSzo(zarva)}</p> : u.kovet ? <p className="nagysor">{u.kovet.kor > 90 ? sz('alkuszik') : sz('kovetUtonO', { n: korKi(s, u.kovet.kor) })}</p> : <>
      <div className="tanacsado"><button type="button" data-g="javasol" onClick={kitesz}>{sz('mireIgen')}</button>{tanacs && <small role="status" data-tanacs={tanacs}>{sz(TANACS[tanacs])}</small>}</div>
      <div className="alku">
        <section><h3>{sz('lep1')}</h3>{lathato.map((x) => <Sor key={x} id={x} mi="ker" nev={szk(`ker_${x}`)} be={ker.includes(x)} tilos={kerTilt(s, o, x)} le={van(`kerT_${x}`) ? szk(`kerT_${x}`) : undefined} ki={() => kerre(x)} />)}{lathato.length < kerheto.length && <button type="button" className="szo" data-g="tobbker" onClick={() => setMind(true)}>{sz('tobbKeres', { n: kerheto.length - lathato.length })}</button>}{ker.length >= kerMax && kerMax < 3 && <button type="button" className="szo" data-g="megker" onClick={() => { setKerMax(kerMax + 1); setMind(true); }}>{sz('megValami')}</button>}</section>
        <section ref={masodik} className={ker.length ? '' : 'halvany'} aria-disabled={!ker.length}><h3>{sz('lep2')}</h3>{(Object.keys(AD_ERTEK) as AdId[]).map((f) => <Sor key={f} id={f} mi="ad" nev={szk(`ad_${f}`, { n: AD_PENZ })} ara={szk(`adar_${f}`, { n: f === 'penz' ? AD_PENZ : f === 'kesobb' ? SZAMON.ar : f === 'hazassag' ? k(s).lany : foldes(f) ? foldAra(s, o, ad.find((x) => x.f === f)?.tart) : 0 })} be={ad.some((x) => x.f === f)} tilos={adTilt(s, o, f)} zar={!ker.length} ert={ker.length ? ertek(f) : undefined} ki={() => adra(f)} />)}
          {foldAd && <label className="fold">{sz('melyikFold')} <select value={foldAd.tart} onChange={(x) => setAd(ad.map((y) => (y === foldAd ? { ...y, tart: Number(x.target.value) } : y)))}>{fold.map((p) => <option key={p} value={p}>{tnev(p)}</option>)}</select></label>}{ad.length >= adMax && <button type="button" className="szo" data-g="megad" onClick={() => setAdMax(adMax + 1)}>{sz('megValami')}</button>}</section></div>
      {ker.length > 0 && <ul className="okok">{e.okok.map((x) => <li key={x.id} className={x.n > 0 ? 'jo' : 'rossz'}>{szk(`ok_${x.id}`)} {elojel(x.n)}</li>)}</ul>}</>}
    <section className="rola"><h3>{sz('rola')}</h3><p className="proza">{szk(`oj_${o}`)} {sz(a.megbizhato >= .55 ? 'szotart1' : 'szotart0')}</p><ul className="tetel"><li><span>{sz('seregeO', { n: u.ero })}</span></li><li><span>{sz('felO')}</span><b className={u.felelem >= 60 ? 'rossz' : ''}>{sz(u.felelem < 30 ? 'fel0' : u.felelem < 60 ? 'fel1' : 'fel2')}</b></li>{sereg > 0 && <li><span>{sz('segedNalad')}</span><b className="jo">{sereg}</b></li>}</ul>
      {nala.length > 0 && <p>{sz('nalaVan', { l: nala.map((x) => tnev(x.p)).join(', ') })}</p>}{u.naplo.length > 0 && <ul className="tetel">{u.naplo.slice(-5).map((x, i) => <li key={i}><span>{sz(evszakKulcs(s, x.kor))}</span><b>{szk(`na_${x.f}`)}</b></li>)}</ul>}
      <p className="kepsor">{r.kep ? kepFelirat(r.kep) : sz('nincsKepe')}{!cimer(o) && <> {sz('nincsCimer')}</>}</p>{a.tart && <button type="button" className="szo" data-g="mitlatsz" onClick={() => megnez(T[a.tart!]!)}>{sz('mitLatsz')}</button>}</section></div>
    <div className={`ajanlatalj${ker.length || u.kovet || zarva ? '' : ' halvany'}`}>{!u.kovet && !zarva && ker.length > 0 && <div className="esely" data-esely={n}><b className={n >= 60 ? 'jo' : n < 35 ? 'rossz' : ''}>{n}%</b><small><b>{sz(val)}</b>{ker.some((x) => HADKER.includes(x)) && <span>{sz('segitKeshet')}</span>}</small></div>}{!u.kovet && !zarva && <button type="button" className="lepes arany" data-g="kovet" disabled={!!t} onClick={() => tesz(l)}><span className="lsor"><b>{sz('lep3')}</b><em>{penzAr(l)} {sz('marka')}</em><i className="pont" aria-hidden="true" /></span><small>{t && ker.length ? szk(`x_${t.slice(2)}`) : t ? sz('valasszKer') : sz('valaszEkkor', { n: ideer(s, o) })}</small></button>}<button type="button" className="szo" data-g="diplovissza" onClick={vissza}>{sz('mindOrszag')}</button></div>
  </aside>;
}
