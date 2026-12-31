// Chaoyi Pan 潘超一 — PhD'23. SPIDER: web snare + spider bot retargeting.
'use strict';
registerCharacter({
  id: 'chaoyi', name: 'Chaoyi Pan', cname: '潘超一', role: 'PhD', year: 'Fall 2023',
  work: 'SPIDER · DIAL-MPC',
  bio: { zh: '采样优化全家桶,人类演示一键重定向到机器人', en: 'SPIDER: retargets human demos; samples his way to optima' },
  stats: { hp: 96, speed: 1.1, jump: 1.15, atk: 0.95, weight: 0.92 },
  skill: {
    name: 'SPIDER Retargeting', cname: '蛛网重定向', cooldown: 6.5,
    desc: { zh: '蛛网减速黏敌,召唤蜘蛛机器人追击', en: 'Web snare + spider bot gives chase' },
    cast(game, self, Sk) {
      let done = false;
      const web = Sk.projectile(game, self, {
        sprite: 'web', vx: self.facing * 380, vy: -60, gravity: 440,
        damage: 7, lifetime: 1.6, spin: 2, scale: 1.1, color: '#a8f0d4',
        onHit(g, p, tgt) {
          if (done) return; done = true;
          Sk.aoe(g, self, { x: p.x, y: Math.min(p.y, GROUND_Y - 10), r: 64, duration: 1.8, dps: 2, slow: 0.62, visual: 'web', color: '#a8f0d4' });
        },
      });
      // if the web lands without hitting, it still sticks to the floor
      game.addUpdater(() => {
        if (done) return false;
        if (web.t <= 0.01) {
          done = true;
          if (web.y > GROUND_Y - 30) {
            Sk.aoe(game, self, { x: web.x, y: GROUND_Y - 10, r: 64, duration: 1.8, dps: 2, slow: 0.62, visual: 'web', color: '#a8f0d4' });
          }
          return false;
        }
        return true;
      });
      Sk.summon(game, self, { kind: 'spider', behavior: 'chase', hp: 26, lifetime: 2.6, damage: 5, speed: 220, hitCooldown: 1.6, color: '#3a4a44' });
    },
  },
  appearance: {
    skin: '#eabfa0',
    hair: { style: 'shortSpiky', color: '#2b241c', highlight: '#4a382c' },
    brows: 'normal', glasses: { type: 'squareGradient', color: '#3a3d42' }, facialHair: 'none',
    top: { style: 'polo', color: '#5c6a6e', color2: '#49595e' },
    hat: { type: 'none' }, accessories: [], aura: '#a8f0d4',
  },
  voice: { taunt: '别动,蛛网已经采样到你的轨迹了', win: '重定向成功,你已是可行轨迹', pitch: 1.05 },
});
