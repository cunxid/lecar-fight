// Wenli Xiao 肖文理 — PhD'25. AnyCar to Anywhere: the universal RC ram.
'use strict';
registerCharacter({
  id: 'wenli', name: 'Wenli Xiao', cname: '', role: 'PhD', year: 'Fall 2025',
  work: 'AnyCar · HOVER',
  bio: { zh: '一套万能动力学模型,开遍天下所有车', en: 'One universal dynamics model drives any car, anywhere' },
  stats: { hp: 96, speed: 1.18, jump: 1.05, atk: 1.02, weight: 0.92 },
  skill: {
    name: 'AnyCar, Anywhere!', cname: '任意车·任意撞', cooldown: 6,
    desc: { zh: '召唤RC小车往返冲撞,回程微调提速', en: 'RC car rams out, fine-tunes, rams back faster' },
    cast(game, self, Sk) {
      Sk.summon(game, self, {
        kind: 'rccar', behavior: 'ramLine', lifetime: 3.0, damage: 11, speed: 500, scale: 1.0,
        bounceOnce: true, bounceAfter: 0.85, bounceSpeedMul: 1.45, color: '#ff8838',
        onBounce(g, s) {
          g.sparks(s.x, s.y - 8, 8, '#ffa02e');
          g.popup(s.x, s.y - 30, 'fine-tuned!', '#ffa02e');
        },
      });
    },
  },
  appearance: {
    skin: '#f0c49c',
    hair: { style: 'shortNeat', color: '#171312', highlight: '#4a3b32' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'blackShirt', color: '#211d1e', color2: '#35302f' },
    hat: { type: 'none' }, accessories: [], aura: '#ffa02e',
  },
  voice: { taunt: '站好别动,就缺你这几帧微调数据!', win: '任意车,任意地,任意碾压。', pitch: 1.1 },
});
