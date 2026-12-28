// Fire, smoke, sparks, rings of light and glowing bolts: small cards that always face you.
import * as THREE from 'three';
import { ENV, noise, rgb } from './mats.js';

export const GLOW = 0, FIRE = 1, SMOKE = 2, SPARK = 3, RING = 4, STAR = 5, CLOUD = 6;
const cards = y0 => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
const packed = (g, max, names) => { const n = names.length * 4, b = new THREE.InstancedInterleavedBuffer(new Float32Array(max * n), n, 1); b.setUsage(THREE.DynamicDrawUsage); names.forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); return b; };
const send = (b, n) => { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.stride); if (n) b.needsUpdate = true; };
// colors come out already multiplied, so the same card can add light (fire) or cover what is behind it (smoke)
export const SOFT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const VS = `attribute vec4 iA, iB, iC, iD; uniform float uBend; varying vec2 q; varying vec4 vC; varying vec4 vK;
void main(){
  float T = iC.w, k = iD.x, s = iA.w * .5; vec4 m = modelViewMatrix * vec4(iA.xyz, 1.);
  if (T > 2.5 && T < 3.5) { vec3 v = mat3(modelViewMatrix) * iC.xyz, e = normalize(cross(v, m.xyz) + vec3(1e-5)); m.xyz += e * position.x * s + v * iD.z * position.y; }
  else { float r = T < .5 || T > 3.5 ? 0. : iD.y * 6.28 + k * (iD.y - .5) * 1.4, c = cos(r), n = sin(r); m.xy += mat2(c, n, -n, c) * position.xy * s; }
  m.y -= uBend * dot(m.xz, m.xz); q = position.xy; vC = iB; vK = vec4(k, T, smoothstep(.15, .15 + s * .8, -m.z), iD.y); gl_Position = projectionMatrix * m;
}`;
const FS = `varying vec2 q; varying vec4 vC; varying vec4 vK; uniform sampler2D tN; uniform float uHot, uPower, uSun;
void main(){
  float r = length(q), k = vK.x, T = vK.y; vec4 o = vec4(0.);
  if (T < .5) { float g = max(0., 1. - r); o.rgb = (vC.rgb * (g * g + .8 * pow(g, 5.)) + vec3(.3) * pow(g, 8.)) * vC.a * uHot; }
  else if (T < 2.5) {
    if (r > 1.) discard; vec2 u = q * .21 + vK.w * vec2(7.3, 3.1); float n = texture2D(tN, u + k * .035).r * .62 + texture2D(tN, u * 2.3 - k * .06).r * .38, d = n * 1.25 - r * r * .75 - k * .55 + .08;
    if (T < 1.5) { // fire: see-through and bright while young, then sooty; ragged at the edge, never outlined
      float h = smoothstep(0., .62, d + .06), ht = clamp(h * 1.25 - k * .95 + .06, 0., 1.), old = smoothstep(.35, .95, k); if (h <= 0.) discard;
      vec3 c = mix(vC.rgb * vec3(.32, .16, .12), vC.rgb * 1.05, smoothstep(.0, .42, ht)); c = mix(c, vec3(1., .54, .13) * uHot * .56, smoothstep(.4, .82, ht)); c = mix(c, vec3(1., .8, .44) * uHot * .72, smoothstep(.84, 1.1, ht));
      c = mix(c, vec3(.035, .025, .03) + vC.rgb * .1 * ht, old * smoothstep(.5, .05, ht)); float e = h * h * smoothstep(1., .55, k); o = vec4(c * e, e * mix(.62, .82, old)) * vC.a; }
    else { float h = smoothstep(0., .5, d) * vC.a, b = texture2D(tN, u + vec2(-.03, .035) + k * .035).r; vec3 c = vC.rgb * clamp(.72 + (n - b) * 1.9 + q.y * .18, .3, 1.35); c = linearToOutputTexel(vec4(c, 1.)).rgb; o = vec4(c * h, h); }
  }
  else if (T < 3.5) { float g = (1. - abs(q.x)) * (1. - abs(q.y)); o.rgb = (vC.rgb * g * 1.6 + g * g * .8) * vC.a * uHot; }
  else if (T < 4.5) { float w = mix(.24, .05, k), g = smoothstep(w, 0., abs(r - (1. - w))) + .1 * smoothstep(1., .6, r) * smoothstep(0., .9, r); o.rgb = vC.rgb * g * (1. - k) * (1. - k) * 1.3 * vC.a * uHot; }
  else if (T > 5.5) { // a puff of cloud, lit from above and blue underneath
    if (r > 1.) discard; vec2 u = q * .15 + vK.w * vec2(7.3, 3.1) + k * .015, w = vec2(-.022, .045); float n = texture2D(tN, u).r * .55 + texture2D(tN, u * 2.7).r * .3 + texture2D(tN, u * 6.1).r * .15, b = texture2D(tN, u + w).r * .6 + texture2D(tN, u * 2.7 + w * 1.6).r * .4, h = smoothstep(0., .6, n * 1.55 - r * r * .95 - .2) * vC.a;
    vec3 c = mix(vC.rgb * vec3(.46, .58, .86), vC.rgb * 1.12, clamp(.56 + q.y * .34 + (n - b) * 1.5, 0., 1.)); c = linearToOutputTexel(vec4(c, 1.)).rgb; o = vec4(c * h, h); }
  else { vec2 a = abs(q); float g = max(0., 1. - r), f = pow(max(0., 1. - a.x * 9.), 2.) * (1. - a.y) + pow(max(0., 1. - a.y * 9.), 2.) * (1. - a.x); o.rgb = (vC.rgb * (g * g * .5 + f) + vec3(.6) * pow(g, 7.)) * vC.a * uHot; }
  gl_FragColor = o * vK.z;
}`;
export class Particles {
  // light: true for things that shine (glows, sparks, fire), false for things that cover (smoke, dust, snow)
  constructor(max = 600, light = true) {
    this.max = max; this.list = []; this.kind = light ? GLOW : SMOKE; const g = this.geo = cards(-1); this.buf = packed(g, max, ['iA', 'iB', 'iC', 'iD']);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...SOFT, uniforms: { tN: { value: noise() }, uBend: ENV.uBend, uHot: ENV.uHot }, vertexShader: VS, fragmentShader: FS.replace(', uPower, uSun', '') })); this.mesh.frustumCulled = false; this.mesh.renderOrder = light ? 6 : 5;
  }
  // life in seconds; s is the width and grows to s2; g gravity; drag slows it down; floor makes it bounce; fx is the kind of thing; wait holds it back
  emit(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, t: o.wait ? -o.wait : 0, life: 1, s: .3, s2: o.s ?? .3, a: 1, g: 0, drag: 0, r: 1, gr: 1, b: 1, fx: this.kind, seed: Math.random(), len: .05, ...o }); }
  burst(n, f) { for (let i = 0; i < n; i++) this.emit(f(i)); }
  clear() { this.list.length = 0; this.geo.instanceCount = 0; }
  tick(dt) {
    const L = this.list, A = this.buf.array; let n = 0, m = 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i]; q.t += dt; if (q.t >= q.life) continue; L[n++] = q; if (q.t < 0) continue;
      if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.floor !== undefined && q.y < q.floor) { q.y = q.floor; q.vy *= -.3; q.vx *= .5; q.vz *= .5; }
      const f = q.t / q.life, j = m++ * 16, K = q.fx, out = K === FIRE || K === RING ? 1 : K === CLOUD ? Math.min(1, f * 5, (1 - f) * 3) : f < .12 ? f / .12 : 1 - (f - .12) / .88;
      A[j] = q.x; A[j + 1] = q.y; A[j + 2] = q.z; A[j + 3] = q.s + (q.s2 - q.s) * (K === FIRE || K === RING || K === SMOKE ? 1 - (1 - f) * (1 - f) : f);
      A[j + 4] = q.r; A[j + 5] = q.gr; A[j + 6] = q.b; A[j + 7] = q.a * out; A[j + 8] = q.vx; A[j + 9] = q.vy; A[j + 10] = q.vz; A[j + 11] = K; A[j + 12] = f; A[j + 13] = q.seed; A[j + 14] = q.len;
    }
    L.length = n; this.geo.instanceCount = m; send(this.buf, m);
  }
  // A proper bang: flash, shock ring, rolling fire and sparks. Smoke goes into its own system, so it stays behind the fire.
  blast(x, y, z, r, { colors = ['#ff8a2a', '#ffb04a'], v = [0, 0, 0], ring = '#ffd9a0', smoke = null, tint = '#3a3340', rich = 1 } = {}) {
    const R = () => Math.random() * 2 - 1, C = colors.map(rgb), at = { x, y, z, vx: v[0], vy: v[1], vz: v[2] };
    this.emit({ ...at, life: .32 + r * .006, s: r * 8, s2: r * 3, a: 1.3, ...C[1 % C.length] }); this.emit({ ...at, fx: RING, life: .55 + r * .014, s: r * 1.6, s2: r * 10, a: .9, ...rgb(ring) });
    this.burst(Math.min(22, (7 + r * 1.1) * rich) | 0, i => { const a = R(), b = R(), c = R(), l = Math.hypot(a, b, c) || 1, q = r * (.8 + Math.random() * 2.4); return { x: x + a / l * r * .45, y: y + b / l * r * .45, z: z + c / l * r * .45, vx: v[0] + a / l * q, vy: v[1] + b / l * q, vz: v[2] + c / l * q, drag: 2, fx: FIRE, life: .6 + Math.random() * .7 + r * .012, wait: Math.random() * .09, s: r * 1.1, s2: r * (2 + Math.random() * 1.5), ...C[i % C.length] }; });
    this.burst(Math.min(46, (12 + r * 1.7) * rich) | 0, () => { const a = R(), b = R(), c = R(), l = Math.hypot(a, b, c) || 1, q = 16 + Math.random() * 30 + r * (2 + Math.random() * 5); return { x, y, z, vx: v[0] + a / l * q, vy: v[1] + b / l * q, vz: v[2] + c / l * q, drag: 1.3, fx: SPARK, life: .45 + Math.random() * .8, s: .35 + r * .06, s2: .1, ...rgb('#ffcf7a') }; });
    smoke?.burst(Math.min(12, (3 + r * .5) * rich) | 0, () => ({ x: x + R() * r * .4, y: y + R() * r * .4, z: z + R() * r * .4, vx: v[0] + R() * r * .9, vy: v[1] + R() * r * .9, vz: v[2] + R() * r * .9, drag: 1.1, life: 1.5 + Math.random() * 1.1, wait: .1 + Math.random() * .25, s: r * 1.3, s2: r * (3.6 + Math.random() * 1.8), a: .5, ...rgb(tint) }));
  }
}

// Bolts, beams and trails, drawn fresh every frame: begin(), add() as many as needed, end().
export const CAPSULE = `void capsule(vec3 A, vec3 B, float wa, float wb, out vec3 P, out float w){
  float t = position.y; P = mix(A, B, t); w = max(mix(wa, wb, t), -P.z * uPx); vec3 d = B - A; float L = length(d); d = L > 1e-4 ? d / L : vec3(0., 1., 0.);
  vec3 E = normalize(P), s = cross(d, E); float sl = length(s); s = sl > .004 ? s / sl : normalize(cross(vec3(.01, 1., 0.), E)); vec3 e = normalize(cross(s, E)); if (dot(e, d) < 0.) e = -e;
  float lp = L * sl; P += s * position.x * w + e * w * (t * 2. - 1.); q = vec4(position.x, mix(-w, lp + w, t), lp, w);
}`, CAPR = `float capR(){ float y = q.y < 0. ? q.y : max(q.y - q.z, 0.); return length(vec2(q.x, y / q.w)); }`;
const pixel = u => (r, s, cam) => { u.value = 2 / (cam.projectionMatrix.elements[5] * r.getDrawingBufferSize(SZ).y); }, SZ = new THREE.Vector2();
export class Streaks {
  constructor(max = 40) {
    this.max = max; this.n = 0; const g = this.geo = cards(0); this.buf = packed(g, max, ['iA', 'iB', 'iC', 'iD']); const u = { uPx: { value: .001 }, uHot: ENV.uHot };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...SOFT, uniforms: u, vertexShader: `attribute vec4 iA, iB, iC, iD; varying vec4 q; varying vec3 vC; uniform float uPx; ${CAPSULE}
void main(){ vec3 A = (modelViewMatrix * vec4(iA.xyz, 1.)).xyz, B = (modelViewMatrix * vec4(iB.xyz, 1.)).xyz; const float N = -.6; if (A.z > N && B.z > N) { gl_Position = vec4(2., 2., 2., 1.); return; }
if (A.z > N) A = mix(A, B, (N - A.z) / (B.z - A.z)); else if (B.z > N) B = mix(B, A, (N - B.z) / (A.z - B.z)); vec3 P; float w; capsule(A, B, iA.w, iB.w, P, w); vC = mix(iC.rgb * iC.w, iD.rgb * iD.w, position.y); gl_Position = projectionMatrix * vec4(P, 1.); }`,
      fragmentShader: `varying vec4 q; varying vec3 vC; uniform float uHot; ${CAPR} void main(){ float r = capR(), g = max(0., 1. - r), m = max(vC.r, max(vC.g, vC.b)); vec3 c = vC * (g * g * .75 + smoothstep(.5, .1, r) * .8) + m * smoothstep(.3, .02, r) * .6; gl_FragColor = vec4(c * uHot, smoothstep(.05, .75, g) * min(1., m) * .8); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.onBeforeRender = pixel(u.uPx);
  }
  begin() { this.n = 0; }
  // from one point to another, with a width, color and brightness at each end
  add(x, y, z, X, Y, Z, wa, wb, c, ia = 1, ib = ia, c2 = c) { if (this.n >= this.max) return; const A = this.buf.array, j = this.n++ * 16; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = wa; A[j + 4] = X; A[j + 5] = Y; A[j + 6] = Z; A[j + 7] = wb; A[j + 8] = c.r; A[j + 9] = c.gr; A[j + 10] = c.b; A[j + 11] = ia; A[j + 12] = c2.r; A[j + 13] = c2.gr; A[j + 14] = c2.b; A[j + 15] = ib; }
  end() { this.geo.instanceCount = this.n; send(this.buf, this.n); }
}

// Stars that rush past. They stretch with speed; warp 0-1 turns them into the tunnel of a jump.
export class Stars {
  constructor(n = 900, R = 130, L = 900) {
    this.L = L; const g = cards(0), b = packed(g, n, ['iA', 'iB']), C = ['#ffffff', '#bfe0ff', '#ffe3bf', '#e6ccff'].map(rgb), A = b.array; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = 14 + Math.pow(Math.random(), .7) * R, c = C[i % 4], j = i * 8, k = .4 + Math.random() ** 2; A.set([Math.cos(a) * q, Math.sin(a) * q, Math.random() * L, k, c.r, c.gr, c.b, Math.random()], j); } b.needsUpdate = true; g.instanceCount = n;
    const u = this.u = { z: { value: 0 }, len: { value: 1 }, w: { value: 0 }, uPx: { value: .001 }, uHot: ENV.uHot }; this.mesh = new THREE.Group();
    const s = this.lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...SOFT, uniforms: u, vertexShader: `attribute vec4 iA, iB; varying vec4 q; varying vec4 vC; uniform float z, len, w, uPx; ${CAPSULE}
void main(){ const float L = ${L.toFixed(1)}; vec3 p = iA.xyz; p.z = mod(p.z + z, L) - L + 30.; float f = smoothstep(-L + 30., -L + 260., p.z); vec3 A = (modelViewMatrix * vec4(p, 1.)).xyz, B = (modelViewMatrix * vec4(p.xy, p.z - len * iA.w, 1.)).xyz; if (B.z > -2.) { gl_Position = vec4(2., 2., 2., 1.); return; } if (A.z > -2.) A = mix(A, B, (-2. - A.z) / (B.z - A.z));
vec3 P; float k = (.05 + .16 * iA.w * iA.w) * (1. + w), W; capsule(A, B, k, k * .4, P, W); vC = vec4(mix(iB.rgb, vec3(.55, .8, 1.), w) * f * (.4 + .9 * iA.w) * mix(1., .1, position.y) * min(1., k / max(W, 1e-4) + .35), 1.); gl_Position = projectionMatrix * vec4(P, 1.); gl_Position.z = gl_Position.w * .9999995; /* behind every planet, never in front of one */ }`,
      fragmentShader: `varying vec4 q; varying vec4 vC; uniform float uHot; ${CAPR} void main(){ float g = max(0., 1. - capR()); gl_FragColor = vec4(vC.rgb * g * uHot, 0.); }` })); s.frustumCulled = false; s.renderOrder = 3; s.onBeforeRender = pixel(u.uPx); this.mesh.add(s);
    // the tunnel
    this.tu = { t: { value: 0 }, w: u.w, uHot: ENV.uHot }; const T = this.tunnel = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 900, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, -430), new THREE.ShaderMaterial({ ...SOFT, side: THREE.BackSide, uniforms: this.tu, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p; uniform float t, w, uHot; float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){ float a = atan(p.y, p.x) / 6.28318 + .5, d = clamp(-p.z / 880., 0., 1.); vec3 c = vec3(0.); for (int i = 0; i < 3; i++) { float n = 40. + float(i) * 34., id = floor(a * n), f = abs(fract(a * n) - .5), z = fract(d * (1.6 + h(id + float(i)) * 2.) + t * (1.1 + h(id * 1.3 + float(i)) * 1.5) + h(id * 1.7)); c += mix(vec3(.16, .5, 1.), vec3(.75, .6, 1.), h(id * 3.1)) * smoothstep(.5, .05, f) * smoothstep(0., .4, z) * smoothstep(1., .6, z); }
c *= smoothstep(0., .1, d) * (1. + d); c += vec3(.55, .82, 1.) * pow(d, 3.) * 1.6 + vec3(.03, .07, .22); gl_FragColor = vec4(c * w * uHot * .8, w * .85); }` })); T.frustumCulled = false; T.renderOrder = 7; T.visible = false; this.mesh.add(T);
  }
  tick(dt, speed, warp = 0) { const u = this.u; u.z.value = (u.z.value + speed * dt) % this.L; u.len.value = 1 + speed * .045 + warp * 170; u.w.value = warp; this.tu.t.value = (this.tu.t.value + dt * (.4 + warp)) % 1000; this.tunnel.visible = warp > .01; }
}
