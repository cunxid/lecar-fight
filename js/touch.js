// LeCAR FIGHT — touch controls (phones/tablets). Desktop & headless unaffected.
'use strict';

const TouchCtl = {
  enabled: false,
  _groups: {},

  // ---- pure mapping helpers (jsc-testable) ----
  // character-select grid cell under canvas point, or -1
  cellAt(x, y, n) {
    const col = Math.floor((x - 54) / 126), row = Math.floor((y - 60) / 108);
    if (col < 0 || col >= GRID_COLS || row < 0) return -1;
    if (x - 54 - col * 126 > 112 || y - 60 - row * 108 > 92) return -1;
    const idx = row * GRID_COLS + col;
    return idx < n ? idx : -1;
  },
  // mode-menu row under canvas point, or -1; -2 = difficulty-left, -3 = difficulty-right
  modeRowAt(x, y) {
    if (y >= 434 && y <= 464) return x < W / 2 ? -2 : -3;
    for (let i = 0; i < 4; i++) {
      const ry = 200 + i * 70;
      if (x >= W / 2 - 220 && x <= W / 2 + 220 && y >= ry - 34 && y <= ry + 22) return i;
    }
    return -1;
  },

  init() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const touchable = ('ontouchstart' in window) || ((nav.maxTouchPoints | 0) > 0);
    if (!touchable || !document.createElement || !document.getElementById) return;
    const wrap = document.getElementById('wrap');
    if (!wrap || !wrap.appendChild) return;
    // touchscreen laptops pass the capability gate; only show overlays after a real touch
    this._seenTouch = false;
    window.addEventListener('touchstart', () => { this._seenTouch = true; }, { once: true, passive: true });
    window.addEventListener('touchend', () => Sfx.unlock(), { passive: true });
    try { this._build(wrap); } catch (e) { return; }
    this.enabled = true;
  },

  // synthetic key: dispatch synchronously, then release immediately so the
  // code never stays latched in App.keys (no keyup will ever follow)
  _key(code) { onKeyDown({ code, repeat: false, preventDefault() {} }); App.keys[code] = false; },

  _build(wrap) {
    const mk = (cls, text, parent) => {
      const el = document.createElement('div');
      el.className = cls;
      if (text) el.textContent = text;
      (parent || wrap).appendChild(el);
      return el;
    };
    const press = (el, code) => {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); Sfx.unlock(); App.keys[code] = true; }, { passive: false });
      const up = (e) => { e.preventDefault(); App.keys[code] = false; };
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
    };
    const tap = (el, fn) => {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); Sfx.unlock(); fn(); }, { passive: false });
    };

    // --- fight: movement pad (3 zones, slideable) ---
    const pad = mk('tc tc-pad', '');
    mk('tc-zone tc-zl', '◀', pad); mk('tc-zone tc-zm', '▼', pad); mk('tc-zone tc-zr', '▶', pad);
    const updMove = (e) => {
      e.preventDefault(); Sfx.unlock();
      App.keys.KeyA = App.keys.KeyD = App.keys.KeyS = false;
      const r = pad.getBoundingClientRect();
      for (let i = 0; i < e.targetTouches.length; i++) {
        const fx = (e.targetTouches[i].clientX - r.left) / r.width;
        if (fx < 0.38) App.keys.KeyA = true;
        else if (fx > 0.62) App.keys.KeyD = true;
        else App.keys.KeyS = true;
      }
    };
    for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
      pad.addEventListener(ev, updMove, { passive: false });

    // --- fight: action buttons ---
    const atk = mk('tc tcb tc-atk', '拳'); press(atk, 'KeyF');
    const jmp = mk('tc tcb tc-jmp', '跳'); press(jmp, 'KeyW');
    const skl = mk('tc tcb tc-skl', '技'); press(skl, 'KeyG');
    const dsh = mk('tc tcb tc-dsh', '冲'); press(dsh, 'KeyE');
    const pauseBtn = mk('tc tcb tc-pause', '⏸');
    tap(pauseBtn, () => this._key('KeyP'));

    // --- contextual bars ---
    const bar = (name) => { const b = mk('tc tcbar tcbar-' + name, ''); return b; };
    const rbtn = (parent, label, fn) => { const el = mk('tcr', label, parent); tap(el, fn); return el; };

    const modeBar = bar('mode');
    rbtn(modeBar, '返回', () => this._key('Escape'));

    const selBar = bar('select');
    rbtn(selBar, '随机', () => this._key('KeyR'));
    rbtn(selBar, '换场地', () => this._key('Tab'));
    rbtn(selBar, '返回', () => this._key('Escape'));

    const resBar = bar('result');
    rbtn(resBar, '再战', () => this._key('Enter'));
    rbtn(resBar, '重选角色', () => this._key('Backspace'));
    rbtn(resBar, '主菜单', () => this._key('Escape'));

    const pauseBar = bar('pause');
    rbtn(pauseBar, '继续', () => this._key('KeyP'));
    rbtn(pauseBar, '退出对局', () => { this._key('Escape'); });

    const tutBar = bar('tut');
    rbtn(tutBar, '返回菜单', () => this._key('Enter'));

    this._groups = {
      pauseBtn, modeBar, selBar, resBar, pauseBar, tutBar,
      fightEls: [pad, atk, jmp, skl, dsh],
    };

    // --- canvas taps for menus ---
    const cv = document.getElementById('game');
    cv.addEventListener('touchstart', (e) => {
      e.preventDefault(); Sfx.unlock();
      const t = e.changedTouches[0];
      const r = cv.getBoundingClientRect();
      const x = (t.clientX - r.left) * W / r.width, y = (t.clientY - r.top) * H / r.height;
      this._canvasTap(x, y);
    }, { passive: false });

    // --- visibility driven by App.state ---
    const show = (el, on) => { el.style.display = on ? (el.className.indexOf('tc-pad') >= 0 ? 'block' : 'flex') : 'none'; };
    let wasFighting = false;
    setInterval(() => {
      const st = this._seenTouch ? App.state : '';
      const fighting = st === 'fight' && !App.paused && App.mode !== 'cvc' && !(App.tut && App.tut.finished);
      for (const el of this._groups.fightEls) show(el, fighting);
      show(this._groups.pauseBtn, st === 'fight' && !App.paused);
      show(this._groups.pauseBar, st === 'fight' && App.paused);
      show(this._groups.tutBar, st === 'fight' && App.tut && App.tut.finished);
      show(this._groups.modeBar, st === 'mode');
      show(this._groups.selBar, st === 'select');
      show(this._groups.resBar, st === 'result');
      // pads hidden mid-touch can miss their touchend — never leave keys stuck
      if (wasFighting && !fighting) {
        for (const k of ['KeyA', 'KeyD', 'KeyS', 'KeyW', 'KeyF', 'KeyG', 'KeyE']) App.keys[k] = false;
      }
      wasFighting = fighting;
    }, 120);
  },

  _canvasTap(x, y) {
    switch (App.state) {
      case 'title': this._key('Enter'); break;
      case 'mode': {
        const row = TouchCtl.modeRowAt(x, y);
        if (row === -2) this._key('ArrowLeft');
        else if (row === -3) this._key('ArrowRight');
        else if (row >= 0) {
          if (App.modeSel === row) this._key('Enter');
          else { App.modeSel = row; Sfx.play('menu'); }
        }
        break;
      }
      case 'select': {
        const idx = TouchCtl.cellAt(x, y, App.roster.length);
        if (idx < 0) break;
        const ci = App.selPhase === 0 ? 0 : (App.mode === 'pvp' ? 1 : 0);
        if (App.cursor[ci] === idx) {
          this._key(App.selPhase === 1 && App.mode === 'pvp' ? 'Period' : 'KeyF');
        } else {
          App.cursor[ci] = idx; Sfx.play('menu');
        }
        break;
      }
      case 'fight':
        if (App.paused) this._key('KeyP');
        else if (App.tut && App.tut.finished) this._key('Enter');
        break;
    }
  },
};

if (typeof window !== 'undefined') {
  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => TouchCtl.init());
  } else {
    try { TouchCtl.init(); } catch (e) {}
  }
}
