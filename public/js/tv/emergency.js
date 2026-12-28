// Trouble on board, only when something came up the ramp with you. It looks for a nice spot, makes its own kind of mess (trouble.js: a different one for
// every world), you put it right, and then you catch it, or it catches you.
import { Walkabout } from './walkabout.js';
import { RACKS, rackAt, busy, CORE, PEN, field, downhill, collide, spot, roomAt, isFree } from '../ship.js';
import { TOOLS, TOOL_COLORS } from '../people.js';
import { ShipPlan } from './bigmap.js';
import { THIEVES } from '../critters.js';
import { troubleOf } from './trouble.js';
import { clamp, damp, hyp, pick, shuffle, turn, r2 } from '../util.js';

const GEAR = new Set(['valve', 'kid', 'vine', 'spore', 'sox', 'copy']);
const T = Object.fromEntries(TOOLS.map((t, i) => [t, i])), ROOMY = ['galley', 'bunks', 'gym', 'garden', 'engine', 'cargo'];
// a guest's state s: 8 busy with its own plan (can't be caught yet), 1 running around, 9 in the net, 7 tame
export class Emergency extends Walkabout {
  enter() {
    const { st, g } = this; this.n = Math.max(1, g.on.length); this.squirt = .7; this.spread = 0; this.total = 0; this.fixed = 0; this.broken = false; this.mess = false; this.done = {}; this.hot = 0; g.sit(); st.setSky('drift'); st.things.crew(g.look()); g.save.hull = Math.max(g.save.hull, 45); this.ui.hull(g.save.hull); this.run(this.story());
  }
  home(p) { return { x: (p.slot - 1.5) * 1.7, z: -28, a: Math.PI }; }
  waiting() { return { title: 'Shh...', text: 'Look at the TV!' }; }
  *story() {
    const { st, ui, au, g } = this, look = this.look = THIEVES[g.save.stowKind] ? g.save.stowKind : 'sneak', T = this.T = troubleOf(look); ui.fade(true, 0); this.start(); for (const p of this.crew) this.shout(p, 'Follow it!', 'Watch where it goes'); st.seat([null, null, null, null]); st.map.show(new ShipPlan(this, 'Follow it!'), true); yield .2;
    this.guests = Array.from({ length: clamp(T.end === 'net' ? g.save.stow || 1 : 1, 1, 3) }, (_, i) => { const q = T.at === 'core' ? { x: -3.6 + i * 1.2, z: -6.6 } : spot(T.at); return this.add('sneak', -15.7, -21 + i * 1.6, { look, s: 8, mood: 'warm', to: q }); }); g.save.stow = 0; this.icon = THIEVES[look][0]; g.store();
    ui.fade(false, .6); au.play('dark'); au.fx('sneak'); ui.big('SOMETHING IS ON BOARD', `${THIEVES[look][0]} It is a ${THIEVES[look][1]}!`, 3, '#c9ff4a'); this.cutaway(this.guests[0], 4.6, 3); ui.say('in_' + look); yield 3.4; const t0 = this.t; yield () => this.guests.every(c => c.mood === 'cozy') || this.t - t0 > 14; yield () => !ui.talking;
    // the mess
    au.play('alarm'); au.fx(T.alarm ? 'klaxon' : 'uhoh'); st.alert = T.alarm ? 1 : .35; this.fixed = 0; T.start(this); this.mess = true; this.began = this.t; this.mission = T.mission; this.cutAt = 0; this.cutaway(this.list.find(t => t.k !== 'sneak' && t.k !== 'shard') || { x: CORE.x, z: CORE.z + 2 }, 3); ui.big(...T.big, 4, '#ffb060'); ui.say('mess_' + look); for (const p of this.crew) this.shout(p, ...T.short);
    yield () => this.fixed >= this.total; this.mess = false; st.alert = 0; for (const t of this.list.slice()) if (t.k === 'knob') this.gone(t); au.play('alarm'); au.fx('tada'); ui.big(...T.done, 2.6, '#8dff7a'); yield 2.4; yield () => !ui.talking;
    if (T.end === 'net') { this.loose(); const t1 = this.t; yield () => this.guests.every(c => c.mood === 'pet') || this.t - t1 > 100; for (const c of this.guests) if (c.mood !== 'pet' && c.s !== 9) { c.s = 9; c.held = 1.5; } yield () => this.guests.every(c => c.mood === 'pet'); } else yield* this.hug();
    yield* this.clear();
  }
  // no net needed: it has had enough excitement, and it wants somebody to hold it
  *hug() {
    const { ui, au } = this, c = this.guests[0]; Object.assign(c, { s: 1, mood: 'fond', fk: '' }); this.mission = 'It wants a hug!'; this.cutAt = 0; this.cutaway(c, 4, 4); au.fx('arf'); ui.big('IT WANTS A HUG', 'Go on, then', 2.8, '#ff9ad0'); const t0 = this.t; yield () => c.mood === 'pet' || this.t - t0 > 45; if (c.mood !== 'pet') { c.s = 9; c.held = 1.5; yield 1.7; }
  }
  // now catch it
  loose() {
    const { ui, au } = this; for (const c of this.guests) { const q = spot('core'); this.gone(c); Object.assign(c, { x: q.x, z: q.z, s: 1, mood: 'run', rest: 1.2, to: null, age: 0 }); this.list.push(c); } this.mission = 'Catch it!'; this.cutAt = 0; this.cutaway(this.guests[0], 3); au.fx('chitter'); ui.big('CATCH IT!', 'Gently, with the net', 3.4, '#ffd23f'); for (const p of this.crew) this.shout(p, 'CATCH IT!', 'Get a net'); ui.say('guest3');
  }
  *clear() {
    const { st, ui, au, g } = this; ui.say('guest4'); yield 1.5;
    st.alert = 0; this.mission = 'All clear!'; this.safe = true; ui.big('ALL CLEAR!', '', 2.8, '#8dff7a'); au.play(''); au.fx('tada'); ui.say('clear1'); yield 3; yield () => !ui.talking; ui.fade(true, .6); yield .7; this.walking = false; this.list = []; g.refresh(); g.go('tube');
  }
  skip() { if (this.walking) this.g.go('tube'); }
  burn(id, near) { let s = null; for (let i = 0; i < 30 && !s; i++) { const q = near ? { x: near.x + (Math.random() - .5) * 5, z: near.z + (Math.random() - .5) * 5 } : spot(id, Math.random, 1.6); if (!isFree(q.x, q.z) || roomAt(q.x, q.z) !== (near ? roomAt(near.x, near.z) : roomAt(q.x, q.z))) continue; if (this.of('fire').some(f => hyp(f.x - q.x, f.z - q.z) < 1.5) || RACKS.some(r => hyp(r.x - q.x, r.z - q.z) < 4)) continue; s = q; } if (!s) return; const f = this.add('fire', s.x, s.z, { v: near ? 25 : 70 }); if (this.walking) this.au.fx('whoosh'); return f; }
  // the core comes apart: lights out, blue pieces everywhere
  smash(total) {
    const { st, au, ui } = this, n = this.n, rooms = shuffle(['galley', 'bunks', 'gym', 'garden']).concat(n > 1 ? ['foyer', 'aft'] : [], n > 2 ? ['engine', 'cargo'] : []); au.play('dark'); au.fx('down'); au.fx('boom', 2); st.hit(1); ui.flash('#bfe6ff', .7); this.broken = true; this.fx('blue', CORE.x, CORE.z, 1); this.hop(4.5);
    for (let i = 0; i < total; i++) { const s = spot(rooms[i % rooms.length]); this.add('shard', s.x, s.z, { a: Math.random() * 6 }); }
  }
  // one piece of the trouble is over. stay: it remains standing there
  fix(t, p, stay) { if (t && !stay) this.gone(t); this.fixed++; this.helpAt = Math.max(this.helpAt || 0, this.t + 14); this.au.fx('ring', Math.min(9, this.fixed)); this.g.mend(1); if (p) { this.done[p.slot] = (this.done[p.slot] || 0) + 1; this.g.tally(p, 'fix'); } }
  // nobody gets stuck: after a good while, Robin does one from Earth now and then
  help() { const L = this.list.filter(t => ['ice', 'valve', 'kid', 'vine', 'spore', 'shard', 'sox', 'copy', 'fire'].includes(t.k) && !t.by).concat(this.of('knob').filter(t => !t.v).sort((a, b) => a.s - b.s)), t = L[0]; if (!t && !this.of('plate').length) return; this.helpAt = this.t + 7; if (!this.helped) { this.helped = 1; this.ui.say('robin_help'); } if (t?.k === 'copy' && this.fixed >= this.total - 1) { const c = this.guests[0]; c.x = t.x; c.z = t.z; this.list.push(c); } if (t) this.fx('spark', t.x, t.z); if (t?.k === 'knob') t.v = 1; this.fix(t, null, t?.k === 'knob'); if (!t) { if (this.fixed < this.total) this.T.plates(this); else for (const q of this.of('plate')) this.gone(q); } this.helpAt = this.t + 7; }
  // the nearest one that nobody else is closer to
  mine(p, L) { let b = null, bd = 1e9; for (const t of L) { let d = hyp(t.x - p.pos.x, t.z - p.pos.z) + (roomAt(t.x, t.z) === roomAt(p.pos.x, p.pos.z) ? 0 : 6); for (const o of this.crew) if (o !== p && hyp(o.pos.x - t.x, o.pos.z - t.z) < Math.min(7, d)) d += 14; if (d < bd) { bd = d; b = t; } } return b; }
  by(p, k, reach, ok = () => true) { return this.of(k).filter(t => ok(t) && hyp(t.x - p.pos.x, t.z - p.pos.z) < reach).sort((a, b) => hyp(a.x - p.pos.x, a.z - p.pos.z) - hyp(b.x - p.pos.x, b.z - p.pos.z))[0]; }
  rack(p, tool) { const r = this.mine(p, RACKS.filter(r => r.tool === tool)); return [r.x, r.z, { ext: '🧯', net: '🥅', zap: '⚡' }[tool], { ext: 'Get an extinguisher', net: 'Get a net', zap: 'Get a zapper' }[tool], TOOL_COLORS[tool], 'TAKE', 2, .8]; }
  // where each player goes next, for the phones and for the big map
  goal(p) {
    if (this.mess) return this.T.goal(this, p) || null; const run = this.of('sneak').filter(c => c.mood === 'run' && c.s !== 9); if (run.length) { if (TOOLS[p.tool] !== 'net') return this.rack(p, 'net'); const c = this.mine(p, run); return [c.x, c.z, this.icon, 'Catch it with the net', '#ffd23f', 'CATCH', 3.4, 1.8]; }
    const c = this.of('sneak').find(c => c.mood === 'fond'); return c ? [c.x, c.z, '💗', 'It wants a hug', '#ff9ad0', '', 0, .6] : null;
  }
  env() {
    const e = { a: this.st.alert, j: {} }, T = this.T; for (const p of this.crew) { const q = this.goal(p); if (q) e.j[p.slot] = q.slice(0, 7).map(v => typeof v === 'number' ? r2(v) : v); }
    if (this.mess) { e.i = T.icon; e.n = `${this.fixed} / ${this.total}`; if (T.slick) e.sl = T.slick; if (T.float) e.fl = 1; } else e.n = ''; if (this.broken || T?.dim) { e.p = r2(this.st.power); e.c = r2(this.broken ? this.fixed / this.total : 1); } e.f = this.g.save.tubes.map(r2); return e;
  }
  hop(v) { for (const p of this.crew) if (!(p.pos.f & 2)) this.tell(p, 'push', 0, 0, v, 0); }
  input(p, [k, a]) {
    if (k === 'boing') this.au.fx('boing2'); if (k === 'wiped') p.st.ink = 0; if (k !== 'u' || !a || !this.able(p) || !this.walking) return;
    if (p.st.carry) return; const r = rackAt(p.pos.x, p.pos.z, p.pos.a); if (r && T[r.tool] !== p.tool && !busy(TOOLS[p.tool], this.list, p.pos.x, p.pos.z, p.pos.a)) { p.tool = T[r.tool]; p.st.tapped = 0; p.use = false; this.au.fx('grab'); this.shout(p, ...{ ext: ['Fire extinguisher!', 'Face the fire and SPRAY'], net: ['Critter net!', 'Get close and SWING'], zap: ['Zapper!', 'Face the vines and ZAP'] }[r.tool]); return; }
    if (this.mess && this.T.use && !(p.st.cool > this.t)) { p.st.cool = this.t + .28; this.T.use(this, p); }
    if (TOOLS[p.tool] === 'net') { this.au.fx('net'); for (const c of this.of('sneak')) if (c.mood === 'run' && c.s !== 9 && c.s !== 7 && this.front(p, c.x, c.z, 3.2, 1)) { this.catch(c, p); break; } } 
  }
  catch(c, p) { c.s = 9; c.v = 0; c.y = .2; c.held = 1.5; this.cutaway(c, 2.4, 6); this.au.fx('gotcha'); this.fx('spark', c.x, c.z); this.fx('heart', c.x, c.z); this.ui.big('Gotcha!', `${p.name} caught it`, 1.8, '#ffd23f'); }
  /* ---- everything that moves by itself ---- */
  walkTo(c, x, z, v, dt, r = .34) { const k = Math.round(x) + ',' + Math.round(z); if (c.fk !== k) { c.fk = k; c.f = field(x, z); } let [dx, dz] = downhill(c.f, c.x, c.z); if (!dx && !dz) { dx = x - c.x; dz = z - c.z; const n = hyp(dx, dz) || 1; dx /= n; dz /= n; } const d = hyp(x - c.x, z - c.z); if (d < .3) return true; c.x += dx * v * dt; c.z += dz * v * dt; collide(c, r); c.a += turn(c.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 9); return d < .8; }
  tickFire(dt) {
    const fires = this.of('fire'); for (const f of fires) {
      let wet = 0; for (const p of this.crew) if (this.using(p) && TOOLS[p.tool] === 'ext' && this.able(p) && !p.st.carry && this.front(p, f.x, f.z, 6, .6)) wet += 1; f.v = wet ? f.v - wet * 62 * dt : Math.min(85, f.v + (f.wet > 0 ? 0 : dt * 2.5)); f.wet = wet ? 1 : Math.max(0, (f.wet || 0) - dt * .25); if (f.v <= 6) { this.fx('steam', f.x, f.z); this.au.fx('steam'); this.fix(f, this.crew.find(p => this.using(p) && TOOLS[p.tool] === 'ext')); this.hot = 0; continue; }
      if (f.v > 30) { const p = this.near(f.x, f.z, .95, p => p.pos.y < .75 && !p.st.safe && this.able(p)); if (p) { p.st.hurt = 1.5; p.st.safe = 2.2; this.bump(p, f.x, f.z); this.au.fx('ow'); this.shout(p, 'OW! Hot hot hot!'); } }
    }
    if (fires.length) { this.hot += dt; if (this.hot > 26 && this.spread < this.n && fires.length < 2 + this.n) { this.hot = 0; this.spread++; this.total++; const f = pick(fires.filter(f => !f.wet).concat(fires.slice(0, 1))); this.burn(null, f); } }
  }
  tickGuest(c, dt) {
    if (c.s === 9) { c.held -= dt; c.y = .2 + (1.5 - c.held) * .5; if (c.held <= 0) { this.fx('poof', c.x, c.z); c.x = PEN.x; c.z = PEN.z; c.y = 0; c.s = 7; c.mood = 'pet'; this.au.fx('warpme'); } return; }
    if (c.mood === 'pet') { c.t += dt; c.a += dt * .8; c.x = PEN.x + Math.sin(c.t * .7 + c.id) * 1.5; c.z = PEN.z + Math.cos(c.t * .5 + c.id) * 1.6; return; }
    if (c.mood === 'fond') { const p = this.near(c.x, c.z, 99, p => this.able(p)); if (!p) return; if (hyp(p.pos.x - c.x, p.pos.z - c.z) < 1.5) { c.s = 9; c.held = 1.5; c.y = .2; this.au.fx('heart'); this.fx('heart', c.x, c.z); this.shout(p, 'SQUEEZE!', 'It likes you best'); this.ui.big('AWWW!', `${p.name} got the hug`, 2, '#ff9ad0'); } else this.walkTo(c, p.pos.x, p.pos.z, 2.6, dt); return; } if (c.mood === 'warm') { if (this.walkTo(c, c.to.x, c.to.z, 3.4, dt)) c.mood = 'cozy'; return; } if (c.mood !== 'run') return;
    c.age += dt; const puff = clamp((c.age - 10) / 25, 0, 1); /* it gets tired, so everybody catches it in the end */ c.rest -= dt; const net = this.near(c.x, c.z, 6, p => TOOLS[p.tool] === 'net');
    if (net && c.rest <= 0 && !c.run) { c.run = 2.6 - 1.7 * puff; c.to = null; this.au.fx('chitter'); } if (c.run) { c.run = Math.max(0, c.run - dt); if (!c.run) c.rest = 1.8 + 2.6 * puff; } if (c.rest > 0) return;
    if (!c.to || c.near) { c.near = false; if (c.run) { let b = null, bd = -99; for (const id of ROOMY) { const s = spot(id), d = Math.min(...this.crew.map(p => hyp(p.pos.x - s.x, p.pos.z - s.z)), 99) - hyp(s.x - c.x, s.z - c.z) * .5; if (d > bd) { bd = d; b = s; } } c.to = b; } else c.to = spot(pick(ROOMY)); }
    c.near = this.walkTo(c, c.to.x, c.to.z, (c.run ? 4.4 : 2.2) * (1 - .55 * puff), dt);
  }
  tickShards() {
    for (const p of this.crew) { if (!this.able(p)) continue; const { x, z } = p.pos;
      if (p.st.carry) { if (hyp(x - CORE.x, z - CORE.z) < CORE.r + 1.5) { p.st.carry = 0; this.fix(null, p); this.au.fx('shard', this.fixed); this.fx('blue', CORE.x, CORE.z, 1); this.shout(p, this.fixed >= this.total ? 'Lights on!' : 'Click!', this.fixed < this.total ? `${this.total - this.fixed} to go` : ''); } }
      else { const s = this.of('shard').find(s => hyp(s.x - x, s.z - z) < 1.15); if (s) { this.gone(s); p.st.carry = 1; p.use = false; this.au.fx('grab'); this.shout(p, 'Got a piece!', 'Take it to the core'); } } }
  }
  dropped(p) { if (this.walking && p.st.carry && this.mess) this.add('shard', p.pos.x, p.pos.z); }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.st.things.crew(this.g.look()); if (!this.walking) this.g.sit(); }
  tick(dt) {
    super.tick(dt); const { st, au, g, ui } = this; if (!this.walking) return; const want = this.broken ? .08 + .92 * this.fixed / this.total : this.mess && this.T.dim ? this.T.dim : 1; st.power = damp(st.power, want, 2, dt); if (this.broken) st.fit.coreWant = this.fixed / this.total;
    this.tickFire(dt); for (const c of this.of('sneak')) this.tickGuest(c, dt); this.tickShards(); if (this.mess) { const T = this.T; if (T.tick) for (const t of this.list.slice()) if (GEAR.has(t.k) && this.list.includes(t)) T.tick(this, t, dt); T.all?.(this, dt); if (this.t - this.began > 100 && this.t > (this.helpAt || 0) && this.fixed < this.total) this.help(); }
    const fires = this.of('fire').length, low = g.save.hull < 30 ? .5 : 1; if (!this.safe) { const loss = (fires * .3 + (this.mess && !fires ? .1 : 0)) * low * dt; if (loss) { g.save.hull = clamp(g.save.hull - loss, 0, 100); ui.hull(g.save.hull); if (g.save.hull <= 0) { g.go('boom'); return; } } }
    const use = t => this.crew.some(p => this.using(p) && TOOLS[p.tool] === t && this.able(p) && !p.st.carry); au.loop('spray', use('ext') ? .16 : 0); au.loop('zap', use('zap') ? .1 : 0); au.loop('fire', Math.min(.3, fires * .07)); au.level(fires > 2 ? 2 : 1);
    const run = this.of('sneak').filter(c => c.mood === 'run' && c.s !== 9).length; ui.todo(this.safe ? null : this.mess ? [[this.T.icon, `${this.fixed} / ${this.total}`, false]] : run ? [[this.icon, run + '', false]] : null);
  }
  leave() { this.walking = false; this.st.things.clear(); this.au.quiet(); }
}
