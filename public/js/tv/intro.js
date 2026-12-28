// The opening: a tour of a ship that is not pretend at all, a button nobody should press, and a call from Earth.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { theCamp } from './lobby.js';
import { makePlanet, rockGeo } from '../space.js';
import { RESOURCES } from '../fittings.js';
import { crewMat, hatGeo } from '../people.js';
import { halo, rgb, tex } from '../mats.js';
import { Particles } from '../fx.js';
import { clamp, damp, lerp, pick, rng, smooth, TAU } from '../util.js';

const V = new THREE.Vector3(), R = () => Math.random() * 2 - 1;
// a picture on a curved wall around the front of the ship
const wall = (r, h, w, map, o = {}) => { const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI - w / 2, w).scale(-1, 1, 1); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, fog: false, ...o })); };
const starry = (g, x, y, r, c, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .46 : r; g.lineTo(Math.cos(q) * d, Math.sin(q) * d); } g.closePath(); g.fillStyle = c; g.fill(); g.restore(); };
// Outer space, as painted by campers aged six to nine
const painted = () => tex(2048, 1024, (g, w, h) => {
  const r = rng(5); g.fillStyle = '#23307e'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 120, a = r() * .5 - .25; g.strokeStyle = ['#2a3b98', '#1c2768', '#31449f', '#273690'][r() * 4 | 0]; g.globalAlpha = .35; g.lineWidth = 6 + r() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1;
  const cut = (f, dx = 9, dy = 11) => { g.save(); g.shadowColor = 'rgba(8,10,40,.45)'; g.shadowOffsetX = dx * .7; g.shadowOffsetY = dy * .7; g.shadowBlur = 7; f(); g.restore(); }; // everything is cut out of paper
  for (let i = 0; i < 44; i++) { const x = r() * w, y = 60 + r() * 640, s = 14 + r() * 26, a = r() * 1.2; cut(() => starry(g, x, y, s, ['#ffd84a', '#ffe88a', '#ffc12e'][i % 3], a), 5, 7); }
  const spot = (x, y, k, x0, y0) => { g.restore(); g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x0, -y0); }; g.save(); spot(812, 566, .46, 560, 300); cut(() => { g.fillStyle = '#ffeeb8'; g.beginPath(); g.arc(560, 300, 128, 0, TAU); g.fill(); g.fillStyle = '#f0d890'; for (const [x, y, q] of [[498, 246, 22], [628, 372, 28], [640, 232, 14]]) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } g.fillStyle = '#3a2a4a'; g.beginPath(); g.arc(520, 290, 11, 0, TAU); g.arc(596, 290, 11, 0, TAU); g.fill(); g.strokeStyle = '#3a2a4a'; g.lineWidth = 9; g.beginPath(); g.arc(558, 312, 42, .25, Math.PI - .25); g.stroke(); });
  spot(1262, 520, .5, 1490, 330); cut(() => { g.fillStyle = '#ff8a4a'; g.beginPath(); g.arc(1490, 330, 92, 0, TAU); g.fill(); g.strokeStyle = '#ffd08a'; g.lineWidth = 10; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(1490 - Math.sqrt(92 * 92 - i * i * 900) + 8, 330 + i * 30); g.lineTo(1490 + Math.sqrt(92 * 92 - i * i * 900) - 8, 330 + i * 30 + 6); g.stroke(); } g.strokeStyle = '#8fe0c0'; g.lineWidth = 20; g.beginPath(); g.ellipse(1490, 334, 172, 40, -.22, .35, Math.PI - .35); g.stroke(); });
  spot(1030, 452, .5, 1130, 236); cut(() => { g.save(); g.translate(1130, 236); g.rotate(.5); g.fillStyle = '#f4f6ff'; g.beginPath(); g.moveTo(0, -96); g.quadraticCurveTo(48, -40, 40, 60); g.lineTo(-40, 60); g.quadraticCurveTo(-48, -40, 0, -96); g.fill(); g.fillStyle = '#e8413c'; g.beginPath(); g.moveTo(40, 14); g.lineTo(78, 82); g.lineTo(38, 60); g.moveTo(-40, 14); g.lineTo(-78, 82); g.lineTo(-38, 60); g.fill(); g.fillStyle = '#58c8ff'; g.beginPath(); g.arc(0, -18, 19, 0, TAU); g.fill(); g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(-26, 62); g.lineTo(0, 128); g.lineTo(26, 62); g.fill(); g.restore(); }); g.restore();
  g.textAlign = 'center'; cut(() => { g.fillStyle = '#ffffff'; g.font = '900 92px "Comic Sans MS","Chalkboard SE",ui-rounded,system-ui'; g.save(); g.translate(1024, 610); g.rotate(-.03); g.fillText('SPACE', 0, 0); g.font = '700 38px "Comic Sans MS","Chalkboard SE",ui-rounded,system-ui'; g.fillStyle = '#ffd84a'; g.fillText('(pretend)', 120, 42); g.restore(); });
  g.fillStyle = '#e9dcae'; g.globalAlpha = .85; for (const [x, y, a] of [[340, 26, .1], [1024, 20, -.08], [1720, 30, .12]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-70, -20, 140, 44); g.restore(); } g.globalAlpha = 1; g.strokeStyle = '#182257'; g.lineWidth = 5; for (const x of [682, 1366]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, h); g.stroke(); }
  for (let i = 0; i < 46; i++) { const x = r() * w, q = 24 + r() * 80, k = g.createLinearGradient(x - q, 0, x + q, 0), up = i % 2; k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(.5, up ? 'rgba(255,255,255,.085)' : 'rgba(4,6,40,.24)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - q, 0, q * 2, h); } // folds in the cloth
  for (const x of [420, 830, 1230, 1640]) { const k = g.createRadialGradient(x, -60, 20, x, 120, 760); k.addColorStop(0, 'rgba(255,240,205,.34)'); k.addColorStop(.5, 'rgba(255,235,200,.1)'); k.addColorStop(1, 'rgba(255,235,200,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); } const k = g.createLinearGradient(0, h * .5, 0, h); k.addColorStop(0, 'rgba(4,6,36,0)'); k.addColorStop(1, 'rgba(4,6,36,.5)'); g.fillStyle = k; g.fillRect(0, 0, w, h);
});

export class Intro extends Scene {
  enter() { const { st } = this; this.noCap = true; this.mode = 'camp'; this.stuff = []; this.puffs = new Particles(420, false); this.sparks = new Particles(700); st.space.add(this.puffs.mesh, this.sparks.mesh); this.camp = theCamp(st); this.rise = 0; this.vy = 0; this.main = this.run(this.story()); }
  leave() { const { st, au } = this; st.outside = null; this.camp.ship.visible = true; this.cloth?.removeFromParent(); for (const o of this.stuff) { o.removeFromParent(); } this.puffs.mesh.removeFromParent(); this.sparks.mesh.removeFromParent(); this.hat?.removeFromParent(); st.stars.mesh.visible = true; au.loop('rumble', 0); au.loop('wind', 0); this.camp.lift = 0; }
  put(o) { this.st.space.add(o); this.stuff.push(o); return o; }
  crewChanged() { if (this.mode === 'camp') this.gather(); else this.g.sit(); }
  gather() { this.camp.crew(this.g.crew.map(p => p?.on ? { look: p.look, wave: p.wave > 0 } : null)); }
  get again() { return this.g.save.seen || !!this.data.jump; }
  phone(p) {
    const m = this.mode; if (m === 'button') return ['seat', { ctl: ['red'], title: '', tip: 'It is only a decoration...' }]; if (m === 'yes') return ['wait', this.yes[p.slot] ? { title: 'You said YES!', text: 'Look at the TV!', cheer: true } : { title: 'Will you help Earth?', text: '', btn: ['🙋 YES!', 'yes'] }];
    if (m === 'find') { const r = RESOURCES[this.ask], f = this.found[p.slot]; return ['wait', f === 1 ? { title: `${r.icon} You found it!`, text: 'Look at the TV!', cheer: true } : { title: f ? 'Not that one! Try again' : 'Find it and tap it!', text: r.name, btns: RESOURCES.map((q, i) => [q.icon, 'find' + i]), icons: true }]; }
    return ['wait', { title: { camp: 'Welcome to the Fun Zone!', up: 'HOLD ON!', space: 'We’re in space!', call: '📡 Earth Command', hat: '🎩 Who’s the Captain?' }[m] || 'Look at the TV!', text: m === 'look' ? 'Something is happening!' : 'Look at the TV!', skip: this.again, cheer: m === 'space' }];
  }
  input(p, m) { if (this.mode === 'find' && m[0] === 'tap' && /^find\d$/.test(m[1]) && this.found[p.slot] !== 1) { const ok = m[1] === 'find' + this.ask; this.found[p.slot] = ok ? 1 : 2; this.au.fx(ok ? 'join' : 'boing2', p.slot); this.g.refresh(); return; } if (this.mode === 'button' && m[0] === 'b' && m[1] === 'red' && m[2] && !this.pressed) { this.pressed = p; this.au.fx('button'); } if (this.mode === 'yes' && m[0] === 'tap' && m[1] === 'yes' && !this.yes[p.slot]) { this.yes[p.slot] = 1; this.au.fx('join', p.slot); this.st.cheer = 1.2; this.g.refresh(); } }
  set(m) { this.mode = m; this.g.refresh(); }
  // jump ahead: past the tour first, then past the rest
  skip() { if (this.mode === 'camp') { this.main.done = true; this.scripts = []; this.ui.hush(); this.main = this.run(this.launch()); } else this.done(); }
  done(cap) { const { g } = this, on = g.on; g.save.cap = cap ?? pick(on)?.slot ?? 0; g.save.seen = true; g.store(); this.noCap = false; g.go('map'); }
  /* ---- the tour ---- */
  *story() {
    const { st, ui, au, camp, g } = this; st.custom = camp; this.gather(); au.play('camp'); yield .6; camp.botO = { talk: 1, point: 1 }; yield* this.say(this.data?.trained ? 'zone1b' : 'zone1'); camp.botO = { talk: 1 }; yield* this.say('zone2', 'zone3'); camp.botO = { talk: 1, point: 1 }; yield* this.say('zone4'); camp.botO = {}; ui.fade(true, .4); yield .45; yield* this.launch();
  }
  /* ---- sitting in the big chairs, with a painted sky outside ---- */
  stagey() { const { st } = this; st.custom = null; st.stars.mesh.visible = false; st.speed = 6; this.cloth = this.put(wall(620, 1147, 3.7, painted())); this.cloth.position.y = 40; st.look.mood(); }
  /* ---- the button ---- */
  *launch() {
    const { g, st, ui, au } = this; this.set('look'); if (!this.cloth) { this.stagey(); g.sit(); Object.assign(st.screens.info, { trip: null, name: '', stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100 }); ui.fade(false, .6); } au.play(''); this.pressed = null; yield .8; ui.say('zone5'); yield 2.4; this.set('button'); const t0 = this.t; yield () => this.pressed || this.t - t0 > 11; if (this.pressed) { const p = this.pressed; ui.big(`${p.name} pressed it!`, '', 2.4, p.color); ui.say('zone_press', { now: true }); } else { au.fx('button'); ui.say('zone_oops', { now: true }); } this.set('up'); st.alert = 1; au.fx('klaxon'); yield 1.2;
    st.shake = .7; this.rum = .3; yield () => !ui.talking; ui.say('launch1'); yield 1.5; st.outside = this.camp.window(); st.outside.front.add(this.cloth, this.puffs.mesh); this.camp.crew([null, null, null, null]); this.camp.u.up.value = 0; this.fall = .01; au.fx('crash'); st.hit(.6); yield 2.2; st.shake = 1.5; this.rum = .6; yield () => !ui.talking;
    // from outside
    const camp = this.camp; camp.bot.root.visible = false; camp.ship.visible = true; st.custom = camp; camp.mood(st.look); camp.pose(1); this.out = .01; au.fx('whoosh'); au.fx('bigboom'); ui.big('LIFT OFF!', '', 2.2, '#ff8a3d'); yield 4.3; this.out = 0; camp.bot.root.visible = true; camp.ship.visible = false; camp.shake = 0; st.look.mood();
    // everybody up
    const rig = new Rig(st, st.inside, { space: true }); rig.cut([.3, 2.15, -40.2], [0, 1.45, -35.4], 60).glide([-.4, 2.0, -39.6], [0, 1.4, -35.4], 56, 5); st.custom = rig; st.alert = 0; st.shake = 2.2; st.cheer = 6; this.go = .01; ui.say('launch2'); yield () => !ui.talking; yield .3; st.custom = null; yield .7; this.through = .001; st.stars.mesh.visible = true; yield 3.1; st.cheer = 0; yield .4;
    // and out into the quiet
    this.rum = 0; st.shake = 0; au.play('stars'); this.set('space'); this.float = 1; const E = this.earth = this.put(makePlanet('earth', { segs: 110 })); E.position.set(74, -70, -330); E.scale.setScalar(104); this.ew = 0; st.cheer = 2.4; yield 3.4; this.float = 0;
    yield* this.hello(); yield* this.asteroid(); yield* this.why(); yield* this.crown();
  }
  /* ---- Commander Okafor would like her ship back ---- */
  *hello() { const { au } = this; this.set('call'); au.fx('join', 0); yield .5; yield* this.say('call1'); yield .5; yield* this.say('call2'); yield .3; yield* this.say('call3'); }
  /* ---- the asteroid ---- */
  *asteroid() {
    const { st, ui, au } = this, E = this.earth, d = new THREE.Vector3(-.5, .52, .69).normalize(), to = E.position.clone().addScaledVector(d, 104), from = new THREE.Vector3(-236, 26, -214); E.u.hp.value.copy(d); const M = this.rock = this.put(new THREE.Group()); const m = new THREE.Mesh(rockGeo(2, 1), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffb088' })); m.scale.setScalar(14); M.add(m, halo('#ff6a1f', 120, { opacity: .55 }), halo('#ffc27a', 44, { opacity: .5 })); M.position.copy(from); this.set('look'); ui.say('rock1'); yield 2.6; au.fx('meteor'); for (let u = 0; u < 1; u += 1 / 120) { const k = u * u * .55 + u * .45; M.position.lerpVectors(from, to, k); M.position.y += Math.sin(k * Math.PI) * 26; const s = lerp(1, .42, k); M.scale.setScalar(s); if (u > .42 && !this.near) { // see it from close by
        const C = this.near = new Rig(st, st.space, { near: 1, far: 5000 }); C.cut([-74, 58, -96], [10, -8, -250], 50).glide([-52, 44, -120], [22, -16, -256], 46, 7); st.custom = C; } m.rotation.x += .06; for (let i = 0; i < 3; i++) this.sparks.emit({ x: M.position.x + R() * 5 * s, y: M.position.y + R() * 5 * s, z: M.position.z + R() * 5, vx: R() * 5, vy: R() * 5, life: 1.5, s: 11 * s, s2: 1, ...rgb(i ? '#ff7a2a' : '#ffe0b0') }); yield 1 / 32; }
    M.visible = false; ui.flash('#ffd9a8', .9); au.fx('splash'); au.fx('boom', 2); st.hit(.5); this.hitT = .001; const c = [rgb('#fff0d0'), rgb('#ff8a3a')]; this.sparks.burst(150, i => { V.copy(d).multiplyScalar(26 + Math.random() * 40); return { x: to.x + R() * 5, y: to.y + R() * 5, z: to.z + R() * 5, vx: V.x + R() * 30, vy: V.y + R() * 30, vz: V.z + R() * 24, drag: .9, life: 1.2 + Math.random() * 1.4, s: 5 + Math.random() * 6, s2: .5, ...c[i % 2] }; }); yield 1.6; ui.say('rock2'); yield 2.4; this.near?.glide([-10, 60, -40], [60, -50, -310], 52, 5); yield .6; this.sick = .001; au.fx('uhoh'); yield () => !ui.talking; yield .5; if (st.custom === this.near) st.custom = null;
  }
  /* ---- what is going on, and what Earth needs ---- */
  *why() {
    const { ui, au, g } = this; this.set('call'); yield* this.say('why0'); const show = []; for (const [i, r] of RESOURCES.entries()) { ui.say('why' + (i + 1)); yield 1.2; show.push([r.icon, r.name, false]); ui.todo(show); au.fx('beep', i % 4); this.ask = i; this.found = {}; this.set('find'); const t0 = this.t; yield () => !ui.talking && (g.on.every(p => this.found[p.slot] === 1) || this.t - t0 > 11); if (Object.values(this.found).includes(1)) { au.fx('ok'); this.st.cheer = .8; } yield .35; } this.set('call');
    yield* this.say('call4', 'call5'); this.yes = {}; this.set('yes'); const t0 = this.t; yield () => (g.on.length && g.on.every(p => this.yes[p.slot])) || this.t - t0 > 12; this.set('call'); au.fx('tada'); this.st.cheer = 2; ui.todo(null); yield .8;
  }
  /* ---- a hat with a mind of its own ---- */
  *crown() {
    const { g, st, ui, au } = this; this.set('hat'); const rig = new Rig(st, st.inside, { space: true }); rig.cut([.2, 2.3, -40.3], [.2, 1.5, -35.2], 60).glide([0, 2.1, -40], [0, 1.45, -35.2], 57, 6); st.custom = rig; const on = g.on, chosen = pick(on), H = this.hat = new THREE.Mesh(hatGeo(), crewMat()); st.inside.add(H); H.visible = false; ui.say('call6'); yield .9;
    const seats = st.sitting.filter(Boolean).map(p => ({ p, slot: p.slot, h: v => { p.head.getWorldPosition(v); return v; }, k: p.k * (p.head.scale.x || 1) * 2 })), end = seats.find(s => s.slot === chosen?.slot) || seats[0], stops = [end]; for (let i = 0; i < 4; i++) { const c = seats.filter(s => s !== stops[0]); if (c.length) stops.unshift(pick(c)); }
    if (!end) { this.done(); return; } H.visible = true; const a = new THREE.Vector3(1, 6.6, -36.6), b = new THREE.Vector3(); let k0 = 1; for (const [i, s] of stops.entries()) { const last = i === stops.length - 1, secs = i ? .52 : .7, high = i ? 1.15 + (last ? .5 : 0) : 0; for (let u = 0; u < 1; u += 1 / (60 * secs)) { s.h(b); H.position.lerpVectors(a, b, i ? u : u * u); H.position.y += Math.sin(u * Math.PI) * high; H.rotation.set(Math.sin(u * Math.PI) * .5, i ? u * TAU : 0, 0); H.scale.setScalar(lerp(k0, s.k, u)); yield 1 / 60; } s.h(a); k0 = s.k; H.rotation.set(0, 0, 0); H.position.copy(a); if (!last) { au.fx('boing2'); if (s.p) s.p.body.position.y = -.1; yield .06; } }
    H.visible = false; au.fx('tada'); if (chosen) { g.save.cap = chosen.slot; this.noCap = false; g.sit(); g.roster(); ui.big(`Captain ${chosen.name}!`, '', 3, chosen.color); } st.cheer = 2.8; yield 3; this.done(chosen?.slot);
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, au, camp } = this, t = this.t, h = st.h * st.d; if (this.mode === 'camp') this.gather();
    if (this.cloth) { this.cloth.rotation.z = this.rum ? Math.sin(t * 31) * .006 * this.rum : Math.sin(t * .7) * .004; if (this.fall) { this.fall += dt; this.cloth.position.y = 40 - this.fall * this.fall * 420; this.cloth.rotation.z = this.fall * .1; if (this.fall > 2.4) { this.cloth.removeFromParent(); this.cloth = null; this.fall = 0; } } } if (st.outside && st.custom !== camp) camp.tick(dt);
    if (this.rum !== undefined) au.loop('rumble', this.rum);
    if (this.out) { this.out += dt; const u = this.out; camp.lift = 6 * u * u + (u > 1 ? (u - 1) ** 2 * 7 : 0); camp.ship.position.y = 17.3 + camp.lift; camp.ship.thrust(1.3, t); camp.blast(dt, clamp(2.4 - u * .5, .4, 2)); camp.shake = 2.4; camp.pose(1); camp.u.up.value = smooth(1.5, 5, u) * .6; for (const l of camp.ship.legs) l.scale.y = 1 - smooth(.8, 2, u) * .99; }
    // clouds rush down past the window, then the stars come out
    if (this.go) { this.go += dt; const u = this.go, v = Math.min(420, u * 120), O = st.outside, T = this.through ? this.through += dt : 0, P = this.puffs; if (O) { O.at.y += v * dt * .5; O.front.position.copy(O.at); camp.u.up.value = smooth(.6, 6, u) * .8; }
      for (let n = dt * (T ? T < .8 ? 26 : 0 : 30); n > 0; n--) if (Math.random() < n) { const near = T > 0; P.emit({ x: R() * (near ? 120 : 230), y: near ? 190 : 170, z: near ? -110 - Math.random() * 60 : -90 - Math.random() * 250, vy: near ? -330 : -v * .8 - 60, life: near ? 1.5 : 2, s: near ? 250 : 80, s2: near ? 300 : 110, a: near ? .97 : .75, ...rgb(T > .5 ? '#7a78c8' : near ? '#c9a6d8' : pick(['#ffb9b4', '#e8a0c4', '#c99ad8'])) }); }
      if (O && T > .95) { st.outside = null; st.space.add(P.mesh); camp.ship.visible = true; } au.loop('wind', T < 1.6 ? .12 : 0, 1.5); if (!this.float && !this.earth) st.shake = T ? lerp(2, .2, smooth(.8, 2.6, T)) : 2.2; st.tilt.x = damp(st.tilt.x, T < 1.2 ? .1 : 0, 2, dt); if (T > 3) this.go = 0; }
    // nothing weighs anything
    if (this.float !== undefined) { this.fk = damp(this.fk || 0, this.float, 2.4, dt); st.sitting.forEach((p, i) => { if (!p) return; p.root.position.y = .6 - .5 * p.k + this.fk * (.34 + Math.sin(t * 1.5 + i * 2) * .14); p.root.rotation.z = this.fk * Math.sin(t * 1.1 + i) * .16; }); }
    const E = this.earth; if (E) { this.ew = Math.min(1, this.ew + dt * .5); E.u.t.value = t; if (this.hitT) { this.hitT += dt; E.u.hit.value = Math.min(1.6, this.hitT * .34); } if (this.sick) { this.sick = Math.min(1, this.sick + dt / 5); E.u.sick.value = smooth(0, 1, this.sick); } }
    this.puffs.tick(dt, h); this.sparks.tick(dt, h);
  }
}
