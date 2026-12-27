// The TV's picture: space first, then the inside of the ship (or a world) on top of it.
import * as THREE from 'three';
import { ENV, GL, ROOMU } from '../mats.js';
import { Sky } from '../space.js';
import { Stars } from '../fx.js';
import { Ship, SEATS, CUT } from '../ship.js';
import { Fittings, ROLES } from '../fittings.js';
import { Things } from '../things.js';
import { Person, Sprocket, SLOT_COLORS } from '../people.js';
import { Look, studio, skyEnv } from '../look.js';
import { Screens } from './screens.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const BRIDGE = { p: [0, 2.85, -31.6], l: [0, 2.95, -42], fov: 55 }, MAP = { fov: 38 };
// Where someone's hands go on each set of controls: [left raise, left out, right raise, right out]
const HANDS = {
  nav: (c, t) => [1.12 + Math.sin(t * 2.3) * .05, .1, c.pad >= 0 ? 1.28 : 1.1, -.16 + (c.pad % 2 || 0) * -.14],
  pilot: c => [1.16 + c.x * .24 - c.y * .1, .14 + c.x * .16, 1.16 - c.x * .24 - c.y * .1, -.14 + c.x * .16],
  gun: c => [c.fire ? 1.24 : 1.08, .16, 1.16 - c.y * .16, -.2 + c.x * .2],
  eng: c => [1.14, .12 + (c.lever ?? 0) * .2, c.shield ? .98 : 1.14, -.18],
};
export class Stage {
  constructor() {
    const canvas = document.getElementById('gl'), r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); GL.r = r; r.autoClear = false; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; this.look = new Look(r); ENV.uHot.value = 2.1;
    this.over = document.getElementById('over'); this.g2 = this.over.getContext('2d');
    // space
    this.space = new THREE.Scene(); this.eye = new THREE.PerspectiveCamera(55, 16 / 9, .5, 9000); this.sky = new Sky(r, 1024); this.stars = new Stars(1100); this.space.add(this.stars.mesh); this.sun = new THREE.DirectionalLight('#fff1da', 3.1); this.sun.position.set(.6, .45, .55); this.space.add(this.sun, new THREE.HemisphereLight('#a9c4ff', '#3a3a78', .8)); this.back = new THREE.DirectionalLight('#ffd0a0', 2.6); this.back.position.copy(SUN); this.space.add(this.back); this.star = sunSprite(); this.space.add(this.star);
    this.glare = new THREE.Color(0, 0, 0); this.speed = 60; this.warp = 0; this.tilt = { x: 0, y: 0, z: 0 }; this.setSky('home');
    // the ship
    this.inside = new THREE.Scene(); this.inside.environment = studio(r); this.inside.environmentIntensity = .75; this.cam = new THREE.PerspectiveCamera(55, 16 / 9, .2, 700); this.ship = new Ship({ cut: true }); this.fit = new Fittings(this.ship.group); this.inside.add(this.ship.group);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#8a8ab8', 1.1); this.key = new THREE.DirectionalLight('#fff4e2', 2); this.key.position.set(3, 8, 10); this.window = new THREE.DirectionalLight('#8fb4ff', 1); this.window.position.set(-3, 5, -60); this.inside.add(this.hemi, this.key, this.window); this.ambient = new THREE.Color('#1c2c52');
    this.screens = new Screens(this.inside); this.things = new Things(this.inside, { big: 2.5, smoothing: 16 }); this.focus = { x: 0, z: 0, s: 96 }; this.work = {}; this.bot = new Sprocket(); this.bot.root.position.set(5.2, 0, -34.4); this.bot.root.rotation.y = .6; this.inside.add(this.bot.root); this.botO = {}; this.sitting = [null, null, null, null];
    this.zoom = 0; this.shake = 0; this.jolt = 0; this.view = 'ship'; this.custom = null; this.t = 0; this.alert = 0; this.dim = 0; this.power = 1; this.at = { x: 0, y: 0 }; addEventListener('resize', () => this.size()); this.size();
  }
  // back to an ordinary quiet bridge between scenes
  reset() { this.custom = null; this.outside = null; this.alert = 0; this.dim = 0; this.look.mood(); this.power = 1; this.shake = 0; this.warp = 0; this.speed = 60; this.tilt = { x: 0, y: 0, z: 0 }; this.at = { x: 0, y: 0 }; this.cheer = 0; this.botO = {}; this.things.clear(); this.fit.coreWant = 1; this.zoomTo = 0; this.work = {}; this.watch = null; this.focus = { x: 0, z: 0, s: 96 }; this.turnTo = null; for (const l of Object.values(this.ship.tools)) for (const o of l) o.visible = true; }
  setSky(name) { if (name === this.skyName) return; this.skyName = name; this.space.background = this.sky.set(name); this.space.environment?.free(); this.space.environment = skyEnv(this.r, this.space.background); this.space.environmentIntensity = 1.6; }
  // how finely to draw: picture width, smooth edges, reach of the glow
  fine([wide, samples, levels]) { this.wide = wide; this.look.grade(samples, levels); this.size(); }
  // get the bridge and space ready while everyone is still at camp
  warm() { if (this.warmed || this.look.off) return; this.warmed = true; const r = this.r; r.setRenderTarget(this.look.main); try { for (const [s, c] of [[this.space, this.eye], [this.inside, this.cam]]) r.compileAsync(s, c).catch(() => {}); } finally { r.setRenderTarget(null); } }
  size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2, (this.wide || 2048) / w); this.w = w; this.h = h; this.d = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.look.size(w * d, h * d); this.over.width = w * d; this.over.height = h * d; for (const c of [this.eye, this.cam, this.custom?.cam]) if (c) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  // seats: [{ slot, look, cap }] by chair (null leaves the chair empty)
  seat(list) {
    list.forEach((s, i) => {
      let p = this.sitting[i]; if (!s) { if (p) { p.root.removeFromParent(); this.sitting[i] = null; } return; }
      if (!p) { p = this.sitting[i] = new Person(s.look, SLOT_COLORS[s.slot]); this.inside.add(p.root); } p.set(s.look, SLOT_COLORS[s.slot]); p.wear({ cap: s.cap }); p.slot = s.slot; p.root.position.set(SEATS[i].x, .6 - .5 * p.k, SEATS[i].z + .04);
    });
  }
  // map 0: behind the chairs, 1: the ship from above
  toMap(on, now) { this.zoomTo = on ? 1 : 0; if (now) this.zoom = this.zoomTo; }
  // people at their controls. work: { pilot: { x, y }, gun: { x, y, fire }, eng: { lever, shield }, nav: { pad } }
  crewTick(dt) {
    const w = this.work, t = this.t, F = this.fit; ROLES.forEach((r, i) => { const p = this.sitting[i]; if (!p) return; const c = { x: 0, y: 0, pad: -1, ...w[r] }; p.pose(dt, { sit: true, hands: HANDS[r](c, t), cheer: this.cheer > 0, look: (this.lookAt ?? 0) - (c.x || 0) * .18, tilt: -(this.tilt.z || 0) * .5 + Math.sin(t * 40 + i) * this.jolt * .08, nod: this.cheer > 0 ? -.2 : 0 }); });
    this.cheer = Math.max(0, (this.cheer || 0) - dt); const q = (r, ...k) => k.map(k => w[r]?.[k] ?? 0); F.controls({ pilot: q('pilot', 'x', 'y'), gun: q('gun', 'x', 'y'), eng: q('eng', 'lever', 'shield'), nav: [1, w.nav?.pad ?? -1] }, dt);
  }
  // the map camera moves in on the action and out again when the crew spreads out
  frame(dt) {
    const f = this.focus, P = []; for (const p of this.things.people) if (p?.seen) P.push([p.x, p.z]); for (const t of this.things.map.values()) if (!t.pet) P.push([t.tx ?? t.x, t.tz ?? t.z]);
    let x = 0, z = -1, s = 97; if (P.length && this.watch) { const X = P.map(p => p[0]), Z = P.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z); s = clamp(Math.max(d - c + 26, (b - a + 20) * 1.95), 50, 97); const k = clamp((97 - s) / 30, 0, 1); x = lerp(0, (a + b) / 2, k); z = lerp(-1, (c + d) / 2, k); }
    const k = this.zoom < .6 ? 9 : .9; f.x = damp(f.x, x, k, dt); f.z = damp(f.z, z, k, dt); f.s = damp(f.s, s, k * .9, dt); this.things.grow(lerp(1.75, 2.6, (f.s - 50) / 47)); const h = f.s * 1.012; return [[f.x - h * .385, h, f.z], [f.x + 2.2 * f.s / 97, 0, f.z]];
  }
  hit(k) { this.jolt = Math.max(this.jolt, k); }
  // something bright happens outside: light falls through the window
  flash(color, k) { this.glare.lerp(COL.set(color).multiplyScalar(2), Math.min(1, k)); }
  tick(dt) {
    this.t += dt; ENV.uT.value = this.t; const t = this.t; this.zoom = clamp(this.zoom + clamp((this.zoomTo ?? 0) - this.zoom, -dt / 2.6, dt / 2.6), 0, 1); ENV.uAlert.value = damp(ENV.uAlert.value, this.alert * (.55 + .45 * Math.sin(t * 2.6)), 6, dt); ENV.uPower.value = damp(ENV.uPower.value, this.power * (1 - .5 * this.dim * clamp(1 - this.zoom * 3, 0, 1)), 3.5, dt); ENV.uCore.value = this.fit.coreK; this.glare.multiplyScalar(Math.exp(-dt * 6)); ROOMU.uFlash.value.copy(this.ambient).add(this.glare).multiplyScalar(1 - clamp(this.zoom * 3, 0, 1)); this.window.color.copy(ROOMU.uFlash.value); this.window.intensity = 7;
    this.jolt = Math.max(0, this.jolt - dt * 2.2); if (this.zoom < .5 && (!this.custom || this.custom.space)) { this.crewTick(dt); this.screens.tick(dt); } this.stars.tick(dt, this.speed, this.warp); this.fit.tick(dt); this.ship.tick(dt, t); this.bot.tick(dt, this.botO);
    const z = smooth(0, 1, this.zoom), up = this.zoom > .02; this.ship.top.visible = this.zoom < .1; this.ship.hull.visible = this.zoom > .1; for (const f of this.ship.flames) f.visible = this.zoom > .1; ENV.uCut.value = this.zoom > .1 ? lerp(4, CUT - .01, smooth(.1, .75, this.zoom)) : 99;
    if (z !== this.zWas && !this.custom) { this.zWas = z; const m = (a, b) => lerp(a, b, z); this.look.mood({ glow: m(.8, .95), expo: m(1.05, .97), sat: m(1.1, 1.18), con: m(.25, .42), vig: m(.36, .52), lift: z > .5 ? '#0a0420' : '#02040c', tilt: z * .5, band: [.5, .26, .42] }); }
    const s = this.shake * .02 + this.jolt * this.jolt * .11, sx = (Math.sin(t * 43) + Math.sin(t * 71)) * s, sy = (Math.sin(t * 53) + Math.sin(t * 89)) * s, c = this.cam, e = z * z, [mp, ml] = this.frame(dt), L = (a, b) => a.map((v, i) => lerp(v, b[i], z)), P = L(BRIDGE.p, mp), Q = L(BRIDGE.l, ml); P[1] = lerp(BRIDGE.p[1], mp[1], e); P[0] = lerp(0, mp[0], e); P[2] = lerp(BRIDGE.p[2], mp[2], Math.sqrt(z));
    c.up.set(smooth(.2, .9, z), 1 - smooth(.2, .9, z), 0).normalize(); const k = 1 + z * 9; c.position.set(P[0] + sx * k, P[1] + sy * k, P[2]); c.lookAt(Q[0] + sx * .6, Q[1] + sy * .6, Q[2]); c.fov = lerp(BRIDGE.fov, MAP.fov * Math.max(1, (16 / 9) / c.aspect), z); c.updateProjectionMatrix();
    const T = this.tilt, y = this.eye; if (up) { y.position.set(0, 0, 0); y.quaternion.copy(c.quaternion); y.fov = c.fov; } else { y.position.set(this.at.x + sx * 2, this.at.y + sy * 2, 0); y.rotation.set(T.x - .02 + sy * .3, T.y + sx * .3, T.z, 'YXZ'); y.fov = BRIDGE.fov; } y.updateProjectionMatrix();
    this.things.tick(dt, this.h * this.d); this.custom?.tick?.(dt);
  }
  // outside: { scene, at, turn } is somewhere nearer than space, seen through the windows
  draw() {
    const r = this.r, L = this.look, c = this.custom, E = this.eye, O = this.outside, back = O ? O.scene : this.space; if (L.off) { r.setRenderTarget(null); r.clear(); } else L.begin();
    if (c) { if (c.space) { E.position.set(0, 0, 0); E.quaternion.copy(c.cam.quaternion); E.fov = c.cam.fov; E.updateProjectionMatrix(); if (O) this.goTo(O); r.render(back, E); r.clearDepth(); } r.render(c.scene, c.cam); }
    else { if (O) { V.copy(E.position); QU.copy(E.quaternion); this.goTo(O); } r.render(back, E); r.clearDepth(); r.render(this.inside, this.cam); if (O) { E.position.copy(V); E.quaternion.copy(QU); } }
    if (!L.off) L.end({ time: this.t, jolt: this.jolt });
  }
  goTo(O) { const E = this.eye; E.position.applyQuaternion(O.turn).add(O.at); E.quaternion.premultiply(O.turn); }
  // where a point in space lands on the screen, in overlay pixels
  project(v) { V.copy(v).project(this.eye); return [(V.x * .5 + .5) * this.over.width, (.5 - V.y * .5) * this.over.height, V.z < 1]; }
}
const V = new THREE.Vector3(), QU = new THREE.Quaternion(), COL = new THREE.Color(), SUN = new THREE.Vector3(-.43, .1, -.9).normalize();
// a small hot sun with long thin rays
function sunSprite() { const u = { c: { value: new THREE.Color('#ffcf9a') }, uHot: ENV.uHot, uT: ENV.uT }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 q;void main(){q=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*3400.;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 q;uniform vec3 c;uniform float uHot,uT;void main(){float r=length(q),g=max(0.,1.-r),a=atan(q.y,q.x);float ray=pow(max(0.,1.-abs(q.y)*44.),2.)*pow(max(0.,1.-abs(q.x)),3.)*.7+pow(max(0.,1.-abs(q.x)*60.),2.)*pow(max(0.,1.-abs(q.y)*2.4),3.)*.4;float sp=pow(.5+.5*sin(a*7.+uT*.05)*sin(a*11.-uT*.07),3.)*pow(g,7.)*.5;gl_FragColor=vec4((c*(pow(g,9.)*.55+ray+sp+exp(-r*42.)*1.6)+vec3(1.,.95,.88)*smoothstep(.034,.024,r)*3.)*uHot*.7,1.);}' })); m.frustumCulled = false; m.renderOrder = -4; m.position.copy(SUN).multiplyScalar(8000); return m; }
export { ROLES };
