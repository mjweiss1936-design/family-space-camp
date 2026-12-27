// What drifts by on a long flight, far below the ship. A different sight on every trip, and never the world you are flying to.
import * as THREE from 'three';
import { makePlanet, rockGeo, rockMat, shipModel, WORLDS } from '../space.js';
import { Jelly } from '../critters.js';
import { halo } from '../mats.js';
import { shuffle } from '../util.js';

const R = Math.random, FAR = 900;
export class Cruise {
  constructor(st, stop, look) {
    this.st = st; this.stop = stop; this.root = new THREE.Group(); st.space.add(this.root); this.list = []; this.t = 0; this.side = R() < .5 ? -1 : 1; this.next = 0; this.special = false;
    this.looks = ['gas', ...shuffle(Object.keys(WORLDS).filter(k => k !== 'gas' && k !== 'earth' && k !== look)).slice(0, 2)]; this.n = 0; this.world(-150); this.rock(250); this.rock(-420); this.next = 15;
  }
  put(o, z, { x, y = -FAR, v = 24, spin = 0, tick } = {}) { o.position.set(x ?? this.side * (170 + R() * 70), y, z); this.side = -this.side; this.root.add(o); this.list.push({ o, v, spin, tick }); return o; }
  world(z = -780) { const p = makePlanet(this.looks[this.n++ % this.looks.length], { segs: 64 }); p.scale.setScalar(58 + R() * 40); this.put(p, z, { v: 22, spin: .05 }); }
  rock(z = -780, s = 10 + R() * 20) { const m = new THREE.Mesh(rockGeo(R() * 4 | 0, 0, 5), rockMat()); m.scale.setScalar(s); m.rotation.set(R() * 6, R() * 6, 0); this.put(m, z, { x: (R() < .5 ? -1 : 1) * (130 + R() * 170), v: 34 + R() * 26, spin: .3 }); }
  // the thing of the day, outside at breakfast
  show() {
    if (this.special) return; this.special = true; const k = this.stop; this.next = 9;
    if (k === 2) for (let i = 0; i < 46; i++) this.rock(-560 - R() * 900, 5 + R() * 22);
    else if (k === 3) for (let i = 0; i < 5; i++) { const g = new THREE.Group(), h = halo('#9fe4ff', 70, { fog: false }), m = new THREE.Mesh(rockGeo(i % 4, 1, 4), rockMat()); m.scale.setScalar(9); g.add(m, h); for (let j = 1; j < 16; j++) { const q = halo(j % 2 ? '#7fd0ff' : '#c8f0ff', 60 - j * 3, { opacity: .5 * (1 - j / 16), fog: false }); q.position.set(j * 5, 0, -j * 17); g.add(q); } this.put(g, -700 - i * 330, { x: (i % 2 ? 1 : -1) * (150 + R() * 90), v: 120 }); }
    else if (k === 4) for (let i = 0; i < 9; i++) { const c = new Jelly(), h = halo('#ff8ad8', 2.6, { opacity: .5, fog: false }); h.position.y = 1; c.root.add(h); c.root.scale.setScalar(i ? 34 + R() * 26 : 95); c.root.rotation.set(-1.1, R() * 6, 0); this.put(c.root, -560 - i * 90, { x: (i % 2 ? 1 : -1) * (130 + R() * 110), v: 42, tick: dt => c.tick(dt, {}) }); }
    else if (k >= 5) { const w = shipModel(); w.scale.setScalar(3.2); w.rotation.set(.3, 2.2, .5); w.thrust(0, 0); this.put(w, -760, { x: 215, v: 30, spin: .04 }); for (let i = 0; i < 14; i++) this.rock(-600 - R() * 400, 3 + R() * 6); }
    else { const p = makePlanet('gas', { segs: 80 }); p.scale.setScalar(125); this.put(p, -800, { x: 235, v: 30, spin: .05 }); for (let i = 0; i < 4; i++) this.rock(-560 - i * 130, 12 + R() * 16); }
  }
  // seen from beside the ship at night
  film(on) { if (on) { this.root.visible = false; const p = this.night = makePlanet('gas', { segs: 80 }); p.scale.setScalar(190); p.position.set(-900, -120, -620); this.st.space.add(p); } else { this.night?.removeFromParent(); this.night = null; this.root.visible = true; } }
  tick(dt) {
    this.t += dt; if (this.night) { this.night.spin.rotation.y += dt * .03; this.night.position.z += dt * 14; this.night.u.t.value = this.t; } this.next -= dt; if (this.next < 0) { this.next = 13 + R() * 6; this.n % 2 ? this.world() : (this.rock(), this.rock(), this.n++); }
    this.list = this.list.filter(q => { q.o.position.z += q.v * dt; const s = q.o.spin || (q.spin ? q.o : null); if (s) s.rotation.y += q.spin * dt; if (q.o.u) q.o.u.t.value = this.t; q.tick?.(dt); if (q.o.position.z < 860) return true; q.o.removeFromParent(); return false; });
  }
  free() { this.film(false); this.root.removeFromParent(); }
}
