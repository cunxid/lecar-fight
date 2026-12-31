// Xinyao Li — MSR'26. ContactMimic: seven homing contact commands. 指哪贴哪。
'use strict';
registerCharacter({
  id: 'xinyao', name: 'Xinyao Li', cname: '', role: 'MSR', year: 'Fall 2026',
  work: 'ContactMimic · RHINO',
  bio: { zh: 'ACM班出身,教G1人形机器人指哪贴哪', en: 'SJTU ACM grad teaching humanoids what to touch' },
  stats: { hp: 95, speed: 1.15, jump: 1.18, atk: 0.95, weight: 0.88 },
  skill: {
    name: 'Contact Command', cname: '指哪贴哪', cooldown: 6,
    desc: { zh: '七张追踪接触指令,追身必贴', en: '7 homing contact notes that stick to the foe' },
    cast(game, self, Sk) {
      let i = 0, t = 0;
      game.addUpdater((dt) => {
        t += dt;
        while (t >= i * 0.09 && i < 6) {
          Sk.projectile(game, self, {
            sprite: 'note', vx: self.facing * (320 + 40 * i), vy: -260 + 70 * i,
            gravity: 40, damage: 5, lifetime: 2.4, homing: 600, maxSpeed: 620,
            spin: 3, scale: 0.9, color: '#ffd27d',
            onHit(g, p, tgt) { g.sparks(p.x, p.y, 4, '#ffd27d'); },
          });
          i++;
        }
        return i < 6;
      });
    },
  },
  appearance: {
    skin: '#efbe94',
    hair: { style: 'updoBun', color: '#211a16', highlight: '#53392b' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'crochet', color: '#f5ead6', color2: '#e3cdb0' },
    hat: { type: 'none' }, accessories: ['sunglassesOnHead', 'earringsPearl', 'necklace'], aura: '#ffd27d',
  },
  voice: { taunt: '接触标签已置1,准备贴脸!', win: '指哪贴哪,这就是接触可控!', pitch: 1.15 },
});
