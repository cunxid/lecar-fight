// LeCAR FIGHT — CPU controller
'use strict';

class CpuBrain {
  constructor(fighter, game, level) {
    this.f = fighter; this.game = game;
    this.level = level || 1; // 0 easy, 1 normal, 2 hard
    this.t = 0; this.decideT = 0; this.mode = 'approach';
    this.wantJump = false; this.rng = game.rng;
  }
  tick(dt) {
    const c = this.f.ctrl, f = this.f, g = this.game;
    const opp = g.opponentOf(f);
    this.t += dt; this.decideT -= dt;
    // reset edges each frame
    c.up = false; c.attack = false; c.skill = false; c.dash = false;
    if (this.holdJump > 0) { this.holdJump -= dt; c.up = true; }

    if (g.phase !== 'fight' || !f.aliveState() || f.stun > 0) { c.left = c.right = c.down = false; return; }

    const dx = opp.x - f.x, adx = Math.abs(dx);
    const dy = opp.y - f.y;
    const reactMul = [0.5, 1, 1.6][this.level];

    if (this.decideT <= 0) {
      this.decideT = (0.25 + this.rng() * 0.3) / reactMul;
      const r = this.rng();
      if (f.hp < 30 && r < 0.3) this.mode = 'retreat';
      else if (adx > 420) this.mode = this.rng() < 0.75 ? 'approach' : 'wait';
      else if (adx < 90) this.mode = r < 0.72 ? 'attack' : (r < 0.86 ? 'retreat' : 'approach');
      else this.mode = r < 0.65 ? 'approach' : (r < 0.8 ? 'wait' : 'attack');
    }

    // movement
    c.left = c.right = false;
    if (this.mode === 'approach' || (this.mode === 'attack' && adx > 70)) {
      if (dx > 14) c.right = true; else if (dx < -14) c.left = true;
    } else if (this.mode === 'retreat') {
      let dir = dx > 0 ? -1 : 1; // away from opponent
      if ((dir < 0 && f.x < 150) || (dir > 0 && f.x > W - 150)) {
        // no room behind: vault over the opponent toward center instead of grinding the wall
        dir = -dir;
        if (f.onGround && this.rng() < 0.3 * reactMul) { c.up = true; this.holdJump = 0.4; }
        if (f.dashCd <= 0 && this.rng() < 0.06 * reactMul) c.dash = true;
      }
      c.left = dir < 0; c.right = dir > 0;
    }

    // un-wedge: both fighters jammed in the same corner → break toward center
    const EDGE = 200;
    const jamR = f.x > W - EDGE && opp.x > W - EDGE, jamL = f.x < EDGE && opp.x < EDGE;
    if ((jamR || jamL) && f.onGround !== undefined) {
      this.jamT = (this.jamT || 0) + dt;
      if (this.jamT > 0.8) {
        c.left = jamR; c.right = jamL;
        this.escaping = 0.5; // and stop swinging — attacks re-wedge the corner
        if (f.onGround && this.rng() < 0.3 * reactMul) { c.up = true; this.holdJump = 0.45; }
        if (f.dashCd <= 0 && this.rng() < 0.14 * reactMul) c.dash = true;
        if (this.jamT > 2.4) this.jamT = 0.7; // keep pressing the escape
      }
    } else this.jamT = 0;
    if (this.escaping > 0) this.escaping -= dt;

    // vertical: chase onto platforms
    if (dy < -60 && f.onGround && this.rng() < 0.05 * reactMul) { c.up = true; this.holdJump = 0.3; }
    if (dy > 60 && !f.onGround === false && this.rng() < 0.04 * reactMul) c.down = true;
    if (dy > 70 && f.onGround === false) c.down = this.rng() < 0.4;

    // random hop while approaching (mixup)
    if (this.mode === 'approach' && this.rng() < 0.006 * reactMul) { c.up = true; this.holdJump = 0.3; }

    // dodge projectiles
    for (const p of g.projectiles) {
      if (p.owner === f) continue;
      const tx = p.x + p.vx * 0.25;
      if (Math.abs(tx - f.x) < 70 && Math.abs(p.y - (f.y - f.h / 2)) < 60) {
        if (this.rng() < [0.02, 0.05, 0.09][this.level]) { c.dash = true; }
        else if (this.rng() < 0.08 * reactMul) { c.up = true; this.holdJump = 0.3; }
        break;
      }
    }

    // attack in range (not while escaping a corner wedge)
    if (!(this.escaping > 0) && adx < 86 && Math.abs(dy) < 60 && this.rng() < [0.05, 0.12, 0.3][this.level]) c.attack = true;

    // skill usage: generic heuristic by range + cooldown
    if (f.skillCd <= 0) {
      const want = adx < 480 && Math.abs(dy) < 160;
      if (want && this.rng() < [0.02, 0.05, 0.12][this.level]) c.skill = true;
    }

    // dash to close gap
    if (this.mode === 'approach' && adx > 220 && adx < 420 && f.dashCd <= 0 && this.rng() < 0.015 * reactMul) c.dash = true;
  }
}
