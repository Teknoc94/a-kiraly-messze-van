// SPDX-License-Identifier: AGPL-3.0-only
/** Fák, nád és falusi házak a térképen. Kész modellek (0 A.D., Millennium A.D., CC BY-SA 3.0) képei a játék kameraállásából, a saját felületi irányukkal: a nap, az évszak és a hó valóban rajtuk van. Készítés: scripts/modellek/novenyek.mjs. */
import * as THREE from 'three';
import meret from '../../../adatok/fak_1241.json';

const M = meret as [number, number][], OSZLOP = 16, SOR = 5, DOLES = 58 * Math.PI / 180;
/** `sor`: melyik képsor; `oszlop`: melyik kép; `mag`: valódi magasság a térképen; `kuszob`: ennél nagyobb lombhullásnál kopasz. */
export interface Szal { x: number; y: number; z: number; mag: number; sor: number; oszlop: number; kuszob?: number }
export interface Kozos { zaj: string; hang: string; be: Record<string, { value: unknown }>; ido: { uTel: { value: number }; uNap: { value: THREE.Vector3 }; uKop: { value: number }; uLomb: { value: number }; tP: { value: THREE.Texture | null }; tI: { value: THREE.Texture | null }; uTb: { value: THREE.Vector4 }; uL: { value: number } }; szin: THREE.Texture; irany: THREE.Texture }
export function kepes(l: Szal[], mi: 'fa' | 'lomb' | 'haz', k: Kozos): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), n = l.length, a = new Float32Array(n * 4), s = new Float32Array(n * 2), m = new THREE.Matrix4(); { const q = g.getAttribute('normal'); for (let i = 0; i < 4; i++) q.setXYZ(i, 0, 1, 0); }
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
  mat.customProgramCacheKey = () => mi; // három külön program: a kulcs nélkül a three.js az elsőt adná mindnek
  mat.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, k.be, k.ido, { tF: { value: k.szin }, tFn: { value: k.irany } });
    h.vertexShader = `attribute vec4 aK;attribute vec2 aS;uniform float uKop;uniform vec3 uNap;uniform sampler2D tP,tI;uniform vec4 uTb;uniform float uL;varying vec3 vW;varying vec2 vK;varying float vJ;\n${h.vertexShader.replace('#include <begin_vertex>', `
      float kop=step(aS.y,uKop),sor=aS.x+kop;vec2 mz=mix(aK.zw,vec2(1.0,.03),kop);float ol=aK.y*mz.x,fel=(position.y-mz.y)*ol;vec3 transformed=vec3(position.x*ol,fel*${Math.cos(DOLES).toFixed(5)},-fel*${Math.sin(DOLES).toFixed(5)});vK=vec2((aK.x+uv.x)/${OSZLOP}.,1.-(sor+1.-uv.y)/${SOR}.);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vW=(instanceMatrix*vec4(0.,aK.y*.5,0.,1.)).xyz;{vec2 ku=vec2((vW.x+uL)/uTb.y,(uTb.z-vW.z)/uTb.w);float ki=floor(textureLod(tI,ku,0.).r*255.+.5);vJ=textureLod(tP,vec2((ki+.5)/64.,.75),0.).r*255.;}{vec4 e=projectionMatrix*(mvPosition+vec4(0.,0.,aK.y*.9,0.));gl_Position.z=e.z/e.w*gl_Position.w;}`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition=vec4((instanceMatrix*vec4(0.,aK.y*.8,0.,1.)).xyz+normalize(uNap)*aK.y*1.1,1.);\n#endif')}`;
    h.fragmentShader = `uniform sampler2D tF,tFn;uniform float uTel,uLomb;varying vec3 vW;varying vec2 vK;varying float vJ;\n${k.zaj}\n${k.hang}\n${h.fragmentShader.replace('#include <map_fragment>', `
      vec4 q=texture2D(tF,vK);vec2 dk=fwidth(vK)*vec2(${OSZLOP * 128}.,${SOR * 128}.);float fed=clamp(q.a*(1.+max(0.,log2(max(dk.x,dk.y)))*.35),0.,1.);if(fed<.12)discard;
      vec3 c=q.rgb/pow(max(q.a,.12),2.2),fn=normalize(texture2D(tFn,vK).rgb/max(q.a,.12)*2.-1.+1e-4);float l0=dot(c,vec3(.3,.59,.11));
      ${mi === 'lomb' ? 'c=mix(c*vec3(.72,.70,.66),vColor.rgb*(.25+l0*3.4),uLomb);' : mi === 'fa' ? 'c=mix(c*1.35,vColor.rgb*(.3+l0*7.),.45);' : 'c=mix(c,c*vec3(1.25,1.05,.80),.5)*vColor.rgb*2.7;'}
      c=mix(c,vec3(.86,.90,.95)*(.8+l0),uTel*smoothstep(${mi === 'haz' ? '.35,.75' : '.35,1.05'},fn.y)*${mi === 'haz' ? '.86' : mi === 'lomb' ? '.30' : '.66'});${mi === 'haz' ? '' : 'c=mix(c,vec3(.40,.45,.52),uTel*.34);'}if(vJ>2.5){float lj=dot(c,vec3(.3,.6,.1));vec3 cs=vJ<3.5?vec3(.24,.52,.20):vJ<4.5?vec3(.66,.13,.08):vJ<5.5?vec3(.24,.23,.22):vec3(.34,.46,.27);c=mix(c,cs*(.35+lj*2.2),.72);}diffuseColor=vec4(c,smoothstep(.28,.62,fed));`)
      .replace('#include <color_fragment>', '').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fn,0.)).xyz);')
      .replace('#include <opaque_fragment>', 'outgoingLight=hang(outgoingLight,vW);\n#include <opaque_fragment>')}`;
  };
  const x = new THREE.InstancedMesh(g, mat, n), feher = new THREE.Color('#ffffff');
  l.forEach((e, i) => { const [r, t] = M[e.sor * OSZLOP + e.oszlop]!; a.set([e.oszlop, e.mag, r, t], i * 4); s.set([e.sor, e.kuszob ?? 9], i * 2); x.setMatrixAt(i, m.makeTranslation(e.x, e.y, e.z)); x.setColorAt(i, feher); });
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 2)); x.receiveShadow = true; x.frustumCulled = false; return x;
}
/** Láthatatlan test, ami csak árnyékot vet: a kép maga lapos volna a nap felől. */
export function arnyek(l: Szal[], mi: 'fa' | 'lomb' | 'haz'): THREE.InstancedMesh {
  const g = mi === 'fa' ? new THREE.ConeGeometry(.27, .95, 5, 1, true).translate(0, .5, 0) : mi === 'lomb' ? new THREE.IcosahedronGeometry(.36, 0).translate(0, .62, 0) : new THREE.CylinderGeometry(.35, .85, 1, 4).translate(0, .5, 0);
  const x = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }), l.length), m = new THREE.Matrix4(); l.forEach((e, i) => x.setMatrixAt(i, m.makeScale(e.mag, e.mag, e.mag).setPosition(e.x, e.y, e.z))); x.castShadow = true; x.frustumCulled = false; return x;
}
