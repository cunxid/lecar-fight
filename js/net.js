// LeCAR FIGHT — online play: room codes over PeerJS signaling, P2P WebRTC data,
// deterministic delay-based lockstep (both sides run the same seeded sim and
// exchange only input bitmasks). Desktop/offline play untouched.
'use strict';

const NET_PROTO = 2;      // bump when gameplay/sim code changes incompatibly (2: FX-era sim timing)
const NET_DELAY = 4;      // input delay in ticks (~67ms at 60Hz)
const NET_PREFIX = 'lecar-fight-v1-';
const NET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

// input bitmask layout
const NET_BITS = ['left', 'right', 'up', 'down', 'attack', 'skill', 'dash'];

function netSampleBits(keys, map) {
  let b = 0;
  for (let i = 0; i < NET_BITS.length; i++) if (keys[map[NET_BITS[i]]]) b |= (1 << i);
  return b;
}
function netApplyBits(ctrl, b) {
  for (let i = 0; i < NET_BITS.length; i++) ctrl[NET_BITS[i]] = !!(b & (1 << i));
}

// deterministic state hash (rounded so last-ulp float noise doesn't trip it)
function netStateHash(g) {
  let h = 0;
  const mix = (v) => { h = (h ^ (v >>> 0)) >>> 0; h = (h * 2654435761) >>> 0; };
  for (const f of g.f) {
    mix(Math.round(f.x * 8)); mix(Math.round(f.y * 8));
    mix(Math.round(f.hp * 8)); mix(f.wins); mix(f.state === 'ko' ? 1 : 0);
  }
  mix(g.projectiles.length); mix(g.summons.length);
  mix(Math.round(g.roundTime * 8)); mix(g.round);
  return h;
}

// ---- pure lockstep core (no DOM / no PeerJS — unit-tested in jsc) ----------
function Lockstep(opts) {
  this.delay = opts.delay || NET_DELAY;
  this.send = opts.send;    // (tick, bits) -> void
  this.apply = opts.apply;  // (localBits, remoteBits) -> void (one sim step)
  this.tick = 0;
  this.local = {}; this.remote = {};
  this.stallFrames = 0;
  for (let t = 0; t < this.delay; t++) { this.local[t] = 0; this.remote[t] = 0; }
}
Lockstep.prototype.pushRemote = function (t, bits) {
  if (t >= this.tick && this.remote[t] === undefined) this.remote[t] = bits;
};
// Attempt up to maxSteps sim ticks this frame. Always schedules/sends local
// input even while stalled (otherwise both sides deadlock waiting).
Lockstep.prototype.frame = function (sampleBits, maxSteps) {
  const cap = maxSteps || 1;
  let steps = 0;
  for (let s = 0; s < cap; s++) {
    const target = this.tick + this.delay;
    if (this.local[target] === undefined) {
      this.local[target] = sampleBits;
      this.send(target, sampleBits);
    }
    const t = this.tick;
    if (this.local[t] === undefined || this.remote[t] === undefined) break;
    this.apply(this.local[t], this.remote[t]);
    delete this.local[t]; delete this.remote[t];
    this.tick++; steps++;
  }
  this.stallFrames = steps === 0 ? this.stallFrames + 1 : 0;
  return steps;
};

// ---- browser-side networking (PeerJS) --------------------------------------
const Net = {
  peer: null, conn: null, role: null, // 'host' | 'guest'
  code: '', status: 'idle', err: '',
  lock: null, seed: 0, ping: 0, _pingTimer: null, _joinTimer: null,
  localPick: null, remotePick: null,
  myReady: false, oppReady: false, matchSeq: 0,
  toast: '', toastT: 0,
  _sums: {}, desynced: false,

  active() { return !!(this.conn && this.conn.open); },
  inMatch() { return this.active() && !!this.lock; },
  localIdx() { return this.role === 'host' ? 0 : 1; },

  _newPeer(id) {
    // PeerJS public cloud for signaling only; gameplay data is P2P (DTLS).
    return new Peer(id, { debug: 0 });
  },

  host() {
    this.teardown(false);
    this.role = 'host';
    let code = '';
    for (let i = 0; i < 4; i++) code += NET_ALPHABET[(Math.random() * NET_ALPHABET.length) | 0];
    this.code = code;
    this.status = 'opening'; this.err = '';
    try { this.peer = this._newPeer(NET_PREFIX + code); } catch (e) { this.err = '联网组件加载失败'; this.status = 'error'; return; }
    this.peer.on('open', () => { if (this.role === 'host') this.status = 'waiting'; });
    this.peer.on('connection', (conn) => {
      if (this.conn) { // one opponent only — tell the extra joiner the room is full
        try { conn.on('open', () => { try { conn.send({ type: 'full' }); } catch (e) {} setTimeout(() => { try { conn.close(); } catch (e) {} }, 300); }); } catch (e) {}
        return;
      }
      this.conn = conn;
      this._wireConn();
    });
    this.peer.on('error', (e) => this._peerError(e));
    this.peer.on('disconnected', () => { if (!this.active()) { try { this.peer.reconnect(); } catch (e) {} } });
  },

  join(code) {
    this.teardown(false);
    this.role = 'guest';
    this.code = code.toUpperCase();
    this.status = 'opening'; this.err = '';
    try { this.peer = this._newPeer(null); } catch (e) { this.err = '联网组件加载失败'; this.status = 'error'; return; }
    this.peer.on('open', () => {
      this.status = 'connecting';
      this.conn = this.peer.connect(NET_PREFIX + this.code, { reliable: true, serialization: 'json' });
      this._wireConn();
    });
    this.peer.on('error', (e) => this._peerError(e));
    // no response (room occupied and host silent, strict NAT, …) → fail with a message
    this._joinTimer = setTimeout(() => {
      if (this.status === 'opening' || this.status === 'connecting') {
        this.err = '加入失败(房间已满或无法连接)';
        this.status = 'error';
        this._backToEnter();
        this.teardownConnOnly();
      }
    }, 12000);
  },

  teardownConnOnly() {
    this._stopPing();
    if (this.conn) { try { this.conn.close(); } catch (e) {} this.conn = null; }
    if (this.peer) { try { this.peer.destroy(); } catch (e) {} this.peer = null; }
  },

  _peerError(e) {
    const t = e && e.type;
    if (t === 'unavailable-id') { this.host(); return; } // rare code collision: reroll
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') {
      // Signaling-server hiccup. The P2P data channel doesn't need the signaling
      // server once open — never kill a healthy match (or room) over it.
      if (this.active()) return;
      this.err = '连不上匹配服务器(检查网络)';
      this.status = 'error';
      this._backToEnter();
      return;
    }
    if (this.inMatchFlow()) { this._opponentGone('连接中断'); return; } // fatal mid-match
    if (t === 'peer-unavailable') this.err = '房间不存在(检查房间码)';
    else this.err = '连接出错: ' + (t || 'unknown');
    this.status = 'error';
    this._backToEnter();
  },

  // a failed join should land back on the code pad with the error visible
  _backToEnter() {
    if (typeof App !== 'undefined' && App.state === 'online' && App.online &&
        (App.online.phase === 'join' || App.online.phase === 'enter')) {
      App.online.phase = 'enter';
    }
  },

  inMatchFlow() {
    return typeof App !== 'undefined' && App.mode === 'net' && (App.state === 'select' || App.state === 'fight' || App.state === 'result');
  },

  _wireConn() {
    const conn = this.conn;
    conn.on('open', () => {
      this._clearJoinTimer();
      this.status = 'connected';
      conn.send({ type: 'hi', proto: NET_PROTO });
      this._startPing();
    });
    conn.on('data', (m) => { try { this._onMsg(m); } catch (e) {} });
    conn.on('close', () => this._opponentGone('对方已离开'));
    conn.on('error', () => this._opponentGone('连接中断'));
  },

  _clearJoinTimer() { if (this._joinTimer) { clearTimeout(this._joinTimer); this._joinTimer = null; } },

  _startPing() {
    this._stopPing();
    this._pingTimer = setInterval(() => {
      if (this.active()) { try { this.conn.send({ type: 'ping', ts: Date.now() }); } catch (e) {} }
    }, 2000);
  },
  _stopPing() { if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; } },

  _onMsg(m) {
    switch (m.type) {
      case 'hi':
        if (m.proto !== NET_PROTO) {
          this.showToast('版本不一致,请双方刷新页面');
          this.leave();
          return;
        }
        // both sides saw hi → go pick characters
        if (App.state === 'online') {
          App.mode = 'net';
          App.state = 'select'; App.selPhase = 0; App.picks = [null, null];
          this.localPick = null; this.remotePick = null;
          Sfx.play('select');
        }
        break;
      case 'ping': this.conn.send({ type: 'pong', ts: m.ts }); break;
      case 'pong': this.ping = Math.max(0, Date.now() - m.ts); break;
      case 'full': // host told us the room already has an opponent
        this.err = '房间已满';
        this.status = 'error';
        this._clearJoinTimer();
        this._backToEnter();
        this.teardownConnOnly(); // close before the host does; error status mutes _opponentGone
        break;
      case 'pick':
        if (App.state !== 'select') break; // picks are only valid during select
        if (!Number.isInteger(m.idx) || m.idx < 0 || m.idx >= App.roster.length) break;
        this.remotePick = m.idx;
        App.picks[1 - this.localIdx()] = m.idx; // show opponent's lock-in
        this._maybeStart();
        break;
      case 'start': { // guest receives match parameters from host
        if (this.role !== 'guest') break;
        if (App.state === 'fight') break; // never restart a live match on a forged start
        const n = App.roster.length;
        if (!Number.isInteger(m.hostPick) || m.hostPick < 0 || m.hostPick >= n) break;
        if (!Number.isInteger(m.guestPick) || m.guestPick < 0 || m.guestPick >= n) break;
        if (!Number.isInteger(m.seed)) break;
        const si = Number.isInteger(m.stageIdx) && m.stageIdx >= 0 && m.stageIdx < STAGES.length ? m.stageIdx : 0;
        this.matchSeq = Number.isInteger(m.seq) ? m.seq : this.matchSeq + 1;
        this._beginMatch(m.seed, si, m.hostPick, m.guestPick);
        break;
      }
      case 'i':
        if (this.lock && m.s === this.matchSeq && Number.isInteger(m.t) && m.t < this.lock.tick + 1200 && Number.isInteger(m.b))
          this.lock.pushRemote(m.t, m.b & 127);
        break;
      case 'sum': if (m.s === this.matchSeq && Number.isInteger(m.t)) this._checkSum(m.t, m.h, false); break;
      case 'again':
        this.oppReady = true;
        if (this.role === 'host') this._maybeRematch();
        break;
      case 'leave': this._opponentGone('对方已离开'); break;
    }
  },

  // ---- select flow ----
  pickConfirm(idx) {
    if (this.localPick !== null) return;
    this.localPick = idx;
    try { this.conn.send({ type: 'pick', idx }); } catch (e) {}
    Sfx.play('select');
    this._maybeStart();
  },
  _maybeStart() {
    if (this.role !== 'host') return;
    if (this.localPick === null || this.remotePick === null) return;
    const seed = (Math.random() * 0x7fffffff) | 0;
    this.matchSeq++;
    try { this.conn.send({ type: 'start', seed, seq: this.matchSeq, stageIdx: App.stageIdx, hostPick: this.localPick, guestPick: this.remotePick }); } catch (e) {}
    this._beginMatch(seed, App.stageIdx, this.localPick, this.remotePick);
  },
  _beginMatch(seed, stageIdx, hostPick, guestPick) {
    this.seed = seed;
    this.myReady = false; this.oppReady = false;
    this._sums = {}; this.desynced = false;
    App.stageIdx = stageIdx;
    App.picks = [hostPick, guestPick];
    startMatch(); // reads App.mode==='net' → seeds rng, no brains
    const seq = this.matchSeq;
    this.lock = new Lockstep({
      delay: NET_DELAY,
      send: (t, b) => { try { this.conn.send({ type: 'i', t, b, s: seq }); } catch (e) {} },
      apply: (lb, rb) => this._applyTick(lb, rb),
    });
  },
  _applyTick(localBits, remoteBits) {
    const g = App.game;
    if (!g || g.matchOver) return;
    const bits = this.role === 'host' ? [localBits, remoteBits] : [remoteBits, localBits];
    netApplyBits(g.f[0].ctrl, bits[0]);
    netApplyBits(g.f[1].ctrl, bits[1]);
    g.update(1 / 60);
    const t = this.lock ? this.lock.tick : 0;
    if (t > 0 && t % 120 === 0) {
      const h = netStateHash(g);
      this._checkSum(t, h, true);
      try { this.conn.send({ type: 'sum', t, h, s: this.matchSeq }); } catch (e) {}
    }
  },
  _checkSum(t, h, mine) {
    if (!this.lock || t < 0 || t > this.lock.tick + 1200) return; // same window as inputs
    const cur = this.lock.tick;
    // drop stale entries on every call so hostile spam can't grow the map
    for (const k in this._sums) if (+k < cur - 600) delete this._sums[k];
    const slot = this._sums[t] = this._sums[t] || {};
    slot[mine ? 'a' : 'b'] = h;
    if (slot.a !== undefined && slot.b !== undefined) {
      if (slot.a !== slot.b && !this.desynced) {
        this.desynced = true;
        this.showToast('同步失败(两端状态分歧),本场作废');
        this.leave();
      }
      delete this._sums[t];
    }
  },

  // ---- fight step (called from stepGame at fixed 60Hz) ----
  fightStep() {
    if (!this.lock || !App.game) return;
    const bits = netSampleBits(App.keys, KEYMAP_P1);
    this.lock.frame(bits, 1);
  },

  // ---- rematch ----
  ready() {
    if (this.myReady) return;
    this.myReady = true;
    try { this.conn.send({ type: 'again' }); } catch (e) {}
    if (this.role === 'host') this._maybeRematch();
  },
  _maybeRematch() {
    if (!this.myReady || !this.oppReady) return;
    const seed = (Math.random() * 0x7fffffff) | 0;
    this.matchSeq++;
    try { this.conn.send({ type: 'start', seed, seq: this.matchSeq, stageIdx: App.stageIdx, hostPick: App.picks[0], guestPick: App.picks[1] }); } catch (e) {}
    this._beginMatch(seed, App.stageIdx, App.picks[0], App.picks[1]);
  },

  // ---- teardown ----
  leave() {
    if (this.conn) { try { this.conn.send({ type: 'leave' }); } catch (e) {} }
    this.teardown(true);
  },
  _opponentGone(msg) {
    if (this.status === 'idle' || this.status === 'error') return; // already handled/benched
    this.showToast(msg);
    this.teardown(true);
  },
  teardown(toMenu) {
    this._stopPing();
    this._clearJoinTimer();
    if (this.conn) { try { this.conn.close(); } catch (e) {} }
    if (this.peer) { try { this.peer.destroy(); } catch (e) {} }
    this.peer = null; this.conn = null; this.lock = null;
    this.role = null; this.status = 'idle'; this.ping = 0; this.err = '';
    this.localPick = null; this.remotePick = null;
    this.myReady = false; this.oppReady = false;
    this._sums = {}; this.desynced = false;
    if (toMenu && typeof App !== 'undefined' && (App.mode === 'net' || App.state === 'online')) {
      App.mode = 'pvc'; App.game = null; App.tut = null;
      App.state = 'mode'; App.online = null;
    }
  },

  showToast(msg) { this.toast = msg; this.toastT = 4; },
};
