// Builds one mesh out of many simple shapes, each with its own color.
import * as THREE from 'three';

const cache = new Map();
const once = (key, make) => { let g = cache.get(key); if (!g) cache.set(key, g = make()); return g; };
const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
const colors = new Map();
export const col = c => { if (c instanceof THREE.Color) return c; let k = colors.get(c); if (!k) colors.set(c, k = new THREE.Color(c)); return k; };
export const mix = (a, b, t) => col(a).clone().lerp(col(b), t);

// A box with soft edges. n = 1 is a single bevel whose shading blends around the corner (24 points);
// higher n rounds the outline too, for things seen up close.
function softBox(w, h, d, r, n) {
  const S = [w / 2, h / 2, d / 2], g = new THREE.BufferGeometry(), P = [], N = [], I = [];
  if (n > 1) {
    const b = new THREE.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), a = b.attributes.position, k = 1 / (n * 2 + 1);
    for (let i = 0; i < a.count; i++) {
      const c = [a.getX(i), a.getY(i), a.getZ(i)], q = c.map((t, j) => { const m = Math.round((t + .5) / k), side = m <= n ? -1 : 1, u = m <= n ? (n - m) / n : (m - n - 1) / n; return [side * (S[j] - r), side * u]; });
      const v0 = q.map(t => Math.tan(t[1] * Math.PI / 4)), l = Math.hypot(...v0) || 1; for (let j = 0; j < 3; j++) { P.push(q[j][0] + v0[j] / l * r); N.push(v0[j] / l); }
    }
    g.setIndex(b.index.clone());
  } else {
    const id = (a, s, u, v) => (a * 2 + (s > 0 ? 1 : 0)) * 4 + (u > 0 ? 1 : 0) + (v > 0 ? 2 : 0); // corner (u, v) of the face on axis a
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const v of [-1, 1]) for (const u of [-1, 1]) { const c = [0, 0, 0], m = [0, 0, 0], b = (a + 1) % 3, e = (a + 2) % 3; c[a] = s * S[a]; c[b] = u * (S[b] - r); c[e] = v * (S[e] - r); m[a] = s; P.push(...c); N.push(...m); }
    const tri = (a, b, c) => { const p = i => P.slice(i * 3, i * 3 + 3), A = p(a), B = p(b), C = p(c), u = B.map((t, i) => t - A[i]), v = C.map((t, i) => t - A[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = A.map((t, i) => t + B[i] + C[i]); x[0] * m[0] + x[1] * m[1] + x[2] * m[2] > 0 ? I.push(a, b, c) : I.push(a, c, b); };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { tri(id(a, s, -1, -1), id(a, s, 1, -1), id(a, s, 1, 1)); tri(id(a, s, -1, -1), id(a, s, 1, 1), id(a, s, -1, 1)); }
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const p0 = id(a, s, t, -1), p1 = id(a, s, t, 1), q0 = id(b, t, -1, s), q1 = id(b, t, 1, s); tri(p0, p1, q1); tri(p0, q1, q0); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y));
    g.setIndex(I);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

export class Geo {
  constructor(wiggle = false, fine = 1) {
    Object.assign(this, { fine, pos: [], nor: [], uv: [], col: [], idx: [], wig: wiggle ? [] : null, stack: [new THREE.Matrix4()] });
  }
  get count() { return this.pos.length / 3; }
  // Everything added inside fn sits at (x, y, z), turned by ry and scaled by k.
  at(x, y, z, ry, fn, k = 1) {
    const top = this.stack[this.stack.length - 1];
    this.stack.push(new THREE.Matrix4().compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(k, k, k)).premultiply(top));
    fn(this); this.stack.pop();
    return this;
  }
  // o: position x y z, rotation rx ry rz, scale sx sy sz, wig(x, y, z) for parts that wave.
  add(g, c, o = {}) {
    const base = this.count, tint = typeof c === 'function' ? c : null, k = tint ? null : col(c);
    m4.compose(p.set(o.x || 0, o.y || 0, o.z || 0), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)).premultiply(this.stack[this.stack.length - 1]);
    n3.getNormalMatrix(m4);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, flip = m4.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const c1 = tint ? col(tint(v.x, v.y, v.z)) : k;
      if (this.wig) { const w = o.wig ? o.wig(v.x, v.y, v.z) : null; w ? this.wig.push(w[0], w[1], w[2], w[3]) : this.wig.push(0, 0, 0, 0); }
      this.col.push(c1.r, c1.g, c1.b);
      v.applyMatrix4(m4); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.nor.push(v.x, v.y, v.z);
      this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    const n = g.index ? g.index.count : P.count, at = g.index ? i => g.index.getX(i) : i => i;
    for (let i = 0; i < n; i += 3) { const a = base + at(i), b = base + at(i + 1), d = base + at(i + 2); flip ? this.idx.push(a, d, b) : this.idx.push(a, b, d); }
    return this;
  }
  box(w, h, d, c, o) { return this.add(once('b', () => new THREE.BoxGeometry(1, 1, 1)), c, { ...o, sx: w, sy: h, sz: d }); }
  rbox(w, h, d, r, c, o) { const n = this.fine; return this.add(once(`r${w},${h},${d},${r},${n}`, () => softBox(w, h, d, Math.min(r, w / 2.01, h / 2.01, d / 2.01), n)), c, o); }
  cyl(r1, r2, h, c, o, seg = 16, open = false) { return this.add(once(`c${r1},${r2},${h},${seg},${open}`, () => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open)), c, o); }
  tall(r1, r2, h, c, o, seg = 10, rows = 8) { return this.add(once(`t${r1},${r2},${h},${seg},${rows}`, () => new THREE.CylinderGeometry(r1, r2, h, seg, rows)), c, o); }
  ball(r, c, o, seg = 14) { return this.add(once(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7))), c, o); }
  dome(r, c, o, seg = 16, part = .5) { return this.add(once(`d${r},${seg},${part}`, () => new THREE.SphereGeometry(r, seg, Math.ceil(seg * .5), 0, Math.PI * 2, 0, Math.PI * part)), c, o); }
  cap(r, len, c, o, seg = 12) { return this.add(once(`p${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, 5, seg)), c, o); }
  ring(r, t, c, o, seg = 24, arc = Math.PI * 2) { return this.add(once(`o${r},${t},${seg},${arc}`, () => new THREE.TorusGeometry(r, t, 8, seg, arc)), c, o); }
  cone(r, h, c, o, seg = 12) { return this.add(once(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), c, o); }
  ico(r, c, o, d = 0) { return this.add(once(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)), c, o); }
  lathe(pts, c, o, seg = 24) { return this.add(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), seg), c, o); }
  // Flat four-sided patch; corners run counterclockwise seen from the front.
  quad(a, b, c, d, color, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    const top = this.stack[this.stack.length - 1], base = this.count, k = col(color);
    n3.getNormalMatrix(top); p.set(nx / l, ny / l, nz / l).applyMatrix3(n3).normalize(); nx = p.x; ny = p.y; nz = p.z;
    [a, b, c, d].forEach((t, i) => {
      v.set(t[0], t[1], t[2]).applyMatrix4(top);
      this.pos.push(v.x, v.y, v.z); this.nor.push(nx, ny, nz); this.uv.push(uv[i * 2], uv[i * 2 + 1]); this.col.push(k.r, k.g, k.b);
      if (this.wig) this.wig.push(0, 0, 0, 0);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }
  build(extra) {
    const g = new THREE.BufferGeometry(), f = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('color', this.col, 3);
    if (this.wig) f('aWig', this.wig, 4);
    if (extra) for (const k in extra) f(k, extra[k][0], extra[k][1]);
    g.setIndex(this.idx.length > 0 && this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}
