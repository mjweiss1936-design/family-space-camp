// Shared by every part where the crew is on foot: who is where, what happened to them, and telling the phones.
import { Scene } from './scene.js';
import { Rig } from './rig.js';
import { F } from '../things.js';
import { room, roomAt, isFree } from '../ship.js';
import { clamp, r2, hyp, turn, TAU } from '../util.js';

let ids = 1;
export const newId = () => ids++;
export class Walkabout extends Scene {
  constructor(g, d) { super(g, d); this.place = 'ship'; this.list = []; this.clock = 0; this.walking = false; this.seed = 0; this.res = 0; }
  ground() { return 0; }
  // where someone starts, or comes back after losing the connection
  home(p) { return { x: 0, z: 0, a: 0 }; }
  start() { this.walking = true; for (const p of this.g.crew) if (p) { p.reset(); p.tool = this.tool || 0; this.set(p, this.home(p)); } this.g.refresh(); }
  set(p, { x, z, a }) { p.warp = p.warp % 999 + 1; Object.assign(p.pos, { x, z, a, y: this.ground(x, z), f: 0, ok: true }); p.home = { x: r2(x), z: r2(z), a: r2(a), warp: p.warp }; }
  // move someone at once: their phone is told, and old positions still on the way are ignored
  warp(p, to) { this.set(p, to); this.tell(p, 'warp', p.home.x, p.home.z, p.home.a, p.warp); }
  tell(p, ...m) { this.g.to(p, ['mv', ...m]); }
  shout(p, text, sub = '') { this.tell(p, 'shout', text, sub); }
  crewChanged(p, joined) { if (!this.walking) return; if (joined) { if (p.pos.ok) this.set(p, p.pos); else { p.tool = this.tool || 0; this.set(p, this.home(p)); } } }
  phone(p) { return this.walking ? ['walk', { place: this.place, seed: this.seed, res: this.res, solo: this.g.on.length === 1, ...p.home }] : ['wait', this.waiting?.(p) || {}]; }
  get crew() { return this.walking ? this.g.on.filter(p => p.pos.ok) : []; }
  able(p) { const s = p.st; return !(s.hurt > .5 || s.flat > 0 || s.ice); }
  near(x, z, r, ok = () => true) { let best = null, bd = r; for (const p of this.crew) { const d = hyp(p.pos.x - x, p.pos.z - z); if (d < bd && ok(p)) { bd = d; best = p; } } return best; }
  // is something in front of this player? lenient, because you can't aim up or down
  front(p, x, z, reach, wide = .5) { const dx = x - p.pos.x, dz = z - p.pos.z, d = hyp(dx, dz); return d < reach && (d < .9 || Math.abs(turn(p.pos.a, Math.atan2(-dx, -dz))) < wide + .35 / Math.max(.6, d)); }
  // knocked back from a point
  bump(p, x, z, v = 7, up = 4.4, stun = .85) { if (v > 1) this.g.tally(p, 'bump'); const dx = p.pos.x - x, dz = p.pos.z - z, d = hyp(dx, dz) || 1; this.tell(p, 'push', r2(dx / d * v), r2(dz / d * v), up, stun); }
  // Friends who have arrived can lend a hand. The walker still controls direction.
  cheering(title) { return ['wait', { title, text: 'Help the others run faster!', btn: ['⚡ BOOST!', 'boost'], cheer: true }]; }
  boost(p) {
    if (!(this.boostLeft > 0)) { this.au.fx('ring', p.slot); this.ui.big('SPEED BOOST!', '', 1, p.color); }
    this.boostLeft = 2;
  }
  // a quick tap counts as a good squirt: small thumbs tap, they don't hold
  using(p) { return p.use || p.st.tapped > 0; }
  flags(p) { const s = p.st; return (p.pos.f & F.AIR) | (this.using(p) && this.able(p) && !s.carry ? F.USE : 0) | (s.carry ? F.CARRY : 0) | (s.hurt > 0 ? F.HURT : 0) | (s.flat > 0 ? F.FLAT : 0) | (s.ice ? F.ICE : 0) | (s.ink > 0 ? F.INK : 0) | (p.wave > 0 ? F.WAVE : 0) | (s.aboard ? F.ABOARD : 0); }
  players() { return this.crew.filter(p => !p.st.hide).map(p => [p.slot, r2(p.pos.x), r2(p.pos.z), r2(p.pos.y), r2(p.pos.a), this.flags(p), p.tool]); }
  things() { return this.list.map(t => [t.id, t.look || t.k, r2(t.x), r2(t.z), r2(t.y || 0), r2(t.a || 0), t.s || 0, Math.round(t.v || 0)]); }
  env() { return {}; }
  add(k, x, z, o = {}) { const t = { id: newId(), k, x, z, y: 0, a: 0, s: 0, v: 0, t: 0, ...o }; this.list.push(t); return t; }
  gone(t) { this.list = this.list.filter(q => q !== t); }
  of(k) { return this.list.filter(t => t.k === k); }
  fx(name, x, z, y) { this.view().effect(name, x, z, y ?? this.ground(x, z)); this.g.fx(name, r2(x), r2(z), y); }
  view() { return this.st.things; }
  /* ---- a short close-up of something worth seeing, then back to the bridge ---- */
  // o: anything with an x and a z; it may move. gap: how long before the next one
  cutaway(o, secs = 2.6, gap = 11) { const { st } = this; if (!o || this.cut || st.custom || !this.walking || this.t < (this.cutAt || 0)) return; this.film(o); this.cut = { o, cam: st.custom, end: this.t + secs, gap }; }
  // on board: from a corner of the same room, with the ceiling on
  film(o) {
    const { st } = this, r = roomAt(o.x, o.z) || room('core'), m = .7; let best = [o.x, o.z + 3], bd = -9; for (const far of [6.5, 4, 2.6]) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = clamp(o.x + Math.sin(a) * far, r.x0 + m, r.x1 - m), z = clamp(o.z + Math.cos(a) * far, r.z0 + m, r.z1 - m), d = Math.min(5, hyp(x - o.x, z - o.z)) - this.hidden(o, x, z); if (d > bd) { bd = d; best = [x, z]; } }
    this.lens = [best[0], 2.35, best[1]]; st.custom = new Rig(st, st.inside, { space: true }).cut(this.lens, this.beside(this.lens, o, .8), 56);
  }
  // the point to aim at so that o stands left of the middle: the map covers the right corner
  beside([x, , z], o, y) { const k = .17; return [o.x - (o.z - z) * k, y, o.z + (o.x - x) * k]; }
  // how much stands between a lens at (x, z) and what it looks at
  hidden(o, x, z) { let n = 0; for (let i = 1; i <= 8; i++) if (!isFree(o.x + (x - o.x) * i / 8, o.z + (z - o.z) * i / 8)) n += .8; return n; }
  follow(o) { const [x, , z] = this.lens, d = hyp(o.x - x, o.z - z); if (d > 9 || (this.hidden(o, x, z) > 2 && d > 2.5 && isFree(o.x, o.z) && (this.moved || 0) < this.t - 1.1 && (this.moved = this.t))) this.film(o); else this.st.custom.cut(this.lens, this.beside(this.lens, o, .8), 56); if (this.cut) this.cut.cam = this.st.custom; }
  tickCut() { const c = this.cut; if (!c) return; if (this.st.custom !== c.cam) { this.cut = null; return; } if (this.t > c.end) { this.st.custom = null; this.cut = null; this.cutAt = this.t + c.gap; } else this.follow(c.o); }
  draw(g, w, h) { if (this.cut && this.st.custom) this.st.map.corner(g, w, h); }
  tick(dt) {
    super.tick(dt); this.tickCut(); this.boostLeft = Math.max(0, (this.boostLeft || 0) - dt); for (const p of this.g.crew) if (p) { const s = p.st; for (const k of ['hurt', 'flat', 'ink', 'safe', 'tapped']) s[k] = Math.max(0, (s[k] || 0) - dt); }
    const P = this.players(), L = this.things(); this.view().sync(P, L); this.clock += dt; if (this.clock > .066) { this.clock = 0; if (this.walking) this.g.all(['snap', P, L, { h: Math.round(this.g.save.hull), ...(this.boostLeft ? { boost: 1 } : {}), ...this.env() }]); }
  }
}
