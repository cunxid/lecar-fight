// Headless match simulator + per-skill smoke tests. Run: tools/run.sh tools/sim.js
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
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'tairan', 'xiaofeng', 'haotian'];
for (const c of CHARS) load('js/characters/' + c + '.js');

function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const fakeCtx = makeFakeCtx();
const bakedCache = {};
function baked(spec) {
  if (!bakedCache[spec.id]) bakedCache[spec.id] = bakeFighterSprites(spec.appearance, 2);
  return bakedCache[spec.id];
}

let failures = 0;
function check(cond, msg) { if (!cond) { failures++; print('FAIL: ' + msg); } }

// ---- 1. registration sanity ------------------------------------------------
check(ROSTER.length === CHARS.length, 'expected ' + CHARS.length + ' characters, got ' + ROSTER.length);
const ids = new Set(), skillNames = new Set();
for (const s of ROSTER) {
  check(!ids.has(s.id), 'dup id ' + s.id); ids.add(s.id);
  check(!skillNames.has(s.skill.cname), 'dup skill name ' + s.skill.cname); skillNames.add(s.skill.cname);
  check(s.skill.cooldown >= 3 && s.skill.cooldown <= 9, s.id + ' cooldown out of range');
  check(typeof s.skill.cast === 'function', s.id + ' missing cast');
  check(s.bio && s.bio.zh && s.voice && s.voice.taunt, s.id + ' missing text');
  const grids = buildFighterSprites(s.appearance);
  let filled = 0;
  for (const cell of grids.idle0.d) if (cell) filled++;
  check(filled > 150, s.id + ' idle sprite looks empty (' + filled + 'px)');
  let pf = 0;
  for (const cell of grids.portrait.d) if (cell) pf++;
  check(pf > 250, s.id + ' portrait looks empty (' + pf + 'px)');
}
print('registration/sprites OK: ' + ROSTER.length + ' chars');

// ---- 2. per-skill smoke test ------------------------------------------------
for (const s of ROSTER) {
  const opp = ROSTER_BY_ID[s.id === 'guanya' ? 'zeji' : 'guanya'];
  const g = new Game(STAGES[0], s, opp, baked(s), baked(opp), { rng: lcg(42) });
  g.startRound();
  g.phase = 'fight';
  const f0 = g.f[0], f1 = g.f[1];
  f0.x = 400; f1.x = 560;
  const hp1Before = f1.hp, hp0Before = f0.hp;
  // simulate a bit of pre-history for rewind
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  try { s.skill.cast(g, f0, Sk); } catch (e) { check(false, s.id + ' cast threw: ' + e); }
  let activity = g.projectiles.length + g.summons.length + g.fx.length + g.updaters.length + f0.buffs.length + (g.windX !== 0 ? 1 : 0);
  check(activity > 0 || f0.hp !== hp0Before, s.id + ' skill produced no visible effect');
  // run 8 seconds; fighter 1 stands still (sandbag)
  for (let i = 0; i < 480; i++) {
    g.update(1 / 60);
    g.draw(fakeCtx);
    drawHud(fakeCtx, g, { sprites: bakedCache, mode: 'pvc' });
  }
  const dealt = hp1Before - f1.hp;
  check(dealt >= 0, s.id + ' negative damage??');
  check(dealt <= 40, s.id + ' skill overdealt: ' + dealt + ' dmg from one cast (budget 34)');
  print('skill ' + s.id.padEnd(9) + ' dealt ' + String(Math.round(dealt)).padStart(2) + ' dmg, errors=' + __ERRORS__.length);
  check(__ERRORS__.length === 0, s.id + ' logged errors: ' + __ERRORS__.join(' | '));
  __ERRORS__.length = 0;
}

// ---- 3. full CPU-vs-CPU matches (round robin, 1 match per pair) -------------
const results = {};
for (const s of ROSTER) results[s.id] = { w: 0, l: 0, dmg: 0 };
let matches = 0, timeouts = 0;
const t0 = Date.now ? Date.now() : 0;
for (let i = 0; i < ROSTER.length; i++) {
  for (let j = i + 1; j < ROSTER.length; j++) {
    const A = ROSTER[i], B = ROSTER[j];
    const g = new Game(STAGES[matches % 3], A, B, baked(A), baked(B), { rng: lcg(1000 + i * 37 + j) });
    g.startRound();
    const b0 = new CpuBrain(g.f[0], g, 2), b1 = new CpuBrain(g.f[1], g, 2);
    let steps = 0;
    const MAX = 60 * 60 * 5; // 5 sim-minutes cap
    while (!g.matchOver && steps < MAX) {
      b0.tick(1 / 60); b1.tick(1 / 60);
      g.update(1 / 60);
      if (steps % 7 === 0) g.draw(fakeCtx);
      steps++;
    }
    matches++;
    if (!g.matchOver) { timeouts++; check(false, 'match never ended: ' + A.id + ' vs ' + B.id); continue; }
    const win = g.winner === 0 ? A : B, lose = g.winner === 0 ? B : A;
    results[win.id].w++; results[lose.id].l++;
  }
}
check(__ERRORS__.length === 0, 'errors during matches: ' + __ERRORS__.slice(0, 5).join(' | '));
print('\nmatches: ' + matches + ' completed, ' + timeouts + ' stuck');
const table = ROSTER.map(s => ({ id: s.id, w: results[s.id].w, l: results[s.id].l }))
  .sort((a, b) => b.w - a.w);
for (const r of table) print(r.id.padEnd(10) + ' ' + String(r.w).padStart(2) + 'W ' + String(r.l).padStart(2) + 'L  winrate ' + Math.round(100 * r.w / (r.w + r.l)) + '%');

print(failures === 0 ? '\nALL TESTS PASSED' : '\n' + failures + ' FAILURES');
