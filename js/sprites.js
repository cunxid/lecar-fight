// LeCAR FIGHT — parameterized pixel-art generator (classic script)
// Builds every fighter's frames + portrait from an appearance spec, so all 21
// characters share one consistent template while keeping individual likeness.
'use strict';

const SPR_W = 26, SPR_H = 34;

// ---------------------------------------------------------------- grid ------
function Grid(w, h) {
  this.w = w; this.h = h;
  this.d = new Array(w * h).fill(null);
}
Grid.prototype.set = function (x, y, c) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
  this.d[y * this.w + x] = c;
};
Grid.prototype.get = function (x, y) {
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
  return this.d[y * this.w + x];
};
Grid.prototype.rect = function (x0, y0, x1, y1, c) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
};
Grid.prototype.hline = function (x0, x1, y, c) { this.rect(x0, y, x1, y, c); };
Grid.prototype.vline = function (x, y0, y1, c) { this.rect(x, y0, x, y1, c); };
Grid.prototype.px = function (pairs, c) { for (const [x, y] of pairs) this.set(x, y, c); };

function outlinePass(g, color) {
  const out = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (g.get(x, y)) continue;
    if (g.get(x + 1, y) || g.get(x - 1, y) || g.get(x, y + 1) || g.get(x, y - 1)) out.push([x, y]);
  }
  for (const [x, y] of out) g.set(x, y, color);
}

function transposeGrid(g) { // used for KO (lying down)
  const t = new Grid(g.h, g.w);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) t.set(g.h - 1 - y, x, g.get(x, y));
  return t;
}

function gridToCanvas(g, scale) {
  scale = scale || 1;
  const cv = document.createElement('canvas');
  cv.width = g.w * scale; cv.height = g.h * scale;
  const c = cv.getContext('2d');
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const col = g.get(x, y);
    if (col) { c.fillStyle = col; c.fillRect(x * scale, y * scale, scale, scale); }
  }
  return cv;
}

// ------------------------------------------------------------ body layout ---
// Facing RIGHT. Head: skull y2..12 x7..18, eyes y8, torso y15..24 x8..17,
// legs y25..30, shoes y31..32, ground y33.

function drawLegs(g, app, mode, pants, shoe) {
  const skin = app.skin;
  const L = { x: 10, fx: 0 }, R = { x: 14, fx: 0 };
  let bob = 0;
  if (mode === 'runA') { L.fx = 2; R.fx = -2; }
  else if (mode === 'runC') { L.fx = -2; R.fx = 2; }
  else if (mode === 'runB' || mode === 'runD') bob = 1;
  if (mode === 'air') {
    g.rect(9, 25, 11, 27, pants); g.rect(13, 25, 15, 27, pants);
    g.rect(10, 28, 12, 29, pants); g.rect(14, 28, 16, 29, pants);
    g.rect(10, 30, 12, 31, shoe); g.rect(14, 30, 16, 31, shoe);
    return;
  }
  for (const leg of [L, R]) {
    const x = leg.x + (leg.fx > 0 ? 1 : 0);
    g.rect(leg.x, 25 + bob, leg.x + 2, 30, pants);
    if (leg.fx) { // forward/back lean
      g.rect(leg.x + leg.fx, 28, leg.x + 2 + leg.fx, 30, pants);
      g.rect(leg.x + leg.fx, 31, leg.x + 3 + leg.fx, 32, shoe);
    } else {
      g.rect(leg.x, 31, leg.x + 3, 32, shoe);
    }
  }
}

function topColors(app) {
  const t = app.top || {};
  return { c: t.color || '#555a66', c2: t.color2 || shade(t.color || '#555a66', 0.35), g: t.graphic || '#20242c' };
}

function drawTorso(g, app) {
  const { c, c2, g: gc } = topColors(app);
  const style = (app.top && app.top.style) || 'tee';
  const skin = app.skin;
  const dark = shade(c, -0.3);
  const bulky = (style === 'hoodie' || style === 'windbreaker' || style === 'zipJacket');
  const x0 = bulky ? 7 : 8, x1 = bulky ? 18 : 17;
  g.rect(x0, 15, x1, 24, c);
  g.vline(x0, 16, 24, dark); // left shading
  // neck
  g.rect(11, 13, 14, 14, skin);
  switch (style) {
    case 'tee': case 'blackShirt':
      g.hline(10, 15, 15, dark); break;
    case 'graphicTee':
      g.hline(10, 15, 15, dark);
      g.rect(11, 18, 14, 20, gc); g.px([[12, 17], [13, 21]], gc); break;
    case 'stripedTee':
      g.hline(10, 15, 15, dark);
      for (let y = 17; y <= 24; y += 3) g.hline(x0, x1, y, c2); break;
    case 'polo':
      g.px([[9, 15], [10, 16], [16, 15], [15, 16]], c2);
      g.vline(12, 16, 18, dark); g.px([[13, 16], [13, 18]], gc); break;
    case 'hoodie':
      g.rect(9, 13, 16, 14, c); // hood bunched around neck
      g.rect(11, 13, 14, 13, dark);
      g.px([[11, 17], [14, 17]], '#e8e8e8'); // drawstrings
      g.vline(11, 18, 19, '#e8e8e8'); g.vline(14, 18, 19, '#e8e8e8');
      g.hline(9, 16, 22, dark); g.rect(8, 22, 9, 24, dark); g.rect(16, 22, 17, 24, dark); // pocket
      break;
    case 'zipJacket':
      g.vline(12, 15, 24, c2); g.px([[12, 15]], '#ddd');
      g.hline(10, 15, 15, dark); break;
    case 'windbreaker':
      g.rect(9, 13, 16, 14, c2);
      g.vline(12, 15, 24, c2);
      g.px([[x0, 18], [x0 + 1, 19], [x0 + 2, 20]], c2); break;
    case 'blazer': {
      const inner = app.top.color2 || '#e8e4da';
      g.rect(11, 15, 14, 20, inner); // inner shirt
      g.px([[12, 15], [13, 16], [12, 17], [13, 18]], shade(inner, -0.2));
      // lapels
      g.px([[10, 15], [11, 16], [11, 17], [12, 19], [15, 15], [14, 16], [14, 17], [13, 19]], dark);
      g.px([[12, 21]], '#c8b060'); break;
    }
    case 'suitTie': {
      g.rect(11, 15, 14, 19, '#f0efe8'); // shirt
      g.vline(12, 15, 19, app.top.color2 || '#28406e'); g.rect(12, 15, 13, 16, app.top.color2 || '#28406e'); // tie
      g.px([[10, 15], [11, 16], [11, 17], [15, 15], [14, 16], [14, 17]], dark); break;
    }
    case 'stripedSweater':
      g.px([[10, 15], [11, 16], [15, 15], [14, 16]], c2); // sailor V
      for (let y = 18; y <= 24; y += 2) g.hline(x0, x1, y, c2); break;
    case 'crochet':
      for (let y = 16; y <= 24; y++) for (let x = x0; x <= x1; x++)
        if ((x + y) % 3 === 0) g.set(x, y, c2);
      g.hline(10, 15, 15, c2); break;
  }
}

function drawArm(g, app, side, pose) {
  // side: 'L' (back, x~6) | 'R' (front, x~18); facing right
  const { c } = topColors(app);
  const style = (app.top && app.top.style) || 'tee';
  const skin = app.skin;
  const longSleeve = ['hoodie', 'zipJacket', 'blazer', 'suitTie', 'stripedSweater', 'windbreaker', 'crochet'].includes(style);
  const sleeve = longSleeve ? c : c;
  const xBase = side === 'L' ? 6 : 18;
  const dark = shade(c, side === 'L' ? -0.35 : -0.1);
  switch (pose) {
    case 'down':
      g.rect(xBase, 15, xBase + 1, longSleeve ? 20 : 18, dark);
      g.rect(xBase, longSleeve ? 21 : 19, xBase + 1, 22, skin);
      break;
    case 'swingF': // toward facing
      g.rect(xBase + (side === 'L' ? 1 : 1), 15, xBase + 2, longSleeve ? 19 : 17, dark);
      g.rect(xBase + 2, longSleeve ? 20 : 18, xBase + 3, 21, skin);
      break;
    case 'swingB':
      g.rect(xBase - 1, 15, xBase, longSleeve ? 19 : 17, dark);
      g.rect(xBase - 2, longSleeve ? 20 : 18, xBase - 1, 21, skin);
      break;
    case 'punch': // horizontal strike (front arm)
      g.rect(xBase, 15, xBase + 1, 17, dark);
      g.rect(xBase + 1, 16, 24, 17, sleeve);
      g.rect(23, 15, 24, 17, skin);
      break;
    case 'windup':
      g.rect(xBase - 1, 14, xBase + 1, 17, dark);
      g.rect(xBase - 2, 15, xBase - 1, 16, skin);
      break;
    case 'cast': // both arms forward-up
      g.rect(xBase, 13, xBase + 1, 15, dark);
      g.rect(xBase + 1, 12, xBase + 3, 13, sleeve);
      g.rect(xBase + 3, 11, xBase + 4, 12, skin);
      break;
    case 'up':
      g.rect(xBase, 10, xBase + 1, 15, dark);
      g.rect(xBase, 8, xBase + 1, 9, skin);
      break;
    case 'flail':
      g.rect(xBase - 1, 13, xBase, 16, dark);
      g.rect(xBase - 2, 12, xBase - 1, 13, skin);
      break;
  }
}

// ------------------------------------------------------------------ head ----
function drawHeadBase(g, app) {
  const skin = app.skin;
  g.rect(7, 3, 18, 12, skin);
  g.px([[7, 3], [18, 3], [7, 12], [18, 12]], null); // soften corners
  g.set(7, 3, null); g.set(18, 3, null);
  // ears
  g.rect(6, 8, 6, 10, skin); g.rect(19, 8, 19, 10, skin);
  g.px([[6, 9], [19, 9]], shade(skin, -0.18));
  // chin shade
  g.hline(10, 15, 12, shade(skin, -0.1));
}

function drawFace(g, app, face) {
  const dark = '#2a2228';
  const browC = (app.hair && app.hair.color) || '#222';
  const browY = 6, thick = app.brows === 'thick';
  const mouthC = '#9c5a50';
  // brows
  if (face !== 'ko') {
    g.hline(9, 11, browY, browC); g.hline(14, 16, browY, browC);
    if (thick) { g.hline(9, 11, browY + 1, browC); g.hline(14, 16, browY + 1, browC); }
    if (face === 'grit' || face === 'hit') { g.px([[11, browY + 1], [14, browY + 1]], browC); }
  }
  // eyes
  if (face === 'ko') {
    g.px([[9, 8], [11, 8], [10, 9], [9, 10], [11, 10]], dark);
    g.px([[14, 8], [16, 8], [15, 9], [14, 10], [16, 10]], dark);
  } else if (face === 'happy') {
    g.px([[9, 8], [10, 7], [11, 8], [14, 8], [15, 7], [16, 8]], dark);
  } else if (face === 'hit') {
    g.px([[9, 8], [11, 8], [14, 8], [16, 8], [10, 9], [15, 9]], dark);
  } else if (face === 'grit') {
    g.hline(9, 11, 8, dark); g.hline(14, 16, 8, dark);
  } else {
    g.rect(9, 8, 10, 9, dark); g.rect(14, 8, 15, 9, dark);
    g.px([[10, 8], [15, 8]], '#555');
  }
  // mouth
  if (face === 'happy') { g.hline(11, 14, 11, mouthC); g.px([[10, 10], [15, 10]], mouthC); }
  else if (face === 'grit') g.hline(11, 14, 11, '#703830');
  else if (face === 'hit' || face === 'ko') g.rect(12, 10, 13, 11, '#703830');
  else g.hline(12, 13, 11, mouthC);
  if (app.facialHair === 'mustache') {
    g.hline(10, 15, 10, (app.hair && app.hair.color) || '#222');
    g.px([[10, 10], [15, 10]], shade((app.hair && app.hair.color) || '#222', -0.2));
  }
}

function drawGlasses(g, app) {
  const t = app.glasses && app.glasses.type;
  if (!t || t === 'none') return;
  const c = (app.glasses && app.glasses.color) || '#20202a';
  const lensY = 7;
  switch (t) {
    case 'roundThin':
      g.px([[9, 7], [11, 7], [8, 8], [12, 8], [9, 9], [10, 9], [11, 9], [14, 7], [16, 7], [13, 8], [17, 8], [14, 9], [15, 9], [16, 9]], c);
      g.px([[12, 8], [13, 8]], c); break;
    case 'roundDark':
      g.rect(9, 7, 11, 9, '#3a3a44'); g.rect(14, 7, 16, 9, '#3a3a44');
      g.px([[8, 8], [12, 8], [13, 8], [17, 8]], c);
      g.px([[9, 7], [14, 7]], '#585864'); break;
    case 'rect':
      g.rect(8, 7, 12, 7, c); g.rect(13, 7, 17, 7, c);
      g.px([[8, 8], [12, 8], [13, 8], [17, 8], [8, 9], [12, 9], [13, 9], [17, 9]], c);
      g.hline(9, 11, 9, c); g.hline(14, 16, 9, c); break;
    case 'rectDark':
      g.rect(8, 7, 12, 9, '#32323e'); g.rect(13, 7, 17, 9, '#32323e');
      g.hline(8, 17, 7, c); g.px([[9, 8], [14, 8]], '#50505e'); break;
    case 'browline':
      g.hline(8, 12, 7, c); g.hline(13, 17, 7, c);
      g.px([[8, 8], [12, 8], [13, 8], [17, 8]], '#777');
      g.hline(9, 11, 9, '#777'); g.hline(14, 16, 9, '#777'); break;
    case 'squareGradient':
      g.hline(8, 12, 7, c); g.hline(13, 17, 7, c);
      g.rect(8, 8, 12, 8, '#4a4a55'); g.rect(13, 8, 17, 8, '#4a4a55');
      g.hline(9, 11, 9, '#8a8a95'); g.hline(14, 16, 9, '#8a8a95'); break;
    case 'clearRound':
      g.px([[8, 7], [12, 7], [13, 7], [17, 7], [8, 9], [12, 9], [13, 9], [17, 9]], c);
      g.hline(9, 11, 6, c); g.hline(14, 16, 6, c);
      g.hline(9, 11, 10, c); g.hline(14, 16, 10, c);
      g.px([[8, 8], [12, 8], [13, 8], [17, 8]], c); break;
    case 'sunglassesRound':
      g.rect(9, 7, 11, 9, '#101014'); g.rect(14, 7, 16, 9, '#101014');
      g.px([[8, 8], [12, 7], [13, 7], [17, 8]], c);
      g.px([[10, 7], [15, 7]], '#44444e'); break;
  }
}

function drawHair(g, app) {
  const h = app.hair || {};
  const c = h.color || '#1c1a1e';
  const hl = h.highlight || shade(c, 0.22);
  const d = shade(c, -0.25);
  switch (h.style) {
    case 'shortSpiky':
      g.rect(7, 1, 18, 4, c);
      g.px([[8, 0], [11, 0], [14, 0], [17, 0], [6, 2], [19, 2]], c);
      g.rect(6, 3, 6, 7, c); g.rect(19, 3, 19, 7, c);
      g.px([[9, 1], [13, 1], [16, 1]], hl);
      g.px([[8, 4], [12, 4], [16, 4]], d); break;
    case 'shortNeat':
      g.rect(7, 1, 18, 4, c); g.px([[6, 2], [19, 2]], c);
      g.rect(6, 3, 6, 6, c); g.rect(19, 3, 19, 6, c);
      g.px([[8, 5], [9, 5], [15, 5], [16, 5], [17, 5]], c); // broken fringe
      g.hline(10, 14, 1, hl); break;
    case 'fringeStraight':
      g.rect(7, 1, 18, 5, c); g.px([[6, 2], [19, 2]], c);
      g.rect(6, 3, 6, 7, c); g.rect(19, 3, 19, 7, c);
      g.hline(7, 18, 5, c); g.px([[9, 2], [14, 2]], hl); break;
    case 'sideSwept':
      g.rect(7, 1, 18, 4, c);
      g.rect(7, 5, 12, 5, c); g.px([[13, 5], [7, 6], [8, 6]], c); // sweep to left-of-face
      g.rect(6, 2, 6, 7, c); g.rect(19, 2, 19, 6, c);
      g.px([[14, 1], [15, 2], [16, 1]], hl);
      g.px([[10, 5], [11, 5]], d); break;
    case 'curlyFluffy':
      g.rect(6, 0, 19, 5, c);
      g.px([[5, 1], [5, 3], [20, 1], [20, 3], [7, -0], [12, 0], [17, 0]], c);
      g.rect(5, 2, 6, 8, c); g.rect(19, 2, 20, 8, c);
      g.px([[8, 5], [11, 5], [14, 5], [17, 5], [6, 6], [19, 6]], c);
      g.px([[7, 1], [10, 0], [13, 1], [16, 0], [18, 2]], hl);
      g.px([[9, 4], [15, 4], [6, 4], [19, 4]], d); break;
    case 'bigCurly':
      g.rect(5, 0, 20, 6, c);
      g.rect(4, 2, 5, 11, c); g.rect(20, 2, 21, 11, c);
      g.px([[6, 7], [19, 7], [5, 12], [20, 12], [6, 0], [10, 0], [15, 0], [19, 0]], c);
      g.px([[6, 1], [9, 0], [12, 1], [15, 0], [18, 1], [4, 4], [21, 4], [4, 8], [21, 8]], hl);
      g.px([[7, 5], [12, 5], [17, 5], [5, 9], [20, 9]], d); break;
    case 'shoulderLength':
      g.rect(7, 1, 18, 4, c);
      g.rect(5, 3, 6, 16, c); g.rect(19, 3, 20, 16, c);
      g.px([[5, 17], [20, 17], [6, 17], [19, 17]], c);
      g.px([[8, 5], [9, 5], [16, 5], [17, 5]], c);
      g.hline(10, 14, 1, hl); g.px([[5, 10], [20, 10]], d); break;
    case 'longStraight':
      g.rect(7, 1, 18, 4, c);
      g.rect(5, 3, 6, 20, c); g.rect(19, 3, 20, 20, c);
      g.rect(6, 15, 7, 21, c); g.rect(18, 15, 19, 21, c);
      g.px([[8, 5], [16, 5], [17, 5]], c);
      g.hline(10, 14, 1, hl); g.px([[5, 12], [20, 12], [6, 18], [19, 18]], d); break;
    case 'updoBun':
      g.rect(7, 1, 18, 4, c);
      g.rect(14, 0, 18, 1, c); g.px([[15, -0], [16, 0], [17, 0]], c); // bun up-back
      g.rect(6, 3, 6, 8, c); g.rect(19, 3, 19, 7, c);
      g.px([[6, 9], [6, 10], [19, 8]], c); // loose strands
      g.px([[15, 1], [10, 1]], hl); break;
    case 'underHat':
      g.rect(6, 5, 6, 8, c); g.rect(19, 5, 19, 8, c);
      g.px([[7, 5], [18, 5], [7, 11], [18, 11]], c); break;
    default:
      g.rect(7, 1, 18, 4, c); g.rect(6, 3, 6, 6, c); g.rect(19, 3, 19, 6, c);
  }
}

function drawHairBack(g, app) { // behind torso, for long styles
  const h = app.hair || {};
  const c = shade(h.color || '#1c1a1e', -0.3);
  if (h.style === 'longStraight') { g.rect(7, 13, 8, 19, c); g.rect(17, 13, 18, 19, c); }
  if (h.style === 'shoulderLength') { g.rect(7, 13, 7, 15, c); g.rect(18, 13, 18, 15, c); }
  if (h.style === 'bigCurly') { g.rect(6, 12, 7, 14, c); g.rect(18, 12, 19, 14, c); }
}

function drawHat(g, app) {
  const t = app.hat && app.hat.type;
  if (!t || t === 'none') return;
  const c = (app.hat && app.hat.color) || '#14141c';
  const d = shade(c, -0.25), l = shade(c, 0.2);
  if (t === 'bucket') {
    g.rect(7, 0, 18, 3, c);
    g.rect(5, 4, 20, 5, c);
    g.px([[5, 6], [20, 6]], d);
    g.hline(7, 18, 3, d); g.hline(9, 16, 0, l);
  } else if (t === 'capNY') {
    g.rect(7, 1, 18, 4, c); g.px([[6, 3], [19, 3], [6, 4], [19, 4]], c);
    g.rect(16, 5, 22, 6, c); // brim to facing side
    g.hline(16, 22, 6, d);
    g.px([[11, 2], [12, 3], [13, 2]], '#f0f0f0'); // NY mark
  }
}

function drawAccessories(g, app, phase) {
  const list = app.accessories || [];
  for (const a of list) {
    switch (a) {
      case 'airpods': g.px([[6, 9], [19, 9]], '#f0f0f0'); g.px([[6, 10], [19, 10]], '#d8d8d8'); break;
      case 'earringsPearl': g.px([[6, 11], [19, 11]], '#f2ecdc'); break;
      case 'lanyard':
        g.px([[11, 15], [10, 16], [14, 15], [15, 16]], '#c03028');
        g.px([[12, 17], [13, 17]], '#c03028'); g.rect(12, 18, 13, 20, '#e8e4da'); break;
      case 'backpackStraps':
        g.vline(9, 15, 21, shade('#30343c', 0)); g.vline(16, 15, 21, '#30343c');
        g.px([[9, 17], [16, 17]], '#50555e'); break;
      case 'sunglassesOnHead':
        g.hline(9, 16, 2, '#101014'); g.px([[10, 3], [15, 3]], '#2a2a32'); break;
      case 'sunglassesOnCollar':
        g.px([[12, 16], [13, 16]], '#101014'); g.px([[12, 17], [13, 17]], '#2a2a32'); break;
      case 'necklace':
        g.px([[11, 15], [12, 16], [13, 16], [14, 15]], '#d8b868'); break;
      case 'redStrap':
        g.px([[10, 15], [11, 16], [12, 17], [13, 18], [14, 19]], '#c03028'); break;
    }
  }
}

// ------------------------------------------------------------- assembly -----
function buildFrame(app, pose, noHead) {
  const g = new Grid(SPR_W, SPR_H);
  const pants = app.pants || '#3a3f4c';
  const shoe = app.shoes || '#23252d';
  if (!noHead) drawHairBack(g, app);
  drawArm(g, app, 'L', pose.armL);
  drawLegs(g, app, pose.legMode, pants, shoe);
  drawTorso(g, app);
  drawAccessories(g, app);
  if (!noHead) {
    drawHeadBase(g, app);
    drawFace(g, app, pose.face);
    drawGlasses(g, app);
    drawHair(g, app);
    drawHat(g, app);
  }
  drawArm(g, app, 'R', pose.armR);
  if (pose.shiftY) { // vertical bob: shift whole grid down
    const s = new Grid(SPR_W, SPR_H);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) s.set(x, y + pose.shiftY, g.get(x, y));
    outlinePass(s, PAL.outline);
    return s;
  }
  outlinePass(g, PAL.outline);
  return g;
}

function buildPortrait(app) {
  // head-focused 32x32: render a head-only grid then 2x scale center-crop
  const g = new Grid(SPR_W, SPR_H);
  drawHeadBase(g, app);
  drawFace(g, app, 'idle');
  drawGlasses(g, app);
  drawHair(g, app);
  drawHat(g, app);
  const p = new Grid(32, 32);
  // source region x 4..21 (18 cols) y 0..13 (14 rows) → 2x = 36x28, crop 2 px each side
  for (let y = 0; y <= 13; y++) for (let x = 4; x <= 21; x++) {
    const col = g.get(x, y);
    if (!col) continue;
    const px = (x - 4) * 2 - 2, py = y * 2 + 1;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) p.set(px + dx, py + dy, col);
  }
  // shoulders
  const { c } = topColors(app);
  p.rect(2, 29, 29, 31, c);
  p.rect(10, 28, 21, 28, app.skin);
  outlinePass(p, PAL.outline);
  return p;
}

const FIGHTER_POSES = {
  idle0: { armL: 'down', armR: 'down', legMode: 'stand', face: 'idle' },
  idle1: { armL: 'down', armR: 'down', legMode: 'stand', face: 'idle', shiftY: 1 },
  runA: { armL: 'swingF', armR: 'swingB', legMode: 'runA', face: 'idle' },
  runB: { armL: 'down', armR: 'down', legMode: 'runB', face: 'idle' },
  runC: { armL: 'swingB', armR: 'swingF', legMode: 'runC', face: 'idle' },
  runD: { armL: 'down', armR: 'down', legMode: 'runD', face: 'idle' },
  jump: { armL: 'up', armR: 'up', legMode: 'air', face: 'idle' },
  fall: { armL: 'flail', armR: 'up', legMode: 'air', face: 'grit' },
  atk0: { armL: 'down', armR: 'windup', legMode: 'stand', face: 'grit' },
  atk1: { armL: 'swingB', armR: 'punch', legMode: 'runA', face: 'grit' },
  atk2: { armL: 'down', armR: 'punch', legMode: 'stand', face: 'grit' },
  cast0: { armL: 'cast', armR: 'cast', legMode: 'stand', face: 'grit' },
  cast1: { armL: 'cast', armR: 'up', legMode: 'stand', face: 'happy' },
  hit: { armL: 'flail', armR: 'flail', legMode: 'air', face: 'hit' },
  win: { armL: 'up', armR: 'up', legMode: 'stand', face: 'happy' },
};

function buildFighterSprites(app, noHead) {
  const grids = {};
  for (const k in FIGHTER_POSES) grids[k] = buildFrame(app, FIGHTER_POSES[k], noHead);
  grids.ko = transposeGrid(buildFrame(app, { armL: 'down', armR: 'down', legMode: 'stand', face: 'ko' }, noHead));
  grids.portrait = buildPortrait(app);
  return grids;
}

// convert all grids → canvases (render context only). If a photo head exists the
// game uses noHead body frames + the photo head composited in Fighter.draw.
function bakeFighterSprites(app, scale, noHead) {
  const grids = buildFighterSprites(app, noHead);
  const out = {};
  for (const k in grids) out[k] = gridToCanvas(grids[k], scale);
  out._grids = grids;
  return out;
}

// ------------------------------------------- props (high-density pixel art) --
function makePropGrid(name, color) {
  const c = color || '#f0f0f0';
  const d = shade(c, -0.3), dd = shade(c, -0.5), l = shade(c, 0.3), ll = shade(c, 0.55);
  const INK = '#1c1c24', GLOW = '#9af2ff';
  let g;
  switch (name) {
    case 'card':
      g = new Grid(11, 15);
      g.rect(0, 0, 10, 14, '#f6f2e8');
      g.rect(1, 1, 9, 13, c);
      g.rect(2, 2, 8, 12, shade(c, -0.12));
      // inner diamond pip
      g.px([[5, 5], [4, 6], [5, 6], [6, 6], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [4, 8], [5, 8], [6, 8], [5, 9]], '#f6f2e8');
      g.px([[1, 1], [9, 1], [1, 13], [9, 13]], ll);
      break;
    case 'dart':
      g = new Grid(13, 5);
      g.rect(1, 2, 9, 2, c); g.rect(2, 1, 7, 1, l);
      g.px([[10, 2], [11, 2], [12, 2], [10, 1], [10, 3]], ll);
      g.px([[0, 0], [1, 0], [0, 1], [0, 3], [1, 4], [0, 4]], d);
      break;
    case 'ball':
      g = new Grid(11, 11);
      for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
        const r = Math.hypot(x - 5, y - 5);
        if (r <= 5) g.set(x, y, r < 3.2 ? c : d);
      }
      g.px([[3, 2], [4, 2], [2, 3], [3, 3], [2, 4]], ll);
      break;
    case 'web':
      g = new Grid(17, 17);
      for (let i = 0; i < 17; i++) {
        g.set(i, 8, c); g.set(8, i, c);
        g.set(i, i, d); g.set(16 - i, i, d);
      }
      // rings
      for (const r of [3, 6]) {
        for (let a = 0; a < 32; a++) {
          const x = Math.round(8 + Math.cos(a / 32 * Math.PI * 2) * r);
          const y = Math.round(8 + Math.sin(a / 32 * Math.PI * 2) * r);
          g.set(x, y, a % 2 ? c : l);
        }
      }
      break;
    case 'bolt':
      g = new Grid(15, 7);
      g.px([[0, 3], [1, 3], [2, 2], [3, 2], [4, 3], [5, 4], [6, 3], [7, 2], [8, 2], [9, 3], [10, 4], [11, 3], [12, 2], [13, 3], [14, 3]], c);
      g.px([[2, 1], [7, 1], [12, 1], [4, 4], [9, 5]], ll);
      g.px([[1, 4], [6, 4], [11, 4], [3, 3], [8, 3], [13, 4]], l);
      break;
    case 'paper':
      g = new Grid(13, 15);
      g.rect(0, 0, 12, 14, '#f6f2e8');
      g.px([[12, 0], [12, 1], [11, 0], [12, 2], [11, 1], [10, 0]], '#d8d4c8');
      for (const y of [3, 6, 9, 12]) g.hline(2, 10, y, c);
      g.hline(2, 7, 4, shade(c, 0.2));
      break;
    case 'gear':
      g = new Grid(15, 15);
      for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
        const r = Math.hypot(x - 7, y - 7);
        if (r <= 5.2 && r >= 2.4) g.set(x, y, c);
      }
      for (const [x, y] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) {
        g.rect(x - 1 < 0 ? 0 : x - 1, y - 1 < 0 ? 0 : y - 1, Math.min(14, x + 1), Math.min(14, y + 1), c);
      }
      g.px([[5, 3], [4, 4], [3, 5]], ll);
      g.rect(6, 6, 8, 8, INK); g.px([[7, 7]], dd);
      break;
    case 'flow':
      g = new Grid(19, 7);
      g.rect(2, 2, 16, 4, c);
      g.rect(0, 3, 4, 3, withAlphaGrid(c));
      g.rect(6, 1, 14, 1, l); g.rect(6, 5, 14, 5, d);
      g.px([[17, 2], [18, 3], [17, 4], [16, 1], [16, 5]], ll);
      g.px([[1, 2], [0, 4], [3, 1]], l);
      break;
    case 'note':
      g = new Grid(11, 11);
      g.rect(0, 0, 10, 10, c);
      g.rect(0, 0, 10, 1, l);
      g.px([[10, 10], [9, 10], [10, 9], [8, 10], [10, 8]], d);
      g.hline(2, 8, 4, d); g.hline(2, 6, 6, d); g.hline(2, 7, 8, d);
      break;
    case 'pixel':
      g = new Grid(7, 7);
      g.rect(1, 1, 5, 5, c); g.px([[0, 2], [2, 0], [6, 4], [4, 6], [0, 5], [5, 0]], l);
      g.px([[1, 1], [2, 1], [1, 2]], ll); g.px([[5, 5], [4, 5], [5, 4]], d);
      break;
    case 'spider':
      g = new Grid(25, 17);
      // abdomen + head
      g.rect(7, 4, 16, 10, c); g.rect(6, 6, 17, 8, c);
      g.rect(8, 5, 15, 6, l);
      g.rect(17, 6, 20, 9, d); // head
      g.px([[18, 7], [20, 7]], '#ff4455'); g.px([[19, 8]], '#ff8899');
      // 4 legs each side, jointed
      g.px([[5, 4], [4, 3], [3, 2], [2, 2], [5, 7], [3, 6], [2, 5], [1, 5], [5, 9], [3, 10], [2, 11], [1, 11], [6, 11], [5, 13], [4, 14], [3, 14]], dd);
      g.px([[19, 4], [20, 3], [21, 2], [22, 2], [21, 5], [22, 6], [23, 6], [20, 10], [21, 11], [22, 12], [23, 12], [18, 11], [19, 13], [20, 14]], dd);
      g.px([[9, 7], [11, 7], [13, 7]], dd); // markings
      break;
    case 'rccar':
      g = new Grid(29, 15);
      g.rect(2, 5, 26, 9, c);
      g.rect(7, 1, 18, 5, l); // cabin
      g.rect(9, 2, 15, 4, GLOW); // windshield
      g.rect(24, 2, 27, 4, d); g.rect(26, 1, 28, 2, d); // spoiler
      g.rect(2, 5, 26, 5, ll);
      g.rect(1, 8, 4, 9, '#ff4040'); // headlight? tail
      // wheels
      g.rect(4, 10, 9, 14, INK); g.rect(19, 10, 24, 14, INK);
      g.px([[6, 12], [7, 12], [21, 12], [22, 12]], '#8a8a95');
      g.px([[5, 11], [20, 11]], '#55555f');
      break;
    case 'quadruped':
      g = new Grid(33, 23);
      g.rect(4, 4, 25, 12, c); // torso
      g.rect(5, 5, 24, 6, l);
      g.rect(25, 1, 31, 8, c); // head
      g.rect(26, 2, 30, 3, l);
      g.px([[29, 5], [30, 5]], GLOW); // eye
      g.rect(3, 2, 4, 4, d); g.px([[2, 1], [1, 0]], d); // antenna tail
      g.rect(6, 8, 23, 8, d);
      // 4 legs w/ joints
      for (const lx of [6, 12, 18, 23]) {
        g.rect(lx, 13, lx + 2, 17, d);
        g.rect(lx + 1, 17, lx + 3, 21, dd);
        g.rect(lx + 1, 21, lx + 4, 22, INK);
      }
      g.px([[8, 6], [9, 6]], GLOW);
      break;
    case 'turret':
      g = new Grid(25, 23);
      g.rect(2, 20, 22, 22, '#2a2a32'); // base plate
      g.rect(5, 14, 19, 20, d); // pedestal
      g.rect(7, 15, 17, 16, shade(c, -0.15));
      g.rect(6, 6, 16, 14, c); // housing
      g.rect(7, 7, 15, 8, l);
      g.rect(15, 8, 24, 11, '#3a3a44'); // barrel
      g.rect(22, 7, 24, 12, '#4a4a55'); // muzzle
      g.px([[16, 9], [17, 9], [18, 9]], ll);
      g.rect(10, 2, 12, 6, c); g.px([[11, 0], [11, 1]], '#ff5555'); // antenna light
      g.px([[8, 10], [9, 10]], GLOW); // sensor
      break;
    case 'drone':
      g = new Grid(21, 13);
      g.rect(8, 6, 12, 10, c); // body
      g.rect(9, 7, 11, 8, l);
      g.px([[10, 8]], GLOW);
      g.px([[5, 5], [4, 4], [15, 5], [16, 4], [5, 9], [4, 10], [15, 9], [16, 10]], d); // arms
      g.hline(0, 7, 2, '#9adbe8'); g.hline(13, 20, 2, '#9adbe8'); // rotor blur
      g.hline(1, 6, 3, withAlphaGrid('#9adbe8')); g.hline(14, 19, 3, withAlphaGrid('#9adbe8'));
      g.px([[3, 2], [17, 2]], '#eaffff');
      g.rect(8, 11, 9, 12, d); g.rect(11, 11, 12, 12, d); // skids
      break;
    case 'minibot':
      g = new Grid(17, 23);
      g.rect(4, 0, 12, 6, c); // head
      g.rect(5, 1, 11, 2, l);
      g.px([[6, 3], [7, 3], [9, 3], [10, 3]], GLOW);
      g.rect(3, 8, 13, 16, c); // torso
      g.rect(4, 9, 12, 10, l);
      g.rect(6, 12, 10, 13, d);
      g.rect(0, 9, 2, 14, d); g.rect(14, 9, 16, 14, d); // arms
      g.px([[1, 15], [15, 15]], dd);
      g.rect(4, 17, 6, 21, d); g.rect(10, 17, 12, 21, d); // legs
      g.rect(3, 21, 7, 22, INK); g.rect(9, 21, 13, 22, INK);
      g.px([[7, 7], [8, 7], [9, 7]], dd); // neck
      break;
    case 'humanoid':
      g = new Grid(21, 37);
      g.rect(6, 0, 14, 8, c); g.rect(7, 1, 13, 2, l);
      g.px([[8, 4], [9, 4], [11, 4], [12, 4]], GLOW);
      g.rect(4, 10, 16, 22, c); g.rect(5, 11, 15, 12, l);
      g.rect(8, 14, 12, 18, d);
      g.rect(0, 11, 3, 20, d); g.rect(17, 11, 20, 20, d);
      g.rect(6, 23, 9, 34, d); g.rect(11, 23, 14, 34, d);
      g.rect(5, 34, 10, 36, INK); g.rect(10, 34, 15, 36, INK);
      break;
    default:
      g = new Grid(7, 7); g.rect(1, 1, 5, 5, c);
  }
  outlinePass(g, PAL.outline);
  return g;
}
function withAlphaGrid(c) { return shade(c, 0.35); }

const _propCache = {};
// scale semantics: 1 = native dense art (approx. old 2x size on screen)
function getPropSprite(name, color, scale) {
  const s = Math.max(1, Math.round(scale || 1));
  const key = name + '|' + (color || '') + '|' + s;
  if (!_propCache[key]) _propCache[key] = gridToCanvas(makePropGrid(name, color), s);
  return _propCache[key];
}
