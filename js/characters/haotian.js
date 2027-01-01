// Haotian Lin — MS alum (MSR '26, now NVIDIA GEAR → UW PhD). TD-M(PC)² world-model control + PLD self-improvement.
'use strict';
registerCharacter({
  id: 'haotian', name: 'Haotian Lin', cname: '林昊田', role: 'MS Alum', year: '2026',
  work: 'TD-M(PC)² · PLD',
  bio: { zh: '让机器人从自己的失败里越打越强', en: 'Robots that probe their failures and come back stronger' },
  stats: { hp: 96, speed: 1.1, jump: 1.08, atk: 0.98, weight: 0.92 },
  skill: {
    name: 'PLD: Probe·Learn·Distill', cname: '残差专家·自我进化', cooldown: 7,
    desc: { zh: '召唤残差专家分身补刀,蒸馏回流攻击力', en: 'A residual specialist clone finishes the job; distill back power' },
    cast(game, self, Sk) {
      Sk.summon(game, self, {
        kind: 'clone', behavior: 'chase', hp: 30, lifetime: 4.2,
        damage: 6, speed: 270, hitCooldown: 1.5, color: '#8be8a9',
      });
      Sk.buff(game, self, { duration: 2.5, atk: 1.08, tint: '#8be8a9' });
    },
  },
  appearance: {
    skin: '#f2cfae',
    hair: { style: 'mopFringe', color: '#1c1a1e', highlight: '#3a3640' },
    brows: 'normal', glasses: { type: 'roundThin', color: '#8a8f99' }, facialHair: 'none',
    top: { style: 'hoodie', color: '#24262b', color2: '#6e7889' },
    hat: { type: 'none' }, accessories: [], aura: '#8be8a9',
  },
  voice: { taunt: '失败轨迹,已采集。', win: '蒸馏完成,下一局我更强。', pitch: 1.05 },
});
