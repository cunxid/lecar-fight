// Alexis Hao — incoming PhD'26. Robot-assisted dressing: the force-modulated gown field.
'use strict';
registerCharacter({
  id: 'alexis', name: 'Alexis Hao', cname: '', role: 'PhD', year: 'Fall 2026',
  work: 'FMVP · Robot Dressing',
  bio: { zh: '教机器人温柔穿衣的新晋博士,力觉视觉双修', en: 'Teaches robots to dress you — force + vision (CoRL 25)' },
  stats: { hp: 96, speed: 1.1, jump: 1.08, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'Dress Code', cname: '强制着装', cooldown: 7,
    desc: { zh: '展开穿衣力场:减速、拖拽、持续伤害', en: 'Dressing field: slow, tug, damage over time' },
    cast(game, self, Sk) {
      const tx = clamp(self.x + self.facing * 130, 60, W - 60);
      Sk.aoe(game, self, { x: tx, y: GROUND_Y - 40, r: 110, duration: 3.2, dps: 7, slow: 0.55, pull: 70, visual: 'field', color: '#9cc2f2' });
      // sleeve FX: drifting cloth rects
      game.addFx({
        t: 3.2,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          ctx.save(); ctx.globalAlpha = Math.min(0.5, this.t * 0.4);
          ctx.fillStyle = '#dde8fa';
          for (let i = 0; i < 5; i++) {
            const a = game.time * 1.6 + i * 1.3;
            ctx.fillRect(tx + Math.cos(a) * 70 - 8, GROUND_Y - 60 + Math.sin(a * 1.4) * 30, 16, 5);
          }
          ctx.restore();
        },
      });
    },
  },
  appearance: {
    skin: '#f0d2b6',
    hair: { style: 'shoulderLength', color: '#1e1612', highlight: '#4b3626' },
    brows: 'normal', glasses: { type: 'roundThin', color: '#b08d57' }, facialHair: 'none',
    top: { style: 'zipJacket', color: '#1a1a1e', color2: '#b7b7bb' },
    hat: { type: 'none' }, accessories: [], aura: '#9cc2f2',
  },
  voice: { taunt: '别动,我帮你把袖子穿好。', win: '264次试穿,这次最合身。', pitch: 1.1 },
});
