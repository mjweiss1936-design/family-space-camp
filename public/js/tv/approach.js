// Coming closer. The planet fills the window, and everyone scans one thing about it, so you know what you are getting into.
import { Scene } from './scene.js';
import { el } from './ui.js';
import { makePlanet } from '../space.js';
import { worldOf } from '../worlds.js';
import { RESOURCES } from '../fittings.js';
import { clamp, damp, lerp } from '../util.js';

export class Approach extends Scene {
  enter() {
    const { g, st, ui } = this, w = this.w = worldOf(g.save), r = RESOURCES[clamp(g.save.stop, 1, 5) - 1]; g.sit(); ui.hull(g.save.hull); st.setSky(w.sky || 'drift'); st.dim = .6; st.speed = 34; this.open = false; this.grow = 0; this.to = .32;
    this.dest = makePlanet(w.look, { segs: 96 }); st.space.add(this.dest); Object.assign(st.screens.info, { trip: .8, look: w.look, name: w.name, stop: g.save.stop, tubes: g.save.tubes, speed: 90 });
    this.scans = [['🌡️', 'Air', w.scan.air], ['⛰️', 'Ground', w.scan.ground], [r.icon, 'What we need', r.name + (w.res ? ', glowing on the ground' : ', frozen in the ice')], ['🐾', 'Life', w.scan.life]].map(([icon, name, text]) => ({ icon, name, text, k: 0 }));
    this.box = el('scan'); ui.layer.append(this.box); for (const s of this.scans) { s.d = el('', `<b>${s.icon}</b><div><u>${s.name}</u><p></p><i><s></s></i></div>`); s.p = s.d.querySelector('p'); s.bar = s.d.querySelector('s'); s.p.textContent = '...'; this.box.append(s.d); } this.run(this.story());
  }
  leave() { this.dest.removeFromParent(); this.st.screens.info.trip = null; }
  crewChanged() { this.g.sit(); }
  // four things to scan, shared out between everyone who is here
  mine(p) { const on = this.g.on, i = on.indexOf(p); return this.scans.filter((s, k) => k % Math.max(1, on.length) === i); }
  phone(p) { if (!this.open) return ['wait', { title: '🪐 Nearly there', text: 'Look at the TV!' }]; const s = this.mine(p).find(s => s.k < 1); return ['wait', s ? { title: `${s.icon} ${s.name}`, text: 'Tap to scan!', btn: ['📡 SCAN!', 'scan'] } : { title: 'Scan complete!', text: 'Look at the TV!', cheer: true }]; }
  input(p, [k, a]) { if (k !== 'tap' || a !== 'scan' || !this.open) return; const s = this.mine(p).find(s => s.k < 1); if (s) { s.k = Math.min(1, s.k + .17); this.au.fx('beep', this.scans.indexOf(s)); } }
  skip() { for (const s of this.scans) s.k = 1; }
  *story() {
    const { ui, au, st, g } = this; ui.fade(true, 0); yield .1; ui.fade(false, .8); au.play('stars'); yield 1; ui.big(this.w.name, 'dead ahead', 2.8, '#bfeaff'); ui.say('near1'); yield 2.2; this.open = true; g.refresh(); yield () => this.scans.every(s => s.k >= 1); this.open = false; g.refresh(); st.cheer = 1.2; yield 1.2; ui.say('near2'); yield () => !ui.talking; this.box.style.opacity = 0; this.to = 1; st.shake = .3; au.fx('whoosh'); yield 2.6; ui.fade(true, .6); yield .65; g.go(g.save.met !== g.save.stop && Math.random() < .8 ? 'meet' : 'descent'); // four times out of five, somebody is in the way
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; this.grow = damp(this.grow, this.to, .8, dt); const P = this.dest, k = lerp(150, 1500, this.grow * this.grow); P.scale.setScalar(k); P.position.set(lerp(190, 0, this.grow), lerp(110, -160, this.grow), -2400); P.spin.rotation.y += dt * .02; P.u.t.value = this.t;
    for (const s of this.scans) { if (this.open) { s.k = Math.min(1, s.k + dt * .035); } s.bar.style.width = s.k * 100 + '%'; if (s.k >= 1 && !s.ok) { s.ok = 1; s.p.textContent = s.text; s.d.className = 'ok'; this.au.fx('ok'); this.g.refresh(); } }
  }
}
