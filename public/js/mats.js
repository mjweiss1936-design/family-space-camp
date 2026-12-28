// Materials, textures and particles.
import * as THREE from 'three';
import { rng } from './util.js';

// Shared by every material on the page, so one change relights everything.
export const ENV = {
  uT: { value: 0 },        // seconds, for anything that waves or pulses
  uPower: { value: 1 },    // 1 lights on, 0 blackout
  uAlert: { value: 0 },    // red alert glow
  uTorch: { value: 0 },    // the helmet lamp in first person
  uCore: { value: 1 },     // blue light from the ship's core
  uBend: { value: 0 },     // curves small planets away from the viewer
  uCut: { value: 99 },     // the TV slices the ship open at this height to look inside
  uHot: { value: 1 },      // how much brighter than white glowing parts get (1 without the finishing pass)
  uFires: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, // the biggest fires on board: x, z, strength, room
};
// the page's one renderer, for painting textures ahead of time
export const GL = { r: null };
const TORCH = `float torch(vec3 p){ float c = length(p.xy + vec2(0., .12)) / max(.2, -p.z); return uTorch * smoothstep(.78, .1, c) * 1.9 / (1. + p.z * p.z * .012); }`;
const BEND = `mvPosition.y -= uBend * dot(mvPosition.xz, mvPosition.xz); gl_Position = projectionMatrix * mvPosition;`;
const H21 = 'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }';

// What the rooms of the ship are like, for reflections. ship.js fills this in: one entry per room.
export const ROOM_N = 12, ROOMU = {
  uBox: { value: [] },     // x0, z0, x1, z1
  uWallC: { value: [] },   // color of the walls, height
  uFloorC: { value: [] },  // color of the floor, how rough it is
  uTrimC: { value: [] },   // color of the trim, kind of floor (0 tiles, 1 grass, 2 metal plate, 3 boards)
  uLamps: { value: [] },   // ceiling lamps: how many across, how many along, brightness
  uOc: { value: null },    // how closed in every spot is, seen from above: red walls, green furniture
  uLm: { value: null },    // the light that falls on every floor, seen from above
  uPanel: { value: null }, // wall panels: height, dirt, paint
  uFlash: { value: new THREE.Color(0, 0, 0) }, // light coming in through the bridge window
};
// Shiny things inside the ship reflect the room around them: walls, floor and every ceiling lamp, worked out from its shape.
const ROOMLOOK = `
uniform vec4 uBox[${ROOM_N}], uWallC[${ROOM_N}], uFloorC[${ROOM_N}], uTrimC[${ROOM_N}], uLamps[${ROOM_N}]; uniform vec3 uFlash;
vec3 roomLook(vec3 P, vec3 R, float rough, int i){
  vec4 b = uBox[i], wl = uWallC[i]; vec3 q = abs(R) + 1e-4;
  float tx = max((R.x > 0. ? b.z - P.x : P.x - b.x) / q.x, 0.), tz = max((R.z > 0. ? b.w - P.z : P.z - b.y) / q.z, 0.), ty = max((R.y > 0. ? wl.w - P.y : P.y) / q.y, 0.);
  float tw = min(tx, tz), t = min(tw, ty); vec3 H = P + R * t, side = wl.rgb * (.22 + .4 * smoothstep(0., wl.w, H.y)), end;
  side += uTrimC[i].rgb * .9 * smoothstep(.1 + rough * t * .5, 0., abs(H.y - .88));
  if (i == 0) side = mix(side, vec3(.02, .03, .08) + uFlash * 1.5, (tz < tx && R.z < 0.) ? .85 : tx < tz ? .5 : 0.); // the bridge is mostly window
  if (R.y > 0.) { vec4 l = uLamps[i]; vec2 s = (b.zw - b.xy) / l.xy, c = abs((fract((H.xz - b.xy) / s) - .5) * s); float w = .025 + t * rough * .5; vec2 a = vec2(.85, .275), e = smoothstep(a + w, max(a - w, vec2(0.)), c);
    end = wl.rgb * .42 + vec3(1., .97, .92) * l.z * (uCut < 50. ? .1 : 1.) * e.x * e.y * min(1., a.x / (a.x + w * .5)) * min(1., a.y / (a.y + w * .5)); }
  else end = uFloorC[i].rgb * .4;
  return mix(side, end, smoothstep(-1., 1., (tw - ty) / (.05 + rough * t)));
}
vec3 mood(vec3 L){ L *= uPower; return mix(L, dot(L, vec3(.36)) * vec3(1.75, .5, .42), uAlert * .6); }`;

// For the ship: light was worked out when the geometry was built (aBake), so rooms look lit but cost little.
// kind: 'prop' furniture, 'wall' panels, 'floor', 'glass' window panes. cut: the TV can slice it open.
export function baked(o = {}) {
  const { cut, kind = 'prop', ...rest } = o, m = new THREE.MeshBasicMaterial({ vertexColors: true, ...rest, ...(kind === 'glass' ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } : {}) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV, ROOMU);
    s.vertexShader = `attribute vec3 aBake; attribute vec2 aGlow; attribute vec4 aFin; attribute float aRoom; varying vec3 vBake, vP, vW, vN; varying vec2 vGlow, vU; varying vec4 vFin; flat varying int vRoom;\n` +
      s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvBake = aBake; vGlow = aGlow; vFin = aFin; vU = uv; vRoom = int(aRoom + .5); vP = mvPosition.xyz; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vN = mat3(modelMatrix) * normal;`);
    s.fragmentShader = `uniform float uT, uPower, uAlert, uTorch, uCore, uCut, uHot; uniform vec4 uFires[6]; uniform sampler2D uLm, uPanel, uOc; varying vec3 vBake, vP, vW, vN; varying vec2 vGlow, vU; varying vec4 vFin; flat varying int vRoom;\n${TORCH}\n${H21}\n${ROOMLOOK}\n` +
      (cut ? s.fragmentShader.replace('void main() {', 'void main() { if (vW.y > uCut) discard;') : s.fragmentShader).replace('#include <opaque_fragment>', `
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN), base = diffuseColor.rgb; if (dot(N, V) < 0. && ${kind === 'glass'}) N = -N;
      float rough = vFin.x, metal = vFin.y, shine = 1., deep = uCut < 50. ? .5 : 1.; vec3 L = vBake; vec4 rb = uBox[vRoom]; float rh = uWallC[vRoom].w;
      ${kind === 'floor' ? `{ // tiles, grass, plate or boards, with the light and soft shadows that fall on them
        float style = uTrimC[vRoom].w; L = texture2D(uLm, (vW.xz + vec2(19., 43.)) / vec2(38., 83.)).rgb * 1.3; vec2 p = vW.xz, px = fwidth(p); rough = uFloorC[vRoom].w; float far = max(px.x, px.y);
        if (vU.y < -5.) { rough = .3; }
        else if (style < .5) { vec2 c = floor(p), g = abs(fract(p) - .5); float e = max(g.x, g.y), k = smoothstep(.488 - far, .488 + far * .2, e) * smoothstep(.5, .06, far); base *= (1. - .42 * k) * (.96 + .08 * h21(c)); shine = 1. - .85 * k; N.xz += (vec2(h21(c), h21(c + 9.7)) - .5) * .022; }
        else if (style < 1.5) { vec2 q = p * 9.; float n = h21(floor(q)) * .5 + h21(floor(q * 2.3)) * .5; base *= .8 + .42 * n * smoothstep(.4, .02, far); shine = .15; }
        else if (style < 2.5) { vec2 q = vec2(p.x + p.y, p.x - p.y) * 3.2, c = floor(q), f = fract(q) - .5; float w = mod(c.x + c.y, 2.), d = w < .5 ? length(f * vec2(2.4, 1.)) : length(f * vec2(1., 2.4)), k = smoothstep(.42, .3, d) * smoothstep(.16, .03, far); base *= .92 + .2 * k; N.xz += f * k * .5; vec2 g = abs(fract(p * .5) - .5); base *= 1. - .4 * smoothstep(.492 - far * .5, .492, max(g.x, g.y)); }
        else { float a = floor(p.x * 3.2), z = p.y * .42 + h21(vec2(a, 3.)); vec2 f = vec2(abs(fract(p.x * 3.2) - .5), abs(fract(z) - .5)); float k = max(smoothstep(.47 - far * 3., .49, f.x), smoothstep(.494 - far, .498, f.y)) * smoothstep(.2, .04, far); base *= (.86 + .24 * h21(vec2(a, floor(z)))) * (1. - .4 * k); N.x += (h21(vec2(a, floor(z) + 5.)) - .5) * .02; }
      }` : kind === 'wall' ? `if (vU.y > 1.) { // painted metal panels
        bool up = abs(N.y) > .5, mid = up || (vW.y > .94 && (vW.y < 2.7 || rh > 4.)); float u = abs(N.x) > .5 ? -sign(N.x) * vW.z : sign(N.z) * vW.x; vec2 p = up ? vW.xz * .5 : vec2(u / 1.6, (vW.y - .94) / 1.76), c = floor(p), dx = dFdx(p), dy = dFdy(p); float h = h21(c + float(vRoom) * 3.7); int k = !mid || h < .4 ? 0 : h < .6 ? 1 : h < .82 && !up ? 2 : up ? 0 : 3;
        vec4 q = textureGrad(uPanel, (fract(mid ? p : vec2(p.x, .5)) + vec2(float(k & 1), float(k >> 1))) * .5, dx * .5, dy * .5); base = mix(uTrimC[vRoom].rgb * .9, base, q.b) * mix(.55, 1., q.g) * mix(.62, 1., q.r) * (.97 + .06 * h); shine = q.r; rough += .25 * (1. - q.g);
        vec3 sx = dFdx(vW), sy = dFdy(vW), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); N = normalize(abs(det) * N - sign(det) * (dFdx(q.r) * r1 + dFdy(q.r) * r2) * .035); N += (vec3(h21(c + 1.3), h21(c + 2.9), h21(c + 5.1)) - .5) * .012; N = normalize(N);
      }` : ''}
      ${kind !== 'floor' ? `{ // corners: a wide soft shadow and a narrow dark one where two surfaces meet, and the same around furniture
        vec3 lo = max(vW - vec3(rb.x, 0., rb.y), 0.), hi = max(vec3(rb.z, rh, rb.w) - vW, 0.), fa = 1. - max(N, 0.), fb = 1. - max(-N, 0.); fa *= fa; fb *= fb;
        vec3 a = (.46 * exp(-lo * 1.05) + .4 * exp(-lo * 5.)) * fa, b = (.46 * exp(-hi * 1.05) + .4 * exp(-hi * 5.)) * fb;
        float k = (1. - a.x) * (1. - a.y) * (1. - a.z) * (1. - b.x) * (1. - b.y) * (1. - b.z); vec2 q = (vW.xz + N.xz * .32 + vec2(19., 43.)) / vec2(38., 83.), oc = texture2D(uOc, q).rg;
        k *= (1. - .5 * oc.r * (1. - .4 * abs(N.y))) * (1. - .62 * oc.g * smoothstep(1.5, .1, vW.y) * (1. - max(N.y, 0.))); L *= mix(1., k, deep); shine *= mix(1., .35 + .65 * k, deep); }` : ''}
      float nv = clamp(dot(N, V), 0., 1.), fr = pow(1. - nv, 5.), dim = clamp(dot(L, vec3(.4)), .05, 1.); vec3 R = reflect(-V, N), F0 = mix(vec3(.045), base, metal), F = F0 + (max(vec3(1. - rough), F0) - F0) * fr;
      vec3 look = mood(roomLook(vW, R, rough * rough + .012, vRoom)) * F * shine * dim;
      ${kind === 'glass' ? 'outgoingLight = mood(roomLook(vW, R, .02, vRoom)) * (.05 + .5 * fr) + base * .012 * uPower;' : `
      L = mood(L * (uCut < 50. ? 1.2 : 1.08));
      if (vRoom == 0) L += uFlash * (.18 + .82 * max(0., -N.z)) * exp(-(vW.z + 42.) * .15);
      { vec2 d = vW.xz - (rb.xy + rb.zw) * .5; float s = pow(.5 + .5 * cos(atan(d.y, d.x) - uT * 2.4), 7.); L += vec3(1.5, .12, .06) * s * uAlert * .75; } // a red lamp going round
      L += (1. - uPower) * (vec3(.05, .07, .14) + vGlow.x * vec3(1.15, .27, .1) * (.8 + .2 * sin(uT * 2.2)));
      L += vGlow.y * vec3(.22, .62, 1.3) * uCore;
      { float burn = 0.; vec3 fl = vec3(0.); for (int i = 0; i < 6; i++) { vec4 f = uFires[i]; if (f.z <= 0.) break; if (abs(f.w - float(vRoom)) > .5) continue; vec3 d = vec3(f.x, .9, f.y) - vW; float q = dot(d, d); burn += f.z; fl += vec3(2.1, .5, .07) * f.z * (.3 + .7 * max(0., dot(N, d * inversesqrt(q)))) / (.8 + q * .34); } L = L * (1. - .62 * min(1., burn * 1.4)) + fl; } // smoke dims the lamps, the flames take over
      L += torch(vP) * vec3(1., .95, .84) * (.35 + .65 * nv);
      outgoingLight = base * (1. - metal * .75) * L + look + base * vFin.w * uHot * 1.5; if (uTorch > 0.) outgoingLight += F * torch(vP) * pow(nv, 24. / (rough + .1)) * .8;`}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fsc-baked' + !!cut + kind;
  return m;
}
// For things that move: real lights and reflections, plus the same blackout, alert and helmet lamp.
// Geometry built with wiggle waves by itself. feel: one surface for all of it, for shapes that didn't come from Geo.
// plate: covers it in hull plates of about this size. skin: mottled like a living thing, with spots this fine.
// pores: fine bumps in the skin of a living thing, this many to the meter. people: hair gets strands, cloth a weave and soft edges, faces a little warmth.
export function lit(o = {}) {
  const { wiggle = 0, speed = 4, rim = 0, plate = 0, skin = 0, pores = 0, people = false, feel, ...rest } = o, own = plate || skin || pores || people, m = new THREE.MeshStandardMaterial({ vertexColors: true, ...rest }), f = n => n.toFixed(3);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV); if (skin || pores || people) s.uniforms.tN = { value: noise() };
    s.vertexShader = `uniform float uT, uBend; uniform vec4 uFires[6]; varying vec3 vP, vFire; ${own ? 'varying vec3 oP, oN;' : ''} ${wiggle ? 'attribute vec4 aWig;' : ''} ${feel ? '' : 'attribute vec4 aFin; varying vec4 vFin;'}\n` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${own ? 'oP = position; oN = normal;' : ''} ${feel ? '' : 'vFin = aFin;'} ${wiggle ? `{ float ph = aWig.w;
        #ifdef USE_INSTANCING
          ph += instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        #endif
        transformed.xz += aWig.xy * sin(uT * ${speed.toFixed(2)} + ph + aWig.z * 3.2) * aWig.z * ${wiggle.toFixed(3)}; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${BEND} vP = mvPosition.xyz; vFire = vec3(0.); if (uFires[0].z > 0.) { vec3 fp = (modelMatrix * vec4(transformed, 1.)).xyz, fn = normalize(mat3(modelMatrix) * objectNormal); for (int i = 0; i < 6; i++) { vec4 f = uFires[i]; if (f.z <= 0.) break; vec3 d = vec3(f.x, .9, f.y) - fp; float q = dot(d, d) + .01; vFire += vec3(2., .5, .08) * f.z * (.25 + .75 * max(0., dot(fn, d * inversesqrt(q)))) / (.7 + q * .4); } }`);
    s.fragmentShader = `uniform float uPower, uAlert, uTorch, uHot; varying vec3 vP, vFire; ${own ? `varying vec3 oP, oN; ${plate ? H21 : 'uniform sampler2D tN;'}` : ''} ${feel ? `const vec4 vFin = vec4(${feel.map(f).join(',')});` : 'varying vec4 vFin;'}\n${TORCH}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat plRough = 0.; ${skin ? `{ vec3 a = pow(abs(oN), vec3(3.)) + 1e-4; a /= dot(a, vec3(1.)); vec3 p = oP * ${skin.toFixed(2)}; vec4 n = texture2D(tN, p.zy) * a.x + texture2D(tN, p.xz) * a.y + texture2D(tN, p.xy) * a.z; float k = step(vFin.z, .6) * step(vFin.x, .92) * (1. - vFin.w); diffuseColor.rgb *= mix(1., (.66 + .68 * n.r) * (1. - .42 * smoothstep(.36, .14, n.b)), k); plRough = .34 * (n.r - .5) * k; }` : ''}
${people ? `float pHair = step(abs(vFin.x - .62), .012) * step(abs(vFin.z - .07), .02), pCloth = step(.86, vFin.x) * step(vFin.z, .02), pSkin = step(abs(vFin.x - .5), .012) * step(abs(vFin.z - .1), .03);
        if (pHair > .5) { float side = smoothstep(.45, .8, abs(oN.x)), s = mix(texture2D(tN, vec2(oP.x * 1.7, (oP.z + oP.y) * .16)).g, texture2D(tN, vec2(oP.z * 1.7, oP.y * .16)).g, side) * .55 + mix(texture2D(tN, vec2(oP.x * 4.1 + .3, (oP.z + oP.y) * .3)).g, texture2D(tN, vec2(oP.z * 4.1, oP.y * .3)).g, side) * .45; s = clamp((s - .5) * 2.2 + .5, 0., 1.); diffuseColor.rgb *= .58 + .84 * s; plRough = (.5 - s) * .3; }
        else if (pCloth > .5) { vec3 a = abs(oN); vec2 u = a.x > .7 ? oP.zy : a.y > .7 ? oP.xz : oP.xy; vec2 w = abs(fract(u * vec2(330., 330.)) - .5); float far = smoothstep(.5, .15, fwidth(u.x) * 330.); diffuseColor.rgb *= (.86 + .28 * texture2D(tN, u * 2.6).r) * (1. - .12 * far * smoothstep(.2, .5, max(w.x, w.y))); }` : ''}
${plate ? `{ vec3 a = abs(oN), p = oP / ${plate.toFixed(2)}; vec2 u = a.y > .55 ? p.xz * vec2(1., .6) : a.x > a.z ? p.zy * vec2(.6, 1.) : p.xy; u.x += .5 * mod(floor(u.y), 2.); vec2 c = floor(u), f = fract(u), w = fwidth(u) * .7 + .012; float r = h21(c); if (r > .55) { f.x = fract(f.x * 2.); w.x *= 2.; c.x += .5 * step(.5, fract(u.x)); } vec2 e = min(f, 1. - f); float ln = (1. - smoothstep(w.x * .5, w.x * 1.2, e.x) * smoothstep(w.y * .5, w.y * 1.2, e.y)) * smoothstep(.4, .05, max(w.x, w.y)); float q = h21(c + 3.7); diffuseColor.rgb *= (.84 + .2 * q) * (1. - .3 * ln); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(.5, .56, .72), step(.93, r) * .7); plRough = .22 * q; }` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${pores ? `{ vec3 a = pow(abs(oN), vec3(4.)) + 1e-4; a /= dot(a, vec3(1.)); vec3 p = oP * ${f(pores)}; vec4 n = texture2D(tN, p.zy) * a.x + texture2D(tN, p.xz) * a.y + texture2D(tN, p.xy) * a.z; float live = (1. - vFin.w) * (1. - vFin.y) * step(.13, vFin.x), h = (n.r * .55 + n.b * .45) * live, near = smoothstep(.02, .003, fwidth(oP.x) + fwidth(oP.y) + fwidth(oP.z));
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * ${f(.05 / pores)} * near); diffuseColor.rgb *= mix(1., .8 + .4 * n.r, live); }` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFin.x + plRough, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <opaque_fragment>', `
      vec3 eye3 = normalize(vViewPosition); float nv3 = clamp(dot(normal, eye3), 0., 1.);
      #ifdef USE_ENVMAP
        if (vFin.z > .02) outgoingLight = mix(outgoingLight, getIBLRadiance(eye3, normal, .1), (.05 + .8 * pow(1. - nv3, 5.)) * vFin.z);
      #endif
      outgoingLight = (outgoingLight - totalEmissiveRadiance) * mix(.2, 1., uPower) + totalEmissiveRadiance;
      outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.36)) * vec3(1.6, .55, .5), uAlert * .45);
      ${people ? 'outgoingLight += diffuseColor.rgb * pow(1. - nv3, 2.6) * (pCloth * .5 + pSkin * vec3(.6, .22, .14)) * uPower;' : ''}
      ${pores ? 'outgoingLight += diffuseColor.rgb * vec3(1., .62, .5) * pow(1. - nv3, 3.) * .3 * (1. - vFin.w) * (1. - vFin.y) * uPower;' : ''}
      ${rim ? `outgoingLight += diffuseColor.rgb * ${rim.toFixed(2)} * pow(1. - nv3, 2.2);` : ''}
      outgoingLight += diffuseColor.rgb * vFire + diffuseColor.rgb * torch(vP) * (.35 + .65 * nv3) + diffuseColor.rgb * vFin.w * uHot * 1.5;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fsc-lit${wiggle},${speed},${rim},${plate},${skin},${pores},${people},${feel || ''}`;
  return m;
}
// Clear things: helmets, tubes, bubbles, ice. You see the edges and what they reflect more than the thing itself.
export function glass(color = '#cfeaff', o = {}) {
  const { body = .1, edge = .55, shine = 1, glow = 0, ...rest } = o, m = new THREE.MeshStandardMaterial({ color, roughness: .06, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV); s.vertexShader = 'uniform float uBend;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${BEND}`);
    s.fragmentShader = 'uniform float uPower, uAlert;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye3 = normalize(vViewPosition); float nv3 = min(1., abs(dot(normal, eye3))), e3 = pow(1. - nv3, 2.4), a3 = clamp(${body.toFixed(3)} + e3 * ${edge.toFixed(3)}, 0., 1.); vec3 tint3 = diffuseColor.rgb * (.35 + ${glow.toFixed(2)}) * a3, r3 = reflectedLight.directSpecular;
      #ifdef USE_ENVMAP
        r3 += getIBLRadiance(eye3, normal * (dot(normal, eye3) < 0. ? -1. : 1.), .05) * (.05 + .75 * pow(1. - nv3, 4.));
      #endif
      outgoingLight = (tint3 + r3 * ${shine.toFixed(2)}) * mix(.25, 1., uPower); outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.36)) * vec3(1.6, .55, .5), uAlert * .45); diffuseColor.a = a3;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fsc-glass${body},${edge},${shine},${glow}`; return m;
}
// Glowing parts. fade: follows the ship's power.
export function glow(o = {}) {
  const { fade = 0, wiggle = 0, speed = 6, cut, hot = 1, ...rest } = o, m = new THREE.MeshBasicMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV);
    s.vertexShader = `uniform float uT, uBend; ${wiggle ? 'attribute vec4 aWig;' : ''} ${cut ? 'varying float vY;' : ''}\n` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wiggle ? `{ float ph = aWig.w;
        #ifdef USE_INSTANCING
          ph += instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        #endif
        transformed.xz += aWig.xy * sin(uT * ${speed.toFixed(2)} + ph + aWig.z * 3.2) * aWig.z * ${wiggle.toFixed(3)}; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${BEND} ${cut ? 'vY = (modelMatrix * vec4(transformed, 1.)).y;' : ''}`);
    if (cut) s.fragmentShader = 'uniform float uCut; varying float vY;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (vY > uCut) discard;');
    s.fragmentShader = 'uniform float uPower, uAlert, uHot;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
      `${fade ? `outgoingLight *= mix(${(1 - fade).toFixed(2)}, 1., uPower); outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.4)) * vec3(1.9, .3, .22), uAlert * .8);` : ''}\noutgoingLight *= 1. + (uHot - 1.) * ${hot.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fsc-glow${fade},${wiggle},${speed},${!!cut},${hot}`;
  return m;
}

export function tex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso ?? 4;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Noise that tiles, for everything rough or cloudy: red soft lumps, green fine grain, blue round pits, alpha cracks.
let noisy;
export const noise = () => noisy ||= (() => {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(5), S = x => x * x * (3 - 2 * x), grid = n => [n, Float32Array.from({ length: n * n }, r)], A = [4, 8, 16, 32, 64].map(grid), B = [32, 64, 128].map(grid), M = 9, cells = Array.from({ length: M * M }, () => [r(), r()]);
  const sum = (G, x, y) => { let v = 0, a = .52; for (const [n, g] of G) { const u = x / N * n, w = y / N * n, i = u | 0, j = w | 0, f = S(u - i), h = S(w - j), i1 = (i + 1) % n, j1 = ((j + 1) % n) * n, j0 = j * n; v += a * ((g[j0 + i] * (1 - f) + g[j0 + i1] * f) * (1 - h) + (g[j1 + i] * (1 - f) + g[j1 + i1] * f) * h); a *= .5; } return v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * M, w = y / N * M, i = u | 0, j = w | 0; let a = 9, b = 9; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const c = cells[(j + q + M) % M * M + (i + p + M) % M], X = i + p + c[0] - u, Y = j + q + c[1] - w, l = Math.sqrt(X * X + Y * Y); if (l < a) { b = a; a = l; } else if (l < b) b = l; }
    const o = (y * N + x) * 4; d[o] = Math.min(255, sum(A, x, y) * 268); d[o + 1] = Math.min(255, sum(B, x, y) * 290); d[o + 2] = Math.min(1, a) * 255; d[o + 3] = Math.min(1, (b - a) * 1.6) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
let dot; // soft round glow
export const softDot = () => dot ||= tex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
let blob; // soft shadow
export const shadowTex = () => blob ||= tex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.6, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
let shadowMat, shadowGeo;
export function shadow(r) {
  shadowMat ||= new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  shadowGeo ||= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.set(r, 1, r); m.position.y = .03; m.renderOrder = 1;
  return m;
}
export function halo(color, size, o = {}) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, ...o })); // fog would turn the soft edges into a square
  s.scale.setScalar(size);
  return s;
}

export const rgb = c => { const k = new THREE.Color(c); return { r: k.r, gr: k.g, b: k.b }; };
