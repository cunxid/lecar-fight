// Xiaofeng Guo — PhD alum (RI '26, now Amazon FAR). Aerial manipulation: Flying Calligrapher / Flying Hand.
'use strict';
registerCharacter({
  id: 'xiaofeng', name: 'Xiaofeng Guo', cname: '', role: 'PhD Alum', year: '2026',
  work: 'Flying Calligrapher · Flying Hand',
  bio: { zh: '给无人机装上手,悬停在墙上写书法', en: 'Puts arms on drones; writes calligraphy on walls mid-air' },
  stats: { hp: 100, speed: 1.05, jump: 1.15, atk: 1.0, weight: 0.95 },
  skill: {
    name: 'Flying Calligrapher', cname: '空中书法·力控笔锋', cooldown: 7,
    desc: { zh: '横扫一记力控笔锋,飞手无人机贴地冲锋', en: 'A force-controlled brush stroke; the Flying Hand rams across' },
    cast(game, self, Sk) {
      Sk.beam(game, self, { length: 430, width: 30, duration: 0.34, damage: 9, color: '#3a3440' });
      Sk.summon(game, self, {
        kind: 'drone', behavior: 'ramLine', lifetime: 2.6, damage: 6, speed: 420,
        bounceOnce: true, bounceAfter: 0.9, bounceSpeedMul: 1.3,
        hitCooldown: 0.9, scale: 0.95, color: '#ffd866',
      });
    },
  },
  appearance: {
    skin: '#f2cfae',
    hair: { style: 'shortNeat', color: '#191a1e', highlight: '#33353c' },
    brows: 'normal', glasses: { type: 'rectDark', color: '#17171a' }, facialHair: 'none',
    top: { style: 'tee', color: '#272b36', color2: '#323747' },
    hat: { type: 'none' }, accessories: [], aura: '#ffd866',
  },
  voice: { taunt: '看好了,这一笔叫力控。', win: '笔锋所至,力随心至。', pitch: 1.0 },
});
