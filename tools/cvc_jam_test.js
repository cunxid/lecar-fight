// CVC (spectator) wall-jam soak: measures how long both CPUs stay wedged at
// the same wall. Usage: ./tools/run.sh tools/cvc_jam_test.js
'use strict';
load('tools/headless.js');
load('js/palette.js');
load('js/anime.js');
load('js/sprites.js');
load('js/engine.js');
load('js/skills.js');
load('js/stages.js');
load('js/ai.js');
load('js/roster.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'tairan', 'xiaofeng', 'haotian'];
for (const c of CHARS) load('js/characters/' + c + '.js');

const roster = orderedRoster();
const sprites = {};
for (const spec of roster) sprites[spec.id] = bakeFighterSprites(spec.appearance, 2, false);

let worstJam = 0, totalJam = 0, totalFight = 0, jamMatches = 0;
const N = 40;
for (let m = 0; m < N; m++) {
  const a = roster[(m * 5) % roster.length], b = roster[(m * 7 + 3) % roster.length];
  const g = new Game(STAGES[m % STAGES.length], a, b, sprites[a.id], sprites[b.id], { rng: makeRng(1000 + m) });
  g.startRound();
  const brains = [new CpuBrain(g.f[0], g, 2), new CpuBrain(g.f[1], g, 2)];
  brains[0].rng = makeRng(50 + m); brains[1].rng = makeRng(70 + m);
  let jamT = 0, maxJam = 0, t = 0;
  const DT = 1 / 60;
  for (let i = 0; i < 60 * 150 && !g.matchOver; i++) {
    brains[0].tick(DT); brains[1].tick(DT);
    g.update(DT);
    if (g.phase === 'fight') {
      t += DT;
      const edge = 190;
      const bothR = g.f[0].x > W - edge && g.f[1].x > W - edge;
      const bothL = g.f[0].x < edge && g.f[1].x < edge;
      if (bothR || bothL) { jamT += DT; if (jamT > maxJam) maxJam = jamT; }
      else jamT = 0;
    }
  }
  totalFight += t;
  if (maxJam > worstJam) worstJam = maxJam;
  if (maxJam > 4) jamMatches++;
  // accumulate total time jammed per match by re-measure: approximate via maxJam sum
  totalJam += maxJam;
}
print('matches: ' + N);
print('worst continuous both-at-wall: ' + worstJam.toFixed(1) + 's');
print('matches with a >4s jam: ' + jamMatches);
print('mean worst-jam: ' + (totalJam / N).toFixed(2) + 's');
if (worstJam > 6 || jamMatches > N * 0.2) { print('JAM TEST FAILED'); quit(1); }
print('JAM TEST PASSED');
