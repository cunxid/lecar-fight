// Full-game headless environment: SoftCanvas-backed DOM so the REAL game renders to pixels.
// load AFTER tools/softraster.js, BEFORE the game scripts.
'use strict';

// ---------- SoftCtx extensions (drawImage / stroke / text / gradients) ----------
(function () {
  const SP = SoftCtx.prototype;
  SP.strokeStyle = '#000';
  SP.lineWidth = 1;
  SP.font = '';
  SP.textAlign = 'left';
  SP.textBaseline = 'alphabetic';

  SP._fillPolysDevice = function (polys, rgba) {
    const edges = [];
    let minY = 1e9, maxY = -1e9;
    for (const sp of polys) {
      for (let i = 0; i + 1 < sp.length; i++) {
        const x0 = sp[i][0], y0 = sp[i][1], x1 = sp[i + 1][0], y1 = sp[i + 1][1];
        if (y0 === y1) continue;
        edges.push([x0, y0, x1, y1]);
        minY = Math.min(minY, y0, y1); maxY = Math.max(maxY, y0, y1);
      }
    }
    if (!edges.length) return;
    const [cr, cg, cb, ca] = rgba;
    if (ca <= 0) return;
    const SW = this.W * this.SS, SH = this.H * this.SS;
    const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(SH - 1, Math.ceil(maxY));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5, xs = [];
      for (const [ex0, ey0, ex1, ey1] of edges) {
        if ((yc >= ey0 && yc < ey1) || (yc >= ey1 && yc < ey0)) {
          const t = (yc - ey0) / (ey1 - ey0);
          xs.push([ex0 + (ex1 - ex0) * t, ey1 > ey0 ? 1 : -1]);
        }
      }
      if (!xs.length) continue;
      xs.sort((p, q) => p[0] - q[0]);
      let wind = 0, sx = null;
      for (let i = 0; i < xs.length; i++) {
        const pw = wind; wind += xs[i][1];
        if (pw === 0 && wind !== 0) sx = xs[i][0];
        if (pw !== 0 && wind === 0 && sx !== null) {
          const a = Math.max(0, Math.round(sx)), b = Math.min(SW - 1, Math.round(xs[i][0]) - 1);
          for (let x = a; x <= b; x++) {
            const idx = (y * SW + x) * 4, inv = 1 - ca;
            this.buf[idx] = cr * ca + this.buf[idx] * inv;
            this.buf[idx + 1] = cg * ca + this.buf[idx + 1] * inv;
            this.buf[idx + 2] = cb * ca + this.buf[idx + 2] * inv;
            this.buf[idx + 3] = ca + this.buf[idx + 3] * inv;
          }
          sx = null;
        }
      }
    }
  };

  SP._parseColor = function (c) {
    const old = this.fillStyle; this.fillStyle = c;
    const v = this._color(); this.fillStyle = old; return v;
  };

  // gradients: approximate with blended average of stops
  function Grad() { this.stops = []; }
  Grad.prototype.addColorStop = function (t, c) { this.stops.push([t, c]); };
  SP.createLinearGradient = function () { return new Grad(); };
  SP.createRadialGradient = function () { return new Grad(); };
  const origColor = SP._color;
  SP._color = function () {
    if (this.fillStyle instanceof Grad) {
      const st = this.fillStyle.stops;
      if (!st.length) return [0, 0, 0, 0];
      let r = 0, g = 0, b = 0, a = 0;
      const saved = this.fillStyle;
      for (const [, c] of st) {
        this.fillStyle = c; const v = origColor.call(this);
        r += v[0]; g += v[1]; b += v[2]; a += v[3];
      }
      this.fillStyle = saved;
      const n = st.length;
      return [r / n, g / n, b / n, (a / n)];
    }
    return origColor.call(this);
  };

  SP.setLineDash = function () {};
  SP.getLineDash = function () { return []; };

  SP.strokeRect = function (x, y, w, h) {
    const lw = this.lineWidth || 1;
    const save = this.fillStyle; this.fillStyle = this.strokeStyle;
    this.fillRect(x - lw / 2, y - lw / 2, w + lw, lw);
    this.fillRect(x - lw / 2, y + h - lw / 2, w + lw, lw);
    this.fillRect(x - lw / 2, y, lw, h);
    this.fillRect(x + w - lw / 2, y, lw, h);
    this.fillStyle = save;
  };

  SP.stroke = function () {
    const lw = (this.lineWidth || 1) * this.SS; // device width (approx: ignores transform scale)
    const col = this._parseColor(this.strokeStyle);
    col[3] *= this.globalAlpha;
    const polys = [];
    for (const sp of this._subpaths) {
      for (let i = 0; i + 1 < sp.length; i++) {
        const [x0, y0] = sp[i], [x1, y1] = sp[i + 1];
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len * lw / 2, ny = dx / len * lw / 2;
        polys.push([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny], [x0 + nx, y0 + ny]]);
      }
    }
    this._fillPolysDevice(polys, col);
  };

  SP.clearRect = function (x, y, w, h) {
    if (x === 0 && y === 0 && w === this.W && h === this.H && this.m[0] === 1 && this.m[3] === 1 && !this.m[4] && !this.m[5]) { this.buf.fill(0); return; }
    const p0 = this._tx(x, y), p1 = this._tx(x + w, y + h);
    const SW = this.W * this.SS, SH = this.H * this.SS;
    const xa = Math.max(0, Math.floor(Math.min(p0[0], p1[0]))), xb = Math.min(SW - 1, Math.ceil(Math.max(p0[0], p1[0])));
    const ya = Math.max(0, Math.floor(Math.min(p0[1], p1[1]))), yb = Math.min(SH - 1, Math.ceil(Math.max(p0[1], p1[1])));
    for (let yy = ya; yy <= yb; yy++) for (let xx = xa; xx <= xb; xx++) this.buf.fill(0, (yy * SW + xx) * 4, (yy * SW + xx) * 4 + 4);
  };

  // --- drawImage: src is SoftCanvas / SoftCtx; affine CTM supported ---
  SP.drawImage = function (img, a, b, c, d, e, f, g, h) {
    const src = img && img._ctx ? img._ctx : img;
    if (!src || !src.buf) return;
    let sx = 0, sy = 0, sw = src.W, sh = src.H, dx, dy, dw, dh;
    if (h !== undefined) { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
    else if (c !== undefined) { dx = a; dy = b; dw = c; dh = d; }
    else { dx = a; dy = b; dw = src.W; dh = src.H; }
    const m = this.m, SS = this.SS, SW = this.W * SS, SH = this.H * SS;
    // transformed rect corners (device)
    const tx = (x, y) => [(m[0] * x + m[2] * y + m[4]) * SS, (m[1] * x + m[3] * y + m[5]) * SS];
    const c0 = tx(dx, dy), c1 = tx(dx + dw, dy), c2 = tx(dx, dy + dh), c3 = tx(dx + dw, dy + dh);
    const minX = Math.max(0, Math.floor(Math.min(c0[0], c1[0], c2[0], c3[0])));
    const maxX = Math.min(SW - 1, Math.ceil(Math.max(c0[0], c1[0], c2[0], c3[0])));
    const minY = Math.max(0, Math.floor(Math.min(c0[1], c1[1], c2[1], c3[1])));
    const maxY = Math.min(SH - 1, Math.ceil(Math.max(c0[1], c1[1], c2[1], c3[1])));
    if (maxX < minX || maxY < minY) return;
    // inverse CTM (device -> user)
    const det = m[0] * m[3] - m[1] * m[2];
    if (!det) return;
    const i0 = m[3] / det, i1 = -m[1] / det, i2 = -m[2] / det, i3 = m[0] / det;
    const i4 = -(i0 * m[4] + i2 * m[5]), i5 = -(i1 * m[4] + i3 * m[5]);
    const sSS = src.SS, sSW = src.W * sSS;
    const smooth = this.imageSmoothingEnabled;
    const ga = this.globalAlpha;
    const sbuf = src.buf, dbuf = this.buf;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const ux = (px + 0.5) / SS, uy = (py + 0.5) / SS;
        const wx = i0 * ux + i2 * uy + i4, wy = i1 * ux + i3 * uy + i5;
        const u = (wx - dx) / dw, v = (wy - dy) / dh;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        // source device coords
        const sxF = (sx + u * sw) * sSS, syF = (sy + v * sh) * sSS;
        let r, g2, b2, a2;
        if (smooth) {
          const x0 = Math.max(0, Math.min(sSW - 1, Math.floor(sxF - 0.5))), x1 = Math.min(sSW - 1, x0 + 1);
          const y0 = Math.max(0, Math.min(src.H * sSS - 1, Math.floor(syF - 0.5))), y1 = Math.min(src.H * sSS - 1, y0 + 1);
          const fx = Math.max(0, Math.min(1, sxF - 0.5 - x0)), fy = Math.max(0, Math.min(1, syF - 0.5 - y0));
          const idx00 = (y0 * sSW + x0) * 4, idx10 = (y0 * sSW + x1) * 4, idx01 = (y1 * sSW + x0) * 4, idx11 = (y1 * sSW + x1) * 4;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          r = sbuf[idx00] * w00 + sbuf[idx10] * w10 + sbuf[idx01] * w01 + sbuf[idx11] * w11;
          g2 = sbuf[idx00 + 1] * w00 + sbuf[idx10 + 1] * w10 + sbuf[idx01 + 1] * w01 + sbuf[idx11 + 1] * w11;
          b2 = sbuf[idx00 + 2] * w00 + sbuf[idx10 + 2] * w10 + sbuf[idx01 + 2] * w01 + sbuf[idx11 + 2] * w11;
          a2 = sbuf[idx00 + 3] * w00 + sbuf[idx10 + 3] * w10 + sbuf[idx01 + 3] * w01 + sbuf[idx11 + 3] * w11;
        } else {
          const xi = Math.max(0, Math.min(sSW - 1, Math.floor(sxF)));
          const yi = Math.max(0, Math.min(src.H * sSS - 1, Math.floor(syF)));
          const idx = (yi * sSW + xi) * 4;
          r = sbuf[idx]; g2 = sbuf[idx + 1]; b2 = sbuf[idx + 2]; a2 = sbuf[idx + 3];
        }
        const aa = a2 * ga;
        if (aa <= 0.002) continue;
        const di = (py * SW + px) * 4;
        if (this.globalCompositeOperation === 'lighter') { // additive (hit white-flash)
          dbuf[di] = Math.min(1, r * ga + dbuf[di]);
          dbuf[di + 1] = Math.min(1, g2 * ga + dbuf[di + 1]);
          dbuf[di + 2] = Math.min(1, b2 * ga + dbuf[di + 2]);
          dbuf[di + 3] = Math.min(1, aa + dbuf[di + 3]);
          continue;
        }
        const inv = 1 - aa;
        // src premultiplied: r already includes alpha
        dbuf[di] = r * ga + dbuf[di] * inv;
        dbuf[di + 1] = g2 * ga + dbuf[di + 1] * inv;
        dbuf[di + 2] = b2 * ga + dbuf[di + 2] * inv;
        dbuf[di + 3] = aa + dbuf[di + 3] * inv;
      }
    }
  };

  // --- text as faded boxes (layout QA; real browser renders real text) ---
  SP.measureText = function (t) {
    const size = parseInt((this.font.match(/(\d+)px/) || [0, 12])[1], 10);
    let w = 0;
    for (const ch of String(t)) w += ch.charCodeAt(0) > 255 ? size : size * 0.62;
    return { width: w };
  };
  SP.fillText = function (text, x, y) {
    const size = parseInt((this.font.match(/(\d+)px/) || [0, 12])[1], 10);
    const str = String(text);
    const col = this._color();
    let total = 0;
    for (const ch of str) total += ch.charCodeAt(0) > 255 ? size : size * 0.62;
    let cx = x;
    if (this.textAlign === 'center') cx -= total / 2;
    else if (this.textAlign === 'right') cx -= total;
    const baseY = y - size * 0.74;
    const polys = [];
    for (const ch of str) {
      const wide = ch.charCodeAt(0) > 255;
      const cw = wide ? size : size * 0.62;
      if (ch !== ' ') {
        const gx = cx + cw * 0.1, gy = baseY + size * 0.12, gw = cw * 0.8, gh = size * 0.68;
        const p0 = this._tx(gx, gy), p1 = this._tx(gx + gw, gy), p2 = this._tx(gx + gw, gy + gh), p3 = this._tx(gx, gy + gh);
        polys.push([p0, p1, p2, p3, p0]);
      }
      cx += cw;
    }
    this._fillPolysDevice(polys, [col[0], col[1], col[2], col[3] * 0.6]);
  };
  SP.strokeText = function () {};
})();

// ---------- SoftCanvas + DOM ----------
function SoftCanvas(w, h, ss) {
  this._w = w || 0; this._h = h || 0; this._ss = ss || 1; this._ctx = null;
  const self = this;
  Object.defineProperty(this, 'width', {
    get() { return self._w; },
    set(v) { self._w = v; self._ctx = self._w && self._h ? new SoftCtx(self._w, self._h, self._ss) : null; },
  });
  Object.defineProperty(this, 'height', {
    get() { return self._h; },
    set(v) { self._h = v; self._ctx = self._w && self._h ? new SoftCtx(self._w, self._h, self._ss) : null; },
  });
}
SoftCanvas.prototype.getContext = function () {
  if (!this._ctx && this._w && this._h) this._ctx = new SoftCtx(this._w, this._h, this._ss);
  return this._ctx;
};

const __handlers = { keydown: [], keyup: [], mousedown: [], blur: [] };
const __rafQueue = [];
var window = {
  addEventListener(type, fn) { (__handlers[type] = __handlers[type] || []).push(fn); },
  removeEventListener() {},
  requestAnimationFrame(cb) { __rafQueue.push(cb); },
};
var requestAnimationFrame = window.requestAnimationFrame;
var document = {
  readyState: 'complete',
  createElement(tag) { return new SoftCanvas(0, 0, 1); },
  getElementById(id) {
    if (!this._game) { this._game = new SoftCanvas(960, 540, 1); }
    return this._game;
  },
  addEventListener() {},
};
var console = typeof console !== 'undefined' ? console : { log: print, error: print, warn: print };

function dispatchKey(code) {
  for (const fn of __handlers.keydown) fn({ code, repeat: false, preventDefault() {} });
  for (const fn of __handlers.keyup) fn({ code, repeat: false, preventDefault() {} });
}
function pumpFrames(n, dt) {
  for (let i = 0; i < n; i++) {
    const q = __rafQueue.splice(0);
    __dtNow += (dt || 1 / 60) * 1000;
    for (const cb of q) cb(__dtNow);
  }
}
var __dtNow = 0;
