// Zeji Yi 易泽吉 — PhD'23. DIAL-MPC: sampling ghosts anneal into the optimal strike.
'use strict';
registerCharacter({
  id: 'zeji', name: 'Zeji Yi', cname: '', role: 'PhD', year: 'Fall 2023',
  work: 'DIAL-MPC · Model-Based Diffusion',
  bio: { zh: '万次采样退火,只为一条最优轨迹', en: 'Samples 1000 futures, anneals to the one that hits' },
  stats: { hp: 104, speed: 1.1, jump: 1.1, atk: 1.0, weight: 1.05 },
  skill: {
    name: 'DIAL Annealed Strike', cname: '扩散退火·最优斩', cooldown: 6.5,
    desc: { zh: '采样幻影轨迹,退火收敛,突袭最优解', en: 'Ghost rollouts anneal, then the optimal dash lands' },
    cast(game, self, Sk) {
      Sk.ghostPreview(game, self, {
        count: 5, delay: 0.55,
        then() {
          const opp = game.opponentOf(self);
          if (!opp) return;
          self.facing = opp.x >= self.x ? 1 : -1;
          if (Math.abs(opp.x - self.x) > 340) {
            Sk.teleport(game, self, { x: opp.x - self.facing * 180, y: opp.y, fx: '#ffa23e' });
          }
          Sk.dashStrike(game, self, { dist: 260, speed: 1700, damage: 16, invuln: true, afterimages: true });
        },
      });
    },
  },
  appearance: {
    skin: '#eab98f',
    hair: { style: 'fringeStraight', color: '#1d1b19', highlight: '#3b352f' },
    brows: 'normal', glasses: { type: 'browline', color: '#26231f' }, facialHair: 'none',
    top: { style: 'graphicTee', color: '#d9ae7d', color2: '#e6c498', graphic: '#3f4440' },
    hat: { type: 'none' }, accessories: [], aura: '#ffa23e',
  },
  voice: { taunt: '你的走位,早在我的采样分布里', win: '全局收敛——赢是唯一最优解', pitch: 0.95 },
});
