// Sculpting in clay: soft shapes that melt into one another and get one skin around them, instead of balls stuck together.
//   const c = new Clay(.06); c.ball(.4, '#fff', { y: .5 }).rod([0, .5, 0], [0, .9, -.2], .2, .1, '#fdd'); c.into(g, .025)
// Colors flow over where shapes melt together; paint() only colors, cut() takes away. Creases get a little darker by themselves.
import * as THREE from 'three';
import { FEEL, col } from './geo.js';
import { clamp, smooth, TAU } from './util.js';

const { sqrt, abs, min, max, hypot, sin, cos, floor, exp } = Math;
const hash = n => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };
const DICE = Float32Array.from({ length: 1024 }, (_, i) => hash(i + 1)), dice = (i, j, k, s) => DICE[(i * 73 + j * 179 + k * 283 + s * 37) & 1023];
// smooth noise in space, 0 to 1
export const cloud = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z); x -= i; y -= j; z -= k; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y); z *= z * (3 - 2 * z); const f = (b, c) => { const a = dice(i, b, c, 0); return a + (dice(i + 1, b, c, 0) - a) * x; }, p = f(j, k), q = f(j, k + 1), u = p + (f(j + 1, k) - p) * y; return u + (q + (f(j + 1, k + 1) - q) * y - u) * z; };
// round spots: how close to the middle of the nearest one, 0 to 1
export const spots = (x, y, z, size = .3) => { const i = floor(x), j = floor(y), k = floor(z); let b = 9; for (let X = i - 1; X < i + 2; X++) for (let Y = j - 1; Y < j + 2; Y++) for (let Z = k - 1; Z < k + 2; Z++) { const p = X + .2 + dice(X, Y, Z, 0) * .6 - x, q = Y + .2 + dice(X, Y, Z, 1) * .6 - y, w = Z + .2 + dice(X, Y, Z, 2) * .6 - z, e = .6 + dice(X, Y, Z, 3) * .8, d = (p * p + q * q + w * w) / (e * e); if (d < b) b = d; } return smooth(size, size * .7, sqrt(b)); };
export const blend = (a, b, t) => col(a).clone().lerp(col(b), clamp(t, 0, 1));

const E = new THREE.Euler(), M = new THREE.Matrix4();
export class Clay {
  constructor(k = .06, feel = FEEL.skin) { this.k = k; this.feel = feel; this.P = []; this.A = []; this.bump = null; }
  as(feel) { this.feel = feel; return this; }
  put(op, d, c, o, x, y, z, r) { (op === 'paint' ? this.A : this.P).push({ op, d, c: typeof c === 'function' ? c : c && col(c), k: o.k ?? this.k, feel: o.feel || this.feel, x, y, z, r }); return this; }
  // a ball or, with sx sy sz and rx ry rz, any kind of egg
  egg(op, r, c, o) {
    const X = o.x || 0, Y = o.y || 0, Z = o.z || 0, a = r * (o.sx ?? 1), b = r * (o.sy ?? 1), e = r * (o.sz ?? 1), m = min(a, b, e), t = o.rx || o.ry || o.rz ? M.makeRotationFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)).elements.slice() : null;
    const d = a === b && b === e ? (x, y, z) => hypot(x - X, y - Y, z - Z) - r : (x, y, z) => { x -= X; y -= Y; z -= Z; if (t) { const u = t[0] * x + t[1] * y + t[2] * z, v = t[4] * x + t[5] * y + t[6] * z; z = t[8] * x + t[9] * y + t[10] * z; x = u; y = v; } const p = x / a, q = y / b, w = z / e, k = sqrt(p * p + q * q + w * w), l = hypot(p / a, q / b, w / e); return l < 1e-6 ? -m : k * (k - 1) / l; };
    return this.put(op, d, c, o, X, Y, Z, max(a, b, e));
  }
  ball(r, c, o = {}) { return this.egg('add', r, c, o); }
  cut(r, o = {}, c = null) { return this.egg('cut', r, c, o); }
  paint(r, c, o = {}) { return this.egg('paint', r, c, o); }
  // a round stick from a to b, r1 thick at the start and r2 at the end
  rod(a, b, r1, r2, c, o = {}) {
    const [ax, ay, az] = a, ux = b[0] - ax, uy = b[1] - ay, uz = b[2] - az, L = ux * ux + uy * uy + uz * uz || 1e-9;
    return this.put(o.op || 'add', (x, y, z) => { x -= ax; y -= ay; z -= az; const h = clamp((x * ux + y * uy + z * uz) / L, 0, 1); return hypot(x - ux * h, y - uy * h, z - uz * h) - (r1 + (r2 - r1) * h); }, c, o, ax + ux / 2, ay + uy / 2, az + uz / 2, sqrt(L) / 2 + max(r1, r2));
  }
  // through a list of points. r: from, to
  rope(pts, r1, r2, c, o = {}) { const n = pts.length - 1; for (let i = 0; i < n; i++) this.rod(pts[i], pts[i + 1], r1 + (r2 - r1) * i / n, r1 + (r2 - r1) * (i + 1) / n, c, o); return this; }
  ring(R, r, c, o = {}) {
    const X = o.x || 0, Y = o.y || 0, Z = o.z || 0, t = M.makeRotationFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)).elements.slice();
    return this.put(o.op || 'add', (x, y, z) => { x -= X; y -= Y; z -= Z; return hypot(hypot(t[0] * x + t[1] * y + t[2] * z, t[4] * x + t[5] * y + t[6] * z) - R, t[8] * x + t[9] * y + t[10] * z) - r; }, c, o, X, Y, Z, R + r);
  }
  // where a line from outside meets the clay: from far along (dx, dy, dz) towards o, or straight from the front at (x, y)
  hit(dx, dy, dz, o = [0, 0, 0], far = 2) { const l = hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; let t = far; for (let i = 0; i < 70; i++) { const d = this.dist(this.P, o[0] + dx * t, o[1] + dy * t, o[2] + dz * t); if (d < .0015 || t < -far) break; t -= min(d * .7, .12); } return [o[0] + dx * t, o[1] + dy * t, o[2] + dz * t]; }
  front(x, y) { return this.hit(0, 0, -1, [x, y, 0])[2]; }
  way([x, y, z]) { const f = (a, b, c) => this.dist(this.P, x + a, y + b, z + c), e = .006, n = [f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)], l = hypot(...n) || 1; return n.map(v => v / l); }
  // a fine dark line lying on the front, through [x, y] points: a mouth
  line(pts, r, c) { (this.lines ||= []).push([pts, r, c]); return this; }
  both(f) { f(-1); f(1); return this; }
  dist(L, x, y, z) {
    let d = 1e3; for (const p of L) { const q = p.d(x, y, z), k = p.k; if (p.op === 'cut') { const h = max(k - abs(d + q), 0) / (k || 1); d = max(d, -q) + h * h * k * .25; } else if (k < 1e-4) d = min(d, q); else { const h = max(k - abs(d - q), 0) / k; d = min(d, q) - h * h * k * .25; } } return this.bump ? d - this.bump(x, y, z) : d;
  }
  // the skin: small cells along the surface, one point in each (surface nets)
  skin(h) {
    const P = this.P, km = max(...P.map(p => p.k)) + (this.bump ? .06 : 0), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of P) if (p.op === 'add') [p.x, p.y, p.z].forEach((v, i) => { lo[i] = min(lo[i], v - p.r - km * .5 - h * 2); hi[i] = max(hi[i], v + p.r + km * .5 + h * 2); });
    const B = 4, n = lo.map((v, i) => Math.ceil((hi[i] - v) / h / B)), N = n.map(v => v * B + 1), D = new Float32Array(N[0] * N[1] * N[2]).fill(NaN), at = (i, j, k) => (k * N[1] + j) * N[0] + i, V = new Map(), out = { pos: [], nor: [], col: [], fin: [], idx: [] }, todo = [], half = h * B * .5, reach = half * 1.75;
    for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) {
      const x = lo[0] + (a * B) * h + half, y = lo[1] + (b * B) * h + half, z = lo[2] + (c * B) * h + half, near = P.filter(p => hypot(x - p.x, y - p.y, z - p.z) < p.r + reach + km); if (!near.length || abs(this.dist(near, x, y, z)) > reach * 1.6 + km * .3) continue; todo.push([a * B, b * B, c * B, near]);
      for (let k = c * B; k <= c * B + B; k++) for (let j = b * B; j <= b * B + B; j++) for (let i = a * B; i <= a * B + B; i++) { const q = at(i, j, k); if (D[q] !== D[q]) D[q] = this.dist(near, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); }
    }
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], G = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], T = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], e = h * .35, H = min(.09, h * 3.2), d = new Float32Array(8);
    for (const [i0, j0, k0, near] of todo) for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
      const o = at(i, j, k), sx = N[0], sz = N[0] * N[1]; d[0] = D[o]; d[1] = D[o + 1]; d[2] = D[o + sx]; d[3] = D[o + sx + 1]; d[4] = D[o + sz]; d[5] = D[o + sz + 1]; d[6] = D[o + sz + sx]; d[7] = D[o + sz + sx + 1]; let inn = 0; for (let q = 0; q < 8; q++) if (d[q] < 0) inn++; if (!inn || inn === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of G) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]), A = C[a], Q = C[b]; x += A[0] + (Q[0] - A[0]) * t; y += A[1] + (Q[1] - A[1]) * t; z += A[2] + (Q[2] - A[2]) * t; m++; }
      x = lo[0] + (i + x / m) * h; y = lo[1] + (j + y / m) * h; z = lo[2] + (k + z / m) * h; let nx = 0, ny = 0, nz = 0; for (let r = 0; r < 2; r++) { nx = ny = nz = 0; for (const t of T) { const v = this.dist(near, x + t[0] * e, y + t[1] * e, z + t[2] * e); nx += t[0] * v; ny += t[1] * v; nz += t[2] * v; } const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (!r) { const q = clamp(this.dist(near, x, y, z), -h * .6, h * .6); x -= nx * q; y -= ny * q; z -= nz * q; } }
      const dark = clamp(this.dist(near, x + nx * H, y + ny * H, z + nz * H) / H, 0, 1) * .55 + clamp(this.dist(near, x + nx * H * 2.4, y + ny * H * 2.4, z + nz * H * 2.4) / H / 2.4, 0, 1) * .45;
      let w = 0, R = 0, g = 0, b = 0, best = 1e9, F = FEEL.skin; for (const p of near) { if (!p.c) continue; const q = p.op === 'cut' ? abs(p.d(x, y, z)) + h * .4 : p.d(x, y, z), c = typeof p.c === 'function' ? p.c(x, y, z) : p.c, C = c.r === undefined ? col(c) : c, u = exp(-max(0, q) / (.012 + p.k * .28)) + 1e-9; w += u; R += C.r * u; g += C.g * u; b += C.b * u; if (q < best) { best = q; F = p.feel; } } R /= w; g /= w; b /= w;
      for (const p of this.A) { const u = smooth(p.k * .5, -p.k * .5, p.d(x, y, z)); if (u > 0) { const c = typeof p.c === 'function' ? p.c(x, y, z) : p.c, C = c.r === undefined ? col(c) : c; R += (C.r - R) * u; g += (C.g - g) * u; b += (C.b - b) * u; if (u > .5) F = p.feel; } }
      const s = F === FEEL.lamp ? 1 : .42 + .58 * dark; V.set(at(i, j, k), out.pos.length / 3); out.pos.push(x, y, z); out.nor.push(nx, ny, nz); out.col.push(R * s, g * (s * .96 + .04 * s * s), b * s); out.fin.push(...F);
    }
    const quad = (a, b, c, d, f) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; f ? out.idx.push(a, b, c, a, c, d) : out.idx.push(a, c, b, a, d, c); };
    for (const [i0, j0, k0] of todo) for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) { const s = D[at(i, j, k)] < 0, v = (a, b, c) => V.get(at(i - a, j - b, k - c)); if (s !== D[at(i + 1, j, k)] < 0) quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), s); if (s !== D[at(i, j + 1, k)] < 0) quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), s); if (s !== D[at(i, j, k + 1)] < 0) quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), s); }
    return out;
  }
  // adds the finished skin to a Geo. wig(x, y, z): parts that wave
  into(g, h = .025, wig) { const s = this.skin(h * 1.36), b = g.count, add = (a, q) => { for (const v of q) a.push(v); }; add(g.pos, s.pos); add(g.nor, s.nor); add(g.col, s.col); add(g.fin, s.fin); for (let i = 0; i < s.pos.length; i += 3) { g.uv.push(0, 0); if (g.wig) { const w = wig?.(s.pos[i], s.pos[i + 1], s.pos[i + 2]); w ? g.wig.push(...w) : g.wig.push(0, 0, 0, 0); } } for (const i of s.idx) g.idx.push(i + b); for (const [pts, r, c] of this.lines || []) tube(g, pts.map(([x, y]) => [x, y, this.front(x, y) + r * .25]), u => r * (.45 + .55 * sin(u * Math.PI)), c, { seg: 6, n: 12, feel: FEEL.satin }); return g; }
}

/* ---- smooth arms, feelers and stalks: one skin along a curve ---- */
// r(u): how thick, c(u, a): the color, wig(u): how it waves; u runs from 0 to 1, a goes around. flat: squeezed from above
export function tube(g, pts, r, c, { seg = 10, n = 18, wig, feel, flat = 1 } = {}) {
  const q = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), F = q.computeFrenetFrames(n), P = [], N = [], I = [], v = new THREE.Vector3(), G = new THREE.BufferGeometry(), U = [];
  for (let j = 0; j <= n; j++) { const u = j / n; q.getPointAt(u, v); const R = r(u), sl = (r(min(1, u + .02)) - r(max(0, u - .02))) / (.04 * q.getLength()), T = F.tangents[j]; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = cos(a), y = sin(a), A = F.normals[j], B = F.binormals[j], nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y; P.push(v.x + nx * R, v.y + ny * R * flat, v.z + nz * R); N.push(nx - T.x * sl, ny / flat - T.y * sl, nz - T.z * sl); U.push([u, a]); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, d = a + seg + 1; I.push(a, b, d, b, d + 1, d); } G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setIndex(I);
  return g.add(G, typeof c === 'function' ? (x, y, z, i) => c(...U[i]) : c, { feel, wig: wig && ((x, y, z, i) => wig(U[i][0], U[i][1])) });
}
/* ---- fins, leaves and ears: a thin web with ribs, seen from both sides ---- */
// a fan in its own x-y plane, from angle a0 to a1, r(u) long; o places it. ribs: how many folds
export function fan(g, a0, a1, r, c, o = {}, { ribs = 5, fold = .02, cup = 0, wig, feel = FEEL.skin, inner = .06, rows = 4 } = {}) {
  const n = ribs * 4, P = [], I = [], U = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / rows, a = a0 + (a1 - a0) * u, w = cos(u * ribs * TAU), R = inner + ((typeof r === 'function' ? r(u) : r) * (1 + .05 * w) - inner) * v; P.push(cos(a) * R, sin(a) * R, w * fold * v - cup * v * v); U.push([u, v, w]); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const side of [1, -1]) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 2 ? v + side * .004 : v), 3)); G.setIndex((side > 0) === (a1 > a0) ? I : I.flatMap((v, i) => i % 3 ? [] : [I[i], I[i + 2], I[i + 1]])); G.computeVertexNormals(); g.add(G, typeof c === 'function' ? (x, y, z, i) => c(...U[i]) : c, { ...o, feel, wig: wig && ((x, y, z, i) => wig(...U[i])) }); } return g;
}
/* ---- a cut stone: six sides and a point, with sharp edges ---- */
export function gem(g, r, h, c, o = {}) {
  const a = new THREE.CylinderGeometry(r * .92, r * .72, h * .72, 6), b = new THREE.ConeGeometry(r * .92, h * .3, 6); a.translate(0, h * .36, 0); b.translate(0, h * .87, 0);
  for (const q of [a, b]) { const f = q.toNonIndexed(); f.computeVertexNormals(); const w = f.attributes.position; f.setIndex([...Array(w.count).keys()]); g.add(f, typeof c === 'function' ? (x, y, z) => c(y / h) : c, { feel: FEEL.wet, ...o }); } return g;
}
/* ---- eyes ---- */
// A real eye looking along -z: white, a dark edge around an iris with fine rays, a pupil and two lights in it.
export function realEye(g, r, o = {}, { iris = '#6a4020', white = '#f3efe6', pupil = .36, size = .74, slit = 0 } = {}) {
  const dark = blend(iris, '#0a0608', .72), light = blend(iris, '#ffe9c0', .42), up = []; for (const a of [0, pupil * .5, pupil * .96, pupil * 1.04, (pupil + size) * .5, size * .9, size * .97, size]) up.push([sin(a) * r * 1.012, cos(a) * r * 1.012]);
  g.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, g => { const was = g.feel; g.as(FEEL.wet).ball(r, (x, y, z) => blend(white, '#c98f86', smooth(-.35, .5, z / r) * .6 + smooth(.5, 1, abs(y) / r) * .25), {}, 14);
    g.lathe(up.reverse(), (x, y, z) => { const d = Math.acos(clamp(y / r / 1.012, -1, 1)), a = Math.atan2(z, x); if (!slit && d < pupil) return '#050308'; const t = (d - pupil) / (size - pupil); return t > .93 ? dark : blend(light, iris, t * 1.1 + (hash(floor(a * 7)) - .5) * .5); }, { rx: -Math.PI / 2 }, 22);
    if (slit) g.ball(r, '#050308', slit === 2 ? { sx: .93, sy: .34, sz: 1.04 } : { sx: .36, sy: .93, sz: 1.04 }, 24);
    g.as(FEEL.lamp).ball(r * .13, '#ffffff', { x: r * .3, y: r * .42, z: -r * .9, sz: .4 }, 8).ball(r * .06, '#ffffff', { x: -r * .22, y: -r * .26, z: -r * .955, sz: .4 }, 6).as(was); }); return g;
}
// The upper lids of two eyes at x = dx and -dx, as one shape that turns around the line through both eyes. up: how far open
export function lids(g, r, dx, c, up = .5) { for (const s of [-1, 1]) g.dome(r * 1.1, (x, y) => blend(blend(c, '#000000', .35), c, y / r * 2.2), { x: s * dx, rx: up }, 16).ring(r * 1.085, r * .05, blend(c, '#000000', .5), { x: s * dx, rx: up + Math.PI / 2 }, 18); return g; }
// a thorn standing on the clay at p, pointing along n; bend: how much it droops
export function thorn(g, p, n, r, h, c, o = {}) { const at = u => [p[0] + n[0] * h * u, p[1] + n[1] * h * u - (o.bend || 0) * u * u * h, p[2] + n[2] * h * u]; return tube(g, [at(-.12), at(.4), at(1)], u => r * (1 - u) ** .8 + .001, c, { seg: 6, n: 4, feel: FEEL.satin, ...o }); }
// n directions spread evenly over a ball
export const around = n => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, q = sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * q, y, sin(a) * q]; });
