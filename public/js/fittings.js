// The parts of the ship that move: chairs, the four sets of controls, the resource tubes and the core.
import * as THREE from 'three';
import { Geo, FEEL, mix } from './geo.js';
import { glow, glass, halo, tex } from './mats.js';
import { crystal, liquid } from './shine.js';
import { crewMat, shardGeo } from './people.js';
import { SEATS, TUBES, CORE } from './ship.js';
import { damp, clamp } from './util.js';

export const ROLES = ['nav', 'pilot', 'gun', 'eng'];   // chairs from left to right
export const ROLE = { pilot: { name: 'Pilot', icon: '🕹️' }, gun: { name: 'Gunner', icon: '🎯' }, eng: { name: 'Engineer', icon: '🛡️' }, nav: { name: 'Navigator', icon: '📡' } };
export const RESOURCES = [
  { id: 'water', name: 'Fresh water', color: '#3fb6ff', icon: '💧' }, { id: 'seeds', name: 'Mana seeds', color: '#7be04a', icon: '🌱' },
  { id: 'crystal', name: 'Fusion crystals', color: '#ff74d4', icon: '🔮' }, { id: 'serum', name: 'Core reactor serum', color: '#ffa53a', icon: '🧪' },
  { id: 'dark', name: 'Dark matter', color: '#9a6bff', icon: '🌑' },
];
const TOP = .9, TZ = -37.29;
const BLACK = '#10171e', GRAPHITE = '#28343f', CLOTH = '#37424a', ALLOY = '#96a3ae', BONE = '#c7c7bf', BRASS = '#cb8f39', ICE = '#81d8eb';
const COAT = [.42, .46, .15, 0], EDGE = [.34, .69, .12, 0], LED = [.56, .04, 0, .63];
const mesh = (f, m = crewMat()) => { const g = new Geo(); f(g.as(COAT)); return new THREE.Mesh(g.build(), m); };

// The four stations share a single chart and stencil sheet. The overhead instruments carry live data.
function panelArt(g) {
  g.fillStyle = '#09141c'; g.fillRect(0, 0, 1024, 512);
  g.textBaseline = 'middle'; g.lineWidth = 3;
  const line = (x, y, u, v) => { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); };
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(i * 256, 0);
    g.fillStyle = '#143744'; g.fillRect(0, 0, 256, 31);
    g.fillStyle = '#def4f8'; g.font = 'bold 21px monospace';
    g.fillText(['ORBIT  /  TRACK', 'PITCH  /  TRIM', 'RADAR  /  LOCK', 'PWR  /  FLOW'][i], 10, 17);
    g.fillStyle = '#fdbe62'; g.fillRect(214, 10, 29, 9);
    g.strokeStyle = '#326070';
    for (let y = 44; y < 180; y += 24) line(6, y, 250, y);
    for (let x = 32; x < 256; x += 32) line(x, 35, x, 178);
    g.strokeStyle = ICE;
    if (i === 0) {
      for (let k = 0; k < 3; k++) {
        g.beginPath(); g.ellipse(125, 108, 30 + k * 37, 16 + k * 18, -.34, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#fff'; g.fillRect(120, 103, 10, 10); g.fillRect(191, 120, 10, 10);
    } else if (i === 1) {
      g.fillStyle = '#1f586d'; g.fillRect(43, 39, 170, 65);
      for (let n = -3; n <= 3; n++) { const w = n ? n % 2 ? 29 : 48 : 87; line(128 - w, 104 + n * 18, 128 + w, 104 + n * 18); }
      g.strokeStyle = '#ffc572'; g.lineWidth = 6; line(67, 104, 110, 104); line(146, 104, 189, 104);
      line(110, 104, 128, 116); line(128, 116, 146, 104);
    } else if (i === 2) {
      for (const r of [22, 57]) { g.beginPath(); g.arc(128, 105, r, 0, Math.PI * 2); g.stroke(); }
      line(46, 105, 111, 105); line(145, 105, 210, 105); line(128, 39, 128, 91); line(128, 119, 128, 172);
    } else {
      for (let k = 0; k < 8; k++) {
        const y = [72, 65, 104, 98, 80, 78, 52, 47][k];
        g.fillStyle = k === 2 ? '#efb45e' : ICE; g.fillRect(18 + k * 28, y, 16, 168 - y);
      }
    }
    g.fillStyle = '#e3e7dd'; g.font = 'bold 64px monospace'; g.textAlign = 'center'; g.fillText('07–0' + (i + 1), 128, 253);
    g.restore();
  }
  RESOURCES.forEach((r, i) => {
    const x = 204 * i;
    g.fillStyle = r.color; g.fillRect(x + 9, 328, 186, 8);
    g.fillStyle = '#edf5f8'; g.font = 'bold 88px monospace'; g.textAlign = 'center';
    g.fillText('0' + (i + 1), x + 102, 391);
    g.font = 'bold 21px sans-serif'; g.fillText(r.name.toUpperCase(), x + 102, 458, 186);
  });
}
function plate(g, x, y, z, w, h, u, v, du, dv, tilt = 0) {
  const x0 = x - w / 2, x1 = x + w / 2, dy = Math.cos(tilt) * h / 2, dz = Math.sin(tilt) * h / 2;
  const a = (u + 3) / 1024, b = (u + du - 3) / 1024, top = 1 - (v + 3) / 512, bottom = 1 - (v + dv - 3) / 512;
  g.quad([x0, y - dy, z + dz], [x1, y - dy, z + dz], [x1, y + dy, z - dz], [x0, y + dy, z - dz], '#ffffff', [a, bottom, b, bottom, b, top, a, top]);
}

// A latching bucket on a damped pedestal. Keep the shoulders below the smallest seated head.
function flightSeat(g) {
  g.as(EDGE).cyl(.36, .4, .07, GRAPHITE, { y: .135 }, 20).cyl(.21, .27, .075, ALLOY, { y: .2 })
    .cyl(.13, .13, .17, BLACK, { y: .3 }).cyl(.15, .15, .03, ALLOY, { y: .34 })
    .rbox(.71, .1, .61, .04, GRAPHITE, { y: .39, z: .02 });
  g.as(FEEL.cloth).rbox(.61, .13, .58, .055, CLOTH, { y: .48, z: .02 });
  for (let i = 0; i < 3; i++) g.rbox(.49, .174, .118, .032, CLOTH, { y: .63 + i * .18, z: .247 + i * .022, rx: .12 });
  g.as(COAT).rbox(.62, .67, .108, .048, GRAPHITE, { y: .79, z: .35, rx: .12 })
    .rbox(.455, .43, .047, .022, '#667480', { y: .818, z: .416, rx: .12 })
    .rbox(.39, .15, .04, .016, BLACK, { y: .924, z: .448 });
  for (let i = 0; i < 4; i++) g.box(.266, .014, .022, BLACK, { y: .665 + .043 * i, z: .416 + .005 * i });
  for (const s of [-1, 1]) {
    g.as(FEEL.cloth).rbox(.099, .55, .18, .045, '#242f36', { x: s * .27, y: .8, z: .227, rx: .14, rz: s * .08 });
    g.as(EDGE).rbox(.06, .59, .15, .024, ALLOY, { x: s * .298, y: .794, z: .34, rx: .12, rz: s * .085 })
      .cyl(.078, .078, .08, GRAPHITE, { x: s * .327, y: .543, z: .284, rz: Math.PI / 2 }, 12)
      .cyl(.036, .036, .016, ALLOY, { x: s * .37, y: .543, z: .284, rz: Math.PI / 2 }, 8)
      .rbox(.05, .23, .07, .016, ALLOY, { x: s * .37, y: .578, z: .11, rx: .22 })
      .rbox(.104, .075, .43, .027, BLACK, { x: s * .37, y: .71, z: .05, feel: FEEL.rubber })
      .box(.093, .041, .056, BRASS, { x: s * .37, y: .726, z: -.139 });
    for (const y of [.61, 1.02]) g.cyl(.019, .019, .022, BLACK, { x: s * (y < .9 ? .31 : .28), y, z: .327 + (y - .12) * .12, rx: Math.PI / 2 }, 8);
  }
  g.rbox(.38, .06, .044, .016, ALLOY, { y: 1.08, z: .45 });
}

// Behind the controls, two angled status panels with guards, trims and hard keys.
function dash(g, labels, index) {
  for (const s of [-1, 1]) {
    const x = s * .548;
    g.as(COAT).rbox(.56, .445, .18, .046, GRAPHITE, { x, y: 1.17, z: -.475, rx: -.28 })
      .rbox(.5, .38, .064, .025, BLACK, { x, y: 1.189, z: -.389, rx: -.28 })
      .rbox(.57, .036, .248, .015, ALLOY, { x, y: 1.388, z: -.5, rx: -.14 });
    plate(labels, x, 1.21, -.356, .425, .306, ((index + (s > 0 ? 1 : 0)) % 4) * 256, 0, 256, 184, .28);
    for (let j = 0; j < 5; j++) {
      const dx = x + (j - 2) * .091;
      g.box(.075, .036, .045, j === 0 ? BRASS : ALLOY, { x: dx, y: 1.017, z: -.305, rx: -.28 });
      g.box(.046, .014, .009, j === index ? ICE : '#516677', { x: dx, y: 1.018, z: -.279, rx: -.28, feel: LED });
    }
    g.as(EDGE).cyl(.046, .052, .075, ALLOY, { x: s * .71, y: .961, z: -.049, rx: .26 }, 12)
      .cyl(.037, .037, .012, BLACK, { x: s * .71, y: 1.002, z: -.038, rx: .26 }, 12);
    for (let n = 0; n < 3; n++) {
      const x = s * .735;
      g.box(.083, .032, .052, GRAPHITE, { x, y: .92 - n * .019, z: .083 + n * .072, rx: .26 });
      g.box(.054, .008, .024, n === 0 ? BRASS : ICE, { x, y: .941 - n * .019, z: .089 + n * .072, rx: .26, feel: LED });
    }
  }
}

// The outer cage stops short of the front of the glass so the meniscus stays visible.
function vessel(g, labels, i, color) {
  g.as(EDGE).cyl(.49, .52, .084, GRAPHITE, { y: .18 }, 24)
    .cyl(.43, .485, .127, ALLOY, { y: .279 }, 24)
    .cyl(.45, .45, .088, BLACK, { y: .374 }, 24)
    .cyl(.405, .438, .035, ALLOY, { y: .42 }, 24)
    .cyl(.455, .455, .08, BLACK, { y: 2.8 }, 24)
    .cyl(.425, .461, .195, ALLOY, { y: 2.932 }, 24)
    .cyl(.35, .42, .08, GRAPHITE, { y: 3.067 }, 24)
    .cyl(.264, .264, .115, '#71808a', { y: 3.147 }, 16);
  for (const y of [.38, 2.8]) {
    g.cyl(.459, .459, .023, color, { y, feel: LED }, 28, true);
    for (let n = 0; n < 8; n++) {
      const a = (n + .5) * Math.PI / 4;
      g.box(.066, .122, .052, ALLOY, { x: .45 * Math.sin(a), y, z: .45 * Math.cos(a), ry: a });
    }
  }
  // Rear manifold with pressure lines, collars and a dark surface behind the liquid.
  g.rbox(.72, 2.7, .122, .05, '#9fb0bd', { y: 1.62, z: -.494 });
  for (const s of [-1, 1]) {
    const x = s * .419;
    g.cyl(.052, .052, 2.4, '#657684', { x, y: 1.594, z: -.301 }, 10);
    for (const y of [.57, 1.57, 2.6]) g.cyl(.069, .069, .11, ALLOY, { x, y, z: -.301 }, 10);
    g.rbox(.081, 2.442, .104, .019, BONE, { x, y: 1.59, z: .047 })
      .box(.059, 2.28, .025, BLACK, { x, y: 1.59, z: .106 });
    for (const y of [.49, 2.672]) g.rbox(.136, .151, .153, .022, GRAPHITE, { x, y, z: .051 });
    for (let n = 0; n < 11; n++) g.box(n % 5 ? .027 : .064, .012, .01, n === 10 ? color : '#c6dfe5', { x, y: .62 + n * .193, z: .126, feel: LED });
  }
  g.rbox(.49, .406, .15, .031, BLACK, { y: 2.917, z: .389 })
    .rbox(.466, .391, .042, .018, '#596773', { y: 2.917, z: .46 });
  plate(labels, 0, 2.917, .484, .415, .35, i * 204, 318, 204, 175);
}

// What floats in each tube, so you can tell them apart from across the hall
const INSIDE = {
  water: () => Array.from({ length: 9 }, (_, i) => { const m = mesh(g => g.ball(.02 + (i % 3) * .012, '#dff4ff', {}, 8), glow({ hot: .4 })); m.position.set(Math.cos(i * 2.4) * .18, i * .26, Math.sin(i * 2.4) * .18 + .06); return Object.assign(m, { rise: .3 + (i % 3) * .12, spin: 0 }); }),
  seeds: () => Array.from({ length: 5 }, (_, i) => { const m = mesh(g => { g.as(FEEL.satin).ball(.07, '#fff0a8', { sy: 1.4, feel: FEEL.lamp }, 10).cyl(.012, .012, .16, '#3f9a3a', { y: .15 }, 6); for (let k = 0; k < 4; k++) { const a = k * 1.57; g.ball(.07, '#8be05a', { x: Math.cos(a) * .08, y: .2 + (k % 2) * .05, z: Math.sin(a) * .08, sy: .35, rz: Math.cos(a) * .5 }, 8); } }); m.position.set(Math.cos(i * 2.4) * .08, .72 + i * .42, Math.sin(i * 2.4) * .08); return Object.assign(m, { spin: .5 }); }),
  crystal: () => Array.from({ length: 6 }, (_, i) => { const m = new THREE.Group(), o = new THREE.Mesh(shardGeo(), crystal(1.6)); o.scale.setScalar(.8 + (i % 3) * .25); o.rotation.set(.5 * Math.cos(i * 2), i, .6 * Math.sin(i * 3)); m.add(o); m.position.set(Math.cos(i * 2.4) * .1, .72 + i * .34, Math.sin(i * 2.4) * .1); return Object.assign(m, { spin: .3 }); }),
  serum: () => Array.from({ length: 8 }, (_, i) => { const m = mesh(g => g.at(0, 0, 0, i * .8, g => { for (let k = 0; k < 9; k++) for (const s of [0, Math.PI]) { const a = k * .11 + s; g.ball(.026, s ? '#fff2c0' : '#ffd27a', { x: Math.cos(a) * .2, y: k * .028, z: Math.sin(a) * .2 }, 6); } }), glow({ hot: 1 })); m.position.y = .56 + i * .255; return Object.assign(m, { spin: 1.4 }); }),
  dark: () => Array.from({ length: 5 }, (_, i) => { const m = mesh(g => { g.ball(.1, '#050308', { feel: FEEL.gloss }, 16).ring(.17, .01, '#d8b8ff', { rx: 1.2 + i * .3, feel: FEEL.lamp }, 28); for (let k = 0; k < 5; k++) g.ball(.012, '#ffffff', { x: Math.cos(k * 1.3 + i) * .24, y: Math.sin(k * 2.1) * .16, z: Math.sin(k * 1.3 + i) * .24, feel: FEEL.lamp }, 5); }); m.position.y = .75 + i * .43; return Object.assign(m, { spin: 1.1 }); }),
};
export class Fittings {
  constructor(to) {
    this.root = new THREE.Group(); to.add(this.root); this.t = 0;
    const G = glow({ fade: .25 }), labels = new Geo(), seat = mesh(flightSeat);
    // Reuse the same seat geometry and batch the instrument housings by compartment.
    this.chairs = SEATS.map(({ x, z }, i) => {
      const c = seat.clone(); c.position.set(x, 0, z); this.root.add(c);
      plate(labels, x, .924, z + .471, .357, .123, i * 256, 202, 256, 92);
      return c;
    });
    this.root.add(mesh(g => {
      SEATS.forEach(({ x }, i) => g.at(x, 0, TZ, 0, () => labels.at(x, 0, TZ, 0, () => dash(g, labels, i))));
      g.at(SEATS[0].x - .28, TOP, TZ, 0, g => g.cyl(.274, .3, .106, ALLOY, { rx: .2 }, 28));
      g.at(SEATS[2].x + .22, TOP, TZ, 0, g => g.cyl(.118, .153, .088, ALLOY, { y: .023 }, 16));
      g.at(SEATS[2].x - .26, TOP, TZ, 0, g => {
        g.rbox(.36, .246, .106, .029, GRAPHITE, { y: .139, rx: -.28 })
          .box(.3, .19, .02, BLACK, { y: .154, z: .055, rx: -.28 });
        g.as(LED).ring(.061, .006, ICE, { y: .161, z: .067, rx: -.28 }, 18)
          .box(.217, .006, .01, ICE, { y: .161, z: .067, rx: -.28 })
          .box(.006, .16, .01, ICE, { y: .161, z: .067, rx: -.28 });
      });
      g.as(COAT).at(SEATS[3].x - .3, TOP, TZ, 0, g => {
        g.rbox(.44, .084, .158, .022, GRAPHITE, { y: .034 }).box(.365, .02, .046, BLACK, { y: .072 });
        for (const s of [-1, 1]) g.box(.052, .013, .014, BRASS, { x: s * .147, y: .078, z: .048 });
      });
      g.cyl(.2, .22, .105, GRAPHITE, { x: SEATS[3].x + .24, y: TOP, z: TZ }, 20);
    }));
    const put = (i, dx, o, y = TOP) => { o.position.set(SEATS[i].x + dx, y, TZ); this.root.add(o); return o; };
    this.scope = put(0, -.28, mesh(g => {
      g.cyl(.241, .241, .02, '#10242c', {}, 28);
      for (const r of [.085, .17]) g.ring(r, .004, '#4c9dae', { y: .012, rx: Math.PI / 2 }, 24);
      g.box(.008, .006, .22, ICE, { y: .015, z: -.11 });
    }, G), TOP + .067);
    this.scope.rotation.order = 'ZXY'; this.scope.rotation.x = .2;
    this.pads = ['#cd8963', '#86c9dd', '#8fbda6', '#dfb466'].map((c, k) => {
      const p = put(0, .2 + k % 2 * .24, mesh(g => {
        g.rbox(.185, .069, .16, .015, '#303f49').box(.123, .008, .032, c, { y: .036 });
      }, G), TOP + (k < 2 ? .084 : .018));
      p.position.z += k < 2 ? -.12 : .13; p.rotation.x = .26; return p;
    });
    this.yoke = put(1, 0, mesh(g => {
      g.as(EDGE).cyl(.047, .081, .268, ALLOY, { y: .1, z: .02, rx: .5 }, 12)
        .rbox(.62, .064, .083, .025, GRAPHITE, { y: .24, z: .1 })
        .rbox(.174, .127, .112, .025, ALLOY, { y: .246, z: .104 })
        .box(.081, .019, .011, ICE, { y: .261, z: .163, feel: LED });
      for (const s of [-1, 1]) {
        const x = s * .31;
        g.cap(.048, .156, BLACK, { x, y: .31, z: .1, feel: FEEL.rubber }, 10);
        g.cyl(.05, .05, .039, ALLOY, { x, y: .402, z: .1 }, 10).box(.038, .023, .041, BRASS, { x, y: .429, z: .1 });
      }
    }));
    this.stick = put(2, .22, mesh(g => g.cyl(.031, .046, .26, ALLOY, { y: .14 }, 10)
      .cap(.056, .133, BLACK, { y: .29, rx: .17, feel: FEEL.rubber }, 10)
      .rbox(.085, .065, .081, .018, GRAPHITE, { y: .379, z: .012 }).box(.04, .035, .041, '#be5634', { y: .364, z: -.042 })));
    this.lever = put(3, -.3, mesh(g => g.cyl(.025, .025, .32, ALLOY, { y: .16 }, 10)
      .rbox(.125, .069, .147, .026, BLACK, { y: .32, feel: FEEL.rubber }).box(.057, .01, .125, BRASS, { y: .355 })));
    this.shield = put(3, .24, mesh(g => g.cyl(.137, .154, .082, '#714827', { y: .035 }, 20)
      .cyl(.135, .139, .014, '#e6b461', { y: .08 }, 20)
      .cyl(.112, .112, .012, '#3d352d', { y: .09 }, 20), G), TOP + .05);
    // The pressure fittings keep the same clear opening as the original five tanks.
    const tankLabels = new Geo();
    this.root.add(mesh(g => TUBES.forEach(({ x, z }, i) => {
      g.at(x, 0, z, 0, () => tankLabels.at(x, 0, z, 0, () => vessel(g, tankLabels, i, RESOURCES[i].color)));
    })));
    const art = glow({ map: tex(1024, 512, panelArt), fade: .78, hot: .31 });
    this.root.add(new THREE.Mesh(labels.build(), art), new THREE.Mesh(tankLabels.build(), art));
    const pane = glass('#cfeaff', { body: .035, edge: .4, shine: 1.1, glow: .1 });
    const liquidBody = new THREE.CylinderGeometry(.32, .32, 1, 32, 1, true).translate(0, .5, 0);
    const liquidTop = new THREE.CylinderGeometry(.32, .32, .03, 32);
    const glassTube = new THREE.CylinderGeometry(.35, .35, 2.34, 32, 1, true);
    this.tubes = TUBES.map(({ x, z }, i) => {
      const r = RESOURCES[i], g = new THREE.Group(); g.position.set(x, 0, z); this.root.add(g);
      const fill = new THREE.Mesh(liquidBody, liquid(r.color)); fill.renderOrder = 2; fill.position.y = .44; fill.scale.y = .001; g.add(fill);
      const top = new THREE.Mesh(liquidTop, new THREE.MeshBasicMaterial({ color: mix(r.color, '#ffffff', .4).multiplyScalar(1.5) })); g.add(top);
      const pipe = new THREE.Mesh(glassTube, pane); pipe.position.y = 1.6; pipe.renderOrder = 3; g.add(pipe);
      const h = halo(r.color, 3.2, { opacity: 0 }); h.position.y = 1; g.add(h); const bits = INSIDE[r.id](r.color); for (const b of bits) { b.visible = false; b.y0 = b.position.y; g.add(b); }
      return { g, fill, top, h, bits, v: 0, want: 0 };
    });
    // the core: one big crystal grown from the pieces
    this.core = new THREE.Group(); this.core.position.set(CORE.x, 1.65, CORE.z); this.root.add(this.core); const m = crystal(1.6);
    this.crystals = Array.from({ length: 9 }, (_, i) => { const o = new THREE.Mesh(shardGeo(), m), a = i * 2.4, k = i ? 1.7 + (i % 3) * .35 : 3.3; o.position.set(i ? Math.cos(a) * .42 : 0, i ? ((i % 4) - 1.5) * .22 : 0, i ? Math.sin(a) * .42 : 0); o.rotation.set(i ? Math.sin(a) * .5 : 0, a, i ? -Math.cos(a) * .5 : 0); o.userData.k = k; this.core.add(o); return o; });
    this.coreGlow = halo('#4fb4ff', 7, { opacity: .8 }); this.core.add(this.coreGlow);
    // it floats in a big glass cylinder between two small blue stars, with hoops of light around them
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(1.27, 1.27, 1.86, 56, 1, true), glass('#bfe6ff', { body: .03, edge: .5, shine: 1.2, glow: .12 })); jar.position.set(CORE.x, 1.62, CORE.z); jar.renderOrder = 3; this.root.add(jar);
    this.stars = [-.62, .62].map((y, i) => { const g = new THREE.Group(); g.position.set(CORE.x, 1.62 + y, CORE.z); const G = glow({ hot: 1.2 }); g.add(mesh(q => { q.ball(.13, '#c9f1ff', {}, 18); for (let k = 0; k < 18; k++) { const b = Math.acos(1 - 2 * (k + .5) / 18), a = k * 2.4; q.cone(.022, .3, '#7fd4ff', { x: Math.sin(b) * Math.cos(a) * .24, y: Math.cos(b) * .24, z: Math.sin(b) * Math.sin(a) * .24, rz: -b * Math.cos(a), rx: b * Math.sin(a) }, 5); } }, G)); g.rings = [0, 1].map(k => { const m = mesh(q => q.ring(.62 + k * .26, .014, '#5fc4ff', { rx: Math.PI / 2 }, 56), G); g.add(m); return m; }); g.add(g.h = halo('#4fb4ff', 2, { opacity: .7 })); g.i = i; this.root.add(g); return g; }); this.coreK = 1; this.coreWant = 1;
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
    for (const u of this.tubes) { u.v = damp(u.v, u.want, 2.2, dt); const h = Math.max(.001, u.v * 2.3), on = u.v > .01; u.fill.scale.y = h; u.fill.visible = u.top.visible = on; u.top.position.y = .44 + h + Math.sin(t * 3) * .015; u.h.position.y = .5 + h / 2; u.h.material.opacity = on ? .4 + Math.sin(t * 2.2) * .08 : 0; u.h.scale.set(2.6, 1.6 + h * 1.2, 1); if (on) for (const [k, b] of u.bits.entries()) { b.visible = .44 + h > b.y0 + .1; b.rotation.y = t * b.spin; if (b.rise) b.position.y = .5 + (b.y0 + t * b.rise) % Math.max(.1, h - .1); else b.position.y = b.y0 + Math.sin(t * 1.1 + k * 2) * .03; } else for (const b of u.bits) b.visible = false; }
    this.coreK = damp(this.coreK, this.coreWant, 4, dt); const c = this.coreK; this.core.rotation.y = t * (.3 + c * .5); this.core.position.y = 1.65 + Math.sin(t * 1.5) * .06; this.crystals.forEach((o, i) => o.scale.setScalar(Math.max(.001, o.userData.k * clamp(c * this.crystals.length - i + (i ? 0 : .35), 0, 1)))); this.coreGlow.material.opacity = .15 + c * .65 + Math.sin(t * 3) * .05 * c; this.coreGlow.scale.setScalar(2 + c * 5);
    for (const g of this.stars) { const s = g.i ? 1 : -1, k = .3 + .7 * c; g.scale.setScalar(k * (1 + Math.sin(t * 2.6 + g.i * 2) * .04)); g.children[0].rotation.set(t * .5 * s, t * .7, 0); g.rings.forEach((r, j) => r.rotation.set(Math.sin(t * .6 + j * 2 + g.i) * .32, 0, Math.cos(t * .5 + j + g.i) * .32)); g.h.material.opacity = .25 + .5 * c; }
  }
}
