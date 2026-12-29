// SPDX-License-Identifier: AGPL-3.0-only
/** A javítási prompt 1. szakaszának próbája egy ablakméretben: node tools/ablakproba.mjs szélesség magasság [képmappa] [betű]. Fusson mellette: npm run kiszolgal */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
const [, , w = '1054', h = '556', ki = '', betu = '1'] = process.argv; if (ki) mkdirSync(ki, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), o = await b.newPage({ viewport: { width: +w, height: +h } }), hibak = []; let rossz = 0;
o.on('console', (m) => { if (m.type() === 'error' || m.text().includes('WebGL: INVALID')) hibak.push(m.text()); }); o.on('pageerror', (e) => hibak.push(e.message));
const jo = (n, x, r = '') => { console.log(x ? '✓' : '✗', `${w}×${h}`, n, x ? '' : r); if (!x) rossz++; }, lat = (s) => o.locator(s).first().isVisible(), var2 = (ms) => o.waitForTimeout(ms), kep = async (n) => { if (ki) await o.screenshot({ path: `${ki}/${w}_${n}.jpg`, type: 'jpeg', quality: 85 }); };
/** Tényleg látszik és kattintható-e: a közepén és a négy sarkánál is ő van felül. */
const elerheto = (s) => o.$$eval(s, (l) => l.length > 0 && l.every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && [[.5, .5], [.05, .15], [.95, .85]].every(([a, c]) => { const x = document.elementFromPoint(r.left + r.width * a, r.top + r.height * c); return x === e || e.contains(x); }); }));
const all = () => o.evaluate(() => JSON.parse(localStorage.getItem('k1241-mentes')).s);
await o.addInitScript((n) => { if (!localStorage.getItem('k1241-beall')) localStorage.setItem('k1241-beall', JSON.stringify({ intro: false, nyelv: 'hu', hang: 0, betu: n, finom: true, allo: true, kezdet: 1240, utmutato: false })); }, +betu);
const nyit = async () => { await o.goto('http://localhost:5218/?mag=ablak'); await o.waitForSelector('[data-kesz=true]', { timeout: 60000 }); };
/** Betölt egy átírt mentést. */
const allas = async (f, a) => { await o.evaluate(([g, x]) => { const m = JSON.parse(localStorage.getItem('k1241-mentes')); new Function('s', 'x', g)(m.s, x); localStorage.setItem('k1241-mentes', JSON.stringify(m)); }, [f, a]); await o.reload(); await o.waitForSelector('[data-kesz=true]'); await o.click('[data-g=folytat]'); await var2(500); };
await nyit(); await o.click('[data-g=uj]'); await o.click('[data-g=indulas]'); await var2(500); for (let i = 0; i < 4 && await lat('[data-jelenet]'); i++) await o.click('[data-jelenet] [data-v="0"]'); await var2(900);
// 1. minden ember és országos parancs elérhető
if (await lat('[data-g=emberek]')) await o.click('[data-g=emberek]'); jo('az embereid elérhetők', (await o.locator('.ember').count()) >= 9 && await elerheto('.ember:first-of-type')); await kep('emberek'); if (await lat('[data-g=emberek]')) await o.click('[data-g=emberek]');
if (await lat('[data-g=orszag]')) await o.click('[data-g=orszag]'); jo('a Duna és az adó elérhető', await elerheto('.orszagos .lepes') && (await o.locator('.orszagos .lepes').count()) >= 2); await kep('orszag'); if (await lat('[data-g=orszag]')) await o.click('[data-g=orszag]');
jo('fent és lent minden gomb elérhető', await elerheto('.fent button, .korgomb button')); await kep('terkep');
// 3. minden látható név a saját várához van a legközelebb, több közelítésnél
for (const [n, d] of [['alap', 0], ['tavol', 2400], ['kozel', -3000]]) { if (d) { await o.mouse.move(+w / 2, +h / 2); for (let i = 0; i < 8; i++) await o.mouse.wheel(0, d / 8); await var2(900); }
  const r = await o.evaluate(() => { const v = [...document.querySelectorAll('.varjel')].map((e) => { const a = e.getBoundingClientRect(); return [a.x + a.width / 2, a.y + a.height / 2, e.dataset.p]; }), l = [...document.querySelectorAll('.nev:not(.kul)')].filter((e) => e.style.visibility === 'visible'); return { db: l.length, rossz: l.filter((e) => { const a = e.getBoundingClientRect(), t = ([x, y]) => Math.hypot(Math.max(a.left - x, 0, x - a.right), Math.max(a.top - y, 0, y - a.bottom)); return [...v].sort((p, q) => t(p) - t(q))[0][2] !== e.dataset.p; }).map((e) => e.textContent) }; });
  jo(`${n} nézet: mind a ${r.db} név a saját váránál`, r.db > 0 && !r.rossz.length, r.rossz.join()); if (d) await kep(n); }
// 4. bábura kattintva az ember lapja nyílik
await o.reload(); await o.waitForSelector('[data-kesz=true]'); await o.click('[data-g=folytat]'); await var2(900); const nagy = await o.$$eval('.babu:not(.kiraly):not(.ellen)', (l) => l.map((e) => [e.dataset.babu, e.title.split(' · ')[0]]));
for (const [id, nev] of nagy.slice(0, 3)) { const e = o.locator(`[data-babu=${id}]`); try { await e.click({ timeout: 2500 }); } catch { jo(`${nev} bábuja kattintható`, false); continue; } jo(`${nev} bábuja a saját lapját nyitja`, await lat('[data-lap=ember]') && (await o.locator('.jobb h2').innerText()) === nev); await o.keyboard.press('Escape'); await var2(300); }
await o.click('[data-babu=kiraly]'); jo('a király bábuja a király lapját nyitja', await lat('[data-lap=kiraly]') && await lat('.jobb [data-l=indul]')); await kep('kiraly');
// 6. a kör vége rákérdez a félbehagyott parancsra
await o.click('.jobb [data-l=indul]'); const elott = (await all()).turn; await o.click('[data-g=korvege]'); jo('félbehagyott parancsnál rákérdez', await lat('[data-zar]') && await elerheto('[data-zar] button')); await kep('zar'); await o.click('[data-g=maradok]'); jo('visszalépve megmarad a parancs, és nem telt el kör', await lat('.modsav') && (await all()).turn === elott); await o.keyboard.press('Escape'); await o.keyboard.press('Escape');
await o.click('[data-g=korvege]'); jo('megmaradt lépésnél is rákérdez', await lat('[data-zar]')); await o.keyboard.press('Escape'); jo('Esc bezárja a kérdést', !(await lat('[data-zar]')));
await allas('s.k1241.lepes = 0', null); await o.click('[data-g=korvege]'); jo('ha nincs veszteség, nem kérdez', !(await lat('[data-zar]')));
await allas('s.k1241.lepes = 3', null);
// 5. jelek: kis ikon a helyszínen, kattintásra nyílik
await allas("s.k1241.jelenetek = []; s.k1241.jelek = [{ f: 'csali', hol: 13, biztos: true }, { f: 'foglyok', hol: 13, biztos: false }, { f: 'level', hol: s.k1241.kiraly.hol, biztos: false }]", null); await var2(700);
jo('a jel kis ikon, szöveg nélkül', (await o.locator('.reteg>.jel').count()) === 3 && !(await lat('.jelbub')) && (await o.locator('.reteg>.jel').first().boundingBox()).width < 60); await kep('jelek');
await o.click('[data-g=jelek]'); await var2(1200); jo('a jel kinyílik, és kifér', await lat('.jelbub') && await elerheto('.jelbub .x')); await kep('jel_nyitva'); await o.click('.jelbub .x'); jo('a jel bezárható', !(await lat('.jelbub'))); await o.locator('.reteg>.jel').first().click(); jo('a jel a térképen is nyílik', await lat('.jelbub'));
// 2. minden jelenet minden válasza görgetés nélkül látszik
const ids = [...new Set([...readFileSync('web/src/jatek/szoveg.ts', 'utf8').split('JELENETEK')[1].matchAll(/^\s+([a-zA-Z]+): \{ cim:/gm)].map((m) => m[1]))], baj = [], magas = []; jo('megvannak a jelenetek', ids.length > 5, String(ids.length));
for (const id of ids) { await allas('s.k1241.jelenetek = [{ id: x, p: s.k1241.kiraly.hol, n: 0 }]', id); if (!(await elerheto('[data-jelenet] .valasz')) || (await o.locator('.valasz').count()) !== 3) { baj.push(id); await kep(`baj_${id}`); } const m = await o.locator('.jelenet img').boundingBox(), sz = await o.locator('.jelenet>div').boundingBox(); if (m.height > +h * .35 && m.x + m.width > sz.x + 1) magas.push(id); if (id === ids[0]) await kep(`jelenet_${id}`); }
jo(`mind a ${ids.length} jelenet három válasza látszik`, !baj.length, baj.join()); jo('a kép oldalt van, vagy legfeljebb a magasság 35%-a', !magas.length, magas.join());
// záróképernyő
const vegek = ['elfogva', 'megallitva', 'dunaTart', 'romokon', 'szetesett'], vb = []; for (const v of vegek) { await allas("s.k1241.jelenetek = []; s.k1241.vege = { kimenet: x, nep: 61, kelet: 40, nyugat: 80, varak: 9, oszlopVeszt: {}, nyomas: [] }; s.k1241.dontesek = Array.from({ length: 24 }, (_, i) => ({ kor: 1 + i % 7, mi: 'kunElkuld' }))", v); if (!(await elerheto('.vege [data-g=ujra]')) || !(await elerheto('.vege h1')) || !(await elerheto('.vege .tetel li:first-child'))) vb.push(v); if (v === 'romokon') await kep('vege'); }
jo('a végén az eredmény felül van, az új játék gombja látszik', !vb.length, vb.join());
jo('nincs hiba a konzolon', !hibak.length, hibak.join('\n')); await b.close(); process.exit(rossz ? 1 : 0);
