// Tonghe Zhang 张同和 — MSR'25. ReinFlow: noise-injected flow stream, corrected online.
'use strict';
registerCharacter({
  id: 'tonghe', name: 'Tonghe Zhang', cname: '张同和', role: 'MSR', year: 'Fall 2025',
  work: 'ReinFlow',
  bio: { zh: '清华电子系出身,给流策略注入噪声在线微调', en: 'Fine-tunes flow policies with online RL (ReinFlow)' },
  stats: { hp: 95, speed: 1.15, jump: 1.1, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'ReinFlow Stream', cname: '噪声注流', cooldown: 6,
    desc: { zh: '连发八道流弹,噪声散射后在线矫正', en: '8 flow shots: noisy at first, homing as they refine' },
    cast(game, self, Sk) {
      let i = 0, t = 0;
      game.addUpdater((dt) => {
        t += dt;
        while (t >= i * 0.1 && i < 8) {
          const noise = (game.rng() - 0.5) * 2 * (170 - 20 * i); // noise anneals per shot
          Sk.projectile(game, self, {
            sprite: 'flow', vx: self.facing * 520, vy: noise, gravity: 0,
            damage: 4, lifetime: 1.2, homing: 120 + 45 * i, maxSpeed: 620,
            color: '#55d6ff', scale: 0.9,
          });
          i++;
        }
        return i < 8;
      });
    },
  },
  appearance: {
    skin: '#f2d1b0',
    hair: { style: 'sideSwept', color: '#1a1a1c', highlight: '#38383f' },
    brows: 'thick', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'suitTie', color: '#1a2233', color2: '#28406e' },
    hat: { type: 'none' }, accessories: [], aura: '#55d6ff',
  },
  voice: { taunt: '注入一点噪声,帮你探索探索。', win: '在线微调完成,奖励已收敛。', pitch: 1.05 },
});
