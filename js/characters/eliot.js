// Eliot Xing — PhD'22. Rewarped / differentiable sim: backprop through time.
'use strict';
registerCharacter({
  id: 'eliot', name: 'Eliot Xing', cname: '', role: 'PhD', year: 'Fall 2022',
  work: 'Rewarped · Diff-Sim RL',
  bio: { zh: '在可微仿真里修炼,连时间都能反向传播', en: 'Differentiable-sim wizard who backprops through time' },
  stats: { hp: 95, speed: 1.1, jump: 1.05, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'Backprop Through Time', cname: '时光反传', cooldown: 8,
    desc: { zh: '回溯3秒前的状态,留下减速梯度场', en: 'Rewind 3s; leave a slowing gradient field' },
    cast(game, self, Sk) {
      const px = self.x, py = self.y;
      Sk.timeRewind(game, self, { seconds: 3 });
      // discarded rollout: a slowing field where he used to stand
      Sk.aoe(game, self, { x: px, y: py - 30, r: 72, duration: 1.6, dps: 8, slow: 0.5, visual: 'field', color: '#4fd8c4' });
      // cyan vignette flash
      game.addFx({
        t: 0.5,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          ctx.save(); ctx.globalAlpha = this.t * 0.5;
          ctx.strokeStyle = '#4fd8c4'; ctx.lineWidth = 18;
          ctx.strokeRect(9, 9, W - 18, H - 18);
          ctx.restore();
        },
      });
    },
  },
  appearance: {
    skin: '#e9b68a',
    hair: { style: 'sideSwept', color: '#1c1813', highlight: '#3b3127' },
    brows: 'normal', glasses: { type: 'rectDark', color: '#26211c' }, facialHair: 'none',
    top: { style: 'tee', color: '#3f424a', color2: '#565a63' },
    hat: { type: 'none' }, accessories: [], aura: '#4fd8c4',
  },
  voice: { taunt: '仿真里我已经赢了一万次', win: '梯度没爆炸,我先收敛了', pitch: 0.95 },
});
