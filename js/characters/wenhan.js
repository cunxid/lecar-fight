// Wen-Han Hsieh 謝文瀚 — MSR'26. Imperfect sims → sim2real double dash.
'use strict';
registerCharacter({
  id: 'wenhan', name: 'Wen-Han Hsieh', cname: '謝文瀚', role: 'MSR', year: 'Fall 2026',
  work: 'Imperfect Sims · Dex Hands',
  bio: { zh: '不完美仿真练出灵巧手,球场上也残影连连', en: 'Learns dex skills from imperfect sims; leaves afterimages' },
  stats: { hp: 95, speed: 1.18, jump: 1.15, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'Sim2Real Rush', cname: '虚实突进', cooldown: 6.5,
    desc: { zh: '残影仿真开路,真身补上重击', en: 'Glitchy sim dash, then the real strike lands' },
    cast(game, self, Sk) {
      // pass 1: the imperfect simulation
      Sk.dashStrike(game, self, { dist: 240, speed: 1550, damage: 12, invuln: true, afterimages: true });
      let t = 0, fired = false;
      game.addUpdater((dt) => {
        t += dt;
        if (!fired && t >= 0.3) {
          fired = true;
          const opp = game.opponentOf(self);
          if (opp) self.facing = opp.x >= self.x ? 1 : -1;
          // pass 2: deployed on the real robot
          Sk.dashStrike(game, self, { dist: 220, speed: 1900, damage: 16, invuln: false, afterimages: true });
          game.popup(self.x, self.y - self.h - 20, 'REAL!', '#55e0ff');
          return false;
        }
        return !fired;
      });
    },
  },
  appearance: {
    skin: '#f2c399',
    hair: { style: 'curlyFluffy', color: '#18120d', highlight: '#4a3a2e' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'stripedTee', color: '#f2f2ee', color2: '#2d4e9e' },
    hat: { type: 'none' }, accessories: ['backpackStraps', 'sunglassesOnCollar'], aura: '#55e0ff',
  },
  voice: { taunt: '残影是仿真,这拳是真机喔!', win: '不完美仿真,完美落地!', pitch: 1.1 },
});
