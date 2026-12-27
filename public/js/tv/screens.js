// The two screens hanging over the bridge window: where we are going, and how the ship is doing.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { crewMat } from '../people.js';
import { RESOURCES } from '../fittings.js';
import { clamp, TAU } from '../util.js';

const W = 512, H = 300, FONT = '"SFMono-Regular", Consolas, monospace';
export const LOOKS = { ice: ['#e6f7ff', '#7fc4f0'], ice2: ['#f0eaff', '#a898f0'], ice3: ['#e2fff8', '#6fd4c8'], earth: ['#4fae4a', '#1f6fd0'], jungle: ['#8fdc4a', '#1f9a8a'], crystal: ['#ffd0f0', '#c050d8'], ocean: ['#8fd0ff', '#1f5fd8'], shadow: ['#8a5cff', '#2a2440'], gas: ['#ffe0b0', '#d8643a'] };
const CYAN = '#9eeafa', IVORY = '#e9f2f4', AMBER = '#efb668', BACK = '#0a1823', INSET = '#203a48';
const shell = () => {
  const g = new Geo(), dark = '#1b2631', grey = '#596873', trim = '#99a5ae';
  g.as([.39, .57, .14, 0]).rbox(2.75, 1.71, .228, .086, grey, { z: -.068 })
    .rbox(2.641, 1.632, .151, .064, dark, { z: -.003 })
    .rbox(2.422, 1.452, .046, .017, '#090f16', { z: .069 });
  // Reinforced arms on a shared carriage with two tilt pivots.
  g.rbox(2.25, .094, .265, .03, dark, { y: 1.214, z: -.081 });
  for (const s of [-1, 1]) {
    g.rbox(.154, .582, .185, .03, grey, { x: .9 * s, y: 1.03, z: -.086 })
      .box(.078, .34, .026, dark, { x: .9 * s, y: 1.042, z: .014 })
      .rbox(.38, .121, .295, .024, trim, { x: .9 * s, y: 1.277, z: -.08 })
      .cyl(.121, .121, .1, dark, { x: .9 * s, y: .858, z: .016, rx: Math.PI / 2 }, 12)
      .cyl(.061, .061, .026, trim, { x: .9 * s, y: .858, z: .074, rx: Math.PI / 2 }, 8);
    for (const y of [-.754, .754]) g.cyl(.033, .033, .02, trim, { x: 1.258 * s, y, z: .076, rx: Math.PI / 2 }, 8);
    for (let j = -2; j <= 2; j++) g.box(.053, .099, .027, '#56636a', { x: 1.261 * s, y: j * .202, z: .081 });
  }
  g.box(.151, .028, .018, '#7acae0', { x: -.996, y: -.767, z: .076, feel: [.5, 0, 0, .65] });
  return new THREE.Mesh(g.build(), crewMat());
};

export class Screens {
  constructor(to) {
    this.t = 0; this.wait = 0; this.info = { trip: null, look: 'ice', name: '', stop: 1, tubes: [], hull: 100, speed: 0 };
    const frame = shell(), display = new THREE.PlaneGeometry(2.36, 2.36 * H / W);
    this.list = [-1, 1].map(s => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const o = new THREE.Group(), p = new THREE.Mesh(display, new THREE.MeshBasicMaterial({ map: t }));
      p.position.z = .1; o.add(frame.clone(), p); o.position.set(s * 4.15, 5.12, -39.9); o.rotation.set(.17, s * -.3, 0, 'YXZ'); to.add(o);
      return { c, g: c.getContext('2d'), t, o };
    });
  }
  tick(dt) {
    this.t += dt; this.wait -= dt; if (this.wait > 0) return; this.wait = .12;
    // Upload only the screen whose readout changed. The windows behind them animate independently.
    const i = this.info, [map, ship] = this.list;
    const route = [i.name, i.look, i.stop, i.trip, ...i.tubes].join('/');
    if (map.key !== route) { map.key = route; this.map(map); map.t.needsUpdate = true; }
    const status = [Math.round(i.hull), Math.round(i.speed), i.hull < 30 && this.t % 1 < .5].join('/');
    if (ship.key !== status) { ship.key = status; this.ship(ship); ship.t.needsUpdate = true; }
  }
  back(g, title, tag, color) {
    g.fillStyle = BACK; g.fillRect(0, 0, W, H);
    g.fillStyle = INSET; g.fillRect(0, 0, W, 63);
    for (let y = 80; y < H; y += 24) for (let x = 16; x < W; x += 24) g.fillRect(x, y, 2, 2);
    g.fillStyle = color; g.fillRect(0, 0, 7, 63);
    g.font = 'bold 36px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(title, 22, 33, 356);
    g.font = 'bold 31px ' + FONT; g.textAlign = 'right'; g.fillStyle = IVORY; g.fillText(tag, 492, 33);
  }
  map({ g }) {
    const i = this.info, N = RESOURCES.length;
    this.back(g, i.name ? i.name.toUpperCase() : 'GALAXY MAP', i.stop + ' / ' + N, AMBER);
    const point = k => [57 + k * 99, 143 + Math.sin(k * Math.PI / 2 + .24) * 24];
    const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
    g.lineWidth = 4; g.strokeStyle = '#61858f'; g.beginPath();
    for (let j = 0; j <= (N - 1) * 8; j++) { const [x, y] = point(j / 8); if (j) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    for (let k = 0; k < N; k++) {
      const [x, y] = point(k), done = i.tubes[k] >= 1, now = k === i.stop - 1;
      if (now) {
        const colors = LOOKS[i.look] || LOOKS.ice, fill = g.createRadialGradient(x - 12, y - 10, 1, x, y, 28);
        fill.addColorStop(0, colors[0]); fill.addColorStop(.6, colors[1]); fill.addColorStop(1, INSET);
        circle(x, y, 26); g.fillStyle = fill; g.fill();
        circle(x, y, 34); g.strokeStyle = AMBER; g.stroke();
      } else {
        circle(x, y, 17); g.fillStyle = done ? CYAN : INSET; g.fill();
        g.strokeStyle = done ? CYAN : '#6991a1'; g.lineWidth = 3; g.stroke();
      }
      if (done) {
        g.strokeStyle = BACK; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x - 2, y + 7); g.lineTo(x + 10, y - 7); g.stroke();
      }
      g.fillStyle = INSET; g.fillRect(x - 36, 224, 72, 30);
      g.fillStyle = RESOURCES[k].color; g.fillRect(x - 36, 224, 72 * clamp(i.tubes[k] || 0, 0, 1), 30);
      g.fillRect(x - 36, 261, 72, 5);
    }
    if (i.trip !== null) {
      const [x, y] = point(i.stop - 2 + clamp(i.trip, 0, 1));
      g.fillStyle = AMBER; g.beginPath(); g.moveTo(x + 8, y - 31); g.lineTo(x - 14, y - 43);
      g.lineTo(x - 8, y - 31); g.lineTo(x - 14, y - 19); g.closePath(); g.fill();
    }
  }
  ship({ g }) {
    const i = this.info, bad = i.hull < 30, color = bad ? '#ff8465' : i.hull < 60 ? AMBER : CYAN;
    this.back(g, bad && this.t % 1 < .5 ? 'DAMAGE!' : 'SHIP STATUS', '07', color);
    // Top view of the swept wings, three engine bells and the narrow bow.
    g.save(); g.translate(111, 184); g.scale(2.07, 2.07); g.lineWidth = 1.35;
    g.beginPath();
    for (const s of [1, -1]) {
      g.moveTo(0, -47);
      g.bezierCurveTo(8 * s, -47, 17 * s, -30, 17 * s, -22);
      for (const [x, z] of [[17, 8], [33, 24], [33, 30], [23, 32], [17, 30], [15, 37], [0, 37]]) g.lineTo(x * s, z);
      g.closePath();
    }
    g.fillStyle = INSET; g.fill();
    g.save(); g.clip(); g.fillStyle = color; g.globalAlpha = .36;
    const h = 84 * clamp(i.hull / 100, 0, 1); g.fillRect(-34, 37 - h, 68, h); g.restore();
    g.strokeStyle = color; g.stroke();
    g.fillStyle = color; for (const x of [-10.5, 0, 10.5]) g.fillRect(x - 3.5, 39, 7, 5);
    g.strokeStyle = IVORY; g.strokeRect(-8, -32, 16, 5); g.strokeRect(-9, -15, 18, 29);
    g.restore();
    const bar = (y, label, amount, v, c) => {
      g.fillStyle = IVORY; g.font = 'bold 29px ' + FONT; g.textAlign = 'left'; g.fillText(label, 224, y - 30);
      g.fillStyle = c; g.font = 'bold 42px ' + FONT; g.textAlign = 'right'; g.fillText(amount, 489, y - 34);
      for (let j = 0; j < 12; j++) { g.fillStyle = j < v * 12 ? c : INSET; g.fillRect(225 + j * 22, y, 18, 23); }
    };
    bar(143, 'HULL', Math.round(i.hull) + '%', i.hull / 100, color);
    bar(245, 'SPEED', Math.round(i.speed), i.speed / 260, AMBER);
  }
}
