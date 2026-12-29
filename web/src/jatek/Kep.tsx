// SPDX-License-Identifier: AGPL-3.0-only
/** Korabeli kép gyertyafényben: a láng világítja meg, előtte füst és szálló por, a kamera lassan mozog. A kép tartalma nem változik, csak a rá eső fény. WebGL nélkül a sima kép látszik. */
import { useEffect, useRef, useState } from 'react';
const VS = '#version 300 es\nin vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 ki;uniform sampler2D k;uniform vec2 m,im;uniform float t,be,es,rz,me,ft;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3+3.)*.15+n(p*8.7)*.08;}
float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){
 float a=m.x/m.y;vec2 s=vec2(q.x-.5,.5-q.y);s.x*=a;                       // képernyő: magasság = 1
 vec2 kam=vec2(sin(t*.13),cos(t*.097))*.009;float zo=1.025+.02*sin(t*.071);
 float ia=im.x/im.y;vec2 fel=ia>a?vec2(a,a/ia):vec2(ia,1.);fel*=me;s.y+=ft;      // a lap fél mérete, egészben látszik
 vec2 d=vec2(sin(t*.11),cos(t*.083))*.028;vec2 l=(s+kam)/zo;l/=1.+dot(l,d);l/=mix(1.55,1.,es);l+=vec2(.05,-.10)*(1.-es); // enyhe dőlés: a lap nem áll egy síkban a kerettel
 vec2 uv=l/fel*.5+.5;vec2 e=fel-abs(l);float szel=min(e.x,e.y),px=1.5/m.y,lap=smoothstep(-px,px,szel)*smoothstep(0.,.25,es);
 float lob=.90+.07*n(vec2(t*3.1,1.))+.06*n(vec2(t*9.7,5.))-.05*step(.93,n(vec2(t*1.3,9.)));lob*=1.-rz*(.50+.42*n(vec2(t*17.,3.)));
 vec3 L=vec3(a*.5-.10+.008*sin(t*2.3)+rz*.05*sin(t*31.),.40+ft+.006*sin(t*3.7),.40);             // a láng a kép jobb alsó sarkánál
 vec2 o=1./m;vec3 c=texture(k,uv).rgb;float w=1.6;
 vec2 g=vec2(lu(texture(k,uv+vec2(o.x*w,0.)).rgb)-lu(texture(k,uv-vec2(o.x*w,0.)).rgb),lu(texture(k,uv+vec2(0.,o.y*w)).rgb)-lu(texture(k,uv-vec2(0.,o.y*w)).rgb));
 float hu=(fb(s*5.)-.5)*.22;vec3 N=normalize(vec3(-g*.55+hu*vec2(.5,.35),1.));vec3 r=L-vec3(s,0.);float R=length(r);r/=R;
 float fe=lob*1.02/(1.+R*R*2.3),df=max(dot(N,r),0.);vec3 Hh=normalize(r+vec3(0.,0.,1.));
 float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),ar=smoothstep(.18,.45,(mx-mn)/(mx+.01))*smoothstep(.35,.7,c.r)*smoothstep(.0,.12,c.r-c.b)*smoothstep(-.05,.1,c.g-c.b);
 vec3 lin=pow(c,vec3(2.2));vec3 meleg=vec3(1.,.76,.47);
 vec3 lt=lin*(vec3(.19,.22,.30)+meleg*fe*df*2.75)+meleg*ar*pow(max(dot(N,Hh),0.),34.)*fe*.75;
 lt*=mix(.72,1.,smoothstep(0.,.05,szel));
 float fa=fb(vec2(s.x*3.,s.y*46.+fb(s*4.)*4.));vec3 as=vec3(.052,.030,.017)*(.45+fa)*(.30+fe*df*4.2);
 float ar2=smoothstep(.075+.16*(1.-es),-.01,length(max(abs(l+vec2(.014,.016)+vec2(.10,.13)*(1.-es))-fel,0.)));as*=1.-.75*ar2*smoothstep(0.,.5,es);
 vec3 o1=mix(as,lt,lap);
 // ferde fénypászma balról, benne a por fénylik fel
 float sav=(s.x+a*.5)*.52-(s.y+.5)*.86+.30,pz=smoothstep(.17,.0,abs(sav+.03*sin(t*.09)))*smoothstep(1.35,.1,length(s-vec2(-a*.5,-.5)));o1+=vec3(.62,.70,.82)*pz*(.055+.075*fb(s*3.+vec2(t*.03,-t*.02)));
 float fu=fb(vec2(s.x*2.6+fb(vec2(s.x*2.,s.y*2.+t*.07))*.9,s.y*1.9+t*.055))*fb(vec2(s.x*5.-t*.02,s.y*3.+t*.09));
 fu=smoothstep(.20,.46,fu)*smoothstep(.75,.0,abs(s.x-L.x+(.4-s.y)*.28))*smoothstep(.5,-.1,s.y);o1=mix(o1,vec3(.30,.27,.25)*(.25+fe*.9),fu*.30);
 for(int i=0;i<4;i++){float fi=float(i),sc=5.+fi*3.2;vec2 p=s*sc+kam*sc*(9.-fi*2.)+vec2(t*(.05+.02*fi)+sin(t*.2+fi)*.2,t*(.035-.015*fi)+fi*7.3),c0=floor(p),f=fract(p);float v=h(c0+fi*19.);if(v<.55)continue;
  vec2 b=vec2(h(c0+3.1),h(c0+8.7))*.7+.15;float D=length(f-b)/sc*m.y,sg=1.1+2.6*h(c0+1.7)*(1.-fi*.18);o1+=vec3(1.,.82,.58)*exp(-D*D/(sg*sg))*(pz*3.+fe*.8)*(.35+.65*sin(t*(.5+v)+v*40.)*.5+.3)*.34;}
 o1*=1.-.42*smoothstep(.45,1.05,length(s/vec2(max(a,1.),1.)));o1*=be;
 o1=o1/(1.+o1*.16);ki=vec4(pow(max(o1,0.),vec3(1./2.2))+(h(gl_FragCoord.xy+fract(t))-.5)/255.,1.);}`;
/** `mozog`: képkockánként kérdezi, hol tart a lap érkezése (0–1), mennyire rezzen a láng, mekkora a lap és mennyivel van feljebb. */
export function Kep({ src, allo, mozog }: { src: string; allo: boolean; mozog?: () => [number, number, number, number] }) {
  const cv = useRef<HTMLCanvasElement>(null), [el, setEl] = useState(false);
  useEffect(() => {
    const c = cv.current!, g = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); setEl(false); if (!g) return; let raf = 0, vege = false;
    const sh = (t: number, s: string): WebGLShader => { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error('Kep', g.getShaderInfoLog(x)); return x; }, p = g.createProgram()!; g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return; g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(p, 'p'), 2, g.FLOAT, false, 0, 0); const u = (n: string): WebGLUniformLocation | null => g.getUniformLocation(p, n);
    const im = new Image(); im.onload = () => {
      if (vege) return; g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]] as const) g.texParameteri(g.TEXTURE_2D, a, b); const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      const t0 = performance.now(); let elozo = 0, volt = false; const rajz = (most: number): void => { const d = devicePixelRatio, W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (W && H) { if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.viewport(0, 0, W, H); const t = allo ? 6 : (most - t0) / 1000; g.uniform2f(u('m'), W, H); g.uniform2f(u('im'), im.naturalWidth, im.naturalHeight); g.uniform1f(u('t'), t + 6); g.uniform1f(u('be'), allo || mozog ? 1 : .35 + .65 * Math.min(1, t / 1.1)); const [es, rz, me, ft] = mozog?.() ?? [1, 0, .485, 0]; if (es < 0 && volt) return; volt = true; g.uniform1f(u('es'), es); g.uniform1f(u('rz'), rz); g.uniform1f(u('me'), me); g.uniform1f(u('ft'), ft); g.drawArrays(g.TRIANGLES, 0, 3); } };
      const kor = (most: number): void => { if (most - elozo > 30) { elozo = most; rajz(most); } raf = requestAnimationFrame(kor); }; rajz(t0); setEl(true); if (!allo) raf = requestAnimationFrame(kor);
    }; im.src = src;
    return () => { vege = true; cancelAnimationFrame(raf); if (mozog) g.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [src, allo]);
  return <div className="gyertya" data-gyertya={el}><img src={src} alt="" /><canvas ref={cv} aria-hidden="true" /></div>;
}
