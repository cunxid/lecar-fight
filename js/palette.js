// LeCAR FIGHT — palette & color helpers (classic script, no modules)
'use strict';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

function hexToRgb(hex) {
  if (!hex) return [0, 0, 0];
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}
function shade(hex, f) { // f<0 darken, f>0 lighten
  const [r, g, b] = hexToRgb(hex);
  if (f >= 0) return rgbToHex(lerp(r, 255, f), lerp(g, 255, f), lerp(b, 255, f));
  return rgbToHex(r * (1 + f), g * (1 + f), b * (1 + f));
}
function withAlpha(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

const PAL = {
  ink: '#16141f',
  white: '#f4f0e8',
  ui: '#ffd866',
  uiDim: '#a08a4a',
  hpGreen: '#58d858',
  hpYellow: '#e8c840',
  hpRed: '#e04848',
  shadow: 'rgba(10,8,16,0.35)',
  outline: '#1a1724',
};
