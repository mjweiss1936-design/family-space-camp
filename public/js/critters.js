// The aliens: loosely sea creatures, mostly harmless. Same rules as people: feet at y = 0, facing -z.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { lit, glow, halo } from './mats.js';
import { clamp, damp, TAU } from './util.js';

const mats = {};
const M = (k, make) => mats[k] ||= make();
const solid = () => M('s', () => lit({ rim: .3, skin: 1.5 })), wavy = () => M('w', () => lit({ wiggle: 1, speed: 5, rim: .3, skin: 1.5 })), shine = () => M('g', () => glow());
const mesh = (f, m = solid(), wig = false) => { const g = new Geo(wig); f(g); return new THREE.Mesh(g.build(), m); };
// Big shiny cartoon eye at the origin, looking along -z.
function eye(g, r, o = {}, iris = '#2a1a14', sclera = '#fff') {
  g.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, g => { const was = g.feel; g.as(FEEL.wet).ball(r, sclera, {}, 18).ball(r * .62, iris, { z: -r * .55 }, 14).as(FEEL.lamp).ball(r * .2, '#fff', { x: r * .22, y: r * .28, z: -r * 1.02 }, 8).as(was); });
}
class Critter {
  constructor() { this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.t = Math.random() * 9; this.step = 0; }
}

// A crab with a taste for other people's tools.
export class Crab extends Critter {
  constructor() {
    super();
    const c = '#ff7a45', d = '#d9502a', b = this.body;
    b.add(mesh(g => {
      g.ball(.34, c, { y: .36, sy: .68, sz: .85 }, 20).ball(.3, '#ffd9b0', { y: .3, sy: .6, sz: .85, z: -.03 }, 16);
      for (let i = 0; i < 5; i++) g.ball(.045, '#ffb98a', { x: -.2 + i * .1, y: .57 - Math.abs(i - 2) * .03, z: .02 + (i % 2) * .1, sy: .5 }, 8);
      g.rbox(.5, .1, .06, .03, '#2b2140', { y: .43, z: -.265 });                                    // the bandit mask
      for (const s of [-1, 1]) { g.cyl(.025, .03, .16, d, { x: s * .13, y: .6, z: -.18, rx: -.15 }, 8); eye(g, .085, { x: s * .13, y: .72, z: -.2 }); }
      g.ring(.07, .014, '#7a2414', { y: .31, z: -.3, rz: Math.PI }, 12, Math.PI);
    }));
    const claw = s => { const m = mesh(g => { g.cap(.05, .14, d, { x: s * .09, y: 0, rz: s * -1.1 }, 8).ball(.13, c, { x: s * .24, y: .08, z: -.04 }, 12).cone(.08, .22, c, { x: s * .19, y: .24, z: -.05, rz: s * .25 }, 8).cone(.06, .18, '#ffb98a', { x: s * .31, y: .22, z: -.05, rz: s * -.35 }, 8); }); m.position.set(s * .27, .38, -.12); b.add(m); return m; };
    this.cl = claw(-1); this.cr = claw(1);
    this.legs = []; for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, m = mesh(g => g.cap(.03, .17, d, { x: s * .1, y: .02, rz: s * -.9 }, 6).cap(.024, .15, '#ffb98a', { x: s * .22, y: -.08, rz: s * .35 }, 6)); m.position.set(s * .25, .2, -.1 + (i % 3) * .15); b.add(m); this.legs.push(m); }
  }
  tick(dt, { v = 0, loot = false, s = 0 }) {
    this.t += dt; this.step += dt * (3 + v * 5); const n = Math.min(1, v), up = loot || s === 1;
    this.legs.forEach((l, i) => { l.rotation.z = Math.sin(this.step * 2 + i * 1.9) * .4 * n; l.rotation.y = Math.cos(this.step * 2 + i * 1.9) * .35 * n; });
    this.body.position.y = Math.abs(Math.sin(this.step * 2)) * .05 * n; this.body.rotation.z = Math.sin(this.step) * .1 * n;
    const c = up ? 1.25 : .1 + Math.max(0, Math.sin(this.t * 6)) * .25; this.cl.rotation.z = damp(this.cl.rotation.z, -c, 10, dt); this.cr.rotation.z = damp(this.cr.rotation.z, c, 10, dt);
  }
}

// Hides, leaps, squirts ink.
export class Octo extends Critter {
  constructor() {
    super();
    const c = '#7b2fd6', d = '#4a1690', b = this.body, skin = (x, y) => mix(d, c, clamp(y * 2 + .4, 0, 1));
    this.head = mesh(g => {
      g.ball(.52, skin, { y: 1.15, sy: 1.18, z: .06 }, 24).ball(.36, skin, { y: .8, sy: .8 }, 18);
      for (const [x, y, z, r] of [[.25, 1.55, .1, .1], [-.2, 1.6, .2, .08], [.05, 1.68, -.05, .07], [-.34, 1.35, .15, .09], [.38, 1.25, .2, .07]]) g.ball(r, '#ff5db8', { x, y, z, sy: .6 }, 8);
    });
    this.eyes = mesh(g => { for (const s of [-1, 1]) { g.ball(.15, '#ffe14a', { x: s * .2, y: 1.12, z: -.4, sz: .6 }, 14).ball(.05, '#1a0626', { x: s * .19, y: 1.12, z: -.49, sy: 2, sz: .5 }, 10); } }, shine());
    this.brow = mesh(g => { for (const s of [-1, 1]) g.rbox(.26, .07, .1, .03, d, { x: s * .2, y: 1.28, z: -.45, rz: s * .42 }); });
    this.jaw = new THREE.Group(); this.jaw.position.set(0, .83, -.34);
    this.jaw.add(mesh(g => { g.ball(.2, '#2a0616', { sy: .75, sz: .5 }, 14); for (let i = 0; i < 6; i++) { const x = -.13 + i * .052; g.cone(.028, .08, '#fff', { x, y: .1 - Math.abs(x) * .3, z: -.08, rx: Math.PI }, 5).cone(.028, .07, '#fff', { x, y: -.11 + Math.abs(x) * .3, z: -.08 }, 5); } g.ball(.08, '#ff5d8a', { y: -.05, z: -.05, sy: .5 }, 8); }));
    this.head.add(this.eyes, this.brow, this.jaw);
    this.arms = mesh(g => {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU + .2, cx = Math.cos(a), cz = Math.sin(a);
        for (let k = 0; k < 26; k++) {
          const u = k / 25, r = .2 + u * .75, y = .62 - Math.sin(u * 2.3) * .62 + u * u * .32, q = .125 * (1 - u * .7);
          g.ball(q, mix(c, d, u * .6), { x: cx * r, y: Math.max(q, y), z: cz * r, wig: () => [-cz * .16, cx * .16, u, i * 1.3] }, 9);
          if (k % 4 === 1) g.ball(q * .5, '#ff9ad0', { x: cx * r, y: Math.max(q, y) - q * .7, z: cz * r, wig: () => [-cz * .16, cx * .16, u, i * 1.3] }, 6);
        }
      }
    }, wavy(), true);
    b.add(this.head, this.arms); this.glow = halo('#c44dff', 3, { opacity: .35 }); this.glow.position.y = 1; b.add(this.glow);
  }
  // s: 0 hiding (just eyes), 1 leaping, 2 chasing, 3 being zapped
  tick(dt, { s = 0, v = 0 }) {
    this.t += dt; const t = this.t, hide = s === 0; this.body.scale.y = damp(this.body.scale.y, hide ? .34 : s === 1 ? 1.25 : 1, 14, dt); this.body.scale.x = this.body.scale.z = damp(this.body.scale.x, hide ? .85 : s === 1 ? 1.3 : 1, 14, dt);
    this.head.rotation.z = Math.sin(t * 2) * .06 + (s === 3 ? Math.sin(t * 45) * .16 : 0); this.head.rotation.x = Math.sin(t * 1.4) * .05; this.body.position.y = s === 1 ? .35 : Math.sin(t * 3) * .04;
    const m = s === 1 ? 2.3 : s === 3 ? 1.9 : hide ? .2 : .7 + Math.max(0, Math.sin(t * 5)) * .5; this.jaw.scale.y = damp(this.jaw.scale.y, m, 16, dt); this.jaw.scale.x = damp(this.jaw.scale.x, .7 + m * .3, 16, dt);
    this.eyes.scale.y = 1; this.eyes.visible = !(hide && t % 4 < .15); this.glow.material.opacity = hide ? .12 : .35 + (s === 3 ? .4 * Math.sin(t * 40) : 0);
  }
}

// Slides about on its belly, thrilled to meet you.
export class Slider extends Critter {
  constructor() {
    super(); const b = this.body, c = '#dff1ff', d = '#a9cdf0';
    b.add(mesh(g => {
      g.ball(.34, (x, y) => mix('#ffffff', d, clamp(y * 2, 0, 1)), { y: .3, z: .12, sz: 1.45, sy: .82 }, 20).ball(.27, c, { y: .47, z: -.34 }, 18).ball(.13, '#fff', { y: .4, z: -.55, sx: 1.2, sy: .75 }, 12);
      g.ball(.045, '#3a3350', { y: .46, z: -.68 }, 10);
      for (const s of [-1, 1]) {
        eye(g, .075, { x: s * .125, y: .55, z: -.53, ry: s * -.25 }, '#1a1426', '#2a2140');
        g.ball(.05, '#ffb3c8', { x: s * .2, y: .45, z: -.5, sz: .5 }, 8);
        for (let i = 0; i < 3; i++) g.cyl(.004, .004, .16, '#8a9ac0', { x: s * .16, y: .4 + i * .02, z: -.6, rz: 1.35 + s * i * .12, ry: s * .3 }, 4);
      }
      for (const [x, z, r] of [[.12, .3, .05], [-.14, .22, .06], [.02, .45, .045], [.17, .1, .04], [-.06, .05, .035]]) g.ball(r, '#8fb6e6', { x, y: .555 - Math.abs(x) * .3 - Math.max(0, z - .15) * .22, z, sy: .3 }, 8);
    }));
    const fl = (s, z, k) => { const m = mesh(g => g.ball(.16, d, { x: s * .13, sy: .25, sx: 1.2 * k, sz: .7 * k }, 12)); m.position.set(s * .24, .17, z); b.add(m); return m; };
    this.fl = fl(-1, -.05, 1); this.fr = fl(1, -.05, 1); this.tail = new THREE.Group(); this.tail.position.set(0, .22, .58); this.tail.add(mesh(g => g.ball(.15, d, { x: -.1, z: .1, sy: .25, ry: .5, sz: 1.2 }, 10).ball(.15, d, { x: .1, z: .1, sy: .25, ry: -.5, sz: 1.2 }, 10))); b.add(this.tail);
  }
  tick(dt, { v = 0 }) {
    this.t += dt; const t = this.t, f = Math.sin(t * (4 + v * 1.4));
    this.fl.rotation.z = .15 + f * .45; this.fr.rotation.z = -.15 - f * .45; this.tail.rotation.y = Math.sin(t * 5) * .4; this.tail.rotation.x = f * .2;
    this.body.position.y = Math.abs(f) * .04; this.body.rotation.z = Math.sin(t * 2.3) * .09; this.body.rotation.x = v > 1 ? .04 : Math.sin(t * 1.7) * .08;
  }
}

// So pretty. Then the head opens.
export class Angel extends Critter {
  constructor() {
    super(); const b = this.body;
    this.skin = lit({ rim: 1.1, feel: [.16, 0, .9, .1], transparent: true, opacity: .88, emissive: '#3a7ab8', emissiveIntensity: .6 });
    this.core = mesh(g => g.ball(.24, (x, y) => mix('#8fe6ff', '#ffffff', clamp(.5 + y * 2, 0, 1)), { y: .95, sy: 1.55 }, 18).cone(.2, .5, '#9fe0ff', { y: .48, rx: Math.PI }, 14).ball(.09, '#ff6f91', { y: .98, z: -.12 }, 10), this.skin);
    this.head = mesh(g => { g.ball(.2, '#e9fbff', { y: 1.42 }, 16); for (const s of [-1, 1]) { g.cone(.05, .2, '#ffb38a', { x: s * .1, y: 1.62, rz: s * -.3 }, 8); g.ball(.035, '#1a2440', { x: s * .08, y: 1.44, z: -.175 }, 8).ball(.012, '#fff', { x: s * .08 + .01, y: 1.455, z: -.207 }, 5); } g.ring(.03, .008, '#3a5a8a', { y: 1.38, z: -.185, rz: Math.PI }, 8, Math.PI); }, this.skin);
    const wing = s => { const m = mesh(g => g.ball(.36, (x, y, z) => mix('#ffffff', '#6fd0ff', clamp(Math.abs(x) * 2.4, 0, 1)), { x: s * .33, sy: .1, sz: .62 }, 16), this.skin); m.position.set(s * .15, 1.08, .02); b.add(m); return m; };
    this.wl = wing(-1); this.wr = wing(1);
    this.maw = new THREE.Group(); this.maw.position.set(0, 1.42, 0);
    this.maw.add(mesh(g => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, cx = Math.cos(a), cy = Math.sin(a); for (let k = 0; k < 7; k++) { const u = k / 6; g.ball(.075 * (1 - u * .7), mix('#ff2f4a', '#ffb02e', u), { x: cx * (.06 + Math.sin(u * 2) * .3), y: cy * (.06 + Math.sin(u * 2) * .3), z: -.12 - u * .4, wig: () => [.12, .12, u, i] }, 8); } } g.ball(.13, '#5a0618', { z: -.1 }, 12); }, M('wa', () => glow({ wiggle: 1, speed: 9 })), true));
    b.add(this.core, this.head, this.maw); this.halo = halo('#6fd8ff', 2.4, { opacity: .4 }); this.halo.position.y = 1; b.add(this.halo); this.open = 0;
  }
  // s: 0 drifting, 1 angry
  tick(dt, { s = 0 }) {
    this.t += dt; const t = this.t, o = this.open = damp(this.open, s ? 1 : 0, 9, dt), f = Math.sin(t * (s ? 16 : 6)) * .75;
    this.wl.rotation.z = f; this.wr.rotation.z = -f; this.body.position.y = .35 + Math.sin(t * 2.2) * .16 - f * .05; this.body.rotation.x = -.25 * o; this.head.scale.setScalar(Math.max(.01, 1 - o)); this.head.position.y = o * 1.4; this.maw.scale.setScalar(Math.max(.01, o * 1.25));
    this.halo.material.color.setRGB(.42 + o * .58, .85 - o * .6, 1 - o * .75); this.skin.emissive.setRGB(.05 + o * .5, .2 - o * .12, .48 - o * .3);
  }
}

// A perfectly ordinary pile of snow, on tiptoe.
export class Sneak extends Critter {
  constructor() {
    super(); const b = this.body;
    this.pile = mesh(g => { g.as(FEEL.matte).ball(.44, '#f4faff', { y: .42, sy: .95 }, 26).ball(.27, '#e2effd', { x: .3, y: .24, z: .1 }, 20).ball(.25, '#ffffff', { x: -.3, y: .22, z: -.04 }, 20).ball(.2, '#f4faff', { x: .05, y: .8, z: .05 }, 18).as(FEEL.wood); g.cyl(.015, .02, .4, '#7a5230', { x: -.2, y: .85, rz: .5 }, 5).cyl(.01, .012, .16, '#7a5230', { x: -.31, y: .97, rz: -.4 }, 5); });
    this.look = mesh(g => { g.rbox(.44, .16, .1, .06, '#2b1a4a', { y: .5, z: -.38 }); for (const s of [-1, 1]) { g.ball(.062, '#c9ff4a', { x: s * .1, y: .5, z: -.42, sz: .5 }, 10).ball(.026, '#1a2a0a', { x: s * .1, y: .5, z: -.455 }, 6); } }, shine());
    this.feet = [-1, 1].map(s => { const m = mesh(g => g.cyl(.045, .045, .2, '#59c93f', { y: .1 }, 8).ball(.12, '#6fe04f', { y: .05, z: -.07, sy: .5, sz: 1.5 }, 10)); m.position.set(s * .17, 0, 0); b.add(m); return m; });
    b.add(this.pile, this.look);
  }
  // s: 0 pretending to be snow, 1 tiptoeing
  tick(dt, { s = 0, v = 0 }) {
    this.t += dt; this.step += dt * (3 + v * 3); const w = s ? 1 : 0, u = this.up = damp(this.up || 0, w, 9, dt), a = Math.sin(this.step * 2);
    this.pile.position.y = this.look.position.y = u * .2 + Math.abs(a) * .05 * u; this.pile.scale.y = 1 - (1 - u) * .12; this.look.visible = u > .3 || this.t % 3 > 2.4;
    this.feet[0].position.y = Math.max(0, a) * .16 * u; this.feet[1].position.y = Math.max(0, -a) * .16 * u; this.feet[0].position.z = -Math.cos(this.step * 2) * .12 * u; this.feet[1].position.z = Math.cos(this.step * 2) * .12 * u;
    for (const f of this.feet) f.visible = u > .15; this.body.rotation.z = a * .07 * u; this.look.rotation.y = Math.sin(this.t * 1.6) * .25;
  }
}
// A floating sea-walnut over the geyser field.
export class Jelly extends Critter {
  constructor() {
    super(); const b = this.body, c = '#ff9ad8', d = '#c060e0';
    b.add(mesh(g => { g.ball(.38, (x, y) => mix(d, c, clamp(y * 1.4, 0, 1)), { y: 1.05, sy: .72 }, 18); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.cap(.025, .7, mix(c, '#fff', .3), { x: Math.cos(a) * .16, y: .62, z: Math.sin(a) * .16 }, 6); } for (const s of [-1, 1]) eye(g, .06, { x: s * .12, y: 1.08, z: -.28 }); }));
  }
  tick(dt, { v = 0 }) { this.t += dt; this.body.position.y = .2 + Math.sin(this.t * 2.4) * .18; this.body.rotation.z = Math.sin(this.t * 1.6) * .12; this.body.scale.y = 1 + Math.sin(this.t * 5) * .06; void v; }
}

// A bright sea-slug that leaves a glowing trail.
export class Nudi extends Critter {
  constructor() {
    super(); const b = this.body, c = '#ff7a3a', d = '#ffe14a';
    b.add(mesh(g => { g.ball(.28, c, { y: .22, sz: 1.5, sy: .7 }, 16).ball(.16, d, { y: .28, z: -.38 }, 12); for (let i = 0; i < 8; i++) g.cone(.04, .22, i % 2 ? d : '#ff4ad0', { x: Math.sin(i) * .16, y: .38, z: -.2 + i * .08 }, 6); for (const s of [-1, 1]) eye(g, .05, { x: s * .08, y: .3, z: -.48 }); }));
  }
  tick(dt, { v = 0 }) { this.t += dt; this.body.position.y = Math.abs(Math.sin(this.t * (3 + v))) * .04; this.body.rotation.z = Math.sin(this.t * 2) * .08; }
}

// Fast, bright, and easily offended.
export class Shrimp extends Critter {
  constructor() {
    super(); const b = this.body, c = '#ff4ad0', d = '#40e0ff';
    b.add(mesh(g => { g.ball(.26, c, { y: .32, sz: 1.3 }, 16).ball(.18, d, { y: .38, z: -.28 }, 12); g.rbox(.42, .08, .08, .03, '#ffe14a', { y: .42, z: -.1 }); for (const s of [-1, 1]) { eye(g, .07, { x: s * .12, y: .46, z: -.34 }); g.cap(.04, .28, d, { x: s * .22, y: .28, z: -.2, rz: s * .8 }, 6); } }));
  }
  tick(dt, { s = 0, v = 0 }) { this.t += dt; this.body.position.y = Math.abs(Math.sin(this.t * (s ? 14 : 5))) * .06; this.body.rotation.x = s ? -.2 : 0; void v; }
}

// Inflates, rolls, looks offended.
export class Urchin extends Critter {
  constructor() {
    super(); const b = this.body;
    b.add(mesh(g => { g.ball(.3, '#3a2048', { y: .32 }, 16); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, y = .18 + (i % 3) * .12; g.cone(.035, .28, i % 2 ? '#ff8a3a' : '#ffd24a', { x: Math.cos(a) * .28, y, z: Math.sin(a) * .28, rx: Math.sin(a), rz: -Math.cos(a) }, 5); } for (const s of [-1, 1]) eye(g, .05, { x: s * .1, y: .36, z: -.26 }); }));
  }
  tick(dt, { s = 0, v = 0 }) { this.t += dt; const u = s ? 1.25 : 1; this.body.scale.setScalar(damp(this.body.scale.x, u, 8, dt)); this.body.rotation.z += dt * v * 2; this.body.position.y = Math.abs(Math.sin(this.t * 3)) * .03; }
}

// An anglerfish alien. Follow the pretty light at your peril.
export class Lantern extends Critter {
  constructor() {
    super(); const b = this.body;
    this.skin = lit({ rim: .8, emissive: '#3a2a88', emissiveIntensity: .5 });
    b.add(mesh(g => { g.ball(.32, '#2a2448', { y: .7, sz: 1.2 }, 16).ball(.2, '#1a1430', { y: .62, z: -.32 }, 12); g.cyl(.02, .02, .5, '#8a80c0', { y: 1.05, z: -.1, rx: -.6 }, 5); g.ball(.1, '#e8ff9a', { y: 1.28, z: -.38, feel: FEEL.lamp }, 10); for (const s of [-1, 1]) eye(g, .06, { x: s * .12, y: .74, z: -.28 }, '#ffe14a', '#201828'); }, this.skin));
    this.maw = mesh(g => { for (let i = 0; i < 6; i++) g.cone(.03, .12, '#fff', { x: -.1 + i * .04, y: .58, z: -.42, rx: Math.PI }, 4); });
    b.add(this.maw); this.open = 0;
  }
  tick(dt, { s = 0 }) { this.t += dt; this.open = damp(this.open, s ? 1 : 0, 9, dt); this.body.position.y = .15 + Math.sin(this.t * 2) * .12; this.maw.scale.y = .3 + this.open; this.skin.emissiveIntensity = .4 + this.open * .6; }
}

export const CRITTERS = { crab: Crab, octo: Octo, slider: Slider, angel: Angel, sneak: Sneak, jelly: Jelly, nudi: Nudi, shrimp: Shrimp, urchin: Urchin, lantern: Lantern };
