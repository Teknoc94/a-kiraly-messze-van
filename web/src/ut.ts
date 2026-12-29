/** A média helye. */
import KICSI from './konnyu.json';
/** Telefon és tablet: a rendszer néhány száz MB fölött bezárja az oldalt, ezért ott kisebb képeket és kevesebb képpontot használunk. Gépen semmi nem változik. Próbához: ?konnyu */
export const KONNYU = typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100 || new URLSearchParams(location.search).has('konnyu'));
const kicsik = new Set(KONNYU ? KICSI : []);
export const UT = (f: string): string => `${import.meta.env.BASE_URL}m/${kicsik.has(f) ? 'k/' : ''}${f}`;
