// The crew, Sprocket the robot, Commander Okafor and everything a hand can hold.
// Everyone faces -z when yaw is 0, with their feet at y = 0.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { lit, glow, shadow, glass as clear } from './mats.js';
import { clamp, damp, TAU } from './util.js';

export const SLOT_COLORS = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'];
export const SLOT_NAMES = ['Red', 'Blue', 'Green', 'Yellow'];
export const KINDS = [
  { name: 'Mom', h: 1.04, hair: 1 }, { name: 'Dad', h: 1.1, hair: 0 },
  { name: 'Grandma', h: 1, hair: 4 }, { name: 'Grandpa', h: 1.05, hair: 4 },
  { name: 'Girl', h: .8, hair: 2 }, { name: 'Boy', h: .8, hair: 1 },
  { name: 'Teen girl', h: .97, hair: 3 }, { name: 'Teen boy', h: 1.02, hair: 0 },
];
export const SKINS = ['#ffe0c7', '#f3bf95', '#d1955f', '#99603a', '#5f3a24'];
export const HAIRS = ['#1d1712', '#5b3417', '#eebb55', '#c5512a', '#e4e6ee', '#8b5cf0'];
export const eyeHeight = look => .5 + KINDS[look?.a ?? 0].h * .98;

const white = '#f3f6fc', dark = '#2b3250', gold = '#ffcf4a';
let skinMat, glassMat, glowMat;
export const crewMat = () => skinMat ||= lit({ people: true });
const bulb = () => glowMat ||= glow();
const glass = () => glassMat ||= clear('#bfe4ff', { body: .045, edge: .42, shine: 1.15, glow: .1 });

/* ---- things to hold: the grip is at the origin and they point along -z ---- */
export const TOOLS = ['', 'ext', 'net', 'zap', 'bub'];
export const TOOL_COLORS = { ext: '#ff4b3a', net: '#ffd23f', zap: '#b06bff', bub: '#52e0ff' };
const toolParts = {
  ext(g) {
    g.cyl(.085, .085, .34, '#ff3b2e', { y: -.12, z: .02 }).dome(.085, '#ff5a48', { y: .05, z: .02 }).cyl(.03, .03, .08, '#3a4160', { y: .14, z: .02 });
    g.cyl(.087, .087, .05, white, { y: -.1, z: .02 }).box(.05, .02, .16, '#39405e', { y: .19, z: -.03 }).cyl(.02, .02, .2, '#20263c', { y: .15, z: -.12, rx: Math.PI / 2 });
    g.cone(.055, .14, '#20263c', { y: .15, z: -.25, rx: Math.PI / 2 });
  },
  net(g) {
    g.cyl(.018, .022, .9, '#c98b4a', { z: -.3, rx: Math.PI / 2 }).cyl(.026, .026, .16, '#3a4160', { z: .06, rx: Math.PI / 2 });
    g.ring(.2, .018, gold, { z: -.94, rx: Math.PI / 2 }, 20);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cyl(.005, .005, .3, white, { x: Math.cos(a) * .12, z: -.94 + Math.sin(a) * .12, y: -.13, rz: Math.cos(a) * .55, rx: -Math.sin(a) * .55 }, 4); }
    g.ring(.15, .006, white, { z: -.94, y: -.1, rx: Math.PI / 2 }, 14).ring(.09, .006, white, { z: -.94, y: -.19, rx: Math.PI / 2 }, 12);
  },
  zap(g) {
    g.rbox(.09, .13, .26, .04, '#8b4dff', { y: .07, z: -.04 }).rbox(.055, .16, .07, .02, '#3a2a66', { y: -.05, z: .05, rx: .25 });
    for (let i = 0; i < 3; i++) g.ring(.062 - i * .012, .014, ['#ffd23f', '#ff8a3d', '#ff5dA0'][i], { y: .08, z: -.2 - i * .06 }, 14);
    g.cyl(.02, .03, .2, '#d9e2ff', { y: .08, z: -.26, rx: Math.PI / 2 }).ball(.035, '#8dfff0', { y: .08, z: -.38 }, 10).box(.02, .06, .1, '#ffd23f', { y: .16, z: .02 });
  },
  bub(g) {
    g.rbox(.09, .12, .24, .045, '#ffdf57', { y: .07, z: -.02 }).rbox(.055, .16, .07, .02, '#ff7ab8', { y: -.05, z: .05, rx: .25 });
    g.ball(.075, '#8ff0ff', { y: .18, z: .02 }, 12).ring(.07, .016, '#ff7ab8', { y: .08, z: -.24 }, 18).cyl(.03, .04, .14, '#ff9ccb', { y: .08, z: -.17, rx: Math.PI / 2 });
  },
};
const toolGeos = {};
export function toolGeo(k) { if (!toolGeos[k]) { const g = new Geo(); toolParts[k](g); toolGeos[k] = g.build(); } return toolGeos[k]; }
let shardG;
export function shardGeo() {
  if (!shardG) { const g = new Geo(); const gem = (k, o) => g.lathe([[0, -.3 * k], [.1 * k, -.17 * k], [.135 * k, .12 * k], [0, .36 * k]], (x, y) => mix('#2a86ff', '#b4f0ff', clamp(y / k * 1.5 + .45, 0, 1)), o, 6); gem(1, {}); gem(.56, { x: .13, y: -.12, rz: -.62, ry: .4 }); gem(.42, { x: -.1, y: -.15, z: .06, rz: .74, ry: 1 }); shardG = g.build(); }
  return shardG;
}

/* ---- people ---- */
function head(g, kind, skin, hair) {
  const pink = mix(skin, '#ff5a6a', .32), lip = mix(skin, '#7a1f2a', .55), brow = mix(hair, '#1a1210', .25), k = KINDS[kind]?.name;
  g.as(FEEL.skin).ball(.3, skin, { y: .27, sx: 1, sy: .97, sz: .96 }, 30);
  for (const s of [-1, 1]) {
    g.ball(.062, skin, { x: s * .295, y: .25, sx: .6 }, 10);                                   // ears
    g.as(FEEL.wet).ball(.05, '#fff', { x: s * .112, y: .3, z: -.262, sz: .42, sy: 1.25 }, 14);   // eyes
    g.ball(.036, '#20160f', { x: s * .108, y: .297, z: -.279, sz: .42, sy: 1.25 }, 12);
    g.as(FEEL.lamp).ball(.012, '#fff', { x: s * .108 + .014, y: .32, z: -.297 }, 6).as(FEEL.skin);
    g.ball(.05, pink, { x: s * .185, y: .2, z: -.222, sz: .3, sy: .7 }, 10);                     // cheeks
    g.box(.085, .017, .02, brow, { x: s * .115, y: .392, z: -.262, rz: s * -.12, ry: s * -.35 });
  }
  g.ball(.032, mix(skin, '#ff8a70', .2), { y: .235, z: -.292 }, 10);
  if (kind === 'okafor') { g.rbox(.1, .016, .02, .007, lip, { y: .16, z: -.27 }); for (const s of [-1, 1]) g.box(.1, .022, .03, skin, { x: s * .112, y: .352, z: -.272, rz: s * .1, ry: s * -.35 }); }
  else g.ring(.062, .011, lip, { y: .178, z: -.268, rz: Math.PI, rx: -.2 }, 12, Math.PI);       // smile
  g.as(FEEL.hair); const cap = (r, y, z, part = .5, o = {}) => g.dome(r, hair, { y, z, rx: .68, ...o }, 30, part + .12);
  const specs = () => { for (const s of [-1, 1]) g.ring(.072, .01, '#5b4a3a', { x: s * .112, y: .3, z: -.297 }, 18); g.box(.05, .012, .012, '#5b4a3a', { y: .31, z: -.305 }); };
  if (k === 'Mom') {
    cap(.325, .275, .02, .5);
    g.ball(.2, hair, { x: -.2, y: .16, z: .08, sx: .62, sy: 1.25 }, 14).ball(.2, hair, { x: .2, y: .16, z: .08, sx: .62, sy: 1.25 }, 14).ball(.27, hair, { y: .14, z: .12, sy: .95, sz: .7 }, 16);
    g.ball(.17, hair, { x: .1, y: .46, z: -.16, sy: .52, sx: 1.25, rz: -.35 }, 12).ball(.026, gold, { x: -.32, y: .16 }, 8).ball(.026, gold, { x: .32, y: .16 }, 8);
  } else if (k === 'Dad') {
    cap(.32, .29, .025, .46); g.rbox(.36, .12, .2, .055, hair, { y: .53, z: -.09, rx: .2 });
    g.ball(.2, hair, { y: .115, z: -.11, sx: 1.2, sy: .58, sz: .86 }, 14).ring(.062, .012, lip, { y: .165, z: -.285, rz: Math.PI, rx: -.2 }, 12, Math.PI);
    g.cap(.024, .1, hair, { y: .205, z: -.29, rz: Math.PI / 2 }, 8);
  } else if (k === 'Grandma') {
    cap(.322, .28, .02, .5); g.ball(.15, hair, { y: .62, z: .06, sy: .85 }, 14).ring(.1, .02, '#ff8fc0', { y: .53, z: .05, rx: Math.PI / 2 }, 16);
    for (let i = -2; i <= 2; i++) g.ball(.075, hair, { x: i * .095, y: .5 - Math.abs(i) * .035, z: -.17 + Math.abs(i) * .03 }, 10);
    specs(); g.ball(.024, white, { x: -.31, y: .17 }, 8).ball(.024, white, { x: .31, y: .17 }, 8);
  } else if (k === 'Grandpa') {
    for (const s of [-1, 1]) g.ball(.12, hair, { x: s * .25, y: .27, z: .08, sx: .6, sy: 1.15 }, 12);
    g.ball(.24, hair, { y: .2, z: .15, sy: .6, sz: .6 }, 14); specs();
    for (const s of [-1, 1]) g.cap(.036, .08, hair, { x: s * .055, y: .205, z: -.288, rz: s * 1.15 }, 8);
  } else if (k === 'Girl') {
    cap(.325, .28, .02, .5); for (let i = -1; i <= 1; i++) g.ball(.1, hair, { x: i * .12, y: .48, z: -.17, sy: .6 }, 10);
    for (const s of [-1, 1]) g.ball(.14, hair, { x: s * .35, y: .44, z: .05 }, 14).ring(.06, .025, '#ff6fb5', { x: s * .27, y: .4, z: .04, ry: Math.PI / 2, rx: s * .5 }, 12);
  } else if (k === 'Boy') {
    cap(.322, .285, .025, .47); for (const [x, y, z, r] of [[0, .58, -.05, .1], [.1, .57, .05, -.4], [-.1, .56, .04, .5], [.03, .56, -.16, -.9], [-.09, .54, -.15, -.5]]) g.cone(.075, .19, hair, { x, y, z, rz: -x * 3, rx: r }, 8);
    for (const s of [-1, 1]) for (const [x, y] of [[.15, .225], [.19, .24], [.17, .2]]) g.ball(.008, mix(skin, '#7a3a1a', .5), { x: s * x, y, z: -.245 + (x - .15) * .5 }, 5);
  } else if (k === 'Teen girl') {
    cap(.325, .28, .02, .5); g.ball(.13, hair, { x: .1, y: .48, z: -.17, sx: 1.5, sy: .5, rz: -.35 }, 12);
    g.tall(.09, .03, .5, hair, { y: .22, z: .34, rx: -.35 }).ball(.09, hair, { y: .46, z: .27 }, 12).ring(.055, .025, '#49e0d0', { y: .45, z: .3, rx: .4 }, 12);
    g.ring(.315, .017, '#49e0d0', { y: .3, rx: .15, ry: Math.PI / 2 }, 28, Math.PI);
  } else if (k === 'Teen boy') {
    cap(.322, .285, .025, .48); g.rbox(.42, .15, .24, .07, hair, { x: .03, y: .55, z: -.08, rz: -.16, rx: .15 }).cone(.09, .26, hair, { x: .2, y: .5, z: -.17, rz: -1.9 }, 8);
    g.ring(.33, .022, '#39405e', { y: .28 }, 28, Math.PI); for (const s of [-1, 1]) g.cyl(.085, .085, .06, '#ff8a3d', { x: s * .325, y: .27, rz: Math.PI / 2 }, 16);
  } else if (kind === 'okafor') {
    cap(.325, .285, .03, .5); for (let i = 0; i < 70; i++) { const u = i / 70, a = i * 2.4, th = Math.sqrt(u) * 1.95, y = Math.cos(th), r = Math.sin(th), x = Math.cos(a) * r, z = Math.sin(a) * r, c = Math.cos(.68), q = Math.sin(.68); g.ball(.062, i % 4 ? hair : mix(hair, '#ffffff', .4), { x: x * .32, y: .285 + (y * c - z * q) * .32, z: .03 + (y * q + z * c) * .32 }, 7); }
    for (const s of [-1, 1]) g.ball(.02, gold, { x: s * .315, y: .17 }, 8);
  }
}
function torso(g, c, badge = gold) {
  const deep = mix(c, '#101430', .32);
  g.as(FEEL.cloth).lathe([[0, .47], [.17, .48], [.235, .58], [.25, .72], [.235, .9], [.18, 1.03], [.1, 1.08], [0, 1.09]], c, { sz: .8 }, 30).as();
  g.cyl(.243, .24, .055, deep, { y: .585, sz: .82 }, 22).rbox(.07, .055, .03, .01, gold, { y: .585, z: -.2 });
  g.rbox(.2, .14, .05, .02, white, { y: .84, z: -.18, rx: -.08 }).rbox(.05, .035, .03, .01, '#ff5d5d', { x: -.05, y: .86, z: -.2 }).rbox(.05, .035, .03, .01, '#52e0ff', { x: .02, y: .86, z: -.2 }).ball(.017, badge, { x: .07, y: .81, z: -.205 }, 8);
  g.ring(.15, .035, white, { y: 1.07, rx: Math.PI / 2, sy: .9 }, 22);
  g.rbox(.32, .4, .16, .06, white, { y: .83, z: .23 }).rbox(.2, .09, .05, .02, deep, { y: .93, z: .3 }).rbox(.2, .05, .05, .02, c, { y: .76, z: .3 });
}
const arm = (g, c) => g.as(FEEL.cloth).cap(.068, .22, c, { y: -.15 }, 16).as().cyl(.076, .076, .04, white, { y: -.25 }, 14).ball(.082, white, { y: -.335, sy: 1.05 }, 12);
const leg = (g, c) => g.as(FEEL.cloth).cap(.088, .2, c, { y: -.17 }, 16).as().cyl(.095, .095, .045, white, { y: -.3 }, 14).rbox(.17, .14, .26, .06, dark, { y: -.42, z: -.035 });
export function hatGeo() {
  const g = new Geo();
  g.cyl(.335, .315, .1, '#1d2f6f', { y: .5, z: .01 }, 26).lathe([[.33, .55], [.42, .62], [.4, .66], [.2, .72], [0, .72]], white, { z: .01 }, 26);
  g.cyl(.32, .33, .03, gold, { y: .545, z: .01 }, 26).rbox(.46, .03, .2, .014, '#101a44', { y: .455, z: -.33, rx: .28 });
  star(g, .09, gold, { y: .6, z: -.375, rx: -.28 });
  return g.build();
}
export function star(g, r, c, o = {}, deep = .03) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return g.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), c, o);
}

export class Person {
  // look: { a: kind, s: skin, h: hair }; color: suit
  constructor(look, color) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.t = Math.random() * 9; this.step = 0; this.mix = 0; this.tilt = 0; this.tool = ''; this.wasUse = 0;
    this.set(look, color);
  }
  set(look, color) {
    const key = JSON.stringify([look, color]); if (key === this.key) return; this.key = key; this.look = look; this.color = color;
    this.body.clear();
    const m = crewMat(), cap = look.a === 'okafor', kind = KINDS[look.a] || { h: 1.05 }, suit = cap ? '#24408f' : color;
    const mk = f => { const g = new Geo(false, 2); f(g); return new THREE.Mesh(g.build(), m); }, at = (o, x, y, z = 0) => { o.position.set(x, y, z); return o; };
    this.torso = mk(g => torso(g, suit));
    this.head = at(new THREE.Group(), 0, 1.06); this.head.add(mk(g => head(g, look.a, SKINS[look.s] ?? look.s, HAIRS[look.h] ?? look.h)));
    this.armL = at(new THREE.Group(), -.27, .98); this.armL.add(mk(g => arm(g, suit)));
    this.armR = at(new THREE.Group(), .27, .98); this.armR.add(mk(g => arm(g, suit)));
    this.legL = at(mk(g => leg(g, suit)), -.12, .5); this.legR = at(mk(g => leg(g, suit)), .12, .5);
    this.body.add(this.torso, this.head, this.armL, this.armR, this.legL, this.legR);
    this.k = kind.h; this.root.scale.setScalar(this.k); this.head.scale.setScalar(look.a === 4 || look.a === 5 ? 1.18 : 1);
    this.hat = this.bubble = this.held = null; const { cap: c0, helm, tool } = this.on || {}; this.on = {};
    this.wear({ cap: c0, helm }); this.hold(tool || '');
  }
  wear({ cap, helm }) {
    if (cap !== undefined && !!cap !== !!this.on.cap) { this.on.cap = cap; if (cap && !this.hat) { this.hat = new THREE.Mesh(hatGeo(), crewMat()); this.head.add(this.hat); } if (this.hat) this.hat.visible = cap; }
    if (helm !== undefined && !!helm !== !!this.on.helm) { this.on.helm = helm; if (helm && !this.bubble) { this.bubble = new THREE.Mesh(new THREE.SphereGeometry(.43, 22, 16), glass()); this.bubble.position.y = .29; this.bubble.renderOrder = 4; this.head.add(this.bubble); } if (this.bubble) this.bubble.visible = helm; }
    return this;
  }
  hold(tool) {
    if (tool === this.on.tool) return; this.on.tool = tool;
    if (this.held) { this.held.removeFromParent(); this.held = null; }
    if (tool) { this.held = new THREE.Mesh(toolGeo(tool), crewMat()); this.held.position.set(0, -.34, -.02); this.held.rotation.x = -Math.PI / 2; this.held.scale.setScalar(1.25); this.armR.add(this.held); }
  }
  // p: v speed, air (0-1), use, sit, wave, cheer, hurt, carry, tilt; hands: [lx, ly, rx, ry] arm angles when seated
  pose(dt, p = {}) {
    this.t += dt; const v = p.v || 0, run = clamp(v / 5, 0, 1); this.mix = damp(this.mix, run, 12, dt); this.step += dt * (2.2 + v * 1.75);
    const a = Math.sin(this.step * 2.1) * this.mix, idle = Math.sin(this.t * 2) * .03, L = this.armL.rotation, R = this.armR.rotation, k = 1 - Math.exp(-16 * dt);
    const to = (r, x, z = 0, y = 0) => { r.x += (x - r.x) * k; r.z += (z - r.z) * k; r.y += (y - r.y) * k; };
    if (p.sit) {
      this.legL.rotation.x = this.legR.rotation.x = 1.45; this.body.position.y = -.02 + idle * .2; const h = p.hands || [.9, .1, .9, .1];
      p.cheer ? (to(L, 2.7 + a, -.35), to(R, 2.7, .35)) : (to(L, h[0], h[1]), to(R, h[2], h[3]));
      this.head.rotation.set(damp(this.head.rotation.x, p.nod || 0, 8, dt), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
      this.body.rotation.set(0, 0, damp(this.body.rotation.z, p.tilt || 0, 8, dt)); return;
    }
    const air = p.air || 0;
    this.legL.rotation.x = air ? .9 : a * .95; this.legR.rotation.x = air ? -.5 : -a * .95;
    this.body.position.y = Math.abs(a) * .05 + (p.sit ? 0 : 0); this.body.rotation.x = damp(this.body.rotation.x, p.hurt ? .5 : -this.mix * .14, 10, dt); this.body.rotation.z = p.hurt ? Math.sin(this.t * 40) * .12 : a * .05;
    this.head.rotation.set(-this.body.rotation.x * .7 + (p.nod || 0), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
    if (p.cheer) { to(L, 2.9 + Math.sin(this.t * 13) * .25, -.3); to(R, 2.9 - Math.sin(this.t * 13) * .25, .3); this.body.position.y = Math.abs(Math.sin(this.t * 7)) * .18; }
    else if (p.hurt) { to(L, 1.6 + Math.sin(this.t * 30), -.8); to(R, 1.6 - Math.sin(this.t * 30), .8); }
    else if (p.arms !== undefined) { to(L, p.arms, .16); to(R, p.arms, -.16); }
    else if (p.wave) { to(L, -a * .7, -.08); to(R, 2.8, .25 + Math.sin(this.t * 11) * .35); }
    else if (p.carry) { to(L, 1.35, .22); to(R, 1.35, -.22); }
    else { to(L, p.use ? 1.25 : air ? 2.2 : -a * .9 + .08, -.1 - (air ? .5 : 0) + (p.use ? .35 : 0)); to(R, this.on.tool ? (p.use ? 1.5 : .95 + a * .12) : air ? 2.2 : a * .9 + .08, .1 + (air ? .5 : 0)); }
  }
}

/* ---- Sprocket, the camp counselor robot ---- */
export class Sprocket {
  constructor() {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.t = 0; this.talk = 0; this.mood = 'ok'; this.panic = 0;
    const m = crewMat(), mk = f => { const g = new Geo(false, 2); f(g); return new THREE.Mesh(g.build(), m); };
    const base = mk(g => {
      g.ball(.2, dark, { y: .2, sx: .7 }, 16).ring(.13, .03, '#ffb13d', { y: .2, ry: Math.PI / 2 }, 18).cyl(.05, .07, .16, '#9aa6c8', { y: .42 });
      g.lathe([[0, .46], [.2, .47], [.3, .56], [.32, .78], [.26, .95], [.12, 1.0], [0, 1.0]], '#ff9a3d', { sz: .88 }, 24);
      g.rbox(.26, .17, .05, .03, '#fff2d8', { y: .72, z: -.27 }).ball(.02, '#ff5d5d', { x: -.07, y: .74, z: -.3 }, 8).ball(.02, '#6fdc4a', { x: 0, y: .74, z: -.3 }, 8).ball(.02, '#52e0ff', { x: .07, y: .74, z: -.3 }, 8);
      g.cone(.13, .2, '#e8413c', { y: .92, z: -.24, rx: Math.PI + .3, sz: .4 }, 4).ring(.17, .035, '#e8413c', { y: .97, rx: Math.PI / 2 }, 20).cyl(.06, .08, .1, '#9aa6c8', { y: 1.03 });
    });
    this.head = new THREE.Group(); this.head.position.y = 1.08;
    this.head.add(mk(g => {
      g.rbox(.62, .44, .42, .13, '#e9eefb', { y: .24 }).rbox(.5, .32, .05, .07, '#141a33', { y: .24, z: -.2 });
      for (const s of [-1, 1]) g.cyl(.07, .07, .07, '#ff9a3d', { x: s * .33, y: .24, rz: Math.PI / 2 }, 16);
      g.lathe([[0, -.06], [.38, -.06], [.36, -.03], [.19, -.02], [.17, .09], [0, .1]], '#8a5a2c', { y: .52 }, 26).cyl(.192, .192, .04, '#e8413c', { y: .53 }, 26).cyl(.012, .012, .2, '#9aa6c8', { x: .2, y: .66, rz: -.3 });
    }));
    const G = bulb(), eye = s => { const g = new Geo(); g.ball(.062, '#7dfbff', { sz: .3, sy: 1.2 }, 14); const o = new THREE.Mesh(g.build(), G); o.position.set(s * .12, .27, -.226); this.head.add(o); return o; };
    this.eyeL = eye(-1); this.eyeR = eye(1);
    { const g = new Geo(); g.rbox(.16, .03, .02, .01, '#7dfbff'); this.mouth = new THREE.Mesh(g.build(), G); this.mouth.position.set(0, .14, -.226); this.head.add(this.mouth); }
    { const g = new Geo(); g.ball(.045, '#ff6b5d', {}, 12); this.lamp = new THREE.Mesh(g.build(), G); this.lamp.position.set(.23, .77, 0); this.head.add(this.lamp); }
    const armG = g => { for (let i = 0; i < 5; i++) g.ring(.045, .02, i % 2 ? '#c5cde6' : '#7f8bb0', { y: -.05 - i * .055, rx: Math.PI / 2 }, 12); g.ball(.07, '#ff9a3d', { y: -.36 }, 12); for (const s of [-1, 1]) g.cap(.02, .06, '#e9eefb', { x: s * .035, y: -.44, rz: s * .25 }, 6); };
    this.armL = mk(armG); this.armR = mk(armG); this.armL.position.set(-.31, .84, 0); this.armR.position.set(.31, .84, 0);
    this.body.add(base, this.head, this.armL, this.armR);
  }
  // panic 0-1 flails the arms; talk opens the mouth
  tick(dt, o = {}) {
    this.t += dt; const t = this.t, p = this.panic = damp(this.panic, o.panic || 0, 6, dt), k = 1 - Math.exp(-14 * dt), talk = o.talk ? .5 + .5 * Math.sin(t * 21) * Math.sin(t * 7.3) : 0;
    this.body.position.y = Math.sin(t * 2.4) * .025 + p * Math.abs(Math.sin(t * 13)) * .1; this.body.rotation.z = Math.sin(t * 1.7) * .03 + p * Math.sin(t * 17) * .09;
    this.head.rotation.set(Math.sin(t * 1.3) * .04 + talk * .05, Math.sin(t * .9) * .15 + (o.look || 0) + p * Math.sin(t * 9) * .4, Math.sin(t * 1.1) * .06 + p * Math.sin(t * 15) * .1);
    const L = this.armL.rotation, R = this.armR.rotation, lx = p > .1 ? 2.7 + Math.sin(t * 22) * .5 * p : .25 + talk * .5, rx = p > .1 ? 2.7 - Math.sin(t * 24) * .5 * p : o.point ? 1.5 : .25 + talk * .7;
    L.x += (lx - L.x) * k; R.x += (rx - R.x) * k; L.z += (-.25 - p * .5 - L.z) * k; R.z += (.25 + p * .5 - R.z) * k;
    const blink = t % 3.7 < .12 ? .12 : 1, wide = 1 + p * .5; this.eyeL.scale.set(wide, blink * wide, 1); this.eyeR.scale.set(wide * (p > .2 ? .75 : 1), blink * wide * (p > .2 ? .75 : 1), 1);
    this.mouth.scale.set(1 - talk * .35 + p * .1, 1 + talk * 3.2 + p * 2, 1); this.lamp.scale.setScalar(1 + (p > .1 ? Math.max(0, Math.sin(t * 18)) * .7 : .1 * Math.sin(t * 3)));
  }
}
export const okafor = () => new Person({ a: 'okafor', s: 3, h: '#9aa0ae' }, '#24408f');
export const personShadow = () => shadow(.42);
