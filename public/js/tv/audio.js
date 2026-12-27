// All the sound in the game, played live by the browser: no audio files.
const AC = window.AudioContext || window.webkitAudioContext;
const midi = m => 440 * Math.pow(2, (m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a);
let ac = null, master, music, sfx, wet, noise, musicOn = true, soundOn = true, duck = 1, paused = false;
try { const s = JSON.parse(localStorage.getItem('fsc-sound')) || {}; musicOn = s.music !== false; soundOn = s.sound !== false; } catch {}
const keep = () => { try { localStorage.setItem('fsc-sound', JSON.stringify({ music: musicOn, sound: soundOn })); } catch {} };

/* ---- building blocks: every sound is made fresh at an exact time ---- */
const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; to && g.connect(to); return g; };
const F = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
const env = (t, v, a, d, to) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v * .02), t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + .04); g.connect(to); return g; };
const hold = (t, v, a, d, r, to) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, d) + r); g.connect(to); return g; };
const osc = (type, f, t, d, to, f2, ft) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (ft || d)); o.connect(to); o.start(t); o.stop(t + d + .05); return o; };
const hiss = (t, d, to) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, Math.random() * 1.8); s.stop(t + d + .05); return s; };
const ramp = (p, a, b, t, d) => { p.setValueAtTime(a, t); p.exponentialRampToValueAtTime(b, t + d); };

function unlock() {
  if (!AC) return;
  if (!ac) {
    ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22; comp.connect(ac.destination);
    master = G(.9, comp); music = G(musicOn ? .5 : 0, master); sfx = G(soundOn ? .9 : 0, master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    const verb = ac.createConvolver(), len = ac.sampleRate * 2.2 | 0, b = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } verb.buffer = b; verb.connect(G(.32, master)); wet = verb;
    setInterval(pump, 50);
  }
  if (ac.state !== 'running') ac.resume();
}

/* ---- instruments: (time, note, length, loudness, output) ---- */
const I = {
  tuba(t, m, d, v, o) { const e = hold(t, .34 * v, .02, d * .7, .08, o), f = F('lowpass', 520, 1, e); osc('sawtooth', midi(m), t, d + .1, f); osc('sine', midi(m), t, d + .1, e); },
  bass(t, m, d, v, o) { const e = env(t, .4 * v, .006, d + .12, o), f = F('lowpass', 900, 5, e); ramp(f.frequency, 1300, 220, t, d + .05); osc('sawtooth', midi(m), t, d + .15, f); osc('triangle', midi(m - 12), t, d + .15, e); },
  uke(t, m, d, v, o) { const e = env(t, .16 * v, .003, .32, o), f = F('lowpass', 2600, 1, e); ramp(f.frequency, 3400, 700, t, .25); osc('triangle', midi(m), t, .36, f); osc('sawtooth', midi(m) * 1.002, t, .1, G(.35, f)); },
  pizz(t, m, d, v, o) { const e = env(t, .2 * v, .003, .17, o); osc('triangle', midi(m), t, .2, e); osc('sine', midi(m) * 2, t, .1, G(.4, e)); hiss(t, .012, F('bandpass', 1800, 1, G(.35, e))); e.connect(G(.3, wet)); },
  glock(t, m, d, v, o) { for (const [k, a, l] of [[1, .1, 1.1], [2.76, .035, .3], [5.4, .014, .12]]) { const e = env(t, a * v, .002, l, o); osc('sine', midi(m) * k, t, l, e); if (k === 1) e.connect(G(.5, wet)); } },
  whistle(t, m, d, v, o) { const e = hold(t, .1 * v, .035, d * .85, .07, o), l = ac.createOscillator(), g = G(0, null), a = osc('sine', midi(m) * .985, t, d + .12, e); a.frequency.linearRampToValueAtTime(midi(m), t + .05); l.frequency.value = 5.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(midi(m) * .009, t + Math.min(.3, d)); l.connect(g); g.connect(a.frequency); l.start(t); l.stop(t + d + .2); hiss(t, d, F('bandpass', midi(m), 14, G(.35, e))); e.connect(G(.45, wet)); },
  brass(t, m, d, v, o) { const e = hold(t, .075 * v, .03, d * .85, .1, o), f = F('lowpass', 900, 1.5, e); f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2600, t + .07); f.frequency.setTargetAtTime(1500, t + .1, .2); for (const c of [-8, 8]) osc('sawtooth', midi(m), t, d + .15, f).detune.value = c; e.connect(G(.35, wet)); },
  lead(t, m, d, v, o) { const e = hold(t, .055 * v, .012, d * .85, .08, o), f = F('lowpass', 3000, 2, e); for (const [w, c] of [['square', 6], ['sawtooth', -6]]) osc(w, midi(m), t, d + .12, f).detune.value = c; e.connect(G(.3, wet)); },
  pad(t, m, d, v, o) { const e = hold(t, .035 * v, Math.min(.7, d * .35), d * .9, .5, o), f = F('lowpass', 1300, .6, e); for (const c of [-9, 9]) osc('sawtooth', midi(m), t, d + .6, f).detune.value = c; e.connect(G(.5, wet)); },
  choir(t, m, d, v, o) { const e = hold(t, .06 * v, Math.min(.5, d * .3), d * .9, .5, o); for (const [f0, q, a] of [[650, 5, 1], [1080, 7, .5], [2600, 8, .2]]) { const f = F('bandpass', f0, q, G(a * 3, e)); for (const c of [-12, 5, 12]) osc('sawtooth', midi(m), t, d + .6, f).detune.value = c; } e.connect(G(.6, wet)); },
  string(t, m, d, v, o) { const e = env(t, .09 * v, .012, Math.min(.24, d + .05), o), f = F('lowpass', 2400, 1, e); for (const c of [-7, 7]) osc('sawtooth', midi(m), t, .3, f).detune.value = c; e.connect(G(.25, wet)); },
  drone(t, m, d, v, o) { const e = hold(t, .16 * v, d * .3, d * .8, d * .25, o); osc('sine', midi(m), t, d * 1.2, e); osc('triangle', midi(m) * 1.006, t, d * 1.2, G(.5, e)); },
};
const D = {
  k(t, v, o) { osc('sine', 150, t, .3, env(t, .8 * v, .002, .28, o), 42, .11); }, s(t, v, o) { hiss(t, .16, F('highpass', 1400, .7, env(t, .34 * v, .001, .15, o))); osc('triangle', 230, t, .1, env(t, .3 * v, .001, .09, o), 150, .08); },
  h(t, v, o) { hiss(t, .05, F('highpass', 7800, .8, env(t, .14 * v, .001, .035, o))); }, o(t, v, o) { hiss(t, .25, F('highpass', 7200, .8, env(t, .13 * v, .001, .22, o))); },
  c(t, v, o) { for (const q of [0, .012, .024]) hiss(t + q, .1, F('bandpass', 1500, 1.2, env(t + q, .32 * v, .001, .09, o))); }, t(t, v, o) { osc('sine', 170, t, .3, env(t, .5 * v, .002, .26, o), 78, .22); },
  x(t, v, o) { hiss(t, .07, F('bandpass', 5200, 1.4, env(t, .1 * v, .02, .05, o))); }, y(t, v, o) { hiss(t, 1.5, F('highpass', 5200, .5, env(t, .16 * v, .002, 1.4, o))); }, w(t, v, o) { osc('sine', 900, t, .06, env(t, .2 * v, .001, .05, o), 700); },
};

/* ---- tunes. Chords are one per bar ("A/B" splits a bar); parts read chord steps, notes or drum hits in sixteenths ---- */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const num = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null; };
const chord = s => { const m = /^([A-G][#b]?)(.*)$/.exec(s), r = num(m[1] + '0') % 12, q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], sus: [0, 5, 7], add9: [0, 4, 7, 14], dim: [0, 3, 6], m9: [0, 3, 7, 14] }[m[2]] || [0, 4, 7]; return { r, q }; };
const THEME = 'C5:1.5 D5:.5 E5:1 G5:1 F5:1.5 E5:.5 D5:2 D5:1.5 E5:.5 F5:1 A5:1 G5:3 -:1 C6:1.5 B5:.5 A5:1 G5:1 A5:1.5 G5:.5 E5:2 F5:1 E5:1 D5:1 G4:1 C5:3 -:1';
const TUNES = {
  camp: { vol: .42, bpm: 116, chords: 'C F G C F C Dm/G C C F G C F C Dm/G C', parts: [['tuba', 2, '1...5...1...5...'], ['uke', 4, '..x.x.x...x.x.x.'], ['whistle', THEME + ' ' + THEME, 0], ['glock', 5, '....1.3.5.....8.', 1], { k: 'x.......x.......', s: '....x.......x...', x: 'x.x.x.x.x.x.x.x.' }] },
  stars: { vol: 1.7, bpm: 84, chords: 'CM7 Am7 FM7 G CM7 Em7 FM7 Gsus', parts: [['pad', 4, 'x'], ['glock', 5, '1..5..8.3..8..5.'], ['bass', 2, '1.......5.......', 0, .5], ['whistle', '-:16 E5:3 G5:1 B5:2 A5:2 A5:3 G5:1 D5:4', 0, .6]] },
  flight: { vol: .75, bpm: 138, chords: 'Am Am F G Am Am F E C G Am F C G F G', parts: [['bass', 2, '1.11.1.11.11.151'], ['string', 4, '1.3.5.3.8.5.3.5.', 0, .8], ['brass', '-:32 E5:1.5 D5:.5 C5:1 G4:1 D5:1.5 C5:.5 B4:2 C5:1.5 B4:.5 A4:1 C5:1 A4:1 C5:1 F5:2 E5:1.5 D5:.5 C5:1 G5:1 D5:1.5 E5:.5 G5:2 F5:1 E5:1 C5:1 A4:1 B4:1 D5:1 G5:2', 0], ['lead', 5, '8..5..3.8..5..3.', 2, .55], { k: 'x...x...x...x...', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx' }, { y: 'x...............' + '.'.repeat(112), min: 1 }] },
  alarm: { vol: .9, bpm: 124, chords: 'Dm Dm Bb A Dm Dm Gm A', parts: [['pizz', 3, '1..5..8.7..5..1.'], ['bass', 2, '1...1.1.....1...'], ['string', 4, '..x...x...x...x.', 1, .7], ['whistle', '-:16 D5:.5 F5:.5 A5:1 G#5:.5 A5:.5 F5:1 E5:.5 F5:.5 D5:1 A4:2 G5:.5 A5:.5 Bb5:1 A5:.5 G5:.5 F5:1 E5:1 C#5:1 A4:2', 0, .75], { k: 'x.....x...x.....', s: '....x.......x...', w: '..x...x...x..x..', h: 'x.x.x.x.x.x.x.x.' }, { t: '............t.tt'.replace(/t/g, 'x'), min: 2 }] },
  dark: { vol: .95, bpm: 72, chords: 'Dm Dm Bb Gm', parts: [['drone', 1, '1...............', 0, 1.1], ['glock', 5, '1.....7.....3...', 0, .5], ['choir', 4, 'x', 1, .5], { k: 'x..x............', x: '........x.......' }] },
  landing: { vol: 1.05, bpm: 92, chords: 'C G/F Am F C G/F Dm/G C', parts: [['pad', 4, 'x'], ['brass', THEME, 0, .9], ['bass', 2, '1.....1.5.......', 0, .7], ['string', 5, '1.3.5.8.5.3.5.8.', 0, .5], { k: 'x.....x.x.......', s: '........x.......', y: 'x' + '.'.repeat(63) }] },
  ice: { vol: 1.15, bpm: 100, chords: 'CM7 Em7 FM7 G Am7 Em7 FM7 Gsus', parts: [['glock', 5, '1.5.8.3.8.5.3.5.', 0, .8], ['pad', 4, 'x', 0, .8], ['pizz', 3, '1...5...8...5...'], ['whistle', 'G5:2 E5:1 G5:1 B5:3 A5:1 A5:2 F5:1 C5:1 D5:4 E5:2 C5:1 E5:1 G5:3 D5:1 F5:2 E5:1 C5:1 D5:4 -:32', 0, .7], { k: 'x.......x.......', x: '..x...x...x...x.', w: '......x.......x.' }] },
  steam: { vol: 1.05, bpm: 92, chords: 'FM7 Dm7 BbM7 C FM7 Am7 BbM7 C', parts: [['whistle', 5, '5.3.1.3.5.8.5.3.', 0, .7], ['pad', 4, 'x', 0, .7], ['bass', 2, '1.......5.......'], { w: 'x.......x.......' }] },
  hush: { vol: .85, bpm: 78, chords: 'Am7 Em7 FM7 C Am7 Em7 Dm7 E', parts: [['pizz', 3, '1...5...3...5...'], ['pad', 4, 'x', 0, .45], ['glock', 5, '1.....5.....8...', 0, .4]] },
  garden: { vol: 1, bpm: 86, chords: 'Dm7 Am7 BbM7 C Dm7 Gm7 BbM7 A', parts: [['choir', 4, 'x', 0, .55], ['pizz', 3, '1.5.8.5.3.5.1.5.'], ['glock', 5, '8...5...3...5...', 0, .5]] },
  chime: { vol: 1.1, bpm: 108, chords: 'CM7 G Am7 F CM7 Em7 F G', parts: [['glock', 5, '1.3.5.8.5.3.1.5.', 0, .9], ['pad', 4, 'x', 0, .5], { x: '..x...x...x...x.' }] },
  tide: { vol: 1, bpm: 96, chords: 'Am F C G Am F Dm E', parts: [['brass', 4, '1...5...3...5...', 0, .6], ['bass', 2, '1...1...5...5...'], { k: 'x.......x.......', s: '....x.......x...' }] },
  umbra: { vol: .9, bpm: 68, chords: 'Dm Dm Bb Gm Dm Am Bb A', parts: [['drone', 1, '1...............', 0, 1.1], ['choir', 4, 'x', 1, .4], ['glock', 5, '1.......7.......', 0, .35]] },
  quake: { vol: .75, bpm: 150, chords: 'Am Am F G Am C F E', parts: [['bass', 2, '1.1.1.1.1.1.5.5.'], ['string', 4, '1.1.3.1.5.1.3.1.'], ['brass', 'A4:.5 -:.5 A4:.5 C5:.5 E5:1.5 -:.5 D5:.5 -:.5 C5:.5 A4:.5 C5:2 A4:.5 -:.5 C5:.5 F5:.5 E5:2 D5:.5 E5:.5 D5:.5 B4:.5 G4:2 A4:.5 -:.5 A4:.5 C5:.5 E5:2 G5:.5 -:.5 E5:.5 C5:.5 D5:2 F5:1 E5:1 C5:1 A4:1 B4:1 G#4:1 E4:2', 0], { k: 'x...x...x...x...', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.', t: 'x.......x..x....' }] },
  joy: { vol: .75, bpm: 120, chords: 'C F G C F C Dm/G C', parts: [['brass', THEME, 0, 1.1], ['choir', 4, 'x', 0, .8], ['bass', 2, '1...1...5...5...'], ['glock', 5, '8.5.3.5.8.5.3.5.', 0, .8], ['uke', 4, 'x.xx.xx.x.xx.xx.'], { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', y: 'x' + '.'.repeat(63) }] },
};
// The training song slowly winds down into this while the countdown runs.
let song = null, want = '', level = 0;
function compile(name) {
  const T = TUNES[name], bars = T.chords.split(' ').map(b => b.split('/').map(chord)), ev = [], st = 60 / T.bpm / 4, N = bars.length * 16;
  const at = i => { const b = bars[Math.floor(i / 16) % bars.length]; return b.length > 1 && i % 16 >= 8 ? b[1] : b[0]; };
  const step = (c, k, oct) => { const base = 12 * (oct + 1) + c.r - (c.r > 7 ? 12 : 0), q = c.q, n = { 1: 0, 3: q[1], 5: q[2], 7: q[3] ?? 10, 8: 12 }[k]; return base + n; };
  for (const p of T.parts) {
    if (!Array.isArray(p)) { for (const k in p) if (D[k]) for (let i = 0; i < N; i++) if (p[k][i % p[k].length] === 'x') ev.push({ i, min: p.min || 0, f: (t, o) => D[k](t, i % 4 ? .75 : 1, o) }); continue; }
    const [inst, a, b, min = 0, vol = 1] = p;
    if (typeof a === 'string') { let i = 0; for (const n of a.split(' ')) { const [q, l] = n.split(':'), len = +l * 4, m = num(q), i0 = i; if (m !== null) ev.push({ i: i0, min: b || 0, f: (t, o) => I[inst](t, m, len * st, (typeof min === 'number' && min ? min : 1) * (p[4] ?? 1), o) }); i += len; } }
    else if (b === 'x') bars.forEach((bar, n) => bar.forEach((c, h) => ev.push({ i: n * 16 + h * 8, min, f: (t, o) => c.q.slice(0, 4).forEach(q => I[inst](t, 12 * (a + 1) + (c.r + q) % 12, 16 / bar.length * st, vol, o)) })));
    else for (let i = 0; i < N; i++) { const k = b[i % b.length]; if (k === '.') continue; const c = at(i); if (k === 'x') ev.push({ i, min, f: (t, o) => c.q.slice(0, 3).forEach((q, j) => I[inst](t + j * .012, 12 * (a + 1) + (c.r + q) % 12, st * 2, vol * .8, o)) }); else { let len = 1; while (len < 16 && b[(i + len) % b.length] === '.') len++; const m = step(c, k, a); ev.push({ i, min, f: (t, o) => I[inst](t, m, Math.min(len, inst === 'drone' ? 16 : 6) * st, vol, o) }); } }
  }
  ev.sort((x, y) => x.i - y.i); return { name, ev, st, N };
}
const book = {};
function play(name) {
  want = name; if (!ac) return; if (song?.name === name) return;
  if (song) { song.out.gain.setTargetAtTime(0, ac.currentTime, .25); const o = song.out; setTimeout(() => o.disconnect(), 2500); song = null; }
  if (!name) return; const s = book[name] ||= compile(name); song = { ...s, at: ac.currentTime + .12, k: 0, out: G(TUNES[name].vol, music) };
}
function pump() {
  if (!ac || ac.state !== 'running') return; if (want && !song) play(want); if (!song || paused) return; const s = song, until = ac.currentTime + .22;
  if (s.at < ac.currentTime - 2) { s.at = ac.currentTime + .05; s.k = 0; } // the tab was asleep
  for (let n = 0; n < 400; n++) { const e = s.ev[s.k], t = s.at + e.i * s.st; if (t > until) break; if (t > ac.currentTime - .05 && e.min <= level) e.f(Math.max(t, ac.currentTime), s.out); if (++s.k >= s.ev.length) { s.k = 0; s.at += s.N * s.st; } }
}

/* ---- effects ---- */
const tone = (type, f, f2, d, v, t = 0, o = sfx) => osc(type, f, ac.currentTime + t, d, env(ac.currentTime + t, v, .005, d, o), f2);
const puff = (type, f, f2, d, v, t = 0, q = 1, a = .005) => { const T = ac.currentTime + t, b = F(type, f, q, env(T, v, a, d, sfx)); if (f2) ramp(b.frequency, f, f2, T, d); hiss(T, d + a, b); };
const echo = (f, n, gap) => { for (let i = 0; i < n; i++) f(i * gap, 1 - i / n); };
const bell = (m, v, t = 0) => I.glock(ac.currentTime + t, m, .4, v, sfx);
const boom = (k, v) => { puff('lowpass', 1800 / k, 60, .5 + k * .5, v, 0, .7); tone('sine', 130 / k + 30, 26, .4 + k * .5, v * .9); puff('bandpass', 700, 200, .3 + k * .3, v * .5, .02, .6); };
const FX = {
  tick() { tone('sine', 900, 700, .06, .22); }, ok() { bell(79, 2.2); bell(84, 2.2, .07); }, join(n = 0) { [60, 64, 67, 72].forEach((m, i) => bell(m + n * 2 + 12, 2.4, i * .07)); }, no() { tone('square', 200, 140, .2, .15); },
  shot() { tone('sawtooth', 1500, 240, .14, .1); tone('square', 900, 180, .1, .06); puff('highpass', 3000, 900, .07, .07); }, hit() { puff('bandpass', 1400, 500, .1, .25); tone('triangle', 320, 120, .1, .2); },
  boom(k = 1) { boom(.7 + k * .5, .5 + k * .12); }, bigboom() { boom(3, 1); echo((t, v) => { puff('lowpass', 900, 70, .9, v * .5, .12 + t); }, 5, .17); }, crash() { boom(1.4, .9); tone('square', 95, 38, .4, .22); for (let i = 0; i < 5; i++) tone('triangle', rand(700, 2400), rand(300, 600), .2, .06, i * .04); },
  ring(n = 0) { const m = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96][Math.min(10, n)]; bell(m, 3.4); bell(m + 7, 1.8, .05); }, mark() { tone('sine', 1250, 1700, .07, .16); tone('sine', 1700, 1700, .09, .12, .08); }, lock() { tone('square', 1900, 1900, .03, .05); },
  shieldUp() { tone('sine', 220, 660, .28, .3); tone('triangle', 440, 1320, .3, .14); puff('bandpass', 900, 3000, .3, .1); }, boing() { const T = ac.currentTime, o = osc('sine', 170, T, .6, env(T, .55, .004, .55, sfx)); for (let i = 0; i < 14; i++) o.frequency.linearRampToValueAtTime(170 + (i % 2 ? 130 : -30) * (1 - i / 14), T + .04 * (i + 1)); bell(67, 2); bell(74, 2, .08); },
  honk() { const T = ac.currentTime; for (const [d, l] of [[0, .16], [.24, .5]]) { const e = hold(T + d, .2, .02, l, .1, sfx), f = F('lowpass', 1500, 2, e); for (const m of [50, 54, 57]) for (const c of [-7, 7]) osc('sawtooth', midi(m) * .97, T + d, l + .1, f, midi(m), .07).detune.value = c; e.connect(G(.25, wet)); } },
  grumble() { const T = ac.currentTime, e = hold(T, .5, .1, 1, .5, sfx), f = F('lowpass', 420, 5, e), o = osc('sawtooth', 62, T, 1.6, f, 41, 1.4), l = ac.createOscillator(), g = G(17, null); l.frequency.value = 11; l.connect(g); g.connect(o.frequency); l.start(T); l.stop(T + 1.7); puff('lowpass', 300, 90, 1.3, .5, .05); },
  spit() { puff('bandpass', 900, 260, .18, .45, 0, 1.4); tone('sine', 240, 90, .2, .4); },
  uhoh() { tone('triangle', 330, 300, .2, .3); tone('triangle', 247, 215, .34, .3, .26); },
  jam() { tone('square', 160, 110, .3, .13); puff('highpass', 4000, 1500, .7, .13, .05); }, steam() { puff('highpass', 5200, 1800, .8, .16, 0, .6, .04); }, clunk() { tone('square', 130, 70, .12, .2); puff('lowpass', 900, 200, .1, .4); }, whoosh() { puff('bandpass', 300, 1600, .4, .75, 0, 1.2, .15); },
  warp() { const T = ac.currentTime; puff('bandpass', 160, 5200, 1.7, .4, 0, 1.5, .9); tone('sawtooth', 55, 880, 1.7, .11); tone('sine', 70, 40, 1, .5, 1.75); puff('lowpass', 4000, 200, 1.1, .55, 1.72); void T; }, unwarp() { puff('bandpass', 4200, 180, 1, .35, 0, 1.2); tone('sine', 520, 60, .9, .28); },
  klaxon() { echo(t => { const T = ac.currentTime + t, e = hold(T, .13, .02, .42, .06, sfx), f = F('lowpass', 1500, 2, e); for (const c of [0, 9]) osc('sawtooth', 392, T, .5, f, 294, .45).detune.value = c; }, 3, .72); },
  down() { tone('sawtooth', 420, 28, 1.5, .16); tone('sine', 210, 24, 1.8, .4); }, up() { tone('sawtooth', 60, 480, .8, .1); [60, 67, 72, 76, 79].forEach((m, i) => bell(m, 2.2, .3 + i * .08)); }, shard(n = 0) { [72, 76, 79, 84].forEach((m, i) => bell(m + n * 2, 2.8, i * .06)); tone('sine', 260, 780, .3, .14); },
  grab() { tone('triangle', 420, 880, .1, .22); bell(76, 1.8, .05); }, put() { tone('triangle', 600, 300, .12, .28); }, net() { puff('bandpass', 700, 2600, .22, .8, 0, 1, .06); }, gotcha() { [67, 71, 74, 79].forEach((m, i) => I.pizz(ac.currentTime + i * .07, m, .2, 2, sfx)); echo(t => tone('square', 1400, 1900, .05, .05, .32 + t), 3, .08); }, chitter() { echo(t => tone('square', rand(900, 1500), rand(1300, 2100), .045, .11, t), 6, .06); }, nab() { tone('sawtooth', 300, 900, .16, .2); echo(t => tone('square', rand(1100, 1600), 2100, .05, .1, .12 + t), 5, .06); },
  roar() { const T = ac.currentTime, e = hold(T, .5, .02, .75, .4, sfx), f = F('lowpass', 900, 6, e), o = osc('sawtooth', 210, T, 1.3, f, 62, 1.1), l = ac.createOscillator(), g = G(55, null); f.frequency.setValueAtTime(400, T); f.frequency.linearRampToValueAtTime(1900, T + .12); f.frequency.linearRampToValueAtTime(380, T + 1.1); l.frequency.value = 31; l.connect(g); g.connect(o.frequency); l.start(T); l.stop(T + 1.3); e.connect(G(.6, wet)); puff('bandpass', 1300, 380, .9, .4, 0, 1); tone('square', 1200, 180, .22, .13); },
  screech() { const T = ac.currentTime, e = hold(T, .3, .02, .4, .15, sfx), o = osc('sawtooth', 700, T, .6, F('bandpass', 2200, 2, e), 1700, .25), l = ac.createOscillator(), g = G(160, null); l.frequency.value = 38; l.connect(g); g.connect(o.frequency); l.start(T); l.stop(T + .6); }, glitter() { for (let i = 0; i < 16; i++) bell(rand(84, 108) | 0, rand(.7, 1.6), i * .045); puff('highpass', 6000, 9000, .7, .09); tone('sine', 300, 1500, .25, .2); }, wail() { tone('sawtooth', 520, 90, .8, .12); tone('square', 300, 60, .7, .07); },
  splat() { puff('lowpass', 1500, 200, .22, .7); tone('sine', 240, 60, .2, .4); echo(t => tone('sine', rand(300, 600), 120, .07, .12, .1 + t), 4, .05); }, ow() { tone('triangle', 700, 260, .16, .24); tone('triangle', 420, 800, .13, .16, .14); puff('highpass', 3000, 5000, .3, .14); }, boing2() { const T = ac.currentTime, o = osc('triangle', 150, T, .5, env(T, .4, .004, .45, sfx), 520, .22); void o; tone('sine', 300, 900, .3, .15, .03); },
  drop(n = 0) { const m = [76, 79, 81, 84, 86, 88, 91, 93][n % 8]; tone('sine', midi(m) * .5, midi(m), .09, .3); bell(m, 2, .05); }, pour() { echo((t, v) => tone('sine', rand(500, 800), rand(900, 1500), .07, .16 * v + .05, t), 7, .05); }, geyser() { puff('bandpass', 500, 2400, 1.1, .6, 0, .7, .08); tone('sine', 90, 240, .5, .4); }, crack() { echo(() => 0, 1, 1); for (let i = 0; i < 7; i++) puff('highpass', rand(1800, 5000), 900, .05, .35, i * i * .012); tone('triangle', 900, 200, .12, .2); }, splash() { puff('lowpass', 2400, 300, .55, .6, 0, .7, .02); echo(t => tone('sine', rand(250, 500), rand(500, 900), .08, .14, .15 + t), 5, .06); }, freeze() { for (let i = 0; i < 9; i++) bell(96 - i * 2, 1.4, i * .035); puff('highpass', 7000, 3000, .4, .16); }, squish() { puff('lowpass', 700, 90, .3, 1); tone('sine', 300, 45, .35, .5); tone('square', 900, 1300, .1, .07, .3); }, warpme() { tone('sine', 300, 2400, .4, .2); echo((t, v) => bell(84 + t * 60 | 0, v * 2, .1 + t), 7, .05); }, bubble() { tone('sine', 380, 900, .1, .3); tone('sine', 700, 1300, .06, .12, .05); }, pop() { tone('sine', 1300, 300, .06, .35); puff('highpass', 2500, 5000, .05, .25); }, arf() { tone('sawtooth', 520, 380, .12, .2); tone('sawtooth', 620, 420, .16, .2, .16); }, sneak() { I.pizz(ac.currentTime, 50, .2, 2, sfx); I.pizz(ac.currentTime + .22, 51, .2, 2, sfx); I.pizz(ac.currentTime + .44, 56, .3, 2.4, sfx); },
  thump() { boom(1.8, .62); tone('sine', 60, 28, .7, .45); }, button() { tone('square', 500, 90, .3, .2); puff('lowpass', 1500, 200, .2, .5); }, creak() { const T = ac.currentTime; osc('sawtooth', 90, T, .7, F('bandpass', 700, 5, env(T, 1.1, .15, .5, sfx)), 150); }, gulp() { tone('sine', 420, 140, .16, .3); }, meteor() { puff('bandpass', 260, 900, 2.6, .5, 0, 1, 1.4); tone('sine', 880, 220, 2.6, .13); echo((t, v) => bell(96 - (t * 9 | 0), v * 1.2, t), 12, .17); },
  tada() { [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) => c.forEach(m => I.brass(ac.currentTime + [0, .16, .32, .5][i], m, i === 3 ? 1.1 : .13, 1.7, sfx))); D.y(ac.currentTime + .5, 1.4, sfx); }, sad() { [[0, 58], [.36, 57], [.72, 56], [1.08, 55]].forEach(([t, m], i) => { const T = ac.currentTime + t, e = hold(T, .16, .03, i === 3 ? 1 : .26, .1, sfx), o = osc('sawtooth', midi(m), T, 1.4, F('lowpass', 1100, 3, e)); if (i === 3) { const l = ac.createOscillator(), g = G(7, null); l.frequency.value = 6; l.connect(g); g.connect(o.frequency); l.start(T); l.stop(T + 1.4); } }); },
  tube() { for (let i = 0; i < 26; i++) tone('sine', 220 + i * 34, 420 + i * 46, .12, .1, i * .13); [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => bell(m + 12, 1.8, i * .45)); }, count(n = 0) { tone('square', n ? 880 : 440, n ? 880 : 440, n ? .5 : .14, .16); }, beep(k = 0) { tone('sine', [523, 659, 784, 1047][k], 0, .24, .26); tone('triangle', [523, 659, 784, 1047][k], 0, .24, .12); }, heart() { D.k(ac.currentTime, .6, sfx); D.k(ac.currentTime + .2, .45, sfx); },
};
/* ---- sounds that keep going: loop(name, loudness, pitch) ---- */
const loops = {}, MAKE = {
  hum(o) { const f = F('lowpass', 220, 1, o); const a = ac.createOscillator(), b = ac.createOscillator(); a.type = b.type = 'sawtooth'; a.frequency.value = 55; b.frequency.value = 55.6; a.connect(f); b.connect(f); a.start(); b.start(); return p => { a.frequency.setTargetAtTime(48 * p, ac.currentTime, .2); b.frequency.setTargetAtTime(48.7 * p, ac.currentTime, .2); f.frequency.setTargetAtTime(180 * p, ac.currentTime, .2); }; },
  spray(o) { const f = F('bandpass', 3400, .6, o), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(f); s.start(); return () => {}; },
  fire(o) { const f = F('bandpass', 620, .7, o), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = .5; s.connect(f); s.start(); const l = ac.createOscillator(), g = G(260, null); l.type = 'sawtooth'; l.frequency.value = 9; l.connect(g); g.connect(f.frequency); l.start(); return () => {}; },
  zap(o) { const f = F('bandpass', 1900, 1.4, o), a = ac.createOscillator(), l = ac.createOscillator(), g = G(420, null); a.type = 'sawtooth'; a.frequency.value = 160; l.type = 'square'; l.frequency.value = 43; l.connect(g); g.connect(a.frequency); a.connect(f); a.start(); l.start(); return () => {}; },
  wind(o) { const f = F('bandpass', 480, 1.6, o), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(f); s.start(); const l = ac.createOscillator(), g = G(200, null); l.frequency.value = .23; l.connect(g); g.connect(f.frequency); l.start(); return p => f.frequency.setTargetAtTime(420 * p, ac.currentTime, .3); },
  rumble(o) { const f = F('lowpass', 130, 1, o), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = .6; s.connect(f); s.start(); return p => f.frequency.setTargetAtTime(130 * p, ac.currentTime, .2); },
};
function loop(name, v, p = 1) { if (!ac) return; let l = loops[name]; if (!l) { if (v <= 0) return; const o = G(0, sfx); l = loops[name] = { o, set: MAKE[name](o), v: -1, p: 0 }; } if (Math.abs(l.v - v) > .01) { l.v = v; l.o.gain.setTargetAtTime(v, ac.currentTime, .09); } if (Math.abs(l.p - p) > .02) { l.p = p; l.set(p); } }
const quiet = () => { for (const k in loops) loop(k, 0); };

/* ---- babble: a stand-in for voices while words appear ---- */
const VOICE = { robin: ['sine', 300, 460, .09], okafor: ['triangle', 165, 215, .11], crew: ['sine', 380, 560, .08], alien: ['sawtooth', 210, 620, .05] };
function babble(who, d) { if (!ac || !soundOn) return; const [w, a, b, v] = VOICE[who] || VOICE.crew, T = ac.currentTime, n = Math.min(60, d * (who === 'okafor' ? 6.5 : 11) | 0), g = d / Math.max(1, n); for (let i = 0; i < n; i++) { if (Math.random() < .13) continue; const t = T + i * g, f = rand(a, b), e = env(t, v, .012, g * .75, sfx); osc(w, f, t, g, who === 'okafor' ? F('lowpass', 900, 2, e) : F('bandpass', 1500, .8, e), f * rand(.85, 1.2)); } }

export const audio = {
  unlock, play, loop, quiet, babble, level(n) { level = n; }, get ready() { return !!ac && ac.state === 'running'; }, get ctx() { return ac; },
  fx(name, a) { if (ac && soundOn && ac.state === 'running') { try { FX[name](a); } catch (e) { console.warn('[sound]', name, e.message); } } },
  get music() { return musicOn; }, set music(v) { musicOn = v; keep(); if (ac) music.gain.setTargetAtTime(v ? .5 * duck : 0, ac.currentTime, .1); }, get sound() { return soundOn; }, set sound(v) { soundOn = v; keep(); if (ac) sfx.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .1); },
  duck(v) { duck = v; if (ac && musicOn) music.gain.setTargetAtTime(.5 * v, ac.currentTime, .25); }, pause(v) { paused = v; if (!ac) return; if (v) ac.suspend(); else { ac.resume(); } },
  names: Object.keys(FX), tunes: Object.keys(TUNES),
};
