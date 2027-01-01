// Online-play headless tests:
//  A) Lockstep protocol under jittery delivery — both peers execute identical tick streams
//  B) Dual-sim determinism — two seeded Games fed identical inputs stay hash-identical,
//     even when only ONE of them renders (catches draw() consuming the shared sim rng)
// Run: tools/run.sh tools/net_test.js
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
load('js/net.js');

let failures = 0;
function check(name, ok, detail) {
  if (!ok) { failures++; print('FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

// ---------------- A: Lockstep protocol ----------------
(function lockstepTest() {
  const rng = makeRng(7);
  const hostLog = [], guestLog = [];
  // jittery in-order delivery queues (reliable ordered channel semantics)
  const toGuest = [], toHost = [];
  let host, guest;
  host = new Lockstep({ delay: 4, send: (t, b) => toGuest.push({ at: 0, t, b }), apply: (l, r) => hostLog.push(t3(host.tick, l, r)) });
  guest = new Lockstep({ delay: 4, send: (t, b) => toHost.push({ at: 0, t, b }), apply: (l, r) => guestLog.push(t3(guest.tick, r, l)) }); // guest logs (host-side, guest-side)
  function t3(t, a, b) { return t + ':' + a + ':' + b; }
  const deliver = (q, peer) => {
    while (q.length && q[0].at <= 0) { const m = q.shift(); peer.pushRemote(m.t, m.b); }
    for (const m of q) m.at -= 1;
  };
  let hostIn = 0, guestIn = 0;
  for (let f = 0; f < 1200; f++) {
    if (f % 9 === 0) hostIn = (rng() * 128) | 0;
    if (f % 7 === 0) guestIn = (rng() * 128) | 0;
    // random one-sided lag spikes: delay delivery by 0..6 frames
    if (rng() < 0.08) for (const m of toGuest) m.at += (rng() * 6) | 0;
    if (rng() < 0.08) for (const m of toHost) m.at += (rng() * 6) | 0;
    deliver(toGuest, guest); deliver(toHost, host);
    host.frame(hostIn, 4);
    guest.frame(guestIn, 4);
  }
  // drain: let both finish pending ticks
  for (let f = 0; f < 60; f++) { deliver(toGuest, guest); deliver(toHost, host); host.frame(0, 4); guest.frame(0, 4); }
  check('lockstep progressed', host.tick > 1000, 'host.tick=' + host.tick);
  check('ticks aligned', Math.abs(host.tick - guest.tick) <= 8, host.tick + ' vs ' + guest.tick);
  const n = Math.min(hostLog.length, guestLog.length);
  let same = true, firstBad = -1;
  for (let i = 0; i < n; i++) if (hostLog[i] !== guestLog[i]) { same = false; firstBad = i; break; }
  check('identical input streams', same, 'first mismatch at applied-step ' + firstBad + ': ' + hostLog[firstBad] + ' vs ' + guestLog[firstBad]);
  print('lockstep: ' + host.tick + ' ticks, ' + n + ' compared steps, jitter survived');
})();

// ---------------- B: dual-sim determinism ----------------
function specById(id) { const r = orderedRoster(); return r.find(s => s.id === id); }
function mkGame(aId, bId, seed) {
  const a = specById(aId), b = specById(bId);
  const spA = bakeFighterSprites(a.appearance, 2, true), spB = bakeFighterSprites(b.appearance, 2, true);
  return new Game(STAGES[0], a, b, spA, spB, { rng: makeRng(seed) });
}
function runPair(aId, bId, seed, ticks, drawOne) {
  const g1 = mkGame(aId, bId, seed), g2 = mkGame(aId, bId, seed);
  g1.startRound(); g2.startRound();
  const irng = makeRng(seed ^ 0x9e3779b9);
  const ctx = makeFakeCtx();
  let aBits = 0, bBits = 0;
  for (let t = 0; t < ticks; t++) {
    if (t % 11 === 0) aBits = (irng() * 128) | 0;
    if (t % 13 === 0) bBits = (irng() * 128) | 0;
    for (const g of [g1, g2]) {
      if (g.matchOver) continue;
      netApplyBits(g.f[0].ctrl, aBits);
      netApplyBits(g.f[1].ctrl, bBits);
      g.update(1 / 60);
    }
    if (drawOne && t % 5 === 0) { try { g1.draw(ctx); } catch (e) { check('draw crashed', false, String(e)); return; } }
    if (t % 60 === 0) {
      const h1 = netStateHash(g1), h2 = netStateHash(g2);
      if (h1 !== h2) {
        check('determinism ' + aId + ' vs ' + bId, false,
          'hash mismatch at tick ' + t + ' (' + h1 + ' vs ' + h2 + ') f0=(' + g1.f[0].x.toFixed(3) + ',' + g1.f[0].hp + ') vs (' + g2.f[0].x.toFixed(3) + ',' + g2.f[0].hp + ')');
        return;
      }
    }
    if (g1.matchOver && g2.matchOver) break;
  }
  check('winners agree ' + aId + '/' + bId, g1.winner === g2.winner, g1.winner + ' vs ' + g2.winner);
  print('determinism OK: ' + aId + ' vs ' + bId + (drawOne ? ' (one side rendering)' : '') + ', winner=' + g1.winner);
}
// rng/summon/projectile-heavy pairs; one side renders → catches draw-consumes-rng bugs
runPair('cunxi', 'jia', 1234, 3600 * 3, true);
runPair('guanya', 'chaoyi', 999, 3600 * 3, true);
runPair('xinyao', 'giri', 42, 3600 * 3, false);
runPair('eliot', 'anoushka', 777, 3600 * 3, true);

if (failures === 0) print('NET TEST PASSED');
else { print(failures + ' failures'); quit(1); }
