// Gliding through space, with nothing wrong at all: look around the ship, sleep in your own bunk, fetch breakfast, walk to the bridge.
import * as THREE from 'three';
import { Walkabout } from './walkabout.js';
import { Rig } from './rig.js';
import { ROLES } from '../fittings.js';
import { BEDS, SEATS, roomAt } from '../ship.js';
import { TOOLS } from '../people.js';
import { shipModel } from '../space.js';
import { FOODS } from '../food.js';
import { Cruise } from './cruise.js';
import { ShipPlan } from './bigmap.js';
import { worldOf } from '../worlds.js';
import { damp, hyp, r2, shuffle } from '../util.js';

// id, where to stand, picture, words, how close is close enough
const SIGHTS = [['galley', -7, -19.5, '🍕', 'Find the galley', 4], ['garden', 6, 12.5, '🌻', 'Find the garden', 4], ['core', 4.6, -2.5, '💎', 'Find the core', 3], ['tubes', 0, -10.2, '🧪', 'Find the five tubes', 2.6], ['engine', -5, 30, '⚙️', 'Find the engine room', 5]];
const MACHINE = [[-3.9, -24.1], [-11.2, -24.1]], TABLES = [[-3, -16.1], [-10.7, -16.1]], FOOD = TOOLS.indexOf('food'), CROP = TOOLS.indexOf('crop');
// jobs after breakfast. One each flight: the engine at stops 2 and 4, the garden at 3 and 5 (at stop 1 there is the tour)
const CROPS = [[10.7, 7.4, '🥕'], [4.5, 8.8, '🍎'], [11.2, 16.5, '🌻'], [9, 7.4, '🍅']], BASKET = [7, 13.3], FIXES = [[-6, 36.1], [-9.2, 28.2], [-1.4, 32.8], [1.9, 25.7]], TURNS = 4;
const PICKED = [['It was ticklish!', 'It giggled'], ['A two-legged one!', 'It tried to walk away'], ['Bigger than your head!', 'Do not tell your head'], ['It has a face!', 'It looks like Grandpa'], ['It said OUCH!', 'Say sorry'], ['Super stinky!', 'Must be ripe'], ['Perfectly round!', 'It rolled into your hand'], ['It is still asleep!', 'Shhh, carry it softly']];
export class Voyage extends Walkabout {
  enter() { const { g, st } = this; g.sit(); st.setSky('drift'); st.speed = 26; st.warp = this.drop = 1; /* still slowing down from the jump */ this.cruise = new Cruise(st, g.save.stop, worldOf(g.save).look); this.act = ''; this.seen = {}; this.did = {}; this.beds = {}; st.things.crew(g.look()); this.run(this.story()); }
  leave() { this.walking = false; this.cruise.free(); this.st.warp = 0; this.st.things.clear(); for (const s in this.beds) this.wake(s); this.au.quiet(); }
  home(p) { if (this.act === 'food') { const [x, z] = BEDS[p.slot].at; return { x, z, a: 0 }; } const s = this.g.seats(), i = ROLES.findIndex(r => s[r] === p); return { x: SEATS[i < 0 ? p.slot : i].x, z: -34.6, a: Math.PI }; }
  waiting() { return { title: '🌌 A long way to go', text: 'Make yourself at home' }; }
  phone(p) {
    if (this.walking && this.act === 'bed' && this.beds[p.slot] && !this.dark) return super.phone(p); // you look around from your pillow
    if (this.walking && this.did[p.slot] && this.g.on.some(q => !this.did[q.slot])) {
      return this.cheering({ food: 'Breakfast finished!', crop: 'Harvest finished!', fix: 'Engine fixed!', bridge: 'On the bridge!' }[this.act]);
    }
    if (this.walking && p.st.menu) return ['menu', {}];
    if (this.beds[p.slot]) return ['wait', { title: '💤 Good night!', text: 'Sweet dreams' }]; if (p.st.there) return ['wait', { title: '🚀 On the bridge!', text: 'Look at the TV!', cheer: true }];
    return super.phone(p);
  }
  set2(act) { for (const p of this.g.on) if (p.st.menu) { p.st.menu = 0; if (this.walking) this.set(p, p.pos); } this.act = act; this.did = {}; this.t0 = this.t; this.boostLeft = 0; this.g.refresh(); }
  // everybody did it, or it took too long
  all(secs) { return () => (this.g.on.length && this.g.on.every(p => this.did[p.slot])) || this.t - this.t0 > secs; }
  *story() {
    const { g, st, ui, au } = this; au.play('stars'); yield 1; this.start(); st.seat([null, null, null, null]); st.map.show(this.plan = new ShipPlan(this, 'Our ship')); yield 2.4;
    if (!g.save.toured) {
      this.set2('tour'); this.mission = 'Find these places'; ui.big('LOOK AROUND!', 'Five places to find', 3.4, '#bfeaff'); ui.say('tour1'); yield () => SIGHTS.every(s => this.seen[s[0]]) || this.t - this.t0 > 85; yield () => !ui.talking; g.save.toured = 1; g.store(); ui.say('tour_bunks'); ui.say('tour2');
    } else ui.say('bed1');
    // bed
    this.set2('bed'); this.mission = 'Bedtime!'; this.night = 1; ui.big('BEDTIME', 'Everyone has their own bunk', 3, '#b9a6ff'); yield this.all(38); for (const p of this.crew) if (!this.beds[p.slot]) this.tuck(p); yield 1.6; ui.fade(true, .5); yield .55;
    // everybody asleep, side by side
    st.map.show(null, true); st.custom = new Rig(st, st.inside, { space: true }).cut(...(this.beds[3] ? [[4.6, 2.9, -21.4], [1.6, .7, -24.6], 50] : [[6, 2.6, -17.6], [10, .6, -23.6], 50])).glide([7.2, 2.5, -18.6], [11, .6, -23.6], 54, 4); st.look.mood({ expo: 1.25 }); this.tags(false); ui.todo(null); ui.fade(false, .7); yield .8; ui.say('bed2'); yield 3.4; yield () => !ui.talking;
    this.dark = 1; g.refresh(); ui.fade(true, 1); yield 1.1; this.tags(true); this.outsideFilm(); this.cruise.film(true); ui.fade(false, 1); yield 5; ui.fade(true, .8); yield .9; st.custom = null; this.reel = null; this.cruise.film(false); st.look.mood(); st.map.show(this.plan, true);
    // breakfast
    this.night = 0; g.save.hull = Math.min(100, g.save.hull + 15); /* the ship heals a little while everyone sleeps */ this.dark = 0; this.set2('food'); this.mission = 'Breakfast!'; for (const s in this.beds) this.wake(s); for (const p of g.on) { p.st.hide = false; p.tool = 0; this.set(p, this.home(p)); } g.refresh(); au.play('joy'); ui.fade(false, .8); ui.big('GOOD MORNING!', 'Breakfast is in the galley', 3, '#ffe14a'); ui.say('wake1'); this.cruise.show(); if (g.save.stop > 1) ui.say('sight' + Math.min(5, g.save.stop)); else ui.say('wake2'); yield this.all(60); yield 1.2;
    // one job for the ship, and then the air tube takes everybody back to the front: no long walk
    if (g.save.stop > 1) {
      const crop = g.save.stop % 2; this.n = {}; this.set2(crop ? 'crop' : 'fix'); this.mission = crop ? 'Harvest time!' : 'Fix the engine!'; for (const p of this.crew) p.tool = 0; g.refresh(); if (!crop) au.fx('clunk');
      ui.big(crop ? 'HARVEST TIME!' : 'CLUNK! CLUNK!', crop ? 'Two each, into the basket' : 'Something in the engine is loose', 2.8, crop ? '#7dce4a' : '#ff9a4a'); ui.say(crop ? 'crop1' : 'fix1'); yield this.all(55); g.mend(8); g.store(); ui.hull(null); au.fx('tada'); ui.big(crop ? 'WHAT A HARVEST!' : 'IT PURRS!', 'The ship feels better', 2.4, '#8dff7a'); ui.say(crop ? 'crop2' : 'fix2'); yield 2.6;
      this.act = ''; for (const p of this.crew) { p.tool = 0; p.use = false; } g.refresh(); au.fx('whoosh'); ui.big('WHOOOOSH!', 'The air tube takes you to the front', 1.8, '#52e0ff'); ui.fade(true, .5); yield .6; for (const p of this.crew) this.warp(p, { x: (p.slot - 1.5) * 1.7, z: -27.8, a: 0 }); yield .3; ui.fade(false, .5);
    }
    // to the bridge
    this.set2('bridge'); this.mission = 'To the bridge!'; for (const p of this.crew) p.tool = 0; au.play('stars'); au.fx('join', 1); ui.big('TO THE BRIDGE!', '', 2.6, '#52e0ff'); ui.say('bridge1'); yield this.all(30); yield .8; yield () => !ui.talking; ui.fade(true, .6); yield .7; this.walking = false; g.go('approach');
  }
  skip() { if (this.act === 'tour') for (const s of SIGHTS) this.seen[s[0]] = 1; else if (this.act) { for (const p of this.g.on) { this.did[p.slot] = 1; p.tool = 0; } } }
  // where each player should go next: x, z, picture, words, color, what the button says, how close
  goal(p) {
    const s = p.slot, P = p.pos; if (this.beds[s] && this.act === 'bed') return this.g.on.some(q => !this.beds[q.slot]) ? [P.x, P.z, '⚡', 'In bed! Help the others hurry', '#b9a6ff', 'BOOST', 9] : [P.x, P.z, '💤', 'Good night, everybody!', '#b9a6ff', '', 9]; if (p.st.hide || p.st.menu) return null;
    if (this.act === 'tour') {
      // Split up when possible, then point everyone to the last stops.
      const left = SIGHTS.filter(q => !this.seen[q[0]]);
      for (const q of this.crew) {
        if (!left.length) break;
        const dist = t => hyp(t[1] - q.pos.x, t[2] - q.pos.z);
        const b = left.reduce((a, b) => dist(a) <= dist(b) ? a : b);
        if (q === p) return [b[1], b[2], b[3], b[4], '#bfeaff', '', b[5]];
        if (left.length > 1) left.splice(left.indexOf(b), 1);
      }
    }
    if (this.act === 'bed' && !this.did[s]) return [...BEDS[s].at, '🛏️', 'Find your bunk', '#b9a6ff', 'SLEEP', 1.9];
    if (this.act === 'food' && !this.did[s] && !(p.st.ate > this.t0)) return p.tool >= FOOD && p.tool < CROP ? [...TABLES[s % 2], '🍽️', 'Sit down and eat', '#ffb13d', 'EAT', 3] : [...MACHINE[s % 2], '🍽️', 'Choose your breakfast', '#ffe14a', 'MENU', 2.2];
    if (this.act === 'crop' && !this.did[s]) return p.tool === CROP ? [...BASKET, '🧺', 'Put it in the basket', '#7dce4a', 'DROP', 2.3] : [...CROPS[(s + (this.n[s] || 0)) % 4], 'Pick a ripe one', '#7dce4a', 'PICK', 2.3];
    if (this.act === 'fix' && !this.did[s]) return [...FIXES[s % 4], '🔧', `Tighten it! ${this.n[s] || 0} / ${TURNS}`, '#ff9a4a', 'TURN', 2.4];
    if (this.act === 'bridge' && !this.did[s]) return [(s - 1.5) * 1.4, -34.4, '🚀', 'Go to the bridge', '#52e0ff', '', 3.6]; return null;
  }
  env() { const j = {}; for (const p of this.crew) { const q = this.goal(p); if (q) j[p.slot] = q; } return { a: 0, p: this.night ? .45 : 1, f: this.g.save.tubes.map(r2), j, z: Object.keys(this.beds).map(Number) }; }
  input(p, [k, a]) {
    if (k === 'eat' && p.st.menu && FOODS[a]) { p.st.menu = 0; p.tool = FOOD + a; this.g.tally(p, 'eat', 3); this.set(p, p.pos); this.au.fx('grab'); this.fx('steam', p.pos.x, p.pos.z); this.g.refresh(); this.shout(p, FOODS[a][1] + ' ' + FOODS[a][2] + '!', 'Take it to a table'); return; }
    if (k === 'tap' && a === 'boost' && this.did[p.slot]) this.boost(p);
    if (k === 'boing') this.au.fx('boing2'); if (k !== 'u' || !a || !this.walking) return; if (this.beds[p.slot]) { if (this.act === 'bed' && this.g.on.some(q => !this.beds[q.slot])) this.boost(p); return; } if (p.st.hide) return; const q = this.goal(p); if (!q || !q[5] || hyp(q[0] - p.pos.x, q[1] - p.pos.z) > q[6]) return;
    if (this.act === 'bed') this.tuck(p); else if (this.act === 'crop') this.harvest(p); else if (this.act === 'fix') this.repair(p); else if (!(p.tool >= FOOD && p.tool < CROP)) { p.st.menu = 1; p.use = false; this.au.fx('beep', p.slot); this.g.refresh(); } else this.eat(p);
  }
  harvest(p) {
    if (p.tool === CROP) { p.tool = 0; const n = this.n[p.slot] = (this.n[p.slot] || 0) + 1; this.au.fx('pop'); this.fx('spark', ...BASKET); this.shout(p, 'In the basket!', n < 2 ? 'One more!' : 'Thank you, garden'); if (n > 1) this.did[p.slot] = 1; this.g.refresh(); return; }
    if (!this.jokes?.length) this.jokes = shuffle(PICKED.slice()); p.tool = CROP; this.au.fx('grab'); this.fx('heart', p.pos.x, p.pos.z); this.cutaway(p.pos, 2.2, 14); this.shout(p, ...this.jokes.pop());
  }
  repair(p) {
    const n = this.n[p.slot] = (this.n[p.slot] || 0) + 1, [x, z] = FIXES[p.slot % 4]; this.au.fx('clunk'); this.fx('spark', x, z); if (n < TURNS) return; this.did[p.slot] = 1; this.au.fx('ring', p.slot); this.shout(p, 'Tight!', 'Not one squeak'); this.g.refresh();
  }
  // every breakfast does something else to you
  eat(p) {
    const [id, icon, , word, sub] = FOODS[p.tool - FOOD], { x, z } = p.pos, fx = n => this.fx(n, x, z); p.tool = 0; this.au.fx('gulp'); this.shout(p, word, sub); this.ui.big(`${icon} ${word}`, `${p.name}: ${sub}`, 2, p.color); this.cutaway(p.pos, 2.4, 6);
    if (id === 'banana') { this.au.fx('boing2'); this.tell(p, 'push', 0, 0, 7, 0); fx('spark'); } else if (id === 'cone') { this.au.fx('freeze'); fx('blue'); } else if (id === 'donut') { this.au.fx('whoosh'); fx('spark'); this.boostLeft = 9; } else if (id === 'cake') { this.au.fx('tada'); fx('glitter'); } else if (id === 'soup') { this.au.fx('steam'); fx('steam'); fx('spark'); } else if (id === 'blob') { this.au.fx('splat'); fx('ink'); } else fx('heart');
    const act = this.act; this.run((function* () { yield 1.3; if (this.act !== act || !p.on) return; this.did[p.slot] = 1; this.g.refresh(); }).call(this)); p.st.ate = this.t;
  }
  /* ---- bed ---- */
  tuck(p) {
    const b = BEDS[p.slot]; this.set(p, { x: b.at[0], z: b.at[1], a: [1.35, 1.1, -1.9, -1.75][p.slot] });
    this.beds[p.slot] = 1; this.st.things.sleep(Object.keys(this.beds).map(Number)); this.did[p.slot] = 1; p.st.hide = true; p.use = false; this.au.fx('pop'); this.g.refresh();
  }
  wake(s) { delete this.beds[s]; this.st.things.sleep(Object.keys(this.beds).map(Number)); }
  tags(on) { for (const n of this.st.things.naps) if (n) n.t.visible = on; }
  // the ship from outside, all night long
  outsideFilm() {
    const { st } = this, S = new THREE.Scene(); S.environment = st.space.environment; S.environmentIntensity = 1.6; S.add(new THREE.HemisphereLight('#a9c4ff', '#2a2a58', .7)); const sun = new THREE.DirectionalLight('#fff1da', 2.8); sun.position.set(.6, .7, .5); S.add(sun); const B = shipModel(); B.scale.setScalar(.5); B.rotation.y = -Math.PI / 2; S.add(B); this.reel = B;
    st.custom = new Rig(st, S, { space: true, near: .5, far: 1200 }).cut([24, 9, 30], [0, 0, -4], 42).glide([30, 4, -8], [0, 0, -3], 40, 9); st.look.mood();
  }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.st.things.crew(this.g.look()); this.st.things.sleep(Object.keys(this.beds).map(Number)); if (!joined) { this.wake(p.slot); delete this.did[p.slot]; } if (!this.walking) this.g.sit(); }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, ui } = this; st.power = this.night ? .45 : 1; this.reel?.thrust(.6, this.t); this.cruise.tick(dt); if (this.drop > 0) { this.drop = damp(this.drop, -.02, 1.5, dt); st.warp = Math.max(0, this.drop); st.speed = 26 + 900 * st.warp ** 2; } if (!this.walking) return;
    if (this.act === 'tour') for (const p of this.crew) for (const s of SIGHTS) if (!this.seen[s[0]] && hyp(s[1] - p.pos.x, s[2] - p.pos.z) < s[5]) { this.seen[s[0]] = 1; this.au.fx('ring', Object.keys(this.seen).length * 2); this.fx('spark', p.pos.x, p.pos.z); this.shout(p, s[3] + ' Found it!'); this.cutaway(p.pos, 2.6, 7); ui.say('tour_' + s[0]); }
    if (this.act === 'fix' && (this.puff = (this.puff || 0) - dt) < 0) { this.puff = .7; for (const p of this.crew) if (!this.did[p.slot]) this.fx('steam', ...FIXES[p.slot % 4]); }
    if (this.act === 'bridge') for (const p of this.crew) if (!this.did[p.slot] && roomAt(p.pos.x, p.pos.z)?.id === 'bridge') { this.did[p.slot] = 1; p.st.hide = true; p.st.there = 1; this.g.sit(q => q.st.there); this.au.fx('join', p.slot); this.g.refresh(); }
    const on = this.g.on, n = on.filter(p => this.did[p.slot]).length, bar = icon => st.custom ? null : [[icon, `${n} / ${on.length}`, n >= on.length]]; ui.todo(this.act === 'tour' ? SIGHTS.map(s => [s[3], '?', !!this.seen[s[0]]]) : this.act === 'bed' ? bar('🛏️') : this.act === 'food' ? bar('🍽️') : this.act === 'crop' ? bar('🥕') : this.act === 'fix' ? bar('🔧') : this.act === 'bridge' ? bar('🚀') : null);
  }
}

