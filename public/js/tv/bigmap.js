// The big screen that hangs in the bridge: a flat, calm map that never turns or zooms. Faces show where everybody is, a dotted line
// and a jumping picture show where each of them has to go next. When the TV cuts to a close-up, the same map stays in the corner.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { ENV } from '../mats.js';
import { indoors } from '../look.js';
import { crewMat, Person, nameOf } from '../people.js';
import { THIEVES } from '../critters.js';
import { ROOMS, CORE, STRIPS } from '../ship.js';
import { HUE } from '../things.js';
import { RIM, RAMP, TANK } from '../world.js';
import { clamp, damp, hyp, lerp, smooth, TAU } from '../util.js';

export const MW = 1024, MH = 640;
const HEAD = 86, WIDE = 5.1, TALL = WIDE * MH / MW, FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, "Segoe UI", sans-serif', EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", ' + FONT;
const INK = '#07131f', PANEL = '#10283a', PALE = '#e9f2f4';
const mixHex = (a, b, k) => { const A = new THREE.Color(a).lerp(new THREE.Color(b), k); return '#' + A.getHexString(); };

/* ---- drawing ---- */
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const icon = (g, s, x, y, size) => { g.font = `${Math.round(size)}px ${EMOJI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s, x, y + size * .06); };
const text = (g, s, x, y, size, color = PALE, align = 'left', max) => { g.font = `800 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y, max); };
// short words over two lines at most
const lines = (g, s, size, max) => { g.font = `800 ${size}px ${FONT}`; const out = ['']; for (const w of s.split(' ')) { const t = out.at(-1) ? out.at(-1) + ' ' + w : w; if (g.measureText(t).width > max && out.at(-1) && out.length < 2) out.push(w); else out[out.length - 1] = t; } return out; };

export class BigMap {
  constructor(st) {
    this.st = st; this.k = 0; this.plan = null; this.t = 0; this.wait = 0; this.faces = {};
    this.c = document.createElement('canvas'); this.c.width = MW; this.c.height = MH; this.g = this.c.getContext('2d'); this.back = document.createElement('canvas'); this.back.width = MW; this.back.height = MH;
    const T = this.tex = new THREE.CanvasTexture(this.c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; T.generateMipmaps = true; T.minFilter = THREE.LinearMipmapLinearFilter;
    const f = new Geo(), dark = '#1b2631', grey = '#596873', trim = '#99a5ae', w = WIDE + .34, h = TALL + .34; f.as([.39, .57, .14, 0]).rbox(w, h, .24, .1, grey, { z: -.13 }).rbox(w - .12, h - .12, .16, .07, dark, { z: -.07 });
    for (const s of [-1, 1]) { f.rbox(.2, 4, .2, .04, grey, { x: s * w * .3, y: h / 2 + 1.7, z: -.16 }).rbox(.46, .16, .34, .03, trim, { x: s * w * .3, y: h / 2 + .04, z: -.13 }); for (const y of [-1, 1]) f.cyl(.045, .045, .03, trim, { x: s * (w / 2 - .11), y: y * (h / 2 - .11), z: .02, rx: Math.PI / 2 }, 8); }
    this.m = new THREE.MeshBasicMaterial({ map: T }); const p = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL), this.m); p.position.z = .03; this.o = new THREE.Group(); this.o.add(new THREE.Mesh(f.build(), crewMat()), p); this.o.rotation.set(.03, -.13, 0, 'YXZ'); this.o.visible = false; st.inside.add(this.o);
  }
  // a plan paints its own background once: back(g), and everything that moves: live(g, map)
  show(plan, now) { if (plan === this.plan) return; if (plan) { this.next = plan; const g = this.back.getContext('2d'); g.fillStyle = INK; g.fillRect(0, 0, MW, MH); plan.back(g); this.wait = 0; } this.plan = plan; document.getElementById('ui').classList.toggle('mapped', !!plan); if (now) this.k = plan ? 1 : 0; }
  tick(dt) {
    this.t += dt; this.k = clamp(this.k + (this.plan ? dt : -dt) / 1.1, 0, 1); const e = smooth(0, 1, this.k), o = this.o; o.visible = this.k > .01; if (!o.visible) return; o.position.set(3.3, lerp(9, 3.98, e), -38.6);
    if (!this.plan || (this.wait -= dt) > 0) return; this.wait = .08; const g = this.g; g.drawImage(this.back, 0, 0); this.plan.live(g, this); this.tex.needsUpdate = true;
  }
  // the same map in the corner of a close-up
  corner(g, w, h) { if (!this.plan) return; const W = Math.min(w * .4, h * .72), H = W * MH / MW, x = w - W - h * .035, y = h * .1, r = h * .018; g.save(); box(g, x - r * .5, y - r * .5, W + r, H + r, r * 1.3); g.fillStyle = '#8fa2b0'; g.fill(); box(g, x, y, W, H, r); g.clip(); g.drawImage(this.c, x, y, W, H); g.restore(); }
  // a little portrait of a player, drawn once
  face(p) {
    const key = JSON.stringify([p.look, p.slot]); if (this.faces[key]) return this.faces[key]; const N = 128, r = this.st.r, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 10), q = new Person(p.look, p.color), t = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace }), pw = ENV.uPower.value, al = ENV.uAlert.value;
    s.background = new THREE.Color(p.color); s.environment = indoors(r); s.environmentIntensity = .7; s.add(new THREE.HemisphereLight('#ffffff', '#6a6ab0', 1.3)); const d = new THREE.DirectionalLight('#fff2dc', 2.6); d.position.set(-2, 3, 4); s.add(d); q.root.rotation.y = Math.PI - .2; q.root.scale.setScalar(1); s.add(q.root); c.position.set(0, 1.62, 1.12); c.lookAt(0, 1.578, 0);
    ENV.uPower.value = 1; ENV.uAlert.value = 0; r.setRenderTarget(t); r.render(s, c); const b = new Uint8Array(N * N * 4); r.readRenderTargetPixels(t, 0, 0, N, N, b); r.setRenderTarget(null); t.dispose(); ENV.uPower.value = pw; ENV.uAlert.value = al;
    const cv = document.createElement('canvas'), im = new ImageData(N, N); cv.width = cv.height = N; for (let y = 0; y < N; y++) im.data.set(b.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cv.getContext('2d').putImageData(im, 0, 0); return this.faces[key] = cv;
  }
  portrait(g, p, x, y, r) { g.save(); disc(g, x, y, r); g.clip(); g.drawImage(this.face(p), x - r, y - r, r * 2, r * 2); g.restore(); disc(g, x, y, r); g.lineWidth = r * .2; g.strokeStyle = p.color; g.stroke(); }
  // someone on the map: a pointer for the way they face, their face, their name. (dx, dy) is that way on the map
  who(g, p, x, y, dx, dy, r = 27) { const a = Math.atan2(dy, dx); g.fillStyle = p.color; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); g.lineTo(x + Math.cos(a + .75) * r * 1.08, y + Math.sin(a + .75) * r * 1.08); g.lineTo(x + Math.cos(a - .75) * r * 1.08, y + Math.sin(a - .75) * r * 1.08); g.closePath(); g.fill(); g.stroke(); this.portrait(g, p, x, y, r); g.font = `800 23px ${FONT}`; const w = g.measureText(p.name).width + 16, Y = y > MH - 56 ? y - r - 30 : y + r + 3; box(g, x - w / 2, Y, w, 27, 13); g.fillStyle = p.color; g.fill(); text(g, p.name, x, Y + 14, 23, INK, 'center'); }
  // faces that stand on top of each other move apart a little: [{ x, y }]
  apart(L, d = 50) { for (let n = 0; n < 6; n++) L.forEach((a, i) => L.forEach((b, j) => { if (j <= i) return; let dx = b.x - a.x, dy = (b.y - a.y) * .8, q = hyp(dx, dy); if (q >= d) return; if (q < 1) { dx = i % 2 ? 1 : -1; dy = .4 * (j - i); q = 1; } const k = (d - q) / q / 2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; })); return L; }
  // where to go next: it jumps, and rings run out from it
  goal(g, s, x, y, color) { const u = this.t * 1.1 % 1; g.lineWidth = 6; g.strokeStyle = color; g.globalAlpha = 1 - u; disc(g, x, y, 24 + u * 34); g.stroke(); g.globalAlpha = 1; const j = Math.abs(Math.sin(this.t * 4)) * 9; disc(g, x, y - j, 29); g.fillStyle = '#07131fdd'; g.fill(); g.lineWidth = 4; g.stroke(); icon(g, s, x, y - j, 38); }
  trail(g, x, y, X, Y, color) { if (hyp(X - x, Y - y) < 60) return; g.save(); g.setLineDash([3, 15]); g.lineDashOffset = -this.t * 30; g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = color; g.globalAlpha = .85; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); g.restore(); }
  // the bar along the top: what we are doing, and how far we are
  head(g, title, items = [], clock) {
    g.fillStyle = PANEL; g.fillRect(0, 0, MW, HEAD); g.fillStyle = clock ? '#ff6b5d' : '#ffb13d'; g.fillRect(0, HEAD - 5, MW, 5); let x = MW - 18;
    if (clock) { box(g, x - 124, 12, 124, 58, 29); g.fillStyle = this.t % 1 < .5 ? '#ff5d5d' : '#a82c33'; g.fill(); text(g, clock, x - 62, 43, 44, '#fff', 'center'); x -= 138; }
    for (const [i, s, done] of items.slice().reverse()) { const t = done ? '✓' : s; g.font = `800 36px ${FONT}`; const w = g.measureText(t).width + 76; if (x - w < 300) break; box(g, x - w, 12, w, 58, 29); g.fillStyle = done ? '#2f8f3e' : '#1f4358'; g.fill(); icon(g, i, x - w + 32, 41, 36); text(g, t, x - w + 60, 43, 36, '#fff'); x -= w + 10; }
    text(g, title, 22, 41, 38, '#fff', 'left', x - 40);
  }
  // one row for each player: who, and what comes next
  rows(g, x, y, w, list) { for (const { p, i, s, color, done } of list) { box(g, x, y, w, 122, 24); g.fillStyle = PANEL; g.fill(); g.fillStyle = p.color; box(g, x, y, 10, 122, 5); g.fill(); this.portrait(g, p, x + 60, y + 61, 38); text(g, p.name, x + 112, y + 28, 27, p.color, 'left', w - 210); lines(g, s, 28, w - 214).forEach((l, k) => text(g, l, x + 112, y + 63 + k * 32, 28, done ? '#8dff7a' : '#fff', 'left', w - 210)); icon(g, i, x + w - 50, y + 61 - (done ? 0 : Math.abs(Math.sin(this.t * 4 + p.slot)) * 8), 58); y += 134; } }
}

/* ---- the ship, bow to the left ---- */
const SX = 12.35, sx = z => 40 + (z + 42) * SX * .955, sy = x => HEAD + (MH - HEAD) / 2 - x * SX;
export class ShipPlan {
  constructor(s, title) { this.s = s; this.title = title; }
  back(g) {
    g.fillStyle = '#0a1c2a'; g.fillRect(0, HEAD, MW, MH); g.fillStyle = '#16364a'; for (let y = HEAD + 20; y < MH; y += 26) for (let x = 14; x < MW; x += 26) g.fillRect(x, y, 2, 2);
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(sx(-43.5), sy(6)); g.lineTo(sx(-31), sy(20)); g.lineTo(sx(24), sy(20)); g.lineTo(sx(39.5), sy(18)); g.lineTo(sx(39.5), sy(-16)); g.lineTo(sx(24), sy(-20)); g.lineTo(sx(-31), sy(-20)); g.lineTo(sx(-43.5), sy(-6)); g.closePath(); g.fillStyle = '#33495a'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#7f98a8'; g.stroke();
    for (const r of ROOMS) { const x = sx(r.z0), y = sy(r.x1), w = sx(r.z1) - x, h = sy(r.x0) - y; box(g, x + 2, y + 2, w - 4, h - 4, 10); g.fillStyle = mixHex(r.floor, r.trim, .34); g.fill(); g.lineWidth = 3; g.strokeStyle = mixHex(r.trim, '#ffffff', .25); g.stroke(); if (r.icon) { g.globalAlpha = .5; icon(g, r.icon, x + w / 2, y + h / 2, Math.min(w, h) * .42); g.globalAlpha = 1; } }
    g.fillStyle = '#ffffff30'; for (const q of STRIPS || []) for (let z = q.z0 + 2; z < q.z1; z += 5) { const x = sx(z), y = sy((q.x0 + q.x1) / 2), d = q.dir * 8; g.beginPath(); g.moveTo(x - d, y - 9); g.lineTo(x + d, y); g.lineTo(x - d, y + 9); g.fill(); }
    disc(g, sx(CORE.z), sy(CORE.x), CORE.r * SX); g.fillStyle = '#7fe0ff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#e8fbff'; g.stroke();
  }
  live(g, m) {
    const s = this.s, t = m.t; if (s.night || s.broken) { g.fillStyle = s.night ? '#0a0c3a66' : `rgba(0,0,10,${.55 * (1 - s.st.power)})`; g.fillRect(0, HEAD, MW, MH); }
    for (const q of s.list) { const x = sx(q.z), y = sy(q.x); if (q.k === 'fire') { disc(g, x, y, 24 + Math.sin(t * 9 + q.id) * 4); g.fillStyle = '#ff5a1c88'; g.fill(); icon(g, '🔥', x, y - 3, 36 + Math.sin(t * 11 + q.id) * 4); } else if (q.k === 'shard') { disc(g, x, y, 17 + Math.sin(t * 5 + q.id) * 3); g.fillStyle = '#4fb8ff77'; g.fill(); icon(g, '🔷', x, y, 26); } else if (q.k === 'sneak') { disc(g, x, y, 22); g.fillStyle = q.mood === 'pet' ? '#6fdc4a66' : '#c9ff4a88'; g.fill(); icon(g, THIEVES[q.look]?.[0] || '⛄', x + (q.run ? Math.sin(t * 30) * 3 : 0), y, 38); } }
    const P = s.g.on.map(p => ({ p, q: s.walking && (s.next ? s.next(p) : s.goal(p)) })); for (const { p, q } of P) if (q && !p.st.hide) m.trail(g, sx(p.pos.z), sy(p.pos.x), sx(q[1]), sy(q[0]), p.color); const seen = new Set(); for (const { p, q } of P) if (q && !p.st.hide) { const k = q[0] + '/' + q[1]; if (!seen.has(k)) { seen.add(k); m.goal(g, q[2], sx(q[1]), sy(q[0]), q[4] || p.color); } }
    if (s.walking) for (const { p, x, y } of m.apart(P.filter(o => o.p.pos.ok).map(({ p }) => ({ p, x: sx(p.pos.z), y: sy(p.pos.x) })))) m.who(g, p, x, y, -Math.cos(p.pos.a), Math.sin(p.pos.a)); m.head(g, s.mission || this.title, s.ui.items || []);
  }
}

/* ---- a world. Up on the map is straight ahead, out of the bridge window ---- */
const WC = 276, WY = HEAD + 277, WS = 5.75, wx = x => WC - x * WS, wy = z => WY - z * WS;
export class WorldPlan {
  constructor(s) { this.s = s; this.W = s.W; }
  back(g) {
    const W = this.W, P = W.P, N = 184, im = new ImageData(N, N), C = k => new THREE.Color(k), top = C(P.snow), low = C(P.shade), deep = C(P.deep), water = C(P.ice), dark = C(P.dark), c = new THREE.Color(), H = (x, z) => W.hill(x, z); top.lerp(C('#ffffff'), .12); const glow = clamp(.5 / (top.r * .3 + top.g * .6 + top.b * .1), 1, 5); for (const k of [top, low]) k.multiplyScalar(glow); for (const k of [deep, water, dark]) k.multiplyScalar(Math.sqrt(glow)); /* a night world still needs a map you can read */
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (N / 2 - i) / N * 96, z = (N / 2 - j) / N * 96, d = hyp(x, z), h = H(x, z), e = W.lakeE(x, z), lit = clamp((h - H(x + 1, z - 1)) * .55, -.35, .35); c.copy(low).lerp(top, clamp(.45 + h * .16, 0, 1)); if (d > RIM - 2) c.lerp(deep, smooth(RIM - 2, RIM + 2, d) * .8); if (e < 1) c.copy(water).lerp(dark, .25 + .5 * (1 - e)); else c.multiplyScalar(1 + lit); const a = (j * N + i) * 4; c.convertLinearToSRGB(); im.data[a] = clamp(c.r, 0, 1) * 255; im.data[a + 1] = clamp(c.g, 0, 1) * 255; im.data[a + 2] = clamp(c.b, 0, 1) * 255; im.data[a + 3] = 255; }
    const q = document.createElement('canvas'); q.width = q.height = N; q.getContext('2d').putImageData(im, 0, 0); g.save(); disc(g, WC, WY, 46.5 * WS); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(q, WC - 48 * WS, WY - 48 * WS, 96 * WS, 96 * WS);
    for (const [k, col, r] of [['rock', P.rock, 1], ['tree', P.leaf[1], 1.25], ['gem', P.gem[0], .7], ['gem2', P.gem2[0], .7], ['spire', P.dark, .8]]) for (const p of W.props[k]) { g.globalAlpha = .5; const x = wx(p.x), y = wy(p.z), R = r * p.s * WS; disc(g, x + 2, y + 3, R); g.fillStyle = '#00000040'; g.fill(); disc(g, x, y, R); g.fillStyle = col; g.fill(); if (k === 'tree') { disc(g, x - R * .25, y - R * .3, R * .5); g.fillStyle = P.leaf[0]; g.fill(); } g.globalAlpha = 1; }
    for (const v of W.mesas) { disc(g, wx(v.x) + 5, wy(v.z) + 8, v.r * WS); g.fillStyle = '#00000050'; g.fill(); disc(g, wx(v.x), wy(v.z), v.r * WS); g.fillStyle = mixHex(P.snow, '#ffffff', .3); g.fill(); g.lineWidth = 5; g.strokeStyle = P.rock; g.stroke(); }
    for (const v of W.geysers) { disc(g, wx(v.x), wy(v.z), 9); g.fillStyle = '#2fd8e8'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#eafffb'; g.stroke(); } for (const v of W.shrooms) { disc(g, wx(v.x), wy(v.z), v.r * WS * 1.1); g.fillStyle = P.gem2[1]; g.fill(); }
    if (W.cave) { disc(g, wx(W.cave.x), wy(W.cave.z), 25); g.fillStyle = P.rock; g.fill(); disc(g, wx(W.cave.x + W.cave.fx), wy(W.cave.z + W.cave.fz), 15); g.fillStyle = '#0c1030'; g.fill(); }
    // the ship, nose up, with its ramp
    g.fillStyle = '#c98a3a'; g.fillRect(wx(RAMP.w), wy(RAMP.z1), RAMP.w * 2 * WS, (RAMP.z1 - RAMP.z0) * WS); g.beginPath(); for (const [i, [x, z]] of [[0, 5], [2.4, 3.6], [3.7, 0], [3.7, -8], [8, -12.5], [8, -14], [4, -14.5], [3, -16.8], [-3, -16.8], [-4, -14.5], [-8, -14], [-8, -12.5], [-3.7, -8], [-3.7, 0], [-2.4, 3.6]].entries()) i ? g.lineTo(wx(x), wy(z)) : g.moveTo(wx(x), wy(z)); g.closePath(); g.fillStyle = '#dfe6ec'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#46586a'; g.stroke(); g.fillStyle = '#2a4a66'; box(g, wx(1.7), wy(3.6), 3.4 * WS, 1.5 * WS, 4); g.fill(); g.restore(); disc(g, WC, WY, 46.5 * WS); g.lineWidth = 6; g.strokeStyle = '#6f8b9c'; g.stroke();
  }
  live(g, m) {
    const s = this.s, W = this.W, t = m.t, H = HUE[W.res] || HUE[0], full = clamp(s.got / s.need, 0, 1);
    disc(g, wx(TANK.x), wy(TANK.z), 13); g.fillStyle = INK; g.fill(); g.beginPath(); g.moveTo(wx(TANK.x), wy(TANK.z)); g.arc(wx(TANK.x), wy(TANK.z), 12, -Math.PI / 2, -Math.PI / 2 + TAU * full); g.fillStyle = H[0]; g.fill(); disc(g, wx(TANK.x), wy(TANK.z), 13); g.lineWidth = 3; g.strokeStyle = '#ff8a3d'; g.stroke();
    s.vents.forEach(v => { if (v.s === 2) { disc(g, wx(v.x), wy(v.z), 17); g.fillStyle = '#eafffbcc'; g.fill(); } });
    for (const q of s.list) { const x = wx(q.x), y = wy(q.z); if (q.k === 'drop') { const r = (q.s > 1 ? 10 : 6) + Math.sin(t * 4 + q.id) * 1.5; disc(g, x, y, r + 5); g.fillStyle = H[0] + '66'; g.fill(); disc(g, x, y, r); g.fillStyle = H[0]; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } else if (q.k === 'sneak') { disc(g, x, y, 19); g.fillStyle = '#ff5d5d99'; g.fill(); icon(g, THIEVES[q.look]?.[0] || '⛄', x, y, 30); } else if (q.k === 'lump') { disc(g, x, y, 14); g.fillStyle = '#6a7390'; g.fill(); text(g, '?', x, y + 1, 24, '#ffe14a', 'center'); } else if (q.k === 'baby') icon(g, q.home ? '💗' : '🍼', x, y, 24); else if (q.k === 'mum') icon(g, '💗', x, y, 46); else if (q.k === 'sage') icon(g, '🐢', x, y, 46); else if (q.k === 'prize') { disc(g, x, y, 24); g.fillStyle = '#ffe14a88'; g.fill(); icon(g, s.r.icon, x, y, 38); } else if (q.mad) icon(g, '❗', x, y, 30); }
    const P = s.g.on.map(p => ({ p, q: s.next(p) })), seen = new Set(), out = P.filter(o => o.p.pos.ok && !o.p.st.aboard && !o.p.st.hide && s.walking); for (const { p, q } of out) if (q) m.trail(g, wx(p.pos.x), wy(p.pos.z), wx(q[0]), wy(q[1]), p.color); for (const { p, q } of out) if (q && !q[5]) { const k = Math.round(q[0] / 3) + '/' + Math.round(q[1] / 3); if (!seen.has(k)) { seen.add(k); m.goal(g, q[2], wx(q[0]), wy(q[1]), q[4] || p.color); } }
    for (const { p, x, y } of m.apart(out.map(({ p }) => ({ p, x: wx(p.pos.x), y: wy(p.pos.z) })))) m.who(g, p, x, y, Math.sin(p.pos.a), Math.cos(p.pos.a), 25);
    m.rows(g, 574, HEAD + 14, MW - 590, P.map(({ p, q }) => p.st.aboard ? { p, i: '🚀', s: 'On board!', done: 1 } : p.st.ice ? { p, i: '🧊', s: 'Stuck! Bump me free!' } : { p, i: q?.[2] || '⏳', s: q?.[3] || 'Have a look around' })); m.head(g, s.title(), s.quake || s.back ? [] : s.ui.items || [], s.quake ? String(Math.max(0, Math.ceil(s.left))) : '');
  }
}

/* ---- the way down: the valley ahead, the ship at the bottom ---- */
export class ValleyPlan {
  constructor(s) { this.s = s; }
  back(g) { g.fillStyle = '#0c2230'; g.fillRect(0, HEAD, MW, MH); }
  live(g, m) {
    const s = this.s, t = m.t, W = s.k.world.P, L = 548, X = d => 274 - s.pass.mid(d) * 4.6, Y = d => MH - 70 - (s.D - d) * 1.35, ground = mixHex(W.rock, '#1a2030', .45), floor = mixHex(mixHex(W.snow, W.shade, .3), '#dfe8f0', .5); g.save(); g.beginPath(); g.rect(0, HEAD, L, MH - HEAD); g.clip(); g.fillStyle = ground; g.fillRect(0, HEAD, L, MH);
    const path = () => { g.beginPath(); for (let d = s.D + 60, i = 0; d > s.D - 420; d -= 10, i++) i ? g.lineTo(X(Math.max(d, 200)), Y(d)) : g.moveTo(X(Math.max(d, 200)), Y(d)); }; g.lineCap = g.lineJoin = 'round'; path(); g.lineWidth = 172; g.strokeStyle = '#00000030'; g.stroke(); g.lineWidth = 146; g.strokeStyle = floor; g.stroke(); g.setLineDash([4, 26]); g.lineDashOffset = -s.D * 1.35; path(); g.lineWidth = 12; g.strokeStyle = '#e08a10'; g.stroke(); g.setLineDash([]); const y0 = Y(0); if (y0 > HEAD - 60) { disc(g, 274, y0, 46); g.lineWidth = 9; g.strokeStyle = t % .8 < .4 ? '#ffffff' : '#ff8a3d'; g.stroke(); icon(g, '🏁', 274, y0, 48); }
    g.translate(274 + s.o.x * 4.6, MH - 70); g.rotate(s.o.vx * .02); g.beginPath(); for (const [i, [x, y]] of [[0, -44], [15, -20], [16, 8], [38, 26], [38, 34], [12, 36], [-12, 36], [-38, 34], [-38, 26], [-16, 8], [-15, -20]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.closePath(); g.fillStyle = s.ouch > .4 ? '#ff6b5d' : '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#26405a'; g.stroke(); g.restore();
    g.fillStyle = '#6f8b9c'; g.fillRect(L, HEAD, 6, MH); m.rows(g, 574, HEAD + 14, MW - 590, s.g.on.map(p => ({ p, ...s.row(p) }))); m.head(g, s.w.name, s.steps().map(q => [q.icon, q.now ? '!' : '…', q.done]));
  }
}
