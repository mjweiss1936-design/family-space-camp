// How a person is shaped: faces sculpted out of soft blobs (bone, cheeks, lips), hair in strands, bodies in cloth.
// Heads are measured in meters with the middle of the skull at 0; the face looks along -z.
import * as THREE from 'three';
import { FEEL, mix, col } from './geo.js';
import { clamp, smooth, TAU } from './util.js';

const { sin, cos, abs, sqrt, exp, min, max, PI, hypot } = Math;
/* ---- a skin over a grid of points: f(u, v) gives [x, y, z], u goes around ---- */
export function grid(f, nu, nv, capped = false) {
  const P = new Float32Array((nu + 1) * (nv + 1) * 3), N = new Float32Array(P.length), I = [], at = (i, j) => (j * (nu + 1) + (i + nu) % nu) * 3;
  for (let j = 0; j <= nv; j++) { for (let i = 0; i < nu; i++) P.set(f(i / nu, j / nv), at(i, j)); P.copyWithin((j * (nu + 1) + nu) * 3, at(0, j), at(0, j) + 3); }
  let sum = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, max(0, j - 1)), d = at(i, min(nv, j + 1)), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[d] - P[c], wy = P[d + 1] - P[c + 1], wz = P[d + 2] - P[c + 2];
    let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = hypot(x, y, z), k = (j * (nu + 1) + i) * 3; if (l > 1e-12) { x /= l; y /= l; z /= l; } N[k] = x; N[k + 1] = y; N[k + 2] = z;
  }
  if (capped) for (const [j, q] of [[0, 1], [nv, nv - 1]]) { let x = 0, y = 0, z = 0; for (let i = 0; i < nu; i++) { const k = at(i, q); x += N[k]; y += N[k + 1]; z += N[k + 2]; } const l = hypot(x, y, z) || 1; for (let i = 0; i <= nu; i++) N.set([x / l, y / l, z / l], (j * (nu + 1) + i) * 3); }
  const m = [0, 0, 0]; for (let i = 0; i < P.length; i++) m[i % 3] += P[i] / (P.length / 3); for (let i = 0; i < P.length; i += 3) sum += (P[i] - m[0]) * N[i] + (P[i + 1] - m[1]) * N[i + 1] + (P[i + 2] - m[2]) * N[i + 2];
  const out = sum > 0; if (!out) for (let i = 0; i < N.length; i++) N[i] = -N[i];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; out ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/* ---- soft shapes: how far a point is from the surface ---- */
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const p = x / a, q = y / b, r = z / c, k = sqrt(p * p + q * q + r * r), l = hypot(p / a, q / b, r / c); return l < 1e-6 ? -min(a, b, c) : k * (k - 1) / l; };
const ball = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const rod = (x, y, z, ax, ay, az, bx, by, bz, r) => { const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return hypot(px - ux * h, py - uy * h, pz - uz * h) - r; };
// smooth noise on a line, and in space
const hash = n => { const s = sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const n1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map(t => t * t * (3 - 2 * t)), h = (a, b, c) => hash((i + a) * 1.13 + (j + b) * 57.7 + (k + c) * 113.3); let v = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) v += h(a, b, c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); return v; };

/* ---- who looks how ---- */
// jaw, chin: width and length of the lower face; nose, lip, eye: size; cheek: fullness; brow: how strong; age 0-1
const D = { jaw: 1, chin: 0, nose: 1, wide: 1, lip: 1, eye: 1, cheek: 0, brow: 1, age: 0, lash: .8, sh: 1, wa: 1, hi: 1, be: 0, li: 1, ne: 1 };
const FACES = {
  0: { jaw: .9, chin: .002, nose: .86, lip: 1.15, eye: 1.05, brow: .5, lash: 1.25, sh: .92, wa: .86, hi: 1.02, li: .88, ne: .84 },
  1: { jaw: 1.05, chin: -.003, nose: 1.1, lip: .85, eye: .95, brow: 1.3, beard: .8, sh: 1.05, wa: 1.03, hi: .98, be: .008, li: 1.05, ne: 1.08 },
  2: { jaw: .95, nose: .98, lip: .85, eye: .95, cheek: .5, brow: .5, age: .75, lash: 1, sh: .9, wa: 1.02, hi: 1.05, be: .012, li: .92, ne: .86 },
  3: { jaw: 1.02, nose: 1.18, wide: 1.1, lip: .7, eye: .9, brow: 1.2, age: 1, beard: .85, sh: .98, wa: 1.08, hi: 1, be: .03, li: .97, ne: 1 },
  4: { jaw: .9, chin: .012, nose: .72, lip: 1, eye: 1.17, cheek: 1, brow: .2, lash: 1.15, sh: .84, wa: .94, hi: .88, li: .86, ne: .76 },
  5: { jaw: .94, chin: .011, nose: .74, wide: 1.05, lip: .9, eye: 1.14, cheek: 1, brow: .35, lash: .8, freck: 1, sh: .86, wa: .95, hi: .86, li: .87, ne: .78 },
  6: { jaw: .88, chin: .003, nose: .82, lip: 1.15, eye: 1.08, cheek: .3, brow: .4, lash: 1.3, freck: .6, sh: .88, wa: .81, hi: .95, li: .82, ne: .8 },
  7: { jaw: 1, chin: .001, nose: 1, lip: .95, eye: 1, cheek: .1, brow: .9, sh: .96, wa: .87, hi: .9, li: .9, ne: .93 },
  okafor: { jaw: .97, nose: .98, wide: 1.28, lip: 1.4, eye: 1, cheek: .1, brow: .7, age: .55, lash: 1.05, sh: .94, wa: .92, hi: 1, be: .004, li: .9, ne: .88 },
};
export const shapeOf = kind => ({ ...D, ...(FACES[kind] || {}) });
const EX = .0318, EY = .005, EZ = -.0738, ER = .0122; // the eyes
const lidTop = u => .0068 * max(0, 1 - u * u) ** .72, lidLow = u => -.0041 * max(0, 1 - u * u) ** .85;
const LW = .0148; // half as wide as an eye is open

function skull(F) { // the head without its fine parts, also what hair grows on
  const j = F.jaw, c = F.chin, k = F.cheek;
  return (X, y, z) => {
    const x = abs(X); let d = ell(x, y - .028, z - .012, .0765, .0905, .0975);
    d = smin(d, ell(x, y + .026, z + .03, .061, .076, .06), .03); d = smin(d, ell(x, y + .066 - c * .6, z + .03, .0535 * j, .037, .05), .03); d = smin(d, ball(x - .031 * j, y + .041, z + .047, .0275), .028);
    d = smin(d, ball(max(0, x - .0095 * j), y + .098 - c, z + .066, .019 * (.6 + .4 * j)), .03); return smin(d, ball(x - .047 * j, y + .055 - c * .5, z + .003, .0205), .032) - k * .0035 * exp(-(((x - .036) / .02) ** 2 + ((y + .036) / .024) ** 2)) * (z < 0 ? 1 : 0);
  };
}
function face(F, lips) {
  const base = skull(F), n = F.nose, w = F.wide, L = F.lip, A = F.age, e = F.eye;
  return (X, y, z) => {
    const x = abs(X); let d = base(X, y, z); if (z > -.02) return d;
    d = smin(d, ball(x - .042, y + .017, z + .06, .0215), .02); // cheekbones
    d = smin(d, rod(x, y, z, .01, .0285, -.084, .042, .03, -.0665, .0084 + F.brow * .002), .016); // brow
    d = smax(d, -ball(x - EX, y - EY, z + .101, .0162), .018); // eye sockets
    d = smin(d, ell(x, y + .056, z + .071, .031, .024, .0215), .02); // around the mouth
    d = smin(d, rod(x, y, z, 0, .024, -.0845, 0, -.02, -.0905 - .0125 * n, .0072), .014); // nose: bridge, tip, wings
    d = smin(d, ball(x, y + .0255, z + .0925 + .0135 * n, .0088 * (.5 + .5 * n)), .009); d = smin(d, ell(x - .0098 * w * (.6 + .4 * n), y + .029, z + .0915 + .005 * n, .0068, .0062, .0085), .007);
    d = smax(d, -ell(x - .0062 * w, y + .0348, z + .094 + .007 * n, .003, .0032, .0046), .003); // nostrils
    d = smax(d, -rod(x, y, z, 0, -.04, -.101, 0, -.047, -.1005, .0024), .006);
    if (lips) { const m = lips(x, y, z); d = smin(d, smin(m[0], m[1], .0006), .0045); d += .0007 * exp(-((max(0, m[2]) / .0011) ** 2)); }
    d = smax(d, -ball(x, y + .074 - F.chin * .5, z + .1, .0065), .014); // the dip above the chin
    d = smin(d, ball(x - EX, y - EY, z - EZ, ER * e + .0017), .0075); // lids over the eyeball
    if (A) { const f = exp(-(((rod(x, y, z, .0185, -.03, -.092, .0315, -.056, -.078, 0)) / .0032) ** 2)) * .0017 + exp(-(((y - .052 - sin(x * 60) * .0012) / .0014) ** 2)) * .0007 + exp(-(((y - .062 - sin(x * 60 + 1) * .0012) / .0014) ** 2)) * .0007 + exp(-((rod(x, y, z, EX - .012, EY - .013, -.088, EX + .012, EY - .0145, -.08, 0) / .002) ** 2)) * .001; d += f * A * .95; }
    return d;
  };
}
// spread points so that more of them land where the weight is high
const spread = (a, b, w) => { const N = 500, S = [0]; for (let i = 1; i <= N; i++) S.push(S[i - 1] + w(a + (b - a) * (i - .5) / N)); return v => { const t = clamp(v, 0, 1) * S[N]; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= t ? lo = m : hi = m; } return a + (b - a) * (lo + (t - S[lo]) / (S[hi] - S[lo])) / N; }; };
const FACEU = spread(-PI, PI, t => 1 + 4 * exp(-((t / .55) ** 2))), FACEV = spread(0, PI, t => 1 + 2.6 * smooth(1.2, 1.38, t) * smooth(2.4, 2.2, t) + 2.4 * exp(-(((t - 2.09) / .1) ** 2)));
// throw rays outward from the middle and find the surface; more of them where the face is
function star(sdf, nu, nv, { c = [0, -.005, 0], a = .42, low = .02, far = .24, after, U, V } = {}) {
  return grid((u, v) => {
    const s = u * 2 - 1, th = U ? U(u) : PI * (a * s + (1 - a) * s * s * s), q = v * 2 - 1, ph = V ? V(v) : PI / 2 + PI / 2 * (.66 * q + .34 * q * q * q), dx = sin(th) * sin(ph), dy = cos(ph), dz = -cos(th) * sin(ph);
    let t = far; for (let i = 0; i < 26; i++) { const d = sdf(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t); t -= d * .92; if (abs(d) < .00012) break; if (t < low) { t = low; break; } }
    if (after) t = after(t, c[0] + dx * t, c[1] + dy * t, c[2] + dz * t); return [c[0] + dx * t, c[1] + dy * t, c[2] + dz * t];
  }, nu, nv, true);
}
// the two lips and the line between them, laid along the face as it is there; the corners go up a little
const lipsOf = kind => once('l' + kind, () => { const F = shapeOf(kind), f = face(F), L = F.lip, W = .0245 * (.75 + .25 * F.jaw) * (kind === 4 || kind === 5 ? .9 : 1), Z = [], N = 14; for (let i = 0; i <= N; i++) { const x = i / N * .034; let z = -.13; for (let k = 0; k < 18; k++) z += f(x, -.057, z) * .85; Z.push(z); } { const at = x => Z[Math.round(x / .034 * N)], x1 = .034 * 4 / N, x2 = .034 * 9 / N, B = (at(x2) - at(x1)) / (x2 * x2 - x1 * x1), A = at(x1) - B * x1 * x1; for (let i = 0; i <= 9; i++) Z[i] = A + B * (i / N * .034) ** 2; } // the middle follows the curve of the sides, not the dip above the chin
  return (x, y, z) => { const t = min(N - .001, x / .034 * N), i = t | 0, zs = Z[i] + (Z[i + 1] - Z[i]) * (t - i), u = min(1, x / W), out = max(0, x - W), up = .0046 * u * u, r = sqrt(max(0, 1 - u * u)), m = -.0572 + up, bow = .0006 * exp(-((x / .0035) ** 2)), a = .0034 * L * (.12 + .88 * r), b = .0043 * L * (.08 + .92 * r); return [hypot(out, (y - m - .0034 * L * r + bow) * .95, z - zs - a * .5) - a, hypot(out, (y - m + .0046 * L * r) * .95, z - zs - b * .5) - b, hypot(out, y - m, max(0, z - zs - .001)) - .0009]; }; });
const lidOf = (x, y, F) => { const u = (abs(x) - EX) / (LW * F.eye); if (abs(u) >= 1) return -1; const y0 = (y - EY) / F.eye - u * .0009; return min(lidTop(u) - y0, y0 - lidLow(u)); }; // above 0: inside the opening
const shapes = {}, once = (k, f) => shapes[k] ||= f();
const headShape = (kind, q) => once(`h${kind},${q}`, () => { const F = shapeOf(kind); return star(face(F, lipsOf(kind)), Math.round(132 * q), Math.round(104 * q), { U: FACEU, V: FACEV, after: (t, x, y, z) => z < -.05 ? t - .0075 * smooth(-.0002, .0007, lidOf(x, y, F)) : t }); });

/* ---- hair: a thicker skull, cut open for the face, ears and neck ---- */
const strand = (x, y, z, k = 1) => { const top = smooth(.03, .085, y), a = Math.atan2(x, -z + .001), b = Math.atan2(x, y + .03) * 1.4, f = v => n1(v * 9) * .5 + n1(v * 21 + 7) * .32 + n1(v * 47 + 3) * .18; return (f(a * k + y * 1.6 + 20) * (1 - top) + f(b * k + z * 2.2 + 40) * top) - .5; };
const HAIR = {
  0: { t: .015, line: .064, low: -.17, long: 1 }, 1: { t: .0125, side: .5, line: .068, low: -.05, quiff: .012 }, 2: { t: .021, line: .062, low: -.075, curl: .008, long: .35 },
  3: { t: .0075, line: .06, low: -.055, bald: 1 }, 4: { t: .009, line: .062, low: -.06, tails: 1 }, 5: { t: .015, line: .056, low: -.05, tuft: .013 }, 6: { t: .009, line: .062, low: -.055, pony: 1 },
  7: { t: .017, line: .058, low: -.055, tuft: .006, quiff: .012 }, okafor: { t: .024, line: .068, low: -.052, curl: .0065, fine: 1 },
};
const hairShape = (kind, q) => once(`k${kind},${q}`, () => {
  const o = HAIR[kind] || HAIR[1], H = skull(shapeOf(kind)), L = o.long || 0, sdf = (X, y, z) => {
    const x = abs(X); let t = o.t * (o.side ? 1 - (1 - o.side) * smooth(.06, .01, y) : 1); if (o.quiff) t += o.quiff * exp(-(((z + .06) / .035) ** 2)) * smooth(.05, .1, y) * (1 + X * 6); if (o.tuft) t += o.tuft * (n3(X * 55 + 9, y * 55, z * 55 + 4) - .35) * smooth(.0, .07, y); if (o.curl) t += o.curl * ((o.fine ? n3(X * 150 + 9, y * 150 + 3, z * 150) : n3(X * 62, y * 62 + 5, z * 62)) * 2 - 1);
    const edge = ell(x, y - o.line + .099, z + .088, .0665 + (L ? .002 : 0), .099, .068 + (L ? .012 : 0)), ear = L ? 1 : ell(x - .081, y + .006, z - .002, .019, .036, .027); { const e = min(edge, ear * 1.4); t = -.0035 + (t + .0035) * smooth(-.003, .03, e) - .0015 * smooth(-.003, -.02, e); }
    let d = H(X, y, z) - t; if (L) { let h = smin(ell(x - .066, y + .05 * L + .02, z - .012, .025, .055 + .05 * L, .042), ell(x, y + .05 * L, z - .062, .078, .07 + .05 * L, .043), .035); h = smax(h, -edge - strand(X, y, z) * .006, .006); d = smin(d, h, .02); }
 if (L) d = smax(d, -ell(x, y + .1, z + .05, .052, .09, .075), .015);
 if (o.bald) d = smax(d, y - .035 - max(0, z) * .15, .012);
    d = smax(d, o.low - y - max(0, .03 - z) * (L ? -.1 : -.75), .012); return d - strand(X, y, z) * (o.curl ? .0012 : .0042);
  }; return star(sdf, Math.round(128 * q), Math.round(84 * q), { a: .72, low: .03, c: [0, L ? -.03 : -.002, .008] });
});
// a lock or a tail of hair along a path
const rope = (pts, r, nu = 26, nv = 34, deep = .16) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), F = c.computeFrenetFrames(nv, false), P = c.getSpacedPoints(nv); return grid((u, v) => { const j = Math.round(v * nv), a = u * TAU, k = r(v) * (1 + deep * (n1(u * 11 + 5) + n1(u * 23) * .5 - .75) * (u > .93 ? (1 - u) / .07 : u < .07 ? u / .07 : 1)), A = F.normals[j], B = F.binormals[j], p = P[j]; return [p.x + (A.x * cos(a) + B.x * sin(a)) * k, p.y + (A.y * cos(a) + B.y * sin(a)) * k, p.z + (A.z * cos(a) + B.z * sin(a)) * k]; }, nu, nv); };

const IRIS = ['#5a3a20', '#6b4526', '#4d7a9a', '#5f7d4a', '#6d8494', '#3f6b8a'];
const S = 3, HY = .24; // from meters to the head's own size, and where its middle sits
export const HEAD = { S, HY };
export function head(g, kind, skin, hair, q = 1) {
  const F = shapeOf(kind), sk = col(skin).clone(), hc = col(hair).clone(), deep = sk.r + sk.g + sk.b < .55, red = mix(skin, '#b8402e', .34), lip = mix(skin, deep ? '#6a2a2c' : '#b0444a', F.lash > 1 ? .5 : .34), dark = mix(skin, '#1a0b06', .8), shade = mix(skin, deep ? '#1c0d08' : '#7a4030', .3), beard = F.beard ? mix(skin, hair, .82) : null, C = new THREE.Color(), o = { y: HY, sx: S, sy: S, sz: S };
  const put = (geo, c, p = {}) => g.add(geo, c, { ...p, x: (p.x || 0) * S, y: HY + (p.y || 0) * S, z: (p.z || 0) * S, sx: (p.sx ?? 1) * S, sy: (p.sy ?? 1) * S, sz: (p.sz ?? 1) * S });
  g.as(FEEL.skin); put(headShape(kind, q), (X, y, z) => {
    const x = abs(X); C.copy(sk); if (z > -.02) return C.clone(); const f = smooth(-.03, -.06, z);
    C.lerp(red, f * (.42 * exp(-(((x - .043) / .017) ** 2 + ((y + .026) / .017) ** 2)) + .4 * exp(-((x / .012) ** 2 + ((y + .027) / .012) ** 2)) + .12 * exp(-((x / .02) ** 2 + ((y + .1) / .014) ** 2))));
    C.lerp(shade, f * .32 * exp(-(((x - EX + .004) / .018) ** 2 + ((y - EY + .001) / .011) ** 2)) * (1 + F.age * .3)); C.multiplyScalar(.95 + .1 * n3(X * 160, y * 160, z * 160));
    if (F.freck) { const s = n3(X * 420 + 5, y * 420, 3); C.lerp(shade, F.freck * .8 * smooth(.72, .86, s) * exp(-(((x - .026) / .024) ** 2 + ((y + .02) / .014) ** 2))); }
    if (beard) { const s = x * x * 9, up = rod(x, y, z, 0, -.0455, -.1, .027, -.062, -.085, 0), chin = smooth(-.066, -.078, y + s * .25 - max(0, z + .06) * .75), m = max(chin, smooth(.0075, .0035, up)) * smooth(-.012, -.03, z); C.lerp(beard, m * F.beard * (.72 + .5 * n3(X * 700, y * 260, z * 500))); }
    { const m = lipsOf(kind)(x, y, z); C.lerp(lip, smooth(.0017, -.0004, min(m[0], m[1]))); C.lerp(dark, .72 * smooth(.0011, -.0003, m[2])); }
    C.lerp(dark, .85 * smooth(1.2, .6, hypot((x - .0062 * F.wide) / .0034, (y + .0345) / .0026)) * (z < -.085 ? 1 : 0)); return C.clone();
  });
  const iris = col(IRIS[deep ? 0 : hair === '#eebb55' ? 2 : hair === '#a8512e' ? 3 : hair === '#e4e6ee' ? 4 : kind === 7 ? 5 : 1]), eye = once('eye', () => new THREE.SphereGeometry(ER, 30, 26, 0, TAU, 0, PI * .55)), e = F.eye;
  for (const s of [-1, 1]) {
    g.as(FEEL.wet); put(eye, (x, y, z) => { const r = hypot(x, z) / ER, a = Math.atan2(x, z); return r < .19 ? col('#050303') : r < .53 ? mix(iris, '#0a0604', smooth(.42, .53, r) * .85 + smooth(.27, .19, r) * .5).multiplyScalar(.75 + .7 * n1((a + 4) * 9)) : mix('#e9e4de', '#c99a90', smooth(.6, 1, r) * .5); }, { x: s * EX, y: EY, z: EZ, rx: -PI / 2, rz: s * .03, sx: e, sy: e, sz: e });
    g.as(FEEL.lamp); put(once('glint', () => new THREE.SphereGeometry(.00095, 6, 5)), '#e8f0ff', { x: s * EX + .0022, y: EY + .0031 * e, z: EZ - ER * e * .957 });
    const edge = (fn, r0, tint, feel, more = 0) => { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 8 - 1, y = fn(u) * e + u * .0009 * e, R = ER * e + .0013, dx = u * LW * e * .985; pts.push([s * (EX + dx), EY + y, EZ - sqrt(max(1e-6, R * R - min(R * R * .93, dx * dx * .62 + y * y)))]); } g.as(feel); put(rope(pts, v => r0 * (.45 + .75 * sin(PI * v) ** .6 + more * v), 7, 18, 0), tint); };
    edge(lidTop, .00095 * F.lash, mix(hair, '#0d0705', .82), FEEL.skin, F.lash > 1 ? .55 : .1); edge(lidLow, .0006, mix(skin, '#8a4a40', .45), FEEL.skin);
    { const c = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; c.push([s * (EX + u * .0145 * e), EY + (lidTop(u * .96) + .0032) * e, EZ - sqrt(max(4e-5, (ER * e + .0012) ** 2 - (u * .0118) ** 2 - .00009))]); } g.as(FEEL.skin); put(rope(c, v => .0007 * sin(PI * v) + .0002, 6, 12, 0), shade); }
    // brows: a lot of short hairs lying along an arch
    g.as(FEEL.hair); const bc = mix(hair, '#1a100a', F.age > .6 ? .12 : .42), th = .8 + F.brow * .4, bs = face(F), bar = once('bar', () => new THREE.CapsuleGeometry(.00062, .0072, 2, 5)); for (let i = 0; i < 26; i++) { const u = i / 25, x = .0125 + u * .034, y = .0289 + sin(u * 2.7) * .0044 - u * .0012 + (hash(i) - .5) * .003 * th * (1 - u * .6); let z = -.125; for (let k = 0; k < 14; k++) z += bs(x, y, z) * .9; put(bar, bc, { x: s * x, y, z: z - .0003, rz: s * -(1.12 + u * .72 + (hash(i + 40) - .5) * .3), ry: s * -.5 * u, sx: th * (1 - u * .35), sz: 1.2 }); }
    // ears
    g.as(FEEL.skin); const ex = s * .0745, ez = .01; put(once('ear', () => grid((u, v) => { const a = u * TAU, r = v, rim = exp(-(((r - .84) / .12) ** 2)) * .0052, w = .0165 * (1 + .12 * cos(a * 1 + .5)), y = sin(a) * (sin(a) < 0 ? .026 : .029) * r, z = cos(a) * w * r + .003 * sin(a); return [.005 + rim * (cos(a) > -.75 ? 1 : .3) - .0045 * exp(-((r / .5) ** 2)) + (r > .97 ? -.016 : 0), y, z]; }, 34, 14)), (x, y, z) => mix(skin, '#a04030', .16 + .3 * smooth(.005, .001, x)), { x: ex, y: -.003, z: ez, ry: s < 0 ? PI - .3 : .3, rx: s < 0 ? .14 : -.14, sx: 1.15 });
  }
  /* hair */
  g.as(FEEL.hair); const tone = (x, y, z) => { const v = strand(x, y, z, 1.7) + .5; return C.copy(hc).multiplyScalar(.62 + .72 * v).clone(); }, streak = (x, y, z) => C.copy(hc).multiplyScalar(.6 + .75 * n1((x + z * .7) * 420 + y * 12)).clone(); put(hairShape(kind, q), tone);
  if (kind === 4) for (const s of [-1, 1]) { put(rope([[s * .066, .036, .045], [s * .088, .03, .052], [s * .102, -.01, .05], [s * .1, -.07, .036], [s * .094, -.118, .024]], v => .0045 + .0185 * sin(PI * min(1, v * .93 + .05)) ** .8), streak); g.as(FEEL.cloth); put(once('tie', () => new THREE.TorusGeometry(.0105, .0036, 8, 20)), '#b8456f', { x: s * .079, y: .034, z: .049, ry: PI / 2, rz: s * .3 }); g.as(FEEL.hair); }
  if (kind === 6) { put(rope([[0, .056, .088], [0, .066, .122], [.004, .03, .15], [.008, -.05, .148], [.004, -.13, .125], [0, -.165, .112]], v => .006 + .021 * sin(PI * min(1, v * .92 + .06)) ** .75), streak); g.as(FEEL.cloth); put(once('tie2', () => new THREE.TorusGeometry(.0125, .004, 8, 22)), '#2f8f86', { y: .062, z: .106, rx: .25 }); g.as(FEEL.hair); }
  if (kind === 3) for (const s of [-1, 1]) put(rope([[0, -.0435, -.1035], [s * .014, -.0465, -.1], [s * .0275, -.058, -.088], [s * .031, -.07, -.079]], v => .0056 * (1 - v) ** .7 + .0012, 18, 18), streak);
  if (kind === 2 || kind === 3) { // thin glasses
    g.as(FEEL.steel); const c = kind === 2 ? '#7a4a58' : '#6b6459'; for (const s of [-1, 1]) { put(once('rim', () => new THREE.TorusGeometry(.0195, .0009, 6, 40)), c, { x: s * EX * 1.03, y: EY - .003, z: -.1, sy: .84, ry: s * -.12 }); put(once('side', () => new THREE.CylinderGeometry(.0009, .0009, .104, 6)), c, { x: s * .0655, y: EY + .001, z: -.047, rx: PI / 2, rz: s * -.245, sy: 1.04 }); } put(once('mid', () => new THREE.TorusGeometry(.0068, .0009, 6, 14, PI)), c, { y: EY - .003, z: -.103 });
  }
  if ([0, 2, 'okafor'].includes(kind)) { g.as(FEEL.gold); for (const s of [-1, 1]) put(once('stud', () => new THREE.SphereGeometry(.0024, 10, 8)), kind === 2 ? '#efe8dc' : '#e8b84a', { x: s * .083, y: -.031, z: .001 }); }
  g.as();
}
// closed eyes, shown for a blink
export function lids(g, kind, skin) { const F = shapeOf(kind), e = F.eye; g.as(FEEL.skin); for (const s of [-1, 1]) g.add(once('lid', () => new THREE.SphereGeometry(ER + .0012, 22, 14, 0, TAU, 0, PI * .5)), mix(skin, '#7a4030', .16), { x: s * EX * S, y: HY + EY * S, z: EZ * S, rx: -PI / 2, sx: S * e, sy: S * e, sz: S * e }); g.as(); }

export function ringAt(rings, y) { for (let i = 0; i < rings.length - 1; i++) { const a = rings[i], b = rings[i + 1]; if (y >= a[0] && y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => (a[k] || 0) * (1 - t) + (b[k] || 0) * t); } } return [.1, .1, 0]; }
/* ---- bodies: rings of cloth from top to bottom: [y, half width, half depth, z] ---- */
let detail = 1; export const setDetail = k => { detail = k; };
export function loft(rings, nu, nv, fold = () => 0, sq = 2.35, capped = false) { nu = Math.max(10, Math.round(nu * detail)); nv = Math.max(rings.length - 1, Math.round(nv * detail));
  const at = v => { const f = v * (rings.length - 1), i = min(rings.length - 2, Math.floor(f)), t = f - i, p = k => rings[clamp(k, 0, rings.length - 1)]; return [0, 1, 2, 3].map(c => { const a = p(i - 1)[c] || 0, b = p(i)[c] || 0, d = p(i + 1)[c] || 0, e = p(i + 2)[c] || 0; return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }); };
  return grid((u, v) => { const [y, w, d, z] = at(v), a = u * TAU, c = cos(a), s = sin(a), k = (abs(c) ** sq + abs(s) ** sq) ** (-1 / sq), f = fold(a, y); return [c * k * (max(0, w) + f), y, z + s * k * (max(0, d) + f)]; }, nu, nv, capped);
}
// how cloth bunches up around a joint at height y0
export const folds = (y0, wide, deep, k = 1) => (a, y) => deep * exp(-(((y - y0) / wide) ** 2)) * (sin(y * 105 * k + sin(a + y0) * 2.1) * .6 + sin(y * 173 * k + cos(a * 2) * 1.3 + 1) * .4) + deep * .22 * sin(a * 3 + y * 21);
