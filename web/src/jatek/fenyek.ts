// SPDX-License-Identifier: AGPL-3.0-only
/** A táj szándékosan halkabb, mint a rajta álló hadak: a telítettség és a kontraszt kicsi, a domborzat marad. Milyen fény ül a tájon? Négy évszak és a történet három felvonása. Csak hangulat: szabály nem függ tőle. */
export type Evszak = 'tavasz' | 'nyar' | 'osz' | 'tel';
export interface Feny { nap: string; ero: number; eg: string; fold: string; egero: number; /** A nap iránya: kelet, magasság, észak. */ hol: [number, number, number]; ton: [number, number, number]; telit: number; kontraszt: number; kod: number; kodszin: string; arany: number; zold: number; lomb: [string, string, string]; bokor: number; felho: number }
const EVSZAK: Record<Evszak, Feny> = {
  nyar: { nap: '#ffdc9c', ero: 3.5, eg: '#c4d6ea', fold: '#7a6844', egero: 1.35, hol: [-6, 6.6, -4.6], ton: [1.05, 1, .9], telit: .74, kontraszt: .82, kod: 0, kodszin: '#e8d6ac', arany: 1, zold: .35, lomb: ['#3f5a26', '#56702f', '#6d7a34'], bokor: 1, felho: .75 },
  osz: { nap: '#ffd29c', ero: 3.3, eg: '#c0ccd8', fold: '#6e5a44', egero: 1.4, hol: [-7.4, 4.6, -3], ton: [1.03, .995, .94], telit: .62, kontraszt: .84, kod: .4, kodszin: '#cfc8ba', arany: .35, zold: 0, lomb: ['#7f5a2c', '#8c7538', '#5f4a2c'], bokor: .92, felho: 1 },
  tel: { nap: '#fff0dc', ero: 3.5, eg: '#bccfe8', fold: '#7d8794', egero: 1.5, hol: [-7.6, 3.6, -2], ton: [.975, 1.0, 1.025], telit: .74, kontraszt: .9, kod: .2, kodszin: '#b9c8de', arany: 0, zold: 0, lomb: ['#54483c', '#645748', '#473d34'], bokor: .55, felho: 1 },
  tavasz: { nap: '#fff2dc', ero: 2.8, eg: '#d3dfe8', fold: '#6d6a55', egero: 1.6, hol: [-6.6, 5.6, -4], ton: [1, 1.01, .985], telit: .74, kontraszt: .84, kod: .14, kodszin: '#dcdfd8', arany: 0, zold: .8, lomb: ['#7c9446', '#93a556', '#657d3c'], bokor: .72, felho: .85 },
};
/** I. meleg és békés; II. hideg, füstös, éles; III. sápadt, lassan zöldül (`halad`: 0 a romok, 1 az 1247-es ország). */
export function feny(evszak: Evszak, felvonas: 1 | 2 | 3, halad = 0): Feny {
  const e = EVSZAK[evszak], t = [...e.ton] as [number, number, number]; if (felvonas === 1) return { ...e, ton: [t[0] * 1.03, t[1], t[2] * .96], ero: e.ero * 1.04 };
  if (felvonas === 2) return { ...e, ton: [t[0] * .93, t[1] * .97, t[2] * 1.05], telit: e.telit * .84, kontraszt: e.kontraszt * 1.1, ero: e.ero * .96, egero: e.egero * .86, kod: Math.max(.3, e.kod), kodszin: evszak === 'tel' ? '#98a6ba' : '#8f8a84', arany: e.arany * .3, felho: 1.25 };
  return { ...e, ton: [t[0] * 1.01, t[1] * (1 + .02 * halad), t[2] * (1.04 - .06 * halad)], telit: e.telit * (.58 + .5 * halad), kontraszt: e.kontraszt * (.9 + .1 * halad), kod: Math.max(.3 * (1 - halad), e.kod * .7), arany: e.arany * halad * .7, zold: Math.max(e.zold, .25 + .75 * halad), felho: .8 };
}
/** A three.quarks 1000 részecske fölött rajzolás közben bővít, és utána a rajzolás hibára fut. Ezért minden új köteg már az elején elég nagy. */
export function tagas(r: { batches: unknown[] }, n = 8192): void { for (const b of r.batches as { maxParticles: number; setupBuffers(): void }[]) if (b.maxParticles < n) { b.maxParticles = n; b.setupBuffers(); } }
