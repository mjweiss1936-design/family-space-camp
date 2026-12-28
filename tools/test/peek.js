// Close looks inside the real scenes: run(scene, [seconds]) and eye(position, target, fov, label)
const { Rig } = await import('/js/tv/rig.js');
window.run = (name, times, o = {}) => { const t0 = performance.now(); for (let i = 0; i < 4; i++) crew(4); Object.assign(game.save, { stop: 1, tubes: [0, 0, 0, 0, 0], hull: 100, stow: 0 }, o.save || {}); if (name) game.go(name, { jump: true }); let t = 0; for (const T of times) { while (t < T) { game.tick(1 / 60); t += 1 / 60; if (performance.now() - t0 > 20000) break; } if (!o.quiet) snap(name + ' ' + T, 900); } return game.scene.name; };
window.eye = (p, l, fov, label, scene) => { const st = game.stage, k = st.custom; st.custom = new Rig(st, scene || st.inside, { space: !scene }); st.custom.cut(p, l, fov); st.toMap(0, 1); game.tick(1 / 60); st.toMap(0, 1); if (!scene) { st.ship.top.visible = true; st.ship.hull.visible = false; } snap(label, 900); st.custom = k; };
// for a real phone page: keep this TV going for some seconds although its tab is hidden
window.live = async (secs, each) => { const t0 = performance.now(); let l = t0; game.manual = true; while (performance.now() - t0 < secs * 1000) { await new Promise(r => setTimeout(r, 30)); const n = performance.now(); each?.(); game.tick(Math.min(.05, (n - l) / 1000)); l = n; } return errs; };
window.real = () => game.crew.filter(Boolean).find(p => !p.id.startsWith('fake'));
// every room of the ship from a corner: rooms(['bridge', ...])
window.rooms = async (ids, w = 640) => { const { room } = await import('/js/ship.js'); for (const id of ids) { const q = room(id), k = .16; eye([q.x0 + (q.x1 - q.x0) * k, 1.75, q.z1 - (q.z1 - q.z0) * k], [q.x0 + (q.x1 - q.x0) * .72, .9, q.z0 + (q.z1 - q.z0) * .3], 62, id); } };
