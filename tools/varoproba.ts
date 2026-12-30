// SPDX-License-Identifier: AGPL-3.0-only
/** Mi lesz azzal, aki mindenkit összehív és vár? `var`: a királyhoz hívja az urakat és semmi mást nem tesz; `hago`: a legfenyegetettebb hágóhoz viszi a sereget, ott vár; `tanacs`: ugyanaz, de a hazaküldésre szóló tanácsot követi.
 * npx tsx tools/varoproba.ts [darab] [konnyu|kozepes|nehez] [1238|1240] */
import { applyAction } from '../motor/engine/actions';
import { KIRALY, OSZLOPOK, TARTOMANYOK, URAK, HAGO_KAPUK } from '../motor/k1241/adat';
import { ujJatek } from '../motor/k1241/kezdet';
import { csataEselyek, kikMehetnek } from '../motor/k1241/latvany';
import { tilt } from '../motor/k1241/lepes';
import { db, fazis, k, kiralyiHad } from '../motor/k1241/szabaly';
import type { Lepes, Nehezseg } from '../motor/k1241/tipus';
const N = Number(process.argv[2] ?? 200), NEH = (process.argv[3] ?? 'konnyu') as Nehezseg, KEZD = process.argv[4] === '1240' ? 1240 : 1238;
const HAGO = [...OSZLOPOK].sort((a, b) => a.belep - b.belep).map((o) => TARTOMANYOK.findIndex((t) => t.nev === o.kapu)).filter((p) => HAGO_KAPUK.includes(p))[0]!;
for (const mod of ['var', 'hago', 'tanacs'] as const) {
  let bukas2 = 0, elfog = 0, tul = 0, gyoz = 0, ures = 0, csata = 0, elso = 0, elveszt = 0, haza = 0, betores = 0; const ki: Record<string, number> = {}, bukKor: number[] = [];
  for (let i = 0; i < N; i++) {
    const s = ujJatek(`v${i}`, NEH, KEZD); let g = 0, betort = 99, elsoCsata = 99, vesztett = false, penztelen = false, haboruVege = 99;
    const tesz = (l: Lepes): boolean => { if (tilt(s, l)) return false; const e = applyAction(s, l); for (const x of e.effects as { e: string; hir?: { f: string } }[]) if (x.e === 'k1241' && x.hir) { const f = x.hir.f; if (['betort', 'jegenAt', 'tiszanAt'].includes(f)) betort = Math.min(betort, s.turn); if (f === 'csataVeszt') { if (elsoCsata === 99) vesztett = true; elsoCsata = Math.min(elsoCsata, s.turn); } if (f === 'csataNyer') elsoCsata = Math.min(elsoCsata, s.turn); if (f === 'nincsZsold') penztelen = true; } return e.ok; };
    while (s.phase !== 'ended' && g++ < 400) {
      const q = k(s); if (haboruVege === 99 && (!q.kiraly.szabad || q.vege)) haboruVege = s.turn; if (q.jelenetek.length) { const j = q.jelenetek[0]!, cs = q.csata && /^csata[123]$/.test(j.id) ? csataEselyek(s).map((x, n) => [n, x[0]!] as const).sort((a, b) => b[1] - a[1])[0]![0] : -1; tesz({ t: 'valaszt', n: j.id === 'kan' ? 2 : cs >= 0 ? cs : j.id === 'futas' ? 0 : (i + g) % 3 }) || tesz({ t: 'valaszt', n: 0 }) || tesz({ t: 'valaszt', n: 1 }); continue; }
      if (q.vege) break;
      if (fazis(s) !== 'epit' && s.turn >= 1) {
        if (!URAK.some((u) => q.urak[u]!.hivtad) && tesz({ t: 'hivas', hova: mod === 'var' ? q.kiraly.hol : HAGO })) continue;
        if (mod !== 'var' && !HAGO_KAPUK.includes(q.kiraly.hol) && q.utcel == null && s.turn < 5) tesz({ t: 'utba', hova: HAGO });
        if (mod === 'tanacs') { const m = kikMehetnek(s); if (m) for (const u of m.kik) if (tesz({ t: 'hazakuld', ur: u })) haza++; if (k(s).jelenetek.length) continue; }
      }
      if (!tesz({ t: 'korVege' })) throw new Error('nem léphet');
    }
    const v = k(s).vege!; ki[v.kimenet] = (ki[v.kimenet] ?? 0) + 1; const buk = ['elfogva', 'szetesett', 'hodolt'].includes(v.kimenet); if (!buk) tul++; else { elfog++; bukKor.push(haboruVege === 99 ? s.turn : haboruVege);  }
    if (['megallitva', 'karpatTart', 'tiszaTart', 'dunaTart', 'megmaradt'].includes(v.kimenet)) gyoz++; if ((haboruVege === 99 ? 99 : haboruVege) - Math.min(betort, elsoCsata) <= 2) bukas2++; if (penztelen) ures++; betores += betort < 99 ? betort : 0; if (elsoCsata < 99) { csata++; elso += elsoCsata; } if (vesztett) elveszt++;
  }
  console.log(`${NEH} ${KEZD} ${mod.padEnd(6)} győz ${Math.round(gyoz / N * 100)}% · túlél ${Math.round(tul / N * 100)}% · betörés köre ${(betores / N).toFixed(1)} · elfogás/vereség köre ${(bukKor.reduce((a, b) => a + b, 0) / Math.max(1, bukKor.length)).toFixed(1)} · bukás a betörés után két körön belül ${Math.round(bukas2 / N * 100)}% · elfogy a pénz ${Math.round(ures / N * 100)}% · elveszti az első csatát ${Math.round(elveszt / Math.max(1, csata) * 100)}% (kör: ${(elso / Math.max(1, csata)).toFixed(1)}) · hazaküldött ${(haza / N).toFixed(1)} | ${Object.entries(ki).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${Math.round(b / N * 100)}%`).join(', ')}`);
}
