// Xiaoxuan Ma 马霄璇 — Postdoc. VirtualMarker/MotionBERT: the mocap mirror double.
'use strict';
registerCharacter({
  id: 'xiaoxuan', name: 'Xiaoxuan Ma', cname: '马霄璇', role: 'Postdoc', year: '2025',
  work: 'VirtualMarker · MotionBERT',
  bio: { zh: '无需贴点,你的一举一动尽在她网格里', en: 'Markerless mocap: she rebuilds your every move in 3D' },
  stats: { hp: 96, speed: 1.1, jump: 1.1, atk: 0.92, weight: 0.92 },
  skill: {
    name: 'Virtual Marker Double', cname: '虚拟标记·动捕分身', cooldown: 7.5,
    desc: { zh: '贴上虚拟标记,召唤网格分身追打', en: 'Summon a mesh double that hunts your foe' },
    cast(game, self, Sk) {
      // virtual markers flash onto the skeleton
      const joints = [[0, -58], [-6, -46], [6, -46], [-10, -32], [10, -32], [0, -40], [-6, -14], [6, -14], [-8, -2], [8, -2], [0, -52], [0, -26]];
      game.addFx({
        t: 0.45,
        update(dt) { this.t -= dt; return this.t > 0; },
        draw(ctx) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.t * 3);
          ctx.strokeStyle = 'rgba(110,242,200,0.5)'; ctx.lineWidth = 1;
          for (let i = 1; i < joints.length; i++) {
            ctx.beginPath(); ctx.moveTo(self.x + joints[i - 1][0], self.y + joints[i - 1][1]);
            ctx.lineTo(self.x + joints[i][0], self.y + joints[i][1]); ctx.stroke();
          }
          ctx.fillStyle = '#6ef2c8';
          for (const [dx, dy] of joints) ctx.fillRect(self.x + dx - 2, self.y + dy - 2, 4, 4);
          ctx.restore();
        },
      });
      Sk.summon(game, self, { kind: 'clone', behavior: 'mimic', hp: 34, lifetime: 3.5, damage: 6, speed: 222, hitCooldown: 1.7, color: '#6ef2c8' });
    },
  },
  appearance: {
    skin: '#f6d8c4',
    hair: { style: 'longStraight', color: '#241a12', highlight: '#6e4b32' },
    brows: 'normal', glasses: { type: 'roundThin', color: '#c9a06a' }, facialHair: 'none',
    top: { style: 'blazer', color: '#f3efe6', color2: '#141414' },
    hat: { type: 'none' }, accessories: ['sunglassesOnCollar'], aura: '#6ef2c8',
  },
  voice: { taunt: '站好别动,我给你贴几个虚拟标记点', win: '动作已收录,建议归入ChimpACT', pitch: 1.15 },
});
