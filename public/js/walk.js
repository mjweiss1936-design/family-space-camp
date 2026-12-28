// How a character moves. Each phone runs this for its own player, so moving feels instant.
import { clamp, damp, hyp } from './util.js';
import { collide, STRIPS, TRAMPOLINE } from './ship.js';

export const SPEED = 5.6, JUMP = 5.4, GRAV = 15;
// A place says where the ground and the walls are, and what the floor does to you.
export const SHIP = {
  ground: () => 0, solve: collide, slip: () => 0,
  carry(x, z) { for (const s of STRIPS) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.dir * 5.2; return 0; },
  bounce: (x, z) => hyp(x - TRAMPOLINE.x, z - TRAMPOLINE.z) < TRAMPOLINE.r ? 10.5 : 0,
};
export class Walker {
  constructor(place = SHIP) { this.place = place; this.put(0, 0, 0); }
  put(x, z, yaw) { Object.assign(this, { x, z, yaw, y: this.place.ground(x, z), vx: 0, vz: 0, vy: 0, spin: 0, air: false, stun: 0, kick: 0, step: 0 }); }
  push(vx, vz, vy, stun = 0, glide = .35) { this.vx = vx; this.vz = vz; if (vy) { this.vy = vy; this.air = true; } this.stun = Math.max(this.stun, stun); this.kick = glide || .35; }
  // mx: -1 left to 1 right, my: -1 back to 1 forward, look: how far the right thumb turned the view
  tick(dt, mx, my, jump, look = 0) {
    const P = this.place; this.stun = Math.max(0, this.stun - dt); this.kick = Math.max(0, this.kick - dt); if (this.stun > 0) mx = my = jump = 0;
    const m = Math.min(1, hyp(mx, my)), on = m < .14 ? 0 : Math.min(1, m * 1.25) / (m || 1), go = clamp(my * on, -.7, 1), side = mx * on * .85;
    this.yaw += look; this.spin = damp(this.spin, dt > 0 ? clamp(look / dt, -4, 4) : 0, 14, dt);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), slip = this.air ? .8 : Math.max(this.slick || 0, P.slip(this.x, this.z)), top = SPEED * (this.boost ? 1.3 : 1), sx = (fx * go - fz * side) * top, sz = (fz * go + fx * side) * top, grip = this.kick > 0 ? 1.2 : 11 * (1 - slip * .9); this.vx = damp(this.vx, sx, grip, dt); this.vz = damp(this.vz, sz, grip, dt);
    const carry = !this.air && P.carry ? P.carry(this.x, this.z) : 0; this.x += this.vx * dt; this.z += (this.vz + carry) * dt;
    const n = P.solve(this);
    if (n) { // slide along walls
      const into = this.vx * n[0] + this.vz * n[1]; if (into < 0) { this.vx -= n[0] * into; this.vz -= n[1] * into; }
    }
    const g = P.ground(this.x, this.z); this.landed = 0;
    if (!this.air && jump) { this.vy = JUMP * (this.float ? .5 : 1); this.air = true; this.hop = true; } if (!this.air && P.bounce) { const b = P.bounce(this.x, this.z); if (b) { this.vy = b; this.air = true; this.sprung = true; } }
    if (this.air) { this.vy -= GRAV * (this.float ? .2 : 1) * dt; this.y += this.vy * dt; if (this.y <= g && this.vy <= 0) { this.landed = -this.vy; this.y = g; this.vy = 0; this.air = false; } } else if (this.y - g > .5) { this.air = true; this.vy = 0; } else this.y = damp(this.y, g, 22, dt);
    this.speed = hyp(this.vx, this.vz); this.step += this.speed * dt;
  }
}
