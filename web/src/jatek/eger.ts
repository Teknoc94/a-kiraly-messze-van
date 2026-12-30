// SPDX-License-Identifier: AGPL-3.0-only
/** Kattintás vagy húzás? Az elengedés helyét a lenyomáséhoz méri, így akkor sem téved, ha a mozgásról nem jött jelzés. */
export const HUZAS = 6;
export function huzas(): { le: (id: number, x: number, y: number) => void; megy: (id: number, x: number, y: number) => boolean; fel: (id: number, x: number, y: number) => boolean; elvet: (id: number) => void; readonly huz: boolean; readonly db: number } {
  const hol = new Map<number, [number, number]>(); let huz = false;
  const tavol = (id: number, x: number, y: number): boolean => { const r = hol.get(id); return !!r && Math.hypot(x - r[0], y - r[1]) > HUZAS; };
  return {
    le(id, x, y) { if (hol.size === 0) huz = false; else huz = true; hol.set(id, [x, y]); },
    megy(id, x, y) { if (tavol(id, x, y)) huz = true; return huz; },
    /** Igaz, ha ez kattintás volt. */
    fel(id, x, y) { if (tavol(id, x, y)) huz = true; const volt = hol.delete(id); return volt && !huz && hol.size === 0; },
    elvet(id) { hol.delete(id); }, get huz() { return huz; }, get db() { return hol.size; },
  };
}
