// The two screens hanging over the bridge window: where we are going, and how the ship is doing.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { crewMat } from '../people.js';
import { RESOURCES } from '../fittings.js';
import { clamp, TAU } from '../util.js';

const W = 512, H = 300, FONT = '"SF Pro Rounded", ui-rounded, "Segoe UI", system-ui, sans-serif';
export const LOOKS = { ice: ['#e6f7ff', '#7fc4f0'], ice2: ['#f0eaff', '#a898f0'], ice3: ['#e2fff8', '#6fd4c8'], earth: ['#4fae4a', '#1f6fd0'], jungle: ['#8fdc4a', '#1f9a8a'], crystal: ['#ffd0f0', '#c050d8'], ocean: ['#8fd0ff', '#1f5fd8'], shadow: ['#8a5cff', '#2a2440'], gas: ['#ffe0b0', '#d8643a'] };
export class Screens {
  constructor(to) {
    this.t = 0; this.wait = 0; this.info = { trip: null, look: 'ice', name: '', stop: 1, tubes: [], hull: 100, shield: null, heat: null, speed: 0, boost: 1 };
    this.list = [-1, 1].map(s => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const o = new THREE.Group(), g = new Geo(false, 2); g.rbox(2.72, 1.66, .16, .1, '#eef2fc', { z: -.02 }).rbox(2.5, 1.48, .1, .06, '#232a49', { z: .045 }).cyl(.05, .05, 1.1, '#aab6da', { x: -.8, y: 1.25 }, 10).cyl(.05, .05, 1.1, '#aab6da', { x: .8, y: 1.25 }, 10).rbox(.7, .09, .18, .04, s < 0 ? '#ffb13d' : '#52e0ff', { y: -.86 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 2.36 * H / W), new THREE.MeshBasicMaterial({ map: t })); p.position.z = .1; o.add(new THREE.Mesh(g.build(), crewMat()), p); o.position.set(s * 4.15, 5.12, -39.9); o.rotation.set(.17, s * -.3, 0, 'YXZ'); to.add(o); return { c, g: c.getContext('2d'), t, o };
    });
  }
  tick(dt) { this.t += dt; this.wait -= dt; if (this.wait > 0) return; this.wait = .12; this.map(this.list[0]); this.ship(this.list[1]); for (const s of this.list) s.t.needsUpdate = true; }
  back(g, title, color) { g.fillStyle = '#0a1230'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1b2a5c'; g.lineWidth = 1.5; g.beginPath(); for (let x = 32; x < W; x += 40) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 30; y < H; y += 40) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.font = `800 26px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(title, 22, 30); }
  // the route: a curvy line of stops, with us on the way to the next one
  map({ g }) {
    const i = this.info, N = 5, P = k => [58 + k * 98, 172 + Math.sin(k * 1.9 + .6) * 52]; this.back(g, i.name ? 'TO: ' + i.name.toUpperCase() : 'GALAXY MAP', '#ffb13d');
    for (let k = 0; k < 46; k++) { g.fillStyle = `rgba(190,215,255,${.2 + (k * 7 % 10) / 22})`; g.fillRect(k * 137 % W, 50 + k * 89 % (H - 60), 2 + k % 2, 2 + k % 2); }
    g.lineWidth = 5; g.setLineDash([4, 12]); g.lineCap = 'round'; g.strokeStyle = '#5a6cb8'; g.beginPath(); for (let u = 0; u <= (N - 1) * 10; u++) { const [x, y] = P(u / 10); u ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]);
    for (let k = 0; k < N; k++) { const [x, y] = P(k), done = k < i.stop - 1, now = k === i.stop - 1, r = now ? 24 : 14, c = now ? LOOKS[i.look] || LOOKS.ice : done ? ['#d8ffc8', '#59c04a'] : ['#7a86bd', '#47528a'], q = g.createRadialGradient(x - r * .4, y - r * .4, 1, x, y, r); q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (now) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 7 + Math.sin(this.t * 4) * 3, 0, TAU); g.stroke(); } if (done) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 1, y + 5); g.lineTo(x + 7, y - 6); g.stroke(); } if (!done && !now) { g.fillStyle = '#dfe6ff'; g.font = `800 17px ${FONT}`; g.textAlign = 'center'; g.fillText('?', x, y + 1); } }
    const u = Math.max(0, i.stop - 2 + (i.trip ?? 0) * .82 + (i.stop === 1 ? .35 + (i.trip ?? 0) * -.0 : 0)), v = i.stop === 1 ? null : P(u); let sx, sy; if (v) [sx, sy] = v; else { const [x, y] = P(0); sx = -6 + (x - 24) * (i.trip ?? 0); sy = y + 34 * (1 - (i.trip ?? 0)); } if (i.trip !== null) { g.save(); g.translate(sx, sy - 6); g.fillStyle = '#ff8a3d'; g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, 12); g.lineTo(-4, 0); g.lineTo(-10, -12); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(3, 0, 5, 0, TAU); g.fill(); g.restore(); }
    (i.tubes || []).forEach((t, k) => { const x = 330 + k * 32; g.fillStyle = '#1c2856'; g.beginPath(); g.roundRect(x, 14, 20, 32, 6); g.fill(); const h = 32 * clamp(t, 0, 1); g.fillStyle = RESOURCES[k].color; g.beginPath(); g.roundRect(x, 46 - h, 20, h, 6); g.fill(); g.strokeStyle = '#7f90d8'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, 14, 20, 32, 6); g.stroke(); });
  }
  ship({ g }) {
    const i = this.info, bad = i.hull < 30, C = bad ? '#ff5d5d' : i.hull < 60 ? '#ffc62e' : '#6fdc4a'; this.back(g, bad && this.t % 1 < .5 ? 'DAMAGE!' : 'SHIP STATUS', bad ? '#ff6b5d' : '#52e0ff');
    // the ship from above, filled up to how healthy it is
    g.save(); g.translate(128, 178); const path = () => { g.beginPath(); g.moveTo(-96, 0); g.quadraticCurveTo(-86, -34, -30, -36); g.lineTo(4, -38); g.lineTo(34, -86); g.lineTo(58, -86); g.lineTo(54, -36); g.lineTo(84, -30); g.lineTo(84, 30); g.lineTo(54, 36); g.lineTo(58, 86); g.lineTo(34, 86); g.lineTo(4, 38); g.lineTo(-30, 36); g.quadraticCurveTo(-86, 34, -96, 0); g.closePath(); };
    path(); g.fillStyle = '#1c2856'; g.fill(); g.save(); path(); g.clip(); g.fillStyle = C; g.globalAlpha = .85; const w = 184 * clamp(i.hull / 100, 0, 1); g.fillRect(-98, -90, w, 180); g.restore(); path(); g.strokeStyle = '#dfe6ff'; g.lineWidth = 4; g.stroke(); if (i.shield !== null && i.shield >= 30) { g.strokeStyle = `rgba(120,215,255,${.35 + .2 * Math.sin(this.t * 3)})`; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 116, 104, 0, 0, TAU); g.stroke(); } g.fillStyle = '#fff'; g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.fillText(Math.round(i.hull) + '%', 10, 1); g.restore();
    const bar = (y, label, v, c) => { g.fillStyle = '#dfe6ff'; g.font = `800 20px ${FONT}`; g.textAlign = 'left'; g.fillText(label, 262, y - 17); g.fillStyle = '#1c2856'; g.beginPath(); g.roundRect(262, y - 4, 226, 20, 10); g.fill(); g.fillStyle = c; if (v > .03) { g.beginPath(); g.roundRect(262, y - 4, 226 * clamp(v, 0, 1), 20, 10); g.fill(); } };
    bar(98, 'SPEED', i.speed / 260, '#ffb13d'); bar(166, 'SHIELD', (i.shield ?? 100) / 100, '#58d6ff'); bar(234, 'GUN HEAT', (i.heat ?? 0) / 100, (i.heat ?? 0) > 70 ? '#ff5d5d' : '#ff9ad0');
  }
}
