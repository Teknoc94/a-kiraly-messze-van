// SPDX-License-Identifier: AGPL-3.0-only
/** A bevezető két filmfájljának közös része: a gyertya helye, a mozgásgörbék és az anyagok fényszámítása. */
import * as THREE from 'three';

export const GY = new THREE.Vector3(-3.95, 0, 2.95), LANG = 2.34;
export const veg = (x: number): number => Math.max(0, Math.min(1, x)), sima = (a: number, b: number, t: number): number => { const x = veg((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); }, kozt = (a: number, b: number, k: number): number => a + (b - a) * k;
export const zaj1 = (x: number, s: number): number => { const h = (i: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
export const KOZOS = `
precision highp float;precision highp sampler2D;
uniform float uT,uDawn,uElo,uKor,uAmb;uniform vec3 uG,uGI,uND,uNI,uGY;uniform sampler2D tE,tZ;uniform vec4 uKr;
const float PI=3.14159;
float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float zn(vec2 p){return texture(tZ,p/64.).r;}float fb(vec2 p){return texture(tZ,p/64.).g;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 env(vec3 d,float r){vec2 u=vec2(atan(d.z,d.x)/(2.*PI)+.5+.13,acos(clamp(d.y,-1.,1.))/PI);return min(textureLod(tE,u,r*7.5).rgb,vec3(14.));}
float ggx(vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(V+L);float a=r*r,nh=max(dot(N,H),0.),d=nh*nh*(a*a-1.)+1.;float k=a*.5,nl=max(dot(N,L),0.),nv=max(dot(N,V),.02);return a*a/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k))*nl;}
vec3 fres(vec3 F,float c){return F+(1.-F)*pow(1.-c,5.);}
/** A láng fénye egy ponton; a távolsággal lágyabban fogy, mint a valóságban, hogy a térkép túlsó fele se vesszen el egészen. */
vec3 lang(vec3 P,out vec3 L,out float d){vec3 r=uG-P;d=length(r);L=r/d;return uGI/(.55+d*d*.62)*smoothstep(uKor,uKor*.35,d);}
/** A gyertyatartó hajnali árnyéka: függőleges rúd, a nap felé nézve. */
float rud(vec3 P){vec2 o=P.xz-vec2(${GY.x},${GY.z}),d=normalize(uND.xz);float s=dot(-o,d);if(s<0.)return 1.;float h=P.y+s*uND.y/length(uND.xz),o2=abs(o.x*d.y-o.y*d.x);float w=h<.18?.47:h<1.7?.15+.05*sin(h*5.):.13;return h>2.25?1.:mix(1.,smoothstep(w-.03-s*.02,w+.02+s*.05,o2),smoothstep(2.3,2.1,h));}
vec3 anyag(vec3 al,vec3 N,vec3 V,vec3 P,float r,float fem,float ag,float an,float ao){
 vec3 L;float d;vec3 E=lang(P,L,d)*ag;vec3 F0=mix(vec3(.04),al,fem),df=al*(1.-fem);float r1=min(1.,sqrt(r*r+.0025/max(d,.3)));
 vec3 c=df/PI*E*max(dot(N,L),0.)+fres(F0,max(dot(normalize(V+L),V),0.))*ggx(N,V,L,r1)*E;
 vec3 S=uNI*an;c+=df/PI*S*max(dot(N,uND),0.)+fres(F0,max(dot(normalize(V+uND),V),0.))*ggx(N,V,uND,max(r,.12))*S;
 vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);vec3 e=env(R,r)*(uAmb*1.5),i=mix(vec3(.30,.26,.24),vec3(.46,.66,1.05)*(.55+.45*N.y),uDawn)*uAmb;
 // a pislákoló láng tükörképe a szoba levegőjén: halvány meleg ég a fémnek
 vec3 mel=uGI*mix(.0035,.060,fem)*(.05+1.5*pow(max(dot(R,normalize(uG+vec3(0.,.5,0.)-P)),0.),mix(4.,9.,fem)))+uNI*fem*.16*pow(max(dot(R,uND),0.),5.);
 return c+(df*(i+uGI*.0011)+(e+mel)*mix(F0*.55,fres(F0,nv),1.-r*.6)*mix(.5,1.,fem))*ao;}
`;
export const SIMA_V = `out vec3 P;out vec2 U;out vec3 Nv;void main(){vec4 p=modelMatrix*vec4(position,1.);P=p.xyz;U=uv;Nv=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}`;
