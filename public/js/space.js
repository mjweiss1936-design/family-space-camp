// Everything outside the window: nebulae, stars, planets and rocks.
import * as THREE from 'three';
import { Geo, mix } from './geo.js';
import { ENV, GL, glow, halo, lit, noise } from './mats.js';
import { plume } from './shine.js';
import { rng, noise2, clamp, TAU } from './util.js';

const N3 = `float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export const SKIES = {
  home: ['#2f6fd8', '#7a3fd0', '#ff7ab8', '#070b24', 3], drift: ['#1fa0b8', '#6a3fd6', '#ffb25a', '#060a22', 11],
  rose: ['#d8468f', '#5a3fd6', '#ffb25a', '#0c0824', 23], mint: ['#2fc48f', '#2f6fd8', '#d6ff8a', '#051424', 31], gold: ['#e08a2f', '#a03fa8', '#ffe08a', '#120a20', 47],
  night: ['#1a3a28', '#2a1848', '#c8ff8a', '#040810', 59], copper: ['#c45a2a', '#6a2a48', '#ffc878', '#14080c', 67], umbra: ['#2a2448', '#4a2a6a', '#8a7aff', '#05040c', 73],
};
// Nebulae painted once into a cube, so they cost nothing afterwards.
export class Sky {
  constructor(renderer, size = 768) {
    this.r = renderer; this.u = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, d: { value: new THREE.Color() }, s: { value: 0 } };
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d0;void main(){d0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d0;uniform vec3 a,b,c,d;uniform float s;${N3}
float rg(vec3 p){float a=.5,q=0.;for(int i=0;i<5;i++){float n=1.-abs(n3(p)*2.-1.);q+=a*n*n;p=p*2.07+vec3(3.1,7.7,1.3);a*=.5;}return q;}
void main(){vec3 v=normalize(d0),o=vec3(s);vec3 w=vec3(fb(v*1.6+o),fb(v*1.6+o+9.),fb(v*1.6+o+21.));vec3 p=v*2.+(w-.5)*2.6+o;float n=fb(p),m=fb(p*1.7+13.),k=fb(v*4.+w*2.+o);
float gas=pow(smoothstep(.36,.82,n),1.6),hot=pow(smoothstep(.5,.82,m),2.),fil=rg(v*3.2+w*1.9+o),dust=smoothstep(.40,.66,fb(v*5.2+w*3.1+o+4.));
vec3 q=d*(.7+n*.8)+mix(b,a,smoothstep(.35,.68,m))*gas*(.10+.34*smoothstep(.35,.62,k)+.62*pow(fil,2.4));q+=c*hot*gas*(.25+1.1*pow(fil,2.));q*=mix(1.,.24,dust*smoothstep(.02,.3,gas));q+=mix(a,vec3(1.),.35)*pow(fil,5.)*gas*.9;
vec3 z=v*150.,f=floor(z);float t=h3(f),u=h3(f+7.);q+=mix(vec3(.75,.88,1.),vec3(1.,.85,.65),u)*step(.986,t)*smoothstep(.34,.05,length(z-f-.5))*(.4+u*u*3.);z=v*330.;f=floor(z);t=h3(f+3.);q+=vec3(.8,.9,1.)*step(.982-.02*gas,t)*smoothstep(.5,.1,length(z-f-.5))*.55;
q+=(h3(v*913.)-.5)*.006;gl_FragColor=vec4(max(q,0.),1.);}` })));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cam = new THREE.CubeCamera(.1, 10, this.rt); this.name = '';
  }
  set(name) { if (name === this.name) return this.rt.texture; this.name = name; const [a, b, c, d, s] = SKIES[name], u = this.u; u.a.value.set(a); u.b.value.set(b); u.c.value.set(c); u.d.value.set(d); u.s.value = s; const t = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.scene); this.r.toneMapping = t; return this.rt.texture; }
}

// The sky seen from the ground: painted once, with a giant ringed neighbor over the horizon.
export class Day {
  constructor(renderer, size = 640) {
    this.r = renderer; const V3 = () => ({ value: new THREE.Color() }), u = this.u = { zen: V3(), mid: V3(), hor: V3(), glo: V3(), a: V3(), b: V3(), c: V3(), sun: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3() }, s: { value: 0 } };
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d0;void main(){d0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d0;uniform vec3 zen,mid,hor,glo,a,b,c,sun,C;uniform float s;${N3}
void main(){vec3 v=normalize(d0);float h=v.y;vec3 q=mix(hor,mid,smoothstep(.0,.34,h));q=mix(q,zen,smoothstep(.22,.9,h));float az=dot(normalize(v.xz),normalize(sun.xz))*.5+.5;q=mix(q,glo,.85*smoothstep(.42,.0,abs(h))*az*az*az);
vec3 z=v*150.,f=floor(z);float t=h3(f),u=h3(f+7.);q+=vec3(.9,.95,1.)*step(.985,t)*smoothstep(.34,.05,length(z-f-.5))*(.3+u)*smoothstep(.18,.6,h);
float bb=dot(v,C),rr=.30,d2=1.-bb*bb;vec3 N0=normalize(vec3(.32,.9,.26));float dn=dot(v,N0),tr=abs(dn)<.004?-1.:dot(C,N0)/dn,th=1e5;
if(bb>0.&&d2<rr*rr){th=bb-sqrt(rr*rr-d2);vec3 n=(v*th-C)/rr;float w=fb(n*2.6+s),k=dot(n,N0)*6.+w*1.7;vec3 p=mix(a,b,.5+.5*sin(k*2.2));p=mix(p,c,smoothstep(.5,.8,fb(vec3(n.xz*2.4,k*1.6)+s)));float day=smoothstep(-.25,.7,dot(n,sun));p*=.28+.95*day;q=mix(q,p,mix(.72,.9,smoothstep(.0,.3,h))*smoothstep(rr*rr,rr*rr*.985,d2));}
if(tr>0.){vec3 e=v*tr-C;float l=length(e)/rr;if(l>1.32&&l<2.25&&tr<th+.0001){float k=.5+.5*sin(l*46.)*.6+.3*sin(l*19.);q=mix(q,mix(c,a,k*.6),.62*smoothstep(1.32,1.4,l)*smoothstep(2.25,2.1,l)*(.55+.45*k));}}
vec3 M=normalize(vec3(-C.z,.55,C.x));float mb=dot(v,M);if(mb>.9972){vec3 n=normalize(v-M*mb);float e=sqrt(1.-mb*mb)/.0747;vec3 nn=normalize(n*e-M*sqrt(max(0.,1.-e*e)));q=mix(q,mix(c,vec3(1.),.5)*(.35+.8*smoothstep(-.2,.7,dot(nn,sun)))*(.85+.3*fb(nn*4.)),.85*smoothstep(1.,.96,e));}
float g=max(dot(v,sun),0.);q+=vec3(1.,.9,.72)*(pow(g,900.)*3.+pow(g,60.)*.35+pow(g,9.)*.14);
float cl=fb(vec3(v.xz/(max(h,.0)+.22)*1.5,s))*.65+fb(vec3(v.xz/(max(h,.0)+.22)*5.,s+4.))*.35;q=mix(q,mix(hor,vec3(1.),.55),smoothstep(.5,.78,cl)*.55*smoothstep(.02,.14,h)*smoothstep(.75,.3,h));
gl_FragColor=vec4(max(q,0.),1.);}` })));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(.1, 10, this.rt);
  }
  set({ zen, mid, hor, glo = hor, big, sun, seed }) { const u = this.u, a = seed * 1.7; u.zen.value.set(zen); u.mid.value.set(mid); u.hor.value.set(hor); u.glo.value.set(glo); u.a.value.set(big[0]); u.b.value.set(big[1]); u.c.value.set(big[2]); u.sun.value.copy(sun); u.C.value.set(Math.sin(a) * .93, .36, Math.cos(a) * .93).normalize(); u.s.value = seed; const t = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.scene); this.r.toneMapping = t; return this.rt.texture; }
  free() { this.rt.dispose(); }
}

// kind 0 banded gas, 1 ice, 2 living world with seas and clouds, 3 hot and cracked, 4 crystal
export const WORLDS = {
  earth: { kind: 2, c: ['#1f74e0', '#3f9a3a', '#cdb87a', '#7fc8ff'], size: 768 }, ice: { kind: 1, c: ['#eaf7ff', '#7ec0ee', '#1f5fb8', '#9fdcff'], ring: ['#bfe6ff', .5] }, ice2: { kind: 1, c: ['#f1e8ff', '#a78cf0', '#4a37b8', '#c9b0ff'], moon: '#ffd9a0' }, ice3: { kind: 1, c: ['#e4fff6', '#69d8c2', '#16808f', '#a0ffe0'], moon: '#ff9ac0', ring: ['#c8fff0', -.35] },
  jungle: { kind: 2, c: ['#1f9a8a', '#5fc23a', '#b8e04a', '#c8ffb0'] }, crystal: { kind: 4, c: ['#ff8ad8', '#8a4fe0', '#ffd0f0', '#ff9af0'] }, ocean: { kind: 2, c: ['#1f5fd8', '#2f8fe8', '#ffe0a0', '#8fd0ff'] }, shadow: { kind: 3, c: ['#2a2440', '#8a5cff', '#141024', '#9a7aff'] }, gas: { kind: 0, c: ['#ffb066', '#ffe0b0', '#d8643a', '#ffd0a0'], ring: ['#ffd8b0', .4] },
};
// A planet's surface is painted once onto a cube (color and height, then clouds, shine and light), so even a slow phone can show it.
const SURFACE = `varying vec3 d0;uniform vec3 c1,c2,c3;uniform float k,seed,part;${N3}
float rg(vec3 p){float a=.5,q=0.;for(int i=0;i<5;i++){float n=1.-abs(n3(p)*2.-1.);q+=a*n*n;p=p*2.07+vec3(3.1,7.7,1.3);a*=.5;}return q;}
float pit(vec3 p){vec3 i=floor(p);float s=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=i+vec3(x,y,z),o=vec3(h3(g),h3(g+17.),h3(g+31.));float r=.2+.3*h3(g+47.),d=length(g+o-p)/r;if(h3(g+61.)<.42&&d<1.4)s+=d<1.?-.6+.75*d*d:.15*smoothstep(1.4,1.,d);}return s;}
void main(){vec3 p=normalize(d0),q=p+seed*1.37,c;float w=fb(q*2.3),lat=abs(p.y),h=.5,sh=0.,em=0.,cl=0.;
if(k<.5){float tw=fb(p*vec3(2.,5.,2.)+seed),b=p.y*8.+(tw-.5)*1.9;vec3 sw=vec3(fb(q*3.),fb(q*3.+5.),fb(q*3.+11.))-.5;float f=fb(vec3(p.xz*4.+sw.xz*2.4,p.y*22.+sw.y*4.)+seed);c=mix(c1,c2,.5+.5*sin(b*2.1+f*2.4));c=mix(c,c3,smoothstep(.46,.72,f)*.85);
vec3 S=normalize(vec3(.6,-.32,.73));vec2 e=vec2(dot(p-S,normalize(cross(S,vec3(0.,1.,0.)))),(p.y-S.y)*1.7);float r=length(e)/.25;if(dot(p,S)>0.&&r<1.1){float a=atan(e.y,e.x)+log(r+.05)*3.2;c=mix(c,mix(c3*.8,vec3(1.,.93,.8),.5+.5*sin(a*2.+r*8.+f*4.)),smoothstep(1.05,.75,r));}h=.5+f*.12;}
else if(k<1.5){float pl=fb(q*4.6+w*2.),r1=rg(q*1.5+w*1.4),r2=rg(q*4.2+w*2.4),cr=smoothstep(.74,.9,r1)+.55*smoothstep(.76,.92,r2),cz=pit(q*3.1)+pit(q*6.5)*.6;c=mix(c2,c1,smoothstep(.32,.6,pl+(w-.5)*.8));c=mix(c,c3,smoothstep(.5,.72,fb(q*1.4+7.))*.6);c=mix(c,c3*.7,clamp(cr,0.,1.)*.85);c*=1.+clamp(cz,-.5,.3)*.55;
float cap=smoothstep(.7,.84,lat+fb(q*6.)*.2-.05);c=mix(c,vec3(.94,.98,1.),cap);h=.5+pl*.24-clamp(cr,0.,1.)*.12*(1.-cap)+cz*.17;sh=clamp(cr*.7+smoothstep(.55,.3,pl)*.5,0.,1.)*(1.-cap);em=smoothstep(.84,.97,r1)*.7*(1.-cap);cl=smoothstep(.52,.8,fb(q*2.4+vec3(0.,w*3.,0.))*.72+fb(q*10.)*.28)*.75;}
else if(k<2.5){float hh=fb(q*1.9)+fb(q*5.5)*.2-.055,ld=smoothstep(.545,.556,hh),mt=rg(q*6.)*smoothstep(.565,.7,hh);vec3 sea=mix(c1*.2,c1*.95,pow(smoothstep(.28,.55,hh),1.5));sea=mix(sea,c1*.6+vec3(.05,.34,.30),smoothstep(.505,.546,hh)*.7);vec3 g=mix(c2,c3,smoothstep(.56,.7,hh+(w-.5)*.35));g*=.62+.7*fb(q*13.);g=mix(g,vec3(.40,.33,.28),smoothstep(.34,.56,mt)*.8);g=mix(g,vec3(.95),smoothstep(.58,.74,mt));c=mix(sea,g,ld);
float cap=smoothstep(.83,.89,lat+fb(q*5.)*.15-.04);c=mix(c,vec3(.95,.98,1.),cap);h=.5+ld*(.02+(hh-.55)*.5+mt*.24);sh=(1.-ld)*(1.-cap);em=ld*(1.-cap)*smoothstep(.55,.72,fb(q*24.))*smoothstep(.45,.6,fb(q*4.+3.));vec3 u=q*2.2+vec3(w*1.6,w*.6,-w*1.2);cl=smoothstep(.5,.72,fb(u)*.62+rg(u*2.6+w)*.42*fb(q*9.));}
else if(k<3.5){float r=rg(q*2.3+w*1.8);c=mix(c1,c3,w)*(.6+.8*fb(q*9.));em=smoothstep(.7,.9,r);h=.5+fb(q*5.)*.25-em*.16+pit(q*4.)*.12;}
else{vec3 z=q*3.6+fb(q*2.)*1.2,i=floor(z);float d1=9.,d2=9.,id=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int a=-1;a<2;a++){vec3 g=i+vec3(x,y,a);float d=length(g+vec3(h3(g),h3(g+17.),h3(g+31.))-z);if(d<d1){d2=d1;d1=d;id=h3(g+5.);}else if(d<d2)d2=d;}c=mix(c1,c2,id);c=mix(c,c3,step(.8,fract(id*7.3)));h=.72-d1*.5;sh=.9;em=step(.86,fract(id*13.1))*.8+smoothstep(.08,.0,d2-d1)*.5;}
gl_FragColor=part<.5?vec4(sqrt(clamp(c,0.,1.)),h):vec4(cl,sh,em,1.);}`;
const painted = {}; let easel;
function paint(name, size) {
  const r = GL.r, w = WORLDS[name], key = name + size; if (painted[key]) return painted[key]; const seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 37, C = () => ({ value: new THREE.Color() });
  if (!easel) { easel = new THREE.Scene(); easel.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, blending: THREE.NoBlending, uniforms: { c1: C(), c2: C(), c3: C(), k: { value: 0 }, seed: { value: 0 }, part: { value: 0 } }, vertexShader: 'varying vec3 d0;void main(){d0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SURFACE }))); }
  const u = easel.children[0].material.uniforms; u.c1.value.set(w.c[0]); u.c2.value.set(w.c[1]); u.c3.value.set(w.c[2]); u.k.value = w.kind; u.seed.value = seed; const tone = r.toneMapping, auto = r.autoClear; r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
  const out = [0, 1].map(i => { u.part.value = i; const t = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(.1, 10, t).update(r, easel); return t.texture; }); r.toneMapping = tone; r.autoClear = auto; return painted[key] = out;
}
export function makePlanet(name, { segs = 64, sun = [.6, .45, .55], size, extras = true } = {}) {
  const w = WORLDS[name], [A, B] = paint(name, size || w.size || 512), u = { A: { value: A }, B: { value: B }, tN: { value: noise() }, k: { value: w.kind }, c2: { value: new THREE.Color(w.c[1]) }, c4: { value: new THREE.Color(w.c[3]) }, sun: { value: new THREE.Vector3(...sun).normalize() }, t: { value: 0 }, sick: { value: 0 }, hit: { value: 0 }, hp: { value: new THREE.Vector3(0, 0, 1) }, heal: { value: 0 }, uHot: ENV.uHot };
  const VS = 'varying vec3 o,n,e;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}';
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(1, segs, segs * .7 | 0), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec3 o,n,e;uniform mat4 modelMatrix;uniform samplerCube A,B;uniform sampler2D tN;uniform vec3 c2,c4,sun,hp;uniform float k,t,sick,hit,heal,uHot;
vec3 turn(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
float grain(vec3 p){vec3 w=abs(p);w/=w.x+w.y+w.z;return texture2D(tN,p.yz*5.).r*w.x+texture2D(tN,p.zx*5.).r*w.y+texture2D(tN,p.xy*5.).r*w.z;}
void main(){vec3 p=normalize(o),t1=normalize(cross(p,vec3(.02,1.,.03))),t2=cross(p,t1),N0=normalize(n),E=normalize(e);vec4 a=textureCube(A,p),b=textureCube(B,p);float gr=grain(p)-.5,ep=.0055,soft=b.g*step(1.5,k)*step(k,2.5);
vec3 gd=(t1*(textureCube(A,p+t1*ep).a-a.a)+t2*(textureCube(A,p+t2*ep).a-a.a))/ep;mat3 M=mat3(modelMatrix);vec3 N=normalize(M*(p-gd*.4*(1.-soft)));vec3 c=a.rgb*a.rgb*(1.+gr*.5*(1.-soft)),glowing=vec3(0.);
float l0=dot(N0,sun),l=dot(N,sun),day=max(l,0.)*smoothstep(-.12,.2,l0),cl=0.;
if(k>.5&&k<2.5){vec3 q=turn(p,t*.012);cl=textureCube(B,q).r;cl=smoothstep(.0,1.,cl+gr*.3*cl);vec3 s=normalize(transpose(M)*sun),q2=normalize(p+(s-p*dot(s,p))*.022);day*=1.-.6*textureCube(B,turn(q2,t*.012)).r*(1.-cl);}
vec3 H=normalize(sun+E);float spec=pow(max(dot(N,H),0.),mix(40.,220.,soft))*b.g*(soft>.5?1.6:.7)*smoothstep(-.05,.2,l0)*(1.-cl);
if(sick>0.){float d=acos(clamp(dot(p,hp),-1.,1.)),ill=sick*smoothstep(heal*3.4-.4,heal*3.4,d+.001);c=mix(c,mix(vec3(.23,.17,.13),vec3(.46,.37,.26),a.a),ill*.86);spec*=1.-ill*.8;cl*=1.-ill*.35;}
vec3 warm=mix(vec3(1.,.42,.16),vec3(1.,.97,.92),smoothstep(-.02,.38,l0));vec3 col=c*(day*1.5*warm+vec3(.016,.022,.045))+warm*spec;float cd=max(l0*.8+.2,0.)*smoothstep(-.14,.24,l0);col=mix(col,(vec3(.96,.98,1.)*cd*1.12*warm+vec3(.015,.02,.04))*mix(vec3(1.),c2,.12),cl*.92);
float night=smoothstep(.12,-.16,l0);if(k>2.5)glowing+=c4*b.b*.9*uHot*(.8+.3*sin(t*1.7+a.a*30.));else if(k>1.5)glowing+=vec3(1.,.66,.28)*b.b*night*(1.-cl)*(1.-sick*.7)*.9;else if(k>.5)glowing+=c4*b.b*night*.35;
if(hit>0.){float d=acos(clamp(dot(p,hp),-1.,1.)),R=hit*2.2;glowing+=mix(vec3(1.,.42,.12),vec3(1.,.86,.6),smoothstep(.35,.0,d))*uHot*(smoothstep(.09,.0,abs(d-R))*1.5*max(0.,1.-hit)+smoothstep(.5,.0,d)*.9*max(0.,1.-hit*.6));}
float f=pow(1.-clamp(dot(N0,E),0.,1.),3.);col+=mix(c4,vec3(.45,.7,1.),.45)*f*(smoothstep(-.25,.55,l0)*1.15+.02);gl_FragColor=vec4(col+glowing,1.);${OUT}}` }));
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.14, 48, 32), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: 'varying vec3 o,n,e;uniform vec3 c4,sun;void main(){vec3 N=normalize(n);float f=max(-dot(N,normalize(e)),0.),l=dot(N,sun);gl_FragColor=vec4(mix(mix(vec3(1.,.4,.2),c4,.35),c4,smoothstep(-.1,.4,l))*pow(f*2.05,3.6)*smoothstep(-.35,.5,l)*.8,1.);}' }));
  g.add(ball, air); g.u = u; g.spin = ball;
  if (extras && w.ring) { // a flat ring of ice and dust, with the planet's shadow across it
    const [c, tilt] = w.ring, m = new THREE.Mesh(new THREE.RingGeometry(1.42, 2.3, 128, 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(c) }, sun: u.sun, tN: u.tN }, vertexShader: 'varying vec3 o,w,m;varying float s;void main(){o=position;w=(modelMatrix*vec4(position,1.)).xyz;m=modelMatrix[3].xyz;s=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 o,w,m;varying float s;uniform vec3 c,sun;uniform sampler2D tN;void main(){float r=length(o.xy),b=texture2D(tN,vec2(r*2.7,.31)).r*.55+texture2D(tN,vec2(r*9.,.73)).g*.45;float a=smoothstep(1.42,1.5,r)*smoothstep(2.3,2.16,r)*smoothstep(.3,.68,b)*(1.-.85*smoothstep(.03,.0,abs(r-1.93)));vec3 q=(w-m)/s;float t=dot(q,sun),sh=t<0.?smoothstep(.93,1.05,length(q-sun*t)):1.;gl_FragColor=vec4(c*(.35+.75*b)*(.06+.94*sh),a*.75);${OUT}}` }));
    m.rotation.set(Math.PI / 2 - .3, tilt, 0); g.add(m); g.ring = m;
  }
  if (extras && w.moon) { const m = new THREE.Mesh(rockGeo(2, 0, 7), rockMat({ scale: 1.2 })), a = new THREE.Group(); m.scale.setScalar(.15); m.position.set(1.75, .35, .5); a.add(m); g.add(a); g.moon = a; }
  return g;
}

// Rock you could touch: pits, grain and cracks, worked out from one noise texture. crack: a color that shines out of it.
const stone = {};
export function rockMat({ crack = null, scale = 1, bump = 1, rough = .92, metal = 0, tone = '#ffffff' } = {}) {
  const key = [crack, scale, bump, rough, metal, tone].join(); if (stone[key]) return stone[key]; const m = stone[key] = new THREE.MeshStandardMaterial({ vertexColors: true, color: tone, roughness: rough, metalness: metal }), K = m.userData.crack = new THREE.Color(crack || '#000');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tN: { value: noise() }, uCrack: { value: K }, uHot: ENV.uHot, uT: ENV.uT }); s.vertexShader = 'varying vec3 oP, oN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; oN = normal;');
    s.fragmentShader = `varying vec3 oP, oN; uniform sampler2D tN; uniform vec3 uCrack; uniform float uHot, uT; float hR, kR;\nvec4 tri(vec3 p, vec3 w){ return texture2D(tN, p.yz) * w.x + texture2D(tN, p.zx) * w.y + texture2D(tN, p.xy) * w.z; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 w = pow(abs(normalize(oN)), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = oP * ${scale.toFixed(3)}; vec4 a = tri(p * .31, w), b = tri(p * .93 + .37, w); float pit = smoothstep(.12, .5, a.b) * .5 + smoothstep(.1, .45, b.b) * .28; kR = smoothstep(.1, .02, a.a) * .8 + smoothstep(.1, .0, b.a) * .3; hR = a.r * .75 + pit + b.g * .3 - kR * .35; diffuseColor.rgb *= .34 + .72 * hR; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), r1 = cross(Y, normal), r2 = cross(normal, X); float det = dot(X, r1), near = smoothstep(.45, .06, fwidth(hR)), size = length(X) + length(Y); vec2 dh = vec2(dFdx(hR), dFdy(hR)) * ${(bump * .16).toFixed(3)} * near / ${scale.toFixed(3)} * uBig; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += uCrack * kR * (1.1 + .5 * sin(uT * 2.2 + oP.y * 3.)) * uHot;`);
    s.fragmentShader = 'varying float uBig;\n' + s.fragmentShader; s.vertexShader = 'varying float uBig;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nuBig = length(modelMatrix[0].xyz);');
  };
  m.customProgramCacheKey = () => 'fsc-rock' + key; return m;
}
// Lumpy, cratered rocks. Four shapes are enough once they tumble.
const rockCache = {};
export function rockGeo(i, tint = 0, detail = 5) {
  const key = i + ',' + tint + ',' + detail; if (rockCache[key]) return rockCache[key];
  const b = new THREE.IcosahedronGeometry(1, detail), P = b.attributes.position, r = rng(91 + i * 7), v = new THREE.Vector3(), C = [], craters = Array.from({ length: 9 }, () => { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); return [new THREE.Vector3(Math.cos(a) * s, z, Math.sin(a) * s), .2 + r() * .3]; }), n1 = noise2(i + 3), n2 = noise2(i + 77), sx = .8 + r() * .45, sy = .75 + r() * .4;
  const pal = [['#a98d78', '#6d5866', '#d8bfa0'], ['#7f8fd8', '#4a4f9a', '#c0d0ff'], ['#ffcf6a', '#d88a2a', '#fff0b0']][tint], c1 = new THREE.Color(pal[0]), c2 = new THREE.Color(pal[1]), c3 = new THREE.Color(pal[2]), k = new THREE.Color();
  for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j).normalize(); let h = 1 + .2 * (n1(v.x * 1.7 + v.z, v.y * 1.7) + n1(v.z * 1.9, v.x * 1.4 - v.y)) + .06 * n2(v.x * 5 + v.y * 3, v.z * 5 - v.y * 2), dark = 0; for (const [c, q] of craters) { const d = v.distanceTo(c) / q; if (d < 1.25) { h -= .13 * q * 2.4 * (d < 1 ? 1 - d * d * 1.25 : -.18); dark = Math.max(dark, d < .85 ? .75 : 0); if (d > .85) dark = Math.max(dark, -.4); } } k.copy(c1).lerp(c2, clamp(.35 + n2(v.x * 3, v.y * 3 + v.z) * .5 + dark * .6, 0, 1)); if (dark < 0) k.lerp(c3, .7); C.push(k.r, k.g, k.b); P.setXYZ(j, v.x * h * sx, v.y * h * sy, v.z * h); }
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.deleteAttribute('uv'); b.computeVertexNormals();
  // the icosahedron has separate points per face: blend their shading so it reads as one lump
  const N = b.attributes.normal, m = new Map(), key3 = j => `${P.getX(j).toFixed(3)},${P.getY(j).toFixed(3)},${P.getZ(j).toFixed(3)}`; for (let j = 0; j < P.count; j++) { const q = key3(j), a = m.get(q) || [0, 0, 0]; a[0] += N.getX(j); a[1] += N.getY(j); a[2] += N.getZ(j); m.set(q, a); } for (let j = 0; j < P.count; j++) { const [x, y, z] = m.get(key3(j)), l = Math.hypot(x, y, z) || 1; N.setXYZ(j, x / l, y / l, z / l); }
  return rockCache[key] = b;
}

// The ship from outside: the same proportions as the inside, a little rounder.
export function shipModel() {
  const root = new THREE.Group(), g = new Geo(false, 2).calm(.45, .74), l = new Geo(), W = '#f1f5ff', O = '#59606c', D = '#39426b', S = '#c5d0ee';
  g.lathe([[0, -47], [4, -46.4], [8.2, -43], [11.5, -35], [15.5, -26], [16.5, -10], [16.5, 14], [15, 28], [12, 37], [0, 38]].map(([r, z]) => [r, z]).reverse().map(([r, z]) => [r, -z]), W, { rx: -Math.PI / 2, ry: 0, sx: 1.12, sz: .62 }, 36);
  g.lathe([[13.4, -31.5], [13.7, -30], [13.7, -27.5], [13.5, -26]].map(([r, z]) => [r * 1.06, -z]).reverse(), O, { rx: -Math.PI / 2, sx: 1.12, sz: .62 }, 36);
  for (const s of [-1, 1]) { g.at(s * 16, -1, 8, 0, g => { g.quad([0, .8, 9], [s * 15, 0, 13], [s * 15, 0, 3], [0, .8, -12], O).quad([0, .8, -12], [s * 15, 0, 3], [s * 15, 0, 13], [0, .8, 9], O).quad([0, -1.6, -12], [s * 15, -.4, 3], [s * 15, -.4, 13], [0, -1.6, 9], '#464c56').quad([0, -1.6, 9], [s * 15, -.4, 13], [s * 15, -.4, 3], [0, -1.6, -12], '#464c56').quad([0, .8, -12], [s * 15, 0, 3], [s * 15, -.4, 3], [0, -1.6, -12], '#4e545f').quad([0, -1.6, -12], [s * 15, -.4, 3], [s * 15, 0, 3], [0, .8, -12], '#4e545f').quad([0, .8, 9], [s * 15, 0, 13], [s * 15, -.4, 13], [0, -1.6, 9], '#4e545f').quad([0, -1.6, 9], [s * 15, -.4, 13], [s * 15, 0, 13], [0, .8, 9], '#4e545f').rbox(1.6, 2, 15, .7, W, { x: s * 15.4, z: 8 }).rbox(1.7, .6, 6, .3, O, { x: s * 15.4, y: .4, z: 5 }); }); for (let i = 0; i < 11; i++) { const z = -22 + i * 4.4, R = z < -10 ? 15.5 + (z + 26) / 16 : z < 14 ? 16.5 : 16.5 - (z - 14) * .107; l.rbox(.5, 1.7, 2.7, .2, '#ffe9a8', { x: s * (1.12 * Math.sqrt(R * R - 6.7) - .05), y: 1.6 - 0, z, ry: z < -10 ? s * -.07 : z > 14 ? s * .12 : 0, rz: s * .1 }); } for (let i = 0; i < 3; i++) g.cap(.7, 3, S, { x: s * 11, y: -9.6, z: -18 + i * 19 }, 8); }
  g.rbox(2, 9, 12, .9, O, { y: 12.6, z: 26, rx: -.35 }).rbox(2.1, 3, 6, .9, W, { y: 16.2, z: 29.6, rx: -.35 });
  g.rbox(17, 3.6, 7, 1.7, D, { y: 4.4, z: -35.5, rx: .42 }); l.rbox(15.6, 2.5, .6, .3, '#8fe8ff', { y: 5.7, z: -38.9, rx: .42 + Math.PI / 2 - 1.15 });
  for (const [x, y] of [[-9, 0], [0, 2], [9, 0]]) g.cyl(3.4, 4.6, 8, D, { x, y, z: 39, rx: Math.PI / 2 }, 28).cyl(4.7, 4.7, 1.4, O, { x, y, z: 42.6, rx: Math.PI / 2 }, 28).cyl(3.9, 3.9, .4, '#1a2040', { x, y, z: 43.3, rx: Math.PI / 2 }, 28);
  const body = new THREE.Mesh(g.build(), lit({ plate: 4.4 })); root.add(body, new THREE.Mesh(l.build(), glow()));
  root.flames = [[-9, 0], [0, 2], [9, 0]].map(([x, y]) => { const m = plume(6.6, 34); m.position.set(x, y, 42.6); root.add(m); const h = halo('#6fd0ff', 15, { opacity: .55 }); h.position.set(x, y, 46); root.add(h); m.h = h; return m; });
  root.thrust = (k, t) => { for (const [i, f] of root.flames.entries()) { f.visible = f.h.visible = k > .02; f.scale.set(.7 + k * .3, .7 + k * .3, k * (.85 + Math.sin(t * 37 + i * 2) * .12)); f.h.scale.setScalar(8 + k * 9); } };
  // legs fold out for landing
  root.legs = []; for (const [x, z] of [[-9, -22], [9, -22], [-11, 22], [11, 22]]) { const f = new Geo().calm(.45, .74); f.cyl(.8, .8, 9, S, { y: -4.5 }, 12).cyl(2.4, 2.8, .9, O, { y: -9 }, 18).cyl(1.2, 1.2, 3, D, { y: -1.4 }, 14); const m = new THREE.Mesh(f.build(), body.material); m.position.set(x, -6.5, z); m.scale.y = .01; m.visible = false; root.add(m); root.legs.push(m); }
  return root;
}
