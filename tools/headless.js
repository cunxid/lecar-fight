// jsc headless shims: fake DOM/canvas/audio so game scripts load & run logic-only.
'use strict';

var __HEADLESS_CANVAS__ = true;
var __ERRORS__ = [];

// universal chainable proxy for 2d context
function makeFakeCtx() {
  const fn = function () { return ctxProxy; };
  const specials = {
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    getImageData: () => ({ data: new Uint8Array(4) }),
  };
  const target = {};
  const ctxProxy = new Proxy(target, {
    get(t, prop) {
      if (prop in specials) return specials[prop];
      if (prop in t) return t[prop];
      return fn;
    },
    set(t, prop, v) { t[prop] = v; return true; },
  });
  return ctxProxy;
}

var document = {
  createElement(tag) {
    return { width: 0, height: 0, tag, getContext: () => makeFakeCtx() };
  },
  addEventListener() {},
  readyState: 'complete',
  // deliberately NO getElementById → game.js bootGame() is skipped
};
var window = { addEventListener() {} };
var console = {
  log: (...a) => print('[log] ' + a.join(' ')),
  warn: (...a) => print('[warn] ' + a.join(' ')),
  error: (...a) => { __ERRORS__.push(a.join(' ')); print('[ERROR] ' + a.join(' ')); },
};
function requestAnimationFrame() {}
function setInterval() { return 0; }
function setTimeout() { return 0; }
function clearTimeout() {}
function clearInterval() {}
