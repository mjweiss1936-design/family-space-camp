// Somebody is parked in front of the planet. The whole crew votes: talk, run, or fight? Talking is a list of things to say: ask, trade, make friends, leave, fight.
// In a battle everyone has a job: the pilot dodges, the gunner shoots, the engineer moves the power, the scanner finds the weak spot. Running away is the same, looking backward.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { el } from './ui.js';
import { Geo, FEEL, mix } from '../geo.js';
import { lit, glow, halo, rgb } from '../mats.js';
import { Particles } from '../fx.js';
import { makePlanet } from '../space.js';
import { CRITTERS, dress } from '../critters.js';
import { FOLK, LAST, nextFolk } from '../folk.js';
import { Station, Fighters } from './station.js';
import { Cockpit } from './cockpit.js';
import { makeLand } from './lands.js';
import { SLOT_COLORS } from '../people.js';
import { worldOf } from '../worlds.js';
import { clamp, damp, hyp, pick, r2, shuffle, TAU } from '../util.js';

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

// The four jobs in a battle. Fewer players: the computer does the rest.
export const JOBS = {
  solo: { icon: '🕹️', name: 'CAPTAIN OF EVERYTHING', ctl: ['yoke', 'fire'], text: 'Steer away from the blobs and press FIRE!', tip: 'Steer away from blobs. FIRE!' },
  scout: { icon: '🕹️', name: 'PILOT', ctl: ['yoke', 'scan'], text: 'Steer away from the blobs. SCAN finds their weak spot!', tip: 'Dodge the blobs! Keep them in the window!' },
  pilot: { icon: '🕹️', name: 'PILOT', ctl: ['yoke'], text: 'Steer away from the blobs and keep them in the window!', tip: 'Dodge the blobs! Keep them in the window!' },
  gun: { icon: '🎯', name: 'GUNNER', ctl: ['joy', 'fire'], text: 'Aim with the stick, then press FIRE!', tip: 'Aim and FIRE! Blobs first!' },
  eng: { icon: '🔧', name: 'ENGINEER', ctl: ['lever', 'pump'], text: 'PUMP makes power. The lever says where it goes!', tip: 'Keep pumping!' },
  nav: { icon: '📡', name: 'SCANNER', ctl: ['radar'], text: 'Tap a blob to slow it down. Tap their ship to find the weak spot!', tip: 'Tap the blobs, then tap their ship!' },
};
const TEAMS = [[], ['solo'], ['scout', 'gun'], ['scout', 'gun', 'eng'], ['pilot', 'gun', 'eng', 'nav']], POW = [['🚀', 'ENGINE', '#6fdc4a'], ['💥', 'GUNS', '#ff7a5d'], ['🩹', 'REPAIR', '#58d6ff']], FONT = '"SF Pro Rounded",ui-rounded,"Segoe UI",system-ui';

export class Encounter extends Scene {
  enter() {
    const { g, st, ui } = this, w = this.w = worldOf(g.save), f = this.f = FOLK.find(q => q.id === this.data?.folk) || nextFolk(g.save, w.id); (g.save.folk ||= []).push(f.id); g.save.met = g.save.stop; g.save.hull = Math.max(g.save.hull, 45); g.store(); g.sit(); ui.hull(g.save.hull); ui.fade(true, 0); st.setSky(w.sky || 'drift');
    this.phase = 'look'; this.votes = {}; this.blobs = []; this.beams = []; this.mood = 0; this.hp = this.max = 1; this.wob = 0; this.k = 0; this.jobs = {}; this.me = { x: 0, y: 0, vx: 0, vy: 0 }; this.gunS = { x: 0, y: .3, vx: 0, vy: 0, wait: 0, tap: 0, hits: 0 }; this.pow = 1; this.charge = 60; this.weak = null; this.cool = 2; this.gap = 0; this.ink = []; this.seen = 1; this.ids = 1; this.strip = ''; this.stripT = 0;
    // outside: their ship in front of the planet
    const S = this.S = new THREE.Scene(); S.environment = st.space.environment; S.environmentIntensity = 1.3; S.add(new THREE.HemisphereLight('#dfe6ff', '#6a6ab0', 1.7)); const sun = new THREE.DirectionalLight('#fff1da', 3.6); sun.position.set(.5, .6, 1); S.add(sun); this.ship = alienShip(f); this.ship.position.set(0, 60, -160); S.add(this.ship); this.ball = makePlanet(w.look, { segs: 80 }); this.ball.scale.setScalar(150); this.ball.position.set(150, -150, -520); S.add(this.ball); this.base = new Station(f); this.base.root.position.set(-74, 30, -235); S.add(this.base.root); this.jets = new Fighters(S, f, 5, new THREE.Vector3(-70, 24, -220)); this.fire = new Particles(900); this.smoke = new Particles(240, false); S.add(this.smoke.mesh, this.fire.mesh); this.rig = new Rig(st, S, { space: true, near: .5, far: 1600, sway: 3 }); this.rig.cut([0, 0, 0], [0, 0, -60], 46);
    this.spot = halo('#ffffff', 3.4, { opacity: 0, fog: false }); S.add(this.spot); S.add(this.rig.cam); const model = alienShip(f); model.h.visible = false; this.pit = new Cockpit(this.rig.cam, model); this.pit.root.visible = false;
    // where they live
    const C = this.C = makeLand(f); C.environment = st.space.environment; C.environmentIntensity = .7; C.add(new THREE.HemisphereLight('#ffffff', f.dark, 1.2)); const a = new THREE.DirectionalLight('#fff4e0', 2.8), b = new THREE.DirectionalLight(f.color, 2.6); a.position.set(-2, 3, 4); b.position.set(3, 2, -3); C.add(a, b);
    this.folk = Array.from({ length: f.many || 1 }, (_, i) => { const c = dress(new CRITTERS[f.kind]()), k = i ? .72 : 1; c.root.scale.setScalar(f.size * k); c.root.rotation.y = Math.PI; c.x = i ? (i % 2 ? -1.6 : 1.6) : 0; c.root.position.set(c.x, 0, i ? -.9 : 0); C.add(c.root); return c; }); this.call = new Rig(st, C, { near: .1, far: 160, sway: .3 }); this.call.cut([0, 1.5, 6.4], [0, 1.12, 0], 35);
    this.box = el('talk'); this.ask = el('', '', 'b'); this.rows = el('rows'); this.box.append(this.ask, this.rows); ui.layer.append(this.box); this.run(this.story());
  }
  leave() { this.base.free(); this.st.custom = null; this.st.speed = 60; this.au.loop('rumble', 0); }
  crewChanged() { if (this.phase === 'ready' || this.phase === 'fight') { this.assign(); if (this.phase === 'ready') this.cards(); } this.g.sit(); this.g.refresh(); }
  /* ---- who does what. It moves along every stop, and before a battle anybody can swap ---- */
  assign() { const on = this.g.on, T = TEAMS[Math.min(4, on.length)], k = this.g.save.stop + (this.g.save.falls || 0); this.jobs = {}; on.forEach((p, i) => this.jobs[p.slot] = T[(i + k) % T.length]); }
  who(...jobs) { return this.g.on.find(p => jobs.includes(this.jobs[p.slot])); }
  swap(p) { const on = this.g.on, q = on[(on.indexOf(p) + 1) % on.length]; if (!q || q === p) return; [this.jobs[p.slot], this.jobs[q.slot]] = [this.jobs[q.slot], this.jobs[p.slot]]; this.held = this.t; this.au.fx('pop'); this.cards(); this.g.refresh(); }
  cards() { this.show(this.mode === 'flee' ? 'Run away! Your jobs:' : 'Battle! Your jobs:', this.g.on.map(p => { const j = JOBS[this.jobs[p.slot]]; return [j.icon, `${p.name}: ${j.name}`, p.color]; })); }
  *ready() { const { g, ui, au } = this; this.assign(); this.phase = 'ready'; this.cards(); this.box.classList.add('on'); g.refresh(); au.fx('klaxon'); const t0 = this.held = this.t; yield () => (this.t - this.held > 7 && !ui.talking) || this.t - t0 > 17; this.box.classList.remove('on'); yield .4; }
  /* ---- phones ---- */
  phone(p) {
    const j = JOBS[this.jobs[p.slot]];
    if (this.phase === 'vote') return ['talk', { title: this.q, opts: this.opts.map(o => [o[0], o[1]]), pick: this.votes[p.slot] }];
    if (this.phase === 'ready' && j) return ['wait', { title: `${j.icon} ${j.name}`, text: j.text, ...(this.g.on.length > 1 ? { btn: ['🔄 SWAP JOBS', 'swap'] } : {}) }];
    if (this.phase === 'fight' && j) return ['seat', { ctl: j.ctl, title: j.name, tip: j.tip, k: this.fights }];
    return ['wait', { title: this.phase === 'friends' ? '💚 New friends!' : this.phase === 'won' ? '🏳️ They give up!' : this.phase === 'free' ? '💨 We got away!' : this.phase === 'call' ? `📞 ${this.f.name}` : '👽 Somebody is out there', text: 'Look at the TV!', cheer: ['friends', 'won', 'free'].includes(this.phase) }];
  }
  hud(p) {
    if (this.phase !== 'fight') return null; const j = this.jobs[p.slot], h = { h: Math.round(this.g.save.hull), k: this.tip(j) };
    if (j === 'eng') h.c = Math.round(this.charge); if (j === 'scout') h.w = this.cool <= 0 ? 1 : 0;
    if (j === 'nav') h.b = this.radar().map(b => [b.id, r2(clamp(b.x / 42, -1, 1) * .8), r2(clamp(b.d / 56, 0, 1) * 1.6 - .85), b.on ? 1 : 0, b.id ? 1 : this.cool <= 0 ? 3 : 2, r2(b.id ? 1 - clamp(b.d / 60, 0, 1) : 1)]); return h;
  }
  tip(j) {
    if (j === 'eng') return this.charge < 25 ? 'PUMP! PUMP! PUMP!' : this.mode === 'flee' ? 'Power to the ENGINE!' : this.g.save.hull < 45 ? 'We are broken! Lever to REPAIR!' : this.weak ? 'Weak spot! Lever to GUNS!' : JOBS.eng.tip;
    if (j === 'nav') return this.cool <= 0 ? 'Tap their YELLOW ship!' : 'Tap the red blobs to slow them down!'; if (j === 'scout' && this.cool <= 0) return 'Press SCAN!'; if (j === 'gun' && this.weak) return 'Shoot the weak spot!';
    return JOBS[j]?.tip || '';
  }
  // everything around us, as seen from our nose
  radar() { const m = this.me, q = this.ship.position; return [{ id: 0, x: q.x - m.x, y: q.y - m.y, d: -q.z, on: !!this.weak }, ...this.blobs.map(b => ({ id: b.id, x: b.m.position.x - m.x, y: b.m.position.y - m.y, d: -b.m.position.z, on: b.slow }))]; }
  input(p, [k, i, v]) {
    if (k === 'pick' && this.phase === 'vote' && this.opts[i]) { if (this.votes[p.slot] !== i) this.au.fx('tick'); this.votes[p.slot] = i; this.dots(); this.g.refresh(); }
    if (k === 'tap' && i === 'swap' && this.phase === 'ready') this.swap(p); if (this.phase !== 'fight') return; const j = this.jobs[p.slot];
    if (k === 'b' && v) { if (i === 'fire' && (j === 'gun' || j === 'solo')) this.gunS.tap = 1; if (i === 'pump' && j === 'eng') { this.charge = Math.min(100, this.charge + 7); this.au.fx('tick'); } if (i === 'scan' && j === 'scout') this.scan(); }
    if (k === 'lever' && j === 'eng' && POW[i] && i !== this.pow) { this.pow = i; this.au.fx('clunk'); this.note(`POWER TO ${POW[i][1]}`); }
    if (k === 'mark' && j === 'nav') { if (!i) this.scan(); else { const b = this.blobs.find(b => b.id === i); if (b && !b.slow) { b.slow = true; this.au.fx('beep', 3); this.note('BLOB SLOWED DOWN'); } } }
  }
  skip() { if (this.phase !== 'gone') this.off(); }
  off() { if (this.phase === 'gone') return; this.phase = 'gone'; this.g.go('dive'); }
  note(s, secs = 2.2) { this.strip = s; this.stripT = secs; }
  /* ---- talking ---- */
  show(title, rows) { this.ask.textContent = title; this.box.classList.toggle('many', rows.length > 3); this.rows.replaceChildren(...rows.map(([i, t, c]) => { const d = el('', '<b></b><span></span><p></p>'); d.children[0].textContent = i; d.children[1].textContent = t; if (typeof c === 'string' && c[0] === '#') d.children[1].style.color = c; return d; })); }
  dots() { [...this.rows.children].forEach((d, i) => d.lastChild.replaceChildren(...Object.entries(this.votes).filter(([, v]) => v === i).map(([s]) => { const q = el('', '', 'i'); q.style.background = SLOT_COLORS[s]; return q; }))); }
  // everybody taps an answer. Most votes win; the captain breaks a tie
  *vote(q, opts, secs = 24, mix = true) {
    const { g, au } = this; this.q = q; this.opts = mix ? shuffle(opts.slice()) : opts; this.votes = {}; this.show(q, this.opts.map(([i, t]) => [i, t])); this.box.classList.add('on'); this.phase = 'vote'; g.refresh(); au.fx('pop'); const t0 = this.t; let done = 0;
    yield () => { const n = g.on.filter(p => this.votes[p.slot] !== undefined).length; done = n && n >= g.on.length ? done || this.t : 0; return (done && this.t - done > .9) || this.t - t0 > secs; };
    const n = this.opts.map((_, i) => Object.entries(this.votes).filter(([s, v]) => v === i && g.crew[s]?.on).length), top = Math.max(...n), cap = this.votes[g.capSlot], best = n.map((v, i) => v === top ? i : -1).filter(i => i >= 0), i = !top ? Math.max(0, this.opts.findIndex(o => o[2] === 0)) : best.includes(cap) ? cap : best[0];
    [...this.rows.children].forEach((d, k) => d.className = k === i ? 'pick' : 'no'); au.fx('ok'); this.phase = 'call'; g.refresh(); yield 1.1; this.box.classList.remove('on'); return this.opts[i];
  }
  *says(...ids) { for (const id of ids) this.ui.say(id, { name: this.f.name }); yield .05; yield () => !this.ui.talking; }
  *story() {
    const { g, st, ui, au, rig, f } = this, id = 'folk_' + f.id; st.custom = rig; yield .1; ui.fade(false, .6); au.play('dark'); au.fx('klaxon'); yield .5; this.k = 1; ui.say('meet1'); ui.big('SOMEBODY IS IN THE WAY!', '', 2.8, '#c9ff4a'); yield 3.2; yield () => !ui.talking;
    const way = (yield* this.vote('What do we do?', [['📞', 'Talk to them', 'talk'], ['💨', 'Run away', 'run'], ['⚔️', 'Battle stations!', 'fight']], 24, false))[2]; if (way === 'fight') { ui.say('meet_fight'); yield* this.fight(); return; } if (way === 'run') { ui.say('meet_run'); yield* this.flee(); return; }
    yield* this.dial(true); yield* this.says(id + '_hi'); const used = {};
    // like a conversation in the old games: a list of things to say, and you may leave or fight at any time
    for (;;) {
      const say = (yield* this.vote('What do we say?', [['❓', 'Who are you?', 'who'], ['🎁', 'Let’s trade', 'trade'], ['💚', 'Let’s be friends', 'peace'], ['💨', 'We have to go. Bye!', 'run'], ['⚔️', 'Battle stations!', 'fight']].filter(o => !used[o[2]]), 24, false))[2]; used[say] = 1;
      if (say === 'who') { this.joy = .6; yield* this.says(id + '_who'); continue; }
      if (say === 'run') { yield* this.says('alien_run'); yield* this.dial(false); yield* this.flee(); return; }
      if (say === 'fight') { yield* this.angry(id); return; }
      if (say === 'trade') {
        yield* this.says(id + '_want'); const o = yield* this.vote(`What do we give ${f.name}?`, f.gifts); this.react(o[2]);
        if (o[2] > 0) { yield* this.friends(id + '_deal', 'A DEAL!', 'They fixed your whole ship', 100); return; } yield* this.says(o[2] < 0 ? 'alien_mad1' : 'alien_nodeal'); if (this.mood < -1) { yield* this.angry(id); return; } continue;
      }
      for (const n of ['a', 'b']) { yield* this.says(`${id}_${n}`); const o = yield* this.vote(n === 'a' ? `Answer ${f.name}!` : 'And now?', f[n]); this.react(o[2]); yield* this.says(['alien_mad', 'alien_hm', 'alien_ha'][o[2] + 1] + (n === 'a' ? 1 : 2)); }
      if (this.mood === 0) { yield* this.says('alien_last'); const o = yield* this.vote('Are we friends?', LAST); this.react(o[2]); }
      if (this.mood < 0) { yield* this.angry(id); return; } yield* this.friends(id + '_yes', 'FRIENDS!', 'They fixed your ship a bit', 25); return;
    }
  }
  *angry(id) { yield* this.says(id + '_no'); yield* this.dial(false); yield* this.fight(); }
  *friends(line, title, gift, mend) { const { g, ui, au, f } = this; this.phase = 'friends'; g.refresh(); au.play('joy'); au.fx('tada'); ui.big(title, `${f.name} lets you pass`, 3, '#8dff7a'); this.joy = 1; yield* this.says(line); g.save.friends = (g.save.friends || 0) + 1; g.mend(mend); g.store(); ui.big('🎁 A PRESENT!', gift, 2.4, '#ffe14a'); yield 2.4; yield* this.dial(false); this.k = 2; au.fx('whoosh'); ui.say('meet_friend'); yield 2.6; yield () => !ui.talking; ui.fade(true, .5); yield .55; this.off(); }
  react(v) { this.mood += v; this.joy = v > 0 ? 1 : 0; this.mad = v < 0 ? 1 : 0; this.au.fx(v > 0 ? 'ring' : v < 0 ? 'grumble' : 'uhoh', 4); if (v < 0) this.st.hit(.5); this.ui.big(v > 0 ? '😄' : v < 0 ? '😡' : '🤨', '', 1.6); }
  *dial(on) { const { st, ui, au } = this; ui.flash('#9affea', .35); au.fx(on ? 'beep' : 'down', 2); st.custom = on ? this.call : this.rig; this.phase = on ? 'call' : 'look'; this.g.refresh(); if (on) this.call.cut([-1.6, 2.6, 13], [0, 1.6, -3], 46).glide([.3, 1.45, 4.9], [1.15, 1.25, 0], 42, 3); yield on ? 1.6 : .8; }
  /* ---- battle, and running away: the same jobs, another goal ---- */
  begin(mode) { const { g, au, st, me } = this; this.mode = mode; this.fights = (this.fights || 0) + 1; me.x = me.y = me.vx = me.vy = 0; for (const b of this.blobs) b.m.removeFromParent(); this.blobs = []; this.phase = 'fight'; this.k = 3; this.next = 2.8; this.t0 = this.t; this.cool = 3; this.weak = null; this.pit.root.visible = true; this.ball.visible = this.base.root.visible = mode !== 'flee'; st.speed = mode === 'flee' ? -190 : 60; g.let(); g.refresh(); au.play('flight'); au.fx('klaxon'); st.alert = .5; }
  *fight(again) {
    const { g, ui, au, st, f } = this, n = clamp(g.on.length, 1, 4); this.k = 1; if (!again) { this.mode = 'fight'; yield* this.ready(); } this.max = this.hp = [60, 64, 84, 92][n - 1]; this.begin('fight'); this.note('BATTLE STATIONS', 3); ui.big('BATTLE!', '', 2, '#ff6b5d');
    yield () => this.hp <= 0 || this.t - this.t0 > 85; const beat = this.hp <= 0; this.over('won'); this.flag = 1; ui.big(beat ? 'THEY GIVE UP!' : 'THEY RAN OUT OF BLOBS!', '', 3, '#8dff7a'); ui.say(beat ? 'alien_beat' : 'alien_out', { name: f.name }); yield 1; g.mend(8); yield () => !ui.talking; this.k = 2; au.fx('whoosh'); ui.say('meet_won'); yield 2.2; yield () => !ui.talking; ui.fade(true, .5); yield .55; this.off(); void st;
  }
  *flee() {
    const { g, ui, au } = this; this.mode = 'flee'; yield* this.ready(); ui.flash('#cfe4ff', .5); au.fx('warp'); this.max = this.hp = 1; this.gap = 32; this.ship.position.set(0, 4, -60); this.begin('flee'); this.note('REAR WINDOW', 3); ui.big('RUN!', 'They are right behind us', 2.2, '#6affe0');
    yield () => this.gap >= 100 || this.gap <= 0; if (this.gap <= 0) { this.phase = 'look'; g.refresh(); this.note('THEY CAUGHT US', 4); ui.big('THEY CAUGHT US!', 'Now we have to fight', 2.6, '#ff6b5d'); au.fx('uhoh'); yield 2.6; ui.flash('#cfe4ff', .4); this.ship.position.set(0, 4, -60); yield* this.fight(true); return; }
    this.over('free'); this.k = 4; ui.big('WE GOT AWAY!', 'No present, but nobody caught us', 3, '#8dff7a'); au.fx('whoosh'); ui.say('meet_away'); yield 3; yield () => !ui.talking; ui.fade(true, .5); yield .55; this.off();
  }
  over(phase) { const { g, st, au } = this; this.phase = phase; g.refresh(); st.alert = 0; for (const b of this.blobs) this.pop(b); this.blobs = []; this.weak = null; au.play('joy'); au.fx('tada'); }
  *lost() { const { ui, au, g, st } = this; this.phase = 'look'; g.refresh(); au.fx('klaxon'); st.shake = 2; ui.big('THE SHIP IS BREAKING!', '', 2.4, '#ff6b5d'); yield 2; ui.fade(true, .4); yield .45; g.go('boom'); }
  scan() { if (this.cool > 0) return; this.cool = 11; this.weak = { o: new THREE.Vector3(pick([-2.6, 2.6]), pick([-1.2, 2]), 4.2), t: 6.5 }; this.au.fx('ring', 5); this.note('WEAK SPOT FOUND', 3); }
  pop(b) { this.fire.blast(b.m.position.x, b.m.position.y, b.m.position.z, b.r * .8, { colors: [this.f.blob, '#ffffff'], ring: this.f.blob, rich: .6 }); b.m.removeFromParent(); this.au.fx('pop'); }
  spit(dx = 0, from = null) {
    const f = this.f, q = from || this.ship.position, r = from ? 1.1 : 1.5, m = new THREE.Group(); this.goo ||= (() => { const g = new Geo(false, 2); g.ball(1, f.blob, {}, 22); ringOf(7, (a, i) => g.ball(.3, mix(f.blob, '#ffffff', .35), { x: Math.cos(a) * .8, y: Math.sin(a) * .8, z: i % 2 * .5 }, 10)); return g.build(); })(); m.add(new THREE.Mesh(this.goo, lit({ rim: 1, emissive: f.blob, emissiveIntensity: .35 })), halo(f.blob, 5, { opacity: .5, fog: false })); m.scale.setScalar(r); m.position.copy(q); this.S.add(m); this.blobs.push({ id: this.ids++, m, r, u: 0, secs: 4.6, from: q.clone(), to: new THREE.Vector3(this.me.x + dx, this.me.y + R() * 3, -3), dx, arc: R() * 14 }); this.au.fx('spit');
  }
  // what is under the sight: [target, distance on the screen]
  look(p, r) { const C = this.rig.cam, s = this.gunS; V.copy(p).project(C); if (V.z > 1) return null; const x = V.x, y = V.y, k = r / (Math.tan(C.fov * Math.PI / 360) * Math.max(1, C.position.z - p.z)); return { x, y, d: hyp((x - s.x) * C.aspect, y - s.y) - k }; }
  under(extra = 0) {
    let best = null; for (const b of this.blobs) { const q = this.look(b.m.position, b.r); if (q && q.d < .06 + extra && (!best || q.d < best.d)) best = { ...q, b }; } if (best) return best; if (this.seen < .4) return null;
    if (this.weak) { const q = this.look(this.spot.position, 1.1); if (q && q.d < .05 + extra) return { ...q, weak: 1 }; } for (const j of this.jets.live) { const q = this.look(j.o.position, 1.5); if (q && q.d < .05 + extra && (!best || q.d < best.d)) best = { ...q, j }; } const q = this.look(this.ship.position, 4.4); return q && q.d < .04 + extra && (!best || q.d < best.d) ? q : best;
  }
  tickFight(dt) {
    const { g, au, me, f } = this, C = this.rig.cam, s = this.gunS, solo = this.who('solo'), pilot = this.who('pilot', 'scout', 'solo'), gunner = this.who('gun', 'solo'), eng = this.who('eng'), flee = this.mode === 'flee', on = eng && this.charge > 0 ? this.pow : -1, T = this.t - this.t0; this.time = T; C.updateMatrixWorld(); C.matrixWorldInverse.copy(C.matrixWorld).invert();
    // steering
    const v = on === 0 ? 22 : 14; me.vx = damp(me.vx, (pilot?.x || 0) * v, 5, dt); me.vy = damp(me.vy, (pilot?.y || 0) * v * .7, 5, dt); me.x = clamp(me.x + me.vx * dt, -17, 17); me.y = clamp(me.y + me.vy * dt, -8, 8);
    // power
    if (eng) { this.charge = Math.max(0, this.charge - dt * 7); if (on === 2 && g.save.hull < 100) { g.save.hull = Math.min(100, g.save.hull + dt * 1.8); this.ui.hull(g.save.hull); } }
    // scanning: without a scanner on board the computer does it, only slower
    this.cool -= dt; if (this.weak && (this.weak.t -= dt) < 0) this.weak = null; if (this.cool < -4 && !this.who('nav', 'scout')) this.scan();
    // aiming and shooting
    if (gunner) {
      let ax = gunner.ax, ay = gunner.ay; const near = this.under(solo ? 9 : .22); if (solo) { ax = ay = 0; } const slow = near && near.d < .03 ? .6 : 1; s.vx = damp(s.vx, ax * 1.25 * slow, 12, dt); s.vy = damp(s.vy, ay * 1.6 * slow, 12, dt); if (near) { const k = (solo ? 1.5 : .85) * dt; s.x += clamp(near.x - s.x, -k, k); s.y += clamp(near.y - s.y, -k * 1.6, k * 1.6); } s.x = clamp(s.x + s.vx * dt, -.94, .94); s.y = clamp(s.y + s.vy * dt, -.34, .9);
      s.wait -= dt; s.kick = damp(s.kick || 0, 0, 9, dt); if ((gunner.b.fire || s.tap) && s.wait <= 0) { s.wait = on === 1 ? .17 : .27; s.tap = 0; s.kick = 1; au.fx('shot'); const q = this.under(); this.beams.push({ s: gunner.slot, x: s.x, y: s.y, t: 0, hit: !!q, big: on === 1 }); if (q) { s.hits++; if (q.b) { this.pop(q.b); this.blobs = this.blobs.filter(b => b !== q.b); } else if (q.j) { const a = q.j.o.position; this.fire.blast(a.x, a.y, a.z, .7, { colors: ['#ffd86a', '#ffffff'], rich: .4 }); au.fx('hit'); if (this.jets.shot(q.j)) { au.fx('pop'); au.fx('boing2'); this.note('FIGHTER DOWN!'); if (flee) this.gap += 3; else this.hp -= 4; } } else { const n = q.weak ? 3 : 1; if (flee) this.gap += n * .35; else this.hp -= n; this.wob = 1; au.fx('hit'); const a = q.weak ? this.spot.position : this.ship.position; this.fire.blast(a.x + R() * (q.weak ? 1 : 6), a.y + R() * (q.weak ? 1 : 5), a.z + 5, q.weak ? .9 : .5, { colors: ['#ffd86a', '#ffffff'], rich: q.weak ? .5 : .25 }); } } }
    }
    if (flee) this.gap = clamp(this.gap + dt * (on === 0 ? 3.6 : eng ? 1.4 : 2.3), 0, 100);
    // their blobs. Everybody fights in their own way
    if ((this.next -= dt) < 0 && (flee || T < 80)) { const n = g.on.length; this.next = [3.3, 2.5, 2.2, 2][n - 1] * (.8 + Math.random() * .4); if (f.id === 'blub' && Math.random() < .3) { for (const d of [-7, 0, 7]) this.spit(d); this.next += 2; } else if (f.id === 'snips' && Math.random() < .4) { this.spit(-5); this.spit(5); this.next += 1; } else { const J = this.jets.live, j = J.length && Math.random() < .4 && pick(J); this.spit(R() * 3, j ? j.o.position : null); } }
    for (const b of this.blobs.slice()) {
      b.u += dt / b.secs * (b.slow ? .45 : 1); const u = b.u; if (u < .62) { b.to.x = damp(b.to.x, me.x + b.dx, 2.5, dt); b.to.y = damp(b.to.y, me.y, 2.5, dt); } b.m.position.lerpVectors(b.from, b.to, u * u * .55 + u * .45); b.m.position.x += Math.sin(u * Math.PI) * b.arc + (f.id === 'wobble' ? Math.sin(u * 16) * 3 * (1 - u) : 0); b.m.position.y += Math.sin(u * Math.PI) * 3; b.m.rotation.x += dt * 2; b.m.rotation.z += dt * 1.3; if (u < 1) continue;
      this.blobs = this.blobs.filter(q => q !== b); if (Math.abs(b.to.x - me.x) > 4.4 || Math.abs(b.to.y - me.y) > 3.6) { b.m.removeFromParent(); au.fx('whoosh'); this.note('DODGED!'); if (flee) this.gap += 2; continue; }
      this.pop(b); au.fx('splat'); this.ui.flash(f.blob, .4); this.note('WE ARE HIT'); if (eng) this.charge = Math.max(0, this.charge - 10); if (flee) this.gap = Math.max(0, this.gap - 9); if (f.id === 'inka') for (let i = 0; i < 5; i++) this.ink.push({ x: .12 + Math.random() * .76, y: .08 + Math.random() * .5, r: .05 + Math.random() * .09, t: 4.5 }); if (g.hurt(g.save.hull < 35 ? 3 : 5, .9)) { this.scripts = []; this.run(this.lost()); return; }
    }
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, ship, t, k, me, f } = this, q = ship.position, fight = this.phase === 'fight', T = t - (this.t0 || 0), flee = this.mode === 'flee'; this.ball.spin.rotation.y += dt * .02; this.ball.u.t.value = t; this.stripT -= dt; this.ink = this.ink.filter(i => (i.t -= dt) > 0);
    const dash = f.id === 'pinch' ? Math.sign(Math.sin(T * 1.1)) * 9 : 0, far = -24 - this.gap * 1.1, W = k === 1 ? [-3, 1, -31] : k === 2 ? [90, 60, -260] : k === 4 ? [20, 10, -420] : k === 3 ? flee ? [Math.sin(T * .7) * 9 + me.x * .5, 1 + Math.sin(T * 1.1) * 4, far] : [Math.sin(T * .45) * 20 + dash, 1 + Math.sin(T * .8) * 5, -45 + Math.sin(T * .35) * 6] : [0, 60, -160], v = k === 2 || k === 4 ? .9 : 1.7; q.set(damp(q.x, W[0], v, dt), damp(q.y, W[1], v, dt), damp(q.z, W[2], v, dt)); this.wob = damp(this.wob, 0, 5, dt); ship.rotation.set(Math.sin(t * .8) * .08, Math.sin(t * .5) * .25 + (k === 2 ? 2.4 : 0), Math.sin(t * .7) * .1 + Math.sin(t * 40) * .1 * this.wob + (this.flag ? Math.sin(t * 5) * .25 : 0));
    this.base.tick(dt); this.jets.tick(dt, k === 2 && !this.flag ? 'guard' : this.flag || k === 4 ? 'home' : fight || k === 3 ? flee ? 'chase' : 'fight' : 'guard', q, me, k === 3 ? [2, 3, 4, 5][clamp(this.g.on.length, 1, 4) - 1] : 5);
    // Captain Gloom switches his lamp off now and then: only the radar, or a scan, can find him
    const hide = fight && f.id === 'gloom' && !this.weak && T % 13 > 8; if (hide && !this.hid) this.note('WHERE DID THEY GO?', 3); this.hid = hide; this.seen = damp(this.seen, hide ? 0 : 1, 5, dt); ship.visible = this.seen > .4; ship.h.material.opacity = (.2 + Math.sin(t * 3) * .05 + this.wob * .3) * this.seen;
    if (this.weak) { ship.updateMatrixWorld(); this.spot.position.copy(this.weak.o).applyMatrix4(ship.matrixWorld); } this.spot.material.opacity = damp(this.spot.material.opacity, this.weak ? .75 + Math.sin(t * 12) * .25 : 0, 12, dt);
    if (this.pit.root.visible) { const c = this.rig, rock = Math.sin(t * .6) * .3; c.a = c.b = { p: [me.x, me.y + rock, 0], l: [me.x + me.vx * .35, me.y + rock - 11.5 + me.vy * .25, -100], f: 46 }; const a = -me.vx * .011; c.cam.up.set(Math.sin(a), Math.cos(a), 0); this.pit.tick(t, fight || flee ? this.radar().map(b => [b.x, b.y, b.d, b.id ? b.on ? '#ffe14a' : '#ff5d4a' : this.weak ? '#ffffff' : f.color, !b.id]).concat(this.jets.live.map(({ o: { position: p } }) => [p.x - me.x, p.y - me.y, -p.z, f.color, false])) : [], this.wob > .1 ? 4 : 1); }
    if (fight) { this.tickFight(dt); if (this.g.scene !== this) return; if (!flee && this.hp < this.max * .5 && ship.visible && Math.random() < dt * 9) this.smoke.emit({ x: q.x + R() * 5, y: q.y + 2, z: q.z + 3, vy: 3, vx: R() * 2, life: 1.6, s: 1.4, s2: 5, a: .5, ...rgb('#4a4454') }); }
    this.beams = this.beams.filter(b => (b.t += dt * 6) < 1); const h = st.h * st.d; this.fire.tick(dt, h); this.smoke.tick(dt, h);
    if (st.custom === this.call) { const talk = this.ui.talking ? 1 : 0; this.joy = damp(this.joy || 0, this.phase === 'friends' ? 1 : 0, 1.2, dt); this.mad = damp(this.mad || 0, 0, .7, dt); this.folk.forEach((c, i) => { c.tick(dt, { s: this.f.kind === 'octo' ? 2 : this.mad > .25 || (this.f.kind === 'puff' || this.f.kind === 'crab') ? 1 : 0, v: this.joy > .3 ? 3 : 0 }); c.root.position.y = Math.abs(Math.sin(t * (4 + this.joy * 5) + i)) * (.05 * talk + .28 * this.joy) + (this.f.kind === 'puff' ? .3 : this.f.kind === 'shrimp' || this.f.kind === 'crab' ? .18 : 0); c.root.rotation.set(0, Math.PI + Math.sin(t * .7 + i) * .22 + Math.sin(t * 34) * .08 * this.mad, Math.sin(t * 7 + i) * .1 * this.joy + Math.sin(t * 11) * .03 * talk); c.root.scale.setScalar(this.f.size * (i ? .72 : 1) * (1 + this.mad * .18)); }); }
  }
  // the sight, the beams, and the writing on the console
  draw(c, w, h) {
    if (!this.pit.root.visible || this.phase === 'gone') return; const U = h / 720, at = (x, y) => [(x * .5 + .5) * w, (.5 - y * .5) * h], fight = this.phase === 'fight', flee = this.mode === 'flee', t = this.t; c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center';
    const text = (s, x, y, size, color) => { c.font = `900 ${size * U}px ${FONT}`; c.lineWidth = size * .26 * U; c.strokeStyle = 'rgba(8,14,40,.85)'; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); }, bar = (x, y, B, k, color) => { c.fillStyle = 'rgba(8,14,40,.85)'; c.beginPath(); c.roundRect(x - B / 2 - 4 * U, y - 4 * U, B + 8 * U, 22 * U, 11 * U); c.fill(); c.fillStyle = color; c.beginPath(); c.roundRect(x - B / 2, y, Math.max(14 * U, B * clamp(k, 0, 1)), 14 * U, 7 * U); c.fill(); };
    for (const i of this.ink) { c.globalAlpha = Math.min(1, i.t) * .93; c.fillStyle = '#1a0a30'; for (let j = 0; j < 6; j++) { const a = j * 1.05 + i.x * 9, r = i.r * h; c.beginPath(); c.arc(i.x * w + Math.cos(a) * r * .7, i.y * h + Math.sin(a) * r * .7 + (4.5 - i.t) * 9 * U, r * (.45 + (j % 3) * .14), 0, TAU); c.fill(); } } c.globalAlpha = 1;
    for (const b of this.beams) { const [x, y] = at(b.x, b.y), a = 1 - b.t, k = .25 + b.t * .75; for (const side of [.12, .88]) { const x0 = w * side, y0 = h * .72, sx = x0 + (x - x0) * k * .6, sy = y0 + (y - y0) * k * .6; for (const [l, col] of [[b.big ? 19 : 12, SLOT_COLORS[b.s]], [b.big ? 7 : 4, '#ffffff']]) { c.globalAlpha = a * (l > 8 ? .6 : 1); c.strokeStyle = col; c.lineWidth = l * U; c.beginPath(); c.moveTo(sx, sy); c.lineTo(x, y); c.stroke(); } } if (b.hit) { c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = 4 * U; c.beginPath(); c.arc(x, y, (16 + b.t * 34) * U, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
    if (fight) {
      // a box around what we are facing, and around slowed blobs
      const box = (p, r, col) => { const q = this.look(p, r); if (!q || q.y < -.45) return; const [x, y] = at(q.x, q.y), s = Math.max(24 * U, r / (Math.tan(this.rig.cam.fov * Math.PI / 360) * Math.max(4, -p.z)) * h / 2), l = s * .4; c.strokeStyle = col; c.lineWidth = 3.5 * U; c.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.moveTo(x + a * s, y + b * (s - l)); c.lineTo(x + a * s, y + b * s); c.lineTo(x + a * (s - l), y + b * s); } c.stroke(); };
      if (this.seen > .4) box(this.ship.position, 6, '#ffffffc0'); for (const j of this.jets.live) box(j.o.position, 1.8, this.f.color); for (const b of this.blobs) if (b.slow) box(b.m.position, 2.4, '#ffe14a');
      const s = this.gunS, G = this.who('gun', 'solo'); if (G) { const [x, y] = at(s.x, s.y), r = (26 - (s.kick || 0) * 6) * U; for (const [l, col] of [[9, 'rgba(8,14,40,.75)'], [4.5, G.color]]) { c.strokeStyle = col; c.lineWidth = l * U; c.beginPath(); c.arc(x, y, r, 0, TAU); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; c.moveTo(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75); c.lineTo(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45); } c.stroke(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3 * U, 0, TAU); c.fill(); }
    }
    // the message strip along the top of the console
    const near = this.blobs.length, msg = this.stripT > 0 ? this.strip : near ? `${near} BLOB${near > 1 ? 'S' : ''} COMING` : flee ? 'REAR WINDOW' : 'ALL CLEAR'; c.fillStyle = '#050a18'; c.strokeStyle = near ? '#ff5d4a' : '#4affb0'; c.lineWidth = 3 * U; c.beginPath(); c.roundRect(w / 2 - 185 * U, h * .705, 370 * U, 38 * U, 12 * U); c.fill(); c.stroke(); c.font = `800 ${23 * U}px ui-monospace,Consolas,monospace`; c.fillStyle = near && this.stripT <= 0 ? '#ff8a6a' : '#6affb8'; c.fillText(msg, w / 2, h * .705 + 27 * U);
    const [lx] = at(-.72 / (1.72 * Math.tan(23 * Math.PI / 180) * 16 / 9), 0), rx = w - lx, by = h * .955; text(this.f.name, lx, by - 14 * U, 19, '#fff'); if (flee) { bar(rx, by - 6 * U, 200 * U, this.gap / 100, this.gap < 25 ? '#ff5d4a' : '#6affe0'); text(this.gap < 25 ? 'TOO CLOSE!' : 'GETTING AWAY', rx, by - 14 * U, 19, '#fff'); } else { const k = this.hp / this.max; this.shown = this.shown === undefined || k > this.shown ? k : this.shown + (k - this.shown) * .15; bar(lx, by - 6 * U, 200 * U, this.shown, this.f.color); }
    // power, and who does what
    if (this.who('eng')) { POW.forEach(([icon, , col], i) => { const x = w / 2 + (i - 1) * 62 * U, y = h * .815, on = i === this.pow; c.fillStyle = on ? col : 'rgba(8,14,40,.8)'; c.beginPath(); c.arc(x, y, (on ? 25 : 20) * U, 0, TAU); c.fill(); c.font = `${(on ? 26 : 20) * U}px ${FONT}`; c.fillStyle = '#fff'; c.fillText(icon, x, y + 9 * U); }); bar(w / 2, h * .86, 180 * U, this.charge / 100, this.charge < 25 ? (Math.sin(t * 9) > 0 ? '#ff5d4a' : '#8a2a2a') : POW[this.pow][2]); }
    const on = this.g.on.filter(p => this.jobs[p.slot]); on.forEach((p, i) => text(`${JOBS[this.jobs[p.slot]].icon} ${p.name}`, w / 2 + (on.length > 2 ? (i % 2 - .5) * 170 * U : 0), h * (on.length > 2 ? .925 : .92) + (on.length > 2 ? Math.floor(i / 2) : i) * 27 * U, 20, p.color));
  }
}
