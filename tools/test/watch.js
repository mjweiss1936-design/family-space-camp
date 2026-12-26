// On the TV page: notes every line spoken and every part entered, with the time. await (await import('/test/watch.js')).until(name, secs)
const T = window.tl = []; let last = '';
const say = game.ui.say.bind(game.ui); game.ui.say = (id, o) => { T.push([game.scene.name, Math.round(game.scene.t), id]); return say(id, o); };
export const until = async (test, secs = 60) => { const end = performance.now() + secs * 1000; while (performance.now() < end && !test()) { if (game.scene.name !== last) { last = game.scene.name; T.push(['>>> ' + last]); } await new Promise(r => setTimeout(r, 100)); } return state(); };
export const state = () => ({ scene: game.scene.name, t: game.scene.t | 0, hull: game.save.hull | 0, on: game.on.length, list: game.scene.list?.map(t => [t.k, t.x | 0, t.z | 0, t.s, t.v | 0].join(' ')), errs: window.errs, said: T.map(t => t.join(' ')) });
