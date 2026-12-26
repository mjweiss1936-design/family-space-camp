// The parts of the ship that move: chairs, the four sets of controls, the resource tubes and the core.
import * as THREE from 'three';
import { Geo, mix } from './geo.js';
import { lit, glow, halo } from './mats.js';
import { crewMat, shardGeo } from './people.js';
import { SEATS, TUBES, CORE } from './ship.js';
import { damp, clamp, TAU } from './util.js';

export const ROLES = ['nav', 'pilot', 'gun', 'eng'];   // chairs from left to right
export const ROLE = { pilot: { name: 'Pilot', icon: '🕹️' }, gun: { name: 'Gunner', icon: '🎯' }, eng: { name: 'Engineer', icon: '🛡️' }, nav: { name: 'Navigator', icon: '📡' } };
export const RESOURCES = [
  { id: 'water', name: 'Fresh water', color: '#3fb6ff', icon: '💧' }, { id: 'seeds', name: 'Mana seeds', color: '#7be04a', icon: '🌱' },
  { id: 'crystal', name: 'Fusion crystals', color: '#ff74d4', icon: '🔮' }, { id: 'serum', name: 'Core reactor serum', color: '#ffa53a', icon: '🧪' },
  { id: 'dark', name: 'Dark matter', color: '#9a6bff', icon: '🌑' },
];
const mesh = (f, m = crewMat()) => { const g = new Geo(); f(g); return new THREE.Mesh(g.build(), m); };
const TOP = .9, TZ = -37.29;

export class Fittings {
  constructor(to) {
    this.root = new THREE.Group(); to.add(this.root); this.t = 0; const G = glow({ fade: .25 }), D = '#2b3250', W = '#f3f6fc', S = '#aab6da';
    // chairs, seen mostly from behind
    this.chairs = SEATS.map(({ x, z }, i) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.add(mesh(g => { g.cyl(.07, .07, .36, S, { y: .26 }, 12).cyl(.34, .4, .08, D, { y: .12 }, 20).rbox(.66, .14, .6, .06, '#ff8a3d', { y: .47, z: .02 }).rbox(.62, .5, .14, .07, '#ff8a3d', { y: .76, z: .33, rx: .08 }).rbox(.44, .34, .05, .025, '#ffb070', { y: .77, z: .41, rx: .08 }); for (const s of [-1, 1]) g.rbox(.09, .07, .42, .03, W, { x: s * .37, y: .7, z: .06 }).cyl(.025, .025, .22, S, { x: s * .37, y: .58, z: .12 }, 8); })); this.root.add(c); return c; });
    // controls, one set per chair
    const put = (i, dx, o, y = TOP) => { o.position.set(SEATS[i].x + dx, y, TZ); this.root.add(o); return o; };
    this.radar = put(0, -.28, mesh(g => g.cyl(.27, .3, .07, S, { y: .02 }, 28))); this.scope = put(0, -.28, mesh(g => { g.cyl(.24, .24, .02, '#0c3f46', {}, 28).ring(.16, .006, '#5dffd0', { y: .012, rx: Math.PI / 2 }, 24).ring(.08, .006, '#5dffd0', { y: .012, rx: Math.PI / 2 }, 20).box(.012, .006, .22, '#5dffd0', { y: .014, z: -.11 }); }, G), TOP + .065);
    this.pads = ['#ff5d5d', '#3fb8ff', '#6fdc4a', '#ffc62e'].map((c, k) => put(0, .2 + (k % 2) * .24, mesh(g => g.rbox(.19, .08, .19, .03, c), G), TOP + .04)); this.pads.forEach((p, k) => p.position.z += k < 2 ? -.12 : .13);
    this.yoke = put(1, 0, new THREE.Group()); this.yoke.add(mesh(g => { g.cyl(.05, .07, .26, S, { y: .1, z: .02, rx: .5 }, 12).rbox(.62, .07, .07, .03, D, { y: .24, z: .1 }); for (const s of [-1, 1]) g.cap(.045, .15, '#ff5d5d', { x: s * .31, y: .31, z: .1 }, 10); g.ball(.055, '#ffcf4a', { y: .25, z: .14, sz: .5 }, 10); }));
    put(2, .22, mesh(g => g.cyl(.12, .16, .06, S, { y: .02 }, 18))); this.stick = put(2, .22, mesh(g => g.cyl(.028, .034, .26, D, { y: .14 }, 10).cap(.055, .09, '#ff5d5d', { y: .31 }, 12).box(.03, .05, .04, '#ffcf4a', { y: .33, z: -.06 })));
    put(2, -.26, mesh(g => g.rbox(.36, .26, .1, .04, S, { y: .16, rx: .3 }))); put(2, -.26, mesh(g => { g.box(.3, .2, .02, '#3a0d16', { y: .17, z: .055, rx: .3 }).ring(.06, .008, '#ff6b5d', { y: .17, z: .07, rx: .3 }, 18).box(.16, .008, .01, '#ff6b5d', { y: .17, z: .07, rx: .3 }).box(.008, .14, .01, '#ff6b5d', { y: .17, z: .07, rx: .3 }); }, G));
    this.lever = put(3, -.3, new THREE.Group()); this.lever.add(mesh(g => g.cyl(.025, .025, .32, S, { y: .16 }, 10).ball(.065, '#6fdc4a', { y: .34 }, 14))); put(3, -.3, mesh(g => g.rbox(.44, .05, .16, .02, D, { y: .02 })));
    put(3, .24, mesh(g => g.cyl(.2, .22, .07, D, { y: .02 }, 24))); this.shield = put(3, .24, mesh(g => g.dome(.165, '#ffcf2e', {}, 22), G), TOP + .05);
    // tubes
    const glass = new THREE.MeshLambertMaterial({ color: '#d8f0ff', transparent: true, opacity: .16, depthWrite: false, emissive: '#7ab8e8', emissiveIntensity: .3 });
    this.tubes = TUBES.map(({ x, z }, i) => {
      const r = RESOURCES[i], g = new THREE.Group(); g.position.set(x, 0, z); this.root.add(g);
      g.add(mesh(g => { g.cyl(.4, .48, .42, W, { y: .21 }, 26).cyl(.42, .42, .1, r.color, { y: .36 }, 26).cyl(.4, .34, .3, W, { y: 4.72 }, 26).cyl(.42, .42, .08, r.color, { y: 4.6 }, 26).cyl(.1, .1, 1.7, S, { y: 5.6 }, 10); }));
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, 1, 24).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: .85 })); fill.position.y = .44; fill.scale.y = .001; g.add(fill);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .05, 24), new THREE.MeshBasicMaterial({ color: mix(r.color, '#ffffff', .55) })); g.add(top);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 4.12, 26, 1, true), glass); pipe.position.y = 2.5; pipe.renderOrder = 3; g.add(pipe);
      const h = halo(r.color, 3.2, { opacity: 0 }); h.position.y = 1; g.add(h);
      const bub = Array.from({ length: 5 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), top.material); g.add(b); return { b, u: Math.random(), a: Math.random() * TAU }; });
      return { g, fill, top, h, bub, v: 0, want: 0 };
    });
    // the core: one big crystal grown from the pieces
    this.core = new THREE.Group(); this.core.position.set(CORE.x, 1.65, CORE.z); this.root.add(this.core); const m = glow();
    this.crystals = Array.from({ length: 9 }, (_, i) => { const o = new THREE.Mesh(shardGeo(), m), a = i * 2.4, k = i ? 1.7 + (i % 3) * .35 : 3.3; o.position.set(i ? Math.cos(a) * .42 : 0, i ? ((i % 4) - 1.5) * .22 : 0, i ? Math.sin(a) * .42 : 0); o.rotation.set(i ? Math.sin(a) * .5 : 0, a, i ? -Math.cos(a) * .5 : 0); o.userData.k = k; this.core.add(o); return o; });
    this.coreGlow = halo('#4fb4ff', 7, { opacity: .8 }); this.core.add(this.coreGlow); this.coreK = 1; this.coreWant = 1;
  }
  fill(i, v, now) { this.tubes[i].want = v; if (now) this.tubes[i].v = v; }
  // move the controls: pilot [x, y], gun [x, y, firing], eng [lever -1..1, pressed], nav [spinning, pad]
  controls(c, dt) {
    const k = 1 - Math.exp(-18 * dt), to = (o, p, v) => { o[p] += (v - o[p]) * k; };
    if (c.pilot) { to(this.yoke.rotation, 'z', -c.pilot[0] * .75); to(this.yoke.rotation, 'x', c.pilot[1] * .3); }
    if (c.gun) { to(this.stick.rotation, 'z', -c.gun[0] * .5); to(this.stick.rotation, 'x', c.gun[1] * .45); }
    if (c.eng) { to(this.lever.rotation, 'z', -c.eng[0] * .62); to(this.shield.scale, 'y', c.eng[1] ? .35 : 1); }
    if (c.nav) { this.scope.rotation.y -= dt * 2.2; this.pads.forEach((p, i) => to(p.scale, 'y', c.nav[1] === i ? .4 : 1)); }
  }
  tick(dt) {
    this.t += dt; const t = this.t;
    for (const u of this.tubes) { u.v = damp(u.v, u.want, 2.2, dt); const h = Math.max(.001, u.v * 4.06), on = u.v > .01; u.fill.scale.y = h; u.fill.visible = u.top.visible = on; u.top.position.y = .44 + h + Math.sin(t * 3) * .015; u.h.position.y = .5 + h / 2; u.h.material.opacity = on ? .4 + Math.sin(t * 2.2) * .08 : 0; u.h.scale.set(2.6, 2 + h * 1.2, 1); for (const b of u.bub) { b.b.visible = on; b.u = (b.u + dt * .3) % 1; b.b.position.set(Math.cos(b.a) * .18, .5 + b.u * h, Math.sin(b.a) * .18); } }
    this.coreK = damp(this.coreK, this.coreWant, 4, dt); const c = this.coreK; this.core.rotation.y = t * (.3 + c * .5); this.core.position.y = 1.65 + Math.sin(t * 1.5) * .06; this.crystals.forEach((o, i) => o.scale.setScalar(Math.max(.001, o.userData.k * clamp(c * this.crystals.length - i + (i ? 0 : .35), 0, 1)))); this.coreGlow.material.opacity = .15 + c * .65 + Math.sin(t * 3) * .05 * c; this.coreGlow.scale.setScalar(2 + c * 5);
  }
}
