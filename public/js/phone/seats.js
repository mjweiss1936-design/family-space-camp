// Your part of the bridge console, with your own hands on it.
// The panel is 2 units tall and faces you; x runs from -A to A, where A is the shape of the screen.
import * as THREE from 'three';
import { Geo, FEEL, mix } from '../geo.js';
import { loft, folds, setDetail } from '../human.js';
import { lit, glow, halo } from '../mats.js';
import { SKINS, SLOT_COLORS, star } from '../people.js';
import { indoors } from '../look.js';
import { el } from './main.js';
import { clamp, damp, TAU, hyp } from '../util.js';

const M = {}, solid = () => M.s ||= lit();
const mesh = (f, m = solid()) => { const g = new Geo(false, 2); f(g); return new THREE.Mesh(g.build(), m); };
const PADS = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'], W = '#f3f6fc', D = '#232a49', S = '#aab6da';
// A mitten closed around something at the origin; the sleeve leads off the bottom of the screen.
const hand = (g, skin, suit, s, lean = .35) => { const sk = SKINS[skin] || skin; setDetail(1); const f = '#737b85'; g.as(FEEL.skin).ball(.125, sk, { x: s * .065, y: -.03, z: .02, sy: 1.18, sz: .82 }, 24).ball(.075, sk, { x: s * .075, y: -.15, z: .02, sy: 1.3, sz: .85 }, 18); for (let i = 0; i < 4; i++) { const r = [.036, .038, .036, .031][i], L = [.075, .085, .08, .062][i], y = .085 - i * .067; g.ball(r * 1.06, mix(sk, '#a04030', .08), { x: s * .118, y, z: .075 }, 12).cap(r, L, sk, { x: s * .068, y, z: .118, rz: Math.PI / 2, ry: s * .5 }, 12).cap(r * .94, L * .72, sk, { x: s * -.018, y: y - .004, z: .128, rz: Math.PI / 2, ry: s * -.42 }, 12).ball(r * .9, sk, { x: s * -.066, y: y - .006, z: .096 }, 10); } g.cap(.04, .07, sk, { x: s * .045, y: .15, z: .06, rz: s * .75 }, 12).cap(.036, .06, sk, { x: s * -.025, y: .172, z: .1, rz: s * 1.35, ry: s * -.3 }, 12).ball(.02, mix(sk, '#ffffff', .28), { x: s * -.06, y: .19, z: .122, sy: .7, sz: .8 }, 8);
  g.as(FEEL.cloth).cyl(.112, .116, .07, '#343b47', { x: s * (.07 + lean * .12), y: -.22, rz: s * lean }, 24); const o = new THREE.BufferGeometry().copy(loft([[-1.35, .19, .19], [-.8, .165, .165], [-.4, .14, .14], [-.05, .118, .118], [0, .1, .1]], 30, 40, folds(-.2, .16, .009, .35), 2.1)); g.add(o, f, { x: s * (.07 + lean * .17), y: -.25, rz: s * lean }).as(); };
const progress = (r0, r1, color, seg = 72) => { const g = new THREE.RingGeometry(r0, r1, seg, 1, Math.PI / 2 - TAU, TAU), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color })); m.scale.x = -1; m.material.side = THREE.DoubleSide; m.set = v => g.setDrawRange(0, Math.round(clamp(v, 0, 1) * seg) * 6); return m; };

class Part {
  constructor(seat, x) { this.seat = seat; this.app = seat.app; this.x = x; this.g = new THREE.Group(); this.g.position.x = x; this.labels = []; this.id = null; }
  label(text, x, y, cls = '') { const l = el(cls, text, 'label'); this.labels.push([l, x, y]); this.seat.box.append(l); return l; }
  send(...m) { this.app.send(m); }
  plate(g, w, h, c = '#39457a', y = 0) { g.rbox(w, h, .1, .05, c, { y, z: -.03 }).rbox(w + .05, h + .05, .06, .03, D, { y, z: -.05 }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(.018, .018, .03, S, { x: a * (w / 2 - .05), y: y + b * (h / 2 - .05), z: .02, rx: Math.PI / 2 }, 8); }
  down() {} move() {} up() {} tick() {}
}
// Anything you push around with a thumb
class Lean extends Part {
  constructor(s, x, key) { super(s, x); this.key = key; this.vx = this.vy = this.sx = this.sy = 0; this.sent = [0, 0]; this.wait = 0; }
  down(x, y) { this.ox = x; this.oy = y; this.move(x, y); }
  move(x, y) { const R = .34; let dx = x - this.ox, dy = y - this.oy; const d = hyp(dx, dy); if (d > R * 1.3) { const k = (d - R * 1.3) / d; this.ox += dx * k; this.oy += dy * k; dx = x - this.ox; dy = y - this.oy; } const n = hyp(dx, dy) || 1, m = Math.min(1, n / R); this.vx = dx / n * m; this.vy = dy / n * m; }
  up() { this.vx = this.vy = 0; }
  tick(dt) { this.sx = damp(this.sx, this.vx, 20, dt); this.sy = damp(this.sy, this.vy, 20, dt); this.wait -= dt; const [a, b] = this.sent, far = hyp(this.vx - a, this.vy - b); if (this.wait <= 0 && (far > .015 || this.wait < -.3)) { this.wait = .033; this.sent = [this.vx, this.vy]; this.send(this.key, Math.round(this.vx * 100) / 100, Math.round(this.vy * 100) / 100); } }
}
class Yoke extends Lean {
  constructor(s, x, wide) {
    super(s, x, 's'); const { skin, suit } = s; this.g.add(mesh(g => { this.plate(g, wide ? 2.7 : 1.9, 1.62, '#3b487f', -.06); g.cyl(.5, .56, .1, D, { y: -.06, z: .04, rx: Math.PI / 2 }, 40).ring(.5, .025, '#ff8a3d', { y: -.06, z: .1 }, 44); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.box(.02, .07, .02, i % 3 ? S : '#ffcf4a', { x: Math.cos(a) * .42, y: -.06 + Math.sin(a) * .42, z: .1, rz: a - Math.PI / 2 }); } }));
    const w = this.w = new THREE.Group(); w.position.set(0, -.06, .3); this.g.add(w); w.add(mesh(g => { g.cyl(.09, .12, .3, S, { z: -.14, rx: Math.PI / 2 }, 20).rbox(1.06, .17, .13, .06, D).rbox(.4, .36, .15, .07, '#39457a', { z: .02 }); star(g, .13, '#ffcf4a', { z: .12 }, .04); for (const q of [-1, 1]) g.cap(.085, .36, '#e8413c', { x: q * .56, y: .12, rz: q * -.14 }, 16).rbox(.2, .13, .12, .05, D, { x: q * .5, y: -.02 }).ball(.045, '#ffcf4a', { x: q * .53, y: .39, z: .06 }, 10); for (const q of [-1, 1]) g.at(q * .57, .1, .02, 0, g => hand(g, skin, suit, q, .5)); }));
  }
  tick(dt) { super.tick(dt); this.w.rotation.z = -this.sx * .62; this.w.position.y = -.06 + this.sy * .13; this.w.rotation.x = this.sy * -.3; this.w.position.x = this.sx * .06; }
}
class Joy extends Lean {
  constructor(s, x, wide) {
    super(s, x, 'a'); this.g.add(mesh(g => { this.plate(g, wide ? 2.3 : 1.75, 1.62, '#3b487f', -.06); g.cyl(.55, .6, .1, D, { y: -.06, z: .04, rx: Math.PI / 2 }, 40).ring(.55, .025, '#ff5d5d', { y: -.06, z: .1 }, 44).dome(.3, '#141a33', { y: -.06, z: .08, rx: Math.PI / 2 }, 26, .8); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.cone(.06, .1, S, { x: Math.cos(a) * .45, y: -.06 + Math.sin(a) * .45, z: .1, rz: a - Math.PI / 2 }, 3); } }));
    const j = this.j = new THREE.Group(); j.position.set(0, -.06, .12); this.g.add(j); j.add(mesh(g => { g.cyl(.07, .08, .5, S, { z: .25, rx: Math.PI / 2 }, 18).cap(.13, .2, '#e8413c', { z: .56, rx: Math.PI / 2 }, 20).cyl(.07, .07, .05, '#ffcf4a', { z: .8, rx: Math.PI / 2 }, 20); g.at(.02, -.02, .5, 0, g => hand(g, s.skin, s.suit, 1, .3)); }));
  }
  tick(dt) { super.tick(dt); this.j.rotation.y = this.sx * .48; this.j.rotation.x = -this.sy * .48; }
}
class Push extends Part {
  constructor(s, x, { key, color, text, icon = '', small }) {
    super(s, x); this.k = key; this.on = false; this.color = color; const r = small ? .36 : .47; this.r = r; this.g.add(mesh(g => { this.plate(g, r * 3.1, 1.62, '#3b487f', -.06); g.cyl(r + .12, r + .17, .1, D, { y: -.02, z: .04, rx: Math.PI / 2 }, 44).ring(r + .06, .03, W, { y: -.02, z: .1 }, 44); }));
    this.b = mesh(g => g.cyl(r, r, .2, mix(color, '#000000', .25), { rx: Math.PI / 2 }, 44).dome(r, color, { z: .1, rx: Math.PI / 2 }, 40, .3)); this.b.position.set(0, -.02, .16); this.g.add(this.b); this.gl = halo(color, r * 5, { opacity: 0 }); this.gl.position.set(0, -.02, .4); this.g.add(this.gl); this.bar = progress(r + .09, r + .15, '#ffffff'); this.bar.position.set(0, -.02, .135); this.bar.visible = false; this.g.add(this.bar); this.l = this.label(icon ? `${icon} ${text}` : text, 0, -.02, 'big');
  }
  down() { this.on = true; this.send('b', this.k, 1); } up() { this.on = false; this.send('b', this.k, 0); }
  tick(dt) { this.b.position.z = damp(this.b.position.z, this.on ? .05 : .16, 26, dt); this.gl.material.opacity = damp(this.gl.material.opacity, this.on ? .75 : this.hot ? .35 + Math.sin(this.app.time * 6) * .25 : 0, 12, dt); }
}
class Fire extends Push { constructor(s, x) { super(s, x, { key: 'fire', color: '#ff4b4b', text: 'FIRE' }); this.bar.visible = true; } hud(h) { this.bar.set((h.t || 0) / 100); this.bar.material.color.set(h.j ? '#ffffff' : h.t > 70 ? '#ffce3a' : '#7df0ff'); const t = h.j ? 'TOO HOT!' : 'FIRE'; if (this.l.textContent !== t) this.l.textContent = t; } }
class Shield extends Push { constructor(s, x, small) { super(s, x, { key: 'shield', color: '#28b4ff', text: 'SHIELD', small }); this.bar.visible = true; } hud(h) { this.bar.set((h.c || 0) / 100); this.bar.material.color.set(h.c >= 30 ? '#ffe14a' : '#ff7a6a'); this.l.classList.toggle('dim', h.c < 30); this.hot = !!h.w && h.c >= 30; } }
class Pump extends Push { constructor(s, x) { super(s, x, { key: 'pump', color: '#6fdc4a', text: 'PUMP!' }); this.bar.visible = true; } hud(h) { this.bar.set((h.c || 0) / 100); this.bar.material.color.set(h.c < 25 ? '#ff7a6a' : '#ffe14a'); this.hot = h.c < 40; } }
class Scan extends Push { constructor(s, x) { super(s, x, { key: 'scan', color: '#28b4ff', text: 'SCAN' }); } hud(h) { this.hot = !!h.w; this.l.classList.toggle('dim', !h.w); } }
class Horn extends Push { constructor(s, x) { super(s, x, { key: 'horn', color: '#ffb52e', text: 'HONK', small: true }); } }
class Red extends Push { constructor(s, x) { super(s, x, { key: 'red', color: '#ff2f2f', text: 'DO NOT\nPRESS' }); this.l.style.whiteSpace = 'pre'; this.hot = true; this.g.add(mesh(g => { for (let i = 0; i < 14; i++) g.box(.13, .1, .03, i % 2 ? '#20263f' : '#ffcf2e', { x: -.62 + i * .096, y: .68, z: .03, rz: .5 }).box(.13, .1, .03, i % 2 ? '#20263f' : '#ffcf2e', { x: -.62 + i * .096, y: -.76, z: .03, rz: .5 }); })); } }
class Lever extends Part {
  constructor(s, x) {
    super(s, x); this.v = 1; this.at = 0; const C = ['#6fdc4a', '#ff7a5d', '#58d6ff'], T = ['ENGINE', 'GUNS', 'REPAIR']; this.g.add(mesh(g => { this.plate(g, 2, 1.62, '#3b487f', -.06); g.rbox(.2, 1.3, .1, .05, '#10162e', { x: -.45, y: -.06, z: .02 }); for (let i = 0; i < 3; i++) g.rbox(1.05, .36, .05, .05, mix(C[i], '#1d2646', .55), { x: .32, y: .42 - i * .48, z: .03 }).ball(.05, C[i], { x: -.72, y: .42 - i * .48, z: .05 }, 12); }));
    this.k = mesh(g => { g.rbox(.44, .2, .14, .07, W, { z: .16 }).cap(.09, .22, '#ff8a3d', { z: .3, rz: Math.PI / 2 }, 16).cyl(.05, .05, .2, S, { z: .1, rx: Math.PI / 2 }, 12); g.at(-.02, -.01, .3, 0, g => hand(g, s.skin, s.suit, -1, .35)); }); this.k.position.set(-.45, .42 - this.v * .48, 0); this.g.add(this.k); this.ls = T.map((t, i) => this.label(t, .32, .42 - i * .48)); this.pick(1);
  }
  pick(i) { if (i !== this.v || !this.told) { this.told = true; this.v = i; this.send('lever', i); } this.ls.forEach((l, n) => l.classList.toggle('dim', n !== this.v)); }
  down(x, y) { this.move(x, y); } move(x, y) { this.pick(clamp(Math.round((.42 - y) / .48), 0, 2)); }
  tick(dt) { this.k.position.y = damp(this.k.position.y, .42 - this.v * .48, 18, dt); }
}
class Leg extends Part {
  constructor(s, x) { super(s, x); this.v = 0; this.p = 0; this.g.add(mesh(g => { this.plate(g, 2.2, 1.62, '#3b487f', -.06); g.rbox(.26, 1.36, .1, .05, '#10162e', { y: -.06, z: .02 }); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) g.cone(.09, .1, '#ffcf4a', { x: q * .75, y: .42 - i * .24, z: .04, rz: Math.PI }, 3); })); this.k = mesh(g => { g.rbox(.95, .2, .18, .08, '#ff4b4b', { z: .24 }).cyl(.06, .06, .3, S, { z: .12, rx: Math.PI / 2 }, 12); for (const q of [-1, 1]) g.at(q * .28, .02, .3, 0, g => hand(g, s.skin, s.suit, q, .3)); }); this.g.add(this.k); this.l = this.label('PULL DOWN!', 0, .84, 'big'); }
  down(x, y) { this.oy = y; this.p0 = this.p; } move(x, y) { if (this.v) return; this.p = clamp(this.p0 + (this.oy - y) / .8, 0, 1); if (this.p > .85) { this.v = 1; this.p = 1; this.send('b', 'leg', 1); this.l.textContent = 'CLUNK!'; } } up() { if (!this.v) this.p = 0; }
  tick(dt) { this.k.position.y = damp(this.k.position.y, .46 - this.p * 1.02, 22, dt); }
}
class Radar extends Part {
  constructor(s, x) {
    super(s, x); this.c = document.createElement('canvas'); this.c.width = this.c.height = 256; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.g.add(mesh(g => { this.plate(g, 1.9, 1.62, '#3b487f', -.06); g.ring(.72, .06, W, { y: -.04, z: .06 }, 60).cyl(.72, .72, .06, '#08222a', { y: -.04, z: .02, rx: Math.PI / 2 }, 60); })); const d = new THREE.Mesh(new THREE.CircleGeometry(.7, 48), new THREE.MeshBasicMaterial({ map: this.t })); d.position.set(0, -.04, .07); this.g.add(d); this.b = []; this.a = 0;
  }
  hud(h) { if (h.b) this.b = h.b; }
  down(x, y) { let best = .3, id = null; for (const [i, bx, by] of this.b) { const d = hyp(bx * .66 - (x - this.x), by * .66 - .04 - y); if (d < best) { best = d; id = i; } } if (id !== null) { this.send('mark', id); const q = this.b.find(b => b[0] === id); if (q) q[3] = 1; } this.tap = [(x - this.x) / .7, (y + .04) / .7, 0]; }
  tick(dt) {
    this.a += dt * 2.4; const g = this.c.getContext('2d'), R = 128; g.fillStyle = '#052028'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1f7a72'; g.lineWidth = 2; for (const r of [42, 84, 124]) { g.beginPath(); g.arc(R, R, r, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(R, 0); g.lineTo(R, 256); g.moveTo(0, R); g.lineTo(256, R); g.stroke();
    const w = g.createConicGradient ? g.createConicGradient(this.a - 1.1, R, R) : null; if (w) { w.addColorStop(0, '#5dffd000'); w.addColorStop(.17, '#5dffd070'); w.addColorStop(.176, '#5dffd000'); w.addColorStop(1, '#5dffd000'); g.fillStyle = w; g.beginPath(); g.arc(R, R, 124, 0, TAU); g.fill(); }
    for (const [, x, y, on, kind, near] of this.b) { const px = R + x * 120, py = R - y * 120, s = 9 + near * 9; g.fillStyle = kind === 2 ? '#b78bff' : kind === 3 ? '#ffd84a' : on ? '#ffe14a' : '#ff6b5d'; g.beginPath(); g.arc(px, py, s, 0, TAU); g.fill(); if (on) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, s + 7 + Math.sin(this.app.time * 9) * 2, 0, TAU); g.stroke(); } }
    if (this.tap) { this.tap[2] += dt * 3; if (this.tap[2] < 1) { g.strokeStyle = `rgba(255,255,255,${1 - this.tap[2]})`; g.lineWidth = 4; g.beginPath(); g.arc(R + this.tap[0] * R, R - this.tap[1] * R, 8 + this.tap[2] * 30, 0, TAU); g.stroke(); } } this.t.needsUpdate = true;
  }
}
class Pads extends Part {
  constructor(s, x) { super(s, x); this.g.add(mesh(g => this.plate(g, 1.62, 1.62, '#3b487f', -.06))); this.p = PADS.map((c, i) => { const m = mesh(g => g.rbox(.64, .64, .16, .08, c)); m.position.set((i % 2 ? 1 : -1) * .36, (i < 2 ? .3 : -.42), .06); const h = halo(c, 1.6, { opacity: 0 }); h.position.set(m.position.x, m.position.y, .35); this.g.add(m, h); m.h = h; m.v = 0; return m; }); this.l = this.label('', 0, .86); }
  hud(h) { this.show = h.p ?? -1; const t = h.q || ''; if (this.l.textContent !== t) this.l.textContent = t; }
  down(x, y) { const i = (x > this.x ? 1 : 0) + (y > -.06 ? 0 : 2); this.p[i].v = 1; this.send('pad', i); }
  tick(dt) { this.p.forEach((m, i) => { m.v = this.show === i ? 1 : damp(m.v, 0, 7, dt); m.position.z = .06 - m.v * .05; m.h.material.opacity = m.v * .95; m.scale.setScalar(1 + m.v * .06); }); }
}
const MAKE = { yoke: (s, x, n) => new Yoke(s, x, n < 3), joy: (s, x, n) => new Joy(s, x, n < 3), fire: (s, x) => new Fire(s, x), shield: (s, x, n) => new Shield(s, x, n > 2), horn: (s, x) => new Horn(s, x), pump: (s, x) => new Pump(s, x), scan: (s, x) => new Scan(s, x), lever: (s, x) => new Lever(s, x), radar: (s, x) => new Radar(s, x), pads: (s, x) => new Pads(s, x), leg: (s, x) => new Leg(s, x), red: (s, x) => new Red(s, x) };

export class Seats {
  constructor(app) { this.app = app; this.touch = new Map(); }
  enter(d) {
    const a = this.app; this.scene ||= (() => { const s = new THREE.Scene(); s.background = new THREE.Color('#1a2145'); s.environment = indoors(a.r); s.environmentIntensity = .7; s.add(new THREE.HemisphereLight('#ffffff', '#5a62a0', .9)); const l = new THREE.DirectionalLight('#fff0d8', 2.6); l.position.set(-1.6, 3, 4); s.add(l); return s; })(); this.cam ||= new THREE.PerspectiveCamera(13, 2, .1, 60);
    this.box = el('seat'); this.nm = el('name'); this.tip = el('say'); this.hp = el('hpbar'); this.hp.append(document.createElement('i')); this.box.append(this.nm, this.tip, this.hp); a.ui.append(this.box); this.key = ''; const z = this.zone = el(''); z.style.cssText = 'position:absolute;inset:0;touch-action:none'; a.ui.append(z);
    const find = x => this.parts.reduce((b, p) => Math.abs(p.x - x) < Math.abs(b.x - x) ? p : b), to = e => { const [x, y] = a.at(e); return [(x / a.W * 2 - 1) * this.A * this.Z, (1 - y / a.H * 2) * this.Z]; };
    z.addEventListener('pointerdown', e => { if (!this.parts?.length) return; const [x, y] = to(e), p = find(x); if (p.id !== null) return; p.id = e.pointerId; this.touch.set(e.pointerId, p); try { z.setPointerCapture(e.pointerId); } catch {} p.down(x, y); }); z.addEventListener('pointermove', e => { const p = this.touch.get(e.pointerId); if (p) p.move(...to(e)); }); const up = e => { const p = this.touch.get(e.pointerId); if (!p) return; this.touch.delete(e.pointerId); p.id = null; p.up(); }; z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); this.update(d);
  }
  update(d) { this.d = d; this.nm.textContent = d.title || ''; this.tip.textContent = d.tip || ''; const k = JSON.stringify([d.ctl, d.k, this.app.slot]); if (k !== this.key) { this.key = k; this.build(); } }
  build() {
    const a = this.app, n = this.d.ctl.length; this.A = a.W / a.H; const Z = this.Z = Math.max(1, [2.4, 4, 4.8][n - 1] / 2 / this.A), A = this.A * Z; // a squarer screen: step back until everything fits
    for (const [id, p] of this.touch) { p.up(); this.touch.delete(id); } for (const p of this.parts || []) { this.scene.remove(p.g); for (const [l] of p.labels) l.remove(); } if (this.panel) { this.scene.remove(this.panel); this.panel.geometry.dispose(); } this.skin = a.look?.s ?? 1; this.suit = SLOT_COLORS[a.slot];
    this.panel = mesh(g => { g.box(A * 2 + 1, 3 * Z, .1, '#2a3360', { z: -.16 }); for (let i = -6; i <= 6; i++) g.box(.012, 3 * Z, .02, '#1b2246', { x: i * .52, z: -.1 }); for (const s of [-1, 1]) g.rbox(A * 2 + 1, .16, .2, .07, '#ff8a3d', { y: s * .99 * Z, z: -.05 }); for (let i = 0; i < 16; i++) { const x = -A + .2 + i * (A * 2 - .4) / 15; g.ball(.028, ['#ff5d5d', '#ffc62e', '#6fdc4a', '#58d6ff'][i % 4], { x, y: -.9 * Z, z: -.08 }, 8); } }); this.scene.add(this.panel);
    const X = n === 1 ? [0] : n === 2 ? [-A * .46, A * .5] : [-A * .63, 0, A * .63]; this.parts = this.d.ctl.map((c, i) => { const p = MAKE[c](this, X[i], n); this.scene.add(p.g); return p; }); this.fit(); if (this.h) this.hud(this.h);
  }
  fit() { if (!this.parts) return; const a = this.app; if (Math.abs(this.A - a.W / a.H) > .01) { this.build(); return; } const c = this.cam; c.aspect = this.A; c.position.set(0, -.9 * this.Z, 1.02 * this.Z / Math.tan(13 * Math.PI / 360)); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); const v = new THREE.Vector3(); for (const p of this.parts) for (const [l, x, y] of p.labels) { v.set(p.x + x, y, .3).project(c); l.style.left = (v.x * .5 + .5) * a.W + 'px'; l.style.top = (.5 - v.y * .5) * a.H + 'px'; } }
  hear(m) { if (m[0] === 'hud') this.hud(m[1]); }
  hud(h) { this.h = h; if (h.h !== undefined) { const i = this.hp.firstChild; i.style.width = clamp(h.h, 0, 100) + '%'; i.style.background = h.h < 30 ? 'var(--bad)' : h.h < 60 ? 'var(--gold)' : 'var(--good)'; } this.hp.hidden = h.h === undefined; if (h.k !== undefined && this.tip.textContent !== h.k) this.tip.textContent = h.k; for (const p of this.parts || []) p.hud?.(h); }
  tick(dt) { for (const p of this.parts) p.tick(dt); }
  draw() { this.app.view(this.scene, this.cam); }
  leave() { for (const [, p] of this.touch) p.up(); this.touch.clear(); this.h = null; }
}
