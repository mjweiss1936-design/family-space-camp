// What small worlds are made of: snow, old blue ice, frozen lakes and crystals, all lit by one low sun with real shadows.
import * as THREE from 'three';
import { ENV, noise, tex } from './mats.js';
import { rng, TAU } from './util.js';

const C = () => ({ value: new THREE.Color() });
// The light and colors of the world we are on. world.js fills this in.
export const LAND = {
  uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: C(), uSkyC: C(), uGndC: C(), uFogS: C(), // sun, sky, light from below, haze toward the sun
  uSnowC: C(), uIceC: C(), uDeepC: C(), uRockC: C(), uSky: { value: null },
};

// Wind-blown snow: red and green how it leans, blue how high it is, alpha pure noise.
let drift;
export const relief = () => drift ||= (() => {
  const N = 256, H = new Float32Array(N * N), d = new Uint8Array(N * N * 4), r = rng(17), S = x => x * x * (3 - 2 * x), grid = n => [n, Float32Array.from({ length: n * n }, r)], A = [3, 6, 12, 24].map(grid), B = [48, 96].map(grid);
  const sum = (G, x, y) => { let v = 0, a = .53; for (const [n, g] of G) { const u = x / N * n, w = y / N * n, i = u | 0, j = w | 0, f = S(u - i), h = S(w - j), i1 = (i + 1) % n, j0 = j * n, j1 = (j + 1) % n * n; v += a * ((g[j0 + i] * (1 - f) + g[j0 + i1] * f) * (1 - h) + (g[j1 + i] * (1 - f) + g[j1 + i1] * f) * h); a *= .5; } return v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const l = sum(A, x, y), s = Math.sin((y / N * 9 + x / N * 2 + l * 1.7) * TAU), w = Math.pow(.5 + .5 * s, 1.7); H[y * N + x] = l * .62 + w * .2 * S(Math.min(1, Math.max(0, (l - .36) * 4))) + sum(B, x, y) * .1; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (i, j) => H[((y + j + N) % N) * N + (x + i + N) % N], o = (y * N + x) * 4, c = v => Math.max(0, Math.min(255, v)); d[o] = c(128 - (at(1, 0) - at(-1, 0)) * 1500); d[o + 1] = c(128 - (at(0, 1) - at(0, -1)) * 1500); d[o + 2] = c(H[y * N + x] * 290); d[o + 3] = r() * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
// Rock and old ice, from the same noise as everything else: red and green how it leans, blue how high, alpha cracks.
let stone;
export const rough = () => stone ||= (() => {
  const n = noise().image.data, N = 256, H = new Float32Array(N * N), d = new Uint8Array(N * N * 4), S = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let i = 0; i < N * N; i++) { const o = i * 4, k = S(.1, 0, n[o + 3] / 255); H[i] = n[o] / 255 * .85 + S(.1, .5, n[o + 2] / 255) * .28 + n[o + 1] / 255 * .1 - k * .22; d[o + 3] = k * 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (i, j) => H[((y + j + N) % N) * N + (x + i + N) % N], o = (y * N + x) * 4, c = v => Math.max(0, Math.min(255, v)); d[o] = c(128 - (at(1, 0) - at(-1, 0)) * 620); d[o + 1] = c(128 - (at(0, 1) - at(0, -1)) * 620); d[o + 2] = c(H[y * N + x] * 235); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
// Inside the lake: red long cracks, green clouds of tiny bubbles, blue single bubbles.
let frozen;
const lakeTex = () => frozen ||= (() => {
  const t = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; const r = rng(8), wrap = f => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.setTransform(1, 0, 0, 1, dx, dy); f(); } g.setTransform(1, 0, 0, 1, 0, 0); };
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, q = 24 + r() * 80, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(0,255,0,.2)'); k.addColorStop(1, 'rgba(0,255,0,0)'); wrap(() => { g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }); }
    const line = (x, y, a, l, k) => { const P = [[x, y]]; for (let s = 0; s < l; s += 11) { a += (r() - .5) * .62; x += Math.cos(a) * 11; y += Math.sin(a) * 11; P.push([x, y]); if (k > .9 && r() < .17) line(x, y, a + (r() < .5 ? 1 : -1) * (.5 + r() * .7), l * .42, k * .6); } wrap(() => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = 'rgba(255,0,0,.16)'; g.lineWidth = k * 7; g.stroke(); g.strokeStyle = 'rgba(255,0,0,.95)'; g.lineWidth = k; g.stroke(); }); };
    g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 10; i++) line(r() * w, r() * h, r() * 6, 160 + r() * 260, 1.9);
    for (let i = 0; i < 95; i++) { const x = r() * w, y = r() * h, q = 1.5 + r() * r() * 9; g.fillStyle = `rgba(0,0,255,${.25 + r() * .55})`; wrap(() => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }); }
  }, { repeat: true, aniso: 8 }); t.colorSpace = THREE.NoColorSpace; return t;
})();

const VERT = kind => `#include <common>
#include <shadowmap_pars_vertex>
uniform float uBend; varying vec3 vW, vN, vC, vP, vO; ${kind === 'snow' ? 'attribute vec4 aLit; varying vec4 vL;' : ''} ${kind === 'wall' || kind === 'prop' || kind === 'gem' ? 'attribute vec4 aFin; varying vec4 vFin;' : ''}
void main(){
  vec4 p = vec4(position, 1.); vec3 n = normal; vO = position; vC = color; ${kind === 'snow' ? 'vL = aLit;' : ''} ${kind === 'wall' || kind === 'prop' || kind === 'gem' ? 'vFin = aFin;' : ''}
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vO += fract(instanceMatrix[3].xyz * .37) * 9.;
  #endif
  vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * (w + vec4(vN * directionalLightShadows[0].shadowNormalBias, 0.));
  #endif
  vec4 m = viewMatrix * w; m.y -= uBend * dot(m.xz, m.xz); vP = m.xyz; gl_Position = projectionMatrix * m;
}`;
const HEAD = `#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
uniform vec3 uSunD, uSunC, uSkyC, uGndC, uFogS, uSnowC, uIceC, uDeepC, uRockC, fogColor; uniform float fogNear, fogFar, uT, uHot; uniform sampler2D tN, tR, tK; uniform samplerCube uSky; varying vec3 vW, vN, vC, vP, vO;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sunny(){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow s = directionalLightShadows[0]; return getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]);
  #else
    return 1.;
  #endif
}
// sunlight wraps a little around soft things, and the edge of a shadow turns warm, then blue
vec3 day(vec3 N, vec3 alb, float sh, float wrap, float ao){ return alb * (uSunC * max((dot(N, uSunD) + wrap) / (1. + wrap), 0.) * pow(vec3(sh), vec3(.8, 1.05, 1.35)) + mix(uGndC, uSkyC, N.y * .5 + .5) * ao); }
vec3 air(vec3 c, vec3 V){ float f = smoothstep(fogNear, fogFar, length(vP)); return mix(c, mix(fogColor, uFogS, pow(max(dot(-V, uSunD), 0.), 5.) * .75), f); }
vec4 tri(vec3 p, vec3 w){ return texture2D(tN, p.yz) * w.x + texture2D(tN, p.zx) * w.y + texture2D(tN, p.xy) * w.z; }
// the same from three sides: which way it leans, how high it is and where it is cracked
vec3 lean(vec3 p, vec3 w, out float h, out float k){ vec4 a = texture2D(tK, p.zy), b = texture2D(tK, p.xz), c = texture2D(tK, p.xy); h = a.b * w.x + b.b * w.y + c.b * w.z; k = a.a * w.x + b.a * w.y + c.a * w.z; a.rg -= .5; b.rg -= .5; c.rg -= .5; return vec3(0., a.g, a.r) * w.x + vec3(b.r, 0., b.g) * w.y + vec3(c.r, c.g, 0.) * w.z; }
`;
const TAIL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const BODY = {
  snow: `varying vec4 vL;
void main(){
  vec3 V = normalize(cameraPosition - vW), N0 = normalize(vN); float d = length(vP); vec2 p = vW.xz;
  vec4 a = texture2D(tR, p * .062), b = texture2D(tR, p.yx * .23 + .37); float near = smoothstep(70., 10., d), flatK = smoothstep(.5, .9, N0.y);
  float away = smoothstep(110., 420., d); if (away > 0.) { vec4 e = texture2D(tR, p * .0113 + .21), f = texture2D(tR, p.yx * .0041); a = mix(a, vec4((e.rgb * .55 + f.rgb * .45 - .5) * 1.5 + .5, a.a), away); } // from high up: bigger waves, so nothing repeats
  vec2 g = (a.rg - .5) * 1.25 + (b.rg - .5) * .8 * near; vec3 N = normalize(N0 + vec3(g.x, 0., g.y) * (.3 + .5 * flatK));
  float sh = sunny(); vec3 alb = vC * (.9 + .2 * a.b);
  vec4 q = texture2D(tN, vec2(p.x + p.y, vW.y * 1.7) * .035); float bare = smoothstep(.755, .665, N0.y + (q.r - .5) * .5 + (a.b - .5) * .2);
  if (bare > 0.) { vec4 z = texture2D(tN, vec2((abs(N0.x) > abs(N0.z) ? p.y : p.x) * .05, vW.y * .09)); alb = mix(alb, uRockC * (.45 + .9 * z.r) * (.8 + .4 * z.g) * (1. - .4 * smoothstep(.1, .0, z.a)), bare); }
  float sea = 0.; if (dot(p, p) > 26000.) { vec4 z = texture2D(tN, p * .00083 + .13), y = texture2D(tN, p * .0041); float r = length(p); sea = smoothstep(.5, .46, z.r * .72 + y.r * .28) * smoothstep(165., 260., r) * smoothstep(.93, .98, N0.y); alb *= .82 + .36 * y.r; alb = mix(alb, mix(uDeepC, uIceC, smoothstep(.36, .5, z.r) * .7 + smoothstep(.1, .0, texture2D(tN, p * .012).a) * .5), sea); N = normalize(mix(N, N0, .5 + .5 * sea)); }
  vec3 c = day(N, alb, sh, .18, vL.a * (.78 + .44 * a.b)); if (sea > 0.) { vec3 R = reflect(-V, N0); c = mix(c, textureCube(uSky, R, 1.).rgb, sea * (.08 + .8 * pow(1. - clamp(dot(N0, V), 0., 1.), 4.))) + uSunC * sea * pow(max(dot(R, uSunD), 0.), 90.) * 2.; }
  c += alb * vL.rgb * (.88 + .12 * sin(uT * 1.4 + p.x * .35 + p.y * .2));
  c += uSkyC * alb * .35 * pow(1. - clamp(dot(N0, V), 0., 1.), 4.);
  if (d < 32.) { vec2 s = p * 9., i = floor(s), f = fract(s) - .5; float r = h21(i); f += (vec2(h21(i + 3.1), h21(i + 7.7)) - .5) * .6; c += (uSunC * sh + uSkyC * .4) * step(.86, r) * pow(max(0., sin(r * 900. + dot(vP / d, vec3(95., 40., 75.)))), 22.) * smoothstep(.2, .0, length(f)) * smoothstep(32., 9., d) * 4. * uHot; }
  gl_FragColor = vec4(air(c, V), 1.);`,
  // cliffs, caves and boulders. dust: how much snow lies on top
  wall: o => `varying vec4 vFin;
void main(){
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN), w = pow(abs(N), vec3(4.)); w /= dot(w, vec3(1.)); float sc = ${(o.scale ?? 1).toFixed(2)};
  float h0, h1, cr, k1; vec3 g = lean(vW * .13 * sc, w, h0, cr) + lean(vW * .43 * sc + .3, w, h1, k1) * .6; float h = h0 * .72 + h1 * .42; vec3 M = normalize(N + g * ${(o.bump ?? 1.5).toFixed(2)});
  float sh = sunny(), nv = clamp(dot(M, V), 0., 1.), sn = smoothstep(.42, .62, N.y * .55 + M.y * .45 + (h0 - .55) * .5) * ${(o.dust ?? 1).toFixed(2)};
  vec3 alb = vC * (.42 + .78 * h) * (.9 + .16 * sin(vW.y * 5. * sc + h0 * 9.)); alb = mix(alb, uSnowC, sn);
  vec3 c = day(M, alb, sh, .28, .55 + .5 * h), R = reflect(-V, M);
  ${o.rock ? '' : `c += uIceC * vC * (uSunC * pow(max(dot(-V, uSunD) * .5 + .5, 0.), 2.) * .3 + uSkyC * .16) * (1. - sn) * (.5 + .9 * h0) + uIceC * cr * .2 * (1. - sn);`}
  c += (textureCube(uSky, R, 2.5).rgb * (.03 + ${o.rock ? '.25' : '.75'} * pow(1. - nv, 4.)) + uSunC * pow(max(dot(R, uSunD), 0.), ${o.rock ? '18.' : '70.'}) * sh * ${o.rock ? '.12' : '.8'}) * (1. - sn);
  c += vC * vFin.w * uHot * 1.5; gl_FragColor = vec4(air(c, V), 1.);`,
  // trees, mushrooms and other soft things
  prop: o => `varying vec4 vFin;
void main(){
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN), w = pow(abs(N), vec3(4.)); w /= dot(w, vec3(1.)); float h, k0; vec3 g = lean(vW * .36, w, h, k0), M = normalize(N + g * ${(o.bump ?? 1).toFixed(2)});
  float sh = sunny(), nv = clamp(dot(M, V), 0., 1.), sn = smoothstep(.5, .72, N.y + (h - .55) * .9) * ${(o.dust ?? .8).toFixed(2)}; vec3 alb = mix(vC * (.62 + .6 * h), uSnowC, sn);
  vec3 c = day(M, alb, sh, .75, .75 + .5 * smoothstep(-.8, .6, N.y)); c += alb * (uSkyC * .55 + uSunC * .5 * sh * max(dot(-V, uSunD) * .6 + .4, 0.)) * pow(1. - nv, 2.4);
  c += uSunC * sh * pow(max(dot(reflect(-V, M), uSunD), 0.), 24.) * (1. - vFin.x) * .5;
  c = mix(c, vC * uHot * 1.5, vFin.w); gl_FragColor = vec4(air(c, V), 1.);`,
  gem: o => `varying vec4 vFin;
void main(){
  vec3 V = normalize(cameraPosition - vW), N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, V) < 0.) N = -N; float nv = clamp(dot(N, V), 0., 1.); vec3 T = refract(-V, N, .68), R = reflect(-V, N);
  vec2 a = texture2D(tN, (vO.xy + T.xy * .4) * .32).ra, b = texture2D(tN, (vO.zy + T.zy * .9) * .23 + .3).ra; float deep = a.x * .65 + b.x * .65, vein = smoothstep(.1, .0, a.y) * .6 + smoothstep(.08, .0, b.y) * .5, sh = sunny();
  vec3 rich = vC * vC * 1.15, c = rich * day(N, vec3(1.), .25 + .75 * sh, .35, 1.) * (.35 + .75 * deep);
  c += mix(rich, vC, .35) * (.05 + 1.1 * smoothstep(.5, .98, deep) * (.25 + .75 * nv) + vein * .55) * (.8 + .2 * sin(uT * 1.1 + vO.x * .7 + vO.z)) * ${(o.glow ?? .8).toFixed(2)} * uHot;
  c += rich * textureCube(uSky, T, 2.).rgb * .55 + textureCube(uSky, R, 0.).rgb * (.07 + .93 * pow(1. - nv, 5.)) + uSunC * sh * (pow(max(dot(R, uSunD), 0.), 160.) * 8. + pow(max(dot(R, uSunD), 0.), 12.) * .25);
  gl_FragColor = vec4(air(c, V), 1.);`,
  lake: `uniform sampler2D tL;
void main(){
  vec3 V = normalize(cameraPosition - vW); vec2 p = vW.xz; float d = length(vP); vec4 a = texture2D(tR, p * .05 + .2); vec2 lean = (texture2D(tR, p * .21).rg - .5) * .09 * smoothstep(60., 8., d); vec3 N = normalize(vec3(lean.x, 1., lean.y)), T = refract(-V, N, .76); vec2 go = T.xz / max(.25, -T.y);
  vec3 s0 = texture2D(tL, p * .052).rgb, s1 = texture2D(tL, (p + go * .6) * .046 + .31).rgb, s2 = texture2D(tL, (p + go * 1.7) * .037 + .67).rgb; float sh = sunny(), edge = vC.r;
  vec3 c = mix(uDeepC * .4, uIceC * .75, smoothstep(.45, 1., edge) * .75 + s2.g * .16); c = mix(c, uIceC * .8, s2.r * .32 + s2.b * .2); c = mix(c, mix(uIceC, vec3(1.), .4), s1.r * .5 + s1.b * .5 + s1.g * .14);
  c *= uSkyC * 1.1 + uSunC * (.22 + .5 * sh * max(uSunD.y, 0.)); c += uIceC * uDeepC * .25; c = mix(c, (uSkyC + uSunC * sh * .6) * .95, s0.r * s0.r * .62 + s0.b * .12);
  float sn = smoothstep(.62, .78, a.b + smoothstep(.72, 1., edge) * .42 + (s0.g - .2) * .2); c = mix(c, day(normalize(vec3((a.r - .5) * .6, 1., (a.g - .5) * .6)), uSnowC, sh, .1, .95), sn);
  float nv = clamp(dot(N, V), 0., 1.); vec3 R = reflect(-V, N); c = mix(c, textureCube(uSky, R, 1.).rgb, (.025 + .9 * pow(1. - nv, 4.5)) * (1. - sn)); c += uSunC * sh * (1. - sn) * (pow(max(dot(R, uSunD), 0.), 900.) * 22. + pow(max(dot(R, uSunD), 0.), 60.) * .5);
  gl_FragColor = vec4(air(c, V), 1.);`,
};
const kept = {};
// kinds: snow (needs aLit: light from glowing things, openness), wall, prop, gem, lake (red: how close to the shore)
export function land(kind, o = {}) {
  const key = kind + JSON.stringify(o); if (kept[key]) return kept[key]; const b = BODY[kind];
  return kept[key] = new THREE.ShaderMaterial({
    vertexColors: true, lights: true, fog: true, vertexShader: VERT(kind), fragmentShader: HEAD + (typeof b === 'function' ? b(o) : b) + TAIL,
    uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), LAND, { uBend: ENV.uBend, uT: ENV.uT, uHot: ENV.uHot, tN: { value: noise() }, tR: { value: relief() }, tK: { value: rough() } }, kind === 'lake' ? { tL: { value: lakeTex() } } : {}),
  });
}
