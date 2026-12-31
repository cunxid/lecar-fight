// Cunxi "Jimmy" Dai — PhD'25. CARD: contact-anchored card fan. 卡牌大师。
'use strict';
registerCharacter({
  id: 'cunxi', name: 'Cunxi "Jimmy" Dai', cname: '', role: 'PhD', year: 'Fall 2025',
  work: 'CARD · Ballbot',
  bio: { zh: '灵巧手牌手Jimmy,出牌必锚定接触力', en: 'Dexterous card shark — every throw anchors its contact' },
  stats: { hp: 95, speed: 1.14, jump: 1.12, atk: 0.98, weight: 0.9 },
  skill: {
    name: 'Contact-Anchored Card Fan', cname: '接触锚定·飞牌', cooldown: 4.5,
    desc: { zh: '甩出三张锚定飞牌,命中钉慢敌人', en: 'Fan of 3 cards; hits anchor-slow the enemy' },
    cast(game, self, Sk) {
      const colors = ['#f5f5f5', '#ffd24a', '#ff5a5a'];
      const vys = [-100, 0, 100];
      let i = 0, t = 0;
      const throwCard = () => {
        Sk.projectile(game, self, {
          sprite: 'card', vx: self.facing * 600, vy: vys[i], gravity: 60,
          damage: 9, kx: self.facing * 180, ky: -80, lifetime: 1.5, spin: 14, color: colors[i],
          onHit(g, p, tgt) {
            tgt.buffs.push({ t: 0.9, speed: 0.6, tint: 'rgba(255,90,90,0.01)' });
            g.popup(tgt.x, tgt.y - tgt.h - 22, '锚定!', '#ff5a5a');
          },
        });
        i++;
      };
      throwCard();
      game.addUpdater((dt) => {
        t += dt;
        if (t >= i * 0.06 && i < 3) throwCard();
        return i < 3;
      });
    },
  },
  appearance: {
    skin: '#edb98a',
    hair: { style: 'curlyFluffy', color: '#221c18', highlight: '#453831' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'hoodie', color: '#6e7889', color2: '#8a93a2' },
    hat: { type: 'none' }, accessories: ['airpods'], aura: '#ff5a5a',
  },
  voice: { taunt: '看牌!位置、方向、力度全都算好了', win: '一副好牌,从人手打到机器手', pitch: 1.1 },
});
