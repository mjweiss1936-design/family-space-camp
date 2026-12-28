// Shared by every part where the crew is on foot: who is where, what happened to them, and telling the phones.
import { Scene } from './scene.js';
import { F } from '../things.js';
import { r2, hyp, turn } from '../util.js';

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
  tick(dt) {
    super.tick(dt); this.boostLeft = Math.max(0, (this.boostLeft || 0) - dt); for (const p of this.g.crew) if (p) { const s = p.st; for (const k of ['hurt', 'flat', 'ink', 'safe', 'tapped']) s[k] = Math.max(0, (s[k] || 0) - dt); }
    const P = this.players(), L = this.things(); this.view().sync(P, L); this.clock += dt; if (this.clock > .066) { this.clock = 0; if (this.walking) this.g.all(['snap', P, L, { h: Math.round(this.g.save.hull), ...(this.boostLeft ? { boost: 1 } : {}), ...this.env() }]); }
  }
}
