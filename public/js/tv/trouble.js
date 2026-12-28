// What a stowaway gets up to. Every world has its own stowaway, and every stowaway its own trouble: a different job for the crew each time.
// at: the room it goes to first. fire(s), or any other start(s), makes the mess; goal(s, p) says where a player should go; use(s, p, t) is one press of the button; tick(s, t, dt) keeps things moving.
// A job is done when s.fixed reaches s.total. end: 'net' means you still have to catch it, 'hug' means it comes to you.
// goal: [x, z, icon, words, color, what the button says, how close, where to stop]
import { spot, room, isFree, CORE } from '../ship.js';
import { TOOLS } from '../people.js';
import { clamp, damp, hyp, pick, shuffle, turn } from '../util.js';

const R = Math.random, ALL = ['galley', 'bunks', 'gym', 'garden', 'core'], FAR = [...ALL, 'foyer', 'aft'];
// n things of one kind, spread over the rooms and never on top of each other
const scatter = (s, k, n, rooms, o = {}) => { const L = shuffle(rooms.slice()), out = []; for (let i = 0; i < n; i++) { let q = null; for (let j = 0; j < 30; j++) { q = spot(L[i % L.length]); if (!out.some(t => hyp(t.x - q.x, t.z - q.z) < 3) && hyp(q.x - CORE.x, q.z - CORE.z) > CORE.r + 1.2) break; } out.push(s.add(k, q.x, q.z, { a: R() * 6, ...o })); } return out; };
const to = (t, icon, words, color, label = '', reach = 2.2, stop = 1.2) => t && [t.x, t.z, icon, words, color, label, reach, stop];
// run from a point, but stay in the room
const flee = (s, t, x, z, v, dt) => { const dx = t.x - x, dz = t.z - z, d = hyp(dx, dz) || 1; for (const b of [0, .9, -.9, 1.8, -1.8]) { const c = Math.cos(b), q = Math.sin(b), X = t.x + (dx * c - dz * q) / d * v * dt, Z = t.z + (dx * q + dz * c) / d * v * dt; if (isFree(X, Z)) { t.x = X; t.z = Z; t.a += turn(t.a, Math.atan2(x - X, z - Z)) * Math.min(1, dt * 9); return; } } };

export const TROUBLES = {
  // Brrr-9: it is far too warm in here, so the snow pile fixes that
  sneak: { at: 'galley', icon: '🧊', big: ['WHO TURNED OFF THE HEATING?', 'Everything is frozen! Smash the ice'], short: ['BRRRR!', 'Smash the ice'], mission: 'Smash the ice!', done: ['NICE AND WARM', 'It has moved into the freezer'], end: 'hug', slick: .62,
    start(s) { s.total = [5, 8, 11, 14][s.n - 1]; scatter(s, 'ice', s.total, ALL, { v: 100 }); s.fx('blue', CORE.x, CORE.z + 3, 1); s.au.fx('freeze'); },
    goal: (s, p) => to(s.mine(p, s.of('ice')), '🧊', 'Smash the ice', '#8fe8ff', 'SMASH', 2.3),
    use(s, p) { const t = s.by(p, 'ice', 2.5); if (!t) return; t.v -= 34; s.au.fx('crack'); s.fx('spark', t.x, t.z); if (t.v <= 0) { s.au.fx('splash'); s.fx('splash', t.x, t.z); s.fix(t, p); } } },
  // Whooshington: it puffed itself up inside the pipes
  puff: { at: 'gym', icon: '♨️', big: ['PFFFFFT!', 'It blew up the steam pipes! Turn the valves'], short: ['PFFFFFT!', 'Turn the valves'], mission: 'Shut the valves!', done: ['NO MORE STEAM', 'Now, where is that fish?'], end: 'net',
    start(s) { s.total = [3, 5, 6, 8][s.n - 1]; scatter(s, 'valve', s.total, FAR, { v: 0 }); s.au.fx('steam'); s.st.hit(.7); },
    goal: (s, p) => to(s.mine(p, s.of('valve')), '♨️', 'Hold the button: turn the valve', '#ffb060', 'TURN', 2.2),
    tick(s, t, dt) { const n = s.crew.filter(p => s.using(p) && s.able(p) && hyp(p.pos.x - t.x, p.pos.z - t.z) < 2.4); t.v = clamp(t.v + dt * (n.length ? 42 * n.length : -4), 0, 100); if (R() < dt * 1.3) { s.fx('steam', t.x, t.z); if (n.length) s.au.fx('creak'); } if (t.v >= 100) { s.au.fx('clunk'); s.fix(t, n[0]); } } },
  // Fluffenheim: one bunny came in. One
  bunny: { at: 'garden', icon: '🐰', big: ['THAT WAS QUICK', 'One bunny is now a whole family'], short: ['BUNNIES!', 'Bring them to their mother'], mission: 'Collect the bunnies!', done: ['ALL THE BUNNIES', 'Every single one. Probably'], end: 'hug',
    start(s) { s.total = [5, 8, 11, 14][s.n - 1]; scatter(s, 'kid', s.total, ['galley', 'bunks', 'gym', 'core', 'foyer'], { look: '~bunny', s: 1 }); s.au.fx('arf'); },
    goal(s, p) { const has = s.of('kid').filter(t => t.by === p).length, m = s.guests[0], t = has < 3 && s.mine(p, s.of('kid').filter(t => !t.by)); return t ? to(t, '🐰', has ? 'Here is another one!' : 'Walk up to a bunny', '#ffd0e4', '', 0, .5) : has ? to(m, '💗', 'Bring them to their mother', '#ff9ad0', '', 0, 1) : null; },
    tick(s, t, dt) {
      if (t.by && !t.by.on) t.by = null; if (!t.by) { t.t += dt; t.y = Math.max(0, Math.sin(t.t * 5)) * .35; t.a += Math.sin(t.t) * dt; const p = s.near(t.x, t.z, 1.5, p => s.able(p) && s.of('kid').filter(q => q.by === p).length < 3); if (p) { t.by = p; s.au.fx('arf'); s.fx('heart', t.x, t.z); s.shout(p, 'It follows you!', 'Bring it to its mother'); } return; }
      const q = t.by.pos, i = s.of('kid').filter(k => k.by === t.by).indexOf(t) + 1, x = q.x + Math.sin(q.a) * .95 * i, z = q.z + Math.cos(q.a) * .95 * i; t.x = damp(t.x, x, 7, dt); t.z = damp(t.z, z, 7, dt); t.a = q.a; t.y = Math.abs(Math.sin((s.t + i * .2) * 8)) * .25; const m = s.guests[0]; if (hyp(q.x - m.x, q.z - m.z) < 3) { s.fx('heart', t.x, t.z); s.fix(t, t.by); }
    } },
  // Glowdeep: it only wanted to put down some roots
  pod: { at: 'core', icon: '🌿', tool: 'zap', big: ['IT TOOK ROOT', 'The ship is growing! Zap the vines'], short: ['VINES!', 'Get a zapper'], mission: 'Zap the vines!', done: ['GARDENING, FINISHED', 'Now for the gardener'], end: 'net',
    start(s) { s.total = [3, 5, 6, 8][s.n - 1]; scatter(s, 'vine', s.total, ALL, { v: 100 }); s.au.fx('creak'); s.au.fx('grumble'); },
    goal: (s, p) => TOOLS[p.tool] === 'zap' ? to(s.mine(p, s.of('vine')), '🌿', 'Zap the vines', '#9aff5a', 'ZAP', 5, 3) : s.rack(p, 'zap'),
    tick(s, t, dt) { const n = s.crew.filter(p => s.using(p) && TOOLS[p.tool] === 'zap' && s.able(p) && s.front(p, t.x, t.z, 6, .6)); t.v = clamp(t.v + dt * (n.length ? -50 * n.length : 5), 0, 100); if (t.v <= 0) { s.fx('poof', t.x, t.z); s.au.fx('pop'); s.fix(t, n[0]); } } },
  // Sporewell: bless you
  shroom: { at: 'bunks', icon: '🤧', tool: 'net', big: ['AH... AH... TCHOO!', 'Spores everywhere! Catch them with nets'], short: ['SPORES!', 'Get a net'], mission: 'Catch the spores!', done: ['BLESS YOU', 'It feels much better now'], end: 'hug',
    start(s) { s.total = [7, 12, 16, 20][s.n - 1]; scatter(s, 'spore', s.total, ALL, { y: 1.1 }); s.au.fx('splat'); s.fx('glitter', s.guests[0].x, s.guests[0].z); },
    goal: (s, p) => TOOLS[p.tool] === 'net' ? to(s.mine(p, s.of('spore')), '🤧', 'Swing the net at the spores', '#ffd86a', 'SWING', 3.2, 1.8) : s.rack(p, 'net'),
    use(s, p) { if (TOOLS[p.tool] !== 'net') return; let n = 0; for (const t of s.of('spore')) if (s.front(p, t.x, t.z, 3.4, .9)) { s.fx('spark', t.x, t.z); s.fix(t, p); n++; } if (n) { s.au.fx('gotcha'); if (n > 1) s.shout(p, n + ' AT ONCE!'); } },
    tick(s, t, dt) { t.t += dt; const x = t.x + Math.sin(t.t * .6 + t.id) * .5 * dt, z = t.z + Math.cos(t.t * .5 + t.id) * .5 * dt; if (isFree(x, z)) { t.x = x; t.z = z; } const p = s.near(t.x, t.z, 1, p => !p.st.safe && s.able(p)); if (p) { p.st.safe = 7; s.bump(p, t.x, t.z, 4, 4, .3); s.au.fx('splat'); s.shout(p, 'ACHOO!', 'Right in the nose'); } } },
  // Chimeflat: crystals like the company of other crystals
  prism: { at: 'core', icon: '💎', big: ['LIGHTS OUT', 'It hugged the core! Find the blue pieces'], short: ['LIGHTS OUT!', 'Bring blue pieces to the core'], mission: 'Fix the core!', done: ['LIGHTS ON!', 'And there it goes'], end: 'net', dark: true,
    start(s) { s.total = [3, 4, 6, 8][s.n - 1]; s.smash(s.total); },
    goal: (s, p) => p.st.carry ? to(CORE, '💎', 'Bring it to the core', '#58d6ff', '', 0, CORE.r + .9) : to(s.mine(p, s.of('shard')), '💎', 'Find the blue pieces', '#58d6ff', '', 0, .3) },
  // Glassmere: eight arms, and so many buttons
  bowl: { at: 'gym', icon: '🔢', big: ['EIGHT ARMS. ALL THE BUTTONS', 'Switch them back, in the right order!'], short: ['WRONG BUTTONS!', 'Press them in order: 1, 2, 3'], mission: 'Buttons, in order!', done: ['CLICK. CLICK. PHEW', 'Nobody let it near the buttons again'], end: 'net',
    start(s) { s.total = [4, 5, 6, 7][s.n - 1]; s.last = null; s.lastAt = s.t; scatter(s, 'knob', s.total, FAR).forEach((t, i) => { t.s = i + 1; }); s.au.fx('jam'); s.hop(4); },
    // everybody waits at a different button; nobody may press twice in a row
    goal(s, p) { const L = s.of('knob').filter(t => !t.v).sort((a, b) => a.s - b.s); if (!L.length) return null; const free = q => s.crew.length < 2 || s.last !== q || s.t - s.lastAt > 9, C = s.crew.filter(q => s.able(q)), first = C.filter(free).sort((a, b) => hyp(a.pos.x - L[0].x, a.pos.z - L[0].z) - hyp(b.pos.x - L[0].x, b.pos.z - L[0].z))[0], i = p === first ? 0 : Math.min(L.length - 1, 1 + C.filter(q => q !== first).indexOf(p)), t = L[Math.max(0, i)]; return to(t, '🔢', t === L[0] ? free(p) ? `Press number ${t.s}!` : 'Somebody else presses this one' : `Wait here with number ${t.s}`, t === L[0] ? '#8dff7a' : '#ffe14a', t === L[0] && free(p) ? 'PRESS ' + t.s : '', 2.2); },
    use(s, p) { const t = s.by(p, 'knob', 2.4, t => !t.v); if (!t) return; const next = Math.min(...s.of('knob').filter(t => !t.v).map(t => t.s)); if (t.s !== next) { s.au.fx('honk'); s.tell(p, 'push', 0, 0, 5, 0); s.shout(p, 'HONK!', `Number ${next} comes first`); return; } if (s.crew.length > 1 && s.last === p && s.t - s.lastAt < 9) { s.au.fx('no'); s.shout(p, 'Your arm is tired!', 'Somebody else’s turn'); return; } t.v = 1; s.last = p; s.lastAt = s.t; s.au.fx('button'); s.fix(t, p, true); } },
  // Tidekettle: a kettle is a hot thing to have under a cable
  kettle: { at: 'core', icon: '🔥', tool: 'ext', big: ['FIRE!', 'It boiled over. Get the red extinguishers'], short: ['FIRE!', 'Get a red extinguisher'], mission: 'Put out the fire!', done: ['FIRE’S OUT!', 'Now for the kettle'], end: 'net', alarm: true,
    start(s) { for (let i = 0; i < Math.min(4, s.n + 1); i++) s.burn('core'); s.total = s.of('fire').length; s.au.fx('boom', 1); s.st.hit(.8); },
    goal: (s, p) => TOOLS[p.tool] === 'ext' ? to(s.mine(p, s.of('fire')), '🔥', 'Put out the fire', '#ff8a3d', 'SPRAY', 5, 3) : s.rack(p, 'ext') },
  // Brinepot: a starfish holds on to things. This time to the gravity switch
  star: { at: 'gym', icon: '🎈', big: ['WHO TURNED OFF THE GRAVITY?', 'Everybody stand on the yellow plates together!'], short: ['WHEEEE!', 'Float to the yellow plate'], mission: 'Bring back the gravity!', done: ['THUMP!', 'Down is down again'], end: 'hug', float: true,
    start(s) { s.total = 3; s.rooms = shuffle(['galley', 'bunks', 'garden', 'gym']); this.plates(s); s.au.fx('unwarp'); s.hop(2.2); },
    plates(s) { for (const t of s.of('plate')) s.gone(t); scatter(s, 'plate', Math.max(1, s.crew.length), [s.rooms[s.fixed % 4]]); s.held = 0; s.since = s.t; },
    goal(s, p) { const L = s.of('plate'), i = s.crew.indexOf(p); const t = L.length && L[Math.max(0, i) % L.length]; return t ? to(t, '🎈', hyp(t.x - p.pos.x, t.z - p.pos.z) < 1.5 ? 'Stay on it! Wait for the others' : 'Stand on your yellow plate', '#ffe14a', '', 0, .3) : null; },
    all(s, dt) { const L = s.of('plate'); let on = 0; for (const t of L) { t.v = s.near(t.x, t.z, 1.5) ? 1 : 0; on += t.v; } const late = s.t - s.since > 24; s.held = on >= Math.min(L.length, s.crew.length) || (late && on) ? s.held + dt : 0; if (s.held > 1) { s.au.fx('clunk'); for (const t of L) s.fx('spark', t.x, t.z); s.fix(null); if (s.fixed < s.total) { this.plates(s); s.ui.big(`${s.fixed} / ${s.total}`, 'The next plates are in another room', 2, '#ffe14a'); } else for (const t of L) s.gone(t); } if ((s.puffs = (s.puffs || 0) - dt) < 0) { s.puffs = 5; s.hop(2); } } },
  // Umbra Shoal: of course it is after the socks
  sock: { at: 'bunks', icon: '🧦', big: ['THE SOCKS ARE LOOSE', 'It taught them to walk! Grab them all'], short: ['GRAB THE SOCKS!', 'Just run into them'], mission: 'Grab the socks!', done: ['EVERY LAST SOCK', 'One of them is still missing its brother'], end: 'hug',
    start(s) { s.total = [5, 9, 12, 15][s.n - 1]; scatter(s, 'sox', s.total, ['bunks', 'bunks', 'galley', 'core', 'gym', 'garden']); s.au.fx('chitter'); },
    goal: (s, p) => to(s.mine(p, s.of('sox')), '🧦', 'Grab that sock!', '#c8b0ff', '', 0, .2),
    tick(s, t, dt) { t.t += dt; t.y = Math.abs(Math.sin(t.t * 9 + t.id)) * .3; const p = s.near(t.x, t.z, 4.2); if (!p) return; if (hyp(p.pos.x - t.x, p.pos.z - t.z) < 1.15 && s.able(p)) { s.au.fx('grab'); s.fx('poof', t.x, t.z); s.fix(t, p); return; } t.run = (t.run || 0) + dt; flee(s, t, p.pos.x, p.pos.z, Math.max(.6, 4 - t.run * .8), dt); } },
  // Nightwell: ink makes very good copies
  ghost: { at: 'core', icon: '👻', big: ['WHICH ONE IS REAL?', 'It made copies out of ink. Poke them!'], short: ['BOO!', 'Walk into the ghosts'], mission: 'Find the real one!', done: ['THAT ONE IS REAL', 'Very solid. Very huggable'], end: 'hug', dim: .45,
    start(s) { s.total = [4, 6, 8, 10][s.n - 1]; scatter(s, 'copy', s.total, FAR, { look: 'ghost', s: 1 }); for (const c of s.guests) s.gone(c); s.fx('ink', CORE.x, CORE.z + 3); s.au.fx('sneak'); s.au.fx('wail'); },
    goal: (s, p) => to(s.mine(p, s.of('copy')), '👻', 'Is this the real one?', '#cfc8ff', '', 0, .4),
    tick(s, t, dt) { t.t += dt; t.y = .15 + Math.sin(t.t * 2 + t.id) * .12; t.a += dt * .7; const p = s.near(t.x, t.z, 1.4, p => s.able(p)); if (!p) return; if (s.fixed < s.total - 1) { s.fx('ink', t.x, t.z); s.au.fx('splat'); s.shout(p, pick(['ONLY INK!', 'SPLAT!', 'NOT THIS ONE!', 'FAKE!']), 'Try another one'); } else { Object.assign(s.guests[0], { x: t.x, z: t.z }); s.list.push(s.guests[0]); s.au.fx('tada'); } s.fix(t, p); } },
};
export const troubleOf = k => TROUBLES[k] || TROUBLES.sneak;
void room;
