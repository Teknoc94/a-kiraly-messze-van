// SPDX-License-Identifier: AGPL-3.0-only
/** Hanghatások: folyó, szél, lovak, harang, tűz. Mind a böngészőben számolt hang, külső felvétel nélkül. */
export type Kornyek = 'szel' | 'folyo' | 'tuz' | 'lovak';
export type Hatas = 'harang' | 'lovas' | 'csata' | 'epites' | 'pecset' | 'papir' | 'babu' | 'pipa';
let c: AudioContext | null = null, ki: GainNode | null = null, zaj: AudioBuffer | null = null, ero = .5, indult = false; const megy = new Map<Kornyek, () => void>(); let kell: Kornyek[] = [];
function halo(): boolean {
  if (c) return true; try { c = new AudioContext(); } catch { return false; }
  ki = c.createGain(); ki.gain.value = ero; ki.connect(c.destination); zaj = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); const d = zaj.getChannelData(0); let e = 0; for (let i = 0; i < d.length; i++) { e = e * .97 + (Math.random() * 2 - 1) * .03; d[i] = e * 6; } return true;
}
/** Folyamatos, lassan hullámzó zajsáv. */
function sav(f: number, q: number, e: number, lassu: number, mely: number): () => void {
  const a = c!, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), l = a.createOscillator(), m = a.createGain(); s.buffer = zaj; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; g.gain.linearRampToValueAtTime(e, a.currentTime + 3); l.frequency.value = lassu; m.gain.value = e * mely; l.connect(m); m.connect(g.gain); s.connect(b); b.connect(g); g.connect(ki!); s.start(0, Math.random() * 3); l.start();
  return () => { g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(0, a.currentTime, .8); setTimeout(() => { s.stop(); l.stop(); g.disconnect(); }, 4000); };
}
function szort(atlag: number, f: () => void): () => void { let t: ReturnType<typeof setTimeout>; const k = (): void => { t = setTimeout(() => { if (c?.state === 'running') f(); k(); }, atlag * (.4 + Math.random() * 1.3)); }; k(); return () => clearTimeout(t); }
function pattan(f: number, e: number, hossz: number, mikor = 0, tip: BiquadFilterType = 'bandpass'): void { if (!c) return; const t = c.currentTime + mikor, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = zaj; b.type = tip; b.frequency.value = f; b.Q.value = 1.4; g.gain.setValueAtTime(e, t); g.gain.exponentialRampToValueAtTime(.0001, t + hossz); s.connect(b); b.connect(g); g.connect(ki!); s.start(t, Math.random() * 3, hossz + .05); }
function csengo(l: number[], e: number, hossz: number, mikor = 0, tip: OscillatorType = 'sine'): void { if (!c) return; const t = c.currentTime + mikor; l.forEach((f, i) => { const o = c!.createOscillator(), g = c!.createGain(); o.type = tip; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(e / (i + 1), t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + hossz / (1 + i * .35)); o.connect(g); g.connect(ki!); o.start(t); o.stop(t + hossz + .05); }); }
/** Vágta: hármas dobbanás, távolodva halkul. */
function vagta(e: number, lepes = 9): void { for (let i = 0; i < lepes; i++) for (const [d, r] of [[0, .8], [.11, .65], [.21, 1]] as const) pattan(105 + Math.random() * 50, e * r * (1 - i / lepes * .7), .1, i * .42 + d, 'lowpass'); }
/** Távoli dob: mély bőrhang, ritkuló ütésekkel. A hangszer nem idéz valódi dallamot. */
function dob(e: number): void { for (const [m, r] of [[0, 1], [.62, .6], [1.24, .9], [1.55, .5], [2.48, .8]] as const) { csengo([74, 111], e * r, .55, m); pattan(190, e * r * .8, .09, m, 'lowpass'); } }
const INDIT: Record<Kornyek, () => (() => void)[]> = {
  szel: () => [sav(320, .7, .10, .06, .6), sav(900, 1.2, .02, .11, .8)],
  folyo: () => [sav(560, .5, .09, .13, .45), sav(1500, .7, .035, .21, .6), szort(1900, () => pattan(700 + Math.random() * 500, .05, .14))],
  tuz: () => [sav(170, .5, .10, .19, .5), szort(260, () => pattan(1800 + Math.random() * 2600, .06 + Math.random() * .09, .035))],
  lovak: () => [szort(7000, () => vagta(.34, 7)), szort(11000, () => dob(.3))],
};
function frissit(): void { if (!indult || ero === 0 || !halo()) return; for (const [k, f] of megy) if (!kell.includes(k)) { f(); megy.delete(k); } for (const k of kell) if (!megy.has(k)) { const l = INDIT[k](); megy.set(k, () => l.forEach((x) => x())); } }
export function kornyezet(l: Kornyek[]): void { kell = l; frissit(); }
export function hatasEro(v: number): void { ero = v; if (ki) ki.gain.value = v; if (v === 0) { for (const f of megy.values()) f(); megy.clear(); } else frissit(); }
export function hangokIndul(): void { if (indult) return; indult = true; if (ero > 0 && halo()) void c!.resume(); frissit(); document.addEventListener('visibilitychange', () => { if (c) void (document.hidden ? c.suspend() : c.resume()); }); }
export function hatas(h: Hatas): void {
  if (!indult || ero === 0 || !halo()) return;
  if (h === 'harang') for (let i = 0; i < 3; i++) csengo([196, 392, 466, 588, 784, 1180], .16, 4.5, i * 1.5); if (h === 'lovas') vagta(.5);
  if (h === 'csata') { vagta(.5, 6); for (let i = 0; i < 12; i++) csengo([1800 + Math.random() * 1500, 3100 + Math.random() * 900], .018 + Math.random() * .02, .17, 1 + Math.random() * 3, 'triangle'); }
  // pecsét: súlyos koppanás, alatta a viasz halk roppanása; papír: pergamen zizzenése; bábu: fa a fán
  if (h === 'pecset') { csengo([62, 93], .5, .34); pattan(150, 1, .16, 0, 'lowpass'); for (let i = 0; i < 5; i++) pattan(1500 + Math.random() * 1600, .09, .03, .05 + Math.random() * .16); }
  if (h === 'papir') for (let i = 0; i < 9; i++) pattan(2300 + Math.random() * 3200, .10 + Math.random() * .12, .05 + Math.random() * .09, i * .055 + Math.random() * .04);
  if (h === 'pipa') { csengo([660], .1, .22, 0, 'triangle'); csengo([990], .1, .4, .1, 'triangle'); }
  if (h === 'babu') { csengo([210, 395], .09, .1, 0, 'triangle'); pattan(260, .42, .07, 0, 'lowpass'); }
  if (h === 'epites') for (let i = 0; i < 4; i++) { pattan(420, .5, .07, i * .38); csengo([900 + Math.random() * 90], .03, .09, i * .38, 'triangle'); }
}
/** A próbáknak: mi szól most? */
export const hangAllapot = (): { all: string; szol: Kornyek[]; ero: number } => ({ all: c?.state ?? 'nincs', szol: [...megy.keys()], ero });
