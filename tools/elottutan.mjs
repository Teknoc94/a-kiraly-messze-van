// SPDX-License-Identifier: AGPL-3.0-only
/** Ugyanaz a hat kép két változatról: 1. kör gépen és telefonon (útmutatóval), földadás gépen és telefonon, zsúfolt háborús kör gépen és telefonon. node tools/elottutan.mjs url kimappa zsufolt.json [nyelv] */
import { chromium } from '@playwright/test'; import { mkdirSync, readFileSync } from 'node:fs';
const [, , url, ki, zs, ny = 'hu'] = process.argv; mkdirSync(ki, { recursive: true }); const Z = Object.values(JSON.parse(readFileSync(zs, 'utf8')))[0];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), be = (utmutato) => JSON.stringify({ nyelv: ny, hang: 0, hatas: 0, betu: 1, finom: true, allo: false, utmutato, intro: false, nehezseg: 'konnyu', kezdet: 1238 });
for (const [mi, w, h, tel] of [['gep', 1440, 900, false], ['tel', 390, 844, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...(tel ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) }), o = await c.newPage(); o.setDefaultTimeout(6000); o.on('pageerror', (e) => console.log('HIBA', e.message));
  const kep = async (n, t = 1500) => { await o.waitForTimeout(t); await o.screenshot({ path: `${ki}/${mi}_${n}.jpg`, type: 'jpeg', quality: 88 }); }, indul = async () => { await o.waitForSelector('[data-kesz=true]', { timeout: 60000 }); };
  await o.goto(`${url}?mag=kepek`); await indul(); await o.evaluate((x) => { localStorage.clear(); localStorage.setItem('k1241-beall', x); }, be(true)); await o.reload(); await indul(); await o.click('[data-g=uj]'); await o.click('[data-g=indulas]'); await o.waitForTimeout(2500); for (let i = 0; i < 4 && await o.locator('[data-jelenet] .valasz').count(); i++) { await o.locator('[data-jelenet] .valasz:not([disabled])').first().click(); await o.waitForTimeout(900); } await o.waitForTimeout(1500); await kep('1kor');
  await o.evaluate((x) => localStorage.setItem('k1241-beall', x), be(false)); await o.evaluate(() => localStorage.setItem('k1241-ut', '-1')); await o.reload(); await indul(); await o.click('[data-g=folytat]'); await o.waitForTimeout(1500); if (tel) await o.click('[data-g=emberek]'); await o.click('[data-ur=denes]'); await o.waitForTimeout(500); await o.click('[data-l=adomany]'); await kep('foldadas', 2200);
  await o.evaluate((s) => localStorage.setItem('k1241-mentes', JSON.stringify({ v: 2, s })), Z); await o.reload(); await indul(); await o.click('[data-g=folytat]'); await kep('haboru', 2800); await c.close();
}
await b.close();
