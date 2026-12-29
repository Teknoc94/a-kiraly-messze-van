import * as THREE from 'three';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';
const L = new ColladaLoader(), T = new THREE.TextureLoader(), gy = new Map();
export const ADAT = await (await fetch('szereplok.json')).json();
const ut = (p, cs) => { const h = ADAT.hol[`${cs}:${p}`] ?? 'pub'; return `modell/${h}/${p}`; };
export function dae(p, cs) { const u = ut(p, cs); if (!gy.has(u)) gy.set(u, (async () => { const t = await (await fetch(u)).text(), c = L.parse(t, u.replace(/[^/]+$/, '')); c.scene.scale.set(1, 1, 1); c.scene.updateMatrixWorld(true); const up = /<up_axis>\s*Y_UP/.test(t) ? new THREE.Matrix4() : new THREE.Matrix4().makeRotationX(-Math.PI / 2); return { sc: c.scene, anim: c.scene.animations?.length ? c.scene.animations : c.animations ?? [], up }; })()); return gy.get(u); }
const nev = (n) => (n || '').replace(/^(prop[-_ ]?)/i, '').toLowerCase();
/** Egy mozgás: minden képkockára a csontok világmátrixa név szerint. */
export async function mozgas(p, fps = 15) {
  const d = await dae('art/animation/' + p, 'pub'), clip = d.anim[0]; if (!clip) throw new Error('nincs mozgás: ' + p); const mx = new THREE.AnimationMixer(d.sc); mx.clipAction(clip).play(); const n = Math.max(2, Math.round(clip.duration * fps)), k = [];
  for (let i = 0; i < n; i++) { mx.setTime(i / n * clip.duration); d.sc.updateMatrixWorld(true); const m = new Map(); d.sc.traverse((o) => { if (o.name) m.set(o.name.toLowerCase(), o.matrixWorld.clone()); }); k.push(m); } mx.stopAllAction(); return { hossz: clip.duration, k };
}
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _1 = new THREE.Vector3(1, 1, 1);
/** Az illesztési pontból csak a hely és az irány kell, a méretarány nem. */
const tiszta = (m) => { m.decompose(_p, _q, _s); return new THREE.Matrix4().compose(_p, _q, _1); };
/** Szereplő összerakása lapos csontlistára. Visszaad: részek (geometria, textúra) és `poz(lóK, lovasK)` → csontmátrixok. */
export async function rak(sz, cs, kihagy = () => false, kulon = false) {
  let reteg = 0, ules = null; const reszek = [], cs_ = [], csr = []; // cs_: (ctx) => Matrix4
  const csont = (f) => { csr.push(reteg); return cs_.push(f) - 1; };
  const hiany = [], E = new THREE.Matrix4();
  async function be(x, vilag, szint, szulo) {
    if (x.hiba || kihagy(x)) return; let testAdat = szulo;
    if (x.halo) {
      const d = await dae('art/meshes/' + x.halo, cs); const upInv = d.up.clone().invert(); let bor = null, meret = 1; d.sc.traverse((o) => { if (o.isSkinnedMesh) bor ??= o; });
      const sajatNevek = new Set(); if (bor) for (const b of bor.skeleton.bones) sajatNevek.add(b.name.toLowerCase());
      d.sc.updateMatrixWorld(true); const test = szint < 2 && bor; const ki = test ? { ki: szint === 0 ? 'lo' : 'ember', vilag, d, upInv } : (szulo ?? { ki: '_', vilag }); if (test) testAdat = ki;
      d.sc.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), db = g.attributes.position.count, si = new Uint16Array(db * 4), sw = new Float32Array(db * 4);
        if (o.isSkinnedMesh) { const B = o.skeleton.bones.map((b, i) => { const inv = o.skeleton.boneInverses[i].clone().multiply(o.bindMatrix), n = b.name.toLowerCase(), sajat = b.matrixWorld.clone(); return csont((c) => ki.vilag(c).clone().multiply(c[ki.ki]?.get(n) ?? sajat).multiply(inv)); }); const a = g.attributes.skinIndex, w = g.attributes.skinWeight; for (let i = 0; i < db; i++) for (let j = 0; j < 4; j++) { si[i * 4 + j] = B[a.getComponent(i, j)] ?? B[0]; sw[i * 4 + j] = w.getComponent(i, j); } }
        else { const m = o.matrixWorld.clone(), b = csont((c) => vilag(c).clone().multiply(m)); for (let i = 0; i < db; i++) { si[i * 4] = b; sw[i * 4] = 1; } }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); if (!g.attributes.normal) g.computeVertexNormals(); reszek.push({ g, tex: x.tex.baseTex ? ut('art/textures/skins/' + x.tex.baseTex, cs) : null, anyag: x.anyag, nev: x.p }); });
      if (!test || true) x._d = d;
      for (const [pont, l] of Object.entries(x.targy)) for (const y of l) {
        if (pont === 'root' || (pont === 'hair' && szint === 0)) { /* a sörény és a farok a ló csontjaival mozog */ await be(y, vilag, szint + (test ? 2 : 1), testAdat); continue; }
        let node = null; d.sc.traverse((o) => { if (nev(o.name) === pont.toLowerCase() && /prop/i.test(o.name)) node = o; }); if (!node) { hiany.push(`${x.halo} @${pont}`); continue; }
        let sz_ = node.parent; const van = (o) => o && (o.isBone || sajatNevek.has((o.name || '').toLowerCase())); while (sz_ && !van(sz_)) sz_ = sz_.parent;
        let f; if (test && sz_) { const loc = sz_.matrixWorld.clone().invert().multiply(node.matrixWorld).multiply(upInv), n = sz_.name.toLowerCase(), sajat = sz_.matrixWorld.clone(); f = (c) => ki.vilag(c).clone().multiply(c[ki.ki].get(n) ?? sajat).multiply(loc); } else { const loc = node.matrixWorld.clone().multiply(upInv); f = (c) => vilag(c).clone().multiply(loc); }
        const f0 = f; f = (c) => tiszta(f0(c)); if (y.tol) { const t = new THREE.Matrix4().makeTranslation(...y.tol); await be(y, (c) => f(c).clone().multiply(t), 2, null); continue; } if (kulon && pont === 'rider') { ules = f; reteg = 1; await be(y, () => E, 1, null); reteg = 0; continue; } await be(y, f, pont.startsWith('rider') ? 1 : 2, null);
      }
    } else for (const l of Object.values(x.targy)) for (const y of l) await be(y, vilag, szint + 1, testAdat);
  }
  await be(sz, () => E, 0, null); return { reszek, hiany, csontok: cs_.length, cs_, csr, ules, poz: (lo, ember) => cs_.map((f) => f({ lo, ember })) };
}
export function szinez(img, szin, atlatszo) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); if (atlatszo) return c; const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; for (let j = 0; j < 3; j++) p[i + j] = p[i + j] * a + p[i + j] * szin[j] / 255 * (1 - a) * 1.15; p[i + 3] = 255; } g.putImageData(d, 0, 0); return c; }
export const kepet = (u) => new Promise((j) => { if (!u) return j(null); T.load(u.endsWith('.dds') ? u + '.png' : u, (t) => j(t.image), undefined, () => { console.warn('nincs kép', u); j(null); }); });
export async function alak(id, szin, kihagy) {
  const a = await rak(ADAT.szereplok[id], ADAT.szereplok[id].csomag, kihagy), cs = new THREE.Group(), bones = Array.from({ length: a.csontok }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const r of a.reszek) { const haj = /hair|basic_trans/.test(r.anyag + r.nev), im = await kepet(r.tex), t = im ? new THREE.CanvasTexture(szinez(im, szin, !/player/.test(r.anyag))) : null; if (t) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; } const m = new THREE.SkinnedMesh(r.g, new THREE.MeshStandardMaterial({ map: t, color: t ? '#fff' : '#f0f', roughness: .85, alphaTest: /trans/.test(r.anyag) && !/player|no_trans/.test(r.anyag) ? .4 : 0, side: THREE.DoubleSide })); m.bindMode = THREE.DetachedBindMode; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = r.nev; cs.add(m); }
  return { cs, a, all(lo, ember) { a.poz(lo, ember).forEach((m, i) => { bones[i].matrixWorld.copy(m); }); sk.update(); } };
}

/** A kész lövésmozgás hátrafordítva: a gerinc három csontja együtt fordul balra-hátra, a láb és a csípő marad. */
export async function hatrafele(p, fps, fok = 158) {
  const m = await mozgas(p, fps), d = await dae('art/animation/' + p, 'pub'), G = ['spine', 'spine1', 'chest'], os = new Map(); d.sc.traverse((o) => { const l = []; for (let q = o; q; q = q.parent) { const n = (q.name || '').toLowerCase(); if (G.includes(n)) l.unshift(n); } if (l.length) os.set((o.name || '').toLowerCase(), l); });
  const si = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, N = m.k.length;
  return { hossz: m.hossz, k: m.k.map((k, i) => { const t = i / N, w = si(0, .24, t) * (1 - si(.74, .98, t)), a = w * fok / 3 * Math.PI / 180, R = {}; let T = new THREE.Matrix4(); for (const g of G) { const c = new THREE.Vector3().setFromMatrixPosition(k.get(g)).applyMatrix4(T); T = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).multiply(T); R[g] = T; } return new Map([...k].map(([n, x]) => { const l = os.get(n); return [n, l ? R[l[l.length - 1]].clone().multiply(x) : x]; })); }) };
}
