// Chenyuan Hu 胡宸源 — MSR'26. DP3: lob a noisy point cloud, denoise it into a snare.
'use strict';
registerCharacter({
  id: 'chenyuan', name: 'Chenyuan Hu', cname: '胡宸源', role: 'MSR', year: 'Fall 2026',
  work: 'DP3 · 3D Diffusion Policy',
  bio: { zh: '清华IIIS点云少年,去噪之后,稳稳拿捏', en: 'Point-cloud kid (DP3): denoise, then grasp — firmly' },
  stats: { hp: 95, speed: 1.15, jump: 1.12, atk: 0.95, weight: 0.88 },
  skill: {
    name: 'Denoising Snare', cname: '去噪陷阱', cooldown: 5,
    desc: { zh: '抛出点云,落地去噪成陷阱锁敌', en: 'Lob a point cloud; it denoises into a trap' },
    cast(game, self, Sk) {
      let placed = false;
      const place = (x) => {
        if (placed) return; placed = true;
        Sk.trap(game, self, {
          x: clamp(x, WALL_L + 20, WALL_R - 20), sprite: 'pixel', radius: 70,
          effect: { damage: 14, root: true, slow: 0.7 }, lifetime: 7, color: '#ffc83d',
        });
      };
      const p = Sk.projectile(game, self, {
        sprite: 'pixel', vx: self.facing * 300, vy: -170, gravity: 520,
        damage: 5, spin: 4, scale: 1.2, color: '#ffd34d', lifetime: 1.6,
        onHit(g, pp, tgt) { place(pp.x); },
      });
      game.addUpdater(() => {
        if (placed) return false;
        if (p.t <= 0.01) { place(p.x); return false; }
        return true;
      });
    },
  },
  appearance: {
    skin: '#f0c49e',
    hair: { style: 'underHat', color: '#231a12' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'windbreaker', color: '#f2ecdc', color2: '#e8c84a' },
    hat: { type: 'capNY', color: '#1c2b4d' },
    accessories: ['backpackStraps'], aura: '#ffc83d',
  },
  voice: { taunt: '站好别动,我的策略已经收敛了。', win: 'DP3出手,点云之内皆可拿捏。', pitch: 1.12 },
});
