// SPDX-License-Identifier: AGPL-3.0-only
/** A bevezető nagy fájljait a főmenüben, a háttérben előre letöltjük, hogy az Új játékra kattintva ne kelljen várni. A listát a tools/letoltesproba.mjs ellenőrzi. */
const NEVEK = 'intro/intro_hu.mp3 intro/lant.mp3 intro/terkep_t.webp intro/terkep_e.webp intro/terkep_u.webp intro/terkep_h.bin intro/asztal_a.webp intro/asztal_n.webp intro/asztal_r.webp intro/pince.hdr intro/tarto.bin intro/tarto_a.webp intro/tarto_n.webp intro/tarto_r.webp intro/kodex_a.webp intro/kodex_n.webp intro/kodex_h.webp intro/kodex_m.webp intro/kelet_h.bin intro/kelet_m.webp intro/level_m.webp intro/pecset.webp intro/pecset_n.webp intro/ko.bin intro/ko_a.webp intro/ko_n.webp intro/ko_r.webp intro/penge.bin intro/penge_a.webp intro/penge_n.webp intro/penge_r.webp 3d/3d.json 3d/t1.bin 3d/t3.bin 3d/t4.bin 3d/t6.bin 3d/t1.webp 3d/t3.webp 3d/t4.webp 3d/t6.webp'.split(' ');
const kesz = new Set<string>(); let fut = false;
const UT = (f: string): string => `${import.meta.env.BASE_URL}m/${f}`;
/** Egyszerre legfeljebb három fájl, hogy a menü ne akadjon. Adattakarékos módban nem tölt előre. */
export function eloreTolt(): void {
  if (fut || (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return; fut = true; const sor = [...NEVEK];
  const egy = async (): Promise<void> => { for (let f = sor.shift(); f; f = sor.shift()) { try { const r = await fetch(UT(f), { priority: 'low' }); await r.arrayBuffer(); if (r.ok) kesz.add(f); } catch { /* majd a film maga tölti le */ } } }; void egy(); void egy(); void egy();
}
/** Hány százaléka van már itt annak, ami a bevezetőhöz kell? */
export function introSzazalek(): number { for (const e of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) if (e.responseEnd > 0) { const i = e.name.indexOf('/m/'); if (i > 0) kesz.add(e.name.slice(i + 3)); } return Math.round(NEVEK.filter((x) => kesz.has(x)).length / NEVEK.length * 100); }
