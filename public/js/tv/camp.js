// The space camp field at dusk: where everyone gathers, and where the "cardboard" ship takes off.
import * as THREE from 'three';
import { Geo, mix, col } from '../geo.js';
import { ENV, GL, lit, glow, halo, noise, shadow, tex, rgb } from '../mats.js';
import { Particles, FIRE, SPARK } from '../fx.js';
import { rockGeo, shipModel } from '../space.js';
import { Person, Sprocket, SLOT_COLORS, star } from '../people.js';
import { rng, noise2, clamp, lerp, damp, smooth, TAU, hyp } from '../util.js';

export const SPOTS = [[-2.7, 0], [-.9, -.35], [.9, -.35], [2.7, 0]];
const PAD = [4, -122], FIREPIT = [5.5, -5.6], DOWN = new THREE.Vector3(-.34, .3, -.9).normalize(); // DOWN: where the sun just went
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const R = () => Math.random() * 2 - 1;

/* ---- the evening sky: last light behind the mountains, streaks of cloud, a big moon ---- */
const SKY = `varying vec3 d; uniform float t, up, uHot; uniform sampler2D tN;
float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ridge(float a, float s){ float v = 0., w = .56, f = .12; for (int i = 0; i < 5; i++) { v += w * abs(texture2D(tN, vec2(a * f + s, s * 1.7)).r * 2. - 1.); f *= 2.13; w *= .5; } return 1. - v; }
void main(){
  vec3 v = normalize(d); float y = v.y, a = atan(v.x, -v.z), z = a + .36, s = exp(-z * z * .55), n = exp(-z * z * 5.);
  vec3 c = mix(mix(vec3(.52, .17, .42), vec3(1.5, .46, .17), s), mix(vec3(.4, .13, .42), vec3(.9, .2, .3), s), smoothstep(0., .1, y));
  c = mix(c, vec3(.2, .085, .4), smoothstep(.06, .23, y)); c = mix(c, vec3(.03, .045, .19), smoothstep(.15, .5, y)); c += vec3(1.5, .62, .2) * n * exp(-max(y, 0.) * 13.) * .8;
  // clouds, lit from below
  vec2 q = vec2(a * .8 + t * .0016, y * 4.6 + a * .2); float n0 = texture2D(tN, q * .31).r * .58 + texture2D(tN, q * .83 + .2).r * .3 + texture2D(tN, q * 2.3).g * .14, n1 = texture2D(tN, (q + vec2(-.03, -.09)) * .31).r * .58 + texture2D(tN, (q + vec2(-.03, -.09)) * .83 + .2).r * .3 + .07;
  float k = smoothstep(.47, .7, n0) * smoothstep(.02, .1, y) * smoothstep(.62, .24, y) * (1. - up), l = clamp((n0 - n1) * 4.5 + .42, 0., 1.);
  c = mix(c, mix(vec3(.16, .07, .3), mix(vec3(.85, .3, .5), vec3(1.7, .62, .3), s), l * (.35 + .65 * exp(-y * 5.))), k * .86);
  c = mix(c, vec3(.008, .013, .05), up * smoothstep(-.3, .2, y));
  // stars and the moon
  float clear = (1. - k) * smoothstep(.07, .3, y + up); vec3 p = v * 130., f = floor(p); float r = h(f); c += step(.984, r) * smoothstep(.3, .04, length(p - f - .5)) * (.55 + .45 * sin(t * 2. + r * 900.)) * clear * vec3(.9, .95, 1.) * uHot; p = v * 290.; f = floor(p); r = h(f + 4.); c += step(.984, r) * smoothstep(.42, .1, length(p - f - .5)) * .4 * clear;
  vec3 M = normalize(vec3(-.012, .275, -.96)); float m = distance(v, M); vec2 u = (v.xy - M.xy) * 40.; float sea = texture2D(tN, u * .13 + .62).r * .75 + texture2D(tN, u * .41 + .3).r * .25, pits = smoothstep(.2, .5, texture2D(tN, u * .3).b), disc = smoothstep(.0262, .025, m);
  c = mix(c, vec3(1., .95, .84) * (.5 + .5 * smoothstep(.38, .54, sea)) * (.84 + .16 * pits) * (1.08 - .3 * smoothstep(.0, .026, m)) * uHot * 1.15, disc); c += vec3(.95, .72, .8) * (exp(-m * 26.) * .5 + exp(-m * 7.) * .16) * (1. - disc);
  // two rows of mountains with haze between them
  float e = fwidth(y) * 1.2 + 1e-5, b1 = .035 + .1 * ridge(a + 2.2, .31), b2 = .012 + .068 * ridge(a * 1.35 + 5., .67); vec3 haze = mix(vec3(.34, .13, .4), vec3(1., .33, .24), s) * (1. - .85 * up);
  float k1 = smoothstep(b1 + e, b1 - e, y), rock = texture2D(tN, vec2(a * 2.6, y * 9.)).r; c = mix(c, haze * mix(.95, .3, smoothstep(0., b1, y)) * (.78 + .44 * rock) + vec3(.02, .015, .06), k1);
  k1 = smoothstep(b2 + e, b2 - e, y); c = mix(c, haze * mix(.6, .12, smoothstep(0., b2, y)) * (.8 + .4 * rock) + vec3(.012, .016, .05), k1);
  gl_FragColor = vec4(c, 1.);${OUT}`;
const skyMat = u => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}', fragmentShader: SKY });

/* ---- grass, ground and trees share one simple light, worked out per point where that is enough ---- */
const POOLS = 8, C3 = (c, k = 1) => ({ value: new THREE.Color(c).multiplyScalar(k) }), G = {
  tN: { value: noise() }, uPool: { value: [] }, uPoolC: { value: [] }, uT: ENV.uT, uSunD: { value: DOWN }, uSunC: C3('#ff8f58', 1.15), uSkyC: C3('#8d84e6', .5), uGndC: C3('#2c3f3a', .5), uKeyD: { value: new THREE.Vector3(3, 5, 9).normalize() }, uKeyC: C3('#ffdfc4', .5),
  uFire: { value: new THREE.Vector4(FIREPIT[0], 1.1, FIREPIT[1], 1) }, uFireC: C3('#ff8436', 5), uJet: { value: new THREE.Vector4(0, 0, 0, 0) }, uJetC: C3('#ff9a5a'),
};
const pool = (x, y, z, r, c, k) => { G.uPool.value.push(new THREE.Vector4(x, y, z, r)); G.uPoolC.value.push(new THREE.Color(c).multiplyScalar(k)); };
const LIGHT = `uniform vec4 uPool[${POOLS}], uFire, uJet; uniform vec3 uPoolC[${POOLS}], uSunD, uSunC, uSkyC, uGndC, uKeyD, uKeyC, uFireC, uJetC; uniform float uT;
vec3 lamps(vec3 p, vec3 n){ vec3 f = uFire.xyz - p, j = uJet.xyz - p, L = uFireC * uFire.w * (.35 + .65 * max(dot(n, normalize(f)), 0.)) / (1. + dot(f, f) * .32) + uJetC * uJet.w * (.4 + .6 * max(dot(n, normalize(j)), 0.)) / (1. + dot(j, j) * .0006); for (int i = 0; i < ${POOLS}; i++) { vec4 q = uPool[i]; float d = length(p - q.xyz) / q.w; L += uPoolC[i] * exp(-d * d * 3.); } return L; }`;
const nature = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ vertexColors: true, fog: true, lights: true, uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), G), vertexShader, fragmentShader, ...o });
const FOG = 'uniform vec3 fogColor; uniform float fogNear, fogFar;';
// leaves and blades: top is how close to the tip, sway how far the wind takes them
const leafy = blade => nature(`${LIGHT} ${FOG} ${blade ? 'attribute vec4 aWig;' : ''} varying vec3 vC;
void main(){
  vec4 p = instanceMatrix * vec4(position, 1.); vec3 n = normalize(mat3(instanceMatrix) * normal), c = color; float top = ${blade ? 'aWig.z' : 'clamp((color.g - .1) * 3., 0., 1.)'};
  #ifdef USE_INSTANCING_COLOR
    c *= instanceColor;
  #endif
  ${blade ? `float g = sin(uT * 1.5 + p.x * .55 + p.z * .35) * .6 + sin(uT * 3.7 + p.x * 2.1 + aWig.w) * .25; p.xz += vec2(.075, .03) * g * top * top * length(instanceMatrix[1].xyz); c *= mix(.3, 1.2, top);` : 'p.x += sin(uT * 1.1 + p.x) * .02 * position.y;'}
  vec3 e = normalize(p.xyz - cameraPosition), L = mix(uGndC, uSkyC, n.y * .5 + .5) + uSunC * max(dot(n, uSunD) * .6 + .4, 0.) * ${blade ? '.62' : '.8'} + uKeyC * max(dot(n, uKeyD) * .5 + .5, 0.) * ${blade ? '1.' : '.55'};
  L += vec3(1.5, .72, .34) * pow(max(dot(normalize(e.xz), normalize(uSunD.xz)), 0.), 5.) * top * top * ${blade ? '.55' : '.42'} + lamps(p.xyz, n);
  vec4 m = viewMatrix * p; vC = mix(c * L, fogColor, smoothstep(fogNear, fogFar, -m.z)); gl_Position = projectionMatrix * m;
}`, `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);${OUT}`, { side: THREE.DoubleSide });
const WAY = `float trodden(vec2 p, float b){ float x = p.x - (1.4 + 2.6 * smoothstep(-6., -60., p.y) + 2.4 * sin((p.y + 6.) * .075) * smoothstep(-2., -20., p.y)), k = smoothstep(1.6, .7, abs(x) + (b - .5) * 2.2) * smoothstep(-2.6, -6.5, p.y) * smoothstep(-64., -52., p.y); return max(k, smoothstep(2.5, 1.5, length(p - vec2(${FIREPIT.map(v => v.toFixed(1)).join(',')})) + (b - .5) * 1.8)); }`;
const ground = () => nature(`#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vC, vW, vN, vP;
void main(){ vec4 w = vec4(position, 1.); vW = position; vN = normal; vC = color;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * (w + vec4(normal * directionalLightShadows[0].shadowNormalBias, 0.));
  #endif
  vec4 m = viewMatrix * w; vP = m.xyz; gl_Position = projectionMatrix * m; }`, `#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
uniform sampler2D tN; ${LIGHT} ${FOG} varying vec3 vC, vW, vN, vP; ${WAY}
void main(){
  vec2 p = vW.xz; float far = length(vP), near = smoothstep(70., 8., far), sh = 1.; vec3 N = normalize(vN); vec4 a = texture2D(tN, p * .019), b = texture2D(tN, p * .11 + .3), c = texture2D(tN, p * .83), e = texture2D(tN, p * vec2(3.1, 2.3));
  vec3 g = vC * (.44 + .62 * a.r + .42 * (b.g - .5) + .3 * b.r) * mix(1., .52 + .62 * c.g + .4 * (e.g - .5), near); g = mix(g, g * vec3(1.4, 1.14, .6), smoothstep(.45, .7, a.r) * .4); float k = trodden(p, b.r);
  g = mix(g, vec3(.36, .215, .135) * (.6 + .5 * c.r + .5 * (e.g - .5) * near) * (.7 + .5 * smoothstep(.02, .14, e.b)), k * .92); N = normalize(N + vec3(c.r - .5, 0., e.r - .5) * .5 * near);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow s = directionalLightShadows[0]; sh = getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]);
  #endif
  vec3 L = mix(uGndC, uSkyC, N.y * .5 + .5) + uSunC * max(dot(N, uSunD) + .12, 0.) * 1.5 * sh + uKeyC * max(dot(N, uKeyD), 0.) + lamps(vW, N);
  gl_FragColor = vec4(mix(g * L, fogColor, smoothstep(fogNear, fogFar, far)), 1.);${OUT}`);
// A tuft: a few bent blades
const tuft = r => {
  const P = [], N = [], W = [], C = [], I = [], F = []; for (let b = 0; b < 6; b++) { const a = r() * TAU, q = r() * .11, x = Math.cos(a * 2.3) * q, z = Math.sin(a * 2.3) * q, h = .12 + r() * .13, w = .012 + r() * .009, l = .05 + r() * .1, dx = Math.cos(a), dz = Math.sin(a), i = P.length / 3; for (const [u, k] of [[0, 1], [.55, .8], [1, 0]]) for (const s of k ? [-1, 1] : [0]) { P.push(x - dz * w * k * s + dx * l * u * u, h * u, z + dx * w * k * s + dz * l * u * u); N.push(dx * .25, 1, dz * .25); W.push(1, .35, u, a); C.push(1, 1, 1); F.push(0); } I.push(i, i + 1, i + 3, i, i + 3, i + 2, i + 2, i + 3, i + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aWig', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
};
// A pine: skirts of drooping branches, dark inside, light at the tips
const pine = (r, tiers = 8) => {
  const g = new Geo(false, 1), dark = '#0b2f33', mid = '#1b5a48', tip = '#4f9a5e'; g.cyl(.12, .42, 3.4, '#4a2f28', { y: 1.5, feel: [.9, 0, 0, 0] }, 9);
  for (let t = 0; t < tiers; t++) for (let j = 0; j < 2; j++) {
    const u = (t + j * .45) / tiers, y = 1.35 + u * 7, w = lerp(2.75, .42, Math.pow(u, .82)) * (j ? .84 : 1), h = lerp(1.9, 1.35, u), n = 11 - (t >> 1) - j, a0 = r() * TAU, P = [0, y + h, 0], C = [mid], I = [], N = [0, 1, 0];
    for (let i = 0; i < n * 2; i++) { const a = a0 + (i + R() * .16) / (n * 2) * TAU, o = i % 2 === 0, q = o ? w * (.84 + r() * .34) : w * (.42 + r() * .1), c = Math.cos(a), s = Math.sin(a); P.push(c * q, y + (o ? -w * (.1 + r() * .16) : w * .1), s * q); C.push(o ? mix(mid, tip, .45 + r() * .55) : dark); N.push(c * .75, .66, s * .75); I.push(0, 1 + (i + 1) % (n * 2), 1 + i); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setIndex(I); let i = 0; g.add(b, () => C[i++], { feel: [.86, 0, 0, 0] });
  }
  return g.build();
};
// A curved piece of cloth: f(u, v) says where it goes, shine(u, v) how much lamp light comes through
const cloth = (w, f, c, shine, nu = 10, nv = 8) => { const g = new THREE.BufferGeometry(), P = [], I = [], S = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); S.push(shine(i / nu, j / nv)); if (i < nu && j < nv) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const at = w.fin.length; w.add(g, c, { feel: [.85, 0, 0, 0] }); S.forEach((s, i) => { w.fin[at + i * 4 + 3] = s; }); };

export class Camp {
  constructor(aspect) {
    const S = this.scene = new THREE.Scene(), r = rng(12), n = noise2(4), u = this.u = { t: { value: 0 }, up: { value: 0 }, uHot: ENV.uHot, tN: { value: noise() } }; this.cam = new THREE.PerspectiveCamera(34, aspect, .3, 5000); this.t = 0; this.k = 0; this.people = [null, null, null, null];
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), skyMat(u)); dome.frustumCulled = false; dome.renderOrder = -10; S.add(dome); S.fog = new THREE.Fog('#6d3767', 70, 1100);
    { const e = new THREE.Scene(), p = new THREE.PMREMGenerator(GL.r), q = GL.r.toneMapping, a = GL.r.autoClear; GL.r.toneMapping = THREE.NoToneMapping; GL.r.autoClear = true; e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMat({ ...u, uHot: { value: 1 } })), new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: '#2c3a34' }))); S.environment = p.fromScene(e, .01, .1, 200).texture; p.dispose(); GL.r.toneMapping = q; GL.r.autoClear = a; } S.environmentIntensity = .95;
    // light: the glow of the sunset from behind, a soft one on the faces, and the fire
    S.add(new THREE.HemisphereLight('#a99cff', '#3a4a44', .75)); const key = new THREE.DirectionalLight('#ffe6d2', 2.6); key.position.set(3, 5, 9); S.add(key); const sun = this.sun = new THREE.DirectionalLight('#ff8f58', 3.6), H = sun.shadow; sun.position.copy(DOWN).multiplyScalar(30); sun.castShadow = true; H.mapSize.set(768, 768); Object.assign(H.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 4, far: 58 }); H.radius = 2.4; H.blurSamples = 6; H.bias = -.0012; H.normalBias = .04; S.add(sun);
    this.fire = new THREE.PointLight('#ff8436', 40, 26, 1.7); this.fire.position.set(FIREPIT[0], 1.25, FIREPIT[1] + .2); S.add(this.fire); this.jet = new THREE.PointLight('#ffdcae', 900, 600, 1.55); this.jet.position.set(-15, 2.4, -88); S.add(this.jet);
    // the land: flat in the middle, hills around it
    const hill = this.hill = (x, z) => { const d = hyp(x, (z + 58) * .84), f = clamp((d - 92) / 64, 0, 1); return f * f * (3 - 2 * f) * (9 + n(x * .02, z * .02) * 9) + smooth(190, 640, d) * (34 + n(x * .006, z * .006) * 44) + n(x * .11, z * .11) * .1 * smooth(9, 30, hyp(x, z)); };
    { const A = 120, Q = [0]; for (let i = 1; i <= 46; i++) Q.push(i * 4.2); while (Q[Q.length - 1] < 2600) Q.push(Q[Q.length - 1] * 1.09); const P = [], C = [], I = []; Q.forEach((q, j) => { for (let i = 0; i < A; i++) { const a = i / A * TAU, x = Math.cos(a) * q, z = Math.sin(a) * q - 58, y = hill(x, z), c = mix('#4c9a4e', '#2a6e5a', clamp(.5 + n(x * .03, z * .03) * .5 + y * .02, 0, 1)); P.push(x, y - (q > 900 ? (q - 900) * .05 : 0), z); C.push(c.r, c.g, c.b); if (j) { const a0 = (j - 1) * A + i, a1 = (j - 1) * A + (i + 1) % A, b0 = j * A + i, b1 = j * A + (i + 1) % A; I.push(a0, a1, b1, a0, b1, b0); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, ground()); m.receiveShadow = true; S.add(m); }
    // grass you could lie down in
    { const N = 6400, m = new THREE.InstancedMesh(tuft(r), leafy(true), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), A = col('#6cc04e'), B = col('#2f9a62'), D = col('#c9c25a'), way = z => 1.4 + 2.6 * smooth(-6, -60, z) + 2.4 * Math.sin((z + 6) * .075) * smooth(-2, -20, z); let i = 0;
      while (i < N) { const f = Math.pow(r(), 1.75), z = 5.6 - f * 46, x = (r() * 2 - 1) * (8.5 + (5.6 - z) * .62), w = Math.abs(x - way(z)); if (z < -3 && w < 1.1 + r() * .9 || hyp(x - FIREPIT[0], z - FIREPIT[1]) < 2.1 + r() * .7) continue; const lawn = smooth(5.2, 3.2, Math.abs(x)) * smooth(-2.6, -1, z) * smooth(4.6, 3.2, z); if (r() < lawn * .45) continue; const k = (.75 + r() * .75) * (1 + f * .9) * lerp(1, .5, lawn); m.setMatrixAt(i, M.compose(p.set(x, hill(x, z) - .01, z), q.setFromEuler(e.set(0, r() * TAU, 0)), s.set(k, k * (.75 + r() * .6), k))); m.setColorAt(i, new THREE.Color().copy(A).lerp(B, r()).lerp(D, r() < .1 ? .6 : 0)); i++; } m.frustumCulled = false; S.add(m); }
    // flowers in the grass
    const w = new Geo(false, 1), l = new Geo(), F = new Geo(true); for (let i = 0; i < 90; i++) { const z = 4.8 - Math.pow(r(), 1.4) * 22, x = (r() * 2 - 1) * (7 + (5 - z) * .6); if (hyp(x - FIREPIT[0], z - FIREPIT[1]) < 3 || (z < -2 && Math.abs(x - 1.5) < 2.6)) continue; const c = ['#ffffff', '#ffd84a', '#ff9ac8', '#b9a0ff'][r() * 4 | 0], y = .2 + r() * .14; w.at(x, y, z, r() * 6, w => { for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; w.ball(.022, c, { x: Math.cos(a) * .026, z: Math.sin(a) * .026, sy: .5 }, 6); } w.ball(.017, '#ffb52e', { y: .008 }, 6); }, 1 + r() * .7); }
    // the woods
    { const geos = [pine(r), pine(r, 7), pine(r, 9)], mat = leafy(false), L = [[], [], []], put = (x, z, k) => L[r() * 3 | 0].push([x, hill(x, z) - .1, z, k]); for (let i = 0; i < 260; i++) { const a = r() * TAU, d = 98 + Math.pow(r(), 1.4) * 120, x = Math.cos(a) * d, z = Math.sin(a) * d - 58; if (hyp(x - PAD[0], z - PAD[1]) < 72 || (Math.abs(x) < 60 && z > 6 && z < 40)) continue; put(x, z, 1.5 + r() * 1.7); }
      for (const [x, z, k] of [[-15, -12, .9], [-17.5, -19, 1.25], [17, -13, 1], [21, -21, 1.35], [-24, -26, 1.3], [27, -30, 1.4], [-30, -40, 1.6], [-27, -52, 1.5], [34, -56, 1.6], [-38, -62, 1.7], [30, -64, 1.5], [41, -48, 1.7], [-46, -50, 1.8]]) put(x, z, k);
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); L.forEach((a, i) => { const m = new THREE.InstancedMesh(geos[i], mat, a.length); a.forEach(([x, y, z, k], j) => { m.setMatrixAt(j, M.compose(p.set(x, y, z), q.setFromEuler(e.set(R() * .03, r() * TAU, R() * .03)), s.set(k * (.88 + r() * .25), k * (.9 + r() * .3), k))); m.setColorAt(j, new THREE.Color().setHSL(.36 + r() * .07, .1, .78 + r() * .22)); }); m.frustumCulled = false; S.add(m); }); }
    // tents with a lamp inside
    const tent = (x, z, ry, c) => { const L = 2.5, side = s => (a, b) => { const v = b, k = s * 2.25 * (v + .1 * Math.sin(v * Math.PI) * -1.25), sag = Math.sin(a * Math.PI) * .13 * (1 - v); return [k, 2.55 * (1 - v) - .17 * Math.sin(v * Math.PI) - sag, s > 0 ? lerp(L, -L, a) : lerp(-L, L, a)]; }, lamp = (a, b) => .1 + .2 * Math.exp(-((a - .5) ** 2 * 7 + (b - .55) ** 2 * 6));
      w.at(x, 0, z, ry, w => { for (const s of [-1, 1]) { cloth(w, side(s), c, lamp); cloth(w, (a, b) => { const u = s > 0 ? a : 1 - a, W = 2.25 * b, i = .24 + .5 * b, e = lerp(i, 1, u); return [s * W * e, 2.52 * (1 - b) - .1 * Math.sin(b * Math.PI), L - .03 + .22 * Math.sin(b * 2.4) * (1 - u)]; }, mix(c, '#ffffff', .22), (a, b) => .14 + .1 * b, 6, 8); w.cyl(.028, .028, 2.7, '#c98b4a', { x: s * .02, y: 1.34, z: s * (L - .04) }, 7); for (const q of [-1, 1]) w.cyl(.011, .011, 1.75, '#f0e6d0', { x: s * 2.62, y: .3, z: q * 1.7, rz: s * 1.12 }, 5).cyl(.03, .02, .2, '#8a5a3a', { x: s * 3.35, y: .06, z: q * 1.7, rz: s * -.3 }, 6); }
        cloth(w, (a, b) => [lerp(2.2, -2.2, a) * b, 2.5 * (1 - b), -L + .02], mix(c, '#000000', .25), () => .12, 4, 4); w.rbox(1.05, .16, 2.6, .07, mix(c, '#ffffff', .55), { y: .12, z: .4 }).rbox(.8, .2, .5, .09, '#ffffff', { y: .24, z: -.7 }); }); l.at(x, 0, z, ry, l => l.ball(.13, '#ffe3a0', { y: 1.72, z: 1.1 }, 12)); const p = new THREE.Vector3(0, 0, 3.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); pool(x + p.x, 0, z + p.z, 3.4, '#ffb865', 1.5); };
    tent(-8.9, -7.4, .52, '#ff7a4a'); tent(-13.2, -3.6, .95, '#3fb0d8'); tent(10.2, -8.6, -.5, '#ffc93c'); tent(13.9, -3.6, -.98, '#9a6bff');
    // the sign
    w.at(-5.35, 0, -.9, .3, w => { for (const s of [-1, 1]) w.cyl(.055, .075, 1.75, '#9a6538', { x: s * .92, y: .86 }, 10).ball(.075, '#9a6538', { x: s * .92, y: 1.74 }, 10); for (let i = 0; i < 3; i++) w.rbox(2.24, .31, .085, .035, i % 2 ? '#26468f' : '#2a4c9c', { y: 1.0 + i * .315, x: (i - 1) * .02, feel: [.5, 0, .3, 0] }); w.rbox(2.5, .07, .34, .03, '#ff8a3d', { y: 1.86, z: .05, rx: .12 }); star(w, .24, '#ffcf4a', { x: -1.1, y: 1.74, z: .16 }, .05); }); for (const s of [-1, 1]) l.at(-5.35, 0, -.9, .3, l => l.ball(.055, '#ffe0a0', { x: s * .62, y: 1.79, z: .2 }, 10)); pool(-5.2, .9, -.2, 2.1, '#ffd08a', 1.5);
    const map = tex(1024, 420, (g, W, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffcf4a'; g.font = '900 158px ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",system-ui'; g.fillText('SPACE CAMP', W / 2, 158, 940); g.fillStyle = '#fff'; g.font = '700 70px ui-rounded,"SF Pro Rounded",system-ui'; g.fillText('100% pretend rockets', W / 2, 306, 900); }), sign = new THREE.Mesh(new THREE.PlaneGeometry(2.14, .88), new THREE.MeshStandardMaterial({ transparent: true, map, roughness: .5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .35 })); sign.position.set(-5.35 + Math.sin(.3) * .05, 1.315, -.9 + Math.cos(.3) * .05); sign.rotation.y = .3; S.add(sign);
    // the campfire and somewhere to sit
    const [fx, fz] = FIREPIT; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * .2, k = .2 + r() * .09; w.add(rockGeo(i % 4, 1, 2), i % 2 ? '#7f83a0' : '#5f6484', { x: fx + Math.cos(a) * .92, y: .1, z: fz + Math.sin(a) * .92, sx: k, sy: k * .8, sz: k, ry: r() * 6, feel: [.9, 0, 0, 0] }); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; w.cyl(.075, .09, 1.15, '#4a2c20', { x: fx + Math.cos(a) * .2, y: .3, z: fz + Math.sin(a) * .2, rz: Math.cos(a) * .85, rx: Math.sin(a) * -.85, feel: [.95, 0, 0, 0] }, 8); l.ball(.09, '#ff5a1a', { x: fx + Math.cos(a) * .26, y: .1, z: fz + Math.sin(a) * .26, sy: .6 }, 8); }
    for (const [a, q] of [[2.5, 2.5], [3.8, 2.6], [.45, 2.45]]) w.at(fx + Math.cos(a) * q, .24, fz + Math.sin(a) * q, -a + Math.PI / 2, w => { w.cyl(.24, .26, 1.8, '#6a4430', { rz: Math.PI / 2, feel: [.95, 0, 0, 0] }, 14); for (const s of [-1, 1]) w.cyl(.225, .225, .02, '#d9a86a', { x: s * .905, rz: Math.PI / 2, feel: [.8, 0, 0, 0] }, 14).ring(.12, .008, '#a87a48', { x: s * .918, ry: Math.PI / 2 }, 14); });
    // lights on strings
    const posts = [[-10.4, .4], [-6.4, -9.4], [6.9, -9.8], [11, .2]]; for (const [x, z] of posts) w.cyl(.07, .1, 5, '#8a5a3a', { x, y: 2.5, z }, 9).ball(.11, '#ffcf4a', { x, y: 5.05, z, feel: [.24, 1, 0, 0] }, 10); for (let i = 0; i < 3; i++) for (let k = 0; k <= 14; k++) { const u = k / 14, a = posts[i], b = posts[i + 1], x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), y = 4.9 - Math.sin(u * Math.PI) * .95; if (k && k < 14) { w.cyl(.035, .045, .09, '#2b3250', { x, y: y - .02, z }, 8); l.ball(.085, ['#ffcf6a', '#ff8a7a', '#8ad8ff', '#a0ff9a'][(k + i) % 4], { x, y: y - .13, z, sy: 1.2 }, 10); } if (k < 14) { const u2 = (k + 1) / 14, x2 = lerp(a[0], b[0], u2), z2 = lerp(a[1], b[1], u2), y2 = 4.9 - Math.sin(u2 * Math.PI) * .95, L = hyp(x2 - x, z2 - z, y2 - y); w.at((x + x2) / 2, (y + y2) / 2 + .03, (z + z2) / 2, Math.atan2(x2 - x, z2 - z), w => w.box(.018, .018, L, '#20223a', { rx: -Math.asin((y2 - y) / L) })); } } pool(0, 0, -9, 9, '#ffc98a', .28);
    // the lodge, the star dome and a flag
    w.at(-20.5, 0, -40, .42, w => { const L = '#8a5638', D = '#6d4230'; for (let i = 0; i < 9; i++) { const y = .3 + i * .42; for (const s of [-1, 1]) { w.cyl(.23, .23, 10.4, i % 2 ? L : D, { y, z: s * 3, rz: Math.PI / 2, feel: [.85, 0, 0, 0] }, 8); w.cyl(.23, .23, 6.8, i % 2 ? D : L, { x: s * 4.8, y, rx: Math.PI / 2, feel: [.85, 0, 0, 0] }, 8); } } for (const s of [-1, 1]) w.rbox(12, .28, 5, .08, '#33406e', { y: 5.15, z: s * 1.95, rx: s * .62 }); w.rbox(1.3, 4.4, 1.3, .12, '#8a8296', { x: 3.4, y: 5.4, z: -1.2 }); for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([s * 4.9, 3.9, -3, s * 4.9, 3.9, 3, s * 4.9, 6.2, 0], 3)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); w.add(g, L); } w.rbox(1.5, 2.6, .2, .06, '#4a2c20', { y: 1.35, z: 3.2 }).rbox(4.2, .2, 2.2, .05, '#7a5038', { y: .1, z: 4.2 }); for (const s of [-1, 1]) w.rbox(2.1, 1.6, .14, .05, '#f0e6d0', { x: s * 3, y: 2.2, z: 3.22 }); }); l.at(-20.5, 0, -40, .42, l => { for (const s of [-1, 1]) for (const a of [-1, 1]) for (const b of [-1, 1]) l.box(.86, .62, .05, '#ffc067', { x: s * 3 + a * .48, y: 2.2 + b * .36, z: 3.31 }); l.ball(.16, '#ffe0a0', { x: 1.15, y: 2.9, z: 3.5 }, 10); }); pool(-18.8, 0, -35.4, 6, '#ffb865', 1.2); this.chimney = [-18.0, 8, -42.6];
    w.at(22.5, 0, -45, -.35, w => { w.cyl(5.4, 5.6, 4.2, '#e9eefb', { y: 2.1 }, 40).ring(5.45, .22, '#ff8a3d', { y: 4.2, rx: Math.PI / 2 }, 48).dome(5.3, '#d9e2ff', { y: 4.3 }, 40).cyl(.75, .62, 5.6, '#39426b', { x: -.4, y: 9.1, z: 2.7, rx: .72 }, 20).cyl(.82, .82, .5, '#ff8a3d', { x: -.4, y: 11.2, z: 4.55, rx: .72 }, 20).rbox(1.5, 2.5, .3, .08, '#39426b', { x: 0, y: 1.3, z: 5.45 }); for (let i = 0; i < 10; i++) { const a = -.1 + i * .16; w.box(1.7, .9, .12, '#1b2040', { x: -.4, y: 4.3 + Math.sin(a) * 5.33, z: Math.cos(a) * 5.33, rx: -a }); } }); l.at(22.5, 0, -45, -.35, l => { l.ball(.16, '#ffe0a0', { y: 2.9, z: 5.7 }, 10).ball(.2, '#ff5a4a', { x: 0, y: 9.85, z: -.4 }, 10); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) l.box(.5, .7, .06, '#8fe0ff', { x: Math.sin(s * (.45 + i * .34)) * 5.52, y: 2.6, z: Math.cos(s * (.45 + i * .34)) * 5.52, ry: s * (.45 + i * .34) }); }); pool(21, 0, -38.5, 5, '#9adfff', .7);
    w.cyl(.05, .08, 7.4, '#e9eefb', { x: -11.6, y: 3.7, z: -11.5 }, 10).ball(.14, '#ffcf4a', { x: -11.6, y: 7.45, z: -11.5, feel: [.24, 1, 0, 0] }, 12);
    { const g = new THREE.PlaneGeometry(2.7, 1.6, 26, 4).translate(1.37, 0, 0), P = g.attributes.position, q = new Geo(true); for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, Math.sin(x * 3.1) * .2 * Math.min(1, x)); P.setY(i, P.getY(i) - x * .05 + Math.sin(x * 2.2 + 1) * .05 * x); } g.computeVertexNormals(); q.add(g, '#ffffff', { x: -11.55, y: 6.5, z: -11.5, feel: [.8, 0, 0, .08], wig: x => [.1, 1, clamp(x / 2.7, 0, 1), 0] }); // our flag
      const m = new THREE.Mesh(q.build(), lit({ wiggle: .2, speed: 3.4, side: THREE.DoubleSide, map: tex(432, 256, (g, w, h) => { g.fillStyle = '#2b3fa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff7a3a'; g.fillRect(0, h - 44, w, 44); g.fillStyle = '#ffd23f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 33 : 78; g.lineTo(w * .4 + Math.cos(a) * r, 106 + Math.sin(a) * r); } g.fill(); g.strokeStyle = '#fff6e0'; g.lineWidth = 13; g.beginPath(); g.ellipse(w * .4, 108, 128, 34, -.35, .3, Math.PI * 2 - .75); g.stroke(); }) })); m.castShadow = true; S.add(m); }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 15; k++) { const u = (k + .5) / 15, a = posts[i], b = posts[i + 1], x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), y = 4.45 - Math.sin(u * Math.PI) * .95, ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.38, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 2, 1]); F.add(g, ['#ff6a5a', '#ffd23f', '#4ab8ff', '#7ee07a', '#c08aff'][k % 5], { x, y: y + .28, z, ry, feel: [.85, 0, 0, .12], wig: (X, Y) => [.4, 1, clamp(-Y * 2.2, 0, 1), k] }); }
    // the launch pad, its lamps and a wobbly tower
    w.cyl(62, 64, 1.1, '#8a90ae', { y: .4, z: PAD[1], feel: [.9, 0, 0, 0] }, 64).cyl(46, 46, .2, '#737a9e', { y: 1.02, z: PAD[1], feel: [.9, 0, 0, 0] }, 64).ring(53, .5, '#ffcf4a', { y: 1, z: PAD[1], rx: Math.PI / 2, feel: [.8, 0, 0, .05] }, 80); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; l.ball(.62, i % 2 ? '#ffc95a' : '#ff5a4a', { x: Math.cos(a) * 58, y: 1.35, z: PAD[1] + Math.sin(a) * 58 }, 10); }
    w.at(46, 0, -128, .3, w => { for (const a of [-1, 1]) for (const b of [-1, 1]) w.box(.6, 34, .6, '#a87048', { x: a * 3, y: 17, z: b * 3 }); for (let i = 0; i < 7; i++) { const y = 2.4 + i * 5; for (const s of [-1, 1]) w.box(6.4, .4, .4, '#8a5a3a', { y, z: s * 3 }).box(.4, .4, 6.4, '#8a5a3a', { y, x: s * 3 }).box(.34, 7.4, .34, '#8a5a3a', { y: y + 2.4, z: s * 3, rz: s * (i % 2 ? .82 : -.82) }).box(.34, 7.4, .34, '#8a5a3a', { y: y + 2.4, x: s * 3, rx: s * (i % 2 ? .82 : -.82) }); } w.rbox(8, .5, 8, .1, '#7a5038', { y: 34 }).cone(5.8, 4, '#ff6a4a', { y: 40.5, ry: .78 }, 4); for (const a of [-1, 1]) for (const b of [-1, 1]) w.box(.4, 5, .4, '#a87048', { x: a * 3.4, y: 36.4, z: b * 3.4 }); }); l.at(46, 0, -128, .3, l => l.ball(.8, '#ff5a4a', { y: 43 }, 12).ball(.7, '#ffd98a', { y: 37.6 }, 12));
    const stuff = new THREE.Mesh(w.build(), lit({ side: THREE.DoubleSide })), lights = new THREE.Mesh(l.build(), glow({ hot: 1.5 })), waving = new THREE.Mesh(F.build(), lit({ wiggle: .22, speed: 3.2, side: THREE.DoubleSide })); stuff.castShadow = waving.castShadow = true; stuff.receiveShadow = true; S.add(stuff, lights, waving);
    // searchlights on the ship
    this.beams = [[-44, -96, .24], [30, -84, -.3], [-26, -150, .1], [50, -150, -.24]].map(([x, z, q], i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(9, .9, 150, 28, 1, true).translate(0, 75, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uHot: ENV.uHot, k: { value: .2 } }, vertexShader: 'varying vec3 n,e;varying float h;void main(){h=position.y/150.;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,e;varying float h;uniform float uHot,k;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(vec3(1.,.9,.78)*f*pow(max(0.,1.-h),1.7)*k*uHot,1.);}' })); m.position.set(x, 1, z); m.renderOrder = 4; m.q = q; m.i = i; S.add(m); return m; });
    this.ship = shipModel(); this.ship.position.set(PAD[0], 17.3, PAD[1]); this.ship.rotation.y = 2.25; for (const q of this.ship.legs) { q.visible = true; q.scale.y = 1; } this.ship.thrust(0, 0); S.add(this.ship);
    this.bot = new Sprocket(); this.bot.root.position.set(4.5, 0, .6); this.bot.root.rotation.y = Math.PI - .45; this.bot.root.scale.setScalar(1.15); S.add(this.bot.root); this.cast(this.bot.root); this.bs = shadow(.5); this.bs.position.set(4.5, .03, .6); S.add(this.bs); this.botO = {};
    this.smoke = new Particles(420, false); this.spark = new Particles(520); this.mist = new Particles(40, false); this.mist.mesh.renderOrder = 2; S.add(this.smoke.mesh, this.spark.mesh, this.mist.mesh); for (let i = 0; i < 14; i++) this.haze(Math.random() * 26); this.lift = 0; this.shake = 0; this.pose(0);
  }
  cast(o) { o.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); }
  // how this evening looks on the screen
  mood(look) { GL.r.shadowMap.enabled = true; GL.r.shadowMap.type = THREE.VSMShadowMap; look.mood({ glow: .9, expo: 1.02, sat: 1.12, con: .3, vig: .46, lift: '#0a0420', spread: .66 }); }
  // low mist drifting in front of the woods
  haze(t = 0) { this.mist.emit({ x: R() * 90, y: 1.5 + Math.random() * 4, z: -52 - Math.random() * 26, vx: .5 + Math.random() * .6, life: 24 + Math.random() * 14, t, s: 22, s2: 46, a: .2, ...rgb('#b87aa6') }); }
  // the same evening seen from the ship on its pad, through the window
  window() { const at = new THREE.Vector3(2, 23, -92), turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.045, Math.PI, 0, 'YXZ')), front = this.front ||= new THREE.Group(); front.position.copy(at); front.quaternion.copy(turn); this.scene.add(front); this.ship.visible = false; return { scene: this.scene, at, turn, front }; }
  // roster: [{ look, cap, ready }] by slot
  crew(list) {
    list.forEach((c, i) => {
      let p = this.people[i]; if (!c) { if (p) { this.scene.remove(p.root, p.sh); this.people[i] = null; } return; }
      if (!p) { p = this.people[i] = new Person(c.look, SLOT_COLORS[i]); p.root.position.set(SPOTS[i][0], 0, SPOTS[i][1]); p.root.rotation.y = Math.PI - SPOTS[i][0] * .05; p.sh = shadow(.45); p.sh.position.set(SPOTS[i][0], .03, SPOTS[i][1]); p.pop = 0; this.scene.add(p.root, p.sh); }
      const was = JSON.stringify([c.look, c.cap]); if (p.key && was !== p.was) p.pop = .55; const fresh = was !== p.was; p.was = was; p.set(c.look, SLOT_COLORS[i]); p.wear({ cap: !!c.cap }); if (fresh) this.cast(p.root); p.ready = c.ready; p.wave = c.wave;
    });
  }
  // the camera: 0 with the crew, 1 watching the ship go
  pose(k) { this.k = k; const c = this.cam, t = this.t, a = 1 - k; c.position.set(lerp(0, -6, k) + Math.sin(t * .17) * .22 * a, lerp(1.95, 2.1, k) + Math.sin(t * .23) * .05 * a, lerp(11.4, 16, k)); this.look ||= new THREE.Vector3(); this.look.set(lerp(0, 4, k), lerp(1.95, 15 + this.lift * .8, k), lerp(0, -122, k)); c.lookAt(this.look); c.fov = lerp(34, 42, k) * Math.max(1, (16 / 9) / c.aspect); c.updateProjectionMatrix(); }
  tick(dt) {
    this.t += dt; const t = this.t, [x, z] = FIREPIT, h = innerHeight * Math.min(2, devicePixelRatio), K = this.spark; this.u.t.value = t; if (!this.k) this.pose(0); this.bot.tick(dt, this.botO); this.bs.visible = this.bot.root.visible;
    const f = 1 + Math.sin(t * 13) * .07 + Math.sin(t * 7.3) * .09 + Math.sin(t * 23.1) * .05; this.fire.intensity = 44 * f; G.uFire.value.w = f; this.burn = damp(this.burn || 0, 0, 3, dt); G.uJet.value.w = this.burn * 26; if (this.burn < .01) { this.jet.intensity = 900; this.jet.position.set(-15, 2.4, -88); } for (const b of this.beams) { b.rotation.set(-.1 + Math.sin(t * .21 + b.i * 2) * .1, 0, -b.q + Math.sin(t * .27 + b.i) * .13); }
    if (Math.random() < dt * 26) K.emit({ fx: FIRE, x: x + R() * .3, y: .32 + Math.random() * .15, z: z + R() * .3, vy: 1.15 + Math.random() * .7, vx: R() * .12, life: .7 + Math.random() * .4, s: .55, s2: 1.1, a: .85, ...rgb('#ff6414') }); if (Math.random() < dt * 9) K.emit({ fx: SPARK, x: x + R() * .3, y: .8, z: z + R() * .2, vx: R() * .5 + .2, vy: 1.7 + Math.random() * 1.6, vz: R() * .4, g: -.3, life: 1.6 + Math.random(), s: .032, s2: .012, len: .03, ...rgb('#ffb04a') });
    if (Math.random() < dt * 3) this.smoke.emit({ x: x + R() * .2, y: 1.7, z, vx: .25, vy: 1.1, life: 3.4, s: .5, s2: 2.6, a: .16, ...rgb('#8a7490') }); if (Math.random() < dt * 2) { const [a, b, c] = this.chimney; this.smoke.emit({ x: a, y: b, z: c, vx: .7, vy: 1.3, life: 5, s: .8, s2: 4.6, a: .3, ...rgb('#b592b4') }); }
    if (Math.random() < dt * 5) { const a = R() * 11, b = 3 - Math.random() * 14; K.emit({ x: a, y: .4 + Math.random() * 1.7, z: b, vx: R() * .5, vy: R() * .22, vz: R() * .5, life: 2.6 + Math.random() * 2, s: .16, s2: .16, ...rgb('#d8ff7a') }); } if (this.mist.list.length < 14) this.haze();
    for (const p of this.people) if (p) { p.pop = damp(p.pop, 1, 9, dt); const k = p.pop, s = p.k * (k + Math.sin(k * Math.PI) * .18); p.root.scale.set(s, s * (1 + (1 - k) * .4), s); p.pose(dt, { cheer: p.ready && !p.wave, wave: p.wave, look: Math.sin(t * .7 + p.root.position.x) * .3 }); }
    if (this.shake) { const s = this.shake; this.cam.position.x += Math.sin(t * 47) * .05 * s; this.cam.position.y += Math.sin(t * 61) * .05 * s; }
    this.smoke.tick(dt, h); K.tick(dt, h); this.mist.tick(dt, h);
  }
  // engines blasting on the pad
  blast(dt, k) {
    if (k <= 0) return; const s = this.ship.position, low = 1 - smooth(10, 90, s.y - 17); this.burn = k; this.jet.position.set(s.x, Math.max(5, s.y - 15), s.z + 10); G.uJet.value.set(s.x, Math.max(5, s.y - 15), s.z, 0); this.jet.intensity = 1000 * k * (.85 + Math.random() * .3);
    for (let n = dt * 46 * k * (.35 + .65 * low); n > 0; n--) if (Math.random() < n) { const a = Math.random() * TAU, v = 14 + Math.random() * 20, w = Math.random() < .4; this.smoke.emit({ x: s.x + Math.cos(a) * 12, y: 3, z: s.z + Math.sin(a) * 12, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 5, drag: .7, life: 3.2, s: 12, s2: 40, a: .8, ...rgb(w ? '#ffa06a' : Math.random() < .5 ? '#d9bcd0' : '#a88fb4') }); }
    for (let n = dt * 110 * k; n > 0; n--) if (Math.random() < n) this.spark.emit({ fx: FIRE, x: s.x + R() * 9, y: s.y - 8 - Math.random() * 3, z: s.z + R() * 5, vx: R() * 6, vy: -46 - Math.random() * 16, vz: R() * 6, drag: .5, life: .8, s: 6, s2: 17, a: .8, ...rgb(Math.random() < .35 ? '#ffb45a' : '#ff6a20') });
  }
}
