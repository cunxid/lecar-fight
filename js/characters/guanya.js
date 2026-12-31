// Guanya Shi 石冠亚 — PI. Neural-Fly: the Real Weather Wind Tunnel.
'use strict';
registerCharacter({
  id: 'guanya', name: 'Guanya Shi', cname: '石冠亚', role: 'Faculty', year: 'PI',
  work: 'Neural-Fly · Science Robotics',
  bio: { zh: 'LeCAR实验室PI,狂风里教无人机秒速学飞', en: 'LeCAR Lab PI; taught drones to tame storms (Neural-Fly)' },
  stats: { hp: 115, speed: 0.95, jump: 0.95, atk: 1.05, weight: 1.15 },
  skill: {
    name: 'Real Weather Wind Tunnel', cname: '真实天气风洞', cooldown: 7,
    desc: { zh: '风洞狂风吹飞全场,自身御风悬停', en: 'Arena-wide gale; he adapts, hovers, speeds up' },
    cast(game, self, Sk) {
      const d = self.facing;
      Sk.globalWind(game, self, { dirx: d, strength: 620, duration: 3.4 });
      Sk.buff(game, self, { speed: 1.28, jumpBoost: 1.25, duration: 3.4, tint: 'rgba(159,220,255,0.01)' });
      // opening gust: launch the opponent into the gale
      Sk.melee(game, self, { reach: 100, damage: 14, knockback: 420, ky: -560, hitstun: 0.5 });
      let t = 0;
      game.addUpdater((dt) => {
        t += dt;
        // adaptive hover: hold jump while airborne to glide
        if (!self.onGround && self.ctrl.up && self.vy > 60) self.vy = 60;
        return t < 3.4;
      });
      // fan wall FX at the upwind edge
      game.addFx({
        t: 3.4, d,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          const x = this.d > 0 ? 26 : W - 26;
          ctx.save(); ctx.globalAlpha = Math.min(0.8, this.t);
          for (let i = 0; i < 5; i++) {
            const y = 120 + i * 72;
            ctx.fillStyle = '#2a2a3e'; ctx.fillRect(x - 12, y - 24, 24, 48);
            ctx.strokeStyle = '#9fdcff'; ctx.lineWidth = 2;
            const a = (this.t * 20 + i) % (Math.PI * 2);
            ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 10, y - Math.sin(a) * 10);
            ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x - Math.cos(a + 1.57) * 10, y - Math.sin(a + 1.57) * 10);
            ctx.lineTo(x + Math.cos(a + 1.57) * 10, y + Math.sin(a + 1.57) * 10); ctx.stroke();
          }
          ctx.restore();
        },
      });
    },
  },
  appearance: {
    skin: '#e9b78d',
    hair: { style: 'shortSpiky', color: '#161414', highlight: '#322c28' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'blackShirt', color: '#17171a', color2: '#26262b' },
    hat: { type: 'none' }, accessories: [], aura: '#9fdcff',
  },
  voice: { taunt: '起风了,你的控制器发散了吗?', win: '稳定性证明见补充材料,下课。', pitch: 0.9 },
});
