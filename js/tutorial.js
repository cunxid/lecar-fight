// LeCAR FIGHT — 新手教程: move / double-jump / combo / dash-dodge / skill.
'use strict';

class Tutorial {
  constructor(game) {
    this.g = game; this.p = game.f[0]; this.d = game.f[1];
    this.i = 0; this.t = 0; this.stepT = 0; this.flashT = 0; this.finished = false;
    this.moveAcc = 0; this.px = this.p.x;
    this.airJumps = 0; this.prevVy = 0;
    this.dmg0 = 0; this.dodged = 0; this.throwT = 1.6; this.hitFlash = 0;
    this.castSeen = false; this.prevCd = 0;
    this.steps = [
      { key: 'move', title: '移动', desc: 'A / D 左右移动试试', target: 160, unit: 'px' },
      { key: 'jump', title: '二段跳', desc: 'W 起跳,空中再按一次 W', target: 2, unit: '' },
      { key: 'combo', title: '三连击', desc: '靠近对手,连按 F 打满三连击', target: 15, unit: '伤害' },
      { key: 'dash', title: '冲刺躲避', desc: '对手丢出纸牌!按 E 冲刺闪避(有无敌帧),躲过 3 发', target: 3, unit: '次' },
      { key: 'skill', title: '专属技能', desc: '按 G 释放你的代表作技能', target: 1, unit: '' },
    ];
  }
  prog() {
    const s = this.steps[this.i];
    if (!s) return [0, 1];
    if (s.key === 'move') return [Math.min(s.target, this.moveAcc | 0), s.target];
    if (s.key === 'jump') return [Math.min(2, this.airJumps), 2];
    if (s.key === 'combo') return [Math.min(s.target, (this.g.dmg[0] - this.dmg0) | 0), s.target];
    if (s.key === 'dash') return [this.dodged, s.target];
    if (s.key === 'skill') return [this.castSeen ? 1 : 0, 1];
    return [0, 1];
  }
  tick(dt) {
    const g = this.g, p = this.p, d = this.d;
    this.t += dt; this.stepT += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    // keep the dojo eternal: no timeout, dummy never dies, player never dies
    g.roundTime = 77;
    d.hp = d.maxHp; d.shield = 0;
    if (p.hp < p.maxHp * 0.4) p.hp = p.maxHp;
    if (d.aliveState()) d.facing = p.x < d.x ? -1 : 1;
    if (this.finished) return;
    const s = this.steps[this.i];
    if (s.key === 'move') {
      this.moveAcc += Math.abs(p.x - this.px);
    } else if (s.key === 'jump') {
      if (p.onGround && p.vy >= 0) this.airJumps = Math.max(0, this.airJumps === 2 ? 2 : 0);
      if (p.vy < -430 && this.prevVy > -200) this.airJumps = Math.min(2, this.airJumps + 1);
    } else if (s.key === 'dash') {
      this.throwT -= dt;
      if (this.throwT <= 0) {
        this.throwT = 2.0;
        const card = Sk.projectile(g, d, {
          sprite: 'card', vx: (p.x < d.x ? -1 : 1) * 420, vy: 0,
          damage: 4, lifetime: 2.6, spin: 4, color: '#ff8a7a',
        });
        const hp0 = p.hp + p.shield, self = this;
        g.addUpdater(() => {
          if (card.t <= 0.001) {
            if (p.hp + p.shield >= hp0 - 0.01) { self.dodged++; self.flashT = 0.6; Sfx.play('select'); }
            else { self.hitFlash = 1.3; }
            return false;
          }
          return true;
        });
      }
    } else if (s.key === 'skill') {
      if (p.skillCd > this.prevCd + 1) this.castSeen = true;
    }
    this.prevCd = p.skillCd;
    this.prevVy = p.vy; this.px = p.x;
    const [cur, tgt] = this.prog();
    if (cur >= tgt && this.stepT > 0.4) {
      this.i++; this.stepT = 0; this.flashT = 1.0;
      Sfx.play('select');
      this.dmg0 = g.dmg[0];
      if (this.i >= this.steps.length) this.finished = true;
    }
  }
}

function drawTutorial(ctx, tut) {
  if (tut.finished) {
    ctx.fillStyle = 'rgba(12,10,22,0.75)'; ctx.fillRect(0, 0, W, H);
    cnText(ctx, '教学完成!', W / 2, 200, 40, '#ffd866', 'center');
    cnText(ctx, '出拳、闪避、技能都学会了 — 去实战吧!', W / 2, 250, 18, '#d8d0e8', 'center');
    cnText(ctx, '回车 返回菜单 · Esc 重选角色', W / 2, 310, 16, '#9adbe8', 'center');
    return;
  }
  const s = tut.steps[tut.i];
  const [cur, tgt] = tut.prog();
  const bw = 560, bx = (W - bw) / 2, by = 54;
  ctx.fillStyle = 'rgba(16,14,32,0.82)'; ctx.fillRect(bx, by, bw, 64);
  ctx.strokeStyle = '#34305a'; ctx.strokeRect(bx + 0.5, by + 0.5, bw, 64);
  cnText(ctx, '第 ' + (tut.i + 1) + '/5 课 · ' + s.title, bx + 14, by + 22, 18, '#ffd866');
  cnText(ctx, s.desc, bx + 14, by + 44, 14, '#d8d0e8');
  // progress
  const pw = 150, px0 = bx + bw - pw - 14;
  ctx.fillStyle = '#262246'; ctx.fillRect(px0, by + 36, pw, 10);
  ctx.fillStyle = '#7de8c8'; ctx.fillRect(px0, by + 36, pw * Math.min(1, cur / tgt), 10);
  pxText(ctx, cur + ' / ' + tgt + (s.unit ? ' ' + s.unit : ''), px0 + pw, by + 26, 12, '#9adbe8', 'right');
  if (tut.flashT > 0 && tut.i > 0) {
    ctx.globalAlpha = Math.min(1, tut.flashT * 2);
    cnText(ctx, '完成!', W / 2, 160, 30, '#7de8c8', 'center');
    ctx.globalAlpha = 1;
  }
  if (tut.hitFlash > 0) {
    ctx.globalAlpha = Math.min(1, tut.hitFlash);
    cnText(ctx, '被击中了!看到牌飞来就按 E', W / 2, 160, 20, '#ff8a7a', 'center');
    ctx.globalAlpha = 1;
  }
}
