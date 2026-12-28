// The crew, Robin the guide, Commander Okafor and everything a hand can hold.
// Everyone faces -z when yaw is 0, with their feet at y = 0.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { lit, glow, shadow, glass as clear } from './mats.js';
import { clamp, damp, TAU } from './util.js';
import { head, lids, loft, setDetail, folds, ringAt, shapeOf } from './human.js';

export const SLOT_COLORS = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'];
export const SLOT_NAMES = ['Red', 'Blue', 'Green', 'Yellow'];
export const KINDS = [
  { name: 'Mom', h: 1.04, hair: 1 }, { name: 'Dad', h: 1.1, hair: 0 },
  { name: 'Grandma', h: 1, hair: 4 }, { name: 'Grandpa', h: 1.05, hair: 4 },
  { name: 'Girl', h: .8, hair: 2 }, { name: 'Boy', h: .8, hair: 1 },
  { name: 'Teen girl', h: .97, hair: 3 }, { name: 'Teen boy', h: 1.02, hair: 0 },
];
export const SKINS = ['#f2cdb0', '#dfa880', '#c08a5e', '#8c5838', '#583624'];
export const HAIRS = ['#1d1712', '#5b3417', '#eebb55', '#a8512e', '#e4e6ee', '#8b5cf0'];
// the name somebody typed, made safe to show anywhere: letters, numbers and a few signs, ten at most
export const cleanName = n => Array.from(String(n ?? '').replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic} .'’!-]/gu, '').replace(/\s+/g, ' ').trimStart()).slice(0, 10).join('');
export const nameOf = look => cleanName(look?.n).trim() || KINDS[look?.a ?? 0]?.name || '';
export const eyeHeight = look => .5 + KINDS[look?.a ?? 0].h * .98;

const white = '#f3f6fc', dark = '#2b3250', gold = '#ffcf4a';
let skinMat, glassMat, glowMat;
export const crewMat = () => skinMat ||= lit({ people: true });
const bulb = () => glowMat ||= glow();
const glass = () => glassMat ||= clear('#bfe4ff', { body: .045, edge: .42, shine: 1.15, glow: .1 });

/* ---- things to hold: the grip is at the origin and they point along -z ---- */
export const TOOLS = ['', 'ext', 'net', 'zap', 'bub', 'food', 'pizza', 'banana', 'cone', 'donut', 'cake', 'soup', 'blob', 'crop'];
export const TOOL_COLORS = { ext: '#ff4b3a', net: '#ffd23f', zap: '#b06bff', bub: '#52e0ff', food: '#ffe14a', crop: '#7dce4a' };
const toolParts = {
  food(g) { g.cyl(.17, .13, .025, white, { z: -.14 }, 26); for (let i = 0; i < 3; i++) g.cyl(.115 - i * .006, .115 - i * .006, .028, i % 2 ? '#e2a857' : '#d0893a', { y: .028 + i * .03, z: -.14, x: i * .006 }, 22); g.as(FEEL.wet).ball(.035, '#ffe27a', { y: .112, z: -.14, sy: .5 }, 12).as().ball(.02, '#c22f3c', { x: .1, y: .03, z: -.06 }, 10).ball(.02, '#c22f3c', { x: -.09, y: .03, z: -.05 }, 10); },
  ext(g) {
    g.cyl(.085, .085, .34, '#ff3b2e', { y: -.12, z: .02 }).dome(.085, '#ff5a48', { y: .05, z: .02 }).cyl(.03, .03, .08, '#3a4160', { y: .14, z: .02 });
    g.cyl(.087, .087, .05, white, { y: -.1, z: .02 }).box(.05, .02, .16, '#39405e', { y: .19, z: -.03 }).cyl(.02, .02, .2, '#20263c', { y: .15, z: -.12, rx: Math.PI / 2 });
    g.cone(.055, .14, '#20263c', { y: .15, z: -.25, rx: Math.PI / 2 });
  },
  net(g) {
    g.cyl(.018, .022, .9, '#c98b4a', { z: -.3, rx: Math.PI / 2 }).cyl(.026, .026, .16, '#3a4160', { z: .06, rx: Math.PI / 2 });
    g.ring(.2, .018, gold, { z: -.94, rx: Math.PI / 2 }, 20);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cyl(.005, .005, .3, white, { x: Math.cos(a) * .12, z: -.94 + Math.sin(a) * .12, y: -.13, rz: Math.cos(a) * .55, rx: -Math.sin(a) * .55 }, 4); }
    g.ring(.15, .006, white, { z: -.94, y: -.1, rx: Math.PI / 2 }, 14).ring(.09, .006, white, { z: -.94, y: -.19, rx: Math.PI / 2 }, 12);
  },
  zap(g) {
    g.rbox(.09, .13, .26, .04, '#8b4dff', { y: .07, z: -.04 }).rbox(.055, .16, .07, .02, '#3a2a66', { y: -.05, z: .05, rx: .25 });
    for (let i = 0; i < 3; i++) g.ring(.062 - i * .012, .014, ['#ffd23f', '#ff8a3d', '#ff5dA0'][i], { y: .08, z: -.2 - i * .06 }, 14);
    g.cyl(.02, .03, .2, '#d9e2ff', { y: .08, z: -.26, rx: Math.PI / 2 }).ball(.035, '#8dfff0', { y: .08, z: -.38 }, 10).box(.02, .06, .1, '#ffd23f', { y: .16, z: .02 });
  },
  bub(g) {
    g.rbox(.09, .12, .24, .045, '#ffdf57', { y: .07, z: -.02 }).rbox(.055, .16, .07, .02, '#ff7ab8', { y: -.05, z: .05, rx: .25 });
    g.ball(.075, '#8ff0ff', { y: .18, z: .02 }, 12).ring(.07, .016, '#ff7ab8', { y: .08, z: -.24 }, 18).cyl(.03, .04, .14, '#ff9ccb', { y: .08, z: -.17, rx: Math.PI / 2 });
  },
};
const plateOf = g => g.cyl(.17, .13, .025, white, { z: -.14 }, 26);
Object.assign(toolParts, {
  pizza(g) { plateOf(g).cyl(.15, .15, .025, '#d8923a', { y: .025, z: -.14 }, 24).cyl(.13, .13, .012, '#ffd45a', { y: .042, z: -.14 }, 24); for (let i = 0; i < 6; i++) g.cyl(.026, .026, .012, '#c8321e', { x: Math.cos(i * 1.05) * .08, y: .052, z: -.14 + Math.sin(i * 1.05) * .08 }, 10); },
  banana(g) { for (let i = 0; i < 7; i++) { const a = (i - 3) * .36; g.ball(.062 - Math.abs(i - 3) * .009, i === 0 || i === 6 ? '#6a4a1c' : '#ffd92e', { x: Math.sin(a) * .22, y: .22 - Math.cos(a) * .2 + .05, z: -.14 }, 12); } },
  cone(g) { g.cone(.075, .2, '#d8954a', { y: .02, z: -.14, rx: Math.PI }, 14).ball(.085, '#ff9ac8', { y: .15, z: -.14 }, 16).ball(.072, '#8ff0d0', { y: .25, z: -.14 }, 16).ball(.024, '#d8203a', { y: .33, z: -.14 }, 10); },
  donut(g) { plateOf(g).ring(.09, .045, '#d8954a', { y: .05, z: -.14, rx: Math.PI / 2 }, 24).ring(.09, .04, '#ff7ac4', { y: .064, z: -.14, rx: Math.PI / 2 }, 24); for (let i = 0; i < 9; i++) g.ball(.01, ['#ffe14a', '#5fd8ff', '#ffffff'][i % 3], { x: Math.cos(i * .7) * .09, y: .106, z: -.14 + Math.sin(i * .7) * .09 }, 6); },
  cake(g) { g.cyl(.095, .07, .11, '#5fb8ff', { y: .05, z: -.14 }, 18).ball(.1, '#fff0f8', { y: .12, z: -.14, sy: .6 }, 16).ball(.065, '#ff9ad8', { y: .18, z: -.14, sy: .7 }, 14).cyl(.01, .01, .09, '#ffe14a', { y: .25, z: -.14 }, 8).ball(.018, '#ffb02e', { y: .31, z: -.14 }, 8); },
  soup(g) { g.lathe([[0, 0], [.08, 0], [.16, .07], [.17, .12], [.15, .12], [0, .1]], '#4a4f5a', { z: -.14 }, 24).cyl(.145, .145, .012, '#ff5a1c', { y: .105, z: -.14 }, 20); for (let i = 0; i < 5; i++) g.ball(.022, '#ffc83a', { x: Math.cos(i * 1.9) * .08, y: .115, z: -.14 + Math.sin(i * 1.9) * .08 }, 8); },
  blob(g) { plateOf(g).as(FEEL.wet).ball(.12, '#9a5cff', { y: .09, z: -.14, sy: .85 }, 18).ball(.05, '#c79aff', { x: .1, y: .05, z: -.1 }, 12); for (const s of [-1, 1]) g.ball(.032, '#ffffff', { x: s * .045, y: .15, z: -.05 }, 10).ball(.017, '#1a1030', { x: s * .045, y: .152, z: -.022 }, 8); g.as(); },
  crop(g) { g.cyl(.16, .12, .08, '#c9a15a', { y: .04, z: -.14 }, 16); g.cone(.045, .16, '#ff8a2f', { x: -.05, y: .16, z: -.14, rx: Math.PI }, 8); g.cone(.04, .12, '#4fc04a', { x: -.05, y: .26, z: -.14 }, 6); g.ball(.07, '#ff3f52', { x: .06, y: .14, z: -.14, sy: 1.15 }, 10); g.cone(.05, .05, '#4fc04a', { x: .06, y: .22, z: -.14 }, 6); },
});
const toolGeos = {};
export function toolGeo(k) { if (!toolGeos[k]) { const g = new Geo(); toolParts[k](g); toolGeos[k] = g.build(); } return toolGeos[k]; }
let shardG;
export function shardGeo() {
  if (!shardG) { const g = new Geo(); const gem = (k, o) => g.lathe([[0, -.3 * k], [.1 * k, -.17 * k], [.135 * k, .12 * k], [0, .36 * k]], (x, y) => mix('#2a86ff', '#b4f0ff', clamp(y / k * 1.5 + .45, 0, 1)), o, 6); gem(1, {}); gem(.56, { x: .13, y: -.12, rz: -.62, ry: .4 }); gem(.42, { x: -.1, y: -.15, z: .06, rz: .74, ry: 1 }); shardG = g.build(); }
  return shardG;
}

/* ---- people ---- */
// Real proportions, in meters for somebody of 1.72: hips at .88, shoulders at 1.37, elbows and knees that bend.
const HIP = .88, KNEE = .42, SHO = 1.372, ELB = .275, WRIST = .245, NECK = 1.5, HK = .375;
// the crew all wear the same gray spacesuit and are known by their name tags; everybody else at the base wears their own overalls
const isCrew = c => SLOT_COLORS.includes(c), GREY = '#737b85', PLATE = '#a9b0b8', INK = '#2b3038';
const suitCloth = (color, officer) => officer ? '#263a6b' : isCrew(color) ? GREY : mix(color, '#232c3c', .32);
const CHAR = '#343b47';
function torso(g, F, c, accent, skin, officer, crew) {
  const deep = mix(c, '#141a28', .45), w = F.sh, b = F.be, side = officer ? mix(c, '#0e1526', .35) : CHAR, f1 = folds(1.03, .07, .0032), f2 = folds(.86, .05, .003), f3 = folds(1.3, .07, .0022), W = F.wa;
  const R = [[.79, .015, .02], [.81, .07 * F.hi, .05], [.855, .142 * F.hi, .082], [.925, .168 * F.hi, .108 + b * .5, -b * .4], [1.02, .143 * W, .1 + b, -b], [1.13, .15 * (W + w) / 2, .108 + b * .7, -b * .7], [1.24, .166 * w, .118], [1.32, .184 * w, .106, .004], [1.372, .172 * w, .084, .008], [1.406, .122 * w, .07, .008], [1.436, .068 * F.ne, .066 * F.ne, .006]];
  g.as(FEEL.cloth).add(loft(R, 60, 56, (a, y) => f1(a, y) + f2(a, y) + f3(a, y)), (x, y) => abs(x) / ringAt(R, y)[0] > .955 && y < 1.3 || crew && y > 1.045 && y < 1.125 ? side : c);
  // something lying on the cloth at (x, y), front or back
  const on = (x, y, out, s = -1) => { const [rw, rd, rz] = ringAt(R, y), k = Math.min(.96, abs(x) / rw), z = rd * (1 - k ** 2.35) ** (1 / 2.35), up = ringAt(R, Math.min(1.42, y + .02)), dn = ringAt(R, y - .02), lean = Math.atan2(up[1] - dn[1] - s * 0, .04), nx = Math.atan2(k ** 1.35 / rw, (z / rd) ** 1.35 / rd); return { x: x + Math.sign(x) * Math.sin(nx) * out, y, z: rz + s * (z + Math.cos(nx) * out), ry: s * Math.sign(x) * nx, rx: s * lean }; };
  g.calm(1, 1).as(FEEL.skin).add(loft([[1.39, .066 * F.ne, .066 * F.ne, .01], [1.45, .056 * F.ne, .06 * F.ne, .008], [1.5, .055 * F.ne, .062 * F.ne, .0], [1.56, .06 * F.ne, .07 * F.ne, -.004]], 26, 8, undefined, 2), skin);
  g.calm(.82, .9).as(FEEL.cloth).add(loft([[1.405, .082 * F.ne, .076 * F.ne, .008], [1.43, .076 * F.ne, .074 * F.ne, .006], [1.462, .068 * F.ne, .071 * F.ne, .003], [1.466, .064 * F.ne, .067 * F.ne, .003], [1.44, .059 * F.ne, .062 * F.ne, .003]], 40, 14, undefined, 2), side);
  g.as(FEEL.steel); if (!crew) for (let i = 0; i < 26; i++) { const y = 1.035 + i * .0145; g.box(.006, .017, .003, '#8a94a1', on(0, y, .0045)); }
  g.as(FEEL.rubber).add(loft([[.986, .1545 * W, .111 + b, -b * .8], [.989, .158 * W, .1145 + b, -b * .8], [1.022, .1475 * W, .1045 + b, -b], [1.025, .1435 * W, .101 + b, -b]], 48, 5, undefined, 2.35), '#1b1f27'); g.as(FEEL.steel).rbox(.044, .03, .008, .004, '#a7afb8', { ...on(0, 1.006, .009) }).box(.026, .014, .01, '#2a2f38', on(0, 1.006, .01));
  if (crew) { // hard chest plate, ribbed waist, a locking ring for the helmet, thin lights
    const at = (y, o) => { const [a, b, z] = ringAt(R, y); return [y, a + o, b + o, z]; }, Q = [at(1.128, -.004), at(1.13, .008), at(1.145, .013), at(1.2, .013), at(1.26, .013), at(1.32, .012), at(1.365, .011), at(1.392, .008), at(1.4, -.004)];
    g.as(FEEL.satin).add(loft(Q, 64, 34), (x, y, z) => abs(x) > .118 * w && y < 1.3 ? INK : y > 1.3 && y < 1.306 ? INK : PLATE);
    g.as(FEEL.rubber); for (let i = 0; i < 12; i++) g.box(.005, .022, .003, INK, on(0, 1.142 + i * .0215, .0128)); for (let i = 0; i < 4; i++) { const y = 1.056 + i * .019, [a, b, z] = ringAt(R, y); g.add(loft([[y - .007, a - .002, b - .002, z], [y, a + .005, b + .005, z], [y + .007, a - .002, b - .002, z]], 44, 6), '#22262d'); }
    g.as(FEEL.steel).add(loft([[1.418, .083 * F.ne, .081 * F.ne, .005], [1.42, .09 * F.ne, .088 * F.ne, .005], [1.434, .09 * F.ne, .088 * F.ne, .005], [1.437, .08 * F.ne, .079 * F.ne, .005]], 44, 8, undefined, 2), '#8d959e');
    g.as(FEEL.lamp); for (const s of [-1, 1]) g.rbox(.004, .075, .003, .001, '#cfeaff', on(s * .118 * w, 1.245, .015)); g.as(FEEL.plastic).rbox(.062, .034, .012, .005, INK, on(-.072 * w, 1.19, .014)).as(FEEL.lamp); for (let i = 0; i < 3; i++) g.box(.012, .005 + i * .004, .003, '#9fd8ff', on(-.09 * w + i * .017, 1.19, .0215)); g.as();
  }
  if (!crew) g.as(FEEL.cloth); if (!crew) for (const s of [-1, 1]) g.rbox(.066 * w, .07, .006, .003, mix(c, '#141a28', .14), on(s * .078 * w, 1.13, .005)).rbox(.07 * w, .014, .008, .003, deep, on(s * .078 * w, 1.168, .007));
  if (!crew) g.rbox(.06, .018, .004, .002, '#d9dde2', on(.072 * w, 1.235, .006)); { const q = on(-.072 * w, 1.25, crew ? .015 : .006); g.cyl(.021, .021, .005, officer ? gold : '#1f3568', { ...q, rx: PI2 + q.rx }, 26); star(g, .0125, '#f1f3f6', { ...on(-.072 * w, 1.25, crew ? .0195 : .0105), ry: Math.PI - q.ry }, .002); }
  if (!crew) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.rbox(.026, .007, .03, .003, officer ? gold : accent, { x: s * (.105 + i * .02) * w, y: 1.407 - i * .009, z: .008, rz: s * -.46 });
  if (crew) g.as(FEEL.satin).rbox(.25 * w, .33, .085, .035, '#8b929b', { y: 1.205, z: .158 }).as(FEEL.plastic).rbox(.18 * w, .2, .02, .012, INK, { y: 1.16, z: .198 }).cyl(.034, .034, .22, '#6b727b', { x: -.06 * w, y: 1.15, z: .2 }, 20).cyl(.034, .034, .22, '#6b727b', { x: .06 * w, y: 1.15, z: .2 }, 20).as(FEEL.lamp).rbox(.012, .11, .004, .002, '#cfeaff', { y: 1.15, z: .209 });
  g.as();
}
const PI2 = Math.PI / 2;
// upper arm, then forearm with its hand; the hand hangs with the palm to the body and the thumb in front
function upper(g, F, c, side, officer, crew) { const k = F.li; g.as(FEEL.cloth).add(loft([[.047, 0, 0], [.044, .02 * k, .022 * k], [.032, .041 * k, .046 * k], [.005, .053 * k, .058 * k], [-.05, .052 * k, .056 * k], [-.17, .046 * k, .049 * k], [-.29, .04 * k, .042 * k]], 26, 26, folds(-.25, .06, .0034), 2.2, true), (x, y) => crew && y < -.215 ? INK : c).cyl(.021, .021, .004, '#1f3568', { x: side * .055 * k, y: -.1, rz: PI2 }, 20).rbox(.004, .012, .026, .001, '#f1f3f6', { x: side * .058 * k, y: -.1 }).as(); if (crew) g.as(FEEL.satin).add(loft([[-.078, .055 * k, .058 * k], [-.074, .063 * k, .067 * k], [-.03, .065 * k, .069 * k], [.012, .061 * k, .066 * k], [.04, .045 * k, .051 * k], [.055, .02 * k, .024 * k], [.058, 0, 0]], 30, 24, undefined, 2.2, true), (x, y) => y > -.066 && y < -.058 ? INK : PLATE).as(); }
function lower(g, F, c, skin, side, officer, crew) {
  const k = F.li, h = .86 + .16 * k; g.as(FEEL.cloth).add(loft([[.035, .014, .016], [.024, .034 * k, .036 * k], [0, .0415 * k, .043 * k], [-.07, .041 * k, .043 * k], [-.15, .036 * k, .037 * k], [-.215, .032 * k, .034 * k]], 24, 22, folds(-.0, .05, .003)), (x, y) => crew && y > -.035 ? INK : c); if (crew) g.ball(.0475 * k, INK, { sx: .98, sy: 1.1, sz: 1.03 }, 18); g.cyl(.0345 * k, .0335 * k, .026, officer ? gold : crew ? '#8d959e' : CHAR, { y: -.216 }, 22); if (crew) g.as(FEEL.satin).add(loft([[-.19, .038 * k, .04 * k], [-.186, .043 * k, .046 * k], [-.12, .046 * k, .05 * k], [-.07, .047 * k, .051 * k], [-.066, .04 * k, .042 * k]], 24, 16), (x) => x * side > -.012 ? PLATE : INK).as(FEEL.lamp).rbox(.003, .05, .006, .001, '#cfeaff', { x: side * .049 * k, y: -.125 });
  g.calm(1, 1).as(FEEL.skin).cyl(.0235 * k, .0255 * k, .05, skin, { y: -.236, sz: 1.2 }, 14); g.at(0, -WRIST, 0, 0, g => {
    g.add(loft([[.004, .014, .021], [-.02, .0155, .029], [-.05, .0145, .0385, -.001], [-.08, .012, .0395], [-.094, .008, .036]], 18, 10, undefined, 2.2), skin);
    for (let i = 0; i < 4; i++) { const z = -.029 + i * .0195, L = [.034, .038, .036, .028][i], r = [.0088, .0092, .0088, .0078][i], t = -side * .3, y1 = -.088, x1 = 0; g.cap(r, L, skin, { x: x1 + Math.sin(t) * L * .5 * 1, y: y1 - L * .5, z, rz: -t * -1 }, 9).cap(r * .92, L * .8, skin, { x: x1 - side * (L * .3 + L * .32), y: y1 - L * .98 - L * .3, z, rz: -side * .82 }, 9).ball(r * .55, mix(skin, '#ffffff', .22), { x: x1 - side * L * .72 + side * r * .75, y: y1 - L * 1.62, z, sx: .5, sy: 1.1, sz: .9 }, 8); }
    g.cap(.0105, .034, skin, { x: -side * .006, y: -.044, z: -.043, rx: .62 }, 10).cap(.0095, .024, skin, { x: -side * .012, y: -.079, z: -.0585, rx: .22, rz: -side * .25 }, 10);
  }, h).as();
}
function thigh(g, F, c, side, officer, crew) { const k = F.li, R = [[-.44, .054 * k, .058 * k], [-.33, .06 * k, .066 * k], [-.2, .074 * k, .082 * k], [-.06, .087 * k, .098 * k], [.015, .087 * k, .101 * k], [.075, .07 * k, .09 * k], [.1, .03, .05], [.108, 0, 0]]; g.as(FEEL.cloth).add(loft(R, 40, 30, folds(-.02, .05, .004), 2.35, true), (x, y) => !officer && x * side / ringAt(R, y)[0] > .955 ? CHAR : c); if (!officer) g.rbox(.01, .11, .085, .004, mix(c, '#141a28', .2), { x: side * .078 * k, y: -.2 }).rbox(.013, .026, .088, .004, mix(c, '#141a28', .45), { x: side * .08 * k, y: -.155 }); g.as(); }
function shin(g, F, c, officer, crew) {
  const k = F.li; g.as(FEEL.cloth).add(loft([[.045, .02, .022], [.032, .046 * k, .05 * k], [0, .056 * k, .061 * k], [-.1, .055 * k, .063 * k, .008], [-.2, .049 * k, .054 * k, .009], [-.3, .046 * k, .049 * k, .004]], 26, 24, folds(-.23, .06, .0036)), c); if (!officer) g.as(FEEL.rubber).add(loft([[.05, .01, .006, -.056 * k], [.038, .036 * k, .014, -.052 * k], [0, .043 * k, .018, -.053 * k], [-.05, .036 * k, .014, -.052 * k], [-.064, .01, .006, -.05 * k]], 22, 12), CHAR); if (crew) g.as(FEEL.satin).add(loft([[-.225, .03 * k, .012, -.043 * k], [-.215, .04 * k, .02, -.041 * k], [-.14, .043 * k, .022, -.044 * k], [-.085, .04 * k, .02, -.044 * k], [-.075, .03 * k, .012, -.044 * k]], 24, 14), PLATE);
  g.as(FEEL.satin).add(loft([[-.235, .05 * k, .054 * k, .004], [-.24, .055 * k, .059 * k, .004], [-.33, .05 * k, .056 * k, .004], [-.4, .049 * k, .062 * k, -.002], [-.44, .046, .07, -.01]], 26, 14), '#1d2026');
  g.add(loft([[-.082, .02, .016, -.428], [-.074, .038, .036, -.415], [-.04, .044, .05, -.405], [.02, .044, .052, -.4], [.07, .049, .036, -.422], [.112, .048, .028, -.43], [.142, .035, .021, -.436], [.151, .012, .01, -.44]], 24, 26), '#1d2026', { rx: -PI2 }).as(FEEL.rubber).add(loft([[-.088, .024, .01, -.45], [-.076, .043, .0105, -.45], [0, .046, .0105, -.45], [.08, .047, .0105, -.446], [.12, .035, .0105, -.444], [.138, .014, .009, -.442]], 24, 18, undefined, 5), '#3a3e46', { rx: -PI2 });
  for (let i = 0; i < 5; i++) g.box(.05, .005, .006, '#4a4f58', { y: -.285 - i * .026, z: -.052 * k - i * i * .0012, rx: -.1 - i * .07 }); g.as();
}
const abs = Math.abs;
// your own arm, as you see it: the hand closed around something at 0, the sleeve leading back past you
export function ownArm(look, color) {
  setDetail(1); const g = new Geo(false, 2).calm(.82, .9), F = shapeOf(look?.a ?? 0), c = suitCloth(color); lower(g, F, c, SKINS[look?.s ?? 1], 1, false, true); g.calm(.82, .9).as(FEEL.cloth).add(loft([[-.03, .04, .042], [.1, .046, .048], [.3, .054, .056], [.6, .06, .062]], 24, 16, folds(.02, .05, .004), 2.2), c).as();
  const G = g.build(); G.translate(.03, WRIST + .066, .006); G.rotateX(1.5 + .3); G.rotateY(-.12); return G;
}
export function hatGeo() {
  const g = new Geo();
  g.cyl(.335, .315, .1, '#1d2f6f', { y: .5, z: .01 }, 26).lathe([[.33, .55], [.42, .62], [.4, .66], [.2, .72], [0, .72]], white, { z: .01 }, 26);
  g.cyl(.32, .33, .03, gold, { y: .545, z: .01 }, 26).rbox(.46, .03, .2, .014, '#101a44', { y: .455, z: -.33, rx: .28 });
  star(g, .09, gold, { y: .6, z: -.375, rx: -.28 });
  return g.build();
}
const helmShells = {};
// a hard shell around the back, open in front, so you always see who it is; the clear bubble goes over it
export function helmShell(color) { // the same gray as the suit
  if (!helmShells[color]) { const g = new Geo(false, 2), T = 1.18; g.as(FEEL.plastic).dome(.48, isCrew(color) ? '#9aa1aa' : mix(color, '#3a4250', .12), { y: .25, z: .015, rx: T }, 40, .47); g.as(FEEL.steel).ring(.477, .018, '#9aa4b2', { y: .25 - Math.cos(T) * .035, z: .015 - Math.sin(T) * .035 + .06, rx: T - Math.PI / 2 }, 56); g.lathe([[.3, -.24], [.33, -.23], [.335, -.17], [.31, -.15]], '#aeb6c0', {}, 40); for (const s of [-1, 1]) g.cyl(.06, .066, .04, '#6b7480', { x: s * .48, y: .24, z: .06, rz: Math.PI / 2 }, 24); g.as(); helmShells[color] = g.build(); }
  return helmShells[color];
}
export function star(g, r, c, o = {}, deep = .03) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return g.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), c, o);
}

// the name printed on a suit: [height, distance from the middle, x], front and back
const print = (name, color) => { const c = document.createElement('canvas'); c.width = 320; c.height = 72; const x = c.getContext('2d'); x.fillStyle = '#14181f'; x.fillRect(0, 0, 320, 72); x.fillStyle = color; x.fillRect(0, 0, 12, 72); x.fillStyle = '#f4f7fa'; x.textAlign = 'center'; x.textBaseline = 'middle'; let n = 52; do x.font = `700 ${n}px system-ui, sans-serif`; while (x.measureText(name.toUpperCase()).width > 288 && --n > 16); x.fillText(name.toUpperCase(), 166, 39); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: .7 }); };
export class Person {
  // look: { a: kind, s: skin, h: hair }; color: suit
  // lite: fewer points, for people who stay far away
  constructor(look, color, lite = false) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.q = lite ? .6 : .85;
    this.t = Math.random() * 9; this.step = 0; this.mix = 0; this.tilt = 0; this.tool = ''; this.wasUse = 0; this.blink = 1 + Math.random() * 3; this.el = this.er = 0;
    this.set(look, color);
  }
  set(look, color) {
    this.make(look, color); const n = isCrew(color) ? nameOf(look) : ''; if (n === this.printed) return; this.printed = n; for (const t of this.tapes || []) { t.removeFromParent(); t.geometry.dispose(); } if (this.ink) { this.ink.map.dispose(); this.ink.dispose(); this.ink = null; } this.tapes = []; if (!n) return;
    const w = shapeOf(look.a).sh, m = this.ink = print(n, color); for (const [W, x, y, z, ry, rx] of [[.12, .07 * w, 1.25, -.139, Math.PI - .15, 0], [.21, 0, 1.325, .2025, 0, 0]]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(W, W * .225), m); t.position.set(x, y, z); t.rotation.set(rx, ry, 0); this.torso.add(t); this.tapes.push(t); }
  }
  make(look, color) {
    setDetail(this.q < .7 ? .5 : .8);
    const key = JSON.stringify([look.a, look.s, look.h, color]); if (key === this.key) return; this.key = key; this.printed = null; this.look = look; this.color = color;
    this.body.traverse(o => { if (o.isMesh && o.own) o.geometry.dispose(); }); this.body.clear();
    const m = crewMat(), cap = look.a === 'okafor', kind = KINDS[look.a] || { h: 1.05 }, accent = cap ? '#24408f' : color, suit = suitCloth(color, cap), crew = isCrew(color), skin = SKINS[look.s] ?? look.s, F = shapeOf(look.a), kid = look.a === 4 || look.a === 5;
    const mk = f => { const g = new Geo(false, this.q < .7 ? 1 : 1.5); f(g); const o = new THREE.Mesh(g.build(), m); o.own = true; return o; }, grp = (x, y, ...c) => { const o = new THREE.Group(); o.position.set(x, y, 0); o.add(...c); return o; };
    this.torso = mk(g => torso(g.calm(.82, .9), F, suit, accent, skin, cap, crew)); this.lids = mk(g => lids(g, look.a, skin)); this.lids.visible = false;
    this.head = grp(0, NECK, mk(g => head(g, look.a, skin, HAIRS[look.h] ?? look.h, this.q)), this.lids);
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      const fore = this['fore' + n] = grp(0, -ELB, mk(g => lower(g.calm(.82, .9), F, suit, skin, s, cap, crew))), arm = this['arm' + n] = grp(s * .172 * F.sh, SHO - .03, mk(g => upper(g.calm(.82, .9), F, suit, s, cap, crew)), fore);
      const shn = this['shin' + n] = grp(0, -KNEE, mk(g => shin(g.calm(.82, .9), F, suit, cap, crew))), leg = this['leg' + n] = grp(s * .083 * F.hi, HIP, mk(g => thigh(g.calm(.82, .9), F, suit, s, cap, crew)), shn); this.body.add(arm, leg);
    }
    this.body.add(this.torso, this.head);
    this.k = kind.h; this.root.scale.setScalar(this.k); this.head.scale.setScalar(HK * (kid ? 1.2 : 1));
    this.hat = this.bubble = this.held = null; const { cap: c0, helm, tool } = this.on || {}; this.on = {};
    this.wear({ cap: c0, helm }); this.hold(tool || '');
  }
  wear({ cap, helm }) {
    if (cap !== undefined && !!cap !== !!this.on.cap) { this.on.cap = cap; if (cap && !this.hat) { this.hat = new THREE.Mesh(hatGeo(), crewMat()); this.head.add(this.hat); } if (this.hat) this.hat.visible = cap; }
    if (helm !== undefined && !!helm !== !!this.on.helm) { this.on.helm = helm; if (helm && !this.bubble) { this.bubble = new THREE.Group(); const shell = new THREE.Mesh(helmShell(this.color), crewMat()), visor = new THREE.Mesh(new THREE.SphereGeometry(.47, 30, 20), glass()); visor.position.y = .25; visor.renderOrder = 4; this.bubble.add(shell, visor); this.head.add(this.bubble); } if (this.bubble) this.bubble.visible = helm; }
    return this;
  }
  hold(tool) {
    if (tool === this.on.tool) return; this.on.tool = tool;
    if (this.held) { this.held.removeFromParent(); this.held = null; }
    if (tool) { this.held = new THREE.Mesh(toolGeo(tool), crewMat()); this.held.position.set(0, -WRIST - .075, -.012); this.held.rotation.x = -Math.PI / 2; this.held.scale.setScalar(1.05); this.foreR.add(this.held); }
  }
  // p: v speed, air (0-1), use, sit, wave, cheer, hurt, carry, tilt; hands: [lx, ly, rx, ry] arm angles when seated
  pose(dt, p = {}) {
    this.t += dt; const v = p.v || 0, run = clamp(v / 4.5, 0, 1); this.mix = damp(this.mix, run, 12, dt); this.step += dt * (.8 + v * 2.75 / this.k);
    const a = Math.sin(this.step) * this.mix, idle = Math.sin(this.t * 1.7) * .012, L = this.armL.rotation, R = this.armR.rotation, k = 1 - Math.exp(-14 * dt), run2 = Math.max(0, this.mix - .45);
    // a hand goes where it should even though the elbow bends: the shoulder gives back half of the bend
    const to = (r, x, z = 0, e = .25) => { const n = r === L ? 'el' : 'er', f = r === L ? this.foreL : this.foreR; this[n] += (e - this[n]) * k; f.rotation.x = this[n]; r.x += (x - e * .5 - r.x) * k; r.z += (z - r.z) * k; };
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 4; this.lids.visible = p.sleep || this.blink < .12; const breath = 1 + Math.sin(this.t * 1.7) * .006; this.torso.scale.set(1, 1, breath);
    if (p.sit) {
      this.legL.rotation.x = this.legR.rotation.x = 1.42; this.legL.rotation.z = -.1; this.legR.rotation.z = .1; this.shinL.rotation.x = this.shinR.rotation.x = -1.4; this.body.position.y = .48 - HIP; const h = p.hands || [.9, .1, .9, .1];
      p.cheer ? (to(L, 2.75 + Math.sin(this.t * 11) * .16, -.3, .5), to(R, 2.75 - Math.sin(this.t * 11) * .16, .3, .5)) : (to(L, h[0] + .12, h[1], .95), to(R, h[2] + .12, h[3], .95));
      this.head.rotation.set(damp(this.head.rotation.x, p.nod || 0, 8, dt), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
      this.body.rotation.set(0, 0, damp(this.body.rotation.z, p.tilt || 0, 8, dt)); return;
    }
    const air = p.air || 0, c = Math.cos(this.step) * this.mix, stride = .52 + run2 * .4, knee = q => -(.06 + this.mix * .12 + Math.max(0, q) * (.75 + run2));
    this.legL.rotation.z = this.legR.rotation.z = 0; this.legL.rotation.x = damp(this.legL.rotation.x, air ? .95 : a * stride + .03 + this.mix * .1, 26, dt); this.legR.rotation.x = damp(this.legR.rotation.x, air ? -.25 : -a * stride + .03 + this.mix * .1, 26, dt); this.shinL.rotation.x = damp(this.shinL.rotation.x, air ? -1.15 : knee(c), 26, dt); this.shinR.rotation.x = damp(this.shinR.rotation.x, air ? -.7 : knee(-c), 26, dt);
    this.body.position.y = -.012 - this.mix * .03 + Math.abs(c) * (.03 + run2 * .06); this.body.rotation.x = damp(this.body.rotation.x, p.hurt ? .4 : -this.mix * .1, 10, dt); this.body.rotation.z = p.hurt ? Math.sin(this.t * 40) * .08 : a * .018; this.torso.rotation.y = -a * .07;
    this.head.rotation.set(-this.body.rotation.x * .8 + (p.nod || 0), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
    if (p.cheer) { const q = Math.sin(this.t * 11); to(L, 2.9 + q * .18, -.28, .45 + q * .3); to(R, 2.9 - q * .18, .28, .45 - q * .3); const j = Math.abs(Math.sin(this.t * 5.5)); this.body.position.y = j * .13; this.shinL.rotation.x = this.shinR.rotation.x = -.5 * (1 - j); this.legL.rotation.x = this.legR.rotation.x = .25 * (1 - j); }
    else if (p.hurt) { to(L, 1.6 + Math.sin(this.t * 30) * .6, -.7, .6); to(R, 1.6 - Math.sin(this.t * 30) * .6, .7, .6); }
    else if (p.grab) { // both hands on something at this height and distance in front, elbows bent as far as needed
      const y = p.grab[0] / this.k - SHO - this.body.position.y, z = p.grab[1] / this.k, d = clamp(Math.hypot(y, z), .2, .58), e = Math.PI - Math.acos(clamp((.275 ** 2 + .315 ** 2 - d * d) / (2 * .275 * .315), -1, 1)); to(L, Math.atan2(z, -y) - (p.lean || 0), 0, e); to(R, Math.atan2(z, -y) - (p.lean || 0), 0, e); }
    else if (p.arms !== undefined) { to(L, p.arms, .2, .5); to(R, p.arms, -.2, .5); }
    else if (p.wave) { to(L, -a * .5 + .1, -.08); to(R, 2.75, .2 + Math.sin(this.t * 9) * .3, .55); }
    else if (p.carry) { to(L, 1.2, .16, 1.1); to(R, 1.2, -.16, 1.1); }
    else { to(L, p.use ? 1.1 : air ? 1.5 : -a * (.5 + run2 * .4) + .1 + run2 * .5, (air ? -.55 : -.07) + (p.use ? .3 : 0), p.use ? .7 : air ? .5 : .22 + this.mix * .35 + run2 * 1.5); to(R, this.on.tool ? (p.use ? 1.45 : .95 + a * .1) : air ? 1.5 : a * (.5 + run2 * .4) + .1 + run2 * .5, air ? .55 : .07, this.on.tool ? (p.use ? .5 : 1.15) : air ? .5 : .22 + this.mix * .35 + run2 * 1.5); }
  }
}

/* ---- Robin, the guide. Stays on the ground ---- */
export class Guide {
  constructor() { this.p = new Person({ a: 7, s: 2, h: 3 }, '#d8542b'); this.root = this.p.root; this.t = 0; }
  tick(dt, o = {}) { this.t += dt; const t = this.t; this.p.pose(dt, o.panic ? { cheer: true } : { v: o.v || 0, wave: !!o.point, nod: o.talk ? Math.sin(t * 9) * .06 : 0, look: Math.sin(t * .8) * .2 }); }
}
export const okafor = () => new Person({ a: 'okafor', s: 3, h: '#9aa0ae' }, '#24408f');
export const personShadow = () => shadow(.42);
