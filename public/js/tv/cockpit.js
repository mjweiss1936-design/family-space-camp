// The cockpit for a battle: a window frame and a console that ride along with the camera.
// Left on the console: a small model of what we are facing. Right: a round radar with everything around us. Hyperspeed (1991) did it this way.
import * as THREE from 'three';
import { Geo, FEEL } from '../geo.js';
import { lit, glow, halo } from '../mats.js';
import { clamp } from '../util.js';

const T0 = Math.tan(23 * Math.PI / 180);
export class Cockpit {
  constructor(cam, model) {
    this.cam = cam; const root = this.root = new THREE.Group(), h = new Geo(false, 2), l = new Geo(); cam.add(root); h.as(FEEL.steel);
    // the console: a sloping table with a dark pit, seen from your chair
    h.rbox(5.4, .12, 1.7, .05, '#2b3358', { y: -.62, z: -1.62, rx: .22 }).rbox(5.4, .07, .1, .03, '#8d9ac4', { y: -.4, z: -2.43 }).rbox(5.4, .05, .06, .02, '#e07a3a', { y: -.45, z: -2.38 });
    for (const s of [-1, 1]) { h.rbox(.95, .5, .5, .09, '#39446f', { x: s * 1.72, y: -.44, z: -1.95, ry: s * -.5, rx: .2 }); for (let i = 0; i < 12; i++) l.rbox(.07, .03, .02, .008, ['#ff5d4a', '#ffc62e', '#4ae0a0', '#58c8ff'][(i * 7 + (s > 0 ? 1 : 0)) % 4], { x: s * (1.42 + i % 4 * .11), y: -.3 - Math.floor(i / 4) * .07, z: -1.66 - i % 4 * .06 }); h.cyl(.07, .1, 3, '#2b3358', { x: s * 1.78, y: .5, z: -2.3, rz: s * .2 }, 16).cyl(.02, .02, 3, '#e07a3a', { x: s * 1.71, y: .5, z: -2.24, rz: s * .2 }, 8); }
    h.rbox(5.4, .16, .3, .06, '#2b3358', { y: .98, z: -2.3 });
    for (const x of [-.72, .72]) { h.cyl(.45, .47, .05, '#141a33', { x, y: -.545, z: -1.72, rx: .22 }, 56).ring(.455, .018, '#8d9ac4', { x, y: -.52, z: -1.72, rx: Math.PI / 2 + .22 }, 60); }
    root.add(new THREE.Mesh(h.build(), lit({ rim: .35 })), new THREE.Mesh(l.build(), glow()));
    const lamp = new THREE.PointLight('#9ac8ff', 2.2, 5, 1.6); lamp.position.set(0, .5, -1.1); root.add(lamp);
    // what we are facing
    this.model = model; model.scale.setScalar(.037); model.position.set(-.72, -.34, -1.72); root.add(model); this.beam = halo('#58d6ff', .95, { opacity: .28, fog: false }); this.beam.material.depthTest = false; this.beam.position.set(-.72, -.4, -1.78); root.add(this.beam);
    // the radar
    const R = this.radar = new THREE.Group(); R.position.set(.72, -.505, -1.72); R.rotation.x = .22; root.add(R); const line = (r, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - .005, r + .005, 60), new THREE.MeshBasicMaterial({ color: '#4affb0', transparent: true, opacity: o, fog: false, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; R.add(m); return m; }; for (const r of [.14, .27, .4]) line(r, .75); this.wave = line(.4, .5);
    const x = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([[-.4, 0, 0], [.4, 0, 0], [0, 0, -.4], [0, 0, .4]].map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: '#2a9a78', fog: false })); R.add(x); const us = new Geo(); us.cone(.022, .06, '#ffffff', { rx: -Math.PI / 2, y: .01 }, 4); R.add(new THREE.Mesh(us.build(), glow({ fog: false })));
    this.pool = Array.from({ length: 12 }, () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#fff', fog: false }), b = new THREE.Mesh(new THREE.SphereGeometry(.018, 12, 10), m), s = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, 1, 5), m); g.add(b, s); g.b = b; g.s = s; g.m = m; R.add(g); return g; });
  }
  // blips: [x, height, distance, color, big], x and height in meters from our nose, back: we look out of the rear window
  tick(t, blips, spin = 1) {
    this.root.scale.set(Math.tan(this.cam.fov * Math.PI / 360) / T0, Math.tan(this.cam.fov * Math.PI / 360) / T0, 1); this.model.rotation.set(.25, t * .7 * spin, 0); this.beam.material.opacity = .17 + Math.sin(t * 3) * .05; const u = t * .6 % 1; this.wave.scale.setScalar(.05 + u); this.wave.material.opacity = .7 * (1 - u);
    this.pool.forEach((g, i) => { const b = blips[i]; g.visible = !!b; if (!b) return; const x = clamp(b[0] / 60, -1, 1) * .4, z = -clamp(b[2] / 70, 0, 1) * .4, k = Math.min(1, .4 / Math.max(.4, Math.hypot(x, z))), y = clamp(b[1] / 90, -.03, .14) + .035; g.position.set(x * k, 0, z * k); g.b.position.y = y; g.b.scale.setScalar(b[4] ? 1.7 + Math.sin(t * 8) * .25 : 1); g.s.scale.y = Math.abs(y); g.s.position.y = y / 2; g.m.color.set(b[3]); });
  }
}
