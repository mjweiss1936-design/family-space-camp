// All the sound in the game, played live by the browser: no audio files. What the music plays is thought up in music.js.
import { Band, STYLES } from './music.js';
const AC = window.AudioContext || window.webkitAudioContext;
const midi = m => 440 * Math.pow(2, (m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a);
let ac = null, master, music, echoes, sfx, wet, noise, musicOn = true, soundOn = true, duck = 1, paused = false;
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
    const verb = ac.createConvolver(), len = ac.sampleRate * 2.2 | 0, b = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } verb.buffer = b; verb.connect(G(.32, master)); wet = verb; echoes = G(musicOn ? .8 : 0, wet);
    setInterval(pump, 60);
  }
  if (ac.state !== 'running') ac.resume();
}

/* ---- instruments: (time, note, length, loudness, output) ---- */
const I = {
  tuba(t, m, d, v, o) { const e = hold(t, .34 * v, .02, d * .7, .08, o), f = F('lowpass', 520, 1, e); osc('sawtooth', midi(m), t, d + .1, f); osc('sine', midi(m), t, d + .1, e); },
  bass(t, m, d, v, o) { const e = env(t, .4 * v, .006, d + .12, o), f = F('lowpass', 900, 5, e); ramp(f.frequency, 1300, 220, t, d + .05); osc('sawtooth', midi(m), t, d + .15, f); osc('triangle', midi(m - 12), t, d + .15, e); },
  uke(t, m, d, v, o) { const e = env(t, .16 * v, .003, .32, o), f = F('lowpass', 2600, 1, e); ramp(f.frequency, 3400, 700, t, .25); osc('triangle', midi(m), t, .36, f); osc('sawtooth', midi(m) * 1.002, t, .1, G(.35, f)); },
  pizz(t, m, d, v, o) { const e = env(t, .2 * v, .003, .17, o); osc('triangle', midi(m), t, .2, e); osc('sine', midi(m) * 2, t, .1, G(.4, e)); hiss(t, .012, F('bandpass', 1800, 1, G(.35, e))); e.connect(G(.3, o.wet || wet)); },
  glock(t, m, d, v, o) { for (const [k, a, l] of [[1, .1, 1.1], [2.76, .035, .3], [5.4, .014, .12]]) { const e = env(t, a * v, .002, l, o); osc('sine', midi(m) * k, t, l, e); if (k === 1) e.connect(G(.5, o.wet || wet)); } },
  whistle(t, m, d, v, o) { const e = hold(t, .1 * v, .035, d * .85, .07, o), l = ac.createOscillator(), g = G(0, null), a = osc('sine', midi(m) * .985, t, d + .12, e); a.frequency.linearRampToValueAtTime(midi(m), t + .05); l.frequency.value = 5.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(midi(m) * .009, t + Math.min(.3, d)); l.connect(g); g.connect(a.frequency); l.start(t); l.stop(t + d + .2); hiss(t, d, F('bandpass', midi(m), 14, G(.35, e))); e.connect(G(.45, o.wet || wet)); },
  brass(t, m, d, v, o) { const e = hold(t, .075 * v, .03, d * .85, .1, o), f = F('lowpass', 900, 1.5, e); f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2600, t + .07); f.frequency.setTargetAtTime(1500, t + .1, .2); for (const c of [-8, 8]) osc('sawtooth', midi(m), t, d + .15, f).detune.value = c; e.connect(G(.35, o.wet || wet)); },
  lead(t, m, d, v, o) { const e = hold(t, .055 * v, .012, d * .85, .08, o), f = F('lowpass', 3000, 2, e); for (const [w, c] of [['square', 6], ['sawtooth', -6]]) osc(w, midi(m), t, d + .12, f).detune.value = c; e.connect(G(.3, o.wet || wet)); },
  pad(t, m, d, v, o) { const e = hold(t, .035 * v, Math.min(.7, d * .35), d * .9, .5, o), f = F('lowpass', 1300, .6, e); for (const c of [-9, 9]) osc('sawtooth', midi(m), t, d + .6, f).detune.value = c; e.connect(G(.5, o.wet || wet)); },
  choir(t, m, d, v, o) { const e = hold(t, .06 * v, Math.min(.5, d * .3), d * .9, .5, o); for (const [f0, q, a] of [[650, 5, 1], [1080, 7, .5], [2600, 8, .2]]) { const f = F('bandpass', f0, q, G(a * 3, e)); for (const c of [-12, 5, 12]) osc('sawtooth', midi(m), t, d + .6, f).detune.value = c; } e.connect(G(.6, o.wet || wet)); },
  string(t, m, d, v, o) { const e = env(t, .09 * v, .012, Math.min(.24, d + .05), o), f = F('lowpass', 2400, 1, e); for (const c of [-7, 7]) osc('sawtooth', midi(m), t, .3, f).detune.value = c; e.connect(G(.25, o.wet || wet)); },
  // plucked, struck and blown, closer to the real thing
  harp(t, m, d, v, o) { ring('harp', t, m, 2.4, .5 * v, o, .4); }, guitar(t, m, d, v, o) { ring('guitar', t, m, Math.min(1.6, d + .5), .44 * v, o, .2); }, marimba(t, m, d, v, o) { ring('marimba', t, m, .9, .44 * v, o, .25); }, celesta(t, m, d, v, o) { ring('celesta', t, m, 1.7, .27 * v, o, .5); }, epiano(t, m, d, v, o) { ring('epiano', t, m, Math.min(2.2, d + .35), .3 * v, o, .35); },
  flute(t, m, d, v, o) { const e = hold(t, .15 * v, .06, d * .88, .1, o), w = shake(t, m, d, .006); w(osc('sine', midi(m), t, d + .15, e)); w(osc('triangle', midi(m), t, d + .15, G(.35, e))); w(osc('sine', midi(m) * 2, t, d + .15, G(.14, e)), 2); hiss(t, d, F('bandpass', midi(m) * 1.5, 3, G(.09, e))); e.connect(G(.5, o.wet || wet)); },
  clarinet(t, m, d, v, o) { const e = hold(t, .075 * v, .035, d * .86, .07, o), f = F('lowpass', Math.min(5000, midi(m) * 4), .8, e), w = shake(t, m, d, .003); w(osc('square', midi(m), t, d + .12, f)); w(osc('sine', midi(m), t, d + .12, G(.5, e))); e.connect(G(.35, o.wet || wet)); },
  violin(t, m, d, v, o) { bow(t, m, d, .075 * v, o, 3200, .07); }, cello(t, m, d, v, o) { bow(t, m, d, .16 * v, o, 1300, .1); },
  strings(t, m, d, v, o) { const e = hold(t, .055 * v, Math.min(.55, d * .3), d * .92, .45, o), f = F('lowpass', 1900, .5, e); for (const c of [-11, 3, 10]) osc('sawtooth', midi(m), t, d + .5, f).detune.value = c; e.connect(G(.6, o.wet || wet)); },
  horn(t, m, d, v, o) { const e = hold(t, .07 * v, .08, d * .88, .15, o), f = F('lowpass', 700, 1, e); f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(1100, t + .14); for (const c of [-5, 5]) osc('sawtooth', midi(m), t, d + .2, f).detune.value = c; e.connect(G(.5, o.wet || wet)); },
  drone(t, m, d, v, o) { const e = hold(t, .16 * v, d * .3, d * .8, d * .25, o); osc('sine', midi(m), t, d * 1.2, e); osc('triangle', midi(m) * 1.006, t, d * 1.2, G(.5, e)); },
};
// the wobble of a player's breath or hand, coming in after a moment
const shake = (t, m, d, k) => { if (d < .3) return a => a; const l = ac.createOscillator(); l.frequency.value = 5.2; l.start(t); l.stop(t + d + .2); return (a, n = 1) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t + .15); g.gain.linearRampToValueAtTime(midi(m) * k * n, t + Math.min(d, .55)); l.connect(g); g.connect(a.frequency); return a; }; };
const bow = (t, m, d, v, o, cut, a) => { const e = hold(t, v, Math.min(a, d * .4), d * .9, .12, o), f = F('lowpass', cut, .7, e), w = shake(t, m, d, .005); F('peaking', 480, 1.4, f).gain.value = 5; for (const c of [-5, 4]) { const q = w(osc('sawtooth', midi(m), t, d + .15, f)); q.detune.value = c; } e.connect(G(.45, o.wet || wet)); };
// Strings and bars that ring: worked out once for every note, then only played back
const rung = {}, RING = {
  harp: [2.4, .9975, .55], guitar: [1.6, .994, .38], // [seconds, how slowly it dies, how bright]
  marimba: [.9, [1, 1, .22], [3.93, .28, .05], [9.6, .1, .02]], celesta: [1.7, [1, 1, .6], [2, .12, .35], [4, .22, .16], [8.1, .06, .05]], epiano: null,
};
function rungAt(k, m) {
  const key = k + m; if (rung[key]) return rung[key]; const S = RING[k], pluck = typeof S?.[1] === 'number', sr = pluck ? ac.sampleRate : 24000, f = midi(m), n = (S ? S[0] : 2.2) * sr | 0, b = ac.createBuffer(1, n, sr), a = b.getChannelData(0); let rate = 1;
  if (pluck) { const P = Math.max(2, Math.round(sr / f + .5)), q = new Float32Array(P); let y = 0, mean = 0; for (let i = 0; i < P; i++) { y += (Math.random() * 2 - 1 - y) * S[2]; q[i] = y; mean += y / P; } for (let i = 0; i < P; i++) q[i] -= mean; const die = Math.pow(S[1], Math.min(1.6, 220 / f + .25)); for (let i = 0, j = 0; i < n; i++) { const z = j + 1 === P ? 0 : j + 1; a[i] = q[j]; q[j] = (q[j] + q[z]) * .5 * die; j = z; } rate = f / (sr / (P - .5)); }
  else if (S) for (let h = 1; h < S.length; h++) { const [x, v, d] = S[h], w = 2 * Math.PI * f * x / sr; if (f * x < sr * .45) { const q = Math.exp(-1 / sr / d), c = 2 * q * Math.cos(w), z = q * q; let y1 = -v * Math.sin(w) / q, y2 = -v * Math.sin(2 * w) / z; for (let i = 0; i < n; i++) { const y = c * y1 - z * y2; a[i] += y; y2 = y1; y1 = y; } } }
  else { const w = 2 * Math.PI * f / sr; const q1 = Math.exp(-1 / sr / .35), q2 = Math.exp(-1 / sr / .9), q3 = Math.exp(-1 / sr / .05); let e1 = 1.5, e2 = 1, e3 = .07; for (let i = 0; i < n; i++) { const x = w * i; a[i] = Math.sin(x + e1 * Math.sin(x)) * e2 + (e3 > 1e-4 ? e3 * Math.sin(x * 7) : 0); e1 *= q1; e2 *= q2; e3 *= q3; } }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(a[i])); const end = sr * .03 | 0, on = sr * .0015 | 0; for (let i = 0; i < n; i++) a[i] *= .9 / top * Math.min(1, (n - i) / end, (i + 1) / on); return rung[key] = { b, rate };
}
function ring(k, t, m, d, v, o, far) { const { b, rate } = rungAt(k, m), s = ac.createBufferSource(), e = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; e.gain.setValueAtTime(v, t); e.gain.setValueAtTime(v, t + d * .8); e.gain.linearRampToValueAtTime(0, t + d); s.connect(e); e.connect(o); e.connect(G(far, o.wet || wet)); s.start(t); s.stop(t + d + .02); }
const D = {
  k(t, v, o) { osc('sine', 150, t, .3, env(t, .8 * v, .002, .28, o), 42, .11); }, s(t, v, o) { hiss(t, .16, F('highpass', 1400, .7, env(t, .34 * v, .001, .15, o))); osc('triangle', 230, t, .1, env(t, .3 * v, .001, .09, o), 150, .08); },
  h(t, v, o) { hiss(t, .05, F('highpass', 7800, .8, env(t, .14 * v, .001, .035, o))); }, o(t, v, o) { hiss(t, .25, F('highpass', 7200, .8, env(t, .13 * v, .001, .22, o))); },
  c(t, v, o) { for (const q of [0, .012, .024]) hiss(t + q, .1, F('bandpass', 1500, 1.2, env(t + q, .32 * v, .001, .09, o))); }, t(t, v, o) { osc('sine', 170, t, .3, env(t, .5 * v, .002, .26, o), 78, .22); },
  x(t, v, o) { hiss(t, .07, F('bandpass', 5200, 1.4, env(t, .1 * v, .02, .05, o))); }, y(t, v, o) { hiss(t, 1.5, F('highpass', 5200, .5, env(t, .16 * v, .002, 1.4, o))); }, w(t, v, o) { osc('sine', 900, t, .06, env(t, .2 * v, .001, .05, o), 700); },
};

/* ---- the music: a band per place writes 8 bars at a time (music.js); here they are played ---- */
// measured with tools/test/sound.js, so that no place is louder than another
const LOUD = { camp: 1, stars: 1.58, flight: 1.24, alarm: 1.44, dark: 1.27, landing: 1.48, joy: .95, quake: 1.22, brrr: 1.86, whoosh: 1.5, fluff: 1.44, glowdeep: 1.07, sporewell: .92, chimeflat: 1.73, glassmere: 1.15, tidekettle: .86, brinepot: 1.75, umbra: 1.26, nightwell: .8, blub: .95, inka: 1.9, pinch: 1.28, wobble: 1.42, gloom: 1.11, snips: 1.03 };
const SEAT = { P: 0, B: 0, C: -.32, A: .38, S: .08, H: -.18, D: .05 }, AHEAD = 1.8, bands = {};
let song = null, want = '', level = 0;
const loud = v => { if (!ac) return; const k = musicOn ? v : 0; music.gain.setTargetAtTime(.5 * k, ac.currentTime, .2); echoes.gain.setTargetAtTime(.8 * k, ac.currentTime, .2); };
function play(name) {
  want = name; if (!ac) return; if (song?.name === name) return;
  if (song) { const { out, far } = song; for (const g of [out, far]) g.gain.setTargetAtTime(0, ac.currentTime, .25); setTimeout(() => { out.disconnect(); far.disconnect(); }, 2500); song = null; }
  if (!name) return; if (!STYLES[name]) name = want = 'stars'; const v = LOUD[name] ?? 1, out = G(v, music), far = G(v, echoes), seat = {};
  for (const k in SEAT) { const n = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (n.pan) n.pan.value = SEAT[k]; n.connect(out); n.wet = far; seat[k] = n; }
  song = { name, band: bands[name] ||= new Band(name), out, far, seat, at: ac.currentTime + .3, from: 0, ev: [], k: 0 };
}
// Notes are handed over almost two seconds early, so a busy moment on the screen is not heard. After a longer one the band goes on where it was.
function pump() {
  if (!ac || ac.state !== 'running') return; if (want && !song) play(want); if (!song || paused) return; const s = song, now = ac.currentTime, busy = performance.now();
  for (let n = 0; n < 90 && performance.now() - busy < 7; n++) { // never long enough to be seen
    if (s.k >= s.ev.length) { const q = s.band.next(); s.ev = q.ev; s.k = 0; s.from = s.at; s.at += q.len; }
    const e = s.ev[s.k]; let t = s.from + e.t; if (t > now + AHEAD) break; if (t < now) { const late = now + .05 - t; s.from += late; s.at += late; t += late; }
    s.k++; if (e.min > level) continue; const o = s.seat[e.ch]; if (e.m === null) D[e.i](t, e.v * .55, o); else I[e.i](t, e.m, e.d, e.i === 'tuba' ? e.v * .6 : e.v, o);
  }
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
  unlock, play, loop, quiet, rungAt, babble, level(n) { level = n; }, get ready() { return !!ac && ac.state === 'running'; }, get ctx() { return ac; },
  fx(name, a) { if (ac && soundOn && ac.state === 'running') { try { FX[name](a); } catch (e) { console.warn('[sound]', name, e.message); } } },
  get music() { return musicOn; }, set music(v) { musicOn = v; keep(); loud(duck); }, get sound() { return soundOn; }, set sound(v) { soundOn = v; keep(); if (ac) sfx.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .1); },
  duck(v) { duck = v; loud(v); }, pause(v) { paused = v; if (!ac) return; if (v) ac.suspend(); else { ac.resume(); } },
  names: Object.keys(FX), tunes: Object.keys(STYLES),
};
