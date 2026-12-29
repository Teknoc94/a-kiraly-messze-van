// SPDX-License-Identifier: AGPL-3.0-only
/** A bevezető kész hangja és a továbbszóló lantzene (Kevin MacLeod: Suonatore di Liuto, CC BY 4.0), egyetlen hangórára kötve. Mikor szóljon a lant a játékban, azt a zene.ts dönti el. */
import { UT } from '../ut';
/** A lant az intro 65. és 69. másodperce között veszi át a szót; 8,5 dB-lel erősítve egyforma hangos a mintával, utána háttérré halkul. */
const ATVESZ = 65, ATVETT = 69, HATTERIG = 76, db = (x: number): number => 10 ** (x / 20), ATUSZO = db(8.5), HATTER = db(6);
/** A lantfelvétel végén csend van: eddig szól, és az újrakezdés egy másodperccel ráúszik. */
const VEGE = 139, ELORE = 1.2;
let c: AudioContext | null = null, ki: GainNode | null = null, ero = .5; const tar = new Map<string, Promise<AudioBuffer | null>>(), kesz = new Map<string, AudioBuffer>();
/** A csúszka ugyanaz, mint a zenéé; a narráció miatt a közepén kicsit hangosabb. */
const szint = (): number => Math.min(1, ero * 1.6);
function tolt(f: string): Promise<AudioBuffer | null> {
  let p = tar.get(f); if (!p) { p = fetch(UT(`intro/${f}.mp3`)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)).then((b) => { kesz.set(f, b); return b; }).catch(() => { tar.delete(f); return null; }); tar.set(f, p); } return p;
}
/** Már az „Új játék” ablaknál letölti, hogy kattintásra azonnal szóljon. */
export function lantElokeszit(bevezetoIs: boolean): void { if (bevezetoIs) void tolt('intro_hu'); void tolt('lant'); }
function halo(): boolean {
  if (!c) { try { c = new AudioContext(); } catch { return false; } ki = c.createGain(); ki.gain.value = szint(); ki.connect(c.destination); document.addEventListener('visibilitychange', () => { if (c) void (document.hidden ? c.suspend() : c.resume()); }); } if (c.state !== 'running') void c.resume().catch(() => undefined); return true;
}
export function lantEro(v: number): void { ero = v; if (c && ki) ki.gain.setTargetAtTime(szint(), c.currentTime, .06); }

// ---- a lant ----
interface Szal { s: AudioBufferSourceNode; g: GainNode; /** Az a hangóra-idő, amikor a felvétel eleje szólt volna. */ nulla: number; vege: number }
let szal: Szal | null = null, regi: Szal[] = [], allo = 0, or: ReturnType<typeof setInterval> | undefined, kell = false, egyszer = false, vegen: (() => void) | null = null, osszes = 0, tol = 0;
/** Egy új szólam: a `mikor` pillanatban a felvétel `poz` másodpercénél jár. */
function szolam(mikor: number, poz: number): Szal | null { const b = kesz.get('lant'); if (!c || !b) return null; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g); g.connect(ki!); s.start(mikor, poz); s.stop(mikor + VEGE - poz); s.onended = () => g.disconnect(); return { s, g, nulla: mikor - poz, vege: mikor + VEGE - poz }; }
function figyel(): void {
  clearInterval(or); or = setInterval(() => { if (!c || !szal || c.state !== 'running') return; if (c.currentTime < szal.vege - 6) return;
    if (egyszer) { if (c.currentTime >= szal.vege) { szal = null; kell = egyszer = false; clearInterval(or); vegen?.(); } return; }
    const t = szal.vege - ELORE, u = szolam(t, 0); if (!u) return; u.g.gain.setValueAtTime(0, t); u.g.gain.linearRampToValueAtTime(HATTER, t + 2.5); regi.push(szal); szal = u; regi = regi.filter((x) => x.vege > c!.currentTime); }, 1000);
}
/** Lágyan megszólal, ott, ahol abbahagyta (vagy ahol kérik). */
export function lantSzol(uszas: number, poz?: number): void {
  kell = true; if (poz !== undefined) allo = poz; if (szal) return; void tolt('lant').then((b) => { if (!b || !kell || szal || !halo()) return; const t = c!.currentTime + .03; szal = szolam(t, allo >= VEGE - 8 ? 0 : allo); if (!szal) return; tol = t; szal.g.gain.setValueAtTime(0, t); szal.g.gain.linearRampToValueAtTime(HATTER, t + uszas); figyel(); });
}
/** Elhallgat; `lantSzol` innen folytatja. */
export function lantHallgat(uszas: number): void {
  kell = false; if (!szal || !c) return; const t = c.currentTime; allo = Math.max(0, t - szal.nulla + uszas * .5); osszes += Math.max(0, t - tol); for (const x of [szal, ...regi]) { x.g.gain.cancelAndHoldAtTime?.(t); if (!x.g.gain.cancelAndHoldAtTime) { const v = x.g.gain.value; x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(v, t); } x.g.gain.linearRampToValueAtTime(0, t + uszas); try { x.s.stop(t + uszas + .05); } catch { /* már véget ért */ } } szal = null; regi = []; clearInterval(or);
}
/** Egyetlen végigjátszás, esti dallamnak. */
export function lantEgyszer(uszas: number, f: () => void): void { allo = 0; egyszer = true; vegen = f; lantSzol(uszas); }
export function lantUj(): void { lantHallgat(.4); allo = 0; osszes = 0; egyszer = false; vegen = null; }
/** Hány másodpercet szólt a játékban, mióta elkezdődött. */
export const lantIdo = (): number => osszes + (szal && c ? Math.max(0, c.currentTime - tol) : 0);
export const lantAll = (): boolean => !!szal || kell;
export function lantCsend(ms: number): void { if (!c || !szal) return; const t = c.currentTime, g = szal.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(HATTER, t); g.linearRampToValueAtTime(0, t + .35); g.setValueAtTime(0, t + ms / 1000); g.linearRampToValueAtTime(HATTER, t + ms / 1000 + 1.8); }

// ---- a bevezető ----
/** Mennyivel van hátrébb a lant a kész mintában? Az mp3-olvasók néhány ezredet eltérhetnek, ezért a két hangból magából méri ki: így nem szólhat két lant egymás mellett. */
export function eltolas(a: AudioBuffer, b: AudioBuffer): number {
  const R = a.sampleRate, k = Math.floor(66 * R), n = Math.floor(R * .9), M = 4000, x = a.getChannelData(0), y = b.getChannelData(0); const jo = (d: number, l: number): number => { let s = 0, p = 0; for (let i = 0; i < n; i += l) { const u = x[k + i]!, v = y[k + i - d]!; s += u * v; p += v * v; } return s / Math.sqrt(p + 1e-9); };
  let d0 = 0, e = -1; for (let d = -M; d <= M; d += 4) { const v = jo(d, 7); if (v > e) { e = v; d0 = d; } } let d1 = d0; e = -1; for (let d = d0 - 5; d <= d0 + 5; d++) { const v = jo(d, 1); if (v > e) { e = v; d1 = d; } } let q = 0; for (let i = 0; i < n; i++) q += x[k + i]! ** 2; return e / Math.sqrt(q + 1e-9) > .9 ? d1 / R : 0;
}
let film: { s: AudioBufferSourceNode; g: GainNode; nulla: number } | null = null, el = 0, elozo = 0, varok = 0, tovabb = false, megy = false, atadva = false;
/** Kattintásra hívandó: a böngésző csak akkor enged hangot. `jatekba`: a végén a lant átveszi. */
export function introIndul(jatekba: boolean): void { lantUj(); halo(); lantElokeszit(true); megy = true; atadva = false; tovabb = jatekba; el = 0; varok = elozo = performance.now(); }
/** Hol tart a bevezető, másodpercben? Ha szól a hang, az az óra; ha nem, a rendes idő megy, és a hang, ha később megjön, oda csatlakozik. */
export function introIdo(): number {
  const most = performance.now(), dt = Math.min(.25, (most - elozo) / 1000); elozo = most; if (!megy) return el; const b = kesz.get('intro_hu'), fut = c?.state === 'running';
  if (film && fut) { el = Math.max(el, c!.currentTime - film.nulla - (c!.outputLatency || 0)); if (tovabb && !atadva) atad(); return el; }
  if (!film && fut && b && el < 64) { const t = c!.currentTime + .05, s = c!.createBufferSource(), g = c!.createGain(); s.buffer = b; s.connect(g); g.connect(ki!); g.gain.setValueAtTime(el > .1 ? 0 : 1, t); g.gain.linearRampToValueAtTime(1, t + .4); s.start(t, el); film = { s, g, nulla: t - el }; return el; }
  // legfeljebb három másodpercet vár a hangra, aztán felirattal indul
  if (!film && most - varok < 3000) return el; el += dt; return el;
}
/** Előre beütemezi az átúszást: két azonos hang között egyenes vonalú, így a hangerő nem púposodik fel. */
function atad(): void {
  const a = kesz.get('intro_hu'), b = kesz.get('lant'); if (!a || !b || !film || !c || el > ATVESZ - .5) return; atadva = true; const t = film.nulla + ATVESZ, u = film.nulla + ATVETT, x = szolam(t, ATVESZ - eltolas(a, b)); if (!x) return;
  x.g.gain.setValueAtTime(0, t); x.g.gain.linearRampToValueAtTime(ATUSZO, u); x.g.gain.linearRampToValueAtTime(HATTER, film.nulla + HATTERIG); film.g.gain.setValueAtTime(1, t); film.g.gain.linearRampToValueAtTime(0, u); szal = x; kell = true; tol = t; figyel();
}
/** Vége, vagy átugrották. Átugrásnál a lant a mostani helyéről úszik fel, a bevezető hangja közben elhalkul. */
export function introVege(uszas = 1.8): void {
  if (!megy) return; megy = false; const f = film; film = null; const veg = el >= ATVESZ - .05; if (f && c && !(veg && atadva)) { const t = c.currentTime; const v = f.g.gain.value; f.g.gain.cancelScheduledValues(t); f.g.gain.setValueAtTime(v, t); f.g.gain.linearRampToValueAtTime(0, t + (veg ? 2.5 : uszas)); f.s.stop(t + 3); }
  if (tovabb && !(veg && atadva)) { if (szal) { const x = szal; szal = null; clearInterval(or); try { x.s.stop(); } catch { /* még el sem indult */ } }
    // ugyanott folytatja, ahol a mintában tart, különben az elhalkulás alatt két lant szólna
    const a = kesz.get('intro_hu'), b = kesz.get('lant'), t = c ? c.currentTime + .03 : 0, x = f && a && b ? szolam(t, Math.max(0, t - f.nulla - eltolas(a, b))) : null;
    if (x) { x.g.gain.setValueAtTime(0, t); x.g.gain.linearRampToValueAtTime(HATTER, t + 2.5); szal = x; kell = true; tol = t; figyel(); } else lantSzol(3, 0); } tar.delete('intro_hu'); kesz.delete('intro_hu');
}
/** A próbáknak. */
export const introHang = (): { all: string; szol: boolean; lant: boolean; ido: number; lantHol: number | null; g: number | null; kuszob: number } => ({ all: c?.state ?? 'nincs', szol: !!film, lant: !!szal, ido: el, lantHol: szal && c ? c.currentTime - szal.nulla : null, g: szal ? szal.g.gain.value : null, kuszob: szint() });
