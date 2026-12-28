// Out on a world: do what there is to do there (quests.js), mind the lake, don't let anybody sneak aboard, and get home.
import { Walkabout } from './walkabout.js';
import { kitFor } from './kit.js';
import { QUESTS } from './quests.js';
import { WorldPlan } from './bigmap.js';
import { THIEVES } from '../critters.js';
import { RAMP, TANK } from '../world.js';
import { RESOURCES } from '../fittings.js';
import { clamp, damp, hyp, pick, shuffle, turn, r2, TAU } from '../util.js';

const NEED = [26, 42, 56, 68], BUB = 4, R = Math.random;
export class Planet extends Walkabout {
  enter() {
    const { g, st } = this, k = this.k = kitFor(g), W = this.W = k.world, n = this.n = Math.max(1, g.on.length); this.squirt = .1; Object.assign(this, { place: W.w.id, seed: W.seed, res: W.res, tool: BUB, helmets: true, got: 0, r: RESOURCES[clamp(g.save.stop, 1, 5) - 1], need: NEED[n - 1], quake: 0, said: {}, cave: { s: 0, t: 0, m: 0 }, nextSneak: 24, sneaks: 0, stow: 0, back: 0 }); this.quest = QUESTS[W.w.quest] || QUESTS.collect; this.thief = THIEVES[W.w.thief] ? W.w.thief : 'sneak'; this.gather = this.quest === QUESTS.collect; g.save.falls = 0;
    k.window(); st.map.show(new WorldPlan(this), this.data.jump); st.seat([null, null, null, null]); k.env = {}; k.ramp(1); k.things.clear(); k.things.crew(g.look()); W.shipG.position.set(0, 0, 0); W.shipG.rotation.set(0, 0, 0); W.burn = 0; W.level = 0; for (const l of W.hull.legs) { l.visible = true; l.scale.y = 1; }
    this.vents = W.geysers.map((v, i) => ({ ...v, s: 0, t: 3 + i * 1.1 + R() * 3 })); this.sets = W.groups.map(q => ({ ...q, live: [], wait: 0 })); this.beatT = 0; this.surprised = 0; this.joked = 0; this.fold = 0; this.holes = []; this.tide = 1; W.flood = 1; if (W.hat) W.hat.visible = false; this.run(this.story());
  }
  leave() { this.walking = false; this.au.quiet(); this.k.things.clear(); this.k.env = {}; }
  view() { return this.k.things; }
  ground(x, z) { return this.W.ground(x, z); }
  home(p) { return { x: (p.slot - 1.5) * 1.5, z: 12.6, a: Math.PI }; }
  get crew() { return super.crew.filter(p => !p.st.aboard); }
  phone(p) { return p.st.aboard ? (this.crew.length && this.left > 0 ? this.cheering('🚀 You made it!') : ['wait', { title: 'All aboard!', text: 'Watch the TV!', cheer: true }]) : super.phone(p); }
  // nobody sits down in a hole
  dry(c) { for (const h of this.holes) if (h.k) { const x = c.x - h.x, z = c.z - h.z, d = hyp(x, z); if (d < 2.3) { c.x = h.x + (x / d || 1) * 2.3; c.z = h.z + (z / d || 0) * 2.3; } } }
  // the bridge films a spot on this world
  film(o) { this.k.spot(o.x, o.z, this.ground(o.x, o.z)); this.follow(o, 1); }
  follow(o, now) { const S = this.k.shot; if (!now && hyp(o.x - S.p[0], o.z - S.p[2]) > 11) this.film(o); else S.l = this.beside(S.p, o, this.ground(o.x, o.z) + 1.1); }
  // for the big map: what we are doing, and where each player goes next
  title() { return this.quake ? 'RUN TO THE SHIP!' : this.back ? 'Walk back to the ship' : this.rain ? 'Grab it all!' : this.quest.name; }
  next(p) {
    if (!this.walking || p.st.aboard || !p.pos.ok) return null; if (this.quake || this.back) return [0, RAMP.z1, '🚀', this.quake ? 'RUN to the ship!' : 'Walk back to the ship', this.quake ? '#ff8a3d' : '#8dff7a']; if (!this.gather && !this.rain) return this.quest.goal(this, p);
    let b = null, bd = 1e9; for (const d of this.of('drop')) if (this.W.reach(d.x, d.z, p.pos.y)) { let q = hyp(d.x - p.pos.x, d.z - p.pos.z); for (const o of this.crew) if (o !== p && hyp(o.pos.x - d.x, o.pos.z - d.z) < 7) q += 9; if (q < bd) { bd = q; b = d; } } return b && [b.x, b.z, this.r.icon, 'Collect what glows', p.color];
  }
  once(id, o) { if (this.said[id]) return; this.said[id] = 1; this.ui.say(id, o); }
  *story() {
    const { ui, au, g, W } = this, life = W.w.life || {}, L = W.lake; au.play(W.w.song || 'ice'); ui.fade(false, .5); this.start();
    if (L) for (let i = 0; i < (life.slider || 0); i++) this.add('slider', L.x + (i - 1) * 3, L.z + 2, { look: W.w.as?.slider, a: R() * 6, y: L.y, cool: 2 });
    const spots = this.sets.filter(s => s.kind === 'gap' || s.kind === 'grove' || s.kind === 'mesa');
    const put = (k, n, extra = {}) => { for (let i = 0; i < n; i++) { const [x, z] = spots[(i * 2 + 1) % spots.length].pts[0]; this.add(k, x + (R() - .5) * 2, z + (R() - .5) * 2, { hx: x, hz: z, p: R() * 6, mad: 0, near: 0, cool: 3, y: W.hill(x, z), look: W.w.as?.[k], ...extra }); } };
    put('angel', life.angel || 0); put('jelly', life.jelly || 0); put('nudi', life.nudi || 0); put('shrimp', life.shrimp || 0); put('urchin', life.urchin || 0); put('lantern', life.lantern || 0); put('crab', life.crab || 0); for (let i = 0; i < (life.sneak || 0); i++) this.sneakIn();
    if (g.save.stop <= 1 || W.w.native === 'slider') this.hello(); // they slide up to the ship to say hello
    const q = this.quest; ui.big(W.w.name.toUpperCase(), this.gather ? `Collect ${this.need} ${this.r.icon} ${this.r.name.toLowerCase()}!` : `${q.icon} ${q.name}!`, 3.4, '#bfeaff'); yield 1.6; yield* q.run(this); if (!this.gather) yield* this.shower(); yield* W.w.end === 'calm' ? this.stroll() : this.run4it();
  }
  hello() { const look = this.W.w.native; [5.2, 2.6, -.2, -2.8].forEach((x, i) => { const side = i < 2 ? 1 : -1, X = side * (17 + i), Z = 19 + i; this.add('slider', X, Z, { look, a: side * Math.PI / 2, y: this.W.hill(X, Z), cool: 9, hx: x, hz: 17 + (i % 2) * 1.6, hi: 7.5 + i * .4, p: i }); }); this.au.fx('arf'); this.ui.say({ slider: 'seals1', puff: 'hello_puff', bunny: 'hello_bunny' }[look] || 'hello_any'); this.run((function* () { yield 2.6; this.cutAt = 0; this.cutaway({ x: 1.2, z: 17.8 }, 3, 9); }).call(this)); }
  // The tank sneezes: what they found comes down all around the ship, and everybody grabs what they can
  *shower() {
    const { ui, au, W, st } = this, all = 12 + this.n * 6, spots = []; for (let i = 0; i < 400 && spots.length < all + 8; i++) { const a = (R() - .5) * 2.5, d = 16 + R() * 13, x = Math.sin(a) * d, z = Math.cos(a) * d; if (hyp(x - TANK.x, z - TANK.z) > 3.4 && (!W.lake || W.lakeE(x, z) > 1.12) && !W.solid.some(q => hyp(q.x - x, q.z - z) < q.r + 1) && !W.geysers.some(g => hyp(g.x - x, g.z - z) < g.r + 1) && Math.abs(W.ground(x, z) - W.hill(x, z)) < .2 && !spots.some(q => hyp(q[0] - x, q[1] - z) < 1.7)) spots.push([x, z]); }
    if (spots.length < 6) return; this.need = Math.min(all, spots.length); this.got = 0; this.rain = 1; for (const d of this.of('drop')) this.gone(d); this.cutAt = 0; this.cutaway(TANK, 2.6, 6); au.fx('uhoh'); st.hit(.5); yield .7; au.fx('geyser'); this.fx('geyser', TANK.x, TANK.z, W.tank.position.y + 3); ui.big(`IT’S RAINING ${this.r.name.toUpperCase()}!`, 'Quick! Grab it all!', 3.2, this.r.color); ui.say(pick(['rain1', 'rain2', 'rain3']), { now: true }); for (const p of this.crew) this.shout(p, 'GRAB IT ALL!', 'It is falling from the sky'); yield .6;
    for (const [i, [x, z]] of spots.entries()) { const y = this.ground(x, z); this.add('drop', x, z, { s: 1, y: y + 13 + R() * 3, fall: y }); if (i % 6 === 0) au.fx('drop', i % 8); yield .17; }
    const t0 = this.t; yield () => this.got >= this.need || !this.of('drop').length || this.t - t0 > 40; for (const d of this.of('drop')) { this.k.zip(d.x, d.y, d.z, 1); this.gone(d); } this.got = this.need;
  }
  // nothing explodes, for once: walk home, and wave
  *stroll() {
    const { ui, au, g } = this; au.fx('tada'); ui.big('TANK FULL!', '', 2.2, '#8dff7a'); this.cutAt = 0; this.cutaway(TANK, 2.4, 4); yield 1.6; this.back = 1; this.left = 100; au.play('joy'); ui.say(pick(['calm1', 'calm2', 'calm3']), { now: true }); for (const t of this.of('drop')) this.gone(t); for (const c of this.of('sneak')) this.fx('heart', c.x, c.z); for (const p of this.crew) this.shout(p, 'WELL DONE!', 'Walk back to the ship'); ui.big('NO HURRY!', 'Walk back to the ship when you like', 3.4, '#8dff7a');
    yield () => !this.crew.length || this.left <= 0; for (const p of this.crew) { au.fx('warpme'); this.fx('blue', p.pos.x, p.pos.z); p.st.aboard = 1; p.st.hide = true; ui.big(`${p.name} is aboard!`, 'The Commander got impatient', 1.8, p.color); g.refresh(); yield .8; } yield 1; this.finish();
  }
  finish() { const { g } = this; g.save.stow = Math.min(3, this.stow); g.save.stowKind = this.thief; g.awards = this.prizes(); this.st.shake = 0; g.go('takeoff'); }
  // the tank is full and the ground has opinions about that
  *run4it() {
    const { ui, au, st, g } = this; au.fx('tada'); ui.big('TANK FULL!', '', 2.2, '#8dff7a'); this.cutAt = 0; this.cutaway(TANK, 2.2, 6); st.shake = .5; yield 1.3; this.quake = 1; this.left = 42; au.play('quake'); au.fx('thump'); st.hit(1); st.shake = 1; ui.say(this.W.w.say?.full || 'ice_full', { now: true }); for (const t of this.of('drop')) this.gone(t); for (const p of this.crew) this.shout(p, 'RUN!', 'Back to the ship!'); yield 2; ui.big('BACK TO THE SHIP!', 'All of you, or the tank tips over!', 3.4, '#ff8a3d');
    yield () => !this.crew.length || this.left < 13; if (this.crew.length) this.once(this.W.w.say?.miss || 'ice_miss', { now: true }); yield () => !this.crew.length || this.left <= 0;
    // nobody gets left behind: the last geyser is a taxi. But it knocks over the tank
    const spill = this.crew.length > 0;
    for (const p of this.crew) { this.fx('geyser', p.pos.x, p.pos.z); au.fx('geyser'); p.st.aboard = 1; p.st.hide = true; this.shout(p, 'WHOOSH!'); ui.big('WHOOSH!', `${p.name} gets a lift home`, 2, p.color); g.refresh(); yield 1; }
    ui.count(null); if (spill) { yield .5; this.cutAt = 0; this.cutaway(TANK, 4); const T = this.W.tank.position; au.fx('splash'); au.fx('uhoh'); st.hit(.6); for (let i = 0; i < 6; i++) this.fx('splash', T.x + (R() - .5) * 3, T.z + (R() - .5) * 3); ui.big('TOO LATE!', `There goes the ${this.r.name.toLowerCase()}`, 3, '#ff6b5d'); const all = this.got; for (let i = 1; i <= 24; i++) { this.got = Math.round(all * (1 - i / 24)); yield .06; } yield .8; g.save.flop = 1; this.stow = 0; }
    yield 1; this.finish();
  }
  prizes() { const out = {}, left = this.g.on.slice(); for (const [k, name] of [...shuffle([['sq', '🥞 Flattest explorer'], ['fz', '🧊 Best popsicle'], ['gz', '🦘 Highest flyer'], ['ch', '🧭 Skilled explorer'], ['sv', '🦸 Best friend']]), ['pop', '🫧 Bubble boss'], ['n', '🏅 Best collector']]) { const p = left.filter(p => p.st[k]).sort((a, b) => b.st[k] - a.st[k])[0]; if (p) { out[p.slot] = name; left.splice(left.indexOf(p), 1); } } return out; }
  skip() { if (!this.walking) return; if (!this.back && !this.quake && this.got < this.need) { this.toEnd(); return; } if (this.quake || this.back) this.left = Math.min(this.left, 1); }
  // straight to the way home (the Skip button)
  toEnd() { if (this.gather) { this.got = this.need; return; } for (const p of this.crew) p.st.carry = 0; this.holder = this.prize = null; this.box?.remove(); this.list = this.list.filter(t => !['lump', 'pad', 'prize', 'sage'].includes(t.k)); this.got = this.need; this.scripts = []; this.run((this.W.w.end === 'calm' ? this.stroll() : this.run4it())); }
  // where the mission wants each player to go
  goals() { const j = {}; for (const p of this.crew) { const q = this.quest.goal(this, p); if (q) j[p.slot] = q.map(v => typeof v === 'number' ? r2(v) : v); } return j; }
  fill(s) { s.live = s.pts.map(([x, z]) => this.add('drop', x, z, { s: s.big ? 4 : 1, y: this.ground(x, z) })); s.wait = 0; }
  env() { return { g: this.vents.map(v => v.s), m: r2(this.cave.m), k: r2(Math.min(1, this.got / this.need) * (this.gather || this.quake || this.back ? 1 : this.rain ? .55 : .45) + (this.rain && !this.quake && !this.back ? .45 : 0)), ...(this.back ? { b: 1 } : {}), ...(!this.gather && !this.rain && !this.quake && !this.back ? { j: this.goals() } : {}), n: this.quake ? `${Math.max(0, Math.ceil(this.left))}s` : this.back ? 'Home!' : !this.gather && !this.rain ? this.quest.text(this) : `${Math.min(this.got, this.need)} / ${this.need}`, ...(this.holes.length ? { o: this.holes.map(h => [h.i, r2(h.x), r2(h.z), h.k]) } : {}), c: this.crew.filter(p => p.st.crk > .12).map(p => [r2(p.pos.x), r2(p.pos.z), r2(p.st.crk)]), q: this.quake ? 1 : 0, i: this.quake ? '⏱️' : this.back ? '🚀' : this.gather || this.rain ? this.r.icon : this.quest.icon, l: this.tide }; }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.k.things.crew(this.g.look()); }
  input(p, [k, a]) {
    if (k === 'tap' && a === 'boost' && p.st.aboard && (this.quake || this.back)) this.boost(p);
    if (!this.walking) return; if (k === 'boing') this.au.fx('boing2'); if (k === 'crack' && p.st.ice) { p.st.tap = (p.st.tap || 0) + 1; this.au.fx('tick'); this.fx('steam', p.pos.x, p.pos.z); if (p.st.tap >= (this.n > 1 ? 9 : 7)) this.thaw(p, 'Free!'); }
  }
  /* ---- everything that happens ---- */
  tick(dt) {
    super.tick(dt); const { au, ui, st, W, k } = this; if (!this.walking || this.g.scene !== this) return; if (W.idol && !this.said.idol && !this.quake) { const p = this.near(W.idol.x, W.idol.z, 3.4); if (p) { this.said.idol = 1; au.fx('ring', 4); this.fx('spark', W.idol.x, W.idol.z); this.shout(p, 'You found something old!', 'Look up at the horizon'); ui.say('relic_' + W.relic.who); } } k.env = this.env();
    for (const p of this.crew) { const s = p.st, v = hyp(p.pos.x - (s.lx ?? p.pos.x), p.pos.z - (s.lz ?? p.pos.z)) / dt; s.v = damp(s.v || 0, Math.min(12, v), 5, dt); s.lx = p.pos.x; s.lz = p.pos.z; s.fly = Math.max(0, (s.fly || 0) - dt); s.gun = Math.max(0, (s.gun || 0) - dt); }
    this.quest.tick?.(this, dt); this.tickDrops(dt); this.tickLake(dt); this.tickVents(dt); this.tickCave(dt); this.tickShots(dt); this.tickWorld(dt); for (const c of this.list.slice()) if (c.k === 'slider' || c.k === 'nudi') this.tickSlider(c, dt); else if (c.k === 'angel' || c.k === 'shrimp' || c.k === 'lantern' || c.k === 'jelly' || c.k === 'urchin' || c.k === 'crab') this.tickAngel(c, dt); else if (c.k === 'sneak') this.tickSneak(c, dt);
    if (!this.quake && !this.back && (this.nextSneak -= dt) < 0) { this.nextSneak = 34 / (.6 + W.w.mods.sneaks * .4) * (.8 + R() * .4); if (this.of('sneak').length < W.w.mods.sneaks) this.sneakIn(); }
    au.loop('wind', this.quake ? .1 : .05, this.quake ? 1.5 : 1); au.loop('rumble', this.quake ? .4 : 0); const sn = this.of('sneak').filter(c => c.s !== 9).length;
    if (this.quake) { this.left -= dt; ui.count(Math.max(0, Math.ceil(this.left))); if (this.left < 10.05 && Math.ceil(this.left) !== this.tk) { this.tk = Math.ceil(this.left); au.fx('count'); } if (R() < dt * .7) { st.hit(.45); au.fx('thump'); } }
    if (this.back) { this.left -= dt; if (this.crew.length < this.g.on.length) this.left = Math.min(this.left, 45); } if (this.quake || this.back) for (const p of this.crew) if (W.aboard(p.pos.x, p.pos.z)) { p.st.aboard = 1; p.st.hide = true; au.fx('join', p.slot); this.fx('spark', p.pos.x, p.pos.z); ui.big(`${p.name} is aboard!`, '', 1.4, p.color); this.g.sit(q => q.st.aboard); this.g.refresh(); }
    ui.todo(this.quake || this.back ? this.g.on.map(p => [['🔴', '🔵', '🟢', '🟡'][p.slot], this.quake ? 'RUN!' : 'Walk home', !!p.st.aboard]) : [this.gather || this.rain ? [this.r.icon, `${Math.min(this.got, this.need)} / ${this.need}`, this.got >= this.need] : [this.quest.icon, this.quest.text(this), this.got >= this.need], ...(sn ? [[THIEVES[this.thief][0], 'sneaking!', false]] : [])]);
  }
  tickDrops(dt) {
    for (const d of this.of('drop')) if (d.fall !== undefined && d.y > d.fall) { d.y = Math.max(d.fall, d.y - dt * 9); if (d.y === d.fall) this.fx('sip', d.x, d.z, d.y); } if (this.fold > 0) return; const L = this.of('drop'); for (const p of this.crew) { if (!this.able(p)) continue; for (const d of L) if (!d.dead && hyp(d.x - p.pos.x, d.z - p.pos.z) < (d.s > 1 ? 1.5 : 1.2) && Math.abs(d.y - p.pos.y) < 1.7) { const v = d.s > 1 ? 4 : 1; this.g.tally(p, 'haul', v); d.dead = true; this.gone(d); p.st.n = (p.st.n || 0) + v; this.au.fx('drop', p.st.n % 8); this.fx('sip', d.x, d.z, d.y); this.k.zip(d.x, d.y, d.z, v); if (this.gather || this.rain) this.got += v; if (d.s > 1) { const C = this.W.cave, bait = hyp(d.x - C.x, d.z - C.z) < 5; this.shout(p, '+4!', bait ? 'BACK OUT! QUICK!' : 'What a find!'); if (bait && !this.cave.s) this.cave = { s: 1, t: 1.75, m: .02 }; } } }
    if (this.quake || !this.gather) return; const need = this.need - this.got; for (const s of this.sets) { s.live = s.live.filter(d => !d.dead); if (!s.live.length) { s.wait += dt; if (s.wait > (s.big ? 22 : 15) && need > 0 && !this.near(s.pts[0][0], s.pts[0][1], 11)) this.fill(s); } }
  }
  tickLake(dt) {
    const W = this.W; if (!W.lake) return; for (const h of this.holes.slice()) { const p = this.g.crew[h.i]; if (!p?.st.ice) { h.t -= dt; h.k = h.t > 0 ? 1 : 0; if (h.t < -1.5) this.holes.splice(this.holes.indexOf(h), 1); } } for (const p of this.crew) { const s = p.st, on = W.lakeE(p.pos.x, p.pos.z) < .96 * W.flood && !(p.pos.f & 2) && p.pos.y < W.lake.y + .5; if (on && !this.quake) this.once(W.w.say?.lake || 'ice_lake');
      if (s.ice) { s.iceT += dt; const pal = this.crew.find(q => q !== p && !q.st.ice && hyp(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 1.8); if (pal) { this.did(pal, 'sv'); this.thaw(p, 'Free!'); this.shout(pal, 'Friend saved!'); this.fx('heart', p.pos.x, p.pos.z); } else if (s.iceT > 10) this.thaw(p, W.res ? 'Phew!' : 'Brrr!'); continue; }
      s.crk = clamp((s.crk || 0) + (on && s.v < 1.5 && !s.safe ? dt / 2.4 : -dt / 1.1), 0, 1); if (s.crk > .3 && !s.warned) { s.warned = true; this.au.fx('crack'); this.shout(p, 'CRACK!', 'Keep moving!'); } if (s.crk <= 0) s.warned = false; if (s.crk >= 1) { s.crk = 0; this.did(p, 'fz'); s.ice = 1; s.iceT = 0; s.tap = 0; this.holes = this.holes.filter(h => h.i !== p.slot).concat({ i: p.slot, x: p.pos.x, z: p.pos.z, k: 1, t: 3 }); this.tell(p, 'ice', 1); this.cutaway(p.pos, 2.2, 16); this.au.fx('splash'); this.au.fx('freeze'); this.fx('splash', p.pos.x, p.pos.z); this.ui.big({ garden: 'SLURP!', crystal: 'CLINK!', tide: 'BLOOP!', dark: 'GLOOP!' }[W.biome] || 'BRRRR!', this.n > 1 ? `${p.name} fell in! Run over and pull them out!` : 'You fell in! Tap JUMP to climb out', 2.4, '#8fe8ff'); this.g.refresh(); }
    }
  }
  thaw(p, text) { p.st.ice = 0; p.st.safe = 3.5; this.tell(p, 'ice', 0); const L = this.W.lake, dx = p.pos.x - L.x, dz = p.pos.z - L.z, d = hyp(dx, dz) || 1; this.tell(p, 'push', r2(dx / d * 4.6), r2(dz / d * 4.6), 5.4, 0, .8); this.au.fx('crack'); this.au.fx('ok'); this.fx('splash', p.pos.x, p.pos.z); this.shout(p, text); }
  tickVents(dt) {
    for (const v of this.vents) { v.t -= dt * (this.quake ? 1.7 : 1); if (v.t <= 0) { v.s = (v.s + 1) % 3; v.t = v.s === 1 ? 1.35 : v.s === 2 ? 1.5 : 3.2 + R() * 4.5; const near = this.near(v.x, v.z, 17); if (v.s === 1 && near) this.au.fx('bubble'); if (v.s === 2) { this.view().effect('geyser', v.x, v.z, v.y); if (near) this.au.fx('geyser'); } }
      if (v.s === 2) for (const p of this.crew) if (!p.st.fly && !p.st.ice && hyp(p.pos.x - v.x, p.pos.z - v.z) < v.r + .5 && p.pos.y < v.y + 1.6) { p.st.fly = 2.2; this.did(p, 'gz'); let dx = R() - .5, dz = R() - .5, q = 4; if (v.to) { dx = v.to.x - p.pos.x; dz = v.to.z - p.pos.z; q = hyp(dx, dz) / .67; } const d = hyp(dx, dz) || 1; this.tell(p, 'push', r2(dx / d * q), r2(dz / d * q), 13, 0, v.to ? 1.4 : .6); this.shout(p, pick(['WHEEE!', 'UP YOU GO!', 'WHOOOSH!'])); this.au.fx('boing2'); } }
  }
  // the cave waits until somebody takes the bait
  tickCave(dt) {
    const c = this.cave, W = this.W, inside = this.crew.filter(p => W.inCave(p.pos.x, p.pos.z)); if (c.s === 0) { c.wait = inside.length ? (c.wait || 0) + dt : 0; if (c.wait > 2.4) this.cave = { s: 1, t: 1.6, m: .02 }; return; }
    c.t -= dt; if (c.s === 1) { if (!c.said) { c.said = 1; this.au.fx('creak'); this.st.hit(.35); } c.m = clamp(.02 + .42 * (1 - c.t / 1.75), .02, .6); if (c.t <= 0) { c.s = 2; c.t = 2.2; c.m = 1; this.cutaway({ x: W.cave.x + W.cave.fx * 3, z: W.cave.z + W.cave.fz * 3 }, 2.2); this.au.fx('squish'); this.au.fx('thump'); this.st.hit(.6); this.fx('poof', W.cave.x + W.cave.fx * 2.6, W.cave.z + W.cave.fz * 2.6); for (const p of inside) this.squish(p); if (!inside.length) this.ui.big('SNAP!', 'Too slow, cave!', 1.8, '#ffe14a'); } }
    else if (c.s === 2) { if (c.t <= 0) { c.s = 3; c.t = 1.2; } } else { c.m = Math.max(0, c.m - dt); if (c.t <= 0) this.cave = { s: 0, t: 0, m: 0 }; }
  }
  did(p, k) { p.st[k] = (p.st[k] || 0) + 1; }
  squish(p) { this.did(p, 'sq'); p.st.flat = 1.5; p.st.safe = 4; this.tell(p, 'push', 0, 0, 0, 1.5); this.shout(p, 'SQUISH!', 'Back to the ship you go'); this.ui.big('SQUISH!', p.name + ' is now a pancake', 2.2, '#ff9ae0'); this.once(this.W.w.say?.squish || 'ice_squish'); this.run((function* () { yield 1.45; if (!p.on || !this.walking) return; this.au.fx('warpme'); this.fx('blue', p.pos.x, p.pos.z); this.warp(p, this.home(p)); this.fx('blue', p.pos.x, p.pos.z); }).call(this)); }
  // something to look at, on the TV and on every phone, near whoever is out in front
  wonder(id, o) { const { W } = this; if (!o) { const p = this.crew.find(p => p.pos.ok && !p.st.ice) || this.crew[0]; if (!p) return; let b = null, bd = -1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, x = p.pos.x + Math.sin(a) * 9, z = p.pos.z + Math.cos(a) * 9, f = -Math.sin(p.pos.a) * Math.sin(a) - Math.cos(p.pos.a) * Math.cos(a), q = f * 3 - (hyp(x, z) > 38 || hyp(x / 1.35, z) < 13 ? 20 : 0) - (W.lake && W.lakeE(x, z) < 1.25 ? 12 : 0) - W.solid.filter(s => hyp(s.x - x, s.z - z) < s.r + 2).length * 4 - Math.abs(W.hill(x, z) - p.pos.y) * 2; if (q > bd) { bd = q; b = { x, z }; } } o = b; } this.g.fx(id, r2(o.x), r2(o.z)); const w = W.fx(id, o.x, o.z); if (id === 'underice' && w) o = w; this.cutAt = Math.min(this.cutAt || 0, this.t); this.cutaway(o, 3.6, 8); return o; }
  spire() { const p = this.crew[0]; return p && this.W.props.spire.slice().sort((a, b) => hyp(a.x - p.pos.x, a.z - p.pos.z) - hyp(b.x - p.pos.x, b.z - p.pos.z))[0]; }
  // one surprise and one funny beat per world, once each
  tickWorld(dt) {
    const W = this.W, id = W.w.surprise, joke = W.w.joke; this.beatT = (this.beatT || 0) + dt; if (this.back || this.rain) return; if (!this.gather) { if (['fold', 'mirror', 'pot', 'well'].includes(id)) this.surprised = 1; if (['guiltyseal', 'gift', 'sneeze', 'flask', 'puppy', 'hatseed'].includes(joke)) this.joked = 1; } // those are about picking things up
    if (!this.quake && !this.surprised && this.beatT > 28) { this.surprised = 1; this.once(W.w.say?.surprise); this.au.fx('uhoh');
      if (id === 'underice' && W.lake) { this.ui.big('UNDER THE ICE', 'Something long just swam past', 2.6, '#8fe8ff'); this.st.hit(.4); this.wonder('underice', W.lake); }
      if (id === 'megageyser' && W.geysers[0]) { const v = W.geysers[0], q = this.vents[0]; q.s = 2; q.t = 2.6; this.view().effect('geyser', v.x, v.z, v.y); this.au.fx('geyser'); this.cutaway(v, 3); for (const p of this.crew) if (hyp(p.pos.x - v.x, p.pos.z - v.z) < 10) this.tell(p, 'push', 0, 0, 12, 0, 1.2); this.ui.big('HOLD ON!', 'That geyser is a taxi', 2.4, '#ffd23f'); }
      if (id === 'wave') { for (const c of this.of('sneak')) { c.s = 0; c.hold = 3.6; c.wv = 3.4; } this.cutaway(this.of('sneak')[0], 3.2); this.ui.big('THEY WAVED', 'Every bunny froze and waved', 2.4, '#ffffff'); }
      if (id === 'fold') { this.fold = 5; for (const d of this.of('drop')) d.v = 1; this.ui.big('THE FERNS SHUT', 'Wait. The seeds are hiding', 2.4, '#8dff7a'); }
      if (id === 'mirror') this.ui.big('TWO CREWS', 'The glass is lying. Follow the real glow', 2.6, '#ff9ae8'), this.wonder('mirror');
      if (id === 'tide' && W.lake) { this.tide = 1.22; this.ui.big('TIDE IN!', 'The shore just moved', 2.4, '#ffb060'); }
      if (id === 'blink') { this.ui.big('THE BEACH BLINKED', 'Was that an eyelid?', 2.6, '#c0b0ff'); this.st.hit(.5); this.wonder('blink'); }
      if (id === 'chime') this.ui.big('THE LAKE RANG', 'Like a very large bell', 2.4, '#ffd0f0'), this.au.fx('ring', 2), this.wonder('chime', W.lake);
      if (id === 'pot') { const m = this.W.mesas[0]; if (m) { this.add('drop', m.x, m.z, { s: 4, y: m.y }); this.fx('poof', m.x, m.z, m.y); this.cutaway(m, 2.6); } this.ui.big('POP!', 'A flask landed on the high rock', 2.4, '#ffb060'); }
      if (id === 'well') { const L = this.W.lake; if (L) for (let i = 0; i < 4; i++) this.add('drop', L.x + (i - 1.5) * 1.4, L.z, { s: 1, y: L.y + 1 }); if (L) { this.view().effect('geyser', L.x, L.z, L.y); this.g.fx('geyser', r2(L.x), r2(L.z), L.y); this.cutaway(L, 2.8); } this.ui.big('THE WELL EXHALED', 'Catch the beads', 2.4, '#c0b0ff'); }
    }
    if (this.fold > 0 && (this.fold -= dt) <= 0) for (const d of this.of('drop')) d.v = 0; if (this.quake) return;
    if (!this.joked && this.beatT > 48) { this.joked = 1; this.once(W.w.say?.joke); this.au.fx('arf');
      if (joke === 'guiltyseal') { const s = this.of('slider')[0], d = this.of('drop')[0]; if (s && d) { s.x = d.x; s.z = d.z; this.gone(d); if (this.crew[0]) this.shout(this.crew[0], 'Guilty!', 'Bubble the seal'); } this.ui.big('A SEAL TOOK IT', 'It is sitting on the drop', 2.4, '#dff1ff'); }
      if (joke === 'hat') { W.fx('hat'); this.g.fx('hat', 0, 0); this.fx('poof', W.tank.position.x, W.tank.position.z, 4); } if (joke === 'hat') this.ui.big('NICE HAT', 'The tank is dressed for a party', 2.4, '#ffe14a');
      if (joke === 'gift') { const c = this.of('sneak')[0]; if (c) this.add('drop', c.x, c.z, { s: 1, y: this.ground(c.x, c.z) }); this.ui.big('A GIFT?', 'The bunny brought a drop. Then hopped off', 2.4, '#ffffff'); }
      if (joke === 'sneeze') { const p = this.crew[0]; if (p) { this.add('drop', p.pos.x + 1, p.pos.z, { s: 1, y: p.pos.y }); this.shout(p, 'ACHOO!', 'A seed pod sneezed'); } }
      if (joke === 'echo') this.ui.big('THAT WAS NOT ME', 'The crystals sang Robin back, badly', 2.6, '#ff9ae8'), this.au.fx('ring', 5), this.wonder('echo', this.spire());
      if (joke === 'flask') { const u = this.of('urchin')[0]; if (u) this.add('drop', u.x + 1, u.z, { s: 1, y: this.ground(u.x, u.z) }); this.ui.big('OFFENDED', 'The urchin dropped the flask', 2.4, '#ff8a3a'); }
      if (joke === 'puppy') { const p = this.crew[0]; if (p) this.add('drop', p.pos.x, p.pos.z + 1, { s: 1, y: p.pos.y }); this.ui.big('IT FOLLOWED YOU', 'A dark bead hid in the tank', 2.4, '#c0b0ff'); }
      if (joke === 'hatseed') { const n = this.of('nudi')[0]; if (n) this.add('drop', n.x, n.z, { s: 1, y: this.ground(n.x, n.z) }); this.ui.big('NICE HAT', 'The seed fell off the newt', 2.2, '#ffe14a'); }
      if (joke === 'punch') this.ui.big('BONK', 'The crystal sang back', 2.2, '#ffd0f0'), this.au.fx('ring', 1), this.wonder('bonk', this.spire());
      if (joke === 'balloon') { const p = this.crew[0], u = this.near && p && (this.of('crab').sort((a, b) => hyp(a.x - p.pos.x, a.z - p.pos.z) - hyp(b.x - p.pos.x, b.z - p.pos.z))[0] || this.add('crab', p.pos.x + 3, p.pos.z, { hx: p.pos.x + 3, hz: p.pos.z, near: 0, cool: 0, mad: 0, p: 0, a: 0, y: this.ground(p.pos.x + 3, p.pos.z) })); if (u) { u.s = 9; u.held = 6; u.mad = 0; this.cutaway(u, 3.4); } this.ui.big('UP IT GOES', 'The crab became a balloon', 2.2, '#ff8a3a'); }
      if (joke === 'bump') { const u = this.of('angel').find(c => c.s !== 9); if (u) { this.fx('spark', u.x, u.z); u.cool = 9; this.cutaway(u, 2.6); } } if (joke === 'bump') this.ui.big('OOPS', 'The angel bumped a coral', 2.2, '#c0b0ff'); }
    }
  /* ---- critters ---- */
  move(c, dx, dz, v, dt, r = .5) { const d = hyp(dx, dz) || 1; c.x += dx / d * v * dt; c.z += dz / d * v * dt; this.W.solve(c, r); c.a += turn(c.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 7); }
  bob(c, dt) { if (c.s !== 9) return false; c.held -= dt; c.y += dt * (c.held > 1 ? .5 : 1.6); if (c.held <= 0) { this.fx('poof', c.x, c.z, c.y); this.au.fx('pop'); c.s = 0; return 'done'; } return true; }
  tickSlider(c, dt) {
    if (c.hi > 0 && c.s !== 9) { // the welcoming party: slide in, line up, clap and hop
      c.hi -= dt; const x = c.hx - c.x, z = c.hz - c.z, d = hyp(x, z), g = this.W.hill(c.x, c.z); if (d > .5 && !c.here) { this.move(c, x, z, Math.min(9, 2.5 + d * 1.4), dt, .4); this.dry(c); c.y = this.W.hill(c.x, c.z); } else { if (!c.here) { c.here = 1; this.au.fx('arf'); this.fx('heart', c.x, c.z); } c.p += dt; c.a += turn(c.a, 0) * Math.min(1, dt * 8); c.y = g + Math.abs(Math.sin(c.p * 6)) * .45; } if (c.hi <= 0) c.cool = 3; return;
    }
    const L = this.W.lake || { x: c.hx || c.x, z: c.hz || c.z, y: this.W.hill(c.x, c.z) }, b = this.bob(c, dt); if (b === 'done') { c.y = L.y; c.cool = 1; } if (b) return; c.cool = Math.max(0, c.cool - dt); c.gift = Math.max(0, (c.gift || 0) - dt); const p = this.near(c.x, c.z, 13, p => !this.W.lake || this.W.lakeE(p.pos.x, p.pos.z) < 1), e = this.W.lake ? this.W.lakeE(c.x, c.z) : 0; c.w = (c.w || 0) + (R() - .5) * dt * 6; c.w *= 1 - dt; let dx = -Math.sin(c.a + c.w), dz = -Math.cos(c.a + c.w); if (this.W.lake && e > .74) { dx = L.x - c.x; dz = L.z - c.z; } else if (p && !c.cool) { dx = p.pos.x - c.x; dz = p.pos.z - c.z; } this.move(c, dx, dz, p && !c.cool ? 5.2 : 2.6, dt, .4); this.dry(c); c.y = this.W.lake ? L.y : this.W.hill(c.x, c.z);
    if (p && !c.cool && hyp(p.pos.x - c.x, p.pos.z - c.z) < 1.2 && !p.st.ice) { c.cool = 5; this.tell(p, 'push', r2(-Math.sin(c.a) * 7), r2(-Math.cos(c.a) * 7), 2.4, 0, .7); this.fx('heart', c.x, c.z); this.au.fx('arf'); this.shout(p, 'Boop!'); }
  }
  tickAngel(c, dt) {
    const b = this.bob(c, dt); c.p += dt; const g = this.W.ground(c.x, c.z); if (b === 'done') { c.cool = 9; c.mad = 0; } if (b) return; c.y = damp(c.y, Math.min(g, this.W.hill(c.x, c.z) + 1), 4, dt); c.cool = Math.max(0, c.cool - dt); const p = this.near(c.x, c.z, c.mad ? 40 : 6, p => !p.st.safe && !p.st.ice && p.pos.y < c.y + 2);
    if (!c.mad) { c.s = 0; c.near = p && !c.cool ? c.near + dt : 0; if (p) this.once(this.W.w.say?.angel || 'ice_angel'); if (c.near > 1.1) { c.mad = 6; this.au.fx('screech'); this.shout(p, 'Uh oh...', 'It is not friendly. BUBBLE it!'); return; } this.move(c, c.hx + Math.sin(c.p * .4) * 4 - c.x, c.hz + Math.cos(c.p * .33) * 4 - c.z, 1.3, dt); return; }
    c.s = 1; c.mad = Math.max(0, c.mad - dt); if (!p || !c.mad) { c.mad = 0; c.cool = 7; return; } this.move(c, p.pos.x - c.x, p.pos.z - c.z, 4.5, dt); if (hyp(p.pos.x - c.x, p.pos.z - c.z) < 1.25) { c.mad = 0; c.cool = 9; p.st.safe = 5; this.did(p, 'ch'); p.st.hurt = .9; this.bump(p, c.x, c.z, 9, 5.5, 1); this.au.fx('ow'); this.au.fx('boing2'); this.fx('spark', p.pos.x, p.pos.z); this.shout(p, 'CHOMP!', 'That one bites'); }
  }
  sneakIn() { const a = (R() - .5) * 3.4, x = Math.sin(a) * 40, z = Math.cos(a) * 40; this.add('sneak', x, z, { look: this.thief, s: 1, wait: 2, y: this.W.hill(x, z), stuck: 0 }); }
  tickSneak(c, dt) {
    if (this.back) { c.s = 0; return; } // it waves goodbye
    const b = this.bob(c, dt); if (b === 'done') { this.gone(c); for (const s of [-1, 1]) this.add('drop', c.x + s * .8, c.z, { s: 1, y: this.ground(c.x + s * .8, c.z) }); return; } if (b) return; c.wait = Math.max(0, c.wait - dt); const p = this.near(c.x, c.z, 5.2), W = this.W; if (p) this.once(W.w.say?.sneak || 'ice_sneak');
    if (c.s === 1 && p && !c.wait) { c.s = 0; c.hold = 2.6; this.au.fx('sneak'); } if (c.wv > 0) { c.wv -= dt; c.y = this.ground(c.x, c.z) + Math.abs(Math.sin(c.wv * 7)) * .4; if (R() < dt * 1.5) this.fx('heart', c.x, c.z); } if (c.s === 0) { c.hold -= dt; if (c.hold <= 0) { c.s = 1; c.wait = 2.2; } return; }
    const side = c.x < 0 ? -1 : 1, front = c.z > RAMP.z1 + .5, tx = Math.abs(c.x) < 1.2 && c.z > 5 ? 0 : front ? 0 : side * 12, tz = Math.abs(c.x) < 1.2 && c.z > 5 ? RAMP.z0 : front ? RAMP.z1 + 1 : 14, ox = c.x, oz = c.z; this.move(c, tx - c.x + Math.sin(c.stuck) * 9 * (c.stuck > 1 ? 1 : 0), tz - c.z, this.quake ? 3.4 : 1.75, dt, .45); c.y = this.ground(c.x, c.z); c.stuck = hyp(c.x - ox, c.z - oz) < .5 * dt ? c.stuck + dt : Math.max(0, c.stuck - dt * .5);
    if (!c.shown && hyp(c.x, c.z) < 27) { c.shown = 1; this.cutaway(c, 2.4, 14); this.once(W.w.say?.sneak || 'ice_sneak'); } if (W.aboard(c.x, c.z)) { this.gone(c); this.stow++; this.cutaway({ x: 0, z: RAMP.z1 }, 2.2, 5); this.au.fx('uhoh'); this.once(W.w.say?.aboard || 'ice_aboard'); }
  }
  /* ---- the bubble blaster ---- */
  tickShots(dt) {
    for (const p of this.crew) if (this.using(p) && this.able(p) && !p.st.gun) { p.st.gun = .36; const T = this.list.filter(t => ['angel', 'sneak', 'slider', 'jelly', 'nudi', 'shrimp', 'urchin', 'lantern', 'crab'].includes(t.k) && t.s !== 9).concat(this.crew.filter(q => q !== p && q.st.ice).map(q => ({ x: q.pos.x, z: q.pos.z }))); let a = p.pos.a, bd = 13; for (const t of T) if (this.front(p, t.x, t.z, 13, .5)) { const d = hyp(t.x - p.pos.x, t.z - p.pos.z); if (d < bd) { bd = d; a = Math.atan2(-(t.x - p.pos.x), -(t.z - p.pos.z)); } } this.add('shot', p.pos.x - Math.sin(a) * .8, p.pos.z - Math.cos(a) * .8, { vx: -Math.sin(a) * 15, vz: -Math.cos(a) * 15, y: p.pos.y + .95, life: .95, by: p }); this.au.fx('bubble'); }
    for (const s of this.of('shot')) { s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt; const g = this.W.hill(s.x, s.z); s.y = Math.max(s.y - dt * .4, g + .7); let hit = null; for (const t of this.list) if (['angel', 'sneak', 'slider', 'jelly', 'nudi', 'shrimp', 'urchin', 'lantern', 'crab'].includes(t.k) && t.s !== 9 && hyp(t.x - s.x, t.z - s.z) < 1.25) { hit = t; break; }
      if (hit) { this.gone(s); this.did(s.by, 'pop'); this.au.fx('pop'); hit.held = hit.k === 'slider' || hit.k === 'nudi' ? 3 : hit.k === 'sneak' || hit.k === 'urchin' ? 1.3 : 6; hit.s = 9; hit.mad = 0; if (hit.k === 'slider' || hit.k === 'nudi') { this.fx('heart', hit.x, hit.z); this.au.fx('arf'); if (!hit.gift) { hit.gift = 25; this.shout(s.by, 'It loves bubbles!', 'A present!'); this.add('drop', hit.x + 1, hit.z, { s: 1, y: this.ground(hit.x + 1, hit.z) }); } } else { this.fx('spark', hit.x, hit.z); this.shout(s.by, 'GOTCHA!'); } continue; }
      const f = this.crew.find(q => q.st.ice && q !== s.by && hyp(q.pos.x - s.x, q.pos.z - s.z) < 1.2); if (f) { this.gone(s); this.thaw(f, 'Free!'); continue; } if (s.life <= 0) this.gone(s); }
  }
}
void TAU;
