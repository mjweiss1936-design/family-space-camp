// Trouble on board, only when something came up the ramp with you. The first time, one thing leads to the next: it looks for warmth,
// chews a cable (fire), hugs the core (lights out), and then you catch it. After that it only wants to play: just catch it.
import { Walkabout } from './walkabout.js';
import { RACKS, rackAt, busy, CORE, PEN, field, downhill, collide, spot, roomAt, isFree } from '../ship.js';
import { TOOLS } from '../people.js';
import { ShipPlan } from './bigmap.js';
import { THIEVES } from '../critters.js';
import { clamp, damp, hyp, pick, shuffle, turn, r2 } from '../util.js';

const T = Object.fromEntries(TOOLS.map((t, i) => [t, i])), ROOMY = ['galley', 'bunks', 'gym', 'garden', 'engine', 'cargo'];
// a guest's state s: 8 busy with its own plan (can't be caught yet), 1 running around, 9 in the net, 7 tame
export class Emergency extends Walkabout {
  enter() {
    const { st, g } = this; this.n = Math.max(1, g.on.length); this.squirt = .7; this.spread = 0; this.shards = 0; this.placed = 0; this.broken = false; this.hot = 0; g.sit(); st.setSky('drift'); st.things.crew(g.look()); g.save.hull = Math.max(g.save.hull, 45); this.ui.hull(g.save.hull); this.run(this.story());
  }
  home(p) { return { x: (p.slot - 1.5) * 1.7, z: -28, a: Math.PI }; }
  waiting() { return { title: 'Shh...', text: 'Look at the TV!' }; }
  *story() {
    const { st, ui, au, g, n } = this, look = THIEVES[g.save.stowKind] ? g.save.stowKind : 'sneak', first = !g.save.burned, rooms = shuffle(['galley', 'bunks', 'gym', 'garden']); ui.fade(true, 0); this.start(); for (const p of this.crew) this.shout(p, 'Follow it!', 'Watch where it goes'); st.seat([null, null, null, null]); st.map.show(new ShipPlan(this, 'Follow it!'), true); yield .2;
    this.guests = Array.from({ length: clamp((g.save.stow || 1) + (first ? 0 : 1), 1, 3) }, (_, i) => this.add('sneak', -15.7, -21 + i * 1.6, { look, s: 8, mood: 'warm', to: { x: -3.6 + i * 1.2, z: -6.6 } })); g.save.stow = 0; g.save.burned = 1; this.icon = THIEVES[look][0]; g.store();
    ui.fade(false, .6); au.play('dark'); au.fx('sneak'); ui.big('SOMETHING IS ON BOARD', `${THIEVES[look][0]} It is a ${THIEVES[look][1]}!`, 3, '#c9ff4a'); this.cutaway(this.guests[0], 4.6, 5); if (!first) { yield* this.romp(); return; } ui.say('guest1'); yield 5; ui.say('guest2'); const t0 = this.t; yield () => this.guests.every(c => c.mood === 'cozy') || this.t - t0 > 16; yield () => !ui.talking;
    // it chews through a cable
    au.play('alarm'); au.fx('klaxon'); st.alert = 1; st.hit(.8); au.fx('boom', 1); for (const c of this.guests) { this.fx('spark', c.x, c.z); } for (let i = 0; i < Math.min(3, n + (n > 1 ? 0 : 1)); i++) this.burn('core'); this.mission = 'Put out the fire!'; this.cutAt = 0; this.cutaway(this.of('fire')[0], 2.8); ui.big('FIRE!', 'In the core hall', 3, '#ff6b5d'); for (const p of this.crew) this.shout(p, 'FIRE!', 'Get a red extinguisher'); ui.say('fire1');
    yield () => !this.of('fire').length; ui.big('FIRE’S OUT!', '', 2, '#8dff7a'); au.fx('tada'); st.alert = .4; yield 2.4; yield () => !ui.talking;
    // and hugs the core
    for (const c of this.guests) this.gone(c); this.smash(rooms); for (const p of this.crew) this.shout(p, 'LIGHTS OUT!', 'Bring blue pieces to the core'); yield 1.6; this.mission = 'Fix the core!'; ui.big('LIGHTS OUT', 'Find the blue pieces', 3.2, '#58d6ff'); ui.say('core1'); yield () => this.placed >= this.shards; au.play('alarm'); ui.big('LIGHTS ON!', '', 2, '#8dff7a'); ui.say('core2'); yield 3;
    this.loose(); yield () => this.guests.every(c => c.mood === 'pet'); yield* this.clear();
  }
  // it has done nothing wrong at all. It just will not sit still
  *romp() {
    const { ui, au } = this, k = pick([1, 2, 3, 4, 5].filter(k => k !== this.g.save.romp)); this.g.save.romp = k; ui.say('romp' + k); yield 3.4; this.loose(true); yield () => this.guests.every(c => c.mood === 'pet'); yield* this.clear();
  }
  // now catch it
  loose(stay) {
    const { ui, au } = this; for (const c of this.guests) { const q = stay ? c : spot('core'); this.gone(c); Object.assign(c, { x: q.x, z: q.z, s: 1, mood: 'run', rest: 1.2, to: null, age: 0 }); this.list.push(c); } this.mission = 'Catch it!'; this.cutAt = 0; this.cutaway(this.guests[0], 3); au.fx('chitter'); ui.big('CATCH IT!', 'Gently, with the net', 3.4, '#ffd23f'); for (const p of this.crew) this.shout(p, 'CATCH IT!', 'Get a net'); ui.say(stay ? 'guest5' : 'guest3');
  }
  *clear() {
    const { st, ui, au, g } = this; ui.say('guest4'); yield 1.5;
    st.alert = 0; this.mission = 'All clear!'; this.safe = true; ui.big('ALL CLEAR!', '', 2.8, '#8dff7a'); au.play(''); au.fx('tada'); ui.say('clear1'); yield 3; yield () => !ui.talking; ui.fade(true, .6); yield .7; this.walking = false; this.list = []; g.refresh(); g.go('tube');
  }
  skip() { if (this.walking) this.g.go('tube'); }
  burn(id, near) { let s = null; for (let i = 0; i < 30 && !s; i++) { const q = near ? { x: near.x + (Math.random() - .5) * 5, z: near.z + (Math.random() - .5) * 5 } : spot(id, Math.random, 1.6); if (!isFree(q.x, q.z) || roomAt(q.x, q.z) !== (near ? roomAt(near.x, near.z) : roomAt(q.x, q.z))) continue; if (this.of('fire').some(f => hyp(f.x - q.x, f.z - q.z) < 1.5) || RACKS.some(r => hyp(r.x - q.x, r.z - q.z) < 4)) continue; s = q; } if (!s) return; const f = this.add('fire', s.x, s.z, { v: near ? 25 : 70 }); if (this.walking) this.au.fx('whoosh'); return f; }
  // the core comes apart: lights out, blue pieces everywhere, and something else is loose
  smash(near) {
    const { st, au, ui } = this, n = this.n, total = this.shards = [3, 4, 6, 8][n - 1], rooms = near.concat(n > 1 ? ['foyer', 'aft'] : [], n > 2 ? ['engine', 'cargo'] : []); au.play('dark'); au.fx('down'); au.fx('boom', 2); st.hit(1); ui.flash('#bfe6ff', .7); this.broken = true; this.cutAt = 0; this.cutaway({ x: CORE.x, z: CORE.z + 2 }, 2.6); this.fx('blue', CORE.x, CORE.z, 1); this.hop(4.5);
    for (let i = 0; i < total; i++) { const s = spot(rooms[i % rooms.length]); this.add('shard', s.x, s.z, { a: Math.random() * 6 }); }
  }
  // for the big map: where each player goes next. The phones find their own way in the same order
  next(p) {
    const { x, z } = p.pos, tool = TOOLS[p.tool], best = L => L.reduce((a, b) => !a || hyp(b.x - x, b.z - z) < hyp(a.x - x, a.z - z) ? b : a, null), rack = (t, i) => { const r = best(RACKS.filter(r => r.tool === t)); return [r.x, r.z, i, '', p.color]; }, fire = best(this.of('fire')), run = best(this.of('sneak').filter(c => c.mood === 'run' && c.s !== 9));
    if (p.st.carry) return [CORE.x, CORE.z, '💎', '', p.color]; if (fire) return tool === 'ext' ? [fire.x, fire.z, '🔥', '', p.color] : rack('ext', '🧯'); const s = this.broken && best(this.of('shard')); if (s) return [s.x, s.z, '🔷', '', p.color]; if (run) return tool === 'net' ? [run.x, run.z, this.icon, '', p.color] : rack('net', '🥅'); return null;
  }
  env() { const e = { a: this.st.alert }; if (this.broken && this.placed < this.shards) { e.i = '🔷'; e.n = `${this.placed} / ${this.shards}`; } else if (this.broken) e.n = ''; if (this.broken) { e.p = r2(this.st.power); e.c = r2(this.placed / this.shards); } e.f = this.g.save.tubes.map(r2); return e; }
  hop(v) { for (const p of this.crew) if (!(p.pos.f & 2)) this.tell(p, 'push', 0, 0, v, 0); }
  input(p, [k, a]) {
    if (k === 'boing') this.au.fx('boing2'); if (k === 'wiped') p.st.ink = 0; if (k !== 'u' || !a || !this.able(p) || !this.walking) return;
    if (p.st.carry) return; const r = rackAt(p.pos.x, p.pos.z, p.pos.a); if (r && T[r.tool] !== p.tool && !busy(TOOLS[p.tool], this.list, p.pos.x, p.pos.z, p.pos.a)) { p.tool = T[r.tool]; p.st.tapped = 0; this.au.fx('grab'); this.shout(p, ...{ ext: ['Fire extinguisher!', 'Face the fire and SPRAY'], net: ['Critter net!', 'Get close and SWING'], zap: ['Zapper!', 'Face the octopus and ZAP'] }[r.tool]); return; }
    if (TOOLS[p.tool] === 'net') { this.au.fx('net'); for (const c of this.of('sneak')) if (c.mood === 'run' && c.s !== 9 && c.s !== 7 && this.front(p, c.x, c.z, 3.2, 1)) { this.catch(c, p); break; } } if (!p.tool) this.shout(p, 'Empty hands!', 'Follow the arrow to the tools');
  }
  catch(c, p) { c.s = 9; c.v = 0; c.y = .2; c.held = 1.5; this.cutaway(c, 2.4, 6); this.au.fx('gotcha'); this.fx('spark', c.x, c.z); this.fx('heart', c.x, c.z); this.ui.big('Gotcha!', `${p.name} caught it`, 1.8, '#ffd23f'); }
  /* ---- everything that moves by itself ---- */
  walkTo(c, x, z, v, dt, r = .34) { const k = Math.round(x) + ',' + Math.round(z); if (c.fk !== k) { c.fk = k; c.f = field(x, z); } let [dx, dz] = downhill(c.f, c.x, c.z); if (!dx && !dz) { dx = x - c.x; dz = z - c.z; const n = hyp(dx, dz) || 1; dx /= n; dz /= n; } const d = hyp(x - c.x, z - c.z); if (d < .3) return true; c.x += dx * v * dt; c.z += dz * v * dt; collide(c, r); c.a += turn(c.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 9); return d < .8; }
  tickFire(dt) {
    const fires = this.of('fire'); for (const f of fires) {
      let wet = 0; for (const p of this.crew) if (this.using(p) && TOOLS[p.tool] === 'ext' && this.able(p) && !p.st.carry && this.front(p, f.x, f.z, 6, .6)) wet += 1; f.v = wet ? f.v - wet * 62 * dt : Math.min(85, f.v + (f.wet > 0 ? 0 : dt * 2.5)); f.wet = wet ? 1 : Math.max(0, (f.wet || 0) - dt * .25); if (f.v <= 6) { this.gone(f); this.fx('steam', f.x, f.z); this.au.fx('steam'); this.g.mend(.8); this.hot = 0; continue; }
      if (f.v > 30) { const p = this.near(f.x, f.z, .95, p => p.pos.y < .75 && !p.st.safe && this.able(p)); if (p) { p.st.hurt = 1.5; p.st.safe = 2.2; this.bump(p, f.x, f.z); this.au.fx('ow'); this.shout(p, 'OW! Hot hot hot!'); } }
    }
    if (fires.length) { this.hot += dt; if (this.hot > 26 && this.spread < this.n && fires.length < 2 + this.n) { this.hot = 0; this.spread++; const f = pick(fires.filter(f => !f.wet).concat(fires.slice(0, 1))); this.burn(null, f); } }
  }
  tickGuest(c, dt) {
    if (c.s === 9) { c.held -= dt; c.y = .2 + (1.5 - c.held) * .5; if (c.held <= 0) { this.fx('poof', c.x, c.z); c.x = PEN.x; c.z = PEN.z; c.y = 0; c.s = 7; c.mood = 'pet'; this.au.fx('warpme'); } return; }
    if (c.mood === 'pet') { c.t += dt; c.a += dt * .8; c.x = PEN.x + Math.sin(c.t * .7 + c.id) * 1.5; c.z = PEN.z + Math.cos(c.t * .5 + c.id) * 1.6; return; }
    if (c.mood === 'warm') { if (this.walkTo(c, c.to.x, c.to.z, 3.4, dt)) c.mood = 'cozy'; return; } if (c.mood !== 'run') return;
    c.age += dt; const puff = clamp((c.age - 10) / 25, 0, 1); /* it gets tired, so everybody catches it in the end */ c.rest -= dt; const net = this.near(c.x, c.z, 6, p => TOOLS[p.tool] === 'net');
    if (net && c.rest <= 0 && !c.run) { c.run = 2.6 - 1.7 * puff; c.to = null; this.au.fx('chitter'); } if (c.run) { c.run = Math.max(0, c.run - dt); if (!c.run) c.rest = 1.8 + 2.6 * puff; } if (c.rest > 0) return;
    if (!c.to || c.near) { c.near = false; if (c.run) { let b = null, bd = -99; for (const id of ROOMY) { const s = spot(id), d = Math.min(...this.crew.map(p => hyp(p.pos.x - s.x, p.pos.z - s.z)), 99) - hyp(s.x - c.x, s.z - c.z) * .5; if (d > bd) { bd = d; b = s; } } c.to = b; } else c.to = spot(pick(ROOMY)); }
    c.near = this.walkTo(c, c.to.x, c.to.z, (c.run ? 4.4 : 2.2) * (1 - .55 * puff), dt);
  }
  tickShards() {
    for (const p of this.crew) { if (!this.able(p)) continue; const { x, z } = p.pos;
      if (p.st.carry) { if (hyp(x - CORE.x, z - CORE.z) < CORE.r + 1.5) { p.st.carry = 0; this.placed++; this.au.fx('shard', this.placed); this.fx('blue', CORE.x, CORE.z, 1); this.st.fit.coreWant = this.placed / this.shards; this.g.mend(2); this.shout(p, this.placed >= this.shards ? 'Lights on!' : 'Click!', this.placed < this.shards ? `${this.shards - this.placed} to go` : ''); } }
      else { const s = this.of('shard').find(s => hyp(s.x - x, s.z - z) < 1.15); if (s) { this.gone(s); p.st.carry = 1; p.use = false; this.au.fx('grab'); this.shout(p, 'Got a piece!', 'Take it to the core'); } } }
  }
  dropped(p) { if (this.walking && p.st.carry) this.add('shard', p.pos.x, p.pos.z); }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.st.things.crew(this.g.look()); if (!this.walking) this.g.sit(); }
  tick(dt) {
    super.tick(dt); const { st, au, g, ui } = this; if (!this.walking) return; const want = this.broken ? .08 + .92 * this.placed / this.shards : 1; st.power = damp(st.power, want, 2, dt); if (this.broken) st.fit.coreWant = this.placed / this.shards;
    this.tickFire(dt); for (const c of this.of('sneak')) this.tickGuest(c, dt); this.tickShards();
    const fires = this.of('fire').length, low = g.save.hull < 30 ? .5 : 1; if (!this.safe) { const loss = (fires * .3 + (this.broken && this.placed < this.shards ? .26 : 0)) * low * dt; if (loss) { g.save.hull = clamp(g.save.hull - loss, 0, 100); ui.hull(g.save.hull); if (g.save.hull <= 0) { g.go('boom'); return; } } }
    const use = t => this.crew.some(p => this.using(p) && TOOLS[p.tool] === t && this.able(p) && !p.st.carry); au.loop('spray', use('ext') ? .16 : 0); au.loop('zap', use('zap') ? .1 : 0); au.loop('fire', Math.min(.3, fires * .07)); au.level(fires > 2 ? 2 : 1);
    const run = this.of('sneak').filter(c => c.mood === 'run' && c.s !== 9).length; ui.todo(this.safe ? null : fires ? [['🔥', fires + '', false]] : this.broken && this.placed < this.shards ? [['💎', `${this.placed} / ${this.shards}`, false]] : run ? [[this.icon || '⛄', run + '', false]] : null);
  }
  leave() { this.walking = false; this.st.things.clear(); this.au.quiet(); }
}
