// Practice at the space camp: every player learns to walk, look, jump and blow bubbles, each at their own speed. Nothing can go wrong here.
import * as THREE from 'three';
import { Walkabout } from './walkabout.js';
import { theCamp } from './lobby.js';
import { Things } from '../things.js';
import { Yard, COURSE, LESSONS } from '../yard.js';
import { TOOLS } from '../people.js';
import { damp, hyp, r2, turn, clamp } from '../util.js';

const BUB = TOOLS.indexOf('bub'), DONE = COURSE.length, SPOT = [[4.5, 19], [4, 9.5], [4.6, -1.5], [-.9, -21], [-1, -38]];
export class Training extends Walkabout {
  enter() {
    const { st, ui, au, g } = this; this.noCap = true; this.place = 'camp'; const c = this.camp = theCamp(st); c.crew([null, null, null, null]); this.botAt = c.bot.root.position.clone(); this.botR = c.bot.root.rotation.y; this.yard = new Yard(c); this.k = new Things(c.scene); this.k.ground = (x, z) => this.yard.ground(x, z); this.k.crew(g.look()); this.said = {}; this.eye = null; this.over = 0; this.shots = [];
    const cam = this.cam = new THREE.PerspectiveCamera(42, st.w / st.h, .3, 5000); st.custom = { scene: c.scene, cam, tick: dt => { c.tick(dt); this.yard.tick(dt); this.k.tick(dt, st.h * st.d); this.film(dt); } }; this.bot(0, 1); au.play('camp'); ui.fade(false, .5); this.start(); this.film(0);
  }
  leave() { this.walking = false; this.yard.free(); this.k.root.removeFromParent(); const b = this.camp.bot.root; b.position.copy(this.botAt); b.rotation.y = this.botR; this.camp.bs.position.set(4.5, .03, .6); this.camp.botO = {}; this.st.custom = null; }
  view() { return this.k; }
  ground(x, z) { return this.yard.ground(x, z); }
  home(p) { return { x: (p.slot - 1.5) * 1.7, z: 25.5, a: 0 }; }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.k.crew(this.g.look()); }
  // Robin walks ahead to the next lesson
  bot(i, now) { const [x, z] = SPOT[i], b = this.camp.bot.root; this.botTo = [x, z]; if (now) b.position.set(x, this.ground(x, z), z); }
  env() { const on = this.g.on; return { c: this.g.crew.map(p => p?.st.n || 0), i: '⭐', go: this.late ? 1 : 0, n: '' + on.reduce((a, p) => a + (p.st.n || 0), 0) }; }
  skip() { this.finish(); }
  input(p, [k, a]) { if (!this.walking || k !== 'u' || !a) return; if ((p.st.n || 0) >= DONE && this.late && hyp(p.pos.x - 1.5, p.pos.z + 41) < 7) this.finish(); else if (p.tool !== BUB) { p.wave = 1.6; this.au.fx('tick'); } }
  finish() { if (this.over) return; this.over = 1; this.run((function* () { const { g, ui, au } = this; try { localStorage.setItem('fsc-trained', '1'); } catch {} g.practice = false; au.fx('tada'); ui.big('TRAINING COMPLETE!', 'You are real astronauts now', 3, '#8dff7a'); ui.say('train6', { now: true }); for (const p of this.crew) this.fx('glitter', p.pos.x, p.pos.z); yield 3.6; ui.fade(true, .5); yield .55; const s = g.save; g.go(s.stop > 1 || s.seen ? 'map' : 'intro', { trained: true }); ui.fade(false, .5); }).call(this)); }
  next(p) {
    const s = p.st, c = COURSE[s.n || 0], [k, x, z, l] = c; s.n = (s.n || 0) + 1; s.look = 0; this.au.fx('drop', s.n % 8); this.fx(k === 'pop' ? 'poof' : 'glitter', x, z, this.ground(x, z) + (k === 'hop' ? 1 : 0)); const q = COURSE[s.n]; if (k === 'end') { this.au.fx('join', p.slot); this.shout(p, 'YOU PASSED!', 'Space cadet ' + p.name); this.ui.big(`${p.name} passed!`, 'Space cadet', 2.2, p.color); this.at ??= this.t; }
    else if (q[3] !== l) { this.au.fx('ok'); this.shout(p, ['GOOD WALKING!', 'SHARP EYES!', 'WHAT A JUMP!', 'BUBBLE MASTER!'][l], LESSONS[q[3]][1]); if (q[3] === 3) p.tool = BUB; }
  }
  tick(dt) {
    super.tick(dt); if (!this.walking || this.g.scene !== this) return; const on = this.g.on, { ui } = this, best = Math.max(0, ...on.map(p => p.st.n || 0)), last = Math.min(DONE, ...on.map(p => p.st.n || 0)), les = n => COURSE[Math.min(n, DONE - 1)][3];
    if (!this.said[les(best)]) { const i = les(best); this.said[i] = 1; ui.say('train' + (i + 1)); } this.bot(les(last)); this.yard.n = on.map(p => p.st.n || 0);
    for (const p of this.crew) {
      const s = p.st, c = COURSE[s.n || 0], P = p.pos; s.gun = Math.max(0, (s.gun || 0) - dt); if (p.tool === BUB && this.using(p) && !s.gun) { s.gun = .24; this.au.fx('tick'); this.shots.push({ p, t: this.add('shot', P.x - Math.sin(P.a) * .7, P.z - Math.cos(P.a) * .7, { y: P.y + .95, a: P.a }), age: 0 }); } if (!c || this.over) continue; const [k, x, z] = c, d = hyp(P.x - x, P.z - z);
      if (k === 'star' ? d < 1.3 : k === 'hop' ? d < 1.5 && P.y - this.ground(P.x, P.z) > .3 : k === 'end' ? P.z < -39.5 : 0) this.next(p); else if (k === 'find') { s.look = Math.abs(turn(P.a, Math.atan2(P.x - x, P.z - z))) < .3 ? (s.look || 0) + dt : 0; if (s.look > .3) this.next(p); }
    }
    this.shots = this.shots.filter(({ p, t }, i) => { const q = this.shots[i]; q.age += dt; t.x -= Math.sin(t.a) * 13 * dt; t.z -= Math.cos(t.a) * 13 * dt; const c = COURSE[p.st.n || 0]; if (c?.[0] === 'pop' && hyp(t.x - c[1], t.z - c[2]) < 1.25) { this.gone(t); this.next(p); return false; } if (q.age > .95) { this.gone(t); return false; } return true; });
    ui.todo(on.map(p => { const n = p.st.n || 0; return [['🔴', '🔵', '🟢', '🟡'][p.slot], n >= DONE ? 'Passed!' : LESSONS[les(n)].join(' '), n >= DONE]; }));
    if (on.length && last >= DONE) this.finish(); this.late = this.at !== undefined && this.t - this.at > 60;
    const b = this.camp.bot.root, [x, z] = this.botTo, dx = x - b.position.x, dz = z - b.position.z, d = hyp(dx, dz), v = Math.min(1, d * 1.2) * 4.2; if (d > .15) { b.position.x += dx / d * v * dt; b.position.z += dz / d * v * dt; b.position.y = this.ground(b.position.x, b.position.z); } b.rotation.y += turn(b.rotation.y, d > .6 ? Math.atan2(-dx, -dz) : Math.PI) * Math.min(1, dt * 6); this.camp.botO = { v: d > .3 ? v : 0, point: d < .6 && ui.talking ? 1 : 0, talk: ui.talking }; this.camp.bs.position.set(b.position.x, b.position.y + .03, b.position.z);
  }
  // the camera keeps everybody in the picture, looking toward the ship
  film(dt) {
    const L = this.crew.length ? this.crew.map(p => p.pos) : [{ x: 0, z: 25 }], x0 = Math.min(...L.map(p => p.x)), x1 = Math.max(...L.map(p => p.x)), z0 = Math.min(...L.map(p => p.z)), z1 = Math.max(...L.map(p => p.z)), s = Math.max((x1 - x0) * .8, z1 - z0), to = [(x0 + x1) / 2, 4.2 + s * .42, z1 + 8.5 + s * .12, (z0 * .6 + z1 * .4) - 3], E = this.eye ||= to.slice(); to.forEach((v, i) => E[i] = damp(E[i], v, 2.2, dt)); this.cam.position.set(E[0] * .8, E[1], E[2]); this.cam.lookAt(E[0], 1.6 + clamp(4 - s * .2, 0, 2.2) * .5, E[3]);
  }
}
