// SPDX-License-Identifier: AGPL-3.0-only
/** A 3D-s csaták képei és képfrissítése: node tools/latvanyproba.mjs szélesség magasság kimappa "mezo,tel,gyoz,8,9" ["hid,tavasz,veszt" …]. Fusson mellette: npm run kiszolgal */
import { chromium } from '@playwright/test'; import { mkdirSync } from 'node:fs';
const [, , w = '1440', h = '900', ki = '.', ...mit] = process.argv, hibak = []; let rossz = 0; mkdirSync(ki, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
for (const m of mit.length ? mit : ['hid,tavasz,veszt', 'mezo,osz,gyoz']) {
  const o = await b.newPage({ viewport: { width: +w, height: +h } }); o.setDefaultTimeout(60000); o.on('console', (x) => { if (['error', 'warning'].includes(x.type())) hibak.push(x.text().slice(0, 600)); }); o.on('pageerror', (e) => hibak.push(e.message));
  await o.addInitScript(() => localStorage.setItem('k1241-beall', JSON.stringify({ intro: false, nyelv: 'hu', hang: 0, hatas: 0, betu: 1, finom: true, allo: false, utmutato: false, nehezseg: 'kozepes', kezdet: 1238 })));
  await o.goto('http://localhost:5218/?proba=' + m); let fps = 999;
  for (const t of [1.2, 6, 9.5, 14]) { await o.waitForFunction((x) => window.__hid?.mult >= x, t, { polling: 50 }); await o.screenshot({ path: `${ki}/${m.replaceAll(',', '_')}_${t}.jpg`, type: 'jpeg', quality: 88 }); if (t > 5) fps = Math.min(fps, await o.evaluate(() => window.__hid.meres().fps)); }
  const jo = fps >= 40; if (!jo) rossz++; console.log(jo ? '✓' : '✗', `${w}×${h}`, m, JSON.stringify({ legkisebb_fps: fps, ...await o.evaluate(() => window.__hid.meres()) })); await o.click('.proba [data-g=bezar]'); if (await o.locator('.cimlap').count() !== 1) { rossz++; console.log('✗ nem jön vissza a főmenü'); } await o.close();
}
if (hibak.length) console.log('HIBÁK', [...new Set(hibak)]); await b.close(); process.exit(rossz || hibak.length ? 1 : 0);
