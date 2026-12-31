// Minimal software canvas-2D for jsc: supports the exact subset anime.js uses.
// fill paths (nonzero), moveTo/lineTo/quadraticCurveTo/bezierCurveTo/arc/ellipse,
// save/restore/translate/scale/rotate, fillStyle (#hex / rgba()), globalAlpha.
'use strict';

function SoftCtx(w, h, ss) {
  this.W = w; this.H = h; this.SS = ss || 3;
  const n = w * this.SS * h * this.SS * 4;
  this.buf = new Float64Array(n); // premultiplied RGBA 0..1 at supersample res
  this.stack = [];
  this.m = [1, 0, 0, 1, 0, 0];
  this.fillStyle = '#000';
  this.globalAlpha = 1;
  this.globalCompositeOperation = 'source-over';
  this.imageSmoothingEnabled = true;
  this._subpaths = [];
  this._cur = null;
}
SoftCtx.prototype = {
  save() { this.stack.push({ m: this.m.slice(), fs: this.fillStyle, ga: this.globalAlpha, gco: this.globalCompositeOperation }); },
  restore() { const s = this.stack.pop(); if (s) { this.m = s.m; this.fillStyle = s.fs; this.globalAlpha = s.ga; this.globalCompositeOperation = s.gco; } },
  translate(x, y) { const m = this.m; this.m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; },
  scale(x, y) { const m = this.m; this.m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; },
  rotate(a) { const c = Math.cos(a), s = Math.sin(a), m = this.m; this.m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]]; },
  _tx(x, y) { const m = this.m; return [(m[0] * x + m[2] * y + m[4]) * this.SS, (m[1] * x + m[3] * y + m[5]) * this.SS]; },
  beginPath() { this._subpaths = []; this._cur = null; },
  moveTo(x, y) { this._cur = [this._tx(x, y)]; this._subpaths.push(this._cur); },
  lineTo(x, y) { if (!this._cur) return this.moveTo(x, y); this._cur.push(this._tx(x, y)); },
  closePath() { if (this._cur && this._cur.length) { this._cur.push(this._cur[0].slice()); this._cur = null; } },
  quadraticCurveTo(cx, cy, x, y) {
    if (!this._cur) this.moveTo(cx, cy);
    const p0 = this._cur[this._cur.length - 1], c = this._tx(cx, cy), p1 = this._tx(x, y);
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, u = 1 - t;
      this._cur.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
    }
  },
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    if (!this._cur) this.moveTo(c1x, c1y);
    const p0 = this._cur[this._cur.length - 1], a = this._tx(c1x, c1y), b = this._tx(c2x, c2y), p1 = this._tx(x, y);
    for (let i = 1; i <= 18; i++) {
      const t = i / 18, u = 1 - t;
      this._cur.push([
        u * u * u * p0[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p1[0],
        u * u * u * p0[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p1[1],
      ]);
    }
  },
  ellipse(x, y, rx, ry, rot, a0, a1, ccw) {
    const n = 48, pts = [];
    let d = (a1 - a0);
    if (Math.abs(d) >= Math.PI * 2 - 1e-9) d = ccw ? -Math.PI * 2 : Math.PI * 2;
    else if (ccw) { if (d > 0) d -= Math.PI * 2; } else { if (d < 0) d += Math.PI * 2; }
    const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
    for (let i = 0; i <= n; i++) {
      const a = a0 + d * (i / n);
      const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
      pts.push([x + px * cr - py * sr, y + px * sr + py * cr]);
    }
    if (this._cur) for (const p of pts) this._cur.push(this._tx(p[0], p[1]));
    else { this.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.lineTo(pts[i][0], pts[i][1]); }
  },
  arc(x, y, r, a0, a1, ccw) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); },
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); },
  _color() {
    let c = this.fillStyle, r = 0, g = 0, b = 0, a = 1;
    if (typeof c === 'string') {
      if (c[0] === '#') {
        if (c.length === 4) { r = parseInt(c[1] + c[1], 16); g = parseInt(c[2] + c[2], 16); b = parseInt(c[3] + c[3], 16); }
        else { r = parseInt(c.slice(1, 3), 16); g = parseInt(c.slice(3, 5), 16); b = parseInt(c.slice(5, 7), 16); if (c.length >= 9) a = parseInt(c.slice(7, 9), 16) / 255; }
      } else {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (m) { const v = m[1].split(',').map(parseFloat); r = v[0]; g = v[1]; b = v[2]; a = v.length > 3 ? v[3] : 1; }
      }
    }
    return [r / 255, g / 255, b / 255, a * this.globalAlpha];
  },
  fill() {
    // close any open subpath implicitly
    for (const sp of this._subpaths) if (sp.length > 1 && (sp[0][0] !== sp[sp.length - 1][0] || sp[0][1] !== sp[sp.length - 1][1])) sp.push(sp[0].slice());
    const edges = [];
    let minY = 1e9, maxY = -1e9;
    for (const sp of this._subpaths) {
      for (let i = 0; i + 1 < sp.length; i++) {
        const [x0, y0] = sp[i], [x1, y1] = sp[i + 1];
        if (y0 === y1) continue;
        edges.push([x0, y0, x1, y1]);
        minY = Math.min(minY, y0, y1); maxY = Math.max(maxY, y0, y1);
      }
    }
    if (!edges.length) return;
    const [cr, cg, cb, ca] = this._color();
    if (ca <= 0) return;
    const SW = this.W * this.SS, SH = this.H * this.SS;
    const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(SH - 1, Math.ceil(maxY));
    const xs = [];
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      xs.length = 0;
      for (const [ex0, ey0, ex1, ey1] of edges) {
        if ((yc >= ey0 && yc < ey1) || (yc >= ey1 && yc < ey0)) {
          const t = (yc - ey0) / (ey1 - ey0);
          xs.push([ex0 + (ex1 - ex0) * t, ey1 > ey0 ? 1 : -1]);
        }
      }
      if (!xs.length) continue;
      xs.sort((p, q) => p[0] - q[0]);
      let wind = 0;
      for (let i = 0; i < xs.length; i++) {
        const prevW = wind; wind += xs[i][1];
        if (prevW === 0 && wind !== 0) xs[i].start = true;
        if (prevW !== 0 && wind === 0) xs[i].end = true;
      }
      let sx = null;
      for (let i = 0; i < xs.length; i++) {
        if (xs[i].start) sx = xs[i][0];
        if (xs[i].end && sx !== null) {
          const a = Math.max(0, Math.round(sx)), b = Math.min(SW - 1, Math.round(xs[i][0]) - 1);
          for (let x = a; x <= b; x++) {
            const idx = (y * SW + x) * 4;
            const inv = 1 - ca;
            this.buf[idx] = cr * ca + this.buf[idx] * inv;
            this.buf[idx + 1] = cg * ca + this.buf[idx + 1] * inv;
            this.buf[idx + 2] = cb * ca + this.buf[idx + 2] * inv;
            this.buf[idx + 3] = ca + this.buf[idx + 3] * inv;
          }
          sx = null;
        }
      }
    }
  },
  fillRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.fill(); },
  clearRect() { this.buf.fill(0); },
  // downsample to w*h RGBA Uint8 (straight alpha)
  pixels() {
    const { W, H, SS } = this;
    const out = new Uint8Array(W * H * 4);
    const SW = W * SS;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const idx = ((y * SS + sy) * SW + (x * SS + sx)) * 4;
        r += this.buf[idx]; g += this.buf[idx + 1]; b += this.buf[idx + 2]; a += this.buf[idx + 3];
      }
      const n = SS * SS, idx = (y * W + x) * 4;
      a /= n;
      if (a > 0.003) {
        out[idx] = Math.min(255, Math.round((r / n / a) * 255));
        out[idx + 1] = Math.min(255, Math.round((g / n / a) * 255));
        out[idx + 2] = Math.min(255, Math.round((b / n / a) * 255));
        out[idx + 3] = Math.min(255, Math.round(a * 255));
      }
    }
    return out;
  },
};
