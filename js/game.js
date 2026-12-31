// LeCAR FIGHT — app state machine, input, main loop (loads last)
'use strict';

const App = {
  state: 'title', t: 0,
  mode: 'pvc', level: 1, modeSel: 1,
  stageIdx: 0,
  roster: [], sprites: {},
  cursor: [0, 1], picks: [null, null], selPhase: 0,
  game: null, brains: [null, null], tut: null, online: null,
  keys: {}, paused: false,
  canvas: null, ctx: null,
};

const KEYMAP_P1 = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', attack: 'KeyF', skill: 'KeyG', dash: 'KeyE' };
const KEYMAP_P2 = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'Period', skill: 'Slash', dash: 'Comma' };

function bootGame() {
  App.canvas = document.getElementById('game');
  App.ctx = App.canvas.getContext('2d');
  App.ctx.imageSmoothingEnabled = false;
  App.roster = orderedRoster();
  // real-photo pixelated heads/portraits (js/portraits.js); anime busts as fallback
  for (const spec of App.roster) {
    try {
      const sp = bakeFighterSprites(spec.appearance, 2, true);
      const ph = (typeof PORTRAITS !== 'undefined') && PORTRAITS[spec.id];
      if (ph && typeof Image !== 'undefined') {
        const mk = (url) => { const img = new Image(); img.src = url; return img; };
        sp.head = mk(ph.head);
        sp.port48 = mk(ph.port48); sp.port68 = mk(ph.port68);
        sp.port72 = mk(ph.port72);
        sp.port192 = mk(ph.port72); // placeholder until portraits192.js lazy-loads
      } else {
        sp.head = Anime.bake(spec.id, 'head', 40);
        sp.port48 = Anime.bake(spec.id, 'bust', 48);
        sp.port68 = Anime.bake(spec.id, 'bust', 68);
        sp.port72 = Anime.bake(spec.id, 'bust', 72);
        sp.port192 = Anime.bake(spec.id, 'bust', 192);
      }
      App.sprites[spec.id] = sp;
    } catch (e) { console.error('sprite bake failed', spec.id, e); }
  }
  // lazily swap in the sharp 192px portraits (kept out of the boot critical path)
  if (typeof PORTRAITS !== 'undefined' && typeof Image !== 'undefined' && document.createElement) {
    const s = document.createElement('script');
    s.src = 'js/portraits192.js';
    s.onload = () => {
      if (typeof PORTRAITS192 === 'undefined') return;
      for (const id in PORTRAITS192) {
        const sp = App.sprites[id];
        if (sp) { const img = new Image(); img.src = PORTRAITS192[id]; sp.port192 = img; }
      }
    };
    (document.head || document.body || document.documentElement).appendChild(s);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', e => { App.keys[e.code] = false; });
  window.addEventListener('mousedown', () => Sfx.unlock());
  // touch buttons manage their own release; a mid-touch blur wipe would drop a held direction
  window.addEventListener('blur', () => { if (typeof TouchCtl === 'undefined' || !TouchCtl.enabled) App.keys = {}; });
  requestAnimationFrame(frame);
}

function startMatch() {
  const specA = App.roster[App.picks[0]], specB = App.roster[App.picks[1]];
  const stage = STAGES[App.stageIdx];
  const gopts = {};
  if (App.mode === 'net') gopts.rng = makeRng(Net.seed);
  App.game = new Game(stage, specA, specB, App.sprites[specA.id], App.sprites[specB.id], gopts);
  App.game.startRound();
  App.brains = [null, null];
  if (App.mode === 'pvc') App.brains[1] = new CpuBrain(App.game.f[1], App.game, App.level);
  if (App.mode === 'cvc') { App.brains[0] = new CpuBrain(App.game.f[0], App.game, App.level); App.brains[1] = new CpuBrain(App.game.f[1], App.game, App.level); }
  App.tut = null;
  if (App.mode === 'tut') {
    App.brains = [null, { tick() {
      const c = App.game.f[1].ctrl;
      c.left = c.right = c.up = c.down = c.attack = c.skill = c.dash = false;
      c.latch && c.latch();
    } }];
    App.tut = new Tutorial(App.game);
  }
  App.state = 'fight'; App.paused = false;
}

function onKeyDown(e) {
  const k = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab', 'Slash', 'Period', 'Comma'].includes(k)) e.preventDefault();
  if (e.repeat) { App.keys[k] = true; return; }
  App.keys[k] = true;
  Sfx.unlock();

  // mute hotkey — but 'M' is a valid room-code character, so let it through there
  if (k === 'KeyM' && !(App.state === 'online' && App.online && App.online.phase === 'enter')) { Sfx.muted = !Sfx.muted; return; }

  switch (App.state) {
    case 'title':
      if (k === 'Enter' || k === 'Space') { App.state = 'mode'; Sfx.play('select'); }
      break;
    case 'mode':
      if (k === 'ArrowUp' || k === 'KeyW') { App.modeSel = (App.modeSel + 4) % 5; Sfx.play('menu'); }
      if (k === 'ArrowDown' || k === 'KeyS') { App.modeSel = (App.modeSel + 1) % 5; Sfx.play('menu'); }
      if (k === 'ArrowLeft' || k === 'KeyA') { App.level = Math.max(0, App.level - 1); Sfx.play('menu'); }
      if (k === 'ArrowRight' || k === 'KeyD') { App.level = Math.min(2, App.level + 1); Sfx.play('menu'); }
      if (k === 'Enter' || k === 'Space') {
        App.mode = ['pvp', 'pvc', 'cvc', 'net', 'tut'][App.modeSel];
        if (App.mode === 'net') {
          App.online = { phase: 'menu', sel: 0, code: '', err: '' };
          App.state = 'online';
        } else {
          App.state = 'select'; App.selPhase = 0; App.picks = [null, null];
        }
        Sfx.play('select');
      }
      if (k === 'Escape') App.state = 'title';
      break;
    case 'select': selectKey(k); break;
    case 'online': onlineKey(k); break;
    case 'fight':
      if (App.mode === 'net') {
        if (k === 'Escape') Net.leave();
        break;
      }
      if (k === 'KeyP') { App.paused = !App.paused; Sfx.play('menu'); }
      if (App.tut && App.tut.finished && (k === 'Enter' || k === 'Space')) {
        App.tut = null; App.game = null; App.state = 'mode'; Sfx.play('select'); break;
      }
      if (k === 'Escape') { App.tut = null; App.state = 'select'; App.picks = [null, null]; App.selPhase = 0; App.game = null; }
      break;
    case 'result':
      if (App.mode === 'net') {
        if (k === 'Enter') Net.ready();
        if (k === 'Escape') Net.leave();
        break;
      }
      if (k === 'Enter') { startMatch(); }
      if (k === 'Backspace') { App.state = 'select'; App.picks = [null, null]; App.selPhase = 0; }
      if (k === 'Escape') { App.state = 'title'; }
      break;
  }
}

function selectKey(k) {
  const n = App.roster.length;
  const move = (ci, dx, dy) => {
    let c = App.cursor[ci];
    const col = c % GRID_COLS, row = Math.floor(c / GRID_COLS);
    const rows = Math.ceil(n / GRID_COLS);
    let nc = clamp(col + dx, 0, GRID_COLS - 1), nr = (row + dy + rows) % rows;
    let idx = nr * GRID_COLS + nc;
    if (idx >= n) idx = n - 1;
    App.cursor[ci] = idx; Sfx.play('menu');
  };
  const confirm = (ci) => {
    App.picks[App.selPhase] = App.cursor[ci];
    Sfx.play('select');
    if (App.selPhase === 0) {
      if (App.mode === 'tut') {
        const dummyId = App.roster[App.picks[0]].id === 'guanya' ? 'chaoyi' : 'guanya';
        App.picks[1] = App.roster.findIndex(r => r.id === dummyId);
        startMatch();
        return;
      }
      App.selPhase = 1;
      if (App.mode !== 'pvp') App.cursor[0] = (App.cursor[0] + 1) % n;
    } else {
      // random stage if never touched? keep current
      startMatch();
    }
  };
  if (App.mode === 'net') {
    if (k === 'Escape') { Net.leave(); return; }
    if (Net.localPick !== null) return; // locked in — waiting for opponent
    if (k === 'Tab') {
      if (Net.role === 'host') { App.stageIdx = (App.stageIdx + 1) % STAGES.length; Sfx.play('menu'); }
      return;
    }
    if (k === 'KeyR') { App.cursor[0] = Math.floor(Math.random() * n); Sfx.play('menu'); return; }
    if (k === KEYMAP_P1.left) move(0, -1, 0);
    if (k === KEYMAP_P1.right) move(0, 1, 0);
    if (k === KEYMAP_P1.up) move(0, 0, -1);
    if (k === KEYMAP_P1.down) move(0, 0, 1);
    if (k === KEYMAP_P1.attack || k === 'Enter') {
      App.picks[Net.localIdx()] = App.cursor[0];
      Net.pickConfirm(App.cursor[0]);
    }
    return;
  }
  if (k === 'Tab') { App.stageIdx = (App.stageIdx + 1) % STAGES.length; Sfx.play('menu'); return; }
  if (k === 'KeyR') {
    App.cursor[App.selPhase === 0 ? 0 : (App.mode === 'pvp' ? 1 : 0)] = Math.floor(Math.random() * n);
    Sfx.play('menu'); return;
  }
  if (k === 'Escape') {
    if (App.selPhase === 1) { App.selPhase = 0; App.picks = [null, null]; }
    else App.state = 'mode';
    return;
  }
  // P1 cursor (also used for CPU pick phase)
  const p1turn = App.selPhase === 0 || App.mode !== 'pvp';
  if (p1turn) {
    if (k === KEYMAP_P1.left) move(0, -1, 0);
    if (k === KEYMAP_P1.right) move(0, 1, 0);
    if (k === KEYMAP_P1.up) move(0, 0, -1);
    if (k === KEYMAP_P1.down) move(0, 0, 1);
    if (k === KEYMAP_P1.attack || k === 'Enter') confirm(0);
  } else {
    if (k === KEYMAP_P2.left) move(1, -1, 0);
    if (k === KEYMAP_P2.right) move(1, 1, 0);
    if (k === KEYMAP_P2.up) move(1, 0, -1);
    if (k === KEYMAP_P2.down) move(1, 0, 1);
    if (k === KEYMAP_P2.attack || k === 'Enter') confirm(1);
  }
}

function onlineKey(k) {
  const o = App.online;
  if (!o) { App.state = 'mode'; return; }
  if (k === 'Escape') {
    Net.teardown(false);
    if (o.phase === 'menu') { App.state = 'mode'; App.online = null; }
    else { o.phase = 'menu'; o.code = ''; o.err = ''; }
    Sfx.play('menu');
    return;
  }
  if (o.phase === 'menu') {
    if (k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowDown' || k === 'KeyS') { o.sel = 1 - o.sel; Sfx.play('menu'); }
    if (k === 'Enter' || k === 'Space') {
      if (typeof Peer === 'undefined') { o.err = '联网组件未加载(请通过网页访问)'; return; }
      o.err = '';
      if (o.sel === 0) { o.phase = 'host'; Net.host(); }
      else { o.phase = 'enter'; o.code = ''; }
      Sfx.play('select');
    }
  } else if (o.phase === 'enter') {
    if (k === 'Backspace') { o.code = o.code.slice(0, -1); return; }
    if (k === 'Enter' && o.code.length === 4) { o.phase = 'join'; Net.join(o.code); Sfx.play('select'); return; }
    let ch = '';
    if (k.length === 4 && k.slice(0, 3) === 'Key') ch = k.slice(3);
    else if (k.length === 6 && k.slice(0, 5) === 'Digit') ch = k.slice(5);
    if (ch && NET_ALPHABET.indexOf(ch) >= 0 && o.code.length < 4) { o.code += ch; Sfx.play('menu'); }
  }
}

function readPlayerInput(fighter, map) {
  const c = fighter.ctrl;
  c.left = !!App.keys[map.left];
  c.right = !!App.keys[map.right];
  c.up = !!App.keys[map.up];
  c.down = !!App.keys[map.down];
  c.attack = !!App.keys[map.attack];
  c.skill = !!App.keys[map.skill];
  c.dash = !!App.keys[map.dash];
}

let _last = 0, _acc = 0;
const STEP = 1 / 60;

function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  let dt = Math.min(0.1, now - (_last || now));
  _last = now;
  App.t += dt;
  if (typeof Net !== 'undefined' && Net.toastT > 0) Net.toastT -= dt;

  if (App.state === 'fight' && App.game && !App.paused) {
    _acc += dt;
    let steps = 0;
    while (_acc >= STEP && steps < 4) {
      stepGame(STEP);
      _acc -= STEP; steps++;
    }
  }
  render();
}

function stepGame(dt) {
  const g = App.game;
  if (!g) return; // net teardown (desync/leave) can null the game mid catch-up loop
  if (g.matchOver) { if (App.state === 'fight') App.state = 'result'; return; }
  if (App.mode === 'net') {
    Net.fightStep();
    if (g.matchOver && App.state === 'fight') App.state = 'result';
    return;
  }
  // inputs
  if (App.brains[0]) App.brains[0].tick(dt); else readPlayerInput(g.f[0], KEYMAP_P1);
  if (App.brains[1]) App.brains[1].tick(dt); else readPlayerInput(g.f[1], App.mode === 'pvp' ? KEYMAP_P2 : KEYMAP_P2);
  g.update(dt);
  if (App.tut) App.tut.tick(dt);
  if (g.matchOver && App.state === 'fight') {
    App.state = 'result';
  }
}

function render() {
  const ctx = App.ctx;
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  switch (App.state) {
    case 'title': drawTitle(ctx, App.t, App.roster, App.sprites); break;
    case 'mode': drawModeMenu(ctx, App.t, App.modeSel, App.level); break;
    case 'select': drawSelect(ctx, App.t, App); break;
    case 'online': drawOnline(ctx, App.t, App); break;
    case 'fight':
      App.game.draw(ctx);
      drawHud(ctx, App.game, App);
      if (App.mode === 'net') drawNetFight(ctx, App);
      if (App.tut) drawTutorial(ctx, App.tut);
      if (App.paused) drawPause(ctx);
      break;
    case 'result':
      App.game.draw(ctx);
      drawResult(ctx, App.t, App);
      break;
  }
  if (typeof Net !== 'undefined' && Net.toastT > 0) drawNetToast(ctx, Net);
  // scanline overlay
  ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = '#000';
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  ctx.restore();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootGame);
  else bootGame();
}
