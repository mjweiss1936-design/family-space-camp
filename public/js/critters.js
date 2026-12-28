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
    this.t += dt; this.step += dt * (3 + v * 3); const w = s || this.brave ? 1 : 0, u = this.up = damp(this.up || 0, w, 9, dt), a = Math.sin(this.step * 2);
    this.pile.position.y = this.look.position.y = u * .2 + Math.abs(a) * .05 * u; this.pile.scale.y = 1 - (1 - u) * .12; this.look.visible = u > .3 || this.t % 3 > 2.4;
    this.feet[0].position.y = Math.max(0, a) * .16 * u; this.feet[1].position.y = Math.max(0, -a) * .16 * u; this.feet[0].position.z = -Math.cos(this.step * 2) * .12 * u; this.feet[1].position.z = Math.cos(this.step * 2) * .12 * u;
    for (const f of this.feet) f.visible = u > .15; this.body.rotation.z = a * .07 * u; this.look.rotation.y = Math.sin(this.t * 1.6) * .25;
  }
}
// A floating sea-walnut over the geyser field.
export class Jelly extends Critter {
  constructor() {
    super(); const b = this.body, c = '#ff9ad8', d = '#c060e0';
    b.add(mesh(g => { g.ball(.38, (x, y) => mix(d, c, clamp(y * 1.4, 0, 1)), { y: 1.05, sy: .72 }, 18); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.cap(.025, .7, mix(c, '#fff', .3), { x: Math.cos(a) * .16, y: .62, z: Math.sin(a) * .16 }, 6); } for (const s of [-1, 1]) eye(g, .075, { x: s * .13, y: 1.06, z: -.345 }); }));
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
    b.add(mesh(g => { g.ball(.32, '#2a2448', { y: .7, sz: 1.2 }, 16).ball(.2, '#1a1430', { y: .62, z: -.32 }, 12); g.cyl(.02, .02, .5, '#8a80c0', { y: 1.05, z: -.1, rx: -.6 }, 5); g.ball(.1, '#e8ff9a', { y: 1.28, z: -.38, feel: FEEL.lamp }, 10); for (const s of [-1, 1]) eye(g, .085, { x: s * .15, y: .85, z: -.31 }, '#1a1030', '#ffe14a'); }, this.skin));
    this.maw = mesh(g => { for (let i = 0; i < 6; i++) g.cone(.03, .12, '#fff', { x: -.1 + i * .04, y: -.05, z: 0, rx: Math.PI }, 4); }); this.maw.position.set(0, .62, -.5);
    b.add(this.maw); this.open = 0;
  }
  tick(dt, { s = 0 }) { this.t += dt; this.open = damp(this.open, s ? 1 : 0, 9, dt); this.body.position.y = .15 + Math.sin(this.t * 2) * .12; this.maw.scale.y = .3 + this.open; this.skin.emissiveIntensity = .4 + this.open * .6; }
}

// Everything else that would love to come aboard, one kind for each world. They pretend to be part of the landscape and tiptoe when nobody looks.
class Thief extends Critter {
  constructor({ body, eyes: [ey, ez, dx = .12, r = .085, iris, white], feet, fx = .17 }) {
    super(); const b = this.body; this.pile = mesh(body); this.look = mesh(g => { for (const s of [-1, 1]) eye(g, r, { x: s * dx, y: ey, z: ez }, iris, white); });
    this.feet = [-1, 1].map(s => { const m = mesh(g => g.cyl(.045, .045, .2, feet, { y: .1 }, 8).ball(.12, mix(feet, '#ffffff', .15), { y: .05, z: -.07, sy: .5, sz: 1.5 }, 10)); m.position.set(s * fx, 0, 0); b.add(m); return m; }); b.add(this.pile, this.look);
  }
}
Thief.prototype.tick = Sneak.prototype.tick;
const ringOf = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
const SHAPES = {
  // a pufferfish the color of steam
  puff: { eyes: [.62, -.38, .17, .1], feet: '#ffb347', body: g => { g.ball(.44, (x, y) => mix('#fff6e4', '#e8a85a', clamp(y * 1.6, 0, 1)), { y: .5 }, 24); for (let j = 0; j < 4; j++) ringOf(9 - j, (a, i) => { const q = .15 + j * .38, c = Math.cos(q), s = Math.sin(q); g.cone(.032, .17, '#fffaf0', { x: Math.cos(a + j) * c * .47, y: .5 + s * .47, z: Math.sin(a + j) * c * .47, rz: -Math.cos(a + j) * (1.4 - q), rx: Math.sin(a + j) * (1.4 - q) }, 6); }); g.ball(.07, '#c8553a', { y: .44, z: -.43, sz: .5 }, 10); for (const s of [-1, 1]) g.ball(.17, '#ff9a4a', { x: s * .48, y: .5, sx: .5, sy: .8, sz: .3 }, 10); g.ball(.18, '#ff9a4a', { y: .55, z: .5, sx: .25 }, 10); } },
  // a seed pod with a hat of leaves
  pod: { eyes: [.5, -.31, .11], feet: '#c8e04a', body: g => { g.lathe([[0, .08], [.26, .14], [.38, .36], [.34, .62], [.17, .86], [.05, .98], [0, 1]], (x, y) => mix('#1f5a30', '#8ad04a', clamp(y, 0, 1)), {}, 22); ringOf(6, a => g.ball(.2, '#4fae3a', { x: Math.cos(a) * .2, y: 1, z: Math.sin(a) * .2, sy: .16, sx: 1.2, ry: -a, rz: .5 }, 10)); ringOf(7, (a, i) => g.ball(.045, '#e8ff8a', { x: Math.cos(a) * .36, y: .3 + i % 3 * .12, z: Math.sin(a) * .36, feel: FEEL.lamp }, 8)); } },
  // a toadstool that is too tall for its own hat
  shroom: { eyes: [.44, -.2, .1, .075], feet: '#efe2c8', fx: .13, body: g => { g.lathe([[0, .06], [.24, .08], [.19, .3], [.17, .6], [.2, .7]], '#efe2c8', {}, 18).lathe([[0, .6], [.52, .58], [.58, .66], [.46, .86], [.24, 1.02], [0, 1.08]], (x, y) => mix('#5a2a8a', '#c04ab0', clamp(y * 1.4 - .6, 0, 1)), {}, 26); ringOf(8, (a, i) => g.ball(.07, '#ffd86a', { x: Math.cos(a) * (.42 - i % 2 * .18), y: .84 + i % 2 * .12, z: Math.sin(a) * (.42 - i % 2 * .18), sy: .5, feel: FEEL.lamp }, 8)); } },
  // a hermit crab that moved into a crystal
  prism: { eyes: [.36, -.42, .13, .075], feet: '#e8553c', body: g => { g.ball(.3, '#e8553c', { y: .26, z: -.12, sy: .7 }, 16); for (const [x, z, h, w, t] of [[0, .12, 1, .24, 0], [.22, .1, .66, .16, -.35], [-.22, .14, .7, .16, .35], [.05, .34, .6, .15, 0], [-.08, -.04, .55, .13, .1]]) g.cone(w, h, mix('#ff8ae0', '#d8c0ff', h), { x: x - Math.sin(t) * h * .3, y: .26 + h * .5, z, rz: t }, 6); for (const s of [-1, 1]) g.cap(.06, .2, '#e8553c', { x: s * .34, y: .26, z: -.32, rz: s * .7 }, 8).ball(.12, '#ff7a5a', { x: s * .42, y: .36, z: -.42, sz: .6 }, 10); } },
  // a small octopus in a goldfish bowl
  bowl: { eyes: [.6, -.3, .12, .09], feet: '#2f9aa8', body: g => { g.ball(.33, (x, y) => mix('#1f7a90', '#5fd8d0', clamp(y * 1.2, 0, 1)), { y: .58, sy: 1.1 }, 22); g.ring(.4, .05, '#e8f8ff', { y: .34, rx: Math.PI / 2 }, 28).ring(.3, .03, '#e8f8ff', { y: .93, rx: Math.PI / 2 }, 24); ringOf(8, (a, i) => { for (let k = 0; k < 4; k++) g.ball(.075 - k * .012, mix('#5fd8d0', '#1f7a90', k / 3), { x: Math.cos(a) * (.3 + k * .07), y: .26 - k * .05 + (k === 3 ? .04 : 0), z: Math.sin(a) * (.3 + k * .07) }, 8); void i; }); } },
  // a crab inside an old copper kettle
  kettle: { eyes: [.4, -.44, .12, .08], feet: '#d9502a', fx: .2, body: g => { g.as(FEEL.steel).lathe([[0, .1], [.36, .12], [.44, .28], [.42, .5], [.28, .7], [.2, .74], [0, .76]], (x, y) => mix('#7a3a1c', '#e08a4a', clamp(y * 1.4, 0, 1)), {}, 28).cyl(.05, .08, .34, '#c8743a', { x: .5, y: .5, rz: -.8 }, 12).ring(.3, .03, '#5a3420', { y: .74 }, 22, Math.PI).ball(.06, '#3a2418', { y: .8 }, 10).as(null); for (const s of [-1, 1]) g.ball(.13, '#ff7a45', { x: s * .3, y: .24, z: -.42, sz: .7 }, 12); } },
  // a starfish that learned to walk
  star: { eyes: [.66, -.17, .11, .085], feet: '#ff7a3a', fx: .15, body: g => { g.ball(.25, '#ff8a4a', { y: .6, sz: .55 }, 16); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + Math.PI / 2; for (let k = 0; k < 5; k++) g.ball(.16 - k * .022, mix('#ff8a4a', '#ffd06a', k / 5), { x: Math.cos(a) * (.16 + k * .09), y: .6 + Math.sin(a) * (.16 + k * .09), sz: .6 }, 10); g.ball(.03, '#fff0c0', { x: Math.cos(a) * .3, y: .6 + Math.sin(a) * .3, z: -.1 }, 6); } } },
  // a ribbon worm in a stripy sock
  sock: { eyes: [.98, -.2, .09, .08, '#1a1030', '#d8ffe8'], feet: '#6a5ad0', fx: .12, body: g => { for (let i = 0; i < 9; i++) g.ball(.235 - Math.abs(i - 5) * .008, i % 2 ? '#e8e2ff' : '#6a4ae0', { x: Math.sin(i * .7) * .05, y: .2 + i * .1, z: Math.cos(i * .8) * .03, sy: .5 }, 16); g.ball(.2, '#4ad8b8', { y: 1.02 }, 16).ball(.05, '#9affe0', { y: 1.26, feel: FEEL.lamp }, 8).cyl(.012, .012, .12, '#4ad8b8', { y: 1.2 }, 5); } },
  // a pale cuttlefish, floating about like a bedsheet
  ghost: { eyes: [.72, -.27, .12, .09, '#3a1a6a'], feet: '#cfc8ff', fx: .12, body: g => { g.lathe([[.42, .1], [.34, .3], [.31, .55], [.29, .8], [.18, 1], [0, 1.08]], (x, y) => mix('#8a80d8', '#ffffff', clamp(y * 1.3, 0, 1)), {}, 26); ringOf(10, a => g.ball(.075, '#a89cf0', { x: Math.cos(a) * .4, y: .12, z: Math.sin(a) * .4 }, 8)); for (const s of [-1, 1]) g.ball(.13, '#e8e4ff', { x: s * .36, y: .6, sx: .5, sz: .4 }, 10); ringOf(6, a => g.ball(.025, '#b8fff0', { x: Math.cos(a) * .3, y: .92, z: Math.sin(a) * .22, feel: FEEL.lamp }, 6)); } },
};
// ---- more neighbors, so that no two worlds share a kind ----
Object.assign(SHAPES, {
  // a sea bunny: a real kind of slug, very round and very white
  bunny: { eyes: [.42, -.4, .13, .085], feet: '#f4eee6', fx: .15, body: g => { g.as(FEEL.matte).ball(.4, (x, y) => mix('#e6dccf', '#ffffff', clamp(y * 1.6, 0, 1)), { y: .38, sz: 1.2, sy: .9 }, 24); for (let j = 0; j < 3; j++) ringOf(10 - j * 3, (a, i) => { const q = .35 + j * .42; g.ball(i % 3 ? .05 : .026, i % 3 ? '#ffffff' : '#3a3038', { x: Math.cos(a + j) * Math.cos(q) * .41, y: .38 + Math.sin(q) * .38, z: Math.sin(a + j) * Math.cos(q) * .49 }, 6); }); for (const s of [-1, 1]) g.cap(.075, .26, '#ffffff', { x: s * .15, y: .86, z: -.22, rz: s * -.22 }, 10).ball(.078, '#2b2430', { x: s * .19, y: 1.04, z: -.22 }, 10); g.ball(.14, '#ffffff', { y: .42, z: .5 }, 12).as(null).ball(.035, '#ff9ab0', { y: .34, z: -.5 }, 8); } },
  // a pink newt with a crown of feathery gills
  newt: { eyes: [.5, -.4, .17, .06, '#1a1020', '#3a2a40'], feet: '#ff9ab8', fx: .2, body: g => { g.ball(.3, '#ffb0c8', { y: .46, z: -.16, sx: 1.2, sy: .85 }, 20).ball(.26, '#ff9ab8', { y: .34, z: .16, sz: 1.5 }, 18).cone(.17, .6, '#ff8ab0', { y: .34, z: .72, rx: Math.PI / 2 }, 12); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.cap(.03, .24, '#e0356a', { x: s * (.4 + i * .02), y: .52 + i * .1, z: -.04, rz: s * (-1.3 + i * .4) }, 6).ball(.05, '#ff6a9a', { x: s * (.55 - i * .04), y: .55 + i * .17, z: -.04, feel: FEEL.lamp }, 6); g.ring(.09, .012, '#a02a50', { y: .42, z: -.44, rz: Math.PI }, 12, Math.PI); } },
  // a sea horse blown from glass
  horse: { eyes: [1.05, -.2, .1, .06, '#1a3050'], feet: '#8fd8ff', fx: .1, body: g => { g.as(FEEL.wet); for (let i = 0; i < 9; i++) g.ball(.2 - Math.abs(i - 4) * .015, mix('#4aa8e8', '#e8d0ff', i / 8), { x: 0, y: .18 + i * .095, z: Math.sin(i * .55) * .1, sy: .7 }, 14); g.ball(.18, '#e8d0ff', { y: 1.05, z: -.06 }, 16).cap(.06, .2, '#d8b8ff', { y: 1, z: -.32, rx: Math.PI / 2 }, 10); for (let i = 0; i < 5; i++) g.cone(.045, .18, '#ffd0f4', { y: 1.24 - i * .13, z: .08 + i * .035, rx: .8 }, 6); for (const s of [-1, 1]) g.ball(.16, '#c8f0ff', { x: s * .2, y: .62, z: .1, sx: .2, sy: .9 }, 10); g.ring(.13, .04, '#4aa8e8', { y: .2, z: .2, ry: Math.PI / 2 }, 16); } },
});
const kindOf = k => class extends Thief { constructor() { super(SHAPES[k]); } };
// kind: [icon, what everybody calls it]
export const THIEVES = { sneak: ['⛄', 'snow pile'], bunny: ['🐰', 'sea bunny'], puff: ['🐡', 'pufferfish'], pod: ['🌱', 'seed pod'], shroom: ['🍄', 'toadstool'], prism: ['💎', 'crystal crab'], bowl: ['🐙', 'octopus bowl'], kettle: ['🦀', 'kettle crab'], star: ['⭐', 'starfish'], sock: ['🧦', 'sock worm'], ghost: ['👻', 'ghost squid'] };

// A very old turtle who has been guarding the same three riddles for a thousand years
export class Sage extends Critter {
  constructor() {
    super(); const b = this.body; b.scale.setScalar(1.9);
    b.add(mesh(g => { g.dome(.95, (x, y) => mix('#3a4a30', '#8a9a5a', clamp(y * 1.1, 0, 1)), { y: .35, z: .25, sz: 1.15 }, 28); ringOf(7, a => g.ball(.2, '#6a7a40', { x: Math.cos(a) * .55, y: .98, z: .25 + Math.sin(a) * .6, sy: .3 }, 10)); g.ball(.24, '#a8b86a', { y: 1.28, z: .25, sy: .3 }, 12).cyl(.95, .9, .14, '#c8b070', { y: .33, z: .25 }, 28); for (const [x, z] of [[-.7, -.35], [.7, -.35], [-.65, .95], [.65, .95]]) g.ball(.26, '#7a8a5a', { x, y: .16, z, sy: .65, sz: 1.2 }, 12); for (let i = 0; i < 6; i++) g.cap(.02, .16, '#5fae4a', { x: -.4 + i * .16, y: 1.3 + (i % 2) * .05, z: .1 + i * .08, rz: i - 2.5 }, 5); }));
    this.head = new THREE.Group(); this.head.position.set(0, .75, -.75); this.head.add(mesh(g => { g.ball(.36, '#8a9a68', { sz: 1.1 }, 20).cap(.17, .3, '#7a8a5a', { y: -.14, z: .38, rx: 1.1 }, 12); for (const s of [-1, 1]) { eye(g, .1, { x: s * .16, y: .1, z: -.28 }); g.ring(.14, .018, '#ffd86a', { x: s * .16, y: .1, z: -.38, feel: FEEL.steel }, 20).ball(.12, '#f4f4ea', { x: s * .17, y: .3, z: -.24, sy: .35, sz: .5 }, 10); } for (let i = 0; i < 5; i++) g.cone(.07, .42 - Math.abs(i - 2) * .08, '#f4f4ea', { x: (i - 2) * .08, y: -.34, z: -.24, rx: Math.PI }, 6); })); b.add(this.head);
  }
  tick(dt, { s = 0 }) { this.t += dt; const t = this.t; this.head.rotation.set(Math.sin(t * .9) * .08, Math.sin(t * .5) * .3, s ? Math.sin(t * 9) * .2 : 0); this.head.position.y = .75 + Math.sin(t * .8) * .05 + (s ? .15 : 0); this.body.position.y = s ? Math.abs(Math.sin(t * 7)) * .25 : 0; }
}

// Every riddle world has a Wise One of its own
class Elder extends Critter { constructor(body, head, y, z) { super(); this.body.scale.setScalar(1.9); this.body.add(mesh(body)); this.head = new THREE.Group(); this.head.position.set(0, y, z); this.head.add(mesh(head)); this.body.add(this.head); } }
Elder.prototype.tick = Sage.prototype.tick;
const wiseEyes = (g, dx, y, z) => { for (const s of [-1, 1]) { eye(g, .09, { x: s * dx, y, z }); g.ring(.13, .018, '#ffd86a', { x: s * dx, y, z: z - .1, feel: FEEL.steel }, 20).ball(.12, '#f4f4ea', { x: s * dx, y: y + .2, z: z + .02, sy: .35, sz: .5 }, 10); } };
class Walrus extends Elder { constructor() { super(g => { g.ball(.85, (x, y) => mix('#5a4a48', '#a08a80', clamp(y, 0, 1)), { y: .6, z: .45, sz: 1.3, sy: .8 }, 28).ball(.5, '#8a746c', { y: .8, z: -.3 }, 20); for (const s of [-1, 1]) g.ball(.35, '#6a5652', { x: s * .75, y: .16, z: -.1, sy: .25, sz: .8, ry: s * .5 }, 14); g.ring(.52, .1, '#c23a3a', { y: .8, z: -.38, rx: .35 }, 28).rbox(.2, .5, .08, .04, '#c23a3a', { x: .34, y: .5, z: -.85 }); }, g => { g.ball(.42, '#a08a80', {}, 22); for (const s of [-1, 1]) { g.ball(.2, '#c8b4a8', { x: s * .14, y: -.12, z: -.32 }, 16).cone(.06, .5, '#fffbea', { x: s * .16, y: -.46, z: -.36, rx: Math.PI }, 10); for (let i = 0; i < 4; i++) g.cyl(.008, .008, .3, '#f4f4ea', { x: s * .34, y: -.08 - i * .05, z: -.42, rz: s * (1.3 + i * .14) }, 4); } g.ball(.08, '#3a2a2a', { y: .02, z: -.47 }, 10); wiseEyes(g, .17, .16, -.3); }, 1.15, -.5); } }
class Nautilus extends Elder { constructor() { super(g => { for (let i = 0; i < 26; i++) { const a = -.6 + i * .3, r = .72 * Math.pow(.93, i); g.ball(.46 * Math.pow(.945, i), i % 4 < 2 ? '#fff4e0' : '#b0522a', { y: 1 + Math.sin(a) * r * .75, z: .35 + Math.cos(a) * r * .75, sx: .85 }, 14); } ringOf(9, a => g.cap(.05, .3, '#e8c0d8', { x: Math.cos(a) * .22, y: .35 + Math.sin(a) * .08, z: -.45, rx: 1.1 + Math.sin(a) * .5 }, 8)); }, g => { g.ball(.38, '#e8c0d8', { sz: .9 }, 20).ball(.4, '#b0522a', { y: .16, z: .08, sy: .6 }, 18); wiseEyes(g, .19, 0, -.28); for (let i = 0; i < 5; i++) g.cone(.05, .36 - Math.abs(i - 2) * .07, '#f4f4ea', { x: (i - 2) * .08, y: -.36, z: -.26, rx: Math.PI }, 6); }, .75, -.4); } }

export const CRITTERS = { walrus: Walrus, nautil: Nautilus, ...Object.fromEntries(Object.keys(SHAPES).map(k => [k, kindOf(k)])), sage: Sage, crab: Crab, octo: Octo, slider: Slider, angel: Angel, sneak: Sneak, jelly: Jelly, nudi: Nudi, shrimp: Shrimp, urchin: Urchin, lantern: Lantern };
