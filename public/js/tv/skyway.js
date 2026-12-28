// The way to a world: a star, its solar system with a few other planets, and then the world itself with its moons (or it is the moon).
// And what is wrapped around that world: the veil of air you dive into, and the sea of clouds.
import * as THREE from 'three';
import { makePlanet, rockGeo, rockMat, WORLDS } from '../space.js';
import { halo, noise } from '../mats.js';
import { clamp, lerp, noise2, rng, shuffle, smooth, TAU } from '../util.js';

export const R0 = 230;                                 // how big the world is
const V = new THREE.Vector3(), HOME = [-250, 60, -3600]; // where it is; the star is at 0, 0, 0 and we come from +z
// the air of each world, from outside in: white, gray or yellow
const AIR = { ice: '#f2f8ff', ice2: '#f4ecfb', ice3: '#eafaf4', jungle: '#a9b8a4', marsh: '#e6c98a', crystal: '#f6dfae', glass: '#fff2c4', ocean: '#f2c67e', brine: '#fff0dc', well: '#a9b8c8', shadow: '#8f8b9c' };
export const airOf = w => AIR[w.look] || '#eef4fa';
// not every world is a planet: some are the moon of a giant
export const isMoon = w => !WORLDS[w.look].ring && !WORLDS[w.look].moon && rng(w.seed * 7 + 3)() < .75;

export class Way {
  constructor(st, w, near = false) {
    this.st = st; this.w = w; const r = this.root = new THREE.Group(), q = rng(w.seed * 7 + 3); q(); st.space.add(r); st.star.visible = false; this.spin = []; this.sys = new THREE.Group(); r.add(this.sys); this.t = 0;
    if (!near) {
      const warm = ['#ffd9a0', '#ffe9c8', '#cfe2ff', '#ffb98a'][w.seed % 4]; this.sun = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(warm).multiplyScalar(2.6), fog: false })); this.glow = halo(warm, 1500, { fog: false }); this.spark = halo('#ffffff', 520, { fog: false }); this.sys.add(this.sun, this.glow, this.spark);
      // a different handful of planets on every trip
      const L = ['gas', ...shuffle(Object.keys(WORLDS).filter(k => k !== 'gas' && k !== 'earth' && k !== w.look))]; this.rings = new THREE.MeshBasicMaterial({ color: '#8fc4ff', transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
      [[-1150, -150, 2750, 170], [640, 190, 1650, 62], [-1330, 260, 260, 84], [1250, 120, -1500, 70]].forEach(([x, y, z, s], i) => { const p = makePlanet(L[i], { segs: 72, sun: [x < 0 ? .75 : -.75, .3, .6] }); p.position.set(x, y, z); p.scale.setScalar(s); this.sys.add(p); this.spin.push(p); const d = Math.hypot(x, z), o = new THREE.Mesh(new THREE.RingGeometry(d - 3, d + 3, 160), this.rings); o.rotation.x = -Math.PI / 2; o.position.y = y * .4 - 60; this.sys.add(o); });
    }
    const h = this.home = new THREE.Group(); h.position.set(...HOME); r.add(h); this.dest = makePlanet(w.look, { segs: 112 }); this.dest.scale.setScalar(R0); h.add(this.dest); this.spin.push(this.dest); this.moons = [];
    if (isMoon(w)) { const g = this.giant = makePlanet('gas', { segs: 96 }); g.scale.setScalar(1150); g.position.set(-1500, 520, -2700); g.rotation.z = .35; h.add(g); this.spin.push(g); }
    for (let i = 0, n = 1 + (q() * 2.99 | 0); i < n; i++) { const m = new THREE.Mesh(rockGeo(i % 4, 0, 6), rockMat({ scale: 1.2 })); m.scale.setScalar(20 + q() * 26); h.add(m); this.moons.push({ m, d: R0 * (2 + i * .75 + q() * .4), a: q() * TAU, v: .1 - i * .025, k: q() * .7 - .1 }); }
  }
  // somebody lives up there: a small station going around the world
  orbit(o) { this.base = o; o.root.scale.setScalar(1.5); this.home.add(o.root); }
  // put the eye at (x, y, z), measured from the star
  // (farther than we can draw, everything is made smaller instead: it looks the same)
  from(x, y, z) { const f = Math.min(1, 7900 / Math.abs(z)); this.root.scale.setScalar(f); this.root.position.set(-x * f, -y * f, -z * f); if (this.sun) { this.rings.opacity = .3 * smooth(7200, 5400, z) * smooth(-2200, -900, z); const far = smooth(9000, 60000, z), tw = 1 + Math.sin(this.t * 5) * .1 * far; this.glow.scale.setScalar(Math.max(1400, z * .03) * tw); this.spark.scale.setScalar(Math.max(480, z * .014) * tw); this.glow.material.opacity = .16 + .6 * smooth(1800, 7000, z); this.spark.material.opacity = .4 + .6 * smooth(1500, 6000, z); /* close by it would paint the whole window */ } }
  // near the world: d away from its middle, (x, y) how far it is from the middle of the picture
  close(d, x = 0, y = 0) { this.from(HOME[0] - x, HOME[1] - y, HOME[2] + d); }
  tick(dt) { this.t += dt; for (const p of this.spin) { p.spin.rotation.y += dt * .02; p.u.t.value = this.t; } if (this.base) { const a = (this.t - 17) * .13; this.base.root.position.set(Math.sin(a) * R0 * 1.42, -45 - Math.sin(a) * 40, Math.cos(a) * R0 * 1.42); this.base.tick(dt); } for (const o of this.moons) { o.a += o.v * dt; o.m.position.set(Math.cos(o.a) * o.d, Math.sin(o.a) * o.d * o.k, Math.sin(o.a) * o.d); o.m.rotation.y += dt * .05; } }
  free() { this.base?.free(); this.root.removeFromParent(); this.st.star.visible = true; this.sun?.geometry.dispose(); }
}

// Air in front of the window: 0 nothing, 1 you see nothing else. hot: the glow of the way in, from the edges
export class Veil {
  constructor(scene, color) {
    this.u = { c: { value: new THREE.Color(color) }, a: { value: 0 }, hot: { value: 0 }, t: { value: 0 }, tN: { value: noise() }, k: { value: 1.25 } }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 q;uniform vec3 c;uniform float a,hot,t,k;uniform sampler2D tN;void main(){float r=length(q),n=texture2D(tN,q*.22+vec2(t*.05,t*.23)).r*.6+texture2D(tN,q*.6-vec2(t*.09,-t*.5)).r*.4;float A=clamp(a*1.5-.5*(1.-a)*n,0.,1.);float h=hot*smoothstep(.15,1.25,r+(n-.5)*.9)*(.75+.5*n);vec3 f=mix(vec3(1.,.27,.06),vec3(1.,.72,.3),h);float o=1.-(1.-A)*(1.-h);gl_FragColor=vec4(mix(f*1.5,c*k*(.94+.1*n),A/max(o,.001)),o);}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 9999; scene.add(this.m);
  }
  set(a, hot = 0) { this.u.a.value = clamp(a, 0, 1); this.u.hot.value = clamp(hot, 0, 1); this.m.visible = a > .003 || hot > .003; }
  tick(dt) { this.u.t.value += dt; }
  free() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

// Above, a white sea all the way to the horizon; from below, a gray ceiling. Under it lies the land, with hills far off to both sides
export const DECK = 300;
export class Clouds {
  constructor(W, sun) {
    const P = W.P, n = noise2(W.seed + 77), N = 150, X = 6400, g = new THREE.PlaneGeometry(X, X, N, N).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 44 * n(x * .0055, z * .0055) + 30 * n(x * .012, z * .012) + 13 * n(x * .021, z * .021) - 14); } g.computeVertexNormals(); this.root = new THREE.Group();
    const C = c => ({ value: new THREE.Color(c) }), top = new THREE.Color(P.snow).lerp(new THREE.Color('#ffffff'), .55), low = new THREE.Color(P.amb).lerp(top, .12); this.u = { top: { value: top }, low: { value: low }, sunC: C(P.sun), hor: { value: new THREE.Color(P.hor).lerp(new THREE.Color(P.haze), .3) }, sun: { value: sun.clone().normalize() }, tN: { value: noise() }, a: { value: 1 } };
    this.deck = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: this.u, vertexShader: `varying vec3 w,n;void main(){vec4 q=modelMatrix*vec4(position.x,position.y*mix(.12,1.,smoothstep(${DECK - 8}.,${DECK + 8}.,cameraPosition.y)),position.z,1.);w=q.xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: 'varying vec3 w,n;uniform vec3 top,low,sunC,hor,sun;uniform sampler2D tN;uniform float a;void main(){float d=distance(cameraPosition,w),f=texture2D(tN,w.xz*.0022).r*.6+texture2D(tN,w.xz*.0085).r*.4;vec3 N=normalize(n+vec3(f-.5,0.,.5-f)*.7);float l=smoothstep(-.05,.95,dot(N,sun)+.12+w.y*.004-1.2);bool under=cameraPosition.y<w.y;vec3 c=under?mix(low,hor,.35)*(.62+.35*f):mix(low,top*mix(vec3(1.),sunC,.35),l)*(.86+.28*f);c=mix(c,hor,smoothstep(700.,3100.,d));gl_FragColor=vec4(c,a*(under?smoothstep(60.,520.,d):smoothstep(12.,90.,d)));}' }));
    this.deck.position.set(900, DECK, 0); this.deck.renderOrder = 5; this.root.add(this.deck);
    const M = 110, L = new THREE.PlaneGeometry(4600, 5200, M, M).rotateX(-Math.PI / 2), q = L.attributes.position, col = [], lit = [], A = new THREE.Color(P.snow), B = new THREE.Color(P.shade), K = new THREE.Color(P.rock), k = new THREE.Color(); for (let i = 0; i < q.count; i++) { const x = q.getX(i) + 2560, z = q.getZ(i), h = Math.abs(n(x * .0045, z * .0045)), far = smooth(270, 900, Math.abs(z)); q.setY(i, -9 + 5 * n(x * .02, z * .02) + far * (150 * (1 - h) ** 2 + 26 * n(x * .017, z * .017))); k.copy(A).lerp(B, clamp(.4 + n(x * .01, z * .01) * .6, 0, 1)).lerp(K, far * h * .7); col.push(k.r, k.g, k.b); lit.push(0, 0, 0, 1); }
    L.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); L.setAttribute('aLit', new THREE.Float32BufferAttribute(lit, 4)); L.computeVertexNormals(); this.L = L;
  }
  land(m) { const o = new THREE.Mesh(this.L, m); o.position.set(2560, 0, 0); this.root.add(o); return this; }
  // how much of the ceiling is left
  set(a) { this.u.a.value = a; this.deck.visible = a > .01; }
  free() { this.root.removeFromParent(); this.root.traverse(o => o.geometry?.dispose()); this.deck.material.dispose(); }
}
