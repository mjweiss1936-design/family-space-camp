// Out of the chair: the world through your own eyes, on the ship or on a planet.
import * as THREE from 'three';
import { ENV, lit, rgb } from '../mats.js';
import { crystal } from '../shine.js';
import { Particles } from '../fx.js';
import { Geo, FEEL } from '../geo.js';
import { THIEVES, warm } from '../critters.js';
import { loadOf, Things, F } from '../things.js';
import { BEDS, Ship, RACKS, rackAt, busy, CORE, field, fieldAt, downhill, roomAt } from '../ship.js';
import { Fittings } from '../fittings.js';
import { Walker, SHIP } from '../walk.js';
import { Sky, makePlanet } from '../space.js';
import { Stars } from '../fx.js';
import { World } from '../world.js';
import { Yard } from '../yard.js';
import { Camp } from '../tv/camp.js';
import { FOODS } from '../food.js';
import { TOOLS, TOOL_COLORS, SKINS, SLOT_COLORS, toolGeo, shardGeo, eyeHeight, ownArm, crewMat } from '../people.js';
import { indoors } from '../look.js';
import { el, Stick, hold } from './main.js';
import { clamp, damp, lerp, turn, hyp, TAU, r2 } from '../util.js';

const ICON = { ext: '🧯', net: '🥅', zap: '⚡', bub: '🫧', food: '🥞' }, VERB = { ext: 'SPRAY', net: 'CATCH', zap: 'ZAP', bub: 'BUBBLE', food: 'YUM' };
for (const [k, icon] of FOODS) { ICON[k] = icon; VERB[k] = 'YUM'; }
let camp, ship, ships; // the ship is built once and kept
const shipScene = app => ships ||= (() => {
  const s = new THREE.Scene(); ship = new Ship(); s.add(ship.group); const fit = new Fittings(ship.group), sky = new Sky(app.r, 512); s.background = sky.set('drift'); s.environment = indoors(app.r); s.environmentIntensity = .6; s.add(new THREE.HemisphereLight('#ffffff', '#54546f', .82)); const d = new THREE.DirectionalLight('#fff3df', 1.55); d.position.set(2, 4, 5); s.add(d); const st = new Stars(500, 200, 700); s.add(st.mesh); return { s, fit, sky, st, things: new Things(s, { me: app.slot }) };
})();

export class Eyes {
  constructor(app) { this.app = app; this.cam = new THREE.PerspectiveCamera(50, 2, .06, 900); this.hands(); }
  // your own arm and whatever it holds, in front of the camera
  hands() { this.arm = new THREE.Group(); this.arm.position.set(.36, -.36, -.72); this.cam.add(this.arm); this.sway = 0; }
  dress(look, slot) { const k = JSON.stringify([look, slot]); if (k === this.dressed) return; this.dressed = k; this.sleeve?.removeFromParent(); this.am ||= lit(); this.sleeve = new THREE.Mesh(ownArm(look, SLOT_COLORS[slot]), crewMat()); this.sleeve.renderOrder = 8; this.arm.add(this.sleeve); }
  hold(tool, carry) { const k = carry ? 'shard' : tool, id = k + (carry ? this.things.prize ?? '' : ''); if (id === this.held) return; this.held = id; this.item?.removeFromParent(); this.item = null; if (k) { this.item = k === 'shard' ? loadOf(this.things.prize, .42) : new THREE.Mesh(toolGeo(k), this.am); if (k === 'shard') { this.item.position.set(-.05, .02, -.05); } else { this.item.scale.setScalar(k === 'net' ? .5 : .62); this.item.position.set(0, .02, 0); if (k === 'net') this.item.rotation.x = .5; } this.arm.add(this.item); } this.raise = 0; }
  enter(d) {
    const a = this.app; this.box = el('hud'); a.ui.append(this.box); const zone = this.zone = el(''); zone.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:46%;pointer-events:auto;touch-action:none`; this.eyes = el(''); this.eyes.style.cssText = 'position:absolute;left:46%;right:0;top:0;bottom:0;pointer-events:auto;touch-action:none'; this.box.append(zone, this.eyes); this.look = 0; this.coach = el('coach'); this.box.append(this.coach); this.coachK = ''; this.stick = new Stick(a, zone, { radius: 50 }); this.stick.dom.append(el('', 'Left thumb here', 'span')); this.stray = 0; this.rest = 0; zone.addEventListener('pointerdown', () => { if (this.iced) a.send(['crack']); });
    this.hint = el('hint'); this.hb = el('', '', 'b'); this.ht = el('', '', 'span'); this.hint.append(this.hb, this.ht); this.hp = el('hpbar'); this.hp.append(document.createElement('i')); this.jumpB = el('act jump', '', 'button'); this.jumpB.append(el('', '⬆', 'span'), el('', 'JUMP', 'small')); this.useB = el('act use', '', 'button'); this.ui1 = el('', '', 'span'); this.ui2 = el('', '', 'small'); this.useB.append(this.ui1, this.ui2); this.pain = el('pain'); this.tip = el('tip'); this.tip.hidden = true; this.chip = el('chip'); this.chip.append(el('', '💧', 'i'), el('', '', 'b')); this.chip.hidden = true; this.box.append(this.pain, this.hint, this.hp, this.chip, this.jumpB, this.useB, this.tip); this.hint.hidden = true; for (const b of [this.eyes, this.jumpB, this.useB]) this.drag(b);
    this.uk = ''; this.jump = 0; hold(this.jumpB, () => { this.jump = .16; if (this.iced) a.send(['crack']); }); this.using = false; hold(this.useB, () => { this.using = true; this.squirt = this.world ? .1 : .7; a.send(['u', 1]); }, () => { this.using = false; a.send(['u', 0]); }); this.players = []; this.list = []; this.env = {}; this.beat = 0; this.think = 0; this.bob = 0; this.warp = 0; this.fade = 1; this.inkEl = this.frostEl = null; this.update(d);
  }
  // the right thumb turns the view, also while it holds a button
  drag(b) {
    let id = null, x = 0; const end = e => { if (e.pointerId === id) id = null; }; b.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch {} [x] = this.app.at(e); }); b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const [n] = this.app.at(e); this.look -= (n - x) * 5.4 / this.app.W; x = n; }); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  }
  update(d) {
    const a = this.app, first = this.d?.place !== d.place || this.d?.seed !== d.seed || !this.scene; this.d = d; this.dress(a.look, a.slot); this.eye = eyeHeight(a.look);
    if (first) {
      if (d.place === 'ship') { const s = shipScene(a); this.scene = s.s; this.things = s.things; this.world = null; this.walk = new Walker(SHIP); ENV.uBend.value = 0; this.cam.far = 900; }
      else if (d.place === 'camp') { camp ||= new Camp(2); if (!camp.lean) { camp.lean = 1; for (const o of camp.scene.children) if (o.isInstancedMesh && o.count > 3000) o.count = 3600; camp.sun.shadow.autoUpdate = false; } camp.sun.shadow.needsUpdate = true; camp.mood(a.lens); const Y = this.world = new Yard(camp); this.scene = camp.scene; this.things = new Things(this.scene, { me: a.slot }); this.things.ground = (x, z) => Y.ground(x, z); this.walk = new Walker(Y); this.cam.far = 5000; ENV.uBend.value = 0; }
      else { this.world = new World(d.seed, d.res); warm(this.world.w); this.scene = this.world.scene(a.r, false); this.things = new Things(this.scene, { me: a.slot }); this.things.res = this.things.prize = d.res || 0; this.things.ground = (x, z) => this.world.ground(x, z); this.walk = new Walker(this.world); this.cam.far = 700; }
      this.scene.add(this.cam); this.floor(); this.things.clear();
    }
    this.things.me = a.slot; this.crew(a.crew); if (d.warp !== undefined && d.warp !== this.warp) { this.warp = d.warp; this.walk.put(d.x, d.z, d.a); this.cy = this.walk.y; } this.fit();
  }
  floor() { // the arrow on the floor that shows where you are needed
    this.arrow?.removeFromParent(); const g = new Geo(); for (const [z, k] of [[0, 1], [-.42, .8], [-.78, .6]]) g.quad([-.42 * k, 0, z + .26 * k], [0, 0, z - .06], [0, 0, z - .34 * k], [-.42 * k, 0, z], '#ffffff').quad([0, 0, z - .06], [.42 * k, 0, z + .26 * k], [.42 * k, 0, z], [0, 0, z - .34 * k], '#ffffff'); this.arrow = new THREE.Mesh(g.build(), this.arrowM ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .9, side: THREE.DoubleSide })); this.arrow.renderOrder = 7; this.arrow.visible = false; this.scene.add(this.arrow);
  }
  crew(list) { this.things?.crew(list.map(c => c && { ...c, helm: !['ship', 'camp'].includes(this.d?.place) })); }
  fit() { const { W, H } = this.app, c = this.cam; c.aspect = W / H; c.fov = clamp(118 / c.aspect * 1.02, 46, 62); c.updateProjectionMatrix(); this.arm.position.x = Math.min(.4, .2 * c.aspect * .82); }
  /* ---- from the TV ---- */
  hear(m) {
    const [k, ...a] = m;
    if (k === 'snap') { this.players = a[0]; this.list = a[1]; this.env = a[2] || {}; this.walk.boost = !!this.env.boost; this.walk.float = !!this.env.fl; this.walk.slick = this.env.sl || 0; this.things.sync(this.players, this.list); this.things.sleep(this.env.z || []); this.abed = this.env.z?.includes(this.app.slot); const me = this.players.find(p => p[0] === this.app.slot); this.flags = me ? me[5] : 0; this.tool = TOOLS[me?.[6]] || ''; if (this.env.i && this.chip.firstChild.textContent !== this.env.i) this.chip.firstChild.textContent = this.env.i; if (this.env.n !== undefined) { this.hp.hidden = true; this.chip.hidden = !this.env.n; if (this.chip.lastChild.textContent !== this.env.n) { this.chip.lastChild.textContent = this.env.n; this.chip.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 260); } } const h = this.env.h; if (h !== undefined) { const i = this.hp.firstChild; i.style.width = h + '%'; i.style.background = h < 30 ? 'var(--bad)' : h < 60 ? 'var(--gold)' : 'var(--good)'; } }
    else if (k === 'fx') { const [n, x, z, y] = a; if (['glitter', 'poof', 'steam', 'spark', 'blue', 'ink', 'splash', 'geyser', 'heart', 'sip'].includes(n)) this.things.effect(n, x, z, y ?? this.walk.place.ground(x, z)); this.world?.fx?.(n, x, z); }
    else if (k === 'mv') this.moved(...a);
  }
  moved(k, a, b, c, d, e) {
    const w = this.walk;
    if (k === 'warp') { this.warp = d; w.put(a, b, c); this.cy = w.y; this.fade = 1; this.iced = false; this.frost(false); }
    else if (k === 'push') { w.push(a, b, c, d, e); if (d > .3) this.pain.animate([{ opacity: .9 }, { opacity: 0 }], 900); }
    else if (k === 'ink') this.splat();
    else if (k === 'ice') { this.iced = !!a; w.push(0, 0, 0, a ? 99 : 0); if (!a) w.stun = 0; this.frost(!!a); }
    else if (k === 'shout') { const s = el('shout', a); if (b) s.append(el('', b, 'small')); this.box.append(s); setTimeout(() => s.remove(), 1700); }
  }
  splat() {
    this.inkEl?.remove(); const I = this.inkEl = el('ink'), { W, H } = this.app; const blobs = Array.from({ length: 15 }, (_, i) => { const s = 120 + Math.random() * 150, x = (i % 5 + .5) / 5 * W + (Math.random() - .5) * 90, y = (Math.floor(i / 5) + .5) / 3 * H + (Math.random() - .5) * 60, b = el('', '', 'i'); Object.assign(b.style, { width: s + 'px', height: s * .86 + 'px', left: x - s / 2 + 'px', top: y - s / 2 + 'px' }); I.append(b); return { b, x, y, s, hp: 1 }; }); I.append(el('', 'INK! Wipe it off!', 'p')); this.box.append(I); this.stick.reset(); if (this.using) { this.using = false; this.app.send(['u', 0]); } const born = this.app.time;
    const clear = () => { if (this.inkEl !== I) return; I.remove(); this.inkEl = null; this.app.send(['wiped']); }; const wipe = e => { const [x, y] = this.app.at(e); for (const q of blobs) if (q.hp > 0 && hyp(q.x - x, q.y - y) < q.s * .62) { q.hp -= .34; q.b.style.opacity = Math.max(0, q.hp); q.b.style.transform = `scale(${.5 + q.hp * .5}) translateY(${(1 - q.hp) * 30}px)`; } if (blobs.filter(q => q.hp > 0).length < 4) clear(); }; I.addEventListener('pointerdown', wipe); I.addEventListener('pointermove', wipe); this.inkOut = () => { if (this.app.time - born > 8) clear(); };
  }
  // fallen through: right under, then up again with your chin at the edge
  dunk(dt) { this.wet = this.iced ? (this.wet || 0) + dt : 0; if (this.iced && this.wet > .85) this.frostEl?.classList.remove('under'); this.low = damp(this.low || 0, this.iced ? (this.wet < .85 ? this.eye + .15 : this.eye - .5 - Math.sin(this.wet * 2.6) * .06) : 0, 8, dt); return this.low; }
  frost(on) { this.frostEl?.remove(); this.frostEl = null; if (on) { const f = this.frostEl = el('frost under ' + (this.world?.biome || 'ice')); const d = el('', { garden: 'You fell in the mud!', crystal: 'You fell through the glass!', tide: 'You fell in the goo!', dark: 'You fell in the ink!' }[this.world?.biome] || 'You fell through the ice!'), tap = 'Tap JUMP'; d.append(el('', this.d.solo ? tap + ' again and again to climb out' : tap + ' to climb, or a friend can pull you out', 'small')); f.append(d); this.box.insertBefore(f, this.jumpB); } }
  /* ---- what to do next ---- */
  // Everything that needs doing, by kind. Which one is best depends on what is in your hand.
  aim() {
    const w = this.walk, me = [w.x, w.z], L = this.list, near = (list, bias = 0) => { let best = null; for (const t of list) { const d = hyp(t.x - me[0], t.z - me[1]) + bias; if (!best || d < best.d) best = { ...t, d }; } return best; };
    if (this.world) return this.tire(this.world.aim(this, near)); if (this.env.j) { const j = this.env.j[this.app.slot]; return j ? { x: j[0], z: j[1], icon: j[2], text: j[3], c: j[4], label: j[5], reach: j[6], d: hyp(j[0] - w.x, j[1] - w.z) } : null; }
    const F0 = field(w.x, w.z), dist = (x, z) => fieldAt(F0, x, z), others = this.players.filter(p => p[0] !== this.app.slot), best = (list, tool) => { let b = null; for (const t of list) { let d = dist(t.x, t.z); for (const o of others) if ((!tool || TOOLS[o[6]] === tool) && hyp(o[1] - t.x, o[2] - t.z) < 6) d += 9; if (!b || d < b.d) b = { ...t, d }; } return b; };
    const of = k => L.filter(e => (k === 'sneak' ? THIEVES[e[1]] : e[1] === k) && ![7, 8, 9].includes(e[6])).map(e => ({ x: e[2], z: e[3], s: e[6], k })), fires = of('fire'), crabs = [...of('crab'), ...of('sneak')], octo = of('octo').filter(o => o.s !== 0 || this.env.o), shards = of('shard'), rack = t => best(RACKS.filter(r => r.tool === t).map(r => ({ x: r.x, z: r.z, k: 'rack', tool: t })));
    if (this.flags & F.CARRY) return { x: CORE.x, z: CORE.z, icon: '💎', text: 'Bring it to the core', c: '#58d6ff', d: dist(CORE.x, CORE.z) };
    const jobs = []; if (fires.length) jobs.push({ t: best(fires, 'ext'), tool: 'ext', icon: '🔥', text: 'Put out the fire', c: '#ff8a3d' }); if (octo.length) jobs.push({ t: best(octo, 'zap'), tool: 'zap', icon: '🐙', text: 'Zap the octopus', c: '#c78bff' }); if (crabs.length) jobs.push({ t: best(crabs, 'net'), tool: 'net', icon: THIEVES[L.find(e => THIEVES[e[1]] && e[6] !== 7)?.[1]]?.[0] || '🦀', text: 'Catch it with the net', c: '#ffd23f' }); if (shards.length) jobs.push({ t: best(shards), tool: null, icon: '💎', text: 'Find the blue pieces', c: '#58d6ff' });
    if (!jobs.length) return null; for (const j of jobs) { j.need = j.tool && j.tool !== this.tool; if (j.need) { const r = rack(j.tool); j.go = r; j.cost = r.d + dist(j.t.x, j.t.z) * .5 + 5; if (others.some(o => TOOLS[o[6]] === j.tool)) j.cost += 14; } else { j.go = j.t; j.cost = j.t.d - (j.tool ? 8 : 0); } }
    const b = jobs.reduce((x, y) => y.cost < x.cost ? y : x), T = { ext: 'Get an extinguisher', net: 'Get a net', zap: 'Get a zapper' }; return { want: b.need ? b.tool : '', x: b.go.x, z: b.go.z, d: b.go.d, icon: b.need ? ICON[b.tool] : b.icon, text: b.need ? T[b.tool] : b.text, c: b.need ? TOOL_COLORS[b.tool] : b.c };
  }
  // Pushing on and not getting any closer? Then try another one first, so nobody walks against a rock forever.
  tire(t) {
    if (!t?.drop || hyp(this.stick.x, this.stick.y) < .3 || this.walk.stun) { this.want = null; return t; } const k = t.x + ',' + t.z, now = this.app.time; if (this.want?.k !== k) this.want = { k, d: t.d, at: now };
    else if (t.d < this.want.d - .4) { this.want.d = t.d; this.want.at = now; } else if (now - this.want.at > 3.2) { (this.dull ||= {})[k] = now + 12; this.want = null; } return t;
  }
  /* ---- time ---- */
  tick(dt) {
    const a = this.app, w = this.walk; this.thumb(dt); this.inkOut?.(); if (!this.inkEl) this.inkOut = null; this.jump = Math.max(0, this.jump - dt); if (this.jumpB.hidden !== !!this.abed) this.jumpB.hidden = !!this.abed; if (this.abed) this.jump = 0; w.tick(dt, this.abed ? 0 : this.stick.x, this.abed ? 0 : this.stick.y, this.jump > 0, this.look); this.look = 0; if (w.hop) { w.hop = false; this.jump = 0; } if (w.sprung) { w.sprung = false; a.send(['boing']); }
    this.beat += dt; if (this.beat > .062) { this.beat = 0; a.send(['w', r2(w.x), r2(w.z), r2(w.y), r2(w.yaw), w.air ? F.AIR : 0, this.warp]); }
    ENV.uT.value = a.time; const e = this.env, set = (u, v, k) => { u.value = damp(u.value, v, k, dt); }; if (!this.world) { set(ENV.uPower, e.p ?? 1, 4); set(ENV.uAlert, (e.a ?? 0) * (.55 + .45 * Math.sin(a.time * 2.6)), 6); set(ENV.uTorch, (e.p ?? 1) < .8 ? 1 : 0, 4); const S = ships; S.fit.coreWant = e.c ?? 1; S.fit.tick(dt); ENV.uCore.value = S.fit.coreK; ship.tick(dt, a.time); S.st.tick(dt, 50); (e.f || []).forEach((v, i) => S.fit.fill(i, v)); } else { ENV.uPower.value = 1; ENV.uAlert.value = 0; ENV.uTorch.value = 0; this.world.tick(dt, e, w); }
    this.things.tick(dt, a.H * a.dpr);
    // the view: a gentle bob, and a softer up and down than the feet
    this.cy = this.cy === undefined ? w.y : damp(this.cy, w.y, w.air ? 30 : 14, dt); this.bob = damp(this.bob, w.air ? 0 : clamp(w.speed / 5, 0, 1), 8, dt); const flat = this.flags & F.FLAT; this.sq = damp(this.sq ?? 1, flat ? .16 : 1, 14, dt); const c = this.cam; c.position.set(w.x, this.cy + this.eye * this.sq + Math.sin(w.step * 2.3) * .024 * this.bob - this.dunk(dt), w.z); c.rotation.set(-.115 + (flat ? .9 : 0), w.yaw, clamp(w.spin * .012, -.04, .04), 'YXZ'); if (w.landed > 4) this.dip = .06; this.dip = damp(this.dip || 0, 0, 7, dt); c.position.y -= this.dip; if (this.abed) { const b = BEDS[a.slot]; c.position.set(b.x - Math.sin(b.ry) * .75, 1.3, b.z - Math.cos(b.ry) * .75); c.rotation.x = -.16; }
    // hand
    const tool = this.tool || '', carry = !!(this.flags & F.CARRY); this.hold(tool, carry); this.raise = damp(this.raise ?? 1, 1, 9, dt); this.sway = damp(this.sway, w.spin, 8, dt); const A = this.arm, u = (this.using || (this.squirt = Math.max(0, (this.squirt || 0) - dt)) > 0) && tool && !carry; this.kick = damp(this.kick || 0, u ? 1 : 0, 12, dt); A.position.y = -.265 - (1 - this.raise) * .4 + Math.sin(w.step * 2.3) * .012 * this.bob; A.rotation.set((tool === 'net' && u ? Math.sin(a.time * 14) * .5 : 0) + this.kick * .05, .1 + this.sway * .05, Math.sin(w.step * 1.15) * .02 * this.bob); A.position.z = -.72 + this.kick * (tool === 'net' ? -.12 : .03 + Math.random() * .012); A.visible = !!(tool || carry) || w.speed > .5;
    this.things.mine = u ? [tool, w.x - Math.sin(w.yaw) * .1 + Math.cos(w.yaw) * .1, c.position.y - .34, w.z - Math.cos(w.yaw) * .1 - Math.sin(w.yaw) * .1, w.yaw] : null;
    // arrow and words
    this.think -= dt; if (this.think <= 0) { this.think = .22; const t = this.goal = this.aim(); this.hint.hidden = !t; if (t) { if (this.hb.textContent !== t.icon) this.hb.textContent = t.icon; if (this.ht.textContent !== t.text) this.ht.textContent = t.text; if (!this.world) { const k = Math.round(t.x) + ',' + Math.round(t.z); if (k !== this.fk) { this.fk = k; this.ff = field(t.x, t.z); } } } this.contexts(); }
    const t = this.goal, R = this.arrow; R.visible = !!t && t.d > 4; if (t) { let dx = t.x - w.x, dz = t.z - w.z; if (!this.world && this.ff) { [dx, dz] = downhill(this.ff, w.x, w.z); if (!dx && !dz) { dx = t.x - w.x; dz = t.z - w.z; } } const h = Math.atan2(-dx, -dz); this.ay = this.ay === undefined ? h : this.ay + turn(this.ay, h) * (1 - Math.exp(-9 * dt)); const q = 3.5, rel = turn(w.yaw, this.ay), off = clamp(rel, -.62, .62), px = w.x - Math.sin(w.yaw + off) * q, pz = w.z - Math.cos(w.yaw + off) * q; R.position.set(px, this.walk.place.ground(px, pz) + .07 + Math.sin(a.time * 5) * .02, pz); R.rotation.y = this.ay; this.arrowM.color.set(t.c); this.arrowM.opacity = .7 + Math.sin(a.time * 6) * .25; R.scale.setScalar(1.05 + Math.sin(a.time * 6) * .05); }
  }
  // the circle for the left thumb calls when the thumb has wandered off, or has been gone for a while
  thumb(dt) { const s = this.stick; this.stray = s.away ? this.stray + dt : 0; this.rest = s.id === null && !this.abed && !this.iced ? this.rest + dt : 0; s.dom.classList.toggle('call', this.stray > .35 || (s.id === null && this.coachK === 'l') || (this.rest > 3.5 && this.goal?.d > 5)); s.dom.classList.toggle('off', !!this.abed); }
  // show a beginner which thumb does what
  teach(k) { if (k === this.coachK) return; this.coachK = k; this.coach.className = 'coach ' + k; this.coach.textContent = ''; if (k === 'l' || k === 'r') this.coach.append(el('', '👆', 'b'), el('', k === 'l' ? 'Left thumb: walk' : 'Right thumb: look', 'span')); this.jumpB.classList.toggle('lit', k === 'j'); }
  // what the Use button does right now
  contexts() {
    const w = this.walk, tool = this.tool || '', carry = this.flags & F.CARRY; let icon = '✋', word = 'USE', color = '#5a688f', lit = false;
    if (this.world) { this.teach(this.world.coach || ''); [icon, word, color, lit] = this.world.use?.(this) || ['🫧', 'BUBBLE', '#52e0ff', false]; }
    else if (this.env.j) { const t = this.goal; if (t?.label && t.d < t.reach) { icon = t.icon; word = t.label; color = t.c; lit = true; } else if (tool) { icon = ICON[tool]; word = VERB[tool]; color = TOOL_COLORS[tool]; } }
    else { const r = carry ? null : rackAt(w.x, w.z, w.yaw); if (r && r.tool !== tool && !busy(tool, this.list.map(e => ({ k: e[1], x: e[2], z: e[3], s: e[6] })), w.x, w.z, w.yaw)) { icon = ICON[r.tool]; word = 'TAKE'; color = TOOL_COLORS[r.tool]; lit = true; } else if (carry) { icon = '💎'; word = 'TO CORE'; color = '#58d6ff'; } else if (tool) { icon = ICON[tool]; word = VERB[tool]; color = TOOL_COLORS[tool]; } }
    const k = icon + word; if (k !== this.uk) { this.uk = k; this.ui1.textContent = icon; this.ui2.textContent = word; this.useB.style.background = color; this.useB.style.color = ['net', 'bub'].includes(tool) || color === '#52e0ff' || color === '#ffd23f' || color === '#58d6ff' ? '#0b1236' : '#fff'; } this.useB.classList.toggle('lit', lit);
  }
  draw() { this.app.view(this.scene, this.cam); }
  leave() { if (this.using) this.app.send(['u', 0]); this.using = false; this.goal = null; if (this.d?.place === 'camp') this.things.root.removeFromParent(); this.env = {}; this.things?.clear(); if (this.things) this.things.mine = null; this.d = this.world ? null : this.d; if (this.world) { this.world.free?.(); this.scene = null; this.world = null; } this.d = null; this.warp = -1; ENV.uTorch.value = 0; ENV.uPower.value = 1; ENV.uAlert.value = 0; }
}
