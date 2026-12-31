// Yutong Wang — MSR'25. AM-Bench: disturbance rejection → hover shield + auto counter.
'use strict';
registerCharacter({
  id: 'yutong', name: 'Yutong Wang', cname: '', role: 'MSR', year: 'Fall 2025',
  work: 'AM-Bench · Aerial Manipulation',
  bio: { zh: '造了个空中机械臂考场,风吹雨打都算考题', en: 'Built AM-Bench: flying arms take exams in the wind' },
  stats: { hp: 98, speed: 1.1, jump: 1.2, atk: 1.05, weight: 0.9 },
  skill: {
    name: 'Disturbance Rejection', cname: '扰动抑制', cooldown: 7.5,
    desc: { zh: '抗扰护盾,挨打自动反击震开', en: 'Hover shield; first hit triggers auto counter' },
    cast(game, self, Sk) {
      Sk.buff(game, self, { shield: 10, jumpBoost: 1.18, duration: 2.8, tint: 'rgba(127,212,240,0.01)' });
      const hp0 = self.hp, sh0 = self.shield;
      let t = 0, done = false;
      game.addUpdater((dt) => {
        t += dt;
        if (t > 2.8 || done || !self.aliveState()) return false;
        if (self.hp < hp0 || self.shield < sh0) { // got hit → counter!
          done = true;
          const opp = game.opponentOf(self);
          if (opp) self.facing = opp.x >= self.x ? 1 : -1;
          self.vx += self.facing * 260;
          Sk.melee(game, self, { reach: 78, damage: 12, knockback: 440, hitstun: 0.38 });
          Sk.aoe(game, self, { x: self.x, y: self.y - 30, r: 85, duration: 0.3, push: 650, visual: 'wind', color: '#7fd4f0' });
          game.popup(self.x, self.y - self.h - 20, '扰动已抑制!', '#7fd4f0');
          return false;
        }
        return true;
      });
    },
  },
  appearance: {
    skin: '#eab88f',
    hair: { style: 'curlyFluffy', color: '#1a1a1a', highlight: '#3d3d3d' },
    brows: 'normal', glasses: { type: 'roundDark', color: '#141414' }, facialHair: 'none',
    top: { style: 'windbreaker', color: '#2d4763', color2: '#9ba4ab' },
    hat: { type: 'none' }, accessories: [], aura: '#7fd4f0',
  },
  voice: { taunt: '你的攻击,不过是一条可配置扰动', win: '基准测试通过,扰动全部抑制', pitch: 1.0 },
});
