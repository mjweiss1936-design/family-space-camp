// Down through the clouds and along a winding valley, all steering at once. Every rock you hit costs hull. Then everybody pulls a landing leg.
import { Scene } from './scene.js';
import { kitFor } from './kit.js';
import { Pass, PASS } from './pass.js';
import { halo, rgb } from '../mats.js';
import { FIRE, SPARK, CLOUD } from '../fx.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const START = 1650, WING = 4.6, HIGH = 62;
export class Descent extends Scene {
  enter() {
    const { g, st, ui } = this; ui.fade(true, 0); const k = this.k = kitFor(g), W = k.world; W.reveal(false); k.things.clear(); k.env = {}; k.mix = k.mixTo = 0; k.people = []; k.ramp(0); this.D = START; this.v = 46; this.o = { x: 0, y: 0, vx: 0, vy: 0 }; this.out = [0, 0, 0, 0]; this.high = 8; this.phase = 'wait'; this.pass = new Pass(W, g.save.stop); k.scene.add(this.pass.root); this.trail = []; this.hits = 0; this.hit = Math.max(5, 13 - 3 * (g.save.falls || 0)); /* kinder after every crash */ this.pair = 0; this.called = 0; this.safe = 0; this.up = 0; this.warn = 0; ui.hull(g.save.hull); W.hull.legs.forEach(l => { l.visible = false; l.scale.y = .01; });

    this.white = rgb(W.P?.snow || '#ffffff'); this.hot = halo('#ff5a14', 34, { opacity: 0, fog: false, depthTest: false }); this.hot.renderOrder = -1; k.scene.add(this.hot); st.hit(0); this.place(0); this.run(this.story());
  }
  leave() { this.pass.free(); this.k.world.shipG.rotation.set(0, 0, 0); this.hot.removeFromParent(); this.au.loop('rumble', 0); this.au.loop('wind', 0); this.k.scene.fog.near = 400; this.k.scene.fog.far = 900; this.k.people = null; this.k.world.high = 0; }
  base(d) { return (d > 190 ? lerp(45, HIGH, smooth(190, 330, d)) : 9 + Math.max(0, d - 70) * .3) + Math.max(0, d - PASS.to) * .45 + this.up; }
  phone(p) {
    const [pilot, gear] = this.jobs();
    if (this.phase === 'fly' && p === pilot) return ['seat', { ctl: ['yoke'], title: 'YOU ARE THE PILOT!', tip: 'Stay in the valley. Follow the lights!' }];
    if (this.phase === 'fly') { const s = this.bend || 0; return ['wait', { title: s ? (s < 0 ? '⬅️ LEFT!' : 'RIGHT! ➡️') : '👀 Look out!', text: s ? `Quick, tell ${pilot?.name || 'the pilot'}!` : p === gear ? 'You also do the landing gear. Get ready!' : `Help ${pilot?.name || 'the pilot'} find the way`, btn: ['📣 SHOUT!', 'shout'] }]; }
    if (this.phase === 'legs' && p === gear) return ['seat', { ctl: ['leg'], k: this.pair, title: '', tip: this.pair ? 'And now the BACK legs!' : 'Landing gear: first the FRONT legs!' }];
    if (this.phase === 'legs') return ['wait', { title: `🦿 ${gear?.name || 'Somebody'} does the landing gear`, text: 'Cheer!', cheer: true }]; return ['wait', { title: this.phase === 'down' ? 'Hold on!' : '🪐 Going down', text: 'Look at the TV!' }];
  }
  // the pilot steers, the next one does the landing gear; alone you do both. The jobs move along at every stop
  jobs() { const on = this.g.on, pilot = this.g.seats().pilot || on[0]; return [pilot, on[(on.indexOf(pilot) + 1) % Math.max(1, on.length)]]; }
  crewChanged() { this.g.refresh(); }
  input(p, m) {
    if (m[0] === 'tap' && m[1] === 'shout' && this.phase === 'fly' && p !== this.jobs()[0]) { this.called = 1.6; this.au.fx('beep', p.slot); return; }
    if (m[0] !== 'b' || m[1] !== 'leg' || !m[2] || this.phase !== 'legs' || p !== this.jobs()[1] || this.pair > 1) return; const i = this.pair * 2; this.out[i] = this.out[i + 1] = 1; this.pair++; this.au.fx('clunk'); this.st.hit(.4); this.ui.big(this.pair < 2 ? 'CLUNK!' : 'CLUNK CLUNK!', this.pair < 2 ? 'And the back legs!' : 'All four legs are out', 1.3, '#8dff7a'); this.g.refresh();
  }
  set(ph) { this.phase = ph; this.g.refresh(); }
  skip() { if (this.phase !== 'down') { this.out = [1, 1, 1, 1]; this.g.go('planet'); } }
  *story() {
    const { ui, au, st, g, k } = this; yield .1; ui.fade(false, .8); au.play('landing'); st.shake = 1.1; this.set('fly'); { const [a, b] = this.jobs(), n = g.on.length; ui.big(n > 1 ? `${a.name} steers!` : 'STEER!', n > 1 ? `${b.name} does the landing gear. ${n > 2 ? 'Everyone else: look out!' : ''}` : 'Follow the lights through the mountains', 3.6, a?.color || '#ffe14a'); } yield 1; ui.say('land1');
    yield () => this.D < 190; this.set('legs'); this.out = [0, 0, 0, 0]; au.fx('klaxon'); { const b = this.jobs()[1]; ui.big('LANDING GEAR!', b ? `${b.name}: PULL! Two times!` : '', 2.8, b?.color || '#ff8a3d'); } ui.say('land2', { now: true }); const t0 = this.t; yield () => this.out.every(Boolean) || this.t - t0 > 7.5; yield () => this.D <= .5; this.set('down'); const n = this.out.filter(Boolean).length, W = k.world;
    k.mixTo = 1; au.fx('steam'); for (let u = 0; u < 1; u += 1 / 40) { this.high = lerp(8, 0, smooth(0, 1, u)); yield .05; } this.high = 0; this.thud = 1; au.fx('thump'); st.hit(.9);
    if (n < 4) { for (const h of [3.2, 1.8, .8]) { au.fx('boing2'); for (let u = 0; u < 1; u += .06) { this.high = Math.sin(u * Math.PI) * h; W.shipG.rotation.z = Math.sin(u * 6.28) * .05 * h; W.shipG.rotation.x = Math.sin(u * 6.28 + 1) * .03 * h; yield .035; } this.high = 0; st.hit(.5); au.fx('clunk'); } W.shipG.rotation.set(0, 0, 0); this.lift = 1; }
    if (n < 4) g.hurt(Math.min((4 - n) * 5, Math.max(0, g.save.hull - 5)), .6); this.burn = 0; W.burn = 0; ui.say(n < 4 ? 'land4' : this.hits ? 'land5' : 'land3'); if (n === 4 && this.hits) ui.big('WE MADE IT!', this.hits === 1 ? 'One little scratch' : `${this.hits} new scratches`, 2.4, '#ffe14a'); else if (n === 4) { ui.big('PERFECT LANDING!', '', 2.2, '#8dff7a'); au.fx('tada'); g.mend(6); } else ui.big('BOING!', '', 2, '#ff9ae0'); yield 1; au.fx('steam'); for (let u = 0; u <= 1; u += .05) { k.ramp(smooth(0, 1, u)); yield .035; } k.ramp(1); au.fx('clunk'); yield () => !ui.talking || k.mix > .99; yield .4; g.go('planet');
  }
  // too close to the mountain: sparks, a bang, and back toward the middle
  rocks(dt) {
    const { g, o, au, ui, k } = this, d = this.D, y = this.base(d) + o.y - 2.5, z = -o.x; this.safe -= dt; const next = -this.pass.mid(d - 62) - o.x; this.warn = d > PASS.from + 60 && d < PASS.to + 40 && Math.abs(next) > 11 ? Math.sign(next) : 0; { const far = -this.pass.mid(d - 105) - o.x, b = d > PASS.from + 90 && d < PASS.to + 90 && Math.abs(far) > 8 ? Math.sign(far) : 0; if (b !== (this.bend || 0) && (this.bendT = (this.bendT || 0) + dt) > .25) { this.bend = b; this.bendT = 0; this.g.refresh(); } } this.called = Math.max(0, this.called - dt); if (this.called && this.bend) this.warn = this.bend;
    if (this.safe > 0) return; const side = [-WING, WING, 0].find(s => this.pass.height(d, z + s) > y); if (side === undefined) return;
    this.safe = 1.5; this.hits++; o.vx = Math.sign(-this.pass.mid(d) - o.x || 1) * 24; o.vy = 8; au.fx('boom', 1.2); au.fx('clunk'); ui.flash('#ffb46a', .4); const G = k.things.fx, R = () => Math.random() - .5, c = rgb('#ffc46a'); for (let i = 0; i < 40; i++) G.glow.emit({ x: d + R() * 8, y: y + 2 + R() * 4, z: z + side * 1.2, vx: Math.random() * 34 - 40, vy: R() * 30 + 8, vz: R() * 30, fx: SPARK, len: .05, life: .8, s: .4, s2: .1, ...c }); for (let i = 0; i < 12; i++) G.smoke.emit({ x: d + R() * 8, y: y + 2, z: z + side * 1.4, vx: -20, vy: 4 + R() * 8, vz: R() * 12, life: 1.6, s: 3, s2: 9, a: .7, ...this.white });
    const dead = g.hurt(this.hit, 1); if (dead) { this.lost = true; this.scripts = []; this.run(this.crash()); return; } ui.big('CRUNCH!', 'Stay in the valley', 1.3, '#ff8a3d'); if (!this.told) { this.told = 1; ui.say('land7'); }
  }
  // the ship is falling apart: back up into space, and out
  *crash() { const { ui, au, g, st } = this; this.set('down'); this.warn = 0; au.fx('klaxon'); st.shake = 2; ui.big('PULL UP!', 'The ship is breaking', 2.6, '#ff6b5d'); ui.say('land6', { now: true }); yield 2.6; ui.fade(true, .5); yield .55; g.go('boom'); }
  // big arrows when the valley bends
  draw(c, w, h) {
    if (!this.warn || this.phase !== 'fly') return; const s = this.warn, U = h / 720; c.lineJoin = c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = .3 + .7 * Math.max(0, Math.sin(this.t * 9 - i * .9)), x = w / 2 + s * (w * .33 + i * 44 * U), y = h * .5; c.beginPath(); c.moveTo(x - s * 18 * U, y - 46 * U); c.lineTo(x + s * 18 * U, y); c.lineTo(x - s * 18 * U, y + 46 * U); c.strokeStyle = `rgba(20,10,0,${a * .6})`; c.lineWidth = 24 * U; c.stroke(); c.strokeStyle = `rgba(255,214,70,${a})`; c.lineWidth = 14 * U; c.stroke(); }
  }
  place(dt) {
    const { k, o } = this, W = k.world, S = W.shipG, d = this.D, near = 1 - smooth(20, 190, d), f = 1 - near, y = d > .5 ? lerp(8, this.base(d) + o.y, smooth(0, 120, d)) : this.high; S.position.set(d, y, -o.x * f); if (d > .5) S.rotation.set(-o.vx * .02 * f, 0, (.13 * f + o.vy * .012 * f), 'YXZ');
    const c = k.shot; const back = d + 36, seen = this.trail.find(q => q[0] <= back), cz = seen ? seen[1] : -o.x * f; c.p = [d + lerp(34, 38, near), y + 13 + near * 4, lerp(cz, -o.x * f, .25) + near * 16]; c.l = [d - lerp(30, 0, near), y - 5 * f - near * 2, -o.x * f * .9]; c.fov = 52; c.roll = -o.vx * .006 * f; W.hull.legs.forEach((l, i) => { const v = this.lift ? 1 : this.out[i]; l.visible = v > 0 || l.scale.y > .05; l.scale.y = damp(l.scale.y, v ? 1 : .01, 11, dt); });
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { g, au, st, k, o } = this, W = k.world, on = [this.jobs()[0]].filter(Boolean), fly = this.phase === 'fly', high = smooth(PASS.to + 20, START - 40, this.D); let x = 0, y = 0, n = 0; // only the pilot steers
    for (const p of on) if (Math.abs(p.x) > .06 || Math.abs(p.y) > .06) { x += p.x; y += p.y; n++; } if (n) { x /= n; y /= n; } if (!fly) { x = -o.x * .03; y = -o.y * .03; }
    o.vx = damp(o.vx, clamp(x, -1, 1) * 24, 3.4, dt); o.vy = damp(o.vy, clamp(y, -1, 1) * 15, 3.4, dt); o.x = clamp(o.x + o.vx * dt, -44, 44); o.y = clamp(o.y + o.vy * dt, -15, 18); const v = this.D > 210 ? 41 : lerp(8.5, 41, smooth(0, 210, this.D)); this.v = damp(this.v, v, 2, dt); this.D = Math.max(0, this.D - this.v * dt * (this.D > .5 ? 1 : 0)); if (this.D < .5) this.D = 0;

    this.trail.unshift([this.D, -o.x]); if (this.trail.length > 400) this.trail.pop(); if (this.up || this.lost) this.up += dt * 34; if (fly) this.rocks(dt);
    this.place(dt); st.shake = damp(st.shake, high * 1.3 + (this.D > 0 ? .12 : this.high > .3 ? .3 : 0), 3, dt); W.burn = damp(W.burn || 0, this.D > 210 ? .55 : this.high > .02 || this.D > 0 ? .9 : 0, 3, dt); const S = W.shipG.position, F = k.scene.fog; F.near = lerp(500, 60, high); F.far = lerp(1700, 1000, high); this.hot.position.set(S.x - 13, S.y - 1.5, S.z); W.high = high; this.hot.material.opacity = high * .55 * (.85 + Math.sin(this.t * 31) * .15); au.loop('rumble', high * .4 + (this.D === 0 && this.high > .05 ? .35 : .06)); au.loop('wind', .09, 1.4);
    const G = k.things.fx, q = () => Math.random() - .5; if (high > .05) { // the air catches fire around the nose and streams past
      for (let i = 0; i < 3; i++) if (Math.random() < high * .8) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 11, y: S.y - 1 + Math.sin(a) * 4, z: S.z + Math.cos(a) * 5.5, vx: 48 + Math.random() * 26, vy: Math.sin(a) * 7, vz: Math.cos(a) * 9, fx: FIRE, life: .34 + Math.random() * .22, s: 3, s2: 5.5, a: .85 * high, ...rgb(i ? '#ff6a1c' : '#ff9a3a') }); }
      for (let i = 0; i < 3; i++) if (Math.random() < high) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 12, y: S.y - 1 + Math.sin(a) * 6, z: S.z + Math.cos(a) * 8, vx: 95 + Math.random() * 60, vy: Math.sin(a) * 9, vz: Math.cos(a) * 11, fx: SPARK, len: .055, life: .42, s: .34, s2: .1, ...rgb('#ffb45a') }); }
    } if (this.D > PASS.to - 40 && Math.random() < dt * (10 + high * 26)) G.smoke.emit({ x: S.x - 190, y: S.y + q() * 60 - 10, z: S.z + (q() < 0 ? -1 : 1) * (22 + Math.random() * 90), fx: CLOUD, life: 5.5, s: 30 + Math.random() * 26, s2: 58, a: .8, ...this.white });
    if (this.D === 0 && this.high > .05 && this.high < 7.5) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; G.smoke.emit({ x: Math.cos(a) * 7, y: .4, z: Math.sin(a) * 4, vx: Math.cos(a) * 17, vz: Math.sin(a) * 15, vy: 1 + Math.random() * 2, drag: 1.3, life: 1.3, s: 1.6, s2: 5, a: .5, r: .95, gr: .98, b: 1 }); }
  }
}
