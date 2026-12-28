// Getting from one part to the next: the headcount, take-off, filling a tube, and the very big bang.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { kitFor } from './kit.js';
import { el } from './ui.js';
import { Geo } from '../geo.js';
import { lit, glass, glow, halo, rgb, shadow } from '../mats.js';
import { Particles, FIRE } from '../fx.js';
import { Person, SLOT_COLORS } from '../people.js';
import { CRITTERS, THIEVES } from '../critters.js';
import { RESOURCES } from '../fittings.js';
import { TUBES } from '../ship.js';
import { makePlanet, shipModel } from '../space.js';
import { worldOf } from '../worlds.js';
import { HULL } from '../world.js';
import { clamp, damp, hyp, lerp, pick, smooth, TAU } from '../util.js';

// Take-off, one button after the other: icon, name, what happens
const STEPS = [['⛽', 'FUEL PUMPS', 'Glug glug glug!'], ['⚙️', 'ENGINES', 'VRRRRRM!'], ['🔓', 'CLAMPS', 'Clunk! We are loose!'], ['🚀', 'LAUNCH', 'Here we go!']];
const V = new THREE.Vector3(), R = () => Math.random() * 2 - 1, mesh = (f, m) => { const g = new Geo(false, 2); f(g); return new THREE.Mesh(g.build(), m || lit()); };
/* ---- everyone lines up inside and shouts HERE ---- */
export class Takeoff extends Scene {
  enter() {
    const { g, st, ui } = this; st.seat([null, null, null, null]); st.setSky(worldOf(g.save).sky || 'home'); this.rig = st.custom = new Rig(st, st.inside, { space: true }); this.rig.cut([0, 1.9, -26.2], [0, 1.42, -31], 63).glide([0, 1.8, -26.3], [0, 1.4, -31], 60, 9); this.group = new THREE.Group(); st.inside.add(this.group); this.tags = el('roll'); ui.layer.append(this.tags); this.row = {}; this.n = 0; this.queue = []; this.phase = 'look'; this.line(); this.run(this.story());
  }
  leave() { const s = this.g.save; if (s.flop) { s.flop = s.stow = 0; s.retry = 1; this.g.store(); } this.group.removeFromParent(); this.au.loop('rumble', 0); if (this.k) { this.k.things.clear(); this.k.world.burn = 0; this.k.world.shipG.rotation.set(0, 0, 0); if (this.k.world.tank) this.k.world.tank.visible = true; } }
  crewChanged() { this.line(); this.g.refresh(); }
  /* ---- the launch chain: everybody has a button, and it only works after the one before it ---- */
  owner(i) { const on = this.g.on; return on[(i + (this.g.save.stop || 0)) % (on.length || 1)]; }
  get now() { return this.steps.findIndex(q => !q.done); }
  chain(p) {
    const S = this.steps, i = this.now, mine = S.findIndex((q, j) => !q.done && this.owner(j) === p); if (i < 0) return ['wait', { title: 'Hold on tight!', text: 'Look at the TV!' }]; if (mine < 0) return ['wait', { title: '✅ Your part is done!', text: 'Look at the TV!', cheer: true }];
    const q = S[mine]; return mine === i && this.open !== i ? ['wait', { title: `🔒 ${q.name}`, text: i ? 'Get ready! You are next!' : 'You go first! Get ready!', btn: ['🔒 READY...', 'locked'] }] : mine === i ? ['wait', { title: `${q.icon} YOUR TURN!`, text: q.name, btn: [`${q.icon} ${q.name}!`, 'step']}] : ['wait', { title: `🔒 ${q.name}`, text: `Wait! First ${this.owner(mine - 1)?.name || 'your friend'} has to press ${S[mine - 1].name}`, btn: ['🔒 NOT YET', 'locked'] }];
  }
  press(p) { const i = this.now, q = this.steps?.[i]; if (!q || this.open !== i || (p && this.owner(i) !== p)) return; q.done = 1; q.by = p; this.stepAt = this.t; const { au, st, ui } = this; au.fx(['gulp', 'up', 'clunk', 'ok'][STEPS.findIndex(s => s[1] === q.name)]); au.fx('ring', i * 2 + 2); st.hit(.5); this.burn = .04 + .04 * (i + 1); ui.big(`${q.icon} ${q.name}: ON`, p ? `${p.name}: ${q.say}` : 'One of the locals pressed it. Thank you?', 1.9, p?.color || '#ff9ae0'); this.shake(.5); this.g.refresh(); }
  *launch() {
    const { g, ui, au } = this, n = g.on.length, first = (g.save.stop || 1) <= 1; this.steps = (n === 2 || n > 3 ? STEPS : [STEPS[0], STEPS[1], STEPS[3]]).map(([icon, name, say]) => ({ icon, name, say })); this.phase = 'launch'; this.open = -1; this.stepAt = this.t; this.gather(); g.refresh(); ui.big('LAUNCH BUTTONS!', 'One after the other. Wait for your turn!', 3, '#ffe14a'); ui.say('chain1', { now: true }); au.play('alarm'); yield 2.6;
    while (this.now >= 0) { const i = this.now; this.open = i; g.refresh(); this.stepAt = this.t; au.fx('beep', i); yield () => this.now !== i || this.t - this.stepAt > (first ? 16 : 11) || !g.on.length; if (this.now === i) this.press(null); if (i === 0) { ui.say(first ? 'swarm_nice' : 'swarm1'); } yield 2; }
    ui.todo(null); this.phase = 'lift'; g.refresh();
  }
  /* ---- the neighbors climb up the ship. They would like to come along ---- */
  gather() {
    const W = this.k.world, look = W.w.native || 'crab', ray = new THREE.Raycaster(), O = new THREE.Vector3(), D = new THREE.Vector3(-1, 0, 0); W.shipG.updateMatrixWorld(true); this.swarm = []; const skin = []; W.hull.traverse(o => { if (o.isMesh) skin.push(o); });
    for (let i = 0; i < 16; i++) { const z = -13 + i % 8 * 2.1 + Math.random(), y = 1.8 + (i * 7 % 5) * .85; O.set(30, y, z); ray.set(O, D); const h = ray.intersectObjects(skin, false)[0], x = h && h.point.x > .5 ? h.point.x + .25 : null, a = .25 + i / 16 * 1.6, d = 15 + i % 4 * 3; this.swarm.push({ id: 90000 + i, look: i % 5 === 2 ? '^' + look : look, x: Math.sin(a) * d, z: Math.cos(a) * d - 4, y: 0, a: 0, tx: x ?? 5 + i % 3, tz: z, ty: x === null ? 0 : y, wait: i * .3, s: 1 }); }
  }
  // some of them lose their grip
  shake(k) { for (const c of this.swarm || []) if (c.on && !c.v && Math.random() < k) { c.v = [4 + Math.random() * 6, 5 + Math.random() * 4, R() * 5]; c.on = 0; this.au.fx('boing2'); } }
  tickSwarm(dt) {
    const L = this.swarm; if (!L) return; const W = this.k.world, S = W.shipG.position;
    for (const c of L) {
      c.wait -= dt; if (c.wait > 0) { c.y = W.hill(c.x, c.z); continue; }
      if (c.v) { c.v[1] -= 14 * dt; c.x += c.v[0] * dt; c.y += c.v[1] * dt; c.z += c.v[2] * dt; c.a += dt * 9; const g = W.hill(c.x, c.z); if (c.y <= g && c.v[1] < 0) { c.y = g; c.v = null; c.wait = .8 + Math.random(); this.k.things.effect('poof', c.x, c.z, g); } continue; }
      if (this.fly) { if (c.on) { c.y = c.ty + S.y; if (S.y > 1.2 + c.id % 5 * .5) this.shake(1); } else c.a += dt * 3; continue; }
      if (c.on) { c.y = c.ty + Math.sin(this.t * 6 + c.id) * .06; continue; } const dx = c.tx - c.x, dz = c.tz - c.z, d = hyp(dx, dz); if (d > .3) { const v = Math.min(d, 7 * dt); c.x += dx / d * v; c.z += dz / d * v; c.a = Math.atan2(-dx, -dz); c.y = W.hill(c.x, c.z) + Math.abs(Math.sin(this.t * 8 + c.id)) * .2; } else { c.a = Math.PI / 2; c.y = Math.min(c.ty, c.y + dt * 2.6); if (c.y >= c.ty) c.on = 1; }
    }
    this.k.things.sync([], L.map(c => [c.id, c.look, c.x, c.z, c.y, c.a, 1, 0]));
  }
  phone(p) { if (this.phase === 'launch') return this.chain(p); const here = this.row[p.slot]?.n; if (this.phase === 'here') return ['wait', here ? { title: `Number ${here}!`, text: 'Present and correct.', cheer: true } : { title: 'Headcount!', text: 'Shout if you’re here!', btn: ['🙋 HERE!', 'here'] }]; return ['wait', { title: this.phase === 'lift' ? 'Hold on tight!' : 'Phew!', text: 'Look at the TV!' }]; }
  input(p, [k, a]) { if (k === 'tap' && this.phase === 'launch') { if (a === 'step') this.press(p); else if (a === 'locked') this.au.fx('no'); return; } if (k === 'tap' && a === 'here' && this.phase === 'here' && !this.row[p.slot]?.n && !this.queue.includes(p)) this.queue.push(p); }
  get then() { const s = this.g.save; return s.flop ? 'map' : s.stow ? 'ship' : 'tube'; }
  skip() { this.g.go(this.then); }
  tag(color) { const t = el('', '<b></b><p></p>'); t.style.setProperty('--c', color); this.tags.append(t); return t; }
  line() {
    const on = this.g.on, row = this.row; for (const s in row) if (!on.some(p => p.slot === +s)) { row[s].p.root.removeFromParent(); row[s].sh.removeFromParent(); row[s].tag.remove(); delete row[s]; }
    on.forEach((p, i) => { let r = row[p.slot]; if (!r) { r = row[p.slot] = { p: new Person(p.look, p.color), sh: shadow(.42), tag: this.tag(p.color), hop: 0 }; r.p.root.rotation.y = Math.PI; this.group.add(r.p.root, r.sh); } r.p.set(p.look, p.color); r.p.wear({ cap: p.slot === this.g.capSlot }); r.to = (i - (on.length - 1) / 2) * 1.18 - (this.g.save.stow ? .55 : 0); r.x ??= r.to; });
  }
  call(p) { const r = this.row[p.slot]; if (!r || r.n) return; r.n = ++this.n; r.tag.firstChild.textContent = r.n; r.tag.lastChild.textContent = this.g.awards?.[p.slot] || '😎 Stayed cool'; r.tag.className = 'on' + (this.g.on.indexOf(p) % 2 ? ' up' : ''); r.hop = 1.5; this.au.fx('ring', r.n * 2); this.g.refresh(); }
  *story() {
    const { g, st, ui, au, row } = this; ui.fade(true, 0); yield .1; ui.fade(false, .5); au.play('joy'); yield .7; ui.say('count1'); yield .8; this.phase = 'here'; g.refresh(); const t0 = this.t;
    while (g.on.some(p => !row[p.slot]?.n)) { yield () => this.queue.length || this.t - t0 > 5; const p = this.queue.shift() || g.on.find(p => !row[p.slot]?.n); if (!p) break; this.call(p); yield .8; } yield 1.2;
    if (g.save.stow) { // that isn't one of ours
      const last = Math.max(0, ...Object.values(row).map(r => r.to)), T = THIEVES[g.save.stowKind] ? g.save.stowKind : 'sneak', s = this.odd = new CRITTERS[T](); s.root.rotation.y = Math.PI / 2; this.group.add(s.root); s.x = 5.4; s.to = last + 1.25; s.tag = this.tag('#e8f4ff'); s.tag.firstChild.style.color = '#24408f'; au.fx('sneak'); yield () => Math.abs(s.x - s.to) < .05; s.root.rotation.y = Math.PI; yield .5; s.tag.firstChild.textContent = ++this.n; s.tag.lastChild.textContent = THIEVES[T][0] + ' Definitely a person'; s.tag.className = 'on' + (g.on.length % 2 ? ' up' : ''); au.fx('ring', this.n * 2); yield 1.3; this.stare = true; au.fx('uhoh'); ui.say('count_bad'); yield 1.6; s.up2 = 1; yield () => !ui.talking; s.tag.className = ''; s.to = 11; s.run = 1; s.root.rotation.y = -Math.PI / 2; au.fx('arf'); yield 1.2;
    } else if (g.save.flop) { au.play(''); this.sad = true; ui.say('flop1'); yield () => !ui.talking; ui.say(pick(['flop2', 'flop3', 'flop4'])); yield () => !ui.talking;
    } else { ui.say('count_ok'); for (const s in row) row[s].hop = 2.4; yield () => !ui.talking; }
    yield .3; yield* this.lift();
  }
  // up, up and away
  *lift() {
    const { g, st, ui, au } = this; ui.fade(true, .35); yield .4; this.group.removeFromParent(); this.tags.remove(); this.phase = 'lift'; g.refresh(); const k = this.k = kitFor(g), W = k.world, S = W.shipG; k.things.clear(); k.env = { k: 1 }; k.ramp(1); S.position.set(0, 0, 0); S.rotation.set(0, 0, 0); if (W.tank) W.tank.visible = false; for (const l of W.hull.legs) { l.visible = true; l.scale.y = 1; } k.shot = { p: [19, 4.2, 14], l: [-1, 3.4, -5], fov: 46 }; this.fly = 0; this.v = 0; this.burn = 0; this.y = 0; this.fwd = 0;
    ui.fade(false, .5); yield .5; au.fx('steam'); for (let u = 0; u <= 1; u += .06) { k.ramp(1 - smooth(0, 1, u)); yield .035; } k.ramp(0); au.fx('clunk'); yield* this.launch(); this.burn = .25; for (const n of [3, 2, 1]) { ui.big(String(n), '', .95, '#ffe14a'); au.fx('count', 0); this.burn += .15; yield .85; } this.burn = 1; this.fly = 1; au.fx('count', 1); au.fx('whoosh'); st.hit(1); ui.big('LIFT OFF!', '', 1.8, '#ff8a3d'); if (g.save.flop) { yield 2; ui.big('MISSION FAILED', 'Turn around and try again!', 2.8, '#ff6b5d'); yield 3; } else yield 4.6; ui.fade(true, .6); yield .65; g.go(this.then);
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, au } = this, C = this.rig.cam, put = (t, x, h) => { V.set(x, h, -29.75).project(C); t.style.left = (V.x * .5 + .5) * 100 + '%'; t.style.top = (.5 - V.y * .5) * 100 + '%'; };
    if (this.phase !== 'lift' && this.phase !== 'launch') { const s = this.odd; for (const p of this.g.on) { const r = this.row[p.slot]; if (!r) continue; r.hop = Math.max(0, r.hop - dt); r.x = damp(r.x, r.to, 5, dt); r.p.root.position.set(r.x, 0, -29.75); r.sh.position.set(r.x, .03, -29.75); r.p.pose(dt, { cheer: r.hop > 0, wave: p.wave > 0, nod: this.sad ? .38 : 0, look: this.stare && s ? clamp((s.x - r.x) * .5, .5, 1.15) : Math.sin(this.t * .8 + r.x * 2) * .25 }); put(r.tag, r.x, .62 + r.p.k * 1.2); }
      if (s) { const v = s.run ? 7 : 2.2, d = clamp(s.to - s.x, -v * dt, v * dt); s.x += d; s.root.position.set(s.x, 0, -29.75); s.tick(dt, { s: Math.abs(d) > .001 || s.up2 ? 1 : 0, v: s.run ? 4 : 1.5 }); put(s.tag, s.x, 1.45); } return; }
    const k = this.k, W = k?.world; if (!W) return; if (this.phase === 'launch') this.ui.todo(this.steps.map((q, i) => [q.icon, (i === this.now ? '👉 ' : '🔒 ') + (this.owner(i)?.name || ''), !!q.done])); this.tickSwarm(dt); const S = W.shipG, y = S.position, G = k.things.fx; W.burn = damp(W.burn || 0, this.burn, 4, dt); st.shake = this.burn * 1.5; au.loop('rumble', this.burn * .5); if (this.fly) { this.v += dt * 7.5; this.y += this.v * dt; this.fwd += Math.max(0, this.v - 9) * dt * 4.2; y.set(-this.fwd, this.y, 0); S.rotation.set(-smooth(5, 24, this.v) * .42, -Math.PI / 2 * smooth(3, 34, this.y), 0, 'YXZ'); for (const l of W.hull.legs) l.scale.y = damp(l.scale.y, .01, 2.2, dt); const c = k.shot; c.l = [y.x * .92, y.y * .94 + lerp(3.4, 5, smooth(0, 9, this.y)), -4]; c.p = [lerp(19, 20, smooth(0, 9, this.y)) - this.fwd * .12, lerp(4.2, 3, smooth(0, 9, this.y)) + this.y * .22, lerp(14, 21, smooth(0, 9, this.y))]; c.fov = lerp(46, 40, smooth(0, 60, this.y)); }
    const h = this.y, turned = S.rotation.y, hx = HULL * Math.sin(turned), hz = HULL * Math.cos(turned); /* the middle of the ship */ if (h < 26 && this.burn > .2) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, v = 12 + 14 * this.burn; G.smoke.emit({ x: y.x + hx + Math.cos(a) * 3, y: .5, z: hz + Math.sin(a) * 3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 4, drag: 1.1, life: 1.7, s: 2.2, s2: 8, a: .55, r: .95, gr: .98, b: 1 }); } if (this.fly) for (let i = 0; i < 3; i++) G.glow.emit({ fx: FIRE, x: y.x + hx * 2.7 + R() * 2, y: y.y + 4 + R(), z: hz * 2.7 + R() * 2, vx: hx * 2.2 + R() * 4, vy: -26, vz: hz * 2.2 + R() * 4, life: .55, s: 1.8, s2: 5, ...rgb(i ? '#3f9cff' : '#ff9a3a') });
  }
}

/* ---- pump it into the tube, and see what it does for Earth ---- */
export class Tube extends Scene {
  enter() {
    const { g, st, ui } = this, s = g.save, i = this.i = clamp(s.stop, 1, 5) - 1, T = this.T = TUBES[i], d = this.d = i < 3 ? 1 : -1; this.r = RESOURCES[i]; this.lv = 0; this.phase = 'look'; st.setSky('home'); st.speed = 14; st.seat([null, null, null, null]); s.tubes.forEach((v, k) => st.fit.fill(k, k < i ? 1 : 0, true)); Object.assign(st.screens.info, { trip: null, tubes: s.tubes, stop: s.stop, hull: s.hull });
    this.rig = st.custom = new Rig(st, st.inside, { space: true }); const m = this.mid = d * (.7 + .46 * g.on.length); this.rig.cut([T.x + m + d * 1.2, 2.3, T.z + 5.6], [T.x + m, 1.35, T.z], 48).glide([T.x + m + d * .6, 2.1, T.z + 5.4], [T.x + m, 1.35, T.z], 47, 9); this.group = new THREE.Group(); st.inside.add(this.group); this.folk = {}; this.line(); this.run(this.story());
  }
  leave() { this.group.removeFromParent(); }
  crewChanged() { this.line(); this.g.refresh(); }
  phone() { return this.phase === 'pump' ? ['wait', { title: 'Everybody PUMP!', text: 'Tap as fast as you can!', btn: ['💪 PUMP!', 'pump'] }] : ['wait', { title: this.phase === 'done' ? `${this.r.icon} ${this.r.name}!` : 'Look at the TV!', text: this.phase === 'done' ? 'You did that. All of you.' : '', cheer: this.phase === 'done' }]; }
  input(p, [k, a]) { if (k !== 'tap' || a !== 'pump' || this.phase !== 'pump') return; this.lv += 1 / (26 * Math.max(1, this.g.on.length)); const f = this.folk[p.slot]; if (f) f.push = 1; this.g.tally(p, 'pump'); this.au.fx('gulp'); this.st.hit(.12); }
  skip() { if (this.phase === 'pump') this.lv = 1; else if (this.phase === 'done') this.next(); }
  line() {
    const F = this.folk, on = this.g.on, { T, d } = this; for (const s in F) if (!on.some(p => p.slot === +s)) { F[s].g.removeFromParent(); delete F[s]; }
    on.forEach((p, i) => { let f = F[p.slot]; if (!f) { f = F[p.slot] = { g: new THREE.Group(), p: new Person(p.look, p.color), push: 0, k: 0 }; f.bar = mesh(g => g.cyl(.03, .03, .8, '#c5cde6', { y: .1 }, 10).cap(.045, .34, '#ff5d5d', { y: .52, rz: Math.PI / 2 }, 12)); f.bar.position.set(0, .5, -.42); f.p.root.scale.setScalar(f.p.k); f.g.add(f.p.root, f.bar, mesh(g => g.cyl(.1, .13, .62, '#ffb52e', { y: .31, z: -.42 }, 18).rbox(.5, .06, .3, .03, '#2b3250', { y: .03, z: -.42 })), shadow(.42)); this.group.add(f.g); } f.p.set(p.look, p.color); f.p.wear({ cap: p.slot === this.g.capSlot }); const x = T.x + d * (1.3 + i * .98), z = T.z + 1.15 + (i % 2) * .3; f.g.position.set(x, 0, z); f.g.rotation.y = Math.PI + d * .28; });
  }
  *story() {
    const { g, st, ui, au, i, r, T, d } = this, s = g.save; ui.fade(true, 0); yield .1; ui.fade(false, .5); au.play('joy'); yield .6; ui.say('pump1'); ui.big('Everybody PUMP!', '', 2.2, r.color); this.phase = 'pump'; g.refresh(); const t0 = this.t; for (const [k, a, b] of [[.35, 'IT’S MOVING!', 'Keep pumping!'], [.7, 'NEARLY FULL!', 'Faster! Faster!'], [1]]) { yield () => this.lv >= k || this.t - t0 > 24; if (a && this.lv < 1) { au.fx('ring', k * 10 | 0); st.hit(.3); ui.big(a, b, 1.5, r.color); } } this.lv = 1; st.fit.fill(i, 1); s.tubes[i] = 1; this.phase = 'done'; g.refresh(); yield .45;
    au.fx('tube'); st.hit(.4); ui.flash(r.color, .7); ui.big(`${r.icon} ${r.name}!`, 'Tube full', 2.8); this.cheer = 3.6; const c = rgb(r.color), G = st.things.fx.glow; G.burst(90, () => ({ x: T.x + R() * .5, y: .5 + Math.random() * 2, z: T.z + R() * .5, vx: R() * 4, vy: R() * 3, vz: 1 + R() * 4, drag: 1.4, life: 1.1 + Math.random(), s: .3, s2: .04, ...c })); this.rig.glide([T.x + this.mid * .8 + d * .4, 1.9, T.z + 4.7], [T.x + this.mid * .8, 1.4, T.z], 50, 2.4); yield 1.6; ui.say('tube_' + (i + 1)); yield .1; yield () => !ui.talking; yield .5; this.next(); // the tubes come home with you, all five at once
  }
  next() { const { g } = this, s = g.save, on = g.on.map(p => p.slot), c = g.capSlot; s.tubes[this.i] = 1; s.cap = on[(on.indexOf(c) + 1) % Math.max(1, on.length)] ?? 0; if (this.i >= 4) { s.falls = 0; g.store(); g.go('win'); return; } s.stop = this.i + 2; s.falls = 0; g.store(); g.go('map'); }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; if (this.phase === 'pump') { this.lv = Math.min(1, this.lv + dt * .02); this.st.fit.fill(this.i, this.lv * .94); } this.cheer = Math.max(0, (this.cheer || 0) - dt);
    for (const p of this.g.on) { const f = this.folk[p.slot]; if (!f) continue; f.push = Math.max(0, f.push - dt * 5.5); f.k = damp(f.k, f.push > .4 ? 1 : 0, 22, dt); const bar = f.p.k * (1.1 - f.k * .2); f.bar.position.y = bar - .52; f.p.pose(dt, { cheer: this.cheer > 0, grab: [bar + .03, .4], lean: f.k * .2, nod: -f.k * .25 }); f.p.body.rotation.x = -f.k * .2; }
  }
}

/* ---- oops ---- */
// A bubble with someone in it
const pod = (look, color, person) => {
  const g = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(1.12, 32, 24), glass('#a8dcff', { body: .05, edge: .5, shine: 1.3 })); dome.renderOrder = 5;
  g.add(mesh(q => { q.lathe([[0, -1.24], [.5, -1.2], [.95, -.8], [1.17, -.22], [1.2, -.08], [1.1, -.05]], '#f3f6fc', {}, 32).ring(1.15, .1, color, { y: -.12, rx: Math.PI / 2 }, 36).cyl(.34, .5, .34, '#2b3250', { y: -1.3 }, 20); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; q.ball(.1, i % 2 ? '#ffcf4a' : color, { x: Math.cos(a) * 1.02, y: -.55, z: Math.sin(a) * 1.02 }, 10); } }), dome); const f = halo('#7fd8ff', 1.5, { opacity: .8 }); f.material.color.multiplyScalar(3); f.position.y = -1.55; f.scale.y = 2; g.add(f); g.p = person || new Person(look, color); g.p.root.position.y = .57 - 1.47 * (g.p.k || 1.1); g.p.root.scale.multiplyScalar(.95); g.add(g.p.root); g.flame = f; return g;
};
// The ship itself in five pieces, torn along ragged lines. Put together they look like the whole ship.
let WRECK; const JAG = (x, y) => Math.sin(y * .55 + x * .3) * 2.6 + Math.sin(x * .9) * 1.4 + Math.sin(y * 1.7 + 1), PIECE = (x, y, z) => Math.abs(x) + JAG(z, y) * .4 > 20 && z > -6 ? (x < 0 ? 3 : 4) : z + JAG(x, y) < -13 ? 0 : z + JAG(x, y) < 13 ? 1 : 2;
const tear = geo => {
  const g = geo.index ? geo.toNonIndexed() : geo, A = [['position', g.attributes.position], ...Object.entries(g.attributes).filter(([k]) => k !== 'position')], out = [[], [], [], [], []], at = i => A.flatMap(([, a]) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k))), far = (a, b) => hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const tri = (a, b, c, n) => { const ab = far(a, b), bc = far(b, c), ca = far(c, a), m = Math.max(ab, bc, ca); if (m < 3.4 || n > 9) { out[PIECE((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3)].push(a, b, c); return; } if (m === ab) { const q = mid(a, b); tri(a, q, c, n + 1); tri(q, b, c, n + 1); } else if (m === bc) { const q = mid(b, c); tri(a, b, q, n + 1); tri(a, q, c, n + 1); } else { const q = mid(c, a); tri(a, b, q, n + 1); tri(q, b, c, n + 1); } };
  for (let i = 0; i < g.attributes.position.count; i += 3) tri(at(i), at(i + 1), at(i + 2), 0);
  return out.map(L => { const b = new THREE.BufferGeometry(); let o = 0; for (const [k, a] of A) { const n = a.itemSize, F = new Float32Array(L.length * n); L.forEach((v, i) => { for (let q = 0; q < n; q++) F[i * n + q] = v[o + q]; }); b.setAttribute(k, new THREE.BufferAttribute(F, n)); o += n; } return b; });
};
const MID = [[0, 0, -30], [0, 0, 0], [0, 1, 27], [-25, -1, 14], [25, -1, 14]], CUT = [[[0, 0, -13]], [[0, 0, -13], [0, 0, 13]], [[0, 0, 13]], [[-20, -1, 12]], [[20, -1, 12]]];
const wreck = boat => { const [body, win] = boat.children; WRECK ||= { hull: tear(body.geometry), win: tear(win.geometry), back: new THREE.MeshBasicMaterial({ color: '#1b100d', side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }) }; const root = new THREE.Group(); root.parts = MID.map((c, i) => { const p = new THREE.Group(), q = new THREE.Group(); q.position.set(-c[0], -c[1], -c[2]); p.win = new THREE.Mesh(WRECK.win[i], win.material); p.back = new THREE.Mesh(WRECK.hull[i], WRECK.back); p.back.visible = false; q.add(new THREE.Mesh(WRECK.hull[i], body.material), p.back, p.win); /* the dark inside only shows once it is torn open */ p.embers = CUT[i].map(e => { const h = halo('#ff7a2a', i > 2 ? 9 : 24, { opacity: 0 }); h.position.set(...e); q.add(h); return h; }); p.add(q); p.position.set(...c); p.at = c; root.add(p); return p; }); return root; };
// How the pieces fly: [speed], [spin]
const FLY = [[[1, 3, -9], [.22, .12, .16]], [[2, -3, 0], [-.12, .1, .3]], [[-2, 2, 8], [-.2, -.1, -.14]], [[-10, 4, 2], [.5, .3, .9]], [[10, 2, 4], [-.4, .4, -.8]]];
export class Boom extends Scene {
  enter() { const { g, st, ui } = this; g.sit(); st.alert = 1; st.shake = 2.4; ui.hull(0); this.out = {}; this.phase = 'go'; st.setSky(worldOf(g.save).sky || 'home'); this.run(this.story()); }
  leave() { this.au.loop('rumble', 0); Object.assign(this.g.save, { hull: 100, stow: 0, retry: 1, falls: Math.min(3, (this.g.save.falls || 0) + 1) }); this.g.store(); }
  phone(p) { return this.phase === 'go' && !this.out[p.slot] ? ['wait', { title: 'ABANDON SHIP!', text: 'Into the escape pods!', btn: ['🛟 EJECT!', 'eject'] }] : ['wait', { title: this.phase === 'go' ? 'Wheeeee!' : this.phase === 'over' ? 'Mission failed' : 'You got out!', text: this.phase === 'over' ? 'You get another try.' : 'Look at the TV!' }]; }
  input(p, [k, a]) { if (k === 'tap' && a === 'eject' && this.phase === 'go') this.eject(p); }
  skip() { this.g.go('map'); }
  eject(p) { if (this.out[p.slot]) return; const q = this.st.sitting.find(s => s?.slot === p.slot); this.out[p.slot] = { q, v: 5 }; this.au.fx('boing2'); this.au.fx('whoosh'); this.st.hit(.5); if (q) this.puff(q.root.position.x, q.root.position.z); this.g.refresh(); }
  puff(x, z) { this.st.things.fx.smoke.burst(16, () => ({ x: x + R() * .3, y: .6, z: z + R() * .3, vx: R() * 2.4, vy: Math.random() * 3, vz: R() * 2.4, drag: 2, life: .9, s: .5, s2: 1.4, a: .55, r: 1, gr: .95, b: .9 })); }
  *story() {
    const { g, st, ui, au } = this; au.play('alarm'); au.fx('klaxon'); ui.big('ABANDON SHIP!', '', 3, '#ff6b5d'); ui.say('boom1', { now: true }); const t0 = this.t; yield () => (g.on.length && g.on.every(p => this.out[p.slot]) && this.t - t0 > 1.6) || this.t - t0 > 5.5; for (const p of g.on) if (!this.out[p.slot]) { this.eject(p); yield .3; } yield .7;
    // from outside: the whole ship on fire, and little pods popping out of it
    this.phase = 'pods'; ui.fade(true, .2); yield .25; g.refresh(); ui.hull(null); this.outside(); ui.fade(false, .3); yield 3.7;
    // the engines stop, the windows go dark, and it is very quiet for a moment
    this.dead = this.t; au.play(''); au.fx('down'); au.loop('rumble', 0); st.shake = 0; yield 1.15;
    for (let z = 38; z > -34; z -= 12) { const p = V.set(R() * 7, 5 + R() * 3, z).applyMatrix4(this.hulk.matrixWorld); this.fire.blast(p.x, p.y, p.z, 2.6 + Math.random() * 1.4, { rich: .8, smoke: this.smoke }); au.fx('boom', 1.4); st.hit(.45); yield .15; }
    this.bang(); yield 2.5; this.phase = 'over'; g.refresh(); ui.big('MISSION FAILED', 'But everybody got out', 4, '#ff6b5d'); ui.say('boom2'); yield () => !ui.talking; ui.say(pick(['boom3', 'boom4', 'boom5'])); yield () => !ui.talking; yield .8; ui.fade(true, .5); yield .55; g.go('map');
  }
  outside() {
    const { g, st } = this, S = this.S = new THREE.Scene(); S.environment = st.space.environment; S.environmentIntensity = 1.6; S.add(new THREE.HemisphereLight('#c4d4ff', '#4a4a88', .8)); const sun = new THREE.DirectionalLight('#fff1da', 2.8); sun.position.set(.6, .8, .9); S.add(sun); this.boat = shipModel(); this.hulk = wreck(this.boat); this.boat.children[0].visible = this.boat.children[1].visible = false; for (const b of [this.boat, this.hulk]) { b.scale.setScalar(.5); b.rotation.y = -1.15; S.add(b); } this.hulk.updateMatrixWorld(true);
    this.smoke = new Particles(420, false); this.fire = new Particles(1300); this.light = new THREE.PointLight('#ff9a4a', 0, 0, 1.2); S.add(this.light); S.add(this.smoke.mesh, this.fire.mesh);
    const rig = this.rig = st.custom = new Rig(st, S, { space: true, near: .5, far: 1200, sway: 4 }); rig.cut([-34, 7, 34], [-4, 1, 0], 46).glide([22, 12, 52], [0, 1, 0], 44, 4.6); st.alert = 0; st.shake = .5; const on = g.on, n = on.length; this.pods = on.map((p, i) => { const m = pod(p.look, p.color), k = i - (n - 1) / 2, o = { m, t: -.7 - i * .55, from: new THREE.Vector3(k * 3, 7, -24 + i * 6).applyMatrix4(this.hulk.matrixWorld), wait: new THREE.Vector3(k * 11 - 3, 15 + (i % 2) * 4, 14 + (i % 2) * 5), at: new THREE.Vector3(k * 3.1, -2.1 + (i % 2) * .9, -12.5 - (i % 2) * 1.2), sp: R() * 2 + (i % 2 ? 3 : -3), i }; m.visible = false; S.add(m); return o; });
  }
  // a ball of fire, and the ship comes apart
  bang() {
    const { st, ui, au } = this, F = this.fire, C = ['#ff6a1f', '#ffa033', '#ffd27a']; this.bt = 0; this.rig.glide([32, 13, 70], [0, 1, 0], 45, 7); au.fx('bigboom'); st.hit(2); ui.flash('#fff2d8', .7); F.blast(0, 1, 0, 9.5, { colors: C, smoke: this.smoke, rich: 1.7 }); this.glare = 1;
    this.next = [[.14, 9, 2, 3, 6], [.26, -10, 0, -3, 7], [.5, -5, -5, 6, 4], [1.3, 13, 2, -8, 3.4], [2.1, -13, 3, 6, 3]]; for (let i = 0; i < 60; i++) { const q = 14 + Math.random() * 42, a = Math.random() * TAU, z = R(), k = Math.sqrt(1 - z * z); F.emit({ x: 0, y: 0, z: 0, vx: Math.cos(a) * k * q, vy: z * q, vz: Math.sin(a) * k * q, drag: .5, life: 1.6 + Math.random() * 1.6, s: .9, s2: .2, ...rgb(i % 3 ? '#ffb45a' : '#fff0c8') }); }
    const W = '#b9c0cc', O = '#59606c', bits = [g => g.rbox(2.6, .25, 2, .1, W), g => g.rbox(1.4, 2, .35, .15, O), g => g.rbox(2, .3, 3.2, .15, '#39426b'), g => g.cyl(.9, 1.1, 1.6, '#39426b', {}, 20).cyl(1.2, 1.2, .3, O, { y: -.8 }, 20), g => { g.ball(.9, '#ffd23f', { sy: .8 }, 18).ball(.6, '#ffd23f', { y: .95, z: .45 }, 16).cone(.22, .5, '#ff8a3d', { y: .9, z: 1.15, rx: Math.PI / 2 }, 10).ball(.09, '#20263c', { x: .3, y: 1.12, z: .9 }, 8).ball(.09, '#20263c', { x: -.3, y: 1.12, z: .9 }, 8); }, g => { for (const x of [-.24, 0, .24]) g.cap(.17, 2.6, '#c98a4a', { x, z: x ? 0 : .2 }, 8); }]; this.bits = Array.from({ length: 24 }, (_, i) => { const m = mesh(bits[i % bits.length]), v = 9 + Math.random() * 20, a = Math.random() * TAU; m.position.set(R() * 8, R() * 3, R() * 6); this.S.add(m); return { m, v: [Math.cos(a) * v, R() * v * .7, Math.sin(a) * v + 7], w: [R() * 5, R() * 5, R() * 5], hot: i < 13 ? 1.5 + Math.random() : 0, e: 0 }; });
  }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, au } = this, h = st.h * st.d; for (const s in this.out) { const o = this.out[s]; if (o.q && o.q.root.position.y < 12) { o.v += dt * 26; o.q.root.position.y += o.v * dt; } } if (!this.S) { au.loop('rumble', .45); if (Math.random() < dt * 2.4) { st.hit(.6); au.fx('boom', 1); const x = R() * 5, z = -38 + R() * 3; st.things.fx.glow.burst(18, () => ({ x, y: 3 + R(), z, vx: R() * 5, vy: 1 + R() * 3, vz: R() * 5, drag: 1, life: .8, s: .35, s2: .05, ...rgb('#ffcf6a') })); } return; }
    const b = this.boat, H = this.hulk, t = this.t, C = this.rig.cam, F = this.fire, off = this.dead ? t - this.dead : -1, hot = (x, y, z) => V.set(x, y, z).applyMatrix4(H.matrixWorld), on = off < 0 || (off < .7 && Math.random() < .4);
    if (this.bt === undefined) { b.rotation.z = H.rotation.z = Math.sin(t * 5) * (off < 0 ? .05 : .01); b.thrust(off < 0 ? (Math.random() < .6 ? .7 : .15) : 0, t); for (const p of H.parts) p.win.visible = on; const k = off < 0 ? 1 : .35;
      if (Math.random() < dt * 40 * k) { const p = hot(R() * 11, 9, R() * 26); this.smoke.emit({ x: p.x, y: p.y, z: p.z, vy: 5, vx: 6, life: 1.8, s: 2, s2: 7, a: .5, ...rgb('#54485e') }); } if (Math.random() < dt * 46 * k) { const [x, z] = [[7, -8], [-9, 14], [3, 28]][Math.random() * 3 | 0], p = hot(x + R() * 3, 9.5, z + R() * 4); F.emit({ fx: FIRE, x: p.x, y: p.y, z: p.z, vy: 5, vx: 3, life: .8, s: 1.3, s2: 3.4, ...rgb('#ff8a2a') }); }
      if (off < 0 && Math.random() < dt * 4) { const p = hot(R() * 13, 6 + R() * 3, R() * 30); F.blast(p.x, p.y, p.z, 1.2 + Math.random() * 1.3, { rich: .6 }); au.fx('boom', .8); st.hit(.3); }
    } else { const q = this.bt += dt; b.visible = false; for (const [i, p] of H.parts.entries()) { const [v, w] = FLY[i], d = q * .62 + (1 - Math.exp(-q * 2.6)) * 1.25; p.position.set(p.at[0] + v[0] * d, p.at[1] + v[1] * d, p.at[2] + v[2] * d); p.rotation.set(w[0] * d, w[1] * d, w[2] * d); p.win.visible = false; p.back.visible = true; for (const e of p.embers) { e.material.opacity = clamp(1.1 - q * .13, 0, 1) * (.75 + Math.random() * .25); if (Math.random() < dt * (q < 5 ? 11 : 3)) { e.getWorldPosition(V); F.emit({ fx: FIRE, x: V.x + R() * 2, y: V.y + R() * 2, z: V.z + R() * 2, vy: 1.5, life: .9, s: 1.2, s2: 3, a: .9, ...rgb('#ff8a2a') }); if (Math.random() < .4) this.smoke.emit({ x: V.x, y: V.y, z: V.z, vy: 1, life: 2.2, s: 1.6, s2: 6, a: .4, ...rgb('#3c3238') }); } } } }
    C.updateMatrixWorld(); for (const o of this.pods) { o.t += dt; o.m.visible = o.t > 0; if (!o.m.visible) continue; if (!o.said) { o.said = 1; au.fx('boing2'); au.fx('whoosh'); } const u = clamp(o.t / 2.4, 0, 1), k = 1 - Math.pow(1 - u, 2.4), z = smooth(1.3 + o.i * .12, 3.2 + o.i * .12, this.bt || 0); V.copy(o.at); V.y += Math.sin(t * 1.4 + o.sp) * .28; C.localToWorld(V); o.m.position.lerpVectors(o.from, o.wait, k); o.m.position.y += Math.sin(k * Math.PI) * 5 + Math.sin(t * 1.2 + o.sp) * .5; o.m.position.lerp(V, z); o.m.quaternion.copy(C.quaternion); o.m.rotateY(Math.PI + Math.sin(t * .8 + o.sp) * .35); o.m.rotateZ((1 - k) * o.sp * 3 + Math.sin(t * 1.1 + o.sp) * .16); o.m.p.pose(dt, z > .9 ? { wave: true } : { hurt: true }); o.m.flame.material.opacity = .4 + Math.random() * .4; }
    for (const q of this.bits || []) { q.m.position.x += q.v[0] * dt; q.m.position.y += q.v[1] * dt; q.m.position.z += q.v[2] * dt; q.m.rotation.x += q.w[0] * dt; q.m.rotation.y += q.w[1] * dt; if (q.hot > 0) { q.hot -= dt; q.e -= dt; if (q.e < 0) { q.e = .035; const p = q.m.position; F.emit({ fx: FIRE, x: p.x, y: p.y, z: p.z, life: .7, s: 1.3, s2: 2.6, a: Math.min(1, q.hot), ...rgb('#ff8a2a') }); } } }
    while (this.next?.[0]?.[0] < this.bt) { const [, x, y, z, q] = this.next.shift(); F.blast(x, y, z, q, { colors: ['#ff6a1f', '#ffa033'], smoke: this.smoke, ring: '#ffb870' }); st.hit(.6); au.fx('boom', 1); this.glare = Math.max(this.glare, .6); } this.glare = damp(this.glare || 0, 0, 1.6, dt); this.light.intensity = this.glare * 900; F.tick(dt, h); this.smoke.tick(dt, h);
  }
}
void SLOT_COLORS; void glow;
