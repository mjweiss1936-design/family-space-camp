// Draws everything that moves, the same way on the TV and on the phones.
// The TV decides where things are; each entry is [id, kind, x, z, y, yaw, state, value].
import * as THREE from 'three';
import { Geo, mix } from './geo.js';
import { lit, glow, halo, shadow, rgb, tex } from './mats.js';
import { Particles } from './fx.js';
import { Person, SLOT_COLORS, KINDS, TOOLS, TOOL_COLORS, shardGeo, toolGeo, crewMat } from './people.js';
import { CRITTERS } from './critters.js';
import { clamp, damp, turn, TAU, hyp } from './util.js';

// Player flags sent with every move
export const F = { USE: 1, AIR: 2, CARRY: 4, HURT: 8, FLAT: 16, ICE: 32, INK: 64, WAVE: 128, ABOARD: 256 };

const cached = {}, once = (k, f) => cached[k] ||= f();
const flameGeo = () => once('flame', () => { const g = new Geo(true), f = (r, h, c, z, y = 0, x = 0) => g.lathe([[0, 0], [r * .8, h * .06], [r, h * .24], [r * .72, h * .52], [r * .3, h * .82], [0, h]], c, { x, y, z, wig: (a, b) => [.16, .1, clamp(b / h, 0, 1), x * 5 + z * 3] }, 9); f(.42, 1.35, '#ff3b1f', 0); f(.3, .85, '#ff4a1f', .1, 0, .34); f(.28, .75, '#ff4a1f', -.12, 0, -.32); f(.29, .98, '#ff9a24', 0, .02); f(.2, .55, '#ffb52e', .12, .02, .32); f(.17, .62, '#ffe66b', 0, .04); return g.build(); });
const flameMat = () => once('flameM', () => glow({ wiggle: 1.5, speed: 11 }));
const glowMat = () => once('glowM', () => glow());
const dropGeo = () => once('drop', () => { const g = new Geo(); g.lathe([[0, -.24], [.15, -.21], [.23, -.08], [.2, .06], [.1, .24], [0, .42]], (x, y) => mix('#2f9bff', '#d8f8ff', clamp(.35 + y * 1.6, 0, 1)), {}, 18); g.ball(.05, '#ffffff', { x: -.09, y: .02, z: -.17 }, 8); return g.build(); });
const bubbleMat = () => once('bubM', () => new THREE.MeshLambertMaterial({ color: '#bff4ff', transparent: true, opacity: .32, emissive: '#58d8ff', emissiveIntensity: .5, depthWrite: false }));
const ballGeo = () => once('ballG', () => new THREE.SphereGeometry(1, 20, 14));

class Thing {
  constructor(e) { [this.id, this.kind, this.x, this.z, this.y, this.a, this.s, this.v] = e; this.root = new THREE.Group(); this.root.position.set(this.x, this.y, this.z); this.t = Math.random() * 7; this.vel = 0; this.make(); }
  make() {
    const r = this.root, k = this.kind;
    if (CRITTERS[k]) { this.c = new CRITTERS[k](); r.add(this.c.root); if (k !== 'angel') r.add(this.sh = shadow(k === 'octo' ? 1 : .55)); if (k === 'angel') { this.sh = shadow(.4); r.add(this.sh); } }
    else if (k === 'fire') { this.m = new THREE.Mesh(flameGeo(), flameMat()); this.h = halo('#ff7a2a', 3.4, { opacity: .5 }); this.h.position.y = .7; r.add(this.m, this.h); this.grow = 0; }
    else if (k === 'shard') { this.m = new THREE.Mesh(shardGeo(), glowMat()); this.h = halo('#4fb8ff', 2.4, { opacity: .75 }); this.h.position.y = .6; r.add(this.m, this.h, shadow(.3)); }
    else if (k === 'drop') { this.m = new THREE.Mesh(dropGeo(), glowMat()); this.h = halo('#5fc4ff', 1.9, { opacity: .6 }); this.h.position.y = .6; r.add(this.m, this.h, shadow(.28)); if (this.s > 1) { this.m.scale.setScalar(2); this.h.scale.setScalar(3.6); } }
    else if (k === 'shot') { this.m = new THREE.Mesh(ballGeo(), bubbleMat()); this.m.scale.setScalar(.28); r.add(this.m); }
    else if (k === 'tool') { this.m = new THREE.Mesh(toolGeo(TOOLS[this.s]), crewMat()); this.m.scale.setScalar(1.5); this.m.position.y = .7; this.h = halo(TOOL_COLORS[TOOLS[this.s]], 1.8, { opacity: .5 }); this.h.position.y = .7; r.add(this.m, this.h); }
  }
  set(e) { this.tx = e[2]; this.tz = e[3]; this.ty = e[4]; this.ta = e[5]; this.s = e[6]; this.v = e[7]; }
  tick(dt, fx, k) {
    this.t += dt; const p = this.root.position, ox = p.x, oz = p.z;
    if (this.tx !== undefined) { if (hyp(this.tx - p.x, this.tz - p.z) > 6) p.set(this.tx, this.ty, this.tz); else { p.x = damp(p.x, this.tx, k, dt); p.z = damp(p.z, this.tz, k, dt); p.y = damp(p.y, this.ty, k * 1.3, dt); } this.a += turn(this.a, this.ta) * (1 - Math.exp(-9 * dt)); }
    this.vel = damp(this.vel, dt > 0 ? hyp(p.x - ox, p.z - oz) / dt : 0, 10, dt); this.root.rotation.y = this.a;
    const kind = this.kind, t = this.t;
    if (this.c) {
      if (kind === 'crab' && this.v !== this.loot) { this.loot = this.v; this.lootM?.removeFromParent(); this.lootM = null; const T = TOOLS[this.v]; if (T) { this.lootM = new THREE.Mesh(toolGeo(T), crewMat()); this.lootM.position.set(0, 1.08, -.1); this.lootM.rotation.set(0, Math.PI / 2, 0); this.lootM.scale.setScalar(1.2); this.c.body.add(this.lootM); } }
      if (this.bubble !== (this.s === 9)) { this.bubble = this.s === 9; if (this.bubble) { this.bb = new THREE.Mesh(ballGeo(), bubbleMat()); this.bb.scale.setScalar(kind === 'octo' ? 1.5 : .95); this.bb.position.y = .7; this.root.add(this.bb); } else this.bb?.removeFromParent(); }
      this.pet = this.s === 7; this.c.tick(dt, { s: this.s === 9 || this.pet ? 0 : this.s, v: this.vel, loot: !!TOOLS[this.v] && kind === 'crab' }); if (this.sh) this.sh.position.y = .03 - p.y + (this.g || 0);
      if (this.bubble) this.c.root.rotation.z = Math.sin(t * 2) * .5;
    } else if (kind === 'fire') {
      this.grow = damp(this.grow, clamp(this.v / 100, 0, 1.3), 7, dt); const g = this.grow; this.m.scale.set(.35 + g * .75, .3 + g * .95, .35 + g * .75); this.h.material.opacity = .28 + g * .3 + Math.sin(t * 17) * .05; this.h.scale.setScalar(2.2 + g * 2.2);
      if (fx && Math.random() < dt * 5 * g) fx.smoke.emit({ x: p.x + (Math.random() - .5) * .5, y: .9 + g * .5, z: p.z + (Math.random() - .5) * .5, vy: 1.3, life: 1.1, s: .5, s2: 1.5, a: .3, ...rgb('#4a4560') });
      if (fx && Math.random() < dt * 9 * g) fx.glow.emit({ x: p.x + (Math.random() - .5) * .7, y: .4, z: p.z + (Math.random() - .5) * .7, vy: 1.8 + Math.random(), vx: (Math.random() - .5), life: .8, s: .11, s2: .02, ...rgb('#ffb23a') });
    } else if (kind === 'shard' || kind === 'drop') {
      const big = kind === 'drop' && this.s > 1; this.m.position.y = (big ? .75 : .58) + Math.sin(t * 2.6) * .09; this.m.rotation.y = t * 1.6; this.h.position.y = this.m.position.y; this.h.material.opacity = .55 + Math.sin(t * 4) * .15;
      if (fx && kind === 'shard' && Math.random() < dt * 4) fx.glow.emit({ x: p.x + (Math.random() - .5) * .6, y: p.y + .4 + Math.random() * .5, z: p.z + (Math.random() - .5) * .6, vy: .5, life: .9, s: .12, s2: .02, ...rgb('#8fe0ff') });
    } else if (kind === 'shot') { const w = 1 + Math.sin(t * 18) * .12; this.m.scale.set(.28 * w, .28 / w, .28 * w); }
    else if (kind === 'tool') { this.m.rotation.y = t * 2; this.m.position.y = .7 + Math.sin(t * 3) * .08; }
  }
}

export function tag(text, color, size = 1) {
  const m = tex(256, 72, (g, w, h) => { g.font = '800 40px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; const tw = Math.min(236, g.measureText(text).width + 34); g.fillStyle = color; g.beginPath(); g.roundRect((w - tw) / 2, 6, tw, 56, 28); g.fill(); g.fillStyle = '#0d1433'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 36, 220); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); s.scale.set(1.5 * size, .42 * size, 1); s.renderOrder = 6; return s;
}

export class Things {
  // big: how much larger people and critters are drawn (the TV looks down from far away)
  constructor(scene, { big = 1, labels = true, me = -1, smoothing = 14 } = {}) {
    Object.assign(this, { scene, big, labels, me, k: smoothing }); this.map = new Map(); this.people = [null, null, null, null];
    this.root = new THREE.Group(); scene.add(this.root); this.fx = { glow: new Particles(900), smoke: new Particles(400, false) }; this.root.add(this.fx.glow.mesh, this.fx.smoke.mesh); this.ground = () => 0;
    this.beams = [0, 1, 2, 3].map(() => { const g = new Geo(); g.cyl(.05, .05, 1, '#e3b3ff', { rx: Math.PI / 2, z: -.5 }, 8, true).cyl(.11, .11, 1, '#8a3dff', { rx: Math.PI / 2, z: -.5 }, 8, true); const m = new THREE.Mesh(g.build(), glow({ transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; this.root.add(m); return m; });
  }
  // roster: [{ look, cap, helm }] by slot
  crew(roster) {
    roster.forEach((r, i) => {
      if (!r || i === this.me) { if (this.people[i]) { this.people[i].root.removeFromParent(); this.people[i] = null; } return; }
      let p = this.people[i];
      if (!p) { p = this.people[i] = { root: new THREE.Group(), who: new Person(r.look, SLOT_COLORS[i]), x: 0, z: 0, y: 0, a: 0, flags: 0, vel: 0, seen: false }; p.sh = shadow(.42); p.root.add(p.who.root, p.sh); p.root.scale.setScalar(this.big); this.root.add(p.root); p.root.visible = false; }
      p.who.set(r.look, SLOT_COLORS[i]); p.who.wear({ cap: !!r.cap, helm: !!r.helm });
      const name = KINDS[r.look.a]?.name || ''; if (this.labels && p.name !== name) { p.name = name; p.tag?.removeFromParent(); p.tag = tag(name, SLOT_COLORS[i], this.big > 1 ? 1.35 : .8); p.tag.position.y = this.big > 1 ? 2.35 : 1.95; p.root.add(p.tag); }
    });
  }
  // players: [slot, x, z, y, yaw, flags, tool]
  sync(players, list) {
    const on = new Set(); for (const [slot, x, z, y, a, flags, tool] of players) { const p = this.people[slot]; if (!p) continue; on.add(slot); Object.assign(p, { x, z, y, a, flags, tool: TOOLS[tool] || '' }); if (!p.seen) { p.seen = true; p.root.position.set(x, y, z); p.root.rotation.y = a; } }
    this.people.forEach((p, i) => { if (p) { p.root.visible = on.has(i); if (!on.has(i)) p.seen = false; } });
    const live = new Set(); for (const e of list) { live.add(e[0]); let t = this.map.get(e[0]); if (t && t.kind !== e[1]) { t.root.removeFromParent(); t = null; } if (!t) { t = new Thing(e); if (t.c || t.kind === 'shard') t.root.scale.setScalar(this.big > 1 ? 1 + (this.big - 1) * .75 : 1); this.map.set(e[0], t); this.root.add(t.root); } t.set(e); }
    for (const [id, t] of this.map) if (!live.has(id)) { t.root.removeFromParent(); this.map.delete(id); }
  }
  // draw everyone larger or smaller (the TV's camera moves in and out)
  grow(k) { if (Math.abs(k - this.big) < .02) return; this.big = k; for (const p of this.people) p?.root.scale.setScalar(k); for (const t of this.map.values()) if (t.c || t.kind === 'shard') t.root.scale.setScalar(1 + (k - 1) * .75); }
  clear() { this.sync([], []); this.fx.glow.list.length = this.fx.smoke.list.length = 0; }
  tick(dt, height) {
    for (const t of this.map.values()) { t.g = this.ground(t.root.position.x, t.root.position.z); t.tick(dt, this.fx, this.k); }
    this.people.forEach((p, i) => {
      const beam = this.beams[i]; beam.visible = false; if (!p?.seen) return;
      const q = p.root.position, ox = q.x, oz = q.z; if (hyp(p.x - q.x, p.z - q.z) > 7) q.set(p.x, p.y, p.z); q.x = damp(q.x, p.x, this.k, dt); q.z = damp(q.z, p.z, this.k, dt); q.y = damp(q.y, p.y, this.k * 1.4, dt); p.root.rotation.y += turn(p.root.rotation.y, p.a) * (1 - Math.exp(-14 * dt));
      p.vel = damp(p.vel, dt > 0 ? hyp(q.x - ox, q.z - oz) / dt : 0, 12, dt); const f = p.flags, use = f & F.USE;
      p.who.hold(f & F.CARRY ? '' : p.tool); p.who.pose(dt, { v: Math.min(7, p.vel), air: f & F.AIR ? 1 : 0, use, hurt: f & F.HURT, wave: f & F.WAVE, carry: f & F.CARRY });
      if (f & F.CARRY) { if (!p.load) { p.load = new THREE.Mesh(shardGeo(), glowMat()); p.load.position.set(0, .95, -.42); p.who.root.add(p.load); } p.load.visible = true; } else if (p.load) p.load.visible = false;
      p.who.root.scale.y = damp(p.who.root.scale.y, p.who.k * (f & F.FLAT ? .12 : 1), 16, dt); p.who.root.scale.x = p.who.root.scale.z = damp(p.who.root.scale.x, p.who.k * (f & F.FLAT ? 1.6 : 1), 16, dt);
      if (!!(f & F.ICE) !== !!p.ice?.visible) { if (!p.ice) { const g = new Geo(); g.rbox(1.1, 1.9, 1, .14, '#a8e4ff', { y: .95 }); p.ice = new THREE.Mesh(g.build(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .5, emissive: '#4ab8f0', emissiveIntensity: .35, depthWrite: false })); p.root.add(p.ice); } p.ice.visible = !!(f & F.ICE); }
      p.sh.position.y = .03 + (this.ground(q.x, q.z) - q.y) / this.big;
      if (use && p.tool) this.spray(p.tool, q.x, q.y + 1 * this.big, q.z, p.root.rotation.y, dt, beam, this.big);
      if (f & F.HURT && Math.random() < dt * 14) this.fx.smoke.emit({ x: q.x + Math.sin(p.root.rotation.y) * .4 * this.big, y: q.y + .5 * this.big, z: q.z + Math.cos(p.root.rotation.y) * .4 * this.big, vy: 1, life: .8, s: .3 * this.big, s2: .9 * this.big, a: .5, ...rgb('#8a8496') });
    });
    this.fx.glow.tick(dt, height); this.fx.smoke.tick(dt, height);
  }
  // what a tool looks like while it is being used, from a hand at (x, y, z)
  spray(tool, x, y, z, a, dt, beam, k = 1) {
    const fx = -Math.sin(a), fz = -Math.cos(a), sx = Math.cos(a), sz = -Math.sin(a), R = () => Math.random() - .5, hx = x + (fx * .6 + sx * .25) * k, hz = z + (fz * .6 + sz * .25) * k;
    if (tool === 'ext') for (let n = dt * 70; n > 0; n--) if (Math.random() < n) this.fx.smoke.emit({ x: hx, y, z: hz, vx: fx * 9 + R() * 2.4, vz: fz * 9 + R() * 2.4, vy: .4 + R() * 1.6, drag: 1.7, g: 1.6, life: .75, s: .22 * k, s2: 1.05 * k, a: .75, r: .93, gr: .97, b: 1 });
    if (tool === 'zap' && beam) { beam.visible = true; beam.position.set(hx, y, hz); beam.rotation.set(0, a, 0); const L = 6 * k, w = k * (1 + Math.random() * .7); beam.scale.set(w, w, L); for (let i = 0; i < 2; i++) { const u = Math.random() * L; this.fx.glow.emit({ x: hx + fx * u, y: y + R() * .4, z: hz + fz * u, vx: R() * 2, vy: R() * 2, vz: R() * 2, life: .3, s: .2 * k, s2: .03, ...rgb(i ? '#d59aff' : '#8df6ff') }); } }
  }
  // one-off flourishes the TV announces
  effect(kind, x, z, y = 0) {
    const R = () => Math.random() - .5, G = this.fx.glow, S = this.fx.smoke, k = this.big;
    if (kind === 'glitter') { const C = ['#ff7ad9', '#ffe14a', '#7df0ff', '#b98bff', '#8dff9a'].map(rgb); G.burst(90, i => ({ x, y: y + 1, z, vx: R() * 9, vy: 2 + Math.random() * 5, vz: R() * 9, g: 6, drag: 1.4, life: 1 + Math.random() * .9, s: .24 * k, s2: .05, ...C[i % 5] })); }
    if (kind === 'poof') S.burst(22, () => ({ x, y: y + .5, z, vx: R() * 5, vy: Math.random() * 2, vz: R() * 5, drag: 3, life: .8, s: .5 * k, s2: 1.4 * k, a: .7, r: .95, gr: .97, b: 1 }));
    if (kind === 'steam') S.burst(16, () => ({ x: x + R() * .5, y: y + .3, z: z + R() * .5, vx: R() * 2, vy: 1 + Math.random() * 2, vz: R() * 2, drag: 1.5, life: 1.1, s: .4 * k, s2: 1.3 * k, a: .5, r: .9, gr: .95, b: 1 }));
    if (kind === 'spark') { const c = rgb('#ffe08a'); G.burst(26, () => ({ x, y: y + 1, z, vx: R() * 8, vy: R() * 6 + 2, vz: R() * 8, g: 12, life: .6, s: .13 * k, s2: .02, ...c })); }
    if (kind === 'blue') { const c = rgb('#7fdcff'); G.burst(46, () => ({ x, y: y + 1, z, vx: R() * 7, vy: R() * 7 + 2, vz: R() * 7, drag: 2, life: 1, s: .22 * k, s2: .03, ...c })); }
    if (kind === 'ink') { S.burst(26, () => ({ x, y: y + 1, z, vx: R() * 7, vy: 1 + R() * 5, vz: R() * 7, g: 7, drag: 1, life: .9, s: .35 * k, s2: .6 * k, a: .95, ...rgb('#1a0a2e') })); }
    if (kind === 'splash') S.burst(26, () => ({ x: x + R() * .5, y, z: z + R() * .5, vx: R() * 4, vy: 3 + Math.random() * 4, vz: R() * 4, g: 12, life: .9, s: .2 * k, s2: .5 * k, a: .8, ...rgb('#bfeaff') }));
    if (kind === 'geyser') { S.burst(70, () => ({ x: x + R() * .8, y, z: z + R() * .8, vx: R() * 2.5, vy: 9 + Math.random() * 9, vz: R() * 2.5, g: 11, life: 1.6, s: .5 * k, s2: 1.5 * k, a: .75, ...rgb('#d8f4ff') })); }
    if (kind === 'sip') { const c = rgb('#8fe8ff'); G.burst(14, i => ({ x: x + R() * .4, y: y + .5, z: z + R() * .4, vx: R() * 3, vy: 3 + Math.random() * 3, vz: R() * 3, drag: 1, life: .7, s: .2 * k, s2: .03, ...c })); }
    if (kind === 'heart') { const c = rgb('#ff8fc4'); G.burst(14, () => ({ x: x + R() * .6, y: y + 1, z: z + R() * .6, vy: 1.4 + Math.random(), life: 1.2, s: .26 * k, s2: .08, ...c })); }
  }
}
