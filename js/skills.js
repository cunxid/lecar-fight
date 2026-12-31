// LeCAR FIGHT — skill primitives (Sk.*) used by character skill cast()
'use strict';

const Sk = {
  projectile(game, self, o) {
    const sprite = (typeof document !== 'undefined' || typeof __HEADLESS_CANVAS__ !== 'undefined')
      ? getPropSprite(o.sprite || 'ball', o.color, 1) : null;
    const p = {
      owner: self,
      x: o.x !== undefined ? o.x : self.x + self.facing * (self.w / 2 + 10),
      y: o.y !== undefined ? o.y : self.y - self.h * 0.62,
      vx: o.vx !== undefined ? o.vx : self.facing * 420,
      vy: o.vy || 0,
      gravity: o.gravity || 0,
      damage: Math.min(14, o.damage || 6) * self.atkMul,
      kx: o.kx, ky: o.ky,
      pierce: !!o.pierce, bounce: !!o.bounce,
      t: o.lifetime || 1.6,
      homing: o.homing || 0, maxSpeed: o.maxSpeed,
      spin: o.spin || 0, spinA: 0,
      hitstun: o.hitstun, onHit: o.onHit,
      r: 8 * (o.scale || 1),
      sprite, color: o.color,
    };
    game.projectiles.push(p);
    Sfx.play('shoot', 1 + game.projectiles.length * 0.03);
    return p;
  },

  melee(game, self, o) {
    const reach = o.reach || 60, hh = 44;
    const hx = self.x + self.facing * (self.w / 2 + reach / 2);
    const hy = self.y - self.h / 2;
    const opp = game.opponentOf(self);
    game.sparks(hx, hy, 5, self.spec.appearance.aura || '#fff');
    if (opp.aliveState() && Math.abs(opp.x - hx) < reach / 2 + opp.w / 2 && Math.abs(opp.y - opp.h / 2 - hy) < hh / 2 + opp.h / 2) {
      game.dealDamage(opp, { dmg: (o.damage || 10) * self.atkMul, kx: (o.knockback || 320) * self.facing, ky: o.ky || -180, hitstun: o.hitstun || 0.3, source: self, kind: 'skill' });
      game.hitstop(0.08); game.shake(5);
      return true;
    }
    return false;
  },

  summon(game, self, o) {
    const kind = o.kind || 'minibot';
    const useSprite = kind === 'clone' ? null : getPropSprite(kind, o.color || self.spec.appearance.aura, 1);
    const s = {
      owner: self, kind,
      x: o.x !== undefined ? o.x : self.x + self.facing * 50,
      y: o.y !== undefined ? o.y : self.y,
      vx: 0, vy: 0, dir: self.facing,
      hp: o.hp, t: o.lifetime || 5,
      damage: Math.min(20, o.damage || 6) * self.atkMul,
      speed: o.speed || 180, behavior: o.behavior || 'chase',
      hitCd: 0, fireCd: 0.6, bobT: game.rng() * 6, ageT: 0,
      fireInterval: o.fireInterval || 0.9,
      sprite: useSprite, scale: o.scale || 1,
      update(g, dt) {
        this.hitCd = Math.max(0, this.hitCd - dt);
        this.bobT += dt; this.ageT += dt;
        const tgt = g.f[this.owner.idx === 0 ? 1 : 0];
        if (this.behavior === 'chase' || this.behavior === 'mimic') {
          if (tgt.aliveState()) {
            this.dir = tgt.x > this.x ? 1 : -1;
            this.x += this.dir * this.speed * dt;
            // gravity-bound walker
            this.vy += GRAV * dt; this.y += this.vy * dt;
            if (this.y >= GROUND_Y) { this.y = GROUND_Y; this.vy = 0; if (tgt.y < this.y - 80 && Math.abs(tgt.x - this.x) < 60) this.vy = -700; }
            if (this.hitCd <= 0 && Math.abs(tgt.x - this.x) < 34 && Math.abs(tgt.y - this.y) < 60) {
              if (g.dealDamage(tgt, { dmg: this.damage, kx: this.dir * 200, ky: -140, hitstun: 0.25, source: this.owner, kind: 'summon' })) this.hitCd = o.hitCooldown || 1.2;
            }
          }
        } else if (this.behavior === 'ramLine') {
          this.x += this.dir * this.speed * dt;
          this.y = Math.min(this.y + 600 * dt, GROUND_Y);
          if (this.x < WALL_L + 8 || this.x > WALL_R - 8) {
            if (o.bounceOnce && !this._bounced) {
              this._bounced = true; this.dir *= -1; this.hitCd = 0;
              this.speed *= o.bounceSpeedMul || 1.4;
              if (o.onBounce) { try { o.onBounce(g, this); } catch (e) {} }
            } else return false;
          }
          if (o.bounceOnce && !this._bounced && this.ageT > (o.bounceAfter || 0.9)) {
            this._bounced = true; this.dir *= -1; this.hitCd = 0;
            this.speed *= o.bounceSpeedMul || 1.4;
            if (o.onBounce) { try { o.onBounce(g, this); } catch (e) {} }
          }
          if (this.hitCd <= 0 && tgt.aliveState() && Math.abs(tgt.x - this.x) < 30 && Math.abs(tgt.y - this.y) < 60) {
            if (g.dealDamage(tgt, { dmg: this.damage, kx: this.dir * 480, ky: -240, hitstun: 0.35, source: this.owner, kind: 'summon' })) this.hitCd = o.hitCooldown || 0.8;
          }
          g.dust(this.x, this.y, 1);
        } else if (this.behavior === 'orbit') {
          const a = this.bobT * 2.4, r = 52 + 14 * detSin(this.bobT * 1.7);
          this.x = this.owner.x + detCos(a) * r;
          this.y = this.owner.y - this.owner.h * 0.7 + detSin(a) * r * 0.5;
          this.fireCd -= dt;
          if (this.fireCd <= 0 && tgt.aliveState()) {
            this.fireCd = o.fireInterval || 1.1;
            const dx = tgt.x - this.x, dy = (tgt.y - tgt.h / 2) - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
            Sk.projectile(g, this.owner, { sprite: o.projSprite || 'dart', x: this.x, y: this.y, vx: dx / d * 440, vy: dy / d * 440, damage: this.damage / self.atkMul, lifetime: 1.1, color: o.color });
          }
        } else if (this.behavior === 'stationary') {
          this.y = Math.min(this.y + 600 * dt, GROUND_Y);
          this.fireCd -= dt;
          if (this.fireCd <= 0 && tgt.aliveState()) {
            this.fireInterval = Math.max(0.4, this.fireInterval * (o.evolve || 1));
            this.fireCd = this.fireInterval;
            this.dir = tgt.x > this.x ? 1 : -1;
            Sk.projectile(g, this.owner, { sprite: o.projSprite || 'dart', x: this.x + this.dir * 14, y: this.y - 14, vx: this.dir * 520, vy: -20 + (tgt.y - this.y) * 0.5, damage: this.damage / self.atkMul, lifetime: 1.3, color: o.color });
          }
        } else if (this.behavior === 'wall') { /* static */ }
        return true;
      },
      draw(ctx, g) {
        if (this.kind === 'wall') {
          ctx.save(); ctx.fillStyle = withAlpha(o.color || '#7ec8ff', 0.55);
          ctx.fillRect(this.x - 8, this.y - 64, 16, 64);
          ctx.strokeStyle = o.color || '#7ec8ff'; ctx.strokeRect(this.x - 8, this.y - 64, 16, 64);
          ctx.restore(); return;
        }
        if (this.kind === 'clone') {
          const f = this.owner.sprites.runA;
          const hd = this.owner.sprites.head;
          ctx.save(); ctx.globalAlpha = 0.6; ctx.translate(this.x, this.y); ctx.scale(this.dir, 1);
          if (f) ctx.drawImage(f, -f.width / 2, -f.height + 2);
          if (hd && hd.complete !== false && (hd.naturalWidth === undefined || hd.naturalWidth > 0)) {
            ctx.drawImage(hd, -20, -(f ? f.height : 68) - 8, 40, 40);
          }
          ctx.globalAlpha = 0.28; ctx.fillStyle = o.color || '#9adbe8';
          if (f) ctx.fillRect(-f.width / 2, -f.height - 40, f.width, f.height + 40);
          ctx.restore(); return;
        }
        if (!this.sprite) return;
        const bob = this.behavior === 'orbit' ? 0 : Math.sin(this.bobT * 6) * 1.5;
        ctx.save(); ctx.translate(this.x, this.y + bob); ctx.scale(this.dir, 1);
        ctx.drawImage(this.sprite, -this.sprite.width / 2, -this.sprite.height + (this.behavior === 'orbit' ? this.sprite.height / 2 : 0));
        ctx.restore();
        if (this.hp !== undefined && o.hp) {
          ctx.fillStyle = '#222'; ctx.fillRect(this.x - 12, this.y - this.sprite.height - 8, 24, 3);
          ctx.fillStyle = PAL.hpGreen; ctx.fillRect(this.x - 12, this.y - this.sprite.height - 8, 24 * Math.max(0, this.hp / o.hp), 3);
        }
      },
    };
    game.summons.push(s);
    Sfx.play('summon');
    return s;
  },

  buff(game, self, o) {
    const b = { t: o.duration || 3, speed: o.speed, atk: o.atk, invuln: o.invuln, jumpBoost: o.jumpBoost, tint: o.tint };
    self.buffs.push(b);
    if (o.shield) { self.shield = Math.min(40, (self.shield || 0) + o.shield); Sfx.play('shield'); }
    game.flashRing(self.x, self.y - self.h / 2, o.tint || '#9adbe8');
    return b;
  },

  aoe(game, self, o) {
    const area = {
      t: o.duration || 2, max: o.duration || 2,
      x: o.x !== undefined ? o.x : self.x + self.facing * 90,
      y: o.y !== undefined ? o.y : GROUND_Y - 10,
      r: o.r || 70, tick: 0,
      update: (dt) => {
        area.t -= dt; area.tick -= dt;
        const tgt = game.opponentOf(self);
        const adx = tgt.x - area.x, ady = (tgt.y - tgt.h / 2) - area.y, arr = area.r + 20;
        const inside = tgt.aliveState() && adx * adx + ady * ady < arr * arr;
        if (inside) {
          if (o.slow) { if (!tgt.buffs.some(b => b._aoeSlow)) tgt.buffs.push({ t: 0.3, speed: o.slow, _aoeSlow: true, tint: withAlpha(o.color || '#8888ff', 0.01) }); else tgt.buffs.find(b => b._aoeSlow).t = 0.3; }
          if (o.pull) { tgt.vx += Math.sign(area.x - tgt.x) * o.pull * dt; }
          if (o.push) { tgt.vx += Math.sign(tgt.x - area.x) * o.push * dt; }
          if (o.dps && area.tick <= 0) {
            area.tick = 0.33;
            game.dealDamage(tgt, { dmg: o.dps / 3, kx: 0, ky: -40, hitstun: 0.12, source: self, kind: 'aoe' });
          }
        }
        return area.t > 0;
      },
      draw: (ctx) => {
        const a = Math.min(0.4, area.t);
        ctx.save(); ctx.globalAlpha = a;
        const col = o.color || '#9adbe8';
        if (o.visual === 'web') {
          ctx.strokeStyle = col; ctx.lineWidth = 1.5;
          for (let i = 0; i < 6; i++) {
            ctx.beginPath(); ctx.arc(area.x, area.y, area.r * (i + 1) / 6, 0, Math.PI * 2); ctx.stroke();
          }
          for (let i = 0; i < 8; i++) {
            const an = i * Math.PI / 4;
            ctx.beginPath(); ctx.moveTo(area.x, area.y); ctx.lineTo(area.x + Math.cos(an) * area.r, area.y + Math.sin(an) * area.r); ctx.stroke();
          }
        } else if (o.visual === 'wind') {
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            const ph = (game.time * 3 + i) % 1;
            ctx.globalAlpha = a * (1 - ph);
            ctx.beginPath(); ctx.arc(area.x, area.y, area.r * ph, 0, Math.PI * 2); ctx.stroke();
          }
        } else if (o.visual === 'spark') {
          ctx.fillStyle = col;
          for (let i = 0; i < 12; i++) {
            const an = (game.time * 2 + i * 0.52) % (Math.PI * 2);
            const rr = area.r * (0.3 + 0.7 * ((i * 37 + game.time * 50) % 100) / 100);
            ctx.fillRect(area.x + Math.cos(an) * rr, area.y + Math.sin(an) * rr * 0.6, 3, 3);
          }
        } else if (o.visual === 'ink') {
          ctx.fillStyle = withAlpha(col, 0.35);
          ctx.beginPath(); ctx.ellipse(area.x, Math.min(area.y + 20, GROUND_Y), area.r, area.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col;
          for (let i = 0; i < 6; i++) ctx.fillRect(area.x - area.r + ((i * 53 + game.time * 40) % (area.r * 2)), Math.min(area.y + 10, GROUND_Y - 6) + Math.sin(game.time * 4 + i) * 6, 4, 4);
        } else if (o.visual === 'flow') {
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const yy = area.y - area.r * 0.5 + i * area.r / 6;
            const off = (game.time * 120 + i * 31) % 40;
            ctx.beginPath(); ctx.moveTo(area.x - area.r + off, yy); ctx.lineTo(area.x - area.r + off + 22, yy); ctx.stroke();
          }
        } else {
          ctx.strokeStyle = col; ctx.fillStyle = withAlpha(col, 0.15);
          ctx.beginPath(); ctx.arc(area.x, area.y, area.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      },
    };
    game.addFx(area);
    return area;
  },

  beam(game, self, o) {
    const dir = self.facing;
    const y = o.y !== undefined ? o.y : self.y - self.h * 0.6;
    const x0 = self.x + dir * (self.w / 2 + 6);
    const len = o.length || 420;
    const beam = {
      t: o.duration || 0.35, max: o.duration || 0.35, tick: 0,
      update: (dt) => {
        beam.t -= dt; beam.tick -= dt;
        const tgt = game.opponentOf(self);
        if (beam.tick <= 0 && tgt.aliveState()) {
          const within = dir > 0 ? (tgt.x > x0 - 10 && tgt.x < x0 + len) : (tgt.x < x0 + 10 && tgt.x > x0 - len);
          if (within && Math.abs((tgt.y - tgt.h / 2) - y) < (o.width || 26) / 2 + tgt.h / 2) {
            beam.tick = 0.18;
            game.dealDamage(tgt, { dmg: Math.min(14, o.damage || 8), kx: dir * 140, ky: -60, hitstun: 0.18, source: self, kind: 'beam' });
          }
        }
        return beam.t > 0;
      },
      draw: (ctx) => {
        const a = beam.t / beam.max;
        ctx.save();
        ctx.globalAlpha = 0.35 * a; ctx.fillStyle = o.color || '#9adbe8';
        ctx.fillRect(dir > 0 ? x0 : x0 - len, y - (o.width || 26) / 2, len, o.width || 26);
        ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#ffffff';
        ctx.fillRect(dir > 0 ? x0 : x0 - len, y - 2, len, 4);
        ctx.restore();
      },
    };
    game.addFx(beam);
    Sfx.play('shoot', 0.6);
    return beam;
  },

  dashStrike(game, self, o) {
    const dir = self.facing;
    const dist = o.dist || 260, speed = o.speed || 1400;
    const dur = dist / speed;
    let t = 0, hit = false;
    self.dashDir = 0; // engine dash branch must see a number; updater is the sole mover
    if (o.invuln) self.iframes = Math.max(self.iframes, dur + 0.05);
    if (o.afterimages !== false) game.afterimage(self, 5);
    Sfx.play('dash');
    game.addUpdater((dt) => {
      t += dt;
      if (!self.aliveState() || self.stun > 0) { self.state = self.onGround ? 'idle' : 'fall'; return false; }
      self.state = 'dash'; self.stateT = 0.04;
      self.x = clamp(self.x + dir * speed * dt, WALL_L + self.w / 2, WALL_R - self.w / 2);
      self.vx = dir * 220; self.vy = Math.min(self.vy, 0);
      const tgt = game.opponentOf(self);
      if (!hit && tgt.aliveState() && Math.abs(tgt.x - self.x) < 46 && Math.abs(tgt.y - self.y) < 72) {
        hit = true;
        game.dealDamage(tgt, { dmg: Math.min(20, o.damage || 12) * self.atkMul, kx: dir * 420, ky: -220, hitstun: 0.38, source: self, kind: 'dash' });
        game.hitstop(0.09); game.shake(6);
      }
      if (t >= dur) { self.state = 'fall'; return false; }
      return true;
    });
  },

  teleport(game, self, o) {
    game.afterimage(self, 3);
    const nx = o.x !== undefined ? o.x : self.x + (o.dx || 160) * self.facing;
    const ny = o.y !== undefined ? o.y : self.y + (o.dy || 0);
    self.x = clamp(nx, WALL_L + self.w / 2, WALL_R - self.w / 2);
    self.y = clamp(ny, 60, GROUND_Y);
    self.vy = Math.min(self.vy, 0);
    game.flashRing(self.x, self.y - self.h / 2, o.fx || self.spec.appearance.aura || '#9adbe8');
    Sfx.play('cast', 1.4);
  },

  globalWind(game, self, o) {
    game.windX = (o.dirx || self.facing) * (o.strength || 400);
    game.windT = o.duration || 2.5;
    game.windOwner = self;
    Sfx.play('wind');
  },

  timeRewind(game, self, o) {
    const steps = Math.min(self.history.length - 1, Math.round((o.seconds || 2) / 0.06));
    if (steps < 2) return;
    const past = self.history[self.history.length - 1 - steps];
    const trail = { from: { x: self.x, y: self.y }, to: { x: past.x, y: past.y }, t: 0.4 };
    self.x = past.x; self.y = clamp(past.y, 40, GROUND_Y);
    self.hp = Math.min(self.maxHp, Math.max(self.hp, past.hp));
    self.vx = 0; self.vy = 0; self.stun = 0;
    self.iframes = Math.max(self.iframes, 0.3);
    game.setSlowmo(0.45, 0.3);
    Sfx.play('rewind');
    game.addFx({
      t: 0.4,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        ctx.save(); ctx.globalAlpha = this.t * 2; ctx.strokeStyle = '#b48aff'; ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(trail.from.x, trail.from.y - 30); ctx.lineTo(trail.to.x, trail.to.y - 30); ctx.stroke();
        ctx.restore();
      },
    });
  },

  ghostPreview(game, self, o) {
    const n = o.count || 3;
    const frame = self.sprites.runA;
    const opts = [];
    for (let i = 0; i < n; i++) opts.push({ dx: (i - (n - 1) / 2) * 90 + self.facing * 150, dy: -30 * i });
    let t = 0;
    game.addFx({
      t: (o.delay || 0.35) + 0.01,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        ctx.save();
        for (const op of opts) {
          ctx.globalAlpha = 0.3 + 0.2 * Math.sin(game.time * 20 + op.dx);
          if (frame) { ctx.translate(self.x + op.dx, self.y + op.dy); ctx.scale(self.facing, 1); ctx.drawImage(frame, -frame.width / 2, -frame.height + 2); ctx.setTransform(1, 0, 0, 1, 0, 0); }
        }
        ctx.restore();
      },
    });
    game.addUpdater((dt) => {
      t += dt;
      if (t >= (o.delay || 0.35)) { if (self.aliveState()) { try { o.then && o.then(); } catch (e) {} } return false; }
      return true;
    });
  },

  trap(game, self, o) {
    const trap = {
      owner: self, kind: 'trap',
      x: o.x !== undefined ? o.x : self.x + self.facing * 110,
      y: GROUND_Y - 4, t: o.lifetime || 6,
      armed: false, bobT: 0,
      sprite: getPropSprite(o.sprite || 'note', o.color, 1),
      update(g, dt) {
        this.bobT += dt;
        if (this.bobT > 0.4) this.armed = true;
        const tgt = g.f[this.owner.idx === 0 ? 1 : 0];
        if (this.armed && tgt.aliveState() && Math.abs(tgt.x - this.x) < (o.radius || 34) && Math.abs(tgt.y - this.y) < 50) {
          const e = o.effect || {};
          g.dealDamage(tgt, { dmg: Math.min(16, e.damage || 8) * self.atkMul, kx: 0, ky: -320, hitstun: e.root ? 0.8 : 0.3, source: this.owner, kind: 'trap' });
          if (e.slow) tgt.buffs.push({ t: 1.6, speed: e.slow, tint: withAlpha(o.color || '#aaa', 0.01) });
          g.sparks(this.x, this.y - 20, 10, o.color || '#ffd866');
          g.shake(4);
          return false;
        }
        return true;
      },
      draw(ctx, g) {
        const a = this.armed ? (0.75 + 0.25 * Math.sin(this.bobT * 8)) : 0.5;
        ctx.save(); ctx.globalAlpha = a;
        if (this.sprite) ctx.drawImage(this.sprite, this.x - this.sprite.width / 2, this.y - this.sprite.height);
        ctx.restore();
      },
    };
    game.summons.push(trap);
    return trap;
  },

  shieldWall(game, self, o) {
    const s = {
      owner: self, kind: 'wall',
      x: clamp(self.x + (o.dx !== undefined ? o.dx : self.facing * 70), WALL_L + 10, WALL_R - 10),
      y: GROUND_Y, t: o.lifetime || 3.5, hp: o.hp || 24,
      update(g, dt) {
        const tgt = g.f[this.owner.idx === 0 ? 1 : 0];
        if (tgt.aliveState() && Math.abs(tgt.x - this.x) < 24 && tgt.y > this.y - 70) {
          tgt.vx += Math.sign(tgt.x - this.x || 1) * 900 * dt;
          tgt.x += Math.sign(tgt.x - this.x || 1) * 60 * dt;
        }
        return this.hp > 0;
      },
      draw(ctx, g) {
        ctx.save();
        ctx.fillStyle = withAlpha(o.color || '#7ec8ff', 0.4);
        ctx.fillRect(this.x - 9, this.y - 66, 18, 66);
        ctx.strokeStyle = o.color || '#7ec8ff'; ctx.lineWidth = 2;
        ctx.strokeRect(this.x - 9, this.y - 66, 18, 66);
        ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff';
        ctx.fillRect(this.x - 9, this.y - 66 + ((g.time * 90) % 66), 18, 3);
        ctx.restore();
      },
    };
    game.summons.push(s);
    Sfx.play('shield');
    return s;
  },

  heal(game, self, o) {
    const amt = Math.min(15, o.amount || 10);
    self.hp = Math.min(self.maxHp, self.hp + amt);
    game.popup(self.x, self.y - self.h - 10, '+' + amt, '#58d858');
    for (let i = 0; i < 10; i++) game.particles.push({ x: self.x + (game.rng() - 0.5) * 30, y: self.y - game.rng() * 60, vx: 0, vy: -70, t: 0.5, color: '#58d858', size: 3, grav: -60 });
    Sfx.play('heal');
  },
};
