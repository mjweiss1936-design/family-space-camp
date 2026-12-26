// Walks between random spots all over the ship and reports anyone who gets stuck. await (await import('/test/paths.js')).paths()
export async function paths(n = 300, r = .42) {
  const S = await import('/js/ship.js'), bad = []; let long = 0, t0 = performance.now(), calls = 0;
  for (let k = 0; k < n; k++) {
    const A = S.ROOMS[k % 12].id, B = S.ROOMS[(k * 5 + 3 + (k / 12 | 0)) % 12].id, a = S.spot(A), b = S.spot(B), g = S.field(b.x, b.z), o = { x: a.x, z: a.z }, want = S.fieldAt(g, a.x, a.z); let len = 0, t = 0;
    for (; t < 1600; t++) { if (Math.hypot(b.x - o.x, b.z - o.z) < .8) break; const [dx, dz] = S.downhill(g, o.x, o.z), px = o.x, pz = o.z; calls++; o.x += dx * .1; o.z += dz * .1; S.collide(o, r); len += Math.hypot(o.x - px, o.z - pz); }
    if (t >= 1600) bad.push([A, B, +o.x.toFixed(2), +o.z.toFixed(2), +b.x.toFixed(2), +b.z.toFixed(2)]); else long = Math.max(long, len / Math.max(4, want));
  }
  return { walks: n, stuck: bad.length, longestDetour: +long.toFixed(2), msPerStep: +((performance.now() - t0) / calls).toFixed(4), bad: bad.slice(0, 8) };
}
