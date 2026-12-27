// The opening: a very cardboard space camp, a button nobody should press, and a call from Earth.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { Field } from './field.js';
import { theCamp } from './lobby.js';
import { makePlanet, rockGeo } from '../space.js';
import { RESOURCES } from '../fittings.js';
import { crewMat, hatGeo } from '../people.js';
import { halo, Particles, rgb, tex } from '../mats.js';
import { clamp, damp, lerp, pick, rng, smooth, TAU } from '../util.js';

const V = new THREE.Vector3(), R = () => Math.random() * 2 - 1;
// a picture on a curved wall around the front of the ship
const wall = (r, h, w, map, o = {}) => { const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI - w / 2, w).scale(-1, 1, 1); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, fog: false, ...o })); };
const starry = (g, x, y, r, c, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .46 : r; g.lineTo(Math.cos(q) * d, Math.sin(q) * d); } g.closePath(); g.fillStyle = c; g.fill(); g.restore(); };
// Outer space, as painted by campers aged six to nine
const painted = () => tex(2048, 1024, (g, w, h) => {
  const r = rng(5); g.fillStyle = '#23307e'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 120, a = r() * .5 - .25; g.strokeStyle = ['#2a3b98', '#1c2768', '#31449f', '#273690'][r() * 4 | 0]; g.globalAlpha = .35; g.lineWidth = 6 + r() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1;
  const cut = (f, dx = 9, dy = 11) => { g.save(); g.translate(dx, dy); g.filter = 'brightness(0) opacity(.35)'; f(); g.restore(); f(); };
  for (let i = 0; i < 44; i++) { const x = r() * w, y = 60 + r() * 640, s = 14 + r() * 26, a = r() * 1.2; cut(() => starry(g, x, y, s, ['#ffd84a', '#ffe88a', '#ffc12e'][i % 3], a), 5, 7); }
  const spot = (x, y, k, x0, y0) => { g.restore(); g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x0, -y0); }; g.save(); spot(812, 566, .46, 560, 300); cut(() => { g.fillStyle = '#ffeeb8'; g.beginPath(); g.arc(560, 300, 128, 0, TAU); g.fill(); g.fillStyle = '#f0d890'; for (const [x, y, q] of [[498, 246, 22], [628, 372, 28], [640, 232, 14]]) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } g.fillStyle = '#3a2a4a'; g.beginPath(); g.arc(520, 290, 11, 0, TAU); g.arc(596, 290, 11, 0, TAU); g.fill(); g.strokeStyle = '#3a2a4a'; g.lineWidth = 9; g.beginPath(); g.arc(558, 312, 42, .25, Math.PI - .25); g.stroke(); });
  spot(1262, 520, .5, 1490, 330); cut(() => { g.fillStyle = '#ff8a4a'; g.beginPath(); g.arc(1490, 330, 92, 0, TAU); g.fill(); g.strokeStyle = '#ffd08a'; g.lineWidth = 10; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(1490 - Math.sqrt(92 * 92 - i * i * 900) + 8, 330 + i * 30); g.lineTo(1490 + Math.sqrt(92 * 92 - i * i * 900) - 8, 330 + i * 30 + 6); g.stroke(); } g.strokeStyle = '#8fe0c0'; g.lineWidth = 20; g.beginPath(); g.ellipse(1490, 334, 172, 40, -.22, .35, Math.PI - .35); g.stroke(); });
  spot(1030, 452, .5, 1130, 236); cut(() => { g.save(); g.translate(1130, 236); g.rotate(.5); g.fillStyle = '#f4f6ff'; g.beginPath(); g.moveTo(0, -96); g.quadraticCurveTo(48, -40, 40, 60); g.lineTo(-40, 60); g.quadraticCurveTo(-48, -40, 0, -96); g.fill(); g.fillStyle = '#e8413c'; g.beginPath(); g.moveTo(40, 14); g.lineTo(78, 82); g.lineTo(38, 60); g.moveTo(-40, 14); g.lineTo(-78, 82); g.lineTo(-38, 60); g.fill(); g.fillStyle = '#58c8ff'; g.beginPath(); g.arc(0, -18, 19, 0, TAU); g.fill(); g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(-26, 62); g.lineTo(0, 128); g.lineTo(26, 62); g.fill(); g.restore(); }); g.restore();
  g.textAlign = 'center'; cut(() => { g.fillStyle = '#ffffff'; g.font = '900 92px "Comic Sans MS","Chalkboard SE",ui-rounded,system-ui'; g.save(); g.translate(1024, 610); g.rotate(-.03); g.fillText('SPACE', 0, 0); g.font = '700 38px "Comic Sans MS","Chalkboard SE",ui-rounded,system-ui'; g.fillStyle = '#ffd84a'; g.fillText('(pretend)', 120, 42); g.restore(); });
  g.fillStyle = '#e9dcae'; g.globalAlpha = .85; for (const [x, y, a] of [[340, 26, .1], [1024, 20, -.08], [1720, 30, .12]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-70, -20, 140, 44); g.restore(); } g.globalAlpha = 1; g.strokeStyle = '#182257'; g.lineWidth = 5; for (const x of [682, 1366]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, h); g.stroke(); }
});
// the real evening outside: hills, trees, tents and the parking lot
const evening = () => tex(2048, 1024, (g, w, h) => {
  const r = rng(9), s = g.createLinearGradient(0, 0, 0, h * .8); s.addColorStop(0, '#141a52'); s.addColorStop(.4, '#5a3088'); s.addColorStop(.74, '#e0647a'); s.addColorStop(1, '#ffb46a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 260; i++) { g.globalAlpha = r() * .8; g.fillRect(r() * w, r() * h * .42, 2.5, 2.5); } g.globalAlpha = 1;
  g.fillStyle = '#6a3a80'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, 776 + Math.sin(x * .006) * 26 + Math.sin(x * .017) * 9); g.lineTo(w, h); g.fill(); g.fillStyle = '#2b2458'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 12) g.lineTo(x, 836 + Math.sin(x * .009 + 2) * 9); g.lineTo(w, h); g.fill();
  for (let i = 0; i < 150; i++) { const x = r() * w, y = 846 + r() * 26, k = 24 + r() * 36; g.fillStyle = i % 2 ? '#1f1c4a' : '#262257'; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x, y - k * (.5 + j * .36)); g.lineTo(x + k * (.36 - j * .07), y - k * j * .27); g.lineTo(x - k * (.36 - j * .07), y - k * j * .27); g.fill(); } }
  g.fillStyle = '#34406a'; g.fillRect(0, 880, w, 144); for (let i = 0; i < 44; i++) { const x = 20 + i * 46 + r() * 8, c = ['#e8584a', '#4ab0e8', '#f0c040', '#8ad06a', '#d8dcee'][r() * 5 | 0]; g.fillStyle = c; g.beginPath(); g.roundRect(x, 896, 34, 14, 5); g.fill(); g.beginPath(); g.roundRect(x + 7, 887, 20, 12, 4); g.fill(); g.fillStyle = '#ffe9a0'; g.fillRect(x + 30, 900, 4, 4); }
  for (const [x, c] of [[420, '#ff7a4a'], [560, '#4ab8d8'], [1480, '#ffc93c'], [1610, '#9a6bff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 56, 884); g.lineTo(x, 806); g.lineTo(x + 56, 884); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(x - 14, 884); g.lineTo(x, 834); g.lineTo(x + 14, 884); g.fill(); }
});

export class Intro extends Scene {
  enter() { const { st } = this; this.noCap = true; this.mode = 'camp'; this.stuff = []; this.puffs = new Particles(420, false); this.sparks = new Particles(700); st.space.add(this.puffs.mesh, this.sparks.mesh); this.camp = theCamp(st); this.rise = 0; this.vy = 0; this.main = this.run(this.story()); }
  leave() { const { st, au } = this; this.f?.free(); for (const o of this.stuff) { o.removeFromParent(); } this.puffs.mesh.removeFromParent(); this.sparks.mesh.removeFromParent(); this.hat?.removeFromParent(); st.stars.mesh.visible = true; st.bot.root.position.y = 0; st.bot.root.rotation.z = 0; au.loop('rumble', 0); au.loop('wind', 0); this.camp.lift = 0; }
  put(o) { this.st.space.add(o); this.stuff.push(o); return o; }
  crewChanged() { if (this.mode === 'camp') this.gather(); else this.g.sit(); }
  gather() { this.camp.crew(this.g.crew.map(p => p?.on ? { look: p.look, wave: p.wave > 0 } : null)); }
  get again() { return this.g.save.seen || !!this.data.jump; }
  phone(p) {
    const m = this.mode; if (m === 'drill' && this.f) return ['seat', { ctl: this.f.controls(p), title: this.f.title(p) }]; if (m === 'button') return ['seat', { ctl: ['red'], title: '', tip: 'Whatever you do...' }];
    return ['wait', { title: { camp: 'Welcome to Space Camp!', up: 'HOLD ON!', space: 'We’re in space!', call: '📡 Earth Command', hat: '🎩 Who’s the Captain?' }[m] || 'Look at the TV!', text: 'Look at the TV!', skip: this.again, cheer: m === 'space' }];
  }
  hud(p) { return this.mode === 'drill' && this.f ? this.f.hud(p) : null; }
  input(p, m) { if (this.mode === 'drill') this.f?.input(p, m); else if (this.mode === 'button' && m[0] === 'b' && m[1] === 'red' && m[2] && !this.pressed) { this.pressed = p; this.au.fx('button'); } }
  set(m) { this.mode = m; this.g.refresh(); }
  // jump ahead: past the practice first, then past the rest
  skip() { if (this.mode === 'camp' || this.mode === 'drill') { this.main.done = true; this.scripts = []; this.ui.hush(); this.endDrill(); this.main = this.run(this.launch()); } else this.done(); }
  done(cap) { const { g } = this, on = g.on; g.save.cap = cap ?? pick(on)?.slot ?? 0; g.save.seen = true; g.store(); this.noCap = false; g.go('map'); }
  /* ---- at camp ---- */
  *story() {
    const { st, ui, au, camp, g } = this; st.custom = camp; this.gather(); au.play('camp'); yield .6; camp.botO = { talk: 1 }; yield* this.say('camp1'); camp.botO = { talk: 1, point: 1 }; yield* this.say('camp2'); camp.botO = {}; ui.fade(true, .4); yield .45; yield* this.drill(); yield* this.launch();
  }
  /* ---- practice, with hula hoops ---- */
  stagey() { const { st } = this; st.custom = null; st.stars.mesh.visible = false; st.speed = 6; this.cloth = this.put(wall(620, 1147, 3.7, painted())); this.cloth.position.y = 40; }
  *drill() {
    const { g, st, ui, au } = this, n = Math.max(1, g.on.length); this.stagey(); const f = this.f = new Field(this, { toy: true }); f.base = 46; f.safe = true; g.sit(); this.set('drill'); Object.assign(st.screens.info, { trip: null, name: 'Cardboard', stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100 }); ui.fade(false, .6); const T = f.tips, watch = 'Watch the TV. Your turn is coming!'; Object.assign(T, { pilot: watch, gun: watch, eng: watch, nav: watch }); yield .7;
    // hoops
    ui.say(n === 1 ? 'camp_solo' : 'camp_pilot'); T.pilot = 'Steer through the hoops'; let got = 0, seen = 0, gone = 0; f.onRing = () => got++; f.onMiss = () => gone++; const hoop = () => { const i = seen++; f.ring([11, -12, 7, -8, 13, 0, -11][i % 7], [2, 5, -4, 4, -2, 6, 0][i % 7], { z: -250 }); }; const t0 = this.t; let last = -9; yield () => { if (this.t - last > 2.1 && seen < 9 && got < 4) { last = this.t; hoop(); } f.guide = f.of('ring').filter(o => !o.done).sort((a, b) => b.z - a.z)[0] || null; return got >= 4 || this.t - t0 > 24; }; f.guide = null; au.fx('tada'); st.cheer = 1.4; ui.say('camp_pilot2'); yield 1.6; f.clear();
    // cardboard rocks
    const box = need => { for (const [x, y, z] of [[-34, 9, -170], [-15, -5, -150], [3, 11, -180], [19, -3, -150], [37, 7, -175]]) f.rock(1, f.x * .5 + x, f.y * .5 + y, { z, hold: true, hp: 1, need }); }; let shot = 0; f.onKill = o => { shot++; if (o.mark) this.duo = (this.duo || 0) + 1; }; ui.say('camp_gun'); if (n > 1) T.pilot = 'Nice flying! Now watch the Gunner'; T.gun = n === 1 ? '' : 'Aim, then hold FIRE'; if (n === 1) T.pilot = 'Right thumb aims. It fires by itself!'; box(); f.safe = false; const t1 = this.t; yield () => shot >= 5 || this.t - t1 > 22; au.fx('tada'); st.cheer = 1.4; ui.say('camp_gun2'); yield 1.9;
    // beach balls
    const who = n < 3 ? 'pilot' : 'eng'; f.safe = true; f.clear(); T.gun = n === 1 ? '' : 'Great shooting! Rest your thumb'; T[who] = 'Press SHIELD just before they hit'; ui.say('camp_shield'); let ok = 0, balls = 0; f.onBlock = () => ok++; yield 2.2; const t2 = this.t; let lb = -9; yield () => { if (this.t - lb > 2.3 && balls < 6 && ok < 2) { lb = this.t; balls++; f.charge = 100; f.ball(f.x + R() * 2, f.y + R() * 2, { z: -210, vz: 34 }); } return ok >= 2 || this.t - t2 > 18; }; au.fx('tada'); st.cheer = 1.4; ui.say('camp_shield2'); yield 1.8;
    // four of us: marking targets
    if (n > 3) { f.clear(); T.eng = 'BOING! Lovely.'; T.nav = 'Tap the dots on your radar!'; T.gun = 'Shoot the ones with a yellow box'; ui.say('camp_nav'); this.duo = 0; box(true); f.safe = false; const t3 = this.t; yield () => this.duo >= 4 || this.t - t3 > 20; au.fx('tada'); st.cheer = 1.4; ui.say('camp_nav2'); yield 1.8; }
    yield () => !ui.talking; yield* this.say('camp3');
  }
  endDrill() { this.f?.free(); this.f = null; }
  /* ---- the button ---- */
  *launch() {
    const { g, st, ui, au } = this; this.endDrill(); this.set('look'); if (!this.cloth) { this.stagey(); g.sit(); ui.fade(false, .3); } au.play(''); this.pressed = null; ui.say('camp4'); yield 2.4; this.set('button'); const t0 = this.t; yield () => this.pressed || this.t - t0 > 11; if (this.pressed) { const p = this.pressed; ui.big(`${p.name} pressed it!`, '', 2.4, p.color); ui.say('camp_press', { now: true }); } else { au.fx('button'); ui.say('camp_oops', { now: true }); } this.set('up'); st.alert = 1; au.fx('klaxon'); yield 1.2;
    st.shake = .7; this.rum = .3; yield () => !ui.talking; ui.say('launch1'); yield 1.5; const dusk = this.dusk = this.put(wall(1500, 3150, 4.2, evening())); dusk.position.y = 1010; this.fall = .01; au.fx('crash'); st.hit(.6); yield 2.2; st.shake = 1.5; this.rum = .6; yield () => !ui.talking;
    // from outside
    const camp = this.camp; camp.crew([null, null, null, null]); camp.bot.root.visible = false; st.custom = camp; camp.pose(1); this.out = .01; au.fx('whoosh'); au.fx('bigboom'); ui.big('LIFT OFF!', '', 2.2, '#ff8a3d'); yield 4.3; this.out = 0; camp.bot.root.visible = true;
    // everybody up
    const rig = new Rig(st, st.inside, { space: true }); rig.cut([.3, 2.15, -40.2], [0, 1.45, -35.4], 60).glide([-.4, 2.0, -39.6], [0, 1.4, -35.4], 56, 5); st.custom = rig; st.alert = 0; st.shake = 2.2; st.botO = { panic: 1 }; st.cheer = 6; this.go = .01; ui.say('launch2'); yield () => !ui.talking; yield .3; st.custom = null; st.stars.mesh.visible = true; yield 2.4; st.cheer = 0; yield 1.2;
    // and out into the quiet
    this.rum = 0; st.shake = 0; au.play('stars'); this.set('space'); this.float = 1; const E = this.earth = this.put(makePlanet('earth', { segs: 110 })); E.position.set(74, -70, -330); E.scale.setScalar(104); this.ew = 0; ui.say('launch3'); st.cheer = 2.4; yield () => !ui.talking; yield 1; this.float = 0;
    yield* this.meteor(); yield* this.call(); yield* this.crown();
  }
  /* ---- the blue rock ---- */
  *meteor() {
    const { st, ui, au } = this, E = this.earth, d = new THREE.Vector3(-.5, .52, .69).normalize(), to = E.position.clone().addScaledVector(d, 104), from = new THREE.Vector3(-236, 26, -214); E.u.hp.value.copy(d); const M = this.rock = this.put(new THREE.Group()); const m = new THREE.Mesh(rockGeo(2, 1), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#9fd8ff' })); m.scale.setScalar(11); M.add(m, halo('#3f9dff', 130, { opacity: .9 }), halo('#bfe8ff', 46, { opacity: .9 })); M.position.copy(from); this.set('look'); ui.say('meteor1'); au.fx('meteor'); for (let u = 0; u < 1; u += 1 / 120) { const k = u * u * .55 + u * .45; M.position.lerpVectors(from, to, k); M.position.y += Math.sin(k * Math.PI) * 26; const s = lerp(1, .42, k); M.scale.setScalar(s); m.rotation.x += .06; for (let i = 0; i < 3; i++) this.sparks.emit({ x: M.position.x + R() * 5 * s, y: M.position.y + R() * 5 * s, z: M.position.z + R() * 5, vx: R() * 5, vy: R() * 5, life: 1.5, s: 11 * s, s2: 1, ...rgb(i ? '#4fb4ff' : '#d8f4ff') }); yield 1 / 32; }
    M.visible = false; ui.flash('#9fd8ff', .9); au.fx('splash'); au.fx('boom', 2); st.hit(.5); this.hitT = .001; const c = [rgb('#e8fbff'), rgb('#4fb4ff')]; this.sparks.burst(150, i => { V.copy(d).multiplyScalar(26 + Math.random() * 40); return { x: to.x + R() * 5, y: to.y + R() * 5, z: to.z + R() * 5, vx: V.x + R() * 30, vy: V.y + R() * 30, vz: V.z + R() * 24, drag: .9, life: 1.2 + Math.random() * 1.4, s: 5 + Math.random() * 6, s2: .5, ...c[i % 2] }; }); yield 1; yield* this.say('meteor2'); yield .8; this.sick = .001; au.fx('uhoh'); yield 2.4;
  }
  /* ---- Commander Okafor ---- */
  *call() {
    const { st, ui, au } = this, F = st.fit; this.set('call'); au.fx('join', 0); yield .5; yield* this.say('call1'); yield* this.say('call2'); yield* this.say('call3'); ui.say('call4'); const show = []; yield 1.4; for (const r of RESOURCES) { show.push([r.icon, r.name, false]); ui.todo(show); au.fx('down'); yield .62; } yield () => !ui.talking; yield* this.say('call5'); ui.say('call6'); yield .5; for (const i of [0, 1, 2, 3, 4]) { F.fill(i, .16); au.fx('beep', i % 4); yield .34; } yield .8; for (const i of [0, 1, 2, 3, 4]) F.fill(i, 0); yield () => !ui.talking; ui.todo(null); yield .3;
  }
  /* ---- a hat with a mind of its own ---- */
  *crown() {
    const { g, st, ui, au } = this; this.set('hat'); const rig = new Rig(st, st.inside, { space: true }); rig.cut([.2, 2.3, -40.3], [.2, 1.5, -35.2], 60).glide([0, 2.1, -40], [0, 1.45, -35.2], 57, 6); st.custom = rig; const on = g.on, chosen = pick(on), H = this.hat = new THREE.Mesh(hatGeo(), crewMat()); st.inside.add(H); H.visible = false; ui.say('call7'); yield .9;
    const seats = st.sitting.filter(Boolean).map(p => ({ p, slot: p.slot, h: v => { p.head.getWorldPosition(v); return v; }, k: p.k * (p.head.scale.x || 1) })), bot = { h: v => { st.bot.head.getWorldPosition(v); v.y += .06; return v; }, k: 1.08 }, end = seats.find(s => s.slot === chosen?.slot) || bot, stops = []; let prev = null; for (let i = 0; i < 4; i++) { const c = [...seats, bot].filter(s => s !== prev && !(i === 3 && s === end)); prev = pick(c); stops.push(prev); } stops.push(end);
    H.visible = true; const a = new THREE.Vector3(1, 6.6, -36.6), b = new THREE.Vector3(); let k0 = 1; for (const [i, s] of stops.entries()) { const last = i === stops.length - 1, secs = i ? .52 : .7, high = i ? 1.15 + (last ? .5 : 0) : 0; for (let u = 0; u < 1; u += 1 / (60 * secs)) { s.h(b); H.position.lerpVectors(a, b, i ? u : u * u); H.position.y += Math.sin(u * Math.PI) * high; H.rotation.set(Math.sin(u * Math.PI) * .5, i ? u * TAU : 0, 0); H.scale.setScalar(lerp(k0, s.k, u)); yield 1 / 60; } s.h(a); k0 = s.k; H.rotation.set(0, 0, 0); H.position.copy(a); if (!last) { au.fx('boing2'); if (s.p) s.p.body.position.y = -.1; yield .06; } }
    H.visible = false; au.fx('tada'); if (chosen) { g.save.cap = chosen.slot; this.noCap = false; g.sit(); g.roster(); ui.big(`Captain ${chosen.name}!`, '', 3, chosen.color); } st.cheer = 2.8; yield 3; this.done(chosen?.slot);
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, au, camp } = this, t = this.t, h = st.h * st.d; this.f?.tick(dt); if (this.g.scene !== this) return; if (this.mode === 'camp') this.gather();
    if (this.cloth) { this.cloth.rotation.z = this.rum ? Math.sin(t * 31) * .006 * this.rum : Math.sin(t * .7) * .004; if (this.fall) { this.fall += dt; this.cloth.position.y = 40 - this.fall * this.fall * 420; this.cloth.rotation.z = this.fall * .1; if (this.fall > 2.4) { this.cloth.removeFromParent(); this.cloth = null; this.fall = 0; } } }
    if (this.rum !== undefined) au.loop('rumble', this.rum);
    if (this.out) { this.out += dt; const u = this.out; camp.lift = 6 * u * u + (u > 1 ? (u - 1) ** 2 * 7 : 0); camp.ship.position.y = 17.3 + camp.lift; camp.ship.thrust(1.3, t); camp.blast(dt, clamp(2.4 - u * .5, .4, 2)); camp.shake = 2.4; camp.pose(1); camp.u.up.value = smooth(1.5, 5, u) * .6; for (const l of camp.ship.legs) l.scale.y = 1 - smooth(.8, 2, u) * .99; }
    // clouds rush down past the window, then the stars come out
    if (this.go) { this.go += dt; const u = this.go, v = Math.min(420, u * 120), D = this.dusk; if (D) { D.position.y -= v * dt; D.material.transparent = true; D.material.opacity = 1 - smooth(4, 6.5, u); if (u > 6.6) { D.removeFromParent(); this.dusk = null; } } if (u < 5.9 && Math.random() < dt * 60) this.puffs.emit({ x: R() * 230, y: 150, z: -90 - Math.random() * 250, vy: -v * .8 - 60, life: 1.8, s: 70, s2: 90, a: .8 * (1 - smooth(4.9, 5.9, u)), ...rgb(u < 3.8 ? '#ffb9b4' : '#a79ce0') }); au.loop('wind', u < 5.9 ? .12 : 0, 1.5); if (!this.float && !this.earth) st.shake = lerp(2.2, .2, smooth(2, 6, u)); st.tilt.x = damp(st.tilt.x, u < 5.4 ? .1 : 0, 2, dt); if (u > 7) this.go = 0; }
    // nothing weighs anything
    if (this.float !== undefined) { this.fk = damp(this.fk || 0, this.float, 2.4, dt); st.sitting.forEach((p, i) => { if (!p) return; p.root.position.y = .6 - .5 * p.k + this.fk * (.34 + Math.sin(t * 1.5 + i * 2) * .14); p.root.rotation.z = this.fk * Math.sin(t * 1.1 + i) * .16; }); const b = st.bot.root; b.position.y = this.fk * (.9 + Math.sin(t * 1.2) * .2); b.rotation.z = this.fk * Math.sin(t * .8) * .7; st.botO = { panic: this.fk > .3 ? .8 : 0 }; }
    const E = this.earth; if (E) { this.ew = Math.min(1, this.ew + dt * .5); E.u.t.value = t; if (this.hitT) { this.hitT += dt; E.u.hit.value = Math.min(1.6, this.hitT * .34); } if (this.sick) { this.sick = Math.min(1, this.sick + dt / 5); E.u.sick.value = smooth(0, 1, this.sick); } }
    this.puffs.tick(dt, h); this.sparks.tick(dt, h);
  }
  draw(c, w, h) { this.f?.draw(c, w, h); }
}
