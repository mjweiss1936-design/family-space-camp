// Trouble on board. Everyone leaves their chair and the TV looks down into the ship.
import { Walkabout } from './walkabout.js';
import { ROOMS, RACKS, rackAt, busy, CORE, PEN, SEATS, field, downhill, collide, spot, roomAt, isFree } from '../ship.js';
import { TOOLS } from '../people.js';
import { ROLES } from '../fittings.js';
import { clamp, damp, hyp, pick, shuffle, turn, r2 } from '../util.js';

const T = Object.fromEntries(TOOLS.map((t, i) => [t, i])), ROOMY = ['galley', 'bunks', 'gym', 'garden', 'engine', 'cargo'];
export class Emergency extends Walkabout {
  enter() {
    const { st, g } = this, n = this.n = Math.max(1, g.on.length); this.squirt = .7; this.spread = 0; this.shards = 0; this.placed = 0; this.broken = false; this.bumps = 26; this.hot = 0; this.saw = false; this.fought = {}; this.done = {}; g.sit(); st.things.crew(g.look()); this.ui.hull(g.save.hull); g.save.hull = Math.max(g.save.hull, 45); this.run(this.story());
  }
  home(p) { const s = this.g.seats(), i = ROLES.findIndex(r => s[r] === p), q = SEATS[i < 0 ? p.slot : i]; return { x: q.x, z: -34.6, a: Math.PI }; }
  waiting() { return { title: '🚨 Red alert!', text: 'Get ready to run. Look at the TV!' }; }
  *story() {
    const { st, ui, au, g, n } = this, stow = g.save.stow, first = shuffle(['galley', 'bunks']), next = shuffle(['gym', 'garden']);
    au.play('alarm'); au.fx('klaxon'); st.alert = 1; st.shake = .5; ui.big('RED ALERT!', '', 2.6, '#ff6b5d'); yield 1.1; ui.say(stow ? 'red_stow' : 'red1'); yield 2.2;
    this.burn(first[0]); this.burn(first[0]); if (n > 1) this.burn(first[1]); if (n > 2) this.burn(next[0]);
    this.start(); st.seat([null, null, null, null]); st.toMap(true); st.watch = true; st.shake = 0; st.botO = { panic: 1 }; yield 2.8; ui.say('red2'); yield 1.5; ui.say('fire1');
    if (stow) { const s = spot('foyer'); for (let i = 0; i < Math.min(3, stow); i++) this.add('sneak', s.x + i, s.z, { s: 1, wait: 3 }); g.save.stow = 0; }
    yield () => !this.of('fire').length; ui.big('FIRE’S OUT!', '', 2, '#8dff7a'); au.fx('tada'); yield 3;
    { const s = spot('aft'); this.crab = this.add('crab', s.x, s.z, { mood: 'roam', rest: 1 }); ui.big('SPACE CRAB!', 'It steals tools. Catch it with the net!', 4, '#ffd23f'); for (const p of this.crew) this.shout(p, 'SPACE CRAB!', 'Get a net and catch it'); ui.say('crab1'); au.fx('chitter'); }
    const t0 = this.t; yield () => !this.crab || this.t - t0 > 40; yield 2; yield () => !ui.talking;
    this.smash(shuffle(first.concat(next))); yield 2; ui.say('core1'); yield 7; if (!this.saw) ui.say('octo1');
    yield () => this.placed >= this.shards; au.play('alarm'); st.alert = .6; ui.say('core2');
    yield () => !this.of('fire').length && !this.crab && !this.octo && !this.of('sneak').length; yield () => !ui.talking;
    st.alert = 0; this.safe = true; ui.big('ALL CLEAR!', '', 2.8, '#8dff7a'); au.play(''); au.fx('tada'); ui.say('clear1'); yield 3.2; ui.fade(true, .6); yield .7; this.walking = false; this.list = []; g.refresh(); st.toMap(false, true); g.sit(); st.botO = {}; ui.fade(false, .6); yield .8; yield () => !ui.talking; g.go('descent');
  }
  skip() {}
  burn(id, near) { let s = null; for (let i = 0; i < 30 && !s; i++) { const q = near ? { x: near.x + (Math.random() - .5) * 5, z: near.z + (Math.random() - .5) * 5 } : spot(id, Math.random, 1.6); if (!isFree(q.x, q.z) || roomAt(q.x, q.z) !== (near ? roomAt(near.x, near.z) : roomAt(q.x, q.z))) continue; if (this.of('fire').some(f => hyp(f.x - q.x, f.z - q.z) < 1.5) || RACKS.some(r => hyp(r.x - q.x, r.z - q.z) < 4)) continue; s = q; } if (!s) return; const f = this.add('fire', s.x, s.z, { v: near ? 25 : 70 }); if (this.walking) this.au.fx('whoosh'); return f; }
  // the core comes apart: lights out, blue pieces everywhere, and something else is loose
  smash(near) {
    const { st, au, ui } = this, n = this.n, total = this.shards = [4, 5, 6, 8][n - 1], rooms = near.concat(n > 1 ? ['foyer', 'aft'] : [], n > 2 ? ['engine', 'cargo'] : []); au.play('dark'); au.fx('down'); au.fx('boom', 2); st.hit(1); ui.flash('#bfe6ff', .7); this.broken = true; this.fx('blue', CORE.x, CORE.z, 1); this.hop(4.5);
    for (let i = 0; i < total; i++) { const s = spot(rooms[i % rooms.length]); this.add('shard', s.x, s.z, { a: Math.random() * 6 }); } const room = near[1], s = spot(room); this.octo = this.add('octo', s.x, s.z, { hp: 1.2 + n * .3, mood: 'hide', leaps: 0, cool: 0 });
  }
  env() { const e = { a: this.st.alert }; if (this.broken) { e.p = r2(this.st.power); e.c = r2(this.placed / this.shards); } if (this.saw) e.o = 1; e.f = this.g.save.tubes.map(r2); return e; }
  hop(v) { for (const p of this.crew) if (!(p.pos.f & 2)) this.tell(p, 'push', 0, 0, v, 0); }
  input(p, [k, a]) {
    if (k === 'boing') this.au.fx('boing2'); if (k === 'wiped') p.st.ink = 0; if (k !== 'u' || !a || !this.able(p) || !this.walking) return;
    if (p.st.carry) return; const r = rackAt(p.pos.x, p.pos.z, p.pos.a); if (r && T[r.tool] !== p.tool && !busy(TOOLS[p.tool], this.list, p.pos.x, p.pos.z, p.pos.a)) { p.tool = T[r.tool]; p.st.tapped = 0; this.au.fx('grab'); this.shout(p, ...{ ext: ['Fire extinguisher!', 'Face the fire and SPRAY'], net: ['Critter net!', 'Get close and SWING'], zap: ['Zapper!', 'Face the octopus and ZAP'] }[r.tool]); return; }
    if (TOOLS[p.tool] === 'net') { this.au.fx('net'); for (const c of [...this.of('crab'), ...this.of('sneak')]) if (c.s !== 9 && c.s !== 7 && this.front(p, c.x, c.z, 3.2, 1)) { this.catch(c, p); break; } } if (!p.tool) this.shout(p, 'Empty hands!', 'Follow the arrow to the tools');
  }
  catch(c, p) { c.s = 9; c.v = 0; c.y = .2; c.held = 1.5; this.au.fx('gotcha'); this.fx('spark', c.x, c.z); this.fx('heart', c.x, c.z); this.ui.big('Gotcha!', `${p.name} caught it`, 1.8, '#ffd23f'); }
  /* ---- everything that moves by itself ---- */
  walkTo(c, x, z, v, dt, r = .34) { const k = Math.round(x) + ',' + Math.round(z); if (c.fk !== k) { c.fk = k; c.f = field(x, z); } let [dx, dz] = downhill(c.f, c.x, c.z); if (!dx && !dz) { dx = x - c.x; dz = z - c.z; const n = hyp(dx, dz) || 1; dx /= n; dz /= n; } const d = hyp(x - c.x, z - c.z); if (d < .3) return true; c.x += dx * v * dt; c.z += dz * v * dt; collide(c, r); c.a += turn(c.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 9); return d < .8; }
  tickFire(dt) {
    const fires = this.of('fire'); for (const f of fires) {
      let wet = 0; for (const p of this.crew) if (this.using(p) && TOOLS[p.tool] === 'ext' && this.able(p) && !p.st.carry && this.front(p, f.x, f.z, 6, .6)) wet += 1; f.v = wet ? f.v - wet * 62 * dt : Math.min(85, f.v + (f.wet > 0 ? 0 : dt * 2.5)); f.wet = wet ? 1 : Math.max(0, (f.wet || 0) - dt * .25); if (f.v <= 6) { this.gone(f); this.fx('steam', f.x, f.z); this.au.fx('steam'); this.g.mend(.8); this.hot = 0; continue; }
      if (f.v > 30) { const p = this.near(f.x, f.z, .95, p => p.pos.y < .75 && !p.st.safe && this.able(p)); if (p) { p.st.hurt = 1.5; p.st.safe = 2.2; this.bump(p, f.x, f.z); this.au.fx('ow'); this.shout(p, 'OW! Hot hot hot!'); } }
    }
    if (fires.length) { this.hot += dt; if (this.hot > 26 && this.spread < this.n && fires.length < 2 + this.n) { this.hot = 0; this.spread++; const f = pick(fires.filter(f => !f.wet).concat(fires.slice(0, 1))); this.burn(null, f); } }
  }
  tickCrab(c, dt) {
    if (c.s === 9) { c.held -= dt; c.y = .2 + (1.5 - c.held) * .5; if (c.held <= 0) { this.fx('poof', c.x, c.z); c.x = PEN.x; c.z = PEN.z; c.y = 0; c.s = 7; c.k2 = 'pet'; this.au.fx('warpme'); this.ui.say('crab2'); this.crab = null; } return; }
    if (c.k2 === 'pet') { c.t += dt; c.a += dt * .8; c.x = PEN.x + Math.sin(c.t * .7) * 1.5; c.z = PEN.z + Math.cos(c.t * .5) * 1.6; return; }
    const net = this.near(c.x, c.z, 6, p => TOOLS[p.tool] === 'net'), mark = this.of('fire').length ? null : this.near(c.x, c.z, 60, p => ['ext', 'zap'].includes(TOOLS[p.tool]) && !p.st.safe && !p.st.carry); c.age = (c.age || 0) + dt; const puff = clamp((c.age - 12) / 30, 0, 1); /* it gets tired, so everybody catches it in the end */ c.rest -= dt; c.cool = Math.max(0, (c.cool || 0) - dt); c.loot = Math.max(0, (c.loot || 0) - dt); if (c.v && !c.loot) c.v = 0;
    if (net && c.rest <= 0 && !c.run) { c.run = 2.7 - 1.7 * puff; c.to = null; this.au.fx('chitter'); } if (c.run) { c.run = Math.max(0, c.run - dt); if (!c.run) c.rest = 1.7 + 2.6 * puff; }
    if (c.rest > 0) return; const flee = c.run > 0 || c.loot > 5;
    if (!c.to || c.near) { c.near = false; if (flee) { let b = null, bd = -1; for (const id of ROOMY) { const s = spot(id), d = Math.min(...this.crew.map(p => hyp(p.pos.x - s.x, p.pos.z - s.z)), 99) - hyp(s.x - c.x, s.z - c.z) * .35; if (d > bd) { bd = d; b = s; } } c.to = b; } else c.to = spot(pick(ROOMY)); }
    if (!flee && mark && !c.cool) { this.walkTo(c, mark.pos.x, mark.pos.z, 3.9, dt); c.to = null; if (hyp(mark.pos.x - c.x, mark.pos.z - c.z) < 1.15) { c.v = mark.tool; c.loot = 9; c.cool = 14; mark.tool = 0; mark.use = false; mark.st.safe = 2; this.au.fx('nab'); this.shout(mark, 'HEY!', 'The crab took your tool'); this.fx('spark', c.x, c.z); } return; }
    c.near = this.walkTo(c, c.to.x, c.to.z, (flee ? 4.7 : 2.9) * (1 - .55 * puff), dt);
  }
  tickSneak(c, dt) { if (c.s === 9) { c.held -= dt; c.y = .2 + (1.5 - c.held) * .5; if (c.held <= 0) { this.fx('poof', c.x, c.z); this.gone(c); this.au.fx('pop'); } return; } c.wait = Math.max(0, (c.wait || 0) - dt); const p = this.near(c.x, c.z, 4.5); if (p && c.s === 1 && !c.wait) { c.s = 0; c.freeze = 2.4; } if (c.s === 0) { c.freeze -= dt; if (c.freeze <= 0) { c.s = 1; c.wait = 3; } return; } if (!c.to || c.near) c.to = spot(pick(ROOMY)); c.near = this.walkTo(c, c.to.x, c.to.z, 2.3, dt); }
  tickOcto(o, dt) {
    o.t += dt; o.cool = Math.max(0, o.cool - dt); let zap = 0; for (const p of this.crew) if (this.using(p) && TOOLS[p.tool] === 'zap' && this.able(p) && !p.st.carry && this.front(p, o.x, o.z, 7, .5)) zap++;
    if (zap) { o.hp -= dt * zap; o.s = 3; o.zapped = 1; this.saw = true; if (o.hp <= 0) { this.gone(o); this.octo = null; this.fx('glitter', o.x, o.z); this.au.fx('glitter'); this.au.fx('wail'); this.ui.big('POOF!', '', 1.8, '#e3a3ff'); this.ui.say('octo3'); return; } } else o.zapped = Math.max(0, (o.zapped || 0) - dt);
    const dark = this.st.power < .8, v = o.zapped ? .7 : 1, near = r => this.near(o.x, o.z, r, p => !p.st.safe && !p.st.ink);
    const splat = p => { this.ink(p, o); o.leaps++; o.cool = 5.5; };
    if (o.mood === 'hide') { o.s = o.zapped ? 3 : 0; const p = near(3.6); if (p && roomAt(p.pos.x, p.pos.z) === roomAt(o.x, o.z)) { o.mood = 'leap'; o.at = p; o.left = .55; this.saw = true; this.au.fx('roar'); this.ui.say('octo2'); this.st.hit(.5); } else if (!dark) o.mood = 'hunt'; }
    else if (o.mood === 'leap') { o.s = 1; const p = o.at, dx = p.pos.x - o.x, dz = p.pos.z - o.z, d = hyp(dx, dz) || 1; o.a = Math.atan2(-dx, -dz); o.y = Math.sin(clamp(o.left / .55, 0, 1) * Math.PI) * 1.1; o.left -= dt; if (d > 1.3) { o.x += dx / d * 9 * dt; o.z += dz / d * 9 * dt; collide(o, .5); } if (o.left <= 0) { o.y = 0; if (d < 3) splat(p); o.mood = o.leaps < 2 && dark ? 'flee' : 'hunt'; o.to = spot(pick(ROOMY)); } }
    else if (o.mood === 'flee') { o.s = o.zapped ? 3 : 2; if (this.walkTo(o, o.to.x, o.to.z, 4.4 * v, dt, .5)) o.mood = 'hide'; }
    else { o.s = o.zapped ? 3 : 2; const p = near(80); if (p && !o.cool) { this.walkTo(o, p.pos.x, p.pos.z, 2.7 * v, dt, .5); if (hyp(p.pos.x - o.x, p.pos.z - o.z) < 1.35) splat(p); } else { if (!o.to || o.near) o.to = spot(pick(ROOMY)); o.near = this.walkTo(o, o.to.x, o.to.z, 2.4 * v, dt, .5); } }
  }
  ink(p, o) { p.st.ink = 8; p.st.safe = 5; this.tell(p, 'ink'); this.bump(p, o.x, o.z, 6, 3.5, .5); this.fx('ink', o.x, o.z); this.au.fx('splat'); this.au.fx('screech'); }
  tickShards() {
    for (const p of this.crew) { if (!this.able(p)) continue; const { x, z } = p.pos;
      if (p.st.carry) { if (hyp(x - CORE.x, z - CORE.z) < CORE.r + 1.5) { p.st.carry = 0; this.placed++; this.au.fx('shard', this.placed); this.fx('blue', CORE.x, CORE.z, 1); this.st.fit.coreWant = this.placed / this.shards; this.g.mend(2); this.shout(p, this.placed >= this.shards ? 'Lights on!' : 'Click!', this.placed < this.shards ? `${this.shards - this.placed} to go` : ''); } }
      else { const s = this.of('shard').find(s => hyp(s.x - x, s.z - z) < 1.15); if (s) { this.gone(s); p.st.carry = 1; p.use = false; this.au.fx('grab'); this.shout(p, 'Got a piece!', 'Take it to the core'); } } }
  }
  dropped() {}
  crewChanged(p, joined) { super.crewChanged(p, joined); if (!joined && p.st.carry) { p.st.carry = 0; this.add('shard', p.pos.x, p.pos.z); } this.st.things.crew(this.g.look()); if (!this.walking) this.g.sit(); }
  tick(dt) {
    super.tick(dt); const { st, au, g, ui } = this; if (!this.walking) return; const want = this.broken ? .08 + .92 * this.placed / this.shards : 1; st.power = damp(st.power, want, 2, dt); if (this.broken) st.fit.coreWant = this.placed / this.shards;
    this.tickFire(dt); for (const c of this.of('crab')) this.tickCrab(c, dt); for (const c of this.of('sneak')) this.tickSneak(c, dt); if (this.octo) this.tickOcto(this.octo, dt); this.tickShards();
    const fires = this.of('fire').length, low = g.save.hull < 30 ? .5 : 1; if (!this.safe && st.zoom > .9) { const loss = (fires * .13 + (this.broken && this.placed < this.shards ? .1 : 0)) * low * dt; if (loss) { g.save.hull = clamp(g.save.hull - loss, 0, 100); ui.hull(g.save.hull); if (g.save.hull <= 0) { g.go('boom'); return; } } }
    this.bumps -= dt; if (this.bumps < 0 && !this.safe) { this.bumps = 27 + Math.random() * 14; if (!ui.talking) ui.say(pick(['bump1', 'bump2'])); au.fx('crash'); st.hit(.8); this.hop(4.6); } const s = Math.sin(this.t * .35); st.tilt.z = s * .1;
    const use = t => this.crew.some(p => this.using(p) && TOOLS[p.tool] === t && this.able(p) && !p.st.carry); au.loop('spray', use('ext') ? .16 : 0); au.loop('zap', use('zap') ? .1 : 0); au.loop('fire', Math.min(.3, fires * .07)); au.level(fires + (this.octo ? 1 : 0) > 2 ? 2 : 1);
    ui.todo(this.safe ? null : [[fires || !this.fought.fire ? '🔥' : '🔥', fires + '', !fires], ...(this.crab ? [['🦀', '1', false]] : []), ...(this.of('sneak').length ? [['⛄', this.of('sneak').length + '', false]] : []), ...(this.broken ? [['💎', `${this.placed} / ${this.shards}`, this.placed >= this.shards]] : []), ...(this.octo && this.saw ? [['🐙', '1', false]] : [])]);
  }
  leave() { this.walking = false; this.st.things.clear(); this.au.quiet(); }
}
