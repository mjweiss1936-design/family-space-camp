// How a character moves. Each phone runs this for its own player, so moving feels instant.
import { clamp, damp, hyp, turn } from './util.js';
import { collide, STRIPS, TRAMPOLINE } from './ship.js';

export const SPEED = 5.6, SPIN = 2.55, JUMP = 5.4, GRAV = 15;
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
  // mx: -1 left to 1 right, my: -1 back to 1 forward
  tick(dt, mx, my, jump) {
    const P = this.place; this.stun = Math.max(0, this.stun - dt); this.kick = Math.max(0, this.kick - dt); if (this.stun > 0) mx = my = jump = 0;
    const m = Math.min(1, hyp(mx, my)), go = m < .14 ? 0 : clamp(my * 1.3, -.62, 1), bend = Math.sign(mx) * Math.pow(Math.max(0, Math.abs(mx) - .12) / .88, 1.35);
    this.spin = damp(this.spin, -bend * SPIN, 16, dt); this.yaw += this.spin * dt;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), slip = this.air ? .8 : P.slip(this.x, this.z), speed = go * SPEED * (this.boost ? 1.3 : 1), grip = this.kick > 0 ? 1.2 : 11 * (1 - slip * .9); this.vx = damp(this.vx, fx * speed, grip, dt); this.vz = damp(this.vz, fz * speed, grip, dt);
    const carry = !this.air && P.carry ? P.carry(this.x, this.z) : 0; this.x += this.vx * dt; this.z += (this.vz + carry) * dt;
    const n = P.solve(this);
    if (n) { // slide along walls, and turn a little to follow them, so corners are easy with one thumb
      const into = this.vx * n[0] + this.vz * n[1]; if (into < 0) { this.vx -= n[0] * into; this.vz -= n[1] * into; }
      const d = fx * n[0] + fz * n[1]; if (go > .3 && d < -.05 && d > -.93) { const s = -fx * n[1] + fz * n[0] > 0 ? 1 : -1, a = Math.atan2(n[1] * s, -n[0] * s); this.yaw += clamp(turn(this.yaw, a), -1, 1) * Math.min(1, dt * 2.6 * go); }
    }
    const g = P.ground(this.x, this.z); this.landed = 0;
    if (!this.air && jump) { this.vy = JUMP; this.air = true; this.hop = true; } if (!this.air && P.bounce) { const b = P.bounce(this.x, this.z); if (b) { this.vy = b; this.air = true; this.sprung = true; } }
    if (this.air) { this.vy -= GRAV * dt; this.y += this.vy * dt; if (this.y <= g && this.vy <= 0) { this.landed = -this.vy; this.y = g; this.vy = 0; this.air = false; } } else if (this.y - g > .5) { this.air = true; this.vy = 0; } else this.y = damp(this.y, g, 22, dt);
    this.speed = hyp(this.vx, this.vz); this.step += this.speed * dt;
  }
}
