// Looking at the ship from a phone page without the TV: await deck(); then show([[...things]], x, z, yaw, label)
await import('/test/spots.js');
let n = 500;
window.deck = (o = {}) => { phone.mode?.leave?.(); phone.mode = null; phone.show('walk', { place: 'ship', x: 0, z: -28, a: Math.PI, warp: Math.random(), ...o }); phone.step(.2); return phone.mode; };
// things: [kind, x, z, y, yaw, state, value]; people: [slot, x, z, y, yaw, flags, tool]
window.stagePlay = (list, people = [], env = {}, secs = 1) => { const e = phone.mode; phone.crew = [{ a: 0, s: 1, h: 1 }, { a: 1, s: 2, h: 0 }, { a: 4, s: 3, h: 2 }, { a: 5, s: 4, h: 3 }].map((look, i) => ({ look, cap: i === 0 })); e.crew(phone.crew); const L = list.map(([k, x, z, y = 0, a = 0, s = 0, v = 0]) => [n++, k, x, z, y, a, s, v]); e.hear(['snap', people, L, { h: 80, ...env }]); for (let i = 0; i < secs * 60; i++) e.tick(1 / 60); return L; };
window.peek = (x, z, a, label = '', w = 560, tool = '', use = false) => { const e = phone.mode; e.walk.put(x, z, a); e.cy = undefined; e.tool = tool; e.using = use; for (let i = 0; i < 24; i++) e.tick(1 / 60); snap(label, w); };
