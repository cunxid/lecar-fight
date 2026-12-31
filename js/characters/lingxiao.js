// Lingxiao Guo 郭灵霄 — MSR'25. WANDA: one demo spawns a splat-world.
'use strict';
registerCharacter({
  id: 'lingxiao', name: 'Lingxiao Guo', cname: '', role: 'MSR', year: 'Fall 2025',
  work: 'WANDA · Worlds in One Demo',
  bio: { zh: '一段演示生成万千世界,机器人数据印钞机', en: 'Turns one demo into worlds of robot data (WANDA)' },
  stats: { hp: 95, speed: 1.12, jump: 1.08, atk: 0.98, weight: 0.9 },
  skill: {
    name: 'Worlds in One Demo', cname: '一演成界·高斯泼墨', cooldown: 6.5,
    desc: { zh: '泼出高斯墨界减速灼烧,再突进一击', en: 'Splat an ink world (slow+burn), then lunge strike' },
    cast(game, self, Sk) {
      Sk.aoe(game, self, { x: self.x + self.facing * 95, y: GROUND_Y - 16, r: 95, duration: 3.0, dps: 6, slow: 0.55, visual: 'ink', color: '#5a4fe0' });
      // the "one demo" lunge
      let t = 0, done = false;
      game.addUpdater((dt) => {
        t += dt;
        if (!done && t >= 0.22) {
          done = true;
          self.vx += self.facing * 300;
          Sk.melee(game, self, { reach: 72, damage: 12, knockback: 330, hitstun: 0.35 });
          game.afterimage(self, 3);
          return false;
        }
        return !done;
      });
    },
  },
  appearance: {
    skin: '#eac49c',
    hair: { style: 'shortNeat', color: '#1a1a1c', highlight: '#2e2a28' },
    brows: 'normal', glasses: { type: 'rectDark', color: '#17171a' }, facialHair: 'none',
    top: { style: 'hoodie', color: '#202023', color2: '#2c2c30' },
    hat: { type: 'none' }, accessories: ['lanyard'], aura: '#5a4fe0',
  },
  voice: { taunt: '一条演示就够了,剩下交给算力。', win: '你的失败已被我合成了一万份。', pitch: 1.0 },
});
