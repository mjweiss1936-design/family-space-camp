// What every part of the game has in common.
import { Script } from '../util.js';

export class Scene {
  constructor(game, data = {}) { this.g = game; this.data = data; this.t = 0; this.scripts = []; }
  get st() { return this.g.stage; } get ui() { return this.g.ui; } get au() { return this.g.audio; }
  enter() {}
  leave() {}
  // run a step-by-step script: yield seconds, or a function to wait for
  run(gen) { const s = new Script(gen); this.scripts.push(s); return s; }
  tick(dt) { this.t += dt; for (const s of this.scripts.slice()) s.tick(dt); this.scripts = this.scripts.filter(s => !s.done); }
  draw(g, w, h) {}
  phone(p) { return ['wait', {}]; }
  input(p, m) {}
  hud(p) { return null; }
  // say a line and wait until it is finished
  *say(...ids) { for (const id of ids) { this.ui.say(id); yield .05; } yield () => !this.ui.talking; }
}
