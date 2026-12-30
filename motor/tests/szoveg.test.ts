import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUTAS, JELENETEK, KULCSOK, ir, nyelvre, sz, van } from '../../web/src/jatek/szoveg';
import { ORSZAGFORRAS } from '../../web/src/jatek/orszagforras';
import { ORSZAGOK } from '../k1241/kulhon';
import { EMBEREK, OSZLOPOK, T, TARTOMANYOK, URAK, KIRALY, KOTONY } from '../k1241/adat';
import { VALASZOK, kinalt } from '../k1241/jelenetek';
import { ujJatek } from '../k1241/kezdet';
import SZINT from '../../web/src/jatek/szintek.json';
import { CIMEK, LISTA, kovSzam } from '../../web/src/jatek/zene';
import { tablaAdat } from '../../web/src/jatek/nezet';
const F = (f: string): string => readFileSync(new URL(`../k1241/${f}.ts`, import.meta.url), 'utf8');
const mind = ['kezdet', 'harc', 'horda', 'jelenetek', 'kor', 'lepes', 'jozan', 'szabaly', 'terv', 'hullam', 'kulhon', 'level'].map(F).join('\n');
describe('szövegek', () => {
  it('minden tiltásnak van oka szövegben', () => { for (const m of mind.matchAll(/'k\.([a-zA-Z]+)'/g)) if (!KULCSOK[`k_${m[1]}`] && !['szubeetej', 'csali', 'bekerites', 'bekeritesNem', 'tabor', 'orseg', 'roham', 'hago'].includes(m[1]!)) expect(KULCSOK[`x_${m[1]}`], m[1]).toBeDefined(); });
  it('minden tanácsnak és minden döntésnek van szövege', () => { const ids = [...F('jozan').matchAll(/id: '([a-zA-Z]+)'|szo\(\d, '([a-zA-Z]+)'|\bs[12]?\('([a-zA-Z]+)'/g)].map((m) => m[1] ?? m[2] ?? m[3]!); for (const i of ids) expect(KULCSOK[`w_${i}`] ?? KULCSOK[`e_${i}`], i).toBeDefined(); for (const i of Object.keys(KULCSOK).filter((x) => x.startsWith('w_'))) expect(KULCSOK[`r_${i.slice(2)}`], i).toBeDefined(); });
  it('minden hírnek van szövege', () => { const f = [...mind.matchAll(/\bf: '([a-zA-Z]+)', (?!hol)/g)].map((m) => m[1]!); expect(f.length).toBeGreaterThan(20); for (const x of f) expect(KULCSOK[`f_${x}`] ?? KULCSOK[`s_${x}`], x).toBeDefined(); });
  it('minden személynek van neve és tiszte', () => { for (const e of EMBEREK) if (e.id !== 'tatar') { expect(KULCSOK[`n_${e.id}`], e.id).toBeDefined(); expect(KULCSOK[`t_${e.id}`], e.id).toBeDefined(); } for (const o of OSZLOPOK) expect(KULCSOK[`n_${o.id}`], o.id).toBeDefined(); });
  it('a két nyelv ugyanazokat a helyeket tölti ki, és egyik sem üres', () => { const h = (s: string): string => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join(); for (const [k, [a, b]] of [...Object.entries(KULCSOK), ['futas', FUTAS] as const]) { expect(h(a), k).toBe(h(b)); if (k !== 'o_pihen') expect(a && b, k).toBeTruthy(); } });
  it('minden döntésnek, amit az urak számon tartanak, saját felirata van', () => { const f = readFileSync('motor/k1241/jelenetek.ts', 'utf8'), l = new Set<string>(); for (const m of f.matchAll(/\bmind\(s, '(\w+)'/g)) l.add(m[1]!); for (const m of f.matchAll(/\btett\(s, [^;]*?, '(\w+)', [^;]*?(?:, '(\w+)')?\)[;,} ]/g)) l.add(m[2] ?? m[1]!); expect(l.size).toBeGreaterThan(60); expect([...l].filter((x) => !van(`d_${x}`))).toEqual([]); });
  it('a jelenetek legfeljebb 45 szavasak, minden válasznak van szövege, és két, három vagy négy közül lehet választani', () => {
    const db = new Map<number, number>(); expect(Object.keys(JELENETEK).sort()).toEqual(Object.keys(VALASZOK).sort());
    for (const [k, j] of Object.entries(JELENETEK)) { for (const s of j.szoveg) expect(s.split(/\s+/).length, k).toBeLessThanOrEqual(45); const id = k as keyof typeof VALASZOK, n = kinalt(id).length; expect(j.valaszok.length, k).toBe(VALASZOK[id].length); expect(j.valaszok.length, k).toBeGreaterThanOrEqual(3); for (const v of j.valaszok) for (const x of [...v[0], ...v[1]]) expect(x.trim().length, k).toBeGreaterThanOrEqual(2); expect(kinalt(id).every((i) => i < j.valaszok.length), k).toBe(true); expect(n, k).toBeGreaterThanOrEqual(2); expect(n, k).toBeLessThanOrEqual(4); db.set(n, (db.get(n) ?? 0) + 1); }
    for (const n of [2, 3, 4]) expect(db.get(n) ?? 0, `${n} válaszos jelenet`).toBeGreaterThanOrEqual(4);
  });
  it('mind a négy forma előfordul, nagy képes lap legfeljebb tíz van, és minden nagy lapnak saját képe van', () => {
    const f = Object.entries(JELENETEK).map(([k, j]) => [k, j.forma.f] as const), kepek = JSON.parse(readFileSync('adatok/kepek_1241.json', 'utf8')) as unknown; for (const x of ['level', 'tanacs', 'hir', 'nagy']) expect(f.filter(([, y]) => y === x).length, x).toBeGreaterThanOrEqual(x === 'nagy' ? 10 : 5); expect(f.filter(([, y]) => y === 'nagy').length).toBe(10);
    const nev = JSON.stringify(kepek); for (const [k, y] of f) if (y === 'nagy') expect(nev, k).toContain(`jel_${k}`); for (const j of Object.values(JELENETEK)) if (j.forma.f === 'hir' && j.forma.hol !== 'p' && j.forma.hol !== 'kiraly') expect(T[j.forma.hol], j.forma.hol).toBeDefined();
  });
  it('nincs tiltott fordulat, sem a régi játék maradéka', () => { /* a bevezető jóváhagyott, felvett mondata az egyetlen hely, ahol II. András neve szerepelhet */ const [in3] = KULCSOK.in3!; expect(in3).toBe('Az előző király, András, két kézzel osztotta szét a királyi földeket.'); const s = JSON.stringify([{ ...KULCSOK, in3: [in3.replace('András', ''), KULCSOK.in3![1]] }, JELENETEK]); expect(s).not.toMatch(/a sors |árnyékában|sötét idők|nem csupán|tapestry|echoes|testament to|1217|András|kereszt|(?<!Kr)Akkó|Tábor-hegy|Magyarország/i); });
});
it('minden név szerint kért szöveg létezik', () => {
  const hol = new URL('../../web/src/jatek/', import.meta.url), l = readdirSync(hol).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => [...readFileSync(new URL(f, hol), 'utf8').matchAll(/\bszk\('(\w+)'/g)].map((m) => `${f}: ${m[1]}`)); expect(l.length).toBeGreaterThan(0); expect(l.filter((x) => !KULCSOK[x.split(': ')[1]!])).toEqual([]);
  const kezd = readdirSync(hol).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => [...readFileSync(new URL(f, hol), 'utf8').matchAll(/\bszk\(`(\w+)\$\{/g)].map((m) => m[1]!)); expect(kezd.length).toBeGreaterThan(10); expect(kezd.filter((x) => !Object.keys(KULCSOK).some((y) => y.startsWith(x)))).toEqual([]);
});
it('a szászok és a dunántúli ispánok többes számot kapnak, a többi úr egyest', () => {
  expect(sz('mo_haza', { ki: 'Szászok' })).toBe('A szászok a következő körben hazaindulnak: marasztald őket, vagy indulj velük most.'); expect(sz('mo_haza', { ki: 'Pósa, Sólyom fia' })).toBe('Pósa, Sólyom fia a következő körben hazaindul: marasztald, vagy indulj vele most.');
  expect(sz('f_elindult', { ki: 'Dunántúli ispánok', n: 3, p: 'Pest' })).toBe('A dunántúli ispánok elindultak 3 csapattal: Pest.'); expect(sz('f_megjott', { ki: 'Szászok', n: 1, p: 'Pest' })).toBe('Pest: a szászok megérkeztek 1 csapattal.');
  const l: [string, string][] = []; const be = (v: unknown): void => { if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string') l.push(v as [string, string]); else if (v && typeof v === 'object') Object.values(v).forEach(be); }; be(KULCSOK); be(JELENETEK); expect(l.length).toBeGreaterThan(1500);
  try { for (const n of ['hu', 'en'] as const) { nyelvre(n); for (const p of l) for (const u of [...URAK, KOTONY]) { const id = EMBEREK[u]!.id; expect(ir(p, { ki: KULCSOK[`n_${id}`]![n === 'hu' ? 0 : 1] }), p[0]).not.toMatch(/[<>|]/); } } nyelvre('en'); expect(sz('mo_haza', { ki: 'The Saxons' })).toMatch(/^The Saxons will leave .* them /); } finally { nyelvre('hu'); }
});
it('a térkép színe mindig a birtokosé', () => {
  const s = ujJatek('szin'); for (const u of [KIRALY, KOTONY, ...URAK]) { const p = TARTOMANYOK.findIndex((t) => t.bel); s.provinces[p]!.owner = u; expect(tablaAdat(s, p, []).mezok[p]!.szin).toBe(EMBEREK[u]!.szin); }
});
it('mind a tizenkilenc zeneszám szól valahol, és mindnek van mért hangereje', () => { const l = [...new Set(Object.values(LISTA).flat())]; expect(l.length).toBe(19); for (const h of Object.values(LISTA)) expect(new Set(h).size, 'egy hangulaton belül nincs kétszer ugyanaz').toBe(h.length); expect([...l].sort()).toEqual(Object.keys(SZINT).sort()); expect(CIMEK).toContain('Drums of the Deep'); });
it('a zene nem ismétel: előbb a hangulat minden száma sorra kerül, és ugyanaz sosem jön kétszer egymás után', () => {
  for (const [h, l] of Object.entries(LISTA) as [keyof typeof LISTA, readonly string[]][]) { const szolt = new Map<string, number>(), sor: string[] = []; for (let i = 0; i < 60; i++) { const f = kovSzam(h, szolt, (i * 37 % 100) / 100); szolt.set(f, i); sor.push(f); } expect(new Set(sor.slice(0, l.length)).size, h).toBe(l.length); for (let i = 1; i < sor.length; i++) expect(sor[i], h).not.toBe(sor[i - 1]); }
});
describe('országforrások', () => {
  it('minden tárgyalópartnernek van bejegyzése, legalább két külön helyről', () => { for (const o of ORSZAGOK) expect(ORSZAGFORRAS.some((x) => x.id === o.id), o.id).toBe(true); for (const x of ORSZAGFORRAS) { expect(new Set(x.l.map(([, u]) => new URL(u).hostname)).size, x.id).toBeGreaterThanOrEqual(2); expect(x.l.every(([, u]) => u.startsWith('https://'))).toBe(true); expect(x.mit.every((y) => y.length > 10)).toBe(true); } });
});
