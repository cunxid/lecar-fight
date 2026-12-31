// Giri Anantharaman — PhD'24. "Much Ado About Noising" + Meta RSC: the denoising firewall.
'use strict';
registerCharacter({
  id: 'giri', name: 'Giri Anantharaman', cname: '', role: 'PhD', year: 'Fall 2024',
  work: 'Much Ado About Noising · Meta RSC',
  bio: { zh: '造过Meta超算,重返校园专治生成策略玄学', en: "Built Meta's AI supercluster; now debunks policy myths" },
  stats: { hp: 116, speed: 0.98, jump: 0.92, atk: 1.05, weight: 1.18 },
  skill: {
    name: 'Much Ado About Nothing', cname: '无噪生非', cooldown: 7,
    desc: { zh: '架起降噪防火墙挡弹,反推辟谣', en: 'Denoising firewall blocks shots, then shoves back' },
    cast(game, self, Sk) {
      Sk.shieldWall(game, self, { dx: self.facing * 52, hp: 40, lifetime: 3.2, color: '#7de8c8' });
      let t = 0, fired = false;
      game.addUpdater((dt) => {
        t += dt;
        if (!fired && t >= 0.3) {
          fired = true;
          Sk.aoe(game, self, { x: self.x + self.facing * 95, y: self.y - 30, r: 88, duration: 0.9, dps: 18, push: 170, visual: 'field', color: '#7de8c8' });
          return false;
        }
        return !fired;
      });
    },
  },
  appearance: {
    skin: '#9c6a46',
    hair: { style: 'shortNeat', color: '#2b2b2e', highlight: '#9a9aa0' },
    brows: 'thick', glasses: { type: 'none' }, facialHair: 'mustache',
    top: { style: 'graphicTee', color: '#f3ede2', color2: '#f2993f', graphic: '#f2993f' },
    hat: { type: 'none' }, accessories: ['backpackStraps'], aura: '#7de8c8',
  },
  voice: { taunt: '你的招式全是噪声,我来去噪。', win: '谣言已辟,这波赢在实验严谨。', pitch: 0.85 },
});
