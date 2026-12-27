// A small kid on the ship, on the TV page: slow, only taps, aims badly. await import('/test/kid.js'); kid(1) or kid(4)
// Each player goes to the nearest rack for the tool, then to the trouble, at walking pace in a straight line.
const { rackAt, RACKS, CORE } = await import('/js/ship.js'), { TOOLS } = await import('/js/people.js');
window.kid = (n = 1, { taps = 2, off = .4, speed = 2.2, max = 400 } = {}) => {
  Object.assign(game.save, { stop: 1, hull: 100, stow: 0 }); crew(n); game.go('ship', { jump: true }); const s = game.scene, log = [], had = {}, said = k => { if (!had[k]) { had[k] = 1; log.push([k, Math.round(s.t)]); } }; let most = 0, stolen = 0, was = {};
  const press = p => { game.hear(p, ['u', 1]); game.hear(p, ['u', 0]); }; // the whole tap lands between two pictures
  for (let i = 0; i < 60 * max && game.scene === s; i++) {
    if (s.walking) for (const p of game.on) {
      const fires = s.of('fire'); most = Math.max(most, fires.length); if (fires.length) said('fire'); else if (had.fire) said('fires out'); if (s.crab) said('crab'); else if (had.crab) said('crab caught'); if (s.broken) said('core broke'); if (had['core broke'] && s.placed >= s.shards) said('core fixed');
      if (was[p.slot] && !p.tool) stolen++; was[p.slot] = p.tool; const P = p.pos, near = l => l.slice().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
      const job = p.st.carry ? [CORE, 0, 1] : fires.length ? [near(fires), 'ext', 3] : s.of('crab').some(c => c.s !== 9 && c.s !== 7) ? [s.crab, 'net', 2] : s.of('shard').length ? [near(s.of('shard')), 0, .3] : s.octo ? [s.octo, 'zap', 4] : null; if (!job) continue;
      let [t, tool, stop] = job; const fetch = tool && TOOLS[p.tool] !== tool; if (fetch) { t = near(RACKS.filter(r => r.tool === tool)); stop = .8; } const dx = t.x - P.x, dz = t.z - P.z, d = Math.hypot(dx, dz) || 1;
      P.a = Math.atan2(-dx, -dz) + off * Math.sin(i * .013 + p.slot); if (d > stop) { P.x += dx / d * speed / 60; P.z += dz / d * speed / 60; } if (d <= stop + .4 && tool && i % Math.round(60 / taps) === p.slot) press(p);
    }
    game.tick(1 / 60);
  }
  return { n, log, end: [game.scene.name, Math.round(s.t)], hull: Math.round(game.save.hull), mostFires: most, stolen };
};
