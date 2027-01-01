// Tairan He — PhD alum (RI '26, now OpenAI). H2O/OmniH2O/HOVER/ASAP humanoid whole-body control.
'use strict';
registerCharacter({
  id: 'tairan', name: 'Tairan He', cname: '何泰然', role: 'PhD Alum', year: '2026',
  work: 'ASAP · OmniH2O · HOVER',
  bio: { zh: '人形机器人全身控制,连Siu都教会了', en: 'Whole-body humanoid control; taught an H1 the Siu' },
  stats: { hp: 100, speed: 1.1, jump: 1.1, atk: 1.0, weight: 1.0 },
  skill: {
    name: 'OmniH2O', cname: '全身遥操·人形镜影', cooldown: 8,
    desc: { zh: '召唤H1人形镜影追击,自身HOVER疾步', en: 'An H1 mirrors you into battle; HOVER mode kicks in' },
    cast(game, self, Sk) {
      Sk.summon(game, self, {
        kind: 'humanoid', behavior: 'chase', hp: 30, lifetime: 4.2,
        damage: 6, speed: 250, hitCooldown: 1.5, scale: 1.0, color: '#3c4048',
      });
      Sk.buff(game, self, { duration: 2.2, speed: 1.12, tint: '#59d0ff' });
    },
  },
  appearance: {
    skin: '#f0c9a4',
    hair: { style: 'shortNeat', color: '#17161a', highlight: '#34323c' },
    brows: 'thick', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'blackShirt', color: '#1b1b20', color2: '#2a2a31' },
    hat: { type: 'none' }, accessories: [], aura: '#59d0ff',
  },
  voice: { taunt: '跟上我的全身动作!', win: 'Sim2Real,丝滑落地。Siuuu!', pitch: 1.0 },
});
