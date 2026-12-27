// A picture of the Milky Way with the worlds you can reach. Everyone can point at one; the Captain decides. Then the picture zooms in, and off you go.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { Galaxy, HOME } from './galaxy.js';
import { makePlanet } from '../space.js';
import { WORLD_LIST, worldsFor } from '../worlds.js';
import { SLOT_COLORS } from '../people.js';
import { RESOURCES } from '../fittings.js';
import { QUESTS } from './quests.js';
import { el } from './ui.js';
import { damp, smooth, pick, TAU } from '../util.js';

const AT = n => n === 1 ? [[0, -18]] : n === 2 ? [[-52, -8], [52, -8]] : [[-66, -4], [10, -46], [72, 6]], UP = 15, R = 9, V = new THREE.Vector3();
// faint, faraway stars all around the picture
const stars = () => { const n = 1500, P = new Float32Array(n * 3), C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, y = Math.random() * 2 - 1, q = Math.sqrt(1 - y * y), k = .15 + Math.random() ** 3 * .85; P.set([Math.cos(a) * q * 700, y * 700, Math.sin(a) * q * 700], i * 3); C.set([k, k * (.86 + Math.random() * .14), k], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false })); };
export class StarMap extends Scene {
  enter() {
    const { g, st, ui, au } = this; g.sit(); g.store(); st.setSky('home'); st.speed = 12; au.play('stars'); ui.hull(g.save.hull); g.save.tubes.forEach((v, i) => st.fit.fill(i, v, true)); Object.assign(st.screens.info, { trip: null, name: '', stop: g.save.stop, tubes: g.save.tubes, hull: g.save.hull, speed: 20 });
    this.votes = {}; this.choice = -1; this.left = 30; this.open = false; this.box = el('stops'); ui.layer.append(this.box);
    const S = this.S = new THREE.Scene(); S.background = new THREE.Color('#010208'); S.add(stars()); S.environment = st.space.environment; S.environmentIntensity = .7; S.add(new THREE.HemisphereLight('#cfe0ff', '#20204a', .8)); const sun = new THREE.DirectionalLight('#fff1da', 2.6); sun.position.set(-.5, .8, .6); S.add(sun); this.gal = new Galaxy(); S.add(this.gal.root); this.rig = new Rig(st, S, { space: true, near: .5, far: 1200, sway: 0 });
    this.worlds = worldsFor(g.save); if (!this.worlds.length) this.worlds = WORLD_LIST.slice(0, 3);
    this.balls = this.worlds.map((w, i) => {
      const p = makePlanet(w.look, { segs: 72 }), [x, z] = AT(this.worlds.length)[i]; p.position.set(x, UP, z); p.scale.setScalar(.001); S.add(p); const line = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, UP, 6), new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: .75, depthWrite: false })); line.position.set(x, UP / 2, z); line.visible = false; S.add(line);
      const d = el('', '<b></b><span></span><p></p>'); d.querySelector('b').textContent = w.name; d.querySelector('span').textContent = w.note; { const q = QUESTS[w.quest] || QUESTS.collect, m = el('job'); m.textContent = `${q.icon || RESOURCES[w.res].icon} ${q.name}`; d.querySelector('p').before(m); } d.style.opacity = 0; d.style.transition = 'opacity .5s'; this.box.append(d); return { p, d, line, k: 0, want: 0, dots: d.querySelector('p') };
    });
    this.here = el('', '<span>You are here</span>'); this.here.style.opacity = 0; this.here.style.transition = 'opacity .5s'; this.box.append(this.here); this.run(this.story());
  }
  leave() { for (const b of this.balls) b.p.removeFromParent(); this.st.custom = null; this.st.zWas = -1; }
  crewChanged() { this.g.sit(); }
  get cap() { return this.g.crew[this.g.capSlot]; }
  phone(p) { return this.open ? ['choose', { worlds: this.worlds.map(({ name, look, quest, res }) => ({ name, look, note: `${QUESTS[quest]?.icon || RESOURCES[res].icon} ${(QUESTS[quest] || QUESTS.collect).name}` })), pick: this.choice >= 0 ? this.choice : undefined }] : ['wait', { title: p.slot === this.g.capSlot ? '🎩 You are the Captain!' : '🌌 The Milky Way', text: this.choice >= 0 ? 'Hold on tight!' : 'Look at the TV!' }]; }
  input(p, [k, i]) { if (k !== 'pick' || !this.open || !(i >= 0 && i < this.worlds.length)) return; if (this.votes[p.slot] !== i) this.au.fx('tick'); this.votes[p.slot] = i; if (p === this.cap) this.choose(i); }
  choose(i) { if (this.choice === i) return; this.choice = i; this.sure = 1.1; this.au.fx('ok'); this.g.refresh(); }
  skip() { if (this.open && this.choice < 0) this.choose(Math.random() * this.worlds.length | 0); }
  *story() {
    const { st, ui, au, g, rig } = this; yield .4; const c = this.cap; if (c) ui.big(`${c.name} is Captain!`, '', 2.2, c.color); yield 2.2;
    ui.fade(true, .5); yield .55; st.custom = rig.cut([0, 150, 175], [0, 0, 10], 46).glide([0, 88, 128], [0, 2, 8], 46, 4); st.look.mood(); this.map = true; ui.fade(false, .8); ui.say('map1'); yield 2.4; this.here.style.opacity = 1; au.fx('beep', 2); yield .8;
    for (const b of this.balls) { yield .45; b.want = 1; b.line.visible = true; b.d.style.opacity = 1; au.fx('pop'); } yield .5; this.open = true; g.refresh();
    yield () => (this.choice >= 0 && this.sure <= 0) || this.left <= 0; if (this.choice < 0) { const v = Object.values(this.votes); this.choice = v.length ? pick(v) : Math.random() * this.worlds.length | 0; } this.open = false; const w = this.worlds[this.choice], B = this.balls[this.choice]; g.save.world = w.id; g.store(); g.refresh(); au.fx('tada'); Object.assign(st.screens.info, { name: w.name, look: w.look });
    // the picture zooms in on it
    this.here.style.opacity = 0; for (const b of this.balls) { if (b !== B) b.want = 0; b.line.visible = false; b.d.style.opacity = b === B ? 1 : 0; } B.d.className = 'pick'; st.cheer = 1.6; const q = B.p.position; au.fx('whoosh'); rig.glide([q.x + 2, q.y + 5, q.z + 30], [q.x, q.y - 1, q.z], 46, 2.4); yield 2.6; ui.say('map2'); yield () => !ui.talking;
    // back on the bridge, nothing ahead but stars: off we go
    B.d.style.opacity = 0; ui.fade(true, .4); yield .45; this.map = false; st.custom = null; st.zWas = -1; B.p.visible = false; /* it is far too far away to see */ ui.fade(false, .5); au.play(''); yield .5; au.fx('warp'); this.warping = 0; yield 1.72; ui.flash('#e8f4ff', .35); st.hit(1.1); yield 1.9; const again = g.save.retry; g.save.retry = 0; g.store(); g.go(again ? 'approach' : 'voyage'); // after a failed mission, straight back to it
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st } = this; if (this.open) this.left -= dt; this.sure = (this.sure ?? 0) - dt; this.gal.tick(dt);
    if (this.warping !== undefined) { this.warping += dt; const u = this.warping; st.warp = smooth(0, 1.7, u) ** 3; st.speed = 12 + st.warp * 1500; st.shake = .3 + st.warp * 1.3; st.screens.info.speed = 20 + st.warp * 300; }
    const E = this.rig.cam, put = (d, x, y, z) => { V.set(x, y, z).project(E); d.style.left = (V.x * .5 + .5) * 100 + '%'; d.style.top = (.5 - V.y * .5) * 100 + '%'; }; if (this.map) put(this.here, HOME.x, 0, HOME.z + 3);
    this.balls.forEach((b, i) => { b.k = damp(b.k, b.want, b.want ? 5 : 7, dt); const on = this.choice === i && this.open; b.p.scale.setScalar(Math.max(.001, R * b.k * (on ? 1.2 + Math.sin(this.t * 9) * .03 : 1))); b.p.spin.rotation.y += dt * .12; b.p.u.t.value = this.t; if (!this.map) return;
      put(b.d, b.p.position.x, b.p.position.y - R * b.k - 1.5, b.p.position.z); const dots = Object.entries(this.votes).filter(([, v]) => v === i).map(([s]) => s).join(''); if (b.key !== dots) { b.key = dots; b.dots.innerHTML = [...dots].map(s => `<i style="background:${SLOT_COLORS[s]}"></i>`).join(''); } });
  }
  // a ring around every world, and the last seconds counting down
  draw(c, w, h) {
    if (!this.map || !this.open) return; const U = h / 720, E = this.rig.cam; c.lineCap = 'round'; c.setLineDash([2 * U, 14 * U]); c.lineDashOffset = -this.t * 30 * U;
    for (const [i, b] of this.balls.entries()) { const on = this.choice === i, q = b.p.position; V.set(q.x, q.y, q.z).project(E); const cx = (V.x * .5 + .5) * w, cy = (.5 - V.y * .5) * h; V.set(q.x, q.y + R * b.k * 1.35, q.z).project(E); const r = Math.abs(cy - (.5 - V.y * .5) * h) + 8 * U; c.strokeStyle = on ? '#ffe14a' : 'rgba(190,220,255,.6)'; c.lineWidth = (on ? 6 : 3.5) * U; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
    c.setLineDash([]); if (this.left < 9.9 && this.choice < 0) { c.font = `900 ${44 * U}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#0b1236'; c.lineWidth = 10 * U; const s = String(Math.max(1, Math.ceil(this.left))); c.strokeText(s, w / 2, 120 * U); c.fillText(s, w / 2, 120 * U); }
  }
}
