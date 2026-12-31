// Angchen Xie 谢昂宸 — MSR'25. FADA: the ricochet bolt that aligns to every new domain.
'use strict';
registerCharacter({
  id: 'angchen', name: 'Angchen Xie', cname: '谢昂宸', role: 'MSR', year: 'Fall 2025',
  work: 'FADA · Humanoid Sim2Real',
  bio: { zh: '换域不慌,两分钟数据对齐动力学', en: 'Aligns humanoid dynamics to any new domain in 2 min' },
  stats: { hp: 102, speed: 1.18, jump: 1.18, atk: 1.0, weight: 0.92 },
  skill: {
    name: 'Few-Shot Ricochet', cname: '少样本弹射', cooldown: 3.5,
    desc: { zh: '电光弹射,每次反弹对齐新域变强', en: 'Bolt ricochets; each bounce aligns & empowers it' },
    cast(game, self, Sk) {
      const p = Sk.projectile(game, self, {
        sprite: 'bolt', vx: self.facing * 520, vy: -160, gravity: 700,
        damage: 10, bounce: true, lifetime: 4.0, spin: 6, color: '#ffb347', scale: 1.1,
      });
      let seen = 0;
      game.addUpdater(() => {
        if (p.t <= 0) return false;
        const b = p.bounces || 0;
        if (b > seen) {
          seen = b;
          p.damage = Math.min(14, p.damage + 2);
          p.vx *= 1.12; p.vy *= 1.12;
          const col = ['#ffb347', '#d8c87a', '#9ddfa8', '#55e0b8'][Math.min(3, b)];
          p.sprite = getPropSprite('bolt', col, 2);
          game.sparks(p.x, p.y, 5, col);
          game.popup(p.x, p.y - 16, 'aligned +' + b, col);
        }
        return true;
      });
    },
  },
  appearance: {
    skin: '#eab687',
    hair: { style: 'curlyFluffy', color: '#2b211b', highlight: '#4a382a' },
    brows: 'normal', glasses: { type: 'clearRound', color: '#bfb196' }, facialHair: 'none',
    top: { style: 'blazer', color: '#3b3e42', color2: '#f2f0ea' },
    hat: { type: 'none' }, accessories: [], aura: '#55e0b8',
  },
  voice: { taunt: '你的动力学,我两分钟就学会了', win: '对齐完成,这个域也归我了', pitch: 1.05 },
});
