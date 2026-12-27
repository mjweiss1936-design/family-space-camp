// Plays a whole visit to a world on the TV page, with players who really walk: the phone's own one-finger code, one finger only ever pushing forward.
//   await import('/test/visit.js'); visit('glowdeep', 4)            returns how it went
//   visit('brrr', 1, { idle: 1 })                                   the first player stands still the whole time
const src = (await (await fetch('/js/phone/eyes.js')).text()).replace("import { el, Stick, hold } from './main.js';", 'const el = () => document.createElement("div"), Stick = class {}, hold = () => {};').replace(/from '\.\.\//g, `from '${location.origin}/js/`);
const { Eyes } = await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))), { Walker } = await import('/js/walk.js'), { turn } = await import('/js/util.js'), { WORLD_LIST } = await import('/js/worlds.js');
const DT = 1 / 60;
window.visit = (id, n = 1, { idle = 0, max = 420, shots = [], easy = true, wobble = .35 } = {}) => {
  const w = WORLD_LIST.find(w => w.id === id), says = [], bigs = []; for (let i = n; i < 4; i++) game.crew[i] = null; crew(n); Object.assign(game.save, { stop: w.res + 1, world: id, hull: 100, stow: 0, flop: 0, retry: 0 }); game.go('planet', { jump: true });
  const s = game.scene, W = s.W, E = [], to = game.to, all = game.all, say = game.ui.say, big = game.ui.big, out = { world: id, n, half: 0, full: 0, stuck: 0, moved: {} };
  game.ui.say = function (l, o) { says.push(Math.round(s.t) + ' ' + l); return say.call(this, l, o); }; game.ui.big = function (t, u, ...r) { bigs.push(Math.round(s.t) + ' ' + t); return big.call(this, t, u, ...r); };
  const join = p => { const e = Object.create(Eyes.prototype); Object.assign(e, { app: { slot: p.slot, send: m => game.hear(p, m), time: 0 }, walk: new Walker(W), world: W, stick: { x: 0, y: 1 }, env: {}, list: [], players: [], flags: 0, tapT: 0, tool: 'bub', d: { solo: n === 1 }, think: 0, beat: 0, p, warp: p.home?.warp || 0 }); e.walk.put(p.pos.x, p.pos.z, p.pos.a); p.easy = easy; return e; };
  game.to = (p, m) => { const e = E[p.slot]; if (!e || m[0] !== 'mv') return; const [, k, a, b, c, d, g] = m; if (k === 'warp') { e.warp = d; e.walk.put(a, b, c); e.iced = false; } else if (k === 'push') { e.walk.push(a, b, c, d, g); out.moved.push = (out.moved.push || 0) + 1; } else if (k === 'ice') { e.iced = !!a; e.walk.push(0, 0, 0, a ? 99 : 0); if (!a) e.walk.stun = 0; if (a) out.moved.ice = (out.moved.ice || 0) + 1; } };
  game.all = m => { if (m[0] === 'snap') for (const e of E) if (e) { e.players = m[1]; e.list = m[2]; e.env = m[3]; const me = m[1].find(q => q[0] === e.app.slot); e.flags = me ? me[5] : 0; } };
  try {
    for (let i = 0; i < max * 60 && game.scene === s; i++) {
      if (s.walking) for (const p of game.on) {
        const e = E[p.slot] ||= join(p), k = e.walk; if (p.st.aboard) continue; if (idle > p.slot) { if (i % 4 === 0) game.hear(p, ['w', k.x, k.z, k.y, k.yaw, 0, e.warp]); k.tick(DT, 0, 0, false); continue; }
        e.app.time += DT; e.easy = easy; e.think -= DT; if (e.think <= 0) { e.think = .22; e.goal = e.aim(); } const t = e.goal; if (t) { const h = Math.atan2(k.x - t.x, k.z - t.z); e.ay = e.ay === undefined ? h : e.ay + turn(e.ay, h) * (1 - Math.exp(-9 * DT)); }
        e.stick.x = wobble * Math.sin(e.app.time * 1.7 + p.slot * 2); e.stick.y = 1; if (e.iced && i % 20 === 0) game.hear(p, ['crack']); e.help(DT); if (k.hop) k.hop = false; if (k.sprung) { k.sprung = false; game.hear(p, ['boing']); }
        if (i % 4 === 0) game.hear(p, ['w', k.x, k.z, k.y, k.yaw, k.air ? 2 : 0, e.warp]); if (k.speed < .6 && !k.stun) { e.still = (e.still || 0) + DT; if (e.still > 4) { out.stuck++; (out.where ||= []).push([Math.round(s.t), +k.x.toFixed(1), +k.z.toFixed(1), t && t.text.slice(0, 16), t && +t.x.toFixed(1), t && +t.z.toFixed(1)]); e.still = 0; } } else e.still = 0;
      }
      if (!out.half && s.got >= s.need / 2) out.half = Math.round(s.t); if (!out.full && s.got >= s.need) out.full = Math.round(s.t); game.tick(DT); if (shots.includes(Math.round(s.t * 10) / 10) && i % 6 === 0) snap(w.name + ' ' + s.t.toFixed(0), 640);
    }
  } catch (e) { out.error = String(e.stack).slice(0, 600); }
  Object.assign(game, { to, all }); delete game.to; delete game.all; delete game.ui.say; delete game.ui.big; out.where = out.where?.slice(0, 4); return Object.assign(out, { secs: Math.round(s.t), need: s.need, by: game.on.map(p => p.st.n || 0), flop: game.save.flop, guests: game.save.stow, next: game.scene.name, says, bigs });
};
