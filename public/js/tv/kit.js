// One world, kept from the way down until we leave: the scene, everything that moves in it, and the camera that watches it.
import * as THREE from 'three';
import { World, TANK } from '../world.js';
import { Things, HUE } from '../things.js';
import { worldOf } from '../worlds.js';
import { rgb } from '../mats.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const EL = 57 * Math.PI / 180, BLUE = rgb('#7fdcff'), GLOW = HUE.map((h, i) => i ? rgb(h[0]) : BLUE);
export class Kit {
  constructor(g, w) {
    this.g = g; this.w = w; const st = g.stage, W = this.world = new World(w.seed, w.res); this.scene = W.scene(st.r, true); this.things = new Things(this.scene, { big: 2.2, smoothing: 16 }); this.things.res = this.things.prize = w.res; this.things.ground = (x, z) => W.ground(x, z); this.cam = new THREE.PerspectiveCamera(36, st.w / st.h, .5, 2400); this.env = {}; this.zips = []; this.focus = { x: 0, z: 5, d: 66 }; this.mix = 1; this.mixTo = 1; this.shot = { p: [0, 20, 60], l: [0, 0, 0], fov: 50 }; this.t = 0; this.ramp(1);
  }
  // 0 folded away, 1 down
  ramp(k) { const W = this.world; this.rampK = k; W.ramp.rotation.x = lerp(-Math.PI / 2, .385, k); W.ramp.scale.z = lerp(.38, 1, smooth(.3, 1, k)); W.doorGlow.opacity = W.doorO * k; /* it slides together while it folds up, so shut it is exactly as tall as the doorway */ }
  // a drop flies off to the tank
  zip(x, y, z, n = 1) { for (let i = 0; i < n; i++) this.zips.push({ x, y, z, t: -i * .11 }); }
  over(dt) { // looking down: keep the ship and everyone in the picture
    const P = this.things.people.filter(p => p?.seen), X = [-9, 9, ...P.map(p => p.x)], Z = [-3, 11, ...P.map(p => p.z)], a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z), f = this.focus, k = P.length ? .8 : 3; const want = clamp(Math.max((d - c + 21) / .775, (b - a + 30) / 1.155), 54, 112); f.x = damp(f.x, (a + b) / 2 * .9, k, dt); f.z = damp(f.z, (c + d) / 2 + 1, k, dt); f.d = damp(f.d, want, k, dt); this.things.grow(lerp(1.5, 2.35, (f.d - 54) / 58)); return { p: [f.x, Math.sin(EL) * f.d, f.z + Math.cos(EL) * f.d], l: [f.x, 0, f.z], fov: 36 };
  }
  tick(dt) {
    this.t += dt; const W = this.world, st = this.g.stage, C = this.cam, G = this.things.fx.glow; W.tick(dt, this.env); this.things.tick(dt, st.h * st.d); W.blow(dt, this.people || this.things.people.filter(p => p?.seen).map(p => [0, p.x, p.z]));
    this.zips = this.zips.filter(q => { q.t += dt / .95; if (q.t < 0) return true; const u = smooth(0, 1, q.t), x = lerp(q.x, TANK.x, u), z = lerp(q.z, TANK.z, u), y = lerp(q.y + 1, 4.2, u) + Math.sin(u * Math.PI) * 8; for (let i = 0; i < 2; i++) G.emit({ x: x + (Math.random() - .5) * .4, y: y + (Math.random() - .5) * .4, z, life: .5, s: 1.5, s2: .2, ...GLOW[this.w.res] }); if (q.t >= 1) { W.fx('gulp'); this.g.audio.fx('gulp'); this.onZip?.(); return false; } return true; });
    this.mix = clamp(this.mix + clamp(this.mixTo - this.mix, -dt / 4, dt / 4), 0, 1); const o = this.over(dt), s = this.shot, m = smooth(0, 1, this.mix), L = (a, b) => a.map((v, i) => lerp(v, b[i], m)), p = L(s.p, o.p), l = L(s.l, o.l), j = st.shake * .02 + st.jolt * st.jolt * .11, q = m > .5 ? 9 : 2.6, t = this.t; st.look.blur(.75 * m); C.position.set(p[0] + (Math.sin(t * 43) + Math.sin(t * 71)) * j * q, p[1] + (Math.sin(t * 53) + Math.sin(t * 89)) * j * q, p[2]); C.lookAt(l[0], l[1], l[2]); if (s.roll) C.rotateZ(s.roll * (1 - m)); C.fov = lerp(s.fov, o.fov * Math.max(1, (16 / 9) / C.aspect), m); C.updateProjectionMatrix();
  }
  free() { this.world.free(); }
}
const MOOD = { expo: .96, con: .34, sat: 1.15, vig: .42, glow: .85 };
// night worlds still have to be readable on a TV in a bright living room
const BRIGHT = { garden: { expo: 1.7, con: .26 }, dark: { expo: 1.9, con: .24 }, marsh: { expo: 1.15, con: .3 }, well: { expo: 1.2, con: .3 } };
export function kitFor(g) { const w = worldOf(g.save); if (g.kit?.w !== w) { g.kit?.free(); g.kit = new Kit(g, w); } g.stage.custom = g.kit; g.stage.look.mood({ ...MOOD, ...(BRIGHT[w.look] || BRIGHT[w.biome]) }); g.stage.size(); return g.kit; }
export const dropKit = g => { g.kit?.free(); g.kit = null; };
