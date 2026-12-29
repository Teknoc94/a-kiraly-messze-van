// SPDX-License-Identifier: AGPL-3.0-only
/** Sajó-híd, kész modellekből: 200 tatár lovasíjász és 200 magyar lovas.
 *  Alakok, lovak, híd, szekér, fák, talaj: 0 A.D., Terra Magna, Millennium A.D., Delenda Est (CC BY-SA 3.0), a scripts/modellek/ építi össze őket.
 *  Sokszorozás és távoli egyszerűsítés: @three.ez/instanced-mesh. Por, füst, tűz, víz: three.quarks. Fény: postprocessing, n8ao, three-good-godrays.
 *  A szabályokhoz semmi köze: csak kép. */
import * as THREE from 'three';
import { InstancedMesh2 } from '@three.ez/instanced-mesh';
import { BloomEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { GodraysPass } from 'three-good-godrays';
import { BatchedRenderer, CircleEmitter, ColorOverLife, ColorRange, ConeEmitter, ConstantValue, Gradient, IntervalValue, ParticleSystem, PiecewiseBezier, Bezier, RenderMode, SizeOverLife, Vector3 as Q3, Vector4 as Q4 } from 'three.quarks';

type Klip = [number, number, number];
type Tar = { W: number; H: number; kl: Record<string, Klip> };
type LovasAdat = { v: number; haromszog: number[]; lo: Tar; em: Tar; h: Record<string, [number, number]> };
type TargyAdat = { v: number; h: number; mn: number[]; mx: number[]; b: Record<string, [number, number]> };
type Lista = { lovasok: Record<string, LovasAdat>; targyak: Record<string, TargyAdat> };
import { UT } from '../ut';
const M = .44, KOR = 64, FOLYO = -38;
/** Egy valódi csata a játékból: hol, mikor, hányan, és ki nyert. Enélkül a Sajó-híd körbejáró próbája fut. */
export interface CsataLeiras { hid: boolean; evszak: 'tavasz' | 'nyar' | 'osz' | 'tel'; erdo: boolean; hegy: boolean; tatar: number; magyar: number; tVeszt: number; mVeszt: number; nyert: boolean; mag: number }
/** A csata hossza: felvonulás, összecsapás, megfutamodás. */
export const CSATAIDO = 17; const OSSZE = 4.2, TORES = 9.2;
/** Nyílt mező, folyó nélkül (egyszerre csak egy jelenet él). */
let mezo = false, dombos = 1;
/** Évszakonként: nap, égi fény, köd, ég alja, ég teteje, a föld színe, hó, a lomb színe. */
const IDOK = { tavasz: { nap: '#ffd2a0', ero: 4.2, eg: '#b9c7dc', kod: '#a99c8c', also: [.56, .44, .33], felso: [.27, .33, .43], fold: [1, 1, 1], ho: 0, lomb: '#d9e2a0', fafaj: 'nyir nyir2 kopasz kopasz2 kopasz nyar' }, nyar: { nap: '#ffe2b0', ero: 4.8, eg: '#c2d2e6', kod: '#b3ab98', also: [.66, .56, .42], felso: [.30, .42, .58], fold: [1.12, 1.02, .78], ho: 0, lomb: '#c8cf9a', fafaj: 'tolgy tolgy2 szil szil2 nyir tolgy' }, osz: { nap: '#ffc48c', ero: 3.6, eg: '#b4bcc6', kod: '#a59a8c', also: [.55, .46, .37], felso: [.33, .36, .41], fold: [1.08, .88, .66], ho: 0, lomb: '#d99a4e', fafaj: 'tolgy tolgy2 szil2 nyir2 kopasz szil' }, tel: { nap: '#ffd9b8', ero: 3.1, eg: '#c6d4ea', kod: '#b6bcc6', also: [.66, .62, .60], felso: [.42, .48, .58], fold: [.8, .82, .88], ho: 1, lomb: '#8d8078', fafaj: 'kopasz kopasz2 nyar kopasz' } } as const;
const mag = (n: number) => (): number => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sima = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const meder = (z: number): number => FOLYO + Math.sin(z * .021) * 7 + Math.sin(z * .055) * 1.8 - 0;
const talaj = (x: number, z: number): number => { if (mezo) return .4 + Math.sin(x * .03 + 1) * Math.cos(z * .026) * .8 * dombos + Math.sin(x * .12) * Math.sin(z * .14) * .1 + dombos * 9 * sima(60, 230, Math.max(0, -z - 6)) * (.55 + .45 * Math.sin(x * .021 + 2)); const d = Math.abs(x - meder(z)); return -2.6 + 3 * sima(10, 17, d) + (Math.sin(x * .03 + 1) * Math.cos(z * .026) * .8 + Math.sin(x * .12) * Math.sin(z * .14) * .12) * sima(17, 36, d); };
const HID_Y = .62;
const hidon = (x: number, z: number): boolean => !mezo && Math.abs(z) < 3.4 && Math.abs(x - FOLYO) < 19.5;
const szint = (x: number, z: number): number => hidon(x, z) ? Math.max(talaj(x, z), HID_Y) : talaj(x, z);
let varo: Promise<unknown>[] = [];
const kep = (n: string, szin = true): THREE.Texture => { let t!: THREE.Texture; varo.push(new Promise((j) => { t = new THREE.TextureLoader().load(UT(`3d/${n}`), j, undefined, j); })); if (szin) t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Egy lovas. `mod`: 0 él, 1 gazdátlan ló, 2 lehullott lovas ló nélkül, 3 üres hely. */
type Lovas = { tip: number; id: number; had: 0 | 1; csapat: number; rx: number; rz: number; x: number; z: number; irany: number; seb: number; kedv: number; faz: number; ritmus: number; lo: string; em: string; emT: number; lott: boolean; varj: number; mod: number; halal: number; halfaj: string; meret: number; arny: number };
type Nyil = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; ideje: number; cel: Lovas | null };
type Csapat = { had: 0 | 1; x: number; z: number; irany: number; seb: number; hid: boolean; db: number };

const CSONT = `
uniform highp sampler2D tLo; uniform highp sampler2D tEm; attribute vec4 bi; attribute vec4 bw; attribute float reteg;
mat4 sor(sampler2D t,int b,int y){vec4 a=texelFetch(t,ivec2(b*3,y),0),c=texelFetch(t,ivec2(b*3+1,y),0),d=texelFetch(t,ivec2(b*3+2,y),0);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 loCs(int b,vec4 k){return sor(tLo,b,int(k.x))*(1.-k.z)+sor(tLo,b,int(k.y))*k.z;}
mat4 emCs(int b,vec4 k){return sor(tEm,b,int(k.x))*(1.-k.z)+sor(tEm,b,int(k.y))*k.z;}
mat4 osszeCs(vec4 kLo,vec4 kEm){
 if(reteg<.5){ mat4 m=loCs(int(bi.x),kLo)*bw.x+loCs(int(bi.y),kLo)*bw.y; if(bw.z>.01)m+=loCs(int(bi.z),kLo)*bw.z; if(bw.w>.01)m+=loCs(int(bi.w),kLo)*bw.w; return m*(kLo.w>1.5?0.:1.); }
 mat4 m=emCs(int(bi.x),kEm)*bw.x+emCs(int(bi.y),kEm)*bw.y; if(bw.z>.01)m+=emCs(int(bi.z),kEm)*bw.z; if(bw.w>.01)m+=emCs(int(bi.w),kEm)*bw.w;
 int ul=textureSize(tLo,0).x/3-1; return loCs(ul,kLo)*m*(abs(kLo.w-1.)<.5?0.:1.);
}`;
const csontos = (mat: THREE.Material, lo: THREE.Texture, em: THREE.Texture, szin: boolean): void => {
  mat.onBeforeCompile = (s) => {
    s.uniforms.tLo = { value: lo }; s.uniforms.tEm = { value: em };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CSONT}${szin ? '\nvarying float vArny;' : ''}`);
    if (szin) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 csM=osszeCs(kLo,kEm); vArny=kEm.w; vec3 objectNormal=normalize(mat3(csM)*normal+vec3(1e-6));').replace('#include <begin_vertex>', 'vec3 transformed=(csM*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArny;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.74)*vArny;');
    } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(osszeCs(kLo,kEm)*vec4(position,1.)).xyz;');
  };
  mat.customProgramCacheKey = () => `sajo-${szin}`;
};

/** Előre letölti a modelleket a böngésző tárába, hogy a csata azonnal induljon. */
let toltve = false; export const elotolt = (): void => { if (toltve) return; toltve = true; void fetch(UT('3d/3d.json')).then((r) => r.json()).then((L: Lista) => { for (const n of [...Object.keys(L.lovasok).flatMap((i) => [i + '.bin', i + '.webp']), ...Object.keys(L.targyak).map((i) => `x_${i}.bin`), 'targyak.webp', 'fak.webp', 'f_fu.jpg', 'f_sar.jpg', 'f_sar2.jpg']) void fetch(UT(`3d/${n}`)).then((r) => r.arrayBuffer()).catch(() => { /* majd a csatánál újra */ }); }).catch(() => { toltve = false; }); };
export class Sajo {
  private gl: THREE.WebGLRenderer; private sc = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(34, 1, .5, 620);
  private sugar: GodraysPass | null = null; private fut: EffectComposer; private ao: N8AOPostPass; private nap = new THREE.DirectionalLight('#ffd2a0', 4.2);
  private testek: InstancedMesh2[] = []; private adat: LovasAdat[] = []; private lov: Lovas[] = []; private holtak: Lovas[] = []; private csap: Csapat[] = [];
  private nyilM!: THREE.InstancedMesh; private nyilak: Nyil[] = []; private resz = new BatchedRenderer(); private porok: { p: ParticleSystem; cs: number }[] = []; private csobb!: ParticleSystem; private vizek: THREE.Texture[] = [];
  private r = mag(1241); private ido = 0; private elozo = 0; private raf = 0; private kezd = 0; private kockak: number[] = []; private mert: number[] = []; private arany = 1; private W = 1; private H = 1; private el = true; private haromszog = 0; private ejt = 0;
  private get I(): (typeof IDOK)['tavasz' | 'nyar' | 'osz' | 'tel'] { return IDOK[this.cs?.evszak ?? 'tavasz']; } /** Mennyi idő telt el a csatából. */ get mult(): number { return this.ido; }
  kesz: Promise<void>; private keszvan = false;
  constructor(cv: HTMLCanvasElement, private allo: boolean, private finom: boolean, private cs: CsataLeiras | null = null) {
    mezo = !!cs && !cs.hid; dombos = cs?.hegy ? 2.6 : 1; if (cs) this.r = mag(cs.mag); const I = this.I;
    this.gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.info.autoReset = false;
    const eg = new THREE.Color('#c9b49b'); this.sc.background = eg; this.sc.fog = new THREE.FogExp2(I.kod, this.cs ? (I.ho ? .0046 : I === IDOK.nyar ? .0020 : I === IDOK.osz ? .0030 : .0034) : .0042); this.nap.color.set(I.nap); this.nap.intensity = I.ero;
    this.sc.add(new THREE.HemisphereLight(I.eg, I.ho ? '#8f939c' : '#5c4f3a', 1.35)); const n = this.nap; n.position.set(-78, 44, 58); n.target.position.set(24, 0, -4); n.castShadow = true; n.shadow.mapSize.set(2048, 2048); n.shadow.bias = -.0006; n.shadow.normalBias = .06; const k = n.shadow.camera; k.left = -78; k.right = 78; k.top = 52; k.bottom = -52; k.near = 20; k.far = 260; this.sc.add(n, n.target);
    this.fut = new EffectComposer(this.gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); this.fut.addPass(new RenderPass(this.sc, this.cam));
    this.ao = new N8AOPostPass(this.sc, this.cam, 1, 1); Object.assign(this.ao.configuration, { aoRadius: 1.6, distanceFalloff: 1.2, intensity: 2.6, halfRes: true, gammaCorrection: false, transparencyAware: false }); this.ao.setQualityMode('Performance'); this.ao.autoDetectTransparency = false; this.fut.addPass(this.ao);
    if (finom) this.fut.addPass(this.sugar = new GodraysPass(n, this.cam, { density: this.cs ? .0007 : .0014, maxDensity: this.cs ? .13 : .22, distanceAttenuation: 0, color: new THREE.Color('#ffcf9a'), raymarchSteps: 36, blur: true, gammaCorrection: false }));
    this.fut.addPass(new EffectPass(this.cam, new BloomEffect({ intensity: .5, luminanceThreshold: 1.1, mipmapBlur: true }), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ darkness: .42, offset: .3 }), new SMAAEffect()));
    varo = []; this.kesz = this.epit().then(() => Promise.all(varo)).then(() => { if (!this.el) return; this.keszvan = true; this.csapatok(); for (let i = 0; i < (this.cs ? (this.allo ? 190 : 12) : this.allo ? 810 : 540); i++) this.lep(1 / 30); this.lathato(); if (this.allo) { for (let i = 0; i < 40; i++) this.resz.update(.1); this.kovet(99); this.rajz(0); } else this.kovet(99); });
  }
  private async epit(): Promise<void> {
    const L = await (await fetch(UT('3d/3d.json'))).json() as Lista, bin = async (n: string): Promise<ArrayBuffer> => (await fetch(UT(`3d/${n}.bin`))).arrayBuffer();
    const ids = Object.keys(L.lovasok), bufs = await Promise.all(ids.map(bin)); if (!this.el) return;
    ids.forEach((id, t) => this.testek.push(this.test(id, L.lovasok[id]!, bufs[t]!)));
    const tn = Object.keys(L.targyak), tb = await Promise.all(tn.map((n) => bin('x_' + n))); if (!this.el) return;
    const at = kep('targyak.webp'); at.flipY = false; at.anisotropy = 4; const tm = new THREE.MeshLambertMaterial({ map: at, alphaTest: .45, side: THREE.DoubleSide }), G = new Map<string, THREE.BufferGeometry>();
    tn.forEach((n, i) => { const a = L.targyak[n]!, b = tb[i]!, g = new THREE.BufferGeometry(), f = (k: string): Float32Array => new Float32Array(b, a.b[k]![0], a.b[k]![1] / 4); g.setAttribute('position', new THREE.BufferAttribute(f('poz'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(f('nor'), 3)); g.setAttribute('uv', new THREE.BufferAttribute(f('uv'), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, a.b.idx![0], a.b.idx![1] / 4), 1)); G.set(n, g); });
    this.taj(G, tm); this.nyilM = new THREE.InstancedMesh(G.get('nyil')!, tm, 420); this.nyilM.frustumCulled = false; this.nyilM.count = 0; this.sc.add(this.nyilM); this.reszecskek(G);
  }
  private test(id: string, a: LovasAdat, b: ArrayBuffer): InstancedMesh2 {
    const g = new THREE.BufferGeometry(), h = a.h, u8 = (k: string): Uint8Array => new Uint8Array(b, h[k]![0], h[k]![1]), nor = new Int8Array(b, h.nor![0], h.nor![1]), ret = new Uint8Array(a.v), no = new Int8Array(a.v * 4); for (let i = 0; i < a.v; i++) { ret[i] = nor[i * 4 + 3]! > 60 ? 1 : 0; no[i * 4] = nor[i * 4]!; no[i * 4 + 1] = nor[i * 4 + 1]!; no[i * 4 + 2] = nor[i * 4 + 2]!; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, h.poz![0], a.v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, h.uv![0], a.v * 2), 2, true)); g.setAttribute('bi', new THREE.BufferAttribute(u8('bi'), 4)); g.setAttribute('bw', new THREE.BufferAttribute(u8('bw'), 4, true)); g.setAttribute('reteg', new THREE.BufferAttribute(ret, 1));
    const szel = (k: string): THREE.BufferGeometry => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]!); q.setIndex(new THREE.BufferAttribute(new Uint16Array(b, h[k]![0], h[k]![1] / 2), 1)); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, 0), 6); q.boundingBox = new THREE.Box3(new THREE.Vector3(-3, -1, -6), new THREE.Vector3(3, 7, 6)); return q; };
    const tex = (k: 'lo' | 'em'): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint16Array(b, h[k]![0], h[k]![1] / 2), a[k].W, a[k].H, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; };
    const lo = tex('lo'), em = tex('em'), map = kep(id + '.webp'); map.flipY = false; map.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map, alphaTest: .42, side: THREE.DoubleSide }), arny = new THREE.MeshDepthMaterial(); csontos(mat, lo, em, true); csontos(arny, lo, em, false);
    const m = new InstancedMesh2(szel('i0'), mat, { capacity: 48, renderer: this.gl }); const g1 = szel('i1'), g2 = szel('i2'); m.addLOD(g1, mat, 21); m.addLOD(g2, mat, 54); m.addShadowLOD(g2);
    m.initUniformsPerInstance({ vertex: { kLo: 'vec4', kEm: 'vec4' } }); m.castShadow = m.receiveShadow = true; for (const o of new Set([m, ...(m.children as THREE.Mesh[])])) { o.customDepthMaterial = arny; o.castShadow = o.receiveShadow = true; }
    this.adat.push(a); this.sc.add(m); return m;
  }
  private taj(G: Map<string, THREE.BufferGeometry>, tm: THREE.MeshLambertMaterial): void {
    const I = this.I, faK = kep('fak.webp'); faK.flipY = false; faK.anisotropy = 4; const lombos = new THREE.MeshLambertMaterial({ map: faK, color: I.lomb, alphaTest: .4, side: THREE.DoubleSide }), agas = new THREE.MeshLambertMaterial({ map: faK, alphaTest: .4, side: THREE.DoubleSide });
    const ism = (n: string): THREE.Texture => { const t = kep(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }, fu = ism('f_fu.jpg'), sar = ism('f_sar.jpg'), sar2 = ism('f_sar2.jpg');
    const g = new THREE.PlaneGeometry(520, 520, 208, 208).rotateX(-Math.PI / 2).translate(20, 0, -90), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, talaj(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const fold = new THREE.MeshLambertMaterial({ map: fu }); fold.onBeforeCompile = (s) => { s.uniforms.tS = { value: sar }; s.uniforms.tG = { value: sar2 }; s.uniforms.uFo = { value: new THREE.Vector3(...I.fold) }; s.uniforms.uHo = { value: I.ho }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vH; uniform vec3 uFo; uniform float uHo; uniform sampler2D tS; uniform sampler2D tG; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float zj(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <map_fragment>', `vec2 q=vH.xz; float z1=zj(q*.045)*.6+zj(q*.17)*.3+zj(q*.7)*.1; vec3 f1=mix(texture2D(map,q*.11).rgb,texture2D(map,q.yx*.031).rgb,.45),g1=mix(texture2D(tG,q*.07).rgb,texture2D(tG,q.yx*.023).rgb,.4),s1=texture2D(tS,q*.13).rgb;
 float part=smoothstep(.3,-1.2,vH.y),tapos=smoothstep(.42,.72,z1+.32*exp(-dot((q-vec2(20.,-2.))*vec2(.017,.028),(q-vec2(20.,-2.))*vec2(.017,.028)))+.5*exp(-pow(q.y/5.,2.))*smoothstep(45.,-10.,q.x));
 vec3 c=mix(f1*vec3(.86,.8,.62),g1*vec3(.88,.82,.72),smoothstep(.3,.6,z1)); c=mix(c,s1*.95,tapos*.8); c=mix(c,s1*.6,part); c=mix(vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.1,1.,.8),c,.3); c*=uFo; { float hf=uHo*smoothstep(.62,.30,tapos*.8+z1*.35)*smoothstep(-1.,.1,vH.y); c=mix(c,vec3(.80,.84,.90)*(.86+.2*zj(q*.6)),clamp(hf,0.,.94)); } diffuseColor.rgb=c*mix(.8,1.08,zj(q*.02+3.));`); };
    const f = new THREE.Mesh(g, fold); f.receiveShadow = true; this.sc.add(f);
    for (const n of ['viz_normal01.png', 'viz_normal05.png']) { const t = kep(n, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 60); this.vizek.push(t); }
    const vg = new THREE.PlaneGeometry(56, 460).rotateX(-Math.PI / 2).translate(FOLYO, -1.15, -90), pm = new THREE.PMREMGenerator(this.gl), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){float h=max(v.y,0.);vec3 c=mix(vec3(.95,.72,.5),vec3(.36,.45,.6),smoothstep(0.,.5,h));c+=vec3(3.,1.8,.9)*pow(max(dot(v,normalize(vec3(-78.,24.,-40.))),0.),60.);gl_FragColor=vec4(c,1.);}' }))); const env = pm.fromScene(es).texture; pm.dispose();
    if (!mezo) this.sc.add(new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ color: '#3b4038', roughness: .16, metalness: .1, normalMap: this.vizek[0]!, normalScale: new THREE.Vector2(.55, .55), envMap: env, envMapIntensity: .9 })));
    const ed = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 18), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float zz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}float ff(vec2 p){return zz(p)*.5+zz(p*2.1+3.)*.26+zz(p*4.3+7.)*.14+zz(p*8.7)*.1;}void main(){float h=v.y;vec3 c=mix(ALSO,FELSO,smoothstep(-.02,.42,h));float n=max(dot(v,normalize(vec3(-78.,24.,-40.))),0.);c+=vec3(1.,.62,.3)*(pow(n,9.)*.45+pow(n,120.)*1.2);if(FELHO>0.&&h>.005){vec2 q=v.xz/(h+.16)*vec2(1.1,1.7);float f=ff(q),g=ff(q+vec2(-.10,-.06)),m=smoothstep(.62-.24*FELHO,.86-.14*FELHO,f)*smoothstep(.01,.12,h);vec3 fe=mix(ALSO*1.75+vec3(.10,.07,.03),ALSO*.80,clamp((g-.42)*2.2,0.,1.));c=mix(c,fe+vec3(.5,.3,.14)*pow(n,6.)*.6,m*.8);}gl_FragColor=vec4(c,1.);}'.replaceAll('FELHO', this.cs ? { tavasz: '.55', nyar: '.45', osz: '.85', tel: '1.' }[this.cs.evszak] : '0.').replaceAll('ALSO', `vec3(${I.also.map((x) => x.toFixed(3))})`).replace('FELSO', `vec3(${I.felso.map((x) => x.toFixed(3))})`) })); this.sc.add(ed);
    const tesz = (n: string, l: [number, number, number, number, number?][], arnyek = true): void => { const m = new THREE.InstancedMesh(G.get(n)!, n.startsWith('kopasz') ? agas : /^(tolgy|nyir|szil)/.test(n) ? lombos : tm, l.length), o = new THREE.Object3D(), sz = new THREE.Color(), fa = /^(tolgy|nyir|szil|kopasz)/.test(n); l.forEach(([x, y, z, s, f = 0], i) => { if (fa) { const v = .72 + ((i * 37) % 17) / 17 * .5, w = ((i * 53) % 11) / 11; m.setColorAt(i, sz.setRGB(v * (1 + w * .16), v, v * (.96 - w * .2))); } o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(0, f, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = arnyek; m.receiveShadow = true; m.frustumCulled = false; this.sc.add(m); };
    const hs = .47; if (!mezo) tesz('hidv', [[FOLYO + .6 * hs, HID_Y - .55 * hs, -10.45 * hs, hs]]);
    const r = mag(77), fak: [number, number, number, number, number][] = [], fuz: typeof fak = [], nad: typeof fak = [], gye: typeof fak = [];
    if (mezo) { const suru = this.cs!.erdo || this.cs!.hegy ? 620 : 300; for (let i = 0; i < suru; i++) { const x = -190 + r() * 430, z = -58 - r() * r() * 190; if (Math.sin(x * .05 + z * .03) + r() * 1.3 < .25 && !this.cs!.erdo) continue; (r() < .04 ? fuz : fak).push([x, talaj(x, z) - .1, z, .3 + r() * .28, r() * 6]); } for (let i = 0; i < 1500; i++) { const x = -90 + r() * 220, z = -56 + r() * 104; if (Math.sin(x * .13 + 2) * Math.cos(z * .17) + r() * .9 < .35) continue; (r() < .3 ? gye : nad).push([x, talaj(x, z) - .1, z, .07 + r() * .1, r() * 6]); } }
    else for (let i = 0; i < 90; i++) { const z = -170 + r() * 250, o = r() < .5 ? -1 : 1, x = meder(z) + o * (19 + r() * 16); if (Math.abs(z) < 13 || (z > 20 && o > 0)) continue; (r() < .03 ? fuz : fak).push([x, talaj(x, z) - .1, z, .3 + r() * .22, r() * 6]); }
    if (!mezo) for (let i = 0; i < 70; i++) { const x = -20 + r() * 260, z = -150 - r() * 70; fak.push([x, talaj(x, z) - .1, z, .34 + r() * .26, r() * 6]); }
    if (!mezo) for (let i = 0; i < 520; i++) { const z = -120 + r() * 170, o = r() < .5 ? -1 : 1, x = meder(z) + o * (11.2 + r() * 3.4); if (Math.abs(z) < 5) continue; (r() < .6 ? nad : gye).push([x, talaj(x, z) - .1, z, .3 + r() * .3, r() * 6]); }
    const FAJ = I.fafaj.split(' '), szerint = FAJ.map((): typeof fak => []); fak.forEach((x, i) => { const g = Math.floor((Math.sin(x[0] * .06) + Math.cos(x[2] * .08) + 2) * 1.5 + (i % 3)) % FAJ.length; szerint[g]!.push(x); }); if (I !== IDOK.tavasz) fuz.length = 0;
    for (const [n, l, a] of [...FAJ.map((n, i) => [n, szerint[i]!, true]), ['fuz', fuz, true], ['nad', nad, false], ['gyekeny', gye, false]] as [string, typeof fak, boolean][]) if (l.length) tesz(n, l, a); if (mezo) return; const sz = (x: number, z: number, f: number): [number, number, number, number, number] => [x, talaj(x, z), z, .46, f]; tesz('szeker', [sz(-6, 13, .7), sz(1, 17.5, 2.4)]); tesz('szeker4', [sz(-10, -13.5, 1.2), sz(-3, -19, -.5)]);
  }
  /** A szekér platójának közepe: oda kerül a tűz. */
  private rakt(n: string, x: number, z: number, f: number, G: Map<string, THREE.BufferGeometry>): [number, number, number] { const p = G.get(n)!.attributes.position!; let a = 0, b = 0, k = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.6) { a += p.getX(i); b += p.getZ(i); k++; } a = a / k * .46; b = b / k * .46; return [x + a * Math.cos(f) + b * Math.sin(f), z - a * Math.sin(f) + b * Math.cos(f), .9]; }
  private reszecskek(G: Map<string, THREE.BufferGeometry>): void {
    const anyag = (n: string, o: Partial<THREE.MeshBasicMaterialParameters> = {}): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map: kep(n), transparent: true, depthWrite: false, fog: true, ...o }), szin = (a: string, m: number): Q4 => { const c = new THREE.Color(a); return new Q4(c.r, c.g, c.b, m); };
    const nyil = (a: number, b: number): SizeOverLife => new SizeOverLife(new PiecewiseBezier([[new Bezier(a, a + (b - a) * .5, b * .92, b), 0]])), hal = (be: number, max: number): ColorOverLife => new ColorOverLife(new Gradient([[new Q3(1, 1, 1), 0]], [[0, 0], [max, be], [max * .5, .6], [0, 1]]));
    const por = anyag('r_dust_cav.webp'), fust = anyag('r_smoke_256a.webp'), lang = anyag('r_flame.webp', { blending: THREE.AdditiveBlending }), viz = anyag('r_water_splash.webp');
    const ad = (p: ParticleSystem, x: number, y: number, z: number): ParticleSystem => { p.emitter.position.set(x, y, z); p.emitter.rotation.x = -Math.PI / 2; this.sc.add(p.emitter); this.resz.addSystem(p); return p; };
    for (let i = 0; i < 16; i++) this.porok.push({ cs: i, p: ad(new ParticleSystem({ duration: 4, looping: true, worldSpace: true, shape: new CircleEmitter({ radius: 9, thickness: 1, arc: Math.PI * 2 }), startLife: new IntervalValue(1.7, 3.6), startSpeed: new IntervalValue(.1, .7), startSize: new IntervalValue(1.6, 3.4), startRotation: new IntervalValue(0, 6.28), startColor: new ColorRange(szin('#b4a898', .5), szin('#8d8376', .34)), emissionOverTime: new ConstantValue(0), material: por, renderMode: RenderMode.BillBoard, behaviors: [nyil(.6, 2.1), hal(.18, 1)] }), 0, .5, 0) });
    if (!mezo) for (const [x, z, s] of [this.rakt('szeker', -6, 13, .7, G), this.rakt('szeker4', -10, -13.5, 1.2, G), [-24, -36, 1.2], [-74, 14, 1.3]] as [number, number, number][]) { const y = talaj(x, z), tuzel = x > -20;
      ad(new ParticleSystem({ duration: 5, looping: true, prewarm: true, worldSpace: true, shape: new ConeEmitter({ radius: .8 * s, angle: .16, thickness: 1, arc: Math.PI * 2 }), startLife: new IntervalValue(7, 12), startSpeed: new IntervalValue(1.5 * s, 2.6 * s), startSize: new IntervalValue(1.6 * s, 2.8 * s), startRotation: new IntervalValue(0, 6.28), startColor: new ColorRange(szin('#2c2825', .8), szin('#57504a', .5)), emissionOverTime: new ConstantValue(7), material: fust, renderMode: RenderMode.BillBoard, behaviors: [nyil(.7, 4.6), hal(.12, 1)] }), x, y + 1.3, z);
      if (tuzel) ad(new ParticleSystem({ duration: 2, looping: true, prewarm: true, worldSpace: true, shape: new ConeEmitter({ radius: .75 * s, angle: .12, thickness: 1, arc: Math.PI * 2 }), startLife: new IntervalValue(.4, .95), startSpeed: new IntervalValue(1.1, 2.4), startSize: new IntervalValue(.7 * s, 1.5 * s), startRotation: new IntervalValue(-.3, .3), startColor: new ColorRange(szin('#ffb060', 1), szin('#ff7a30', .8)), emissionOverTime: new ConstantValue(26), material: lang, renderMode: RenderMode.BillBoard, behaviors: [nyil(1, .35), hal(.15, 1)] }), x, y + 1, z); }
    this.csobb = ad(new ParticleSystem({ duration: 1, looping: true, worldSpace: true, shape: new CircleEmitter({ radius: .3, thickness: 1, arc: Math.PI * 2 }), startLife: new IntervalValue(.4, .8), startSpeed: new IntervalValue(1, 2), startSize: new IntervalValue(.5, 1.1), startColor: new ColorRange(szin('#ffffff', .8), szin('#cfd8d8', .5)), emissionOverTime: new ConstantValue(0), material: viz, renderMode: RenderMode.BillBoard, behaviors: [nyil(.5, 1.6), hal(.1, 1)] }), FOLYO, -1, 8);
    this.sc.add(this.resz);
  }
  private csapatok(): void {
    const r = this.r, C = this.cs, letsz = (n: number): number => (C ? Math.max(5, Math.min(25, Math.round(n * 13 / 8))) : 25);
    for (let i = 0; i < 16; i++) { const had = i < 8 ? 0 : 1, c: Csapat = { had, x: 0, z: 0, irany: 0, seb: 0, hid: !C && i === 7, db: letsz(had ? C?.magyar ?? 0 : C?.tatar ?? 0) }; this.csap.push(c); this.cel(i, 0, c); if (C) { this.cel(i, .6, c); this.cel(i, 0, c); c.irany = had ? Math.PI : 0; } }
    const hely = (had: 0 | 1, cs: number, j: number): void => { const tip = had ? 8 + Math.floor(r() * 7) : Math.floor(r() * 8), c = this.csap[cs]!, szor = had ? 1.06 : 1.2, rx = c.hid ? -j * 1.9 : ((j % 7) - 3) * 2.5 * szor + (r() - .5) * 2.2, rz = c.hid ? (j % 3 - 1) * 1.7 : (Math.floor(j / 7) - 1.5) * 4 * szor + (r() - .5) * 2.6; let id = -1; this.testek[tip]!.addInstances(1, (_, i) => { id = i; });
      const a = c.irany, x = c.x + Math.cos(a) * rx - Math.sin(a) * rz, z = c.z + Math.sin(a) * rx + Math.cos(a) * rz; this.lov.push({ tip, id, had, csapat: cs, rx, rz, x, z, irany: a, seb: 0, kedv: .9 + r() * .2, faz: r(), ritmus: .92 + r() * .16, lo: 'all', em: 'all', emT: r() * 2, lott: false, varj: r() * 4, mod: 0, halal: 0, halfaj: r() < .5 ? 'hal1' : 'hal2', meret: M * (had ? .97 + r() * .09 : .87 + r() * .09), arny: .78 + r() * .4 }); };
    for (let i = 0; i < 16; i++) for (let j = 0; j < this.csap[i]!.db; j++) hely(i < 8 ? 0 : 1, i, j);
    // Üres helyek a lehullott lovasoknak: ugyanaz a modell, ló nélkül.
    for (let t = 0; t < 15; t++) for (let k = 0; k < 4; k++) { let id = -1; this.testek[t]!.addInstances(1, (_, i) => { id = i; }); this.holtak.push({ tip: t, id, had: t < 8 ? 0 : 1, csapat: -1, rx: 0, rz: 0, x: 0, z: 0, irany: 0, seb: 0, kedv: 1, faz: 0, ritmus: 1, lo: 'hal1', em: 'hal1', emT: 0, lott: false, varj: 0, mod: 3, halal: 0, halfaj: 'hal1', meret: M, arny: 1 }); }
    for (const l of [...this.lov, ...this.holtak]) this.kirak(l);
  }
  /** Hol kell lennie a csapatnak: támadás és lövés, színlelt futás, kétoldali visszafordulás, újrarendeződés. */
  private cel(i: number, t: number, ki: Csapat): void {
    const f = this.cs ? Math.min(1, t / CSATAIDO) : (t % KOR) / KOR, utak = this.ut(i); let k = 0; while (k < utak.length - 2 && utak[k + 1]![0] <= f) k++; const a = utak[k]!, b = utak[k + 1]!, u = Math.min(1, Math.max(0, (f - a[0]) / (b[0] - a[0]))), el = utak[Math.max(0, k - 1)]!, ut = utak[Math.min(utak.length - 1, k + 2)]!;
    const cr = (p: number, q: number, r: number, s: number): number => .5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u * u * u), x = cr(el[1], a[1], b[1], ut[1]), z = cr(el[2], a[2], b[2], ut[2]), dx = x - ki.x, dz = z - ki.z, d = Math.hypot(dx, dz); if (d > .02) ki.irany = Math.atan2(dz, dx); ki.x = x; ki.z = z;
  }
  /** Valódi csata: a két had felvonul, összecsap, aztán a vesztes megfut, a győztes űzi. */
  private csataUt(i: number): [number, number, number][] {
    const C = this.cs!, T = CSATAIDO, a = OSSZE / T, b = TORES / T, e = (i % 3) * .014;
    if (i < 8) { const j = i - 3.5, z = j * 12.5, o = j < 0 ? -1 : 1, s = Math.abs(j), el: [number, number, number][] = [[0, -9 - s * 1.2 - (i % 2) * 7, z], [a * .6 + e, 9, z * .95], [a + e, 25, z * .9], [a + .1 + e, 14, z * 1.02 + 4]];
      return C.nyert ? [...el, [b + e, 6, z * .9], [b + .12 + e, -26, z * 1.05 + o * 4], [.86, -72, z * 1.25 + o * 12], [1, -96, z * 1.4 + o * 22]] : [...el, [b - .04 + e, 26, z * .85], [b + .1 + e, 40, z * .85 + o * 7], [.84, 56 - (i % 2) * 7, z * .95 + o * 6], [1, 66 - (i % 2) * 9, z * .95 + o * 5]]; }
    const k = i - 8, sor = k >> 2, oszl = (k % 4) - 1.5, z = oszl * 19, o = oszl < 0 ? -1 : 1, x = 50 + sor * 14, el: [number, number, number][] = [[0, x, z], [a * .6 + e, x - 7, z * .95], [a + .02 + e, 36 + sor * 8, z * .85], [b - .06 + e, 27 + sor * 8, z * .75]];
    return C.nyert ? [...el, [b + .1 + e, 6 + sor * 9, z * .8], [.84, -14 + sor * 11, z * .95], [1, -24 + sor * 13, z * .98]] : [...el, [b + .07 + e, 44 + sor * 10, z * .95 + o * 3], [.82, 86 + sor * 12, z * 1.3 + o * 10], [1, 128 + sor * 14, z * 1.6 + o * 18]];
  }
  private ut(i: number): [number, number, number][] {
    if (this.cs) return this.csataUt(i);
    if (i === 7) return [[0, -76, 0], [.3, -20, 0], [.42, 0, 0], [.55, -20, 0], [.72, -62, 0], [.86, -84, 0], [1, -76, 0]];
    if (i < 7) { const j = i - 3, o = j < 0 ? -1 : 1, s = Math.abs(j), e = (i % 3) * .018, z = j * 14; return [[0, 8 - s * 1.5, z * 1.05], [.1 + e, 32, z * .8], [.17 + e, 37, z * .8 + 9], [.24 + e, 16, z * 1.05 + 7], [.34 + e, 30, z * .75], [.4 + e, 27, z * .8 + 6], [.5 + e, -2, z * .85], [.58 + e, -12, z * .95 + o * 4], [.68 + e, 6, o * (31 + s * 5)], [.78 + e, 34, o * (26 + s * 6)], [.86 + e, 38, o * (34 + s * 5)], [.94, 16, o * (22 + s * 5)], [1, 8 - s * 1.5, z * 1.05]]; }
    const k = i - 8, sor = k >> 2, oszl = (k % 4) - 1.5, z = oszl * 20, x = 58 + sor * 17, e = (k % 3) * .012; return [[0, x, z], [.3, x - 3, z], [.4 + e, x - 10, z * .95], [.5 + e, 30 + sor * 9, z * .8], [.6 + e, 12 + sor * 10, z * .62], [.7, 18 + sor * 9, z * .6], [.8, 34 + sor * 9, z * .7], [.92, x + 1, z * .95], [1, x, z]];
  }
  private lep(dt: number): void {
    const r = this.r; this.ido += dt; const C = this.cs, f = C ? this.ido / CSATAIDO : (this.ido % KOR) / KOR;
    this.csap.forEach((c, i) => { const x = c.x, z = c.z; this.cel(i, this.ido, c); c.seb = Math.hypot(c.x - x, c.z - z) / dt; });
    const racs = new Map<number, Lovas[]>(), kulcs = (x: number, z: number): number => Math.floor(x / 3) * 4096 + Math.floor(z / 3); for (const l of this.lov) { if (l.halal > 0 && l.mod === 0) continue; const k = kulcs(l.x, l.z), s = racs.get(k); if (s) s.push(l); else racs.set(k, [l]); }
    const ell: [Lovas[], Lovas[]] = [[], []]; for (const l of this.lov) if (l.mod === 0 && !l.halal) ell[l.had].push(l);
    this.ejt -= dt; if (this.ejt <= 0 && (C ? this.ido > OSSZE - 1 && this.ido < CSATAIDO + 2 : f > .12 && f < .92)) { const had: 0 | 1 = r() < (C ? (C.mVeszt + .15) / (C.mVeszt + C.tVeszt + .3) : .74) ? 1 : 0, l = ell[had][Math.floor(r() * ell[had].length)]; if (l && (mezo || l.x > -14)) this.talalt(l); this.ejt = C ? (.1 + r() * .22) * Math.min(3, 8 / (C.mVeszt + C.tVeszt + 1)) : .55 + r() * .8; }
    for (const l of this.lov) this.mozdit(l, dt, racs, kulcs, ell[l.had ? 0 : 1]);
    for (const h of this.holtak) if (h.mod === 2) { h.halal += dt; h.emT += dt; if (h.halal > 26) h.mod = 3; }
    for (const n of this.nyilak) { n.t += dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; n.vy -= 9.8 * dt; const y = szint(n.x, n.z); if (n.ideje === 0 && n.y <= y) { n.ideje = n.t; n.y = y + .12; n.vx *= 1e-4; n.vz *= 1e-4; if (y < -1.2) n.ideje = -9; } if (n.ideje > 0) n.vy = 0; } this.nyilak = this.nyilak.filter((n) => n.ideje >= 0 && (n.ideje === 0 ? n.t < 6 : n.t - n.ideje < 7));
    this.porok.forEach(({ p, cs }) => { let x = 0, z = 0, s = 0, n = 0; for (const l of this.lov) if (l.csapat === cs && !l.halal && (mezo || l.x > -19)) { x += l.x; z += l.z; s += l.seb; n++; } if (n) { p.emitter.position.set(x / n, talaj(x / n, z / n) + .5, z / n); s /= n; } (p.emissionOverTime as ConstantValue).value = n ? Math.max(0, s - 2.2) * 5 * n / 25 : 0; });
    if (this.csobb) (this.csobb.emissionOverTime as ConstantValue).value = mezo ? 0 : 5;
  }
  /** Találat: vagy lovastul bukik, vagy csak a lovas esik le, és a ló gazdátlanul elfut. */
  private talalt(l: Lovas): void {
    if (this.r() < .45) { l.halal = .001; l.lo = l.em = l.halfaj; l.emT = 0; return; }
    const h = this.holtak.find((q) => q.tip === l.tip && q.mod === 3); if (!h) { l.halal = .001; l.lo = l.em = l.halfaj; l.emT = 0; return; }
    Object.assign(h, { x: l.x, z: l.z, irany: l.irany, meret: l.meret, arny: l.arny, mod: 2, halal: 0, emT: 0, halfaj: l.halfaj, lo: l.halfaj, em: l.halfaj }); l.mod = 1; l.halal = .001; l.varj = this.r() * 6.28;
  }
  private mozdit(l: Lovas, dt: number, racs: Map<number, Lovas[]>, kulcs: (x: number, z: number) => number, ellen: Lovas[]): void {
    const c = this.csap[l.csapat]!, r = this.r, C = this.cs;
    if (l.halal > 0) { l.halal += dt; if (l.mod === 0) { l.emT += dt; l.seb = Math.max(0, l.seb - 11 * dt); l.x += Math.cos(l.irany) * l.seb * dt; l.z += Math.sin(l.irany) * l.seb * dt; } if (C && l.halal > 21) { if (l.mod === 0) l.halal = 21; } else if (l.halal > (l.mod ? 20 : 26)) { l.mod = 0; l.halal = 0; l.lo = l.em = 'vagta'; l.lott = false; l.x = l.had ? 118 + r() * 14 : 8 + r() * 20; l.z = l.had ? c.z + (r() - .5) * 14 : 92 + r() * 12; l.irany = l.had ? Math.PI : -1.57; return; } if (l.mod === 0) return; }
    let cx: number, cz: number, v: number;
    if (l.mod === 1) { cx = l.x + Math.cos(l.varj) * 20; cz = l.z + Math.sin(l.varj) * 20; l.varj += (r() - .5) * 1.6 * dt; if (l.x < (mezo ? -60 : -8)) l.varj = 0; if (l.x > 92) l.varj = Math.PI; v = 9.5; }
    else { const e = c.hid ? (Math.cos(c.irany) > 0 ? 0 : Math.PI) : c.irany; cx = c.x + Math.cos(e) * l.rx - Math.sin(e) * l.rz; cz = c.z + Math.sin(e) * l.rx + Math.cos(e) * l.rz; const d = Math.hypot(cx - l.x, cz - l.z); v = Math.min(12.5, Math.max(0, c.seb * .92 + (d - 1.4) * .75)) * l.kedv; if (d < 1.6 && c.seb < .8) v = 0; if (d < 8) { cx += Math.cos(e) * 8; cz += Math.sin(e) * 8; } }
    const ca = Math.cos(l.irany), sa = Math.sin(l.irany); let kx = 0, kz = 0, px = 0, pz = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of racs.get(kulcs(l.x + a * 3, l.z + b * 3)) ?? []) { if (o === l) continue; const x = l.x - o.x, z = l.z - o.z, d = x * x + z * z; if (d < 9 && d > .0001) { const s = Math.max(0, 2.4 - Math.sqrt(d)) / Math.sqrt(d); kx += x * s; kz += z * s; const ho = x * ca + z * sa, ol = -x * sa + z * ca, e = Math.sqrt((ho * ho) / 8.4 + (ol * ol) / 1.9); if (e < 1) { const t = (1 - e) * 1.45, j = ol < 0 || (ol === 0 && l.faz > o.faz) ? -1 : 1, h = ho < 0 ? -.45 : .45; px += -sa * j * t + ca * h * t; pz += ca * j * t + sa * h * t; } } }
    const kesz = c.hid && Math.abs(l.x - FOLYO) < 26; if (kesz) { kz = 0; cz = l.rz * .9 - (l.z - l.rz * .9) * 4; cx = l.x + Math.sign(cx - l.x) * 10; }
    let da = Math.atan2(cz - l.z + kz * 3, cx - l.x + kx * 3) - l.irany; da = Math.atan2(Math.sin(da), Math.cos(da)); if (v > .35) l.irany += Math.max(-1.9 * dt, Math.min(1.9 * dt, da)) ; if (Math.abs(da) > 1.4) v = Math.min(v, 5.5); l.seb += Math.max(-7 * dt, Math.min(5 * dt, v - l.seb));
    l.x += Math.cos(l.irany) * l.seb * dt + (kesz ? 0 : kx * 1.5 * dt); l.z += Math.sin(l.irany) * l.seb * dt + kz * 1.5 * dt; if (!kesz) { const t = Math.min(1, dt * 7); l.x += Math.max(-.5, Math.min(.5, px * t)); l.z += Math.max(-.5, Math.min(.5, pz * t)); } const part = meder(l.z) + 18.5; if (!mezo && !kesz && l.had === 0 && !c.hid && l.x < part) l.x = part; if (!mezo && !kesz && l.had && l.x < part + 2) l.x = part + 2;
    l.lo = l.seb > 5.4 ? 'vagta' : l.seb > .7 ? 'uget' : 'all'; l.faz += dt * l.ritmus * (l.lo === 'vagta' ? 1.35 + l.seb * .055 : l.lo === 'uget' ? .75 + l.seb * .14 : .4);
    l.emT += dt * l.ritmus; l.varj -= l.mod ? 0 : dt; if (l.mod) return; const lov = l.em === 'lo' || l.em === 'hatra' || l.em === 'dof1' || l.em === 'dof2', K = this.adat[l.tip]!.em.kl;
    if (lov) { const T = K[l.em]![2]; if (l.had === 0 && !l.lott && l.emT > T * .55) { l.lott = true; this.loj(l, ellen); } if (l.emT >= T) { l.em = l.lo; l.varj = .5 + r() * 2.6; } return; }
    if (l.varj <= 0 && ellen.length) { let k: Lovas | null = null, kd = 1e9; for (let i = 0; i < 14; i++) { const e = ellen[Math.floor(r() * ellen.length)]!, d = Math.hypot(e.x - l.x, e.z - l.z); if (d < kd) { kd = d; k = e; } } const tav = l.had ? 7 : 62; l.varj = .4 + r();
      if (k && kd < tav && (mezo || l.x > -16)) { let sz = Math.atan2(k.z - l.z, k.x - l.x) - l.irany; sz = Math.abs(Math.atan2(Math.sin(sz), Math.cos(sz))); if (l.had) { if (sz < 1.1) { l.em = r() < .5 ? 'dof1' : 'dof2'; l.emT = 0; } } else if (sz < .75 || sz > 1.9) { l.em = sz < .75 ? 'lo' : 'hatra'; l.emT = 0; l.lott = false; } } }
    if (l.em !== 'lo' && l.em !== 'hatra' && l.em !== 'dof1' && l.em !== 'dof2') l.em = l.lo;
  }
  private loj(l: Lovas, ellen: Lovas[]): void {
    if (this.nyilak.length > 400) return; const r = this.r; let c: Lovas | null = null, d = 1e9; const a = l.irany + (l.em === 'hatra' ? 2.76 * -1 : 0); for (let i = 0; i < 24; i++) { const e = ellen[Math.floor(r() * ellen.length)]; if (!e) break; const q = Math.hypot(e.x - l.x, e.z - l.z); let s = Math.atan2(e.z - l.z, e.x - l.x) - a; s = Math.abs(Math.atan2(Math.sin(s), Math.cos(s))); if (s < .8 && q < d) { d = q; c = e; } }
    const ir = c ? Math.atan2(c.z - l.z, c.x - l.x) + (r() - .5) * .1 : a + (r() - .5) * .25, t = Math.min(70, c ? d + (r() - .5) * 9 : 45), v = 34, i = t / v; this.nyilak.push({ x: l.x + Math.cos(ir) * .8, y: szint(l.x, l.z) + 2, z: l.z + Math.sin(ir) * .8, vx: Math.cos(ir) * v, vz: Math.sin(ir) * v, vy: 4.9 * i - 1.4 / Math.max(.3, i), t: 0, ideje: 0, cel: c });
  }
  private q = new THREE.Quaternion(); private fel = new THREE.Vector3(0, 1, 0); private le = new THREE.Vector3(0, -1, 0); private hv = new THREE.Vector3(); private sk = new THREE.Vector3(); private mx = new THREE.Matrix4(); private a4 = new THREE.Vector4(); private b4 = new THREE.Vector4();
  private klip(k: Klip, t: number, all: boolean, ki: THREE.Vector4): void { const f = all ? Math.min(k[1] - 1.01, t / k[2] * k[1]) : ((t % 1) + 1) % 1 * k[1], i = Math.floor(f); ki.x = k[0] + i; ki.y = k[0] + (all ? Math.min(k[1] - 1, i + 1) : (i + 1) % k[1]); ki.z = f - i; }
  private kirak(l: Lovas): void {
    const m = this.testek[l.tip]!, D = this.adat[l.tip]!, bukik = l.mod === 2 || (l.halal > 0 && l.mod === 0); if (l.mod === 3) { m.setVisibilityAt(l.id, false); return; } m.setVisibilityAt(l.id, true);
    const el = l.halal > 22 && l.mod !== 1 ? (l.halal - 22) * .16 : 0; this.hv.set(l.x, szint(l.x, l.z) - el, l.z); this.q.setFromAxisAngle(this.fel, Math.PI / 2 - l.irany); this.sk.setScalar(l.meret); m.setMatrixAt(l.id, this.mx.compose(this.hv, this.q, this.sk));
    if (bukik) { this.klip(D.lo.kl[l.halfaj]!, l.emT, true, this.a4); this.klip(D.em.kl[l.halfaj]!, l.emT, true, this.b4); }
    else { this.klip(D.lo.kl[l.lo]!, l.faz, false, this.a4); const k = D.em.kl[l.em]!; this.klip(k, l.em === l.lo ? l.faz : l.emT / k[2], false, this.b4); }
    this.a4.w = l.mod; this.b4.w = l.arny; m.setUniformAt(l.id, 'kLo', this.a4); m.setUniformAt(l.id, 'kEm', this.b4);
  }
  private lathato(): void {
    for (const l of this.lov) this.kirak(l); for (const l of this.holtak) this.kirak(l);
    let n = 0; const ir = new THREE.Vector3(); for (const a of this.nyilak) { if (n >= 420) break; if (a.ideje === 0) ir.set(a.vx, a.vy, a.vz).normalize(); else ir.set(a.vx * 1e4, -44, a.vz * 1e4).normalize(); this.q.setFromUnitVectors(this.le, ir); this.hv.set(a.x, a.y, a.z); this.sk.setScalar(.62); this.nyilM.setMatrixAt(n++, this.mx.compose(this.hv, this.q, this.sk)); } this.nyilM.count = n; this.nyilM.instanceMatrix.needsUpdate = true;
  }
  /** A kamera lassan a harc felé fordul, de a híd felőli oldalon marad. */
  private nx = 0; private kocka = 0;
  private kovet(dt: number): void { if (this.cs) { const t = this.ido, C = this.cs, c = 20 + 7 * sima(0, OSSZE, t) - (C.nyert ? 36 : -30) * sima(TORES - .5, CSATAIDO, t); this.nx += (c - this.nx) * Math.min(1, dt * .9); return; } let x = 0; for (let i = 0; i < 7; i++) x += this.csap[i]!.x / 7; let m = 0; for (let i = 8; i < 16; i++) m += this.csap[i]!.x / 8; const c = Math.min(27, Math.max(-10, x * .62 + m * .38 - 17)); this.nx += (c - this.nx) * Math.min(1, dt * .45); }
  private rajz(dt: number): void {
    const t = this.ido, s = Math.sin(t * .055), c = Math.cos(t * .041); if (dt && dt < .5) this.kovet(dt); const nx = this.nx; if (this.cs) { /* magasról, a hadak felett indul, a porba süllyed, aztán a futók után fordul */ const a = sima(0, OSSZE + 1.2, t), b = sima(TORES, CSATAIDO + 4, t), zs = this.cam.aspect < 1.3 ? 1.35 : 1; this.cam.position.set(nx * .8 + 6 - 10 * a + 8 * b, (19 - 12.4 * a + 6 * b) , (76 - 36 * a + 10 * b) * zs); this.cam.position.y = Math.max(this.cam.position.y, talaj(this.cam.position.x, this.cam.position.z) + 3); this.cam.lookAt(nx + 2, 1.4 + 1.2 * b, -6 - 10 * b); } else { this.cam.position.set(24 + nx * .55 + s * 5, 8.6 + c * 1.4, 47 + c * 3); this.cam.lookAt(nx + s * 2, .9, -2); } if (this.vizek[0]) this.vizek[0].offset.set(t * .008, t * .05);
    this.gl.shadowMap.autoUpdate = false; this.gl.shadowMap.needsUpdate = this.allo || this.kocka++ % 3 === 0; this.gl.info.reset(); this.fut.render(dt); this.haromszog = this.gl.info.render.triangles;
  }
  /** Ha lassú a gép: előbb a fénysugár, aztán a képernyőnél finomabb felbontás, végül a sarokárnyék megy el. A kép ettől éles marad. */
  private fokoz = 0;
  private konnyit(): void { this.fokoz++; if (this.sugar?.enabled) this.sugar.enabled = false; else if (this.gl.getPixelRatio() > 1) this.arany *= .82; else { this.ao.enabled = false; this.fokoz = 9; } }
  meret(w: number, h: number): void { if (!w || !h) return; this.W = w; this.H = h; const p = Math.max(1, Math.min(this.finom ? 2 : 1, devicePixelRatio) * this.arany); this.gl.setPixelRatio(p); this.fut.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1.3 ? 44 : 34; this.cam.updateProjectionMatrix(); if (this.allo && this.keszvan) this.rajz(0); }
  indul(): void {
    if (this.allo) return; const k = (m: number): void => { if (!this.el) return; this.raf = requestAnimationFrame(k); if (!this.keszvan) return; const t = m / 1000; if (!this.kezd) { this.kezd = this.elozo = t; return; } const d = t - this.elozo; this.elozo = t; this.kockak.push(d); this.mert.push(d); if (this.mert.length > 180) this.mert.shift(); if (this.kockak.length > 90) this.kockak.shift(); if (t - this.kezd > 4 && this.kockak.length === 90 && this.fokoz < 9 && this.meres().fps < 42) { this.konnyit(); this.kockak = []; this.meret(this.W, this.H); }
      const dt = Math.min(.06, d); this.lep(dt); this.lathato(); this.resz.update(dt); this.rajz(dt); }; this.raf = requestAnimationFrame(k);
  }
  meres(): { fps: number; haromszog: number; felbontas: number; tatar: number; magyar: number; gazdatlan: number; nyil: number } { const l = this.mert, e = (h: number): number => this.lov.filter((x) => x.had === h && x.mod === 0 && !x.halal).length; return { fps: l.length ? Math.round(l.length / l.reduce((a, b) => a + b, 0)) : 0, haromszog: this.haromszog, felbontas: Math.round(this.gl.getPixelRatio() * 100) / 100, tatar: e(0), magyar: e(1), gazdatlan: this.lov.filter((x) => x.mod === 1).length, nyil: this.nyilak.length }; }
  /** Fejlesztői mérés: mennyi idő megy el számolásra, és mennyi rajzolásra. */
  async koltseg(): Promise<Record<string, number>> { const g = this.gl.getContext(), ki: Record<string, number> = {}, px = new Uint8Array(4), mer = (n: string, f: () => void, k = 8): void => { f(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const t = performance.now(); for (let i = 0; i < k; i++) { f(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } ki[n] = Math.round((performance.now() - t) / k * 10) / 10; }; cancelAnimationFrame(this.raf);
    mer('lep', () => this.lep(1 / 60)); mer('kirak', () => this.lathato()); mer('resz', () => this.resz.update(1 / 60)); mer('minden', () => this.rajz(.016)); const P = this.fut.passes; for (let i = 1; i < P.length - 1; i++) { P[i]!.enabled = false; mer('nelkul_' + P[i]!.constructor.name + i, () => this.rajz(.016)); P[i]!.enabled = true; } this.indul(); return ki; }
  /** Próbához: a jelenet adott pillanatára ugrik. */
  ugrik(mp: number): void { while (this.ido < mp) this.lep(1 / 30); this.lathato(); }
  bezar(): void { this.el = false; cancelAnimationFrame(this.raf); this.sc.traverse((x) => { const m = x as THREE.Mesh; m.geometry?.dispose(); for (const a of [m.material].flat()) a?.dispose(); }); for (const t of this.testek) t.dispose(); this.fut.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
