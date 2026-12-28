// Out of the white air above a sea of clouds, down through it and along a winding valley, seen from the bridge. The first landing is an easy one. One player steers; every other job (flaps, lights, brakes,
// landing gear) belongs to somebody else and comes at its own moment. Every rock you hit costs hull.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { kitFor } from './kit.js';
import { Pass, PASS } from './pass.js';
import { Clouds, DECK, Veil, airOf } from './skyway.js';
import { land } from '../land.js';
import { HULL } from '../world.js';
import { Geo } from '../geo.js';
import { halo, lit, rgb } from '../mats.js';
import { FIRE, SPARK, CLOUD } from '../fx.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const START = 2480, WING = 4.6, HIGH = 62, SIDE = -Math.PI / 2;
// id, picture, name, what to do, at which distance, seconds to do it, how many times
const JOBS = [['flaps', '🪽', 'FLAPS', 'Pull the lever down!', 1180, 9, 1], ['lights', '💡', 'LANDING LIGHTS', 'Press the button!', 880, 9, 1], ['brakes', '🛑', 'BRAKES', 'Tap, tap, tap!', 500, 8, 7], ['gear', '🦿', 'LANDING GEAR', 'Pull! Two times!', 190, 9, 2]];
export class Descent extends Scene {
  enter() {
    const { g, st, ui } = this; const k = this.k = kitFor(g), W = k.world; this.w = W.w; k.things.clear(); k.env = {}; k.ramp(0); this.D = START; this.v = 105; this.o = { x: 0, y: 0, vx: 0, vy: 0 }; this.out = [0, 0, 0, 0]; this.high = 8; this.turned = 0; this.tip = [0, 0]; this.phase = 'wait'; this.pass = new Pass(W, g.save.stop); k.scene.add(this.pass.root); this.easy = this.pass.easy; this.sky = new Clouds(W, W.sun.position).land(land('snow')); k.scene.add(this.sky.root); this.veil = new Veil(k.scene, airOf(W.w)); this.veil.u.k.value = 1.25 / (k.expo || 1); this.veil.set(1); this.entry = 1; this.trail = []; this.hits = 0; this.hit = this.easy ? 3 : Math.max(5, 13 - 3 * (g.save.falls || 0)); /* kinder after every crash */ this.pair = 0; this.called = 0; this.safe = 0; this.up = 0; this.warn = 0; this.dusk = 0; this.job = null; ui.hull(g.save.hull); W.hull.legs.forEach(l => { l.visible = false; l.scale.y = .01; });
    this.todo = JOBS.map(([id, icon, name, how, at, secs, times]) => ({ id, icon, name, how, at, secs: this.easy ? secs + 4 : secs, times: this.easy && id === 'brakes' ? 4 : times, n: 0, done: false, now: false }));
    this.white = rgb(W.P?.snow || '#ffffff'); this.hot = halo('#ff5a14', 34, { opacity: 0, fog: false, depthTest: false }); this.hot.renderOrder = -1; k.scene.add(this.hot); this.extras(W.shipG); g.sit(); st.dim = .25; k.window(5, 0, -.03); st.hit(0); this.place(0); this.run(this.story());
  }
  // the parts of the ship that move on the way down
  extras(S) {
    const x = this.x = new THREE.Group(), f = new Geo(false, 2); f.rbox(3.6, .1, 1.5, .05, '#8d99a4', { z: -.75 }).rbox(3.3, .03, .16, .01, '#ff8a3d', { y: .06, z: -1.3 }); const m = lit(); this.flaps = [-1, 1].map(s => { const o = new THREE.Mesh(f.build(), m); o.position.set(s * 5.4, 3.05, HULL - 7.6); x.add(o); return o; });
    this.beams = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.ConeGeometry(9, 60, 24, 1, true).translate(0, -30, 0).rotateX(-Math.PI / 2 + .22), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), h = halo('#fff2c8', 5, { opacity: 0, fog: false }); o.position.set(s * 2.6, 2.6, 2.5); h.position.copy(o.position); o.h = h; x.add(o, h); return o; }); S.add(x);
  }
  leave() { this.pass.free(); this.sky.free(); this.veil.free(); const S = this.k.world.shipG; S.rotation.set(0, 0, 0); S.position.set(0, 0, 0); this.x.removeFromParent(); this.x.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.hot.removeFromParent(); this.au.loop('rumble', 0); this.au.loop('wind', 0); this.k.scene.fog.near = 400; this.k.scene.fog.far = 900; this.k.world.high = 0; }
  base(d) { return (d > 190 ? lerp(45, HIGH, smooth(190, 330, d)) : 9 + Math.max(0, d - 70) * .3) + Math.max(0, d - PASS.to) * .45 + this.up; }
  /* ---- who does what. The jobs move along at every stop ---- */
  get pilot() { return this.g.seats().pilot || this.g.on[0]; }
  // alone you only steer, and pull out the landing gear when the steering is done
  steps() { return this.g.on.length > 1 ? this.todo : this.todo.filter(q => q.id === 'gear'); }
  by(q) { const on = this.g.on, L = on.filter(p => p !== this.pilot); return L.length ? L[(JOBS.findIndex(j => j[0] === q.id) + this.g.save.stop) % L.length] : on[0]; }
  phone(p) {
    const { pilot, job: q } = this; if (q && this.by(q) === p) return q.id === 'flaps' ? ['seat', { ctl: ['leg'], k: 'flaps', title: '', tip: 'FLAPS! Pull the lever down' }] : q.id === 'gear' ? ['seat', { ctl: ['leg'], k: 'gear' + q.n, title: '', tip: q.n ? 'And now the BACK legs!' : 'Landing gear: first the FRONT legs!' }] : ['wait', q.id === 'lights' ? { title: '🌑 It is getting dark!', text: `${pilot?.name || 'The pilot'} can’t see a thing`, btn: ['💡 LIGHTS ON!', 'lights'] } : { title: '😱 Too fast!', text: 'Tap, tap, tap!', btn: ['🛑 BRAKE!', 'brakes'] }];
    if (this.phase === 'fly' && p === pilot) return ['seat', { ctl: ['yoke'], title: 'YOU STEER!', tip: 'Stay in the valley. Follow the lights!' }]; const n = this.steps().find(q => !q.done && this.by(q) === p);
    if (this.phase === 'fly') { const s = this.bend || 0; return ['wait', { title: s ? (s < 0 ? '⬅️ LEFT!' : 'RIGHT! ➡️') : n ? `${n.icon} Stand by!` : '👀 Look out!', text: s ? `Quick, tell ${pilot?.name || 'the pilot'}!` : n ? `Your job is next: ${n.name.toLowerCase()}` : `Help ${pilot?.name || 'the pilot'} find the way`, btn: ['📣 SHOUT!', 'shout'] }]; }
    if (q) return ['wait', { title: `${q.icon} ${this.by(q)?.name || 'Somebody'} does the ${q.name.toLowerCase()}`, text: 'Cheer!', cheer: true }]; return ['wait', { title: this.phase === 'down' ? 'Hold on!' : '🪐 Going down', text: 'Look at the TV!' }];
  }
  crewChanged() { this.g.sit(); this.g.refresh(); }
  input(p, m) {
    if (m[0] === 'tap' && m[1] === 'shout' && this.phase === 'fly' && p !== this.pilot) { this.called = 1.6; this.au.fx('beep', p.slot); return; }
    const q = this.job; if (!q || q.done || p !== this.by(q)) return; if (!(q.id === 'flaps' || q.id === 'gear' ? m[0] === 'b' && m[1] === 'leg' && m[2] : m[0] === 'tap' && m[1] === q.id)) return;
    q.n++; if (q.id === 'gear') { const i = (q.n - 1) * 2; this.out[i] = this.out[i + 1] = 1; this.au.fx('clunk'); this.st.hit(.4); if (q.n < 2) this.ui.big('CLUNK!', 'And the back legs!', 1.3, '#8dff7a'); } else if (q.id === 'brakes') { this.au.fx('steam'); this.st.hit(.2); } if (q.n >= q.times) q.done = true; this.g.refresh();
  }
  set(ph) { this.phase = ph; this.g.refresh(); }
  skip() { if (this.phase !== 'down') { this.out = [1, 1, 1, 1]; this.g.go('planet'); } }
  // a look at the ship from outside; nothing can be hit meanwhile
  film(secs) { this.outT = secs; this.safe = Math.max(this.safe, secs + .6); this.st.custom = this.k; }
  // one job: call it out, wait for it, and see it happen
  *step(q) {
    const { ui, au, g } = this, b = this.by(q); this.job = q; q.now = true; g.refresh(); au.fx('klaxon'); ui.big(`${q.icon} ${q.name}!`, b ? `${b.name}: ${q.how}` : '', 2.6, b?.color || '#ff8a3d'); ui.say({ flaps: 'land_flaps', lights: 'land_lights', brakes: 'land_brakes', gear: 'land2' }[q.id], { now: true }); const t0 = this.t; yield () => q.done || this.t - t0 > q.secs;
    if (!q.done && q.id !== 'gear') { q.done = q.late = true; ui.big('TOO LATE!', 'Robin did it with one elbow', 2, '#ff9ae0'); } else if (q.done) { au.fx('ok'); ui.big({ flaps: 'WHIRRR!', lights: 'CLICK!', brakes: 'SCREEEECH!', gear: 'CLUNK CLUNK!' }[q.id], b ? `Well done, ${b.name}!` : '', 1.8, '#8dff7a'); } q.done = true; q.now = false; this.job = null; g.refresh(); this.film(2.3); yield 2.3;
  }
  *story() {
    const { ui, au, st, g, k } = this; ui.fade(false, .3); au.play('landing'); st.shake = 1.1; this.set('fly'); yield 1.6; ui.say('air1'); yield () => this.D < 2010; ui.say('air2'); yield () => this.D < 1720; { const a = this.pilot, n = g.on.length; ui.big(n > 1 ? `${a.name} steers!` : 'STEER!', n > 1 ? 'Everyone else: wait for your job' : 'Follow the lights through the mountains', 3.6, a?.color || '#ffe14a'); } yield 1; ui.say(this.easy ? 'land_easy' : 'land1');
    for (const q of this.steps()) if (q.id !== 'gear') { yield () => this.D < q.at; yield* this.step(q); } const gear = this.todo[3];
    yield () => this.D < gear.at; this.set('legs'); yield* this.step(gear); yield () => this.D <= .5; this.set('down'); const n = this.out.filter(Boolean).length, W = k.world, late = this.todo.some(q => q.late); W.tank.visible = true;
    // over the landing place: the nose swings round to the open ground, and down she goes
    au.fx('steam'); for (let u = 0; u < 1; u += 1 / 66) { this.turned = smooth(0, .75, u); this.high = lerp(8, 2.4, smooth(.2, 1, u)); yield .05; } this.film(2.6); for (let u = 0; u < 1; u += .05) { this.high = 2.4 * (1 - u * u); yield .035; } this.high = 0; this.turned = 1; this.thud = 1; au.fx('thump'); st.hit(.9);
    if (n < 4) { this.film(3); for (const h of [3.2, 1.8, .8]) { au.fx('boing2'); for (let u = 0; u < 1; u += .06) { this.high = Math.sin(u * Math.PI) * h; this.tip = [Math.sin(u * 6.28) * .05 * h, Math.sin(u * 6.28 + 1) * .03 * h]; yield .035; } this.high = 0; st.hit(.5); au.fx('clunk'); } this.tip = [0, 0]; this.lift = 1; }
    if (n < 4) g.hurt(Math.min((4 - n) * 5, Math.max(0, g.save.hull - 5)), .6); this.burn = 0; W.burn = 0; ui.say(n < 4 ? 'land4' : this.hits ? 'land5' : 'land3'); if (n === 4 && this.hits) ui.big('WE MADE IT!', this.hits === 1 ? 'One little scratch' : `${this.hits} new scratches`, 2.4, '#ffe14a'); else if (n === 4) { ui.big(late ? 'WE ARE DOWN!' : 'PERFECT LANDING!', '', 2.2, '#8dff7a'); au.fx('tada'); g.mend(6); } else ui.big('BOING!', '', 2, '#ff9ae0'); yield 1; au.fx('steam'); for (let u = 0; u <= 1; u += .05) { k.ramp(smooth(0, 1, u)); yield .035; } k.ramp(1); au.fx('clunk'); yield () => !ui.talking; yield .4; g.go('planet');
  }
  // too close to the mountain: sparks, a bang, and back toward the middle
  rocks(dt) {
    const { g, o, au, ui, k } = this, d = this.D, y = this.base(d) + o.y - 2.5, z = -o.x; this.safe -= dt; const next = -this.pass.mid(d - 55) - o.x; this.warn = d > PASS.from + 60 && d < PASS.to + 40 && Math.abs(next) > 11 ? Math.sign(next) : 0; { const far = -this.pass.mid(d - 90) - o.x, b = d > PASS.from + 90 && d < PASS.to + 90 && Math.abs(far) > 8 ? Math.sign(far) : 0; if (b !== (this.bend || 0) && (this.bendT = (this.bendT || 0) + dt) > .25) { this.bend = b; this.bendT = 0; this.g.refresh(); } } this.called = Math.max(0, this.called - dt); if (this.called && this.bend) this.warn = this.bend;
    if (this.safe > 0) return; const side = [-WING, WING, 0].find(s => this.pass.height(d, z + s) > y); if (side === undefined) return;
    this.safe = 1.5; this.hits++; o.vx = Math.sign(-this.pass.mid(d) - o.x || 1) * 24; o.vy = 8; au.fx('boom', 1.2); au.fx('clunk'); ui.flash('#ffb46a', .4); const G = k.things.fx, R = () => Math.random() - .5, c = rgb('#ffc46a'); for (let i = 0; i < 40; i++) G.glow.emit({ x: d + R() * 8, y: y + 2 + R() * 4, z: z + side * 1.2, vx: Math.random() * 34 - 40, vy: R() * 30 + 8, vz: R() * 30, fx: SPARK, len: .05, life: .8, s: .4, s2: .1, ...c }); for (let i = 0; i < 12; i++) G.smoke.emit({ x: d + R() * 8, y: y + 2, z: z + side * 1.4, vx: -20, vy: 4 + R() * 8, vz: R() * 12, life: 1.6, s: 3, s2: 9, a: .7, ...this.white });
    const dead = g.hurt(this.easy ? Math.min(this.hit, Math.max(0, g.save.hull - 5)) : this.hit, 1); if (dead) { this.lost = true; this.scripts = []; this.run(this.crash()); return; } ui.big('CRUNCH!', 'Stay in the valley', 1.3, '#ff8a3d'); if (!this.told) { this.told = 1; ui.say('land7'); }
  }
  // the ship is falling apart: back up into space, and out
  *crash() { const { ui, au, g, st } = this; this.job = null; this.film(3.6); this.set('down'); this.warn = 0; au.fx('klaxon'); st.shake = 2; ui.big('PULL UP!', 'The ship is breaking', 2.6, '#ff6b5d'); ui.say('land6', { now: true }); yield 2.6; ui.fade(true, .5); yield .55; g.go('boom'); }
  // big arrows when the valley bends
  draw(c, w, h) {
    if (!this.warn || this.phase !== 'fly' || this.st.custom) return; const s = this.warn, U = h / 720; c.lineJoin = c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = .3 + .7 * Math.max(0, Math.sin(this.t * 9 - i * .9)), x = w * .5 + s * (w * .17 + i * 44 * U), y = h * .42; c.beginPath(); c.moveTo(x - s * 18 * U, y - 46 * U); c.lineTo(x + s * 18 * U, y); c.lineTo(x - s * 18 * U, y + 46 * U); c.strokeStyle = `rgba(20,10,0,${a * .6})`; c.lineWidth = 24 * U; c.stroke(); c.strokeStyle = `rgba(255,214,70,${a})`; c.lineWidth = 14 * U; c.stroke(); }
  }
  place(dt) {
    const { k, o } = this, W = k.world, S = W.shipG, d = this.D, near = 1 - smooth(20, 190, d), f = 1 - near, y = d > .5 ? lerp(8, this.base(d) + o.y, smooth(0, 120, d)) : this.high, yaw = SIDE * (1 - this.turned); // the middle of the ship is at d; it turns around that
    S.position.set(d - HULL * Math.sin(yaw), y, -o.x * f + HULL * (this.turned - Math.cos(yaw))); S.rotation.set(d > .5 ? .13 * f - o.vy * .012 * f : this.tip[1], yaw, d > .5 ? o.vx * .02 * f : this.tip[0], 'YXZ');
    const T = this.st.tilt; T.z = -o.vx * .011 * f; T.x = o.vy * .006 * f; T.y = -o.vx * .004 * f; k.high = lerp(3.1, 5, clamp(d / 60 + this.high / 8, 0, 1)); k.turn = -.17 * this.turned; k.nod = lerp(lerp(-.12, -.03, smooth(1500, 1900, d)), -.1, this.turned);
    const c = k.shot; const back = d + 36, seen = this.trail.find(q => q[0] <= back), cz = seen ? seen[1] : -o.x * f; if (d > .5) { c.p = [d + lerp(34, 38, near), y + 13 + near * 4, lerp(cz, -o.x * f, .25) + near * 16]; c.l = [d - lerp(30, 0, near), y - 5 * f - near * 2, -o.x * f * .9]; } else { c.p = [17, 4, 17]; c.l = [0, 3.4 + this.high * .5, -3]; } c.fov = 52; c.roll = -o.vx * .006 * f; W.hull.legs.forEach((l, i) => { const v = this.lift ? 1 : this.out[i]; l.visible = v > 0 || l.scale.y > .05; l.scale.y = damp(l.scale.y, v ? 1 : .01, 11, dt); });
    const has = id => this.todo.find(q => q.id === id).done && this.phase !== 'wait', on = this.g.on.length > 1; for (const m of this.flaps) m.rotation.x = damp(m.rotation.x, has('flaps') || !on ? -.75 : 0, 2.6, dt); for (const b of this.beams) { const v = has('lights') && d > 60 ? 1 : 0; b.material.opacity = damp(b.material.opacity, v * (this.st.custom ? .16 : .05), 6, dt); b.h.material.opacity = damp(b.h.material.opacity, has('lights') ? .8 : 0, 6, dt); b.visible = b.material.opacity > .004; }
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { g, au, st, k, o } = this, W = k.world, p = this.pilot, fly = this.phase === 'fly', high = smooth(START - 330, START - 60, this.D); if (this.outT > 0 && (this.outT -= dt) <= 0) st.custom = null; const film = st.custom === k;
    let x = 0, y = 0; if (p && fly) { if (Math.abs(p.x) > .06) x = p.x; if (Math.abs(p.y) > .06) y = p.y; } st.work = { pilot: { x, y } }; if (!fly) { x = -o.x * .03; y = -o.y * .03; } else if (film && !this.lost) { x = clamp((-this.pass.mid(this.D - 14) - o.x) * .12, -1, 1); y = -o.y * .05; } // nobody has to steer while we look from outside
    o.vx = damp(o.vx, clamp(x, -1, 1) * 20, 3.4, dt); o.vy = damp(o.vy, clamp(y, -1, 1) * 13, 3.4, dt); o.x = clamp(o.x + o.vx * dt, -44, 44); o.y = clamp(o.y + o.vy * dt, -15, 18); const slow = this.todo[2].done ? 23 : 28, v = this.D > PASS.to + 60 ? lerp(44, 105, smooth(1420, 1950, this.D)) : this.D > 210 ? slow : lerp(8, slow, smooth(0, 210, this.D)); this.v = damp(this.v, v, 1.4, dt); this.D = Math.max(0, this.D - this.v * dt * (this.D > .5 ? 1 : 0)); if (this.D < .5) this.D = 0;
    this.ui.todo(this.phase === 'down' || this.lost ? null : this.steps().map(q => [q.icon, this.by(q)?.name || '', q.done])); // who does what
    this.trail.unshift([this.D, -o.x]); if (this.trail.length > 500) this.trail.pop(); if (this.up || this.lost) this.up += dt * 34; if (fly) this.rocks(dt); if (this.job && this.jobKey !== this.by(this.job)) { this.jobKey = this.by(this.job); g.refresh(); }
    const dim = this.todo[1].now ? .8 : this.todo[1].done || g.on.length < 2 ? 0 : .3 * (1 - smooth(900, 1100, this.D)); this.dusk = damp(this.dusk, dim, 1.6, dt); // it gets dark until somebody finds the light switch
    this.place(dt); st.shake = damp(st.shake, high * 1.3 + (this.D > 0 ? .1 : this.high > .3 ? .3 : 0) + (this.todo[2].now ? .5 : 0), 3, dt); W.burn = damp(W.burn || 0, this.D > 210 ? .55 : this.high > .02 || this.D > 0 ? .9 : 0, 3, dt); const F = k.scene.fog, gloom = this.dusk, up = smooth(1400, 1800, this.D), eye = W.shipG.position.y + k.high; F.near = lerp(lerp(500, 160, up), 60, gloom); F.far = lerp(lerp(1700, 2300, up), 330, gloom); W.high = gloom;
    this.entry = Math.max(0, this.entry - dt / 1.9); this.veil.tick(dt); this.veil.set(Math.max(smooth(0, 1, this.entry), 1 - smooth(9, 54, Math.abs(eye - DECK))), high * .6 * smooth(0, .8, this.entry)); this.sky.set(smooth(900, 1300, this.D)); this.hot.position.set(this.D - 13, W.shipG.position.y - 1.5, -o.x); this.hot.visible = film; this.hot.material.opacity = high * .55 * (.85 + Math.sin(this.t * 31) * .15); st.flash('#ff8a3a', high * .16); au.loop('rumble', high * .4 + (this.D === 0 && this.high > .05 ? .35 : .06)); au.loop('wind', .09, 1.4);
    const G = k.things.fx, q = () => Math.random() - .5, S = { x: this.D, y: W.shipG.position.y, z: W.shipG.position.z - (this.D ? 0 : HULL * (this.turned - 1)) }; if (high > .05) { // the air catches fire around the nose and streams past
      for (let i = 0; i < 3; i++) if (Math.random() < high * .8) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 26, y: S.y + 3 + Math.sin(a) * 6, z: S.z + Math.cos(a) * 9, vx: 48 + Math.random() * 26, vy: Math.sin(a) * 7, vz: Math.cos(a) * 9, fx: FIRE, life: .34 + Math.random() * .22, s: 3, s2: 5.5, a: .7 * high, ...rgb(i ? '#ff6a1c' : '#ff9a3a') }); }
      for (let i = 0; i < 3; i++) if (Math.random() < high) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 34, y: S.y + 4 + Math.sin(a) * 7, z: S.z + Math.cos(a) * 10, vx: 95 + Math.random() * 60, vy: Math.sin(a) * 9, vz: Math.cos(a) * 11, fx: SPARK, len: .055, life: .42, s: .34, s2: .1, ...rgb('#ffb45a') }); }
    } if (this.D > PASS.to - 40 && Math.abs(W.shipG.position.y - DECK) < 130 && Math.random() < dt * 26) G.smoke.emit({ x: S.x - 190, y: S.y + q() * 60 - 10, z: S.z + (q() < 0 ? -1 : 1) * (22 + Math.random() * 90), fx: CLOUD, life: 5.5, s: 30 + Math.random() * 26, s2: 58, a: .8, ...this.white });
    if (this.todo[2].now || (film && this.todo[2].done && this.D > 230)) for (let i = 0; i < 2; i++) { const s = Math.random() < .5 ? -1 : 1; G.smoke.emit({ x: S.x - 9, y: S.y + 2.6, z: S.z + s * 3, vx: -46, vz: s * 15 + q() * 6, vy: q() * 5, drag: 2, life: .8, s: .9, s2: 5, a: .55, ...this.white }); }
    if (this.D === 0 && this.high > .05 && this.high < 7.5) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; G.smoke.emit({ x: Math.cos(a) * 7, y: .4, z: HULL * this.turned + Math.sin(a) * 7, vx: Math.cos(a) * 17, vz: Math.sin(a) * 15, vy: 1 + Math.random() * 2, drag: 1.3, life: 1.3, s: 1.6, s2: 5, a: .5, r: .95, gr: .98, b: 1 }); }
  }
}
