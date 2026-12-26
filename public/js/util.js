// Small math helpers shared by the TV and the phones.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// Shortest turn from angle a to angle b.
export const turn = (a, b) => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const hyp = Math.hypot;
export const r2 = n => Math.round(n * 100) / 100;
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export function shuffle(a, r = Math.random) {
  a = a.slice();
  for (let i = a.length; i-- > 1;) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Repeatable random numbers: the TV and every phone build the same world from one seed.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// Smooth 2D noise from -1 to 1.
export function noise2(seed) {
  const h = (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177) | 0;
    n = Math.imul(n ^ n >>> 13, 1274126177);
    return ((n ^ n >>> 16) >>> 0) / 4294967295 * 2 - 1;
  };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(h(ix, iy), h(ix + 1, iy), u), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), u), v);
  };
}
// Step-by-step scripts: a generator yields seconds to wait, or a function to wait on.
export class Script {
  constructor(gen) { this.gen = gen; this.wait = 0; this.until = null; this.done = false; }
  tick(dt) {
    if (this.done) return;
    this.wait -= dt;
    for (let guard = 0; guard < 50; guard++) {
      if (this.wait > 0) return;
      if (this.until) { if (!this.until()) return; this.until = null; }
      const r = this.gen.next();
      if (r.done) { this.done = true; return; }
      if (typeof r.value === 'function') { this.until = r.value; this.wait = 0; } else this.wait = r.value || 0;
    }
  }
}
