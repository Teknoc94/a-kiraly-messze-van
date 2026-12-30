// SPDX-License-Identifier: AGPL-3.0-only
/** Böngészős próba valódi egérrel: node tools/bongeszoproba.mjs kimappa [szélesség] [magasság] [nyelv] [körök] [mag] [dpr]. Fusson mellette: npm run kiszolgal */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [, , ki, w = '1440', h = '900', ny = 'hu', korok = '7', mag = 'proba', dpr = '1'] = process.argv; mkdirSync(ki, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), o = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr }), hibak = [];
o.on('console', (m) => { if (m.type() === 'error') hibak.push(m.text()); }); o.on('pageerror', (e) => hibak.push(e.message));
await o.addInitScript((n) => { if (!localStorage.getItem('k1241-beall')) localStorage.setItem('k1241-beall', JSON.stringify({ intro: false, nyelv: n, hang: 0, betu: 1, finom: true, allo: false, kezdet: 1240, utmutato: false })); }, ny);
let db = 0; const kep = async (n) => { await o.waitForTimeout(700); await o.screenshot({ path: `${ki}/${String(db++).padStart(2, '0')}_${n}.jpg`, type: 'jpeg', quality: 86 }); };
await o.addLocatorHandler(o.locator('[data-vereseg]'), async () => { await o.locator('[data-g=verbezar]').click(); });
await o.goto(`http://localhost:5218/?mag=${mag}`); await o.waitForSelector('[data-kesz=true]', { timeout: 60000 }); await o.waitForTimeout(1500); await kep('cimlap'); await o.click('[data-g=uj]'); await o.click('[data-g=indulas]');
const lat = (s) => o.locator(s).first().isVisible();
/** Mindent, ami eldöntendő, eldönt; a filmet végignézi. */
async function rendez(kepes) { for (let i = 0; i < 60; i++) {
  if (await lat('[data-vereseg]')) { await o.click('[data-g=verbezar]', { timeout: 700 }).catch(() => {}); continue; }
  if (await lat('[data-kimenet]')) return true;
  if (await lat('[data-zar]')) { await o.click('[data-g=lezar]'); continue; }
  if (await lat('[data-szo]')) { if (kepes) await kep(`szo_${await o.locator('[data-szo]').getAttribute('data-szo')}`); await o.click('[data-g=akkoris]'); continue; }
  if (await lat('[data-mozgas]')) { await o.click('[data-mozgas]').catch(() => {}); await o.waitForTimeout(80); continue; } 
  if (await lat('[data-hirlista]')) { if (kepes) await kep('hirlista'); await o.click('[data-hirlista] [data-g=tovabb]'); continue; }
  if (await lat('[data-hir]')) { const n = await o.locator('[data-hir]').getAttribute('data-hir'); if (kepes && (await lat('[data-hir].fontos') || i === 0)) { await o.waitForTimeout(700); await kep(`hir_${n}`); } if (await lat('[data-g=tovabb]')) await o.click('[data-g=tovabb]').catch(() => {}); continue; }
  if (await lat('[data-jelenet]')) { const n = await o.locator('[data-jelenet]').getAttribute('data-jelenet'); if (kepes) await kep(`jelenet_${n}`); await o.locator('[data-jelenet] .valasz').nth(n === 'tanacs' ? 0 : 1).click(); await o.waitForTimeout(150); continue; }
  return false; } return false; }
const tart = async (id) => { await o.locator(`.nev[data-p="${id}"]`).click({ force: true, timeout: 3000 }).catch(() => {}); }, lep = async (t) => { const g = o.locator(`.jobb [data-l=${t}]:not([disabled])`).first(); if (await g.count()) { await g.click(); if (await lat('[data-g=biztos]')) await o.click('[data-g=biztos]'); } };
await rendez(true); await kep('kezdes');
for (let k = 1; k <= +korok; k++) {
  if (k === 1) { await tart(13); await lep('orseg'); if (!(await lat('.ember'))) await o.click('[data-g=emberek]'); await o.click('.ember[data-ur=nyugat]').catch(() => {}); await kep('ember'); await lep('megnyer'); }
  if (k === 2) { await o.click('[data-g=hivas]'); await o.locator('.varjel[data-p="13"]').click({ force: true }); await o.click('[data-g=idehiv]'); if (await lat('[data-szo]')) await o.click('[data-g=akkoris]'); await rendez(false); await kep('hivas_utan'); }
  if (k >= 3) { await tart(13); await lep('felderit'); await lep('kiurit'); }
  if (await lat('[data-jelenet]')) await rendez(true); await kep(`kor${k}`);
  if (k === 5 && process.env.KOZEL) for (const [n, d] of [['kozel', -900], ['tavol', 2400]]) { await o.mouse.move(+w / 2, +h / 2); for (let i = 0; i < 8; i++) await o.mouse.wheel(0, d / 8); await o.waitForTimeout(1200); await kep(`kor5_${n}`); }
  if (await lat('[data-g=korvege]:not([disabled])')) await o.click('[data-g=korvege]'); if (await rendez(k >= 3)) break;
}
if (await lat('[data-kimenet]')) await kep(`vege_${await o.locator('[data-kimenet]').getAttribute('data-kimenet')}`);
const meret = await o.evaluate(() => { const c = document.querySelector('canvas'), r = c.getBoundingClientRect(); return { arany: c.width / (r.width * devicePixelRatio), kisbetu: Math.min(...[...document.querySelectorAll('.jatek *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))), babu: [...document.querySelectorAll('.babu')].map((e) => e.getBoundingClientRect().height)[0] }; });
console.log(JSON.stringify({ ki, meret, hibak })); await b.close();
