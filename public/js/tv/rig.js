// A camera for little films: cut to a shot, or glide on to the next one. It shakes along with the ship.
import * as THREE from 'three';
import { lerp, smooth } from '../util.js';

export class Rig {
  constructor(st, scene, { space = false, near = .1, far = 900, sway = 1 } = {}) { Object.assign(this, { st, scene, space, sway, t: 0, u: 1, secs: 1, onTick: null }); this.cam = new THREE.PerspectiveCamera(50, st.w / st.h, near, far); this.a = this.b = { p: [0, 1, 5], l: [0, 1, 0], f: 50 }; }
  cut(p, l, f = 50) { this.a = this.b = { p, l, f }; this.u = 1; this.place(); return this; }
  glide(p, l, f, secs) { this.a = this.now(); this.b = { p, l, f: f ?? this.b.f }; this.u = 0; this.secs = secs; return this; }
  now() { const k = smooth(0, 1, this.u), L = (a, b) => a.map((v, i) => lerp(v, b[i], k)); return { p: L(this.a.p, this.b.p), l: L(this.a.l, this.b.l), f: lerp(this.a.f, this.b.f, k) }; }
  place() { const n = this.now(), s = this.st, j = (s.shake * .02 + s.jolt * s.jolt * .11) * this.sway, t = this.t, c = this.cam; c.position.set(n.p[0] + (Math.sin(t * 43) + Math.sin(t * 71)) * j, n.p[1] + (Math.sin(t * 53) + Math.sin(t * 89)) * j, n.p[2]); c.lookAt(...n.l); c.fov = n.f * Math.max(1, (16 / 9) / c.aspect); c.updateProjectionMatrix(); }
  tick(dt) { this.t += dt; this.u = Math.min(1, this.u + dt / this.secs); this.onTick?.(dt); this.place(); }
}
