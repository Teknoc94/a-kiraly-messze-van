// SPDX-License-Identifier: AGPL-3.0-only
/** A sereg vezetése: alsó sáv, támadóablak, hadba hívás, hágó és folyó kis lapja, a kör végi hírlista. Szabályt nem dönt el, a motor számait mutatja. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameState, PlayerId } from '../../../motor/engine/types';
import { EMBEREK, FRIGYES, HAGO_KAPUK, KIRALY, KOTONY, SZAM, AR, TARTOMANYOK, BEL, URAK } from '../../../motor/k1241/adat';
import { partiVar, resEsely, varhatoPenz } from '../../../motor/k1241/kor';
import { lepesAr, penzAr, tilt } from '../../../motor/k1241/lepes';
import { beasas, celok, elelemIg, helyJoslat, hivasTerv, hivottak, kikMehetnek, lepesVeszely, penzIdo, tamadasTerv, taborIdo, type vereseg, type Cel, type Tamadasterv } from '../../../motor/k1241/latvany';
import { fazis, TISZA_NYUGAT, db, eloSereg, jeg, jobbPart, jonne, k, karpatAll, kedv, kiralyiHad, partos } from '../../../motor/k1241/szabaly';
import type { Allas, Hir, Lepes } from '../../../motor/k1241/tipus';
import { Arc, LepesGomb } from './Lapok';
import { arc, evszakKulcs, nagyBetu, hagoNev, hirSzoveg, kedvSzo, korKi, oszlopNev, tnev, unev, type Babu } from './nezet';
import { nyelv, sz, szk, type Kulcs } from './szoveg';
import type { Tabla } from './tabla';

export type Sel = 'kiraly' | PlayerId | null;
const kid = (u: PlayerId): string => EMBEREK[u]!.id, szazalek = (e: number): number => Math.round(e * 100);
export const korSzo = (n: number): string => (n <= 1 ? sz('egyKor') : n === 2 ? sz('ketKor') : sz('nKor', { n }));
const Ar = ({ l, s }: { l: Lepes; s: GameState }) => <>{penzAr(l) > 0 && <em>{penzAr(l)} {sz('marka')}</em>}{lepesAr(l, s) > 0 && <i className="pont" aria-hidden="true" />}</>;
/** Egy rövid parancsgomb: név, ár, és ha nem lehet, az ok. */
export function Gomb({ s, l, tesz, nev, leir, kiemelt }: { s: GameState; l: Lepes; tesz: (l: Lepes) => void; nev: string; leir?: ReactNode; kiemelt?: boolean }) {
  const t = tilt(s, l); return <button type="button" className={`gomb${kiemelt ? ' kiemelt' : ''}`} data-l={l.t} disabled={!!t} title={t ? szk(`x_${t.slice(2)}`) : undefined} onClick={() => tesz(l)}><span className="lsor"><b>{nev}</b><Ar l={l} s={s} /></span>{(t || leir) && <small>{t ? szk(`x_${t.slice(2)}`) : leir}</small>}</button>;
}
/** Mit mond a kurzor alatti tartomány a kijelölt seregnek? */
export function celSzo(s: GameState, sel: Sel, p: number, c: Cel | undefined): string {
  if (sel === null || !c) return ''; if (c.f === 'nem') return szk(`x_${c.ok!.slice(2)}`); if (c.f === 'tamad') return sz(c.becsles ? 'celTamadB' : 'celTamad', { n: szazalek(c.esely!) });
  if (sel === 'kiraly') return c.f === 'jo' ? sz('celJo') : sz('celUt', { k: korKi(s, s.turn + c.kor! - 1), n: c.kor! });
  const j = jonne(s, sel), a = eloSereg(s, k(s).urak[sel]!.sereg), n = a?.units.length ?? j.db, m = a?.units.length ?? j.mind; void p; return `${sz('celUr', { ki: unev(sel), n, m })} ${c.kor! < 1 ? '' : `${korSzo(c.kor!)}. `}${sz(kedv(s, sel) >= 18 ? 'celSzivesen' : kedv(s, sel) < -8 ? 'celKelletlen' : 'celElmegy')}`;
}

const joslatSzo = (s: GameState, allas: Allas): string => { const j = helyJoslat({ ...s, k1241: { ...k(s), allas } } as GameState); return j ? sz(allas === 'roham' ? 'joslatR' : j.hago ? `joslB_${j.mi}` as Kulcs : 'joslatA', { n: j.n, o: oszlopNev(j.o, j.tobben), e: szazalek(j.tartas) }) : sz(allas === 'roham' ? 'ah_roham' : allas === 'orseg' ? 'ah_orseg' : 'ah_tabor'); };
function KiralySor({ s, tesz, lap, csalad, haza }: { haza: () => void; s: GameState; tesz: (l: Lepes) => void; lap: () => void; csalad: () => void }) {
  const q = k(s), had = kiralyiHad(s), n = db(had), sereg = eloSereg(s, q.kiraly.sereg), t = taborIdo(s), jo = beasas(s), sz0 = useMemo(() => [joslatSzo(s, jo), joslatSzo(s, 'roham')], [s, jo]), megy = t.urak.filter((x) => x.kor <= 1);
  return <div className="valasztott" data-sel="kiraly"><Arc id="bela" n="kis" /><div className="adat"><b>{sz('n_bela')}</b><span>{n ? sz('csapat', { n }) : sz('egyedul')} · {tnev(q.kiraly.hol)}{n > 0 && fazis(s) !== 'epit' && q.vonult !== s.turn && q.utcel == null && !megy.length && <span data-ingyen> · {sz('taborIngyen')}</span>}</span>{n > 0 && <Tabor s={s} rovid={megy.length > 0} />}<span className="kisgombok"><button type="button" className="szo" data-g="kiralylap" onClick={lap}>{sz('ittLap')}</button><button type="button" className="szo" data-g="csalad" onClick={csalad}>{sz('csalad')}</button>{fazis(s) !== 'epit' && taborban(s).length > 0 && <button type="button" className="szo" data-hazakuld onClick={haza}>{sz('hazakuldom')}</button>}</span></div>
    {q.utcel != null ? <div className="utsor"><span>{sz(HAGO_KAPUK.includes(q.utcel) ? 'utonHago' : 'utonIde', { p: hagoNev(q.utcel) })}</span><Gomb s={s} l={{ t: 'megall' }} tesz={tesz} nev={sz('l_megall')} /></div>
      : megy.length ? <div className="maraszt" data-maraszt><span className="rossz">{sz('marKerdes', { ki: unev(megy[0]!.ki) })}</span><div>{(['penz', 'ajandek', 'igeret'] as const).map((m) => <Gomb key={m} s={s} l={{ t: 'maraszt', ur: megy[0]!.ki, mivel: m }} tesz={tesz} nev={szk(`mar_${m}`)} />)}</div></div>
      : sereg && s.turn >= 1 && <div className="allasok">{([jo, 'roham'] as Allas[]).map((a, i) => <button type="button" key={a} data-allas={a} className="gomb" aria-pressed={q.allas === a} onClick={() => tesz({ t: 'allas', allas: a })}><span className="lsor"><b>{sz(i ? 'beRajta' : 'beAs')}</b></span><small>{sz0[i]}</small></button>)}</div>}</div>;
}
/** Két szám, ami a tábor fölött is ott van: meddig maradnak, mennyibe kerül. */
export function Tabor({ s, rovid }: { s: GameState; /** Aki indul, azt már a szomszéd sor mondja: itt ne ismételje. */ rovid?: boolean }) { const t = taborIdo(s), el = t.urak[0], et = elelemIg(s); return <span className="tabor" data-tabor>{sz('taborZsold', { n: t.zsold })}{t.penz !== null && t.penz < 4 ? <b className="rossz"> · {sz('taborPenz', { n: t.penz })}</b> : ''}{rovid ? '' : <> · {el ? <b className={el.kor <= 1 ? 'rossz' : ''}>{sz('taborMegy', { ki: unev(el.ki), n: el.kor })}</b> : sz('taborMarad')}</>}{et === null ? '' : et > 0 ? ` · ${sz('taborEtel', { n: et })}` : <b className="rossz"> · {sz('taborEhes')}</b>}</span>; }
function UrSor({ s, u, lap, tesz }: { tesz: (l: Lepes) => void; s: GameState; u: PlayerId; lap: () => void }) {
  const q = k(s), x = q.urak[u]!, a = eloSereg(s, x.sereg), j = jonne(s, u), t = tilt(s, { t: 'urKuld', ur: u, hova: BEL[0]! });
  return <div className="valasztott" data-sel="ur"><Arc id={kid(u)} n="kis" /><div className="adat"><b>{unev(u)}</b><span>{a ? sz('csapat', { n: a.units.length }) : sz('hoz', { n: j.db, m: j.mind })} · {kedvSzo(kedv(s, u))}</span>{x.cel !== null && <span>{sz('utonIde', { p: tnev(x.cel) })}</span>}<span className="kisgombok"><button type="button" className="szo" data-g="urlap" onClick={lap}>{sz('ittUr')}</button>{a && u !== FRIGYES && !tilt(s, { t: 'hazakuld', ur: u }) && <button type="button" className="szo" data-l="hazakuld" onClick={() => tesz({ t: 'hazakuld', ur: u })}>{sz('l_hazakuld')}</button>}</span></div><p className="mitkell">{t && t !== 'k.nemOrszag' ? szk(`x_${t.slice(2)}`) : sz('kuldHova', { ki: unev(u) })}</p></div>;
}
const arKulcs = (n: number | null): 'hivasArBo' | 'hivasAr0' | 'hivasAr' => (n === null ? 'hivasArBo' : n < 1 ? 'hivasAr0' : 'hivasAr');
/** Akik most a királlyal egy helyen táboroznak. */
const taborban = (s: GameState): PlayerId[] => [...URAK, KOTONY].filter((u) => { const a = eloSereg(s, k(s).urak[u]?.sereg ?? null); return !!a && a.province === k(s).kiraly.hol; });
/** Hazaküldés: ki mennyibe kerül, és meddig elég a pénz. Nem kerül lépésbe, és senki nem sértődik meg. */
export function HazaLap({ s, tesz, mind, megse }: { mind: (kik: PlayerId[]) => void; s: GameState; tesz: (l: Lepes) => void; megse: () => void }) {
  const l = taborban(s), n = db(kiralyiHad(s)), ido = penzIdo(s), m = kikMehetnek(s);
  return <section className="foldlap hazalap" data-hazalap role="dialog" aria-label={sz('hazaCim')}><div className="foldszo"><h2>{sz('hazaCim')}</h2><p className={ido !== null && ido < 4 ? 'rossz' : ''}>{sz(arKulcs(ido), { n, m: Math.round(n * SZAM.zsold), k: ido ?? 0 })}</p><p className="halk">{sz('hazaT')}</p>
    <ul>{l.map((u) => { const a = eloSereg(s, k(s).urak[u]!.sereg)!, t = tilt(s, { t: 'hazakuld', ur: u }); return <li key={u}><Arc id={kid(u)} n="mini" /><span><b>{unev(u)}</b>{m?.kik.includes(u) && <em> {sz('foldAjanlott')}</em>}<small>{t ? szk(`x_${t.slice(2)}`) : sz('hazaSor', { n: a.units.length, m: Math.round(a.units.length * SZAM.zsold) })}</small></span><button type="button" className="gomb" data-haza={u} disabled={!!t} onClick={() => tesz({ t: 'hazakuld', ur: u })}>{sz('haza')}</button></li>; })}</ul></div>
    <div className="gombok"><button type="button" data-g="hazamegse" onClick={megse}>{sz('kesz')}</button>{m && m.kik.length > 0 && <button type="button" className="piros" data-g="hazaajanlott" onClick={() => mind(m.kik)}>{sz('hazaAjanlott', { n: m.marad })}</button>}</div></section>;
}
/** Vesztett csata után három sor: miért, mi maradt, mit tehetsz most. */
export function VeresegLap({ v, mutasd, bezar }: { v: NonNullable<ReturnType<typeof vereseg>>; mutasd: () => void; bezar: () => void }) {
  return <div className="fedo" role="dialog" aria-modal="true" data-vereseg={v.ok}><div className="ablak"><h2>{sz('verCim', { p: tnev(v.p) })}</h2><dl className="harom"><dt>{sz('verMiert')}</dt><dd>{szk(`ver_${v.ok}`, { n: v.mi, m: v.ti })}</dd><dt>{sz('verMaradt')}</dt><dd>{sz(v.hivhato ? 'verMaradtT' : 'verMaradtN', { n: v.veled, m: v.hivhato })}</dd><dt>{sz('verMost')}</dt><dd>{szk(`verT_${v.tedd}`)}{v.hivhato > 2 ? ` ${sz('verHivd')}` : ''}</dd></dl><div className="gombok"><button type="button" autoFocus className="piros" data-g="vermutasd" onClick={mutasd}>{sz('zarMutasd')}</button><button type="button" data-g="verbezar" onClick={bezar}>{sz('ertem')}</button></div></div></div>;
}
/** Hadba hívás: kik jönnek ide, mikorra, kinek van más baja. */
function HivasSor({ s, hol, hivj, megse }: { s: GameState; hol: number | null; hivj: (p: number) => void; megse: () => void }) {
  const l = useMemo(() => (hol === null ? [] : hivottak(s, hol)), [s, hol]), t = hol === null ? null : tilt(s, { t: 'hivas', hova: hol }), ossz = l.reduce((n, x) => n + x.n, 0), ar = useMemo(() => (hol === null || t ? null : hivasTerv(s, hol)), [s, hol, t]);
  return <div className="hivas" data-hivas={hol ?? ''}><div className="hfej"><b>{hol === null ? sz('hivasHova') : t ? `${tnev(hol)}: ${szk(`x_${t.slice(2)}`)}` : sz('hivasIde', { p: tnev(hol), n: ossz })}{ar && ossz > 0 && <small className={`zsoldja${ar.korok !== null && ar.korok < 4 ? ' rossz' : ''}`} data-zsoldja> {sz(arKulcs(ar.korok), { n: ar.n, m: ar.zsold, k: ar.korok ?? 0 })}</small>}</b><span>{hol !== null && !t && <button type="button" className="gomb kiemelt" data-g="idehiv" onClick={() => hivj(hol)}>{sz(hol === k(s).kiraly.hol ? 'hivasKiraly' : 'hivasIgen')} · {AR.hivas} {sz('marka')}</button>}<button type="button" data-g="hivasmegse" onClick={megse}>{sz('megse')}</button></span></div>
    {hol !== null && !t && <ul>{l.map((x) => <li key={x.ki} className={x.n ? '' : 'nem'}><Arc id={kid(x.ki)} n="mini" /><span><b title={unev(x.ki)}>{szk(`rn_${kid(x.ki)}`)}</b> {x.n}/{x.mind}<br /><small className={x.baj ? 'rossz' : ''}>{x.n && x.kor !== null ? sz('hanyadik', { k: korKi(s, s.turn + Math.max(0, x.kor)) }) : ''}{x.baj ? ` ${szk(`baj_${x.baj}`, { ki: unev(x.ki) })}` : x.n ? '' : sz('nemhoz')}</small></span></li>)}</ul>}</div>;
}
export function Kijelolt({ haza, s, sel, tatar, hivasban, hivHol, hivj, megse, tesz, lap, ures, csalad, bezarTatar }: { s: GameState; sel: Sel; tatar: Babu | undefined; hivasban: boolean; hivHol: number | null; hivj: (p: number) => void; megse: () => void; tesz: (l: Lepes) => void; lap: () => void; csalad: () => void; ures: ReactNode; haza: () => void; bezarTatar: () => void }) {
  if (hivasban) return <HivasSor s={s} hol={hivHol} hivj={hivj} megse={megse} />;
  if (tatar) { const j = k(s).jelek.filter((x) => x.hol === tatar.p && x.f !== 'level'); return <div className="valasztott ellen" data-sel="tatar"><Arc id={tatar.kep} n="kis" /><div className="adat"><b>{tatar.nev}</b><span>{tatar.n === null ? sz('ismeretlen') : sz('csapat', { n: tatar.n })} · {tnev(tatar.p)}</span>{j[0] && <span className="rossz">{szk(`s_${j[0].f}`, { p: tnev(tatar.p) })}</span>}<span className="kisgombok"><button type="button" className="szo" onClick={bezarTatar}>{sz('bezar')}</button></span></div><Gomb s={s} l={{ t: 'felderit', tart: tatar.p }} tesz={tesz} nev={sz('l_felderit')} leir={sz('h_felderit')} /></div>; }
  return sel === 'kiraly' ? <KiralySor s={s} tesz={tesz} lap={lap} csalad={csalad} haza={haza} /> : sel !== null ? <UrSor s={s} u={sel} lap={lap} tesz={tesz} /> : <>{ures}</>;
}

/** A két had egymással szemben: ki hány csapattal. */
function Oldal({ cim, l, becsles, en }: { cim: string; l: { kep: string; nev: string; n: number }[]; becsles?: boolean; en: boolean }) {
  return <div className={`oldal ${en ? 'mi' : 'ok'}`}><h3>{cim}</h3><p className="osszeg">{l.reduce((n, x) => n + x.n, 0)}{becsles ? '?' : ''} <small>{sz('csapatSzo')}</small></p><ul>{l.map((x, i) => <li key={i}><img src={arc(x.kep)} alt="" /><span><span className="nevsz"><b>{x.nev}</b> {x.n}</span><i className="hadsor">{Array.from({ length: Math.min(18, x.n) }, (_, j) => <i key={j} />)}</i></span></li>)}</ul></div>;
}
export function TamadLap({ s, terv, tamad, var_, megse }: { s: GameState; terv: Tamadasterv; tamad: () => void; var_: () => void; megse: () => void }) {
  const t = terv, e = szazalek(t.esely), nev = (id: number): { kep: string; nev: string } => { const o = k(s).horda.oszlopok.find((x) => x.fo === id || x.portya === id)!; return { kep: o.fo === id ? o.id : 'kadan', nev: o.fo === id ? unev(o.id) : `${unev(o.id)} (${sz('portyaSzo')})` }; };
  return <div className="fedo" role="dialog" aria-modal="true" aria-label={sz('tamCim', { p: tnev(t.hova) })} data-tamad={e}><div className="ablak tamadas"><h2>{nagyBetu(tnev(t.hova))}</h2><p className="halk">{sz('tamMikor', { k: sz(evszakKulcs(s, s.turn)) })}</p><div className="ketoldal"><Oldal en cim={sz('tamMi')} l={t.mieink.map((a) => ({ kep: a.owner === KIRALY ? 'bela' : kid(a.owner), nev: a.owner === KIRALY ? sz('n_bela') : unev(a.owner), n: a.units.length }))} />
    <div className={`eselyszam${e < 40 ? ' rossz' : e >= 60 ? ' jo' : ''}`}><b data-esely={e}>{e}%</b><small>{sz(t.becsles ? 'tamBecs' : 'tamGyoz')}</small><ul className="okok">{t.okok.map((o) => <li key={o.id} className={o.jo ? 'jo' : 'rossz'}>{szk(`tok_${o.id}`, { n: o.n ?? 0, ki: o.ki === undefined ? '' : unev(o.ki) })}</li>)}</ul></div>
    <div className="tulold"><Oldal en={false} cim={sz('tamOk')} becsles={t.becsles} l={t.ovek.map((a) => ({ ...nev(a.id), n: a.units.length }))} />
    {(t.kiter.esely > .05 || t.kiter.okok.length > 0) && <p data-kiter={szazalek(t.kiter.esely)}>{t.kiter.esely > .05 ? sz('tamKiter', { n: szazalek(t.kiter.esely), p: t.kiter.hova.map(tnev).join(', ') }) : ''}{t.kiter.okok.map((x) => <span key={x} className="jo"> {szk(`kit_${x}`)}</span>)}{!t.kiter.okok.length && <small> {sz('kitTipp')}</small>}</p>}
    {t.utana && t.utana.esely > .3 && <p className="rossz" data-utana>{sz('tamUtana', { n: t.utana.n, e: szazalek(t.utana.esely) })}</p>}
    <p className="segit">{t.segit.length ? t.segit.slice(0, 3).map((x) => sz('tamSegit', { ki: unev(x.ki), n: x.n, k: korKi(s, s.turn + x.kor) })).join(' ') : sz('tamNincsSegit')}</p></div></div>
    <div className="gombok"><button type="button" className="piros" data-g="tamadas" onClick={tamad}>{sz('tamadas')}</button><button type="button" data-g="varok" onClick={var_}>{sz('tamVar')}</button><button type="button" autoFocus data-g="megse" onClick={megse}>{sz('megse')}</button></div></div></div>;
}
export const veszelyE = (s: GameState, hova: number): { esely: number; ki: string } | null => { const v = lepesVeszely(s, hova), e = Math.max(v.esely, v.elfog); return v.esely > .5 || v.elfog > .2 ? { esely: szazalek(e), ki: v.ki ? oszlopNev(v.ki, v.tobben) : sz('tatarhad') } : null; };
export function VeszelyLap({ hova, v, igen, megse }: { hova: number; v: { esely: number; ki: string }; igen: () => void; megse: () => void }) { return <div className="fedo" role="alertdialog" aria-modal="true" data-veszely><div className="ablak"><h2>{sz('veszCim', { p: tnev(hova) })}</h2><p className="proza">{sz('veszT', { ki: v.ki, n: v.esely })}</p><div className="gombok"><button type="button" autoFocus data-g="megse" onClick={megse}>{sz('maradok')}</button><button type="button" className="piros" data-g="odamegyek" onClick={igen}>{sz('odamegyek')}</button></div></div></div>; }

/** Egy hágó vagy folyó a térképen. `hago:12`, `duna`, `tisza`, `karpat`. */
export type Hely = `hago:${number}` | 'duna' | 'tisza' | 'karpat';
export function HelyLap({ s, h, tesz, bezar, megnez }: { s: GameState; h: Hely; tesz: (l: Lepes) => void; bezar: () => void; megnez: (p: number) => void }) {
  const q = k(s), x = (t: string, elem: ReactNode): ReactNode => <aside className="helylap" data-hely={h} role="dialog" aria-label={t}><button type="button" className="x" onClick={bezar} aria-label={sz('bezar')}>×</button><h2>{t}</h2>{elem}</aside>;
  if (h.startsWith('hago:')) {
    const p = Number(h.slice(5)), t = q.t[p]!; if (!HAGO_KAPUK.includes(p)) return x(sz('hagoja', { p: tnev(p) }), <p>{sz('x_nincsHago')}</p>);
    const j = helyJoslat(s), ott = q.kiraly.hol === p; return x(sz('hagoja', { p: tnev(p) }), <><p className="allapot">{sz('hagoAll', { t: t.torlasz })}{q.karpatOr ? ` ${sz('hagoOr')}` : ''}{t.ijasz ? ` ${sz('hagoIj')}` : ''}</p>{ott && j && <p className={j.mi === 'fordul' ? 'jo' : 'rossz'}>{sz(`joslat_${j.mi}` as Kulcs, { n: j.n, o: oszlopNev(j.o, j.tobben), e: szazalek(j.tartas) })}</p>}<div className="gombsor"><Gomb s={s} l={{ t: 'torlasz', tart: p }} tesz={tesz} nev={sz('l_torlasz')} leir={sz('hagoTor', { n: szazalek(SZAM.torlasz) })} /><Gomb s={s} l={{ t: 'orseg', tart: p }} tesz={tesz} nev={sz('hagoOrseg')} leir={sz('hagoOrsegT')} /><Gomb s={s} l={{ t: 'karpat' }} tesz={tesz} nev={sz('hagoMind')} leir={sz('h_karpat')} /></div></>);
  }
  if (h === 'karpat') return x(sz('l_karpat'), <><p className="allapot">{sz(karpatAll(s) === 'tart' ? 'vonOr' : karpatAll(s) === 'attort' ? 'vonAt' : 'vonNincs')}</p><Gomb s={s} l={{ t: 'karpat' }} tesz={tesz} nev={sz('orizd')} leir={sz('h_karpat')} /><ul className="tetel">{HAGO_KAPUK.map((p) => <li key={p}><button type="button" className="szo" onClick={() => megnez(p)}>{tnev(p)}</button><b>{sz('hagoAll', { t: q.t[p]!.torlasz })}</b></li>)}</ul></>);
  const f = h as 'duna' | 'tisza', or = f === 'duna' ? q.dunaOr : q.tiszaOr, at = f === 'duna' ? q.atkelt : q.tiszaAt, rs = f === 'duna' ? q.dunaRes : q.tiszaRes, l = BEL.filter((p) => (f === 'duna' ? !jobbPart(p) : !TISZA_NYUGAT.includes(p)) && partos(p, f)).map((p) => ({ p, n: szazalek(resEsely(s, p, f)), v: partiVar(s, p, f) })).sort((a, b) => b.n - a.n);
  return x(szk(`l_${f}`), <><p className={`allapot${rs || at ? ' rossz' : ''}`}>{rs ? sz('all_res', { p: tnev(f === 'duna' ? q.dunaHol : q.tiszaHol) }) : sz(at ? 'vonAt' : or ? 'vonOr' : 'vonNincs')}</p><Gomb s={s} l={{ t: f }} tesz={tesz} nev={sz('orizd')} leir={f === 'duna' && jeg(s) ? sz('h_dunaJeg', { n: szazalek(SZAM.jegTores) }) : szk(`h_${f}`)} /><h3>{sz(or ? 'resek' : 'resekLenne')}</h3><ul className="tetel">{l.slice(0, 6).map((y) => <li key={y.p}><button type="button" className="szo" onClick={() => megnez(y.p)}>{tnev(y.p)}</button><b className={y.n >= 45 ? 'rossz' : ''}>{y.n}%{y.v ? ` · ${sz('partivar', { n: y.v })}` : ''}</b></li>)}</ul></>);
}

/** A kör hírei egyetlen lapon, a legfontosabb elöl; rákattintva a térkép odavisz. */
const SULY: Record<string, number> = { elfogtak: 100, elesett: 98, csataVeszt: 95, csataNyer: 94, varElesett: 92, betort: 90, atkelt: 88, jegenAt: 88, tiszanAt: 87, elfordult: 86, nincsZsold: 84, hazakeszul: 83, hazament: 80, igeretTort: 79, utMegall: 78, peregElesett: 77, kunElment: 76, feltartva: 75, nemCsaptak: 60, eheztek: 70, megjott: 55, utMegjott: 54, felepult: 50, tervKesz: 50, uton: 10, utMegy: 12, portya: 45, fo: 40, csendes: 0 };
export const hirSuly = (h: Hir): number => SULY[h.f] ?? (h.fontos ? 65 : h.oszlop ? 42 : 30);
export function HirLista({ s, hirek, tovabb, repul }: { s: GameState; hirek: Hir[]; tovabb: () => void; repul: (p: number) => void }) {
  const [mind, setMind] = useState(false), g = useRef<HTMLButtonElement>(null); useEffect(() => { g.current?.focus({ preventScroll: true }); }, []);
  const l = useMemo(() => { const lat = new Set<string>(), elso = hirek.findIndex((h) => hirSzoveg(h, s) !== hirSzoveg(h)), jott = (h: Hir): Hir[] => hirek.filter((x) => x.f === 'megjott' && x.p === h.p && x.ki !== undefined);
    return hirek.map((h, i) => ({ h, i, t: h.f === 'megjott' && jott(h).length > 1 ? sz('jottek', { p: tnev(h.p!), l: jott(h).map((x) => `${unev(x.ki!)} (${x.n ?? '?'})`).join(', ') }) : hirSzoveg(h, i === elso ? s : undefined) })).filter((x) => x.t && !lat.has(x.t) && lat.add(x.t)).sort((a, b) => hirSuly(b.h) - hirSuly(a.h) || a.i - b.i); }, [hirek]), lat = mind ? l : l.slice(0, 7);
  return <section className="hirlista" data-hirlista={l.length} role="dialog" aria-label={sz('hirCim')}><h2>{sz('hirCim')}</h2><ol>{lat.map(({ h, i, t }) => <li key={i} className={hirSuly(h) >= 74 ? 'nagyhir' : ''} data-hir={h.f}>{h.p === undefined ? <span>{t}</span> : <button type="button" onClick={() => repul(h.p!)}>{t}</button>}</li>)}</ol><div className="gombok">{!mind && l.length > 7 && <button type="button" data-g="tobbhir" onClick={() => setMind(true)}>{sz('meg', { n: l.length - 7 })}</button>}<button type="button" className="piros" ref={g} data-g="tovabb" onClick={tovabb}>{sz('tovabb')}</button></div></section>;
}
export { celok, tamadasTerv, varhatoPenz, LepesGomb, nyelv, TARTOMANYOK }; export type { Cel, Tabla };
