// Plays a whole visit to a world on the TV page, with players who really walk: the phone's own code: the right thumb turns to the arrow, the left one pushes forward.
//   await import('/test/visit.js'); visit('glowdeep', 4)            returns how it went
//   visit('brrr', 1, { idle: 1 })                                   the first player stands still the whole time
const src = (await (await fetch('/js/phone/eyes.js')).text()).replace("import { el, Stick, hold } from './main.js';", 'const el = () => document.createElement("div"), Stick = class {}, hold = () => {};').replace(/from '\.\.\//g, `from '${location.origin}/js/`);
const { Eyes } = await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))), { Walker } = await import('/js/walk.js'), { turn } = await import('/js/util.js'), { WORLD_LIST } = await import('/js/worlds.js');
const DT = 1 / 60;
// two thumbs of a beginner: turn first, then walk. Something angry in front: turn to it and blow bubbles
const near = e => { const k = e.walk; if (e.env.q || e.flags & 36) return false; const b = e.list.filter(q => ['angel', 'sneak', 'shrimp', 'lantern', 'urchin', 'jelly'].includes(q[1]) && q[6] === 1 && Math.hypot(q[2] - k.x, q[3] - k.z) < 9).sort((a, b) => Math.hypot(a[2] - k.x, a[3] - k.z) - Math.hypot(b[2] - k.x, b[3] - k.z))[0]; if (!b) return false; const o = turn(k.yaw, Math.atan2(k.x - b[2], k.z - b[3])); e.look = Math.max(-.05, Math.min(.05, o * .15)); return Math.abs(o) < .6; };
window.thumbs = (e, t, wobble) => { const k = e.walk, T = e.app.time, o = t ? turn(k.yaw, Math.atan2(k.x - t.x, k.z - t.z)) : 0; e.look = Math.max(-.05, Math.min(.05, o * .12 + Math.sin(T * 1.3 + e.app.slot) * .01 * wobble)); if (k.speed < 1 && !k.stun) e.jamT = (e.jamT || 0) + DT; else e.jamT = Math.max(0, (e.jamT || 0) - DT * .5); if (e.jamT > .8) { e.side = Math.sin(T * 7) > 0 ? 1 : -1; e.jamT = -.4; e.slideT = .9; } e.slideT = Math.max(0, (e.slideT || 0) - DT); e.stick.x = e.slideT ? e.side : wobble * Math.sin(T * 1.7 + e.app.slot * 2) * .5; e.stick.y = e.slideT ? .3 : Math.max(.15, Math.cos(o)); };
window.visit = (id, n = 1, { idle = 0, max = 420, shots = [], wobble = .35 } = {}) => {
  const w = WORLD_LIST.find(w => w.id === id), says = [], bigs = []; for (let i = n; i < 4; i++) game.crew[i] = null; crew(n); Object.assign(game.save, { stop: w.res + 1, world: id, hull: 100, stow: 0, flop: 0, retry: 0 }); game.go('planet', { jump: true });
  const s = game.scene, W = s.W, E = [], to = game.to, all = game.all, say = game.ui.say, big = game.ui.big, out = { world: id, n, half: 0, full: 0, stuck: 0, moved: {} };
  game.ui.say = function (l, o) { says.push(Math.round(s.t) + ' ' + l); return say.call(this, l, o); }; game.ui.big = function (t, u, ...r) { bigs.push(Math.round(s.t) + ' ' + t); return big.call(this, t, u, ...r); };
  const join = p => { const e = Object.create(Eyes.prototype); Object.assign(e, { app: { slot: p.slot, send: m => game.hear(p, m), time: 0 }, walk: new Walker(W), world: W, stick: { x: 0, y: 1 }, env: {}, list: [], players: [], flags: 0, tapT: 0, tool: 'bub', d: { solo: n === 1 }, think: 0, beat: 0, p, warp: p.home?.warp || 0 }); e.walk.put(p.pos.x, p.pos.z, p.pos.a); return e; };
  game.to = (p, m) => { const e = E[p.slot]; if (!e || m[0] !== 'mv') return; const [, k, a, b, c, d, g] = m; if (k === 'warp') { e.warp = d; e.walk.put(a, b, c); e.iced = false; } else if (k === 'push') { e.walk.push(a, b, c, d, g); out.moved.push = (out.moved.push || 0) + 1; } else if (k === 'ice') { e.iced = !!a; e.walk.push(0, 0, 0, a ? 99 : 0); if (!a) e.walk.stun = 0; if (a) out.moved.ice = (out.moved.ice || 0) + 1; } };
  game.all = m => { if (m[0] === 'snap') for (const e of E) if (e) { e.players = m[1]; e.list = m[2]; e.env = m[3]; const me = m[1].find(q => q[0] === e.app.slot); e.flags = me ? me[5] : 0; } };
  try {
    for (let i = 0; i < max * 60 && game.scene === s; i++) {
      if (s.walking) for (const p of game.on) {
        const e = E[p.slot] ||= join(p), k = e.walk; if (p.st.aboard) continue; if (idle > p.slot) { if (i % 4 === 0) game.hear(p, ['w', k.x, k.z, k.y, k.yaw, 0, e.warp]); k.tick(DT, 0, 0, false); continue; }
        e.app.time += DT; e.think -= DT; if (e.think <= 0) { e.think = .22; e.goal = e.aim(); } const t = e.goal; if (t) { const h = Math.atan2(k.x - t.x, k.z - t.z); e.ay = e.ay === undefined ? h : e.ay + turn(e.ay, h) * (1 - Math.exp(-9 * DT)); }
        thumbs(e, t, wobble); const see = near(e); if (e.iced && i % 20 === 0) game.hear(p, ['crack']); k.tick(DT, e.stick.x, e.stick.y, !!t?.jump, e.look); if (see !== !!e.held) { e.held = see; game.hear(p, ['u', see ? 1 : 0]); } if (k.hop) k.hop = false; if (k.sprung) { k.sprung = false; game.hear(p, ['boing']); }
        if (i % 4 === 0) game.hear(p, ['w', k.x, k.z, k.y, k.yaw, k.air ? 2 : 0, e.warp]); if (k.speed < .6 && !k.stun) { e.still = (e.still || 0) + DT; if (e.still > 4) { out.stuck++; (out.where ||= []).push([Math.round(s.t), +k.x.toFixed(1), +k.z.toFixed(1), t && t.text.slice(0, 16), t && +t.x.toFixed(1), t && +t.z.toFixed(1)]); e.still = 0; } } else e.still = 0;
      }
      if (!out.half && s.got >= s.need / 2) out.half = Math.round(s.t); if (!out.full && s.got >= s.need) out.full = Math.round(s.t); game.tick(DT); if (shots.includes(Math.round(s.t * 10) / 10) && i % 6 === 0) snap(w.name + ' ' + s.t.toFixed(0), 640);
    }
  } catch (e) { out.error = String(e.stack).slice(0, 600); }
  Object.assign(game, { to, all }); delete game.to; delete game.all; delete game.ui.say; delete game.ui.big; out.where = out.where?.slice(0, 4); return Object.assign(out, { secs: Math.round(s.t), need: s.need, by: game.on.map(p => p.st.n || 0), flop: game.save.flop, guests: game.save.stow, next: game.scene.name, says, bigs });
};
