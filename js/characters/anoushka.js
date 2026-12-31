// Anoushka Alavilli — PhD'24. TinyMPC on Crazyflies: the microcontroller swarm.
'use strict';
registerCharacter({
  id: 'anoushka', name: 'Anoushka Alavilli', cname: '', role: 'PhD', year: 'Fall 2024',
  work: 'TinyMPC · Crazyflie',
  bio: { zh: '把MPC塞进128KB,还带机器人越野狂飙', en: 'Fits MPC into microcontrollers; races robots off-road' },
  stats: { hp: 96, speed: 1.15, jump: 1.1, atk: 0.95, weight: 0.9 },
  skill: {
    name: 'TinyMPC Swarm', cname: '单片机蜂群', cooldown: 7,
    desc: { zh: '召唤三架纳米无人机,环绕射镖', en: '3 nano-drones orbit and pelt darts' },
    cast(game, self, Sk) {
      for (let i = 0; i < 3; i++) {
        const s = Sk.summon(game, self, {
          kind: 'drone', behavior: 'orbit', lifetime: 5.2, damage: 3, scale: 0.75,
          fireInterval: 1.6, projSprite: 'dart', color: '#49d9e8',
        });
        s.bobT = i * 2.1; // phase offset 120°
        s.fireCd = 0.6 + i * 0.5; // staggered volleys
      }
    },
  },
  appearance: {
    skin: '#bf8355',
    hair: { style: 'longStraight', color: '#2b1b12', highlight: '#5d3a22' },
    brows: 'normal', glasses: { type: 'none' }, facialHair: 'none',
    top: { style: 'stripedSweater', color: '#f2ecdb', color2: '#2c3454' },
    hat: { type: 'none' }, accessories: ['earringsPearl', 'necklace'], aura: '#49d9e8',
  },
  voice: { taunt: '128KB内存,照样把你算死', win: '预测时域内,你的败局已定', pitch: 1.15 },
});
