// SPDX-License-Identifier: AGPL-3.0-only
/** A tábla: valódi domborzat, tartományok a birtokos színével. Csak mutat, szabályt nem dönt el. A bábuk és feliratok külön rétegben ülnek fölötte (Reteg.tsx), ezért mindig élesek. */
import * as THREE from 'three';
import { BatchedRenderer, CircleEmitter, ColorOverLife, ColorRange, ConstantValue, Gradient, IntervalValue, ParticleSystem, PiecewiseBezier, Bezier, RenderMode, RotationOverLife, SizeOverLife, Vector3 as Q3, Vector4 as Q4 } from 'three.quarks';
import racs from '../../../adatok/racs_1241.json';
import VONAL from '../../../adatok/vonalak_1241.json';
import { TARTOMANYOK } from '../../../motor/k1241/adat';
import { KONNYU, UT } from '../ut';
import { arnyek, kepes, type Kozos, type Szal } from './noveny';
import { feny, tagas, type Evszak, type Feny } from './fenyek';

const { w: W, h: H, l0: L0, l1: L1, b0: B0, b1: B1 } = racs, KX = .68, CX = 20.4, CY = 47, HW = 1100, HH = 528, HS = 1 / 5600;
const wx = (l: number): number => (l - CX) * KX, wz = (b: number): number => CY - b;
/** `orszag`: 0 a Magyar Királyság; ahol két különböző ország találkozik, ott vastag a határ. */
export interface Mezo { szin: string; bel: boolean; orszag: number; hatalom: boolean; /** 1 választható, 2 kijelölt, 3 ide léphet, 4 ellenség, 5 nem mehet, 6 több kör */ jel: 0 | 1 | 2 | 3 | 4 | 5 | 6; dult: number; sotet: boolean }
export interface TablaAdat { mezok: Mezo[]; tel: number; hideg: number; jeg: boolean; evszak: Evszak; felvonas: 1 | 2 | 3; halad: number; ho: number; /** Hány százalék él még otthon: ennyi falu áll. */ nep: number[]; fust: [number, number, number][]; tuz: [number, number][]; or: [number, number, boolean][]; /** Külpolitikai nézet: a viszony színe erősebb. */ diplo?: boolean }
/** Hol sűrűbbek az éjjeli fények: tartomány, hely, súly. */
const TARTOMANYOK_FENY = TARTOMANYOK.flatMap((t, p): [number, number, number, number][] => (t.bel || t.birtokos || t.nepsuly ? [[p, t.lon, t.lat, t.bel ? t.nepsuly : 3]] : []));
const cella = ((): Uint8Array => { const o = new Uint8Array(W * H); let k = 0; const s = racs.futam; for (let i = 0; i < s.length; i += 2) { o.fill(s[i]!, k, k + s[i + 1]!); k += s[i + 1]!; } return o; })();
const simul = (a: number, b: number, dt: number, v: number): number => a + (b - a) * (1 - Math.exp(-dt * v));
const kep = async (f: string, szin: boolean): Promise<THREE.Texture> => { const t = await new THREE.TextureLoader().loadAsync(UT(`terkep/t41_${f}.webp`)); if (szin) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const ZAJ = `uniform sampler2D tN;
// Előre kiszámolt zaj: R egy réteg, G négy réteg összege. Egy olvasás a sok számolás helyett.
float n2(vec2 p){return texture2D(tN,p/64.).r;}
float f2(vec2 p){return texture2D(tN,p/64.).g;}`;
/** Közös utolsó simítás a földön, a fákon és a falvakon: évszak, felvonás, köd, kiemelt hely. */
const HANG = `uniform float uSat,uKont,uKod,uEj,uT,uFokR,uFokA;uniform vec3 uTon,uKodSz,uFok;
vec3 hang(vec3 c,vec3 w){float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uSat);{float p=mix(.17,.04,uEj),m=max(l,.002);c*=max((m-p)*uKont+p,m*.35)/m;}c*=uTon;
 float mely=smoothstep(.13,.0,w.y),k=f2(w.xz*1.15+vec2(uT*.021,uT*.008))*.65+f2(w.xz*3.1-vec2(uT*.03,-uT*.012))*.35;
 float kod=uKod*(.22+.78*mely)*smoothstep(.50,.80,k);c=mix(c,uKodSz*(1.-uEj*.86),clamp(kod*.6,0.,.24));
 float d=length(w.xz-uFok.xy);c*=mix(1.,mix(uFokA,max(uFokA,.62),uEj)+.95*smoothstep(uFokR,uFokR*.0625,d),uFok.z);return c;}`;
/** Ismétlődő zajkép: 512×512, 64 egységnyi mintával. */
function zajkep(): THREE.DataTexture {
  const N = 512, d = new Uint8Array(N * N * 4), h = new Float32Array(64 * 64); let r = 91; for (let i = 0; i < h.length; i++) h[i] = (r = r * 16807 % 2147483647) / 2147483647;
  const n = (x: number, y: number, m: number): number => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p: number, s: number): number => h[(((s % m) + m) % m) * 64 % 4096 + ((p % m) + m) % m]!; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / 8, v = y / 8, k = (y * N + x) * 4; d[k] = n(u, v, 64) * 255; d[k + 1] = (n(u, v, 64) * .5 + n(u * 2 + 17, v * 2 + 9, 64) * .26 + n(u * 4 + 5, v * 4 + 31, 64) * .15 + n(u * 8 + 3, v * 8 + 7, 64) * .09) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class Tabla {
  private gl: THREE.WebGLRenderer; private S = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(28, 1.6, .2, 90);
  private pal = new THREE.DataTexture(new Uint8Array(64 * 2 * 4), 64, 2, THREE.RGBAFormat); private mag!: Uint16Array;
  private u = { tP: { value: null as THREE.Texture | null }, tI: { value: null as THREE.Texture | null }, tM: { value: null as THREE.Texture | null }, tH: { value: null as THREE.Texture | null }, uAtl: { value: [] as THREE.Vector3[] }, tT: { value: null as THREE.Texture | null }, uDip: { value: 0 }, uBirt: { value: 0 }, uT: { value: 0 }, uTel: { value: 0 }, uHideg: { value: 0 }, uJeg: { value: 0 }, uPx: { value: .004 }, uArany: { value: 0 }, uZold: { value: 0 }, uFelho: { value: 1 }, uNap: { value: new THREE.Vector3(-6, 7, -4) }, uNapSz: { value: new THREE.Color() } };
  private hu = { tN: { value: zajkep() }, uT: this.u.uT, uSat: { value: 1 }, uKont: { value: 1 }, uKod: { value: 0 }, uEj: { value: 0 }, uTon: { value: new THREE.Vector3(1, 1, 1) }, uKodSz: { value: new THREE.Color('#dddddd') }, uFok: { value: new THREE.Vector3() }, uFokR: { value: 2.4 }, uFokA: { value: .26 } };
  /** Hol tart a fény, és hová tart: minden változás lassan úszik át. */
  private f: Feny = feny('osz', 1); private fc: Feny = feny('osz', 1); private hc = { tel: 0, hideg: 0, jeg: 0, ho: 0, ejj: 0, fok: 0 }; private ho!: THREE.Points; private varosf!: THREE.Points; private vf: [number, number][] = []; private eg = new THREE.HemisphereLight('#cfdcea', '#6b5f4c', 1.55); private arnyKell = 2; private lomb!: THREE.InstancedMesh; private lombm: number[] = []; private maszk!: Uint8ClampedArray; private fkozos!: Kozos; private kopas = 0; private lombero = .3; private szinc: [THREE.Color, THREE.Color] = [new THREE.Color(), new THREE.Color()];
  private resz = new BatchedRenderer(); private fustok = new Map<string, ParticleSystem[]>(); private sprite!: { fust: THREE.Material; lang: THREE.Material; fenyk: THREE.Material };
  private fak!: THREE.InstancedMesh; private nad!: THREE.InstancedMesh; private hazak!: THREE.InstancedMesh; private fam: number[] = []; private falu: [number, number][] = []; private nap!: THREE.DirectionalLight; private or: THREE.Points; private pu = { t: { value: 0 }, m: { value: 1 } };
  private X = 0; private Z = 0; private T = 13; private cX = 0; private cZ = -.2; private cT = 15; private el = 0; private cEl = 0; private w = 1; private h = 1; private raf = 0; private tick = 0; private elozo = 0; private piszkos = 90; private volt = false; private v3 = new THREE.Vector3();
  /** A bábuk és feliratok rétege minden kirajzolt képnél megkapja a szót. */
  rajzolt: () => void = () => undefined; /** A kis térkép kerete figyeli. */ private figyelok = new Set<() => void>(); /** Szól, ha a kamera mozdult; az első hívás azonnali. */ figyel(f: () => void): () => void { this.figyelok.add(f); f(); return () => { this.figyelok.delete(f); }; } readonly kiterjedes = [L0, L1, B0, B1] as const; lent = 0; private cEy = 0; allo = false; bal = 0; jobb = 0;
  constructor(cv: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); this.gl.toneMapping = THREE.NoToneMapping; this.S.background = new THREE.Color('#0d1114');
    this.pal.minFilter = this.pal.magFilter = THREE.NearestFilter; this.u.tP.value = this.pal;
    const pont = (add: boolean, frag: string, moz: string): THREE.Points => new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.pu, vertexShader: `attribute float a;uniform float t,m;varying float k,s;void main(){s=a;k=fract(t*.06+a);vec3 p=position;${moz}vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize*=m/-q.z;}`, fragmentShader: `uniform float t;varying float k,s;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;if(d>1.)discard;${frag}}` }));
    // őrtüzek a parton és a hágókon; ahol rés van, pirosan lobognak (a > 1)
    this.or = pont(true, 'float f=.78+.22*sin(t*(4.+fract(s)*4.)+s*50.);gl_FragColor=vec4(s>1.?vec3(1.,.16,.08):vec3(1.,.74,.30),1.)*pow(1.-d,2.4)*f*.95;', 'gl_PointSize=a>1.?.26:.16;');
    this.or.frustumCulled = false; this.or.renderOrder = 2; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
  }
  hAt(l: number, b: number): number { const i = Math.round((l - L0) / (L1 - L0) * (HW - 1)), j = Math.round((B1 - b) / (B1 - B0) * (HH - 1)); return i < 0 || j < 0 || i >= HW || j >= HH ? 0 : Math.max(0, this.mag[j * HW + i]! - 3000) * HS; }
  async tolt(): Promise<void> {
    const [szin, normal, maszk, hatar, fsz, fir, tid, talaj, m] = await Promise.all([kep('szin', true), kep('normal', false), kep('maszk', false), kep('hatar', false), kep('fak', true), kep('fakn', false), new THREE.TextureLoader().loadAsync(UT('terkep/t41_id.png')), new THREE.ImageLoader().loadAsync(UT('terkep/t41_talaj.webp')), fetch(UT('terkep/t41_magas.bin')).then((r) => { if (!r.ok) throw new Error('Hiányzik a térkép domborzata.'); return r.arrayBuffer(); })]);
    this.mag = new Uint16Array(m); this.u.tM.value = maszk;
    if (KONNYU) tid.format = THREE.RedFormat; tid.minFilter = tid.magFilter = THREE.NearestFilter; tid.generateMipmaps = false; tid.unpackAlignment = 1; this.u.tI.value = tid; this.azon = tid.image as HTMLImageElement; this.u.tH.value = hatar; for (const x of [fsz, fir]) { x.premultiplyAlpha = true; x.anisotropy = 4; x.needsUpdate = true; }
    { const c = document.createElement('canvas'), N = talaj.width; c.width = N; c.height = N * 6; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(talaj, 0, 0); const r = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, N, N * 6).data.buffer), N, N, 6); r.colorSpace = THREE.SRGBColorSpace; r.wrapS = r.wrapT = THREE.RepeatWrapping; r.magFilter = THREE.LinearFilter; r.minFilter = THREE.LinearMipmapLinearFilter; r.generateMipmaps = true; r.anisotropy = 2; r.needsUpdate = true; this.u.tT.value = r; { const kp = r.image.data as Uint8Array, lin = Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r); this.u.uAtl.value = Array.from({ length: 6 }, (_, e) => { const v = new THREE.Vector3(); let n = 0; for (let i = e * N * N * 4; i < (e + 1) * N * N * 4; i += 28) { v.x += lin[kp[i]!]!; v.y += lin[kp[i + 1]!]!; v.z += lin[kp[i + 2]!]!; n++; } return v.divideScalar(n); }); } c.width = W; c.height = H; g.drawImage(maszk.image as HTMLImageElement, 0, 0, W, H); this.maszk = g.getImageData(0, 0, W, H).data; }
    this.fkozos = { zaj: ZAJ, hang: HANG, be: this.hu, ido: { uTel: this.u.uTel, uNap: this.u.uNap, uKop: { value: 0 }, uLomb: { value: .3 }, tP: this.u.tP, tI: this.u.tI, uTb: { value: new THREE.Vector4(CX, (L1 - L0) * KX, CY - B0, B1 - B0) }, uL: { value: (CX - L0) * KX } }, szin: fsz, irany: fir };
    // feleannyi osztás irányonként: a kis egyenetlenséget a felületi irányok képe adja; a képpontnyi háromszögek négyszer annyi árnyalást kérnének
    const RW = (HW - 1) >> 1, RH = (HH - 1) >> 1, g = new THREE.PlaneGeometry((L1 - L0) * KX, B1 - B0, RW, RH); g.rotateX(-Math.PI / 2); g.translate(((L0 + L1) / 2 - CX) * KX, 0, CY - (B0 + B1) / 2);
    const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const j = Math.round(Math.floor(i / (RW + 1)) * (HH - 1) / RH) * HW + Math.round(i % (RW + 1) * (HW - 1) / RW); p.setY(i, Math.max((this.mag[j]! - 3000) * HS, 0)); } g.computeVertexNormals();
    szin.anisotropy = normal.anisotropy = maszk.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map: szin, normalMap: normal, normalScale: new THREE.Vector2(1.12, 1.12) });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, this.hu); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = `varying vec3 vW;uniform sampler2D tP,tI,tM,tH;uniform highp sampler2DArray tT;uniform vec3 uAtl[6];uniform float uDip,uBirt;float gDet=.5,gSz=1.;uniform float uTel,uHideg,uPx,uJeg,uArany,uZold,uFelho;uniform vec3 uNap,uNapSz;float gViz=0.,gJeg=0.;\n${ZAJ}\n${HANG}
        // jégtáblák: a két legközelebbi középpont távolságának különbsége adja a repedést
        vec2 jt(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(n2((i+g)*7.31),n2((i+g).yx*5.17+3.));vec2 q=g+o-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(b)-sqrt(a),n2(i*3.7));}
        float ker(vec2 u){return floor(texture2D(tI,u).r*255.+.5);}
        // ismétlődés nélküli talaj: két eltolt minta, zaj szerint keverve
        vec3 ta1(float l,vec2 p){float k=n2(p*3.1+l*7.)*6.,i=floor(k),f=k-i;vec2 x=dFdx(p),y=dFdy(p);vec3 a=textureGrad(tT,vec3(p+sin(vec2(3.,7.)*(i+l)),l),x,y).rgb;if(f<.05)return a;vec3 b=textureGrad(tT,vec3(p+sin(vec2(3.,7.)*(i+1.+l)),l),x,y).rgb;return mix(a,b,smoothstep(.2,.8,f-.6*dot(a-b,vec3(1.))));}
        vec3 ta(float l,vec2 p){vec3 m=uAtl[int(l)];vec2 q=mat2(.8,.6,-.6,.8)*p*.23+.37;vec3 a=ta1(l,p*.95),b=textureGrad(tT,vec3(q,l),dFdx(q),dFdy(q)).rgb;return a*mix(vec3(1.),b/m,.85);}
        float lum0(vec3 c){return dot(c,vec3(.3,.6,.1));}
        vec4 pal(float i,float s){return texture2D(tP,vec2((i+.5)/64.,(s+.5)/2.));}\n` + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 uv=vMapUv;vec3 mk=texture2D(tM,uv).rgb;float viz=smoothstep(.35,.65,mk.r),foly=smoothstep(.12,.55,mk.g)*(1.-viz);vec3 a=texture2D(map,uv).rgb;float mt=max(vW.y,0.)/${HS.toFixed(7)};
        float nz=f2(vW.xz*9.),fin=n2(vW.xz*70.);a*=.92+.16*nz;a=pow(a,vec3(.86))*1.12;
        // valódi talaj: rét, száraz fű, szántó, erdőalj, szikla; a térkép saját színe csak az alaphangot adja
        {vec3 nr=texture2D(normalMap,uv).xyz*2.-1.;float lejt=1.-nr.z,wK=(1.-viz)*clamp(smoothstep(.10,.34,lejt+(nz-.5)*.12)*smoothstep(350.,900.,mt)+smoothstep(1500.,2100.,mt+(nz-.5)*500.),0.,1.),wE=smoothstep(.22,.62,mk.b)*(1.-wK);
         float sz=smoothstep(.42,.58,f2(vW.xz*3.7+5.)+.12*smoothstep(3.,8.,vW.x)),si=(1.-smoothstep(170.,420.,mt)),wF=si*smoothstep(.53,.57,f2(vW.xz*4.1+31.))*(1.-smoothstep(.10,.3,mk.b))*(1.-foly);vec2 p=vW.xz;vec3 tt=vec3(0.);float w0=(1.-wK)*(1.-wE);
         if(w0>.01){vec3 f=vec3(0.);if(sz<.99)f+=ta(0.,p)*vec3(.62,.60,.60)*(1.-sz);if(sz>.01)f+=ta(1.,p)*vec3(.92,.90,1.0)*sz;
          if(wF>.01){vec2 c=p*10.;vec2 i=floor(c),g=c-i;float a1=9.,b1=9.,r=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 e=vec2(x,y),o=vec2(n2((i+e)*7.31),n2((i+e).yx*5.17+3.)),q=e+o-g;float d=dot(q,q);if(d<a1){b1=a1;a1=d;r=n2((i+e)*3.7+1.);}else if(d<b1)b1=d;}
           float an=r*9.;vec3 t0=textureGrad(tT,vec3(mat2(cos(an),sin(an),-sin(an),cos(an))*p*2.6,2.),dFdx(p)*1.3,dFdy(p)*1.3).rgb;vec3 ku=r<.42?mix(vec3(1.,.92,.80),vec3(2.5,1.95,.85),uArany):r<.56?vec3(.75,.98,.42):vec3(1.05,.95,.88);t0*=ku;t0*=mix(.74,1.,smoothstep(.01,.07,sqrt(b1)-sqrt(a1)));f=mix(f,t0*1.05,wF*.9);}
          tt+=f*w0;}
         if(wE>.01)tt+=ta(3.,p)*vec3(.26,.33,.20)*wE;if(wK>.01)tt+=ta(4.,p*1.3)*vec3(.92,.90,.90)*wK;
         tt=mix(vec3(dot(tt,vec3(.3,.59,.11))),tt,.80);gDet=dot(tt,vec3(.3,.59,.11));a=mix(mix(tt*(.62+dot(a,vec3(.3,.6,.1))*2.2),a*(.55+gDet*2.6),.22),a,viz);}
        float id=ker(uv);vec4 c1=pal(id,1.);vec3 ht=texture2D(tH,uv).rgb*${(72*12/2112).toFixed(5)};float cp=uPx/1.5,elt=1.-smoothstep(cp*1.4,cp*2.6,ht.g);
        vec4 c0=pal(id,0.);float lum=dot(a,vec3(.3,.6,.1)),bel=step(.99,c1.g),jel=c1.r*255.;
        // évszak: érő gabona nyáron, friss zöld tavasszal, aztán hó és hideg fény
        float sik=(1.-smoothstep(180.,520.,mt))*(1.-viz),tab=smoothstep(.40,.60,f2(vW.xz*5.3+11.));a=mix(a,vec3(.70,.53,.20)*(.62+lum0(a)*1.5),uArany*sik*tab*.16);a=mix(a,vec3(.36,.47,.17)*(.6+lum0(a)*1.7),uZold*(1.-smoothstep(500.,1300.,mt))*(1.-viz)*(.12+.22*tab));
        float ho=smoothstep(1500.-uTel*1250.,2000.-uTel*900.,mt+(nz-.5)*700.);a=mix(a,mix(vec3(lum),a,.55)*vec3(.96,.98,1.02),uHideg*.55);{float hk=max(ho,uTel*.92*smoothstep(.24,.44,nz+(.12-gDet)*.9))*(1.-viz);if(hk>.01){vec3 hs=textureGrad(tT,vec3(vW.xz*1.1,5.),dFdx(vW.xz),dFdy(vW.xz)).rgb;a=mix(a,hs*vec3(.97,1.,1.05)*(1.42+.24*(nz-.5)),hk*mix(1.,.72,smoothstep(.3,.7,mk.b)));gDet=mix(gDet,hs.g*.3,hk);}}
        lum=dot(a,vec3(.3,.6,.1));vec3 szn=mix(vec3(dot(c0.rgb,vec3(.3,.59,.11))),c0.rgb,.86);vec3 sz=szn*(.42+lum*1.75);sz=mix(sz,sz*.45+a*.68,uTel*.7);{float be=bel>.5?.22+.72*smoothstep(.13,0.,ht.g)+.35*smoothstep(.40,0.,ht.r):.42+1.15*smoothstep(.38,0.,ht.r);be=mix(be,1.65,uDip*(1.-bel));be=mix(be,1.75,uBirt*bel);a=mix(a,sz,clamp(c0.a*be,0.,.86)*(1.-viz)*(1.-.35*foly));}
        // feldúlt föld: korom és hamu
        float du=c1.b*3.;float seb=smoothstep(.62-.13*du,.72,f2(vW.xz*6.+3.));a=mix(a,vec3(.085,.075,.07)*(.6+nz),clamp(seb*step(.5,du)*(.45+.18*du),0.,.88)*(1.-viz));
        // víz: mélyebb közép, világosabb part; a csillogás a fényszámítás után jön rá
        a=mix(a,mix(vec3(.05,.15,.22),vec3(.10,.27,.33),smoothstep(.78,1.,mk.r))*(.85+.35*n2(vW.xz*7.+uT*.05)),viz);{float fo2=smoothstep(.62,.86,mk.g);a=mix(a,mix(mix(vec3(.07,.19,.27),vec3(.10,.22,.30),uHideg),mix(vec3(.13,.36,.50),vec3(.20,.38,.50),uHideg),fo2),foly*.94);}
        if(uJeg>.01&&foly>.02){vec2 j=jt(vW.xz*62.+vec2(uT*.012,uT*.03));float tabla=smoothstep(.05,.13,j.x)*step(.10+.9*(1.-uJeg),j.y+.02);float tav=smoothstep(.0012,.0032,uPx);vec3 jg=mix(mix(vec3(.07,.14,.20),vec3(.74,.82,.90)*(.78+.3*j.y+.12*fin),tabla),vec3(.46,.72,.90)*(.94+.10*n2(vW.xz*9.)),tav);a=mix(a,jg,min(1.,foly*1.25)*uJeg);gJeg=mix(tabla,1.,tav)*uJeg;}
        /* télen sötét part fogja közre a jeget, különben beleveszne a hóba */ {float pt=smoothstep(.03,.22,foly)*(1.-smoothstep(.45,.85,foly));a=mix(a,vec3(.03,.07,.12),pt*uTel*.85);}
        gViz=max(viz,foly)*(1.-gJeg*.85);
        a*=mix(.80,1.,bel);if(c1.a<.5)a*=.62;
        if(jel>.5&&jel<1.5)a=mix(a,vec3(.93,.88,.78),.13);if(jel>1.5&&jel<2.5)a=mix(a*1.18,vec3(.93,.88,.78),.10); // a kijelölt föld megtartja a birtokosa színét, csak a kerete más
        if(jel>2.5){float lj=lum0(a);vec3 cs=jel<3.5?vec3(.20,.50,.20):jel<4.5?vec3(.62,.10,.06):jel<5.5?vec3(.22,.21,.20):vec3(.32,.47,.28);a=mix(a,cs*(.45+lj*1.9),jel<3.5?.52:jel<4.5?.56:jel<5.5?.62:.34);}
        a=mix(a,vec3(.04,.028,.02),elt*bel*(1.-viz)*(1.-foly)*.62);
        if(jel>.5&&jel<2.5)a=mix(a,vec3(.018,.010,.006),(1.-smoothstep(cp*(jel>1.5?3.4:1.8),cp*(jel>1.5?4.6:2.8),ht.g))*(jel>1.5?.96:.8));if(jel>2.5&&jel<4.5||jel>5.5)a=mix(a,jel<3.5?vec3(.62,.86,.50):jel<4.5?vec3(.95,.34,.22):vec3(.55,.70,.46),(1.-smoothstep(cp*2.,cp*3.2,ht.g))*(jel>5.5?.5:.9));
        // felhők árnyéka vonul át
        {vec2 q=vW.xz*.55+vec2(uT*.020,uT*.008);float fe=smoothstep(.44,.66,f2(q)*.72+f2(q*2.7+5.)*.28);a*=1.-.34*uFelho*fe;gViz*=1.-.7*fe;}
        // a tábla széle sötétbe fut, kelet felé jobban
        float sx=smoothstep(.0,.10,uv.x)*(1.-smoothstep(.80,.99,uv.x)),sy=smoothstep(.0,.10,uv.y)*(1.-smoothstep(.90,1.,uv.y));a*=sx*sy;gSz=sx*sy;
        diffuseColor.rgb=a;`).replace('#include <opaque_fragment>', `
        if(gViz>.02){vec3 n1=normalize(uNap),V=normalize(cameraPosition-vW);float fi=clamp(.011/uPx,.15,1.);vec2 p=vW.xz*46.,o=vec2(uT*.42,uT*.27);
          vec2 g=vec2(n2(p+o+vec2(.35,0.))-n2(p+o),n2(p+o+vec2(0.,.35))-n2(p+o))*1.5+vec2(n2(p*2.7-o*1.6+vec2(.35,0.))-n2(p*2.7-o*1.6),n2(p*2.7-o*1.6+vec2(0.,.35))-n2(p*2.7-o*1.6))*1.1*fi;
          vec3 N=normalize(vec3(-g.x,1.,-g.y)),Hh=normalize(n1+V);float fr=.05+.6*pow(1.-max(dot(N,V),0.),3.),sp=pow(max(dot(N,Hh),0.),260.)*mix(.6,.26,foly)+pow(max(dot(N,Hh),0.),22.)*.2;
          outgoingLight+=gViz*(uNapSz*sp*(1.-uEj*.6)+vec3(.50,.62,.72)*fr*.5*(1.-uEj*.8));}
        outgoingLight=hang(outgoingLight,vW);
        // országhatár: tintavonal, mellette a táj egy árnyalattal világosabb, mint a megkapart pergamen; a Magyar Királyságé erősebb
        {vec3 ht=texture2D(tH,vMapUv).rgb*${(72*12/2112).toFixed(5)};float cp=uPx/1.5,m=1.-smoothstep(cp*3.,cp*9.,ht.b),sz=(1.-smoothstep(.35,.65,texture2D(tM,vMapUv).r))*gSz,v=mix(.9,1.7,m),k=mix(5.,11.,m);
         outgoingLight=mix(outgoingLight,outgoingLight*1.35+vec3(.055,.052,.046)*(1.-uEj*.6),(1.-smoothstep(cp*v,cp*k,ht.r))*sz*mix(.45,.8,m));outgoingLight=mix(outgoingLight,vec3(.030,.016,.010),(1.-smoothstep(cp*(v-.5),cp*(v+.5),ht.r))*sz*.95);}
        #include <opaque_fragment>`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,gViz*.92));gDet=mix(gDet,.5,gViz);
        {vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition);float D=dot(X,cross(Y,normal));vec3 G=sign(D)*(dFdx(gDet)*cross(Y,normal)+dFdy(gDet)*cross(normal,X))*uPx*2.2;normal=normalize(abs(D)*normal-G);}`);
    };
    const f = new THREE.Mesh(g, mat); f.castShadow = f.receiveShadow = true; this.S.add(f, this.or); this.novenyek(); const n = this.nap = new THREE.DirectionalLight('#fff0d4', 2.7); n.castShadow = true; n.shadow.mapSize.setScalar(!KONNYU && this.gl.capabilities.maxTextureSize >= 8192 ? 4096 : 2048); n.shadow.bias = -.0004; n.shadow.normalBias = .006; const kn = n.shadow.camera; kn.left = -9; kn.right = 9.6; kn.top = 6.4; kn.bottom = -6.4; kn.near = 1; kn.far = 34; this.S.add(n, n.target, this.eg);
    await this.reszecskek(); this.hoesik(); this.fenyel(1);
    this.raf = requestAnimationFrame(this.kor);
  }
  /** Erdő a hegyeken, nád a Tisza mentén, falvak a tartományokban. Rajzos jelzés, nem pontos helyek; várra, vízre nem kerül. */
  private novenyek(): void {
    let r = 77; const ve = (): number => (r = r * 16807 % 2147483647) / 2147483647, mt = (l: number, b: number): number => this.hAt(l, b) / HS, zaj = (l: number, b: number): number => Math.sin(l * 3.1 + Math.sin(b * 2.3) * 2) * Math.cos(b * 4.1 + Math.sin(l * 1.7) * 2) * .5 + .5, id = (l: number, b: number): number => cella[Math.floor((B1 - b) / (B1 - B0) * H) * W + Math.floor((l - L0) / (L1 - L0) * W)] ?? 0;
    const M = this.maszk, mk = (l: number, b: number, c: number): number => M[(Math.min(H - 1, Math.floor((B1 - b) / (B1 - B0) * H)) * W + Math.min(W - 1, Math.floor((l - L0) / (L1 - L0) * W))) * 4 + c]! / 255, oid = (l: number, b: number): number => { const x = id(l, b); return !x ? 0 : TARTOMANYOK[x - 1]!.bel ? 1 : x + 1; };
    // a határok mentén, a vizeken és a várak körül nem nő fa, hogy olvasható maradjon a térkép
    const szabad = (l: number, b: number): boolean => { const o = oid(l, b); if (mk(l, b, 0) > .12 || mk(l, b, 1) > .25) return false; for (const [x, y] of [[.05, 0], [-.05, 0], [0, .035], [0, -.035]] as const) if (oid(l + x, b + y) !== o) return false; return !TARTOMANYOK.some((t) => Math.hypot((t.lon - l) * KX, t.lat - b) < .06); };
    const be = (l: Szal[], mi: 'fa' | 'lomb' | 'haz'): THREE.InstancedMesh => { const x = kepes(l, mi, this.fkozos), y = arnyek(l, mi); if (mi === 'lomb') this.lombArny = y; this.S.add(x, y); return x; };
    const fa: Szal[] = [], lo: Szal[] = []; for (let i = 0; i < 330000 && fa.length + lo.length < 58000; i++) { const l = 11 + ve() * 20, b = 41.8 + ve() * 10.4, h = mt(l, b), e = mk(l, b, 2), x = ve(), y = ve(), z = ve(); if (h < 20 || h > 1700 || x > (e > .3 ? .12 + e * .8 : h < 420 && zaj(l * 3, b * 3) > .80 ? .10 : .008)) continue; if (!szabad(l, b)) continue; const g = { x: wx(l), y: this.hAt(l, b), z: wz(b) }; if (h > 900 - y * 520) { fa.push({ ...g, mag: .042 + z * z * .036, sor: 0, oszlop: Math.floor(ve() * 16) }); this.fam.push(h); } else { lo.push({ ...g, mag: .028 + z * z * .028, sor: 1, oszlop: Math.floor(ve() * 16), kuszob: ve() }); this.lombm.push(h); } }
    this.fak = be(fa, 'fa'); this.lomb = be(lo, 'lomb');
    const nad: Szal[] = []; for (const [l, b] of VONAL.tisza as unknown as [number, number, number][]) for (let i = 0; i < 9; i++) { const a = l + (ve() - .5) * .30, c = b + (ve() - .5) * .20; if (mt(a, c) < 140 && zaj(a * 2, c * 2) > .42 && mk(a, c, 1) < .4) nad.push({ x: wx(a), y: this.hAt(a, c), z: wz(c), mag: .016 + ve() * .010, sor: 4, oszlop: 4 + Math.floor(ve() * 4) }); } this.nad = be(nad, 'haz');
    const haz: [number, number, number][] = [], hk: Szal[] = [], hany = new Map<number, number>(); for (let i = 0; i < 9000; i++) { const l = 14 + ve() * 13, b = 44.4 + ve() * 5.2, p = id(l, b); if (!p || p > 25 || mt(l, b) > 520 || mt(l, b) < 20 || !szabad(l, b)) continue; const n = hany.get(p) ?? 0; if (n >= 10) continue; hany.set(p, n + 1); for (let j = 0; j < 6; j++) { const t = j === 0 && n % 3 === 0, a = t ? l : l + Math.cos(j * 1.26 + n) * (.034 + ve() * .03), c = t ? b : b + Math.sin(j * 1.26 + n) * (.022 + ve() * .018); haz.push([a, c, 1]); hk.push({ x: wx(a), y: this.hAt(a, c), z: wz(c), mag: t ? .034 : .0165 + ve() * .005, sor: t ? 4 : 3, oszlop: Math.floor(ve() * (t ? 4 : 16)) }); this.falu.push([p - 1, n]); } } this.hazak = be(hk, 'haz');
    // éjjel fénylő települések: minden ház egy ablakfény, a székhely körül sűrűbben
    const x: number[] = [], s: number[] = []; const fe = (l: number, b: number, p: number, n: number, e: number): void => { x.push(wx(l), this.hAt(l, b) + .012, wz(b)); s.push(e); this.vf.push([p, n]); }; haz.forEach(([l, b], i) => fe(l + .012, b, this.falu[i]![0], this.falu[i]![1], .35 + ve() * .4)); TARTOMANYOK_FENY.forEach(([p, l, b, n]) => { for (let i = 0; i < n * 7; i++) { const a = ve() * 6.28, r = Math.pow(ve(), .7) * .085; fe(l + Math.cos(a) * r / KX, b + Math.sin(a) * r, p, -1, .5 + ve() * .5); } });
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(x, 3)); vg.setAttribute('a', new THREE.Float32BufferAttribute(s, 1)); vg.setAttribute('el', new THREE.Float32BufferAttribute(new Float32Array(s.length).fill(1), 1));
    this.varosf = new THREE.Points(vg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.pu, uEj: this.hu.uEj }, vertexShader: 'attribute float a,el;uniform float t,m,uEj;varying float e;void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;e=el*uEj*(.82+.18*sin(t*(1.5+a*5.)+a*90.))*a;gl_PointSize=max(3.,.085*m/-q.z);}', fragmentShader: 'varying float e;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||e<.01)discard;gl_FragColor=vec4(vec3(1.,.63,.26)*(pow(1.-d,3.)*.62+smoothstep(.17,.04,d)*1.5)*e,1.);}' })); this.varosf.frustumCulled = false; this.varosf.renderOrder = 3; this.S.add(this.varosf);
  }
  private async reszecskek(): Promise<void> {
    const be = async (n: string): Promise<THREE.Texture> => { const t = await new THREE.TextureLoader().loadAsync(UT(`3d/${n}.webp`)); t.colorSpace = THREE.SRGBColorSpace; return t; }, [fu, la] = await Promise.all([be('r_smoke_256a'), be('r_flame')]);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const al = { transparent: true, depthWrite: false }; this.sprite = { fust: new THREE.MeshBasicMaterial({ ...al, map: fu }), lang: new THREE.MeshBasicMaterial({ ...al, map: la, blending: THREE.AdditiveBlending }), fenyk: new THREE.MeshBasicMaterial({ ...al, map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending }) }; this.resz.renderOrder = 4; this.S.add(this.resz);
  }
  /** Füstoszlop, tűz vagy tábortűz a térkép egy pontján (three.quarks). */
  private forras(l: number, b: number, mi: 'falu' | 'tabor', m: number): ParticleSystem[] {
    const x = wx(l), z = wz(b), y = this.hAt(l, b), sz = (c: string, a: number): Q4 => { const k = new THREE.Color(c); return new Q4(k.r, k.g, k.b, a); }, nov = (a: number, e: number): SizeOverLife => new SizeOverLife(new PiecewiseBezier([[new Bezier(a, a + (e - a) * .5, e * .92, e), 0]])), hal = (be: number): ColorOverLife => new ColorOverLife(new Gradient([[new Q3(1, 1, 1), 0]], [[0, 0], [1, be], [.55, .55], [0, 1]])), ad = (p: ParticleSystem, h: number): ParticleSystem => { p.emitter.position.set(x, y + h, z); p.emitter.rotation.x = -Math.PI / 2 + .42; p.emitter.rotation.y = .3; this.S.add(p.emitter); this.resz.addSystem(p); tagas(this.resz); return p; };
    const kozos = { looping: true, prewarm: true, worldSpace: true, renderMode: RenderMode.BillBoard } as const, kor = (r: number): CircleEmitter => new CircleEmitter({ radius: r, thickness: 1, arc: Math.PI * 2 }), falu = mi === 'falu';
    return [
      ad(new ParticleSystem({ ...kozos, duration: 6, shape: new CircleEmitter({ radius: .012, thickness: 1, arc: Math.PI * 2 }), startLife: new IntervalValue(falu ? 6 : 3, falu ? 10 : 5), startSpeed: new IntervalValue(.045, .085), startSize: new IntervalValue(falu ? .085 * m : .04, falu ? .15 * m : .07), startRotation: new IntervalValue(0, 6.28), startColor: new ColorRange(sz('#4d4640', falu ? .5 : .36), sz('#8b8278', falu ? .36 : .24)), emissionOverTime: new ConstantValue(falu ? 4.6 : 1.8), material: this.sprite.fust, renderOrder: 4, behaviors: [nov(.6, 4.4), hal(.14), new RotationOverLife(new IntervalValue(-.25, .25))] }), .02),
      ad(new ParticleSystem({ ...kozos, duration: 2, shape: kor(falu ? .02 : .006), startLife: new IntervalValue(.35, .8), startSpeed: new IntervalValue(.03, .07), startSize: new IntervalValue(falu ? .035 : .026, falu ? .06 : .04), startRotation: new IntervalValue(-.3, .3), startColor: new ColorRange(sz('#ffd9a0', 1), sz('#ff9c4a', .9)), emissionOverTime: new ConstantValue(falu ? 9 : 7), material: this.sprite.lang, renderOrder: 5, behaviors: [nov(1, .35), hal(.15)] }), .012),
      ad(new ParticleSystem({ ...kozos, duration: 1, shape: kor(.001), startLife: new IntervalValue(.12, .3), startSpeed: new ConstantValue(0), startSize: new IntervalValue(falu ? .22 : .17, falu ? .32 : .25), startColor: new ColorRange(sz('#ff9a48', .2), sz('#ff7a2c', .1)), emissionOverTime: new ConstantValue(9), material: this.sprite.fenyk, renderOrder: 3, behaviors: [] }), .02),
    ];
  }
  private hoesik(): void {
    const N = 2600, p = new Float32Array(N * 3), a = new Float32Array(N); let r = 31; const ve = (): number => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { p[i * 3] = ve(); p[i * 3 + 1] = ve(); p[i * 3 + 2] = ve(); a[i] = ve(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
    this.ho = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...this.pu, uHo: { value: 0 }, uKoz: { value: new THREE.Vector4() }, uEj: this.hu.uEj }, vertexShader: 'attribute float a;uniform float t,m,uHo;uniform vec4 uKoz;varying float e;void main(){float s=uKoz.w;vec3 b=vec3(s*1.9,s*.55,s*1.25),q=position*b;q.y=mod(q.y-t*(.16+.2*a)*(s/8.),b.y);q.x+=t*(.12+.1*a)*(s/8.)+sin(t*(.6+a)+a*40.)*.05*s/8.;q.z+=cos(t*(.5+a)+a*70.)*.05*s/8.;q.xz=mod(q.xz-uKoz.xz+b.xz*.5,b.xz)-b.xz*.5+uKoz.xz;vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.010+.017*a*a)*s/8.*m/-v.z,1.6,26.);e=step(a*.999,uHo)*smoothstep(0.,.12,q.y/b.y)*(1.-smoothstep(.8,1.,q.y/b.y))*(.45+.5*a);}', fragmentShader: 'varying float e;uniform float uEj;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||e<.01)discard;gl_FragColor=vec4(vec3(.93,.96,1.)*(1.-uEj*.45),smoothstep(1.,.25,d)*e);}' })); this.ho.frustumCulled = false; this.ho.renderOrder = 6; this.ho.visible = false; this.S.add(this.ho);
  }
  /** A cél felé úsztatja a fényt; `v` = 1: azonnal ott van. */
  private fenyel(v: number): void {
    const a = this.f, b = this.fc, k = (x: number, y: number): number => (Math.abs(y - x) < 5e-4 ? y : x + (y - x) * v), sz = (x: string, y: string): string => (x === y ? x : `#${this.szinc[0].set(x).lerp(this.szinc[1].set(y), v).getHexString()}`); const elo = a.hol.join();
    this.f = { ...b, nap: sz(a.nap, b.nap), eg: sz(a.eg, b.eg), fold: sz(a.fold, b.fold), kodszin: sz(a.kodszin, b.kodszin), ero: k(a.ero, b.ero), egero: k(a.egero, b.egero), telit: k(a.telit, b.telit), kontraszt: k(a.kontraszt, b.kontraszt), kod: k(a.kod, b.kod), arany: k(a.arany, b.arany), zold: k(a.zold, b.zold), felho: k(a.felho, b.felho), hol: a.hol.map((x, i) => (Math.abs(b.hol[i]! - x) < .02 ? b.hol[i]! : x + (b.hol[i]! - x) * v)) as Feny['hol'], ton: a.ton.map((x, i) => k(x, b.ton[i]!)) as Feny['ton'] };
    const f = this.f, h = this.hc, u = this.u, w = this.hu, ej = w.uEj.value = k(w.uEj.value, h.ejj); u.uTel.value = k(u.uTel.value, h.tel); u.uHideg.value = k(u.uHideg.value, h.hideg); u.uJeg.value = k(u.uJeg.value, h.jeg); u.uArany.value = f.arany; u.uDip.value = k(u.uDip.value, this.utolso?.diplo ? 1 : 0); if (this.fkozos) { const o = this.fkozos.ido; o.uKop.value = k(o.uKop.value, this.kopas); o.uLomb.value = k(o.uLomb.value, this.lombero); } u.uZold.value = f.zold; u.uFelho.value = f.felho * (1 - ej * .7); w.uSat.value = f.telit * (1 - ej * .42); w.uKont.value = f.kontraszt; w.uKod.value = f.kod; w.uTon.value.set(...f.ton); w.uKodSz.value.set(f.kodszin); w.uFok.value.z = k(w.uFok.value.z, h.fok);
    const n = this.nap; n.color.set(f.nap).lerp(this.szinc[1].set('#9db4f0'), ej); n.intensity = f.ero * (1 - ej * .52); this.eg.color.set(f.eg).lerp(this.szinc[1].set('#6f8fe0'), ej); this.eg.groundColor.set(f.fold).lerp(this.szinc[1].set('#2c3866'), ej); this.eg.intensity = f.egero * (1 - ej * .28); n.position.set(...f.hol).normalize().multiplyScalar(16); u.uNap.value.set(...f.hol); u.uNapSz.value.copy(n.color).multiplyScalar(f.ero * .3);
    const ho = (this.ho.material as THREE.ShaderMaterial).uniforms.uHo!; ho.value = k(ho.value as number, h.ho); this.ho.visible = (ho.value as number) > .01; this.varosf.visible = ej > .01; if (elo !== f.hol.join() || v === 1) this.arnyKell = Math.max(this.arnyKell, 1);
  }
  /** Leszáll az est, vagy megvirrad. */
  ejjel(e: number): void { this.hc.ejj = e; this.piszkos = 6; }
  /** Egy lélegzetnyi kiemelés: a táj elsötétül a hely körül, a kamera lassan közelebb hajol. */
  lelegzet(l: number | null, b = 0): void { if (l === null) this.sotetedik(); else { this.hu.uFok.value.x = wx(l); this.hu.uFok.value.y = wz(b); this.hu.uFokR.value = 2.4; this.hu.uFokA.value = .26; this.hc.fok = 1; } this.piszkos = 6; }
  /** A menekülő király térképe: csak körülötte van fény, a távolabbi ország sötétbe vész. */
  private menekulo: [number, number] | null = null;
  sotet(l: number | null, b = 0): void { this.menekulo = l === null ? null : [l, b]; this.sotetedik(); this.piszkos = 6; }
  private sotetedik(): void { const m = this.menekulo; if (!m) { this.hc.fok = 0; return; } this.hu.uFok.value.x = wx(m[0]); this.hu.uFok.value.y = wz(m[1]); this.hu.uFokR.value = 3.3; this.hu.uFokA.value = .045; this.hc.fok = 1; }
  private lombArny: THREE.InstancedMesh | null = null;
  private szinez(a: TablaAdat): void {
    if (this.lombArny) this.lombArny.count = Math.round(this.lomb.count * (a.evszak === 'tel' ? .22 : 1)); // a kopasz ág alig vet árnyékot
    this.kopas = { nyar: 0, tavasz: a.hideg > .3 ? .55 : .06, osz: .22, tel: .985 }[a.evszak]; this.lombero = { nyar: .35, tavasz: .45, osz: .85, tel: .5 }[a.evszak];
    const c = new THREE.Color(), F = this.fc; let r = 5; const ve = (): number => (r = r * 16807 % 2147483647) / 2147483647, kesz = (m: THREE.InstancedMesh): void => { if (m.instanceColor) m.instanceColor.needsUpdate = true; };
    this.fam.forEach((h, i) => { c.set(h > 1050 ? '#22402f' : '#2f4f30').offsetHSL((ve() - .5) * .03, 0, (ve() - .5) * .055); this.fak.setColorAt(i, c); }); kesz(this.fak);
    this.lombm.forEach((_, i) => { const x = ve(); c.set(F.lomb[x < .45 ? 0 : x < .8 ? 1 : 2]!).offsetHSL((ve() - .5) * .025, 0, (ve() - .5) * .07); this.lomb.setColorAt(i, c); }); kesz(this.lomb);
    for (let i = 0; i < this.nad.count; i++) { c.set(a.hideg > .3 ? '#d8c08a' : '#ffffff'); this.nad.setColorAt(i, c); } kesz(this.nad);
    const el = (p: number, n: number): boolean => (n < 0 ? (a.mezok[p]?.dult ?? 0) < 2 : n * 10 < (a.nep[p] ?? 100) - 2);
    this.falu.forEach(([p, n], i) => { const e = el(p, n); c.set(e ? '#ffffff' : '#6e5a4e'); this.hazak.setColorAt(i, c); }); kesz(this.hazak);
    const fe = this.varosf.geometry.getAttribute('el') as THREE.BufferAttribute; this.vf.forEach(([p, n], i) => fe.setX(i, el(p, n) ? 1 : 0)); fe.needsUpdate = true;
  }
  private kor = (most: number): void => {
    this.raf = requestAnimationFrame(this.kor); if (this.rejtve) { this.elozo = most; this.X = this.cX; this.Z = this.cZ; this.T = this.cT; this.cEl = this.el; return; } const dt = Math.min(.1, (most - this.elozo) / 1000); const mozog = Math.abs(this.X - this.cX) + Math.abs(this.Z - this.cZ) + Math.abs(this.T - this.cT) > .002;
    if (mozog) this.piszkos = 3; if (this.allo && this.piszkos <= 0) { this.elozo = most; return; } this.fenyel(this.allo ? 1 : 1 - Math.exp(-dt * 1.5)); if (!mozog && this.piszkos <= 0 && most - this.elozo < 32) return; if (most > this.elozo) this.fps += (1000 / (most - this.elozo) - this.fps) * .05; this.elozo = most; this.piszkos--;
    this.cX = simul(this.cX, this.X, dt, 5); this.cZ = simul(this.cZ, this.Z, dt, 5); this.cT = simul(this.cT, this.T, dt, 5); if (!this.allo) { this.u.uT.value += dt; this.pu.t.value += dt; }
    this.cEl = simul(this.cEl, this.el, dt, 6); if (Math.abs(this.cEl - this.el) > .5) this.piszkos = 3; else this.cEl = this.el; { const ey = this.lent ? (this.lent - this.lent * .37) / 2 : 0; this.cEy = simul(this.cEy, ey, dt, 6); if (Math.abs(this.cEy - ey) > .5) this.piszkos = 3; else this.cEy = ey; }
    this.beall(); if (!this.allo) this.resz.update(dt); if (this.arnyKell > 0 && (this.tick++ % 3 === 0 || this.arnyKell > 1)) { this.arnyKell = 0; this.gl.shadowMap.needsUpdate = true; } this.gl.render(this.S, this.cam); this.rajzolt(); for (const f of this.figyelok) f();
  };
  private beall(): void { this.cam.setViewOffset(this.w, this.h, this.cEl, this.cEy, this.w, this.h); const d = .98 + (this.cT - 4) * .008; this.cam.position.set(this.cX, this.cT * Math.sin(d), this.cZ + this.cT * Math.cos(d)); this.cam.lookAt(this.cX, 0, this.cZ); this.cam.updateMatrixWorld(); this.u.uPx.value = this.cT * .5 / this.h * 1.5; this.pu.m.value = this.h * this.gl.getPixelRatio() * 2; ((this.ho.material as THREE.ShaderMaterial).uniforms.uKoz!.value as THREE.Vector4).set(this.cX, 0, this.cZ, this.cT); }
  /** A kijelző képpontjainak legalább 75%-a: a minőség csak eddig eshet. */
  meret(w: number, h: number, finom: boolean): void { if (!w || !h) return; this.w = w; this.h = h; this.gl.setPixelRatio((KONNYU ? Math.min(2, devicePixelRatio) : devicePixelRatio) * (finom ? 1 : .75)); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.piszkos = 6; }
  /** Mennyit takarnak a panelek? A kép közepe a szabad rész közepére kerül. */
  takar(bal: number, jobb: number, lent = 0): void { this.lent = lent; this.bal = bal; this.jobb = jobb; this.el = (jobb - bal) / 2; this.piszkos = 6; }
  /** Honnan látszik az egész ország a szabad részen? */
  egesz(): number { return THREE.MathUtils.clamp(Math.max(17.6 * this.h / Math.max(200, this.w - this.bal - this.jobb), this.lent ? 9.9 * this.h / Math.max(120, this.h - this.lent * 1.37) : 0), 12.4, 20); }
  /** Ha a pont panel alatt van vagy kilóg, beúsztatja. */
  latszon(l: number, b: number, jobb: number): void { const [x, y] = this.vetit(l, b); if (x > this.bal + 50 && x < this.w - jobb - 60 && y > 130 && y < this.h - 130) return; const m = this.cT * .5 / this.h; this.X += Math.max(0, x - (this.w - jobb - 160)) * m - Math.max(0, this.bal + 140 - x) * m; this.Z += (Math.max(0, y - (this.h - 220)) - Math.max(0, 200 - y)) * m * 1.2; this.fog(); }
  /** Úgy áll be, hogy ezek a helyek mind jól látszódjanak a szabad részen. */
  mutasd(l: [number, number][], szoros = 1): void { const x = l.map(([a]) => wx(a)), z = l.map(([, b]) => wz(b)), dx = Math.max(...x) - Math.min(...x), dz = Math.max(...z) - Math.min(...z), t = Math.max(dx * this.h / (.5 * Math.max(180, (this.w - this.bal - this.jobb) * .9 - 90)), dz * 1.35 * this.h / (.5 * .6 * Math.max(140, this.h - this.lent - 90)), 9.2); this.X = (Math.max(...x) + Math.min(...x)) / 2; this.Z = (Math.max(...z) + Math.min(...z)) / 2; this.T = t * szoros; this.fog(); }
  get keparany(): number { return this.gl.getPixelRatio() / devicePixelRatio; }
  get tavolsag(): number { return this.cT; }
  /** A próbáknak: az utoljára mutatott állapot és a képfrissítés. */
  utolso: TablaAdat | null = null; fps = 0; /** Tartományszámok képe, a kis térkép ebből színez. */ azon: HTMLImageElement | null = null;
  allit(a: TablaAdat): void {
    this.utolso = a;
    const d = this.pal.image.data as Uint8Array, c = new THREE.Color(); d.fill(0); a.mezok.forEach((m, i) => { c.set(m.szin); const k = (i + 1) * 4; d[k] = c.r * 255; d[k + 1] = c.g * 255; d[k + 2] = c.b * 255; d[k + 3] = m.bel ? 112 : m.hatalom ? 96 : 40; const j = (64 + i + 1) * 4; d[j] = m.jel; d[j + 1] = m.bel ? 255 : m.orszag * 4; d[j + 2] = m.dult * 85; d[j + 3] = m.sotet ? 0 : 255; }); d[64 * 4 + 3] = 255; this.pal.needsUpdate = true;
    this.fc = feny(a.evszak, a.felvonas, a.halad); Object.assign(this.hc, { tel: a.tel, hideg: a.hideg, jeg: a.jeg ? 1 : 0, ho: a.ho }); if (this.fak) this.szinez(a); if (!this.volt) { this.volt = true; this.fenyel(1); }
    let r = 7; const ve = (): number => (r = r * 16807 % 2147483647) / 2147483647;
    // égő falvak és tábortüzek: ami új, kigyullad; ami elmúlt, kialszik
    const kell = new Map<string, () => ParticleSystem[]>(); for (const [l, b, n] of a.fust) for (let i = 0; i < 1 + n; i++) { const A = ve() * 6.28, R = .12 + ve() * .24, x = l + Math.cos(A) * R / KX, z = b + Math.sin(A) * R; kell.set(`f${l},${b},${i}`, () => this.forras(x, z, 'falu', .75 + n * .2)); }
    for (const [l, b] of a.tuz) for (let i = 0; i < 6; i++) { const A = i / 6 * 6.28 + l, R = .13 + .17 * ((i * 7 + Math.floor(b * 10)) % 5) / 5; kell.set(`t${l},${b},${i}`, () => this.forras(l + Math.cos(A) * R / KX, b + Math.sin(A) * R * .8, 'tabor', 1)); }
    for (const [k, v] of this.fustok) if (!kell.has(k)) { for (const p of v) { this.S.remove(p.emitter); p.dispose(); } this.fustok.delete(k); } for (const [k, f] of kell) if (!this.fustok.has(k)) this.fustok.set(k, f()); if (this.allo) for (let i = 0; i < 20; i++) this.resz.update(.2);
    { const x: number[] = [], w: number[] = []; for (const [l, b, r] of a.or) { x.push(wx(l), this.hAt(l, b) + .03, wz(b)); w.push(ve() * .98 + (r ? 1.01 : 0)); } this.or.geometry.dispose(); this.or.geometry = new THREE.BufferGeometry(); this.or.geometry.setAttribute('position', new THREE.Float32BufferAttribute(x, 3)); this.or.geometry.setAttribute('a', new THREE.Float32BufferAttribute(w, 1)); } this.piszkos = this.allo ? 8 : 6; this.arnyKell = 2;
  }
  vetit(l: number, b: number): [number, number] { this.v3.set(wx(l), this.hAt(l, b), wz(b)).project(this.cam); return [(this.v3.x + 1) / 2 * this.w, (1 - this.v3.y) / 2 * this.h]; }
  /** Melyik tartomány van a képernyő e pontján? */
  mire(x: number, y: number): number | null {
    const [l, b] = this.pont(x, y);
    const i = Math.floor((l - L0) / (L1 - L0) * W), j = Math.floor((B1 - b) / (B1 - B0) * H); if (i < 0 || j < 0 || i >= W || j >= H) return null; const c = cella[j * W + i]!; return c ? c - 1 : null;
  }
  /** A képernyő pontja alatt lévő földrajzi hely. */
  pont(x: number, y: number): [number, number] {
    const o = this.cam.position, d = this.v3.set(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(o).normalize(); let h = 0, l = 0, b = 0; for (let i = 0; i < 5; i++) { const t = (h - o.y) / d.y; l = (o.x + d.x * t) / KX + CX; b = CY - (o.z + d.z * t); h = this.hAt(l, b); } return [l, b];
  }
  private fog(): void { this.T = THREE.MathUtils.clamp(this.T, 4.2, 20); this.X = THREE.MathUtils.clamp(this.X, -5.4, 6.6); this.Z = THREE.MathUtils.clamp(this.Z, -3.6, 3.6); this.piszkos = 6; }
  huz(dx: number, dy: number): void { const m = this.cT * .5 / this.h; this.X -= dx * m; this.Z -= dy * m * 1.2; this.cX = this.X; this.cZ = this.Z; this.fog(); this.X = this.cX = THREE.MathUtils.clamp(this.X, -5.4, 6.6); this.Z = this.cZ = THREE.MathUtils.clamp(this.Z, -3.6, 3.6); }
  /** Közelít vagy távolít; ha kap helyet, az a pont a kurzor alatt marad. */
  gorget(d: number, x?: number, y?: number): void {
    const regi = this.T; this.T = THREE.MathUtils.clamp(this.T * Math.exp(THREE.MathUtils.clamp(d, -400, 400) * .0016), 4.2, 20);
    if (x !== undefined && y !== undefined && this.T !== regi) { const [l, b] = this.pont(x, y), k = 1 - this.T / regi; this.X += (wx(l) - this.X) * k; this.Z += (wz(b) - this.Z) * k; } this.fog();
  }
  get nagyithato(): [boolean, boolean] { return [this.T > 4.21, this.T < 19.99]; }
  repul(l: number, b: number, t?: number): void { this.X = wx(l); this.Z = wz(b); if (t) this.T = t; this.fog(); }
  kezd(l: number, b: number, t: number): void { this.repul(l, b, t); this.cX = this.X; this.cZ = this.Z; this.cT = this.T; }
  /** A bevezető vezeti a kamerát: azonnal ott van, nem úszik utána. */
  visz(l: number, b: number, t: number): void { this.repul(l, b, t); this.cX = this.X; this.cZ = this.Z; this.cT = this.T; }
  /** Egy tartomány birtokosának színe és jele, a táj újraszámolása nélkül. */
  gazda(p: number, szin: string, jel: number): void { const d = this.pal.image.data as Uint8Array, c = this.szinc[0].set(szin), k = (p + 1) * 4; d[k] = c.r * 255; d[k + 1] = c.g * 255; d[k + 2] = c.b * 255; d[(65 + p) * 4] = jel; this.pal.needsUpdate = true; this.piszkos = 6; }
  /** Mennyire erős a birtokszín (0: a rendes). */
  birtok(v: number): void { this.u.uBirt.value = v; this.piszkos = 6; }
  /** Amíg más takarja, nem rajzol. */
  rejtve = false;
  torol(): void { cancelAnimationFrame(this.raf); this.gl.dispose(); }
}
