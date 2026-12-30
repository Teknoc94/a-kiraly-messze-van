// SPDX-License-Identifier: AGPL-3.0-only
/** Egységes jelkészlet: pénz, ember, sereg, nép, vár, idő. Az előjelet mindig számjegy vagy + és − is kimondja, a szín csak ráadás. */
export type IkonId = 'erme' | 'arc' | 'sisak' | 'nep' | 'var' | 'ido' | 'jel';
const RAJZ: Record<IkonId, string> = {
  erme: 'M8 1.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM8 4.500v7M4.500 8h7', arc: 'M8 1.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM5.600 6.200v.9M10.400 6.200v.9M5 10h6', sisak: 'M2.500 13.500V8a5.500 5.500 0 0 1 11 0v5.500zM2.500 8.500h11M8 8.500v5M8 2.500V1',
  nep: 'M1.500 8 8 2l6.500 6M3.500 7v7h9V7M6.500 14v-4h3v4', var: 'M2.500 14.500v-12h2.500v2h2v-2h2v2h2v-2h2.500v12zM6.500 14.500v-4h3v4', ido: 'M3.500 1.500h9M3.500 14.500h9M4.500 1.500c0 4 3.500 4 3.500 6.500s-3.500 2.500-3.500 6.500M11.500 1.500c0 4-3.500 4-3.500 6.500s3.500 2.500 3.500 6.500', jel: 'M8 1.500v8M8 13v1.500',
};
export const Ikon = ({ id, kedv }: { id: IkonId; /** Arcnál: derűs (1), közömbös (0), haragos (−1). */ kedv?: number }) => <svg className="ikon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={id === 'arc' && kedv ? RAJZ.arc.replace('M5 10h6', kedv > 0 ? 'M5 9.500q3 3 6 0' : 'M5 11q3-3 6 0') : RAJZ[id]} /></svg>;
const SZOK: [IkonId, RegExp][] = [['erme', /márka|marks?\b|bevétel|income|pénz|money|vám|toll/i], ['sisak', /csapat|compan|sereg|army|had\b|hada\b|hadai|his men|lovas|őrség|garrison|véde|defen|támad|attack/i], ['var', /vár\b|vára|várba|kővár|castle|falak|walls|hágó|\bpass/i], ['nep', /nép|people|benépes|falv|village|élelem|food|éhez|elrejt/i], ['ido', /\bkör\b|körre|turns?\b(?! against)|később|later/i]];
/** Egy következmény: milyen jel illik hozzá. Amit nem ismer fel, az valakinek a kedve. */
export const ikonja = (t: string): IkonId => SZOK.find(([, r]) => r.test(t))?.[0] ?? 'arc';
/** „▲ 15 márka  ▼ az urak haragszanak” → jelek előjellel. A szövegben a ▲ és ▼ csak jelölés, a képernyőn sosem látszik. */
export function Kovetkezmeny({ t }: { t: string }) {
  return <span className="hatas">{t.split(/(?=[▲▼])/).map((x) => x.trim()).filter(Boolean).map((x, i) => {
    const f = x[0] === '▲' ? 1 : x[0] === '▼' ? -1 : 0, szo = (f ? x.slice(1).trim() : x).split(' '), sz = szo.join(' '), elo = f && /^\d+(?!\d*%)/.test(szo[0]!) ? (f > 0 ? '+' : '−') : '';
    // a jel az első szóval együtt törik; a rossz következmény jele tele van, hogy szín nélkül is látszódjon
    return <span key={i} className={f > 0 ? 'jo' : f < 0 ? 'rossz' : ''}><span className="egyutt">{f !== 0 && !elo && <span className="elojel">{f > 0 ? '+' : '−'}</span>}{elo}{szo[0]}</span> {szo.slice(1).join(' ')}</span>;
  })}</span>;
}
