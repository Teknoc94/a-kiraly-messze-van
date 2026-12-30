// SPDX-License-Identifier: AGPL-3.0-only
/** Kezdőpróba: valaki, aki nem ismeri a játékot, csak a képernyőképet látja, és egérrel kattint. Minden lépés naplózva.
 * node tools/kezdoproba.mjs indit kimappa [w h] (háttérben fut) · kep · katt x y · mutat x y · gorget x y dy · bill Escape · vege */
import { chromium } from '@playwright/test';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [mit, ...a] = process.argv.slice(2), JEL = process.env.KEZDO ?? '/tmp/kezdo.json', PORT = 9333;
if (mit === 'indit') {
  const [ki, w = '1440', h = '900'] = a; mkdirSync(ki, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio', `--remote-debugging-port=${PORT}`] }), c = await b.newContext({ viewport: { width: +w, height: +h } }), o = await c.newPage();
  await o.addInitScript(() => { if (!localStorage.getItem('k1241-beall')) localStorage.setItem('k1241-beall', JSON.stringify({ intro: false, nyelv: 'hu', hang: .3, betu: 1, finom: true, allo: false, kezdet: 1240, utmutato: false })); });
  await o.goto('http://localhost:5218/?mag=kezdo'); await o.waitForSelector('[data-kesz=true]', { timeout: 60000 }); writeFileSync(JEL, JSON.stringify({ ki, n: 0, t0: Date.now() })); writeFileSync(`${ki}/naplo.txt`, ''); console.log('kész'); await new Promise((r) => b.on('disconnected', r)); process.exit(0);
}
if (!existsSync(JEL)) { console.log('Előbb: indit'); process.exit(1); }
const all = JSON.parse(readFileSync(JEL, 'utf8')), b = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`), o = b.contexts()[0].pages()[0], [x, y, d] = a.map(Number);
if (mit === 'vege') { const s = await o.evaluate(() => { const s = JSON.parse(localStorage.getItem('k1241-mentes') ?? 'null')?.s; return s && { kor: s.turn, hol: s.k1241.kiraly.hol, utcel: s.k1241.utcel }; }); console.log(JSON.stringify({ ...all, s })); const c = await b.newBrowserCDPSession(); await c.send('Browser.close').catch(() => {}); process.exit(0); }
let mi = mit; if (mit === 'katt' || mit === 'mutat') { mi += ` ${x},${y} → ` + await o.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y)?.closest('button,[data-babu],[data-p],[data-hagoj],path,canvas,div'); return e ? `${e.dataset.babu ?? e.dataset.g ?? e.dataset.p ?? e.tagName}: ${(e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 50)}` : '-'; }, [x, y]); await o.mouse.move(x, y, { steps: 4 }); if (mit === 'katt') await o.mouse.click(x, y); }
else if (mit === 'gorget') { await o.mouse.move(x, y); await o.mouse.wheel(0, d); } else if (mit === 'bill') { await o.keyboard.press(a[0]); mi += ` ${a[0]}`; }
await o.waitForTimeout(mit === 'kep' ? 100 : 1400); all.n++; const f = `${all.ki}/${String(all.n).padStart(2, '0')}.jpg`; await o.screenshot({ path: f, type: 'jpeg', quality: 82 }); writeFileSync(JEL, JSON.stringify(all)); appendFileSync(`${all.ki}/naplo.txt`, `${all.n}. ${Math.round((Date.now() - all.t0) / 1000)} mp · ${mi}\n`); console.log(f); process.exit(0);
