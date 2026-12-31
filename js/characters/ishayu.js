// Ishayu Shikhare — CMU undergrad. FADA co-author: the dynamics alignment field.
'use strict';
registerCharacter({
  id: 'ishayu', name: 'Ishayu Shikhare', cname: '', role: 'Undergrad', year: 'CMU',
  work: 'FADA · Few-Shot Adaptation',
  bio: { zh: 'CMU本科,专治人形机器人水土不服', en: 'CMU undergrad curing humanoid jet lag (FADA)' },
  stats: { hp: 94, speed: 1.15, jump: 1.12, atk: 0.95, weight: 0.88 },
  skill: {
    name: 'Dynamics Alignment Field', cname: '动力学对齐场', cooldown: 7.5,
    desc: { zh: '电光域内敌人减速,驻场微调自愈', en: 'Spark field slows foes; staying in heals him' },
    cast(game, self, Sk) {
      const fx = self.x + self.facing * 30;
      Sk.aoe(game, self, { x: fx, y: GROUND_Y - 20, r: 110, duration: 2.6, dps: 7, slow: 0.7, visual: 'spark', color: '#ffc14d' });
      let t = 0; const steps = [0.9, 1.8]; let si = 0;
      game.addUpdater((dt) => {
        t += dt;
        if (si < steps.length && t >= steps[si]) {
          si++;
          if (Math.abs(self.x - fx) <= 120 && self.aliveState()) {
            Sk.heal(game, self, { amount: 5 });
            game.flashRing(self.x, self.y - self.h / 2, '#ffc14d');
            game.popup(self.x, self.y - self.h - 24, 'fine-tune ' + si + '/2', '#ffc14d');
          }
        }
        return t < 2.8;
      });
    },
  },
  appearance: {
    skin: '#85594a',
    hair: { style: 'bigCurly', color: '#241719', highlight: '#7d655c' },
    brows: 'thick', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'polo', color: '#767274', color2: '#4a484c' },
    hat: { type: 'none' }, accessories: [], aura: '#ffc14d',
  },
  voice: { taunt: '换个场地?给我两分钟采数据', win: '域差已对齐,下个场地见', pitch: 1.1 },
});
