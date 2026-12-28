// What there is to do on a world. Every mission is a small story of its own: run() tells it, goal() says where each player should go, text() is the counter.
// goal(s, p) gives [x, z, icon, words, color, no arrow]. A mission is finished when s.got reaches s.need.
import { RIDDLES, SIGNS } from '../signs.js';
import { TANK } from '../world.js';
import { el } from './ui.js';
import { clamp, damp, hyp, pick, shuffle, turn, TAU } from '../util.js';

const R = Math.random, GOLD = '#ffe14a';
// in any order, but more often in front of the ship, where the bridge window looks
const ahead = L => L.map(q => [q, R() + (q[1] > 4 ? 0 : .45)]).sort((a, b) => a[1] - b[1]).map(q => q[0]);
// open ground: nothing in the way for p meters around
const open = (W, x, z, p) => { const d = hyp(x, z), c = W.cave; if (d > 41 - p * .5 || hyp(x / 1.35, z) < 13 + p || (Math.abs(x) < 10 + p && z < 0 && z > -21 - p) || (Math.abs(x) < 4 && z > 0 && z < 13 + p) || hyp(x - TANK.x, z - TANK.z) < 4 + p) return false; if (W.lakeE(x, z) < 1.08 + p / 14 || (c && hyp(x - c.x - c.fx * 2, z - c.z - c.fz * 2) < 7 + p)) return false; return !W.mesas.some(m => hyp(m.x - x, m.z - z) < m.r + p + .4) && !W.geysers.some(g => hyp(g.x - x, g.z - z) < g.r + p + .6) && !W.solid.some(q => hyp(q.x - x, q.z - z) < q.r + p); };
// the best place near an angle and a distance for a list of [forward, sideways, room] around it
function place(W, a, d, parts) {
  for (const room of [1, .75, .5, .3]) for (let i = 0; i < 260; i++) { const k = i / 260, b = a + (i % 2 ? 1 : -1) * k * 1.5, q = clamp(d + Math.sin(i * 2.4) * 12 * k, 17, 36), x = Math.sin(b) * q, z = Math.cos(b) * q, f = [Math.sin(b), Math.cos(b)]; if (parts.every(([u, v, r]) => open(W, x + f[0] * u + f[1] * v, z + f[1] * u - f[0] * v, r * room))) return { x, z, f }; }
  return { x: 0, z: 24, f: [0, 1] };
}
const wise = s => ({ walrus: '🦭', nautil: '🐚' })[s.W.w.sage] || '🐢';
const others = (s, p) => s.crew.filter(q => q !== p);
// nearest one that nobody else is closer to
const mine = (s, p, L) => { let b = null, bd = 1e9; for (const t of L) { let d = hyp(t.x - p.pos.x, t.z - p.pos.z); for (const o of others(s, p)) if (hyp(o.pos.x - t.x, o.pos.z - t.z) < Math.min(7, d)) d += 14; if (d < bd) { bd = d; b = t; } } return b; };

/* ---- one big precious thing: somebody carries it to the tank, everybody comes along ---- */
const haul = {
  drop(s, x, z) { s.prize = s.add('prize', x, z, { s: 4, y: s.ground(x, z) }); },
  tick(s) {
    if (s.prize && !s.holder) { const p = s.near(s.prize.x, s.prize.z, 1.7, p => s.able(p)); if (p) { s.gone(s.prize); s.prize = null; s.holder = p; p.st.carry = 1; p.use = false; s.did(p, 'n'); s.au.fx('grab'); s.au.fx('tada'); s.fx('spark', p.pos.x, p.pos.z); s.cutAt = 0; s.cutaway(p.pos, 2.4, 8); s.ui.big(`${p.name} has it!`, 'Bring it to the tank, together', 2.6, p.color); s.shout(p, 'YOU GOT IT!', 'Carry it to the tank'); } }
    const h = s.holder; if (!h) return; if (!h.on || !h.st.carry) { s.holder = null; h.st.carry = 0; haul.drop(s, h.pos.x, h.pos.z); return; }
    if (hyp(h.pos.x - TANK.x, h.pos.z - TANK.z) < 3.4) { h.st.carry = 0; s.holder = null; s.k.zip(h.pos.x, h.pos.y, h.pos.z, 8); s.au.fx('ring', 8); s.shout(h, 'PLOP!', 'Into the tank'); s.got = s.need; }
  },
  goal(s, p) { const n = s.r.icon; if (s.prize) return [s.prize.x, s.prize.z, n, 'There it is! Grab it!', GOLD]; if (s.holder === p) return [TANK.x + 1, TANK.z + 2, n, 'Carry it to the tank', GOLD]; if (s.holder) return [s.holder.pos.x, s.holder.pos.z, n, `Stay close to ${s.holder.name}`, s.holder.color]; return null; },
};

/* ---- 1: pick up everything that glows ---- */
const collect = { icon: null, name: 'Collect what glows', *run(s) { for (const q of s.sets) s.fill(q); s.ui.say(s.W.w.say?.start || 'ice1'); yield () => s.got >= s.need / 2; if (s.got < s.need) s.once(s.W.w.say?.half || 'ice_half'); yield () => s.got >= s.need; } };

/* ---- 2: there is only one, and it is under something ---- */
const JUNK = [['🦆', 'A RUBBER DUCK', 'It looks surprised'], ['🧦', 'ONE SOCK', 'Where is the other one?'], ['😴', 'SOMEBODY IS SLEEPING', 'Sorry! Good night!'], ['💨', 'A TERRIBLE SMELL', 'It wasn’t me'], ['🪧', 'A SIGN: “NOT HERE”', 'Well, that is helpful'], ['🍕', 'COLD PIZZA', 'Do not eat that'], ['🎉', 'SURPRISE!', 'Happy birthday to nobody'], ['👢', 'AN OLD BOOT', 'Size 94'], ['📮', 'A POSTCARD', '“Wish you were here. Oh! You are!”'], ['🪥', 'A TOOTHBRUSH', 'For very large teeth'], ['🥁', 'A TINY DRUM', 'Ba-dum tss'], ['🧀', 'SPACE CHEESE', 'So THAT is where it was']];
const search = {
  icon: '🔎', name: 'Find the one hidden treasure',
  *run(s) {
    const n = s.n, W = s.W; s.need = 1; s.opened = 0; s.lucky = 5 + n; s.junk = shuffle(JUNK.slice()); const spots = ahead(s.sets.filter(q => q.kind === 'gap').flatMap(q => [q.pts[0], q.pts[3]]).concat([W.grove ? [W.grove.x, W.grove.z] : [0, 27]])).filter(q => W.lakeE(q[0], q[1]) > 1.05), L = []; for (const q of spots) if (L.length < s.lucky + 2 && !L.some(o => hyp(o[0] - q[0], o[1] - q[1]) < 7)) L.push(q);
    s.lucky = Math.min(s.lucky, L.length); for (const [x, z] of L) s.add('lump', x, z, { y: W.hill(x, z), a: R() * TAU }); s.ui.say('search1'); yield () => s.got >= 1;
  },
  tick(s, dt) {
    haul.tick(s); if (s.prize || s.holder || s.got) return; for (const c of s.of('lump')) {
      const near = s.crew.filter(p => s.able(p) && hyp(p.pos.x - c.x, p.pos.z - c.z) < 2.4); c.v = near.length ? c.v + dt * (36 + near.length * 14) : Math.max(0, c.v - dt * 40); if (near.length && !c.dig) { c.dig = 1; s.au.fx('creak'); for (const p of near) s.shout(p, 'DIG DIG DIG!'); } if (!near.length) c.dig = 0; if (c.v < 100) continue;
      s.gone(c); s.opened++; for (const p of near) s.did(p, 'n'); s.fx('poof', c.x, c.z); if (s.opened >= s.lucky) { haul.drop(s, c.x, c.z); s.fx('glitter', c.x, c.z); s.au.fx('tada'); s.cutaway(s.prize, 2.4, 0); s.ui.big('THERE IT IS!', `${near[0].name} found it!`, 3, GOLD); s.ui.say('search3', { now: true }); for (const o of s.of('lump')) { s.gone(o); s.fx('poof', o.x, o.z); } return; }
      const [i, a, b] = s.junk[(s.opened - 1) % s.junk.length]; s.au.fx(i === '🎉' ? 'tada' : i === '💨' ? 'splat' : 'boing2'); if (i === '🎉') s.fx('glitter', c.x, c.z); if (i === '💨') s.fx('ink', c.x, c.z); s.cutaway(c, 2.4, 6); s.ui.big(`${i} ${a}`, b, 2.6, '#ffffff'); for (const p of near) s.shout(p, i, a); if (s.opened === 2) s.once('search2');
    }
  },
  goal(s, p) { const h = haul.goal(s, p); if (h) return h; const t = mine(s, p, s.of('lump')); return t && [t.x, t.z, '🔎', 'Look under this one', GOLD]; },
  text: s => s.prize || s.holder || s.got ? s.got ? '✓' : 'Got it!' : `${s.opened || 0} opened`,
};

/* ---- 3: the hardest riddles in the galaxy ---- */
const puzzle = {
  icon: '🧠', name: 'Solve the ancient riddles',
  *run(s) {
    const { ui, au, g, W } = s; s.need = 4; s.solved = 0; const had = g.save.asked ||= []; let free = RIDDLES.map((_, i) => i).filter(i => !had.includes(i)); if (free.length < 3) { had.length = 0; free = RIDDLES.map((_, i) => i); } const ask = shuffle(free).slice(0, 3); had.push(...ask); g.store();
    const a0 = .15 + R() * .45, way = R() < .5 ? -1 : 1; /* the first one stands where the bridge window sees it */ s.box = el('riddle'); ui.layer.append(s.box); ui.say('puzzle1');
    for (let i = 0; i < 3; i++) {
      const c = s.site = place(W, a0 + way * i * 1.2, 25 + i * 2, [[0, 0, 1.7], [0, -4.6, 1.7], [0, 4.6, 1.7], [6, 0, 2.2], [-3, 0, .8]]), [q, ...signs] = RIDDLES[ask[i]], order = shuffle([0, 1, 2]), at = v => [c.x + c.f[1] * v, c.z - c.f[0] * v]; s.q = null; s.first = 0;
      const X = c.x + c.f[0] * 6, Z = c.z + c.f[1] * 6; s.sage = s.add('sage', X, Z, { look: W.w.sage, y: W.hill(X, Z), a: Math.atan2(c.f[0], c.f[1]) }); s.fx('poof', X, Z); au.fx('warpme'); if (i) ui.big('OVER HERE!', 'The next riddle is harder. Probably', 2.4, GOLD);
      s.pads = order.map((o, j) => { const [x, z] = at((j - 1) * 4.6); return s.add('pad', x, z, { y: W.hill(x, z), s: SIGNS.indexOf(signs[o]), ok: o === 0 }); });
      yield () => s.near(c.x, c.z, 11); s.q = q; s.box.replaceChildren(); const b = el('', '', 'b'), t = el('', '', 'span'); b.textContent = `Riddle ${i + 1}`; t.textContent = q; s.box.append(b, t); s.box.classList.add('on'); au.fx('uhoh'); if (!i) ui.say('puzzle2'); else if (i === 1) ui.say('puzzle3');
      yield () => s.right; s.right = false; s.q = null; s.box.classList.remove('on'); s.solved = i + 1; s.sage.s = 1; for (const p of s.crew) s.did(p, 'n'); for (const d of s.pads) d.v = d.ok ? 1 : 0; s.cutaway(s.sage, 2.4, 6); au.fx('tada'); s.fx('glitter', c.x, c.z); ui.big(['CORRECT!', 'CORRECT AGAIN!', 'GENIUSES!'][i], ['The Wise One is amazed', 'The Wise One needs to sit down', 'Nobody has ever solved all three'][i], 2.6, '#8dff7a'); yield 2.4;
      for (const d of s.pads) s.gone(d); s.pads = []; if (i < 2) { s.fx('poof', X, Z); s.gone(s.sage); } else { haul.drop(s, c.x, c.z); s.fx('spark', c.x, c.z); ui.say('puzzle4'); }
    }
    yield () => s.got >= s.need;
  },
  tick(s, dt) {
    haul.tick(s); if (!s.q || s.right) return; const on = d => s.crew.filter(p => hyp(p.pos.x - d.x, p.pos.z - d.z) < 1.75); let good = 0; for (const d of s.pads) { const L = on(d); if (d.ok) { good = L.length; d.v = good ? 1 : 0; if (good && !s.first) { s.first = s.t; s.au.fx('ok'); if (s.crew.length > 1) s.ui.big('YES! THAT ONE!', 'Everybody, come and stand on it!', 2.2, '#8dff7a'); } continue; } d.no = Math.max(0, (d.no || 0) - dt); d.v = d.no ? 2 : 0; for (const p of L) if (!(p.st.nope > s.t)) { p.st.nope = s.t + 2.2; d.no = 1.1; s.au.fx('boing2'); const x = d.x - s.site.f[0] * 4 - p.pos.x, z = d.z - s.site.f[1] * 4 - p.pos.z, q = hyp(x, z) || 1; s.tell(p, 'push', Math.round(x / q * 50) / 10, Math.round(z / q * 50) / 10, 7, .4); s.shout(p, 'NOPE!', pick(['Good try!', 'The stone says no', 'Not even close!', 'Boing!'])); } }
    if (good && (good >= s.crew.length || s.t - s.first > 7)) s.right = true; if (!good && s.first && s.t - s.first > 3) s.first = 0;
  },
  goal(s, p) { const h = haul.goal(s, p); if (h) return h; if (!s.site || !s.pads?.length) return s.site && [s.site.x, s.site.z, wise(s), 'The Wise One is thinking', GOLD, 1]; const near = s.q && hyp(s.site.x - p.pos.x, s.site.z - p.pos.z) < 12; return near ? [s.site.x, s.site.z, '🧠', s.q, GOLD, 1] : [s.site.x, s.site.z, wise(s), 'Go and see the Wise One', GOLD]; },
  text: s => s.prize || s.holder ? 'Got it!' : `${s.solved || 0} / 3`,
};

/* ---- 4: somebody's children are all over the place ---- */
const herd = {
  icon: '🍼', name: 'Bring the lost babies home',
  *run(s) {
    const { ui, au, W } = s, kind = W.w.baby || 'slider', c = place(W, .15 + R() * .4, 20, [[0, 0, 2.6]]), n = [5, 7, 8, 9][s.n - 1]; s.mum = s.add('mum', c.x, c.z, { look: '^' + kind, y: W.hill(c.x, c.z), a: Math.atan2(c.f[0], c.f[1]) }); s.need = n; s.home = 0;
    const pts = ahead(s.sets.filter(q => q.kind === 'gap').flatMap(q => q.pts).filter(q => hyp(q[0] - c.x, q[1] - c.z) > 13 && W.lakeE(q[0], q[1]) > 1.05)), L = []; for (const gap of [8, 5, 0]) for (const q of pts) if (L.length < n && !L.includes(q) && !L.some(o => hyp(o[0] - q[0], o[1] - q[1]) < gap)) L.push(q); s.need = L.length; for (const [x, z] of L) s.add('baby', x, z, { look: '~' + kind, y: W.hill(x, z), p: R() * 6, by: null });
    ui.say('herd1'); yield () => s.home >= s.need / 2; if (s.home < s.need) ui.say('herd4'); yield () => s.home >= s.need; s.mum.s = 0; s.happy = 1; s.cutAt = 0; s.cutaway(s.mum, 2.6, 6); au.fx('tada'); s.fx('heart', c.x, c.z); s.fx('glitter', c.x, c.z); ui.big('ALL HOME!', 'And here is your reward', 3, '#ff9ad0'); ui.say('herd3'); s.k.zip(c.x, W.hill(c.x, c.z) + 1, c.z, 14); yield 2.6; s.got = s.need;
  },
  tick(s, dt) {
    const m = s.mum; if (!m) return; const line = {}; for (const c of s.of('baby')) {
      c.p += dt; let tx = c.x, tz = c.z, v = 0; if (c.home) { const a = c.id * 2.4 + s.t * .5; tx = m.x + Math.cos(a) * 2.9; tz = m.z + Math.sin(a) * 2.9; v = 2.5; } else {
        if (c.by && (!c.by.on || c.by.st.aboard)) c.by = null; if (!c.by) { const p = s.near(c.x, c.z, 2.6, p => s.able(p)); if (p) { c.by = p; s.did(p, 'n'); s.au.fx('arf'); s.fx('heart', c.x, c.z); s.cutaway(p.pos, 2.4, 25); s.shout(p, 'It follows you!', 'Bring it to its mother'); s.once('herd2'); } }
        if (c.by) { const i = line[c.by.slot] = (line[c.by.slot] || 0) + 1, q = c.by.pos; tx = q.x + Math.sin(q.a) * 1.25 * i; tz = q.z + Math.cos(q.a) * 1.25 * i; v = Math.min(11, 2 + hyp(tx - c.x, tz - c.z) * 2.6); if (hyp(c.x - m.x, c.z - m.z) < 5.5 || hyp(q.x - m.x, q.z - m.z) < 3.6) { c.home = 1; c.by = null; s.home++; s.au.fx('ring', s.home); s.fx('heart', c.x, c.z); s.ui.big(`${s.home} / ${s.need}`, 'Mama is so happy!', 1.3, '#ff9ad0'); } } }
      const dx = tx - c.x, dz = tz - c.z, d = hyp(dx, dz); if (d > .25 && v) { const k = Math.min(d, v * dt); c.x += dx / d * k; c.z += dz / d * k; c.a += turn(c.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 8); } else if (!c.by && !c.home) c.a += Math.sin(c.p) * dt; const y = s.W.hill(c.x, c.z) + (c.by || c.home ? 0 : Math.max(0, Math.sin(c.p * 4)) * .3); c.y = damp(c.y, y, 14, dt);
    } s.count = line;
  },
  goal(s, p) { const m = s.mum; if (!m) return null; const has = s.count?.[p.slot] || 0, L = s.of('baby').filter(c => !c.home && !c.by), t = has < 4 && mine(s, p, L); if (t && !(has && hyp(m.x - p.pos.x, m.z - p.pos.z) < hyp(t.x - p.pos.x, t.z - p.pos.z) * .6)) return [t.x, t.z, '🍼', has ? 'Here is another one!' : 'Find the lost baby', '#ff9ad0']; return has ? [m.x, m.z, '💗', `Bring ${has > 1 ? 'them' : 'it'} to Mama`, '#ff9ad0'] : [m.x, m.z, '💗', 'Go and see Mama', '#ff9ad0']; },
  text: s => `${s.home || 0} / ${s.need}`,
};
export const QUESTS = { collect, search, puzzle, herd };
