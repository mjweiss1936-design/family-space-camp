// Words and bars on top of the TV picture.
import * as THREE from 'three';
import { LINES, CAST, VOICED } from '../lines.js';
import { Guide, okafor } from '../people.js';
import { audio } from './audio.js';
import { studio } from '../look.js';
import { clamp } from '../util.js';

const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export const root = document.getElementById('ui');

// A live little video call for whoever is talking.
class Portrait {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); this.r.setSize(256, 256, false); this.r.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene(); this.scene.add(new THREE.HemisphereLight('#ffffff', '#6a7ac0', 1.2)); const d = new THREE.DirectionalLight('#fff2dc', 2.2); d.position.set(-1, 1.5, -3); this.scene.add(d);
    this.scene.environment = studio(this.r); this.scene.environmentIntensity = .75; const rim = new THREE.DirectionalLight('#6fd0ff', 2.6); rim.position.set(2.5, 1.5, 2); this.scene.add(rim);
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 20); this.s = new Guide(); this.o = okafor(); this.scene.add(this.s.root, this.o.root); this.o.root.visible = false;
  }
  draw(dt, who, talk, panic) {
    const ok = who === 'okafor'; this.s.root.visible = !ok; this.o.root.visible = ok; this.cam.position.set(0, 1.7, -1.42); this.cam.lookAt(0, 1.625, 0);
    ok ? this.o.pose(dt, { nod: talk ? Math.sin(performance.now() / 130) * .05 : 0, look: Math.sin(performance.now() / 1900) * .12 }) : this.s.tick(dt, { talk, panic }); this.r.render(this.scene, this.cam);
  }
}

class UI {
  constructor() {
    this.fadeEl = el('fade'); this.flashEl = el('flash'); this.hullEl = el('hull', '<span>🚀</span><div class="bar"><i></i></div>'); this.todoEl = el('todo'); this.bigEl = el('big'); this.countEl = el('count');
    this.sayEl = el('say', '<canvas width="256" height="256"></canvas><div><b></b><p></p></div>'); this.pauseEl = el('paused', '<div>Paused<small></small></div>'); this.netEl = el('net'); this.miniEl = el('mini'); this.layer = el('layer');
    root.append(this.layer, this.hullEl, this.todoEl, this.countEl, this.bigEl, this.sayEl, this.miniEl, this.fadeEl, this.flashEl, this.pauseEl, this.netEl);
    for (const e of [this.hullEl, this.todoEl, this.countEl, this.pauseEl, this.netEl, this.miniEl]) e.hidden = true;
    this.face = new Portrait(this.sayEl.querySelector('canvas')); this.queue = []; this.now = null; this.panic = 0; this.name = '';
  }
  /* ---- talking ---- */
  // Lines wait their turn. now: true cuts in.
  say(id, { now = false, fill, name } = {}) {
    const l = LINES[id]; if (!l) { console.warn('no line', id); return; }
    if (now) { this.queue.length = 0; if (this.now) this.stop(); } if (this.queue.some(q => q.id === id) || this.now?.id === id) return;
    this.queue.push({ id, name, who: l[0], text: fill ? l[1].replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? '') : l[1] });
  }
  hush() { this.queue.length = 0; this.stop(); }
  stop() { if (!this.now) return; this.now = null; this.sayEl.classList.remove('on'); try { speechSynthesis.cancel(); } catch {} this.clip?.stop?.(); this.clip = null; audio.duck(1); }
  get talking() { return !!this.now || this.queue.length > 0; }
  start(q) {
    const n = this.now = { ...q, t: 0, chars: q.text.length, type: Math.max(.7, q.text.length * .036) }; n.end = n.type + .9 + q.text.length * .012;
    this.sayEl.className = 'say on ' + q.who; this.sayEl.querySelector('b').textContent = q.name || CAST[q.who] || ''; const p = this.sayEl.querySelector('p'); p.innerHTML = ''; n.words = []; for (const w of q.text.split(' ')) { const i = document.createElement('i'); i.textContent = w + ' '; p.append(i); n.words.push(i); } audio.duck(.55);
    if (VOICED.includes(q.id)) this.voice(q.id, n); else if (this.read) this.speak(q, n); else audio.babble(q.who, n.type);
  }
  async voice(id, n) { try { const b = await (await fetch(`voice/${id}.mp3`)).arrayBuffer(), d = await audio.ctx.decodeAudioData(b); if (this.now !== n) return; const s = this.clip = audio.ctx.createBufferSource(); s.buffer = d; s.connect(audio.ctx.destination); s.start(); n.type = d.duration * .92; n.end = n.t + d.duration + .35; } catch { audio.babble(n.who, n.type); } }
  speak(q, n) {
    try { const u = new SpeechSynthesisUtterance(q.text), v = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en')), ok = q.who === 'okafor'; u.voice = v.find(v => (ok ? /Samantha|Serena|Karen|Zira|Moira/ : /Daniel|Fred|Junior|Ralph|David|Alex/).test(v.name)) || v[0] || null; u.pitch = ok ? .85 : 1.15; u.rate = ok ? .95 : 1.08; u.onend = () => { if (this.now === n) n.end = Math.max(n.type, n.t + .3); }; n.type = q.text.length * .062; n.end = q.text.length * .11 + 2; speechSynthesis.speak(u); } catch { audio.babble(q.who, n.type); }
  }
  /* ---- bars and banners ---- */
  hull(v) { this.hullEl.hidden = v === null; if (v === null) return; this.hullEl.querySelector('i').style.width = clamp(v, 0, 100) + '%'; this.hullEl.className = 'hull ' + (v < 30 ? 'low' : v < 60 ? 'mid' : ''); }
  todo(list) { this.items = list; const k = JSON.stringify(list || []); if (k === this.todoKey) return; this.todoKey = k; this.todoEl.hidden = !list?.length; this.todoEl.replaceChildren(...(list || []).map(([icon, text, done]) => { const d = el(done ? 'done' : ''); d.textContent = icon + ' ' + (done ? '✓' : text); return d; })); }
  big(text, sub = '', secs = 2.4, color = '') { const b = this.bigEl; b.classList.remove('on'); void b.offsetWidth; b.textContent = text; b.style.color = color; if (sub) { const s = el('', '', 'small'); s.textContent = sub; b.append(s); } b.style.setProperty('--t', secs + 's'); b.classList.add('on'); }
  count(n) { this.countEl.hidden = n === null; if (n !== null) this.countEl.textContent = n; }
  fade(on, secs = .5) { this.fadeEl.style.transitionDuration = secs + 's'; this.fadeEl.style.opacity = on ? 1 : 0; }
  flash(color = '#fff', secs = .5) { const f = this.flashEl; f.style.transition = 'none'; f.style.background = color; f.style.opacity = .85; void f.offsetWidth; f.style.transition = `opacity ${secs}s`; f.style.opacity = 0; }
  net(text) { this.netEl.hidden = !text; this.netEl.textContent = text || ''; }
  pause(who) { this.pauseEl.hidden = !who; if (who) this.pauseEl.querySelector('small').textContent = who === 'on the TV' ? 'Press P to carry on' : `${who} needs a minute`; }
  clear(scene = '') { root.dataset.scene = scene; this.hush(); this.hull(null); this.todo(null); this.count(null); this.layer.replaceChildren(); this.bigEl.classList.remove('on'); this.fade(false); }
  tick(dt) {
    if (!this.now && this.queue.length) this.start(this.queue.shift()); const n = this.now; if (!n) { this.faceT = 0; return; }
    n.t += dt; const k = n.t / n.type * n.words.length; n.words.forEach((w, i) => { if (i < k && !w.shown) { w.shown = true; w.style.opacity = 1; } }); if (n.who !== 'alien') this.face.draw(dt, n.who, n.t < n.type, this.panic); if (n.t > n.end) { this.stop(); }
  }
}
export const ui = new UI();
export { el };
