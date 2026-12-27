// The flight to the next world: gold rings, rocks, a sleeping whale, a song, and then the Big One.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Field } from './field.js';
import { BigOne } from './bigone.js';
import { makePlanet } from '../space.js';
import { worldOf } from '../worlds.js';
import { rgb } from '../mats.js';
import { clamp, damp, lerp, smooth, TAU } from '../util.js';

const PADS = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'], GAP = 88;
export class Flight extends Scene {
  enter() {
    const { g, st, ui, au } = this, w = this.w = worldOf(g.save); g.sit(); ui.hull(g.save.hull); st.setSky(w.sky || 'drift'); st.dim = 1; this.f = new Field(this); const n = g.on.length; this.a = Math.random() * 6; this.T = 0; this.long = n === 1 ? 50 : 60; this.nextRing = 760; this.nextRock = 700; this.nextGiant = 1650 + Math.random() * 200; this.seen = {};
    this.dest = makePlanet(w.look, { segs: 72 }); this.dest.position.set(0, 14, -3600); this.dest.scale.setScalar(26); st.space.add(this.dest); this.grow = 0; Object.assign(st.screens.info, { trip: 0, look: w.look, name: w.name, stop: g.save.stop, tubes: g.save.tubes });
    const f = this.f; f.soft = [.58, .7, .82, .92, 1][clamp(g.save.stop, 1, 5) - 1]; f.tips = { pilot: 'Fly through the gold rings', gun: n === 1 ? '' : 'Aim, then hold FIRE', eng: 'SHIELD when something gets close', nav: 'Tap the dots to help the Gunner' }; f.onCrash = o => { this.hits = (this.hits || 0) + 1; if (g.save.hull < 30 && !this.seen.low) { this.seen.low = 1; ui.say('fly_low'); } else if (this.hits === 1 && !ui.talking) ui.say('fly_hit'); }; this.run(this.story());
  }
  leave() { this.f.free(); this.boss?.free(); this.dest.removeFromParent(); this.st.screens.info.trip = null; this.st.screens.info.heat = this.st.screens.info.shield = null; }
  crewChanged() { this.g.sit(); }
  phone(p) { return ['seat', { ctl: this.f.controls(p), title: this.f.title(p) }]; }
  hud(p) { return this.f.hud(p); }
  input(p, m) { this.f.input(p, m); }
  // jump ahead: to the Big One, then to the end of it
  skip() { if (this.boss) { if (this.boss.state === 'fight') this.boss.die(); } else this.T = Math.max(this.T, this.long); }
  path(d) { return { x: 17 * Math.sin(d / 170 + this.a) + 6 * Math.sin(d / 71), y: 6.5 * Math.sin(d / 130 + this.a * 2) + 2.5 * Math.sin(d / 57) }; }
  *story() {
    const { st, ui, au, g, f } = this, n = g.on.length; au.play('flight'); au.fx('unwarp'); st.warp = 1; f.safe = true; ui.flash('#cfe6ff', .8); this.run((function* () { for (let u = 0; u < 1; u += .03) { st.warp = 1 - u; yield .03; } st.warp = 0; f.safe = false; })()); yield 1.6; ui.say('fly1'); this.go = true;
    yield () => this.T > 15; if (!ui.talking) ui.say('fly_big'); if (n > 2) { yield () => this.T > 26; this.whale(); } if (n > 3) { yield () => this.T > 37; yield* this.song(); }
    yield () => this.T > this.long; this.go = false; yield () => !f.list.some(o => o.k !== 'whale' && o.z < -40) || this.T > this.long + 6;
    // the Big One
    au.level(2); au.fx('grumble'); st.shake = 1.4; f.guide = null; f.clear(); yield 1.1; st.shake = .4; const b = this.boss = new BigOne(f, n === 1 ? 4 : n === 2 ? 5 : 6, [6, 9, 11, 14][n - 1]); f.tips = { pilot: 'Dodge what it spits!', gun: n === 1 ? '' : 'Shoot the glowing cracks', eng: 'SHIELD when the red ring closes', nav: 'Tap the cracks: double damage!' }; yield 1.5; ui.say('fly_boss'); yield 3; st.shake = 0; ui.big('THE BIG ONE', '', 2.4, '#ff9ae0');
    b.onCrack = k => { if (k) st.cheer = .9; }; let gone = null; b.onGone = ram => { gone = { ram }; }; const t0 = this.t, long = n === 1 ? 62 : 52; yield () => b.state === 'dead' || b.state === 'gone' || this.t - t0 > long; if (b.state === 'fight') { ui.big('HOLD ON!', '', 2, '#ff6b5d'); b.charge(); }
    yield () => gone; f.safe = true; for (const o of f.of('rock')) f.drop(o); if (gone.ram) { ui.say('fly_ram', { now: true }); if (g.hurt(16 * f.soft * (g.save.hull < 40 ? .5 : 1), 1.6)) { g.go('boom'); return; } } else { ui.say('fly_boss2', { now: true }); au.fx('tada'); st.cheer = 3.6; g.mend(8); ui.big('MASHED!', '', 2.6, '#ffe14a'); }
    au.level(1); this.near = true; yield 4.6; yield () => !ui.talking; ui.big(this.w.name, 'dead ahead', 2.4, '#bfeaff'); yield 2.6; g.go('ship');
  }
  whale() { const f = this.f, D = f.dist + 560, p = this.path(D); f.whale(p.x, p.y - 2, { z: -560 }); f.tips.pilot = 'Something is asleep in the way. HONK!'; const back = () => { f.tips.pilot = 'Fly through the gold rings'; }; f.onWake = back; this.run((function* () { yield 9; back(); })()); }
  // somebody out there sings four notes; the Navigator sings them back
  *song() {
    const { f, ui, au, g } = this, seq = Array.from({ length: 4 }, (_, i) => (Math.random() * 4 + i) % 4 | 0); ui.say('fly_call'); const W = this.singer = f.whale(-34, 8, { z: -210, hold: true, asleepSafe: true }); W.asleep = false; for (const e of W.eyes) { e.open.visible = true; e.lid.visible = false; } W.m.rotation.y = .7; W.passed = true; yield 2.2; let ok = false; f.tips.nav = '';
    for (let k = 0; k < 3 && !ok; k++) { f.quiz = 'Listen...'; this.song4 = { seq, got: [], on: -1, turn: false }; yield .5; for (const [i, s] of seq.entries()) { f.show = s; this.song4.on = i; au.fx('beep', s); f.word('♪', W.x + 8, W.y + 10, W.z, PADS[s], 1.6); yield .46; f.show = -1; this.song4.on = -1; yield .13; } f.quiz = 'Your turn!'; const S = this.song4; S.turn = true; f.onPad = i => { au.fx('beep', i); if (S.got.length < 4) S.got.push(i); }; const t0 = this.t; yield () => S.got.length >= 4 || S.got.some((v, i) => v !== seq[i]) || this.t - t0 > 9; f.onPad = null; ok = S.got.length >= 4 && S.got.every((v, i) => v === seq[i]); if (!ok) { au.fx('no'); f.quiz = 'Once more!'; S.bad = true; yield 1; } }
    f.quiz = ''; f.show = -1; if (ok) { au.fx('tada'); ui.say('fly_call2'); f.charge = 100; g.mend(14); const c = rgb('#ff9ad0'); for (let i = 0; i < 50; i++) f.fx.emit({ x: W.x + (Math.random() - .5) * 18, y: W.y + (Math.random() - .5) * 12, z: W.z, vx: 12 + Math.random() * 18, vy: Math.random() * 10 - 4, vz: 60 + Math.random() * 40, life: 2.4, s: 3, s2: .8, ...c }); } this.song4 = null; f.tips.nav = 'Tap the dots to help the Gunner'; W.hold = false; W.vy = 26; W.vx = -24;
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { f, st, g } = this, n = g.on.length; this.boss?.tick(dt); f.tick(dt); if (g.scene !== this) return;
    if (this.go) {
      this.T += dt; const D = f.dist + 640, hard = smooth(6, 50, this.T), ease = g.save.hull < 40 ? 1.7 : 1; f.guide = this.path(f.dist + 24);
      while (D > this.nextRing) { const d = this.nextRing, p = this.path(d), z = f.dist - d, trail = []; for (let i = 1; i < 6; i++) { const q = this.path(d + i * GAP / 6); trail.push([q.x - p.x, q.y - p.y, -i * GAP / 6]); } f.ring(p.x, p.y, { z, trail }); if (this.T > 5 && Math.random() < .2 + hard * .22) f.rock(hard > .5 && Math.random() < .4 ? 1 : 0, p.x + (Math.random() - .5) * 5, p.y + (Math.random() - .5) * 4, { z: z + 30 }); this.nextRing += GAP; }
      while (D > this.nextRock) { const d = this.nextRock, p = this.path(d), z = f.dist - d, close = Math.random() < .42, a = Math.random() * TAU, r = 11 + Math.random() * 8, x = close ? p.x + Math.cos(a) * r : (Math.random() - .5) * 96, y = close ? p.y + Math.sin(a) * r * .7 : (Math.random() - .5) * 46, s = Math.random(); f.rock(s < .55 - hard * .2 ? 0 : s < .9 - hard * .12 ? 1 : 2, x, y, { z, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 3 }); this.nextRock += lerp(n === 1 ? 70 : n === 2 ? 54 : 46, n === 1 ? 48 : n === 2 ? 34 : 28, hard) * (.6 + Math.random() * .8) * ease; }
      if (D > this.nextGiant) { const d = this.nextGiant, p = this.path(d), z = f.dist - d, s = p.x > 0 ? -1 : 1; f.giant(p.x + s * (25 + Math.random() * 3), p.y + (Math.random() - .5) * 8, { z }); this.nextGiant += (n === 1 ? 480 : 360) * (.8 + Math.random() * .5); }
    }
    // the world we are heading for, a little bigger all the time
    this.grow = damp(this.grow, this.near ? 1 : clamp(this.T / this.long, 0, 1) * .4, this.near ? .7 : 2, dt); const P = this.dest, k = lerp(60, 520, this.grow * this.grow); P.scale.setScalar(k); P.position.set(lerp(210, 40, this.grow), lerp(90, 26, this.grow), -2400); P.spin.rotation.y += dt * .03; P.u.t.value = this.t; st.screens.info.trip = clamp(this.boss ? .9 + (this.near ? .1 : 0) : this.T / this.long * .88, 0, 1);
  }
  draw(c, w, h) {
    this.f.draw(c, w, h); const U = h / 720, b = this.boss, S = this.song4;
    if (b && b.state !== 'gone' && b.t > 4) { const L = b.cracks, x0 = w / 2 - (L.length - 1) * 22 * U; L.forEach((o, i) => { const x = x0 + i * 44 * U, y = 86 * U; c.fillStyle = 'rgba(10,14,40,.65)'; c.beginPath(); c.arc(x, y, 18 * U, 0, TAU); c.fill(); if (!o.dead) { c.fillStyle = '#ff7ad0'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 14 * U, -Math.PI / 2, -Math.PI / 2 + TAU * o.hp / o.full); c.fill(); } else { c.strokeStyle = '#8dff7a'; c.lineWidth = 5 * U; c.beginPath(); c.moveTo(x - 7 * U, y); c.lineTo(x - 1 * U, y + 7 * U); c.lineTo(x + 9 * U, y - 7 * U); c.stroke(); } }); }
    if (S) { const x0 = w / 2 - 1.5 * 76 * U, y = 118 * U; c.fillStyle = 'rgba(10,14,40,.7)'; c.beginPath(); c.roundRect(w / 2 - 176 * U, y - 62 * U, 352 * U, 116 * U, 26 * U); c.fill(); c.font = `800 ${21 * U}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(S.turn ? 'Navigator, sing it back!' : 'Listen...', w / 2, y - 36 * U); S.seq.forEach((s, i) => { const x = x0 + i * 76 * U, on = S.on === i, got = S.got[i] !== undefined, col = got ? PADS[S.got[i]] : PADS[s], vis = on || got || (!S.turn && S.on > i); c.globalAlpha = vis ? 1 : .22; c.fillStyle = vis ? col : '#8fa0e0'; c.beginPath(); c.arc(x, y + 12 * U, (on ? 28 : 22) * U, 0, TAU); c.fill(); c.globalAlpha = 1; }); }
  }
}
void THREE;
