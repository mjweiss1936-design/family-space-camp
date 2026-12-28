// The phone page: joins a game, then shows whatever the TV asks for.
import * as THREE from 'three';
import { Link, savedId } from '../net.js';
import { SLOT_COLORS } from '../people.js';
import { ENV, GL } from '../mats.js';
import { Look, Pace } from '../look.js';
import { clamp } from '../util.js';
import { Pick, Wait, Choose, Menu, Talk } from './menus.js';
import { Seats } from './seats.js';
import { Eyes } from './eyes.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), as = (q.get('as') || '').replace(/\W/g, '');
export const el = (cls, text = '', tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k + as)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k + as, JSON.stringify(v)); } catch {} };

class App {
  constructor() {
    this.root = $('app'); this.ui = $('ui'); this.cover = $('cover'); this.slot = 0; this.look = read('fsc-look', null); this.crew = [null, null, null, null]; this.mode = null; this.known = !!this.look?.a?.toFixed; this.rtt = 0; this.manual = false; this.time = 0; this.beat = 0; this.paused = '';
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); GL.r = r; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; const L = this.lens = new Look(r, { levels: 5 }), D = Math.min(2, devicePixelRatio || 1); ENV.uHot.value = L.off ? 1 : 2.1; this.dpr = D;
    this.pace = new Pace([[1, 4, 5], [.82, 4, 5], [.7, 2, 4], [.56, 2, 4]], ([k, s, l]) => { this.dpr = D * k; L.grade(s, l); if (this.modes) this.fit(); });
    addEventListener('resize', () => this.fit()); addEventListener('orientationchange', () => setTimeout(() => this.fit(), 250)); this.fit(); this.guard();
    this.modes = { pick: new Pick(this), wait: new Wait(this), choose: new Choose(this), menu: new Menu(this), talk: new Talk(this), seat: new Seats(this), walk: new Eyes(this) };
    const c = this.corner = el('corner', '❚❚', 'button'); c.onclick = () => this.send(['pause', !this.paused]); c.hidden = true; this.root.append(c); this.over = el('over'); this.over.hidden = true; this.root.append(this.over);
    const code = (q.get('r') || '').toUpperCase(); /^[A-Z]{4}$/.test(code) ? this.join(code) : this.ask();
    let last = performance.now(); const frame = t => { requestAnimationFrame(frame); const dt = clamp((t - last) / 1000, 0, .05); if (!this.manual) this.pace.frame(t - last); last = t; if (!this.manual) { this.tick(dt); this.draw(); } }; requestAnimationFrame(frame);
  }
  /* ---- the screen: always sideways ---- */
  fit() { const w = innerWidth, h = innerHeight, p = this.rot = h > w; this.W = p ? h : w; this.H = p ? w : h; const s = this.root.style; s.width = this.W + 'px'; s.height = this.H + 'px'; s.transform = p ? `translate(${w}px,0) rotate(90deg)` : ''; this.root.classList.toggle('rot', p); this.r.setPixelRatio(this.dpr); this.r.setSize(this.W, this.H, false); this.lens.size(this.W * this.dpr, this.H * this.dpr); for (const m of Object.values(this.modes || {})) m.fit?.(); }
  at(e) { return this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  // keep Safari from zooming, scrolling, selecting or sleeping
  guard() {
    const no = e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }; for (const k of ['touchmove', 'gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(k, no, { passive: false }); let end = 0; document.addEventListener('touchend', e => { const t = Date.now(); if (t - end < 350 && e.target.tagName !== 'INPUT') { e.preventDefault(); if (e.target.tagName === 'BUTTON' || e.target.closest?.('button')) (e.target.closest('button')).click(); } end = t; }, { passive: false });
    const wake = async () => { try { if (!this.lock || this.lock.released) this.lock = await navigator.wakeLock?.request('screen'); } catch {} }; document.addEventListener('pointerdown', wake); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  }
  say(icon, text) { this.cover.hidden = !text; if (text) { const d = this.cover.firstElementChild; d.replaceChildren(el('', icon, 'b'), el('', text, 'p')); } }
  ask() { this.say('🚀', 'Type the four letters on the TV'); const i = document.createElement('input'); i.maxLength = 4; i.autocapitalize = 'characters'; i.autocomplete = 'off'; i.spellcheck = false; i.oninput = () => { const c = i.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) { i.blur(); history.replaceState(null, '', `?r=${c}${as ? '&as=' + as : ''}`); this.join(c); } }; this.cover.firstElementChild.append(i); }
  /* ---- the TV ---- */
  join(code) {
    this.say('🚀', 'Getting your space suit…');
    this.link = new Link('phone', code, savedId(localStorage, 'fsc-phone' + as), {
      status: (s, c) => { if (s === 'lost') this.say('📡', 'Reconnecting…'); else if (s === 'refused') this.say(c === 4003 ? '🙈' : '👋', c === 4003 ? 'This crew is full. Four is the most!' : c === 4001 ? 'You opened the game somewhere else. Close this page.' : 'The TV said no. Scan the code again.'); },
      message: m => this.hear(m),
    });
  }
  send(m) { this.link?.send(m); }
  hear(m) {
    const [k, a, b] = m;
    if (k === 'tv') { if (a) this.send(['hi', this.look, 1]); else this.say('📺', 'Waiting for the TV. Is the game open there?'); }
    else if (k === 'you') { this.slot = a; document.documentElement.style.setProperty('--c', SLOT_COLORS[a]); }
    else if (k === 'crew') { this.crew = a; if (a[this.slot] && !this.look) this.look = a[this.slot].look; this.mode?.crew?.(a); }
    else if (k === 'mode') { this.say('', ''); if (a === 'pick') this.known = true; if (!this.known) this.show('pick', { late: true }); else { this.show(a, b); if (!this.told && a !== 'pick') { this.told = true; this.send(['here']); } } }
    else if (k === 'p') { const r = performance.now() - a; this.rtt = this.rtt ? this.rtt * .8 + r * .2 : r; }
    else if (k === 'pause') { this.paused = a; this.over.hidden = !a; if (a) { const d = el(''), p = el('', 'Paused', 'p'), b = el('btn', 'Keep playing', 'button'); p.append(el('', a === 'on the TV' ? 'From the TV' : `${a} needs a minute`, 'small')); b.onclick = () => this.send(['pause', false]); d.append(p, b); this.over.replaceChildren(d); } }
    else this.mode?.hear?.(m);
  }
  show(name, data) {
    const m = this.modes[name] || this.modes.wait; this.corner.hidden = name === 'pick'; if (this.mode === m) { m.update(data); return; } this.mode?.leave(); this.ui.replaceChildren(); this.mode = m; this.name = name; this.lens.mood(); this.pace.pause(); m.enter(data); m.fit?.();
  }
  // someone new, in the middle of a game: first who you are, then straight in
  begin() { this.known = true; if (this.look) write('fsc-look', this.look); this.cover.hidden = true; this.send(['hi', this.look, 1]); }
  choose(look) { this.look = look; write('fsc-look', look); this.send(['hi', look, 0]); }
  /* ---- time ---- */
  tick(dt) { this.time += dt; this.beat += dt; if (this.beat > 2) { this.beat = 0; this.send(['p', Math.round(performance.now()), Math.round(this.rtt)]); } if (!this.paused) this.mode?.tick(dt); }
  draw() { this.mode?.draw(); }
  // every picture on the phone goes through here
  view(scene, cam, o = {}) { const L = this.lens; if (L.off) { this.r.render(scene, cam); return; } L.begin(); this.r.render(scene, cam); L.end({ time: this.time, ...o }); }
  step(secs, draw = true) { for (let t = 0; t < secs; t += 1 / 60) this.tick(1 / 60); if (draw) this.draw(); }
}

// A thumb stick with a fixed home in the lower left corner: always visible, never wanders off.
// A thumb that lands somewhere else still steers from there, but the home glows and calls it back (lost, see Eyes.thumb).
export class Stick {
  constructor(app, zone, { radius = 52, show = true, free = false } = {}) {
    Object.assign(this, { app, x: 0, y: 0, id: null, radius }); this.dom = el('stick'); this.dom.append(document.createElement('i')); if (show) zone.append(this.dom); this.zone = zone; this.idle = 0; this.away = false;
    zone.addEventListener('pointerdown', e => { if (this.id !== null) return; this.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch {} const p = app.at(e), h = this.home(), near = Math.hypot(p[0] - h[0], p[1] - h[1]) < 104; this.fixed = near; [this.ox, this.oy] = near ? h : p; this.dom.classList.add('held'); this.move(e); this.down?.(); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === this.id) this.move(e); }); const up = e => { if (e.pointerId !== this.id) return; this.id = null; this.reset(); this.up?.(); }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); void free;
  }
  // the middle of the circle on the screen
  home() { const r = this.zoneAt(), d = this.dom; return [r[0] + d.offsetLeft + d.offsetWidth / 2, r[1] + d.offsetTop + d.offsetHeight / 2]; }
  zoneAt() { let x = 0, y = 0, e = this.zone; while (e && e !== this.app.root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y]; }
  move(e) { const [px, py] = this.app.at(e); let dx = px - this.ox, dy = py - this.oy; const d = Math.hypot(dx, dy), R = this.radius, h = this.home(); this.away = Math.hypot(px - h[0], py - h[1]) > 118; if (!this.fixed && d > R * 1.35) { const k = (d - R * 1.35) / d; this.ox += dx * k; this.oy += dy * k; dx = px - this.ox; dy = py - this.oy; } const n = Math.hypot(dx, dy) || 1, m = n < R * .16 ? 0 : Math.min(1, n / R); this.x = dx / n * m; this.y = -dy / n * m; this.dom.firstChild.style.transform = `translate(${this.x * R}px,${-this.y * R}px)`; }
  reset() { this.id = null; this.x = this.y = 0; this.away = false; this.dom.classList.remove('held'); this.dom.firstChild.style.transform = ''; }
}
export const hold = (b, down, up) => { let id = null; b.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch {} b.classList.add('on'); down(e); }); const end = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('on'); up?.(e); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); };

window.phone = new App();
