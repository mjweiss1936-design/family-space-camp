// Everything outside the window: nebulae, stars, planets and rocks.
import * as THREE from 'three';
import { Geo, mix } from './geo.js';
import { glow, halo } from './mats.js';
import { rng, noise2, clamp, TAU, damp, lerp } from './util.js';

const N3 = `float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export const SKIES = {
  home: ['#2f6fd8', '#7a3fd0', '#ff7ab8', '#070b24', 3], drift: ['#1fa0b8', '#6a3fd6', '#ffb25a', '#060a22', 11],
  rose: ['#d8468f', '#5a3fd6', '#ffb25a', '#0c0824', 23], mint: ['#2fc48f', '#2f6fd8', '#d6ff8a', '#051424', 31], gold: ['#e08a2f', '#a03fa8', '#ffe08a', '#120a20', 47],
};
// Nebulae painted once into a cube, so they cost nothing afterwards.
export class Sky {
  constructor(renderer, size = 768) {
    this.r = renderer; this.u = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, d: { value: new THREE.Color() }, s: { value: 0 } };
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d0;void main(){d0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d0;uniform vec3 a,b,c,d;uniform float s;${N3}
void main(){vec3 v=normalize(d0),o=vec3(s);vec3 w=vec3(fb(v*1.6+o),fb(v*1.6+o+9.),fb(v*1.6+o+21.));vec3 p=v*2.+(w-.5)*2.6+o;float n=fb(p),m=fb(p*1.7+13.),k=fb(v*4.+w*2.+o);
float gas=pow(smoothstep(.34,.8,n),1.4),hot=pow(smoothstep(.5,.82,m),2.);vec3 q=d*(.8+n)+mix(b,a,smoothstep(.35,.68,m))*gas*(.3+.5*smoothstep(.4,.62,k))+c*hot*gas*.55;q*=mix(.55,1.,smoothstep(.3,.6,fb(v*3.1-w+o)));
vec3 z=v*150.,f=floor(z);float t=h3(f),u=h3(f+7.);q+=mix(vec3(.75,.88,1.),vec3(1.,.85,.65),u)*step(.986,t)*smoothstep(.34,.05,length(z-f-.5))*(.3+u*1.1);z=v*330.;f=floor(z);t=h3(f+3.);q+=vec3(.8,.9,1.)*step(.985,t)*smoothstep(.5,.1,length(z-f-.5))*.4;
q+=(h3(v*913.)-.5)*.006;gl_FragColor=vec4(max(q,0.),1.);}` })));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cam = new THREE.CubeCamera(.1, 10, this.rt); this.name = '';
  }
  set(name) { if (name === this.name) return this.rt.texture; this.name = name; const [a, b, c, d, s] = SKIES[name], u = this.u; u.a.value.set(a); u.b.value.set(b); u.c.value.set(c); u.d.value.set(d); u.s.value = s; const t = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.scene); this.r.toneMapping = t; return this.rt.texture; }
}

// The sky seen from the ground: painted once, with a giant ringed neighbor over the horizon.
export class Day {
  constructor(renderer, size = 640) {
    this.r = renderer; const V3 = () => ({ value: new THREE.Color() }), u = this.u = { zen: V3(), mid: V3(), hor: V3(), a: V3(), b: V3(), c: V3(), sun: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3() }, s: { value: 0 } };
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d0;void main(){d0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d0;uniform vec3 zen,mid,hor,a,b,c,sun,C;uniform float s;${N3}
void main(){vec3 v=normalize(d0);float h=v.y;vec3 q=mix(hor,mid,smoothstep(.0,.34,h));q=mix(q,zen,smoothstep(.22,.9,h));q+=c*.22*smoothstep(.22,.0,abs(h))*smoothstep(-.2,1.,dot(v,sun));
vec3 z=v*150.,f=floor(z);float t=h3(f),u=h3(f+7.);q+=vec3(.9,.95,1.)*step(.985,t)*smoothstep(.34,.05,length(z-f-.5))*(.3+u)*smoothstep(.18,.6,h);
float bb=dot(v,C),rr=.30,d2=1.-bb*bb;vec3 N0=normalize(vec3(.32,.9,.26));float tr=dot(C,N0)/dot(v,N0),th=1e5;
if(bb>0.&&d2<rr*rr){th=bb-sqrt(rr*rr-d2);vec3 n=(v*th-C)/rr;float w=fb(n*2.6+s),k=dot(n,N0)*6.+w*1.7;vec3 p=mix(a,b,.5+.5*sin(k*2.2));p=mix(p,c,smoothstep(.5,.8,fb(vec3(n.xz*2.4,k*1.6)+s)));float day=smoothstep(-.25,.7,dot(n,sun));p*=.28+.95*day;q=mix(q,p,mix(.72,.9,smoothstep(.0,.3,h))*smoothstep(rr*rr,rr*rr*.985,d2));}
if(tr>0.){vec3 e=v*tr-C;float l=length(e)/rr;if(l>1.32&&l<2.25&&tr<th+.0001){float k=.5+.5*sin(l*46.)*.6+.3*sin(l*19.);q=mix(q,mix(c,a,k*.6),.62*smoothstep(1.32,1.4,l)*smoothstep(2.25,2.1,l)*(.55+.45*k));}}
vec3 M=normalize(vec3(-C.z,.55,C.x));float mb=dot(v,M);if(mb>.9972){vec3 n=normalize(v-M*mb);float e=sqrt(1.-mb*mb)/.0747;vec3 nn=normalize(n*e-M*sqrt(max(0.,1.-e*e)));q=mix(q,mix(c,vec3(1.),.5)*(.35+.8*smoothstep(-.2,.7,dot(nn,sun)))*(.85+.3*fb(nn*4.)),.85*smoothstep(1.,.96,e));}
float g=max(dot(v,sun),0.);q+=vec3(1.,.9,.72)*(pow(g,900.)*3.+pow(g,60.)*.35+pow(g,9.)*.14);
float cl=fb(vec3(v.xz/(max(h,.0)+.22)*1.5,s))*.65+fb(vec3(v.xz/(max(h,.0)+.22)*5.,s+4.))*.35;q=mix(q,mix(hor,vec3(1.),.55),smoothstep(.5,.78,cl)*.55*smoothstep(.02,.14,h)*smoothstep(.75,.3,h));
gl_FragColor=vec4(max(q,0.),1.);}` })));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cam = new THREE.CubeCamera(.1, 10, this.rt);
  }
  set({ zen, mid, hor, big, sun, seed }) { const u = this.u, a = seed * 1.7; u.zen.value.set(zen); u.mid.value.set(mid); u.hor.value.set(hor); u.a.value.set(big[0]); u.b.value.set(big[1]); u.c.value.set(big[2]); u.sun.value.copy(sun); u.C.value.set(Math.sin(a) * .93, .36, Math.cos(a) * .93).normalize(); u.s.value = seed; const t = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.scene); this.r.toneMapping = t; return this.rt.texture; }
  free() { this.rt.dispose(); }
}

// Stars that rush past. They stretch into streaks with speed; warp 0-1 turns them into hyperspeed.
export class Stars {
  constructor(n = 900, R = 130, L = 900) {
    this.L = L; const g = new THREE.BufferGeometry(), P = [], E = [], S = [], C = [], r = rng(5);
    for (let i = 0; i < n; i++) { const a = r() * TAU, q = 14 + Math.pow(r(), .7) * R, x = Math.cos(a) * q, y = Math.sin(a) * q, z = r() * L, c = mix(['#ffffff', '#bfe0ff', '#ffe3bf', '#e6ccff'][i % 4], '#ffffff', r() * .5), k = .5 + r(); for (const e of [0, 1]) { P.push(x, y, z); E.push(e); S.push(k); C.push(c.r, c.g, c.b); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1)); g.setAttribute('k', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.u = { z: { value: 0 }, len: { value: 1 }, L: { value: L }, w: { value: 0 } };
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float e,k;attribute vec3 color;uniform float z,len,L,w;varying vec4 c;void main(){vec3 p=position;p.z=mod(p.z+z,L)-L+30.;float f=smoothstep(-L+30.,-L+260.,p.z);p.z-=e*len*k;c=vec4(mix(color,vec3(.55,.8,1.),w),f*(e>.5?.0:1.)*(.55+.45*k));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;}' })); this.mesh.frustumCulled = false;
  }
  tick(dt, speed, warp = 0) { this.u.z.value = (this.u.z.value + speed * dt) % this.L; this.u.len.value = 1.2 + speed * .035 + warp * 170; this.u.w.value = warp; }
}

// kind 0 banded gas, 1 ice, 2 living world with seas and clouds, 3 hot and cracked, 4 crystal
export const WORLDS = {
  earth: { kind: 2, c: ['#1f6fd0', '#4fae4a', '#d9c48a', '#9fd8ff'] }, ice: { kind: 1, c: ['#e6f7ff', '#8fcdf5', '#4a8fd8', '#bfeaff'] }, ice2: { kind: 1, c: ['#f0eaff', '#b8a5f5', '#6f6ae0', '#e0d0ff'] }, ice3: { kind: 1, c: ['#e2fff8', '#86e0d0', '#2fa0b0', '#c8fff0'] },
  jungle: { kind: 2, c: ['#1f9a8a', '#5fc23a', '#b8e04a', '#c8ffb0'] }, crystal: { kind: 4, c: ['#ff8ad8', '#8a4fe0', '#ffd0f0', '#ff9af0'] }, ocean: { kind: 2, c: ['#1f5fd8', '#2f8fe8', '#ffe0a0', '#8fd0ff'] }, shadow: { kind: 3, c: ['#2a2440', '#8a5cff', '#141024', '#9a7aff'] }, gas: { kind: 0, c: ['#ffb066', '#ffe0b0', '#d8643a', '#ffd0a0'] },
};
export function makePlanet(name, { segs = 64, sun = [.6, .45, .55] } = {}) {
  const w = WORLDS[name], u = { k: { value: w.kind }, c1: { value: new THREE.Color(w.c[0]) }, c2: { value: new THREE.Color(w.c[1]) }, c3: { value: new THREE.Color(w.c[2]) }, c4: { value: new THREE.Color(w.c[3]) }, sun: { value: new THREE.Vector3(...sun).normalize() }, t: { value: 0 }, sick: { value: 0 }, hit: { value: 0 }, hp: { value: new THREE.Vector3(0, 0, 1) }, heal: { value: 0 }, seed: { value: [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 37 } };
  const VS = 'varying vec3 o,n,e;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}';
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(1, segs, segs * .7 | 0), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec3 o,n,e;uniform vec3 c1,c2,c3,c4,sun,hp;uniform float k,t,sick,hit,heal,seed;${N3}
void main(){vec3 p=normalize(o),N=normalize(n);float day=smoothstep(-.2,.45,dot(N,sun));vec3 c,g=vec3(0.);vec3 q=p+seed;
if(k<.5){float w=fb(p*3.+vec3(0.,t*.01,0.)+seed),b=p.y*7.+(w-.5)*2.4;c=mix(c1,c2,.5+.5*sin(b*2.1));c=mix(c,c3,smoothstep(.55,.75,fb(vec3(p.xz*3.,p.y*16.)+seed)));}
else if(k<1.5){float w=fb(q*2.4),r=abs(fb(q*4.5+w*1.6)-.5)*2.;c=mix(c1,c2,smoothstep(.35,.62,w));c=mix(c,c3,smoothstep(.10,.0,r)*.85);c=mix(c,vec3(1.),smoothstep(.62,.9,abs(p.y)));c=mix(c,vec3(1.),.7*smoothstep(.52,.66,fb(q*3.4+vec3(t*.012,0.,w))));}
else if(k<2.5){float w=fb(q*2.1),h=w+fb(q*6.)*.16;float land=smoothstep(.555,.575,h);vec3 sea=mix(c1*.75,c1*1.25,smoothstep(.3,.56,h));c=mix(sea,mix(c2,c3,smoothstep(.6,.72,h)),land);c=mix(c,vec3(1.),smoothstep(.8,.9,abs(p.y)+fb(q*5.)*.12));float bad=sick*(1.-smoothstep(heal*3.4-.5,heal*3.4,acos(clamp(dot(p,hp),-1.,1.))));bad=sick*smoothstep(heal*3.4-.4,heal*3.4,acos(clamp(dot(p,hp),-1.,1.))+.001);c=mix(c,mix(vec3(.44,.36,.30),vec3(.62,.53,.42),w),bad*.82);
float cl=smoothstep(.5,.66,fb(q*3.+vec3(t*.014,w,0.))*.7+fb(q*11.)*.3);c=mix(c,vec3(1.),cl*.85*(1.-bad*.4));if(hit>0.){float a=acos(clamp(dot(p,hp),-1.,1.));float R=hit*2.2;g+=c4*(smoothstep(.10,.0,abs(a-R))*1.6*max(0.,1.-hit)+smoothstep(.5,.0,a)*.9*max(0.,1.-hit*.6));}}
else if(k<3.5){float w=fb(q*3.6),r=abs(fb(q*5.+w*2.)-.5)*2.;c=mix(c1,c3,w);g=c2*smoothstep(.11,.0,r)*1.5;}
else{vec3 z=q*3.4;vec3 f=floor(z+fb(q*2.)*2.);float w=h3(f);c=mix(c1,c2,w);c=mix(c,c3,step(.82,h3(f+3.)));g=c4*step(.93,w)*.5;}
float f=pow(1.-max(dot(N,e),0.),2.6);gl_FragColor=vec4(c*(day*1.25+.07)+g+mix(c4,vec3(.6,.8,1.),.4)*f*(day*.95+.05),1.);${OUT}}` }));
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.13, 48, 32), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: `varying vec3 o,n,e;uniform vec3 c4,sun;void main(){float f=max(-dot(normalize(n),e),0.);gl_FragColor=vec4(c4*pow(f*2.1,3.2)*smoothstep(-.4,.5,dot(normalize(n),sun))*.75,1.);}` }));
  g.add(ball, air); g.u = u; g.spin = ball; return g;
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
  const root = new THREE.Group(), g = new Geo(false, 2), l = new Geo(), W = '#f1f5ff', O = '#ff8a3d', D = '#39426b', S = '#c5d0ee';
  g.lathe([[0, -47], [4, -46.4], [8.2, -43], [11.5, -35], [15.5, -26], [16.5, -10], [16.5, 14], [15, 28], [12, 37], [0, 38]].map(([r, z]) => [r, z]).reverse().map(([r, z]) => [r, -z]), W, { rx: -Math.PI / 2, ry: 0, sx: 1.12, sz: .62 }, 36);
  g.lathe([[13.4, -31.5], [13.7, -30], [13.7, -27.5], [13.5, -26]].map(([r, z]) => [r * 1.06, -z]).reverse(), O, { rx: -Math.PI / 2, sx: 1.12, sz: .62 }, 36);
  for (const s of [-1, 1]) { g.at(s * 16, -1, 8, 0, g => { g.quad([0, .8, 9], [s * 15, 0, 13], [s * 15, 0, 3], [0, .8, -12], O).quad([0, .8, -12], [s * 15, 0, 3], [s * 15, 0, 13], [0, .8, 9], O).quad([0, -1.6, -12], [s * 15, -.4, 3], [s * 15, -.4, 13], [0, -1.6, 9], '#e06a24').quad([0, -1.6, 9], [s * 15, -.4, 13], [s * 15, -.4, 3], [0, -1.6, -12], '#e06a24').rbox(1.6, 2, 15, .7, W, { x: s * 15.4, z: 8 }).rbox(1.7, .6, 6, .3, O, { x: s * 15.4, y: .4, z: 5 }); }); for (let i = 0; i < 11; i++) { const z = -22 + i * 4.4, R = z < -10 ? 15.5 + (z + 26) / 16 : z < 14 ? 16.5 : 16.5 - (z - 14) * .107; l.rbox(.5, 1.7, 2.7, .2, '#ffe9a8', { x: s * (1.12 * Math.sqrt(R * R - 6.7) - .05), y: 1.6 - 0, z, ry: z < -10 ? s * -.07 : z > 14 ? s * .12 : 0, rz: s * .1 }); } for (let i = 0; i < 3; i++) g.cap(.7, 3, S, { x: s * 11, y: -9.6, z: -18 + i * 19 }, 8); }
  g.rbox(2, 9, 12, .9, O, { y: 12.6, z: 26, rx: -.35 }).rbox(2.1, 3, 6, .9, W, { y: 16.2, z: 29.6, rx: -.35 });
  g.rbox(17, 3.6, 7, 1.7, D, { y: 4.4, z: -35.5, rx: .42 }); l.rbox(15.6, 2.5, .6, .3, '#8fe8ff', { y: 5.7, z: -38.9, rx: .42 + Math.PI / 2 - 1.15 });
  for (const [x, y] of [[-9, 0], [0, 2], [9, 0]]) g.cyl(3.4, 4.6, 8, D, { x, y, z: 39, rx: Math.PI / 2 }, 28).cyl(4.7, 4.7, 1.4, O, { x, y, z: 42.6, rx: Math.PI / 2 }, 28).cyl(3.9, 3.9, .4, '#1a2040', { x, y, z: 43.3, rx: Math.PI / 2 }, 28);
  const body = new THREE.Mesh(g.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); root.add(body, new THREE.Mesh(l.build(), glow()));
  root.flames = [[-9, 0], [0, 2], [9, 0]].map(([x, y]) => { const f = new Geo(); f.cone(3.6, 17, '#5fc8ff', { rx: Math.PI / 2, z: 8.5 }, 20).cone(2.1, 11, '#ffffff', { rx: Math.PI / 2, z: 5.5 }, 16); const m = new THREE.Mesh(f.build(), glow({ transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, 43.4); root.add(m); const h = halo('#6fd0ff', 15, { opacity: .55 }); h.position.set(x, y, 46); root.add(h); m.h = h; return m; });
  root.thrust = (k, t) => { for (const [i, f] of root.flames.entries()) { f.visible = f.h.visible = k > .02; f.scale.set(.7 + k * .3, .7 + k * .3, k * (.85 + Math.sin(t * 37 + i * 2) * .12)); f.h.scale.setScalar(8 + k * 9); } };
  // legs fold out for landing
  root.legs = []; for (const [x, z] of [[-9, -22], [9, -22], [-11, 22], [11, 22]]) { const f = new Geo(); f.cyl(.8, .8, 9, S, { y: -4.5 }, 12).cyl(2.4, 2.8, .9, O, { y: -9 }, 18).cyl(1.2, 1.2, 3, D, { y: -1.4 }, 14); const m = new THREE.Mesh(f.build(), body.material); m.position.set(x, -6.5, z); m.scale.y = .01; m.visible = false; root.add(m); root.legs.push(m); }
  return root;
}
