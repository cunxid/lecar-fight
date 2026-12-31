// Yi Yang — visiting undergrad. DeformX + 15-DoF cable-driven bionic hand.
'use strict';
registerCharacter({
  id: 'yi', name: 'Yi Yang', cname: '', role: 'Visiting', year: 'Undergrad',
  work: 'DeformX · Bionic Hand',
  bio: { zh: '物竞国一的力学少年,软绳巧手全都拿捏', en: 'Physics-olympiad kid; models ropes, builds bionic hands' },
  stats: { hp: 94, speed: 1.18, jump: 1.15, atk: 0.9, weight: 0.88 },
  skill: {
    name: '15-DoF Gearhand', cname: '缆驱齿轮·仿生手', cooldown: 6.5,
    desc: { zh: '掷出重齿轮,仿生手落地追击', en: 'Hurl a heavy gear; a bionic hand scuttles after' },
    cast(game, self, Sk) {
      Sk.projectile(game, self, {
        sprite: 'gear', vx: self.facing * 430, vy: -80, gravity: 540,
        damage: 14, kx: self.facing * 320, ky: -200, bounce: true, spin: 10,
        lifetime: 2.2, scale: 1.1, color: '#c9892a',
      });
      Sk.summon(game, self, { kind: 'minibot', behavior: 'chase', hp: 36, lifetime: 5.0, damage: 6, speed: 270, scale: 0.9, hitCooldown: 1.5, color: '#d8b06a' });
    },
  },
  appearance: {
    skin: '#f2cfae',
    hair: { style: 'sideSwept', color: '#2a211a', highlight: '#55412d' },
    brows: 'thick', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'suitTie', color: '#22304f', color2: '#1e5b40' },
    hat: { type: 'none' }, accessories: [], aura: '#e8a33d',
  },
  voice: { taunt: '十五个自由度,打你只用一个。', win: '柔性体都能建模,何况你这刚体。', pitch: 1.1 },
});
