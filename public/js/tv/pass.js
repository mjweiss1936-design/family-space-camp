// The mountains on the way down: one long piece of land with a winding valley through it. The ship has to stay in the valley.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { glow } from '../mats.js';
import { land } from '../land.js';
import { clamp, noise2, rng, smooth } from '../util.js';

export const PASS = { from: 235, to: 1350, floor: 36 };
export class Pass {
  constructor(W, stop) {
    const r = rng(W.seed * 13 + 5), easy = stop <= 1, wide = easy ? 9 : 17 + stop * 2; this.easy = easy; /* the first valley is wide and almost straight */ this.n1 = noise2(W.seed + 201); this.n2 = noise2(W.seed + 202);
    // the valley swings from side to side, a little wider on every later world. It begins and ends in the middle
    this.turns = [[PASS.from - 60, 0], [PASS.from + 45, 0]]; let s = r() < .5 ? -1 : 1; for (let x = PASS.from + 175; x < PASS.to - 170; x += (easy ? 200 : 128) + r() * 24) { this.turns.push([x, s * wide * (.75 + r() * .4)]); s = -s; } this.turns.push([PASS.to - 60, 0], [PASS.to + 400, 0]);
    const nx = 226, nz = 76, x0 = PASS.from - 30, x1 = PASS.to + 70, pos = [], C = [], lit = [], idx = [], a = new THREE.Color(W.P.snow), b = new THREE.Color(W.P.shade), k = new THREE.Color();
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + (x1 - x0) * i / nx, q = j / nz * 2 - 1, z = q * 80 + q * q * q * 130; pos.push(x, this.height(x, z), z); k.copy(a).lerp(b, clamp(.35 - this.n2(x * .03, z * .03) * .5, 0, .85)); C.push(k.r, k.g, k.b); lit.push(0, 0, 0, 1); if (i && j) { const v = i * (nz + 1) + j, u = v - nz - 1; idx.push(u - 1, u, v, u - 1, v, v - 1); } }
    const g = new THREE.BufferGeometry(), f = (n, l, c) => g.setAttribute(n, new THREE.Float32BufferAttribute(l, c)); f('position', pos, 3); f('color', C, 3); f('aLit', lit, 4); g.setIndex(idx); g.computeVertexNormals(); this.root = new THREE.Group(); const m = new THREE.Mesh(g, land('snow')); m.frustumCulled = false;
    // lights along the bottom show the way
    const l = new Geo(); for (let x = PASS.from + 40; x < PASS.to; x += 22) l.ball(1.1, W.P.bulb || '#ffe27a', { x, y: this.height(x, this.mid(x)) + 1.6, z: this.mid(x) }, 8); for (let x = PASS.from + 40; x < PASS.to; x += 13) for (const e of easy ? [-22, 22] : [-9, 9]) { const z = this.mid(x) + e; l.ball(.6, '#fff3d0', { x, y: this.height(x, z) + .5, z }, 6); } this.root.add(m, new THREE.Mesh(l.build(), glow({ fog: false })));
  }
  // the middle of the valley
  mid(x) { const T = this.turns; let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * smooth(a, b, x); }
  height(x, z) {
    const u = Math.abs(z - this.mid(x)), end = smooth(PASS.from - 25, PASS.from + 70, x) * (1 - smooth(PASS.to - 70, PASS.to + 55, x)), out = 1 - smooth(120, 205, Math.abs(z)); let v = 0, a = .55, f = .017; for (let i = 0; i < 4; i++) { const q = 1 - Math.abs(this.n1(x * f + i * 7, z * f)); v += a * q * q; a *= .5; f *= 2.1; }
    return (PASS.floor + 3 * this.n2(x * .04, z * .04) + 118 * (this.easy ? smooth(25, 84, u) : smooth(7, 40, u)) * (.5 + .75 * v)) * end * out - 6 * (1 - end * out);
  }
  free() { this.root.removeFromParent(); this.root.traverse(o => o.geometry?.dispose()); }
}
