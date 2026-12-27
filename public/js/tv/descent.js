// Down through the clouds, all steering at once. Then everybody pulls a landing leg.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { kitFor } from './kit.js';
import { Geo } from '../geo.js';
import { glow, halo, rgb } from '../mats.js';
import { FIRE, SPARK, CLOUD } from '../fx.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const START = 900, HOOPS = 8, R = 9.5;
export class Descent extends Scene {
  enter() {
    const { g, st, ui } = this; ui.fade(true, 0); const k = this.k = kitFor(g), W = k.world; W.reveal(false); k.things.clear(); k.env = {}; k.mix = k.mixTo = 0; k.people = []; k.ramp(0); this.D = START; this.v = 46; this.o = { x: 0, y: 0, vx: 0, vy: 0 }; this.out = [0, 0, 0, 0]; this.row = 0; this.hits = 0; this.high = 8; this.phase = 'wait'; W.hull.legs.forEach(l => { l.visible = false; l.scale.y = .01; });
    const h = new Geo(); h.ring(R, .55, '#fff2a8', {}, 40).ring(R + .9, .22, '#ffb52e', {}, 40); const geo = h.build(); this.hoops = Array.from({ length: HOOPS }, (_, i) => { const m = new THREE.Mesh(geo, glow({ transparent: true, fog: false })), d = START - 190 - i * 76; m.rotation.y = Math.PI / 2; const o = { m, d, x: Math.sin(i * 1.15 + g.save.stop) * 24, y: Math.cos(i * .9) * 9, on: true }; m.position.set(d, this.base(d) + o.y, -o.x); k.scene.add(m); return o; });
    this.white = rgb(W.P?.snow || '#ffffff'); this.hot = halo('#ff5a14', 34, { opacity: 0, fog: false, depthTest: false }); this.hot.renderOrder = -1; k.scene.add(this.hot); st.hit(0); this.place(0); this.run(this.story());
  }
  leave() { for (const o of this.hoops) o.m.removeFromParent(); this.hot.removeFromParent(); this.au.loop('rumble', 0); this.au.loop('wind', 0); this.k.scene.fog.near = 400; this.k.scene.fog.far = 900; this.k.people = null; this.k.world.high = 0; }
  base(d) { return 9 + Math.max(0, d - 70) * .3; }
  phone(p) {
    if (this.phase === 'fly') return ['seat', { ctl: ['yoke'], title: this.g.on.length > 1 ? 'EVERYBODY STEER!' : 'STEER!', tip: 'Fly through the hoops of light' }];
    if (this.phase === 'legs') { const mine = this.legsOf(p); return ['seat', { ctl: ['leg'], title: '', tip: mine.length > 1 ? 'Those are your landing legs!' : 'That is your landing leg!' }]; } return ['wait', { title: this.phase === 'down' ? 'Hold on!' : '🪐 Going down', text: 'Look at the TV!' }];
  }
  // four legs shared out between everyone who is here
  legsOf(p) { const on = this.g.on, i = on.indexOf(p); return [0, 1, 2, 3].filter(k => k % on.length === i); }
  input(p, m) { if (m[0] === 'b' && m[1] === 'leg' && m[2] && this.phase === 'legs') for (const i of this.legsOf(p)) if (!this.out[i]) { this.out[i] = 1; this.au.fx('clunk'); this.st.hit(.3); } }
  set(ph) { this.phase = ph; this.g.refresh(); }
  skip() { if (this.phase !== 'down') { this.out = [1, 1, 1, 1]; this.g.go('planet'); } }
  *story() {
    const { ui, au, st, g, k } = this; yield .1; ui.fade(false, .8); au.play('landing'); st.shake = 1.1; this.set('fly'); ui.big(g.on.length > 1 ? 'EVERYBODY STEER!' : 'STEER!', '', 2.6, '#ffe14a'); yield 1; ui.say('land1');
    yield () => this.D < 190; this.set('legs'); this.out = [0, 0, 0, 0]; au.fx('klaxon'); ui.big('LANDING LEGS!', 'Everybody PULL!', 2.8, '#ff8a3d'); ui.say('land2', { now: true }); const t0 = this.t; yield () => this.out.every(Boolean) || this.t - t0 > 6.5; yield () => this.D <= .5; this.set('down'); const n = this.out.filter(Boolean).length, W = k.world;
    k.mixTo = 1; au.fx('steam'); for (let u = 0; u < 1; u += 1 / 40) { this.high = lerp(8, 0, smooth(0, 1, u)); yield .05; } this.high = 0; this.thud = 1; au.fx('thump'); st.hit(.9);
    if (n < 4) { for (const h of [3.2, 1.8, .8]) { au.fx('boing2'); for (let u = 0; u < 1; u += .06) { this.high = Math.sin(u * Math.PI) * h; W.shipG.rotation.z = Math.sin(u * 6.28) * .05 * h; W.shipG.rotation.x = Math.sin(u * 6.28 + 1) * .03 * h; yield .035; } this.high = 0; st.hit(.5); au.fx('clunk'); } W.shipG.rotation.set(0, 0, 0); this.lift = 1; }
    this.burn = 0; W.burn = 0; ui.say(n === 4 ? 'land3' : 'land4'); if (n === 4) { ui.big('PERFECT LANDING!', '', 2.2, '#8dff7a'); au.fx('tada'); g.mend(6); } else ui.big('BOING!', '', 2, '#ff9ae0'); yield 1; au.fx('steam'); for (let u = 0; u <= 1; u += .05) { k.ramp(smooth(0, 1, u)); yield .035; } k.ramp(1); au.fx('clunk'); yield () => !ui.talking || k.mix > .99; yield .4; g.go('planet');
  }
  place(dt) {
    const { k, o } = this, W = k.world, S = W.shipG, d = this.D, near = 1 - smooth(20, 190, d), f = 1 - near, y = d > .5 ? lerp(8, this.base(d) + o.y, smooth(0, 120, d)) : this.high; S.position.set(d, y, -o.x * f); if (d > .5) S.rotation.set(-o.vx * .02 * f, 0, (.13 * f + o.vy * .012 * f), 'YXZ');
    const c = k.shot; c.p = [d + lerp(34, 38, near), y + 11 + near * 6, -o.x * f * .72 + near * 16]; c.l = [d - lerp(30, 0, near), y - 5 * f - near * 2, -o.x * f * .9]; c.fov = 52; c.roll = -o.vx * .006 * f; W.hull.legs.forEach((l, i) => { const v = this.lift ? 1 : this.out[i]; l.visible = v > 0 || l.scale.y > .05; l.scale.y = damp(l.scale.y, v ? 1 : .01, 11, dt); });
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { g, au, st, k, o } = this, W = k.world, on = g.on, fly = this.phase === 'fly', high = smooth(620, 860, this.D); let x = 0, y = 0; for (const p of on) { x += p.x; y += p.y; } if (on.length) { x /= on.length; y /= on.length; } if (on.length === 1 || this.D < 900) { const h = this.hoops.find(h => h.on); if (h && fly) { x += clamp((h.x - o.x) * .02, -.3, .3) * (on.length === 1 ? 1 : .6); y += clamp((h.y - o.y) * .03, -.3, .3); } } if (!fly) { x = -o.x * .03; y = -o.y * .03; }
    o.vx = damp(o.vx, clamp(x, -1, 1) * 24, 3.4, dt); o.vy = damp(o.vy, clamp(y, -1, 1) * 15, 3.4, dt); o.x = clamp(o.x + o.vx * dt, -36, 36); o.y = clamp(o.y + o.vy * dt, -15, 18); const v = this.D > 210 ? 41 : lerp(8.5, 41, smooth(0, 210, this.D)); this.v = damp(this.v, v, 2, dt); this.D = Math.max(0, this.D - this.v * dt * (this.D > .5 ? 1 : 0)); if (this.D < .5) this.D = 0;
    for (const h of this.hoops) { if (!h.on) { h.m.scale.multiplyScalar(1 + dt * 3); h.m.material.opacity = Math.max(0, h.m.material.opacity - dt * 2.4); if (h.m.material.opacity <= 0) h.m.visible = false; continue; } h.m.rotation.x = this.t * .6; if (this.D <= h.d) { h.on = false; if (Math.hypot(h.x - o.x, h.y - o.y) < R + 1.5) { au.fx('ring', this.row); this.row++; this.hits++; const c = rgb('#ffe27a'); k.things.fx.glow.burst(40, () => ({ x: h.d, y: h.m.position.y + (Math.random() - .5) * 18, z: h.m.position.z + (Math.random() - .5) * 18, vx: 20 + Math.random() * 20, life: .9, s: 1.6, s2: .1, ...c })); if (this.row > 2) this.ui.big(`${this.row} in a row!`, '', 1.1, '#ffe14a'); } else { this.row = 0; h.m.material.color.set('#8a94c8'); } } }
    this.place(dt); st.shake = damp(st.shake, high * 1.3 + (this.D > 0 ? .12 : this.high > .3 ? .3 : 0), 3, dt); W.burn = damp(W.burn || 0, this.D > 210 ? .55 : this.high > .02 || this.D > 0 ? .9 : 0, 3, dt); const S = W.shipG.position, F = k.scene.fog; F.near = lerp(500, 60, high); F.far = lerp(1700, 1000, high); this.hot.position.set(S.x - 13, S.y - 1.5, S.z); W.high = high; this.hot.material.opacity = high * .55 * (.85 + Math.sin(this.t * 31) * .15); au.loop('rumble', high * .4 + (this.D === 0 && this.high > .05 ? .35 : .06)); au.loop('wind', .09, 1.4);
    const G = k.things.fx, q = () => Math.random() - .5; if (high > .05) { // the air catches fire around the nose and streams past
      for (let i = 0; i < 3; i++) if (Math.random() < high * .8) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 11, y: S.y - 1 + Math.sin(a) * 4, z: S.z + Math.cos(a) * 5.5, vx: 48 + Math.random() * 26, vy: Math.sin(a) * 7, vz: Math.cos(a) * 9, fx: FIRE, life: .34 + Math.random() * .22, s: 3, s2: 5.5, a: .85 * high, ...rgb(i ? '#ff6a1c' : '#ff9a3a') }); }
      for (let i = 0; i < 3; i++) if (Math.random() < high) { const a = Math.random() * 6.28; G.glow.emit({ x: S.x - 12, y: S.y - 1 + Math.sin(a) * 6, z: S.z + Math.cos(a) * 8, vx: 95 + Math.random() * 60, vy: Math.sin(a) * 9, vz: Math.cos(a) * 11, fx: SPARK, len: .055, life: .42, s: .34, s2: .1, ...rgb('#ffb45a') }); }
    } if (this.D > 170 && Math.random() < dt * (10 + high * 26)) G.smoke.emit({ x: S.x - 190, y: S.y + q() * 60 - 10, z: S.z + (q() < 0 ? -1 : 1) * (22 + Math.random() * 90), fx: CLOUD, life: 5.5, s: 30 + Math.random() * 26, s2: 58, a: .8, ...this.white });
    if (this.D === 0 && this.high > .05 && this.high < 7.5) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; G.smoke.emit({ x: Math.cos(a) * 7, y: .4, z: Math.sin(a) * 4, vx: Math.cos(a) * 17, vz: Math.sin(a) * 15, vy: 1 + Math.random() * 2, drag: 1.3, life: 1.3, s: 1.6, s2: 5, a: .5, r: .95, gr: .98, b: 1 }); }
  }
}
