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
float bb=dot(v,C),rr=.30,d2=1.-bb*bb;vec3 N0=normalize(vec3(.32,.9,.26));float solid=0.,dn=dot(v,N0),tr=abs(dn)<.004?-1.:dot(C,N0)/dn,th=1e5;
if(bb>0.&&d2<rr*rr){th=bb-sqrt(rr*rr-d2);vec3 n=(v*th-C)/rr;float w=fb(n*2.6+s),k=dot(n,N0)*6.+w*1.7;vec3 p=mix(a,b,.5+.5*sin(k*2.2));p=mix(p,c,smoothstep(.5,.8,fb(vec3(n.xz*2.4,k*1.6)+s)));float day=smoothstep(-.25,.7,dot(n,sun));p*=.28+.95*day;float in1=smoothstep(rr*rr,rr*rr*.985,d2);q=mix(q,mix(hor,p,mix(.86,1.,smoothstep(.0,.22,h))),in1);solid=max(solid,in1);}
if(tr>0.){vec3 e=v*tr-C;float l=length(e)/rr;if(l>1.32&&l<2.25&&tr<th+.0001){float k=.5+.5*sin(l*46.)*.6+.3*sin(l*19.);float in2=smoothstep(1.32,1.4,l)*smoothstep(2.25,2.1,l)*(.7+.3*k);q=mix(q,mix(c,a,k*.6),in2);solid=max(solid,in2);}}
vec3 M=normalize(vec3(-C.z,.55,C.x));float mb=dot(v,M);if(mb>.9972){vec3 n=normalize(v-M*mb);float e=sqrt(1.-mb*mb)/.0747;vec3 nn=normalize(n*e-M*sqrt(max(0.,1.-e*e)));q=mix(q,mix(c,vec3(1.),.5)*(.35+.8*smoothstep(-.2,.7,dot(nn,sun)))*(.85+.3*fb(nn*4.)),smoothstep(1.,.96,e));solid=max(solid,smoothstep(1.,.96,e));}
float g=max(dot(v,sun),0.);q+=(1.-solid)*vec3(1.,.9,.72)*(pow(g,900.)*3.+pow(g,60.)*.35+pow(g,9.)*.14);
float cl=fb(vec3(v.xz/(max(h,.0)+.22)*1.5,s))*.65+fb(vec3(v.xz/(max(h,.0)+.22)*5.,s+4.))*.35;q=mix(q,mix(hor,vec3(1.),.55),(1.-solid)*smoothstep(.5,.78,cl)*.55*smoothstep(.02,.14,h)*smoothstep(.75,.3,h));
gl_FragColor=vec4(max(q,0.),1.);}` })));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(.1, 10, this.rt);
  }
  set({ zen, mid, hor, glo = hor, big, sun, seed }) { const u = this.u, a = seed * 1.7; u.zen.value.set(zen); u.mid.value.set(mid); u.hor.value.set(hor); u.glo.value.set(glo); u.a.value.set(big[0]); u.b.value.set(big[1]); u.c.value.set(big[2]); u.sun.value.copy(sun); u.C.value.set(Math.sin(a) * .93, .36, Math.cos(a) * .93).normalize(); u.s.value = seed; const t = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.scene); this.r.toneMapping = t; return this.rt.texture; }
  free() { this.rt.dispose(); }
}

// kind 0 banded gas, 1 ice, 2 living world with seas and clouds, 3 hot and cracked, 4 crystal
export const WORLDS = {
  earth: { kind: 2, c: ['#1f74e0', '#3f9a3a', '#cdb87a', '#7fc8ff'], size: 768 }, ice: { kind: 1, c: ['#eaf7ff', '#7ec0ee', '#1f5fb8', '#9fdcff'], ring: ['#bfe6ff', .5] }, ice2: { kind: 1, c: ['#f1e8ff', '#a78cf0', '#4a37b8', '#c9b0ff'], moon: '#ffd9a0' }, ice3: { kind: 1, c: ['#e4fff6', '#69d8c2', '#16808f', '#a0ffe0'], moon: '#ff9ac0', ring: ['#c8fff0', -.35] },
  marsh: { kind: 0, c: ['#7a3a90', '#ffb45a', '#4a1f66', '#ffb0d0'] }, glass: { kind: 4, c: ['#7ff0e0', '#1f8fa8', '#fff2b8', '#9affea'], ring: ['#ffe9a8', .5] }, brine: { kind: 1, c: ['#fff0e6', '#ff8f7a', '#c03a4a', '#ffd0b8'], moon: '#ffffff' }, well: { kind: 1, c: ['#dfe8f4', '#4a6a98', '#0a1a38', '#8ae0ff'], ring: ['#a8d8ff', -.45] },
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
    const [c, tilt] = w.ring, m = new THREE.Mesh(new THREE.RingGeometry(1.42, 2.3, 128, 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(c) }, sun: u.sun, tN: u.tN }, vertexShader: 'varying vec3 o,w,m;varying float s;void main(){o=position;w=(modelMatrix*vec4(position,1.)).xyz;m=modelMatrix[3].xyz;s=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 o,w,m;varying float s;uniform vec3 c,sun;uniform sampler2D tN;void main(){float r=length(o.xy),b=texture2D(tN,vec2(r*2.7,.31)).r*.55+texture2D(tN,vec2(r*9.,.73)).g*.45;float a=smoothstep(1.42,1.5,r)*smoothstep(2.3,2.16,r)*smoothstep(.3,.68,b)*(1.-.85*smoothstep(.03,.0,abs(r-1.93)));vec3 q=(w-m)/s;float t=dot(q,sun),sh=t<0.?smoothstep(.93,1.05,length(q-sun*t)):1.;gl_FragColor=vec4(c*(.35+.75*b)*(.06+.94*sh),a*.95);${OUT}}` }));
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

// Outside the ship. The bow faces -Z. The first two meshes (skin, then lights)
// also become the five pieces of the wreck. All detailing stays in those two
// batches, with separate meshes only for the moving gear and exhaust.
const PLATE = [.32, .46, .08, 0], STEEL = [.25, .8, .04, 0], GLASS = [.09, .34, .85, 0];
const SILVER = '#eef1f3', TITANIUM = '#ccd4d9', ARMOR = '#c0c9d0', GUNMETAL = '#87939d',
  GRAPHITE = '#55616c', SLOT = '#1c2731', OCHRE = '#2f7fd0', WHITE = '#1d2c3c', COOL = '#bfecff';

// Project an inset onto a flat facet in its own coordinates. Mirror the
// winding as well as the points so both sides work with back-face culling.
function facet(side, a, b, c, d) {
  const A = new THREE.Vector3(...a), U = new THREE.Vector3(...b).sub(A), V = new THREE.Vector3(...d).sub(A);
  const warp = new THREE.Vector3(...c).sub(A).sub(U).sub(V);
  const n = new THREE.Vector3().crossVectors(U, V).normalize();
  const point = (u, v, h) => {
    const p = A.clone().addScaledVector(U, u).addScaledVector(V, v).addScaledVector(warp, u * v).addScaledVector(n, h);
    return [side * p.x, p.y, p.z];
  };
  return (geo, color, u0 = 0, v0 = 0, u1 = 1, v1 = 1, h = 0) => {
    const p = point(u0, v0, h), q = point(u1, v0, h), r = point(u1, v1, h), s = point(u0, v1, h);
    if (side < 0) geo.quad(p, s, r, q, color);
    else geo.quad(p, q, r, s, color);
  };
}

// A long chine and a recessed, dark band for the passenger deck. Each
// station is [distance from centre, half beam, height of the window belt].
const FRAMES = [[-47, 2, -1], [-45, 6.3, -.75], [-41, 9.6, -.3], [-35, 12, 0], [-27, 15.3, 0],
  [-22, 17.2, 0], [-14.5, 17.2, 0], [-7.5, 17.2, 0], [7.5, 17.2, 0], [14, 18.3, 0],
  [23, 18.3, 0], [30, 17.3, 0], [36, 15.4, 0], [37, 14.7, 0]];
const SECTION = [[0, .54], [.25, .54], [.61, .486], [.83, .355], [.963, .203], [1, .15],
  [1, -.07], [.95, -.205], [.71, -.418], [.42, -.50], [0, -.5]];

function fuselage(g, lamps, side) {
  const frames = FRAMES.map(([z, w, y]) => SECTION.map(([x, h]) => [x * w, h * w + y, z]));
  for (const end of [0, frames.length - 1]) {
    const p = frames[end], centre = [0, FRAMES[end][2], FRAMES[end][0]];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1].slice(), b = p[i].slice(); a[0] *= side; b[0] *= side;
      if ((side > 0) !== !!end) g.quad(centre, a, b, b, GRAPHITE);
      else g.quad(centre, b, a, a, GRAPHITE);
    }
  }
  for (let j = 0; j < frames.length - 1; j++) {
    const p = frames[j], q = frames[j + 1];
    const panels = p.slice(1).map((a, i) => facet(side, p[i], q[i], q[i + 1], a));
    const colors = [ARMOR, TITANIUM, SILVER, GUNMETAL, TITANIUM, GRAPHITE, ARMOR, GUNMETAL, ARMOR, GRAPHITE];
    panels.forEach((draw, i) => draw(g, j === 0 ? GRAPHITE : colors[i]));
    if (j < 2 || j === 12) continue;
    const [roof, deck, ridge, shoulder, rail, belt, sill, belly] = panels;
    // Overlapping upper shields, expansion joints and dark service hatches.
    ridge(g, j === 4 || j === 10 ? ARMOR : TITANIUM, .025, .035, .975, .93, .055);
    shoulder(g, j === 4 ? OCHRE : j === 10 ? ARMOR : TITANIUM, .025, .06, .98, .94, .06);
    rail(g, GRAPHITE, 0, .6, 1, .94, .05);
    sill(g, SILVER, .025, .09, .98, .23, .055);
    belly(g, GRAPHITE, .08, .2, .9, .83, .055);
    if (j === 4 || j === 6 || j === 9) {
      deck(g, GRAPHITE, .07, .1, .93, .91, .09);
      for (let i = 0; i < 6; i++) deck(g, ARMOR, .1 + .14 * i, .13, .17 + .14 * i, .87, .16);
      roof(g, GUNMETAL, .04, .08, .98, .92, .065);
    }
    if (j === 7) {
      // The hatch sits just behind the open door built by World.dock.
      const hatch = facet(side, [17.24, 2.9, -6.7], [17.24, 2.9, 6.7], [17.24, -6.5, 6.7], [17.24, -6.5, -6.7]);
      hatch(g, GRAPHITE);
      for (const u of [.03, .506]) {
        hatch(g, ARMOR, u, .03, u + .464, .97, .04);
        hatch(g, GUNMETAL, u + .026, .18, u + .438, .88, .065);
        hatch(g, ARMOR, u + .048, .22, u + .416, .85, .075);
        hatch(g, SLOT, u + .1, .38, u + .365, .63, .1);
        hatch(g, GRAPHITE, u + .134, .42, u + .33, .59, .135);
      }
      for (const u of [.008, .956]) hatch(g, OCHRE, u, .05, u + .036, .96, .12);
      shoulder(g, GRAPHITE, .23, .25, .77, .67, .105);
      shoulder(lamps, WHITE, .26, .37, .74, .5, .14);
      for (const u of [.08, .84]) {
        shoulder(g, GRAPHITE, u, .24, u + .08, .83, .11);
        shoulder(lamps, '#ffbb66', u + .02, .35, u + .06, .51, .145);
      }
    } else if (j === 4 || j === 9) {
      // Flush banks of manoeuvring ports between the cabin sections.
      belt(g, ARMOR, .035, .02, .965, .96, .055);
      belt(g, SLOT, .1, .13, .9, .86, .12);
      for (const v of [.27, .54]) for (const u of [.15, .405, .66]) {
        belt(g, GUNMETAL, u, v, u + .19, v + .21, .17);
        belt(g, SLOT, u + .024, v + .04, u + .166, v + .17, .185);
      }
    } else if (j === 3 || j === 5 || j === 6 || j === 8) {
      // Individual armoured window reveals, warm interiors and lamp strips.
      for (let i = 0; i < 3; i++) {
        const u = i / 3, lit = (i + 2 * j) % 5;
        belt(g, GUNMETAL, u + .02, .1, u + .31, .85, .04);
        belt(g.as(GLASS), SLOT, u + .048, .17, u + .28, .78, .08);
        g.as(PLATE);
        if (lit) belt(lamps, lit === 2 ? '#eab57d' : '#78a9bd', u + .065, .27, u + .264, .57, .115);
        belt(lamps, COOL, u + .064, .22, u + .265, .275, .13);
      }
    } else {
      for (let i = 0; i < 6; i++) belt(g, GUNMETAL, .06 + .15 * i, .06, .13 + .15 * i, .94, .09);
    }
  }

  // Raised flight deck with a wraparound armoured windscreen, exposed
  // mullions and a narrow white brow. The aft edge blends into the spine.
  const chin = [0, 3.9, -44.6], corner = [7.65, 3.9, -41.1], crown = [0, 8.32, -38.7], back = [7.65, 8.32, -35.2];
  facet(side, [0, -.4, -46.9], chin, corner, [7.65, -.4, -43.4])(g, ARMOR);
  facet(side, [7.65, -.4, -43.4], corner, [9.1, 3.9, -34.9], [9.1, -.4, -35])(g, ARMOR);
  const front = facet(side, chin, crown, back, corner);
  front(g, GRAPHITE);
  for (const u of [0, .5]) {
    front(g.as(GLASS), '#24455b', .14, u + .027, .87, u + .473, .065);
    front(lamps, '#88c1d7', .22, u + .056, .29, u + .441, .10);
    front(lamps, COOL, .78, u + .056, .82, u + .441, .10);
  }
  g.as(PLATE);
  front(g, SILVER, .9, 0, 1, 1, .11);
  const sideGlass = facet(side, corner, back, [9.1, 8.32, -29], [9.1, 3.9, -34.9]);
  sideGlass(g, GRAPHITE);
  sideGlass(g.as(GLASS), '#264459', .15, .045, .875, .93, .07);
  sideGlass(lamps, COOL, .77, .08, .82, .89, .1);
  g.as(PLATE);
  facet(side, crown, [0, 8.58, -27], [9.1, 8.32, -29], back)(g, TITANIUM);
  facet(side, [0, 8.58, -27], [0, 8, -22], [8, 7, -22], [9.1, 8.32, -29])(g, ARMOR);
  facet(side, [9.1, 3.9, -34.9], [9.1, 8.32, -29], [8, 7, -22], [9, 4, -24])(g, GUNMETAL);
  // Cheek-mounted optics with swept armoured fairings.
  const eye = [7, -.6, -44], rim = [9.2, -.6, -43], tip = [8.4, -3.2, -42.6];
  const inlet = facet(side, [6.5, -3, -43.4], eye, rim, tip);
  inlet(g, GUNMETAL);
  inlet(g, SLOT, .13, .12, .88, .91, .065);
  inlet(lamps, COOL, .5, .24, .66, .83, .11);
  inlet(lamps, '#88aabe', .28, .24, .38, .83, .11);
  const cheek = facet(side, tip, rim, [18.4, -.6, -22], [18.4, -4.8, -22]);
  cheek(g, ARMOR); cheek(g, GRAPHITE, .21, .24, .68, .95, .14);
  for (let i = 0; i < 6; i++) cheek(g, GUNMETAL, .22, .46 + .08 * i, .65, .49 + .08 * i, .21);
  cheek(g, OCHRE, .1, .32, .83, .39, .18);
  facet(side, eye, [14, -.6, -22], [18.4, -.6, -22], rim)(g, TITANIUM);
  facet(side, [6.5, -3, -43.4], tip, [18.4, -4.8, -22], [8, -4.8, -22])(g, GRAPHITE);
  const bay = facet(side, [18.4, -.6, -22], [18.4, -.6, -8], [18.4, -4.8, -8], [18.4, -4.8, -22]);
  bay(g, GUNMETAL); bay(g, ARMOR, .035, .06, .965, .91, .075);
  bay(g, GRAPHITE, .09, .2, .91, .68, .15);
  for (let i = 0; i < 4; i++) bay(g, TITANIUM, .11 + i * .203, .29, .285 + i * .203, .57, .21);
  facet(side, [14, -.6, -22], [14, -.6, -8], [18.4, -.6, -8], [18.4, -.6, -22])(g, TITANIUM);
  facet(side, [8, -4.8, -22], [18.4, -4.8, -22], [18.4, -4.8, -8], [8, -4.8, -8])(g, GRAPHITE);
  facet(side, [18.4, -.6, -8], [13, -.6, -8], [13, -4.8, -8], [18.4, -4.8, -8])(g, GRAPHITE);
}

// Tapered wing box, replaceable leading edges and split trailing flaps.
function wing(g, lamps, side) {
  const nav = side < 0 ? '#ff6046' : '#68ffb0';
  const sections = [[15.7, 6.9, 30, .8, -3.3], [23, 13.8, 32, .25, -1.95], [33, 24, 30, -.45, -1.25]];
  const points = sections.map(([x, z, tail, y, bottom]) => [[x, y, z], [x, y, tail], [x, bottom, tail], [x, bottom, z]]);
  for (let i = 0; i < 2; i++) {
    const p = points[i], q = points[i + 1];
    const top = facet(side, p[0], p[1], q[1], q[0]), lower = facet(side, p[2], p[3], q[3], q[2]);
    top(g, GRAPHITE); lower(g, GUNMETAL);
    facet(side, p[3], p[0], q[0], q[3])(g, TITANIUM);
    facet(side, p[1], p[2], q[2], q[1])(g, SLOT);
    top(g, SILVER, 0, 0, .08, 1, .055);
    top(g, i ? ARMOR : TITANIUM, .125, .01, .73, .99, .07);
    top(g, OCHRE, .135, .01, .185, .99, .1);
    lower(g, ARMOR, .285, .01, .84, .99, .065);
    for (const v of [.02, .515]) {
      top(g, GUNMETAL, .755, v, .978, v + .465, .11);
      lower(g, GRAPHITE, .02, v, .24, v + .465, .08);
      top(g, SILVER, .789, v + .04, .89, v + .066, .135);
    }
    if (!i) {
      top(g, SLOT, .25, .46, .66, .88, .105);
      for (let j = 0; j < 7; j++) top(g, GUNMETAL, .275 + j * .054, .475, .30 + j * .054, .865, .16);
    } else {
      top(g, SILVER, .19, .74, .73, .80, .125);
      top(g, SILVER, .19, .83, .73, .855, .125);
    }
  }
  const x = 33 * side;
  g.rbox(1.36, 1.63, 9.8, .53, GUNMETAL, { x, y: -.83, z: 26.5 });
  g.rbox(1.5, .55, 3.2, .24, SILVER, { x, y: -.13, z: 25.1 });
  lamps.box(1.19, .76, .48, nav, { x, y: -.78, z: 21.68 });
  lamps.box(.24, .4, 3.15, nav, { x: x + side * .65, y: -.81, z: 24 });
  lamps.box(1.07, .46, .45, COOL, { x, y: -.78, z: 31.35 });

  // Twin canted stabilizers. Interrupted registration stencil reads 07
  // on both sides, including the reverse of the port fin.
  const fin = (o) => [[11 + o, 4, 17.4], [15 + o, 15.2, 30.4], [15 + o, 15.2, 36.2], [11 + o, 4, 37]];
  const a = fin(.74), b = fin(-.74), out = facet(side, ...a);
  out(g, ARMOR);
  facet(side, ...b.slice().reverse())(g, GUNMETAL);
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    facet(side, a[i], b[i], b[k], a[k])(g, i === 0 ? SILVER : GRAPHITE);
  }
  out(g, GRAPHITE, .82, .02, .98, .99, .06);
  out(g, OCHRE, .845, .02, .945, .99, .09);
  out(g, GUNMETAL, .04, .04, .31, .97, .06);
  const ink = (a, b, c, d) => out(g, WHITE, a, side < 0 ? b : 1 - d, c, side < 0 ? d : 1 - b, .09);
  for (const u of [.44, .685]) ink(u, .31, u + .055, .492);
  for (const v of [.31, .442]) {
    ink(.49, v, .576, v + .05); ink(.608, v, .69, v + .05);
  }
  ink(.685, .54, .74, .727); ink(.44, .674, .689, .727);
  out(lamps, COOL, .955, .78, 1, 1, .12);
}

// Nested ceramic nozzle, heat shields with expansion gaps, and a
// recessed blue-white throat. The lamps go out with the cabin in Boom.
const ENGINES = [[-10.5, 0], [0, 1], [10.5, 0]];
function engine(g, lamps, x, y) {
  const axis = { x, y, rx: Math.PI / 2 };
  const rim = (r, z, a) => [x + r * Math.cos(a), y + r * Math.sin(a), z];
  g.as(STEEL).lathe([[4, 29], [5.55, 34], [5.05, 37.5], [4.94, 38], [4.15, 39.5],
    [4.6, 43.6], [4.25, 43.6], [3.05, 40.4], [2.85, 39.4], [0, 39.4]], GRAPHITE, axis, 32);
  for (const z of [36.65, 37.6, 38.45]) {
    const r = z > 38 ? 4.73 : 5.16;
    g.cyl(r, r + .11, .37, TITANIUM, { ...axis, z }, 32, true);
  }
  lamps.cyl(2.8, 2.8, .14, '#68b4dc', { ...axis, z: 39.58 }, 24);
  lamps.lathe([[3.89, 42.96], [3.52, 42.08]], COOL, axis, 32);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, b = (i + .92) / 16 * TAU;
    const petal = facet(1, rim(4.26, 39.65, a), rim(4.26, 39.65, b), rim(4.75, 43.65, b), rim(4.75, 43.65, a));
    petal(g, i % 2 ? ARMOR : GUNMETAL);
    petal(g, TITANIUM, .06, .78, .94, .94, .07);
    if (i % 2) petal(lamps, '#88c9e2', .3, .13, .7, .28, .09);
  }
  g.as(PLATE);
}

function gear() {
  // Same four hardpoints and ground contact as the flight animation.
  const f = new Geo().as(STEEL);
  f.cyl(1.25, 1.09, 4.55, GUNMETAL, { y: -1.42 }, 16)
    .cyl(1.23, 1.23, .54, TITANIUM, { y: -3.52 }, 16)
    .cyl(.72, .72, 4.3, SILVER, { y: -5.78 }, 12)
    .cyl(.96, 1.4, 1.66, ARMOR, { y: -7.95 }, 12)
    .cyl(2.05, 2.74, .68, GUNMETAL, { y: -8.78 }, 16)
    .cyl(2.75, 2.81, .36, GRAPHITE, { y: -9.27 }, 16);
  f.cyl(.41, .41, 2.22, TITANIUM, { y: -7.81, rx: Math.PI / 2 }, 10);
  for (const s of [-1, 1]) {
    f.cyl(.23, .23, 7.83, ARMOR, { z: s * 2.22, y: -4.34, rx: s * .46 }, 8);
    f.cyl(.42, .42, 3.1, GUNMETAL, { z: s * 3.28, y: -2.22, rx: s * .46 }, 8);
    f.box(.26, .88, 1.55, OCHRE, { x: s * 1.04, y: -2.46 });
  }
  return f.build();
}

function airframe() {
  const g = new Geo().as(PLATE), lamps = new Geo();
  for (const s of [-1, 1]) {
    fuselage(g, lamps, s);
    wing(g, lamps, s);
    // Armoured fairings cradle the engines and support the aft fins.
    const x = s * 13;
    g.rbox(5.9, 6, 20, 1.9, GUNMETAL, { x, y: 4.6, z: 25.6 })
      .rbox(4.8, 1.3, 13.6, .54, ARMOR, { x, y: 7.2, z: 23.9 })
      .rbox(3.2, .8, 6.3, .27, GRAPHITE, { x, y: 7.65, z: 20.8 });
    for (let i = 0; i < 6; i++) g.box(2.8, .22, .45, TITANIUM, { x, y: 8.1, z: 18.5 + i * .92, rx: -.3 });
    g.rbox(1.2, .82, 21, .35, ARMOR, { x: s * 3.5, y: 9.27, z: -6.8 });
    for (let i = 0; i < 3; i++) lamps.box(.5, .2, 1.25, COOL, { x: s * 3.5, y: 9.69, z: -15 + 1.7 * i });
  }
  // Recessed pressure hatch and a protected communications array.
  g.cyl(3.23, 3.91, .77, GRAPHITE, { y: 9.42 }, 16)
    .cyl(2.93, 3.05, .46, TITANIUM, { y: 9.81 }, 16)
    .cyl(2.46, 2.46, .3, ARMOR, { y: 9.99 }, 16);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    g.box(.65, .27, .77, i % 2 ? GUNMETAL : OCHRE, { x: Math.sin(a) * 2.72, y: 10.1, z: Math.cos(a) * 2.72, ry: a });
  }
  g.rbox(5.3, 1.54, 15, .7, GUNMETAL, { y: 9.65, z: 19.3 })
    .dome(2.04, TITANIUM, { y: 10.2, z: 16.6, sy: .67 }, 16);
  for (const z of [21, 23.4]) g.cyl(.09, .26, 3, ARMOR, { y: 11.82, z, rx: .3 }, 8);
  lamps.box(.36, .3, .36, '#ff6545', { y: 13.29, z: 23.85 });
  for (const [x, y] of ENGINES) engine(g, lamps, x, y);
  return { hull: g.build(), lights: lamps.build(), foot: gear(), finish: lit({ plate: 4.4 }), glow: glow() };
}

let craft;
export function shipModel() {
  const root = new THREE.Group(), parts = craft ||= airframe();
  root.add(new THREE.Mesh(parts.hull, parts.finish), new THREE.Mesh(parts.lights, parts.glow));
  root.flames = ENGINES.map(([x, y]) => {
    const m = plume(6.6, 34), h = halo('#aceaff', 15, { opacity: .55 });
    m.position.set(x, y, 43.4); h.position.set(x, y, 46); root.add(m, h); m.h = h; return m;
  });
  root.thrust = (k, t) => {
    for (const [i, f] of root.flames.entries()) {
      f.visible = f.h.visible = k > .02;
      f.scale.set(.7 + k * .3, .7 + k * .3, k * (.85 + Math.sin(t * 37 + i * 2) * .12));
      f.h.scale.setScalar(8 + k * 9);
    }
  };
  root.legs = [[-9, -22], [9, -22], [-11, 22], [11, 22]].map(([x, z]) => {
    const m = new THREE.Mesh(parts.foot, parts.finish);
    m.position.set(x, -6.5, z); m.scale.y = .01; m.visible = false; root.add(m); return m;
  });
  return root;
}
