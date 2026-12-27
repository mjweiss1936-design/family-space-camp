// Everything outside the window that can be flown through, dodged, shot or bounced off,
// and how the four seats act on it. Used by the flight and by the practice at camp.
import * as THREE from 'three';
import { Geo, mix } from '../geo.js';
import { glow, halo, Particles, rgb } from '../mats.js';
import { rockGeo } from '../space.js';
import { star, SLOT_COLORS } from '../people.js';
import { clamp, damp, hyp, lerp, pick, r2, smooth, TAU } from '../util.js';

const V = new THREE.Vector3(), W = new THREE.Vector3(), cache = {}, once = (k, f) => cached(k, f), cached = (k, f) => cache[k] ||= f();
export const solid = () => once('solid', () => new THREE.MeshLambertMaterial({ vertexColors: true }));
const shine = () => once('shine', () => glow());
const geo = (k, f, n = 2) => once('g' + k, () => { const g = new Geo(false, n); f(g); return g.build(); });
const hoopGeo = () => geo('hoop', g => { g.ring(7, .55, '#ffd23f', {}, 56).ring(7, .24, '#fff6c8', { z: .45 }, 56).ring(6.1, .1, '#ffb13d', {}, 56); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.ball(.8, '#fff3b0', { x: Math.cos(a) * 7, y: Math.sin(a) * 7 }, 10); } });
const hulaGeo = () => geo('hula', g => { for (let i = 0; i < 16; i++) g.ring(7, .5, i % 2 ? '#ff5da8' : '#fff4fa', { rz: i / 16 * TAU }, 8, TAU / 16 + .01); g.box(.08, 40, .08, '#d8c7a0', { y: 27 }); });
const boxGeo = () => geo('box', g => { g.rbox(9, 9, 9, .4, '#c99a62').box(9.1, 1, 9.1, '#e6c893', {}).box(1, 9.1, 9.1, '#e6c893', {}); g.ball(.8, '#2b2140', { x: -1.9, y: 1.2, z: 4.6, sz: .3 }, 12).ball(.8, '#2b2140', { x: 1.9, y: 1.2, z: 4.6, sz: .3 }, 12).ring(1.7, .24, '#2b2140', { y: -2.6, z: 4.6, rz: .4 }, 16, 2.3).box(2.2, .34, .3, '#2b2140', { x: -1.9, y: 2.6, z: 4.6, rz: -.3 }).box(2.2, .34, .3, '#2b2140', { x: 1.9, y: 2.6, z: 4.6, rz: .3 }).box(.1, 40, .1, '#d8c7a0', { y: 24 }); });
const beachGeo = () => geo('beach', g => { g.add(new THREE.SphereGeometry(4.4, 30, 20), (x, y, z) => ['#ff5d5d', '#ffffff', '#3fb8ff', '#ffffff', '#ffd23f', '#ffffff'][Math.floor((Math.atan2(z, x) / TAU + .5) * 5.999)]); g.ball(.9, '#ffffff', { y: 4.1, sy: .5 }, 12); });
const boltGeo = () => geo('bolt', g => g.cap(.34, 6, '#ffffff', { rx: Math.PI / 2 }, 8).cap(.75, 7, '#4fe0ff', { rx: Math.PI / 2 }, 8));
const waveGeo = () => once('wave', () => new THREE.RingGeometry(.86, 1, 48));
// a big sleepy somebody
const whaleGeo = () => geo('whale', g => {
  const c = (x, y, z) => mix(y < -.2 * 8 ? '#dff6ff' : '#7a6bff', '#3fc8e0', clamp(.5 - z / 24, 0, 1)); g.ball(8, c, { sy: .82, sz: 1.5 }, 34).ball(6.7, '#d8f2ff', { y: -1.5, z: 1.4, sy: .82, sz: 1.42 }, 28);
  for (const s of [-1, 1]) { g.ball(2.6, '#6a5cf0', { x: s * 8.4, y: -2.4, z: 2, sx: 1.5, sy: .28, rz: s * -.5, ry: s * .5 }, 16).ball(.5, '#ffb0d8', { x: s * 4.6, y: -.8, z: 10.6, sz: .4 }, 10); for (let i = 0; i < 6; i++) g.ball(.34, '#fff2a8', { x: s * (3.4 + (i % 3) * 1.4), y: 5 - (i % 3) * 1.1, z: 3 - i * 2 }, 8); }
});
const whaleTail = () => geo('tail', g => { g.cone(3.6, 9, '#3fc8e0', { rx: -Math.PI / 2, z: -4 }, 18); for (const s of [-1, 1]) g.ball(2.9, '#6a5cf0', { x: s * 2.9, z: -9.4, sy: .22, sz: .75, ry: s * .5 }, 16); });
const rocks = [{ r: 3.4, hp: 1, hurt: 6 }, { r: 5.8, hp: 2, hurt: 9 }, { r: 9.4, hp: 4, hurt: 13 }];
const SHIELD = `varying vec3 d;uniform float k,t;uniform vec3 hit;uniform float hot;
float hex(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.73))),p.x);}
void main(){vec3 n=normalize(d);vec2 u=vec2(atan(n.x,-n.z),n.y)*9.;vec2 r=vec2(1.,1.73),h=r*.5,a=mod(u,r)-h,b=mod(u-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;float e=smoothstep(.40,.5,hex(g));float w=exp(-pow((acos(clamp(dot(n,normalize(hit)),-1.,1.))-(1.-hot)*1.6)*7.,2.))*hot;
vec3 c=mix(vec3(.25,.75,1.),vec3(.8,.97,1.),e);float q=(.10+e*.42+.08*sin(u.y*2.-t*7.))*k+w*(.5+e);gl_FragColor=vec4(c+w*.6,q);}`;

let next = 1;
export class Field {
  constructor(scene, { toy = false } = {}) {
    this.s = scene; this.g = scene.g; this.st = scene.st; this.au = scene.au; this.ui = scene.ui; this.toy = toy; this.root = new THREE.Group(); this.st.space.add(this.root); this.fx = new Particles(1800); this.smoke = new Particles(500, false); this.root.add(this.smoke.mesh, this.fx.mesh);
    this.list = []; this.shots = []; this.bits = []; this.waves = []; this.words = [];
    Object.assign(this, { t: 0, x: 0, y: 0, vx: 0, vy: 0, base: 72, pace: 1, dist: 0, charge: 100, heat: 0, jam: 0, up: 0, lever: 1, wait: 0, streak: 0, cx: 0, cy: .06, lock: null, warn: null, side: 1, soft: 1, guide: null, honk: 0, saved: 0, crash: 0, tips: {} });
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(16, 40, 26), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 }, hit: { value: new THREE.Vector3(0, 0, -1) }, hot: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SHIELD })); this.bubble.renderOrder = 9; this.bubble.visible = false; this.root.add(this.bubble);
  }
  free() { this.root.removeFromParent(); this.fx.geo.dispose(); this.smoke.geo.dispose(); this.au.loop('hum', 0); this.st.at = { x: 0, y: 0 }; }
  get speed() { return this.base * this.pace * (this.lever === 0 ? 1.3 : 1); }
  /* ---- things out there ---- */
  add(k, o) { const q = { id: next = next % 900 + 1, k, x: 0, y: 0, z: -620, vx: 0, vy: 0, vz: 0, r: 5, hp: 1, hurt: 0, t: 0, spin: null, ...o }; q.m.position.set(q.x, q.y, q.z); this.root.add(q.m); this.list.push(q); return q; }
  rock(size, x, y, o = {}) { const R = rocks[size], r = R.r * (.88 + Math.random() * .24), m = new THREE.Mesh(this.toy ? boxGeo() : rockGeo(Math.random() * 4 | 0, 0), solid()); m.scale.setScalar(this.toy ? r / 5.4 : r); if (!this.toy) m.rotation.set(Math.random() * 6, Math.random() * 6, 0); return this.add('rock', { x, y, r, hp: R.hp, hurt: R.hurt, size, m, spin: this.toy ? null : [(Math.random() - .5) * 1.3, (Math.random() - .5) * 1.3], swing: this.toy, ...o }); }
  giant(x, y, o = {}) { const r = 15 + Math.random() * 4, m = new THREE.Mesh(rockGeo(Math.random() * 4 | 0, 1), solid()); m.scale.setScalar(r); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); const h = halo('#5a8cff', 3.4, { opacity: .28 }); m.add(h); return this.add('giant', { x, y, r, hp: 1e9, hurt: 15, m, spin: [.16, .22], ...o }); }
  ball(x, y, o = {}) { const m = new THREE.Mesh(beachGeo(), solid()); return this.add('ball', { x, y, r: 4.4, hp: 1e9, hurt: 0, m, spin: [1.6, .8], ...o }); }
  ring(x, y, o = {}) {
    const m = new THREE.Group(), b = new THREE.Mesh(this.toy ? hulaGeo() : hoopGeo(), this.toy ? solid() : shine()); m.add(b); if (!this.toy) { const h = halo('#ffd23f', 24, { opacity: .22 }); m.add(h); }
    if (o.trail) for (const [dx, dy, dz] of o.trail) { const h = halo('#ffe28a', 1.6, { opacity: .75 }); h.position.set(dx, dy, dz); m.add(h); } return this.add('ring', { x, y, r: 7, hp: 1e9, m, b, ...o });
  }
  whale(x, y, o = {}) { const m = new THREE.Group(); m.add(new THREE.Mesh(whaleGeo(), solid())); const tail = new THREE.Mesh(whaleTail(), solid()); tail.position.z = -9; m.add(tail); const eye = s => { const e = new THREE.Group(); const lid = new THREE.Mesh(geo('lid', g => g.ring(1.1, .24, '#2b2140', { rz: Math.PI + .3 }, 14, 2.5)), solid()), open = new THREE.Mesh(geo('eye', g => g.ball(1.5, '#ffffff', { sz: .4 }, 18).ball(.85, '#2b2140', { z: .5, sz: .4 }, 14).ball(.3, '#ffffff', { x: -.3, y: .4, z: .85, sz: .4 }, 8)), solid()); e.add(lid, open); open.visible = false; e.position.set(s * 4.4, 1.7, 9.7); e.rotation.y = s * .42; m.add(e); e.lid = lid; e.open = open; return e; }; return this.add('whale', { x, y, r: 10, hp: 1e9, m, tail, eyes: [eye(-1), eye(1)], asleep: true, ...o }); }
  drop(o) { o.dead = true; o.m.removeFromParent(); if (this.lock === o) this.lock = null; }
  clear() { for (const o of this.list) o.m.removeFromParent(); this.list = []; this.lock = null; }
  of(k) { return this.list.filter(o => o.k === k); }
  /* ---- bangs ---- */
  boom(x, y, z, r, tint = 0) {
    const P = [['#ffb04a', '#ffe9a8', '#ff6a3a'], ['#7fb0ff', '#dff0ff', '#5a6cff'], ['#ffd23f', '#fff6c8', '#ff9a3d']][tint].map(rgb), R = () => Math.random() * 2 - 1, v = this.speed;
    this.fx.burst(Math.min(70, 14 + r * 5), i => ({ x: x + R() * r * .4, y: y + R() * r * .4, z: z + R() * r * .4, vx: R() * r * 5, vy: R() * r * 5, vz: v * .6 + R() * r * 5, drag: 1.5, life: .55 + Math.random() * .8, s: r * (.24 + Math.random() * .2), s2: .1, ...P[i % 3] })); this.fx.emit({ x, y, z, vz: v * .7, life: .32, s: r * 5, s2: r * 2, a: .95, r: 1, gr: .95, b: .8 });
    this.smoke.burst(Math.min(16, 4 + r), () => ({ x: x + R() * r * .5, y: y + R() * r * .5, z: z + R() * r * .5, vx: R() * r * 1.6, vy: R() * r * 1.6, vz: v * .8, life: 1.3, s: r * .7, s2: r * 1.7, a: .34, ...rgb(this.toy ? '#e6c893' : '#5a4c66') }));
    const w = new THREE.Mesh(waveGeo(), new THREE.MeshBasicMaterial({ color: tint === 1 ? '#9fc4ff' : '#ffd9a0', transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); w.position.set(x, y, z); this.root.add(w); this.waves.push({ m: w, t: 0, r });
    for (let i = 0; i < Math.min(9, 3 + r * .6); i++) { const m = new THREE.Mesh(this.toy ? boxGeo() : rockGeo(i % 4, tint === 1 ? 1 : 0), solid()), s = r * (.1 + Math.random() * .16) * (this.toy ? .2 : 1); m.scale.setScalar(s); m.position.set(x, y, z); this.root.add(m); this.bits.push({ m, s, t: 0, vx: R() * r * 4, vy: R() * r * 4, vz: v * .75 + R() * r * 3, a: R() * 7, b: R() * 7 }); }
  }
  sparks(x, y, z, c = '#9ff0ff', n = 9) { const k = rgb(c), R = () => Math.random() * 2 - 1; this.fx.burst(n, () => ({ x, y, z, vx: R() * 26, vy: R() * 26, vz: this.speed * .8 + R() * 20, drag: 2, life: .4, s: 1.5, s2: .1, ...k })); }
  word(text, x, y, z, c = '#ffe14a', size = 1) { this.words.push({ text, x, y, z, c, size, t: 0 }); }
  /* ---- what the seats do ---- */
  controls(p) {
    const n = this.g.on.length, J = this.g.jobOf(p); if (n === 1) return ['yoke', 'shield', 'joy']; if (n === 2) return J.includes('pilot') ? ['yoke', 'shield'] : ['joy', 'fire'];
    return J.includes('pilot') ? ['yoke', 'horn'] : J.includes('gun') ? ['joy', 'fire'] : J.includes('eng') ? ['lever', 'shield'] : ['radar', 'pads'];
  }
  title(p) { const n = this.g.on.length; return n === 1 ? '🕹️ Pilot + 🎯 Gunner' : this.g.jobOf(p).map(r => ({ pilot: '🕹️ Pilot', gun: '🎯 Gunner', eng: '🛡️ Engineer', nav: '📡 Navigator' })[r]).join(' + '); }
  input(p, [k, a, b]) {
    if (k === 'b' && b) { if (a === 'shield') this.raise(); else if (a === 'horn') this.horn(); }
    else if (k === 'lever' && a !== this.lever && a >= 0 && a < 3) { this.lever = a | 0; this.au.fx('clunk'); }
    else if (k === 'mark') { const o = this.list.find(o => o.id === a && !o.dead); if (o && !o.mark) { const M = this.list.filter(q => q.mark && !q.dead).sort((p, q) => p.mark - q.mark); if (M.length > 3) M[0].mark = 0; o.mark = this.t + .001; this.au.fx('mark'); this.marked = o; } }
    else if (k === 'pad') { this.tapped = { i: a | 0, t: .3 }; this.onPad?.(a | 0); }
  }
  raise() { if (this.up > .2) return; if (this.charge < 30) { this.au.fx('no'); return; } this.charge -= 30; this.up = 1.35; this.au.fx('shieldUp'); this.onShield?.(); }
  horn() { if (this.honk > 0) return; this.honk = .7; this.au.fx('honk'); for (const o of this.of('whale')) if (o.asleep && o.z > -330 && o.z < 0) this.wake(o); this.onHonk?.(); }
  wake(o) { o.asleep = false; o.t0 = 0; for (const e of o.eyes) { e.open.visible = true; e.lid.visible = false; } const s = o.x > this.x ? 1 : -1; o.vx = s * 26; o.vy = 16; this.au.fx('wail'); this.word('OH! Sorry!', o.x, o.y + 12, o.z, '#c8b8ff', 1.1); const c = rgb('#ff9ad0'); this.fx.burst(20, () => ({ x: o.x + (Math.random() - .5) * 14, y: o.y + 6, z: o.z, vy: 8 + Math.random() * 10, vx: (Math.random() - .5) * 16, vz: this.speed * .7, life: 1.4, s: 2.4, s2: .6, ...c })); this.g.mend(4); this.onWake?.(); }
  /* ---- screen positions ---- */
  scr(o) { V.set(o.x, o.y, o.z).project(this.st.eye); return V.z < 1 ? [V.x, V.y] : null; }
  targets() { return this.list.filter(o => (o.k === 'rock' || o.k === 'crack') && !o.dead && !o.shut && (!o.need || o.mark) && o.z < -8 && o.z > -430); }
  /* ---- time ---- */
  tick(dt) {
    this.t += dt; const { g, st, au } = this, S = g.seats(), P = S.pilot, G = S.gun, solo = g.on.length === 1, px = P?.x || 0, py = P?.y || 0, top = 31 * (this.lever === 0 ? 1.2 : 1), v = this.speed * dt;
    // steering; a pilot who lets go drifts gently back toward the rings
    let wx = px * top, wy = py * top * .8; if (this.guide && Math.abs(px) + Math.abs(py) < .08) { wx = clamp((this.guide.x - this.x) * .9, -1, 1) * (solo ? 9 : 5); wy = clamp((this.guide.y - this.y) * .9, -1, 1) * (solo ? 7 : 4); }
    this.vx = damp(this.vx, wx, 5.5, dt); this.vy = damp(this.vy, wy, 5.5, dt); this.x = clamp(this.x + this.vx * dt, -27, 27); this.y = clamp(this.y + this.vy * dt, -13, 13); st.at = { x: this.x, y: this.y }; st.tilt.z = damp(st.tilt.z, -this.vx * .0085, 6, dt); st.tilt.y = damp(st.tilt.y, -this.vx * .0022, 6, dt); st.tilt.x = damp(st.tilt.x, this.vy * .0026, 6, dt); this.dist += v; st.speed = damp(st.speed, this.speed * 1.15, 3, dt); au.loop('hum', .05, .8 + this.speed / 260 + Math.abs(this.vx) * .004);
    // power
    this.up = Math.max(0, this.up - dt); this.honk = Math.max(0, this.honk - dt); this.charge = Math.min(100, this.charge + dt * (this.lever === 2 ? 11 : 4.5)); this.heat = Math.max(0, this.heat - dt * (this.jam > 0 ? 46 : 17)); this.jam = Math.max(0, this.jam - dt); if (this.tapped && (this.tapped.t -= dt) < 0) this.tapped = null;
    // aiming: the crosshair sticks to things a little, and follows them when the thumb rests
    const ax = G?.ax || 0, ay = G?.ay || 0, m = hyp(ax, ay), A = st.eye.aspect; let best = null, bs = 1e9; for (const o of this.targets()) { const q = this.scr(o); if (!q) continue; o.sx = q[0]; o.sy = q[1]; if (Math.abs(q[0]) > .86 || q[1] < -.5 || q[1] > .66) continue; const d = hyp((q[0] - this.cx) * A, q[1] - this.cy), size = o.r / Math.max(20, -o.z) * 1.9, reach = .15 + size + (o === this.lock ? .07 : 0); const w = d - (o.mark ? .12 : 0) - (o === this.lock ? .06 : 0) - (o.danger ? .05 : 0) - o.z * .0002; if (d < reach && w < bs) { bs = w; best = o; } }
    if (best !== this.lock) { this.lock = best; if (best) au.fx('lock'); } const near = this.lock ? clamp(1 - hyp((this.lock.sx - this.cx) * A, this.lock.sy - this.cy) / .2, 0, 1) : 0, rate = 1.25 * (1 - near * .45);
    this.cx += ax * dt * rate * .92; this.cy += ay * dt * rate; if (this.lock) { const k = 1 - Math.exp(-(m < .12 ? 10 : 2.2) * dt); this.cx += (this.lock.sx - this.cx) * k; this.cy += (this.lock.sy - this.cy) * k; } this.cx = clamp(this.cx, -.7, .7); this.cy = clamp(this.cy, -.4, .5);
    // shooting
    this.wait -= dt; const want = !this.safe && (solo ? !!this.lock : !!G?.b.fire); this.firing = want && !this.jam; if (want && this.wait <= 0) { if (this.jam > 0) { if (!solo && this.wait < -.3) { this.wait = .3; au.fx('no'); } } else { const hot = this.lever === 1 && g.on.length > 2; this.wait = hot ? .125 : solo ? .26 : .19; this.heat += solo ? 4.2 : hot ? 4.6 : 6.6; this.shoot(); if (this.heat >= 100) { this.heat = 100; this.jam = 2.1; au.fx('jam'); if (!solo) this.onJam?.(); } } }
    for (const b of this.shots) { const o = b.o && !b.o.dead ? b.o : null; if (o) b.to.set(o.x, o.y, o.z); V.subVectors(b.to, b.m.position); const d = V.length(), step = 620 * dt; if (d <= step + (o ? o.r * .7 : 0)) { b.dead = true; b.m.removeFromParent(); if (o) this.struck(o, b.m.position, b.o.mark ? 2 : 1); continue; } V.multiplyScalar(step / d); b.m.position.add(V); W.copy(b.m.position).add(V); b.m.lookAt(W); b.t += dt; if (b.t > 1.4) { b.dead = true; b.m.removeFromParent(); } } this.shots = this.shots.filter(b => !b.dead);
    // everything flies toward us
    this.warn = null; let soon = 9; for (const o of this.list) {
      if (o.dead) continue; o.t += dt; if (!o.hold) o.z += v; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const M = o.m; M.position.set(o.x, o.y, o.z); if (o.spin) { M.rotation.x += o.spin[0] * dt; M.rotation.y += o.spin[1] * dt; } if (o.swing) M.rotation.z = Math.sin(o.t * 1.4 + o.id) * .14; if (o.punch) { o.punch = Math.max(0, o.punch - dt * 5); M.scale.setScalar(o.sc * (1 + o.punch * .14)); }
      if (o.k === 'ring') { o.b.rotation.z += dt * .7; if (o.z > -2 && !o.done) { o.done = true; const d = hyp(o.x - this.x, o.y - this.y); if (d < 9) this.gotRing(o); else { this.streak = 0; this.onMiss?.(o); } } if (o.got) { o.got += dt; o.m.scale.setScalar(1 + o.got * 3); } if (o.z > 12) this.drop(o); continue; }
      if (o.k === 'whale') { o.tail.rotation.y = Math.sin(o.t * (o.asleep ? 1.3 : 7)) * .3; M.rotation.z = Math.sin(o.t * .8) * .06; if (o.asleep && Math.random() < dt * 1.6) this.word('z', o.x + 4, o.y + 8, o.z, '#d8d0ff', .8 + Math.random() * .5); if (!o.asleep) M.rotation.y = damp(M.rotation.y, o.vx > 0 ? 1.2 : -1.2, 3, dt); }
      if (o.k === 'crack' || o.k === 'boss') continue; const rel = this.speed + o.vz, tti = rel > 5 ? -o.z / rel : 99, dx = o.x + o.vx * tti - this.x, dy = o.y + o.vy * tti - this.y, on = !o.bounced && Math.abs(dx) < o.r + 3.6 && Math.abs(dy) < o.r + 2.6; o.danger = on && tti > 0 && tti < 2.6; if (o.danger && tti < soon) { soon = tti; this.warn = o; } o.tti = tti;
      if (o.z > -o.r * .5 && !o.passed) { if (on && !o.asleepSafe) this.impact(o); else { o.passed = true; if (hyp(dx, dy) < o.r + 12 && !this.toy) au.fx('whoosh'); } } if (o.z > o.r + 20 || o.z < -1200) this.drop(o);
    }
    this.near = soon; this.list = this.list.filter(o => !o.dead);
    // debris, shock waves, floating words
    for (const b of this.bits) { b.t += dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.rotation.x += b.a * dt; b.m.rotation.y += b.b * dt; b.m.scale.setScalar(Math.max(.001, b.s * (1 - b.t / 1.7))); if (b.t > 1.7) b.m.removeFromParent(); } this.bits = this.bits.filter(b => b.t <= 1.7);
    for (const w of this.waves) { w.t += dt; const u = w.t / .6; w.m.position.z += this.speed * .7 * dt; w.m.scale.setScalar(w.r * (1 + 4.5 * Math.sqrt(u))); w.m.material.opacity = .9 * (1 - u); if (u >= 1) { w.m.removeFromParent(); w.m.material.dispose(); } } this.waves = this.waves.filter(w => w.t < .6);
    for (const w of this.words) { w.t += dt; w.y += dt * 5; w.z += this.speed * .55 * dt; } this.words = this.words.filter(w => w.t < 1.3);
    const B = this.bubble, u = B.material.uniforms; B.visible = this.up > 0 || u.hot.value > .01; B.position.set(this.x, this.y, 0); u.k.value = damp(u.k.value, this.up > 0 ? 1 : 0, 14, dt); u.t.value = this.t; u.hot.value = Math.max(0, u.hot.value - dt * 1.5); this.fx.tick(dt, st.h * st.d); this.smoke.tick(dt, st.h * st.d);
    // hands and screens on the bridge
    const E = S.eng, N = S.nav; st.work = { pilot: { x: px, y: py }, gun: { x: ax, y: ay, fire: this.firing }, eng: { lever: this.lever - 1, shield: this.up > .9 }, nav: { pad: this.tapped?.i ?? this.show ?? -1 } }; Object.assign(st.screens.info, { hull: g.save.hull, shield: this.charge, heat: this.heat, speed: this.speed }); void E; void N;
  }
  shoot() { const m = new THREE.Mesh(boltGeo(), once('boltM', () => glow({ transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }))); this.side *= -1; m.position.set(this.x + this.side * 8, this.y - 6.5, -7); this.root.add(m); const to = new THREE.Vector3(); if (!this.lock) { V.set(this.cx, this.cy, .5).unproject(this.st.eye).sub(this.st.eye.position).normalize().multiplyScalar(500); to.copy(this.st.eye.position).add(V); } this.shots.push({ m, o: this.lock, to, t: 0 }); this.au.fx('shot', this.side); }
  struck(o, at, n) {
    o.sc ||= o.m.scale.x; if (o.k === 'crack') { this.sparks(at.x, at.y, at.z, '#ffb0f0', 12); o.hit(n); return; } this.sparks(at.x, at.y, at.z, this.toy ? '#ffe9a8' : '#9ff0ff', 8); o.hp -= n; o.punch = 1; if (o.hp > 0) { this.au.fx('hit'); return; }
    this.boom(o.x, o.y, o.z, o.r); this.au.fx('boom', o.size ?? 1); if (o.danger && o.tti < 1.6) { this.word('SAVED!', o.x, o.y + o.r + 2, o.z, '#8dff9a'); this.saved++; } this.drop(o); this.onKill?.(o); if (o.size === 2 && !this.toy) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.random(); this.rock(0, o.x + Math.cos(a) * 5, o.y + Math.sin(a) * 4, { z: o.z, vx: Math.cos(a) * 9, vy: Math.sin(a) * 7 }); }
  }
  gotRing(o) { o.got = .01; this.streak++; this.charge = Math.min(100, this.charge + 8); this.au.fx('ring', Math.min(9, this.streak)); this.g.mend(this.toy ? 0 : .8); const c = rgb(this.toy ? '#ff9ad0' : '#ffe14a'); this.fx.burst(24, i => { const a = i / 24 * TAU; return { x: o.x + Math.cos(a) * 7, y: o.y + Math.sin(a) * 7, z: o.z - 8, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, vz: -10, life: .7, s: 1.7, s2: .2, ...c }; }); this.word(this.streak > 2 ? `${this.streak} in a row!` : 'Nice!', o.x, o.y + 4, o.z - 46, '#ffe14a', 1); this.onRing?.(o); }
  impact(o) {
    const { au, g, st } = this; if (o.k === 'whale') { this.wake(o); o.passed = true; o.bounced = true; o.vz = -70; o.vy = 30; st.hit(.6); au.fx('boing2'); this.streak = 0; this.onBonk?.(o); return; }
    if (this.up > 0) { o.bounced = true; o.vz = -this.speed - 150; o.vx = (o.x - this.x) * 7 + (Math.random() - .5) * 30; o.vy = (o.y - this.y) * 7 + 14; if (o.spin) o.spin = [9, 7]; this.charge = Math.min(100, this.charge + 20); const u = this.bubble.material.uniforms; u.hit.value.set(o.x - this.x, o.y - this.y, -12); u.hot.value = 1; au.fx('boing'); st.hit(.3); this.word('BOING!', o.x * .6 + this.x * .4, o.y * .6 + this.y * .4, -60, '#8ff0ff', 1.5); this.onBlock?.(o); return; }
    this.streak = 0; if (o.k === 'ball') { o.bounced = true; o.vz = -this.speed - 60; o.vy = 26; au.fx('boing2'); st.hit(.35); this.onBonk?.(o); return; }
    this.boom(o.x, o.y, -14, o.r * .8, o.k === 'giant' ? 1 : 0); this.drop(o); const n = o.hurt * this.soft * (g.on.length === 1 ? .75 : 1) * (g.save.hull < 40 ? .6 : 1) * (this.t - (this.ouch ?? -9) < 1.4 ? .4 : 1); this.ouch = this.t; this.crash = 1; au.fx('crash'); this.ui.flash('#ff5a3a', .5); if (g.hurt(this.toy ? 0 : n, clamp(.5 + o.r * .06, .6, 1.3))) { g.go('boom'); return; } this.onCrash?.(o);
  }
  /* ---- what the phones see ---- */
  hud(p) {
    const h = { h: Math.round(this.g.save.hull), c: Math.round(this.charge), t: Math.round(this.heat), j: this.jam > 0 ? 1 : 0, w: this.warn && this.near < 1.5 && this.up <= 0 ? 1 : 0, k: this.tip(p) }; if (this.toy) delete h.h;
    if (this.g.on.length > 3 && this.g.jobOf(p).includes('nav')) { h.b = this.list.filter(o => ['rock', 'giant', 'whale', 'crack', 'ball'].includes(o.k) && !o.shut && o.z < 0 && o.z > -430 && Math.abs(o.x - this.x) < 60).sort((a, b) => b.z - a.z).slice(0, 11).map(o => [o.id, r2(clamp((o.x - this.x) / 46, -.95, .95)), r2(clamp(-o.z / 430 * 1.8 - .88, -.9, .92)), o.mark ? 1 : 0, o.k === 'giant' ? 2 : o.k === 'whale' || o.k === 'crack' ? 3 : 1, r2(clamp(o.r / 12, 0, 1))]); h.p = this.show ?? -1; h.q = this.quiz || ''; } return h;
  }
  tip(p) { const J = this.g.jobOf(p), w = this.warn && this.near < 1.5, sh = this.g.on.length < 3 ? 'pilot' : 'eng'; if (w && J.includes(sh) && this.charge >= 30 && this.up <= 0) return 'Hit SHIELD now!'; if (J.includes('gun') && this.jam > 0 && !J.includes('pilot')) return 'Too hot! Let it cool'; for (const j of J) if (this.tips[j]) return this.tips[j]; return ''; }
  /* ---- drawn over the picture ---- */
  draw(c, w, h) {
    const U = h / 720, at = o => { const q = this.scr(o); return q && [(q[0] * .5 + .5) * w, (.5 - q[1] * .5) * h]; }, size = o => clamp(o.r / Math.max(8, -o.z) * h * .96, 9 * U, h * .4), t = this.t; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const o of this.list) if (o.mark && !o.dead && !o.shut && o.z < -6) { const q = at(o); if (!q) continue; const s = size(o) * 1.25 + 8 * U; c.save(); c.translate(...q); c.rotate(Math.PI / 4 + Math.sin(t * 4) * .06); c.strokeStyle = '#ffe14a'; c.lineWidth = 4 * U; c.strokeRect(-s * .8, -s * .8, s * 1.6, s * 1.6); c.restore(); }
    // a red ring closes on whatever is about to hit us
    for (const o of this.list) if (o.danger && !o.dead && o.z < -4) { const q = at(o); if (!q) continue; const u = clamp(o.tti / 2.6, 0, 1), s = size(o) + 6 * U; c.strokeStyle = `rgba(255,${70 + u * 90 | 0},60,${1 - u * .55})`; c.lineWidth = (3 + (1 - u) * 5) * U; c.beginPath(); c.arc(...q, s + u * 120 * U, 0, TAU); c.stroke(); if (o.k === 'giant' || o.k === 'whale') { c.font = `900 ${26 * U}px system-ui`; c.textAlign = 'center'; c.fillStyle = '#fff'; const L = o.k === 'whale' ? '📣 HONK!' : o.x > this.x ? '⬅ DODGE' : 'DODGE ➡'; c.strokeStyle = '#1a1030'; c.lineWidth = 7 * U; c.strokeText(L, q[0], q[1] - s - 18 * U); c.fillText(L, q[0], q[1] - s - 18 * U); } }
    if (!this.safe && !this.noGun) {
      const G = this.g.seats().gun, x = (this.cx * .5 + .5) * w, y = (.5 - this.cy * .5) * h, C = G ? SLOT_COLORS[G.slot] : '#fff', L = this.lock, r = (L ? clamp(size(L) + 9 * U, 24 * U, 120 * U) : 30 * U), k = this.lockR = this.lockR ? this.lockR + (r - this.lockR) * .25 : r, spin = L ? t * 1.6 : 0;
      for (const [col, lw] of [['rgba(10,14,40,.6)', 9], [this.jam > 0 ? '#ff5d5d' : L ? '#ffffff' : C, 4.5]]) { c.strokeStyle = col; c.lineWidth = lw * U; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + spin + Math.PI / 4; c.beginPath(); c.arc(x, y, k, a - .42, a + .42); c.stroke(); } if (!L) { c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * k * .45, y + b * k * .45); c.lineTo(x + a * k * .8, y + b * k * .8); } c.stroke(); } }
      c.fillStyle = C; c.beginPath(); c.arc(x, y, 4.5 * U, 0, TAU); c.fill(); if (this.heat > 8) { c.strokeStyle = 'rgba(10,14,40,.5)'; c.lineWidth = 7 * U; c.beginPath(); c.arc(x, y, k + 11 * U, Math.PI * .75, Math.PI * 2.25); c.stroke(); c.strokeStyle = this.jam > 0 ? '#ff5d5d' : this.heat > 70 ? '#ffb13d' : '#7df0ff'; c.lineWidth = 4 * U; c.beginPath(); c.arc(x, y, k + 11 * U, Math.PI * .75, Math.PI * (.75 + 1.5 * this.heat / 100)); c.stroke(); } if (this.jam > 0) { c.font = `900 ${22 * U}px system-ui`; c.textAlign = 'center'; c.fillStyle = '#ff8a7a'; c.fillText('TOO HOT', x, y + k + 34 * U); }
    }
    for (const q of this.words) { const s = at(q); if (!s) continue; const a = 1 - smooth(.8, 1.3, q.t), z = (24 + 10 * q.size) * q.size * U * (q.t < .12 ? .5 + q.t / .24 : 1); c.globalAlpha = a; c.font = `900 ${z}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.textAlign = 'center'; c.strokeStyle = '#141033'; c.lineWidth = z * .24; c.strokeText(q.text, ...s); c.fillStyle = q.c; c.fillText(q.text, ...s); c.globalAlpha = 1; }
  }
}
void lerp; void pick; void star;
