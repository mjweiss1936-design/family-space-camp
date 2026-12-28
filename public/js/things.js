// Draws everything that moves, the same way on the TV and on the phones.
// The TV decides where things are; each entry is [id, kind, x, z, y, yaw, state, value].
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { ENV, glass, halo, shadow, rgb, tex } from './mats.js';
import { Particles, Streaks, FIRE, SPARK, STAR } from './fx.js';
import { flame, pool, soap, crystal, droplet } from './shine.js';
import { BEDS, ROOMS, roomAt } from './ship.js';
import { Person, SLOT_COLORS, nameOf, TOOLS, TOOL_COLORS, shardGeo, toolGeo, crewMat } from './people.js';
import { CRITTERS } from './critters.js';
import { SIGNS } from './signs.js';
import { clamp, damp, turn, TAU, hyp } from './util.js';

// Player flags sent with every move
export const F = { USE: 1, AIR: 2, CARRY: 4, HURT: 8, FLAT: 16, ICE: 32, INK: 64, WAVE: 128, ABOARD: 256 };

const cached = {}, once = (k, f) => cached[k] ||= f();
const dropGeo = () => once('drop', () => { const g = new Geo(); g.lathe([[0, -.25], [.09, -.24], [.165, -.2], [.215, -.12], [.225, -.03], [.2, .06], [.15, .15], [.09, .25], [.04, .34], [0, .42]], (x, y) => mix('#1f8dff', '#9fe6ff', clamp(.35 + y * 1.5, 0, 1)), {}, 28); return g.build(); });
// what you collect looks like what it is. [glow, dark, light] for water, seeds, crystals, serum, dark matter
export const HUE = [['#5fc4ff', '#1f8fe8', '#8ff0ff'], ['#b8ff5a', '#5a9a1a', '#e8ff9a'], ['#ff74d4', '#c02a98', '#ffc8f4'], ['#ffa53a', '#d8560a', '#ffe08a'], ['#a884ff', '#4a20c0', '#dcc8ff']];
const PRIZE = [null,
  () => { const g = new Geo(), [, d, l] = HUE[1]; g.lathe([[0, -.3], [.13, -.24], [.21, -.1], [.2, .04], [.12, .17], [0, .24]], (x, y) => mix(d, l, clamp(.45 + y * 1.6, 0, 1)), {}, 20).cyl(.02, .025, .2, '#7ade4a', { y: .31 }, 6); for (const s of [-1, 1]) g.ball(.12, '#9aff5a', { x: s * .11, y: .43, sy: .35, sz: .6, rz: s * .5 }, 10); return g.build(); },
  () => { const g = new Geo(), [, d, l] = HUE[2]; for (const [x, h, w, t] of [[0, .42, .15, 0], [.15, .27, .1, -.35], [-.14, .24, .09, .4]]) g.cone(w, h, l, { x: x + Math.sin(-t) * h * .5, y: h * .5, rz: t }, 6).cone(w, h * .6, d, { x: x - Math.sin(-t) * h * .3, y: -h * .3, rz: t + Math.PI }, 6); return g.build(); },
  () => { const g = new Geo(), [, d, l] = HUE[3]; g.lathe([[0, -.26], [.2, -.25], [.24, -.16], [.2, -.02], [.09, .1], [.075, .26], [.1, .28]], (x, y) => mix(d, l, clamp(.3 + y * 1.3, 0, 1)), {}, 22).cyl(.075, .085, .12, '#8a5a34', { y: .33 }, 12); return g.build(); },
  () => { const g = new Geo(), [, d, l] = HUE[4]; g.ball(.19, (x, y) => mix('#1a0a48', d, clamp(.5 + y * 2, 0, 1)), {}, 20); for (let i = 0; i < 3; i++) g.ball(.055, l, { x: Math.cos(i * 2.1) * .31, y: Math.sin(i * 1.7) * .1, z: Math.sin(i * 2.1) * .31 }, 10); return g.build(); }];
const prizeGeo = res => PRIZE[res] ? once('prize' + res, PRIZE[res]) : dropGeo();
// what somebody carries: a piece of the ship's core, or the treasure of this world
export const loadOf = (res, k) => { const m = res >= 0 ? new THREE.Mesh(prizeGeo(res), res === 1 ? crewMat() : res === 2 ? crystal(3) : droplet()) : new THREE.Mesh(shardGeo(), crystal(3)); m.scale.setScalar(res >= 0 ? k * 1.5 : k); return m; };
const ballGeo = () => once('ballG', () => new THREE.SphereGeometry(1, 30, 20));

// what a stowaway leaves behind (tv/trouble.js). v: how far along it is
const GEAR = {
  ice: { r: .95, c: '#8fe8ff', mat: () => crystal(3), geo: g => { for (const [x, z, h, w, t] of [[0, 0, 1.5, .36, .05], [.42, .1, 1, .27, -.3], [-.4, .15, 1.1, .28, .32], [.1, .4, .75, .24, .1], [-.12, -.4, .85, .25, -.12]]) g.cone(w, h, mix('#7fd8ff', '#f0fcff', h / 1.6), { x, y: h / 2, z, rz: t }, 6); g.ball(.6, '#dff6ff', { y: .06, sy: .22 }, 14); }, tick(o, t, dt) { const k = clamp(.45 + (o.v || 0) / 180, 0, 1); if (k < (o.was ?? k)) o.kick = 1; o.was = k; o.kick = damp(o.kick || 0, 0, 9, dt); o.m.scale.setScalar(k); o.m.rotation.z = Math.sin(t * 50) * .1 * o.kick; } },
  valve: { r: .6, c: '#ffb060', geo: g => { g.as(FEEL.steel).cyl(.16, .2, .9, '#8a939c', { y: .45 }, 18).cyl(.26, .26, .1, '#5b646c', { y: .06 }, 20).cyl(.22, .22, .12, '#5b646c', { y: .86 }, 20).as(null).ring(.38, .06, '#e0402c', { y: 1.05, rx: Math.PI / 2 }, 28); for (let i = 0; i < 3; i++) g.cap(.035, .66, '#e0402c', { y: 1.05, rz: Math.PI / 2, ry: i * Math.PI / 3 }, 8); g.ball(.09, '#ffd23f', { y: 1.07 }, 12); }, tick(o, t, dt, fx, p) { o.m.rotation.y = damp(o.m.rotation.y, (o.v || 0) * .12, 8, dt); if (fx && Math.random() < dt * 22 * (1 - (o.v || 0) / 110)) { const a = Math.random() * TAU; fx.smoke.emit({ x: p.x, y: .8, z: p.z, vx: Math.cos(a) * 2.4, vy: 1.6, vz: Math.sin(a) * 2.4, drag: 1.4, life: .9, s: .2, s2: 1.1, a: .4, r: .95, gr: .97, b: 1 }); } } },
  vine: { r: .9, c: '#7aff4a', geo: g => { for (let i = 0; i < 6; i++) { const a = i * 1.05, h = 1 + (i % 3) * .45; for (let k = 0; k < 9; k++) { const u = k / 8, q = a + u * 2.2, d = .5 * (1 - u) + .12 + Math.sin(u * 5 + i) * .1; g.ball(.1 * (1.15 - u * .7), mix('#1f5a30', '#8ad04a', u), { x: Math.cos(q) * d, y: .06 + u * h, z: Math.sin(q) * d }, 8); if (k % 3 === 2) g.ball(.17, '#4fae3a', { x: Math.cos(q) * (d + .16), y: .1 + u * h, z: Math.sin(q) * (d + .16), sy: .2, ry: -q }, 8); } } for (const [x, y, z] of [[.1, 1.75, 0], [-.35, 1.2, .2], [.3, 1.1, -.25]]) { for (let i = 0; i < 5; i++) g.ball(.09, '#ff7ad0', { x: x + Math.cos(i * 1.257) * .11, y, z: z + Math.sin(i * 1.257) * .11, sy: .5 }, 8); g.ball(.07, '#ffe14a', { x, y: y + .03, z, feel: FEEL.lamp }, 8); } }, tick(o, t, dt) { const k = .35 + (o.v || 0) / 140; o.m.scale.set(k, damp(o.m.scale.y, k, 8, dt), k); o.m.rotation.set(Math.sin(t * 1.4) * .06, 0, Math.cos(t * 1.1) * .07); } },
  spore: { r: .28, c: '#ffd86a', geo: g => { g.ball(.15, '#ffd86a', { feel: FEEL.lamp }, 14); for (let i = 0; i < 14; i++) { const y = 1 - 2 * (i + .5) / 14, q = Math.sqrt(1 - y * y), a = i * 2.4; g.ball(.035, i % 2 ? '#ff9ae0' : '#fff4c8', { x: Math.cos(a) * q * .24, y: y * .24, z: Math.sin(a) * q * .24, feel: FEEL.lamp }, 6); } }, tick(o, t) { o.m.position.y = Math.sin(t * 2) * .16; o.m.rotation.y = t; o.p.position.y = .02 - o.root.position.y; } },
  knob: { r: .6, c: '#ffe14a', geo: g => { g.rbox(.7, .95, .55, .08, '#5b646c', { y: .48 }).rbox(.8, .12, .65, .05, '#c9cfe0', { y: .98 }).cyl(.24, .26, .14, '#e0402c', { y: 1.09 }, 26); for (const y of [.35, .55, .75]) g.rbox(.4, .05, .02, .01, '#8df6ff', { y, z: -.28, feel: FEEL.lamp }); }, tick(o, t) { if (o.v !== o.was) { o.was = o.v; o.p.material.color.set(o.v ? '#6dff5a' : '#ffe14a'); o.tg.visible = !o.v; } o.tg.position.y = 1.62 + Math.sin(t * 2.4 + o.id) * .05; } },
  plate: { r: 1.2, c: '#ffe14a', geo: g => g.cyl(1.15, 1.25, .1, '#c9cfe0', { y: .05 }, 40).ring(1, .06, '#ffd23f', { y: .11, rx: Math.PI / 2 }, 40).cone(.36, .5, '#ffd23f', { y: .12, rx: Math.PI / 2, sz: .1 }, 3), tick(o, t) { o.p.material.color.set(o.v ? '#6dff5a' : '#ffe14a'); o.p.material.opacity = o.v ? .95 : .5 + Math.sin(t * 4) * .2; } },
  sox: { r: .3, geo: g => { for (let i = 0; i < 6; i++) g.ball(.16, i % 2 ? '#e8e2ff' : '#6a4ae0', { y: .2 + i * .09, sy: .5 }, 14); g.ball(.17, '#e0406a', { y: .16, z: -.1, sy: .8 }, 14).ball(.15, '#e0406a', { y: .13, z: -.26, sy: .75 }, 12); for (const s of [-1, 1]) g.ball(.055, '#ffffff', { x: s * .08, y: .58, z: -.13 }, 10).ball(.028, '#1a1030', { x: s * .08, y: .58, z: -.18 }, 8); }, tick(o, t) { o.m.rotation.z = Math.sin(t * 9) * .2; } },
};
class Thing {
  constructor(e, res = 0) { this.res = res; [this.id, this.kind, this.x, this.z, this.y, this.a, this.s, this.v] = e; this.root = new THREE.Group(); this.root.position.set(this.x, this.y, this.z); this.t = Math.random() * 7; this.vel = 0; this.make(); }
  make() {
    const r = this.root, k = this.kind;
    const kin = k[0] === '~' || k[0] === '^', base = kin ? k.slice(1) : k; // ~ a baby, ^ its mother
    if (CRITTERS[base]) { this.c = new CRITTERS[base](); r.add(this.c.root); this.c.brave = kin || base === 'newt' || base === 'horse'; if (kin) this.c.root.scale.setScalar(k[0] === '~' ? (base === 'octo' ? .42 : .62) : base === 'octo' ? 1.7 : 2.7); const fly = k === 'angel' || k === 'jelly' || k === 'lantern'; r.add(this.sh = shadow(fly ? .4 : k === 'octo' ? 1 : .55)); }
    else if (k === 'fire') { this.m = flame(); this.m2 = flame(); this.m2.position.set(.3, 0, .14); this.h = halo('#ff7a2a', 3.4, { opacity: .3 }); this.h.position.y = .8; this.sh = shadow(.95); r.add(this.sh, this.m2, this.m, this.h); this.grow = 0; }
    else if (k === 'shard') { this.m = new THREE.Mesh(shardGeo(), crystal(3)); this.h = halo('#4fb8ff', 2, { opacity: .5 }); this.h.position.y = .6; this.p = pool('#2f8fff', 1.7, { opacity: .7 }); r.add(this.m, this.h, this.p); }
    else if (k === 'drop' || k === 'prize') { const H = HUE[this.res]; this.m = new THREE.Mesh(prizeGeo(this.res), this.res === 2 ? crystal(3) : this.res === 1 ? crewMat() : droplet()); this.h = halo(H[0], 1.7, { opacity: .35 }); this.h.position.y = .6; this.p = pool(this.res ? H[0] : '#2f9bff', 1.2, { opacity: .5 }); this.sz = 1; r.add(this.m, this.h, this.p, shadow(.28)); if (this.s > 1) { this.m.scale.setScalar(2); this.h.scale.setScalar(3.4); this.p.scale.set(2.2, 1, 2.2); } if (k === 'prize') { this.m.scale.setScalar(2.8); this.h.scale.setScalar(6); this.p.scale.set(3.4, 1, 3.4); } }
    else if (k === 'lump') { this.m = new THREE.Mesh(once('lump', () => { const g = new Geo(false, 2); for (const [x, y, z, q, c] of [[0, .3, 0, .72, '#8d95ab'], [.55, .2, .25, .46, '#737b93'], [-.5, .22, .3, .5, '#9aa2b8'], [.1, .2, -.6, .44, '#7d859d'], [-.1, .78, .05, .42, '#a4acc0']]) g.ico(q, c, { x, y, z, sy: .8, ry: x * 5 + z }, 1); return g.build(); }), crewMat()); this.tg = tag('?', '#ffe14a', 1.5); this.tg.position.y = 2; r.add(this.m, this.tg, shadow(1), pool('#ffe14a', 1.6, { opacity: .45 })); }
    else if (k === 'pad') { this.m = new THREE.Mesh(once('pad', () => { const g = new Geo(false, 2); g.cyl(1.7, 1.85, .2, '#c9cfe0', { y: .06 }, 40).ring(1.55, .07, '#ffd86a', { y: .17, rx: Math.PI / 2 }, 44); return g.build(); }), crewMat()); this.p = pool('#ffe14a', 2.1, { opacity: .5 }); this.p.position.y = .19; this.tg = sign(SIGNS[this.s] || '?'); this.tg.position.y = 2.5; r.add(this.m, this.p, this.tg); }
    else if (k === 'shot') { this.m = new THREE.Mesh(ballGeo(), soap()); this.m.renderOrder = 5; this.m.scale.setScalar(.28); r.add(this.m); }
    else if (GEAR[k]) { const q = GEAR[k]; this.m = new THREE.Mesh(once('gear' + k, () => { const g = new Geo(false, 2); q.geo(g); return g.build(); }), q.mat ? q.mat() : crewMat()); r.add(this.m, shadow(q.r)); if (q.c) { this.p = pool(q.c, q.r * 1.7, { opacity: .45 }); this.p.position.y = .02; r.add(this.p); } if (k === 'knob') { this.tg = sign(String(this.s)); this.tg.scale.setScalar(.62); this.tg.position.y = 1.62; r.add(this.tg); } }
    else if (k === 'tool') { this.m = new THREE.Mesh(toolGeo(TOOLS[this.s]), crewMat()); this.m.scale.setScalar(1.5); this.m.position.y = .7; this.h = halo(TOOL_COLORS[TOOLS[this.s]], 1.8, { opacity: .4 }); this.h.position.y = .7; r.add(this.m, this.h, pool(TOOL_COLORS[TOOLS[this.s]], 1.1, { opacity: .4 })); }
  }
  set(e) { this.tx = e[2]; this.tz = e[3]; this.ty = e[4]; this.ta = e[5]; this.s = e[6]; this.v = e[7]; }
  tick(dt, fx, k) {
    this.t += dt; const p = this.root.position, ox = p.x, oz = p.z;
    if (this.tx !== undefined) { if (hyp(this.tx - p.x, this.tz - p.z) > 6) p.set(this.tx, this.ty, this.tz); else { p.x = damp(p.x, this.tx, k, dt); p.z = damp(p.z, this.tz, k, dt); p.y = damp(p.y, this.ty, k * 1.3, dt); } this.a += turn(this.a, this.ta) * (1 - Math.exp(-9 * dt)); }
    this.vel = damp(this.vel, dt > 0 ? hyp(p.x - ox, p.z - oz) / dt : 0, 10, dt); this.root.rotation.y = this.a;
    const kind = this.kind, t = this.t;
    if (this.c) {
      if (kind === 'crab' && this.v !== this.loot) { this.loot = this.v; this.lootM?.removeFromParent(); this.lootM = null; const T = TOOLS[this.v]; if (T) { this.lootM = new THREE.Mesh(toolGeo(T), crewMat()); this.lootM.position.set(0, 1.08, -.1); this.lootM.rotation.set(0, Math.PI / 2, 0); this.lootM.scale.setScalar(1.2); this.c.body.add(this.lootM); } }
      if (this.bubble !== (this.s === 9)) { this.bubble = this.s === 9; if (this.bubble) { this.bb = new THREE.Mesh(ballGeo(), soap()); this.bb.renderOrder = 5; this.bb.scale.setScalar(kind === 'octo' ? 1.5 : .95); this.bb.position.y = .7; this.root.add(this.bb); } else this.bb?.removeFromParent(); }
      this.pet = this.s === 7; this.c.tick(dt, { s: this.s === 9 || this.pet ? 0 : this.s, v: this.vel, loot: !!TOOLS[this.v] && kind === 'crab' }); if (this.sh) this.sh.position.y = .03 - p.y + (this.g || 0);
      if (this.bubble) this.c.root.rotation.z = Math.sin(t * 2) * .5;
    } else if (kind === 'fire') {
      const g = this.grow = damp(this.grow, clamp(this.v / 100, 0, 1.3), 7, dt), k = this.root.scale.x, R = () => Math.random() - .5, beat = this.lit = g * (.86 + .1 * Math.sin(t * 11.3) + .08 * Math.sin(t * 23.7)); this.m.scale.set(.42 + g * .62, .55 + g * 1.35, 1); this.m2.scale.set(.24 + g * .34, .3 + g * .72, 1); this.sh.scale.set(.5 + g * .6, 1, .5 + g * .6); this.h.material.opacity = beat * .34; this.h.scale.setScalar(2 + g * 2.4);
      if (fx) {
        if (Math.random() < dt * 5 * g) fx.glow.emit({ x: p.x + R() * .5 * k, y: (.5 + g * .6) * k, z: p.z + R() * .3 * k, vx: R() * .5, vy: (1.5 + Math.random()) * k, vz: R() * .5, fx: FIRE, life: .5 + Math.random() * .3, s: .3 * k * (.5 + g), s2: .55 * k * (.5 + g), a: .7, ...rgb('#ff6a18') });
        if (Math.random() < dt * 4 * g) fx.smoke.emit({ x: p.x + R() * .5 * k, y: (1 + g * .9) * k, z: p.z + R() * .5 * k, vx: R() * .4, vy: 1.2 * k, vz: R() * .4, life: 1.7, s: .5 * k, s2: 2 * k, a: .34, ...rgb('#2c2832') });
        if (Math.random() < dt * 11 * g) fx.glow.emit({ x: p.x + R() * .8 * k, y: .4 * k, z: p.z + R() * .8 * k, vx: R() * 1.6, vy: (2 + Math.random() * 2.2) * k, vz: R() * 1.6, drag: .5, g: -.6, fx: SPARK, len: .035, life: .7 + Math.random() * .5, s: .06 * k, s2: .02, ...rgb('#ffb040') });
      }
    } else if (kind === 'lump') { const d = clamp((this.v || 0) / 100, 0, 1); this.m.rotation.z = Math.sin(t * 38) * .09 * d; this.m.position.y = Math.abs(Math.sin(t * 24)) * .16 * d; this.tg.position.y = 2 + Math.sin(t * 2.4) * .12; }
    else if (kind === 'pad') { const v = this.v; if (v !== this.was) { this.was = v; this.p.material.color.set(v === 1 ? '#6dff5a' : v === 2 ? '#ff4a3a' : '#ffe14a'); } this.p.material.opacity = v ? .95 : .4 + Math.sin(t * 3) * .12; this.m.position.y = damp(this.m.position.y, v ? -.07 : 0, 14, dt); this.tg.position.y = 2.5 + Math.sin(t * 2 + this.id) * .1; }
    else if (kind === 'shard' || kind === 'drop' || kind === 'prize') {
      const big = kind !== 'shard' && this.s > 1; this.m.position.y = (big ? .75 : .58) + Math.sin(t * 2.6) * .09; this.m.rotation.y = t * 1.6; this.h.position.y = this.m.position.y; this.h.material.opacity = (kind === 'shard' ? .42 : .3) + Math.sin(t * 4) * .1; this.p.material.opacity = (kind === 'shard' ? .72 : .5) + Math.sin(t * 4) * .14;
      if (kind === 'drop') { this.sz = damp(this.sz, this.v ? .12 : 1, 7, dt); this.m.scale.setScalar((big ? 2 : 1) * this.sz); this.h.material.opacity *= this.sz; this.p.material.opacity *= this.sz; if (this.res === 4) this.m.position.y += .25 + Math.sin(t * 1.3) * .2; }
      if (fx && Math.random() < dt * (kind === 'shard' ? 4 : 1.6)) fx.glow.emit({ x: p.x + (Math.random() - .5) * .7, y: p.y + .3 + Math.random() * .7, z: p.z + (Math.random() - .5) * .7, vy: .4, fx: STAR, life: .8, s: .26, s2: .05, ...rgb(kind === 'drop' && this.res ? HUE[this.res][0] : '#8fe0ff') });
    } else if (kind === 'shot') { const w = 1 + Math.sin(t * 18) * .12; this.m.scale.set(.28 * w, .28 / w, .28 * w); }
    else if (GEAR[kind]) GEAR[kind].tick?.(this, t, dt, fx, p);
    else if (kind === 'tool') { this.m.rotation.y = t * 2; this.m.position.y = .7 + Math.sin(t * 3) * .08; }
  }
}

const sign = text => { const m = tex(256, 256, (g, w, h) => { g.fillStyle = '#101a44'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 46); g.fill(); g.lineWidth = 10; g.strokeStyle = '#ffe14a'; g.stroke(); g.fillStyle = '#fff'; g.font = `900 ${text.length > 4 ? 46 : text.length > 2 && /^\w+$/.test(text) ? 92 : 140}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 8, 212); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); s.scale.set(2.1, 2.1, 1); s.renderOrder = 6; return s; };
export function tag(text, color, size = 1) {
  const m = tex(256, 72, (g, w, h) => { g.font = '800 40px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; const tw = Math.min(236, g.measureText(text).width + 34); g.fillStyle = color; g.beginPath(); g.roundRect((w - tw) / 2, 6, tw, 56, 28); g.fill(); g.fillStyle = '#0d1433'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 36, 220); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); s.scale.set(1.5 * size, .42 * size, 1); s.renderOrder = 6;
  s.onBeforeRender = (r, scene, cam) => { const e = s.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]), k = clamp(d / 6, .16, 1); s.scale.set(1.5 * size * k, .42 * size * k, 1); s.updateMatrixWorld(true); }; return s; // close by, it stays as large as at six meters
}

export class Things {
  // big: how much larger people and critters are drawn (the TV looks down from far away)
  constructor(scene, { big = 1, labels = true, me = -1, smoothing = 14 } = {}) {
    Object.assign(this, { scene, big, labels, me, k: smoothing, res: 0 }); this.map = new Map(); this.people = [null, null, null, null]; this.naps = [null, null, null, null];
    this.root = new THREE.Group(); scene.add(this.root); this.fx = { glow: new Particles(900), smoke: new Particles(400, false) }; this.root.add(this.fx.glow.mesh, this.fx.smoke.mesh); this.ground = () => 0;
    this.zig = 0; this.bolts = new Streaks(250); this.root.add(this.bolts.mesh); this.arcs = {};
  }
  // roster: [{ look, cap, helm }] by slot
  crew(roster) {
    this.looks = roster;
    roster.forEach((r, i) => {
      if (!r || i === this.me) { if (this.people[i]) { this.people[i].root.removeFromParent(); this.people[i] = null; } return; }
      let p = this.people[i];
      if (!p) { p = this.people[i] = { root: new THREE.Group(), who: new Person(r.look, SLOT_COLORS[i], true), x: 0, z: 0, y: 0, a: 0, flags: 0, vel: 0, seen: false }; p.sh = shadow(.42); p.root.add(p.who.root, p.sh); p.root.scale.setScalar(this.big); this.root.add(p.root); p.root.visible = false; }
      p.who.set(r.look, SLOT_COLORS[i]); p.who.wear({ cap: !!r.cap, helm: !!r.helm });
      const name = nameOf(r.look); if (this.labels && p.name !== name) { p.name = name; p.tag?.removeFromParent(); p.tag = tag(name, SLOT_COLORS[i], this.big > 1 ? 1.35 : .8); p.tag.position.y = this.big > 1 ? 2.35 : 1.95; p.root.add(p.tag); }
    });
  }
  // who is asleep, in their own bed: everybody can see them, on the TV and on the phones
  sleep(slots) {
    for (let i = 0; i < 4; i++) { const want = slots.includes(i) && this.looks?.[i], key = want ? JSON.stringify(want.look) : ''; let n = this.naps[i]; if ((n?.key || '') === key) continue; n?.g.removeFromParent(); this.naps[i] = null; if (!want) continue;
      const b = BEDS[i], c = SLOT_COLORS[i], g = new THREE.Group(), w = new Person(want.look, c, true), q = new Geo(false, 2); q.as(FEEL.cloth).rbox(1.16, .4, 1.74, .15, mix(c, '#5a6270', .45), { y: .13, z: .33 }).rbox(1.17, .3, .3, .12, '#dfe3e8', { y: .19, z: -.46 }); const duvet = new THREE.Mesh(q.build(), crewMat()); g.add(duvet); w.root.rotation.set(Math.PI / 2, Math.PI, 0, 'YXZ'); w.root.position.set(0, .06, 1.6 * w.k - 1.02); w.lids.visible = true; if (i !== this.me) g.add(w.root); g.position.set(b.x, .7, b.z); g.rotation.y = b.ry;
      const t = tag('💤 ' + nameOf(want.look), c, this.big > 1 ? 3 : .9); t.position.y = this.big > 1 ? 2.2 : 1; if (i !== this.me) g.add(t); this.root.add(g); this.naps[i] = { key, g, t, duvet }; }
  }
  // players: [slot, x, z, y, yaw, flags, tool]
  sync(players, list) {
    const on = new Set(); for (const [slot, x, z, y, a, flags, tool] of players) { const p = this.people[slot]; if (!p) continue; on.add(slot); Object.assign(p, { x, z, y, a, flags, tool: TOOLS[tool] || '' }); if (!p.seen) { p.seen = true; p.root.position.set(x, y, z); p.root.rotation.y = a; } }
    this.people.forEach((p, i) => { if (p) { p.root.visible = on.has(i); if (!on.has(i)) p.seen = false; } });
    const live = new Set(); for (const e of list) { live.add(e[0]); let t = this.map.get(e[0]); if (t && t.kind !== e[1]) { t.root.removeFromParent(); t = null; } if (!t) { t = new Thing(e, this.res); t.root.scale.setScalar(this.size(t)); this.map.set(e[0], t); this.root.add(t.root); } t.set(e); }
    for (const [id, t] of this.map) if (!live.has(id)) { t.root.removeFromParent(); this.map.delete(id); }
  }
  // draw everyone larger or smaller (the TV's camera moves in and out)
  size(t) { return this.big > 1 ? 1 + (this.big - 1) * (t.c || t.kind === 'shard' ? .75 : t.kind === 'fire' ? .5 : 0) : 1; }
  grow(k) { if (Math.abs(k - this.big) < .02) return; this.big = k; for (const p of this.people) p?.root.scale.setScalar(k); for (const t of this.map.values()) t.root.scale.setScalar(this.size(t)); }
  clear() { this.sync([], []); this.sleep([]); this.fx.glow.list.length = this.fx.smoke.list.length = 0; }
  tick(dt, height) {
    this.naps.forEach((n, i) => { if (!n) return; const t = this.nap = (this.nap || 0) + dt * .25; n.duvet.scale.y = 1 + Math.sin(t * 7 + i) * .12; n.t.position.y = (this.big > 1 ? 2.2 : 1) + Math.sin(t * 6 + i * 2) * .07; });
    this.bolts.begin(); let n = 0; const F6 = ENV.uFires.value; for (const t of [...this.map.values()].filter(t => t.kind === 'fire' && t.lit > .03).sort((a, b) => b.lit - a.lit).slice(0, 6)) { const q = t.root.position; F6[n++].set(q.x, q.z, t.lit * (this.big > 1 ? 1.5 : 1), ROOMS.indexOf(roomAt(q.x, q.z))); } while (n < 6) F6[n++].set(0, 0, 0, -1);
    for (const t of this.map.values()) { t.g = this.ground(t.root.position.x, t.root.position.z); t.tick(dt, this.fx, this.k); }
    this.people.forEach((p, i) => {
      if (!p?.seen) return;
      const q = p.root.position, ox = q.x, oz = q.z, f0 = p.flags; if (hyp(p.x - q.x, p.z - q.z) > 7) q.set(p.x, p.y, p.z); q.x = damp(q.x, p.x, this.k, dt); q.z = damp(q.z, p.z, this.k, dt); const wet = f0 & F.ICE; p.wetT = wet ? (p.wetT || 0) + dt : 0; const low = (wet ? p.wetT < .8 ? 2.3 : 1.05 - Math.sin(p.wetT * 2.6) * .07 : 0) * this.big; q.y = damp(q.y, p.y - low, wet ? 8 : this.k * 1.4, dt); p.root.rotation.y += turn(p.root.rotation.y, p.a) * (1 - Math.exp(-14 * dt));
      p.vel = damp(p.vel, dt > 0 ? hyp(q.x - ox, q.z - oz) / dt : 0, 12, dt); const f = p.flags, use = f & F.USE;
      p.who.hold(f & F.CARRY ? '' : p.tool); p.who.pose(dt, { v: Math.min(7, p.vel), air: f & F.AIR ? 1 : 0, use, hurt: f & F.HURT, wave: f & F.WAVE || (f & F.ICE && p.wetT > .8), carry: f & F.CARRY });
      if (f & F.CARRY) { if (!p.load) { p.load = loadOf(this.prize, 1); p.load.position.set(0, .95, -.42); p.who.root.add(p.load); } p.load.visible = true; } else if (p.load) p.load.visible = false;
      p.who.root.scale.y = damp(p.who.root.scale.y, p.who.k * (f & F.FLAT ? .12 : 1), 16, dt); p.who.root.scale.x = p.who.root.scale.z = damp(p.who.root.scale.x, p.who.k * (f & F.FLAT ? 1.6 : 1), 16, dt);
      p.sh.position.y = .03 + (this.ground(q.x, q.z) - q.y) / this.big;
      if (use && p.tool) this.spray(p.tool, q.x, q.y + 1 * this.big, q.z, p.root.rotation.y, dt, i, this.big);
      if (f & F.HURT && Math.random() < dt * 14) this.fx.smoke.emit({ x: q.x + Math.sin(p.root.rotation.y) * .4 * this.big, y: q.y + .5 * this.big, z: q.z + Math.cos(p.root.rotation.y) * .4 * this.big, vy: 1, life: .8, s: .3 * this.big, s2: .9 * this.big, a: .5, ...rgb('#8a8496') });
    });
    if (this.mine) this.spray(...this.mine, dt, 4); // the tool in your own hand, on a phone
    this.bolts.end(); this.fx.glow.tick(dt, height); this.fx.smoke.tick(dt, height);
  }
  // what a tool looks like while it is being used, from a hand at (x, y, z)
  spray(tool, x, y, z, a, dt, i, k = 1) {
    const fx = -Math.sin(a), fz = -Math.cos(a), sx = Math.cos(a), sz = -Math.sin(a), R = () => Math.random() - .5, hx = x + (fx * .6 + sx * .25) * k, hz = z + (fz * .6 + sz * .25) * k;
    if (tool === 'ext') for (let n = dt * 70; n > 0; n--) if (Math.random() < n) this.fx.smoke.emit({ x: hx, y, z: hz, vx: fx * 9 + R() * 2.4, vz: fz * 9 + R() * 2.4, vy: .4 + R() * 1.6, drag: 1.7, g: 1.6, life: .8, s: .24 * k, s2: 1.25 * k, a: .55, r: .93, gr: .97, b: 1 });
    if (tool === 'zap') { // lightning: jumps to a new shape many times a second
      const L = 6 * k, A = this.arcs[i] ||= { t: 0, j: [] }; A.t -= dt; if (A.t <= 0) { A.t = .045; A.j = Array.from({ length: 51 }, (_, q) => [R() + Math.sin(q * 1.9 + this.zig) * .5, R()]); this.zig += 2.3; } const v = rgb('#a24bff'), c = rgb('#d9b0ff'), w = rgb('#8df6ff');
      for (let b = 0; b < 3; b++) { const n = 14, W = k * (b ? .17 : .075), P = j => { const u = j / n, [q, r] = A.j[b * 17 + j], e = Math.sin(u * Math.PI * .9) * W + (b ? u * .1 * k : 0); return [hx + fx * L * u + sx * q * e * 1.6, y + r * e * 1.5, hz + fz * L * u + sz * q * e * 1.6]; }; for (let j = 0; j < n - (b ? 2 + b : 0); j++) this.bolts.add(...P(j), ...P(j + 1), (b ? .035 : .1) * k, (b ? .03 : .085) * k, b ? w : c, b ? .7 : 1.25); }
      this.bolts.add(hx, y, hz, hx + fx * L, y, hz + fz * L, .3 * k, .42 * k, v, .34, .2); this.fx.glow.emit({ x: hx, y, z: hz, life: .06, s: .8 * k, s2: .5 * k, a: .7, ...v });
      if (Math.random() < dt * 40) { const u = Math.random() * L; this.fx.glow.emit({ x: hx + fx * u, y: y + R() * .3, z: hz + fz * u, vx: R() * 6, vy: R() * 6, vz: R() * 6, fx: SPARK, len: .04, life: .25, s: .07 * k, s2: .02, ...w }); }
    }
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
