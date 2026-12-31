// Jia Xie 谢佳 — MechE MS'25. RoboMaster + ENPIRE: the self-evolving auto-aim sentry.
'use strict';
registerCharacter({
  id: 'jia', name: 'Jia Xie', cname: '谢佳', role: 'MS', year: 'Fall 2025',
  work: 'ENPIRE · RoboMaster',
  bio: { zh: '亲手造机器人,再让它自己练级', en: 'Hand-builds robots, then lets them train themselves' },
  stats: { hp: 100, speed: 1.12, jump: 1.15, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'Self-Evolving Sentry', cname: '自瞄哨兵·实机进化', cooldown: 8.5,
    desc: { zh: '放置自瞄哨兵,越打越快', en: 'Auto-aim sentry that fires faster over time' },
    cast(game, self, Sk) {
      Sk.summon(game, self, {
        kind: 'turret', behavior: 'stationary', hp: 26, lifetime: 4.4, damage: 3,
        fireInterval: 0.95, evolve: 0.8, projSprite: 'dart', color: '#ff3b30', scale: 1.0,
      });
    },
  },
  appearance: {
    skin: '#eac29c',
    hair: { style: 'fringeStraight', color: '#161616', highlight: '#2f2f2f' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'blackShirt', color: '#17171a', color2: '#24242a' },
    hat: { type: 'none' }, accessories: [], aura: '#ff3b30',
  },
  voice: { taunt: '自瞄已锁定,装甲板别乱晃', win: '无需人工干预,成功率99%', pitch: 0.95 },
});
