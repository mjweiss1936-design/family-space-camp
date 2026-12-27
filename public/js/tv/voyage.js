// Gliding through space, with nothing wrong at all: look around the ship, sleep in your own bunk, fetch breakfast, walk to the bridge.
import * as THREE from 'three';
import { Walkabout } from './walkabout.js';
import { Rig } from './rig.js';
import { ROLES } from '../fittings.js';
import { SEATS, roomAt } from '../ship.js';
import { TOOLS, Person } from '../people.js';
import { Geo } from '../geo.js';
import { lit } from '../mats.js';
import { shipModel } from '../space.js';
import { hyp, pick, r2 } from '../util.js';

// id, where to stand, picture, words, how close is close enough
const SIGHTS = [['galley', -7, -19.5, '🍕', 'Find the galley', 4], ['garden', 6, 12.5, '🌻', 'Find the garden', 4], ['core', 4.6, -2.5, '💎', 'Find the core', 3], ['tubes', 0, -10.2, '🧪', 'Find the five tubes', 2.6], ['engine', -5, 30, '⚙️', 'Find the engine room', 5]];
// the top bunks: the bed, which way it points, and where you climb in
const BEDS = [{ x: 12.55, z: -24.5, ry: 0, at: [11.3, -24.2] }, { x: 12.55, z: -21.85, ry: 0, at: [11.3, -21.9] }, { x: 9.9, z: -25.1, ry: Math.PI / 2, at: [9.9, -23.8] }, { x: 1, z: -24.4, ry: 0, at: [2.2, -24.4] }];
const MACHINE = [[-3.9, -24.1], [-11.2, -24.1]], TABLES = [[-3, -16.1], [-10.7, -16.1]], FOOD = TOOLS.indexOf('food'), MEALS = ['Pancakes!', 'Space eggs!', 'Waffles!', 'Porridge. Hot!', 'A very big banana!'];
export class Voyage extends Walkabout {
  enter() { const { g, st } = this; g.sit(); st.setSky('drift'); st.speed = 26; this.act = ''; this.seen = {}; this.did = {}; this.beds = {}; st.things.crew(g.look()); this.run(this.story()); }
  leave() { this.walking = false; this.st.things.clear(); for (const s in this.beds) this.wake(s); this.au.quiet(); }
  home(p) { if (this.act === 'food') { const [x, z] = BEDS[p.slot].at; return { x, z, a: 0 }; } const s = this.g.seats(), i = ROLES.findIndex(r => s[r] === p); return { x: SEATS[i < 0 ? p.slot : i].x, z: -34.6, a: Math.PI }; }
  waiting() { return { title: '🌌 A long way to go', text: 'Make yourself at home' }; }
  phone(p) {
    if (this.walking && this.did[p.slot] && this.g.on.some(q => !this.did[q.slot])) {
      return this.cheering({ bed: 'In your bunk!', food: 'Breakfast finished!', bridge: 'On the bridge!' }[this.act]);
    }
    if (this.beds[p.slot]) return ['wait', { title: '💤 Good night!', text: 'Sweet dreams' }]; if (p.st.there) return ['wait', { title: '🚀 On the bridge!', text: 'Look at the TV!', cheer: true }];
    return super.phone(p);
  }
  set2(act) { this.act = act; this.did = {}; this.t0 = this.t; this.boostLeft = 0; this.g.refresh(); }
  // everybody did it, or it took too long
  all(secs) { return () => (this.g.on.length && this.g.on.every(p => this.did[p.slot])) || this.t - this.t0 > secs; }
  *story() {
    const { g, st, ui, au } = this; au.play('stars'); yield 1; this.start(); st.seat([null, null, null, null]); st.toMap(true); st.watch = true; yield 2.4;
    if (!g.save.toured) {
      this.set2('tour'); ui.big('LOOK AROUND!', 'Five places to find', 3.4, '#bfeaff'); ui.say('tour1'); yield () => SIGHTS.every(s => this.seen[s[0]]) || this.t - this.t0 > 85; yield () => !ui.talking; g.save.toured = 1; g.store(); ui.say('tour_bunks'); ui.say('tour2');
    } else ui.say('bed1');
    // bed
    this.set2('bed'); this.night = 1; ui.big('BEDTIME', 'Everyone has their own bunk', 3, '#b9a6ff'); yield this.all(38); for (const p of this.crew) if (!this.beds[p.slot]) this.tuck(p); yield 1.2; ui.say('bed2'); yield () => !ui.talking;
    ui.fade(true, 1); yield 1.1; this.film(); ui.fade(false, 1); yield 5; ui.fade(true, .8); yield .9; st.custom = null; this.reel = null; st.look.mood(); st.zWas = -1;
    // breakfast
    this.night = 0; g.save.hull = Math.min(100, g.save.hull + 15); /* the ship heals a little while everyone sleeps */ this.set2('food'); for (const s in this.beds) this.wake(s); for (const p of g.on) { p.st.hide = false; p.tool = 0; this.set(p, this.home(p)); } g.refresh(); au.play('joy'); ui.fade(false, .8); ui.big('GOOD MORNING!', 'Breakfast is in the galley', 3, '#ffe14a'); ui.say('wake1'); if (g.save.stop === 1) ui.say('wake2'); yield this.all(42); yield 1.2;
    // to the bridge
    this.set2('bridge'); for (const p of this.crew) p.tool = 0; au.play('stars'); au.fx('join', 1); ui.big('TO THE BRIDGE!', '', 2.6, '#52e0ff'); ui.say('bridge1'); yield this.all(30); yield .8; yield () => !ui.talking; ui.fade(true, .6); yield .7; this.walking = false; g.go('approach');
  }
  skip() { if (this.act === 'tour') for (const s of SIGHTS) this.seen[s[0]] = 1; else if (this.act) for (const p of this.g.on) this.did[p.slot] = 1; }
  // where each player should go next: x, z, picture, words, color, what the button says, how close
  goal(p) {
    const s = p.slot, P = p.pos; if (p.st.hide) return null;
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
    if (this.act === 'food' && !this.did[s]) return p.tool === FOOD ? [...TABLES[s % 2], '🍽️', 'Sit down and eat', '#ffb13d', 'EAT', 3] : [...MACHINE[s % 2], '🥞', 'Get your breakfast', '#ffe14a', 'TAKE', 2.2];
    if (this.act === 'bridge' && !this.did[s]) return [(s - 1.5) * 1.4, -34.4, '🚀', 'Go to the bridge', '#52e0ff', '', 3.6]; return null;
  }
  env() { const j = {}; for (const p of this.crew) { const q = this.goal(p); if (q) j[p.slot] = q; } return { a: 0, p: this.night ? .45 : 1, f: this.g.save.tubes.map(r2), j }; }
  input(p, [k, a]) {
    if (k === 'tap' && a === 'boost' && this.did[p.slot]) this.boost(p);
    if (k === 'boing') this.au.fx('boing2'); if (k !== 'u' || !a || !this.walking || p.st.hide) return; const q = this.goal(p); if (!q || !q[5] || hyp(q[0] - p.pos.x, q[1] - p.pos.z) > q[6]) return;
    if (this.act === 'bed') this.tuck(p); else if (p.tool !== FOOD) { p.tool = FOOD; this.au.fx('grab'); this.shout(p, pick(MEALS), 'Take it to a table'); } else { p.tool = 0; this.did[p.slot] = 1; this.au.fx('gulp'); this.fx('heart', p.pos.x, p.pos.z); this.shout(p, 'YUM!'); this.g.refresh(); }
  }
  /* ---- bed ---- */
  tuck(p) {
    const b = BEDS[p.slot], g = new THREE.Group(), w = new Person(p.look, p.color), q = new Geo(false, 2); q.rbox(1.16, .24, 1.35, .1, p.color, { y: .1, z: .5 }); g.add(w.root, new THREE.Mesh(q.build(), lit())); w.root.rotation.set(Math.PI / 2, Math.PI, 0, 'YXZ'); w.root.position.set(0, .06, .62); g.position.set(b.x, 1.78, b.z); g.rotation.y = b.ry; this.st.inside.add(g);
    this.beds[p.slot] = g; this.did[p.slot] = 1; p.st.hide = true; p.use = false; this.au.fx('pop'); this.g.refresh();
  }
  wake(s) { this.beds[s]?.removeFromParent(); delete this.beds[s]; }
  // the ship from outside, all night long
  film() {
    const { st } = this, S = new THREE.Scene(); S.environment = st.space.environment; S.environmentIntensity = 1.6; S.add(new THREE.HemisphereLight('#a9c4ff', '#2a2a58', .7)); const sun = new THREE.DirectionalLight('#fff1da', 2.8); sun.position.set(.6, .7, .5); S.add(sun); const B = shipModel(); B.scale.setScalar(.5); B.rotation.y = -Math.PI / 2; S.add(B); this.reel = B;
    st.custom = new Rig(st, S, { space: true, near: .5, far: 1200 }).cut([24, 9, 30], [0, 0, -4], 42).glide([30, 4, -8], [0, 0, -3], 40, 9); st.look.mood();
  }
  crewChanged(p, joined) { super.crewChanged(p, joined); this.st.things.crew(this.g.look()); if (!joined) { this.wake(p.slot); delete this.did[p.slot]; } if (!this.walking) this.g.sit(); }
  tick(dt) {
    super.tick(dt); if (this.g.scene !== this) return; const { st, ui } = this; st.power = this.night ? .45 : 1; this.reel?.thrust(.6, this.t); if (!this.walking) return;
    if (this.act === 'tour') for (const p of this.crew) for (const s of SIGHTS) if (!this.seen[s[0]] && hyp(s[1] - p.pos.x, s[2] - p.pos.z) < s[5]) { this.seen[s[0]] = 1; this.au.fx('ring', Object.keys(this.seen).length * 2); this.fx('spark', p.pos.x, p.pos.z); this.shout(p, s[3] + ' Found it!'); ui.say('tour_' + s[0]); }
    if (this.act === 'bridge') for (const p of this.crew) if (!this.did[p.slot] && roomAt(p.pos.x, p.pos.z)?.id === 'bridge') { this.did[p.slot] = 1; p.st.hide = true; p.st.there = 1; this.au.fx('join', p.slot); this.g.refresh(); }
    const on = this.g.on, n = on.filter(p => this.did[p.slot]).length, bar = icon => [[icon, `${n} / ${on.length}`, n >= on.length]]; ui.todo(this.act === 'tour' ? SIGHTS.map(s => [s[3], '?', !!this.seen[s[0]]]) : this.act === 'bed' ? bar('🛏️') : this.act === 'food' ? bar('🥞') : this.act === 'bridge' ? bar('🚀') : null);
  }
}

