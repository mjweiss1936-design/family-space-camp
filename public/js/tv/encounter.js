// Somebody is parked in front of the planet. First the whole crew votes: talk, or fight? Talking is two silly questions, and a wrong answer can still end in a fight.
// In a fight everyone has their own sight on the TV: pop the blobs before they hit the ship, and shoot until the others give up.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { el } from './ui.js';
import { Geo, FEEL, mix } from '../geo.js';
import { lit, glow, halo, rgb } from '../mats.js';
import { Particles } from '../fx.js';
import { makePlanet } from '../space.js';
import { CRITTERS } from '../critters.js';
import { FOLK, LAST } from '../folk.js';
import { SLOT_COLORS } from '../people.js';
import { worldOf } from '../worlds.js';
import { clamp, damp, hyp, pick, shuffle, smooth, TAU } from '../util.js';

const V = new THREE.Vector3(), R = () => Math.random() - .5, ringOf = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
// Their ships, about ten meters across, looking along +z (at us). h: hull, l: everything that shines
const HULLS = {
  puffer(h, l, c, d) { h.ball(4, (x, y) => mix(d, c, clamp(.55 + y * .13, 0, 1)), { sy: .92 }, 36); for (let j = -2; j < 3; j++) ringOf(11 - Math.abs(j) * 3, (a, i) => { const q = j * .52, k = Math.cos(q); h.cone(.22, 1.5, '#e8dcc8', { x: Math.cos(a + j) * k * 4.4, y: Math.sin(q) * 4.1, z: Math.sin(a + j) * k * 4.4, rx: Math.sin(a + j) * (1.57 - q), rz: -Math.cos(a + j) * (1.57 - q) }, 8); void i; }); for (const s of [-1, 1]) { l.ball(.95, '#fff0b8', { x: s * 1.45, y: .9, z: 3.25, sz: .5 }, 20); h.ball(1.5, d, { x: s * 4.6, sx: .3, sz: .7 }, 16); } l.rbox(2, .35, .4, .15, '#ff8a4a', { y: -1.1, z: 3.75 }); h.ball(1.7, d, { z: -4.6, sx: .25 }, 14); },
  octopus(h, l, c, d) { h.lathe([[0, -1], [3.2, -1], [3.6, 0], [3.3, 2], [2, 3.7], [0, 4.3]], (x, y) => mix(d, c, clamp(.3 + y * .2, 0, 1)), {}, 36); ringOf(8, (a, i) => { for (let k = 0; k < 9; k++) h.ball(.85 - k * .075, mix(c, d, k / 9), { x: Math.cos(a) * (2.4 + k * .42 + Math.sin(k * .9 + i) * .3), y: -1.2 - k * .55 + Math.sin(k + i) * .3, z: Math.sin(a) * (2.4 + k * .42) }, 12); }); for (const s of [-1, 1]) l.ball(.85, '#ffe14a', { x: s * 1.3, y: 1, z: 2.9, sz: .5 }, 20); ringOf(12, a => l.ball(.18, '#ff8ae0', { x: Math.cos(a) * 3.62, y: 0, z: Math.sin(a) * 3.62 }, 8)); },
  shrimp(h, l, c, d) { for (let i = 0; i < 8; i++) h.ball(2.5 - i * .2, i % 2 ? c : mix(c, '#4ae8ff', .55), { y: .5 - i * i * .05, z: 1.5 - i * 1.3, sx: 1.05, sz: .55 }, 26); for (const s of [-1, 1]) { h.cap(.45, 2.6, '#4ae0ff', { x: s * 3, y: -.4, z: 2.4, rx: 1.2, rz: s * .4 }, 14).ball(1.15, '#ffe14a', { x: s * 3.4, y: -.1, z: 4.2 }, 20); h.cyl(.14, .14, 1.6, d, { x: s * 1.1, y: 2.8, z: 2, rz: s * -.3 }, 10); l.ball(.6, '#fff', { x: s * 1.35, y: 3.7, z: 2 }, 18).ball(.3, '#ff2f8a', { x: s * 1.35, y: 3.7, z: 2.45 }, 12); } for (let i = 0; i < 5; i++) h.cone(.8, 2.2, '#4ae0ff', { x: (i - 2) * .9, y: -2, z: -8.4, rx: -1.5 }, 8); },
  jelly(h, l, c, d) { for (const [x, y, k] of [[0, 1.5, 1], [-5.6, -.6, .62], [5.6, 0, .68]]) { h.lathe([[0, 3.2], [1.8, 2.9], [3.1, 1.7], [3.6, 0], [3.3, -.4], [0, -.2]].map(([a, b]) => [a * k, b * k]).reverse(), (_, b) => mix(d, c, clamp(.45 + b * .2, 0, 1)), { x, y }, 32); ringOf(9, (a, i) => { for (let j = 0; j < 6; j++) h.ball(.24 * k, mix(c, '#ffffff', .2 + j * .08), { x: x + Math.cos(a) * 2.6 * k + Math.sin(j + i) * .2, y: y - (.8 + j * .75) * k, z: Math.sin(a) * 2.6 * k }, 8); }); ringOf(10, a => l.ball(.26 * k, '#fff2ff', { x: x + Math.cos(a) * 3.55 * k, y: y - .05, z: Math.sin(a) * 3.55 * k }, 10)); l.ball(1.1 * k, '#ffd0f4', { x, y: y - .7 * k, sy: .7 }, 16); } },
  angler(h, l, c, d) { h.ball(3.6, (x, y) => mix('#120c2c', mix(d, c, .5), clamp(.4 + y * .16, 0, 1)), { sz: 1.25, sy: .95 }, 34); h.ball(2.6, '#070412', { y: -.9, z: 2.6, sy: .5 }, 22); for (let i = 0; i < 9; i++) h.cone(.2, 1.1, '#f0ecd8', { x: (i - 4) * .52, y: -.2, z: 4.05 - Math.abs(i - 4) * .22, rx: Math.PI }, 8).cone(.2, 1, '#f0ecd8', { x: (i - 4) * .5, y: -1.7, z: 3.9 - Math.abs(i - 4) * .22 }, 8); for (let k = 0; k < 8; k++) h.ball(.2, '#4a3a90', { y: 3.3 + Math.sin(k * .4) * 1.4, z: .5 + k * .62 }, 8); l.ball(.75, '#eaffa0', { y: 3.9, z: 5.4 }, 20); for (const s of [-1, 1]) { l.ball(.5, '#ff5a4a', { x: s * 1.6, y: 1.5, z: 3.3 }, 16); h.ball(1.6, d, { x: s * 3.7, z: -1, sx: .25, sy: .8 }, 14); } h.ball(2, d, { z: -5, sx: .22 }, 14); },
  crab(h, l, c, d) { h.lathe([[0, -1.3], [3, -1.1], [4.6, 0], [3.2, 1.1], [0, 1.6]], (x, y) => mix(d, c, clamp(.5 + y * .4, 0, 1)), {}, 40); for (const s of [-1, 1]) { h.cap(.5, 2.4, c, { x: s * 5, y: -.2, z: 1.6, rx: 1.1, rz: s * -.6 }, 14).ball(1.5, c, { x: s * 5.6, y: 0, z: 3.7, sx: .7 }, 22).cone(.6, 2.2, '#fff2e0', { x: s * 5.1, y: .5, z: 5.2, rx: 1.4 }, 10).cone(.5, 1.7, '#fff2e0', { x: s * 6.1, y: -.5, z: 5, rx: 1.6 }, 10); h.cyl(.15, .15, 1.6, c, { x: s * 1.2, y: 2, z: 1.8 }, 10); l.ball(.55, '#fff', { x: s * 1.2, y: 3, z: 1.8 }, 16).ball(.25, '#101a40', { x: s * 1.2, y: 3, z: 2.25 }, 10).ball(.6, s < 0 ? '#ff3a3a' : '#3a7aff', { x: s * .75, y: 1.75, z: -.4 }, 14); for (let i = 0; i < 3; i++) h.cap(.24, 2.4, d, { x: s * (4.3 - i * .3), y: -1.4, z: -1 - i * 1.3, rz: s * .7 }, 10); } ringOf(16, a => l.ball(.16, '#ffe8b0', { x: Math.cos(a) * 4.5, y: .05, z: Math.sin(a) * 4.5 }, 8)); },
};
const alienShip = f => { const g = new THREE.Group(), h = new Geo(false, 2), l = new Geo(); h.as(FEEL.steel); HULLS[f.ship](h, l, f.color, f.dark); g.add(new THREE.Mesh(h.build(), lit({ rim: .6 })), new THREE.Mesh(l.build(), glow())); g.h = halo(f.color, 24, { opacity: .22, fog: false }); g.h.position.z = -4; g.add(g.h); return g; };

export class Encounter extends Scene {
  enter() {
    const { g, st, ui } = this, w = this.w = worldOf(g.save), had = g.save.folk ||= []; let L = FOLK.filter(f => !had.includes(f.id)); if (!L.length) { had.length = 0; L = FOLK; } const f = this.f = FOLK.find(q => q.id === this.data?.folk) || pick(L); had.push(f.id); g.save.met = g.save.stop; g.save.hull = Math.max(g.save.hull, 45); g.store(); g.sit(); ui.hull(g.save.hull); ui.fade(true, 0); st.setSky(w.sky || 'drift');
    this.phase = 'look'; this.votes = {}; this.sights = {}; this.blobs = []; this.beams = []; this.mood = 0; this.hp = 1; this.wob = 0; this.k = 0;
    // outside: their ship in front of the planet
    const S = this.S = new THREE.Scene(); S.environment = st.space.environment; S.environmentIntensity = 1.3; S.add(new THREE.HemisphereLight('#dfe6ff', '#6a6ab0', 1.7)); const sun = new THREE.DirectionalLight('#fff1da', 3.6); sun.position.set(.5, .6, 1); S.add(sun); this.ship = alienShip(f); this.ship.position.set(0, 60, -160); S.add(this.ship); this.ball = makePlanet(w.look, { segs: 80 }); this.ball.scale.setScalar(150); this.ball.position.set(150, -150, -520); S.add(this.ball); this.fire = new Particles(900); this.smoke = new Particles(240, false); S.add(this.smoke.mesh, this.fire.mesh); this.rig = new Rig(st, S, { space: true, near: .5, far: 1600, sway: 3 }); this.rig.cut([0, 0, 0], [0, 0, -60], 46);
    // inside: whoever is on the video call
    const C = this.C = new THREE.Scene(); C.background = new THREE.Color(f.dark).multiplyScalar(.35); C.environment = st.space.environment; C.environmentIntensity = .8; C.add(new THREE.HemisphereLight('#ffffff', f.dark, 1.1)); const a = new THREE.DirectionalLight('#fff4e0', 2.6), b = new THREE.DirectionalLight(f.color, 3); a.position.set(-2, 3, 4); b.position.set(3, 1, -3); C.add(a, b);
    const wall = new Geo(false, 2), lamps = new Geo(); for (let i = 0; i < 9; i++) wall.ring(3.6 + (i % 2) * .15, .24, mix(f.dark, f.color, .12 + (i % 3) * .1), { y: 1.2, z: -3.5 + i * .7 }, 40); wall.cyl(3.6, 3.6, .3, mix(f.dark, '#000000', .3), { y: 1.2, z: -3.8, rx: Math.PI / 2 }, 40).rbox(5, .5, 1.2, .2, mix(f.dark, f.color, .3), { y: -.25, z: 1.3 }); for (let i = 0; i < 15; i++) lamps.ball(.06 + i % 3 * .025, ['#ff6a5a', '#ffe14a', '#6affc0', '#6ac8ff'][i % 4], { x: -2.1 + i * .3, y: .04, z: 1.55 }, 10); ringOf(14, (n, i) => lamps.ball(.1, i % 2 ? f.color : '#ffffff', { x: Math.cos(n) * 3.2, y: 1.2 + Math.sin(n) * 3.2, z: -3.1 }, 10)); C.add(new THREE.Mesh(wall.build(), lit()), new THREE.Mesh(lamps.build(), glow()));
    this.folk = Array.from({ length: f.many || 1 }, (_, i) => { const c = new CRITTERS[f.kind](), k = i ? .72 : 1; c.root.scale.setScalar(f.size * k); c.root.rotation.y = Math.PI; c.x = i ? (i % 2 ? -1.6 : 1.6) : 0; c.root.position.set(c.x, 0, i ? -.9 : 0); C.add(c.root); return c; }); this.call = new Rig(st, C, { near: .1, far: 60, sway: .3 }); this.call.cut([0, 1.5, 6.4], [0, 1.15, 0], 40);
    this.box = el('talk'); this.ask = el('', '', 'b'); this.rows = el('rows'); this.box.append(this.ask, this.rows); ui.layer.append(this.box); this.run(this.story());
  }
  leave() { this.st.custom = null; this.au.loop('rumble', 0); }
  crewChanged() { this.g.sit(); this.g.refresh(); }
  /* ---- phones ---- */
  phone(p) {
    if (this.phase === 'vote') return ['talk', { title: this.q, opts: this.opts.map(o => [o[0], o[1]]), pick: this.votes[p.slot] }];
    if (this.phase === 'fight') return ['seat', { ctl: ['joy', 'fire'], title: 'YOUR SIGHT IS ' + ['RED', 'BLUE', 'GREEN', 'YELLOW'][p.slot], tip: 'Pop the blobs! Then hit their ship!' }];
    return ['wait', { title: this.phase === 'friends' ? '💚 New friends!' : this.phase === 'won' ? '🏳️ They give up!' : this.phase === 'call' ? `📞 ${this.f.name}` : '👽 Somebody is out there', text: 'Look at the TV!', cheer: this.phase === 'friends' || this.phase === 'won' }];
  }
  hud(p) { return this.phase === 'fight' ? { t: 0, h: Math.round(this.g.save.hull) } : null; }
  input(p, [k, i, v]) { if (k === 'pick' && this.phase === 'vote' && this.opts[i]) { if (this.votes[p.slot] !== i) this.au.fx('tick'); this.votes[p.slot] = i; this.dots(); this.g.refresh(); } if (k === 'b' && i === 'fire' && v && this.phase === 'fight') { const s = this.sight(p); s.tap = 1; } }
  skip() { if (this.phase !== 'gone') this.off(); }
  off() { if (this.phase === 'gone') return; this.phase = 'gone'; this.g.go('descent'); }
  /* ---- talking ---- */
  dots() { [...this.rows.children].forEach((d, i) => d.lastChild.replaceChildren(...Object.entries(this.votes).filter(([, v]) => v === i).map(([s]) => { const q = el('', '', 'i'); q.style.background = SLOT_COLORS[s]; return q; }))); }
  // everybody taps an answer. Most votes win; the captain breaks a tie
  *vote(q, opts, secs = 24, mix = true) {
    const { g, au } = this; this.q = q; this.opts = mix ? shuffle(opts.slice()) : opts; this.votes = {}; this.ask.textContent = q; this.rows.replaceChildren(...this.opts.map(([i, t]) => { const d = el('', '<b></b><span></span><p></p>'); d.children[0].textContent = i; d.children[1].textContent = t; return d; })); this.box.classList.add('on'); this.phase = 'vote'; g.refresh(); au.fx('pop'); const t0 = this.t; let done = 0;
    yield () => { const n = g.on.filter(p => this.votes[p.slot] !== undefined).length; done = n && n >= g.on.length ? done || this.t : 0; return (done && this.t - done > .9) || this.t - t0 > secs; };
    const n = this.opts.map((_, i) => Object.entries(this.votes).filter(([s, v]) => v === i && g.crew[s]?.on).length), top = Math.max(...n), cap = this.votes[g.capSlot], best = n.map((v, i) => v === top ? i : -1).filter(i => i >= 0), i = !top ? Math.max(0, this.opts.findIndex(o => o[2] === 0)) : best.includes(cap) ? cap : best[0];
    [...this.rows.children].forEach((d, k) => d.className = k === i ? 'pick' : 'no'); au.fx('ok'); this.phase = 'call'; g.refresh(); yield 1.1; this.box.classList.remove('on'); return this.opts[i];
  }
  *says(...ids) { for (const id of ids) this.ui.say(id, { name: this.f.name }); yield .05; yield () => !this.ui.talking; }
  *story() {
    const { g, st, ui, au, rig, ship, f } = this, id = 'folk_' + f.id; st.custom = rig; yield .1; ui.fade(false, .6); au.play('dark'); au.fx('klaxon'); yield .5; this.k = 1; ui.say('meet1'); ui.big('SOMEBODY IS IN THE WAY!', '', 2.8, '#c9ff4a'); yield 3.2; yield () => !ui.talking;
    const way = yield* this.vote('What do we do?', [['📞', 'Talk to them', 1], ['⚔️', 'Battle stations!', -1]], 24, false); if (way[2] < 0) { ui.say('meet_fight'); yield* this.fight(); return; }
    yield* this.dial(true); yield* this.says(id + '_hi');
    for (const n of ['a', 'b']) { yield* this.says(`${id}_${n}`); const o = yield* this.vote(n === 'a' ? `Answer ${f.name}!` : 'And now?', f[n]); this.react(o[2]); yield* this.says(['alien_mad', 'alien_hm', 'alien_ha'][o[2] + 1] + (n === 'a' ? 1 : 2)); }
    if (this.mood === 0) { yield* this.says('alien_last'); const o = yield* this.vote('Are we friends?', LAST); this.react(o[2]); }
    if (this.mood < 0) { yield* this.says(id + '_no'); yield* this.dial(false); yield* this.fight(); return; }
    this.phase = 'friends'; g.refresh(); au.play('joy'); au.fx('tada'); ui.big('FRIENDS!', `${f.name} lets you pass`, 3, '#8dff7a'); this.joy = 1; yield* this.says(id + '_yes'); g.save.friends = (g.save.friends || 0) + 1; g.mend(25); g.store(); ui.big('🎁 A PRESENT!', 'They fixed your ship a bit', 2.4, '#ffe14a'); yield 2.4; yield* this.dial(false); this.k = 2; au.fx('whoosh'); ui.say('meet_friend'); yield 2.6; yield () => !ui.talking; ui.fade(true, .5); yield .55; this.off();
  }
  react(v) { this.mood += v; this.joy = v > 0 ? 1 : 0; this.mad = v < 0 ? 1 : 0; this.au.fx(v > 0 ? 'ring' : v < 0 ? 'grumble' : 'uhoh', 4); if (v < 0) this.st.hit(.5); this.ui.big(v > 0 ? '😄' : v < 0 ? '😡' : '🤨', '', 1.6); }
  *dial(on) { const { st, ui, au } = this; ui.flash('#9affea', .35); au.fx(on ? 'beep' : 'down', 2); st.custom = on ? this.call : this.rig; this.phase = on ? 'call' : 'look'; this.g.refresh(); if (on) this.call.cut([0, 1.7, 9], [0, 1.15, 0], 40).glide([.3, 1.45, 4.6], [1, 1.1, 0], 40, 2.2); yield .8; }
  /* ---- fighting ---- */
  sight(p) { return this.sights[p.slot] ||= { x: (p.slot - 1.5) * .3, y: -.2, vx: 0, vy: 0, wait: 0, tap: 0, hits: 0 }; }
  *fight() {
    const { g, ui, au, st, f } = this, n = Math.max(1, g.on.length); this.max = this.hp = 46 * n + 10; this.phase = 'fight'; this.k = 3; this.next = 2.6; this.t0 = this.t; g.let(); for (const p of g.on) this.sight(p); g.refresh(); au.play('flight'); au.fx('klaxon'); st.alert = 1; ui.big('BATTLE!', 'Pop the blobs, then hit their ship', 2.8, '#ff6b5d');
    yield () => this.hp <= 0 || this.t - this.t0 > 80; const beat = this.hp <= 0; this.phase = 'won'; g.refresh(); st.alert = 0; for (const b of this.blobs) this.pop(b); this.blobs = []; this.flag = 1; au.play('joy'); au.fx('tada'); const best = g.on.slice().sort((a, b) => this.sight(b).hits - this.sight(a).hits)[0];
    ui.big(beat ? 'THEY GIVE UP!' : 'THEY RAN OUT OF BLOBS!', beat && best && n > 1 ? `Best shot: ${best.name}` : '', 3, '#8dff7a'); ui.say(beat ? 'alien_beat' : 'alien_out', { name: f.name }); yield 1; g.mend(8); yield () => !ui.talking; this.k = 2; au.fx('whoosh'); ui.say('meet_won'); yield 2.2; yield () => !ui.talking; ui.fade(true, .5); yield .55; this.off();
  }
  *lost() { const { ui, au, g, st } = this; this.phase = 'look'; g.refresh(); au.fx('klaxon'); st.shake = 2; ui.big('THE SHIP IS BREAKING!', '', 2.4, '#ff6b5d'); yield 2; ui.fade(true, .4); yield .45; g.go('boom'); }
  pop(b) { this.fire.blast(b.m.position.x, b.m.position.y, b.m.position.z, b.r * .8, { colors: [this.f.blob, '#ffffff'], ring: this.f.blob, rich: .6 }); b.m.removeFromParent(); this.au.fx('pop'); }
  spit() {
    const f = this.f, q = this.ship.position, r = 1.5, m = new THREE.Group(); this.goo ||= (() => { const g = new Geo(false, 2); g.ball(1, f.blob, {}, 22); ringOf(7, (a, i) => g.ball(.3, mix(f.blob, '#ffffff', .35), { x: Math.cos(a) * .8, y: Math.sin(a) * .8, z: i % 2 * .5 }, 10)); return g.build(); })(); m.add(new THREE.Mesh(this.goo, lit({ rim: 1, emissive: f.blob, emissiveIntensity: .35 })), halo(f.blob, 5, { opacity: .5, fog: false })); m.scale.setScalar(r); m.position.copy(q); this.S.add(m); const secs = 4.4; this.blobs.push({ m, r, u: 0, secs, from: q.clone(), to: new THREE.Vector3(R() * 13, R() * 6, -5), arc: R() * 16 }); this.au.fx('spit');
  }
  // what is under a sight: [target, distance on the screen]
  under(s, extra = 0) {
    const C = this.rig.cam, A = C.aspect, look = (p, r) => { V.copy(p).project(C); if (V.z > 1) return null; const x = V.x, y = V.y, k = r / (Math.tan(C.fov * Math.PI / 360) * Math.max(1, -p.z)); return { x, y, d: hyp((x - s.x) * A, y - s.y) - k }; }; let best = null; for (const b of this.blobs) { const q = look(b.m.position, b.r); if (q && q.d < .06 + extra && (!best || q.d < best.d)) best = { ...q, b }; } if (best) return best; const q = look(this.ship.position, 4.4); return q && q.d < .04 + extra ? q : null;
  }
  tickFight(dt) {
    const { g, au, st } = this, C = this.rig.cam, n = Math.max(1, g.on.length); C.updateMatrixWorld(); C.matrixWorldInverse.copy(C.matrixWorld).invert();
    for (const p of g.on) {
      const s = this.sight(p), near = this.under(s, .22), help = near ? 1 : 0, slow = near && near.d < .03 ? .6 : 1; s.vx = damp(s.vx, p.ax * 1.25 * slow, 12, dt); s.vy = damp(s.vy, p.ay * 1.6 * slow, 12, dt); if (help) { const k = 1.7 * dt; const side = near.b ? 0 : [-.09, .09, -.035, .035][p.slot], up = near.b ? 0 : [.05, .05, -.09, -.09][p.slot]; s.x += clamp(near.x + side - s.x, -k * .5, k * .5); s.y += clamp(near.y + up - s.y, -k, k); } s.x = clamp(s.x + s.vx * dt, -.94, .94); s.y = clamp(s.y + s.vy * dt, -.86, .86);
      s.wait -= dt; s.kick = damp(s.kick || 0, 0, 9, dt); if ((p.b.fire || s.tap) && s.wait <= 0) { s.wait = .27; s.tap = 0; s.kick = 1; au.fx('shot'); const q = this.under(s); this.beams.push({ s: p.slot, x: s.x, y: s.y, t: 0, hit: !!q }); if (q) { s.hits++; if (q.b) { this.pop(q.b); this.blobs = this.blobs.filter(b => b !== q.b); } else { this.hp -= 1; this.wob = 1; au.fx('hit'); const a = this.ship.position; this.fire.blast(a.x + R() * 6, a.y + R() * 5, a.z + 5, .5, { colors: ['#ffd86a', '#ffffff'], rich: .25 }); } } }
    }
    if ((this.next -= dt) < 0 && this.t - this.t0 < 76) { this.next = [3.1, 2.2, 1.7, 1.4][n - 1] * (.8 + Math.random() * .4); this.spit(); }
    for (const b of this.blobs.slice()) { b.u += dt / b.secs; const u = b.u; b.m.position.lerpVectors(b.from, b.to, u * u * .55 + u * .45); b.m.position.x += Math.sin(u * Math.PI) * b.arc; b.m.position.y += Math.sin(u * Math.PI) * 4; b.m.rotation.x += dt * 2; b.m.rotation.z += dt * 1.3; if (u < 1) continue; this.pop(b); this.blobs = this.blobs.filter(q => q !== b); au.fx('splat'); this.ui.flash(this.f.blob, .4); if (g.hurt(g.save.hull < 35 ? 3 : 4, .9)) { this.scripts = []; this.run(this.lost()); return; } }
    void st;
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, ship, t, k } = this, q = ship.position; this.ball.spin.rotation.y += dt * .02; this.ball.u.t.value = t;
    const T = k === 1 ? [-3, 1, -31] : k === 2 ? [90, 60, -260] : k === 3 ? [Math.sin((t - this.t0) * .55) * 17, 1.5 + Math.sin((t - this.t0) * .9) * 6, -43 + Math.sin((t - this.t0) * .35) * 6] : [0, 60, -160]; const v = k === 2 ? .9 : 1.7; q.set(damp(q.x, T[0], v, dt), damp(q.y, T[1], v, dt), damp(q.z, T[2], v, dt)); this.wob = damp(this.wob, 0, 5, dt); ship.rotation.set(Math.sin(t * .8) * .08, Math.sin(t * .5) * .25 + (k === 2 ? 2.4 : 0), Math.sin(t * .7) * .1 + Math.sin(t * 40) * .1 * this.wob + (this.flag ? Math.sin(t * 5) * .25 : 0)); ship.h.material.opacity = .2 + Math.sin(t * 3) * .05 + this.wob * .3;
    if (this.hp > 0 && this.phase === 'fight') { this.tickFight(dt); if (this.g.scene !== this) return; if (this.hp < this.max * .5 && Math.random() < dt * 9) this.smoke.emit({ x: q.x + R() * 5, y: q.y + 2, z: q.z + 3, vy: 3, vx: R() * 2, life: 1.6, s: 1.4, s2: 5, a: .5, ...rgb('#4a4454') }); }
    this.beams = this.beams.filter(b => (b.t += dt * 6) < 1); const h = st.h * st.d; this.fire.tick(dt, h); this.smoke.tick(dt, h);
    if (st.custom === this.call) { const talk = this.ui.talking ? 1 : 0; this.joy = damp(this.joy || 0, this.phase === 'friends' ? 1 : 0, 1.2, dt); this.mad = damp(this.mad || 0, 0, .7, dt); this.folk.forEach((c, i) => { c.tick(dt, { s: this.f.kind === 'octo' ? 2 : this.mad > .25 || (this.f.kind === 'puff' || this.f.kind === 'crab') ? 1 : 0, v: this.joy > .3 ? 3 : 0 }); c.root.position.y = Math.abs(Math.sin(t * (4 + this.joy * 5) + i)) * (.05 * talk + .28 * this.joy) + (this.f.kind === 'puff' || this.f.kind === 'shrimp' || this.f.kind === 'crab' ? .18 : 0); c.root.rotation.set(0, Math.PI + Math.sin(t * .7 + i) * .22 + Math.sin(t * 34) * .08 * this.mad, Math.sin(t * 7 + i) * .1 * this.joy + Math.sin(t * 11) * .03 * talk); c.root.scale.setScalar(this.f.size * (i ? .72 : 1) * (1 + this.mad * .18)); }); }
  }
  // sights, beams, and how much fight is left in them
  draw(c, w, h) {
    if (this.phase !== 'fight') return; const U = h / 720, at = (x, y) => [(x * .5 + .5) * w, (.5 - y * .5) * h]; c.lineCap = 'round';
    for (const b of this.beams) { const [x, y] = at(b.x, b.y), x0 = w * (.2 + b.s * .2), y0 = h * 1.03, a = 1 - b.t, k = .25 + b.t * .75, sx = x0 + (x - x0) * k * .6, sy = y0 + (y - y0) * k * .6; for (const [l, col] of [[13, SLOT_COLORS[b.s]], [4.5, '#ffffff']]) { c.globalAlpha = a * (l > 5 ? .6 : 1); c.strokeStyle = col; c.lineWidth = l * U; c.beginPath(); c.moveTo(sx, sy); c.lineTo(x, y); c.stroke(); } if (b.hit) { c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = 4 * U; c.beginPath(); c.arc(x, y, (16 + b.t * 34) * U, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
    c.font = `900 ${19 * U}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of this.g.on) { const s = this.sight(p), [x, y] = at(s.x, s.y), r = (26 - (s.kick || 0) * 6) * U; for (const [l, col] of [[9, 'rgba(8,14,40,.75)'], [4.5, p.color]]) { c.strokeStyle = col; c.lineWidth = l * U; c.beginPath(); c.arc(x, y, r, 0, TAU); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; c.moveTo(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75); c.lineTo(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45); } c.stroke(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3 * U, 0, TAU); c.fill(); c.lineWidth = 5 * U; c.strokeStyle = 'rgba(8,14,40,.8)'; c.strokeText(p.name, x, y + 56 * U); c.fillStyle = p.color; c.fillText(p.name, x, y + 56 * U); }
    const B = 420 * U, X = w / 2 - B / 2, Y = 66 * U, k = clamp(this.hp / this.max, 0, 1); this.show = this.show === undefined ? k : this.show + (k - this.show) * .15; c.fillStyle = 'rgba(8,14,40,.8)'; c.beginPath(); c.roundRect(X - 6 * U, Y - 6 * U, B + 12 * U, 34 * U, 17 * U); c.fill(); c.fillStyle = this.f.color; c.beginPath(); c.roundRect(X, Y, Math.max(22 * U, B * this.show), 22 * U, 11 * U); c.fill(); c.font = `900 ${20 * U}px "SF Pro Rounded",ui-rounded,"Segoe UI",system-ui`; c.fillStyle = '#fff'; c.lineWidth = 5 * U; c.strokeStyle = 'rgba(8,14,40,.8)'; c.strokeText(this.f.name, w / 2, Y + 18 * U); c.fillText(this.f.name, w / 2, Y + 18 * U);
  }
}
void smooth;
