// Plays one part (or a whole trip) on the TV page with small, slow players who only tap.
//   await import('/test/trip.js'); await part('voyage', 4)   or   await trip(4)
const { rackAt, RACKS, CORE, field, downhill } = await import('/js/ship.js'), { TOOLS } = await import('/js/people.js');
const hyp = Math.hypot, near = (P, l) => l.slice().sort((a, b) => hyp(a.x - P.x, a.z - P.z) - hyp(b.x - P.x, b.z - P.z))[0], F = {};
const press = p => { game.hear(p, ['u', 1]); game.hear(p, ['u', 0]); };
// one step for one player on the ship: around the walls, at walking pace
function walk(p, t, stop, v, off, i) { const P = p.pos, k = Math.round(t.x) + ',' + Math.round(t.z), d = hyp(t.x - P.x, t.z - P.z); F[k] ||= field(t.x, t.z); let dx = t.x - P.x, dz = t.z - P.z; if (d > 2.4) { const q = downhill(F[k], P.x, P.z); if (q[0] || q[1]) [dx, dz] = q; } const n = hyp(dx, dz) || 1; P.a = Math.atan2(-(t.x - P.x), -(t.z - P.z)) + off * Math.sin(i * .013 + p.slot); if (d > stop) { P.x += dx / n * v / 60; P.z += dz / n * v / 60; } return d <= stop + .35; }
function ship(s, p, i, o) {
  const P = p.pos; let t, tool = 0, stop = 1; if (s.goal) { const g = s.goal(p); if (!g) return; if (walk(p, { x: g[0], z: g[1] }, Math.min(1.2, g[6] - .4), o.speed, o.off, i) && g[5] && i % 40 === p.slot) press(p); return; }
  const fires = s.of('fire'), run = s.of('sneak').filter(c => c.mood === 'run' && c.s !== 9), sh = s.of('shard'); if (p.st.carry) t = CORE; else if (fires.length) { t = near(P, fires); tool = 'ext'; stop = 3; } else if (sh.length) { t = near(P, sh); stop = .3; } else if (run.length) { t = near(P, run); tool = 'net'; stop = 2; } else return;
  if (tool && TOOLS[p.tool] !== tool) { t = near(P, RACKS.filter(r => r.tool === tool)); stop = .8; } if (t === CORE) stop = CORE.r + .9; if (walk(p, t, stop, o.speed, o.off, i) && tool && i % 30 === p.slot) press(p);
}
// everything a phone would do in the other parts
function rest(s, p, i) { const m = s.phone(p); if (!m) return; const [k, d] = m; if (k === 'wait' && d.btn && Math.random() < .05) game.hear(p, ['tap', d.btn[1]]); if (k === 'choose' && i % 120 === p.slot) game.hear(p, ['pick', p.slot % 3]); if (k === 'seat') { if (d.ctl.includes('leg') && Math.random() < .02) game.hear(p, ['b', 'leg', 1]); if (d.ctl.includes('red') && Math.random() < .004) game.hear(p, ['b', 'red', 1]); } }
window.part = (name, n = 4, { save = {}, max = 400, speed = 2.6, off = .4, shots = [], jump = true, start = true } = {}) => {
  while (game.on.length > n) game.leave?.(game.on[game.on.length - 1]) ?? game.on.pop(); crew(n); if (start) { Object.assign(game.save, { stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100, stow: 0 }, save); game.go(name, { jump }); } const s = game.scene, log = []; let act = '', i = 0;
  try { for (; i < 60 * max && game.scene === s; i++) { const a = s.act || s.phase || s.mode || (s.of ? [s.of('fire').length && 'fire', s.broken && s.placed < s.shards && 'core', s.of('sneak').some(c => c.mood === 'run') && 'catch'].filter(Boolean)[0] || '' : ''); if (a !== act) { act = a; log.push([a, Math.round(s.t)]); } if (shots.includes(Math.round(s.t * 10) / 10) && i % 6 === 0) snap(name + ' ' + s.t.toFixed(1), 640); for (const p of game.on) if (s.walking && !s.W) ship(s, p, i, { speed, off }); else rest(s, p, i); game.tick(1 / 60); } } catch (e) { log.push(String(e.stack).slice(0, 700)); }
  return { part: name, n: game.on.length, secs: Math.round(s.t), log: log.map(l => Array.isArray(l) ? l.join('@') : l).join(' '), next: game.scene.name, hull: Math.round(game.save.hull) };
};
