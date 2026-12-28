// The big moments of a world that you can really see: a hole where somebody fell in, and one wonder per world.
// They run inside World, so the TV and every phone show the same thing.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { glow, glass, lit } from './mats.js';
import { rng, clamp, damp, smooth, hyp, TAU } from './util.js';

// what is under the surface: [water, edge, floating pieces]
const POOL = { ice: ['#0d3a66', '#f2fbff', '#d6f1ff'], garden: ['#3a2a14', '#6a5228', '#8a9a3a'], crystal: ['#5a1f7a', '#ffe2fb', '#ffc0f0'], tide: ['#7a2f10', '#d98a4a', '#ffb060'], dark: ['#0a0620', '#3a2a78', '#7a6ae0'] };
export const SECS = { underice: 7, mirror: 8, blink: 7, chime: 6, echo: 4, bonk: 2.5 };
const HARD = b => b === 'ice' || b === 'crystal';

export class Wonders {
  constructor(W) { this.W = W; this.holes = []; this.on = []; }
  add(o) { this.W.sc.add(o); return o; }
  drop(o) { o.removeFromParent(); o.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); }
  hole(i) {
    const b = POOL[this.W.biome] ? this.W.biome : 'ice', [deep, edge, bit] = POOL[b], hard = HARD(b), r = rng(i * 31 + 7), g = new THREE.Group(), w = new Geo(), e = new Geo(false, 2), n = 11, at = (k, q) => [Math.sin(k / n * TAU) * q, Math.cos(k / n * TAU) * q], R = Array.from({ length: n }, () => 1.25 + r() * (hard ? .4 : .15));
    w.cyl(1.5, 1.5, .02, (x, _, z) => mix(deep, edge, clamp(hyp(x, z) - 1.05, 0, .35)), { y: .02 }, 22);
    for (let k = 0; k < n; k++) { const [x, z] = at(k, R[k]); hard ? e.rbox(.62 + r() * .3, .16, .4, .04, edge, { x, z, y: .07, ry: k / n * TAU, rx: (r() - .5) * .5, rz: (r() - .5) * .3 }) : e.ball(.3 + r() * .12, edge, { x, z, y: .02, sy: .35 }, 10); }
    g.add(new THREE.Mesh(w.build(), glow()), new THREE.Mesh(e.build(), lit({ rim: .4 }))); g.bits = [0, 1, 2, 3, 4].map(k => { const p = new Geo(false, 2); hard ? p.rbox(.42 + r() * .25, .12, .34 + r() * .2, .03, bit, {}) : p.ball(.13 + r() * .1, bit, { sy: .7 }, 10); const m = new THREE.Mesh(p.build(), lit({ rim: .5 })); m.a = k / 5 * TAU + r(); m.q = .75 + r() * .3; g.add(m); return m; });
    g.visible = false; g.k = 0; return this.add(g);
  }
  start(id, x, z) {
    if (!SECS[id]) return; const W = this.W, w = { id, x, z, t: 0, y: W.hill(x, z), end: SECS[id] }, P = W.P;
    if (id === 'underice') { if (!W.lake) return; const g = new THREE.BufferGeometry(), n = 40, idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 9), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 4)); for (let i = 0; i < n - 1; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } g.setIndex(idx); w.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); w.m.frustumCulled = false; w.m.renderOrder = 2; w.a = Math.atan2(x - W.lake.x, z - W.lake.z) + Math.PI / 2; w.eyes = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(.17, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8ff7a', transparent: true, depthWrite: false })); m.renderOrder = 3; return this.add(m); }); w.o = [this.add(w.m), ...w.eyes]; }
    else if (id === 'chime' || id === 'echo' || id === 'bonk') { if (id === 'chime' && W.lake) { w.x = W.lake.x; w.z = W.lake.z; w.y = W.lake.y; } w.big = id === 'chime' && W.lake ? W.lake.r : id === 'echo' ? 4 : 3; w.o = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: P.glo, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.renderOrder = 6; return this.add(m); }); }
    else if (id === 'blink') { // an eye as big as a car, right there in the beach
      const g = new THREE.Group(), e = new Geo(false, 2), gl = new Geo(); e.ball(1.5, '#e9e2ff', { sy: .6 }, 30); gl.cyl(.72, .86, .1, (a, _, c) => mix('#ffe14a', '#7a3af0', clamp(hyp(a, c) / .8, 0, 1)), { y: .87 }, 30).rbox(.2, .14, 1, .06, '#08040f', { y: .9 }); g.eye = new THREE.Group(); g.eye.add(new THREE.Mesh(e.build(), lit({ rim: .3 })), new THREE.Mesh(gl.build(), glow())); g.lids = [-1, 1].map(s => { const q = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(1.72, 30, 14, 0, Math.PI, 0, Math.PI), this.lidM ||= lit({ vertexColors: false, color: mix(P.rock, P.deep, .35), feel: FEEL.matte, rim: .4 })); m.rotation.y = s > 0 ? 0 : Math.PI; m.scale.y = .68; q.add(m); q.s = s; return q; }); g.add(g.eye, ...g.lids); g.position.set(x, w.y - 1.4, z); w.o = [this.add(g)]; }
    else if (id === 'mirror') { // the other crew, made of glass, walking past the way you do
      w.o = [0, 1, 2, 3].map(i => { const g = new THREE.Group(), s = new Geo(false, 2), k = i % 2 ? .82 : 1; s.ball(.23, '#fff', { y: 1.62 }, 18).cap(.21, .42, '#fff', { y: 1.12 }, 14); g.add(new THREE.Mesh(s.build(), this.ghost())); g.legs = [-1, 1].flatMap(q => [[.1, .52, .82], [.27, .4, 1.3]].map(([dx, len, y], arm) => { const l = new Geo(false, 2); l.cap(arm ? .065 : .09, len, '#fff', { y: -len / 2 }, 10); const m = new THREE.Mesh(l.build(), this.ghost()); m.position.set(q * dx, y, 0); m.q = arm ? -q : q; g.add(m); return m; })); g.scale.setScalar(k); return this.add(g); }); w.a = Math.atan2(x, z) + Math.PI / 2; }
    this.on.push(w); return w;
  }
  ghost() { return this.ghostM ||= glass('#8a4aff', { body: .62, edge: .95, shine: 1.6, glow: 1 }); }
  tick(dt, e, me) {
    this.me = me;
    const W = this.W, t = W.t, L = W.lake; if (L) for (let i = 0; i < 4; i++) { const h = e.o?.find(q => q[0] === i); if (!h && !this.holes[i]) continue; const g = this.holes[i] ||= this.hole(i); if (h) { if (g.k < .02) g.k = .45; g.position.set(h[1], L.y + .03, h[2]); } g.k = damp(g.k, h ? h[3] : 0, h ? 11 : 5, dt); g.visible = g.k > .02; if (!g.visible) continue; g.scale.set(g.k, 1, g.k); for (const m of g.bits) { m.position.set(Math.sin(m.a + t * .12) * m.q, .06 + Math.sin(t * 2.2 + m.a * 3) * .035, Math.cos(m.a + t * .12) * m.q); m.rotation.set(Math.sin(t * 1.7 + m.a) * .16, m.a, Math.cos(t * 1.4 + m.a) * .16); } }
    for (const w of this.on.slice()) { w.t += dt; if (w.t > w.end) { w.o.forEach(o => this.drop(o)); this.on.splice(this.on.indexOf(w), 1); continue; } this[w.id === 'echo' || w.id === 'bonk' ? 'chime' : w.id](w); }
  }
  // a long dark shape that winds along just below the ice
  underice(w) {
    const L = this.W.lake, P = w.m.geometry.attributes.position, C = w.m.geometry.attributes.color, n = 40, dx = Math.sin(w.a), dz = Math.cos(w.a), len = L.r * 1.5, head = -L.r * 1.1 + (L.r * 2.2 + len) * w.t / w.end, off = L.r * .22; { const s = Math.min(L.r * .8, head - 1), q = Math.sin(s * .75 - w.t * 1.2) * 1.1 + off; w.x = L.x + dx * s + dz * q; w.z = L.z + dz * s - dx * q; }
    for (let i = 0; i < n; i++) { const u = i / (n - 1), s = head - u * len, q = Math.sin(s * .75 - w.t * 1.2) * 1.1 + off, wd = u < .12 ? .08 + Math.sqrt(u / .12) * 1.22 : 1.3 * (1 - (u - .12) / .88) + .08, cx = L.x + dx * s + dz * q, cz = L.z + dz * s - dx * q; for (const [j, o] of [[0, -1], [1, 0], [2, 1]]) { const x = cx + dz * o * wd, z = cz - dx * o * wd, a = smooth(.96, .8, this.W.lakeE(x, z)); P.setXYZ(i * 3 + j, x, L.y + .035, z); if (i === 2 && j !== 1) { const m = w.eyes[j / 2], k = .5; m.position.set(cx + dz * o * wd * k, L.y + .05, cz - dx * o * wd * k); m.material.opacity = a; m.visible = a > .02; } C.setXYZW(i * 3 + j, .004, .02, .07, (j === 1 ? .97 : .45) * a); } }
    P.needsUpdate = C.needsUpdate = true;
  }
  // rings that run out from where the sound came from
  chime(w) { w.o.forEach((m, i) => { const n = w.big > 5 ? 1.5 : .45, u = ((w.t - i * n) / (n * 4)); m.visible = u > 0 && u < 1; if (!m.visible) return; m.position.set(w.x, w.y + .12 + (w.big > 5 ? 0 : i * .5 + .4), w.z); const r = .4 + u * w.big; m.scale.set(r, 1, r); m.material.opacity = (1 - u) * .9; }); if (w.big > 5 && this.W.ice) this.W.ice.position.y += Math.sin(w.t * 34) * .02 * (1 - w.t / w.end); }
  blink(w) {
    const g = w.o[0], up = smooth(0, .9, w.t) * smooth(w.end, w.end - .8, w.t), shut = v => smooth(.16, 0, Math.abs(w.t - v)), k = smooth(.8, 1.5, w.t) * (1 - Math.max(shut(2.9), shut(3.35), smooth(5.6, 6, w.t)));
    g.position.y = w.y - 1.4 + up * 1.35; g.rotation.y = this.me ? Math.atan2(this.me.x - w.x, this.me.z - w.z) : 0; for (const l of g.lids) l.rotation.x = l.s * k * 1.05; g.eye.rotation.set(.5 + Math.sin(w.t * 1.3) * .14, 0, Math.sin(w.t * 1.9) * .3);
  }
  mirror(w) { const dx = Math.sin(w.a), dz = Math.cos(w.a), s0 = -7 + 14 * w.t / w.end, k = smooth(0, .8, w.t) * smooth(w.end, w.end - .8, w.t); w.o.forEach((g, i) => { const s = s0 - (i - 1.5) * 1.5, x = w.x + dx * s, z = w.z + dz * s, st = w.t * 7 + i; g.position.set(x, this.W.ground(x, z) + Math.abs(Math.sin(st)) * .04, z); g.rotation.y = w.a + Math.PI; const q = (i % 2 ? .82 : 1) * Math.max(.001, k); g.scale.set(q, Math.max(.001, q), q); g.legs.forEach(l => l.rotation.x = Math.sin(st) * .6 * l.q); }); }
}
