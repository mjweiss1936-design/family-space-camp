// Junior Astronaut Training: a course through the space camp, from the lawn to the gate of the ship. The TV and the phones both walk here.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { lit, glow, tex, shadow } from './mats.js';
import { star } from './people.js';
import { damp, hyp, clamp } from './util.js';

// One long list, always onward to the ship: [kind, x, z, lesson]
export const COURSE = [
  ['star', 0, 21, 0], ['star', 0, 17, 0], ['star', 0, 13, 0],
  ['find', -6, 12, 1], ['find', 6, 13, 1], ['find', 1, 20, 1], ['star', -3, 8.5, 1], ['star', 3, 4.5, 1], ['star', 0, 1, 1],
  ['hop', 1.5, -4, 2], ['hop', 1.5, -9, 2], ['hop', 1.5, -14, 2],
  ['pop', -4, -29, 3], ['pop', 7, -29, 3], ['pop', 1.5, -33, 3],
  ['end', 1.5, -41, 4],
];
export const LESSONS = [['👈', 'Walk'], ['👀', 'Look around'], ['⬆', 'Jump'], ['🫧', 'Bubbles'], ['🚀', 'To the ship']];
const SAY = { star: ['⭐', 'Get the star', '#ffd23f'], find: ['👀', 'Turn and find the alien', '#ff8ad8'], hop: ['⬆', 'Jump for the star', '#3fb8ff'], pop: ['🫧', 'Bubble the alien', '#52e0ff'], end: ['🚀', 'Go to the ship', '#8dff7a'] };
const SOLID = [[-5.35, -.9, 1.2], [6, -4.8, 1.5], [-7.1, -4.4, .5], [9.2, -3.9, .5], [-6.4, -9.4, .2], [6.9, -9.8, .2], [8.7, -8, 1.1], [-5.4, 16.5, 1.3], [-1.9, -41, .4], [4.9, -41, .4]], HOPS = COURSE.filter(c => c[0] === 'hop'), FENCE = -18.5;

// three painted aliens on boards
const art = i => tex(256, 340, (g, w, h) => {
  g.clearRect(0, 0, w, h); const c = ['#a56bff', '#ff7a5a', '#3fd0b0'][i], eye = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#141030'; g.beginPath(); g.arc(x + r * .15, y + r * .1, r * .5, 0, 7); g.fill(); }; g.lineJoin = g.lineCap = 'round'; g.fillStyle = c; g.strokeStyle = '#f4ecd8';
  const shape = f => { g.beginPath(); f(); g.lineWidth = 20; g.stroke(); g.fill(); };
  if (i === 0) { for (const pass of [30, 16]) { g.strokeStyle = pass === 30 ? '#f4ecd8' : c; g.lineWidth = pass; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(60 + k * 34, 150); g.quadraticCurveTo(40 + k * 40, 230, 62 + k * 33, 318); g.stroke(); } } g.strokeStyle = '#f4ecd8'; shape(() => { g.moveTo(24, 170); g.bezierCurveTo(10, 0, 246, 0, 232, 170); g.closePath(); }); eye(92, 104, 27); eye(164, 104, 27); }
  else if (i === 1) { shape(() => g.ellipse(128, 210, 88, 66, 0, 0, 7)); for (const s of [-1, 1]) { shape(() => g.ellipse(128 + s * 84, 104, 30, 42, s * .4, 0, 7)); shape(() => g.rect(128 + s * 50 - 7, 270, 14, 56)); eye(128 + s * 34, 150, 25); } }
  else { shape(() => { g.moveTo(128, 20); g.bezierCurveTo(260, 90, 250, 300, 128, 326); g.bezierCurveTo(6, 300, -4, 90, 128, 20); }); eye(128, 138, 46); }
  g.strokeStyle = '#141030'; g.lineWidth = 7; g.beginPath(); g.arc(128, i === 2 ? 210 : i ? 214 : 138, 24, .3, 2.84); g.stroke();
});
export class Yard {
  constructor(camp) {
    this.camp = camp; this.root = new THREE.Group(); camp.scene.add(this.root); this.t = 0; this.n = [0]; const w = new Geo(), l = new Geo(), W = '#f1f3f6', O = '#ff8a3d';
    for (const [, x, z] of HOPS) { w.rbox(3.6, .16, .22, .04, W, { x, y: .4, z }); for (let i = 0; i < 6; i++) w.box(.3, .165, .225, O, { x: x - 1.5 + i * .6, y: .4, z }); for (const s of [-1, 1]) w.rbox(.12, .5, .5, .03, '#59636b', { x: x + s * 1.75, y: .25, z }); }
    for (const s of [-1, 1]) { w.cyl(.16, .2, 4.4, '#59636b', { x: 1.5 + s * 3.4, y: 2.2, z: -41 }, 14); for (let i = 0; i < 7; i++) l.ball(.11, i % 2 ? '#8dff7a' : '#ffd23f', { x: 1.5 + s * 3.4, y: .5 + i * .6, z: -40.8 }, 10); w.cyl(.05, .05, 1.2, '#8d959b', { x: -5.4 + s, y: .6, z: 16.5 }, 8); }
    const solid = new THREE.Mesh(w.build(), lit()); solid.castShadow = solid.receiveShadow = true; this.root.add(solid, new THREE.Mesh(l.build(), glow({ hot: 1.4 })));
    this.board('JUNIOR ASTRONAUT', 'TRAINING', 2.6, 1.2, -5.4, 1.5, 16.6, .35, '#2a4c9c'); this.board('SPACE CADETS', 'THIS WAY', 6.6, 1.2, 1.5, 4.3, -41, 0, '#1f3a34');
    const S = new Geo(); star(S, .42, '#ffcf3a', {}, .16); const sg = S.build(), sm = glow({ hot: .75 }), arts = [0, 1, 2].map(i => new THREE.MeshStandardMaterial({ map: art(i), alphaTest: .5, roughness: .8, side: THREE.DoubleSide }));
    this.props = COURSE.map(([k, x, z], i) => {
      if (k === 'end') return null; const g = new THREE.Group(), y = camp.hill(x, z); g.position.set(x, y, z); this.root.add(g); if (k === 'star' || k === 'hop') { const m = new THREE.Mesh(sg, sm); m.position.y = k === 'hop' ? 1.75 : 1; g.add(m); return { g, m, k, y: m.position.y, s: 1 }; }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2), arts[i % 3]), pivot = new THREE.Group(); m.position.y = 1.05; m.castShadow = true; pivot.add(m); g.add(pivot, shadow(.5)); g.rotation.y = k === 'find' ? Math.atan2(-x, 13 - z) : 0; return { g, m: pivot, k, s: 0, down: 0 };
    });
  }
  board(a, b, w, h, x, y, z, ry, bg) { const map = tex(768, 768 * h / w | 0, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffcf4a'; g.lineWidth = 10; g.strokeRect(9, 9, W - 18, H - 18); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${H * .27}px system-ui`; g.fillText(a, W / 2, H * .3, W - 50); g.fillStyle = '#ffcf4a'; g.font = `900 ${H * .44}px system-ui`; g.fillText(b, W / 2, H * .68, W - 50); }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissive: '#fff', emissiveMap: map, emissiveIntensity: .3, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m); }
  /* ---- walking ---- */
  ground(x, z) { return this.camp.hill(x, z); }
  slip() { return 0; }
  solve(o, rad = .36) {
    const y = (o.y || 0) - this.ground(o.x, o.z); let nx = 0, nz = 0; for (const [x, z, r] of SOLID) { const dx = o.x - x, dz = o.z - z, d = hyp(dx, dz) || .001, q = r + rad; if (d < q) { o.x = x + dx / d * q; o.z = z + dz / d * q; nx += dx / d; nz += dz / d; } }
    for (const [, x, z] of HOPS) if (y < .4 && Math.abs(o.x - x) < 1.8 + rad * .5 && Math.abs(o.z - z) < .11 + rad) { const s = Math.sign(o.z - z) || 1; o.z = z + s * (.11 + rad); nz += s; }
    if (Math.abs(o.z - FENCE) < .15 + rad && (o.x < -1.6 + rad || o.x > 4.6 - rad)) { const s = Math.sign(o.z - FENCE) || 1; o.z = FENCE + s * (.15 + rad); nz += s; }
    const X = 10; if (Math.abs(o.x) > X) { nx -= Math.sign(o.x); o.x = clamp(o.x, -X, X); } if (o.z > 28 || o.z < -46) { nz -= Math.sign(o.z); o.z = clamp(o.z, -46, 28); } const l = hyp(nx, nz); return l ? [nx / l, nz / l] : null;
  }
  /* ---- on the phone ---- */
  aim(eyes) { const n = eyes.env.c?.[eyes.app.slot] ?? 0, c = COURSE[n], w = eyes.walk; this.n = [n]; if (!c) return eyes.env.go ? { x: 1.5, z: -41, d: hyp(w.x - 1.5, w.z + 41), icon: '🚀', text: 'Everybody ready? Press GO', c: '#8dff7a', go: 1 } : { x: 1.5, z: -41, d: 0, icon: '🎓', text: 'You did it! Wait for the others', c: '#8dff7a' }; const s = SAY[c[0]]; return { x: c[1], z: c[2], d: hyp(w.x - c[1], w.z - c[2]), icon: s[0], text: s[1], c: s[2] }; }
  use(eyes) { const c = COURSE[this.n[0]], t = eyes.goal; if (t?.go) return ['🚀', 'GO!', '#8dff7a', true]; return eyes.tool === 'bub' ? ['🫧', 'BUBBLE', '#52e0ff', c?.[0] === 'pop'] : ['👋', 'WAVE', '#5a688f', false]; }
  // which thumb needs a hint: left, right or the jump button
  get coach() { const c = COURSE[this.n[0]]; return c ? ['l', 'r', 'j', 'u', ''][c[3]] : ''; }
  /* ---- time ---- */
  tick(dt) {
    this.t += dt; const t = this.t; this.props.forEach((p, i) => {
      if (!p) return; const need = this.n.some(n => n <= i), soon = this.n.some(n => COURSE[n] && n <= i && COURSE[n][3] === COURSE[i][3]);
      if (p.y) { p.s = damp(p.s, need ? soon ? 1 : .6 : 0, 9, dt); p.g.visible = p.s > .03; p.m.scale.setScalar(p.s); p.m.rotation.y = t * 1.8 + i; p.m.position.y = p.y + Math.sin(t * 2.4 + i) * .08; }
      else if (p.k === 'find') { p.s = damp(p.s, soon || !need ? 1 : 0, 7, dt); p.g.visible = p.s > .03; p.g.scale.setScalar(p.s); p.down = damp(p.down, need ? 0 : 1, 5, dt); p.m.rotation.y = p.down * Math.PI * 4; p.m.position.y = Math.sin(p.down * Math.PI) * 1.2; p.m.rotation.z = Math.sin(t * 2.2 + i) * .07; }
      else { p.down = damp(p.down, need ? 0 : 1, 7, dt); p.m.rotation.x = -p.down * 1.5; p.m.rotation.z = Math.sin(t * 2 + i) * .06 * (1 - p.down); }
    });
  }
  free() { this.root.removeFromParent(); this.root.traverse(o => { o.geometry?.dispose(); }); }
}
