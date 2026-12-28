// The home of the people you meet in space: a big slowly turning station in orbit, and the little fighters that live in it.
import * as THREE from 'three';
import { Geo, FEEL, mix } from '../geo.js';
import { lit, glow, halo } from '../mats.js';
import { CRITTERS } from '../critters.js';
import { clamp, damp, TAU } from '../util.js';

const ring = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); }, V = new THREE.Vector3(), W = new THREE.Vector3();
// about 60 meters across. f: one of the FOLK
export class Station {
  constructor(f) {
    const g = this.root = new THREE.Group(), h = new Geo(false, 2), l = new Geo(), c = f.color, d = f.dark, steel = mix('#8a94a4', c, .25); h.as(FEEL.steel);
    // the wheel: rooms with lit windows, spokes, and a hub with a tower on both sides
    ring(28, (a, i) => { h.rbox(7.2, 5, 5.4, .9, i % 4 ? mix(steel, d, .25) : c, { x: Math.cos(a) * 27, z: Math.sin(a) * 27, ry: -a + Math.PI / 2 }); for (const y of [-1.2, .5]) for (const k of [-.07, 0, .07]) l.rbox(1, .8, .3, .1, (i * 7 + k * 100 | 0) % 5 ? '#ffe7a8' : '#8fe8ff', { x: Math.cos(a + k) * 29.8, y, z: Math.sin(a + k) * 29.8, ry: -a + Math.PI / 2 }); });
    ring(28, a => l.ball(.42, c, { x: Math.cos(a) * 27, y: 3, z: Math.sin(a) * 27 }, 8)); ring(4, a => { h.cyl(1.3, 1.3, 23, steel, { x: Math.cos(a) * 14, z: Math.sin(a) * 14, rz: Math.PI / 2, ry: -a }, 14); h.rbox(5, 3.4, 5, .6, d, { x: Math.cos(a) * 13, z: Math.sin(a) * 13, ry: -a }); });
    h.lathe([[0, -15], [1.4, -14], [2.2, -9], [6.4, -5], [7.4, 0], [6.4, 5], [3.4, 8], [2, 13], [.5, 20], [0, 20]], (x, y) => mix(d, c, clamp(.5 + y * .05, 0, 1)), {}, 36); ring(14, a => { l.ball(.55, '#ffe7a8', { x: Math.cos(a) * 7.3, y: .6, z: Math.sin(a) * 7.3 }, 8); l.ball(.4, '#8fe8ff', { x: Math.cos(a) * 6.3, y: 4.6, z: Math.sin(a) * 6.3 }, 8); });
    // the open door the fighters come out of
    h.rbox(8, 5, 9, .8, steel, { z: 9, y: -7 }); l.rbox(6, 3.2, .4, .3, '#ffd28a', { z: 13.5, y: -7 }); g.add(new THREE.Mesh(h.build(), lit({ rim: .5 })), new THREE.Mesh(l.build(), glow())); this.lamp = halo(c, 9, { fog: false }); this.lamp.position.y = 21; this.air = halo(c, 95, { opacity: .1, fog: false }); g.add(this.lamp, this.air); g.rotation.set(.42, 0, -.2); this.t = 0;
  }
  tick(dt) { this.t += dt; this.root.rotateY(dt * .12); this.lamp.material.opacity = Math.max(0, Math.sin(this.t * 3.4)) ** 3; }
  free() { this.root.removeFromParent(); this.root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
}

const bubble = () => new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: .22, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
// Small copies of the big ship. home: where the station is. Hit one twice and its pilot floats off in a bubble; a while later the next one comes out
export class Fighters {
  constructor(S, f, make, n, home) { this.S = S; this.f = f; this.home = home; this.t = 0; this.out = []; this.list = Array.from({ length: n }, (_, i) => { const o = make(f), e = halo('#8fe0ff', 5, { opacity: .7, fog: false }); o.scale.setScalar(.2); e.position.z = -6; o.add(e); o.position.copy(home); o.visible = false; S.add(o); return { o, i, hp: 2, wait: .7 + i * .55, v: new THREE.Vector3(), hit: 0 }; }); }
  get live() { return this.list.filter(q => q.o.visible && q.wait <= 0); }
  // one shot. True when it is out of the fight
  shot(q) { q.hit = 1; if (--q.hp > 0) return false; const g = new THREE.Group(), c = new CRITTERS[this.f.kind](); c.root.scale.setScalar(.75); c.root.position.y = -.5; g.add(c.root, bubble()); g.children[1].scale.setScalar(1.7); g.position.copy(q.o.position); this.S.add(g); this.out.push({ g, c, t: 0, s: q.i % 2 ? 1 : -1 }); q.o.visible = false; q.wait = 9 + Math.random() * 4; q.o.position.copy(this.home); q.v.set(0, 0, 0); q.hp = 2; return true; }
  // mode: 'guard' around their ship, 'fight' swooping past, 'chase' behind us, 'home' back to the station. me: where we are, max: how many may be out
  tick(dt, mode, ship, me = { x: 0, y: 0 }, max = 9) {
    this.t += dt; const t = this.t; for (const q of this.list) {
      if (q.wait > 0) { if (mode === 'home' || q.i >= max) continue; if ((q.wait -= dt) > 0) continue; q.o.visible = true; } const a = q.i / this.list.length * TAU, i = q.i; if (!q.o.visible) continue;
      if (mode === 'fight') W.set(Math.sin(t * (.62 + i * .09) + i * 2.1) * 23 + me.x * .3, 2.5 + Math.sin(t * (.9 + i * .07) + i * 1.3) * 7, -33 + Math.cos(t * (.55 + i * .06) + i * 2.4) * 13); else if (mode === 'chase') W.set(ship.x + (i % 2 ? 1 : -1) * (9 + i * 2) + Math.sin(t * 1.3 + i) * 3, ship.y + Math.sin(t * 1.7 + i * 2) * 4, ship.z - 4 - i * 3); else if (mode === 'home') W.copy(this.home); else W.set(ship.x + Math.cos(t * .75 + a) * 13, ship.y + 1 + Math.sin(t * .75 + a) * 4.5 + Math.sin(t * 2 + i), ship.z + Math.sin(t * .75 + a) * 9);
      V.copy(W).sub(q.o.position); const far = V.length(), top = mode === 'home' ? 60 : far > 45 ? 95 : 30; V.multiplyScalar(Math.min(1.9, top / Math.max(far, .01))); q.v.x = damp(q.v.x, V.x, 3, dt); q.v.y = damp(q.v.y, V.y, 3, dt); q.v.z = damp(q.v.z, V.z, 3, dt); q.o.position.addScaledVector(q.v, dt); if (mode === 'home' && far < 12) { q.o.visible = false; continue; }
      if (q.v.lengthSq() > .5) { V.copy(q.o.position).add(q.v); q.o.up.set(clamp(-q.v.x * .03, -.8, .8), 1, 0).normalize(); q.o.lookAt(V); } q.hit = damp(q.hit, 0, 5, dt); q.o.rotateZ(Math.sin(t * 40) * q.hit * .5);
    }
    this.out = this.out.filter(b => { b.t += dt; b.c.tick(dt, { s: 0, v: 1 }); b.g.position.x += b.s * dt * 2; b.g.position.y += dt * (1.6 + Math.sin(b.t * 2)); b.g.position.z += dt * 2; b.g.rotation.z = Math.sin(b.t * 1.6) * .5; if (b.t < 8) return true; b.g.removeFromParent(); return false; });
  }
}
