// The ship: one level, a big loop with no dead ends. x: port (-) to starboard (+), z: bow (-) to stern (+).
// The same data makes the walls you see, the walls you bump into and the way finding.
import * as THREE from 'three';
import { Geo, mix, col, FEEL } from './geo.js';
import { baked, glow, tex, lit, ROOMU } from './mats.js';
import { plume } from './shine.js';
import { star, toolGeo, crewMat, TOOL_COLORS } from './people.js';
import { clamp, smooth, rng, hyp, TAU } from './util.js';

export const WALL = 3.2, CUT = 1.5;
const R = (id, icon, x0, z0, x1, z1, floor, wall, trim, light, o = {}) => ({ id, icon, x0, z0, x1, z1, floor, wall, trim, light, h: WALL, ...o });
export const ROOMS = [
  R('bridge', '🚀', -8, -42, 8, -31, '#4b525b', '#b4bcc4', '#52e0ff', [.96, 1.02, 1.12], { h: 6.4 }),
  R('foyer', '🎒', -18, -31, 18, -26, '#6d7075', '#d3d1cb', '#ffb13d', [1.08, 1.03, .96]),
  R('port', '', -18, -26, -13.5, 18, '#646b73', '#d0d4d8', '#ff8a6f', [1.02, 1.02, 1.05]),
  R('star', '', 13.5, -26, 18, 18, '#646b73', '#d0d4d8', '#5fdcb0', [1.02, 1.02, 1.05]),
  R('galley', '🍕', -13.5, -26, 0, -13, '#8b8478', '#d2c9ba', '#ffa04a', [1.12, 1.02, .86]),
  R('bunks', '🛏️', 0, -26, 13.5, -13, '#646880', '#c0c2d4', '#8f86ff', [.95, .86, 1.1]),
  R('core', '💎', -13.5, -13, 13.5, 5, '#77808a', '#d6d4cc', '#41c8ff', [1.02, 1.03, 1.06]),
  R('gym', '🏀', -13.5, 5, 0, 18, '#8a7760', '#cdc5bb', '#ff6a5a', [1.1, 1.02, .95]),
  R('garden', '🌻', 0, 5, 13.5, 18, '#566a48', '#c3cdbb', '#4fc45a', [1.12, 1.1, .88]),
  R('aft', '🧰', -18, 18, 18, 23, '#646b72', '#cfd2d4', '#ffcf4a', [1.05, 1.02, .98]),
  R('engine', '⚙️', -14, 23, 4, 38, '#4d4a4c', '#8d8886', '#ff7a2f', [1.12, .92, .78]),
  R('cargo', '📦', 4, 23, 16, 38, '#5d6156', '#a09f8d', '#e8c52a', [1.05, 1.02, .92]),
];
export const room = id => ROOMS.find(r => r.id === id);
export const roomAt = (x, z) => ROOMS.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
export const CORE = { x: 0, z: -4, r: 2.5 };
// one bed for each player: where it stands, which way it points, and where you climb in
export const BEDS = [{ x: 12.55, z: -24.5, ry: 0, at: [11.3, -24.2] }, { x: 12.55, z: -21.85, ry: 0, at: [11.3, -21.9] }, { x: 9.9, z: -25.1, ry: Math.PI / 2, at: [9.9, -23.8] }, { x: 1, z: -24.4, ry: 0, at: [2.2, -24.4] }];
export const SEATS = [-3.3, -1.1, 1.1, 3.3].map(x => ({ x, z: -36.2 }));
// The five tubes stand in the core hall, along its front wall. You can't see them from the bridge.
export const TUBES = [-3.6, -1.8, 0, 1.8, 3.6].map(x => ({ x, z: -12.1 }));
// Tool racks: one stand per tool.
export const RACKS = [
  ['ext', 4.4, -30.45, 0], ['net', 5.9, -30.45, 0], ['zap', 7.4, -30.45, 0],
  ['ext', -1.5, 4.45, Math.PI], ['net', 0, 4.45, Math.PI], ['zap', 1.5, 4.45, Math.PI],
  ['ext', 1.6, 22.45, Math.PI], ['net', 3.1, 22.45, Math.PI], ['zap', 4.6, 22.45, Math.PI],
].map(([tool, x, z, ry]) => ({ tool, x, z, ry }));
// the rack you are looking at, never the one beside it
export const rackAt = (x, z, a) => { let b = null, bd = 9; for (const r of RACKS) { const d = Math.hypot(r.x - x, r.z - z); if (d > 2.1) continue; const k = d + (1 - Math.cos(Math.atan2(x - r.x, z - r.z) - a)) * 1.2; if (k < bd) { bd = k; b = r; } } return b; };
// Already holding the right tool with the trouble in front of you? Then the button uses it, even beside a rack.
const JOB = { ext: ['fire'], net: ['crab', 'sneak'], zap: ['octo'] };
export const busy = (tool, list, x, z, a) => list.some(t => JOB[tool]?.includes(t.k) && ![7, 8, 9].includes(t.s) && !(t.k === 'octo' && !t.s) && (d => d < 6 && (d < .9 || Math.cos(Math.atan2(x - t.x, z - t.z) - a) > .7))(Math.hypot(t.x - x, t.z - z)));
export const PEN = { x: 12.9, z: 34.4, w: 5.2, d: 6 };
export const TRAMPOLINE = { x: -10.6, z: 8.3, r: 1.65 };
export const STRIPS = [{ x0: -17.2, x1: -15.4, z0: -23, z1: 15, dir: -1 }, { x0: 15.4, x1: 17.2, z0: -23, z1: 15, dir: 1 }];

// Walls: axis they run along, where, from, to, and their holes. d door, w window.
const d = (at, to, w = 2.6) => ({ at, w, y0: 0, y1: 2.55, to }), w = (at, w = 3, y0 = .85, y1 = 2.5) => ({ at, w, y0, y1, win: 1 });
const run = (a, b, n) => Array.from({ length: n }, (_, i) => w(a + (b - a) * (i + .5) / n, Math.min(3.2, (b - a) / n - 1.1)));
const WALLS = [
  ['x', -42, -8, 8, [w(0, 14.2, .5, 6.2)], 6.4], ['z', -8, -42, -31, [w(-39, 4.8, .5, 5.9)], 6.4], ['z', 8, -42, -31, [w(-39, 4.8, .5, 5.9)], 6.4],
  ['x', -31, -8, 8, [d(0, ['foyer', 'bridge'], 3.2)], 6.4], ['x', -31, -18, -8, run(-18, -8, 2)], ['x', -31, 8, 18, run(8, 18, 2)],
  ['z', -18, -31, 23, run(-31, 23, 12)], ['z', 18, -31, 23, run(-31, 23, 12)],
  ['x', -26, -13.5, 13.5, [d(-7, ['galley', 'foyer']), d(7, ['bunks', 'foyer'])]],
  ['z', -13.5, -26, 18, [d(-19.5, ['galley', 'port']), d(-4, ['core', 'port']), d(11.5, ['gym', 'port'])]],
  ['z', 13.5, -26, 18, [d(-19.5, ['star', 'bunks']), d(-4, ['star', 'core']), d(11.5, ['star', 'garden'])]],
  ['z', 0, -26, -13, [d(-19.5, ['bunks', 'galley'])]], ['z', 0, 5, 18, [d(11.5, ['garden', 'gym'])]],
  ['x', -13, -13.5, 13.5, [d(-7, ['core', 'galley']), d(7, ['core', 'bunks'])]],
  ['x', 5, -13.5, 13.5, [d(-7, ['gym', 'core']), d(7, ['garden', 'core'])]],
  ['x', 18, -13.5, 13.5, [d(-7, ['aft', 'gym']), d(7, ['aft', 'garden'])]],
  ['x', 23, -18, 18, [d(-5, ['engine', 'aft']), d(10, ['cargo', 'aft'])]],
  ['z', -14, 23, 38, run(24, 37, 3)], ['z', 4, 23, 38, [d(31, ['cargo', 'engine'])]], ['z', 16, 23, 38, run(24, 37, 3)],
  ['x', 38, -14, 16, [w(-9, 4.5), w(-1, 4.5), w(10, 3.4)]],
];

/* ---- furniture: p.g solid shapes, p.l glowing shapes, p.box / p.can what you bump into ---- */
function furnish(p) {
  const { g, l } = p, rnd = rng(7), W = '#f3f6fc', D = '#39426b', wood = '#c98b4a', steel = '#a9b4d6';
  const plant = (x, z, k = 1) => { p.can(x, z, .35 * k); g.cyl(.3 * k, .22 * k, .5 * k, '#ff8a5c', { x, y: .25 * k, z }, 12); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .12 + (i % 3) * .1; g.ball(.2 * k, mix('#3fae4a', '#8be05a', i / 9), { x: x + Math.cos(a) * r * k, y: (.62 + (i % 4) * .16) * k, z: z + Math.sin(a) * r * k, sy: 1.5, sx: .6, rz: Math.cos(a) * -.5, rx: Math.sin(a) * .5 }, 7); } };
  const plant0 = (x, y, z, G = g) => { G.cyl(.075, .055, .12, '#e8edf2', { x, y: y + .06, z }, 12); for (let i = 0; i < 7; i++) { const a = i * 2.4; G.ball(.055, i % 2 ? '#4fae4a' : '#8be05a', { x: x + Math.cos(a) * .06, y: y + .17 + (i % 3) * .05, z: z + Math.sin(a) * .06, sy: 1.6, rz: -Math.cos(a) * .5, rx: Math.sin(a) * .5 }, 6); } };
  const crate = (x, z, s, c, ry = 0, y = 0) => { if (!y) p.box(x, z, s, s); g.at(x, y, z, ry, g => { g.rbox(s, s, s, .06, c, { y: s / 2 }); for (const q of [-1, 1]) { g.box(s * 1.02, .1, .1, mix(c, '#2b2140', .35), { y: s / 2 + q * (s / 2 - .07), z: s / 2 }).box(s * 1.02, .1, .1, mix(c, '#2b2140', .35), { y: s / 2 + q * (s / 2 - .07), z: -s / 2 }).box(.1, s * 1.02, .1, mix(c, '#2b2140', .35), { x: q * (s / 2 - .05), y: s / 2, z: s / 2 }).box(.1, s * 1.02, .1, mix(c, '#2b2140', .35), { x: q * (s / 2 - .05), y: s / 2, z: -s / 2 }); } }); };
  const stool = (x, z, c) => { p.can(x, z, .3); g.cyl(.07, .16, .5, steel, { x, y: .25, z }, 10).cyl(.27, .27, .12, c, { x, y: .55, z }, 14); };
  const screen = (x, y, z, w, h, c, ry = 0) => { g.at(x, y, z, ry, g => g.rbox(w + .14, h + .14, .1, .05, D)); l.at(x, y, z, ry, l => { l.box(w, h, .02, mix(c, '#0a1230', .72), { z: -.05 }); for (let i = 0; i < 4; i++) l.box(w * (.2 + rnd() * .55), h * .07, .01, c, { x: -w * .1 + rnd() * w * .1, y: h * (.3 - i * .2), z: -.065 }); }); };

  /* bridge: consoles, dais, chairs are separate (they spin) */
  g.lathe([[6.4, 0], [6.35, .05], [6.2, .1], [0, .1]], '#7d90d2', { z: -35.4, sz: .62 }, 40);
  for (let i = 0; i < 4; i++) { const { x } = SEATS[i]; p.box(x, -37.3, 1.9, .8); g.rbox(1.86, .72, .7, .1, '#8ea2e6', { x, y: .45, z: -37.4 }).rbox(1.9, .1, .74, .04, '#ff8a3d', { x, y: .14, z: -37.4 }).rbox(1.76, .1, .8, .05, W, { x, y: .85, z: -37.3, rx: .26 }).rbox(1.56, .06, .6, .03, D, { x, y: .9, z: -37.29, rx: .26 }); l.box(1.7, .035, .02, '#52e0ff', { x, y: .28, z: -37.04 }); }
  p.box(0, -38, 8.4, .8);
  for (const s of [-1, 1]) { g.rbox(.9, .8, 3.6, .1, '#8ea2e6', { x: s * 7.3, y: .4, z: -33.6 }).rbox(.86, .08, 3.4, .04, W, { x: s * 7.28, y: .84, z: -33.6 }); p.box(s * 7.3, -33.6, 1, 3.7); for (let i = 0; i < 7; i++) l.box(.16, .04, .16, ['#ff5d5d', '#ffc62e', '#6fdc4a', '#52e0ff'][i % 4], { x: s * (7.1 + (i % 2) * .3), y: .9, z: -35 + i * .45 }); screen(s * 7.7, 2.3, -33.6, 2.6, 1.3, s < 0 ? '#ffb13d' : '#6fdc4a', s * Math.PI / 2); }
  for (const x of [-2.5, 2.5]) p.w.rbox(.14, 5.9, .26, .05, '#f0f4ff', { x, y: 3.35, z: -41.95 });
  p.w.rbox(14.6, .34, .6, .15, '#f0f4ff', { y: 6.3, z: -41.75 }).rbox(14.6, .3, .7, .14, '#f0f4ff', { y: .4, z: -41.75 }); l.box(14, .05, .05, '#52e0ff', { y: .58, z: -41.45 }).box(14, .05, .05, '#52e0ff', { y: 6.1, z: -41.45 });

  /* foyer: patch on the floor, lockers, benches */
  g.cyl(1.9, 1.9, .03, '#ffb13d', { y: .015, z: -28.5 }, 40).cyl(1.7, 1.7, .035, '#2b3b7c', { y: .02, z: -28.5 }, 40); star(g, .95, '#ffdf7a', { y: .05, z: -28.5, rx: -Math.PI / 2 }, .02);
  for (const s of [-1, 1]) { plant(s * 2.4, -30.4); plant(s * 17.3, -26.7, 1.1); }
  for (let i = 0; i < 5; i++) { const x = -8.4 + i * 1.02; g.rbox(.94, 2.1, .6, .05, ['#ff7a88', '#52c8ff', '#7fdc5f', '#ffcf4a', '#b08bff'][i], { x, y: 1.05, z: -30.45 }); for (let k = 0; k < 3; k++) g.box(.5, .04, .02, D, { x, y: 1.75 - k * .1, z: -30.14 }); g.box(.05, .2, .05, W, { x: x + .3, y: 1.05, z: -30.13 }); } p.box(-6.36, -30.45, 5.1, .7);

  /* the two long corridors: white ribs, handrails, light along the floor, and lit niches with something useful in them */
  for (const s of [-1, 1]) {
    const O = s * 18, N = s * 13.5, c = s < 0 ? '#ff8a6f' : '#5fdcb0', out = O - s * .2, inn = N + s * .2;
    for (const z of [-22, -17.5, -13, -8.5, .5, 5, 9.5, 14]) { for (const [x, k] of [[out, -s], [inn, s]]) { p.w.rbox(.16, 2.62, .3, .05, '#eef1f3', { x: x + k * .06, y: 1.31, z }).rbox(.16, .86, .3, .05, '#eef1f3', { x: x + k * .33, y: 2.88, z, rz: k * -.78 }); l.box(.012, 1.5, .03, '#dff4ff', { x: x + k * .146, y: 1.6, z }); } p.w.rbox(3.3, .12, .3, .05, '#eef1f3', { x: s * 15.75, y: 3.13, z }); }
    g.cyl(.035, .035, 40.4, '#d5dade', { x: out - s * .13, y: .72, z: -4.1, rx: Math.PI / 2 }, 10); for (let z = -23.6; z < 16; z += 2.25) g.cyl(.022, .022, .14, '#9aa4ac', { x: out - s * .07, y: .72, z, rz: Math.PI / 2 }, 6);
    l.box(.02, .035, 43.6, '#7fd0ff', { x: out - s * .02, y: .08, z: -4 }); for (const [a, b] of [[-25.7, -21], [-18, -5.5], [-2.5, 10], [13, 17.7]]) l.box(.02, .035, b - a, '#7fd0ff', { x: inn + s * .02, y: .08, z: (a + b) / 2 });
    for (const [z, k] of [[-15.2, 0], [-10.7, 1], [2.8, 2], [7.3, 0], [16, 1]]) { const x = inn + s * .05, X = d => x + s * d; g.rbox(.16, 1.5, 1.5, .1, '#f1f3f5', { x, y: 1.5, z }); l.box(.012, 1.2, 1.2, k === 1 ? '#8fb9d6' : '#e8dcc4', { x: X(.086), y: 1.5, z }).box(.03, .03, 1.24, '#ffffff', { x: X(.1), y: 2.12, z }); g.rbox(.2, .05, 1.3, .02, '#f1f3f5', { x: X(.16), y: .9, z });
      if (k === 0) { g.cap(.11, .42, '#ff3b2c', { x: X(.2), y: 1.26, z: z - .26, feel: FEEL.gloss }, 16).cyl(.04, .05, .1, D, { x: X(.2), y: 1.62, z: z - .26 }, 10).box(.04, .05, .2, D, { x: X(.2), y: 1.68, z: z - .2 }).cyl(.022, .022, .4, '#2b2f48', { x: X(.24), y: 1.42, z: z - .1, rx: .2 }, 8); g.ball(.2, '#f3f6fc', { x: X(.2), y: 1.14, z: z + .28 }, 18).ball(.15, '#29405e', { x: X(.28), y: 1.15, z: z + .28, sz: 1.1 }, 14); }
      if (k === 1) { g.ring(.3, .025, '#5fb6ff', { x: X(.18), y: 1.62, z, ry: Math.PI / 2 }, 28); for (let i = -2; i <= 2; i++) g.cyl(.007, .007, 2 * Math.sqrt(.09 - (i * .11) ** 2), '#8fd0ff', { x: X(.18), y: 1.62, z: z + i * .11 }, 5).cyl(.007, .007, 2 * Math.sqrt(.09 - (i * .11) ** 2), '#8fd0ff', { x: X(.18), y: 1.62 + i * .11, z, rx: Math.PI / 2 }, 5); g.cyl(.02, .02, .4, '#d5dade', { x: X(.18), y: 1.13, z }, 8); }
      if (k === 2) { plant0(X(.2), .92, z - .3); g.cyl(.03, .1, .3, '#e8edf2', { x: X(.2), y: 1.1, z: z + .25 }, 12).cone(.1, .26, '#ff6a4a', { x: X(.2), y: 1.38, z: z + .25 }, 12); for (let i = 0; i < 3; i++) g.box(.06, .16, .02, '#ff6a4a', { x: X(.2) + Math.cos(i * 2.1) * .1, y: 1, z: z + .25 + Math.sin(i * 2.1) * .1, ry: -i * 2.1 }); } }
    void c;
  }

  /* the lounge, under the big front windows: a round sofa full of pillows, a rug with planets on it */
  { const X = -11.2, Z = -29.05, C = '#6f86a6', P5 = ['#ffc94a', '#ff8a4a', '#8a6be8', '#3fbfae', '#ff8fb0', '#ffd98a']; for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * .33, x = X + Math.sin(a) * 1.55, z = Z + Math.cos(a) * 1.3; if (i % 2 === 0) p.can(x, z, .42); g.as(FEEL.cloth).at(x, 0, z, a, g => { g.rbox(.62, .3, .82, .09, mix(C, '#1c2838', .3), { y: .19 }).rbox(.6, .2, .78, .08, C, { y: .42, z: -.04 }).rbox(.62, .56, .26, .1, C, { y: .66, z: .34, rx: .12 }); if (i % 3 !== 1) g.rbox(.36, .34, .14, .07, P5[i % 6], { x: (i % 2 - .5) * .1, y: .68, z: .1, rx: .3, rz: (i - 4) * .08 }); }).as(); }
    g.cyl(1.72, 1.72, .02, '#2c3a66', { x: X, y: .012, z: Z + .5 }, 48).ring(1.7, .025, '#e8c878', { x: X, y: .02, z: Z + .5, rx: Math.PI / 2 }, 48); for (const [x, z, r, c] of [[-1.05, .35, .26, '#ff9a5a'], [.95, .8, .32, '#5fb8d8'], [.2, 1.25, .18, '#e88aa8'], [-.6, 1.1, .12, '#f3e2b0'], [1.25, .1, .14, '#9a80e0']]) g.cyl(r, r, .02, c, { x: X + x, y: .018, z: Z + .5 + z - .4 }, 22); g.lathe([[.46, .032], [.4, .032]], '#f3e2b0', { x: X + .95, z: Z + .9 }, 30); for (let i = 0; i < 14; i++) star(g, .05, '#f3e2b0', { x: X + Math.sin(i * 2.4) * (.7 + (i % 4) * .24), y: .027, z: Z + .5 + Math.cos(i * 2.4) * (.7 + (i % 4) * .24), rx: -Math.PI / 2 }, .004);
    p.can(X, Z + .35, .5); g.cyl(.52, .5, .08, wood, { x: X, y: .42, z: Z + .35 }, 32).cyl(.2, .3, .38, '#8a5a34', { x: X, y: .2, z: Z + .35 }, 20).lathe([[.05, .47], [.14, .5], [.19, .6]], '#e8edf2', { x: X - .18, z: Z + .28 }, 18); for (let i = 0; i < 9; i++) g.ball(.045, '#ffd27a', { x: X - .18 + Math.cos(i * 2.4) * .08, y: .6, z: Z + .28 + Math.sin(i * 2.4) * .08 }, 6); plant0(X + .24, .46, Z + .2); l.cone(.05, .16, '#7fd8ff', { x: X + .1, y: .54, z: Z + .6 }, 5);
    // a green dinosaur and a purple octopus live here
    g.as(FEEL.cloth).at(X - 1.22, .52, Z - .15, 2.1, g => { g.ball(.17, '#6cc04e', { y: .14, sy: 1.1 }, 14).ball(.13, '#6cc04e', { y: .38, z: .06, sz: 1.25 }, 14).cone(.09, .3, '#6cc04e', { y: .08, z: -.22, rx: -1.9 }, 10); for (let i = 0; i < 4; i++) g.cone(.04, .08, '#ffb04a', { y: .46 - i * .12, z: -.06 - i * .05, rx: -.7 }, 6); for (const s of [-1, 1]) g.ball(.022, '#101420', { x: s * .07, y: .43, z: .17 }, 6).ball(.06, '#6cc04e', { x: s * .13, y: .05, z: .1 }, 8); });
    g.at(X + 1.2, .5, Z - .2, -2.2, g => { g.ball(.2, '#9a6be8', { y: .26 }, 16); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cap(.045, .14, '#9a6be8', { x: Math.cos(a) * .17, y: .08, z: Math.sin(a) * .17, rz: Math.cos(a) * 1, rx: -Math.sin(a) * 1 }, 8); } for (const s of [-1, 1]) g.ball(.045, '#ffffff', { x: s * .08, y: .3, z: .17 }, 8).ball(.024, '#101420', { x: s * .08, y: .3, z: .21 }, 6); }).as(); }
  /* across the hall: an egg chair to hide in, a shelf of treasures and planets to kick */
  { p.can(13.4, -29.6, .68); g.at(13.4, 0, -29.6, .45, g => { g.cyl(.14, .4, .3, steel, { y: .15 }, 20).add(new THREE.SphereGeometry(.74, 30, 20, Math.PI * 1.2 - Math.PI / 2, Math.PI * 1.5), '#f1f3f5', { y: 1.02, sy: 1.12, ry: 0 }).add(new THREE.SphereGeometry(.69, 30, 20, Math.PI * 1.2 - Math.PI / 2, Math.PI * 1.5).scale(-1, 1, 1), '#ff9a4a', { y: 1.02, sy: 1.12, ry: Math.PI * .1 + Math.PI, feel: FEEL.cloth }).ball(.48, '#ffb066', { y: .56, sy: .42, feel: FEEL.cloth }, 18); });
    p.box(10.2, -30.5, 2.2, .5); g.rbox(2.2, 1.7, .42, .06, '#eef0f1', { x: 10.2, y: .85, z: -30.55 }); for (let i = 0; i < 6; i++) { const x = 9.52 + (i % 3) * .68, y = i < 3 ? 1.24 : .5; l.box(.58, .6, .01, '#f3dcae', { x, y, z: -30.335 }); g.box(.6, .03, .2, '#eef0f1', { x, y: y - .3, z: -30.24 }); }
    const sh = (i, f) => g.at(9.52 + (i % 3) * .68, i < 3 ? .95 : .21, -30.23, 0, f); sh(0, g => g.cyl(.06, .08, .26, '#f3f6fc', { y: .2 }, 12).cone(.06, .15, '#ff5d5d', { y: .41 }, 12).box(.24, .1, .02, '#ff5d5d', { y: .1 })); sh(1, g => { g.cyl(.03, .07, .1, wood, { y: .05 }, 10); }); star(l, .15, '#ff9a2a', { x: 10.2, y: 1.24, z: -30.21 }, .05); sh(2, g => plant0(0, 0, 0, g)); sh(3, g => { for (let i = 0; i < 5; i++) g.box(.055, .3 + (i % 3) * .04, .13, ['#ff8a4a', '#4aa8d8', '#ffc94a', '#8a6be8', '#5fbf6a'][i], { x: -.16 + i * .07, y: .17 }); }); sh(4, g => g.lathe([[.05, 0], [.11, .1], [.05, .26], [.08, .32]], '#4aa8b8', {}, 18)); sh(5, g => g.ball(.13, '#e8b06a', { y: .15 }, 16).ring(.19, .018, '#f3e2b0', { y: .15, rx: 1.2 }, 28));
    for (const [x, z, r, c] of [[11.7, -29.9, .3, '#5fa8e8'], [12.1, -30.4, .22, '#ff8a5a'], [15.1, -30.3, .34, '#b088e8']]) { p.can(x, z, r); g.ball(r, (a, b) => mix(c, '#ffffff', .5 + .5 * Math.sin(b / r * 7) > .62 ? .45 : 0), { x, y: r, z }, 20); } }

  /* galley */
  const counter = (x, z, w, dd) => { p.box(x, z, w, dd); g.rbox(w, .86, dd, .06, '#fff2dc', { x, y: .43, z }).rbox(w + .08, .08, dd + .08, .03, '#d8693a', { x, y: .9, z }); };
  counter(-11.2, -25.3, 3.8, .9); counter(-12.95, -22.9, .9, 3.2);
  g.cyl(.24, .2, .26, steel, { x: -12, y: 1.07, z: -25.3 }, 14).cyl(.18, .16, .2, '#ff5d5d', { x: -11.3, y: 1.04, z: -25.35 }, 14).cyl(.3, .3, .04, '#39426b', { x: -10.4, y: .96, z: -25.3 }, 16); l.cyl(.2, .2, .02, '#ff7a3a', { x: -10.4, y: .99, z: -25.3 }, 16);
  g.at(-12.95, .94, -22.5, 0, g => { g.dome(.55, '#d9744a', {}, 18).box(.06, .3, .5, D, { x: .5, y: .16 }); }); l.box(.03, .24, .4, '#ffa03a', { x: -12.41, y: 1.1, z: -22.5 });
  p.box(-1.35, -25.2, 1.7, 1.1); g.rbox(1.6, 2.5, 1, .14, '#ff6f61', { x: -1.35, y: 1.25, z: -25.25 }).box(.05, 1.6, .05, W, { x: -1.95, y: 1.4, z: -24.72 }).box(1.5, .03, .03, '#c2453a', { x: -1.35, y: 1.7, z: -24.74 });
  g.at(-3.9, 0, -25.2, 0, g => { g.rbox(1.6, 1.9, .9, .1, '#8fe0d6', { y: .95 }).ring(.42, .19, '#ffb0d0', { y: 2.35 }, 24).ring(.42, .2, '#d9924a', { y: 2.35, z: .06 }, 24); }); p.box(-3.9, -25.2, 1.7, 1); l.box(1.1, .5, .02, '#ffe7a0', { x: -3.9, y: 1.2, z: -24.74 });
  for (const [x, z, c] of [[-10.7, -16.1, '#ff8a3d'], [-3, -16.1, '#41b8e8']]) {
    p.can(x, z, 1.05); g.cyl(.12, .4, .78, steel, { x, y: .39, z }, 14).cyl(1.02, 1.02, .09, W, { x, y: .82, z }, 26).ring(1.02, .05, c, { x, y: .82, z, rx: Math.PI / 2 }, 30);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; stool(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, c); }
    g.cyl(.36, .36, .04, '#e8b45a', { x, y: .89, z }, 20).cyl(.31, .31, .05, '#ff6a3a', { x, y: .9, z }, 20); for (let i = 0; i < 6; i++) g.cyl(.045, .045, .06, '#b3261e', { x: x + Math.cos(i) * .18, y: .91, z: z + Math.sin(i * 1.7) * .18 }, 8);
    for (const s of [-1, 1]) g.cyl(.07, .055, .18, ['#6fdc4a', '#ff7ab8'][s > 0 ? 1 : 0], { x: x + s * .62, y: .95, z: z + s * .3 }, 10);
  }

  /* bunks: beds with a headboard, low enough to see who sleeps in them; tent, rug, telescope */
  const bunk = (x, z, ry, c) => { const c1 = Math.abs(Math.cos(ry)) > .5; p.box(x, z, c1 ? 1.3 : 2.5, c1 ? 2.5 : 1.3); g.at(x, 0, z, ry, g => { for (const [a, b] of [[-.58, -1.18], [.58, -1.18], [-.58, 1.18], [.58, 1.18]]) g.cyl(.05, .05, b < 0 ? 1.3 : .8, wood, { x: a, y: b < 0 ? .65 : .4, z: b }, 8); g.rbox(1.16, .7, .07, .05, wood, { y: .9, z: -1.18 }).rbox(1.16, .3, .07, .05, wood, { y: .58, z: 1.18 }); g.rbox(1.2, .14, 2.4, .05, wood, { y: .42 }).rbox(1.1, .2, 2.25, .08, W, { y: .57 }).rbox(1.14, .16, 1.5, .08, c, { y: .64, z: .36 }).rbox(.7, .16, .42, .08, '#fff', { y: .72, z: -.85 }); }); };
  BEDS.forEach((b, i) => bunk(b.x, b.z, b.ry, ['#ff7a88', '#52c8ff', '#7fdc5f', '#ffcf4a'][i]));
  g.at(3.1, 0, -16, .25, g => { const t = ['#ff9f43', '#ffb866']; for (const s of [-1, 1]) g.quad([s * 1.25, 0, 1.4], [s * 1.25, 0, -1.4], [0, 1.9, -1.4], [0, 1.9, 1.4], t[s > 0 ? 0 : 1]).quad([s * 1.25, 0, -1.4], [s * 1.25, 0, 1.4], [0, 1.9, 1.4], [0, 1.9, -1.4], t[s > 0 ? 0 : 1]); g.quad([-1.25, 0, -1.4], [0, 1.9, -1.4], [0, 1.9, -1.4], [1.25, 0, -1.4], '#e8842a').cyl(.04, .04, 3.1, wood, { y: 1.92, rx: Math.PI / 2 }, 6).rbox(1.6, .1, 2, .04, '#5f7bd8', { y: .06 }).ball(.2, '#c98b4a', { y: .3, z: -.2 }, 10).ball(.13, '#c98b4a', { y: .55, z: -.2 }, 10); for (const s of [-1, 1]) g.ball(.05, '#c98b4a', { x: s * .1, y: .65, z: -.2 }, 6); }); p.box(3.1, -16, 2.2, 2.6);
  for (let i = 0; i < 9; i++) l.ball(.055, ['#ffe48a', '#ff9ad0', '#8df0ff'][i % 3], { x: 1.2 + i * .5, y: 2.25 - Math.sin(i / 8 * Math.PI) * .3, z: -13.4 }, 6);
  g.cyl(1.7, 1.7, .03, '#ff9ad0', { x: 10.4, y: .015, z: -16 }, 30).cyl(1.25, 1.25, .035, '#ffd3ea', { x: 10.4, y: .02, z: -16 }, 30); g.ball(.55, '#52c8ff', { x: 11.8, y: .34, z: -14.6, sy: .7 }, 14).ball(.5, '#ffcf4a', { x: 9.2, y: .3, z: -14.4, sy: .7 }, 14); p.can(11.8, -14.6, .5); p.can(9.2, -14.4, .45);
  g.at(12.6, 0, -17.2, .7, g => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.cyl(.03, .03, 1.15, wood, { x: Math.cos(a) * .2, y: .52, z: Math.sin(a) * .2, rz: Math.cos(a) * .38, rx: -Math.sin(a) * .38 }, 6); } g.cyl(.11, .15, 1, '#ffb13d', { y: 1.3, rx: 1.05 }, 14).cyl(.16, .16, .1, W, { y: 1.55, z: .42, rx: 1.05 }, 14); }); p.can(12.6, -17.2, .4);

  /* core hall: the core itself is animated, this is its cradle */
  // a round stage in three steps with light under every edge, a big ring of lamps above, and rings let into the floor
  for (const [r, y, h] of [[2.5, 0, .14], [2.12, .14, .14], [1.76, .28, .14]]) { g.cyl(r, r, h, '#e4e2dc', { ...CORE, y: y + h / 2 }, 56).cyl(r + .02, r + .02, .03, '#f6f5f1', { ...CORE, y: y + h - .015 }, 56); l.ring(r + .015, .016, '#52c8ff', { ...CORE, y: y + .045, rx: Math.PI / 2 }, 64); }
  for (const [r, w, c] of [[3.3, .1, '#c9ccd0'], [4.1, .05, '#c9ccd0'], [5.9, .1, '#c9ccd0']]) g.lathe([[r + w, .008], [r, .008]], c, CORE, 72); l.lathe([[3.72, .012], [3.68, .012]], '#52c8ff', CORE, 72);
  p.w.lathe([[3.5, 3.19], [3.4, 2.98], [2.75, 2.98], [2.6, 3.19]], '#eceae4', CORE, 56); l.lathe([[2.84, 2.97], [3.31, 2.97]], '#fff6e6', CORE, 64);
  // two curved desks that watch over it
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = s * (.785 + (i - 2) * .16), x = CORE.x + Math.sin(a) * 4.9, z = CORE.z + Math.cos(a) * 4.9; if (i % 2 === 0) p.can(x, z, .4); g.at(x, 0, z, a, g => { g.rbox(.84, .8, .5, .06, '#dcdcd8', { y: .44 }).rbox(.86, .08, .62, .03, '#f2f1ed', { y: .87, z: .02 }).rbox(.8, .1, .44, .02, '#2c3642', { y: .04 }).rbox(.8, .36, .07, .03, '#3a4552', { y: 1.02, z: -.14, rx: -.4 }); }); l.at(x, 0, z, a, l => { l.box(.8, .025, .02, '#52c8ff', { y: .13, z: .24 }).box(.7, .27, .01, '#123a5c', { y: 1.035, z: -.103, rx: -.4 }); for (let k = 0; k < 4; k++) l.box(.1 + ((i * 3 + k * 5) % 7) * .07, .022, .006, k === 1 && i % 2 ? '#ffd27a' : '#7fdcff', { x: -.1 + ((i + k) % 3) * .05, y: 1.115 - k * .052, z: -.094 - (.08 - k * .052) * .42, rx: -.4 }); }); }
  g.lathe([[1.5, .4], [1.42, .56], [0, .56]], '#8ea4b4', CORE, 40).lathe([[1.3, .54], [1.4, .54], [1.34, .74], [1.24, .78]], '#dfe3e6', CORE, 40).lathe([[1.22, 2.5], [1.34, 2.56], [1.42, 2.8], [1.8, 3.19], [0, 3.19]], '#dfe3e6', CORE, 40); l.ring(1.4, .02, '#7fdcff', { ...CORE, y: .66, rx: Math.PI / 2 }, 48).ring(1.4, .02, '#7fdcff', { ...CORE, y: 2.68, rx: Math.PI / 2 }, 48); p.can(CORE.x, CORE.z, CORE.r);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.cyl(.045, .045, 2.2, '#c8d0d6', { x: Math.cos(a) * 1.36, y: 1.6, z: CORE.z + Math.sin(a) * 1.36 }, 12); }
  for (const [x, z] of [[-10.6, -9.6], [10.6, -9.6], [-10.6, 1.6], [10.6, 1.6]]) { p.can(x, z, .62); g.cyl(.4, .4, 3.2, '#e2e0da', { x, y: 1.6, z }, 28).lathe([[.62, 0], [.6, .1], [.46, .3], [.4, .5]], '#c3c8cc', { x, z }, 28).lathe([[.4, 2.6], [.5, 2.86], [.8, 3.19]], '#e2e0da', { x, z }, 28); for (const y of [.62, 2.5]) l.cyl(.41, .41, .035, '#52c8ff', { x, y, z }, 24, true); plant(x + (x < 0 ? -1 : 1) * 1.7, z + (z < 0 ? -2.3 : 2.3), 1.05); }
  { const slab = (hw, front, y0, y1, c) => { const n = 28, P = i => { const a = Math.PI * i / n, k = Math.abs(Math.cos(a)) ** .45 * Math.sign(Math.cos(a)); return [k * hw, -12.78 + (12.78 + front) * Math.sin(a) ** .45]; }; for (let i = 0; i < n; i++) { const [a, b] = P(i), [x, z] = P(i + 1); g.quad([x, y1, z], [a, y1, b], [a, y1, -12.79], [x, y1, -12.79], c).quad([x, y0, z], [a, y0, b], [a, y1, b], [x, y1, z], c); const L = hyp(x - a, z - b); l.box(.022, .022, L + .01, '#52c8ff', { x: (a + x) / 2, y: y1 - .012, z: (b + z) / 2, ry: Math.atan2(x - a, z - b) }); } };
    slab(5.2, -10.75, 0, .035, '#c4c9ce'); slab(4.9, -11.3, .03, .15, '#eceae4');
    g.rbox(9.5, 2.5, .1, .04, '#eceff1', { y: 1.5, z: -12.76 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i / 4 * 1.45; g.rbox(.34, 3.1, .1, .03, '#eceff1', { x: s * (4.72 + Math.sin(a) * .55), y: 1.6, z: -12.72 + (1 - Math.cos(a)) * .62, ry: -s * a }); } l.box(9.2, 2.2, .01, '#24506e', { y: 1.55, z: -12.7 }); for (const y of [.42, 2.68]) l.box(9.3, .035, .02, '#bfeaff', { y, z: -12.68 });
    g.rbox(10, .34, .9, .12, '#eceae4', { y: 3.02, z: -12.35 }); l.box(9.6, .04, .04, '#fff6e6', { y: 2.86, z: -11.96 }); }

  /* gym */
  const T = TRAMPOLINE; g.cyl(T.r, T.r, .1, '#2b3250', { x: T.x, y: .3, z: T.z }, 32).ring(T.r, .16, '#ff5d5d', { x: T.x, y: .32, z: T.z, rx: Math.PI / 2 }, 36); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cyl(.05, .05, .32, steel, { x: T.x + Math.cos(a) * T.r, y: .16, z: T.z + Math.sin(a) * T.r }, 8); } star(g, .7, '#ffcf4a', { x: T.x, y: .355, z: T.z, rx: -Math.PI / 2 }, .01);
  for (const x of [-4.1, -2]) { p.box(x, 6.6, 1.1, 2.1); g.rbox(1, .25, 2, .06, D, { x, y: .13, z: 6.7 }).box(.7, .02, 1.8, '#20263c', { x, y: .27, z: 6.75 }).cyl(.04, .04, 1.2, steel, { x: x - .45, y: .8, z: 5.95 }, 8).cyl(.04, .04, 1.2, steel, { x: x + .45, y: .8, z: 5.95 }, 8).rbox(1, .4, .1, .04, '#ff5d5d', { x, y: 1.4, z: 5.9, rx: .3 }); l.box(.6, .22, .02, '#8df0ff', { x, y: 1.42, z: 5.96, rx: .3 }); }
  g.at(-.25, 0, 15.3, -Math.PI / 2, g => { g.rbox(1.5, 1, .08, .04, W, { y: 2.5, z: -.1 }).ring(.3, .03, '#ff7a2f', { y: 2.2, z: -.48, rx: Math.PI / 2 }, 20).box(.5, .36, .02, '#ff5d5d', { y: 2.45, z: -.15 }); });
  for (const [x, z, c, r] of [[-1.3, 14.2, '#ff8a3d', .26], [-1.9, 16.9, '#ff8a3d', .26], [-.9, 17.2, '#41b8e8', .4], [-3.1, 17.1, '#6fdc4a', .5]]) g.ball(r, c, { x, y: r, z }, 16);
  p.box(-12.8, 15.9, .9, 3); g.rbox(.8, 1.1, 2.9, .06, D, { x: -12.85, y: .55, z: 15.9 }); for (let i = 0; i < 6; i++) { const z = 14.8 + (i % 3) * 1.1, y = i < 3 ? .75 : 1.2; g.cyl(.045, .045, .5, W, { x: -12.7, y, z, rx: Math.PI / 2 }, 8); for (const s of [-1, 1]) g.cyl(.16, .16, .12, ['#ff5d5d', '#ffc62e', '#41b8e8'][i % 3], { x: -12.7, y, z: z + s * .24, rx: Math.PI / 2 }, 14); }
  p.can(-9.9, 15.7, .45); g.cyl(.42, .5, .2, D, { x: -9.9, y: .1, z: 15.7 }, 18).cyl(.07, .07, .8, steel, { x: -9.9, y: .5, z: 15.7 }, 8).ball(.36, '#ff5db0', { x: -9.9, y: 1.3, z: 15.7, sy: 1.25 }, 16).ball(.05, '#fff', { x: -10, y: 1.42, z: 15.38 }, 6).ball(.05, '#fff', { x: -9.8, y: 1.42, z: 15.38 }, 6);

  /* garden */
  p.can(3.1, 8.2, .55); g.cyl(.28, .42, 1.8, '#9a6538', { x: 3.1, y: .9, z: 8.2 }, 12); for (const [x, y, z, r] of [[0, 2.35, 0, 1.05], [.8, 2.05, .3, .72], [-.8, 2.1, -.2, .75], [.1, 2.05, .85, .7], [-.1, 2.1, -.9, .7]]) g.ball(r, (a, b) => mix('#2f8f3e', '#9be35f', clamp(b / r * .5 + .5, 0, 1)), { x: 3.1 + x, y, z: 8.2 + z, sy: .8 }, 14); for (let i = 0; i < 7; i++) { const a = i * 2.4; g.ball(.13, '#ff5d5d', { x: 3.1 + Math.cos(a) * 1.05, y: 1.75 + (i % 3) * .3, z: 8.2 + Math.sin(a) * 1.05 }, 8); }
  for (const [x, z] of [[10.7, 6.4], [10.7, 8.4]]) { p.box(x, z, 3.9, 1.1); g.rbox(3.8, .5, 1, .07, wood, { x, y: .25, z }).box(3.6, .05, .82, '#5a3a28', { x, y: .5, z }); for (let i = 0; i < 6; i++) { const q = x - 1.5 + i * .6; z < 7 ? (g.cone(.13, .3, '#ff8a2f', { x: q, y: .56, z, rx: Math.PI }, 8), g.cone(.12, .4, '#4fc04a', { x: q, y: .85, z }, 6)) : (g.ball(.2, '#ff3f52', { x: q, y: .66, z, sy: 1.25 }, 10), g.cone(.17, .12, '#4fc04a', { x: q, y: .92, z }, 6)); } }
  g.cyl(1.75, 1.75, .06, '#cfd8e8', { x: 3, y: .03, z: 15.2 }, 30).cyl(1.5, 1.5, .07, '#3fb4e8', { x: 3, y: .035, z: 15.2 }, 30); for (const [x, z, r] of [[.6, .4, .36], [-.5, -.5, .3], [-.3, .8, .25]]) g.cyl(r, r, .03, '#5fcf5a', { x: 3 + x, y: .09, z: 15.2 + z }, 14); g.ball(.14, '#ff9ad0', { x: 3.6, y: .16, z: 15.6, sy: .7 }, 8);
  for (let i = 0; i < 5; i++) { const x = 10 + i * .75, h = 1.5 + (i % 2) * .35; g.cyl(.035, .045, h, '#4fae4a', { x, y: h / 2, z: 17.1 }, 6).cyl(.3, .3, .06, '#ffcf2e', { x, y: h, z: 17.02, rx: Math.PI / 2 - .15 }, 12).cyl(.15, .15, .08, '#7a4a22', { x, y: h, z: 16.99, rx: Math.PI / 2 - .15 }, 12).ball(.13, '#5fcf5a', { x: x + .13, y: h * .5, z: 17.1, sy: .4 }, 6); } p.box(11.5, 17.2, 3.8, .8);
  for (let i = 0; i < 26; i++) { const x = .7 + rnd() * 12, z = 5.6 + rnd() * 11.8; if (Math.abs(x - 7) < 1.5 || Math.abs(z - 11.5) < 1.5) continue; g.cone(.05, .28, '#8be05a', { x, y: .14, z, rz: .2 }, 4).cone(.05, .24, '#5fc04a', { x: x + .07, y: .12, z, rz: -.3 }, 4); if (i % 3 === 0) g.ball(.07, ['#ff9ad0', '#ffe14a', '#ffffff'][i % 3 + (i % 2)], { x: x + .12, y: .24, z }, 6); }

  p.can(7, 13.3, .5); g.lathe([[0, .05], [.42, .05], [.55, .5], [.5, .52], [.4, .3], [0, .3]], '#c9a15a', { x: 7, z: 13.3 }, 26).ring(.54, .045, '#a87d3c', { x: 7, y: .5, z: 13.3, rx: Math.PI / 2 }, 30); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .1 + (i % 3) * .12; g.ball(.13, ['#ff3f52', '#ff8a2f', '#8fd05a'][i % 3], { x: 7 + Math.cos(a) * q, y: .47 + (i % 2) * .06, z: 13.3 + Math.sin(a) * q }, 12); }

  /* aft corridor */
  for (const x of [-16.9, 16.9]) plant(x, 22.2, 1.15); for (const x of [-11.5, -9.2]) { p.box(x, 22.4, 1.8, .7); g.rbox(1.8, .16, .6, .06, '#ff8a3d', { x, y: .5, z: 22.4 }).box(.1, .45, .5, D, { x: x - .7, y: .22, z: 22.4 }).box(.1, .45, .5, D, { x: x + .7, y: .22, z: 22.4 }); }

  /* engine room */
  const turbine = (x, z, len, r) => { p.box(x, z, r * 2 + .3, len + .4); g.cyl(r, r, len, '#c9bfd6', { x, y: r + .15, z, rx: Math.PI / 2 }, 26); for (let i = 0; i <= 4; i++) g.ring(r, .13, i % 2 ? '#ff7a2f' : D, { x, y: r + .15, z: z - len / 2 + i * len / 4 }, 30); for (const s of [-1, 1]) { g.dome(r * .92, '#8d7f9c', { x, y: r + .15, z: z + s * len / 2, rx: s * Math.PI / 2 }, 22).box(r * 2.1, .4, .5, D, { x, y: .2, z: z + s * len * .35 }); } for (let i = 0; i < 3; i++) l.box(.5, .1, .7, '#ffa03a', { x: x + (x < -5 ? r : -r) * .94, y: r + .3, z: z - len * .28 + i * len * .28, rz: 0 }); };
  turbine(-11.2, 31, 9, 1.5); turbine(-1.4, 35.2, 3.4, 1.25);
  for (let i = 0; i < 5; i++) g.cyl(.13, .13, 14.6, ['#ff9f5c', '#8fd0ff', '#ffd36a', '#c9bfd6', '#ff9f5c'][i], { x: -13 + i * .42, y: 2.95 - (i % 2) * .18, z: 30.5, rx: Math.PI / 2 }, 10);
  p.box(-6, 37.2, 3.6, 1); g.rbox(3.5, 1, .9, .1, '#8a7a9c', { x: -6, y: .5, z: 37.25 }).rbox(3.3, .1, .8, .04, W, { x: -6, y: 1.04, z: 37.2, rx: -.15 }); for (let i = 0; i < 5; i++) { g.cyl(.2, .2, .06, W, { x: -7.3 + i * .65, y: 2, z: 37.72, rx: Math.PI / 2 }, 18); l.cyl(.16, .16, .02, ['#ffa03a', '#6fdc4a', '#ff5d5d', '#52e0ff', '#ffe14a'][i], { x: -7.3 + i * .65, y: 2, z: 37.68, rx: Math.PI / 2 }, 16); }
  for (const [x, z] of [[2.9, 24.4], [2.9, 27]]) { p.can(x, z, .75); g.cyl(.7, .7, 2.2, '#ff9f5c', { x, y: 1.2, z }, 22).dome(.7, '#ffb884', { x, y: 2.3, z }, 22, .4).cyl(.75, .75, .2, D, { x, y: .1, z }, 22).cyl(.715, .715, .25, '#ffd36a', { x, y: 1.4, z }, 22, true); }

  /* cargo bay: buggy, crates, the critter pen */
  crate(5.3, 24.4, 1.5, '#e0a04a', .06); crate(5.2, 26.1, 1.3, '#58b0d8', -.05); crate(5.3, 24.4, 1.1, '#ff7a88', .3, 1.5); crate(5.2, 36.8, 1.6, '#7fc163', .1); crate(6.9, 37, 1.2, '#e0a04a', -.15); crate(5.2, 36.8, 1, '#ffcf4a', .5, 1.6);
  p.box(14, 26, 2.2, 3.3); g.at(14, 0, 26, 0, g => { g.rbox(1.5, .35, 2.7, .12, '#ff5d5d', { y: .62 }).rbox(1.3, .5, .8, .12, W, { y: .9, z: .8 }).rbox(1.1, .5, .16, .06, D, { y: 1.05, z: .3 }).ring(.2, .035, D, { y: 1.12, z: -.42, rx: -.6 }, 16); for (const s of [-1, 1]) for (const z of [-.95, .95]) g.cyl(.45, .45, .36, '#2b2f48', { x: s * .92, y: .45, z, rz: Math.PI / 2 }, 20).cyl(.2, .2, .38, '#ffcf4a', { x: s * .93, y: .45, z, rz: Math.PI / 2 }, 12); for (const s of [-1, 1]) g.cyl(.04, .04, 1, steel, { x: s * .6, y: 1.35, z: .5 }, 8); g.box(1.24, .08, .08, steel, { y: 1.85, z: .5 }); }); for (const s of [-1, 1]) l.ball(.12, '#fff2b0', { x: 14 + s * .5, y: .68, z: 24.65, sz: .5 }, 10);
  { const { x, z, w: W1, d: D1 } = PEN; p.box(x, z, W1, D1); g.rbox(W1, .12, D1, .04, '#7fdc9a', { x, y: .06, z }); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) g.cyl(.1, .12, 1.3, '#e8c52a', { x: x + a * W1 / 2, y: .65, z: z + b * D1 / 2 }, 10); for (const y of [.35, .75, 1.15]) for (const a of [-1, 1]) { l.box(W1, .035, .035, '#7dffb8', { x, y, z: z + a * D1 / 2 }); l.box(.035, .035, D1, '#7dffb8', { x: x + a * W1 / 2, y, z }); } g.rbox(1, .4, .6, .1, '#ff9f5c', { x: x + 1.4, y: .3, z: z + 2 }).ball(.4, '#ffd36a', { x: x - 1.5, y: .4, z: z + 1.8 }, 14); }

  /* tool stands */
  for (const { tool, x, z, ry } of RACKS) { const c = TOOL_COLORS[tool]; p.box(x, z + (ry ? .15 : -.15), 1.2, .5); g.at(x, 0, z, ry, g => { g.rbox(1.15, .3, .7, .08, D, { y: .15, z: -.1 }).rbox(1.05, 2.1, .14, .06, mix(c, '#ffffff', .25), { y: 1.2, z: -.36 }); }); l.at(x, 0, z, ry, l => { l.box(1, .05, .03, c, { y: .31, z: .24 }).box(.9, .06, .03, c, { y: 2.12, z: -.27 }); }); }
}

/* ---- collisions and way finding ---- */
const boxes = [], cans = [];
for (const [axis, c, a, b, holes] of WALLS) {
  let at = a; const add = (s, e) => { if (e - s > .01) boxes.push(axis === 'x' ? [s, c - .2, e, c + .2] : [c - .2, s, c + .2, e]); };
  for (const h of holes.filter(h => !h.win).sort((p, q) => p.at - q.at)) { add(at, h.at - h.w / 2); at = h.at + h.w / 2; } add(at, b);
}
const walls = boxes.slice(), solid = (x, z) => walls.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
{ const nil = new Proxy(function () {}, { get: () => nil, apply: () => nil }), g = { at: () => g }, soft = new Proxy(g, { get: (t, k) => k === 'at' ? () => soft : () => soft });
  void nil; furnish({ g: soft, l: soft, w: soft, box: (x, z, w, dd) => boxes.push([x - w / 2, z - dd / 2, x + w / 2, z + dd / 2]), can: (x, z, r) => cans.push([x, z, r]) }); }
for (const { x, z } of SEATS) cans.push([x, z, .5]);
for (const { x, z } of TUBES) cans.push([x, z, .55]);

// Pushes a circle out of walls and furniture. Returns the push direction, or null when nothing was touched.
export function collide(o, r = .42) {
  let hx = 0, hz = 0, hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const [x0, z0, x1, z1] of boxes) {
      const cx = clamp(o.x, x0, x1), cz = clamp(o.z, z0, z1), dx = o.x - cx, dz = o.z - cz, q = dx * dx + dz * dz;
      if (q >= r * r) continue; hit = true;
      if (q > 1e-9) { const n = Math.sqrt(q), k = (r - n) / n; o.x += dx * k; o.z += dz * k; hx += dx / n; hz += dz / n; }
      else { const l = o.x - x0, rr = x1 - o.x, t = o.z - z0, b = z1 - o.z, m = Math.min(l, rr, t, b); if (m === l) { o.x = x0 - r; hx--; } else if (m === rr) { o.x = x1 + r; hx++; } else if (m === t) { o.z = z0 - r; hz--; } else { o.z = z1 + r; hz++; } }
    }
    for (const [x, z, cr] of cans) { const dx = o.x - x, dz = o.z - z, m = r + cr, q = dx * dx + dz * dz; if (q < m * m) { const n = Math.sqrt(q) || 1e-3; o.x = x + dx / n * m; o.z = z + dz / n * m; hx += dx / n; hz += dz / n; hit = true; } }
  }
  if (!hit) return null; const n = hyp(hx, hz) || 1; return [hx / n, hz / n];
}
// Way finding: which half-meter cells have room for a person, and a finer map for "can I walk straight there?".
const grid = (s, r) => { const w = Math.round(38 / s), h = Math.round(83 / s), g = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = -19 + (i + .5) * s, z = -43 + (j + .5) * s; g[j * w + i] = roomAt(x, z) && !boxes.some(b => { const dx = x - clamp(x, b[0], b[2]), dz = z - clamp(z, b[1], b[3]); return dx * dx + dz * dz < r * r; }) && !cans.some(c => hyp(x - c[0], z - c[1]) < r + c[2]) ? 1 : 0; } return { s, w, h, g, at: (x, z) => clamp(Math.floor((z + 43) / s), 0, h - 1) * w + clamp(Math.floor((x + 19) / s), 0, w - 1) }; };
const N = grid(.5, .41), M = grid(.25, .38), FAR = 1e9, cx = i => -19 + (i + .5) * .5, cz = j => -43 + (j + .5) * .5;
export const isFree = (x, z) => !!N.g[N.at(x, z)];
const walled = (x0, z0, x1, z1) => { for (let k = 1; k < 12; k++) if (solid(x0 + (x1 - x0) * k / 12, z0 + (z1 - z0) * k / 12)) return true; return false; };
// The closest cell that can be stood on, not through a wall.
function nearest(x, z, ok = c => N.g[c]) { const c0 = N.at(x, z); if (ok(c0)) return c0; const i = c0 % N.w, j = (c0 / N.w) | 0; let b = -1, m = 1e9; for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) { const a = i + di, e = j + dj; if (a < 0 || e < 0 || a >= N.w || e >= N.h) continue; const c = e * N.w + a, q = (cx(a) - x) ** 2 + (cz(e) - z) ** 2; if (q < m && ok(c) && !walled(x, z, cx(a), cz(e))) { m = q; b = c; } } return b; }
// Walking distance to (x, z) from everywhere, in eighths of a meter. Walk downhill to get there.
const NEXT = [[1, 0, 4], [-1, 0, 4], [0, 1, 4], [0, -1, 4], [1, 1, 6], [1, -1, 6], [-1, 1, 6], [-1, -1, 6]];
export function field(x, z) {
  const f = new Float32Array(N.w * N.h).fill(FAR), start = nearest(x, z), Q = Array.from({ length: 8 }, () => []); if (start < 0) return f; f[start] = 0; Q[0].push(start);
  for (let d = 0, left = 1; left > 0; d++) { const q = Q[d % 8]; for (let h = 0; h < q.length; h++) { const c = q[h]; left--; if (f[c] !== d) continue; const i = c % N.w, j = (c / N.w) | 0; for (const [dx, dz, w] of NEXT) { const a = i + dx, b = j + dz, n = b * N.w + a; if (a < 0 || b < 0 || a >= N.w || b >= N.h || !N.g[n] || f[n] <= d + w || (dx && dz && !(N.g[j * N.w + a] && N.g[b * N.w + i]))) continue; f[n] = d + w; Q[(d + w) % 8].push(n); left++; } } q.length = 0; }
  return f;
}
// How far it is to walk, in meters.
export const fieldAt = (f, x, z) => { const c = nearest(x, z, c => f[c] < FAR); return c < 0 ? FAR : f[c] / 8; };
// Can someone walk straight there? The first half meter doesn't count: they may be leaning on the furniture.
function clear(x0, z0, x1, z1) { const d = hyp(x1 - x0, z1 - z0); for (let t = .5; t < d; t += .2) if (!M.g[M.at(x0 + (x1 - x0) * t / d, z0 + (z1 - z0) * t / d)]) return false; return !walled(x0, z0, x1, z1); }
// Best direction from (x, z) down the field, heading for the farthest point in plain sight.
export function downhill(f, x, z) {
  let c = nearest(x, z, c => f[c] < FAR); if (c < 0) return [0, 0]; let bx = cx(c % N.w), bz = cz((c / N.w) | 0); const off = c !== N.at(x, z);
  for (let k = 0; k < 16; k++) { const i = c % N.w, j = (c / N.w) | 0; let n = c, best = f[c]; for (const [dx, dz] of NEXT) { const a = i + dx, b = j + dz; if (a < 0 || b < 0 || a >= N.w || b >= N.h || (dx && dz && !(N.g[j * N.w + a] && N.g[b * N.w + i]))) continue; const v = f[b * N.w + a]; if (v < best) { best = v; n = b * N.w + a; } } if (n === c) break; c = n; const px = cx(c % N.w), pz = cz((c / N.w) | 0); if ((k || off) && !clear(x, z, px, pz)) break; bx = px; bz = pz; }
  const n = hyp(bx - x, bz - z); return n < .12 ? [0, 0] : [(bx - x) / n, (bz - z) / n];
}
// A random free spot inside a room.
export function spot(id, r = Math.random, pad = 1.2) { const q = room(id); for (let i = 0; i < 80; i++) { const x = q.x0 + pad + r() * (q.x1 - q.x0 - pad * 2), z = q.z0 + pad + r() * (q.z1 - q.z0 - pad * 2); if (isFree(x, z) && isFree(x + .6, z) && isFree(x - .6, z) && isFree(x, z + .6) && isFree(x, z - .6)) return { x, z }; } return { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 }; }

/* ---- the picture ---- */
const lampsOf = q => { const out = [], nx = Math.max(1, Math.round((q.x1 - q.x0) / 4.6)), nz = Math.max(1, Math.round((q.z1 - q.z0) / 4.6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([q.x0 + (i + .5) * (q.x1 - q.x0) / nx, q.h - .12, q.z0 + (j + .5) * (q.z1 - q.z0) / nz]); return out; };
for (const q of ROOMS) { q.lamps = lampsOf(q); q.glare = q.lamps.map(([x, y, z]) => [x, Math.min(y, 4.2), z]); }
const wallDist = (x, z) => { let m = 9; for (const [x0, z0, x1, z1] of boxes) { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), q = dx * dx + dz * dz; if (q < m) m = q; } return Math.sqrt(m); };
// Works out the light on every point of a shape once, and remembers which room it is in.
function bake(g) {
  const n = g.count, L = new Float32Array(n * 3), G = new Float32Array(n * 2), I = new Float32Array(n), P = g.pos, Q = g.nor, T = g.idx, mid = new Float32Array(n * 2); let last = ROOMS[0];
  // a point on the edge between two rooms belongs to the room its triangle is in
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 2; k++) { const m = (P[T[i] * 3 + k * 2] + P[T[i + 1] * 3 + k * 2] + P[T[i + 2] * 3 + k * 2]) / 3; mid[T[i] * 2 + k] = mid[T[i + 1] * 2 + k] = mid[T[i + 2] * 2 + k] = m; }
  for (let i = 0; i < n; i++) {
    const nx = Q[i * 3], ny = Q[i * 3 + 1], nz = Q[i * 3 + 2], x = P[i * 3] + nx * .08, y = P[i * 3 + 1], z = P[i * 3 + 2] + nz * .08;
    const mx = mid[i * 2] + nx * .08, mz = mid[i * 2 + 1] + nz * .08, q = mx >= last.x0 && mx <= last.x1 && mz >= last.z0 && mz <= last.z1 ? last : roomAt(mx, mz) || last; last = q; I[i] = ROOMS.indexOf(q);
    let e = .25 + .09 * ny + .05 * (nx - nz); // soft sky light, with a hint of side so shapes read
    for (const [lx, ly, lz] of q.glare) { const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz, D = Math.sqrt(d2); e += 1.1 * Math.max(0, (nx * dx + ny * dy + nz * dz) / D * .86 + .14) / (1 + d2 * .16); }
    let ao = 1; if (ny > .9 && y < .12) ao = .66 + .34 * smooth(0, 1.1, wallDist(x, z)); else if (Math.abs(ny) < .5) ao = .62 + .38 * smooth(0, .9, y); else if (ny < -.5) ao = y < 2.4 ? .5 : .8;
    e = Math.min(1.3, e * ao); L[i * 3] = e * q.light[0]; L[i * 3 + 1] = e * q.light[1]; L[i * 3 + 2] = e * q.light[2];
    G[i * 2] = Math.exp(-y * 1.6) * (ny > .9 ? .34 : .6) * ao;
    if (q.id === 'core') { const dx = -x, dy = 1.7 - y, dz = CORE.z - z, d2 = dx * dx + dy * dy + dz * dz; G[i * 2 + 1] = .9 * Math.max(.12, (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2)) / (1 + d2 * .035); }
  }
  return g.build({ aBake: [L, 3], aGlow: [G, 2], aRoom: [I, 1] });
}
// The light on all the floors, painted once as a picture from above: pools under the lamps, soft shadows along walls and under furniture.
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: w < 400 })]; };
function floorLight() {
  const S = 9, W = 38 * S, H = 83 * S, [c, g] = paper(W, H), [sm, k] = paper(76, 166), im = k.createImageData(76, 166); let last = ROOMS[0];
  for (let j = 0; j < 166; j++) for (let i = 0; i < 76; i++) { const x = -19 + (i + .5) / 2, z = -43 + (j + .5) / 2, q = roomAt(x, z) || last, o = (j * 76 + i) * 4; last = q; let e = .27; for (const [lx, ly, lz] of q.glare) { const d2 = (lx - x) ** 2 + ly * ly + (lz - z) ** 2; e += 1.16 * (ly / Math.sqrt(d2) * .86 + .14) / (1 + d2 * .15); } for (let n = 0; n < 3; n++) im.data[o + n] = clamp(e * q.light[n] / 1.3, 0, 1) * 255; im.data[o + 3] = 255; }
  k.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sm, 0, 0, W, H);
  const X = x => (x + 19) * S, Z = z => (z + 43) * S, shade = (blur, a, f) => { g.save(); g.shadowColor = `rgba(22,16,58,${a})`; g.shadowBlur = blur * S; g.shadowOffsetX = 4000; g.fillStyle = '#000'; f(); g.restore(); }, rect = b => g.fillRect(X(b[0]) - 4000, Z(b[1]), (b[2] - b[0]) * S, (b[3] - b[1]) * S), disc = b => { g.beginPath(); g.arc(X(b[0]) - 4000, Z(b[1]), b[2] * S, 0, 7); g.fill(); };
  for (const b of walls) { shade(5, .5, () => rect(b)); shade(2, .55, () => rect(b)); shade(.5, .62, () => rect(b)); } for (const b of boxes.slice(walls.length)) { shade(2.2, .5, () => rect(b)); shade(.55, .75, () => rect(b)); } for (const b of cans) { shade(1.8, .48, () => disc(b)); shade(.45, .72, () => disc(b)); }
  g.globalCompositeOperation = 'lighter'; const pool = (x, z, r, color, a) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * S), k = col(color), s = [k.r, k.g, k.b].map(v => Math.round(v * 255)); q.addColorStop(0, `rgba(${s},${a})`); q.addColorStop(1, `rgba(${s},0)`); g.fillStyle = q; g.fillRect(X(x - r), Z(z - r), r * 2 * S, r * 2 * S); };
  for (const [axis, at, , , holes] of WALLS) for (const h of holes) for (const s of [-1, 1]) { const [x, z] = axis === 'x' ? [h.at, at + s * 1.1] : [at + s * 1.1, h.at], q = roomAt(x, z); if (!q) continue; if (h.win) pool(x, z, Math.min(2.6, h.w * .7), '#7fb0ff', .16); else pool(x, z, 1.9, room(h.to[s > 0 ? 1 : 0])?.trim || '#ffffff', .34); }
  for (const r of RACKS) pool(r.x, r.z + (r.ry ? -.6 : .6), 1, TOOL_COLORS[r.tool], .5); for (const s of [-1, 1]) pool(s * 6.4, -33.6, 2, s < 0 ? '#ffb13d' : '#6fdc4a', .16); pool(0, -36.4, 6, '#52e0ff', .12);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}
// How closed in every spot is: walls in red, furniture in green, blurred by hand because not every browser can blur a canvas.
function closedIn() {
  const S = 6, W = 38 * S, H = 83 * S, d = new Uint8Array(W * H * 4), put = f => { let a = new Float32Array(W * H), b = new Float32Array(W * H); f(a); for (let n = 0; n < 2; n++) { const r = 3, w = 1 / (2 * r + 1); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[j * W + clamp(i + k, 0, W - 1)]; b[j * W + i] = s * w; } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += b[clamp(j + k, 0, H - 1) * W + i]; a[j * W + i] = s * w; } } return a; };
  const box = (a, b) => { for (let j = Math.max(0, Math.round((b[1] + 43) * S)); j < Math.min(H, Math.round((b[3] + 43) * S)); j++) for (let i = Math.max(0, Math.round((b[0] + 19) * S)); i < Math.min(W, Math.round((b[2] + 19) * S)); i++) a[j * W + i] = 1; };
  const R = put(a => walls.forEach(b => box(a, b))), G = put(a => { boxes.slice(walls.length).forEach(b => box(a, b)); for (const [x, z, r] of cans) for (let j = 0; j < H; j++) { const dz = (j + .5) / S - 43 - z; if (Math.abs(dz) < r) { const w = Math.sqrt(r * r - dz * dz); box(a, [x - w, (j / S) - 43, x + w, (j + 1) / S - 43]); } } });
  for (let i = 0; i < W * H; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = G[i] * 255; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// Wall panels, four kinds. Red is height (dark seams), green is dirt, blue is where the room's own color is painted on.
function panelTex() {
  const [c, g] = paper(1024, 1024), H = v => `rgb(${v},255,255)`, D = v => `rgb(255,${v},255)`, PAINT = 'rgb(255,255,0)'; g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.globalCompositeOperation = 'multiply'; g.lineJoin = 'round';
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, line = (col, w) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(); }, fill = col => { g.fillStyle = col; g.fill(); }, screw = (x, y, r = 7) => { g.beginPath(); g.arc(x, y, r, 0, 7); fill(H(120)); line(D(120), 3); }, say = (t, x, y, s, col = D(70)) => { g.font = `800 ${s}px "Segoe UI",system-ui,sans-serif`; g.fillStyle = col; g.fillText(t, x, y); };
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate((k % 2) * 512, k < 2 ? 512 : 0); g.beginPath(); g.rect(0, 0, 512, 512); g.clip(); g.beginPath(); g.rect(0, 0, 512, 512); line(D(150), 34); line(H(30), 12); const dust = g.createLinearGradient(0, 380, 0, 512); dust.addColorStop(0, D(255)); dust.addColorStop(1, D(214)); g.fillStyle = dust; g.fillRect(0, 380, 512, 132);
    if (k === 0) { rr(40, 40, 432, 432, 30); line(H(150), 4); for (const x of [66, 446]) for (const y of [66, 446]) screw(x, y); }
    if (k === 1) { rr(60, 214, 392, 226, 26); line(H(60), 8); for (let i = 0; i < 8; i++) { rr(88, 236 + i * 24, 336, 11, 5); fill(H(70)); line(D(110), 2); } rr(60, 78, 210, 34, 8); fill(PAINT); say('AIR 04', 70, 172, 44); for (const x of [420, 446]) screw(x, 96, 9); }
    if (k === 2) { rr(64, 54, 384, 404, 64); line(H(20), 11); rr(92, 82, 328, 348, 44); line(H(170), 3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; screw(256 + Math.cos(a) * 168, 256 + Math.sin(a) * 178, 8); } rr(196, 236, 120, 40, 20); fill(H(110)); line(D(90), 4); g.beginPath(); g.moveTo(256, 130); g.lineTo(300, 184); g.lineTo(212, 184); g.closePath(); fill(PAINT); say('PULL', 205, 340, 42); }
    if (k === 3) { g.beginPath(); g.moveTo(170, 0); g.lineTo(170, 512); g.moveTo(342, 0); g.lineTo(342, 512); line(H(70), 7); for (let i = 0; i < 9; i++) { g.beginPath(); const x = -20 + i * 64; g.moveTo(x, 486); g.lineTo(x + 34, 486); g.lineTo(x + 78, 430); g.lineTo(x + 44, 430); g.closePath(); fill(PAINT); } rr(200, 70, 112, 160, 16); line(H(60), 6); for (let i = 0; i < 4; i++) { rr(218, 92 + i * 32, 76, 14, 7); fill(D(120)); } say('C-7', 32, 100, 54); for (const y of [60, 390]) { screw(30, y); screw(482, y); } }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const STYLE = { garden: 1, engine: 2, cargo: 2, port: 2, star: 2, gym: 3, bunks: 3 }, ROUGH = { bridge: .2, foyer: .22, core: .16, galley: .18, gym: .24, bunks: .42, garden: .95, engine: .42, cargo: .46, port: .34, star: .34, aft: .24 };
let told; // tells the material about the rooms, once for the page
function tellRooms() {
  if (told) return; told = true; const V4 = (c, w) => { const k = col(c); return new THREE.Vector4(k.r, k.g, k.b, w); };
  for (const q of ROOMS) { ROOMU.uBox.value.push(new THREE.Vector4(q.x0, q.z0, q.x1, q.z1)); ROOMU.uWallC.value.push(V4(q.wall, q.h)); ROOMU.uFloorC.value.push(V4(q.floor, ROUGH[q.id])); ROOMU.uTrimC.value.push(V4(q.trim, STYLE[q.id] || 0)); ROOMU.uLamps.value.push(new THREE.Vector4(Math.max(1, Math.round((q.x1 - q.x0) / 4.6)), Math.max(1, Math.round((q.z1 - q.z0) / 4.6)), 7, 0)); }
  ROOMU.uLm.value = floorLight(); ROOMU.uOc.value = closedIn(); ROOMU.uPanel.value = panelTex();
}

const WALLS_FEEL = [.36, 0, .2, 0];
function buildWalls(g, l, sign, panes) {
  const T = .2;
  for (const [axis, c, a, b, holes, H = WALL] of WALLS) {
    const xs = [a, b], ys = [0, .3, .82, .94, CUT, 2.1, 2.7, WALL]; if (H > WALL) ys.push(4.2, 5.2, H);
    for (const h of holes) { xs.push(h.at - h.w / 2, h.at + h.w / 2); if (!ys.includes(h.y0)) ys.push(h.y0); if (!ys.includes(h.y1)) ys.push(h.y1); }
    xs.sort((p, q) => p - q); ys.sort((p, q) => p - q);
    const X = []; for (let i = 0; i < xs.length - 1; i++) { const n = Math.max(1, Math.ceil((xs[i + 1] - xs[i]) / 1.5)); for (let k = 0; k < n; k++) X.push([xs[i] + (xs[i + 1] - xs[i]) * k / n, xs[i] + (xs[i + 1] - xs[i]) * (k + 1) / n]); }
    const inHole = (u, y) => holes.find(h => Math.abs(u - h.at) < h.w / 2 && y > h.y0 && y < h.y1);
    const P = (u, y, s) => axis === 'x' ? [u, y, c + s * T] : [c + s * T, y, u];
    for (const s of [-1, 1]) for (const [u0, u1] of X) {
      if (u1 - u0 < .001) continue; const m = (u0 + u1) / 2, q = axis === 'x' ? roomAt(m, c + s * .5) : roomAt(c + s * .5, m);
      const flip = axis === 'x' ? s < 0 : s > 0;
      for (let k = 0; k < ys.length - 1; k++) {
        const y0 = ys[k], y1 = ys[k + 1], y = (y0 + y1) / 2; if (inHole(m, y)) continue; if (!q && y > .9) { } if (q && y0 >= q.h) continue;
        const cc = !q ? (y < 1 ? '#ff8a3d' : '#dfe6f7') : y < .3 ? mix(q.wall, '#2b3240', .62) : y < .82 ? mix(q.wall, q.trim, .1) : y < .94 ? q.trim : y > 2.7 && q.h === WALL ? mix(q.wall, q.trim, .16) : q.wall;
        const [p0, p1] = flip ? [u1, u0] : [u0, u1]; g.as(WALLS_FEEL).quad(P(p0, y0, s), P(p1, y0, s), P(p1, y1, s), P(p0, y1, s), cc, [p0, 2 + y0, p1, 2 + y0, p1, 2 + y1, p0, 2 + y1]).as();
      }
    }
    const top = (u0, u1, y, cc) => { const A = P(u0, y, 1), B = P(u1, y, 1), C = P(u1, y, -1), D = P(u0, y, -1); axis === 'x' ? g.quad(A, B, C, D, cc) : g.quad(D, C, B, A, cc); };
    for (const [u0, u1] of X) { const h = holes.find(h => Math.abs((u0 + u1) / 2 - h.at) < h.w / 2); if (!h) top(u0, u1, CUT - .02, '#f7faff'); else if (h.win) top(u0, u1, h.y0, '#c8d4f2'); }
    for (const h of holes) {
      const u0 = h.at - h.w / 2, u1 = h.at + h.w / 2, q = axis === 'x' ? roomAt(h.at, c + .5) || roomAt(h.at, c - .5) : roomAt(c + .5, h.at) || roomAt(c - .5, h.at), tc = h.win ? '#c9d2dc' : mix(q.trim, '#eef1f4', .78);
      const side = (u, k) => { const A = P(u, h.y0, 1), B = P(u, h.y0, -1), C = P(u, h.y1, -1), D = P(u, h.y1, 1); (axis === 'x') === (k > 0) ? g.quad(A, B, C, D, tc) : g.quad(B, A, D, C, tc); }; side(u0, 1); side(u1, -1);
      { const A = P(u0, h.y1, -1), B = P(u1, h.y1, -1), C = P(u1, h.y1, 1), D = P(u0, h.y1, 1); axis === 'x' ? g.quad(A, B, C, D, tc) : g.quad(D, C, B, A, tc); }
      const bar = (u, y, su, sy, sd, cc, G = g) => { const [x, yy, z] = P(u, y, 0); G.rbox(axis === 'x' ? su : sd, sy, axis === 'x' ? sd : su, .05, cc, { x, y: yy, z }); };
      if (h.win) { const k = axis === 'x' ? (roomAt(h.at, c + .5) ? 1 : -1) : (roomAt(c + .5, h.at) ? 1 : -1), A = P(u0, h.y0, 0), B = P(u1, h.y0, 0), C = P(u1, h.y1, 0), D = P(u0, h.y1, 0); (axis === 'x') === (k > 0) ? panes.quad(A, B, C, D, '#9fd0ff') : panes.quad(B, A, D, C, '#9fd0ff'); }
      if (h.win) { if (H === WALL) { for (const u of [u0, u1]) bar(u, (h.y0 + h.y1) / 2, .14, h.y1 - h.y0 + .14, .52, '#dfe5ea'); for (const y of [h.y0, h.y1]) bar(h.at, y, h.w + .14, .14, .52, '#dfe5ea'); } }
      else {
        for (const u of [u0, u1]) { bar(u, h.y1 / 2, .3, h.y1, .62, '#e6eaee'); }
        bar(h.at, h.y1 + .06, h.w + .3, .26, .62, '#e6eaee');
        // each side of a door shows a picture of the room behind it
        const [pos, neg] = h.to; for (const s of [-1, 1]) { const to = room(s > 0 ? neg : pos), here = room(s > 0 ? pos : neg), [x, , z] = P(h.at, 0, s * 1.62); if (!to) continue;
          { const [gx, , gz] = P(h.at, 0, s * 1.58); axis === 'x' ? l.box(h.w - .2, .06, .02, to.trim, { x: gx, y: h.y1 + .06, z: gz }) : l.box(.02, .06, h.w - .2, to.trim, { x: gx, y: h.y1 + .06, z: gz }); for (const u of [u0, u1]) { const [ax, , az] = P(u, 0, s * 1.57); axis === 'x' ? l.box(.05, h.y1 - .5, .02, to.trim, { x: ax, y: h.y1 / 2, z: az }) : l.box(.02, h.y1 - .5, .05, to.trim, { x: ax, y: h.y1 / 2, z: az }); } }
          if (to.icon) sign(to.icon, x, 2.97, z, axis === 'x' ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2), here, to); }
      }
    }
  }
}
const hullShape = () => { const s = new THREE.Shape(); s.moveTo(0, 47.5); s.bezierCurveTo(5, 47.5, 9.5, 45, 10.4, 40); s.lineTo(11, 34.5); s.bezierCurveTo(13, 33.4, 20, 33, 20.4, 28); s.lineTo(20.4, 8); s.lineTo(29, -8); s.lineTo(29, -17); s.lineTo(20.4, -20); s.lineTo(20.4, -23); s.bezierCurveTo(20, -26, 18.6, -25, 18, -27); s.lineTo(17.6, -40); s.lineTo(-15.6, -40); s.lineTo(-16, -27); s.bezierCurveTo(-17, -25, -20, -26, -20.4, -23); s.lineTo(-20.4, -20); s.lineTo(-29, -17); s.lineTo(-29, -8); s.lineTo(-20.4, 8); s.lineTo(-20.4, 28); s.bezierCurveTo(-20, 33, -13, 33.4, -11, 34.5); s.lineTo(-10.4, 40); s.bezierCurveTo(-9.5, 45, -5, 47.5, 0, 47.5); return s; };

export class Ship {
  // cut: the TV can slice the walls to look in from above
  constructor({ cut = false } = {}) {
    this.group = new THREE.Group(); this.top = new THREE.Group(); this.group.add(this.top);
    tellRooms(); const panes = new Geo(), floor = new Geo(), walls = new Geo(), props = new Geo(), ceil = new Geo(), lights = new Geo(), roofLights = new Geo(), signs = []; props.calm(.52, .84); walls.calm(.4, .95);
    for (const q of ROOMS) {
      const nx = Math.ceil((q.x1 - q.x0) / 1.25), nz = Math.ceil((q.z1 - q.z0) / 1.25), X = i => q.x0 + (q.x1 - q.x0) * i / nx, Z = j => q.z0 + (q.z1 - q.z0) * j / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = q.id === 'galley' && (i + j) % 2 ? '#8f887a' : q.id === 'garden' ? mix(q.floor, '#6f8a5a', ((i * 7 + j * 13) % 5) / 8) : q.floor; floor.quad([X(i), 0, Z(j + 1)], [X(i + 1), 0, Z(j + 1)], [X(i + 1), 0, Z(j)], [X(i), 0, Z(j)], c, [X(i) / 2, Z(j + 1) / 2, X(i + 1) / 2, Z(j + 1) / 2, X(i + 1) / 2, Z(j) / 2, X(i) / 2, Z(j) / 2]); }
      const cx = Math.ceil(nx / 2), cz = Math.ceil(nz / 2); for (let i = 0; i < cx; i++) for (let j = 0; j < cz; j++) { const a = q.x0 + (q.x1 - q.x0) * i / cx, b = q.x0 + (q.x1 - q.x0) * (i + 1) / cx, c = q.z0 + (q.z1 - q.z0) * j / cz, e = q.z0 + (q.z1 - q.z0) * (j + 1) / cz; ceil.quad([a, q.h, c], [b, q.h, c], [b, q.h, e], [a, q.h, e], mix(q.wall, '#ffffff', .35), [0, 2, 1, 2, 1, 3, 0, 3]); }
      const lc = mix('#ffffff', q.trim, .12); for (const [x, y, z] of q.lamps) { if (q.id === 'core' && hyp(x - CORE.x, z - CORE.z) < 4.2) continue; roofLights.rbox(1.7, .06, .55, .03, lc, { x, y: y + .08, z }); }
    }
    for (const s of STRIPS) floor.quad([s.x0, .012, s.z1], [s.x1, .012, s.z1], [s.x1, .012, s.z0], [s.x0, .012, s.z0], '#2c3036', [0, -9, 1, -9, 1, -9, 0, -9]);
    const icons = [], uvOf = k => { let i = icons.indexOf(k); if (i < 0) i = icons.push(k) - 1; return [(i % 4) / 4, Math.floor(i / 4) / 4]; };
    const sg = new Geo(), sign = (icon, x, y, z, ry, here, to) => { props.at(x, y, z, ry, g => g.rbox(.74, .62, .07, .06, mix(to.trim, '#ffffff', .2), { z: .02 })); const [u, v] = uvOf(icon); sg.at(x, y, z, ry, g => g.quad([.26, -.26, -.03], [-.26, -.26, -.03], [-.26, .26, -.03], [.26, .26, -.03], '#ffffff', [u, 1 - v - .25, u + .25, 1 - v - .25, u + .25, 1 - v, u, 1 - v])); };
    buildWalls(walls, lights, sign, panes);
    furnish({ g: props, l: lights, w: walls, box() {}, can() {} });
    const m = baked(), mt = baked({ kind: 'floor', cut }), mp = baked({ kind: 'wall', cut }), mg = baked({ kind: 'glass', cut }); this.mats = [m, mt, mp, mg];
    const add = (geo, mat, to = this.group) => { const o = new THREE.Mesh(geo, mat); to.add(o); return o; };
    this.floor = add(bake(floor), mt); this.walls = add(bake(walls), mp); this.props = add(bake(props), m); add(bake(ceil), mp, this.top); this.panes = add(bake(panes), mg); this.panes.renderOrder = 3;
    this.lights = add(lights.build(), glow({ fade: .55, cut })); add(roofLights.build(), glow({ fade: 1 }), this.top);
    const atlas = tex(512, 512, (g, w) => { g.fillStyle = '#18224d'; g.fillRect(0, 0, w, w); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; icons.forEach((k, i) => g.fillText(k, (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 70)); });
    this.signs = add(sg.build(), glow({ map: atlas, fade: .3, cut, hot: .1 }));
    // tools waiting on their stands
    const tg = {}; for (const r of RACKS) { const o = new THREE.Mesh(toolGeo(r.tool), crewMat()); o.position.set(r.x, 1.2, r.z + (r.ry ? .05 : -.05)); o.rotation.set(0, r.ry + Math.PI / 2, r.tool === 'net' ? Math.PI / 2 : 0, 'YXZ'); if (r.tool === 'net') o.position.y = .85; o.scale.setScalar(r.tool === 'net' ? 1.15 : 1.7); this.group.add(o); (tg[r.tool] ||= []).push(o); } this.tools = tg;
    // zoom strips
    const arrows = tex(64, 64, g => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 44); g.lineTo(32, 14); g.lineTo(58, 44); g.lineTo(58, 60); g.lineTo(32, 30); g.lineTo(6, 60); g.fill(); }, { repeat: true });
    this.arrows = STRIPS.map(s => { const g = new Geo(), n = (s.z1 - s.z0) / 1.6, f = s.dir < 0; g.quad([s.x0, .03, s.z1], [s.x1, .03, s.z1], [s.x1, .03, s.z0], [s.x0, .03, s.z0], s.dir < 0 ? '#ff9aa8' : '#8dffc0', f ? [0, 0, 1, 0, 1, n, 0, n] : [0, n, 1, n, 1, 0, 0, 0]); const map = arrows.clone(); map.needsUpdate = true; const o = add(g.build(), glow({ map, transparent: true, depthWrite: false, fade: .3 })); o.userData.map = map; return o; });
    // outside plating, for the cutaway view from above
    const hull = new Geo().calm(.35, .72); hull.add(new THREE.ExtrudeGeometry(hullShape(), { depth: 1.6, bevelEnabled: true, bevelSize: .7, bevelThickness: .6, bevelSegments: 3, curveSegments: 10 }), (x, y) => Math.abs(x) > 21.5 ? '#ff7a2a' : '#aebcdf', { rx: -Math.PI / 2, y: -2.45 });
    for (const s of [-1, 1]) hull.rbox(1.2, .8, 14, .3, '#ff8a3d', { x: s * 28.6, y: -.7, z: 12 }); for (const x of [-9.5, 1, 11.5]) hull.cyl(3, 3.8, 4.4, '#7f8bb0', { x, y: -1, z: 42, rx: Math.PI / 2 }, 28).cyl(2.4, 3.1, .5, '#39426b', { x, y: -1, z: 44.1, rx: Math.PI / 2 }, 28);
    this.hull = add(hull.build(), lit({ plate: 3.2 })); this.hull.visible = false;
    this.flames = [-9.5, 1, 11.5].map(x => { const o = plume(4.6, 17); this.group.add(o); o.position.set(x, -1, 43.6); o.visible = false; return o; });
  }
  tick(dt, t) { for (const [i, a] of this.arrows.entries()) a.userData.map.offset.y = (i ? 1 : -1) * -t * 1.6 % 1; for (const [i, f] of this.flames.entries()) f.scale.set(1, 1, .85 + Math.sin(t * 31 + i * 2) * .08 + Math.sin(t * 13 + i) * .07); }
}
