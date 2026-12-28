// Things made of light and clear stuff: flames, soap bubbles, crystals, water and the liquid in the tubes.
import * as THREE from 'three';
import { ENV, noise, softDot } from './mats.js';
import { SOFT, CAPSULE } from './fx.js';

const kept = {}, once = (k, f) => kept[k] ||= f(), U = o => ({ uT: ENV.uT, uHot: ENV.uHot, uBend: ENV.uBend, uPower: ENV.uPower, tN: { value: noise() }, ...o });
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const mat = (vertexShader, fragmentShader, o = {}) => { const { uniforms, ...rest } = o; return new THREE.ShaderMaterial({ uniforms: U(uniforms), vertexShader, fragmentShader: 'uniform float uT, uHot, uPower; uniform sampler2D tN;\n' + fragmentShader, ...rest }); };

/* ---- fire ---- */
// One card per flame that always faces you. Its size comes from the scale, its own rhythm from where it stands.
const flameGeo = () => once('flameG', () => new THREE.PlaneGeometry(2, 1).translate(0, .5, 0));
const flameMat = () => once('flame', () => mat(`varying vec2 q; varying float sd;
void main(){ vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); q = position.xy; sd = fract(modelMatrix[3].x * .37 + modelMatrix[3].z * .73) * 7.; m.xy += vec2(position.x * length(modelMatrix[0].xyz), position.y * length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * m; }`, `varying vec2 q; varying float sd;
void main(){
  float y = q.y, t = uT * .8 + sd, a = texture2D(tN, vec2(q.x * .2 + sd, y * .17 - t * .36)).r, b = texture2D(tN, vec2(q.x * .52 - sd * 1.7, y * .34 - t * .74)).r, f = texture2D(tN, vec2(q.x * .9 + sd * .3, y * .5 - t * 1.05)).r, n = a * .5 + b * .33 + f * .17;
  float x = q.x + (a - .5) * 1.7 * y + sin(t * 2.7 + y * 5.) * .07 * y, w = .72 * pow(max(0., 1. - y), .75) * (.5 + .5 * smoothstep(0., .2, y)) + .015, e = 1. - abs(x) / w;
  float d = e * .8 + (n - .5) * 4.2 * (.12 + y) - y * .12; d *= smoothstep(0., .035, y) * smoothstep(1., .8, y); if (d <= 0.) discard; d -= y * .16;
  vec3 c = mix(vec3(.75, .035, .008), vec3(1., .2, .012), smoothstep(.0, .26, d)); c = mix(c, vec3(1., .42, .04) * mix(1., uHot, .3), smoothstep(.2, .5, d)); c = mix(c, vec3(1., .68, .17) * mix(1., uHot, .6), smoothstep(.45, .78, d)); c = mix(c, vec3(1., .88, .55) * uHot, smoothstep(.72, 1.05, d + (.2 - y) * .5));
  float k = smoothstep(-.16, .02, d); gl_FragColor = vec4(c * k, k * mix(.96, .7, y));
}`, SOFT));
export function flame(w = 1, h = 1.6) { const m = new THREE.Mesh(flameGeo(), flameMat()); m.scale.set(w, h, 1); m.renderOrder = 5; m.frustumCulled = false; return m; }

/* ---- engines ---- */
// A jet of light along +z, r wide and L long, that turns to face you. Stretch it with its scale.
export function plume(r, L, color = '#5fc8ff') {
  const m = new THREE.Mesh(once('plumeG', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }), mat(`varying vec4 q; varying float sd; uniform float uPx, uL, uR; ${CAPSULE}
void main(){ vec3 A = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz, B = (modelViewMatrix * vec4(0., 0., uL, 1.)).xyz, P; float k = uR * length(modelViewMatrix[0].xyz), w; sd = fract(modelMatrix[3].x * .137 + modelMatrix[3].z * .071); if (B.z > -.4) B = mix(A, B, clamp((-.4 - A.z) / (B.z - A.z), 0., 1.)); capsule(A, B, k, k, P, w); gl_Position = A.z > -.4 ? vec4(2., 2., 2., 1.) : projectionMatrix * vec4(P, 1.); }`, `varying vec4 q; varying float sd; uniform vec3 uC;
void main(){
  float L = max(q.z, .001), u = clamp(q.y / L, 0., 1.), back = q.y < 0. ? q.y / q.w : max(q.y - q.z, 0.) / q.w, v = length(vec2(q.x, back)), n = texture2D(tN, vec2(q.x * .13 + sd, u * .5 - uT * 2.3)).r * .6 + texture2D(tN, vec2(q.x * .31 - sd, u * 1.1 - uT * 4.1)).r * .4;
  float wide = mix(.62, .2, u) * (.8 + .5 * n), e = max(0., 1. - v / wide), tail = pow(1. - u, 1.5) * (.55 + .9 * n), dia = pow(max(0., cos(u * 34. - .6)), 3.) * exp(-u * 5.) * smoothstep(.42, .0, v);
  vec3 c = uC * (e * e * 1.5 + max(0., 1. - v) * .22) * tail + mix(uC, vec3(1.), .75) * (pow(e, 3.) * 1.5 * tail * exp(-u * 1.8) + dia * .7);
  gl_FragColor = vec4(c * uHot, 0.);
}`, { ...SOFT, uniforms: { uC: { value: new THREE.Color(color) }, uL: { value: L }, uR: { value: r }, uPx: { value: 0 } } }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

/* ---- a pool of light on the floor ---- */
export function pool(color, r, o = {}) {
  const m = new THREE.Mesh(once('poolG', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: softDot(), color, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...o }));
  m.scale.set(r, 1, r); m.position.y = .035; m.renderOrder = 2; return m;
}

/* ---- soap bubbles ---- */
const ROUND = `uniform float uBend, uT; varying vec3 vN, vV; void main(){ vec3 p = position; float sd = modelMatrix[3].x * 2.1 + modelMatrix[3].z * 1.3; p *= 1. + .035 * sin(p.y * 3.6 + uT * 5. + sd) + .025 * sin(p.x * 4.4 - uT * 6.3 + sd); vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(p, 1.); m.y -= uBend * dot(m.xz, m.xz); vV = m.xyz; gl_Position = projectionMatrix * m; }`;
export const soap = () => once('soap', () => mat(ROUND, `varying vec3 vN, vV;
float win(vec2 p, vec2 s){ vec2 e = smoothstep(s, s * .55, abs(p)); return e.x * e.y; }
void main(){
  vec3 V = normalize(-vV), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = min(1., dot(N, V)), f = pow(1. - nv, 1.7); vec3 R = reflect(-V, N);
  float th = 1.1 + texture2D(tN, N.xy * .22 + vec2(uT * .03, -uT * .05)).r * 1.3 - N.y * .35; vec3 film = .5 + .5 * cos(6.283 * (th * (.45 + nv) + vec3(0., .33, .67)));
  vec3 c = mix(vec3(.35, .85, 1.), film, .72) * (.05 + .8 * f) + vec3(.75, .95, 1.) * pow(1. - nv, 5.) * .8;
  vec2 w = N.xy - vec2(-.5, .56); w = vec2(w.x + w.y, w.y - w.x) * .7071; c += vec3(1.) * (win(w, vec2(.2, .075)) * .9 + win(N.xy - vec2(.55, -.58), vec2(.07, .07)) * .35) * uHot * .5;
  gl_FragColor = vec4(c, .05 + f * .3);
}`, { ...SOFT, side: THREE.FrontSide }));

/* ---- crystals and drops ---- */
const FACE = `uniform float uBend; varying vec3 vN, vV, vO, vC, vW; void main(){ vN = normalize(normalMatrix * normal); vO = position; vC = color; vec4 m = modelViewMatrix * vec4(position, 1.); m.y -= uBend * dot(m.xz, m.xz); vV = m.xyz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * m; }`;
// light comes from inside: clouds and veins drift as it turns, and every face catches a lamp now and then
export const crystal = (scale = 1) => once('crystal' + scale, () => mat(FACE, `varying vec3 vN, vV, vO, vC, vW;
void main(){
  vec3 N = normalize(cross(dFdx(vV), dFdy(vV))), V = normalize(-vV); if (dot(N, V) < 0.) N = -N; float nv = min(1., dot(N, V)); vec3 T = refract(-V, N, .64), R = reflect(-V, N), p = vO * ${(1.3 * scale).toFixed(2)};
  vec2 a = texture2D(tN, (p.xy + T.xy * .3) * .8 + vec2(0., uT * .012)).ra, b = texture2D(tN, (p.zy + T.zx * .55) * .6 + .3 - vec2(uT * .009, 0.)).ra; float deep = a.x * .62 + b.x * .62, vein = smoothstep(.13, 0., a.y) * .55 + smoothstep(.1, 0., b.y) * .45;
  vec3 rich = vC * vC, c = rich * (.22 + .6 * deep) + mix(rich, vC, .55) * (smoothstep(.42, .9, deep) * 1.15 + vein * .75) * (.8 + .2 * sin(uT * 2.1 + vO.y * 7. + vW.x)) * uHot * .85;
  float g = pow(max(0., dot(R, normalize(vec3(.35, .85, .4)))), 26.) * 1.7 + pow(max(0., dot(R, normalize(vec3(-.7, .25, .65)))), 14.) * .5; c += vec3(.8, .95, 1.) * g * uHot * .7 + mix(vC, vec3(1.), .35) * pow(1. - nv, 2.6) * .95;
  gl_FragColor = vec4(c, 1.);${TAIL}
}`, { vertexColors: true }));
// water that holds together: dark in the middle, bright at the edge, with a window shining in it
export const droplet = () => once('droplet', () => mat(FACE, `varying vec3 vN, vV, vO, vC, vW;
void main(){
  vec3 N = normalize(vN), V = normalize(-vV); float nv = clamp(dot(N, V), 0., 1.); vec3 T = refract(-V, N, .75), R = reflect(-V, N);
  float s = texture2D(tN, vO.xy * .9 + T.xy * .5 + vec2(uT * .04, -uT * .06)).r, k = smoothstep(.1, 1., nv); vec3 c = mix(mix(vC, vec3(.75, .97, 1.), .45) * 1.1, vC * vC * (.55 + .7 * s), k);
  c += vec3(.35, .85, 1.) * pow(max(0., dot(T, normalize(vec3(-.3, -.8, -.5)))), 5.) * 1.3 * uHot * .6; c += vec3(1.) * (pow(max(0., dot(R, normalize(vec3(-.4, .75, .55)))), 60.) * 3. + pow(max(0., dot(R, normalize(vec3(.6, .5, .5)))), 30.) * .6) * uHot;
  gl_FragColor = vec4(c, 1.);${TAIL}
}`, { vertexColors: true }));

/* ---- what fills the tubes ---- */
// Give it a cylinder that is 1 high and starts at 0; it finds its own surface.
export const liquid = color => mat(`varying vec3 vN, vV; varying vec3 vP; varying float vTop; void main(){ vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position, 1.), m = viewMatrix * w; vV = m.xyz; vTop = (modelMatrix * vec4(0., 1., 0., 1.)).y - w.y; vP = vec3(atan(position.z, position.x) / 6.28318, w.y, modelMatrix[3].x); gl_Position = projectionMatrix * m; }`, `varying vec3 vN, vV; varying vec3 vP; varying float vTop; uniform vec3 uC;
void main(){
  vec3 N = normalize(vN), V = normalize(-vV); float nv = min(1., abs(dot(N, V))), y = vP.y, u = vP.x; float s = texture2D(tN, vec2(u + .05 * sin(y * 2. + uT * .7), y * .16 - uT * .035)).r * .6 + texture2D(tN, vec2(u * 2. - uT * .02, y * .33 - uT * .08)).r * .4;
  float line = smoothstep(.07, 0., abs(s - .5)); vec3 c = uC * uC * (.35 + .5 * s) + uC * (.28 + .5 * line * line) * uHot * .75; c *= .55 + .55 * nv;
  float bub = 0.; for (int i = 0; i < 2; i++) { float n = 5. + float(i) * 4., v = .55 + float(i) * .4; vec2 g = vec2(u * n, y * n * .42 - uT * v), id = floor(g), f = fract(g) - .5; float r = fract(sin(dot(id, vec2(12.9, 78.2)) + vP.z) * 43758.5); f += (vec2(r, fract(r * 7.3)) - .5) * .5; float l = length(f * vec2(1.25, 1.)), z = .06 + .13 * fract(r * 3.7); bub += step(.45, r) * (smoothstep(z, z * .75, l) * smoothstep(z * .35, z * .95, l) + smoothstep(z * .4, 0., length(f - vec2(-.35, .35) * z)) * 1.5); }
  c += mix(uC, vec3(1.), .6) * (bub * .75 * smoothstep(0., .1, vTop) + exp(-vTop * 14.) * .9 + exp(-vTop * 2.6) * .25) * uHot * .6; c += uC * pow(1. - nv, 3.) * .7;
  gl_FragColor = vec4(c * mix(.55, 1., uPower), .56 + .42 * smoothstep(.95, .45, nv));${TAIL}
}`, { transparent: true, uniforms: { uC: { value: new THREE.Color(color) } } });
