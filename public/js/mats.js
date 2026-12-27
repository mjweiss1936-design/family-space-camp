// Materials, textures and particles.
import * as THREE from 'three';

// Shared by every material on the page, so one change relights everything.
export const ENV = {
  uT: { value: 0 },        // seconds, for anything that waves or pulses
  uPower: { value: 1 },    // 1 lights on, 0 blackout
  uAlert: { value: 0 },    // red alert glow
  uTorch: { value: 0 },    // the helmet lamp in first person
  uCore: { value: 1 },     // blue light from the ship's core
  uBend: { value: 0 },     // curves small planets away from the viewer
  uCut: { value: 99 },     // the TV slices the ship open at this height to look inside
};
const TORCH = `float torch(vec3 p){ float c = length(p.xy + vec2(0., .12)) / max(.2, -p.z); return uTorch * smoothstep(.78, .1, c) * 1.9 / (1. + p.z * p.z * .012); }`;
const BEND = `mvPosition.y -= uBend * dot(mvPosition.xz, mvPosition.xz); gl_Position = projectionMatrix * mvPosition;`;

// For the ship: light was worked out when the geometry was built (aBake), so rooms look lit but cost nothing.
export function baked(o = {}) {
  const { cut, ...rest } = o, m = new THREE.MeshBasicMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV);
    s.vertexShader = `attribute vec3 aBake; attribute vec2 aGlow; varying vec3 vBake, vP; varying vec2 vGlow; ${cut ? 'varying float vY;' : ''}\n` +
      s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvBake = aBake; vGlow = aGlow; vP = mvPosition.xyz; ${cut ? 'vY = (modelMatrix * vec4(transformed, 1.)).y;' : ''}`);
    s.fragmentShader = `uniform float uT, uPower, uAlert, uTorch, uCore, uCut; varying vec3 vBake, vP; varying vec2 vGlow; ${cut ? 'varying float vY;' : ''}\n${TORCH}\n` +
      (cut ? s.fragmentShader.replace('void main() {', 'void main() { if (vY > uCut) discard;') : s.fragmentShader).replace('#include <opaque_fragment>', `
      vec3 L = vBake * uPower;
      L = mix(L, dot(L, vec3(.36)) * vec3(1.75, .5, .42), uAlert * .6);
      L += (1. - uPower) * (vec3(.05, .07, .14) + vGlow.x * vec3(1.15, .27, .1) * (.8 + .2 * sin(uT * 2.2)));
      L += vGlow.y * vec3(.22, .62, 1.3) * uCore;
      L += torch(vP) * vec3(1., .95, .84);
      outgoingLight = diffuseColor.rgb * L;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fsc-baked' + !!cut;
  return m;
}
// For things that move: ordinary lights, plus the same blackout, alert and helmet lamp.
// Geometry built with wiggle waves by itself.
export function lit(o = {}) {
  const { wiggle = 0, speed = 4, rim = 0, ...rest } = o, m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV);
    s.vertexShader = `uniform float uT, uBend; varying vec3 vP; ${wiggle ? 'attribute vec4 aWig;' : ''}\n` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wiggle ? `{ float ph = aWig.w;
        #ifdef USE_INSTANCING
          ph += instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        #endif
        transformed.xz += aWig.xy * sin(uT * ${speed.toFixed(2)} + ph + aWig.z * 3.2) * aWig.z * ${wiggle.toFixed(3)}; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${BEND} vP = mvPosition.xyz;`);
    s.fragmentShader = `uniform float uPower, uAlert, uTorch; varying vec3 vP;\n${TORCH}\n` + s.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = (outgoingLight - totalEmissiveRadiance) * mix(.2, 1., uPower) + totalEmissiveRadiance;
      outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.36)) * vec3(1.6, .55, .5), uAlert * .45);
      ${rim ? `outgoingLight += diffuseColor.rgb * ${rim.toFixed(2)} * pow(1. - max(0., dot(normalize(vNormal), normalize(-vP))), 2.2);` : ''}
      outgoingLight += diffuseColor.rgb * torch(vP) * (.35 + .65 * max(0., dot(normalize(vNormal), normalize(-vP))));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fsc-lit${wiggle},${speed},${rim}`;
  return m;
}
// Glowing parts. fade: follows the ship's power.
export function glow(o = {}) {
  const { fade = 0, wiggle = 0, speed = 6, cut, ...rest } = o, m = new THREE.MeshBasicMaterial({ vertexColors: true, ...rest });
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
    s.fragmentShader = 'uniform float uPower, uAlert;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
      `${fade ? `outgoingLight *= mix(${(1 - fade).toFixed(2)}, 1., uPower); outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.4)) * vec3(1.9, .3, .22), uAlert * .8);` : ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fsc-glow${fade},${wiggle},${speed},${!!cut}`;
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

// Puffs, sparks, foam and glitter.
export class Particles {
  constructor(max = 600, additive = true) {
    this.max = max; this.list = [];
    const g = this.geo = new THREE.BufferGeometry();
    this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: softDot() }, uH: { value: 800 }, uBend: ENV.uBend },
      vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH, uBend; varying vec4 vC; void main(){ vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.); m.y -= uBend * dot(m.xz, m.xz); gl_Position = projectionMatrix * m; gl_PointSize = min(300., aS * uH * projectionMatrix[1][1] * .5 / max(.05, -m.z)); }',
      fragmentShader: 'uniform sampler2D uMap; varying vec4 vC; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a); }',
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  // life in seconds; size grows from s to s2; g gravity; drag slows it; spin-free on purpose.
  emit(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: .3, s2: o.s ?? .3, a: 1, g: 0, drag: 0, r: 1, gr: 1, b: 1, ...o }); }
  burst(n, f) { for (let i = 0; i < n; i++) this.emit(f(i)); }
  tick(dt, height) {
    if (height) this.mat.uniforms.uH.value = height;
    const L = this.list; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i]; q.t += dt;
      if (q.t >= q.life) continue;
      const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.floor !== undefined && q.y < q.floor) { q.y = q.floor; q.vy *= -.3; q.vx *= .5; q.vz *= .5; }
      const f = q.t / q.life, j = n * 3, m = n * 4;
      this.p[j] = q.x; this.p[j + 1] = q.y; this.p[j + 2] = q.z;
      this.c[m] = q.r; this.c[m + 1] = q.gr; this.c[m + 2] = q.b; this.c[m + 3] = q.a * (f < .12 ? f / .12 : 1 - (f - .12) / .88);
      this.s[n] = q.s + (q.s2 - q.s) * f;
      L[n++] = q;
    }
    L.length = n; this.geo.setDrawRange(0, n);
    for (const k of ['position', 'aC', 'aS']) this.geo.attributes[k].needsUpdate = true;
  }
}
export const rgb = c => { const k = new THREE.Color(c); return { r: k.r, gr: k.g, b: k.b }; };
