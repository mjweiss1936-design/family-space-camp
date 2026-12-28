// Coming closer: a star, then its solar system flies past, then the world with its moons. Everyone scans one thing about it, so you know what
// you are getting into. The dive into its air comes later, after whoever is parked in front of it (tv/encounter.js).
import { Scene } from './scene.js';
import { el } from './ui.js';
import { Way, Veil, airOf, isMoon, R0 } from './skyway.js';
import { Station } from './station.js';
import { nextFolk } from '../folk.js';
import { worldOf } from '../worlds.js';
import { RESOURCES } from '../fittings.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const LONG = 11.5; export const NEAR = 840;   // seconds from the first star to the world; how close we wait
export class Approach extends Scene {
  enter() {
    const { g, st, ui } = this, w = this.w = worldOf(g.save), r = RESOURCES[clamp(g.save.stop, 1, 5) - 1]; g.sit(); ui.hull(g.save.hull); st.setSky(w.sky || 'drift'); st.dim = .6; st.speed = 20; this.open = false; this.fly = 0; this.rush = 1; this.grow = 0; this.to = 0;
    this.way = new Way(st, w); this.way.from(0, 0, 4e5); if (g.save.met !== g.save.stop && Math.random() < .8) { this.folk = nextFolk(g.save, worldOf(g.save).id); this.way.orbit(new Station(this.folk)); } // four times out of five, somebody lives there Object.assign(st.screens.info, { trip: .8, look: w.look, name: w.name, stop: g.save.stop, tubes: g.save.tubes, speed: 90 });
    this.scans = [['🌡️', 'Air', w.scan.air], ['⛰️', 'Ground', w.scan.ground], [r.icon, 'What we need', r.name + (w.res ? ', glowing on the ground' : ', frozen in the ice')], ['🐾', 'Life', w.scan.life]].map(([icon, name, text]) => ({ icon, name, text, k: 0 }));
    this.box = el('scan'); ui.layer.append(this.box); for (const s of this.scans) { s.d = el('', `<b>${s.icon}</b><div><u>${s.name}</u><p></p><i><s></s></i></div>`); s.p = s.d.querySelector('p'); s.bar = s.d.querySelector('s'); s.p.textContent = '...'; this.box.append(s.d); } this.run(this.story());
  }
  leave() { this.way.free(); this.st.screens.info.trip = null; }
  crewChanged() { this.g.sit(); }
  // four things to scan, shared out between everyone who is here
  mine(p) { const on = this.g.on, i = on.indexOf(p); return this.scans.filter((s, k) => k % Math.max(1, on.length) === i); }
  phone(p) { if (!this.open) return ['wait', { title: '🪐 Nearly there', text: 'Look at the TV!' }]; const s = this.mine(p).find(s => s.k < 1); return ['wait', s ? { title: `${s.icon} ${s.name}`, text: 'Tap to scan!', btn: ['📡 SCAN!', 'scan'] } : { title: 'Scan complete!', text: 'Look at the TV!', cheer: true }]; }
  input(p, [k, a]) { if (k !== 'tap' || a !== 'scan' || !this.open) return; const s = this.mine(p).find(s => s.k < 1); if (s) { s.k = Math.min(1, s.k + .17); this.au.fx('beep', this.scans.indexOf(s)); } }
  skip() { this.rush = 12; for (const s of this.scans) s.k = 1; }
  *story() {
    const { ui, au, st, g, w } = this; ui.fade(true, 0); yield .1; ui.fade(false, .8); au.play('stars'); yield .7; ui.say('star1'); yield () => this.fly > 3.6; au.fx('whoosh'); yield () => this.fly > 5.2; ui.say('star2'); yield () => this.fly > 8.2; au.fx('whoosh'); yield () => this.fly >= LONG - 1.5;
    ui.big(w.name, isMoon(w) ? 'It is a moon!' : 'dead ahead', 2.8, '#bfeaff'); ui.say(isMoon(w) ? 'near_moon' : 'near1'); yield 1.9; this.open = true; g.refresh(); yield () => this.scans.every(s => s.k >= 1); this.open = false; g.refresh(); st.cheer = 1.2; yield 1.2; ui.say(this.folk ? 'near_base' : 'near2'); yield () => !ui.talking; this.box.style.opacity = 0; this.to = 1; st.shake = .3; au.fx('whoosh'); yield 2.4;
    if (this.folk) { ui.fade(true, .6); yield .65; g.go('meet', { folk: this.folk.id }); } else g.go('dive', { on: true });
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { way, st } = this; this.fly = Math.min(LONG, this.fly + dt * this.rush); this.grow = damp(this.grow, this.to, 1.5, dt); way.tick(dt);
    // slowly toward the star, then past it and through its planets, then slower and slower toward the world
    const u = this.fly, z = u < 5 ? 4e5 * Math.pow(6200 / 4e5, smooth(.4, 5, u)) : 6200 - 8600 * smooth(4.6, LONG - .6, u) + 8600 * smooth(4.6, LONG - .6, 5), k = smooth(4.2, LONG - 1, u), d = lerp(1400, NEAR, this.grow), end = smooth(LONG - 3.4, LONG, u); if (u < LONG) way.from(lerp(-460 * smooth(5, 8, u), -250 - 60, end), lerp(70 * k, 60 - 30, end), lerp(z, -3600 + 1400, end)); else way.close(d, 60 * (1 - this.grow), 30 * (1 - this.grow));
    const v = u > 3 && u < LONG ? Math.sin(Math.PI * (u - 3) / (LONG - 3)) : 0; st.speed = 20 + v * 420 + this.to * (1 - this.grow) * 120; st.shake = damp(st.shake, v * .35, 3, dt); st.screens.info.speed = Math.round(90 + v * 180); st.tilt.z = Math.sin(k * Math.PI * 2) * -.07;
    for (const s of this.scans) { if (this.open) { s.k = Math.min(1, s.k + dt * .035); } s.bar.style.width = s.k * 100 + '%'; if (s.k >= 1 && !s.ok) { s.ok = 1; s.p.textContent = s.text; s.d.className = 'ok'; this.au.fx('ok'); this.g.refresh(); } }
  }
}

// Into the air: the world gets bigger and bigger, the nose begins to glow, and then the window is all white (or gray, or yellow). The landing begins inside that
export class Dive extends Scene {
  enter() {
    const { g, st, ui, data } = this, w = this.w = worldOf(g.save); g.sit(); ui.hull(g.save.hull); st.setSky(w.sky || 'drift'); st.dim = .4; this.way = new Way(st, w, true); this.way.close(NEAR); this.veil = new Veil(st.space, airOf(w)); this.veil.set(0); Object.assign(st.screens.info, { trip: .95, look: w.look, name: w.name, stop: g.save.stop, tubes: g.save.tubes, speed: 90 }); if (!data?.on) ui.fade(true, 0); this.run(this.story());
  }
  leave() { this.way.free(); this.veil.free(); this.st.screens.info.trip = null; this.au.loop('rumble', 0); }
  crewChanged() { this.g.sit(); }
  phone() { return ['wait', { title: '🔥 Hold on tight!', text: 'We are going in!' }]; }
  skip() { this.g.go('descent'); }
  *story() { const { ui, au } = this; yield .05; ui.fade(false, .5); au.fx('whoosh'); yield .4; ui.big('GOING IN!', 'Hold on tight', 2.2, '#ffb45a'); ui.say('dive1'); yield () => this.t > DIVE + .35; this.g.go('descent'); }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, t } = this, u = clamp(t / DIVE, 0, 1), h = lerp(NEAR - R0, 9, 1 - (1 - u * u) ** 1.4), hot = smooth(.5, .82, u); this.way.tick(dt); this.way.close(R0 + h, 0, -R0 * .5 * smooth(.35, 1, u)); this.veil.tick(dt); this.veil.set(smooth(.7, .97, u), hot * .95); st.speed = 60 + u * 500; st.shake = .1 + hot * 1.3; st.flash(u > .86 ? airOf(this.w) : '#ff8a3a', hot * .2); this.au.loop('rumble', hot * .5); st.screens.info.speed = Math.round(90 + u * 200);
  }
}
const DIVE = 5.4;
