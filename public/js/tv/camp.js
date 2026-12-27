// The space camp field at dusk: where everyone gathers, and where the "cardboard" ship takes off.
import * as THREE from 'three';
import { Geo, mix } from '../geo.js';
import { lit, glow, halo, shadow, tex, rgb } from '../mats.js';
import { Particles } from '../fx.js';
import { shipModel } from '../space.js';
import { Person, Sprocket, SLOT_COLORS, star } from '../people.js';
import { rng, noise2, clamp, lerp, damp, smooth, TAU, hyp } from '../util.js';

export const SPOTS = [[-2.7, 0], [-.9, -.35], [.9, -.35], [2.7, 0]];
export class Camp {
  constructor(aspect) {
    const S = this.scene = new THREE.Scene(), r = rng(12), n = noise2(4); this.cam = new THREE.PerspectiveCamera(34, aspect, .3, 3000); this.t = 0; this.people = [null, null, null, null];
    // sky: dusk behind the hills, stars above
    S.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u = { t: { value: 0 }, up: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform float t,up;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(vec3(1.,.42,.25),vec3(.62,.16,.5),smoothstep(-.02,.12,y));c=mix(c,vec3(.13,.09,.38),smoothstep(.08,.32,y));c=mix(c,vec3(.02,.03,.13),smoothstep(.25,.75,y));c=mix(c,vec3(.01,.015,.06),up*smoothstep(-.3,.2,y));
vec3 z=v*130.,f=floor(z);float q=h(f);c+=step(.985,q)*smoothstep(.32,.05,length(z-f-.5))*(.5+.5*sin(t*2.+q*900.))*smoothstep(.05,.3,y+up)*vec3(.9,.95,1.);z=v*300.;f=floor(z);q=h(f+4.);c+=step(.985,q)*smoothstep(.45,.1,length(z-f-.5))*.4*smoothstep(.1,.4,y+up);
float m=distance(v,normalize(vec3(-.55,.36,-.75)));c=mix(c,vec3(1.,.96,.84)*(.92+.08*h(floor(v*90.))),smoothstep(.052,.049,m));c+=vec3(.5,.4,.45)*exp(-m*9.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })));
    S.add(new THREE.HemisphereLight('#c9c4ff', '#4a5a4a', 2)); const key = new THREE.DirectionalLight('#ffd0a0', 2.3); key.position.set(4, 5, 7); S.add(key); const rim = new THREE.DirectionalLight('#8f8fff', 1.6); rim.position.set(-5, 4, -6); S.add(rim); S.fog = new THREE.Fog('#54306e', 160, 900);
    // ground, hills, trees
    const hill = (x, z) => { const d = hyp(x, z + 40); return clamp((d - 95) / 60, 0, 1) * (10 + n(x * .02, z * .02) * 9) + n(x * .11, z * .11) * .12; };
    const g = new THREE.PlaneGeometry(700, 700, 110, 110).rotateX(-Math.PI / 2), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i) - 120, y = hill(x, z); P.setXYZ(i, x, y, z); const c = mix('#58a852', '#3a8a5e', clamp(.5 + n(x * .05, z * .05) * .6 + y * .03, 0, 1)); C.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); S.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const w = new Geo(), l = new Geo(), tree = (x, z, k) => { const y = hill(x, z); w.cyl(.35 * k, .5 * k, 2 * k, '#5a3a2a', { x, y: y + 1 * k, z }, 7); for (let i = 0; i < 4; i++) w.cone((2.5 - i * .5) * k, 2.7 * k, mix('#1f6a4a', '#3a9a5a', i / 4), { x, y: y + (2.6 + i * 1.45) * k, z }, 9); };
    for (let i = 0; i < 90; i++) { const a = -Math.PI * r(), d = 105 + r() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d - 10; tree(x, z, 1.6 + r() * 2); } for (const [x, z, k] of [[-15, -9, 1], [-18, -15, 1.4], [16, -8, 1.1], [19, -16, 1.5], [-23, -8, 1.2], [24, -7, 1.3]]) tree(x, z, k);
    // tents, sign, campfire, string lights
    const tent = (x, z, ry, c) => w.at(x, 0, z, ry, w => { for (const s of [-1, 1]) w.quad([s * 2.3, 0, 2.2], [s * 2.3, 0, -2.2], [0, 2.6, -2.2], [0, 2.6, 2.2], c).quad([s * 2.3, 0, -2.2], [s * 2.3, 0, 2.2], [0, 2.6, 2.2], [0, 2.6, -2.2], mix(c, '#000000', .3)); w.quad([-2.3, 0, -2.1], [2.3, 0, -2.1], [0, 2.6, -2.1], [0, 2.6, -2.1], mix(c, '#000000', .4)); for (const s of [-1, 1]) w.quad([s * 2.3, 0, 2.15], [s * .5, 0, 2.15], [0, 2.6, 2.15], [0, 2.6, 2.15], mix(c, '#ffffff', .2)).quad([s * .5, 0, 2.15], [s * 2.3, 0, 2.15], [0, 2.6, 2.15], [0, 2.6, 2.15], mix(c, '#ffffff', .2)); l.at(x, 0, z, ry, l => l.quad([-.6, 0, 2], [.6, 0, 2], [0, 2.4, 2], [0, 2.4, 2], '#ffd27a')); });
    tent(-8.6, -7, .5, '#ff7a4a'); tent(-12.6, -3.2, .9, '#4ab8d8'); tent(9.4, -7.4, -.5, '#ffc93c'); tent(13, -3, -.95, '#9a6bff');
    w.at(-5.35, 0, -.9, .3, w => { for (const s of [-1, 1]) w.cyl(.06, .07, 1.5, '#8a5a3a', { x: s * .85, y: .75 }, 9); w.rbox(2.3, .85, .12, .05, '#24408f', { y: 1.25 }); star(w, .22, '#ffcf4a', { x: -1.02, y: 1.66, z: .09 }, .04); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.4), new THREE.MeshBasicMaterial({ transparent: true, map: tex(860, 280, (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffcf4a'; g.font = '900 132px ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",system-ui'; g.fillText('SPACE CAMP', w / 2, 104, 780); g.fillStyle = '#fff'; g.font = '700 58px ui-rounded,"SF Pro Rounded",system-ui'; g.fillText('100% pretend rockets', w / 2, 216, 780); }) })); sign.scale.setScalar(.49); sign.position.set(-5.35 + Math.sin(.3) * .07, 1.25, -.9 + Math.cos(.3) * .07); sign.rotation.y = .3; S.add(sign);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; w.ball(.24, i % 2 ? '#8a8fa8' : '#a9adc4', { x: 5.6 + Math.cos(a) * .95, y: .12, z: -3.2 + Math.sin(a) * .95 }, 8); } for (let i = 0; i < 3; i++) w.cyl(.11, .12, 1.5, '#6a4028', { x: 5.6, y: .2, z: -3.2, rz: Math.PI / 2, ry: i * 1.05 }, 8);
    const F = new Geo(true); for (const [q, h, c, x, z] of [[.55, 1.6, '#ff4a1f', 0, 0], [.38, 1.2, '#ff9a24', .05, .05], [.22, .8, '#ffe66b', 0, .08]]) F.lathe([[0, 0], [q * .8, h * .08], [q, h * .26], [q * .6, h * .56], [0, h]], c, { x, z, wig: (a, b) => [.2, .12, clamp(b / h, 0, 1), x * 9] }, 9); this.fire = new THREE.Mesh(F.build(), glow({ wiggle: 1.5, speed: 10 })); this.fire.position.set(5.6, .15, -3.2); this.fh = halo('#ff8a3a', 9, { opacity: .5 }); this.fh.position.set(5.6, 1, -3); S.add(this.fire, this.fh);
    const posts = [[-10.4, .6], [-6.6, -8.5], [6.9, -8.5], [10.6, .4]]; for (const [x, z] of posts) w.cyl(.08, .1, 5, '#8a5a3a', { x, y: 2.5, z }, 8); for (let i = 0; i < 3; i++) for (let k = 0; k <= 12; k++) { const u = k / 12, a = posts[i], b = posts[i + 1], x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), y = 4.9 - Math.sin(u * Math.PI) * .9; l.ball(.095, ['#ffd36a', '#ff8a8a', '#8ad8ff', '#9aff9a'][(k + i) % 4], { x, y, z }, 7); if (k < 12) { const u2 = (k + 1) / 12, x2 = lerp(a[0], b[0], u2), z2 = lerp(a[1], b[1], u2), y2 = 4.9 - Math.sin(u2 * Math.PI) * .9, L = hyp(x2 - x, z2 - z, y2 - y); w.at((x + x2) / 2, (y + y2) / 2 + .09, (z + z2) / 2, Math.atan2(x2 - x, z2 - z), w => w.box(.02, .02, L, '#2a2a3a', { rx: -Math.asin((y2 - y) / L) })); } }
    // the launch pad
    w.cyl(62, 64, 1.1, '#8a90ae', { y: .4, z: -122 }, 48).cyl(46, 46, .2, '#767ca0', { y: 1.02, z: -122 }, 48); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; l.ball(.8, i % 2 ? '#ffd36a' : '#ff6a5a', { x: Math.cos(a) * 58, y: 1.4, z: -122 + Math.sin(a) * 58 }, 7); }
    S.add(new THREE.Mesh(w.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), new THREE.Mesh(l.build(), glow()));
    this.ship = shipModel(); this.ship.position.set(4, 17.3, -122); this.ship.rotation.y = 2.25; for (const q of this.ship.legs) { q.visible = true; q.scale.y = 1; } this.ship.thrust(0, 0); S.add(this.ship);
    this.bot = new Sprocket(); this.bot.root.position.set(4.5, 0, .6); this.bot.root.rotation.y = Math.PI - .45; this.bot.root.scale.setScalar(1.15); S.add(this.bot.root); const bs = shadow(.5); bs.position.set(4.5, .03, .6); S.add(bs); this.botO = {};
    this.smoke = new Particles(700, false); this.spark = new Particles(300); S.add(this.smoke.mesh, this.spark.mesh); this.lift = 0; this.shake = 0; this.pose(0);
  }
  // roster: [{ look, cap, ready }] by slot
  crew(list) {
    list.forEach((c, i) => {
      let p = this.people[i]; if (!c) { if (p) { this.scene.remove(p.root, p.sh); this.people[i] = null; } return; }
      if (!p) { p = this.people[i] = new Person(c.look, SLOT_COLORS[i]); p.root.position.set(SPOTS[i][0], 0, SPOTS[i][1]); p.root.rotation.y = Math.PI - SPOTS[i][0] * .05; p.sh = shadow(.45); p.sh.position.set(SPOTS[i][0], .03, SPOTS[i][1]); p.pop = 0; this.scene.add(p.root, p.sh); }
      if (p.key && JSON.stringify(c.look) !== p.was) p.pop = .55; p.was = JSON.stringify(c.look); p.set(c.look, SLOT_COLORS[i]); p.wear({ cap: !!c.cap }); p.ready = c.ready; p.wave = c.wave;
    });
  }
  // the camera: 0 with the crew, 1 watching the ship go
  pose(k) { const c = this.cam; c.position.set(lerp(0, -6, k), lerp(1.95, 2.1, k), lerp(11.4, 16, k)); this.look ||= new THREE.Vector3(); this.look.set(lerp(0, 4, k), lerp(2.25, 15 + this.lift * .8, k), lerp(0, -122, k)); c.lookAt(this.look); c.fov = lerp(34, 42, k); c.updateProjectionMatrix(); }
  tick(dt) {
    this.t += dt; const t = this.t; this.u.t.value = t; this.fh.material.opacity = .42 + Math.sin(t * 13) * .05 + Math.sin(t * 7.3) * .05; this.bot.tick(dt, this.botO);
    if (Math.random() < dt * 9) this.spark.emit({ x: 5.6 + (Math.random() - .5) * .6, y: 1, z: -3.2, vx: (Math.random() - .5) * .8, vy: 1.6 + Math.random(), life: 1.6, s: .09, s2: .02, ...rgb('#ffb23a') });
    for (const p of this.people) if (p) { p.pop = damp(p.pop, 1, 9, dt); const k = p.pop, s = p.k * (k + Math.sin(k * Math.PI) * .18); p.root.scale.set(s, s * (1 + (1 - k) * .4), s); p.pose(dt, { cheer: p.ready && !p.wave, wave: p.wave, look: Math.sin(t * .7 + p.root.position.x) * .3 }); }
    if (this.shake) { const s = this.shake; this.cam.position.x += Math.sin(t * 47) * .05 * s; this.cam.position.y += Math.sin(t * 61) * .05 * s; }
    this.smoke.tick(dt, innerHeight * Math.min(2, devicePixelRatio)); this.spark.tick(dt, innerHeight * Math.min(2, devicePixelRatio));
  }
  // engines blasting on the pad
  blast(dt, k) { if (k <= 0) return; const s = this.ship.position; for (let n = dt * 90 * k; n > 0; n--) if (Math.random() < n) { const a = Math.random() * TAU, v = 14 + Math.random() * 20; this.smoke.emit({ x: s.x + Math.cos(a) * 14, y: 2, z: s.z + Math.sin(a) * 14, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 5, drag: .7, life: 2.6, s: 10, s2: 30, a: .5, ...rgb(Math.random() < .3 ? '#ffb27a' : '#c9bcd8') }); } }
}
