// Picking an avatar, waiting between scenes, and choosing the next world.
import * as THREE from 'three';
import { cleanName, Person, KINDS, SKINS, HAIRS, SLOT_COLORS } from '../people.js';
import { lit, shadow } from '../mats.js';
import { Geo, FEEL } from '../geo.js';
import { indoors } from '../look.js';
import { makePlanet, Sky } from '../space.js';
import { FOODS } from '../food.js';
import { el } from './main.js';
import { damp, clamp } from '../util.js';

const lights = (s, r) => { s.environment = indoors(r); s.environmentIntensity = .7; s.add(new THREE.HemisphereLight('#ffffff', '#6a6ab0', 1.1)); const d = new THREE.DirectionalLight('#fff2dc', 2.4); d.position.set(-2, 3, 4); s.add(d); return s; };
// Your character, standing on the left side of the screen.
class Me {
  constructor(app) {
    this.app = app; const S = this.scene = lights(new THREE.Scene(), app.r); this.cam = new THREE.PerspectiveCamera(26, 2, .1, 60); this.pop = 1;
    // a little stage: a wall of soft light with stars, a round metal platform and a slow ring of light behind you
    this.u = { c: { value: new THREE.Color() }, t: { value: 0 } }; const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), new THREE.ShaderMaterial({ depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform vec3 c;uniform float t;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 p=q-vec2(0.,.2);float r=length(p*vec2(1.,1.15));vec3 k=mix(vec3(.012,.018,.07),vec3(.03,.05,.19),smoothstep(-3.,4.,q.y));k+=mix(c,vec3(.25,.4,1.),.45)*(.42*exp(-r*r*.16)+.05*exp(-r*.35));for(int i=0;i<2;i++){vec2 z=q*(1.7+float(i)*1.9),f=floor(z);float s=h(f+float(i)*7.);vec2 o=fract(z)-.5-(vec2(h(f+3.),h(f+9.))-.5)*.7;k+=vec3(.8,.9,1.)*step(.8,s)*smoothstep(.07*s,.0,length(o))*(.5+.5*sin(t*(1.+s*2.)+s*40.))*.9;}gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); wall.position.z = -7; wall.renderOrder = -9; S.add(wall);
    const g = new Geo(false, 3); g.lathe([[0, -.02], [.74, -.02], [.8, -.05], [.82, -.12], [.76, -.16], [.9, -.2], [.96, -.27], [.94, -.42], [0, -.42]].reverse(), '#5f6ea8', { feel: FEEL.steel }, 72); for (let i = 0; i < 24; i++) { const n = i / 24 * Math.PI * 2; g.rbox(.05, .02, .03, .008, '#2b3250', { x: Math.cos(n) * .64, z: Math.sin(n) * .64, y: -.012, ry: -n }); } S.add(new THREE.Mesh(g.build(), lit()), shadow(.5));
    this.neon = new THREE.MeshBasicMaterial(); const ring = new THREE.Mesh(new THREE.TorusGeometry(.79, .014, 10, 90).rotateX(Math.PI / 2), this.neon); ring.position.y = -.155; S.add(ring); const h = new Geo(); for (let i = 0; i < 40; i++) { const n = i / 40 * Math.PI * 2, L = i % 5 ? .035 : .1; h.box(.014, L, .01, '#ffffff', { x: Math.cos(n) * (1.12 + L / 2), y: Math.sin(n) * (1.12 + L / 2), rz: n - Math.PI / 2 }); } h.ring(1.09, .006, '#ffffff', {}, 90).ring(1.26, .004, '#ffffff', {}, 90); this.dial = new THREE.Mesh(h.build(), this.soft = new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false })); this.dial.position.set(0, .98, -1.4); S.add(this.dial);
    this.rim = [-1, 1].map(s => { const l = new THREE.DirectionalLight('#ffffff', 3); l.position.set(s * 3, 2.2, -3.4); S.add(l); return l; });
  }
  tint(c) { this.u.c.value.set(c); this.neon.color.set(c).lerp(new THREE.Color('#ffffff'), .25).multiplyScalar(2.6); this.soft.color.set(c).lerp(new THREE.Color('#ffffff'), .3); this.rim[0].color.set(c); this.rim[1].color.set('#9fc4ff'); }
  set(look, cap) { const c = SLOT_COLORS[this.app.slot]; if (!this.p) { this.p = new Person(look, c); this.p.root.rotation.y = Math.PI; this.scene.add(this.p.root); } const key = JSON.stringify([look.a, look.s, look.h, c]); if (this.key !== key) { this.key = key; this.p.set(look, c); this.tint(c); this.pop = .6; } this.p.wear({ cap: !!cap }); }
  fit(share) { const { W, H } = this.app; this.cam.aspect = W / H; this.cam.setViewOffset(W, H, W * (.5 - share), 0, W, H); this.cam.position.set(0, 1.05, 5.4); this.cam.lookAt(0, .93, 0); this.cam.updateProjectionMatrix(); }
  tick(dt, pose) { this.u.t.value += dt; this.dial.rotation.z -= dt * .06; this.pop = damp(this.pop, 1, 10, dt); if (!this.p) return; const k = this.p.k * (this.pop + Math.sin(this.pop * Math.PI) * .16); this.p.root.scale.set(k, k * (2 - this.pop), k); this.p.root.rotation.y = Math.PI + Math.sin(this.app.time * .8) * .28; this.p.pose(dt, pose); }
  draw() { this.app.view(this.scene, this.cam); }
}
let me; const myself = app => me ||= new Me(app);
const faces = {};
function face(app, look, cv) { // a little portrait for each button
  const k = JSON.stringify([look, app.slot]), g = cv.getContext('2d'); if (!faces[k]) { const r = app.r, s = lights(new THREE.Scene(), r), c = new THREE.PerspectiveCamera(24, 1, .1, 10), p = new Person(look, SLOT_COLORS[app.slot]), t = new THREE.WebGLRenderTarget(128, 128, { samples: 4, colorSpace: THREE.SRGBColorSpace }); s.background = new THREE.Color('#35489f'); p.root.rotation.y = Math.PI - .25; p.root.scale.setScalar(1); s.add(p.root); c.position.set(0, 1.62, 1.12); c.lookAt(0, 1.578, 0); r.setRenderTarget(t); r.render(s, c); const b = new Uint8Array(128 * 128 * 4); r.readRenderTargetPixels(t, 0, 0, 128, 128, b); r.setRenderTarget(null); t.dispose(); const im = new ImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, j = ((127 - y) * 128 + x) * 4; im.data[i] = b[j]; im.data[i + 1] = b[j + 1]; im.data[i + 2] = b[j + 2]; im.data[i + 3] = 255; } faces[k] = im; } g.putImageData(faces[k], 0, 0);
}

export class Pick {
  constructor(app) { this.app = app; }
  enter(d) {
    const a = this.app; this.d = d; a.look ||= { a: a.slot % 2, s: 1, h: 0 }; this.look = { ...a.look }; this.me = myself(a); const P = el('pick'), left = el('me'), nm = this.nm = el('', '', 'input'), S = el('', '', 'section');
    Object.assign(nm, { maxLength: 14, value: this.look.n || '', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' }); nm.setAttribute('autocorrect', 'off'); nm.setAttribute('aria-label', 'Your name'); left.append(el('', '✏️ Your name:', 'small'), nm);
    const named = () => { clearTimeout(this.wait); const n = cleanName(nm.value).trim(); if (n === (this.look.n || '')) return; this.look.n = n; a.choose({ ...this.look }); }; nm.oninput = () => { const c = cleanName(nm.value); if (c !== nm.value && !nm.isComposing) nm.value = c; clearTimeout(this.wait); this.wait = setTimeout(named, 350); }; nm.onkeydown = e => { if (e.key === 'Enter') nm.blur(); }; nm.onblur = () => { nm.value = cleanName(nm.value).trim(); named(); scrollTo(0, 0); }; this.named = named;
    const who = el('who'); this.faces = KINDS.map((k, i) => { const b = el('', '', 'button'), c = document.createElement('canvas'); c.width = c.height = 128; b.append(c, k.name); b.onclick = () => this.set({ a: i, h: k.hair }); who.append(b); return b; });
    const row = el('row'); this.skins = SKINS.map((c, i) => { const b = el('', '', 'i'); b.style.setProperty('--k', c); b.onclick = () => this.set({ s: i }); row.append(b); return b; }); row.append(el('', '', 's')); this.hairs = HAIRS.map((c, i) => { const b = el('', '', 'i'); b.style.setProperty('--k', c); b.onclick = () => this.set({ h: i }); row.append(b); return b; });
    const end = el('end'); this.go = el('btn go', '', 'button'); this.go.onclick = () => { nm.blur(); named(); if (this.d.late) { a.begin(); return; } a.send(['ready', !this.d.ready]); }; this.note = el('', '', 'p'); this.one = el('btn soft one', '', 'button'); this.one.onclick = () => a.send(['practice', !this.d.practice]); end.append(this.go, this.one, this.note); S.append(left, who, row, end); P.append(el('gap'), S); a.ui.append(P); this.update(d); this.paint();
  }
  set(o) { Object.assign(this.look, o); this.app.choose({ ...this.look }); this.paint(); if (this.d.ready) this.app.send(['ready', false]); }
  paint() { const l = this.look, a = this.app; this.me.set(l); this.nm.placeholder = KINDS[l.a].name; this.faces.forEach((b, i) => { b.className = i === l.a ? 'on' : ''; face(a, { a: i, s: l.s, h: i === l.a ? l.h : KINDS[i].hair }, b.firstChild); }); this.skins.forEach((b, i) => b.className = i === l.s ? 'on' : ''); this.hairs.forEach((b, i) => b.className = i === l.h ? 'on' : ''); }
  crew() { if (this.slot !== this.app.slot) { this.slot = this.app.slot; this.paint(); } }
  update(d) { this.d = d; this.one.hidden = !!d.late; if (d.late) { this.go.textContent = 'Join in!'; this.note.textContent = 'They already started. Pick who you want to be, then jump in!'; return; } this.one.textContent = d.practice ? '🎓 Practice first: ON' : '🎓 Practice first: off'; this.one.classList.toggle('on', !!d.practice); this.go.textContent = d.ready ? '✓ Ready!' : "I'm ready!"; this.go.classList.toggle('soft', !!d.ready); this.note.textContent = d.go ? 'Here we go!' : d.ready ? 'Waiting for the others. Tap again to change your mind.' : d.stop > 1 ? `Your crew is at stop ${d.stop}. Tap when you're ready to carry on.` : 'Pick who you want to be, then tap here. Look at the TV!'; }
  fit() { this.me?.fit(.155); }
  tick(dt) { this.me.tick(dt, { cheer: this.d.ready }); }
  draw() { this.me.draw(); }
  leave() { this.named?.(); }
}

// Watching the TV. You can still wave.
export class Wait {
  constructor(app) { this.app = app; }
  enter(d) { const a = this.app; this.me = myself(a); this.me.set(a.look || { a: 0, s: 1, h: 0 }, d.cap); const W = el('wait'), b = this.box = el(''); W.append(b); a.ui.append(W); this.wave = 0; this.update(d); }
  update(d) { this.d = d; this.me.set(this.app.look || { a: 0, s: 1, h: 0 }, d.cap); const h = el('', d.title || 'Look at the TV!', 'h2'), p = el('', d.text || '', 'p'), row = el('row'), w = el('btn', '👋 Wave', 'button'); w.onclick = () => { this.wave = 1.6; this.app.send(['wave']); }; if (d.btn) { const b = el('btn go huge', d.btn[0], 'button'); if (d.btn[1] === 'locked') Object.assign(b.style, { background: '#6a7288', color: '#dfe4f0', boxShadow: 'none' }); b.onpointerdown = () => { this.wave = .7; this.app.send(['tap', d.btn[1]]); b.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], 150); }; row.append(b); } else if (d.btns) for (const [t, k] of d.btns) { row.classList.add('three'); if (d.icons) row.classList.add('icons'); const b = el('btn' + (k === 'again' ? ' go' : ''), t, 'button'); b.onclick = () => { this.wave = .7; this.app.send(['tap', k]); }; row.append(b); } else row.append(w); if (d.skip) { const s = el('btn soft', 'Skip ▸', 'button'); s.onclick = () => this.app.send(['skip']); row.append(s); } this.box.replaceChildren(h, p, row); }
  fit() { this.me?.fit(.2); }
  tick(dt) { this.wave = Math.max(0, this.wave - dt); this.me.tick(dt, { wave: this.wave > 0, cheer: this.d.cheer }); }
  draw() { this.me.draw(); }
  leave() {}
}

// The galaxy map: the Captain picks, everyone else points.
// The breakfast machine: big pictures, one tap.
export class Menu {
  constructor(app) { this.app = app; }
  enter() {
    const a = this.app; if (!this.scene) { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 2, .1, 100); this.sky = new Sky(a.r, 256); this.scene.background = this.sky.set('gold'); }
    const box = el('menu'), cards = el('cards'); box.append(el('', 'What would you like to eat?', 'h2'), cards); FOODS.forEach(([, icon, name], i) => { const b = el('', '', 'button'); b.append(el('', icon, 'b'), el('', name, 'small')); b.onclick = () => { for (const c of cards.children) c.className = c === b ? 'on' : ''; a.send(['eat', i]); }; cards.append(b); }); a.ui.append(box);
  }
  update() {}
  fit() { if (this.cam) { this.cam.aspect = this.app.W / this.app.H; this.cam.updateProjectionMatrix(); } }
  tick(dt) { this.cam.rotation.y += dt * .02; }
  draw() { this.app.view(this.scene, this.cam); }
  leave() {}
}
// Somebody asked you something. Tap an answer; you can still change your mind.
export class Talk {
  constructor(app) { this.app = app; }
  enter(d) { const a = this.app; if (!this.scene) { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 2, .1, 100); this.sky = new Sky(a.r, 256); this.scene.background = this.sky.set('rose'); } this.box = el('answers'); this.h = el('', '', 'h2'); this.rows = el(''); this.box.append(this.h, this.rows); a.ui.append(this.box); this.key = ''; this.update(d); }
  update(d) { const key = JSON.stringify([d.title, d.opts]); if (key !== this.key) { this.key = key; this.mine = undefined; this.h.textContent = d.title; this.box.classList.toggle('many', d.opts.length > 3); this.rows.replaceChildren(...d.opts.map(([icon, text], i) => { const b = el('', '', 'button'); b.append(el('', icon, 'b'), el('', text, 'span')); b.onpointerdown = () => { this.mine = i; this.app.send(['pick', i]); this.mark(); }; return b; })); } if (d.pick !== undefined) this.mine = d.pick; this.mark(); }
  mark() { [...this.rows.children].forEach((b, i) => b.className = i === this.mine ? 'on' : ''); }
  fit() { if (this.cam) { this.cam.aspect = this.app.W / this.app.H; this.cam.updateProjectionMatrix(); } }
  tick(dt) { this.cam.rotation.y += dt * .02; }
  draw() { this.app.view(this.scene, this.cam); }
  leave() {}
}
export class Choose {
  constructor(app) { this.app = app; }
  enter(d) {
    const a = this.app; if (!this.scene) { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 2, .1, 100); this.sky = new Sky(a.r, 256); this.scene.background = this.sky.set('drift'); this.balls = []; }
    this.box = el('choose'); this.h = el('', '', 'h2'); this.cards = el('cards'); this.box.append(this.h, this.cards); a.ui.append(this.box); this.key = ''; this.update(d);
  }
  update(d) {
    this.d = d; const cap = d.cap; this.h.textContent = cap ? 'Captain! Pick our next world' : 'Tap the one you like. The Captain decides!'; const key = JSON.stringify(d.worlds); if (key !== this.key) { this.key = key; for (const b of this.balls) this.scene.remove(b); this.balls = d.worlds.map((w, i) => { const p = makePlanet(w.look, { segs: 40 }); this.scene.add(p); return p; }); this.cards.replaceChildren(...d.worlds.map((w, i) => { const b = el('', w.name, 'button'); b.append(el('', w.note, 'small')); b.onclick = () => { this.mine = i; this.app.send(['pick', i]); this.mark(); }; return b; })); this.fit(); } this.mark();
  }
  mark() { [...this.cards.children].forEach((b, i) => b.className = i === (this.d.pick ?? this.mine) ? 'on' : ''); }
  fit() { if (!this.balls) return; const { W, H } = this.app, n = this.balls.length; this.cam.aspect = W / H; this.cam.position.set(0, 0, 10); this.cam.updateProjectionMatrix(); const h = 2 * 10 * Math.tan(Math.PI / 12), w = h * W / H; this.balls.forEach((b, i) => { b.position.set((i - (n - 1) / 2) * w / n * .97, h * .02, 0); b.scale.setScalar(Math.min(h * .25, w / n * .34)); }); }
  tick(dt) { this.balls.forEach((b, i) => { b.spin.rotation.y += dt * .25; b.u.t.value += dt; }); }
  draw() { this.app.view(this.scene, this.cam); }
  leave() { this.mine = undefined; }
}
