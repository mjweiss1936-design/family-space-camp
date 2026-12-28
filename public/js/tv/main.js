// The TV page runs the whole game: who is playing, which part we are in, and what every phone should show.
import { Link, savedId } from '../net.js';
import { cleanName, nameOf, SLOT_COLORS, SLOT_NAMES } from '../people.js';
import { ROLES } from '../fittings.js';
import { Stage } from './stage.js';
import { ui, el, root } from './ui.js';
import { audio } from './audio.js';
import { Pace } from '../look.js';
import { clamp } from '../util.js';
import { Lobby } from './lobby.js';
import { Training } from './training.js';
import { Intro } from './intro.js';
import { StarMap } from './starmap.js';
import { Voyage } from './voyage.js';
import { Approach, Dive } from './approach.js';
import { Encounter } from './encounter.js';
import { Emergency } from './emergency.js';
import { Descent } from './descent.js';
import { Planet } from './planet.js';
import { Takeoff, Tube, Boom } from './between.js';
import { Victory } from './victory.js';
import { drawQR } from '../qr.js';

const SCENES = { lobby: Lobby, camp: Training, intro: Intro, map: StarMap, voyage: Voyage, approach: Approach, dive: Dive, meet: Encounter, descent: Descent, planet: Planet, takeoff: Takeoff, ship: Emergency, tube: Tube, boom: Boom, win: Victory };
const JUMPS = [
  ['camp', 'Training', 'Learn to walk, look, jump and blow bubbles'],
  ['intro', 'Opening', 'The tour, the button, the asteroid'], ['map', 'Milky Way', 'The Captain picks a world'], ['voyage', 'Life on board', 'Look around, sleep, breakfast, a job'],
  ['approach', 'Coming closer', 'A star, a solar system, a planet. Scan it'], ['meet', 'Aliens in space', 'Talk to them, or fight'], ['dive', 'Going in', 'Into the air of the planet'], ['descent', 'Landing', 'One steers, everyone else has a job'], ['planet', 'The planet', 'Every world wants something else'],
  ['takeoff', 'Take off', 'Headcount!'], ['ship', 'Trouble on board', 'Something came in with you'], ['tube', 'Fill the tube', 'Everybody pump'], ['boom', 'Explosion', 'Oops'], ['win', 'Victory', 'Home with all five tubes'],
];
const FRESH = () => ({ stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100, cap: 0, seen: false, toured: 0, stow: 0, stowKind: 'sneak', burned: 0, met: 0, folk: [], asked: [], falls: 0, tally: {} });
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), n => LETTERS[n % 20]).join('');
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

class Player {
  constructor(id, slot) { Object.assign(this, { id, slot, look: { a: [1, 0, 5, 4][slot], s: slot % 2 ? 1 : 2, h: slot % 5 }, on: true, ready: false, rtt: 0, away: 0, seq: 0, key: '', warp: 1, tool: 0, use: false, wave: 0 }); this.reset(); }
  reset() { this.x = this.y = this.ax = this.ay = 0; this.b = {}; this.use = false; this.pos = { x: 0, z: 0, y: 0, a: 0, f: 0 }; this.st = { hurt: 0, flat: 0, ice: 0, ink: 0, carry: 0 }; }
  get name() { return nameOf(this.look); }
  get color() { return SLOT_COLORS[this.slot]; }
}

export class Game {
  constructor() {
    this.stage = new Stage(); this.pace = new Pace([[2048, 4, 6], [1760, 4, 5], [1536, 2, 5], [1280, 2, 5], [1024, 0, 4]], s => this.stage.fine(s)); this.ui = ui; this.audio = audio; this.crew = [null, null, null, null]; this.save = { ...FRESH(), ...read('fsc-save', {}) }; this.scene = null; this.paused = ''; this.manual = false; this.time = 0; this.beat = 0;
    this.id = savedId(localStorage, 'fsc-tv'); this.code = read('fsc-code', '') || newCode(); write('fsc-code', this.code); this.slots = read('fsc-slots', {});
    this.chrome(); this.connect(); this.go('lobby'); let last = performance.now(); const frame = t => { requestAnimationFrame(frame); const dt = clamp((t - last) / 1000, 0, .05); if (!this.manual && !document.hidden) this.pace.frame(t - last); last = t; if (!this.manual) { this.tick(dt); this.draw(); } }; requestAnimationFrame(frame);
  }
  get url() { return `${location.origin}/play?r=${this.code}`; }
  /* ---- phones ---- */
  connect() {
    this.link?.stop(); this.link = new Link('tv', this.code, this.id, {
      status: (s, code) => { this.netState = s; ui.net(s === 'open' ? '' : s === 'refused' && code === 4001 ? 'This game is open in another window' : 'Reconnecting…'); if (s === 'refused' && code === 4009) { this.code = newCode(); write('fsc-code', this.code); this.connect(); this.scene?.recode?.(); } },
      message: m => { if (m[0] === 'join') this.join(m[1]); else if (m[0] === 'leave') this.drop(m[1]); else if (m[0] === 'm') { const p = this.of(m[1]); if (p && Array.isArray(m[2])) this.hear(p, m[2]); } },
    });
  }
  of(id) { return this.crew.find(p => p?.id === id); }
  get on() { return this.crew.filter(p => p?.on); }
  join(id) {
    let p = this.of(id); if (!p) { const free = i => !this.crew[i]; let s = this.slots[id]; if (!(s >= 0 && s < 4 && free(s))) s = [0, 1, 2, 3].find(i => free(i) && !Object.values(this.slots).includes(i)) ?? [0, 1, 2, 3].find(free) ?? this.crew.findIndex(q => !q.on); if (s < 0) return; for (const k in this.slots) if (this.slots[k] === s) delete this.slots[k]; this.slots[id] = s; write('fsc-slots', this.slots); p = this.crew[s] = new Player(id, s); audio.fx('join', s); }
    p.on = true; p.away = 0; p.key = ''; this.changed(p, true);
  }
  drop(id) { const p = this.of(id); if (!p || !p.on) return; this.scene?.dropped?.(p); p.on = false; p.reset(); this.changed(p, false); }
  changed(p, joined) { this.scene?.crewChanged?.(p, joined); this.roster(); this.refresh(); }
  hear(p, m) {
    const [k, a, b] = m; if (k === 'p') { this.to(p, ['p', a]); p.rtt = b || p.rtt; return; }
    if (k === 'hi') { if (a && a.a >= 0 && a.a < 8) p.look = { a: a.a | 0, s: clamp(a.s | 0, 0, 4), h: clamp(a.h | 0, 0, 5), n: cleanName(a.n).trim() }; if (b) { p.key = ''; this.to(p, ['you', p.slot]); } this.roster(); this.refresh(); this.scene?.looked?.(p); return; }
    if (k === 'here') { if (!p.met && this.scene?.name !== 'lobby') { ui.big(`${p.name} is here!`, 'Welcome aboard', 2.2, p.color); audio.fx('join', p.slot); } p.met = true; return; }
    if (k === 'pause') { this.pause(a ? p.name : ''); return; } if (this.paused) return; if (k === 'skip') { this.skip(); return; }
    if (k === 's') { p.x = clamp(+a || 0, -1, 1); p.y = clamp(+b || 0, -1, 1); } else if (k === 'a') { p.ax = clamp(+a || 0, -1, 1); p.ay = clamp(+b || 0, -1, 1); } else if (k === 'b') p.b[a] = !!b; else if (k === 'w') { if (m[6] === p.warp) Object.assign(p.pos, { x: +m[1] || 0, z: +m[2] || 0, y: +m[3] || 0, a: +m[4] || 0, f: m[5] | 0, ok: true }); return; } else if (k === 'u') { p.use = !!a; if (a) p.st.tapped = this.scene?.squirt || 0; } else if (k === 'wave') { p.wave = 1.6; this.tally(p, 'wave'); } else if (k === 'tap') this.tally(p, 'tap', .2);
    this.scene?.input(p, m);
  }
  // small things to remember about everyone, for the medals at the very end
  tally(p, k, n = 1) { const T = (this.save.tally ||= {})[p.slot] ||= {}; T[k] = (T[k] || 0) + n; }
  to(p, m) { if (p.on) this.link.send(['to', p.id, m]); }
  all(m) { this.link.send(['all', m]); }
  roster() { this.all(['crew', this.look()]); }
  look(o = {}) { return this.crew.map(p => p && { look: p.look, cap: p.slot === this.capSlot, helm: !!this.scene?.helmets, ...o }); }
  get capSlot() { const on = this.on; if (this.scene?.noCap || !on.length) return -1; const c = this.crew[this.save.cap]; return c?.on ? this.save.cap : on[0].slot; }
  // tells each phone what to show, but only when that has changed
  refresh() { for (const p of this.on) { const [mode, opts] = this.scene?.phone(p) || ['wait', {}], data = { cap: p.slot === this.capSlot, ...opts }, key = JSON.stringify([mode, data]); if (key !== p.key) { p.key = key; this.to(p, ['mode', mode, data, ++p.seq]); } } }
  fx(...a) { this.all(['fx', ...a]); }
  // who does what on the bridge; jobs move along every stop
  seats() {
    const on = this.on, n = on.length, jobs = [['pilot', 'gun'], ['pilot', 'gun'], ['pilot', 'gun', 'eng'], ['pilot', 'gun', 'eng', 'nav']][Math.max(0, n - 1)], out = { pilot: null, gun: null, eng: null, nav: null };
    if (n === 1) { out.pilot = out.gun = on[0]; return out; } jobs.forEach((j, i) => out[j] = on[(i + this.save.stop - 1 + (this.save.falls || 0)) % n]); return out;
  }
  jobOf(p) { const s = this.seats(); return ROLES.filter(r => s[r] === p); }
  // who: only those who are there already
  sit(who = () => true) { const s = this.seats(), solo = this.on.length === 1; this.stage.seat(ROLES.map(r => { const p = s[r]; return p && who(p) && !(solo && r === 'gun') ? { slot: p.slot, look: p.look, cap: p.slot === this.capSlot } : null; })); }
  /* ---- what happens next ---- */
  go(name, data) { this.pace?.pause(150);
    if (!SCENES[name]) return; const S = this.scene; try { S?.leave(); } catch (e) { console.error(e); } ui.clear(name); audio.quiet(); this.stage.reset(); this.let();
    this.scene = new SCENES[name](this, data); this.scene.name = name; this.scene.enter(); this.roster(); for (const p of this.crew) if (p) p.key = ''; this.refresh(); this.menu(false);
  }
  store() { write('fsc-save', this.save); }
  newGame() { this.pause(''); this.save = FRESH(); this.store(); this.go('lobby'); }
  hurt(n, k = 1) { const h = this.save.hull = clamp(this.save.hull - n, 0, 100); this.stage.hit(k); ui.hull(h); return h <= 0; }
  mend(n) { this.save.hull = clamp(this.save.hull + n, 0, 100); ui.hull(this.save.hull); }
  pause(who) { if (!!who === !!this.paused) return; if (who && this.scene?.name === 'lobby') return; this.paused = who; if (who) this.let(); ui.pause(who); audio.pause(!!who); this.all(['pause', who]); }
  // let go of everything: nobody hears a button come up while the game is paused
  let() { for (const p of this.crew) if (p) { p.x = p.y = p.ax = p.ay = 0; p.b = {}; p.use = false; p.st.tapped = 0; } }
  skip() { if (this.paused) return; audio.fx('tick'); this.scene?.skip?.(); }
  /* ---- time ---- */
  tick(dt) {
    if (this.paused || this.menuOpen) return; this.time += dt; const any = this.on.length; for (const p of this.crew) if (p) { p.wave = Math.max(0, p.wave - dt); if (!p.on) { p.away += dt; if (this.scene?.name === 'lobby' && p.away > 6) { this.crew[p.slot] = null; this.changed(p, false); } } }
    if (!any && !['lobby'].includes(this.scene?.name) && !this.alone) { this.gone = (this.gone || 0) + dt; if (this.gone > 12) { this.gone = 0; this.go('lobby'); return; } } else this.gone = 0;
    this.scene.tick(dt); this.stage.tick(dt); ui.tick(dt);
    this.beat += dt; if (this.beat > .1) { this.beat = 0; for (const p of this.on) { const h = this.scene.hud(p); if (h) this.to(p, ['hud', h]); } }
  }
  draw() { const s = this.stage, g = s.g2, w = s.over.width, h = s.over.height; s.draw(); g.clearRect(0, 0, w, h); this.scene.draw(g, w, h); }
  // for tests: run the game without waiting
  step(secs, draw = true) { for (let t = 0; t < secs; t += 1 / 60) this.tick(1 / 60); if (draw) this.draw(); }
  /* ---- buttons on the TV itself ---- */
  chrome() {
    const b = this.menuBtn = el('menubtn', 'Menu (M)', 'button'); b.onclick = () => this.menu(!this.menuOpen); root.append(b); const on = () => { audio.unlock(); }; addEventListener('pointerdown', on); addEventListener('keydown', on); let idle = 0; const show = () => { b.style.visibility = 'visible'; document.body.style.cursor = ''; clearTimeout(idle); idle = setTimeout(() => { b.style.visibility = 'hidden'; if (!this.menuOpen) document.body.style.cursor = 'none'; }, 3500); }; addEventListener('pointermove', show); show();
    addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k === 'm' || (k === 'escape' && this.menuOpen)) this.menu(!this.menuOpen); else if (k === 'p') this.pause(this.paused ? '' : 'on the TV'); else if (k === 'f') this.full(); else if (k === 's') { audio.sound = !audio.sound; } else if ((k === 'enter' || k === ' ') && !this.menuOpen) { e.preventDefault(); this.scene.enterKey ? this.scene.enterKey() : this.skip(); } });
  }
  full() { audio.unlock(); if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  menu(open) {
    if (!open) { this.menuEl?.remove(); this.menuEl = null; if (this.menuOpen) { this.menuOpen = false; if (!this.paused) audio.pause(false); } return; } this.menuEl?.remove(); this.menuOpen = true;
    const m = this.menuEl = el('menu'), box = el(''); m.append(box); const h = el('', '', 'h2'); h.textContent = 'Jump to any part'; const grid = el('jump'); for (const [id, name, sub] of JUMPS) { const b = el('', '', 'button'); b.innerHTML = `${name}<small>${sub}</small>`; b.onclick = () => { this.menu(false); this.pause(''); this.go(id, { jump: true }); }; grid.append(b); }
    const row = el('row'), tog = (label, get, set) => { const b = el('', '', 'button'), show = () => { b.className = get() ? 'on' : ''; b.textContent = `${label}: ${get() ? 'on' : 'off'}`; }; b.onclick = () => { set(!get()); show(); }; show(); row.append(b); }, act = (label, f, cls = '') => { const b = el(cls, '', 'button'); b.textContent = label; b.onclick = f; row.append(b); };
    act('Back to the game', () => this.menu(false), 'main'); act('Full screen', () => this.full()); tog('Music', () => audio.music, v => audio.music = v); tog('Sounds', () => audio.sound, v => audio.sound = v); tog('Read lines aloud', () => ui.read, v => { ui.read = v; write('fsc-read', v); }); act('New game', () => { this.menu(false); this.newGame(); });
    const list = el('', '', 'ul'); for (const p of this.crew) if (p) { const li = el('', '', 'li'); li.innerHTML = `<i style="background:${p.color}"></i>`; li.append(`${p.name} (${SLOT_NAMES[p.slot]}): ${p.on ? (p.rtt ? Math.round(p.rtt) + ' ms' : 'connected') : 'away'}`); list.append(li); } const li = el('', '', 'li'); li.textContent = `Join at ${location.host}/play, code ${this.code}`; list.append(li); const qr = el('qr', '', 'canvas'), hint = el('', '', 'p'), join = el('join'); drawQR(qr, this.url); hint.textContent = 'Someone new? Scan this. You can join in the middle of a game.'; join.append(qr, hint); row.append(join); box.append(h, grid, row, list); root.append(m); audio.pause(false);
  }
}
ui.read = read('fsc-read', false);
window.game = new Game();
