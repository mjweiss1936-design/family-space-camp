// Test helpers, never part of the game. In the browser console on a page from the dev server:
//   await import('/test/bot.js'); drive(game)            on the TV page
//   await import('/test/bot.js'); drive(phone); bot()    on a phone page
// drive() keeps a hidden tab running; its third number is the speed (use the same on every page).
window.drive = (o, every = 4, speed = 1) => { window.dw?.terminate(); const w = window.dw = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))); let last = performance.now(), n = 0; o.manual = true; window.errs = []; w.onmessage = () => { const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t; try { for (let k = 0; k < speed; k++) { window.each?.(dt); o.tick(dt); } if (++n % every === 0) o.draw(); } catch (e) { if (errs.length < 5) errs.push(String(e.stack || e).slice(0, 500)); } }; };
// Plays the phone the way a person would: follow the arrow, use the tool.
window.bot = async () => {
  const { downhill } = await import('/js/ship.js'), { turn, clamp } = await import('/js/util.js'); const S = window.botS = { t: 0, ink: 0, log: [] }; let use = false;
  const press = (e, on) => { if (on === use) return; use = on; e.using = on; phone.send(['u', on ? 1 : 0]); };
  window.each = dt => { S.t += dt; const e = phone.mode; if (phone.name !== S.name) { S.name = phone.name; S.log.push([S.t.toFixed(0), S.name]); }
    if (phone.name === 'pick') { if (!e.d.ready && S.t > 1.5) { phone.send(['ready', true]); e.d.ready = true; } return; }
    if (phone.name === 'wait') { const b = e.d?.btn; if (b && Math.random() < dt * (b[1] === 'pump' ? 6 : 1.5)) phone.send(['tap', b[1]]); return; }
    if (phone.name === 'choose') { if (!S.picked) { S.picked = 1; setTimeout(() => { phone.send(['pick', 0]); S.picked = 0; }, 2500); } return; }
    if (phone.name === 'seat') { const c = e.d?.ctl || []; if (c.includes('leg') && Math.random() < dt * 1.2) phone.send(['b', 'leg', 1]); if (c.includes('red') && Math.random() < dt * .6) phone.send(['b', 'red', 1]); S.seat?.(e, dt, S); return; }
    if (phone.name !== 'walk' || !e.walk) return; const w = e.walk, t = e.goal; let x = 0, y = 0, u = false;
    if (e.inkEl) { S.ink += dt; if (S.ink > 1.5) { S.ink = 0; const I = e.inkEl; for (let i = 0; i < 40; i++) for (let j = 0; j < 10; j++) I.dispatchEvent(new PointerEvent('pointermove', { clientX: i * innerWidth / 40, clientY: j * innerHeight / 10, bubbles: true })); } return; }
    if (e.iced) { if (Math.random() < dt * 5) phone.send(['crack']); return; }
    if (t) { const d = Math.hypot(t.x - w.x, t.z - w.z); let dx = t.x - w.x, dz = t.z - w.z; if (!e.world && e.ff && d > 2.4) [dx, dz] = downhill(e.ff, w.x, w.z); const r = turn(w.yaw, Math.atan2(-dx, -dz)), aim = turn(w.yaw, Math.atan2(-(t.x - w.x), -(t.z - w.z))), seen = d < 4.5 && Math.abs(aim) < .5;
      x = clamp(-r * 1.7, -1, 1); y = Math.abs(r) < .8 ? 1 : .15; const taking = /^Get/.test(t.text);
      if (taking) { if (d < 1.9) { u = Math.floor(S.t * 3) % 2 === 0; y = d < 1.2 ? 0 : .4; } } else if (e.tool === 'ext' && t.icon === '🔥') { if (seen) { u = true; y = d < 2.6 ? -.4 : d < 3.6 ? 0 : .5; x = clamp(-aim * 2, -1, 1); } } else if (e.tool === 'net' && (t.icon === '🦀' || t.icon === '⛄')) { if (d < 2.8) u = Math.floor(S.t * 3) % 2 === 0; } else if (e.tool === 'zap' && t.icon === '🐙') { if (d < 6 && Math.abs(aim) < .5) { u = true; y = 0; x = clamp(-aim * 2, -1, 1); } } }
    if (e.world && t) { const d = Math.hypot(t.x - w.x, t.z - w.z), aim = turn(w.yaw, Math.atan2(-(t.x - w.x), -(t.z - w.z))); if (t.icon === '⛄') u = d < 11 && Math.abs(aim) < .4; else if (e.list.some(q => (q[1] === 'angel' && q[6] === 1) && Math.hypot(q[2] - w.x, q[3] - w.z) < 9)) u = Math.floor(S.t * 2) % 2 === 0; if (w.speed < .8 && y > .5) { S.stuck = (S.stuck || 0) + dt; if (S.stuck > .8) { x = S.side ||= Math.random() < .5 ? -1 : 1; y = .4; e.jump = .16; if (S.stuck > 1.7) { S.stuck = 0; S.side = 0; S.stucks = (S.stucks || 0) + 1; } } } else S.stuck = 0; } press(e, u); e.stick.x = x; e.stick.y = y; };
};
