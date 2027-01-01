// Headless tutorial walkthrough: drives a scripted player through all 5 lessons.
'use strict';
load('tools/headless.js');
load('js/palette.js');
load('js/sprites.js');
load('js/engine.js');
load('js/skills.js');
load('js/stages.js');
load('js/ai.js');
load('js/roster.js');
load('js/ui.js');
load('js/tutorial.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'tairan', 'xiaofeng', 'haotian'];
for (const c of CHARS) load('js/characters/' + c + '.js');

const fakeCtx = makeFakeCtx();
const sp = (id) => bakeFighterSprites(ROSTER_BY_ID[id].appearance, 2, true);
const g = new Game(STAGES[0], ROSTER_BY_ID['cunxi'], ROSTER_BY_ID['guanya'], sp('cunxi'), sp('guanya'), {});
g.rng = (() => { let s = 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
g.startRound();
const tut = new Tutorial(g);
const p = g.f[0], d = g.f[1];
const STEP = 1 / 60;
let errors = 0;
const oldErr = console.error; console.error = (...a) => { errors++; oldErr(...a); };

let frame = 0, jumpPhase = 0, atkT = 0, lastStep = -1;
function zero(c) { c.left = c.right = c.up = c.down = c.attack = c.skill = c.dash = false; }

for (let t = 0; t < 120 && !tut.finished; t += STEP) {
  frame++;
  zero(p.ctrl); zero(d.ctrl);
  if (g.phase === 'fight') {
    const s = tut.steps[tut.i];
    if (tut.i !== lastStep) { lastStep = tut.i; jumpPhase = 0; print('step ' + (tut.i + 1) + ' [' + (s ? s.key : 'done') + '] at t=' + t.toFixed(1)); }
    if (s) {
      if (s.key === 'move') {
        p.ctrl[frame % 120 < 60 ? 'right' : 'left'] = true;
      } else if (s.key === 'jump') {
        // tap, wait, tap again mid-air
        jumpPhase++;
        if (jumpPhase === 10 || jumpPhase === 26) p.ctrl.up = true;
        if (jumpPhase > 80) jumpPhase = 0;
      } else if (s.key === 'combo') {
        if (Math.abs(p.x - d.x) > 60) p.ctrl[p.x < d.x ? 'right' : 'left'] = true;
        else { atkT++; if (atkT % 14 === 0) p.ctrl.attack = true; }
      } else if (s.key === 'dash') {
        // stand mid-arena; dash through incoming cards
        const card = g.projectiles.find(pr => pr.owner === d && pr.t > 0);
        if (card && Math.abs(card.x - p.x) < 150) p.ctrl.dash = true;
        else if (Math.abs(p.x - 300) > 20) p.ctrl[p.x < 300 ? 'right' : 'left'] = true;
      } else if (s.key === 'skill') {
        if (p.skillCd <= 0 && frame % 10 === 0) p.ctrl.skill = true;
      }
    }
  }
  g.update(STEP);
  tut.tick(STEP);
  if (frame % 3 === 0) { g.draw(fakeCtx); drawTutorial(fakeCtx, tut); }
}

print('finished=' + tut.finished + ' step=' + tut.i + ' dodged=' + tut.dodged + ' errors=' + errors);
print('dummy alive=' + d.aliveState() + ' hp=' + d.hp + ' player hp=' + p.hp + ' phase=' + g.phase);
if (tut.finished && errors === 0 && g.phase === 'fight') print('TUTORIAL TEST PASSED');
else { print('TUTORIAL TEST FAILED'); quit(1); }
