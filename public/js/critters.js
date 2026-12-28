// The aliens: loosely sea creatures, mostly harmless. Same rules as people: feet at y = 0, facing -z.
// Their bodies are sculpted (clay.js). Every kind is shaped once and shared by all of its kin.
import * as THREE from 'three';
import { Geo, FEEL } from './geo.js';
import { lit, glass, glow, halo } from './mats.js';
import { crystal } from './shine.js';
import { grid } from './human.js';
import { Clay, tube, fan, gem, thorn, around, realEye, lids, cloud, spots, blend } from './clay.js';
import { damp, lerp, smooth, TAU } from './util.js';

const { sin, cos, abs, max, min, PI, atan2, hypot } = Math;
const mats = {}, M = (k, make) => mats[k] ||= make();
const solid = () => M('s', () => lit({ rim: .22, pores: 4.5 })), wavy = () => M('w', () => lit({ wiggle: 1, speed: 3.2, rim: .3, pores: 4.5, side: THREE.DoubleSide })), shine = () => M('g', () => glow());
const kept = {}, kit = (k, f) => kept[k] ||= f();
const geo = (f, wig = false) => { const g = new Geo(wig); f(g); return g.build(); };
const both = f => { f(-1); f(1); }, ringOf = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
// surfaces: slick wet skin, soft fur, dry shell, horn and teeth
const SLICK = [.3, 0, .6, 0], FUR = [.86, 0, .03, 0], SHELL = [.36, 0, .5, 0], HORN = [.28, 0, .5, 0], LAMP = FEEL.lamp;
const up = (a, b, y0, y1) => (x, y) => blend(a, b, smooth(y0, y1, y)); // from a below to b above
// Two eyes set into the clay, with a fold of skin around them. Fill in with eyes() and lidsOf().
function look(c, o) {
  const { r, dx, y, skin, deep = .42, fold = 1.26 } = o, z = o.z ?? c.front(dx, y) + r * deep;
  both(s => c.ball(r * fold, skin, { x: s * dx, y: y + r * .04, z: z + r * .3, k: r * .8 })); both(s => c.cut(r * 1.01, { x: s * dx, y, z, k: r * .12 }, blend(skin, '#2a0c10', .55))); return { turn: .16, ...o, z };
}
const eyes = (g, E) => both(s => realEye(g, E.r, { x: s * E.dx, y: E.y, z: E.z, ry: s * -E.turn }, E));
const lidsOf = E => geo(g => { g.as(E.feel || FEEL.skin); lids(g, E.r, E.dx, E.lid || E.skin, 0); });
const teeth = (g, L, r, h, c = '#fff8e4') => { for (const [x, y, z, d = -1, k = 1] of L) thorn(g, [x, y, z], [x * .1, d, -.12], r * k, h * k, c, { feel: HORN }); };

class Critter {
  constructor() { this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.t = Math.random() * 9; this.step = 0; this.wink = 1 + Math.random() * 3; this.op = 1; }
  piece(g, m = solid(), to = this.body, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; }
  lidded(K, to = this.body) { this.E = K.E; this.lid = this.piece(K.lid, solid(), to, 0, K.E.y, K.E.z); }
  // open: 0 asleep, 1 awake. Everybody blinks now and then
  blink(dt, open = 1) { if ((this.wink -= dt) < 0) this.wink = 1.4 + Math.random() * 4; const shut = this.wink < .13; this.op = damp(this.op, shut ? 0 : open, shut ? 45 : 16, dt); this.lid.rotation.x = lerp(-1.45, this.E.open ?? .95, this.op); }
}

// A crab with a taste for other people's tools.
const crabKit = () => kit('crab', () => {
  const c = new Clay(.07, SHELL), top = (x, y, z) => blend(blend('#ffe2bd', '#e2562a', smooth(.24, .4, y)), '#a5290f', smooth(.45, .6, y) * .5 + spots(x * 9, y * 9, z * 9, .34) * .5), d = '#c9441f';
  c.ball(.35, top, { y: .39, z: .02, sx: 1.16, sy: .6, sz: .86 }).ball(.24, top, { y: .5, z: .06, sx: 1.1, sy: .5 }).ball(.16, '#ffd9b0', { y: .3, z: -.2, sx: 1.4, sy: .7 }); c.bump = (x, y, z) => y > .4 ? (cloud(x * 16, y * 16, z * 16) - .5) * .022 : 0;
  for (const [x, z] of [[.4, -.06], [.42, .06], [.38, .18], [.33, -.17]]) both(s => c.rod([s * x * .88, .42, z], [s * (x + .06), .46, z - .02], .035, .006, '#ffb98a', { k: .03 }));
  both(s => c.rod([s * .12, .5, -.2], [s * .135, .67, -.22], .042, .036, d, { k: .05 }).ball(.095, d, { x: s * .135, y: .73, z: -.2, k: .04 })); both(s => c.cut(.088, { x: s * .135, y: .745, z: -.235, k: .012 }, '#7a2414'));
  c.line([[-.12, .385], [-.06, .352], [0, .342], [.06, .352], [.12, .385]], .014, '#5a160c');
  both(s => c.rod([s * .05, .29, c.front(s * .05, .29)], [s * .035, .22, c.front(s * .05, .27) - .015], .028, .018, '#ffcf9a', { k: .02 }));
  const E = { r: .083, dx: .135, y: .745, z: -.24, turn: .06, lid: d, feel: SHELL, iris: '#3f7a4a', pupil: .5, size: .86 }, body = geo(g => { c.into(g, .025); eyes(g, E); both(s => tube(g, [[s * .06, .46, -.27], [s * .12, .56, -.42], [s * .24, .6, -.52]], u => .011 * (1 - u) + .002, '#ff9a5a', { seg: 5, n: 8 })); });
  const w = new Clay(.05, SHELL), shell = (x, y, z) => blend('#ff7a45', '#a5290f', spots(x * 12, y * 12, z * 12, .3) * .6 + smooth(.2, .05, y) * .3); w.rod([0, 0, 0], [.13, .0, -.07], .05, .06, d).rod([.13, 0, -.07], [.23, .1, -.13], .05, .07, d).ball(.125, shell, { x: .255, y: .17, z: -.15, sx: .92, sy: 1.12, sz: .7 });
  w.rope([[.2, .24, -.16], [.165, .35, -.18], [.2, .45, -.2]], .066, .016, shell, { k: .04 }).rope([[.31, .23, -.16], [.355, .32, -.18], [.28, .42, -.2]], .055, .014, '#ffb98a', { k: .03 }); w.bump = (x, y, z) => (cloud(x * 22, y * 22, z * 22) - .5) * .014;
  const claw = geo(g => { w.into(g, .02); for (const [x, y] of [[.222, .31], [.218, .36], [.305, .3], [.3, .35]]) g.as(HORN).ball(.018, '#fff2d8', { x, y, z: -.185 }, 7); });
  const l = new Clay(.035, SHELL); l.rod([0, 0, 0], [.15, .1, 0], .042, .036, d).rod([.15, .1, 0], [.25, -.04, 0], .036, .024, '#e8703a').rod([.25, -.04, 0], [.27, -.19, 0], .024, .006, '#5a1c10');
  return { body, E, lid: lidsOf(E), claw, leg: geo(g => l.into(g, .02)) };
});
export class Crab extends Critter {
  constructor() {
    super(); const K = crabKit(); this.piece(K.body); this.lidded(K); const claw = s => { const m = this.piece(K.claw, solid(), this.body, s * .29, .37, -.12); m.scale.x = s; return m; }; this.cl = claw(-1); this.cr = claw(1);
    this.legs = []; for (let i = 0; i < 8; i++) { const s = i < 4 ? -1 : 1, m = this.piece(K.leg, solid(), this.body, s * .28, .24, -.08 + (i % 4) * .1); m.scale.x = s; this.legs.push(m); }
  }
  tick(dt, { v = 0, loot = false, s = 0 }) {
    this.t += dt; this.step += dt * (3 + v * 5); const n = min(1, v), up = loot || s === 1; this.blink(dt);
    this.legs.forEach((l, i) => { const a = this.step * 2 + i * 1.9; l.rotation.z = sin(a) * .3 * n; l.rotation.y = cos(a) * .35 * n + (i < 4 ? 1 : -1) * (i % 4 - 1.4) * .26; });
    this.body.position.y = abs(sin(this.step * 2)) * .05 * n + sin(this.t * 2.2) * .006; this.body.rotation.z = sin(this.step) * .1 * n;
    const c = up ? .5 : .05 + max(0, sin(this.t * 6)) * .2; this.cl.rotation.z = damp(this.cl.rotation.z, -c, 10, dt); this.cr.rotation.z = damp(this.cr.rotation.z, c, 10, dt);
  }
}

// Hides, leaps, squirts ink.
const octoKit = () => kit('octo', () => {
  const skin = (x, y, z) => blend(blend('#3a1080', '#8a3be0', smooth(.5, 1.5, y)), '#ff6ac0', spots(x * 5, y * 5, z * 5, .24) * .75 * smooth(.9, 1.25, y) * smooth(-.35, -.05, z)), d = '#5a1fb0', c = new Clay(.18, SLICK);
  c.ball(.5, skin, { y: 1.24, z: .12, sy: 1.12, sz: 1.05, rx: .3 }).ball(.37, skin, { y: .84, z: -.02, sy: .9 }).ball(.4, skin, { y: .5, sy: .45 }); both(s => c.rod([s * .07, 1.24, -.36], [s * .36, 1.36, -.24], .055, .035, d, { k: .09 })); c.bump = (x, y, z) => (cloud(x * 9, y * 9, z * 9) - .5) * .045 * smooth(1.05, 1.35, y);
  both(s => c.rope([[s * .3, .82, -.16], [s * .4, .78, -.2], [s * .44, .7, -.27]], .09, .05, d, { k: .08 }));
  const E = look(c, { r: .15, dx: .205, y: 1.1, skin: d, lid: '#4a1690', feel: SLICK, iris: '#ffc21a', white: '#ffe98a', size: 1.15, slit: 2, turn: .2, open: .72 });
  const mouth = geo(g => { const m = new Clay(.03, SLICK); m.ring(.148, .036, '#7a2a9a').ball(.14, '#30061c', { z: .03, sz: .4 }); m.into(g, .024); g.as(SLICK).ball(.09, '#ff5d8a', { y: -.07, z: -.02, sy: .5 }, 14); const L = []; for (let i = 0; i < 6; i++) { const x = -.1 + i * .04, q = Math.sqrt(.0225 - x * x); L.push([x, q - .012, -.03, -1], [x, -q + .012, -.03, 1, .85]); } teeth(g, L, .021, .085); });
  const arms = geo(g => ringOf(8, (a0, i) => {
    const a = a0 + .2, w = u => [-sin(a) * .16, cos(a) * .16, u, i * 1.3], at = u => { const q = a + sin(u * 4 + i) * .16 * u, r = .16 + u * .82 - max(0, u - .82) * 1.3, y = .5 - sin(u * 2.5) * .46 + u * u * .32 + max(0, u - .8) * .7; return [cos(q) * r, max(.11 * (1 - u * .8), y), sin(q) * r]; };
    const R = u => .135 * (1 - u) ** .8 + .012; tube(g, Array.from({ length: 11 }, (_, k) => at(k / 10)), R, (u, b) => blend(blend('#4a1690', '#8a3be0', u), '#ff9ad0', .12), { seg: 12, n: 26, wig: w, feel: SLICK });
    for (let k = 0; k < 10; k++) { const u = .16 + k * .083, p = at(u), r = R(u); both(s => g.as(SLICK).ball(r * .36, '#ffb8dc', { x: p[0] - sin(a) * s * r * .5, y: p[1] - r * .8, z: p[2] + cos(a) * s * r * .5, sy: .55, wig: () => w(u) }, 7)); }
  }), true);
  return { head: geo(g => c.into(g, .04)), E, eyes: geo(g => eyes(g, E)), lid: lidsOf(E), mouth, arms };
});
export class Octo extends Critter {
  constructor() {
    super(); const K = octoKit(); this.head = this.piece(K.head); this.eyes = this.piece(K.eyes, solid(), this.head); this.lidded(K, this.head); this.jaw = this.piece(K.mouth, solid(), this.head, 0, .79, -.37); this.jaw.rotation.x = -.1;
    this.arms = this.piece(K.arms, wavy()); this.glow = halo('#c44dff', 3, { opacity: .3 }); this.glow.position.y = 1; this.body.add(this.glow);
  }
  // s: 0 hiding (just eyes), 1 leaping, 2 chasing, 3 being zapped
  tick(dt, { s = 0, v = 0 }) {
    this.t += dt; const t = this.t, hide = s === 0; this.body.scale.y = damp(this.body.scale.y, hide ? .34 : s === 1 ? 1.25 : 1 + sin(t * 2.6) * .02, 14, dt); this.body.scale.x = this.body.scale.z = damp(this.body.scale.x, hide ? .85 : s === 1 ? 1.3 : 1, 14, dt);
    this.head.rotation.z = sin(t * 2) * .06 + (s === 3 ? sin(t * 45) * .16 : 0); this.head.rotation.x = sin(t * 1.4) * .05; this.body.position.y = s === 1 ? .35 : sin(t * 3) * .04; this.blink(dt, s === 1 || s === 3 ? 1.3 : 1);
    const m = s === 1 ? 1.7 : s === 3 ? 1.5 : hide ? .2 : .6 + max(0, sin(t * 5)) * .4; this.jaw.scale.y = damp(this.jaw.scale.y, m, 16, dt); this.jaw.scale.x = damp(this.jaw.scale.x, .7 + m * .3, 16, dt); this.glow.material.opacity = hide ? .1 : .28 + (s === 3 ? .4 * sin(t * 40) : 0); void v;
  }
}

// Slides about on its belly, thrilled to meet you.
const sealKit = () => kit('slider', () => {
  const coat = (x, y, z) => blend(blend('#ffffff', '#cfdbe6', smooth(.3, .56, y) * .75), '#7f93a8', spots(x * 7, y * 7, z * 7, .27) * smooth(.38, .5, y) * smooth(-.3, -.05, z) * .8), w = '#f7f9fb', c = new Clay(.16, FUR);
  c.ball(.31, coat, { y: .3, z: .06, sy: .92 }).ball(.29, coat, { y: .28, z: .32, sy: .9 }).ball(.17, coat, { y: .2, z: .6 }).ball(.265, coat, { y: .49, z: -.33, sy: .96 }); both(s => c.ball(.088, w, { x: s * .062, y: .425, z: -.555, sy: .82, k: .05 }).ball(.1, w, { x: s * .15, y: .42, z: -.46, k: .09 })); c.ball(.06, w, { y: .365, z: -.525, k: .05 });
  c.bump = (x, y, z) => (cloud(x * 26, y * 26, z * 13) - .5) * .009; const E = look(c, { r: .079, dx: .122, y: .555, skin: '#eef2f6', lid: '#dfe7ee', feel: FUR, iris: '#2a1710', pupil: .82, size: 1.18, turn: .3, deep: .5, fold: 1.16, open: 1.15 });
  c.line([[0, .435], [0, .4]], .007, '#4a3a40', { k: .008 }).line([[-.1, .392], [-.05, .378], [0, .398], [.05, .378], [.1, .392]], .007, '#4a3a40', { k: .008 }); both(s => c.paint(.05, '#ffc9cf', { x: s * .19, y: .455, z: -.5, k: .06 })); const nz = c.front(0, .47);
  const body = geo(g => {
    c.into(g, .025); eyes(g, E); g.as(FEEL.wet).ball(.037, '#231c22', { y: .478, z: nz + .008, sx: 1.25, sy: .78 }, 14).as(null);
    both(s => { for (let i = 0; i < 4; i++) { const y = .445 - i * .02, x = s * (.085 + i % 2 * .02), z = c.front(x, y); g.as(FEEL.skin).ball(.007, '#5a4a50', { x, y, z }, 5); tube(g, [[x, y, z + .01], [x + s * .1, y + .015 - i * .008, z - .02], [x + s * .2, y - .03 - i * .022, z + .03]], u => .0035 * (1 - u * .8), '#f4f0e8', { seg: 4, n: 6 }); } for (let i = 0; i < 2; i++) g.ball(.007, '#5a4a50', { x: s * (.07 + i * .028), y: .665, z: c.front(s * (.07 + i * .028), .665) }, 5); });
  });
  const f = new Clay(.06, FUR); f.ball(.08, '#e4ebf2', { x: .02, sy: .7 }); for (let i = 0; i < 5; i++) f.rod([.03, 0, -.02 + i * .012], [.25 - i * .018, -.03, -.09 + i * .055], .045, .019, up('#c3d0dd', '#f0f4f8', -.04, .03), { k: .055 });
  const fin = geo(g => { f.into(g, .019); for (let i = 0; i < 5; i++) g.as(HORN).ball(.011, '#6a5a60', { x: .262 - i * .018, y: -.028, z: -.095 + i * .058, sx: 1.6 }, 6); }), h = new Clay(.05, FUR); both(s => { h.rod([0, 0, -.04], [s * .06, 0, .06], .07, .05, '#e4ebf2'); for (let i = 0; i < 4; i++) h.rod([s * .05, 0, .04], [s * (.05 + i * .045), -.01, .27 - i * .03], .04, .016, '#d3dee8', { k: .04 }); });
  return { body, E, lid: lidsOf(E), fin, tail: geo(g => h.into(g, .02)) };
});
export class Slider extends Critter {
  constructor() { super(); const K = sealKit(); this.piece(K.body); this.lidded(K); this.fl = this.piece(K.fin, solid(), this.body, -.23, .15, -.05); this.fl.scale.x = -1; this.fr = this.piece(K.fin, solid(), this.body, .23, .15, -.05); this.tail = this.piece(K.tail, solid(), this.body, 0, .17, .7); }
  tick(dt, { v = 0 }) {
    this.t += dt; const t = this.t, f = sin(t * (4 + v * 1.4)); this.blink(dt); this.fl.rotation.z = .1 + f * .4; this.fr.rotation.z = -.1 - f * .4; this.tail.rotation.y = sin(t * 5) * .4; this.tail.rotation.x = f * .2;
    this.body.position.y = abs(f) * .04; this.body.rotation.z = sin(t * 2.3) * .09; this.body.rotation.x = v > 1 ? .04 : sin(t * 1.7) * .08;
  }
}

// So pretty. Then the head opens.
const angelKit = () => kit('angel', () => {
  const c = new Clay(.14); c.ball(.21, '#dff6ff', { y: 1.08, sy: 1.1 }).ball(.17, '#bfeaff', { y: .86, sy: 1.3 }).rod([0, .8, 0], [0, .32, .06], .13, .012, '#8fd6ff'); const h = new Clay(.06); h.ball(.17, '#eafaff', { y: 1.42, sy: .95 }).ball(.1, '#eafaff', { y: 1.28 }); both(s => h.rope([[s * .07, 1.53, 0], [s * .12, 1.64, -.02], [s * .19, 1.71, -.05]], .055, .014, '#ffb38a', { k: .05 })); h.line([[-.045, 1.375], [0, 1.355], [.045, 1.375]], .008, '#4a6a9a');
  return {
    core: geo(g => c.into(g, .03)), head: geo(g => { h.into(g, .024); both(s => g.as(FEEL.wet).ball(.036, '#141c38', { x: s * .07, y: 1.44, z: -.145 }, 14).as(LAMP).ball(.01, '#ffffff', { x: s * .07 + .01, y: 1.455, z: -.178 }, 6)); }),
    organ: geo(g => { g.as(LAMP); g.ball(.09, '#ff6a4a', { y: 1.1, sy: 1.3 }, 14).ball(.065, '#ffb03a', { y: .94, x: .03, sy: 1.5 }, 12); tube(g, [[0, 1.3, 0], [.03, 1.1, 0], [-.03, .86, 0], [0, .52, .03]], u => .022 - u * .012, '#ff8a5a', { seg: 7, n: 14, feel: LAMP }); }),
    wing: geo(g => fan(g, -.95, .75, u => .34 + sin(u * PI) * .3, (u, v, w) => blend('#ffffff', '#62c8ff', v * .8 + w * .1), { rx: -PI / 2 + .25 }, { ribs: 6, fold: .012, cup: .06, rows: 6 })),
    maw: geo(g => { ringOf(6, (a, i) => { const at = u => [cos(a) * (.05 + sin(u * 2.4) * .3), sin(a) * (.05 + sin(u * 2.4) * .3), -.08 - u * .46], w = u => [.12, .12, u, i]; tube(g, [0, .2, .4, .6, .8, 1].map(at), u => .072 * (1 - u) ** .7 + .008, u => blend('#ff2f4a', '#ffb02e', u), { seg: 9, n: 14, wig: w, feel: LAMP }); for (let k = 1; k < 6; k++) { const p = at(k / 6); g.ball(.02, '#ffe0a0', { x: p[0] * .86, y: p[1] * .86, z: p[2] - .01, wig: () => w(k / 6), feel: LAMP }, 6); } }); g.ball(.12, '#5a0618', { z: -.06, feel: LAMP }, 14); }, true),
  };
});
export class Angel extends Critter {
  constructor() {
    super(); const K = angelKit(), b = this.body; this.skin = lit({ rim: 1.3, feel: [.14, 0, .9, 0], transparent: true, opacity: .62, emissive: '#3a7ab8', emissiveIntensity: .55, side: THREE.DoubleSide });
    this.organ = this.piece(K.organ, shine()); this.core = this.piece(K.core, this.skin); this.head = this.piece(K.head, this.skin); const wing = s => { const m = this.piece(K.wing, this.skin, b, s * .13, 1.1, .02); m.scale.x = s; return m; }; this.wl = wing(-1); this.wr = wing(1);
    this.maw = this.piece(K.maw, M('wa', () => glow({ wiggle: 1, speed: 9 })), b, 0, 1.42, 0); this.halo = halo('#6fd8ff', 2.4, { opacity: .32 }); this.halo.position.y = 1; b.add(this.halo); this.open = 0;
  }
  // s: 0 drifting, 1 angry
  tick(dt, { s = 0 }) {
    this.t += dt; const t = this.t, o = this.open = damp(this.open, s ? 1 : 0, 9, dt), f = sin(t * (s ? 16 : 6)) * .75;
    this.wl.rotation.z = f; this.wr.rotation.z = -f; this.body.position.y = .35 + sin(t * 2.2) * .16 - f * .05; this.body.rotation.x = -.25 * o; this.head.scale.setScalar(max(.01, 1 - o)); this.head.position.y = o * 1.4; this.maw.scale.setScalar(max(.01, o * 1.25));
    this.halo.material.color.setRGB(.42 + o * .58, .85 - o * .6, 1 - o * .75); this.skin.emissive.setRGB(.05 + o * .5, .2 - o * .12, .48 - o * .3);
  }
}

// A floating sea-walnut over the geyser field.
const jellyKit = () => kit('jelly', () => {
  const E = { r: .082, dx: .125, y: 1.05, z: -.27, turn: .2, lid: '#e070c8', iris: '#5a2a9a', pupil: .5, size: .9, feel: SLICK };
  return {
    E, lid: lidsOf(E), bell: geo(g => { g.feel = SLICK; g.add(grid((u, v) => { const a = u * TAU, q = v * 1.95, k = max(0, v - .55) / .45, r = sin(q) * .39 * (1 + .05 * cos(a * 8) * k); return [cos(a) * r, 1.0 + cos(q) * .33 - k * k * .05 * (1 - cos(a * 8)), sin(a) * r]; }, 48, 18, true), (x, y, z) => blend(blend('#c04ae0', '#ffa8dc', smooth(.9, 1.3, y)), '#fff0fa', .55 * smooth(.6, 1, cos(atan2(z, x) * 8)) * smooth(1.33, 1.1, y))); }),
    // the face and the frilly middle, seen through the bell
    face: geo(g => { eyes(g, E); const m = new Clay(.05, SLICK); m.ball(.2, '#ff7ac4', { y: 1.03, z: -.02, sy: .8 }).both(s => m.ball(.1, '#ff8ad0', { x: s * .125, y: 1.05, z: -.21, k: .06 })); both(s => m.cut(.083, { x: s * .125, y: 1.05, z: -.27, k: .01 }, '#a03080')); m.line([[-.05, .95], [0, .925], [.05, .95]], .012, '#7a1a5a'); m.into(g, .025); }),
    arms: geo(g => { ringOf(5, (a, i) => { const w = u => [cos(a) * .1, sin(a) * .1, u, i * 1.7]; tube(g, [0, .25, .5, .75, 1].map(u => [cos(a + u) * (.09 + u * .05), .92 - u * .62, sin(a + u) * (.09 + u * .05)]), u => .05 * (1 - u * .75) * (1 + .4 * sin(u * 26)), u => blend('#ffb8e4', '#ff6ac0', u), { seg: 8, n: 26, wig: w, feel: SLICK }); }); ringOf(14, (a, i) => tube(g, [[cos(a) * .36, .9, sin(a) * .36], [cos(a) * .39, .65, sin(a) * .39], [cos(a + .2) * .34, .3 + i % 3 * .07, sin(a + .2) * .34]], u => .011 * (1 - u * .6), u => blend('#e08aff', '#ffffff', u), { seg: 5, n: 12, wig: u => [cos(a) * .16, sin(a) * .16, u, i], feel: SLICK })); }, true),
  };
});
export class Jelly extends Critter {
  constructor() { super(); const K = jellyKit(); this.piece(K.face); this.lidded(K); this.arms = this.piece(K.arms, wavy()); this.bell = this.piece(K.bell, M('jb', () => lit({ rim: 1.1, transparent: true, opacity: .5, emissive: '#7a2a8a', emissiveIntensity: .35, side: THREE.DoubleSide, depthWrite: false }))); this.bell.renderOrder = 3; }
  tick(dt, { v = 0 }) { this.t += dt; const p = sin(this.t * 3.2), q = max(0, p); this.blink(dt); this.body.position.y = .2 + sin(this.t * 3.2 - .9) * .12 + sin(this.t * .9) * .06; this.body.rotation.z = sin(this.t * 1.6) * .12; this.bell.scale.set(1.04 - q * .14, .97 + q * .12, 1.04 - q * .14); this.arms.scale.y = 1 + p * .06; void v; }
}

// A bright sea-slug that leaves a glowing trail.
const nudiKit = () => kit('nudi', () => {
  const c = new Clay(.1, SLICK), sk = (x, y, z) => blend(blend('#ffd23a', '#ff6a2a', smooth(.08, .3, y)), '#b81a78', smooth(.06, .02, abs(x)) * smooth(.24, .34, y) * .8); c.rope([[0, .17, -.4], [0, .2, -.15], [0, .19, .15], [0, .11, .52]], .15, .035, sk).ball(.15, sk, { y: .25, z: -.4 }); for (let i = 0; i < 14; i++) both(s => c.ball(.05, '#ffe89a', { x: s * (.155 - i * .0085 + .018 * sin(i * 2.4)), y: .05 + .02 * sin(i * 1.9), z: -.4 + i * .062, sy: .5, k: .05 }));
  const E = look(c, { r: .058, dx: .078, y: .305, skin: '#ff8a3a', feel: SLICK, iris: '#2a8a9a', pupil: .5, size: .92, turn: .25 }); c.line([[-.05, .2], [0, .183], [.05, .2]], .009, '#8a1a3a');
  return { E, lid: lidsOf(E), body: geo(g => { c.into(g, .02); eyes(g, E); }), frill: geo(g => {
    for (let i = 0; i < 26; i++) { const z = -.2 + i / 26 * .62, s = i % 2 ? 1 : -1, x = s * (.05 + i % 3 * .04), y = .3 - abs(x) * .4 - max(0, z) * .2, l = .2 + i % 4 * .03; tube(g, [[x, y - .03, z], [x * 1.7, y + l * .6, z + .03], [x * 2, y + l, z + .1]], u => .024 * (1 - u * .6) + .006 * sin(u * PI), u => u > .72 ? '#8ffcff' : blend('#ff4ad0', '#ffb03a', u * 1.3), { seg: 7, n: 8, wig: u => [.12, .06, u, i], feel: SLICK }); }
    both(s => tube(g, [[s * .05, .36, -.38], [s * .08, .48, -.42], [s * .11, .56, -.47]], u => .021 * (1 + .25 * sin(u * 34)) * (1 - u * .5), u => blend('#ffe14a', '#ff4ad0', u), { seg: 8, n: 22, wig: u => [.1, .06, u, s], feel: SLICK }));
  }, true) };
});
export class Nudi extends Critter {
  constructor() { super(); const K = nudiKit(); this.piece(K.body); this.lidded(K); this.piece(K.frill, wavy()); }
  tick(dt, { v = 0 }) { this.t += dt; this.blink(dt); const w = sin(this.t * (3 + v)); this.body.position.y = max(0, w) * .02; this.body.scale.z = 1 + w * .06; this.body.scale.y = 1 - w * .05; this.body.rotation.y = sin(this.t * 1.7) * .1; }
}

// Fast, bright, and easily offended: a peacock mantis shrimp.
const shrimpKit = () => kit('shrimp', () => {
  const c = new Clay(.05, SHELL), sk = (x, y, z) => { const s = z * 11; return blend(blend('#ff9a3a', blend('#0fa890', '#2a6ae0', smooth(-.1, .4, z)), smooth(.2, .34, y)), '#ff4a5a', smooth(.75, 1, cos(s * TAU)) * smooth(0, .1, z) * .8); };
  c.ball(.17, sk, { y: .36, z: -.18, sz: 1.35 }).rope([[0, .33, 0], [0, .33, .18], [0, .3, .36], [0, .24, .5]], .165, .12, sk).both(s => c.rod([s * .06, .45, -.34], [s * .11, .53, -.4], .034, .03, '#12c0a0', { k: .04 })); c.bump = (x, y, z) => z > .02 && z < .5 ? .014 * cos(z * 11 * TAU) : 0;
  c.line([[-.045, .335], [0, .32], [.045, .335]], .009, '#0a3a4a'); const E = { r: .075, dx: .12, y: .565, z: -.42, turn: .22, lid: '#0f9a88', feel: SHELL, iris: '#c04ae0', white: '#ffd0f0', slit: 2, size: 1.1, open: .8 };
  const k = new Clay(.04, SHELL); k.rod([0, 0, 0], [.07, -.1, -.1], .038, .034, '#0fa890').rod([.07, -.1, -.1], [.06, .04, -.22], .034, .04, '#2a6ae0').ball(.068, '#ff5a3a', { x: .06, y: .05, z: -.24, sy: 1.15 }).rod([.06, .1, -.24], [.06, .17, -.2], .03, .008, '#ffe0c0');
  return { E, lid: lidsOf(E), club: geo(g => k.into(g, .019)), body: geo(g => { c.into(g, .022); eyes(g, E); for (let i = 0; i < 5; i++) both(s => tube(g, [[s * .1, .26, -.12 + i * .11], [s * .24, .22, -.13 + i * .11], [s * .25, .0, -.15 + i * .11]], u => .024 * (1 - u * .8), u => blend('#ff9a3a', '#c02a4a', u), { seg: 6, n: 8, feel: SHELL })); }), fins: geo(g => {
    both(s => { fan(g, s > 0 ? -.35 : PI + .35, s > 0 ? .5 : PI - .5, .2, (u, v) => blend('#ff7a2a', '#ffe14a', v), { x: s * .08, y: .4, z: -.36, ry: s * .75 }, { ribs: 3, wig: (u, v) => [0, .1, v, s] }); tube(g, [[s * .04, .42, -.38], [s * .12, .6, -.62], [s * .3, .7, -.74]], u => .008 * (1 - u * .7), '#ff5a8a', { seg: 5, n: 12, wig: u => [.14, .1, u, s] }); });
    for (let i = -2; i < 3; i++) fan(g, -.24, .24, i ? .26 : .22, (u, v) => blend(blend('#0fa890', '#2a4ae0', v), '#ff4ad0', smooth(.8, .95, v)), { x: i * .055, y: .22, z: .5, rx: 0, ry: -PI / 2 + i * .42, rz: PI / 2 - PI / 2 }, { ribs: 2, wig: (u, v) => [.04, .02, v, i] });
  }, true) };
});
export class Shrimp extends Critter {
  constructor() { super(); const K = shrimpKit(); this.piece(K.body); this.lidded(K); this.piece(K.fins, wavy()); this.arms = [-1, 1].map(s => { const m = this.piece(K.club, solid(), this.body, s * .1, .32, -.26); m.scale.x = s; return m; }); }
  tick(dt, { s = 0, v = 0 }) { this.t += dt; this.blink(dt); this.body.position.y = abs(sin(this.t * (s ? 14 : 5))) * .05; this.body.rotation.x = damp(this.body.rotation.x, s ? .22 : 0, 8, dt); this.arms.forEach((a, i) => { a.rotation.x = s ? sin(this.t * 22 + i * PI) * .8 : sin(this.t * 2 + i) * .12; }); void v; }
}

// Inflates, rolls, looks offended.
const urchinKit = () => kit('urchin', () => {
  const c = new Clay(.08, SLICK); c.ball(.27, (x, y, z) => blend('#4a2260', '#7a3a8a', cloud(x * 8, y * 8, z * 8)), { y: .34, sy: .92 }).ball(.17, '#d88ab0', { y: .33, z: -.14, sx: 1.15, sy: .85 }); const E = look(c, { r: .068, dx: .088, y: .375, skin: '#c87aa4', feel: SLICK, iris: '#e07a1a', pupil: .5, size: .88, open: .72 }); c.line([[-.055, .262], [0, .278], [.055, .262]], .011, '#5a1a3a');
  return { E, lid: lidsOf(E), body: geo(g => { c.into(g, .023); eyes(g, E); around(110).forEach(([x, y, z], i) => { if (z < -.68 && abs(y) < .62) return; const p = c.hit(x, y, z, [0, .34, 0]), l = y < -.75 ? .09 : .2 + i % 3 * .06; thorn(g, p, [x, y, z], .021, l, u => blend(blend('#3a1a50', '#ff7a2a', u * 1.2), '#ffe89a', smooth(.7, 1, u)), { feel: SHELL, seg: 5, n: 3 }); }); }) };
});
export class Urchin extends Critter {
  constructor() { super(); const K = urchinKit(); this.piece(K.body); this.lidded(K); }
  tick(dt, { s = 0, v = 0 }) { this.t += dt; this.blink(dt); const u = s ? 1.25 : 1 + sin(this.t * 2) * .02; this.body.scale.setScalar(damp(this.body.scale.x, u, 8, dt)); this.body.rotation.z += dt * v * 2; this.body.position.y = abs(sin(this.t * 3)) * .03; }
}

// An anglerfish alien. Follow the pretty light at your peril.
const lanternKit = () => kit('lantern', () => {
  const sk = (x, y, z) => blend(blend('#5a4a90', '#241c4a', smooth(.5, .85, y)), '#6ab8d8', spots(x * 8, y * 8, z * 8, .2) * .5), c = new Clay(.12, SLICK);
  c.ball(.31, sk, { y: .74, z: .02, sz: 1.12 }).ball(.23, sk, { y: .78, z: -.2, sx: 1.15 }).rod([0, .74, .2], [0, .76, .55], .2, .05, sk); c.cut(.23, { y: .555, z: -.36, sx: 1.15, sy: .75, sz: 1.1, k: .05 }, '#7a1a4a'); c.bump = (x, y, z) => (cloud(x * 14, y * 14, z * 14) - .5) * .02;
  const E = look(c, { r: .092, dx: .15, y: .86, skin: '#4a3c80', feel: SLICK, iris: '#ffd84a', white: '#e8f4c8', pupil: .42, size: .95, turn: .28, open: .85 }), j = new Clay(.07, SLICK); j.ball(.25, up('#6a5aa8', '#a03a6a', -.02, .06), { y: 0, z: -.2, sx: 1.05, sy: .4, sz: .95 }).cut(.2, { y: .1, z: -.22, sx: 1.05, sy: .55 }, '#8a2050');
  const L = [], l = []; for (let i = 0; i < 9; i++) { const a = -1.25 + i * .3125; L.push([sin(a) * .215, .665 + cos(a) * .0, -.2 - cos(a) * .2, -1, 1 + (i % 2) * .5]); l.push([sin(a) * .2, .03, -.2 - cos(a) * .195, 1, i % 2 ? .7 : 1.4]); }
  return { E, lid: lidsOf(E), body: geo(g => { c.into(g, .027); eyes(g, E); teeth(g, L, .018, .085, '#f4ffe8'); for (let i = 0; i < 6; i++) both(s => { const p = c.hit(s, .1 - i * .02, 0, [0, .72, -.08 + i * .1]); g.as(LAMP).ball(.016, '#7af0ff', { x: p[0], y: p[1], z: p[2] }, 7); }); }), jaw: geo(g => { j.into(g, .024); teeth(g, l, .018, .085, '#f4ffe8'); }), fins: geo(g => {
    both(s => fan(g, s > 0 ? -.8 : PI + .8, s > 0 ? .6 : PI - .6, .24, (u, v) => blend('#4a3c80', '#5ad0e0', v * .8), { x: s * .27, y: .68, z: .1, ry: s * -.7 }, { ribs: 5, wig: (u, v) => [.1, .1, v, s] })); fan(g, -.9, .9, .3, (u, v) => blend('#4a3c80', '#5ad0e0', v * .8), { y: .76, z: .5, ry: -PI / 2 }, { ribs: 6, wig: (u, v) => [.16, 0, v, 1] }); fan(g, .5, 1.9, .2, (u, v) => blend('#3a2e68', '#5ad0e0', v * .6), { y: .98, z: .12, ry: -PI / 2 }, { ribs: 6, wig: (u, v) => [.08, 0, v, 2] });
    const w = u => [.16, .04, u, 0]; tube(g, [[0, 1.0, -.12], [0, 1.26, -.16], [0, 1.4, -.38], [0, 1.3, -.56]], u => .02 * (1 - u * .5), '#6a5aa8', { seg: 7, n: 16, wig: w }); g.ball(.075, '#f0ffb0', { y: 1.25, z: -.58, feel: LAMP, wig: () => w(1) }, 14); ringOf(5, (a, i) => tube(g, [[0, 1.22, -.58], [cos(a) * .06, 1.14, -.58 + sin(a) * .06], [cos(a) * .05, 1.07, -.58 + sin(a) * .05]], u => .01 * (1 - u * .7), '#d8ff8a', { seg: 5, n: 5, feel: LAMP, wig: () => w(1) }));
  }, true) };
});
export class Lantern extends Critter {
  constructor() { super(); const K = lanternKit(); this.skin = lit({ rim: .6, pores: 4.5, emissive: '#2a1a68', emissiveIntensity: .4 }); this.piece(K.body, this.skin); this.lidded(K); this.maw = this.piece(K.jaw, this.skin, this.body, 0, .585, -.02); this.piece(K.fins, wavy()); this.gl = halo('#e8ff9a', .9, { opacity: .55 }); this.gl.position.set(0, 1.25, -.58); this.body.add(this.gl); this.open = 0; }
  tick(dt, { s = 0 }) { this.t += dt; this.blink(dt, s ? 1.25 : 1); this.open = damp(this.open, s ? 1 : 0, 9, dt); this.body.position.y = .15 + sin(this.t * 2) * .12; this.body.rotation.y = sin(this.t * 1.3) * .08; this.maw.rotation.x = .06 + sin(this.t * 2.6) * .04 + this.open * .45; this.skin.emissiveIntensity = .3 + this.open * .6; }
}

/* ---- Those who would love to come aboard, one kind for each world. They pretend to be part of the landscape and tiptoe when nobody looks ---- */
const footOf = c => kit('foot' + c, () => { const f = new Clay(.04, SLICK), d = blend(c, '#000000', .25); f.rod([0, .26, .01], [0, .07, .015], .042, .036, c).ball(.05, c, { y: .045, z: .03 }).ball(.1, d, { y: .024, z: -.075, sy: .26, sz: 1.1, k: .03 }); for (const a of [-.55, 0, .55]) f.rod([sin(a) * .03, .05, -.01], [sin(a) * .19, .026, -.03 - cos(a) * .17], .034, .027, c, { k: .025 }); return geo(g => { f.into(g, .017); for (const a of [-.55, 0, .55]) g.as(HORN).ball(.013, '#f4ead0', { x: sin(a) * .205, y: .03, z: -.045 - cos(a) * .18, sz: 1.4 }, 6); }); });
class Thief extends Critter {
  constructor(name, make) {
    super(); const K = kit('t_' + name, make); this.pile = new THREE.Group(); this.body.add(this.pile); const top = this.pile; this.pile = new THREE.Group(); this.pile.position.y = K.dy || 0; top.add(this.pile); this.piece(K.body, solid(), this.pile); if (K.fins) this.piece(K.fins, wavy(), this.pile); if (K.more) { const m = this.piece(K.more[0], K.more[1](), this.pile); m.renderOrder = K.more[2] || 0; } this.lidded(K, this.pile); this.pile = top;
    this.feet = [-1, 1].map(s => K.foot ? this.piece(footOf(K.foot), solid(), this.body, s * (K.fx || .17)) : new THREE.Group()); this.op = 0;
  }
  // s: 0 pretending to be part of the landscape, 1 tiptoeing
  tick(dt, { s = 0, v = 0 }) {
    this.t += dt; this.step += dt * (3 + v * 3); const w = s || this.brave ? 1 : 0, u = this.up = damp(this.up || 0, w, 9, dt), a = sin(this.step * 2), [l, r] = this.feet; this.blink(dt, u > .3 ? 1 : this.t % 3 > 2.4 ? .75 : 0);
    this.pile.position.y = u * .2 + abs(a) * .05 * u; this.pile.scale.y = (1 - (1 - u) * .12) * (1 + sin(this.t * 2.4) * .012); this.pile.rotation.y = sin(this.t * 1.6) * .12 * u; this.body.rotation.z = a * .07 * u;
    l.position.y = max(0, a) * .16 * u; r.position.y = max(0, -a) * .16 * u; l.position.z = -cos(this.step * 2) * .12 * u; r.position.z = -l.position.z; l.rotation.x = max(0, a) * .5 * u; r.rotation.x = max(0, -a) * .5 * u; l.visible = r.visible = u > .15;
  }
}
const done = (c, h, E, more, rest = {}) => ({ E, lid: lidsOf(E), body: geo(g => { c.into(g, h); eyes(g, E); more?.(g); }), ...rest });
const smile = (c, y, w, col, r = .013, up = .5) => c.line([-1, -.5, 0, .5, 1].map(u => [u * w, y + u * u * w * up]), r, col);
const SHAPES = {
  // a perfectly ordinary pile of snow, on tiptoe. Somebody green lives in it
  sneak() {
    const c = new Clay(.14, FEEL.matte), w = (x, y, z) => blend('#c4d8ee', '#ffffff', smooth(0, .5, y) * .8 + cloud(x * 5, y * 5, z * 5) * .3); c.ball(.42, w, { y: .4, sy: .92 }).ball(.27, w, { x: .28, y: .2, z: .1 }).ball(.25, w, { x: -.29, y: .19, z: -.04 }).ball(.22, w, { x: .04, y: .78, z: .05 }).ball(.12, w, { x: -.04, y: .98, z: .08 }); c.bump = (x, y, z) => (cloud(x * 7, y * 7, z * 7) - .5) * .05 + (cloud(x * 23, y * 23, z * 23) - .5) * .014;
    c.cut(.2, { y: .5, z: -.42, sx: 1.25, sy: .68, k: .05 }, '#24324a').ball(.17, '#4f9a3a', { y: .47, z: -.24, sx: 1.2, k: .01, feel: SLICK }); const E = look(c, { r: .072, dx: .095, y: .525, skin: '#5fae45', feel: SLICK, iris: '#d8e02a', slit: 1, size: 1.05 });
    return done(c, .027, E, g => { tube(g, [[-.12, .8, .02], [-.26, .98, 0], [-.4, 1.12, -.04]], u => .02 * (1 - u * .6), '#5a3c26', { seg: 7, n: 8, feel: FEEL.matte }); tube(g, [[-.27, .99, 0], [-.27, 1.09, -.03], [-.31, 1.16, -.05]], u => .012 * (1 - u * .6), '#6a4a30', { seg: 6, n: 5, feel: FEEL.matte }); for (let i = 0; i < 6; i++) { const x = -.17 + i * .068; thorn(g, [x, .625 - abs(x) * .28, -.375 + abs(x) * .25], [0, -1, 0], .016, .06 + i % 3 * .025, '#dff4ff', { feel: FEEL.wet }); } }, { foot: '#5fae45' });
  },
  // a sea bunny: a real kind of slug, very round and very white
  bunny() {
    const c = new Clay(.14, FUR), w = (x, y, z) => blend(blend('#e4d6c6', '#fffdf8', smooth(.05, .4, y)), '#3a2c30', spots(x * 6.5, y * 6.5, z * 6.5, .15) * .92); c.ball(.38, w, { y: .37, z: .06, sz: 1.18, sy: .92 }).ball(.27, w, { y: .4, z: -.24 }); c.bump = (x, y, z) => (cloud(x * 21, y * 21, z * 21) - .45) * .034 * smooth(-.34, -.12, z) + (cloud(x * 40, y * 40, z * 40) - .5) * .012;
    both(s => c.rope([[s * .12, .62, -.2], [s * .17, .82, -.21], [s * .23, .99, -.19]], .078, .062, (x, y) => blend('#fffdf8', '#2b2226', smooth(.84, .95, y)), { k: .05 })); both(s => c.ball(.075, '#fffdf8', { x: s * .055, y: .33, z: -.47, k: .05 })); const E = look(c, { r: .08, dx: .13, y: .45, skin: '#fbf4ea', feel: FUR, iris: '#5a3420', pupil: .62, size: 1.05, turn: .25, open: 1.1 }); smile(c, .305, .055, '#7a4a50', .008);
    return done(c, .024, E, g => g.as(FEEL.wet).ball(.03, '#ff8fa8', { y: .38, z: c.front(0, .38), sx: 1.25, sy: .8 }, 12), { foot: '#f1e4d6', fx: .15, fins: geo(g => ringOf(8, (a, i) => tube(g, [[0, .55, .4], [cos(a) * .1, .68, .42 + sin(a) * .09], [cos(a) * .17, .76, .43 + sin(a) * .15]], u => .028 * (1 - u * .6) * (1 + .3 * sin(u * 30)), u => blend('#fffdf8', '#e8a8a0', u), { seg: 7, n: 16, wig: u => [.08, .08, u, i], feel: FUR })), true) });
  },
  // a pufferfish the color of steam
  puff() {
    const c = new Clay(.12, SLICK), w = (x, y, z) => blend(blend('#fffaf0', '#d99a4a', smooth(.42, .72, y)), '#6a3a1a', spots(x * 7, y * 7, z * 7, .3) * smooth(.55, .7, y) * .85); c.ball(.42, w, { y: .5, sz: 1.04 }).ball(.2, w, { y: .47, z: -.3 }); both(s => c.ball(.11, w, { x: s * .17, y: .41, z: -.33 }));
    const E = look(c, { r: .1, dx: .185, y: .655, skin: '#d99a4a', feel: SLICK, iris: '#1f8a8a', pupil: .46, size: .9, turn: .3 }), z = c.front(0, .465); c.ring(.062, .03, '#e08a70', { y: .465, z: z + .012, k: .03 }).cut(.05, { y: .465, z: z - .01, k: .015 }, '#4a1220');
    return done(c, .027, E, g => { both(s => g.as(HORN).rbox(.034, .034, .02, .008, '#fffbee', { x: s * .018, y: .494, z: z + .0 })); around(84).forEach(([x, y, q]) => { if (q < -.62 && y > -.45 && y < .75) return; const p = c.hit(x, y, q, [0, .5, 0]); thorn(g, p, [x, y, q], .019, .1, u => blend(y > .1 ? '#d99a4a' : '#fff4dc', '#ffffff', u), { seg: 5, n: 3 }); }); }, { foot: '#f0a040', fins: geo(g => { const f = (u, v, w) => blend(blend('#e8903a', '#ffd88a', v), '#a84a1a', max(0, w) * .3); both(s => fan(g, s > 0 ? -.8 : PI + .8, s > 0 ? .8 : PI - .8, .26, f, { x: s * .4, y: .5, z: 0, ry: s * -.55 }, { ribs: 7, wig: (u, v) => [.03, .14, v, s] })); fan(g, -.8, .8, .3, f, { y: .52, z: .42, ry: -PI / 2 }, { ribs: 7, wig: (u, v) => [.18, 0, v, 1] }); fan(g, .1, 1.5, .24, f, { y: .84, z: .2, ry: -PI / 2 }, { ribs: 6, wig: (u, v) => [.1, 0, v, 2] }); }, true) });
  },
  // a seed pod with a hat of leaves
  pod() {
    const c = new Clay(.2, SLICK), w = (x, y, z) => blend(blend('#1f5a2a', '#8fc84a', smooth(.1, .75, y)), '#d8a03a', spots(x * 9, y * 9, z * 9, .2) * .6); c.ball(.36, w, { y: .4 }).ball(.27, w, { y: .66 }).rod([0, .8, 0], [0, .98, 0], .12, .05, '#7aa83a'); c.bump = (x, y, z) => .017 * cos(atan2(z, x) * 9) * smooth(.95, .6, y) * smooth(-.24, -.05, z); const E = look(c, { r: .085, dx: .115, y: .545, skin: '#86bc48', feel: SLICK, iris: '#a85a1a', pupil: .5, size: .9 }); smile(c, .36, .07, '#1c4418');
    return done(c, .027, E, g => around(40).forEach(([x, y, z], i) => { if (z < -.3 || y > .6 || i % 2) return; const p = c.hit(x, y * .7, z, [0, .45, 0]); g.as(LAMP).ball(.02, '#e8ff8a', { x: p[0], y: p[1], z: p[2] }, 7); }), { foot: '#a8c04a', fins: geo(g => {
      ringOf(7, (a, i) => fan(g, -.42, .42, .36 + i % 2 * .06, (u, v, w) => blend(blend('#2f7a2a', '#9ad84a', v * .7 + abs(u - .5) * .5), '#e8ffa0', smooth(.06, 0, abs(u - .5)) * .7), { y: .93, ry: -a, rz: -.1, rx: -PI / 2 }, { ribs: 1, fold: .025, cup: .16, rows: 7, wig: (u, v) => [.05, .05, v, i], feel: SLICK })); tube(g, [[0, .95, 0], [.02, 1.14, 0], [.1, 1.26, -.02], [.17, 1.18, -.04], [.12, 1.12, -.04]], u => .022 * (1 - u * .6), '#8fc84a', { seg: 7, n: 18, wig: u => [.1, .1, u, 0] });
    }, true) });
  },
  // a toadstool that is too tall for its own hat
  shroom() {
    const c = new Clay(.1, FEEL.skin), st = (x, y, z) => blend('#fbf2dc', '#c9ae88', cloud(x * 14, y * 3, z * 14) * .8), hat = (x, y, z) => blend(blend('#7a2a90', '#d8509a', smooth(.7, 1.05, y)), '#4a1a68', smooth(.45, .58, hypot(x, z)) * .5); c.rope([[0, .08, 0], [0, .35, 0], [0, .72, 0]], .235, .17, st).ring(.2, .035, '#f4e6c8', { y: .63, rx: PI / 2, k: .04 });
    c.ball(.55, hat, { y: .8, sy: .52, feel: SLICK, k: .03 }).ball(.22, hat, { y: 1, sy: .7, feel: SLICK }); c.cut(.52, { y: .57, sy: .38, k: .03 }, (x, y, z) => blend('#f0c8a8', '#a86a78', smooth(-.2, .6, cos(atan2(z, x) * 34)))); c.rod([0, .5, 0], [0, .8, 0], .165, .15, st, { k: .02 }); const E = look(c, { r: .076, dx: .092, y: .45, skin: '#f0e2c4', feel: FEEL.skin, iris: '#7a3a9a', pupil: .52, size: .92 }); smile(c, .3, .06, '#6a4030');
    return done(c, .027, E, g => around(60).forEach(([x, y, z], i) => { if (y < .3 || i % 2) return; const p = c.hit(x, y * .8, z, [0, .72, 0]), n = c.way(p), r = .035 + i % 5 * .008; g.as(FEEL.skin).ball(r, '#ffe9b8', { x: p[0], y: p[1], z: p[2], sy: .55, rx: n[2], rz: -n[0] }, 10); }), { foot: '#efe2c8', fx: .13 });
  },
  // a hermit crab that moved into a crystal
  prism() {
    const c = new Clay(.07, SHELL), w = (x, y, z) => blend(blend('#ffc89a', '#e0452a', smooth(.12, .3, y)), '#8a1a1a', spots(x * 11, y * 11, z * 11, .3) * .5); c.ball(.27, w, { y: .27, z: -.12, sx: 1.12, sy: .72 }).ball(.2, w, { y: .24, z: .14 }); c.bump = (x, y, z) => (cloud(x * 18, y * 18, z * 18) - .5) * .02;
    both(s => { c.rope([[s * .24, .25, -.22], [s * .37, .22, -.32], [s * .38, .32, -.42]], .055, .06, w, { k: .05 }).ball(.1, w, { x: s * .37, y: .38, z: -.45, sz: .75, sy: 1.15, k: .04 }).rope([[s * .33, .44, -.46], [s * .29, .54, -.48], [s * .33, .61, -.49]], .045, .013, w, { k: .03 }).rope([[s * .41, .44, -.46], [s * .45, .52, -.48], [s * .39, .59, -.49]], .038, .012, '#ffb088', { k: .02 }); c.rod([s * .1, .38, -.28], [s * .125, .48, -.32], .04, .04, '#d84a30', { k: .04 }); });
    const E = look(c, { r: .076, dx: .125, y: .52, z: -.33, skin: '#d84a30', feel: SHELL, iris: '#3a8a5a', pupil: .5, size: .9 }); smile(c, .2, .06, '#5a1210');
    return done(c, .024, E, g => both(s => tube(g, [[s * .05, .36, -.34], [s * .1, .56, -.52], [s * .26, .66, -.6]], u => .01 * (1 - u * .7), '#ff9a6a', { seg: 5, n: 8 })), { foot: '#e0452a', more: [geo(g => { for (const [x, z, h, r, t, q] of [[0, .16, 1.05, .2, 0, 0], [.2, .12, .72, .14, -.38, .1], [-.21, .16, .76, .14, .38, .1], [.06, .36, .66, .13, -.08, .4], [-.1, -.02, .56, .1, .14, -.15], [.12, -.02, .44, .085, -.2, -.2], [-.18, .34, .46, .1, .5, .4]]) gem(g, r, h, u => blend('#8a3ae0', '#ffc8f4', u), { x: x - sin(t) * .04, y: .24, z, rz: t, rx: q, ry: x * 9 }); }), () => crystal(3)] });
  },
  // a small octopus in a goldfish bowl
  bowl() {
    const c = new Clay(.09, SLICK), w = (x, y, z) => blend(blend('#17788a', '#58d8cc', smooth(.35, .75, y)), '#ffb070', spots(x * 9, y * 9, z * 9, .24) * smooth(.55, .7, y) * .8); c.ball(.22, w, { y: .64, z: .03, sy: 1.08 }).ball(.17, w, { y: .47, z: -.02 }).ball(.22, w, { y: .36, sy: .4 }); const E = look(c, { r: .082, dx: .1, y: .58, skin: '#3ab8b4', feel: SLICK, iris: '#ff9a2a', slit: 2, size: 1.08, turn: .22 }); smile(c, .455, .05, '#0a3a4a');
    return done(c, .023, E, g => { g.as(FEEL.gold).ring(.292, .017, '#e0b050', { y: .885, rx: PI / 2 }, 36).as(FEEL.wood); ringOf(12, (a, i) => g.ico(.035 + i % 3 * .008, ['#e8c890', '#c89a68', '#f4e4c0'][i % 3], { x: cos(a) * (.1 + i % 4 * .05), y: .2, z: sin(a) * (.1 + i % 4 * .05), sy: .6 }, 1)); }, { foot: '#2f9aa8', more: [geo(g => { g.as(FEEL.wet).lathe([[0, .12], [.2, .125], [.33, .2], [.41, .36], [.42, .54], [.37, .72], [.3, .84], [.285, .89], [.32, .93]], '#d8f4ff', {}, 40); }), () => M('gb', () => glass('#d8f4ff', { body: .06, edge: .6, side: THREE.DoubleSide })), 4], fins: geo(g => ringOf(6, (a0, i) => { const a = a0 + .5, x = cos(a), z = sin(a); tube(g, [[x * .12, .5, z * .12], [x * .24, .8, z * .24], [x * .32, .97, z * .32], [x * .46, .84, z * .46], [x * .5, .6, z * .5], [x * .58, .5, z * .58]], u => .05 * (1 - u) ** .6 + .008, u => blend('#1f8a98', '#7ae8dc', u), { seg: 9, n: 24, feel: SLICK, wig: u => [-z * .1, x * .1, max(0, u - .5) * 2, i] }); for (let k = 0; k < 5; k++) { const u = k / 5; g.as(SLICK).ball(.017 - k * .002, '#ffd8c0', { x: x * (.425 + u * .07), y: .86 - u * .3, z: z * (.425 + u * .07), wig: () => [-z * .1, x * .1, u * .7, i] }, 6); } }), true) });
  },
  // a crab inside an old copper kettle
  kettle() {
    const c = new Clay(.06, SHELL), w = up('#ffc89a', '#e8582a', .16, .36); c.ball(.2, w, { y: .33, z: -.28, sx: 1.25, sy: .8 }); both(s => c.rope([[s * .2, .28, -.36], [s * .34, .22, -.46], [s * .33, .3, -.54]], .05, .055, w, { k: .04 }).ball(.092, w, { x: s * .32, y: .36, z: -.56, sz: .75, sy: 1.1, k: .04 }).rope([[s * .28, .42, -.57], [s * .25, .51, -.58], [s * .29, .57, -.59]], .04, .012, w, { k: .03 }).rope([[s * .36, .41, -.57], [s * .4, .49, -.58], [s * .34, .55, -.59]], .034, .012, '#ffb890', { k: .02 }));
    const E = look(c, { r: .08, dx: .115, y: .44, skin: '#e8582a', feel: SHELL, iris: '#2a6a9a', pupil: .5, size: .9 }); smile(c, .27, .06, '#5a160c');
    return done(c, .024, E, g => {
      const cu = (x, y, z) => { const n = cloud(x * 6, y * 6, z * 6), q = cloud(x * 15 + 9, y * 15, z * 15); return blend(blend('#e09058', '#8a4424', n), '#4fae94', smooth(.6, .8, q) * .75); }; g.as([.32, .85, 0, 0]).add(grid((u, v) => { const P = [[0, .1], [.33, .11], [.41, .2], [.44, .34], [.42, .5], [.34, .63], [.24, .7], [.23, .73]], k = min(6.999, v * 7), i = k | 0, f = k - i, a = u * TAU, r = P[i][0] + (P[i + 1][0] - P[i][0]) * f, dent = 1 - .05 * max(0, 1 - hypot(a - 1, (v - .55) * 4)); return [cos(a) * r * dent, P[i][1] + (P[i + 1][1] - P[i][1]) * f, sin(a) * r * dent + .04]; }, 44, 28, true), cu);
      g.lathe([[.25, .72], [.255, .745], [.2, .79], [.08, .82], [0, .825]], cu, { z: .04 }, 32).ball(.045, '#3a2418', { y: .85, z: .04, feel: FEEL.wood }, 14); tube(g, [[.34, .3, .04], [.5, .38, .04], [.54, .56, .04], [.66, .68, .04]], u => .085 - u * .045, (u, a) => cu(u, a, 1), { seg: 14, n: 18, feel: [.32, .85, 0, 0] }); tube(g, [[-.2, .7, .04], [-.27, .95, .04], [0, 1.1, .04], [.27, .95, .04], [.2, .7, .04]], () => .021, '#4a3020', { seg: 9, n: 28, feel: FEEL.wood }); ringOf(16, a => g.as(FEEL.steel).ball(.013, '#c88a5a', { x: cos(a) * .425, y: .5, z: .04 + sin(a) * .425 }, 7)); both(s => g.ball(.035, '#b06a3a', { x: s * .2, y: .7, z: .04 }, 10));
    }, { foot: '#d9502a', fx: .2 });
  },
  // a starfish that learned to walk
  star() {
    const c = new Clay(.13, FEEL.skin), w = (x, y, z) => blend(blend('#e8501f', '#ffb04a', smooth(.12, .5, hypot(x, y - .6))), '#ffe6b0', smooth(.06, .16, z) * .6); c.ball(.23, w, { y: .6, sz: .62 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2, X = cos(a), Y = sin(a), b = i % 2 ? .05 : -.05; c.rope([[X * .1, .6 + Y * .1, 0], [X * .32 - Y * b, .6 + Y * .32 + X * b, .01], [X * .56, .6 + Y * .56, i ? .03 : -.06]], .15, .055, w); }
    c.bump = (x, y, z) => (cloud(x * 24, y * 24, z * 24) - .5) * .02; const E = look(c, { r: .082, dx: .105, y: .665, skin: '#f0702f', iris: '#2a7a8a', pupil: .5, size: .9 }); smile(c, .505, .075, '#7a1c0c', .013);
    return done(c, .026, E, g => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2; for (let k = 0; k < 8; k++) for (const o of k ? [0, .16, -.16] : [0]) { const q = .2 + k * .048, x = cos(a) * q - sin(a) * o * (1.2 - k * .1) * .5, y = .6 + sin(a) * q + cos(a) * o * (1.2 - k * .1) * .5; if (abs(x) < .2 && y > .55 && y < .78 || abs(x) < .1 && y < .55 && y > .46) continue; const z = c.front(x, y); if (z < .1) g.as(FEEL.satin).ball(o ? .011 : .018, '#fff0cc', { x, y, z }, 7); } } }, { foot: '#f0702f', fx: .17, dy: -.12 });
  },
  // a ribbon worm in a stripy sock
  sock() {
    const c = new Clay(.05, FEEL.cloth), st = (x, y, z) => { const k = blend(blend('#6a4ae0', '#efeaff', smooth(-.25, .25, sin((y + sin(x * 9) * .008) * 34))), '#2a1a68', smooth(.4, 1, abs(sin(atan2(z, x) * 16))) * .16); return y < .17 ? '#e0406a' : k; }; c.rope([[0, .2, 0], [.04, .42, .02], [-.03, .64, -.01], [.0, .84, 0]], .22, .2, st).ball(.13, st, { y: .13, z: -.13, sy: .85, k: .1 }).ring(.19, .045, '#e0406a', { y: .86, rx: PI / 2, k: .04 }); c.bump = (x, y, z) => y < .84 ? .013 * sin(y * 46 + sin(atan2(z, x) * 2) * 1.6) + .004 * sin(atan2(z, x) * 26) : 0;
    c.rope([[0, .8, 0], [0, .95, -.01], [0, 1.07, -.03]], .15, .175, (x, y, z) => blend(blend('#1f9a88', '#7af0cc', smooth(.9, 1.2, y)), '#ffe86a', smooth(.7, 1, sin(y * 60)) * .5), { feel: SLICK, k: .02 }); const E = look(c, { r: .085, dx: .092, y: 1.1, skin: '#4fd0b0', feel: SLICK, iris: '#a03ad0', pupil: .5, size: .92 }); smile(c, .965, .06, '#0a4a48');
    return done(c, .025, E, null, { foot: '#6a5ad0', fx: .12, fins: geo(g => both(s => { const w = u => [.12, .08, u, s]; tube(g, [[s * .06, 1.2, 0], [s * .1, 1.32, -.02], [s * .17, 1.4, -.06]], u => .02 * (1 - u * .5), '#4fd0b0', { seg: 7, n: 8, wig: w }); g.ball(.036, '#baffea', { x: s * .175, y: 1.41, z: -.065, feel: LAMP, wig: () => w(1) }, 10); }), true) });
  },
  // a pale cuttlefish, floating about like a bedsheet
  ghost() {
    const c = new Clay(.14, SLICK), w = (x, y, z) => blend(blend('#9a90e0', '#fbfaff', smooth(.15, .6, y)), '#7a6ad8', smooth(.35, .8, sin(y * 24 + cloud(x * 4, y * 4, z * 4) * 9)) * smooth(-.12, .12, z) * .6); c.ball(.26, w, { y: .88, sy: 1.05 }).ball(.29, w, { y: .62 }).ball(.33, w, { y: .32, sy: .8 }).ball(.1, w, { y: 1.12, z: .05 }); const E = look(c, { r: .09, dx: .125, y: .74, skin: '#e8e4ff', lid: '#cfc8f8', feel: SLICK, iris: '#e0a02a', slit: 2, size: 1.05, turn: .24 }), mz = c.front(0, .52);
    return done(c, .027, E, g => around(50).forEach(([x, y, z], i) => { if (z < -.35 || y < 0) return; const p = c.hit(x, y, z, [0, .8, 0]); g.as(LAMP).ball(.013 + i % 2 * .006, '#a8fff0', { x: p[0], y: p[1], z: p[2] }, 7); }), { foot: '#cfc8ff', fx: .12, fins: geo(g => {
      const q = (u, v) => { const a = u * TAU, r = .27 + v * .2 + .035 * v * sin(a * 9), y = .42 - v * .34 + .03 * v * cos(a * 9); return [cos(a) * r, y, sin(a) * r]; }; g.as(SLICK).add(grid(q, 90, 6), (x, y) => blend('#8a80d8', '#f4f2ff', smooth(.08, .4, y)), { wig: (x, y, z) => [x * .3, z * .3, smooth(.42, .08, y), atan2(z, x) * 3] }); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .042; tube(g, [[x, .53, mz + .05], [x * 1.5, .44, mz - .05], [x * 1.9, .3 + i % 2 * .04, mz - .07], [x * 1.7, .24 + i % 2 * .05, mz - .13]], u => .034 * (1 - u * .75), u => blend('#e8e4ff', '#a89cf0', u), { seg: 8, n: 12, feel: SLICK, wig: u => [.07, .05, u, i] }); }
      both(s => fan(g, s > 0 ? -.9 : PI + .9, s > 0 ? .9 : PI - .9, .2, (u, v) => blend('#cfc8ff', '#ffffff', v), { x: s * .2, y: .92, z: .05, ry: s * -.3 }, { ribs: 7, fold: .025, wig: (u, v) => [.04, .1, v, s] }));
    }, true) });
  },
  // a pink newt with a crown of feathery gills
  newt() {
    const c = new Clay(.12, SLICK), w = (x, y, z) => blend(blend('#ffe0e4', '#ff9ab4', smooth(.2, .5, y)), '#d8557a', spots(x * 10, y * 10, z * 10, .17) * smooth(.4, .5, y) * .6); c.ball(.28, w, { y: .47, z: -.17, sx: 1.18, sy: .8, sz: .95 }).ball(.23, w, { y: .33, z: .14, sz: 1.3 }).rope([[0, .3, .35], [.03, .26, .6], [-.04, .28, .88]], .15, .03, w); both(s => c.rope([[s * .16, .28, .3], [s * .26, .2, .34], [s * .27, .05, .28]], .06, .04, w, { k: .05 }));
    const E = look(c, { r: .062, dx: .2, y: .52, skin: '#ffa8bc', feel: SLICK, iris: '#3a1f2a', pupil: .75, size: 1.1, turn: .42, open: 1.1 }); smile(c, .4, .15, '#a83a5a', .011, .32); both(s => c.paint(.05, '#ff7a9a', { x: s * .24, y: .43, z: -.38, k: .05 }));
    return done(c, .025, E, null, { foot: '#ff9ab8', fx: .13, dy: -.1, fins: geo(g => {
      both(s => { for (let i = 0; i < 3; i++) { const e = [s * (.58 - i * .07), .52 + i * .17, .02 + i * .03], a = [s * .28, .5 + i * .07, -.08], m = [s * .44, .56 + i * .1, .02], w = u => [.09, .07, u, i + s]; tube(g, [a, m, e], u => .036 * (1 - u * .75), u => blend('#ff8aa8', '#d81a50', u), { seg: 7, n: 10, wig: w, feel: SLICK }); for (let k = 0; k < 12; k++) { const u = .18 + k * .07, p = [0, 1, 2].map(j => (1 - u) ** 2 * a[j] + 2 * u * (1 - u) * (m[j] * 2 - (a[j] + e[j]) / 2) + u * u * e[j]), l = .085 * (1.1 - u * .6); for (const d of [-1, 1]) tube(g, [p, [p[0] + s * .02, p[1] + d * l * .6, p[2] + .02], [p[0] + s * .05, p[1] + d * l, p[2] + .05]], v => .0085 * (1 - v * .7), v => blend('#e02a5a', '#ff7a9a', v), { seg: 4, n: 3, wig: () => w(u), feel: SLICK }); } } });
      const tail = (u, v) => [.02 * sin(u * 5), .28 + (v - .5) * (.12 + .3 * sin(u * PI) ** .7), .3 + u * .72]; g.as(SLICK).add(new THREE.BufferGeometry().copy(grid((u, v) => { const a = u * TAU, k = v, h = (.05 + .19 * sin(min(1, k * 1.02) * PI) ** .8); return [.02 * sin(k * 5) + cos(a) * .008, .28 + sin(a) * h, .28 + k * .74]; }, 16, 18)), (x, y) => blend('#ff9ab4', '#ffd8e0', smooth(.05, .2, abs(y - .28))), { wig: (x, y, z) => [.12, 0, smooth(.4, 1, z), 0] }); void tail;
    }, true) });
  },
  // a sea horse blown from glass
  horse() {
    const c = new Clay(.05, [.16, 0, .9, 0]), S = [[0, .86, -.02], [0, .7, .06], [0, .5, .04], [0, .32, .1], [0, .14, .17]], w = (x, y, z) => blend(blend('#2f7ac8', '#e0c8ff', smooth(.1, 1, y)), '#ffe8a0', smooth(.02, -.14, z) * smooth(.3, .45, y) * smooth(.8, .7, y)); c.rope(S.slice(0, 3), .125, .165, w, { k: .1 }).rope(S.slice(2), .165, .06, w, { k: .1 }).rope([[0, .14, .17], [0, -.03, .16], [0, -.13, .03], [0, -.1, -.13], [0, .03, -.19], [0, .13, -.12], [0, .11, -.02], [0, .03, -.03]], .06, .024, w, { k: .02 });
    c.bump = (x, y, z) => y < .8 && y > .12 ? .011 * cos(y * 62) + .005 * cos(atan2(x, z - .05) * 7) : 0; c.ball(.15, w, { y: .98, z: -.05, sy: .95, k: .08 }).rod([0, .95, -.15], [0, .9, -.36], .055, .038, '#cfa8ff', { k: .07 }).ring(.03, .018, '#ffb8e8', { y: .895, z: -.375, k: .02 }); const E = look(c, { r: .062, dx: .085, y: 1.02, skin: '#d8c4ff', feel: SLICK, iris: '#1a6ab0', pupil: .5, size: .95, turn: .45 });
    return done(c, .022, E, g => { for (let i = 0; i < 7; i++) { const a = -.6 + i * .2; thorn(g, [0, .98 + cos(a) * .13, -.05 + sin(a + .5) * .13], [0, cos(a), sin(a + .5)], .022, .13 - abs(i - 3) * .015, u => blend('#d8c4ff', '#ffc0f0', u), { feel: FEEL.wet }); } for (let i = 0; i < 6; i++) { const y = .8 - i * .105, p = c.hit(0, 0, 1, [0, y, 0]); thorn(g, p, [0, .35, .94], .02, .065, '#ffc0f0', { feel: FEEL.wet }); } }, { fx: .1, fins: geo(g => { fan(g, -.75, .75, .26, (u, v) => blend('#8ad8ff', '#ffffff', v), { y: .55, z: .18, ry: -PI / 2 }, { ribs: 9, fold: .012, wig: (u, v) => [.16, 0, v, u * 6], feel: FEEL.wet }); both(s => fan(g, s > 0 ? -.6 : PI + .6, s > 0 ? .7 : PI - .7, .16, (u, v) => blend('#a8e0ff', '#ffffff', v), { x: s * .09, y: .92, z: .04, ry: s * -.7 }, { ribs: 5, fold: .012, wig: (u, v) => [.03, .12, v, s], feel: FEEL.wet })); }, true) });
  },
};
const kindOf = k => class extends Thief { constructor() { super(k, SHAPES[k]); } };
// kind: [icon, what everybody calls it]
export const THIEVES = { sneak: ['⛄', 'snow pile'], bunny: ['🐰', 'sea bunny'], puff: ['🐡', 'pufferfish'], pod: ['🌱', 'seed pod'], shroom: ['🍄', 'toadstool'], prism: ['💎', 'crystal crab'], bowl: ['🐙', 'octopus bowl'], kettle: ['🦀', 'kettle crab'], star: ['⭐', 'starfish'], sock: ['🧦', 'sock worm'], ghost: ['👻', 'ghost squid'] };

/* ---- every riddle world has a Wise One of its own ---- */
const specs = (g, E) => { const z = E.z - E.r * 1.25; both(s => g.as(FEEL.gold).ring(E.r * 1.45, .013, '#e8c060', { x: s * E.dx, y: E.y, z }, 32)); tube(g, [[-E.dx + E.r * 1.42, E.y, z], [0, E.y + .03, z - .015], [E.dx - E.r * 1.42, E.y, z]], () => .011, '#e8c060', { seg: 7, n: 8, feel: FEEL.gold }); g.as(null); };
const tuft = (g, x, y, z, s, c = '#f1efe6') => { for (let i = 0; i < 7; i++) { const u = i / 6 - .5; tube(g, [[x + u * .1, y, z], [x + u * .13 + s * .02, y + .035, z - .03], [x + u * .16 + s * .06, y + .02 + abs(u) * .01, z - .05]], v => .013 * (1 - v * .8), c, { seg: 5, n: 5, feel: FEEL.cloth }); } };
const beard = (g, y, z, w, n, l, c = '#f1efe6') => { for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; tube(g, [[u * w, y + abs(u) * .05, z + abs(u) * .06 + j * .03], [u * w * 1.05, y - l * .5 * (1 - abs(u) * .4), z - .03 + j * .03], [u * w * .55 + sin(i * 5) * .02, y - l * (1.05 - abs(u) * .45), z + j * .03]], v => .03 * (1 - v) ** .7 + .002, blend(c, '#b8b4a4', (i % 3) * .22), { seg: 6, n: 8, feel: FEEL.cloth }); } };
class Elder extends Critter {
  constructor(K) { super(); this.body.scale.setScalar(1.9); this.piece(K.body); if (K.fins) this.piece(K.fins, wavy()); this.head = new THREE.Group(); this.head.position.set(0, this.hy = K.at[0], K.at[1]); this.body.add(this.head); this.piece(K.head, solid(), this.head); this.lidded(K, this.head); }
  tick(dt, { s = 0 }) { this.t += dt; const t = this.t; this.blink(dt, s ? 1.4 : 1); this.head.rotation.set(sin(t * .9) * .08, sin(t * .5) * .3, s ? sin(t * 9) * .2 : 0); this.head.position.y = this.hy + sin(t * .8) * .04 + (s ? .12 : 0); this.body.position.y = s ? abs(sin(t * 7)) * .25 : 0; }
}
const wise = (h, step, E, more) => ({ E, lid: lidsOf(E), head: geo(g => { h.into(g, step); eyes(g, E); specs(g, E); both(s => tuft(g, s * E.dx, E.y + E.r * 1.5, E.z - E.r * .6, s)); more?.(g); }) });
// A very old turtle who has been guarding the same three riddles for a thousand years
export class Sage extends Elder {
  constructor() {
    super(kit('sage', () => {
      const L = [], c = new Clay(.05, FEEL.skin), sh = (x, y, z) => { let a = 9, b = 9; for (const [p] of L) { const d = hypot(x - p[0], y - p[1], z - p[2]); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return blend(blend(blend('#6a5228', '#a89a50', cloud(x * 5, y * 5, z * 5)), '#5f8a3a', smooth(.85, 1.25, y) * .5), '#241c10', smooth(.075, .02, b - a) * .85 + .25 * (.5 + .5 * sin(a * 75)) * smooth(.1, .3, a)); }, sk = (x, y, z) => blend('#5f6f44', '#a3ab74', cloud(x * 9, y * 9, z * 9)), D = [0, .35, .25]; c.ball(.9, sh, { y: .33, z: .25, sy: .92, sz: 1.12 }).cut(1.3, { y: -1.0, z: .25, k: .03 }, '#c8b070').ball(.92, '#b49a5a', { y: .33, z: .25, sy: .1, sz: 1.12, k: .06 });
      const plate = (a, e, r) => { const p = c.hit(cos(a) * cos(e), sin(e), sin(a) * cos(e), D, 2.4), n = c.way(p); return [p, n, r]; }; L.push(plate(0, PI / 2, .3)); ringOf(6, a => L.push(plate(a + .5, .82, .27))); ringOf(11, a => L.push(plate(a, .3, .21))); for (const [p, n, r] of L) c.ball(r, sh, { x: p[0] - n[0] * r * .16, y: p[1] - n[1] * r * .16, z: p[2] - n[2] * r * .16, sy: .34, rx: atan2(n[2], n[1]), rz: -Math.asin(n[0]), k: .012 });
      for (const [x, z] of [[-.68, -.36], [.68, -.36], [-.64, .98], [.64, .98]]) { c.rod([x * .8, .3, z * .8 + .05], [x, .14, z], .2, .17, sk, { k: .1 }).ball(.19, sk, { x: x * 1.05, y: .1, z: z - .06, sy: .5, sz: 1.2, k: .08 }); for (let i = -1; i < 2; i++) c.ball(.045, '#d8cfa0', { x: x * 1.05 + i * .1, y: .06, z: z - .27, sz: 1.5, k: .02 }); } c.rod([0, .42, -.4], [0, .62, -.72], .24, .19, sk, { k: .1 }); c.bump = (x, y, z) => (cloud(x * 12, y * 12, z * 12) - .5) * .03;
      const h = new Clay(.1, FEEL.skin), hs = (x, y, z) => blend('#77875a', '#b4b888', cloud(x * 10, y * 10, z * 10)); h.ball(.31, hs, { sz: 1.08 }).ball(.2, hs, { y: -.09, z: -.2, sx: 1.15, sy: .8 }).rod([0, -.12, .15], [0, -.2, .4], .19, .2, hs); both(s => h.rod([s * .08, .22, -.22], [s * .28, .19, -.16], .05, .03, hs, { k: .05 })); for (let i = 0; i < 3; i++) both(s => h.rod([s * .27, -.02 - i * .05, -.12 + i * .05], [s * .2, -.12 - i * .04, -.2 + i * .08], .018, .01, hs, { op: 'cut', k: .03 }));
      const E = look(h, { r: .1, dx: .155, y: .08, skin: '#98a470', iris: '#c8801a', pupil: .4, size: .85, turn: .1, open: .55 }); smile(h, -.13, .14, '#3a3a20', .012, .25); 
      return { at: [.8, -.86], ...wise(h, .027, E, g => beard(g, -.2, -.3, .13, 7, .36)), body: geo(g => { c.into(g, .045); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = .05 + (i % 9) * .05, p = c.hit(cos(a) * q, 1, sin(a) * q, D, 2.4); tube(g, [p, [p[0] + cos(a) * .02, p[1] + .07, p[2] + sin(a) * .02], [p[0] + cos(a) * .07, p[1] + .1 + i % 3 * .03, p[2] + sin(a) * .07]], u => .014 * (1 - u * .8), blend('#3f7a2a', '#9ac84a', (i % 5) / 5), { seg: 4, n: 4 }); if (i % 9 === 4) { ringOf(5, b => g.as(FEEL.skin).ball(.026, '#ffb8dc', { x: p[0] + cos(b) * .03, y: p[1] + .15, z: p[2] + sin(b) * .03, sy: .5 }, 7)); g.ball(.02, '#ffe14a', { x: p[0], y: p[1] + .16, z: p[2] }, 7); } } }) };
    }));
  }
}
class Walrus extends Elder {
  constructor() {
    super(kit('walrus', () => {
      const w = (x, y, z) => blend(blend('#5c423a', '#a5806e', smooth(.1, 1, y)), '#c89a86', cloud(x * 4, y * 4, z * 4) * .5), c = new Clay(.22, FEEL.skin); c.ball(.68, w, { y: .6, z: .3, sy: .92 }).ball(.6, w, { y: .5, z: .85, sy: .84 }).ball(.32, w, { y: .3, z: 1.4 }).ball(.46, w, { y: .82, z: -.2 }); both(s => { c.rope([[s * .5, .42, -.12], [s * .78, .2, -.24], [s * .88, .08, -.42]], .2, .12, w, { k: .12 }); for (let i = 0; i < 4; i++) c.rod([s * .84, .08, -.36], [s * (.74 + i * .09), .05, -.66 + i * .035], .06, .035, '#5c423a', { k: .05 }); for (let i = 0; i < 3; i++) c.rod([s * .1, .2, 1.55], [s * (.14 + i * .11), .08, 1.9 - i * .05], .08, .03, '#5c423a', { k: .06 }); });
      c.bump = (x, y, z) => .02 * sin(z * 15 + sin(y * 6) * 2 + sin(x * 5)) * smooth(-.3, .1, z) + (cloud(x * 9, y * 9, z * 9) - .5) * .03; const wool = (x, y, z) => blend('#c23040', '#f0e4d0', smooth(.3, .6, sin(atan2(z + .3, x) * 9))); c.ring(.45, .095, wool, { y: .86, z: -.3, rx: PI / 2 - .5, k: .02, feel: FEEL.cloth }).rope([[.3, .72, -.66], [.36, .5, -.78], [.35, .28, -.8]], .085, .1, (x, y) => blend('#c23040', '#f0e4d0', smooth(.3, .6, sin(y * 40))), { k: .02, feel: FEEL.cloth });
      const h = new Clay(.1, FEEL.skin), p = '#d4b4a2'; h.ball(.38, w && ((x, y, z) => blend('#8f6c5e', '#b89584', cloud(x * 8, y * 8 + 3, z * 8))), { sy: .95 }); both(s => h.ball(.175, p, { x: s * .125, y: -.12, z: -.3, sy: .88, k: .05 })); h.ball(.1, p, { y: -.26, z: -.26 }); const E = look(h, { r: .085, dx: .165, y: .12, skin: '#a58070', iris: '#4a2c1a', pupil: .55, size: .95, turn: .2, open: .6 }), nz = h.front(0, .0); h.ball(.062, '#33242a', { y: .015, z: nz + .02, sx: 1.35, sy: .75, k: .02, feel: SLICK }); both(s => h.cut(.014, { x: s * .03, y: .015, z: nz - .035, k: .008 }, '#0c0608'));
      return { at: [1.2, -.5], ...wise(h, .028, E, g => { both(s => { tube(g, [[s * .12, -.2, -.36], [s * .135, -.42, -.44], [s * .11, -.64, -.42]], u => .045 * (1 - u) ** .6 + .004, u => blend('#e8d8b0', '#fffaf0', u), { seg: 11, n: 14, feel: HORN }); for (let i = 0; i < 12; i++) { const x = s * (.08 + (i % 4) * .045), y = -.07 - (i / 4 | 0) * .045, z = h.front(x, y); g.as(FEEL.skin).ball(.009, '#6a4a40', { x, y, z }, 5); tube(g, [[x, y, z + .01], [x + s * .1, y - .03, z - .07], [x + s * .17, y - .14, z - .06]], u => .007 * (1 - u * .7), '#f4ecd8', { seg: 4, n: 6, feel: HORN }); } }); }), body: geo(g => { c.into(g, .05); for (let i = 0; i < 5; i++) tube(g, [[.28 + i * .035, .22, -.82], [.28 + i * .036, .16, -.84], [.27 + i * .038, .1, -.83]], () => .012, '#f0e4d0', { seg: 5, n: 4, feel: FEEL.cloth }); }) };
    }));
  }
}
class Nautilus extends Elder {
  constructor() {
    super(kit('nautil', () => {
      const h = new Clay(.09, SLICK), w = (x, y, z) => blend('#e0a8c4', '#ffe0ea', cloud(x * 8, y * 8, z * 8)); h.ball(.33, w, { sz: .85, y: -.02 }).ball(.38, (x, y, z) => blend('#c05a2c', '#f8dcb8', smooth(.45, .7, cloud(x * 7, y * 7, z * 7))), { y: .2, z: .1, sy: .6, k: .03 }); const E = look(h, { r: .1, dx: .18, y: .02, skin: '#eab8ce', feel: SLICK, iris: '#2a7a8a', pupil: .45, size: .9, turn: .14, open: .6 }); smile(h, -.16, .09, '#7a2a50', .012);
      return { at: [.82, -.42], ...wise(h, .027, E, g => beard(g, -.22, -.24, .13, 7, .3)), fins: geo(g => { for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = .12 + i % 3 * .07, l = .34 + i % 4 * .07; tube(g, [[cos(a) * r, .5 + sin(a) * r * .6, -.4], [cos(a) * (r + .06), .42 + sin(a) * r * .8, -.4 - l * .5], [cos(a) * (r + .12), .24 + sin(a) * r + .03 * sin(i), -.42 - l]], u => .038 * (1 - u * .7), u => blend('#eab8ce', '#c0608a', u), { seg: 8, n: 14, feel: SLICK, wig: u => [cos(a) * .1 + .05, .06, u, i] }); } }, true), body: geo(g => {
        const at = (u, v) => { const q = u * TAU * 2.05, k = Math.exp(-q * .185), a = q - 1.35, R = .98 * k, r = .52 * k, b = v * TAU; const rr = R * .52 + cos(b) * r; return [sin(b) * r * .82, 1.02 + sin(a) * rr, .42 - cos(a) * rr]; };
        g.as(SHELL).add(grid((u, v) => at(v, u), 34, 130), '#fff4e0'); const P = g.pos, C = g.col; for (let i = 0; i < P.length / 3; i++) { const j = i / 35 | 0, q = j / 130, b = (i % 35) / 34, back = smooth(.1, .9, abs(cos(b * PI))), z = smooth(.1, .5, sin(q * 105 + sin(b * TAU * 2) * .9 + cloud(q * 30, b * 6, 0) * 2.2)) * smooth(.05, .16, q) * (.35 + .65 * back), t = blend(blend('#fff6e6', '#f0d8bc', cloud(q * 60, b * 9, 2)), '#a8421c', z); C[i * 3] = t.r; C[i * 3 + 1] = t.g; C[i * 3 + 2] = t.b; }
        g.as(SLICK).ball(.4, '#d898b8', { y: .66, z: -.12, sx: .95, sy: .95, sz: .8 }, 26);
      }) };
    }));
  }
}

export const CRITTERS = { walrus: Walrus, nautil: Nautilus, ...Object.fromEntries(Object.keys(SHAPES).map(k => [k, kindOf(k)])), sage: Sage, crab: Crab, octo: Octo, slider: Slider, angel: Angel, jelly: Jelly, nudi: Nudi, shrimp: Shrimp, urchin: Urchin, lantern: Lantern };
// Shape everybody who lives on this world before anybody meets them, one at a time so that nothing stutters
export const warm = w => { const as = k => w.as?.[k] || k, L = [...new Set([w.native, w.thief, ...Object.keys(w.life || {}), 'octo', 'crab', 'sneak'].filter(Boolean).map(as))].filter(k => CRITTERS[k]), next = () => { const k = L.shift(); if (!k) return; new CRITTERS[k](); setTimeout(next, 120); }; setTimeout(next, 200); };
// What a captain wears (folk.js)
const DRESS = {
  puff: g => { for (const [x, y, c] of [[.13, .3, '#c23040'], [.2, .32, '#2a5ac0'], [.265, .36, '#2f8a4a'], [.17, .21, '#e0a020']]) { const z = -Math.sqrt(max(0, .1764 - x * x - (y - .5) ** 2)) - .03; g.as(FEEL.cloth).rbox(.05, .07, .012, .005, c, { x, y, z, ry: -x * 2, rx: .5 }).as(FEEL.gold).cyl(.032, .032, .012, '#f0c040', { x: x * 1.02, y: y - .062, z: z + .02, rx: PI / 2 + .6, rz: 0 }, 18).ball(.012, '#fff0a0', { x: x * 1.02, y: y - .062, z: z + .01 }, 7); } },
  octo: g => { for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.as(FEEL.wet).ball(.036, '#fff4ea', { x: cos(a) * .43, y: .56 - .06 * max(0, -sin(a)), z: sin(a) * .43 - .01 }, 12); } g.as(FEEL.gold).ball(.05, '#f0c040', { y: .46, z: -.45, sz: .6 }, 14).as(FEEL.wet).ball(.032, '#ff3a6a', { y: .46, z: -.475 }, 12); },
  crab: g => { const n = '#1c2f6a'; g.as(FEEL.cloth).cyl(.13, .115, .06, n, { y: .635, z: .03 }, 28).add(new THREE.SphereGeometry(.17, 28, 12), n, { y: .69, z: .03, sy: .36 }).as(FEEL.gloss).add(new THREE.SphereGeometry(.13, 24, 8, 0, TAU, 0, PI / 2), '#0c0e16', { y: .612, z: -.06, sy: .16, sz: 1.05 }).as(FEEL.gold).ring(.122, .008, '#f0c040', { y: .625, z: .03, rx: PI / 2 }, 30).ball(.034, '#f0c040', { y: .69, z: -.13, sz: .4 }, 6); },
};
export const dress = c => { const k = Object.keys(DRESS).find(k => c instanceof CRITTERS[k]); if (k) (c.pile || c.body).add(new THREE.Mesh(kit('d_' + k, () => geo(DRESS[k])), solid())); return c; };
