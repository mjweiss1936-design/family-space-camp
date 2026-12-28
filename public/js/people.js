// The crew, Robin the guide, Commander Okafor and everything a hand can hold.
// Everyone faces -z when yaw is 0, with their feet at y = 0.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { lit, glow, shadow, glass as clear } from './mats.js';
import { clamp, damp, TAU } from './util.js';

export const SLOT_COLORS = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'];
export const SLOT_NAMES = ['Red', 'Blue', 'Green', 'Yellow'];
export const KINDS = [
  { name: 'Mom', h: 1.04, hair: 1 }, { name: 'Dad', h: 1.1, hair: 0 },
  { name: 'Grandma', h: 1, hair: 4 }, { name: 'Grandpa', h: 1.05, hair: 4 },
  { name: 'Girl', h: .8, hair: 2 }, { name: 'Boy', h: .8, hair: 1 },
  { name: 'Teen girl', h: .97, hair: 3 }, { name: 'Teen boy', h: 1.02, hair: 0 },
];
export const SKINS = ['#ffe0c7', '#f3bf95', '#d1955f', '#99603a', '#5f3a24'];
export const HAIRS = ['#1d1712', '#5b3417', '#eebb55', '#c5512a', '#e4e6ee', '#8b5cf0'];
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
const LEG = .17; // longer legs and a smaller head than a toy would have
const suitCloth = (color, officer) => officer ? '#2c4278' : mix(color, '#c9d1de', .24);
function head(g, kind, skin, hair) {
  const lip = mix(skin, '#8a3040', .48), brow = mix(hair, '#1a1210', .25), k = KINDS[kind]?.name, kid = kind === 4 || kind === 5, old = k === 'Grandma' || k === 'Grandpa' || kind === 'okafor';
  const blush = mix(skin, '#d4786a', .28), lid = mix(skin, '#3a2418', .18), iris = mix(skin, '#3d2a1c', .72);
  g.as(FEEL.skin).cyl(.078, .092, .11, skin, { y: .02 }, 16);
  g.ball(.292, skin, { y: .275, sx: .9, sy: 1.06, sz: .94 }, 32);
  g.ball(.155, skin, { y: .1, z: -.055, sx: 1.02, sy: .62, sz: .88 }, 20);
  for (const s of [-1, 1]) g.ball(.05, blush, { x: s * .158, y: .205, z: -.2, sx: 1, sy: .75, sz: .3, ry: s * -.65 }, 14);
  for (const s of [-1, 1]) {
    g.ball(.058, skin, { x: s * .278, y: .255, sx: .48, sy: 1.05, sz: .72 }, 12);
    g.ball(.028, mix(skin, '#c47a6a', .25), { x: s * .292, y: .25, sx: .35, sz: .4 }, 8);
    const ew = kid ? .046 : .04, eh = kid ? .036 : .032;
    g.as(FEEL.wet).ball(ew, '#f6f3ee', { x: s * .102, y: .292, z: -.255, sz: .38, sy: eh / ew }, 16);
    g.ball(ew * .58, iris, { x: s * .1, y: .291, z: -.268, sz: .4 }, 12).ball(ew * .3, '#0c0806', { x: s * .1, y: .291, z: -.276, sz: .38 }, 10);
    g.as(FEEL.lamp).ball(.005, '#fff', { x: s * .1 + .007, y: .3, z: -.28 }, 6).as(FEEL.skin);
    g.ball(ew * 1.05, lid, { x: s * .102, y: .318, z: -.25, sx: 1.05, sy: .28, sz: .42 }, 10);
    g.ball(ew * .95, mix(skin, '#000000', .08), { x: s * .102, y: .268, z: -.248, sx: 1, sy: .18, sz: .35 }, 8);
    g.rbox(.078, .012, .018, .005, brow, { x: s * .108, y: .358, z: -.255, rz: s * -.1, ry: s * -.28 });
    if (old) g.box(.05, .006, .01, mix(skin, '#5a4030', .35), { x: s * .1, y: .255, z: -.268, rz: s * .15 });
  }
  g.ball(.018, mix(skin, '#000000', .12), { y: .268, z: -.268, sx: .7, sy: 1.3 }, 8);
  g.ball(.028, mix(skin, '#e09080', .18), { y: .232, z: -.292, sx: 1.05, sy: .85 }, 12);
  g.ball(.012, mix(skin, '#5a3028', .4), { x: -.016, y: .222, z: -.3 }, 6).ball(.012, mix(skin, '#5a3028', .4), { x: .016, y: .222, z: -.3 }, 6);
  if (kind === 'okafor') {
    g.rbox(.092, .012, .018, .006, lip, { y: .158, z: -.268 }).rbox(.078, .01, .016, .005, mix(lip, skin, .25), { y: .146, z: -.264 });
    for (const s of [-1, 1]) g.box(.09, .016, .022, mix(skin, '#000000', .06), { x: s * .108, y: .348, z: -.268, rz: s * .08, ry: s * -.28 });
  } else {
    g.ring(.06, .0105, lip, { y: .186, z: -.262, rz: Math.PI + .25, rx: -.2 }, 16, Math.PI - .5);
  }
  g.as(FEEL.hair); const cap = (r, y, z, part = .5, o = {}) => g.dome(r, hair, { y, z, rx: .68, ...o }, 30, part + .12);
  const specs = () => { for (const s of [-1, 1]) g.ring(.068, .008, '#4a3c30', { x: s * .108, y: .294, z: -.292 }, 18); g.box(.046, .01, .01, '#4a3c30', { y: .304, z: -.3 }); };
  if (k === 'Mom') {
    cap(.318, .278, .02, .5);
    g.ball(.19, hair, { x: -.195, y: .16, z: .08, sx: .58, sy: 1.28 }, 14).ball(.19, hair, { x: .195, y: .16, z: .08, sx: .58, sy: 1.28 }, 14).ball(.26, hair, { y: .14, z: .12, sy: .95, sz: .68 }, 16);
    g.ball(.16, hair, { x: .1, y: .455, z: -.155, sy: .5, sx: 1.22, rz: -.35 }, 12).ball(.022, gold, { x: -.305, y: .165 }, 8).ball(.022, gold, { x: .305, y: .165 }, 8);
  } else if (k === 'Dad') {
    cap(.314, .292, .025, .46); g.rbox(.34, .11, .19, .05, hair, { y: .525, z: -.085, rx: .2 });
    g.ball(.19, hair, { y: .118, z: -.105, sx: 1.18, sy: .55, sz: .84 }, 14);
    g.cap(.022, .095, hair, { y: .208, z: -.288, rz: Math.PI / 2 }, 8);
  } else if (k === 'Grandma') {
    cap(.316, .282, .02, .5); g.ball(.145, hair, { y: .615, z: .055, sy: .85 }, 14).ring(.095, .018, '#c97a98', { y: .525, z: .05, rx: Math.PI / 2 }, 16);
    for (let i = -2; i <= 2; i++) g.ball(.07, hair, { x: i * .092, y: .495 - Math.abs(i) * .032, z: -.165 + Math.abs(i) * .028 }, 10);
    specs(); g.ball(.02, '#efe8dc', { x: -.3, y: .17 }, 8).ball(.02, '#efe8dc', { x: .3, y: .17 }, 8);
  } else if (k === 'Grandpa') {
    for (const s of [-1, 1]) g.ball(.115, hair, { x: s * .245, y: .27, z: .08, sx: .58, sy: 1.12 }, 12);
    g.ball(.23, hair, { y: .2, z: .145, sy: .58, sz: .58 }, 14); specs();
    for (const s of [-1, 1]) g.cap(.032, .075, hair, { x: s * .052, y: .208, z: -.286, rz: s * 1.15 }, 8);
  } else if (k === 'Girl') {
    cap(.318, .282, .02, .5); for (let i = -1; i <= 1; i++) g.ball(.095, hair, { x: i * .115, y: .475, z: -.165, sy: .58 }, 10);
    for (const s of [-1, 1]) g.ball(.132, hair, { x: s * .34, y: .435, z: .05 }, 14).ring(.055, .022, '#d46a9a', { x: s * .26, y: .395, z: .04, ry: Math.PI / 2, rx: s * .5 }, 12);
  } else if (k === 'Boy') {
    cap(.316, .288, .025, .47); for (const [x, y, z, r] of [[0, .575, -.05, .1], [.1, .565, .05, -.4], [-.1, .555, .04, .5], [.03, .555, -.16, -.9], [-.09, .535, -.15, -.5]]) g.cone(.07, .18, hair, { x, y, z, rz: -x * 3, rx: r }, 8);
    for (const s of [-1, 1]) for (const [x, y] of [[.145, .222], [.185, .238], [.165, .198]]) g.ball(.007, mix(skin, '#7a3a1a', .5), { x: s * x, y, z: -.242 + (x - .15) * .5 }, 5);
  } else if (k === 'Teen girl') {
    cap(.318, .282, .02, .5); g.ball(.125, hair, { x: .1, y: .475, z: -.165, sx: 1.45, sy: .48, rz: -.35 }, 12);
    g.tall(.085, .028, .48, hair, { y: .22, z: .33, rx: -.35 }).ball(.085, hair, { y: .455, z: .265 }, 12).ring(.05, .022, '#3cb8aa', { y: .445, z: .295, rx: .4 }, 12);
    g.ring(.308, .015, '#3cb8aa', { y: .3, rx: .15, ry: Math.PI / 2 }, 28, Math.PI);
  } else if (k === 'Teen boy') {
    cap(.316, .288, .025, .48); g.rbox(.4, .14, .23, .065, hair, { x: .03, y: .545, z: -.075, rz: -.16, rx: .15 }).cone(.085, .24, hair, { x: .195, y: .495, z: -.165, rz: -1.9 }, 8);
    g.ring(.322, .02, '#39405e', { y: .28 }, 28, Math.PI); for (const s of [-1, 1]) g.cyl(.08, .08, .055, '#c46a32', { x: s * .318, y: .27, rz: Math.PI / 2 }, 16);
  } else if (kind === 'okafor') {
    cap(.318, .288, .03, .5); for (let i = 0; i < 70; i++) { const u = i / 70, a = i * 2.4, th = Math.sqrt(u) * 1.95, y = Math.cos(th), r = Math.sin(th), x = Math.cos(a) * r, z = Math.sin(a) * r, c = Math.cos(.68), q = Math.sin(.68); g.ball(.058, i % 4 ? hair : mix(hair, '#ffffff', .4), { x: x * .315, y: .288 + (y * c - z * q) * .315, z: .03 + (y * q + z * c) * .315 }, 7); }
    for (const s of [-1, 1]) g.ball(.018, gold, { x: s * .308, y: .17 }, 8);
  }
}
function torso(g, c, accent, badge = gold) {
  const deep = mix(c, '#1a2238', .38), cloth = c;
  g.as(FEEL.cloth).lathe([[0, .47], [.165, .48], [.228, .58], [.242, .72], [.228, .9], [.175, 1.03], [.095, 1.08], [0, 1.09]], cloth, { sz: .78 }, 30).as();
  g.cyl(.236, .232, .05, deep, { y: .585, sz: .8 }, 22).rbox(.065, .05, .028, .01, '#b8a05a', { y: .585, z: -.195 });
  g.rbox(.018, .42, .02, .006, deep, { y: .8, z: -.195 });
  g.rbox(.07, .09, .02, .008, mix(cloth, '#ffffff', .12), { x: -.09, y: .7, z: -.19 }).rbox(.07, .09, .02, .008, mix(cloth, '#ffffff', .12), { x: .09, y: .7, z: -.19 });
  g.rbox(.2, .14, .045, .018, '#e8edf4', { y: .84, z: -.175, rx: -.08 }).rbox(.048, .032, .028, .008, accent, { x: -.048, y: .86, z: -.195 }).rbox(.048, .032, .028, .008, '#7aa0c8', { x: .02, y: .86, z: -.195 }); star(g, .036, badge, { x: .068, y: .815, z: -.203 }, .012);
  g.rbox(.2, .045, .04, .012, accent, { y: .98, z: -.16 }).rbox(.055, .12, .05, .015, accent, { x: -.2, y: .96, z: 0 }).rbox(.055, .12, .05, .015, accent, { x: .2, y: .96, z: 0 });
  g.as(FEEL.cloth).lathe([[.236, .885], [.229, .93], [.182, 1.034], [.1, 1.078]], '#8b95a3', { sz: .8 }, 30).as();
  g.ring(.145, .032, '#e8edf4', { y: 1.07, rx: Math.PI / 2, sy: .9 }, 22);
  g.rbox(.3, .38, .15, .055, '#dfe5ee', { y: .83, z: .225 }).rbox(.19, .085, .045, .018, deep, { y: .925, z: .295 }).rbox(.19, .045, .045, .018, accent, { y: .76, z: .295 });
}
function hand(g, skin, side) {
  g.as(FEEL.skin).ball(.046, skin, { y: -.328, sy: 1.12, sx: .82, sz: .7 }, 12);
  for (let i = 0; i < 4; i++) g.cap(.011, .034, skin, { x: (i - 1.5) * .02, y: -.378, z: -.008, rx: .18 }, 7);
  g.cap(.012, .03, skin, { x: side * .038, y: -.338, z: -.018, rz: side * .95, rx: .2 }, 7).as();
}
const arm = (g, c, skin, side) => { g.as(FEEL.cloth).cap(.064, .21, c, { y: -.145 }, 16).dome(.0675, '#8b95a3', { y: -.038, sy: 1.02 }, 18, .62).cyl(.0675, .0665, .05, '#8b95a3', { y: -.063 }, 18, true).as().cyl(.07, .07, .038, mix(c, '#1a2238', .38), { y: -.248 }, 14); hand(g, skin, side); };
const leg = (g, c) => g.as(FEEL.cloth).cap(.082, .19, c, { y: -.165 }, 16).as().cyl(.088, .09, .04, mix(c, '#1a2238', .3), { y: -.3 }, 14).rbox(.155, .09, .24, .04, '#2a3148', { y: -.4, z: -.03 }).rbox(.16, .035, .26, .02, '#1a1e2c', { y: -.455, z: -.035 });
export function hatGeo() {
  const g = new Geo();
  g.cyl(.335, .315, .1, '#1d2f6f', { y: .5, z: .01 }, 26).lathe([[.33, .55], [.42, .62], [.4, .66], [.2, .72], [0, .72]], white, { z: .01 }, 26);
  g.cyl(.32, .33, .03, gold, { y: .545, z: .01 }, 26).rbox(.46, .03, .2, .014, '#101a44', { y: .455, z: -.33, rx: .28 });
  star(g, .09, gold, { y: .6, z: -.375, rx: -.28 });
  return g.build();
}
const helmShells = {};
// a hard shell around the back, open in front, so you always see who it is; the clear bubble goes over it
export function helmShell(color) { // in the player's own color, so the TV can tell people apart from above
  if (!helmShells[color]) { const g = new Geo(false, 2), T = 1.18; g.as(FEEL.plastic).dome(.425, mix(color, '#eef2f8', .18), { y: .29, z: .015, rx: T }, 32, .47); g.as().ring(.422, .022, '#aab4c8', { y: .29 - Math.cos(T) * .035, z: .015 - Math.sin(T) * .035 + .06, rx: T - Math.PI / 2 }, 44); g.cyl(.3, .33, .07, '#d5dce8', { y: -.1 }, 26).ring(.31, .024, '#aab4c8', { y: -.07, rx: Math.PI / 2 }, 28); for (const s of [-1, 1]) g.cyl(.07, .07, .05, '#aab4c8', { x: s * .425, y: .27, z: .05, rz: Math.PI / 2 }, 18); helmShells[color] = g.build(); }
  return helmShells[color];
}
export function star(g, r, c, o = {}, deep = .03) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return g.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), c, o);
}

export class Person {
  // look: { a: kind, s: skin, h: hair }; color: suit
  constructor(look, color) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.t = Math.random() * 9; this.step = 0; this.mix = 0; this.tilt = 0; this.tool = ''; this.wasUse = 0;
    this.set(look, color);
  }
  set(look, color) {
    const key = JSON.stringify([look.a, look.s, look.h, color]); if (key === this.key) return; this.key = key; this.look = look; this.color = color;
    this.body.clear();
    const m = crewMat(), cap = look.a === 'okafor', kind = KINDS[look.a] || { h: 1.05 }, accent = cap ? '#24408f' : color, suit = suitCloth(color, cap), skin = SKINS[look.s] ?? look.s;
    const mk = f => { const g = new Geo(false, 2); f(g); return new THREE.Mesh(g.build(), m); }, at = (o, x, y, z = 0) => { o.position.set(x, y, z); return o; };
    this.torso = at(mk(g => torso(g.calm(.78, .88), suit, accent)), 0, LEG);
    this.head = at(new THREE.Group(), 0, 1.06 + LEG); this.head.add(mk(g => head(g, look.a, skin, HAIRS[look.h] ?? look.h)));
    this.armL = at(new THREE.Group(), -.27, .98 + LEG); this.armL.add(mk(g => arm(g.calm(.78, .88), suit, skin, -1)));
    this.armR = at(new THREE.Group(), .27, .98 + LEG); this.armR.add(mk(g => arm(g.calm(.78, .88), suit, skin, 1)));
    this.legL = at(mk(g => leg(g.calm(.78, .88), suit)), -.12, .5 + LEG); this.legR = at(mk(g => leg(g.calm(.78, .88), suit)), .12, .5 + LEG); this.legL.scale.y = this.legR.scale.y = 1 + LEG / .5;
    this.body.add(this.torso, this.head, this.armL, this.armR, this.legL, this.legR);
    this.k = kind.h; this.root.scale.setScalar(this.k); this.head.scale.setScalar(look.a === 4 || look.a === 5 ? .9 : .74);
    this.hat = this.bubble = this.held = null; const { cap: c0, helm, tool } = this.on || {}; this.on = {};
    this.wear({ cap: c0, helm }); this.hold(tool || '');
  }
  wear({ cap, helm }) {
    if (cap !== undefined && !!cap !== !!this.on.cap) { this.on.cap = cap; if (cap && !this.hat) { this.hat = new THREE.Mesh(hatGeo(), crewMat()); this.head.add(this.hat); } if (this.hat) this.hat.visible = cap; }
    if (helm !== undefined && !!helm !== !!this.on.helm) { this.on.helm = helm; if (helm && !this.bubble) { this.bubble = new THREE.Group(); const shell = new THREE.Mesh(helmShell(this.color), crewMat()), visor = new THREE.Mesh(new THREE.SphereGeometry(.415, 26, 18), glass()); visor.position.y = .29; visor.renderOrder = 4; this.bubble.add(shell, visor); this.head.add(this.bubble); } if (this.bubble) this.bubble.visible = helm; }
    return this;
  }
  hold(tool) {
    if (tool === this.on.tool) return; this.on.tool = tool;
    if (this.held) { this.held.removeFromParent(); this.held = null; }
    if (tool) { this.held = new THREE.Mesh(toolGeo(tool), crewMat()); this.held.position.set(0, -.34, -.02); this.held.rotation.x = -Math.PI / 2; this.held.scale.setScalar(1.25); this.armR.add(this.held); }
  }
  // p: v speed, air (0-1), use, sit, wave, cheer, hurt, carry, tilt; hands: [lx, ly, rx, ry] arm angles when seated
  pose(dt, p = {}) {
    this.t += dt; const v = p.v || 0, run = clamp(v / 5, 0, 1); this.mix = damp(this.mix, run, 12, dt); this.step += dt * (2.2 + v * 1.75);
    const a = Math.sin(this.step * 2.1) * this.mix, idle = Math.sin(this.t * 2) * .03, L = this.armL.rotation, R = this.armR.rotation, k = 1 - Math.exp(-16 * dt);
    const to = (r, x, z = 0, y = 0) => { r.x += (x - r.x) * k; r.z += (z - r.z) * k; r.y += (y - r.y) * k; };
    if (p.sit) {
      this.legL.rotation.x = this.legR.rotation.x = 1.45; this.body.position.y = -.02 - LEG + idle * .2; const h = p.hands || [.9, .1, .9, .1];
      p.cheer ? (to(L, 2.7 + a, -.35), to(R, 2.7, .35)) : (to(L, h[0], h[1]), to(R, h[2], h[3]));
      this.head.rotation.set(damp(this.head.rotation.x, p.nod || 0, 8, dt), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
      this.body.rotation.set(0, 0, damp(this.body.rotation.z, p.tilt || 0, 8, dt)); return;
    }
    const air = p.air || 0;
    this.legL.rotation.x = air ? .9 : a * .95; this.legR.rotation.x = air ? -.5 : -a * .95;
    this.body.position.y = Math.abs(a) * .05 + (p.sit ? 0 : 0); this.body.rotation.x = damp(this.body.rotation.x, p.hurt ? .5 : -this.mix * .14, 10, dt); this.body.rotation.z = p.hurt ? Math.sin(this.t * 40) * .12 : a * .05;
    this.head.rotation.set(-this.body.rotation.x * .7 + (p.nod || 0), damp(this.head.rotation.y, p.look || 0, 8, dt), idle);
    if (p.cheer) { to(L, 2.9 + Math.sin(this.t * 13) * .25, -.3); to(R, 2.9 - Math.sin(this.t * 13) * .25, .3); this.body.position.y = Math.abs(Math.sin(this.t * 7)) * .18; }
    else if (p.hurt) { to(L, 1.6 + Math.sin(this.t * 30), -.8); to(R, 1.6 - Math.sin(this.t * 30), .8); }
    else if (p.arms !== undefined) { to(L, p.arms, .16); to(R, p.arms, -.16); }
    else if (p.wave) { to(L, -a * .7, -.08); to(R, 2.8, .25 + Math.sin(this.t * 11) * .35); }
    else if (p.carry) { to(L, 1.35, .22); to(R, 1.35, -.22); }
    else { to(L, p.use ? 1.25 : air ? 2.2 : -a * .9 + .08, -.1 - (air ? .5 : 0) + (p.use ? .35 : 0)); to(R, this.on.tool ? (p.use ? 1.5 : .95 + a * .12) : air ? 2.2 : a * .9 + .08, .1 + (air ? .5 : 0)); }
  }
}

/* ---- Robin, the guide. Stays on the ground ---- */
export class Guide {
  constructor() { this.p = new Person({ a: 7, s: 2, h: 3 }, '#d8542b'); this.root = this.p.root; this.t = 0; }
  tick(dt, o = {}) { this.t += dt; const t = this.t; this.p.pose(dt, o.panic ? { cheer: true } : { v: o.v || 0, wave: !!o.point, nod: o.talk ? Math.sin(t * 9) * .06 : 0, look: Math.sin(t * .8) * .2 }); }
}
export const okafor = () => new Person({ a: 'okafor', s: 3, h: '#9aa0ae' }, '#24408f');
export const personShadow = () => shadow(.42);
