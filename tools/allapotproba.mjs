// SPDX-License-Identifier: AGPL-3.0-only
/** Kész állásokat nyit meg, és megnézi: minden gomb elérhető-e, minden döntés görgetés nélkül látszik-e. node tools/allapotproba.mjs allasok.json kimappa szélesség magasság nyelv [csak,ezek] */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
const [, , be, ki, w, h, ny = 'hu', csak] = process.argv, A = JSON.parse(readFileSync(be, 'utf8')), hibak = []; mkdirSync(ki, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), o = await b.newPage({ viewport: { width: +w, height: +h } }); o.setDefaultTimeout(4000);
o.on('console', (m) => { if (m.type() === 'error' || m.text().includes('WebGL: INVALID')) hibak.push(m.text()); }); o.on('pageerror', (e) => hibak.push(e.message)); let jo = 0, nyilt = 0;
const all = (x, n) => { if (x) jo++; else hibak.push(n); };
const kep = async (n) => { await o.waitForTimeout(500); await o.screenshot({ path: `${ki}/${n}.jpg`, type: 'jpeg', quality: 82 }); };
await o.goto('http://localhost:5218/'); await o.waitForSelector('[data-kesz=true]', { timeout: 60000 });
/** Kilóg, vagy valami eltakarja? Amit görgetni kell, azt a válaszoknál hibának vesszük. */
const latszik = (s) => o.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && !!t && (e === t || e.contains(t)); }), s);
const csuszik = () => o.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.jobb,.bal,.ablak,.lent,.fent')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1));
for (const [n, s] of Object.entries(A)) {
  if (csak && !csak.split(',').includes(n)) continue;
  await o.evaluate(([x, l]) => { localStorage.setItem('k1241-mentes', JSON.stringify({ v: 2, s: x })); localStorage.setItem('k1241-ut', '-1'); localStorage.setItem('k1241-beall', JSON.stringify({ intro: false, nyelv: l, hang: 0, hatas: 0, betu: 1, finom: true, allo: false, kezdet: 1240, utmutato: false, nehezseg: 'kozepes' })); }, [s, ny]);
  /* az első kettő valódi mentésből töltődik, a többi ugyanazon az úton, csak újratöltés nélkül */ if (nyilt++ < 2) { await o.reload(); await o.waitForSelector('[data-kesz=true]', { timeout: 60000 }); await o.click('[data-g=folytat]'); await o.waitForTimeout(700); } else { await o.evaluate((x) => window.__betolt(x), s); await o.waitForTimeout(450); }
  const szov = await o.evaluate(() => document.querySelector('.jatek').innerText); all(!/\{\w+\}|undefined|NaN|\b[a-z]+_[a-z]+\b/.test(szov), `${n}: nyers kulcs vagy üres hely a szövegben: ${/.{20}(\{\w+\}|undefined|NaN|\b[a-z]+_[a-z]+\b).{10}/s.exec(szov)?.[0]}`);
  if (await o.locator('[data-jelenet]').count()) { const l = await latszik('[data-jelenet] .valasz'); all(l.length >= 2 && l.length <= 4 && l.every(Boolean), `${n}: nem látszik minden válasz (${l})`); if (!csak && n !== 'csata' && !['j_kan', 'j_keres', 'j_ellenajanlat'].includes(n)) continue; await kep(n); continue; }
  if (n === 'vege') { await kep(n); all((await latszik('[data-g=ujra]'))[0], 'vége: nincs gomb'); continue; }
  all((await latszik('[data-g=korvege]'))[0], `${n}: nem látszik a kör vége gomb`); await kep(n);
  if (await o.locator('[data-g=orszag]').count()) await o.click('[data-g=orszag]');
  if (n !== 'epit') { all((await latszik('[data-g=vonal]'))[0], `${n}: nem látszik a védelmi vonal gomb`); await o.click('[data-g=vonal]'); await o.waitForTimeout(300); if (await o.locator('[data-vonalak]').count()) { await o.click('[data-lap=vonal] [data-vonalra=duna]'); await o.waitForTimeout(300); all(await o.locator('.helylap[data-hely=duna] [data-l=duna]').count() === 1, `${n}: nincs Duna a lapon`); } else all(s.turn < 1, `${n}: háborúban nincsenek ott a vonalak`); if (['duna', 'tisza'].includes(n)) { all(await o.locator(`[data-res=${n}]`).count() === 1, `${n}: a rés nem piros a térképen`); if (n === 'tisza') { await o.keyboard.press('Escape'); await o.click('[data-g=vonal]'); await o.click('[data-lap=vonal] [data-vonalra=tisza]'); await o.waitForTimeout(300); all(await o.locator('.helylap[data-hely=tisza] [data-l=tisza]').count() === 1, `${n}: nincs Tisza a lapon`); } } await kep(`${n}_vonal`); }
  if (await o.locator('[data-g=diplo]').count()) { if (await o.locator('[data-g=orszag]').count() && !(await o.locator('[data-g=diplo]').isVisible())) await o.click('[data-g=orszag]'); await o.click('[data-g=diplo]'); await o.waitForTimeout(300); await kep(`${n}_diplo`); const g = o.locator('[data-lap=diplo] [data-orszag]').first(); if (await g.count()) { await g.click(); await o.waitForTimeout(300); await kep(`${n}_orszag`); all(await o.locator('[data-lap=orszag] [data-g=kovet]').count() === 1, `${n}: nincs követ gomb`); } }
  if (['kezdes', 'epites', 'epit'].includes(n)) { await o.keyboard.press('Escape'); await o.locator('.nev[data-p="13"]').click({ force: true }); await o.waitForTimeout(400); const g = o.locator('[data-cs=epit]').first(); if (await g.count()) await g.scrollIntoViewIfNeeded(); await kep(`${n}_pest`); }
  all(await csuszik(), `${n}: kilóg a képernyőről`);
}
console.log(JSON.stringify({ meret: `${w}x${h}`, ny, jo, hibak })); await b.close(); if (hibak.length) process.exit(1);
