// The end of the story: five full tubes, a sick planet that gets well again, and the best landing of all.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { el } from './ui.js';
import { Home, PAD, DECK, PARTY } from './home.js';
import { Geo, FEEL } from '../geo.js';
import { lit, halo, rgb, shadow, noise, ENV } from '../mats.js';
import { Particles } from '../fx.js';
import { Person, star } from '../people.js';
import { RESOURCES } from '../fittings.js';
import { makePlanet, shipModel } from '../space.js';
import { clamp, damp, lerp, pick, smooth, TAU } from '../util.js';

let home; // the landing field is built once
const R = () => Math.random() * 2 - 1, V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const SPOTS = [[0], [-.85, .85], [-1.5, 0, 1.5], [-2.1, -.7, .7, 2.1]];
// What people get a medal for: [what was counted, title, why]
const MEDALS = [['pump', 'Champion Pumper', 'Those tubes never stood a chance'], ['haul', 'Treasure Finder', 'If it glows, it goes in the bag'], ['bump', 'Bravest Bouncer', 'Fell over the most. Got up every time'], ['wave', 'Friendliest Astronaut', 'Waved at everything, even the rocks'], ['job', 'Golden Wrench', 'Always helped around the ship'], ['eat', 'Snack Commander', 'Nobody left a clean plate faster'], ['tap', 'Quickest Thumbs', 'In this whole galaxy']];
const SPARE = [['Hero of the Milky Way', 'Asked no questions. Well, some questions'], ['Best Space Hair', 'Even inside a helmet'], ['Keeper of the Churros', 'A very serious job'], ['Captain of Everything', 'By order of Commander Okafor']];
// a ribbon of light from the ship to the ground
const beam = color => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, .22, 1, 20, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, uT: ENV.uT, uHot: ENV.uHot, k: { value: 0 }, tN: { value: noise() } }, vertexShader: 'varying vec3 n,e;varying vec2 u;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,e;varying vec2 u;uniform vec3 c;uniform float uT,uHot,k;uniform sampler2D tN;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),1.5),s=texture2D(tN,vec2(u.x*2.,u.y*.8-uT*.9)).r;gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.55,.8,s)*.6)*f*(.35+1.3*s)*k*uHot,1.);}' })); m.renderOrder = 6; return m; };
const medal = () => { const g = new Geo(false, 2); for (const s of [-1, 1]) g.box(.03, .27, .012, s < 0 ? '#2f6fd8' : '#e8483a', { x: s * .06, y: .13, rz: s * -.42, feel: FEEL.cloth }); g.cyl(.085, .085, .02, '#ffc53a', { y: -.05, rx: Math.PI / 2, feel: FEEL.satin }, 28).ring(.085, .012, '#ffe28a', { y: -.05, feel: FEEL.satin }, 28); star(g, .055, '#fff2b8', { y: -.05, z: .012, feel: FEEL.gold }, .008); return new THREE.Mesh(g.build(), lit()); };

export class Victory extends Scene {
  enter() {
    const { g, st, ui } = this; this.noCap = false; this.phase = 'look'; this.sent = RESOURCES.map(() => 0); this.push = RESOURCES.map(() => 0); this.healed = 0; this.folk = {}; this.jump = false; ui.hull(null);
    if (this.data.jump) g.save.tubes = [1, 1, 1, 1, 1]; g.sit(); RESOURCES.forEach((r, i) => st.fit.fill(i, 1, true)); st.setSky('home'); Object.assign(st.screens.info, { trip: null, name: 'Home', look: 'earth', stop: 5, tubes: [1, 1, 1, 1, 1], hull: g.save.hull }); this.run(this.story());
  }
  leave() { this.ahead?.removeFromParent(); for (const s in this.folk) this.lose(s); this.st.custom = null; this.st.zWas = -1; this.jet?.(0); }
  /* ---- the crew, whoever is here ---- */
  crewChanged() { if (this.phase === 'look' || this.phase === 'send') this.g.sit(); if (home && this.onLawn) this.lineUp(); this.g.refresh(); }
  looked() { if (this.onLawn) this.lineUp(); }
  lose(s) { const f = this.folk[s]; f.p.root.removeFromParent(); f.sh.removeFromParent(); delete this.folk[s]; }
  lineUp() {
    const on = this.g.on, X = SPOTS[Math.max(0, on.length - 1)]; for (const s in this.folk) if (!on.some(p => p.slot === +s)) this.lose(s);
    on.forEach((p, i) => { let f = this.folk[p.slot]; if (!f) { f = this.folk[p.slot] = { p: new Person(p.look, p.color), sh: shadow(.45), z: this.walkZ ?? 0, hop: 0, x: X[i] }; home.scene.add(f.p.root, f.sh); f.p.root.rotation.y = Math.PI; } f.p.set(p.look, p.color); f.p.wear({ cap: p.slot === this.g.capSlot }); f.to = X[i]; f.p.root.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); if (f.gold && !f.gold.parent) f.p.torso.add(f.gold); });
  }
  /* ---- phones ---- */
  // Everyone sends down their own tube. The last one takes all of you.
  mine(p) { const on = this.g.on, i = on.indexOf(p), first = this.sent.slice(0, 4), k = first.findIndex((v, k) => v < 1 && k % Math.max(1, on.length) === i); return k >= 0 ? k : first.every(v => v >= 1) ? (this.sent[4] < 1 ? 4 : -1) : first.findIndex(v => v < 1); }
  phone(p) {
    if (this.phase === 'send') { const k = this.mine(p), r = RESOURCES[k]; return ['wait', r ? { title: k === 4 ? `${r.icon} All together!` : `${r.icon} ${r.name}`, text: k === 4 ? 'The last tube needs everybody. Tap!' : 'Tap to send it down to Earth!', btn: [`${r.icon} SEND IT!`, 'send'] } : { title: 'Look at Earth!', text: '', cheer: true }]; }
    if (this.phase === 'party') return ['wait', { title: 'You are home!', text: 'Everybody came to see you.', btns: [['🎉 Confetti', 'paper'], ['🦘 Jump', 'hop'], ['🎆 Fireworks', 'boom']], cheer: true }];
    if (this.phase === 'end') return ['wait', { title: 'You saved the Earth!', text: this.got?.[p.slot] ? `Your medal: ${this.got[p.slot][0]}` : 'All of you did.', btns: [['🎉 Confetti', 'paper'], ['🎆 Fireworks', 'boom'], ['🚀 Play again', 'again']], cheer: true }];
    return ['wait', { title: this.phase === 'medal' ? (this.hero === p ? 'This one is for you!' : 'Clap for your crew!') : this.phase === 'down' ? 'Going home' : 'Look at the TV!', text: this.phase === 'medal' && this.hero === p ? this.got[p.slot][0] : '', cheer: this.phase === 'medal' || this.phase === 'cheer', skip: this.phase === 'down' || this.phase === 'cheer' }];
  }
  input(p, [k, a]) {
    if (k !== 'tap') return; if (a === 'send' && this.phase === 'send') { const i = this.mine(p); if (i < 0) return; this.sent[i] = Math.min(1, this.sent[i] + (i === 4 ? .22 / Math.max(1, this.g.on.length) : .09)); this.push[i] = 1; this.au.fx('drop', i + (Math.random() * 3 | 0)); return; }
    const f = this.folk[p.slot]; if (!f || !this.onLawn) return; const now = this.t; if (a === 'paper' && !(now - f.pt < .35)) { f.pt = now; home.paper.pop(f.p.root.position.x, 1.5, f.p.root.position.z + .3, [p.color, p.color, '#ffffff', pick(PARTY)], 60, 7); this.au.fx('pop'); f.wave = .8; }
    if (a === 'hop' && f.hop <= 0) { f.hop = 1; this.au.fx('boing2'); } if (a === 'boom' && !(now - f.bt < .6)) { f.bt = now; this.rocket(p.color, (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 13), 15 + Math.random() * 6, -44); f.wave = .8; }
    if (a === 'again' && this.phase === 'end' && this.t - this.endAt > 3) this.again();
  }
  skip() { if (this.phase === 'send') { this.sent.fill(1); return; } if (this.phase === 'end') { if (this.t - this.endAt > 3) this.again(); return; } this.jump = true; this.ui.hush(); }
  // colored smoke in the daylight sky
  rocket(color, x, y, z) { const c = rgb(color), w = rgb('#ffffff'), D = home.sky2; this.au.fx('shot'); for (let i = 0; i < 9; i++) D.emit({ x, y: 1 + y * i / 9, z, vy: 2, life: .7, wait: i * .035, s: .3, s2: .8, a: .7, ...w }); D.burst(64, i => { const b = Math.acos(1 - 2 * (i + .5) / 64), a = i * 2.4, v = 7.5; return { wait: .4, x, y, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, drag: 1.6, g: .8, life: 2.1, s: .75, s2: 1.5, a: .95, ...(i % 5 ? c : w) }; }); this.booms = [...(this.booms || []), this.t + .4]; }
  *hold(secs) { const end = this.t + secs; yield () => this.t >= end || this.jump; this.jump = false; }
  *told(...ids) { for (const i of ids) this.ui.say(i); yield .05; yield () => !this.ui.talking || this.jump; this.jump = false; }
  /* ---- the story ---- */
  *story() {
    const { g, st, ui, au } = this;
    // out of the last jump, and there it is
    const A = this.ahead = makePlanet('earth', { segs: 110 }); A.u.sick.value = 1; A.scale.setScalar(560); A.position.set(0, -60, -2300); st.space.add(A); ui.fade(true, 0); st.warp = 1; st.speed = 900; st.shake = 1.2; this.zoomed = 0; yield .1; ui.fade(false, .4); au.fx('unwarp'); yield .7; this.zoomed = 1; ui.flash('#e8f4ff', .4); st.hit(.8); au.play('stars'); yield 1.2; ui.big('Home', '', 2.6, '#bfeaff'); yield* this.told('win1', 'win2');
    // from outside: every tube goes down in its own color
    ui.fade(true, .4); yield .45; this.space(); ui.fade(false, .6); yield 1; this.phase = 'send'; g.refresh(); ui.say('win3'); this.meter = el('tubes'); this.bars = RESOURCES.map(r => { const d = el('', `<b>${r.icon}</b><i><s style="background:${r.color}"></s></i>`); this.meter.append(d); return d; }); ui.layer.append(this.meter);
    const told = []; while (this.sent.some(v => v < 1)) { yield .1; this.sent.forEach((v, i) => { if (v >= 1 && !told[i]) { told[i] = 1; this.bars[i].className = 'ok'; au.fx('shard', i); ui.say('heal' + (i + 1)); g.refresh(); } }); if (told.filter(Boolean).length >= 4 && !this.last) { this.last = 1; ui.big('ALL TOGETHER!', '', 2, RESOURCES[4].color); g.refresh(); } }
    if (!told[4]) ui.say('heal5'); this.phase = 'cheer'; this.meter.style.opacity = 0; g.refresh(); au.fx('tada'); ui.flash('#dff6ff', .8); this.rig.glide([-1, 1.6, 21], [0, 0, 0], 46, 6); yield () => this.healed > .97; yield* this.hold(2.5); yield () => !ui.talking || this.jump; this.jump = false;
    // back inside: a healthy planet fills the window
    ui.fade(true, .4); yield .45; this.meter.remove(); this.S = null; st.custom = null; st.zWas = -1; A.visible = true; A.u.sick.value = 0; A.scale.setScalar(980); A.position.set(0, -330, -2100); st.speed = 6; st.warp = 0; ui.fade(false, .5); au.play('joy'); st.cheer = 7; ui.big('EARTH IS BACK!', '', 3.2, '#9ff0ff'); yield* this.hold(3.4); ui.say('win4');
    st.custom = new Rig(st, st.inside, { space: true }).cut([-2.4, 2.35, -39.3], [.3, 1.2, -36], 45).glide([2.4, 2.35, -39.3], [-.3, 1.2, -36], 45, 6); st.look.mood(); st.cheer = 7; yield* this.hold(4.6);
    // and down
    ui.fade(true, .4); yield .45; A.removeFromParent(); this.phase = 'down'; g.refresh(); home ||= new Home(); home.sky2 ||= (p => { home.scene.add(p.mesh); return p; })(new Particles(700, false)); const Hm = home; Hm.paper.P.length = 0; Hm.joy = 0; Hm.okO = {}; Hm.botO = {}; const ship = Hm.ship.position; ship.set(PAD[0], 235, PAD[1]); this.rig = st.custom = new Rig(st, Hm.scene, { near: .3, far: 5000 }); this.rig.cut([-46, 5, -58], [PAD[0], 90, PAD[1]], 56); Hm.mood(st.look); this.lawn = true; this.fall = 0; au.play('landing'); ui.fade(false, .7); this.jet = v => au.loop('rumble', v * .9, 1 + v); yield .2; this.falling = true; this.rig.glide([-52, 4, -62], [PAD[0], 24, PAD[1]], 58, 8.6); ui.say('win5'); yield* this.hold(8.8); this.fall = 1; yield .1; st.hit(.7); au.fx('thump'); au.fx('steam'); yield* this.hold(1.6);
    // the family walks out
    ui.fade(true, .35); yield .4; ui.hush(); this.onLawn = true; this.walkZ = -27; this.lineUp(); for (const f of Object.values(this.folk)) { f.z = -27 + R() * .6; f.x = f.to; } this.rig.cut([1.6, 1.5, 3.4], [0, 1.9, -14], 44).glide([0, 1.85, 6.4], [0, 1.6, -2], 40, 7.6); this.jet(0); this.phase = 'party'; this.goZ = 0; Hm.joy = 1; Hm.botO = { point: 1 }; g.refresh(); ui.fade(false, .5); au.play('joy'); this.rain = 1; yield* this.hold(7.2); this.walkZ = 0; for (const f of Object.values(this.folk)) f.z = Math.max(f.z, -2.5); ui.big('WELCOME HOME!', '', 3.2, '#ffe14a'); au.fx('tada'); yield* this.told('win6', 'win7'); yield* this.hold(3);
    // a medal for everyone
    this.got = this.judge(); ui.say('win8'); yield () => !ui.talking || this.jump; this.jump = false;
    for (const p of g.on.slice()) { const f = this.folk[p.slot]; if (!f || !p.on) continue; this.hero = p; this.phase = 'medal'; g.refresh(); const x = f.to; this.rig.cut([x + .5, 1.55, 3.6], [x, 1.4 * f.p.k, 0], 30).glide([x - .1, 1.5, 3], [x, 1.38 * f.p.k, 0], 27, 3); yield .35; f.gold ||= medal(); f.gold.position.set(0, 1.19, -.142); f.gold.scale.setScalar(.8); f.gold.rotation.y = Math.PI; f.p.torso.add(f.gold); au.fx('ring', 6); f.happy = 3; home.paper.pop(x, 2.2, .5, [p.color, '#ffe14a', '#ffffff'], 50, 4); ui.big(this.got[p.slot][0], `${p.name} · ${this.got[p.slot][1]}`, 2.9, '#ffe14a'); yield* this.hold(3.2); }
    // one for the family album
    this.hero = null; this.rig.cut([0, 1.6, 6.6], [0, 1.45, -2], 38); ui.say('win9'); yield* this.hold(2.2); for (const f of Object.values(this.folk)) f.happy = 99; ui.flash('#ffffff', 1); au.fx('mark'); this.phase = 'end'; this.endAt = this.t; this.rig.glide([0, 2.3, 8.6], [0, 2.75, -4], 44, 14); this.last2 = el('ending', '<h1>You saved the Earth!</h1><p></p><small>Tap “Play again” on your phone for a new adventure</small>'); this.last2.querySelector('p').textContent = g.on.map(p => p.name).join('  ·  '); ui.layer.append(this.last2); for (let i = 0; i < 8; i++) { this.rocket(PARTY[i % 5], (i % 2 ? 1 : -1) * (6 + Math.random() * 13), 15 + Math.random() * 6, -44); yield .45; } g.refresh(); yield 100; this.again();
  }
  // who gets which medal: whatever they did more of than the others
  judge() {
    const T = this.g.save.tally || {}, left = MEDALS.slice(), more = SPARE.slice(), out = {}, on = this.g.on, sum = k => on.reduce((a, p) => a + (T[p.slot]?.[k] || 0), 0);
    for (const p of on) { let b = null, bk = 0; for (const m of left) { const v = T[p.slot]?.[m[0]] || 0, k = v / Math.max(1, sum(m[0])) * (v > 2 ? 1 : .4); if (v && k > bk) { bk = k; b = m; } } if (b) { left.splice(left.indexOf(b), 1); out[p.slot] = [b[1], b[2]]; } else out[p.slot] = more.shift(); } return out;
  }
  again() { if (this.over) return; this.over = true; const s = this.g.save; Object.assign(s, { stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100, burned: 0, met: 0, folk: [], asked: [], falls: 0, tally: {} }); this.g.store(); this.g.go('lobby'); }
  // the planet seen from beside the ship
  space() {
    this.ahead.visible = false; const { st } = this, S = this.S = new THREE.Scene(), E = this.earth = makePlanet('earth', { segs: 110 }); E.scale.setScalar(10); E.u.sick.value = 1; E.u.hp.value.set(-.1, .1, 1).normalize(); S.environment = st.space.environment; S.environmentIntensity = 1.6; const sun = new THREE.DirectionalLight('#fff1da', 3); sun.position.set(.6, .45, .55); S.add(E, sun, new THREE.HemisphereLight('#a9c4ff', '#3a3a78', .8));
    const B = this.boat = shipModel(); B.scale.setScalar(.055); B.rotation.set(.12, 1.25, .1, 'YXZ'); B.position.set(-6.2, 4.4, 15.5); S.add(B); this.beams = RESOURCES.map(r => { const m = beam(r.color), h = halo(r.color, 1, { opacity: 0 }); S.add(m, h); m.h = h; return m; }); this.glows = new Particles(500); S.add(this.glows.mesh); st.speed = 5; this.rig = st.custom = new Rig(st, S, { space: true, far: 500 }); this.rig.cut([4, 3.4, 31], [-.8, 1.2, 0], 46).glide([1.5, 2.6, 28], [-1, .9, 0], 45, 16); st.look.mood();
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, au } = this, h = innerHeight * Math.min(2, devicePixelRatio);
    if (this.zoomed) { st.warp = damp(st.warp, 0, 5, dt); st.speed = damp(st.speed, 20, 3, dt); st.shake = damp(st.shake, 0, 3, dt); } if (this.ahead) { this.ahead.u.t.value = this.t; this.ahead.spin.rotation.y = this.t * .012; }
    if (this.phase === 'send') this.sent.forEach((v, i) => { if (v < 1 && (i < 4 || this.sent.slice(0, 4).every(q => q >= 1))) this.sent[i] = Math.min(1, v + dt * (i === 4 ? .07 : .035)); });
    if (this.S) {
      const E = this.earth, all = this.sent.reduce((a, b) => a + b, 0) / 5; this.healed = damp(this.healed, all, 1.6, dt); E.u.t.value += dt; { const q = this.healed; E.u.heal.value = q < .8 ? q * .4 : .32 + (q - .8) * 3.4; } if (this.healed > .985) E.u.sick.value = damp(E.u.sick.value, 0, 2, dt); E.spin.rotation.y = 0; E.rotation.y = Math.sin(this.t * .1) * .06; this.boat.position.y = 4.4 + Math.sin(this.t * .8) * .16; this.boat.thrust(.25, this.t);
      this.sent.forEach((v, i) => { this.push[i] = Math.max(0, this.push[i] - dt * 3); const m = this.beams[i], on = this.phase === 'send' && v > 0 && v < 1, k = m.material.uniforms.k; k.value = damp(k.value, on ? .55 + this.push[i] * .9 : 0, 7, dt); const a = (i - 2) * .36; V.set(Math.sin(a) * 5.2 - 1, 1 + Math.cos(i * 2.1) * 2.6, 0); V.z = Math.sqrt(Math.max(1, 100 - V.x * V.x - V.y * V.y)); W.copy(this.boat.position); m.position.copy(W); m.quaternion.setFromUnitVectors(UP, V.clone().sub(W).normalize()); m.scale.set(.36 + this.push[i] * .2, V.distanceTo(W), .36 + this.push[i] * .2); m.visible = m.h.visible = k.value > .01; m.h.position.copy(V); m.h.scale.setScalar(2.4 + this.push[i] * 2); m.h.material.opacity = k.value * .8; if (on && Math.random() < dt * 26) this.glows.emit({ x: V.x + R() * .3, y: V.y + R() * .3, z: V.z + .2, vx: R() * 2, vy: R() * 2, vz: Math.random() * 1.6, drag: 1, life: 1.2, s: .2, s2: .02, ...rgb(RESOURCES[i].color) }); if (this.bars) this.bars[i].querySelector('s').style.width = v * 100 + '%'; }); this.glows.tick(dt, h);
    }
    if (!this.lawn) return; const Hm = home; if (this.falling) { this.fall = Math.min(1, this.fall + dt / 8.6); const f = 1 - this.fall; Hm.ship.position.y = DECK + 218 * f * f; Hm.ship.rotation.y = .55 + f * f * .7; Hm.thrust = this.fall < 1 ? .35 + .65 * smooth(0, .5, this.fall) : 0; this.jet(this.onLawn ? 0 : Hm.thrust * lerp(.25, 1, this.fall)); if (this.fall >= 1) this.falling = false; }
    else Hm.thrust = Math.max(0, Hm.thrust - dt); Hm.tick(dt); Hm.sky2.tick(dt, h); if (this.booms?.length && this.t >= this.booms[0]) { this.booms.shift(); au.fx('boom', .5); }
    if (this.rain && Math.random() < dt * 26) Hm.paper.emit(R() * 8, 7.5 + Math.random() * 2, 2 - Math.random() * 12, R() * .6, -.4, R() * .4, pick(PARTY));
    if (this.onLawn) for (const p of this.g.on) { const f = this.folk[p.slot]; if (!f) continue; const go = f.z < 0, v = go ? 3.6 : 0; f.z = Math.min(0, f.z + v * dt); f.x = damp(f.x, f.to, 4, dt); f.hop = Math.max(0, f.hop - dt * 1.7); f.wave = Math.max(0, (f.wave || 0) - dt); f.happy = Math.max(0, (f.happy || 0) - dt); const y = Math.sin(f.hop * Math.PI) * 1.15; f.p.root.position.set(f.x, .06 + y, f.z); f.sh.position.set(f.x, .09, f.z); f.sh.scale.setScalar(.45 * (1 - y * .3)); const clap = this.phase === 'medal' && this.hero !== p; f.p.pose(dt, { v, air: f.hop > 0 ? 1 : 0, wave: p.wave > 0 || f.wave > 0 || (go && (p.slot + this.t * .4) % 2 < 1.1), cheer: f.happy > 0, ...(clap ? { arms: 1.25 + Math.sin(this.t * 17 + p.slot) * .16 } : {}), look: Math.sin(this.t * .8 + p.slot * 2) * .22 }); }
  }
}
