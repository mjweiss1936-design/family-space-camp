// Three worlds hang in the window. Everyone can point at one; the Captain decides. Then: hyperspace.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { makePlanet } from '../space.js';
import { WORLD_LIST } from '../worlds.js';
import { SLOT_COLORS } from '../people.js';
import { el } from './ui.js';
import { clamp, damp, smooth, pick, TAU } from '../util.js';

const X = [-132, 0, 132], R = 36, Z = -300;
export class StarMap extends Scene {
  enter() {
    const { g, st, ui, au } = this; g.sit(); g.store(); st.setSky('home'); st.speed = 12; au.play('stars'); ui.hull(g.save.hull); g.save.tubes.forEach((v, i) => st.fit.fill(i, v, true)); Object.assign(st.screens.info, { trip: null, name: '', stop: g.save.stop, tubes: g.save.tubes, hull: g.save.hull, speed: 20 });
    this.votes = {}; this.choice = -1; this.left = 26; this.open = false; this.box = el('stops'); ui.layer.append(this.box);
    this.balls = WORLD_LIST.map((w, i) => { const p = makePlanet(w.look, { segs: 72 }); p.position.set(X[i], 4, Z); p.scale.setScalar(.001); st.space.add(p); const d = el('', `<b></b><span></span><p></p>`); d.querySelector('b').textContent = w.name; d.querySelector('span').textContent = w.note; d.style.opacity = 0; d.style.transition = 'opacity .5s'; this.box.append(d); return { p, d, k: 0, want: 0, x: X[i], dots: d.querySelector('p') }; }); this.run(this.story());
  }
  leave() { for (const b of this.balls) b.p.removeFromParent(); }
  crewChanged() { this.g.sit(); }
  get cap() { return this.g.crew[this.g.capSlot]; }
  phone(p) { return this.open ? ['choose', { worlds: WORLD_LIST.map(({ name, note, look }) => ({ name, note, look })), pick: this.choice >= 0 ? this.choice : undefined }] : ['wait', { title: p.slot === this.g.capSlot ? '🎩 You are the Captain!' : '🗺️ Star map', text: this.choice >= 0 ? 'Hold on tight!' : 'Look at the TV!' }]; }
  input(p, [k, i]) { if (k !== 'pick' || !this.open || !(i >= 0 && i < 3)) return; if (this.votes[p.slot] !== i) this.au.fx('tick'); this.votes[p.slot] = i; if (p === this.cap) { this.choose(i); } }
  choose(i) { if (this.choice === i) return; this.choice = i; this.sure = 1.1; this.au.fx('ok'); this.g.refresh(); }
  skip() { if (this.open && this.choice < 0) this.choose(Math.random() * 3 | 0); }
  *story() {
    const { st, ui, au, g } = this; yield .5; const c = this.cap; ui.say('map1'); if (c) ui.big(`${c.name} is Captain!`, '', 2.6, c.color); st.cheer = 0; for (const b of this.balls) { yield .38; b.want = 1; b.d.style.opacity = 1; au.fx('pop'); } yield .5; this.open = true; g.refresh();
    yield () => (this.choice >= 0 && this.sure <= 0) || this.left <= 0; if (this.choice < 0) { const v = Object.values(this.votes); this.choice = v.length ? pick(v) : Math.random() * 3 | 0; } this.open = false; const w = WORLD_LIST[this.choice]; g.save.world = w.id; g.store(); g.refresh(); au.fx('tada'); Object.assign(st.screens.info, { name: w.name, look: w.look });
    this.balls.forEach((b, i) => { if (i === this.choice) { b.want = 1.55; b.go = true; } else { b.want = 0; } b.d.style.opacity = i === this.choice ? 1 : 0; b.d.className = i === this.choice ? 'pick' : ''; }); st.cheer = 1.6; yield 1.5; ui.say('map2'); yield () => !ui.talking;
    // hyperspace
    for (const b of this.balls) b.d.style.opacity = 0; au.play(''); au.fx('warp'); this.warping = 0; yield 1.72; ui.flash('#e8f4ff', .7); for (const b of this.balls) b.p.visible = false; st.hit(1.1); yield 2.1; g.go('flight');
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st } = this; if (this.open) this.left -= dt; this.sure = (this.sure ?? 0) - dt;
    if (this.warping !== undefined) { this.warping += dt; const u = this.warping; st.warp = smooth(0, 1.7, u) ** 3; st.speed = 12 + st.warp * 1500; st.shake = .3 + st.warp * 1.3; st.screens.info.speed = 20 + st.warp * 300; }
    this.balls.forEach((b, i) => { b.k = damp(b.k, b.want, b.want ? 5 : 7, dt); const on = this.choice === i, grow = b.k * (on && this.open ? 1.12 : 1); b.p.scale.setScalar(Math.max(.001, R * grow * (1 + (on && this.open ? Math.sin(this.t * 9) * .02 : 0)) * (this.warping > 1.2 ? Math.max(.02, 1 - (this.warping - 1.2) * 1.7) : 1))); if (b.go) { b.p.position.x = damp(b.p.position.x, 0, 3, dt); b.p.position.y = damp(b.p.position.y, 2, 3, dt); } b.p.spin.rotation.y += dt * .12; b.p.u.t.value = this.t;
      V.set(b.p.position.x, b.p.position.y - R * b.k - 5, Z).project(st.eye); b.d.style.left = (V.x * .5 + .5) * 100 + '%'; b.d.style.top = (.5 - V.y * .5) * 100 + '%'; const dots = Object.entries(this.votes).filter(([, v]) => v === i).map(([s]) => s).join(''); if (b.key !== dots) { b.key = dots; b.dots.innerHTML = [...dots].map(s => `<i style="background:${SLOT_COLORS[s]}"></i>`).join(''); } });
  }
  // dotted courses from the ship to each world
  draw(c, w, h) {
    if (this.warping !== undefined) return; const U = h / 720; for (const [i, b] of this.balls.entries()) { if (b.k < .1 || b.go) continue; V.set(b.p.position.x, b.p.position.y - R * b.k * .4, Z).project(this.st.eye); const x = (V.x * .5 + .5) * w, y = (.5 - V.y * .5) * h, on = this.choice === i; c.strokeStyle = on ? '#ffe14a' : 'rgba(190,220,255,.55)'; c.lineWidth = (on ? 6 : 3.5) * U; c.lineCap = 'round'; V.set(b.p.position.x, b.p.position.y, Z).project(this.st.eye); const cx = (V.x * .5 + .5) * w, cy = (.5 - V.y * .5) * h, r = R * b.k / 156 * h * .5 + 13 * U; c.setLineDash([2 * U, 14 * U]); c.lineDashOffset = -this.t * 30 * U; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); void x; void y; }
    c.setLineDash([]); if (this.open && this.left < 9.9 && this.choice < 0) { c.font = `900 ${44 * U}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#0b1236'; c.lineWidth = 10 * U; const s = String(Math.max(1, Math.ceil(clamp(this.left, 0, 9)))); c.strokeText(s, w / 2, 120 * U); c.fillText(s, w / 2, 120 * U); }
  }
}
const V = new THREE.Vector3();
