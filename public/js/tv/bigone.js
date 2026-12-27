// The Big One: a grumpy potato the size of a town, with a face, glowing cracks and bad manners.
import * as THREE from 'three';
import { Geo, FEEL } from '../geo.js';
import { SPARK, STAR } from '../fx.js';
import { glow, halo, rgb } from '../mats.js';
import { rockGeo, rockMat } from '../space.js';
import { solid } from './field.js';
import { clamp, damp, lerp, rng, smooth, TAU } from '../util.js';

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const SPOTS = [[-.62, .5], [.64, .46], [-.8, -.2], [.8, -.24], [.02, .86], [0, -.84]];
export class BigOne {
  constructor(field, n = 5, hp = 5) {
    this.f = field; this.R = 44; this.n = n; this.t = 0; this.z = -1000; this.x = 0; this.y = 0; this.mouthOpen = 0; this.mad = 0; this.state = 'come'; this.next = 2.2; this.r = rng(4); const g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); g.add(body); field.root.add(g);
    const geo = rockGeo(1, 0, 17), skin = rockMat({ scale: 2.3, bump: 1.3, rough: .8, crack: '#ff3fa8', tone: '#ffd08c' }), rock = new THREE.Mesh(geo, skin); this.heat = skin.userData.crack; skin.color.set('#ffd08c').multiplyScalar(1.5); rock.scale.setScalar(this.R); body.add(rock); const P = geo.attributes.position;
    const on = (x, y) => { V.set(x, y, Math.sqrt(Math.max(.02, 1 - Math.min(.98, x * x + y * y)))).normalize(); let b = 0, m = -9; for (let i = 0; i < P.count; i += 1) { const d = (P.getX(i) * V.x + P.getY(i) * V.y + P.getZ(i) * V.z) / Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); if (d > m) { m = d; b = i; } } return { p: new THREE.Vector3().fromBufferAttribute(P, b).multiplyScalar(this.R), n: V.clone() }; };
    const mk = (f, m = solid()) => { const q = new Geo(false, 2); f(q); return new THREE.Mesh(q.build(), m); };
    // the face
    this.eyes = [-1, 1].map(s => { const a = on(s * .27, .16), e = new THREE.Group(); e.position.copy(a.p).multiplyScalar(1.0); e.position.z += 1; e.add(mk(q => q.as(FEEL.wet).ball(7.4, '#fff1c9', { sz: .42 }, 40).as([.9, 0, 0, 0]).ring(7.6, 1.5, '#4d3a42', { z: .2, sy: .98 }, 44).ring(8.6, 1.1, '#6d5550', { z: -.7 }, 44))); const p = mk(q => q.as([.2, 0, 1, .22]).ball(3.9, '#ff8f1f', { sz: .42 }, 30).as(FEEL.wet).ball(2.3, '#1a0d1c', { z: .85, sz: .45 }, 24).as(FEEL.lamp).ball(.8, '#ffffff', { x: -1.2, y: 1.3, z: 1.75, sz: .4 }, 12).ball(.36, '#ffffff', { x: 1.1, y: -1, z: 1.8, sz: .4 }, 8)); p.position.z = 2.5; e.add(p); const b = mk(q => q.as([.95, 0, 0, 0]).rbox(16.5, 4, 5.4, 1.9, '#5d4750').rbox(9, 2.4, 4.4, 1.1, '#6f5757', { x: s * 2, y: 1.7, z: .4 })); b.position.set(0, 7.4, 2.6); b.rotation.z = s * .32; e.add(b); const x = mk(q => q.box(12, 2.6, 1.6, '#2a1a2e', { rz: .78 }).box(12, 2.6, 1.6, '#2a1a2e', { rz: -.78 })); x.position.z = 3.4; x.visible = false; e.add(x); body.add(e); return { e, p, b, x, s }; });
    { const a = on(0, -.3), m = this.mouth = new THREE.Group(); m.position.copy(a.p); m.position.z += 1.4; m.add(mk(q => { q.as([.6, 0, 0, .5]).ball(9, '#8a1030', { sx: 1.3, sy: .8, sz: .3 }, 32).as([.3, 0, .8, .3]).ball(4.6, '#ff5a7a', { y: -3.6, z: .9, sx: 1.2, sy: .55, sz: .45 }, 20).as([.92, 0, 0, 0]).ring(9, 1.6, '#4d3a42', { sx: 1.3, sy: .8 }, 40).as([.35, 0, .6, 0]); for (let i = 0; i < 4; i++) q.rbox(3.6, 3.6, 2, .8, '#fff4d8', { x: -6.6 + i * 4.4, y: i % 3 ? 5 : 3.8, z: 1.4 }); for (let i = 0; i < 2; i++) q.rbox(3.6, 3.2, 2, .8, '#fff4d8', { x: -2.4 + i * 4.6, y: -5.4, z: 1.4 }); })); body.add(m); }
    // it has been in the cupboard far too long: sprouts
    this.sprouts = [[-.34, .8, 1], [.06, .93, 1.25], [.42, .78, .9], [-.72, .56, .7], [.83, .42, .75]].map(([x, y, k], i) => { const a = on(x, y), m = mk(q => { let px = 0, pz = 0; for (let j = 0; j < 9; j++) { const u = j / 8, w = lerp(1.9, .8, u); px += Math.sin(u * 3 + i) * .9; pz += Math.cos(u * 2.4 + i * 2) * .6; q.as([.5, 0, .4, u > .8 ? .75 : u * .1]).ball(w, u > .8 ? '#ff7ad8' : u > .5 ? '#d3e88a' : '#a9c96a', { x: px, y: j * 1.75, z: pz }, 14); } q.as([.5, 0, .3, .08]); for (const s of [-1, 1]) q.ball(1.5, '#8fd06a', { x: px * .6 + s * 1.7, y: 9, z: pz * .6, sx: 1.4, sy: .35, rz: s * .7 }, 12); }); m.position.copy(a.p); m.scale.setScalar(k * 1.15); m.quaternion.setFromUnitVectors(UP, a.n.clone().lerp(UP, .45).normalize()); m.q0 = m.quaternion.clone(); body.add(m); return m; });
    // glowing cracks
    const cg = new Geo(), r = rng(8); cg.ball(2.7, '#ffffff', { sz: .4 }, 14); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * .4, l = 5 + r() * 5, w = 1.5 + r() * .8; cg.quad([Math.cos(a + 1.57) * w, Math.sin(a + 1.57) * w, .2], [Math.cos(a - 1.57) * w, Math.sin(a - 1.57) * w, .2], [Math.cos(a) * l, Math.sin(a) * l, .1], [Math.cos(a) * l, Math.sin(a) * l, .1], i % 2 ? '#ff7ad0' : '#ffd0f0'); } const crackG = cg.build(), cm = glow({ side: THREE.DoubleSide });
    this.cracks = SPOTS.slice(0, n).map(([x, y], i) => { const a = on(x, y), m = new THREE.Mesh(crackG, cm); m.position.copy(a.p).addScaledVector(a.n, 1.3); m.quaternion.setFromUnitVectors(Z, a.n); const h = halo('#ff6ad0', 26, { opacity: .5 }); m.add(h); body.add(m); const o = { id: 900 + i, k: 'crack', x: 0, y: 0, z: -900, vx: 0, vy: 0, vz: 0, r: 7.5, hp, full: hp, hold: true, t: 0, m: new THREE.Object3D(), at: m, h, shut: true, hit: d => this.hit(o, d) }; field.list.push(o); return o; });
  }
  get left() { return this.cracks.filter(o => !o.dead); }
  hit(o, d) {
    if (o.dead || o.shut) return; o.hp -= d; o.flash = 1; this.wince = .25; if (o.hp > 0) { this.f.au.fx('hit'); return; }
    const { au, st } = this.f; this.f.boom(o.x, o.y, o.z + 4, 11, 0); au.fx('boom', 2); au.fx('screech'); st.hit(.45); o.at.visible = false; this.f.drop(o); this.wince = .9; this.mad = 1 - this.left.length / this.n; this.f.word(this.left.length ? `${this.left.length} to go!` : 'MASHED!', o.x, o.y + 10, o.z + 12, '#ff9ae0', 1.5); this.onCrack?.(this.left.length); if (!this.left.length) this.die();
  }
  die(ram) { if (this.state === 'dead' || this.state === 'gone') return; this.state = 'dead'; this.t0 = this.t; this.ram = ram; for (const o of this.left) this.f.drop(o); for (const e of this.eyes) { e.x.visible = true; e.p.visible = false; } this.f.au.fx('uhoh'); }
  tick(dt) {
    this.t += dt; const { f } = this, t = this.t, fight = this.state === 'fight'; if (this.state === 'gone') return;
    if (this.state === 'come') { this.z = lerp(-1000, -168, 1 - Math.pow(1 - clamp(t / 4.4, 0, 1), 3)); if (t > 4.6) { this.state = 'fight'; for (const o of this.cracks) o.shut = false; } }
    this.x = damp(this.x, Math.sin(t * .42) * 15 + f.x * .3, .8, dt); this.y = damp(this.y, Math.sin(t * .63) * 5 + f.y * .3 + 2, .8, dt);
    if (this.state === 'charge') { this.z += dt * 190; if (this.z > -52) { this.die(true); this.t0 = this.t - 9; } }
    if (fight) { this.next -= dt; if (this.next < .4 && !this.gape) { this.gape = true; } if (this.next <= 0) { this.next = (3 - this.mad * 1.1) / (f.g.on.length === 1 ? .72 : 1) * (.85 + Math.random() * .3); this.gape = false; this.spit(); } }
    this.wince = Math.max(0, (this.wince || 0) - dt); this.mouthOpen = damp(this.mouthOpen, this.state === 'dead' || this.gape ? 1 : this.wince > 0 ? .75 : .22, 13, dt); this.mouth.scale.set(1 + this.mouthOpen * .1, .3 + this.mouthOpen * .95, 1);
    const g = this.g, B = this.body; g.position.set(this.x, this.y, this.z); B.rotation.set(Math.sin(t * .8) * .07 + (this.wince > 0 ? Math.sin(t * 60) * .03 : 0), Math.sin(t * .5) * .2 + (this.x - f.x) * -.004, Math.sin(t * .37) * .12);
    this.heat.set('#ff3fa8').multiplyScalar(this.state === 'dead' ? 2.4 + Math.sin(t * 40) : .16 + this.mad * .75 + (this.wince > 0 ? 1.1 : 0) + (this.gape ? .25 : 0)); this.sprouts.forEach((m, i) => { const k = .09 + (this.wince > 0 ? .3 : 0); Q.setFromEuler(E.set(Math.sin(t * 2.1 + i) * k, 0, Math.sin(t * 2.7 + i * 2) * k)); m.quaternion.copy(m.q0).multiply(Q); });
    for (const e of this.eyes) { const k = 3; e.p.position.x = damp(e.p.position.x, clamp((f.x - this.x) * .09, -k, k), 6, dt); e.p.position.y = damp(e.p.position.y, clamp((f.y - this.y) * .12, -k, k), 6, dt); e.b.position.y = damp(e.b.position.y, this.wince > 0 ? 3.4 : 7.4 - this.mad * 1.6, 14, dt); e.e.scale.y = this.state === 'dead' ? 1.15 : t % 4.3 < .13 ? .12 : 1; }
    g.updateMatrixWorld(true); for (const o of this.cracks) { if (o.dead) continue; o.at.getWorldPosition(V); o.x = V.x; o.y = V.y; o.z = V.z; o.flash = Math.max(0, (o.flash || 0) - dt * 5); const k = 1 + Math.sin(t * 5 + o.id) * .1 + o.flash * .5; o.at.scale.setScalar(k * (.75 + .45 * o.hp / o.full)); o.h.material.opacity = (o.shut ? .2 : .5) + o.flash * .5; }
    if (this.state === 'dead') {
      const u = t - this.t0; if (!this.ram) { B.scale.setScalar(1 + Math.sin(u * 60) * .02 + u * .04); if (Math.random() < dt * 12) { const a = Math.random() * TAU, r = this.R * .7; f.boom(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, this.z + 26, 6 + Math.random() * 5); f.au.fx('boom', 1); f.st.hit(.4); } }
      if (u > 1.7) { this.state = 'gone'; f.boom(this.x, this.y, this.z + 10, 46); f.boom(this.x - 14, this.y + 8, this.z + 22, 24, 2); f.boom(this.x + 16, this.y - 8, this.z + 20, 24); const C = ['#ffe9a8', '#fff6d8', '#ffc86a'].map(rgb), R = () => Math.random() * 2 - 1; f.fx.burst(150, i => ({ x: this.x + R() * 24, y: this.y + R() * 24, z: this.z + 20 + R() * 20, vx: R() * 95, vy: R() * 95, vz: 60 + R() * 90, drag: .7, life: 1.2 + Math.random() * 1.6, fx: i % 3 ? SPARK : STAR, s: i % 3 ? 1.1 : 4 + Math.random() * 6, s2: .3, ...C[i % 3] })); f.au.fx('bigboom'); f.st.hit(1.4); f.ui.flash('#fff2c8', .9); g.removeFromParent(); this.onGone?.(this.ram); }
    }
  }
  spit() { const f = this.f, big = Math.random() < .3 + this.mad * .3 && f.g.on.length > 1; this.mouth.getWorldPosition(V); const vz = 16, tti = -V.z / (f.speed + vz), o = f.rock(big ? 1 : 0, V.x, V.y, { z: V.z + 8, vz, vx: (f.x + f.vx * .35 - V.x) / tti, vy: (f.y - V.y) / tti }); o.spat = true; f.au.fx('spit'); if (Math.random() < .25) f.au.fx('grumble'); }
  charge() { if (this.state === 'fight') { this.state = 'charge'; for (const o of this.cracks) o.shut = true; this.f.au.fx('grumble'); } }
  free() { this.g.removeFromParent(); }
}
void smooth;
