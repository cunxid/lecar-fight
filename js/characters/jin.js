// Jin Cheng 程锦 — ETH PhD'23. RAMBO: whole-body quadruped charge.
'use strict';
registerCharacter({
  id: 'jin', name: 'Jin Cheng', cname: '程锦', role: 'PhD', year: 'ETH Fall 2023',
  work: 'RAMBO · Loco-Manipulation',
  bio: { zh: 'ETH联培博士,让机器狗边走边推车的男人', en: 'ETH PhD; taught a robot dog to push carts on two legs' },
  stats: { hp: 108, speed: 0.98, jump: 1.1, atk: 0.98, weight: 1.1 },
  skill: {
    name: 'RAMBO Whole-Body Ram', cname: 'RAMBO·全身冲锋', cooldown: 7,
    desc: { zh: '召唤机器狗全身冲撞,残差护体提速', en: 'Robot dog rams; residual policy shields him' },
    cast(game, self, Sk) {
      Sk.summon(game, self, {
        kind: 'quadruped', behavior: 'ramLine', hp: 40, lifetime: 2.2,
        damage: 12, speed: 440, scale: 1.1, hitCooldown: 2.5, color: '#b8bec6',
      });
      Sk.buff(game, self, { shield: 8, speed: 1.1, duration: 2, tint: 'rgba(255,154,60,0.01)' });
    },
  },
  appearance: {
    skin: '#f2c9a6',
    hair: { style: 'underHat', color: '#15151a', highlight: '#2e2e38' },
    brows: 'normal', glasses: { type: 'sunglassesRound', color: '#1c1c1c' }, facialHair: 'none',
    top: { style: 'tee', color: '#7d8a94', color2: '#5f6b76' },
    hat: { type: 'bucket', color: '#17171a' },
    accessories: ['backpackStraps', 'redStrap'], aura: '#ff9a3c',
  },
  voice: { taunt: '前馈我算好了,反馈看你表现。', win: '稳如全身控制,回去吃火锅了。', pitch: 0.95 },
});
