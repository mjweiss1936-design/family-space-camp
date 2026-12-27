// Everyone gathers at camp: scan the code, pick who you are, tap READY.
import * as THREE from 'three';
import { Scene } from './scene.js';
import { Camp, SPOTS } from './camp.js';
import { el } from './ui.js';
import { drawQR } from '../qr.js';
import { SLOT_COLORS } from '../people.js';

let camp; // built once, reused by the opening
export const theCamp = st => { camp ||= new Camp(st.w / st.h); camp.cam.aspect = st.w / st.h; camp.lift = 0; camp.shake = 0; camp.ship.position.y = 17.3; camp.ship.thrust(0, 0); camp.u.up.value = 0; camp.pose(0); camp.mood(st.look); return camp; };
export class Lobby extends Scene {
  enter() {
    this.noCap = true; if (this.g.practice === undefined) { let t = null; try { t = localStorage.getItem('fsc-trained'); } catch {} this.g.practice = !t; } this.camp = theCamp(this.st); this.st.custom = this.camp; for (const p of this.g.crew) if (p) p.ready = false; this.au.play('camp'); this.left = -1;
    const L = el('lobby'), top = el('', '<h1>Family Space<br><span>Fun Zone</span></h1>', 'header'), card = this.card = el('card'); this.qr = document.createElement('canvas'); this.info = el(''); card.append(this.qr, this.info); top.append(card); const foot = el('', '', 'footer'); this.btn = el('pill', '', 'button'); this.btn.textContent = '▶ Full screen with sound'; this.btn.onclick = () => { this.g.full(); this.btn.hidden = true; }; foot.append(this.btn); this.hint = el('hint'); foot.prepend(this.hint); foot.style.gap = 'calc(var(--u)*4)'; foot.style.alignItems = 'center'; L.append(top, foot);
    this.names = el('names'); this.ui.layer.append(this.names, L); this.tags = SPOTS.map((s, i) => { const d = el(''); d.style.color = SLOT_COLORS[i]; this.names.append(d); return d; }); this.recode(); this.sync(); this.bored = 14; this.run((function* () { yield 1.5; this.st.warm(); }).call(this));
  }
  leave() { this.st.custom = null; }
  recode() { drawQR(this.qr, this.g.url); this.info.innerHTML = '<p></p><b></b><p></p>'; const [a, b, c] = this.info.children; a.textContent = 'Point your phone’s camera here'; b.textContent = this.g.code; c.textContent = `or go to ${location.host}/play`; }
  crewChanged() { this.sync(); }
  looked() { this.sync(); }
  sync() { this.camp.crew(this.g.crew.map(p => p?.on ? { look: p.look, ready: p.ready, wave: p.wave > 0 } : null)); }
  phone(p) { return ['pick', { ready: p.ready, n: this.g.on.length, stop: this.g.save.stop, practice: !!this.g.practice, go: this.left > 0 }]; }
  input(p, [k, a]) { if (k === 'practice') { this.g.practice = !!a; this.au.fx('tick'); this.g.refresh(); } if (k === 'ready') { p.ready = !!a; this.au.fx(a ? 'ok' : 'tick'); this.sync(); this.g.refresh(); } }
  enterKey() { if (this.g.on.length) { for (const p of this.g.on) p.ready = true; this.sync(); this.g.refresh(); } }
  tick(dt) {
    super.tick(dt); const on = this.g.on, all = on.length > 0 && on.every(p => p.ready); this.sync();
    if (all && this.left < 0) { this.left = 3.4; this.g.refresh(); } if (!all && this.left >= 0) { this.left = -1; this.ui.count(null); this.g.refresh(); }
    if (this.left >= 0) { const a = Math.ceil(this.left); this.left -= dt; if (Math.ceil(this.left) !== a && this.left > 0) this.au.fx('count', 0); if (this.left <= 0) { this.au.fx('count', 1); const s = this.g.save; this.g.go(this.g.practice ? 'camp' : s.stop > 1 || s.seen ? 'map' : 'intro'); return; } }
    this.hint.textContent = this.left >= 0 ? `Here we go! ${Math.max(1, Math.ceil(this.left))}` : !on.length ? 'Scan the code to join the crew' : all ? '' : `${on.filter(p => p.ready).length} of ${on.length} ready. Tap READY on your phone`;
    this.btn.hidden = !!document.fullscreenElement && this.au.ready;
    this.bored -= dt; if (this.bored < 0) { this.bored = 16; this.camp.botO = { point: 1 }; this.run((function* () { yield 2.5; this.camp.botO = {}; }).call(this)); }
    const v = new THREE.Vector3(); this.tags.forEach((d, i) => { const p = this.g.crew[i]; d.hidden = !p?.on; if (!p?.on) return; v.set(SPOTS[i][0], -.08, SPOTS[i][1]).project(this.camp.cam); d.style.left = (v.x * .5 + .5) * 100 + '%'; d.style.top = (.5 - v.y * .5) * 100 + '%'; const t = p.name + (p.ready ? ' ✓' : ''); if (d.textContent !== t) d.textContent = t; });
  }
}
