// One world, kept from the way down until we leave: the scene, everything that moves in it, and how we look at it: through the bridge window, or close up.
import * as THREE from 'three';
import { World, TANK } from '../world.js';
import { Things, HUE } from '../things.js';
import { warm } from '../critters.js';
import { worldOf } from '../worlds.js';
import { rgb } from '../mats.js';
import { hyp, lerp, smooth } from '../util.js';

const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion(), BLUE = rgb('#7fdcff'), GLOW = HUE.map((h, i) => i ? rgb(h[0]) : BLUE);
export class Kit {
  constructor(g, w) {
    this.g = g; this.w = w; warm(w); const st = g.stage, W = this.world = new World(w.seed, w.res); this.scene = W.scene(st.r, true); this.things = new Things(this.scene, { big: 1.35, smoothing: 16 }); this.things.res = this.things.prize = w.res; this.things.ground = (x, z) => W.ground(x, z); this.cam = new THREE.PerspectiveCamera(36, st.w / st.h, .5, 2400); this.env = {}; this.zips = []; this.shot = { p: [0, 20, 60], l: [0, 0, 0], fov: 50 }; this.t = 0; this.ramp(1);
  }
  // 0 folded away, 1 down
  ramp(k) { const W = this.world; this.rampK = k; W.ramp.rotation.x = lerp(-Math.PI / 2, .385, k); W.ramp.scale.z = lerp(.38, 1, smooth(.3, 1, k)); W.doorGlow.opacity = W.doorO * k; /* it slides together while it folds up, so shut it is exactly as tall as the doorway */ }
  // a drop flies off to the tank
  zip(x, y, z, n = 1) { for (let i = 0; i < n; i++) this.zips.push({ x, y, z, t: -i * .11 }); }
  // Through the bridge window: the ship points its nose at everybody who walks around. high: how far up the pilot's eyes are
  window(high = 3.1, turn = -.17, nod = -.1) {
    const st = this.g.stage; this.high = high; this.turn = turn; this.nod = nod; this.win ||= { scene: this.scene, at: new THREE.Vector3(), turn: new THREE.Quaternion(), power: 1, by: this, tick: dt => this.tick(dt) }; st.custom = null; st.outside = this.win; this.look(); st.inner = st.inn = this.inner;
  }
  look() { const F = this.world.flakes, S = this.world.shipG, w = this.win, y = S.rotation.y; w.at.set(0, this.high, 5.5).applyAxisAngle(Y, y).add(S.position); w.turn.setFromAxisAngle(Y, y + Math.PI + this.turn).multiply(Q.setFromAxisAngle(X, this.nod)); F?.material.uniforms.c.value.copy(w.at); }
  // a close-up of one spot, from the side with the best view
  spot(x, z, y = 0) {
    const W = this.world; let best = null, bd = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, d = 6.4, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; let k = Math.cos(a) * .6 - Math.max(0, W.hill(X, Z) - y) * 2; for (const q of W.solid) if (q.h > 1.2) for (const u of [.45, 1]) k -= Math.max(0, q.r + .8 - hyp(lerp(x, X, u) - q.x, lerp(z, Z, u) - q.z)) * 3; for (const m of W.mesas) k -= Math.max(0, m.r + 1 - hyp(X - m.x, Z - m.z)) * 3; if (Z < 6 && Math.abs(X) < 6) k -= 9; if (k > bd) { bd = k; best = [X, Z]; } }
    const h = Math.max(W.hill(...best), y); this.shot = { p: [best[0], h + 2.7, best[1]], l: [x, y + 1.1, z], fov: 46 }; this.g.stage.custom = this;
  }
  tick(dt) {
    this.t += dt; const W = this.world, st = this.g.stage, C = this.cam, G = this.things.fx.glow; W.tick(dt, this.env); this.things.tick(dt, st.h * st.d);
    this.zips = this.zips.filter(q => { q.t += dt / .95; if (q.t < 0) return true; const u = smooth(0, 1, q.t), x = lerp(q.x, TANK.x, u), z = lerp(q.z, TANK.z, u), y = lerp(q.y + 1, 4.2, u) + Math.sin(u * Math.PI) * 8; for (let i = 0; i < 2; i++) G.emit({ x: x + (Math.random() - .5) * .4, y: y + (Math.random() - .5) * .4, z, life: .5, s: 1.5, s2: .2, ...GLOW[this.w.res] }); if (q.t >= 1) { W.fx('gulp'); this.g.audio.fx('gulp'); this.onZip?.(); return false; } return true; });
    if (st.custom !== this) { this.look(); return; }
    const { p, l, fov, roll } = this.shot, j = (st.shake * .02 + st.jolt * st.jolt * .11) * 2.6, t = this.t; this.world.flakes?.material.uniforms.c.value.set(...p); C.position.set(p[0] + (Math.sin(t * 43) + Math.sin(t * 71)) * j, p[1] + (Math.sin(t * 53) + Math.sin(t * 89)) * j, p[2]); C.lookAt(...l); if (roll) C.rotateZ(roll); C.fov = fov; C.updateProjectionMatrix();
  }
  free() { this.world.free(); }
}
const MOOD = { expo: .96, con: .34, sat: 1.15, vig: .42, glow: .85 };
// night worlds still have to be readable on a TV in a bright living room
const BRIGHT = { garden: { expo: 1.7, con: .26 }, dark: { expo: 1.9, con: .24 }, marsh: { expo: 1.15, con: .3 }, well: { expo: 1.2, con: .3 } };
export function kitFor(g) { const w = worldOf(g.save); if (g.kit?.w !== w) { g.kit?.free(); g.kit = new Kit(g, w); } const m = { ...MOOD, ...(BRIGHT[w.look] || BRIGHT[w.biome]) }; g.kit.expo = m.expo; g.kit.inner = Math.min(1, .86 / m.expo); /* the bridge itself stays dim when the picture is turned up for a dark world */ g.stage.custom = g.kit; g.stage.look.mood(m); g.stage.size(); return g.kit; }
export const dropKit = g => { g.kit?.free(); g.kit = null; };
