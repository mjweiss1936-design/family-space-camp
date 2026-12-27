// Picking an avatar, waiting between scenes, and choosing the next world.
import * as THREE from 'three';
import { Person, KINDS, SKINS, HAIRS, SLOT_COLORS } from '../people.js';
import { shadow } from '../mats.js';
import { makePlanet, Sky } from '../space.js';
import { el } from './main.js';
import { damp, clamp } from '../util.js';

const lights = s => { s.add(new THREE.HemisphereLight('#ffffff', '#6a6ab0', 2.3)); const d = new THREE.DirectionalLight('#fff2dc', 2); d.position.set(-2, 3, 4); s.add(d); return s; };
// Your character, standing on the left side of the screen.
class Me {
  constructor(app) { this.app = app; this.scene = lights(new THREE.Scene()); this.scene.background = new THREE.Color('#1b2a72'); this.cam = new THREE.PerspectiveCamera(26, 2, .1, 30); this.spin = 0; this.pop = 1; const disc = new THREE.Mesh(new THREE.CylinderGeometry(.72, .78, .1, 40), new THREE.MeshLambertMaterial({ color: '#3b52b8' })); disc.position.y = -.05; this.scene.add(disc, shadow(.5)); const back = this.back = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ color: '#2f459f' })); back.position.set(0, .95, -1.6); this.scene.add(back); }
  set(look, cap) { const c = SLOT_COLORS[this.app.slot]; if (!this.p) { this.p = new Person(look, c); this.p.root.rotation.y = Math.PI; this.scene.add(this.p.root); } if (this.key !== JSON.stringify([look, c])) { this.key = JSON.stringify([look, c]); this.p.set(look, c); this.pop = .6; } this.p.wear({ cap: !!cap }); }
  fit(share) { const { W, H } = this.app; this.cam.aspect = W / H; this.cam.setViewOffset(W, H, W * (.5 - share), 0, W, H); this.cam.position.set(0, 1.05, 5.4); this.cam.lookAt(0, .93, 0); this.cam.updateProjectionMatrix(); }
  tick(dt, pose) { this.pop = damp(this.pop, 1, 10, dt); if (!this.p) return; const k = this.p.k * (this.pop + Math.sin(this.pop * Math.PI) * .16); this.p.root.scale.set(k, k * (2 - this.pop), k); this.p.root.rotation.y = Math.PI + Math.sin(this.app.time * .8) * .28; this.p.pose(dt, pose); }
  draw() { this.app.r.render(this.scene, this.cam); }
}
let me; const myself = app => me ||= new Me(app);
const faces = {};
function face(app, look, cv) { // a little portrait for each button
  const k = JSON.stringify([look, app.slot]), g = cv.getContext('2d'); if (!faces[k]) { const r = app.r, s = lights(new THREE.Scene()), c = new THREE.PerspectiveCamera(24, 1, .1, 10), p = new Person(look, SLOT_COLORS[app.slot]), t = new THREE.WebGLRenderTarget(128, 128, { samples: 4, colorSpace: THREE.SRGBColorSpace }); s.background = new THREE.Color('#35489f'); p.root.rotation.y = Math.PI - .25; p.root.scale.setScalar(1); s.add(p.root); c.position.set(0, 1.42, 2.7); c.lookAt(0, 1.24, 0); r.setRenderTarget(t); r.render(s, c); const b = new Uint8Array(128 * 128 * 4); r.readRenderTargetPixels(t, 0, 0, 128, 128, b); r.setRenderTarget(null); t.dispose(); const im = new ImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, j = ((127 - y) * 128 + x) * 4; im.data[i] = b[j]; im.data[i + 1] = b[j + 1]; im.data[i + 2] = b[j + 2]; im.data[i + 3] = 255; } faces[k] = im; } g.putImageData(faces[k], 0, 0);
}

export class Pick {
  constructor(app) { this.app = app; }
  enter(d) {
    const a = this.app; this.d = d; a.look ||= { a: a.slot % 2, s: 1, h: 0 }; this.look = { ...a.look }; this.me = myself(a); const P = el('pick'), left = this.nm = el('me'), S = el('', '', 'section');
    const who = el('who'); this.faces = KINDS.map((k, i) => { const b = el('', '', 'button'), c = document.createElement('canvas'); c.width = c.height = 128; b.append(c, k.name); b.onclick = () => this.set({ a: i, h: k.hair }); who.append(b); return b; });
    const row = el('row'); this.skins = SKINS.map((c, i) => { const b = el('', '', 'i'); b.style.setProperty('--k', c); b.onclick = () => this.set({ s: i }); row.append(b); return b; }); row.append(el('', '', 's')); this.hairs = HAIRS.map((c, i) => { const b = el('', '', 'i'); b.style.setProperty('--k', c); b.onclick = () => this.set({ h: i }); row.append(b); return b; });
    const end = el('end'); this.go = el('btn go', '', 'button'); this.go.onclick = () => { a.send(['ready', !this.d.ready]); }; this.note = el('', '', 'p'); end.append(this.go, this.note); S.append(who, row, end); P.append(left, S); a.ui.append(P); this.update(d); this.paint();
  }
  set(o) { Object.assign(this.look, o); this.app.choose({ ...this.look }); this.paint(); if (this.d.ready) this.app.send(['ready', false]); }
  paint() { const l = this.look, a = this.app; this.me.set(l); this.nm.textContent = KINDS[l.a].name; this.faces.forEach((b, i) => { b.className = i === l.a ? 'on' : ''; face(a, { a: i, s: l.s, h: i === l.a ? l.h : KINDS[i].hair }, b.firstChild); }); this.skins.forEach((b, i) => b.className = i === l.s ? 'on' : ''); this.hairs.forEach((b, i) => b.className = i === l.h ? 'on' : ''); }
  crew() { if (this.slot !== this.app.slot) { this.slot = this.app.slot; this.paint(); } }
  update(d) { this.d = d; this.go.textContent = d.ready ? '✓ Ready!' : "I'm ready!"; this.go.classList.toggle('soft', !!d.ready); this.note.textContent = d.go ? 'Here we go!' : d.ready ? 'Waiting for the others. Tap again to change your mind.' : d.stop > 1 ? `Your crew is at stop ${d.stop}. Tap when you're ready to carry on.` : 'Pick who you want to be, then tap here. Look at the TV!'; }
  fit() { this.me?.fit(.155); }
  tick(dt) { this.me.tick(dt, { cheer: this.d.ready }); }
  draw() { this.me.draw(); }
  leave() {}
}

// Watching the TV. You can still wave.
export class Wait {
  constructor(app) { this.app = app; }
  enter(d) { const a = this.app; this.me = myself(a); this.me.set(a.look || { a: 0, s: 1, h: 0 }, d.cap); const W = el('wait'), b = this.box = el(''); W.append(b); a.ui.append(W); this.wave = 0; this.update(d); }
  update(d) { this.d = d; this.me.set(this.app.look || { a: 0, s: 1, h: 0 }, d.cap); const h = el('', d.title || 'Look at the TV!', 'h2'), p = el('', d.text || '', 'p'), row = el('row'), w = el('btn', '👋 Wave', 'button'); w.onclick = () => { this.wave = 1.6; this.app.send(['wave']); }; if (d.btn) { const b = el('btn go huge', d.btn[0], 'button'); b.onpointerdown = () => { this.wave = .7; this.app.send(['tap', d.btn[1]]); b.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], 150); }; row.append(b); } else row.append(w); if (d.skip) { const s = el('btn soft', 'Skip ▸', 'button'); s.onclick = () => this.app.send(['skip']); row.append(s); } this.box.replaceChildren(h, p, row); }
  fit() { this.me?.fit(.2); }
  tick(dt) { this.wave = Math.max(0, this.wave - dt); this.me.tick(dt, { wave: this.wave > 0, cheer: this.d.cheer }); }
  draw() { this.me.draw(); }
  leave() {}
}

// The galaxy map: the Captain picks, everyone else points.
export class Choose {
  constructor(app) { this.app = app; }
  enter(d) {
    const a = this.app; if (!this.scene) { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 2, .1, 100); this.sky = new Sky(a.r, 256); this.scene.background = this.sky.set('drift'); this.balls = []; }
    this.box = el('choose'); this.h = el('', '', 'h2'); this.cards = el('cards'); this.box.append(this.h, this.cards); a.ui.append(this.box); this.key = ''; this.update(d);
  }
  update(d) {
    this.d = d; const cap = d.cap; this.h.textContent = cap ? 'Captain! Pick our next world' : 'Tap the one you like. The Captain decides!'; const key = JSON.stringify(d.worlds); if (key !== this.key) { this.key = key; for (const b of this.balls) this.scene.remove(b); this.balls = d.worlds.map((w, i) => { const p = makePlanet(w.look, { segs: 40 }); this.scene.add(p); return p; }); this.cards.replaceChildren(...d.worlds.map((w, i) => { const b = el('', w.name, 'button'); b.append(el('', w.note, 'small')); b.onclick = () => { this.mine = i; this.app.send(['pick', i]); this.mark(); }; return b; })); this.fit(); } this.mark();
  }
  mark() { [...this.cards.children].forEach((b, i) => b.className = i === (this.d.pick ?? this.mine) ? 'on' : ''); }
  fit() { if (!this.balls) return; const { W, H } = this.app, n = this.balls.length; this.cam.aspect = W / H; this.cam.position.set(0, 0, 10); this.cam.updateProjectionMatrix(); const h = 2 * 10 * Math.tan(Math.PI / 12), w = h * W / H; this.balls.forEach((b, i) => { b.position.set((i - (n - 1) / 2) * w / n * .97, h * .02, 0); b.scale.setScalar(Math.min(h * .25, w / n * .34)); }); }
  tick(dt) { this.balls.forEach((b, i) => { b.spin.rotation.y += dt * .25; b.u.t.value += dt; }); }
  draw() { this.app.r.render(this.scene, this.cam); }
  leave() { this.mine = undefined; }
}
