// A picture of the Milky Way, seen from far above: a bar of old yellow stars, blue arms winding out of it, dark dust and pink clouds.
import * as THREE from 'three';
import { tex, halo } from '../mats.js';
import { TAU } from '../util.js';

export const SIZE = 100;                       // from the middle to the edge
export const HOME = { x: 18, z: 48 };          // where the Sun is
const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let pic;
// where an arm is, r from 0 (middle) to 1 (edge)
const arm = (k, r) => k * TAU / 4 + Math.log(Math.max(.02, r) / .16) / Math.tan(.24) + .5;
function paint(c, W) {
  const R = rnd(7), gauss = () => (R() + R() + R() - 1.5) / 1.5, H = W / 2, at = (r, a) => [H + Math.cos(a) * r * H, H + Math.sin(a) * r * H];
  const blob = (x, y, r, color, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  c.fillStyle = '#000'; c.fillRect(0, 0, W, W); c.globalCompositeOperation = 'lighter';
  blob(H, H, H * .98, '#3a4a86', .62); blob(H, H, H * .62, '#8a6f78', .55); blob(H, H, H * .36, '#c79a72', .4);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 520; i++) { const r = .13 + .8 * Math.pow(R(), .85), [x, y] = at(r + gauss() * .07, arm(k, r) + gauss() * .26), main = k % 2 ? .6 : 1; blob(x, y, W * (.02 + R() * .05), r < .32 ? '#c2a294' : r < .55 ? '#8f98c8' : '#5f83dc', .12 * main * (1.15 - r * .8)); }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 34; i++) { const r = .24 + .56 * R(), [x, y] = at(r + gauss() * .03, arm(k, r) + gauss() * .09); blob(x, y, W * (.003 + R() * .006), '#ff7aa8', .42); }
  // dust: dark lanes on the inside of every arm
  c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 4; k++) for (let i = 0; i < 620; i++) { const r = .16 + .6 * R(), [x, y] = at(r - .025 + gauss() * .016, arm(k, r) + .2 + gauss() * .1); blob(x, y, W * (.004 + R() * .013), '#120a08', .2); }
  c.globalCompositeOperation = 'lighter'; const dot = (x, y, s, color, a) => { c.globalAlpha = a; c.fillStyle = color; c.fillRect(x, y, s, s); }, COOL = ['#cfe0ff', '#9fbcff', '#ffffff', '#ffe9c8'], px = W / 1536;
  for (let i = 0; i < 26000; i++) { const k = R() * 4 | 0, r = .14 + .84 * Math.pow(R(), .75), [x, y] = at(r + gauss() * .05, arm(k, r) + gauss() * .34); dot(x, y, px * (R() < .05 ? 2.6 : 1.3), COOL[R() * 4 | 0], .2 + R() * .55); }
  for (let i = 0; i < 9000; i++) { const [x, y] = at(Math.sqrt(R()) * .96, R() * TAU); dot(x, y, px * 1.2, COOL[R() * 4 | 0], .12 + R() * .3); }
  // the bar in the middle
  c.save(); c.translate(H, H); c.rotate(.5); c.scale(1.9, 1); c.translate(-H, -H); blob(H, H, H * .15, '#ffc98a', .55); blob(H, H, H * .085, '#ffe6bd', .6); c.restore(); blob(H, H, H * .22, '#c98a5a', .45); blob(H, H, H * .05, '#fff6e6', .7);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
export class Galaxy {
  constructor() {
    this.root = new THREE.Group(); pic ||= tex(1536, 1536, paint, { aniso: 8 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 2, SIZE * 2), new THREE.MeshBasicMaterial({ map: pic, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false })); m.rotation.x = -Math.PI / 2; this.root.add(m);
    this.home = halo('#8dffb0', 7, { opacity: .9 }); this.home.position.set(HOME.x, .5, HOME.z); this.root.add(this.home); this.t = 0;
  }
  tick(dt) { this.t += dt; this.home.scale.setScalar(6 + Math.sin(this.t * 4) * 1.6); }
}
