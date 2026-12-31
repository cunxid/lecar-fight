// LeCAR FIGHT — core engine: physics, combat, FX, audio, round flow
'use strict';

const W = 960, H = 540;
const GROUND_Y = 470;
const GRAV = 2200;
const WALL_L = 22, WALL_R = W - 22;
const VISUAL_SCALE = 1.18; // fighters render bigger than their hitbox (Smash-style presence)

// seedable deterministic RNG (shared by both peers in online lockstep play)
function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// --- cross-engine deterministic math (sim code only) ---
// ECMA-262 only guarantees exact rounding for + - * / sqrt; pow/hypot/sin/cos
// may differ by an ulp between JavaScriptCore and V8, which desyncs lockstep.
function detExp2n(x) { // 2^x for x in (-1, 0], Taylor with literal coefficients
  const f = x + 1;
  const p = 1 + f * (0.6931471805599453 + f * (0.2402265069591007 + f * (0.05550410866482158 +
    f * (0.009618129107628477 + f * (0.0013333558146428443 + f * (0.00015403530393381606 +
    f * (0.000015252733804059841 + f * 0.0000013215486790144307)))))));
  return 0.5 * p;
}
function detDecay(log2b, dt) { // b^dt (b<1 passed as literal log2(b)), dt >= 0
  let x = log2b * dt, scale = 1;
  while (x <= -1) { x += 1; scale *= 0.5; }
  return x === 0 ? scale : scale * detExp2n(x);
}
const DET_TAU = 6.283185307179586;
function detSin(x) { // range-reduce with exact ops, odd minimax-grade Taylor on [-pi, pi]
  let r = x - Math.floor(x / DET_TAU) * DET_TAU;
  if (r > 3.141592653589793) r -= DET_TAU;
  const r2 = r * r;
  return r * (1 + r2 * (-0.16666666666666666 + r2 * (0.008333333333333333 + r2 * (-0.0001984126984126984 +
    r2 * (0.0000027557319223985893 + r2 * (-0.000000025052108385441720 + r2 * 0.00000000016059043836821613))))));
}
function detCos(x) { return detSin(x + 1.5707963267948966); }

// --------------------------------------------------------------- audio ------
const Sfx = {
  ac: null, muted: false, bgmOn: true, _bgmTimer: null, _bgmStep: 0, unlocked: false,
  ensure() {
    if (this.ac || typeof AudioContext === 'undefined') return;
    try { this.ac = new AudioContext(); } catch (e) { this.ac = null; }
  },
  unlock() {
    this.ensure();
    if (this.ac && this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) {} }
    if (!this.unlocked && this.ac) { this.unlocked = true; this.startBgm(); }
  },
  tone(freq, dur, type, vol, slide, delay) {
    if (!this.ac || this.muted) return;
    try {
      const t0 = this.ac.currentTime + (delay || 0);
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
      g.gain.setValueAtTime(vol || 0.08, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.ac.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  },
  noise(dur, vol, delay) {
    if (!this.ac || this.muted) return;
    try {
      const t0 = this.ac.currentTime + (delay || 0);
      const n = Math.floor(this.ac.sampleRate * dur);
      const buf = this.ac.createBuffer(1, n, this.ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = this.ac.createBufferSource(); src.buffer = buf;
      const g = this.ac.createGain(); g.gain.value = vol || 0.1;
      src.connect(g); g.connect(this.ac.destination); src.start(t0);
    } catch (e) {}
  },
  play(name, pitch) {
    const p = pitch || 1;
    switch (name) {
      case 'hit1': this.tone(220 * p, 0.08, 'square', 0.1, -80); this.noise(0.05, 0.06); break;
      case 'hit2': this.tone(180 * p, 0.09, 'square', 0.11, -70); this.noise(0.05, 0.07); break;
      case 'hit3': this.tone(140 * p, 0.16, 'sawtooth', 0.13, -90); this.noise(0.1, 0.1); break;
      case 'whiff': this.noise(0.04, 0.03); break;
      case 'jump': this.tone(300 * p, 0.12, 'square', 0.05, 220); break;
      case 'dash': this.noise(0.08, 0.05); this.tone(500, 0.07, 'sawtooth', 0.03, 300); break;
      case 'cast': this.tone(520 * p, 0.14, 'triangle', 0.09, 360); this.tone(700 * p, 0.1, 'triangle', 0.06, 300, 0.05); break;
      case 'summon': this.tone(240, 0.2, 'triangle', 0.08, 160); this.tone(360, 0.14, 'square', 0.05, 120, 0.08); break;
      case 'shoot': this.tone(680 * p, 0.07, 'square', 0.06, -300); break;
      case 'hurt': this.tone(160, 0.12, 'sawtooth', 0.1, -60); break;
      case 'ko': this.tone(90, 0.7, 'sawtooth', 0.16, -40); this.noise(0.35, 0.14); break;
      case 'round': this.tone(392, 0.12, 'square', 0.08); this.tone(523, 0.12, 'square', 0.08, 0, 0.13); this.tone(659, 0.2, 'square', 0.09, 0, 0.26); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'square', 0.08, 0, i * 0.12)); break;
      case 'menu': this.tone(440, 0.05, 'square', 0.05); break;
      case 'select': this.tone(587, 0.09, 'square', 0.07, 100); break;
      case 'heal': this.tone(600, 0.2, 'sine', 0.07, 250); break;
      case 'shield': this.tone(330, 0.18, 'triangle', 0.08, 60); break;
      case 'rewind': this.tone(900, 0.3, 'sine', 0.07, -600); break;
      case 'wind': this.noise(0.5, 0.05); break;
    }
  },
  startBgm() {
    if (this._bgmTimer || !this.ac) return;
    const bass = [110, 110, 131, 98, 110, 110, 165, 147];
    const arp = [440, 554, 659, 554, 440, 523, 659, 523];
    const tick = () => {
      if (!this.muted && this.bgmOn && this.ac) {
        const i = this._bgmStep % 8;
        this.tone(bass[i], 0.22, 'triangle', 0.035);
        if (this._bgmStep % 2 === 0) this.tone(arp[(this._bgmStep / 2) % 8 | 0] / 2, 0.1, 'square', 0.012);
        this._bgmStep++;
      }
    };
    this._bgmTimer = setInterval(tick, 250);
  },
};

// ------------------------------------------------------------- controller ---
function makeController() {
  return {
    left: false, right: false, up: false, down: false,
    attack: false, skill: false, dash: false,
    _prev: {},
    pressed(k) { return this[k] && !this._prev[k]; },
    latch() { for (const k of ['left', 'right', 'up', 'down', 'attack', 'skill', 'dash']) this._prev[k] = this[k]; },
  };
}

// --------------------------------------------------------------- fighter ----
class Fighter {
  constructor(spec, sprites, idx) {
    this.spec = spec; this.sprites = sprites; this.idx = idx;
    this.w = 34; this.h = 72;
    this.reset(idx === 0 ? 240 : W - 240, idx === 0 ? 1 : -1);
    this.ctrl = makeController();
    this.maxHp = Math.round(spec.stats.hp);
    this.hp = this.maxHp;
    this.wins = 0;
  }
  reset(x, facing) {
    this.x = x; this.y = GROUND_Y; this.vx = 0; this.vy = 0;
    this.facing = facing; this.onGround = true; this.jumpsLeft = 2;
    this.state = 'idle'; this.stateT = 0; this.animT = 0;
    this.stun = 0; this.iframes = 0; this.dashCd = 0; this.skillCd = 0;
    this.comboStep = 0; this.comboT = 0; this.attackLanded = false; this.didHit = false;
    this.shield = 0; this.buffs = []; this.dropT = 0; this.coyote = 0; this.jumpBuf = 0; this.atkBuf = 0; this._lunged = false;
    this.history = []; this.histT = 0; this.tint = 0; this.castQueued = null;
    if (this.spec) this.hp = this.hp === undefined ? Math.round(this.spec.stats.hp) : this.hp;
  }
  get speedMul() { let m = this.spec.stats.speed; for (const b of this.buffs) if (b.speed) m *= b.speed; return m; }
  get atkMul() { let m = this.spec.stats.atk; for (const b of this.buffs) if (b.atk) m *= b.atk; if (this.hp <= this.maxHp * 0.25) m *= 1.12; return m; }
  get jumpMul() { let m = this.spec.stats.jump; for (const b of this.buffs) if (b.jumpBoost) m *= b.jumpBoost; return m; }
  get invuln() { return this.iframes > 0 || this.buffs.some(b => b.invuln); }
  aliveState() { return this.state !== 'ko'; }

  update(game, dt) {
    const c = this.ctrl;
    this.stateT += dt; this.animT += dt;
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    this.dropT = Math.max(0, this.dropT - dt);
    this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.atkBuf = Math.max(0, this.atkBuf - dt);
    this.tint = Math.max(0, this.tint - dt);
    this.buffs = this.buffs.filter(b => (b.t -= dt) > 0);
    if (!this.comboT) this.comboStep = 0;

    // history for rewind (every 60ms, keep 5s)
    this.histT += dt;
    if (this.histT > 0.06) {
      this.histT = 0;
      this.history.push({ x: this.x, y: this.y, hp: this.hp });
      if (this.history.length > 84) this.history.shift();
    }

    if (this.state === 'ko') { this.applyPhysics(game, dt, 0); return; }

    if (this.stun > 0) {
      this.stun -= dt;
      this.state = 'hit';
      if (this.vx * this.vx + this.vy * this.vy > 422500) game.launchTrail(this); // >650px/s: fire trail
      this.applyPhysics(game, dt, 0);
      if (this.stun <= 0) { this.state = this.onGround ? 'idle' : 'fall'; this.stun = 0; }
      c.latch();
      return;
    }

    const locked = (this.state === 'attack' || this.state === 'cast' || this.state === 'dash');

    // auto-face opponent unless locked
    if (!locked) {
      const opp = game.opponentOf(this);
      if (opp) this.facing = opp.x >= this.x ? 1 : -1;
    }

    let move = 0;
    if (!locked) {
      if (c.left) move -= 1;
      if (c.right) move += 1;
      if (c.pressed('up')) this.jumpBuf = 0.1;
      // jump (buffered)
      if (this.jumpBuf > 0 && (this.onGround || this.coyote > 0 || this.jumpsLeft > 0)) {
        const ground = this.onGround || this.coyote > 0;
        if (!ground) this.jumpsLeft--;
        else this.jumpsLeft = 1;
        this.vy = -760 * this.jumpMul * (ground ? 1 : 0.92);
        this.onGround = false; this.coyote = 0; this.jumpBuf = 0;
        this.state = 'jump';
        game.dust(this.x, this.y, 5);
        Sfx.play('jump', this.spec.voice && this.spec.voice.pitch);
      }
      if (!this.onGround && !c.up && this.vy < -340) this.vy = -340; // jump-cut: tap = short hop
      if (c.down && this.onGround) this.dropT = 0.18; // drop through platforms
      // dash
      if (c.pressed('dash') && this.dashCd <= 0) {
        this.state = 'dash'; this.stateT = 0; this.dashCd = 1.2;
        this.iframes = Math.max(this.iframes, 0.10);
        this.dashDir = move !== 0 ? move : this.facing;
        Sfx.play('dash');
        game.afterimage(this, 4);
        if (this.onGround) game.dust(this.x - this.dashDir * 14, this.y, 8);
      }
      // attack (0.12s buffer so taps eaten by hitstop still come out)
      if (c.pressed('attack')) this.atkBuf = 0.12;
      if (this.atkBuf > 0) {
        this.atkBuf = 0;
        this.state = 'attack'; this.stateT = 0; this.didHit = false; this._lunged = false; this._swooshed = false;
        this.comboStep = this.comboT > 0 ? Math.min(this.comboStep + 1, 2) : 0;
        this.comboT = 0.65;
      }
      // skill
      if (c.pressed('skill') && this.skillCd <= 0) {
        this.state = 'cast'; this.stateT = 0;
        this.castQueued = true;
        Sfx.play('cast', this.spec.voice && this.spec.voice.pitch);
        // Smash-style cast splash: name banner + afterimages + brief freeze
        const aura = this.spec.appearance.aura || '#88ccff';
        game.castFx = { t: 0, name: this.spec.skill.cname || '', ename: this.spec.skill.name || '', color: aura, who: this.idx };
        game.afterimage(this, 2);
        game.hitstop(0.05);
        game.sparks(this.x, this.y - this.h / 2, 8, aura);
        game.castBurst(this, aura);
      }
    }

    // state behaviors
    if (this.state === 'dash') {
      this.vx = this.dashDir * 2000;
      this.vy = 0;
      if (this.stateT > 0.12) { this.state = this.onGround ? 'idle' : 'fall'; this.vx = this.dashDir * 300; }
    } else if (this.state === 'attack') {
      const heavy = this.comboStep === 2;
      const startup = 0.07, active = heavy ? 0.09 : 0.06, recover = heavy ? 0.22 : 0.13;
      if (this.stateT >= startup && this.stateT < startup + active && !this.didHit) {
        const reach = 48, hh = 30;
        const hx = this.x + this.facing * (this.w / 2 + reach / 2);
        const hy = this.y - this.h / 2;
        if (!this._swooshed) { this._swooshed = true; game.swooshFx(hx - this.facing * 8, hy, this.facing, heavy); }
        const opp = game.opponentOf(this);
        if (opp && opp.aliveState() && Math.abs(opp.x - hx) < (reach / 2 + opp.w / 2) && Math.abs((opp.y - opp.h / 2) - hy) < (hh / 2 + opp.h / 2)) {
          this.didHit = true;
          const dmg = [5, 5, 8][this.comboStep] * this.atkMul;
          const kx = heavy ? 430 : 170, ky = heavy ? -260 : -60;
          game.dealDamage(opp, { dmg, kx: kx * this.facing, ky, hitstun: heavy ? 0.42 : 0.24, source: this, kind: 'melee' });
          Sfx.play(heavy ? 'hit3' : (this.comboStep ? 'hit2' : 'hit1'));
        } else if (this.stateT >= startup && !this.didHit && this.stateT < startup + 0.02) {
          Sfx.play('whiff');
        }
        if (heavy && !this._lunged) { this.vx += this.facing * 260; this._lunged = true; }
      }
      if (this.stateT > startup + active + recover) { this.state = 'idle'; this._lunged = false; }
      move *= 0.2;
      this.applyMove(move, dt);
      this.applyPhysics(game, dt, move);
      c.latch(); return;
    } else if (this.state === 'cast') {
      if (this.castQueued && this.stateT >= 0.16) {
        this.castQueued = false;
        try { this.spec.skill.cast(game, this, Sk); } catch (e) { if (typeof console !== 'undefined') console.error('skill error', this.spec.id, e); }
        this.skillCd = this.spec.skill.cooldown;
        game.flashRing(this.x, this.y - this.h / 2, this.spec.appearance.aura || '#88ccff');
      }
      if (this.stateT > 0.34) this.state = this.onGround ? 'idle' : 'fall';
      this.applyPhysics(game, dt, 0);
      c.latch(); return;
    }

    this.applyMove(move, dt);
    this.applyPhysics(game, dt, move);

    if (this.state !== 'dash' && this.state !== 'cast') {
      if (!this.onGround) this.state = this.vy < -40 ? 'jump' : 'fall';
      else if (Math.abs(this.vx) > 40) this.state = 'run';
      else this.state = 'idle';
    }
    // turn-around skid dust
    if (this.onGround && move !== 0 && move * this.vx < 0 && Math.abs(this.vx) > 200) {
      this._skidT = (this._skidT || 0) - dt;
      if (this._skidT <= 0) { this._skidT = 0.06; game.dust(this.x + Math.sign(this.vx) * 10, this.y, 2); }
    }
    c.latch();
  }

  applyMove(move, dt) {
    const target = move * 300 * this.speedMul * (this.onGround ? 1 : 0.8);
    const accel = this.onGround ? 2800 : 1700;
    if (move !== 0) {
      this.vx += clamp(target - this.vx, -accel * dt, accel * dt);
    } else if (this.onGround && this.state !== 'dash') {
      this.vx *= detDecay(-13.287712379549449, dt); // friction: 0.0001^dt, deterministic
      if (Math.abs(this.vx) < 10) this.vx = 0;
    } else {
      this.vx *= detDecay(-2, dt); // air drag: 0.25^dt, deterministic
    }
  }

  applyPhysics(game, dt, move) {
    const wasGround = this.onGround;
    this.vy += GRAV * dt * (this.ctrl.down && this.vy > 0 ? 1.7 : 1);
    this.vy = Math.min(this.vy, 1500);
    this.x += this.vx * dt;
    const prevY = this.y;
    this.y += this.vy * dt;
    this.onGround = false;
    // floor
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      if (this.vy > 0) { if (this.vy > 450) game.dust(this.x, this.y, 7); this.vy = 0; }
      this.onGround = true; this.jumpsLeft = 2;
    }
    // platforms (drop-through)
    if (!this.onGround && this.vy >= 0 && this.dropT <= 0) {
      for (const p of game.stage.platforms) {
        if (this.x > p.x - 4 && this.x < p.x + p.w + 4 && prevY <= p.y + 2 && this.y >= p.y) {
          this.y = p.y; this.vy = 0; this.onGround = true; this.jumpsLeft = 2;
          break;
        }
      }
    }
    if (wasGround && !this.onGround) this.coyote = 0.08;
    // walls
    if (this.x < WALL_L + this.w / 2) {
      this.x = WALL_L + this.w / 2;
      if (this.vx < -320) { this.vx *= -0.45; game.sparks(this.x - 10, this.y - this.h / 2, 5, '#ffd866'); }
      else this.vx = Math.max(this.vx, 0);
    }
    if (this.x > WALL_R - this.w / 2) {
      this.x = WALL_R - this.w / 2;
      if (this.vx > 320) { this.vx *= -0.45; game.sparks(this.x + 10, this.y - this.h / 2, 5, '#ffd866'); }
      else this.vx = Math.min(this.vx, 0);
    }
    if (this.y < 40) { this.y = 40; this.vy = Math.max(this.vy, 0); }
  }

  currentFrame() {
    const s = this.sprites;
    switch (this.state) {
      case 'run': return [s.runA, s.runB, s.runC, s.runD][Math.floor(this.animT * 10) % 4];
      case 'jump': return s.jump;
      case 'fall': return s.fall;
      case 'dash': return s.runA;
      case 'attack': {
        const step = this.comboStep;
        if (this.stateT < 0.07) return s.atk0;
        return step === 2 ? s.atk2 : s.atk1;
      }
      case 'cast': return this.stateT < 0.16 ? s.cast0 : s.cast1;
      case 'hit': return s.hit;
      case 'ko': return s.ko;
      case 'win': return s.win;
      default: return Math.floor(this.animT * 2) % 2 ? s.idle1 : s.idle0;
    }
  }

  draw(ctx) {
    const f = this.currentFrame();
    if (!f) return;
    const isKo = this.state === 'ko';
    const fw = f.width, fh = f.height;
    const head = this.sprites.head;
    const headOk = head && head.complete !== false && (head.naturalWidth === undefined || head.naturalWidth > 0);
    // blink during iframes
    if (this.invuln && Math.floor(this.animT * 18) % 2 === 0 && !isKo && this.iframes > 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    // hitlag vibration (visual only — Math.random never touches the sim)
    if (this._vibT > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    ctx.scale(this.facing * VISUAL_SCALE, VISUAL_SCALE);
    if (isKo) {
      // tumble: spin the whole body as it blasts off
      ctx.rotate(((this.animT * 9) % (Math.PI * 2)) * (this.onGround ? 0 : 1));
      ctx.drawImage(f, -fh / 2 - 10, -f.height + 8);
      if (headOk) {
        ctx.save(); ctx.translate(fh / 2 - 6, -26); ctx.rotate(Math.PI / 2);
        ctx.imageSmoothingEnabled = true; // real-photo head: smooth, not nearest
        ctx.drawImage(head, -20, -20, 40, 40); ctx.imageSmoothingEnabled = false; ctx.restore();
      }
    } else {
      ctx.drawImage(f, -fw / 2, -fh + 2);
      let bob = 0, hx = -20;
      if (headOk) {
        if (this.state === 'run') bob = Math.abs(Math.sin(this.animT * 12)) * 2;
        else if (this.state === 'idle') bob = Math.sin(this.animT * 3) * 1.2;
        if (this.state === 'attack') hx = -14;
        else if (this.state === 'hit') hx = -26;
        else if (this.state === 'cast') { bob = -2; }
        ctx.imageSmoothingEnabled = true; // real-photo head: smooth, not nearest
        ctx.drawImage(head, hx, -fh - 8 + bob, 40, 40);
        ctx.imageSmoothingEnabled = false;
      }
      // hit white-flash: additive re-draw brightens the sprite toward white
      if (this._flashT > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, this._flashT / 0.13) * 0.85;
        ctx.drawImage(f, -fw / 2, -fh + 2);
        ctx.drawImage(f, -fw / 2, -fh + 2);
        if (headOk) { ctx.imageSmoothingEnabled = true; ctx.drawImage(head, hx, -fh - 8 + bob, 40, 40); ctx.imageSmoothingEnabled = false; }
        ctx.restore();
      }
    }
    ctx.restore();
    if (this.tint > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(0.5, this.tint * 2); ctx.fillStyle = '#ff4444';
      ctx.fillRect(this.x - this.w / 2, this.y - this.h - 34, this.w, this.h + 34); ctx.restore();
    }
    // shield ring
    if (this.shield > 0) {
      ctx.save(); ctx.strokeStyle = withAlpha('#7ec8ff', 0.7); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y - this.h / 2 - 4, 44 * VISUAL_SCALE + 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const b of this.buffs) {
      if (b.tint) {
        ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = b.tint;
        ctx.fillRect(this.x - this.w / 2 - 3, this.y - this.h - 3, this.w + 6, this.h + 6); ctx.restore();
      }
    }
  }
}

// --------------------------------------------------------------- game -------
class Game {
  constructor(stage, specA, specB, spritesA, spritesB, opts) {
    this.stage = stage;
    this.opts = opts || {};
    this.f = [new Fighter(specA, spritesA, 0), new Fighter(specB, spritesB, 1)];
    this.projectiles = []; this.summons = []; this.fx = []; this.particles = [];
    this.popups = []; this.updaters = [];
    this.time = 0; this.roundTime = 77; this.round = 1;
    this.hitstopT = 0; this.slowmo = 1; this.slowmoT = 0;
    this.shakeMag = 0; this.windX = 0; this.windT = 0;
    this.phase = 'intro'; this.phaseT = 0;
    this.banner = 'ROUND 1'; this.bannerSub = '';
    this.winner = -1; this.matchOver = false;
    this.events = []; this.dmg = [0, 0];
    this.rng = (opts && opts.rng) || makeRng((Math.random() * 0x7fffffff) | 0); // entropy only picks the seed
  }
  opponentOf(f) { return this.f[f === this.f[0] ? 1 : 0]; }
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  shake(m) { this.shakeMag = Math.max(this.shakeMag, m); }
  setSlowmo(f, t) { this.slowmo = f; this.slowmoT = t; }

  dealDamage(target, o) {
    if (this.phase !== 'fight') return false;
    if (!target.aliveState() || target.invuln) return false;
    let dmg = Math.max(1, Math.round(o.dmg));
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed; dmg -= absorbed;
      this.sparks(target.x, target.y - target.h / 2, 4, '#7ec8ff');
      if (dmg <= 0) { Sfx.play('shield'); return true; }
    }
    const weight = target.spec.stats.weight || 1;
    target.hp -= dmg;
    const src = o.source;
    if (src && src.idx !== undefined && this.dmg) this.dmg[src.idx] += dmg;
    target.vx = (o.kx || 0) / weight;
    target.vy = (o.ky || 0) / weight;
    if (o.ky && o.ky < 0) target.onGround = false;
    target.stun = Math.max(target.stun, o.hitstun || 0.2);
    target.state = 'hit'; // white-flash + vibration below replace the old red tint overlay
    // ---- Smash-style impact presentation (driven by sim events) ----
    // Chip-damage ticks (aoe fields, beams) fire several times a second — they must
    // NOT freeze the sim or shake the camera, or DoT skills stall the whole match.
    const chip = o.kind === 'aoe' || o.kind === 'beam';
    const power = Math.min(1, dmg / 16);
    const ix = target.x, iy = target.y - target.h * 0.62;
    if (!chip) {
      const lag = Math.min(0.17, 0.05 + dmg * 0.0062);   // hitlag scales with damage
      this.hitstop(lag);
      this.shake(Math.min(15, 2.5 + dmg * 0.6));
      target._vibT = lag;                                 // victim vibrates through hitlag
      const dir = Math.atan2((o.ky || -60) / weight, ((o.kx || 0) / weight) || (0.001 * (src ? src.facing || 1 : 1)));
      this.impactFx(ix, iy, dir, power, o.kind === 'melee' ? '#ffd866' : '#ff9e64');
      this.sparks(ix, iy, 4 + Math.round(power * 10), '#ffd866');
      if (dmg >= 11 && this.phase === 'fight') this.zoomPunch = { x: ix, y: iy, t: 0.18, max: 0.18, z: 0.03 + power * 0.05 };
    } else {
      this.sparks(ix, iy, 3, '#ff9e64');
    }
    target._flashT = chip ? 0.07 : 0.13;                  // white flash frames
    const big = dmg >= 10;
    this.popups.push({ x: target.x, y: target.y - target.h - 8, text: '-' + dmg, color: big ? '#ff6a5e' : (o.kind === 'melee' ? '#ffd866' : '#ff9e64'), t: 0.9, vy: -60, size: big ? 22 : 16, pop: !chip });
    Sfx.play('hurt');
    this.events.push({ t: this.time, type: 'damage', target: target.idx, dmg, kind: o.kind || '?' });
    if (target.hp <= 0) { target.hp = 0; this.ko(target); }
    return true;
  }

  // Smash-style hit effect: rotated starburst spikes + shrinking core + knockback smear
  impactFx(x, y, dir, power, color) {
    const rng = this.rng;
    const base = 18 + power * 46;
    const rot = rng() * Math.PI;
    this.fx.push({
      t: 0.2 + power * 0.08, max: 0.2 + power * 0.08, x, y, rot, base, dir, power, color,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max, inv = 1 - p;
        ctx.save(); ctx.translate(this.x, this.y);
        // 4-point star spikes (kite quads), expanding + fading
        ctx.rotate(this.rot);
        const r = this.base * (0.5 + p * 0.9);
        for (let pass = 0; pass < 2; pass++) {
          const rr = pass ? r * 0.62 : r, wj = pass ? 3 : 5;
          ctx.fillStyle = pass ? '#fff' : this.color;
          ctx.globalAlpha = inv * (pass ? 0.95 : 0.8);
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + (pass ? Math.PI / 4 : 0);
            const ca = Math.cos(a), sa = Math.sin(a);
            ctx.beginPath();
            ctx.moveTo(ca * rr, sa * rr);
            ctx.lineTo(-sa * wj, ca * wj);
            ctx.lineTo(-ca * rr * 0.18, -sa * rr * 0.18);
            ctx.lineTo(sa * wj, -ca * wj);
            ctx.closePath(); ctx.fill();
          }
        }
        ctx.rotate(-this.rot);
        // shrinking white core
        ctx.globalAlpha = inv;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, 0, Math.max(0.5, (1 - p) * this.base * 0.34), 0, Math.PI * 2); ctx.fill();
        // knockback smear wedges
        if (this.power > 0.25) {
          ctx.rotate(this.dir);
          ctx.globalAlpha = inv * 0.7; ctx.strokeStyle = this.color; ctx.lineCap = 'round';
          for (let i = -1; i <= 1; i++) {
            ctx.lineWidth = i === 0 ? 4 : 2;
            ctx.beginPath(); ctx.moveTo(this.base * 0.3, i * 9); ctx.lineTo(this.base * (0.9 + p * 1.3), i * 13); ctx.stroke();
          }
        }
        ctx.restore();
      },
    });
    if (power > 0.55) { // ring shockwave on heavy hits
      this.fx.push({
        t: 0.26, max: 0.26, x, y,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          const p = 1 - this.t / this.max;
          ctx.save(); ctx.globalAlpha = (1 - p) * 0.8; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 - p * 2;
          ctx.beginPath(); ctx.arc(this.x, this.y, 12 + p * 90, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        },
      });
    }
  }

  // melee swing arc (shows even on whiff — reads as weight)
  swooshFx(x, y, facing, heavy, color) {
    this.fx.push({
      t: 0.13, max: 0.13, x, y, facing, heavy, color: color || (heavy ? '#ffd866' : '#e8f0ff'),
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max;
        ctx.save(); ctx.translate(this.x, this.y); ctx.scale(this.facing, 1);
        ctx.globalAlpha = (1 - p) * (this.heavy ? 0.85 : 0.6);
        ctx.strokeStyle = this.color; ctx.lineCap = 'round';
        const r = (this.heavy ? 34 : 26) + p * 10;
        const a0 = -1.5 + p * 1.1, a1 = a0 + 1.25;
        ctx.lineWidth = (this.heavy ? 7 : 5) * (1 - p * 0.6);
        ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
        ctx.lineWidth = 2; ctx.globalAlpha = (1 - p) * 0.5;
        ctx.beginPath(); ctx.arc(0, 0, r - 7, a0 + 0.15, a1 - 0.1); ctx.stroke();
        ctx.restore();
      },
    });
  }

  // skill-cast burst: energy lines converging on the caster + ground ring + rising motes
  castBurst(f, color) {
    const self = this;
    this.fx.push({
      t: 0.3, max: 0.3, x: f.x, y: f.y - f.h * 0.55, color,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max;
        ctx.save(); ctx.translate(this.x, this.y);
        ctx.strokeStyle = this.color; ctx.lineCap = 'round'; ctx.globalAlpha = (1 - p) * 0.9;
        for (let i = 0; i < 10; i++) {
          const a = i * (Math.PI * 2 / 10) + 0.5;
          const r1 = 86 * (1 - p * 0.85), r0 = r1 - 26 * (1 - p * 0.5);
          ctx.lineWidth = i % 2 ? 2 : 3;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * Math.max(6, r0), Math.sin(a) * Math.max(6, r0)); ctx.stroke();
        }
        ctx.restore();
      },
    });
    this.fx.push({
      t: 0.34, max: 0.34, x: f.x, gy: groundBelow(this, f), color,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max;
        ctx.save(); ctx.globalAlpha = (1 - p) * 0.7; ctx.strokeStyle = this.color; ctx.lineWidth = 3 - p * 2;
        ctx.beginPath(); ctx.ellipse(this.x, this.gy + 2, 14 + p * 56, 5 + p * 13, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      },
    });
    const tgt = f; let life = 0.4;
    this.addUpdater(function (dt) {
      life -= dt;
      if (life <= 0 || self.particles.length > 420) return life > 0;
      self.particles.push({
        x: tgt.x + (self.rng() - 0.5) * tgt.w * 1.4, y: tgt.y - self.rng() * tgt.h,
        vx: (self.rng() - 0.5) * 30, vy: -60 - self.rng() * 90,
        t: 0.3 + self.rng() * 0.2, color: self.rng() < 0.3 ? '#fff' : color, size: 2 + self.rng() * 2, grav: -120,
      });
      return true;
    });
  }

  // fire/ion trail while a fighter is launched at high speed
  launchTrail(f) {
    if (this.particles.length > 420) return;
    const rng = this.rng;
    for (let i = 0; i < 2; i++) {
      this.particles.push({
        x: f.x + (rng() - 0.5) * 16, y: f.y - f.h / 2 + (rng() - 0.5) * 20,
        vx: -f.vx * 0.12 + (rng() - 0.5) * 40, vy: -f.vy * 0.12 + (rng() - 0.5) * 40,
        t: 0.28 + rng() * 0.14, color: ['#fff', '#ffd866', '#ff9e64', '#ff6a5e'][(rng() * 4) | 0],
        size: 3 + rng() * 3, grav: -60, shrink: true,
      });
    }
  }

  ko(target) {
    target.state = 'ko'; target.vy = -760; target.vx = -target.facing * 420; target.onGround = false;
    this.phase = 'ko'; this.phaseT = 0;
    this.banner = 'K.O.!'; this.bannerSub = ''; this.bannerT = 0;
    this.setSlowmo(0.22, 1.05);                    // Smash finisher slow-mo
    this.shake(22); this.hitstop(0.26);
    const kx = target.x, kyy = target.y - target.h / 2;
    this.koFx = { x: kx, y: kyy };
    this.impactFx(kx, kyy, Math.atan2(target.vy, target.vx || 0.001), 1, '#ffd866');
    // dark vignette during the dramatic zoom
    this.fx.push({ t: 1.5, max: 1.5, update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const a = Math.min(1, this.t / 0.5) * 0.42;
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#06040c';
        ctx.fillRect(-120, -120, W + 240, 90 + 120); ctx.fillRect(-120, H - 70, W + 240, 70 + 120);
        ctx.fillRect(-120, -120, 70 + 120, H + 240); ctx.fillRect(W - 70, -120, 70 + 120, H + 240);
        ctx.restore();
      } });
    // radial focus speedlines converging on the impact
    this.fx.push({ t: 0.9, max: 0.9, x: kx, y: kyy, update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max;
        ctx.save(); ctx.translate(this.x, this.y); ctx.globalAlpha = (1 - p) * 0.55;
        ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
        for (let i = 0; i < 18; i++) {
          const a = i * (Math.PI * 2 / 18) + 0.35;
          const r0 = 150 + ((i * 37) % 60) - p * 70, r1 = r0 + 70 + ((i * 23) % 50);
          ctx.lineWidth = 1 + (i % 3);
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
        }
        ctx.restore();
      } });
    // white screen flash
    this.fx.push({ t: 0.26, update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) { ctx.save(); ctx.globalAlpha = Math.max(0, this.t / 0.26) * 0.8; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore(); } });
    // radial burst rays at impact point
    this.fx.push({ t: 0.55, max: 0.55, x: kx, y: kyy, update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        const p = 1 - this.t / this.max;
        ctx.save(); ctx.translate(this.x, this.y); ctx.globalAlpha = (1 - p) * 0.9;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 + p * 0.6;
          const r0 = 20 + p * 150, r1 = r0 + 30 + p * 60;
          ctx.strokeStyle = i % 2 ? '#ffd866' : '#ff6a5e'; ctx.lineWidth = 4 - p * 3;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
        }
        ctx.restore();
      } });
    this.flashRing(kx, kyy, '#ffd866');
    this.sparks(kx, kyy, 26, '#ffd866');
    this.sparks(kx, kyy, 14, '#ff6a5e');
    // star trail following the blasted-off body
    const self = this, tgt = target;
    this.addUpdater(function (dt) {
      if (tgt.state !== 'ko' || self.phase !== 'ko') return false;
      self.particles.push({
        x: tgt.x + (self.rng() - 0.5) * 20, y: tgt.y - tgt.h / 2 + (self.rng() - 0.5) * 20,
        vx: (self.rng() - 0.5) * 50, vy: (self.rng() - 0.5) * 50 - 30,
        t: 0.45, color: ['#ffd866', '#fff', '#ff9e64'][(self.rng() * 3) | 0], size: 3, grav: 0,
      });
      return true;
    });
    Sfx.play('ko');
    this.events.push({ t: this.time, type: 'ko', target: target.idx });
  }

  popup(x, y, text, color) { this.popups.push({ x, y, text, color, t: 0.9, vy: -60 }); }
  sparks(x, y, n, color) {
    if (this.particles.length > 450) return;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2, sp = 60 + this.rng() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, t: 0.25 + this.rng() * 0.3, color, size: 2 + this.rng() * 2, grav: 600 });
    }
  }
  dust(x, y, n) {
    if (this.particles.length > 450) return;
    for (let i = 0; i < n; i++) {
      this.particles.push({ x: x + (this.rng() - 0.5) * 24, y: y - 2, vx: (this.rng() - 0.5) * 120, vy: -this.rng() * 80, t: 0.3 + this.rng() * 0.2, color: '#b8ac96', size: 2, grav: 200 });
    }
  }
  afterimage(fighter, n) {
    const frame = fighter.currentFrame();
    for (let i = 0; i < n; i++) {
      this.fx.push({
        t: 0.22 + i * 0.05, max: 0.22 + i * 0.05, x: fighter.x, y: fighter.y, facing: fighter.facing, frame,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          if (!this.frame) return;
          ctx.save(); ctx.globalAlpha = Math.max(0, this.t / this.max) * 0.4;
          ctx.translate(this.x, this.y); ctx.scale(this.facing * VISUAL_SCALE, VISUAL_SCALE);
          ctx.drawImage(this.frame, -this.frame.width / 2, -this.frame.height + 2);
          ctx.restore();
        },
      });
    }
  }
  flashRing(x, y, color) {
    this.fx.push({
      t: 0.3, x, y, color,
      update(dt) { this.t -= dt; return this.t > 0; },
      draw(ctx) {
        ctx.save(); ctx.globalAlpha = this.t / 0.3; ctx.strokeStyle = this.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(this.x, this.y, (1 - this.t / 0.3) * 52 + 8, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      },
    });
  }
  addUpdater(fn) { this.updaters.push(fn); }
  addFx(o) { this.fx.push(o); }

  startRound() {
    const hpKeep = [this.f[0].wins, this.f[1].wins];
    this.f[0].hp = this.f[0].maxHp; this.f[1].hp = this.f[1].maxHp;
    this.f[0].reset(240, 1); this.f[1].reset(W - 240, -1);
    this.projectiles = []; this.summons = []; this.fx = []; this.updaters = [];
    this.particles = []; this.popups = [];
    this.roundTime = 77; this.phase = 'intro'; this.phaseT = 0; this._suddenDeath = false;
    this.banner = 'ROUND ' + this.round; this.bannerSub = 'READY...';
    this.windX = 0; this.koFx = null; this.castFx = null;
    Sfx.play('round');
  }

  update(dt) {
    // HUD damage-lag ghost (runs on raw dt, even through hitstop, like Smash)
    for (const f of this.f) {
      if (f._hpShown === undefined || f._hpShown < f.hp) f._hpShown = f.hp;
      f._hpShown += (f.hp - f._hpShown) * Math.min(1, dt * 5);
      if (f._hpShown - f.hp < 0.3) f._hpShown = f.hp;
      // hit-presentation timers tick through hitstop (they ARE the hitstop show)
      if (f._vibT) f._vibT = Math.max(0, f._vibT - dt);
      if (f._flashT) f._flashT = Math.max(0, f._flashT - dt);
    }
    if (this.castFx) { this.castFx.t += dt; if (this.castFx.t > 1.15) this.castFx = null; }
    if (this.hitstopT > 0) { this.hitstopT -= dt; return; }
    if (this.zoomPunch) { this.zoomPunch.t -= dt; if (this.zoomPunch.t <= 0) this.zoomPunch = null; }
    if (this.slowmoT > 0) { this.slowmoT -= dt; if (this.slowmoT <= 0) this.slowmo = 1; }
    dt *= this.slowmo;
    this.time += dt;
    this.phaseT += dt;
    this.shakeMag *= Math.pow(0.001, dt);
    if (this.windT > 0) { this.windT -= dt; if (this.windT <= 0) { this.windX = 0; this.windOwner = null; } }

    if (this.phase === 'intro') {
      if (this.phaseT > 2.3) { this.phase = 'fight'; this.banner = 'FIGHT!'; this.bannerT = 0.6; }
      return;
    }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner = ''; }

    if (this.phase === 'fight') {
      this.roundTime -= dt;
      if (this.roundTime <= 0) this.timeUp();
    }

    const inputAllowed = this.phase === 'fight';
    for (const f of this.f) {
      if (!inputAllowed && f.aliveState()) {
        // freeze inputs but keep physics
        f.update(this, dt * (this.phase === 'ko' ? 1 : 0.0001) || dt);
        continue;
      }
      // wind force (caster of globalWind is exempt)
      if (this.windX && f !== this.windOwner) f.vx += this.windX * (f.onGround ? 0.4 : 1) * dt;
      f.update(this, dt);
    }

    // projectiles
    for (const p of this.projectiles) {
      p.t -= dt;
      if (p.homing) {
        const tgt = this.f[p.owner.idx === 0 ? 1 : 0];
        if (tgt.aliveState()) {
          const dx = tgt.x - p.x, dy = (tgt.y - tgt.h / 2) - p.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          p.vx += (dx / d) * p.homing * dt; p.vy += (dy / d) * p.homing * dt;
          const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy), max = p.maxSpeed || 520;
          if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
        }
      }
      if (p.gravity) p.vy += p.gravity * dt;
      if (this.windX) p.vx += this.windX * 0.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.spinA = (p.spinA || 0) + (p.spin || 0) * dt;
      // fading trail
      p._trailT = (p._trailT || 0) - dt;
      if (p._trailT <= 0) {
        p._trailT = 0.035;
        this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, t: 0.2, color: p.color || '#cfe8ff', size: Math.max(2, Math.min(5, (p.r || 5) * 0.6)), grav: 0 });
      }
      if (p.y > GROUND_Y - 2 && p.bounce) { p.y = GROUND_Y - 2; p.vy = -Math.abs(p.vy) * 0.75; p.bounces = (p.bounces || 0) + 1; if (p.bounces > 4) p.t = 0; }
      else if (p.y > GROUND_Y + 6) p.t = 0;
      if (p.x < WALL_L || p.x > WALL_R) { if (p.bounce) { p.vx *= -1; p.bounces = (p.bounces || 0) + 1; if (p.bounces > 4) p.t = 0; } else p.t = 0; }
      // hit check
      const tgt = this.f[p.owner.idx === 0 ? 1 : 0];
      if (p.t > 0 && tgt.aliveState() && !tgt.invuln && Math.abs(tgt.x - p.x) < tgt.w / 2 + p.r && Math.abs(tgt.y - tgt.h / 2 - p.y) < tgt.h / 2 + p.r) {
        const hit = this.dealDamage(tgt, { dmg: p.damage, kx: (p.kx !== undefined ? p.kx : Math.sign(p.vx) * 220), ky: p.ky !== undefined ? p.ky : -120, hitstun: p.hitstun || 0.22, source: p.owner, kind: 'projectile' });
        if (hit) {
          if (p.onHit) { try { p.onHit(this, p, tgt); } catch (e) {} }
          if (!p.pierce) p.t = 0;
        }
      }
      // summon shield walls block projectiles
      for (const s of this.summons) {
        if (s.kind === 'wall' && s.owner !== p.owner && Math.abs(s.x - p.x) < 20 && Math.abs(s.y - 30 - p.y) < 40) {
          s.hp -= p.damage; p.t = 0; this.sparks(p.x, p.y, 4, '#7ec8ff');
        }
      }
    }
    this.projectiles = this.projectiles.filter(p => p.t > 0);

    // summons (snapshot-iterate)
    {
      const ss = this.summons, n = ss.length;
      for (let i = 0; i < n; i++) {
        const s = ss[i];
        s.t -= dt;
        if (s.update) { try { if (s.update(this, dt) === false) s.t = 0; } catch (e) { s.t = 0; } }
        if (s.hp !== undefined && s.hp <= 0) s.t = 0;
      }
      this.summons = this.summons.filter(s => s.t > 0);
    }

    // custom updaters (snapshot-iterate so callbacks can safely add new ones)
    {
      const us = this.updaters, n = us.length, keep = [];
      for (let i = 0; i < n; i++) { try { if (us[i](dt) !== false) keep.push(us[i]); } catch (e) {} }
      for (let i = n; i < us.length; i++) keep.push(us[i]); // added during iteration
      this.updaters = keep;
    }
    // fx (same snapshot pattern)
    {
      const fs = this.fx, n = fs.length, keep = [];
      for (let i = 0; i < n; i++) {
        try { if (fs[i].update(dt) !== false && (fs[i].t === undefined || fs[i].t > 0)) keep.push(fs[i]); } catch (err) {}
      }
      for (let i = n; i < fs.length; i++) keep.push(fs[i]);
      this.fx = keep;
    }
    // particles
    for (const pt of this.particles) {
      pt.t -= dt; pt.vy += (pt.grav || 0) * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.shrink && pt.size > 0.6) pt.size *= 1 - Math.min(0.9, dt * 4);
    }
    this.particles = this.particles.filter(p => p.t > 0);
    // popups
    for (const p of this.popups) { p.t -= dt; p.y += p.vy * dt; }
    this.popups = this.popups.filter(p => p.t > 0);

    if (this.phase === 'ko' && this.phaseT > 1.5) this.endRound();
  }

  timeUp() {
    const a = this.f[0], b = this.f[1];
    if (a.hp === b.hp && !this._suddenDeath) { // one sudden-death overtime
      this._suddenDeath = true;
      this.roundTime = 15;
      a.hp = Math.min(a.hp, 10); b.hp = Math.min(b.hp, 10);
      for (const f of this.f) for (const h of f.history) h.hp = Math.min(h.hp, 10);
      this.banner = '加时决胜!'; this.bannerT = 1.2;
      return;
    }
    this.phase = 'ko'; this.phaseT = 0.6;
    this.banner = 'TIME UP'; this.bannerSub = ''; this.bannerT = 0;
    let loser;
    if (a.hp !== b.hp) loser = a.hp < b.hp ? a : b;
    else loser = this.dmg[0] >= this.dmg[1] ? b : a; // tiebreak: total damage dealt
    loser.state = 'ko';
    this._suddenDeath = false;
    this.events.push({ t: this.time, type: 'timeup' });
  }

  endRound() {
    const dead0 = this.f[0].state === 'ko', dead1 = this.f[1].state === 'ko';
    let w = -1;
    if (dead0 && !dead1) w = 1; else if (dead1 && !dead0) w = 0;
    else w = this.f[0].hp >= this.f[1].hp ? 0 : 1;
    this.f[w].wins++;
    this.events.push({ t: this.time, type: 'round', winner: w });
    if (this.f[w].wins >= 2) {
      this.matchOver = true; this.winner = w;
      this.phase = 'matchEnd'; this.phaseT = 0;
      this.f[w].state = 'win';
      Sfx.play('win');
    } else {
      this.round++;
      this.startRound();
    }
  }

  // ----------------------------------------------------------- drawing ----
  draw(ctx) {
    ctx.save();
    // visual-only randomness must NOT consume the shared sim rng (render rates differ per peer)
    if (this.shakeMag > 0.4) ctx.translate((Math.random() - 0.5) * this.shakeMag * 2, (Math.random() - 0.5) * this.shakeMag * 2);
    // KO camera: hard punch-in that holds, then eases out (Smash finisher zoom)
    if (this.koFx && this.phase === 'ko') {
      const pt = this.phaseT;
      const k = pt < 0.55 ? 1 : Math.max(0, 1 - (pt - 0.55) / 0.75);
      const z = 1 + 0.3 * (k < 1 ? (k * k * (3 - 2 * k)) : 1);
      const cx = Math.max(220, Math.min(W - 220, this.koFx.x)), cy = Math.max(150, Math.min(H - 150, this.koFx.y));
      ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy);
    } else if (this.zoomPunch) {
      // micro zoom-punch on heavy hits
      const zp = this.zoomPunch, p = Math.max(0, zp.t / zp.max);
      const z = 1 + zp.z * p;
      const cx = Math.max(220, Math.min(W - 220, zp.x)), cy = Math.max(150, Math.min(H - 150, zp.y));
      ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy);
    }
    drawStage(ctx, this.stage, this.time);
    // wind streaks
    if (this.windX) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const y = 60 + ((i * 53 + this.time * 240) % 420);
        const x = (i * 131 + this.time * Math.abs(this.windX) * 1.2) % W;
        ctx.beginPath(); ctx.moveTo(this.windX > 0 ? x : W - x, y); ctx.lineTo((this.windX > 0 ? x : W - x) - Math.sign(this.windX) * 30, y); ctx.stroke();
      }
      ctx.restore();
    }
    // shadows
    for (const f of this.f) {
      ctx.save(); ctx.fillStyle = PAL.shadow;
      const sw = f.w * (1 - Math.min(0.5, (GROUND_Y - f.y) / 600));
      ctx.beginPath(); ctx.ellipse(f.x, groundBelow(this, f) + 4, Math.max(8, sw * 0.7), 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // summons
    for (const s of this.summons) { if (s.draw) { try { s.draw(ctx, this); } catch (e) {} } }
    // fighters
    for (const f of this.f) f.draw(ctx);
    // projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.spinA) ctx.rotate(p.spinA);
      if (p.sprite) ctx.drawImage(p.sprite, -p.sprite.width / 2, -p.sprite.height / 2);
      else { ctx.fillStyle = p.color || '#fff'; ctx.fillRect(-3, -3, 6, 6); }
      ctx.restore();
    }
    // fx
    for (const e of this.fx) { try { e.draw && e.draw(ctx); } catch (err) {} }
    // particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.min(1, pt.t * 4);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    // popups (damage numbers pop in with a scale punch)
    for (const p of this.popups) {
      ctx.save(); ctx.globalAlpha = Math.min(1, p.t * 3);
      const base = p.size || 16;
      const age = 0.9 - p.t;
      const sc = p.pop ? (age < 0.12 ? 1.6 - age / 0.12 * 0.6 : 1) : 1;
      ctx.font = 'bold ' + Math.round(base * sc) + 'px "Courier New", monospace';
      ctx.fillStyle = PAL.ink; ctx.fillText(p.text, p.x - 10 + 2, p.y + 2);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x - 10, p.y);
      ctx.restore();
    }
    ctx.restore();
  }
}

function groundBelow(game, f) {
  let g = GROUND_Y;
  if (f.y <= GROUND_Y - 1) {
    for (const p of game.stage.platforms) {
      if (f.x > p.x - 4 && f.x < p.x + p.w + 4 && p.y >= f.y - 1 && p.y < g) g = p.y;
    }
  }
  return g;
}
