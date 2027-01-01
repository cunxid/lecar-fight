// End-to-end online flow test with a FAKE PeerJS layer (no network):
// host: create room → opponent joins → hi → pick/pick → start → lockstep ticks →
// forced KO → result → rematch handshake (seq bump, stale-input rejection) → leave.
// guest: join → hi → pick → receive start → fight.
// Run: tools/run.sh tools/net_flow_test.js
'use strict';
load('tools/softraster.js');
load('tools/shot_env.js');
if (typeof setInterval === 'undefined') { globalThis.setInterval = () => 0; globalThis.clearInterval = () => {}; }
if (typeof setTimeout === 'undefined') { globalThis.setTimeout = () => 0; globalThis.clearTimeout = () => {}; }
load('js/palette.js'); load('js/anime.js'); load('js/sprites.js'); load('js/engine.js'); load('js/skills.js'); load('js/stages.js'); load('js/stages/lab.js'); load('js/stages/cut.js'); load('js/stages/pitt.js'); load('js/ai.js'); load('js/tutorial.js'); load('js/roster.js'); load('js/ui.js'); load('js/net.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'tairan', 'xiaofeng', 'haotian'];
for (const c of CHARS) load('js/characters/' + c + '.js');
load('js/game.js');

let failures = 0;
function check(name, ok, detail) {
  if (ok) print('  ok: ' + name);
  else { failures++; print('  FAIL: ' + name + (detail ? ' — ' + detail : '')); }
}

// ---- fake PeerJS ----
function FakeConn() {
  this.open = false; this._h = {}; this.sent = [];
}
FakeConn.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); };
FakeConn.prototype._emit = function (ev, arg) { for (const fn of this._h[ev] || []) fn(arg); };
FakeConn.prototype.send = function (m) { this.sent.push(m); };
FakeConn.prototype.close = function () { this.open = false; };

function FakePeer(id) { this.id = id; this._h = {}; FakePeer.last = this; }
FakePeer.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); };
FakePeer.prototype._emit = function (ev, arg) { for (const fn of this._h[ev] || []) fn(arg); };
FakePeer.prototype.connect = function (id, opts) { this._outConn = new FakeConn(); this._outTo = id; return this._outConn; };
FakePeer.prototype.destroy = function () {};
FakePeer.prototype.reconnect = function () {};
globalThis.Peer = FakePeer;

function drainInputsAsZeros(conn) {
  // reply to every host 'i' with a remote zero-input for the same tick
  let n = 0;
  for (const m of conn.sent) {
    if (m.type === 'i' && !m._echoed) { m._echoed = true; conn._emit('data', { type: 'i', t: m.t, b: 0, s: m.s }); n++; }
  }
  return n;
}

// =================== HOST SIDE ===================
print('--- host flow ---');
dispatchKey('Enter'); pumpFrames(2); // mode menu
dispatchKey('KeyS'); dispatchKey('KeyS'); pumpFrames(1); // modeSel: 1→3 (net)
dispatchKey('Enter'); pumpFrames(1);
check('online screen', App.state === 'online' && App.online.phase === 'menu');
dispatchKey('Enter'); pumpFrames(1); // 创建房间
check('hosting', App.online.phase === 'host' && Net.role === 'host' && Net.code.length === 4, App.online.phase + '/' + Net.code);
const hostPeer = FakePeer.last;
hostPeer._emit('open');
check('waiting after peer open', Net.status === 'waiting');
const conn = new FakeConn();
hostPeer._emit('connection', conn);
conn.open = true;
conn._emit('open');
check('hi sent', conn.sent.some(m => m.type === 'hi'), JSON.stringify(conn.sent));
conn._emit('data', { type: 'hi', proto: NET_PROTO });
check('into select', App.state === 'select' && App.mode === 'net');
dispatchKey('KeyD'); pumpFrames(1); // cursor → 1
dispatchKey('KeyF'); pumpFrames(1); // confirm pick
check('pick sent', conn.sent.some(m => m.type === 'pick' && m.idx === 1) && Net.localPick === 1);
conn._emit('data', { type: 'pick', idx: 2 }); // guest picks
check('match started (host)', App.state === 'fight' && !!Net.lock && Net.matchSeq === 1, App.state);
const startMsg = conn.sent.find(m => m.type === 'start');
check('start msg valid', !!startMsg && startMsg.hostPick === 1 && startMsg.guestPick === 2 && Number.isInteger(startMsg.seed) && startMsg.seq === 1);
// lockstep: pump with echoed zero inputs
let ticked = 0;
for (let f = 0; f < 240; f++) { drainInputsAsZeros(conn); pumpFrames(1); }
ticked = Net.lock.tick;
check('lockstep ticking', ticked > 150, 'tick=' + ticked);
check('sim advanced', App.game.time > 0.5, 't=' + App.game.time.toFixed(2));
// stall behavior: stop echoing
const t0 = Net.lock.tick;
pumpFrames(30);
check('stalls without remote input', Net.lock.tick <= t0 + NET_DELAY + 1, Net.lock.tick + ' vs ' + t0);
check('stall counter runs', Net.lock.stallFrames > 10, String(Net.lock.stallFrames));
drainInputsAsZeros(conn); pumpFrames(5);
check('recovers after input', Net.lock.stallFrames === 0);
// stale-seq rejection
const tickNow = Net.lock.tick;
conn._emit('data', { type: 'i', t: tickNow + 10, b: 127, s: 999 });
check('wrong-seq input rejected', Net.lock.remote[tickNow + 10] === undefined);
// force match end → result
App.game.f[1].hp = 1; App.game.f[1].wins = 0; App.game.f[0].wins = 1;
App.game.dealDamage(App.game.f[1], { dmg: 50, kx: 300, ky: -300, hitstun: 0.3, source: App.game.f[0], kind: 'melee' });
for (let f = 0; f < 400 && App.state !== 'result'; f++) { drainInputsAsZeros(conn); pumpFrames(1); }
check('reached result', App.state === 'result', App.state + ' matchOver=' + App.game.matchOver);
// rematch: opponent ready first, then us
conn._emit('data', { type: 'again' });
check('opp ready flagged', Net.oppReady === true);
dispatchKey('Enter'); pumpFrames(1);
check('rematch started', App.state === 'fight' && Net.matchSeq === 2 && Net.lock.tick <= 8, App.state + '/' + Net.matchSeq + '/' + Net.lock.tick);
// stale input from match 1 must be rejected
conn._emit('data', { type: 'i', t: 2, b: 127, s: 1 });
check('cross-match input rejected', Net.lock.remote[2] === undefined || Net.lock.remote[2] === 0);
// leave → clean teardown
dispatchKey('Escape'); pumpFrames(1);
check('left to mode menu', App.state === 'mode' && Net.status === 'idle' && !Net.conn);
check('leave msg sent', conn.sent.some(m => m.type === 'leave'));

// =================== GUEST SIDE ===================
print('--- guest flow ---');
dispatchKey('Enter'); pumpFrames(1); // from mode: modeSel still 3 (net)
check('online again', App.state === 'online', App.state);
dispatchKey('KeyS'); pumpFrames(1); // sel → 加入
dispatchKey('Enter'); pumpFrames(1);
check('enter phase', App.online.phase === 'enter');
for (const k of ['KeyL', 'KeyE', 'Digit7', 'KeyK']) dispatchKey(k);
check('code typed', App.online.code === 'LE7K', App.online.code);
dispatchKey('Enter'); pumpFrames(1);
check('joining', App.online.phase === 'join' && Net.role === 'guest');
const guestPeer = FakePeer.last;
guestPeer._emit('open');
const gconn = guestPeer._outConn;
check('connected to room id', guestPeer._outTo === NET_PREFIX + 'LE7K', guestPeer._outTo);
gconn.open = true;
gconn._emit('open');
gconn._emit('data', { type: 'hi', proto: NET_PROTO });
check('guest into select', App.state === 'select' && App.mode === 'net');
dispatchKey('KeyF'); pumpFrames(1); // guest picks cursor 0... cursor retains? pick whatever is under cursor
check('guest pick sent', gconn.sent.some(m => m.type === 'pick') && Net.localPick !== null);
gconn._emit('data', { type: 'start', seed: 4242, seq: 1, stageIdx: 2, hostPick: 3, guestPick: Net.localPick });
check('guest match started', App.state === 'fight' && Net.lock && Net.matchSeq === 1 && App.stageIdx === 2, App.state);
check('guest is f1', Net.localIdx() === 1);
for (let f = 0; f < 120; f++) { drainInputsAsZeros(gconn); pumpFrames(1); }
check('guest lockstep ticking', Net.lock.tick > 80, String(Net.lock.tick));
// malicious messages must not crash or corrupt
gconn._emit('data', { type: 'pick', idx: 9999 });
gconn._emit('data', { type: 'start', seed: 1, seq: 2, stageIdx: 99, hostPick: 9999, guestPick: -1 });
gconn._emit('data', { type: 'i', t: 1e9, b: 9999, s: 1 });
gconn._emit('data', { type: 'sum', t: 'x', h: 'y', s: 1 });
pumpFrames(5);
check('garbage ignored, still fighting', App.state === 'fight' && Net.matchSeq === 1);
// opponent leaves mid-match
gconn._emit('data', { type: 'leave' });
pumpFrames(1);
check('opponent-left teardown', App.state === 'mode' && Net.status === 'idle' && Net.toastT > 0, App.state);

// =================== REVIEW-FIX REGRESSIONS ===================
print('--- review-fix regressions ---');
// KeyM must type into the room code, not toggle mute
dispatchKey('Enter'); pumpFrames(1);                       // online menu (modeSel still net)
dispatchKey('KeyS'); dispatchKey('Enter'); pumpFrames(1);  // 加入 → enter phase
const mutedBefore = !!Sfx.muted;
dispatchKey('KeyM');
check('KeyM types M in code entry', App.online.code === 'M' && !!Sfx.muted === mutedBefore, App.online.code + '/' + Sfx.muted);
dispatchKey('Backspace');
dispatchKey('Escape'); pumpFrames(1);                      // back to online menu
dispatchKey('KeyM');
check('KeyM still mutes outside code entry', !!Sfx.muted === !mutedBefore);
Sfx.muted = mutedBefore;

// host: second joiner gets 'full'; first stays wired
dispatchKey('Escape'); pumpFrames(1);                      // back to mode
dispatchKey('Enter'); pumpFrames(1);                       // online menu
dispatchKey('Enter'); pumpFrames(1);                       // 创建房间 (sel 0)
const hp2 = FakePeer.last; hp2._emit('open');
const c1 = new FakeConn(); hp2._emit('connection', c1); c1.open = true; c1._emit('open');
const c2 = new FakeConn(); hp2._emit('connection', c2); c2.open = true; c2._emit('open');
check('second joiner told full', c2.sent.some(m => m.type === 'full'), JSON.stringify(c2.sent));
check('host still wired to first conn', Net.conn === c1);

// pick is select-only; signaling drop mid-match survives; teardown clears err
c1._emit('data', { type: 'hi', proto: NET_PROTO });
check('host in select', App.state === 'select', App.state);
dispatchKey('KeyF'); pumpFrames(1);
c1._emit('data', { type: 'pick', idx: 2 });
check('fight started', App.state === 'fight', App.state);
const seqNow = Net.matchSeq;
c1._emit('data', { type: 'pick', idx: 3 });
pumpFrames(2);
check('mid-fight pick ignored', App.state === 'fight' && Net.matchSeq === seqNow && Net.remotePick === 2, String(Net.remotePick));
Net._peerError({ type: 'network' });
pumpFrames(1);
check('signaling drop mid-match survives', App.state === 'fight' && Net.status === 'connected' && Net.conn === c1, App.state + '/' + Net.status);
Net.err = 'stale-error';
dispatchKey('Escape'); pumpFrames(1);                      // leave room
check('teardown clears err', Net.err === '' && App.state === 'mode', Net.err);

// guest: 'full' → back to code pad with error; later close must not kick to main menu
dispatchKey('Enter'); pumpFrames(1);                       // online menu
dispatchKey('KeyS'); dispatchKey('Enter'); pumpFrames(1);  // enter phase
for (const k of ['KeyA', 'KeyB', 'KeyC', 'KeyD']) dispatchKey(k);
dispatchKey('Enter'); pumpFrames(1);                       // join
const gp2 = FakePeer.last; gp2._emit('open');
const gc2 = gp2._outConn; gc2.open = true; gc2._emit('open');
gc2._emit('data', { type: 'full' });
check('guest full → code pad + error', App.online.phase === 'enter' && Net.err === '房间已满' && Net.status === 'error', App.online.phase + '/' + Net.err);
gc2._emit('close'); pumpFrames(1);
check('close after full stays on code pad', App.state === 'online' && App.online.phase === 'enter', App.state + '/' + (App.online && App.online.phase));
dispatchKey('Escape'); pumpFrames(1); dispatchKey('Escape'); pumpFrames(1);

if (failures === 0) print('NET FLOW TEST PASSED');
else { print(failures + ' failures'); quit(1); }
