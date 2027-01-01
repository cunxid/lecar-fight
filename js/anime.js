// LeCAR FIGHT! — anime-style portrait renderer.
// Every member is REDRAWN as a clean-line anime bust (no photo, transparent bg).
// Uses only a small canvas-2D subset (fill paths, arcs, transforms) so the exact
// same code renders in the browser and in the headless soft rasterizer.
'use strict';

const Anime = (() => {
  // ---------- tiny path helpers ----------
  function P(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p.length === 2) ctx.lineTo(p[0], p[1]);
      else if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
      else ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
    }
    if (close !== false) ctx.closePath();
  }
  function fillP(ctx, color, pts, close) { P(ctx, pts, close); ctx.fillStyle = color; ctx.fill(); }
  // smooth blob through points (quad midpoints) — organic hair chunks
  function blob(ctx, color, pts) {
    ctx.beginPath();
    const n = pts.length;
    let mx = (pts[0][0] + pts[n - 1][0]) / 2, my = (pts[0][1] + pts[n - 1][1]) / 2;
    ctx.moveTo(mx, my);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function disc(ctx, color, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
  function ell(ctx, color, x, y, rx, ry, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  function ring(ctx, color, x, y, rOut, rIn, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rOut, ry ? ry : rOut, 0, 0, Math.PI * 2, false);
    ctx.ellipse(x, y, rIn, ry ? ry - (rOut - rIn) : rIn, 0, 0, Math.PI * 2, true);
    ctx.fillStyle = color; ctx.fill();
  }
  // thick curved line as a filled band (top curve out, bottom curve back)
  function band(ctx, color, x0, y0, cx, cy, x1, y1, w) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 - w / 2);
    ctx.quadraticCurveTo(cx, cy - w / 2, x1, y1 - w / 2);
    ctx.lineTo(x1, y1 + w / 2);
    ctx.quadraticCurveTo(cx, cy + w / 2, x0, y0 + w / 2);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }

  const OUT = '#2b2230'; // universal dark line color
  const dk = (c, f) => { const [r, g, b] = hexToRgb(c); return rgbToHex(r * f, g * f, b * f); }; // multiplicative shade

  // ---------- geometry constants (256-space bust) ----------
  const FX = 128;        // face center x
  const EYE_Y = 121;     // eye line
  const TOP_Y = 56;      // skull top (before hair)
  const CHIN_Y = 183;

  // ---------- face ----------
  function facePath(ctx, g) {
    const w = g.faceW, ch = g.chinW, cy = g.chinY;
    P(ctx, [
      [FX - w, 104],
      [FX - w - 2, 128, FX - w + 8, 152],                       // left cheek
      [FX - w + 16, cy - 8, FX - ch, cy],                        // left jaw
      [FX - ch / 2, cy + g.chinR, FX, cy + g.chinR],             // chin
      [FX + ch / 2, cy + g.chinR, FX + ch, cy],
      [FX + w - 16, cy - 8, FX + w - 8, 152],
      [FX + w + 2, 128, FX + w, 104],                            // right cheek
      [FX + w - 2, TOP_Y + 8, FX, TOP_Y],                        // dome
      [FX - w + 2, TOP_Y + 8, FX - w, 104],
    ]);
  }
  function drawFace(ctx, p, g) {
    // ears
    if (!p.hideEars) {
      const ey = EYE_Y + 10, er = p.earSize || 10;
      ell(ctx, OUT, FX - g.faceW - 3, ey, er + 2.5, er + 4.5);
      ell(ctx, OUT, FX + g.faceW + 3, ey, er + 2.5, er + 4.5);
      ell(ctx, p.skin, FX - g.faceW - 3, ey, er, er + 2);
      ell(ctx, p.skin, FX + g.faceW + 3, ey, er, er + 2);
      ell(ctx, dk(p.skin, 0.88), FX - g.faceW - 3, ey + 1, er * 0.45, er * 0.8);
      ell(ctx, dk(p.skin, 0.88), FX + g.faceW + 3, ey + 1, er * 0.45, er * 0.8);
    }
    // outline then skin
    ctx.save(); ctx.translate(FX, 128); ctx.scale((g.faceW + 3) / g.faceW, (((CHIN_Y - 50) / 2) + 3) / ((CHIN_Y - 50) / 2)); ctx.translate(-FX, -128);
    facePath(ctx, g); ctx.fillStyle = OUT; ctx.fill(); ctx.restore();
    facePath(ctx, g); ctx.fillStyle = p.skin; ctx.fill();
    // neck shadow handled by clothes; soft cheek shading
    ctx.globalAlpha = 0.5;
    ell(ctx, dk(p.skin, 0.9), FX - g.faceW + 7, 138, 7, 16);
    ell(ctx, dk(p.skin, 0.9), FX + g.faceW - 7, 138, 7, 16);
    ctx.globalAlpha = 1;
  }

  // ---------- eyes ----------
  function eyeOpen(ctx, p, x, y, s, inner) {
    const w = 16 * s, h = (p.eyeH || 10.5) * s;
    // white
    P(ctx, [
      [x - w / 2, y + 1],
      [x - w / 4, y - h / 2 - 2, x + w / 8, y - h / 2 - 1],
      [x + w / 2 - 2, y - h / 4, x + w / 2, y + 1.5],
      [x + w / 4, y + h / 2 + 1, x - w / 5, y + h / 2],
      [x - w / 2 + 1, y + h / 4, x - w / 2, y + 1],
    ]);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    // iris + pupil + sparkle
    const ir = (p.irisR || 5.6) * s;
    disc(ctx, p.iris || '#5a3a26', x + inner * 0.5, y + 0.8, ir);
    disc(ctx, '#241418', x + inner * 0.5, y + 0.8, ir * 0.55);
    disc(ctx, '#ffffff', x + inner * 0.5 - ir * 0.35, y - ir * 0.35, ir * 0.32);
    ctx.globalAlpha = 0.7; disc(ctx, '#ffffff', x + inner * 0.5 + ir * 0.4, y + ir * 0.45, ir * 0.18); ctx.globalAlpha = 1;
    // upper lash band + outer flick
    band(ctx, OUT, x - w / 2 - 1, y - 1, x, y - h / 2 - 3.5, x + w / 2 + 1, y - 1.5, 3.4);
    fillP(ctx, OUT, [[x + w / 2 - 1, y - 3.5], [x + w / 2 + 3.5, y - 5.5], [x + w / 2 + 1.5, y - 1]]);
    // lower lid hint
    ctx.globalAlpha = 0.45;
    band(ctx, dk(p.skin, 0.72), x - w / 4, y + h / 2 + 1, x, y + h / 2 + 2.5, x + w / 3, y + h / 2 + 0.5, 1.6);
    ctx.globalAlpha = 1;
  }
  function eyeCrescent(ctx, p, x, y, s, flip) { // happy closed ∩
    band(ctx, OUT, x - 8 * s, y + 2.5, x, y - (flip ? -4 : 5.5) * s, x + 8 * s, y + 2.5, 3.6);
  }
  function eyeCalm(ctx, p, x, y, s, inner) { // narrower, relaxed
    const w = 15.5 * s, h = 7.5 * s;
    P(ctx, [
      [x - w / 2, y + 1],
      [x - w / 4, y - h / 2, x + w / 8, y - h / 2 + 0.5],
      [x + w / 2, y - h / 6, x + w / 2, y + 1],
      [x + w / 4, y + h / 2, x - w / 5, y + h / 2 - 0.5],
      [x - w / 2 + 1, y + h / 4, x - w / 2, y + 1],
    ]);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    const ir = 4.6 * s;
    disc(ctx, p.iris || '#5a3a26', x + inner * 0.5, y + 0.6, ir);
    disc(ctx, '#241418', x + inner * 0.5, y + 0.6, ir * 0.55);
    disc(ctx, '#ffffff', x + inner * 0.5 - ir * 0.3, y - ir * 0.3, ir * 0.3);
    band(ctx, OUT, x - w / 2 - 1, y - 0.5, x, y - h / 2 - 2.5, x + w / 2 + 1, y - 1, 3);
  }
  function drawEyes(ctx, p, g) {
    const dx = g.eyeDX, s = g.eyeS || 1, y = EYE_Y + (p.eyeDrop || 0);
    if (p.eyes === 'crescent') { eyeCrescent(ctx, p, FX - dx, y, s); eyeCrescent(ctx, p, FX + dx, y, s); }
    else if (p.eyes === 'calm') { eyeCalm(ctx, p, FX - dx, y, s, 1); eyeCalm(ctx, p, FX + dx, y, s, -1); }
    else { eyeOpen(ctx, p, FX - dx, y, s, 1); eyeOpen(ctx, p, FX + dx, y, s, -1); }
    // brows
    const bw = p.browW || 3.2, by = y - (p.browUp || 13), bc = p.browC || dk(p.hair, 0.85);
    const tilt = p.browTilt || 0;
    band(ctx, bc, FX - dx - 9, by + 2 + tilt, FX - dx, by - 1.5, FX - dx + 9, by + 1 - tilt, bw);
    band(ctx, bc, FX + dx - 9, by + 1 - tilt, FX + dx, by - 1.5, FX + dx + 9, by + 2 + tilt, bw);
  }

  // ---------- nose & mouth ----------
  function drawNose(ctx, p) {
    const y = EYE_Y + 22;
    ctx.globalAlpha = 0.55;
    band(ctx, dk(p.skin, 0.72), FX + 2, y - 3, FX + 3.5, y, FX + 1, y + 2.5, 1.8);
    ctx.globalAlpha = 1;
  }
  function drawMouth(ctx, p) {
    const y = EYE_Y + 37 + (p.mouthDrop || 0);
    if (p.mouth === 'grin') {        // big open smile with teeth
      const w = p.mouthW || 17;
      P(ctx, [
        [FX - w, y - 2],
        [FX, y + 2, FX + w, y - 2],                // top lip line
        [FX + w * 0.65, y + 9.5, FX, y + 10],      // bottom
        [FX - w * 0.65, y + 9.5, FX - w, y - 2],
      ]);
      ctx.fillStyle = '#8a3b47'; ctx.fill();
      P(ctx, [[FX - w + 2.5, y - 1], [FX, y + 2.4, FX + w - 2.5, y - 1], [FX + w * 0.72, y + 3.4, FX, y + 3.8], [FX - w * 0.72, y + 3.4, FX - w + 2.5, y - 1]]);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      band(ctx, OUT, FX - w - 1, y - 2, FX, y + 2.6, FX + w + 1, y - 2, 2.2);
    } else if (p.mouth === 'smile') { // closed warm smile
      band(ctx, OUT, FX - 10, y - 1, FX, y + 4.5, FX + 10, y - 1, 2.4);
      ctx.globalAlpha = 0.5; band(ctx, dk(p.skin, 0.8), FX - 5, y + 5, FX, y + 6.5, FX + 5, y + 5, 1.6); ctx.globalAlpha = 1;
    } else if (p.mouth === 'smirk') {
      band(ctx, OUT, FX - 8, y + 1, FX + 1, y + 3.5, FX + 10, y - 2.5, 2.4);
    } else {                          // neutral / slight
      band(ctx, OUT, FX - 8, y + 0.5, FX, y + 2, FX + 8, y + 0.5, 2.2);
    }
    if (p.blush) {
      ctx.globalAlpha = 0.28;
      ell(ctx, '#ff7d6e', FX - 34, EYE_Y + 17, 9, 5);
      ell(ctx, '#ff7d6e', FX + 34, EYE_Y + 17, 9, 5);
      ctx.globalAlpha = 1;
    }
    if (p.mole) disc(ctx, dk(p.skin, 0.55), FX + p.mole[0], EYE_Y + p.mole[1], 1.5);
    if (p.mustache) {
      ctx.globalAlpha = p.mustache === 'faint' ? 0.3 : 1;
      const c = p.mustache === 'faint' ? dk(p.skin, 0.6) : dk(p.hair, 1.15);
      band(ctx, c, FX - 12, y - 6, FX, y - 9.5, FX + 12, y - 6, p.mustache === 'faint' ? 3 : 5);
      ctx.globalAlpha = 1;
    }
    if (p.stubble) {
      ctx.globalAlpha = 0.16;
      ell(ctx, dk(p.hair, 1.2), FX, CHIN_Y - 7, 24, 13);
      band(ctx, dk(p.hair, 1.2), FX - 26, EYE_Y + 26, FX - 30, EYE_Y + 36, FX - 18, EYE_Y + 46, 8);
      band(ctx, dk(p.hair, 1.2), FX + 26, EYE_Y + 26, FX + 30, EYE_Y + 36, FX + 18, EYE_Y + 46, 8);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- glasses ----------
  function drawGlasses(ctx, p, g) {
    const t = p.glasses; if (!t || t === 'none') return;
    const dx = g.eyeDX + 1, y = EYE_Y + 1;
    const lw = 1.8;
    if (t === 'roundGold' || t === 'roundThin' || t === 'roundDark') {
      const c = t === 'roundGold' ? '#c9a24e' : '#4a4350';
      const r = 14.5;
      ring(ctx, c, FX - dx, y, r + lw, r);
      ring(ctx, c, FX + dx, y, r + lw, r);
      band(ctx, c, FX - dx + r, y - 3, FX, y - 5.5, FX + dx - r, y - 3, 2);
      band(ctx, c, FX - dx - r - 1, y - 2, FX - g.faceW, y - 3, FX - g.faceW - 2, y - 1, 2);
      band(ctx, c, FX + dx + r + 1, y - 2, FX + g.faceW, y - 3, FX + g.faceW + 2, y - 1, 2);
      if (t === 'roundDark') {
        ctx.globalAlpha = 0.9; disc(ctx, '#33294a', FX - dx, y, r); disc(ctx, '#33294a', FX + dx, y, r);
        ctx.globalAlpha = 0.5; disc(ctx, '#8d7ab5', FX - dx - 4, y - 4, 4); disc(ctx, '#8d7ab5', FX + dx - 4, y - 4, 4);
        ctx.globalAlpha = 1;
      } else { ctx.globalAlpha = 0.14; disc(ctx, '#bcd8ff', FX - dx, y, r); disc(ctx, '#bcd8ff', FX + dx, y, r); ctx.globalAlpha = 1; }
    } else if (t === 'rect' || t === 'rectThin') {
      const c = t === 'rect' ? '#332d3b' : '#514a5c', w = 15, h = 11.5, rr = 3;
      for (const sx of [-1, 1]) {
        const cx = FX + sx * dx;
        P(ctx, [[cx - w, y - h + rr], [cx - w, y - h, cx - w + rr, y - h], [cx + w - rr, y - h], [cx + w, y - h, cx + w, y - h + rr], [cx + w, y + h - rr], [cx + w, y + h, cx + w - rr, y + h], [cx - w + rr, y + h], [cx - w, y + h, cx - w, y + h - rr]]);
        ctx.fillStyle = c; ctx.fill();
        P(ctx, [[cx - w + lw, y - h + rr + lw], [cx - w + lw, y - h + lw, cx - w + rr, y - h + lw], [cx + w - rr, y - h + lw], [cx + w - lw, y - h + lw, cx + w - lw, y - h + rr], [cx + w - lw, y + h - rr], [cx + w - lw, y + h - lw, cx + w - rr, y + h - lw], [cx - w + rr, y + h - lw], [cx - w + lw, y + h - lw, cx - w + lw, y + h - rr]]);
        ctx.fillStyle = p.skin; ctx.fill();
        ctx.globalAlpha = 0.13; fillP(ctx, '#bcd8ff', [[cx - w + lw, y - h + lw], [cx + w - lw, y - h + lw], [cx + w - lw, y + h - lw], [cx - w + lw, y + h - lw]]); ctx.globalAlpha = 1;
      }
      band(ctx, c, FX - dx + w, y - 2, FX, y - 4.5, FX + dx - w, y - 2, 2.2);
      band(ctx, c, FX - dx - w, y - 1, FX - g.faceW - 1, y - 2, FX - g.faceW - 3, y, 2);
      band(ctx, c, FX + dx + w, y - 1, FX + g.faceW + 1, y - 2, FX + g.faceW + 3, y, 2);
    } else if (t === 'browline') {
      const w = 15, h = 11;
      for (const sx of [-1, 1]) {
        const cx = FX + sx * dx;
        ring(ctx, '#6b6472', cx, y + 1, w, w - 1.4, h);
        band(ctx, '#201a26', cx - w, y - h + 4, cx, y - h - 1, cx + w, y - h + 4, 4.6);
        ctx.globalAlpha = 0.12; ell(ctx, '#bcd8ff', cx, y + 2, w - 2, h - 3); ctx.globalAlpha = 1;
      }
      band(ctx, '#201a26', FX - dx + w - 2, y - 7, FX, y - 9, FX + dx - w + 2, y - 7, 2.6);
    } else if (t === 'squareFade') { // gradient-tint square (chaoyi)
      const w = 15.5, h = 12;
      for (const sx of [-1, 1]) {
        const cx = FX + sx * dx;
        fillP(ctx, '#3a3442', [[cx - w, y - h], [cx + w, y - h], [cx + w, y + h], [cx + w - 2, y + h], [cx + w - 2, y - h + 2], [cx - w + 2, y - h + 2], [cx - w + 2, y + h], [cx - w, y + h]]);
        fillP(ctx, '#3a3442', [[cx - w, y + h - 2], [cx + w, y + h - 2], [cx + w, y + h], [cx - w, y + h]]);
        ctx.globalAlpha = 0.45; fillP(ctx, '#4e4258', [[cx - w + 2, y - h + 2], [cx + w - 2, y - h + 2], [cx + w - 2, y + 1], [cx - w + 2, y + 1]]); ctx.globalAlpha = 1;
        ctx.globalAlpha = 0.12; fillP(ctx, '#bcd8ff', [[cx - w + 2, y + 1], [cx + w - 2, y + 1], [cx + w - 2, y + h - 2], [cx - w + 2, y + h - 2]]); ctx.globalAlpha = 1;
      }
      band(ctx, '#3a3442', FX - dx + w, y - 4, FX, y - 6.5, FX + dx - w, y - 4, 2.4);
      band(ctx, '#3a3442', FX - dx - w, y - 3, FX - g.faceW - 2, y - 4, FX - g.faceW - 4, y - 2, 2);
      band(ctx, '#3a3442', FX + dx + w, y - 3, FX + g.faceW + 2, y - 4, FX + g.faceW + 4, y - 2, 2);
    }
  }

  // ---------- hair ----------
  function hairShadowUnderFringe(ctx, p, pts) {
    ctx.globalAlpha = 0.35; blob(ctx, dk(p.skin, 0.8), pts); ctx.globalAlpha = 1;
  }
  // fringe made of pointed strands across the forehead; yTip = lowest point
  function fringe(ctx, color, xs, yBase, tips) {
    const pts = [[xs[0], yBase]];
    for (let i = 0; i < tips.length; i++) {
      const x0 = xs[0] + (xs[1] - xs[0]) * (i / tips.length);
      const x1 = xs[0] + (xs[1] - xs[0]) * ((i + 1) / tips.length);
      pts.push([(x0 + x1) / 2, tips[i], x1, yBase + (i === tips.length - 1 ? 0 : 6)]);
    }
    const arr = [[xs[0], yBase]];
    for (let i = 0; i < tips.length; i++) {
      const x0 = xs[0] + (xs[1] - xs[0]) * (i / tips.length);
      const x1 = xs[0] + (xs[1] - xs[0]) * ((i + 1) / tips.length);
      arr.push([x0 * 0.35 + x1 * 0.65, tips[i], x1, yBase + 4]);
    }
    return arr;
  }

  // Hair v2: dome (under face) + front overlay (over features).
  function dome(ctx, p, g, top, side, bottom) {
    const cx = FX, cy = (top + bottom) / 2, rx = g.faceW + side, ry = (bottom - top) / 2;
    ell(ctx, OUT, cx, cy, rx + 3, ry + 3);
    ell(ctx, p.hair, cx, cy, rx, ry);
  }
  function bumpyDome(ctx, p, g, side, topY, bottom, nb, seed) {
    // scalloped silhouette for curls — single outward loop, no self-crossing
    const w = g.faceW + side;
    const mk = (pad) => {
      const pts = [[FX - w - pad, bottom]];
      for (let i = 0; i <= nb; i++) {
        const a = Math.PI * (1 - i / nb);
        const r = w + pad + (((i * seed) % 3) - 1) * 5;
        const yr = (bottom - topY) / 1.9 + pad + (((i * (seed + 4)) % 3) - 1) * 5;
        pts.push([FX + Math.cos(a) * r, bottom - 24 - Math.sin(a) * yr]);
      }
      pts.push([FX + w + pad, bottom]);
      return pts;
    };
    blob(ctx, OUT, mk(3));
    blob(ctx, p.hair, mk(0));
  }
  function strandRow(ctx, color, x0, x1, yBase, tips, dir) {
    // row of pointed strands hanging from yBase down to tips[i]
    const n = tips.length;
    for (let i = 0; i < n; i++) {
      const a = x0 + (x1 - x0) * (i / n), b = x0 + (x1 - x0) * ((i + 1) / n);
      const mid = (a + b) / 2 + (dir || 0) * 3;
      P(ctx, [[a, yBase], [a - 1, (yBase + tips[i]) / 2, mid, tips[i]], [b + 1, (yBase + tips[i]) / 2, b, yBase]]);
      ctx.fillStyle = color; ctx.fill();
    }
  }
  function sideLocks(ctx, p, g, len, wdt) {
    for (const sx of [-1, 1]) {
      const x = FX + sx * (g.faceW + 2);
      P(ctx, [
        [x - sx * 10, 62],
        [x + sx * 8, 80, x + sx * 7, 120],
        [x + sx * 5, len - 14, x - sx * 2, len],
        [x - sx * (wdt + 2), len - 24, x - sx * (wdt + 1), 96],
        [x - sx * wdt, 72, x - sx * 10, 62],
      ]);
      ctx.fillStyle = p.hair; ctx.fill();
    }
  }
  function hairBase(ctx, p, g, yB) {
    const w = g.faceW;
    P(ctx, [
      [FX - w - 2, 52],
      [FX - w + 8, 40, FX, 38],
      [FX + w - 8, 40, FX + w + 2, 52],
      [FX + w - 1, yB + 2],
      [FX + w - 14, yB - 6, FX + 16, yB],
      [FX - 16, yB, FX - w + 14, yB - 6],
      [FX - w + 1, yB + 2, FX - w - 2, 52],
    ]);
    ctx.fillStyle = p.hair; ctx.fill();
  }
  function hairlineShadow(ctx, p, y) {
    ctx.globalAlpha = 0.3;
    band(ctx, dk(p.skin, 0.78), FX - 40, y, FX, y + 6, FX + 40, y, 5);
    ctx.globalAlpha = 1;
  }
  function sheen(ctx, p, y, w) {
    ctx.globalAlpha = 0.4;
    band(ctx, p.hairHi || dk(p.hair, 1.9), FX - w, y + 4, FX, y - 4, FX + w, y + 4, 3.4);
    ctx.globalAlpha = 1;
  }

  const HairStyles = {
    shortNeat: {
      dome(ctx, p, g) { dome(ctx, p, g, 32, 7, 112);
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 6; i++) band(ctx, dk(p.hair, 1.5), FX - 38 + i * 15, 44, FX - 33 + i * 15, 36, FX - 28 + i * 15, 46, 2.2);
        ctx.globalAlpha = 1;
      },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 74);
        hairBase(ctx, p, g, 60);
        strandRow(ctx, p.hair, FX - g.faceW - 2, FX + g.faceW + 2, 56, [72, 69, 73, 70, 72, 69, 72]);
        sheen(ctx, p, 44, 34);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW - 1), 64, FX + sx * (g.faceW + 2), 84, FX + sx * (g.faceW - 2), 102, 5);
      },
    },
    fringeFull: {
      dome(ctx, p, g) { dome(ctx, p, g, 30, 9, 116); },
      front(ctx, p, g) {
        const fy = p.fringeY || 98;
        hairlineShadow(ctx, p, fy - 4);
        blob(ctx, p.hair, [[FX - g.faceW - 4, 88], [FX - g.faceW, 56], [FX, 46], [FX + g.faceW, 56], [FX + g.faceW + 4, 88], [FX, 80]]);
        strandRow(ctx, p.hair, FX - g.faceW - 3, FX + g.faceW + 3, 78, [fy, fy - 5, fy + 3, fy - 2, fy + 2, fy - 5, fy, fy - 4]);
        sheen(ctx, p, 50, 36);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW + 1), 70, FX + sx * (g.faceW + 4), 88, FX + sx * (g.faceW), 106, 6);
      },
    },
    sideSwept: {
      dome(ctx, p, g) { dome(ctx, p, g, 30, 10, 118); },
      front(ctx, p, g) {
        const d = p.sweep || 1, w = g.faceW;
        hairlineShadow(ctx, p, 88);
        hairBase(ctx, p, g, 62);
        // thick swept bang mass: covers forehead, tips point toward sweep side
        P(ctx, [
          [FX - d * (w + 5), 100],
          [FX - d * (w + 7), 60, FX - d * (w - 20), 44],
          [FX - d * 2, 36, FX + d * (w - 16), 46],
          [FX + d * (w + 3), 54, FX + d * (w + 2), 86],
          [FX + d * (w - 2), 76, FX + d * (w - 14), 70],   // tip 1 (short side)
          [FX + d * (w - 20), 88, FX + d * (w - 32), 76],  // tip 2
          [FX + d * 2, 96, FX - d * 12, 80],               // tip 3
          [FX - d * 22, 102, FX - d * (w - 18), 88],       // tip 4 (long side)
          [FX - d * (w - 6), 110, FX - d * (w + 5), 100],
        ]);
        ctx.fillStyle = p.hair; ctx.fill();
        sheen(ctx, p, 50, 38);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (w + 1), 72, FX + sx * (w + 4), 92, FX + sx * w, 112, 6);
      },
    },
    spikyUp: {
      dome(ctx, p, g) { dome(ctx, p, g, 28, 8, 112);
        for (let i = 0; i < 8; i++) {
          const x = FX - 52 + i * 15, up = (i % 2 === 0) ? 8 : 3;
          fillP(ctx, OUT, [[x - 1, 38], [x + 6, 18 - up + 1], [x + 14, 38]]);
          fillP(ctx, p.hair, [[x, 38], [x + 6, 20 - up], [x + 13, 38]]);
        }
      },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 66);
        strandRow(ctx, p.hair, FX - g.faceW - 2, FX + g.faceW + 2, 56, [80, 72, 82, 74, 81, 72, 80, 74, 78]);
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 5; i++) band(ctx, '#6a6478', FX - 38 + i * 18, 40, FX - 33 + i * 18, 26, FX - 28 + i * 18, 42, 2.4);
        ctx.globalAlpha = 1;
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW), 64, FX + sx * (g.faceW + 3), 82, FX + sx * (g.faceW - 1), 98, 5);
      },
    },
    mopFringe: {
      dome(ctx, p, g) { dome(ctx, p, g, 22, 14, 126);
        ctx.globalAlpha = 0.45;
        band(ctx, dk(p.hair, 1.55), FX - g.faceW - 2, 46, FX - 8, 32, FX + g.faceW - 6, 44, 4);
        ctx.globalAlpha = 1;
      },
      front(ctx, p, g) {
        const fy = p.fringeY || 102;
        hairlineShadow(ctx, p, fy - 4);
        blob(ctx, p.hair, [[FX - g.faceW - 6, 92], [FX - g.faceW - 2, 54], [FX, 44], [FX + g.faceW + 2, 54], [FX + g.faceW + 6, 92], [FX, 84]]);
        strandRow(ctx, p.hair, FX - g.faceW - 6, FX + g.faceW + 6, 80, [fy, fy - 6, fy + 2, fy - 3, fy + 3, fy - 6, fy, fy - 2]);
        sheen(ctx, p, 48, 40);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW + 2), 72, FX + sx * (g.faceW + 6), 94, FX + sx * (g.faceW + 1), 116, 7);
      },
    },
    sweptUp: {
      dome(ctx, p, g) { dome(ctx, p, g, 26, 9, 114);
        const d = p.sweep || 1;
        // upswept quiff silhouette
        P(ctx, [[FX - d * 40, 34], [FX - d * 10, 16, FX + d * 28, 14], [FX + d * 44, 13], [FX + d * 34, 28, FX + d * 46, 40], [FX + d * 10, 36, FX - d * 40, 34]]);
        ctx.fillStyle = OUT; ctx.fill();
        P(ctx, [[FX - d * 38, 36], [FX - d * 8, 19, FX + d * 27, 17], [FX + d * 41, 16], [FX + d * 31, 29, FX + d * 42, 40], [FX + d * 10, 38, FX - d * 38, 36]]);
        ctx.fillStyle = p.hair; ctx.fill();
      },
      front(ctx, p, g) {
        const d = p.sweep || 1, w = g.faceW;
        hairlineShadow(ctx, p, 76);
        hairBase(ctx, p, g, 64);
        P(ctx, [
          [FX - d * (w + 4), 92],
          [FX - d * (w + 6), 56, FX - d * (w - 18), 44],
          [FX + d * 6, 34, FX + d * (w - 8), 22],
          [FX + d * (w - 16), 46, FX + d * (w - 24), 58],
          [FX + d * (w - 34), 72, FX + d * 4, 72],
          [FX - d * 18, 88, FX - d * (w - 16), 82],
          [FX - d * (w - 4), 100, FX - d * (w + 4), 92],
        ]);
        ctx.fillStyle = p.hair; ctx.fill();
        sheen(ctx, p, 44, 36);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * w, 64, FX + sx * (w + 3), 82, FX + sx * (w - 1), 98, 5);
      },
    },
    curlyMop: {
      dome(ctx, p, g) { bumpyDome(ctx, p, g, 12, 20, 120, 9, 7); },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 92);
        for (let i = 0; i < 6; i++) {
          const x = FX - 42 + i * 17, y = 84 + (i % 2) * 9;
          disc(ctx, OUT, x, y, 12.5);
        }
        for (let i = 0; i < 6; i++) {
          const x = FX - 42 + i * 17, y = 84 + (i % 2) * 9;
          disc(ctx, p.hair, x, y, 11);
        }
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 6; i++) {
          const x = FX - 44 + i * 17, y = 80 + (i % 2) * 9;
          band(ctx, dk(p.hair, 1.6), x, y, x + 5, y - 6, x + 9, y + 1, 2.2);
        }
        ctx.globalAlpha = 1;
        for (const sx of [-1, 1]) { disc(ctx, p.hair, FX + sx * (g.faceW + 6), 92, 10); disc(ctx, p.hair, FX + sx * (g.faceW + 4), 110, 8); }
      },
    },
    bigCurls: {
      dome(ctx, p, g) { bumpyDome(ctx, p, g, 34, 4, 146, 13, 5);
        ctx.globalAlpha = 0.55;
        for (let i = 0; i < 10; i++) {
          const x = FX - 70 + i * 16, y = 28 + ((i * 29) % 4) * 16;
          band(ctx, p.hairHi || '#6b5a4c', x, y, x + 7, y - 10, x + 13, y + 2, 3);
        }
        ctx.globalAlpha = 1;
      },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 94);
        for (let i = 0; i < 7; i++) {
          const x = FX - 48 + i * 16, y = 86 + (i % 2) * 8;
          disc(ctx, OUT, x, y, 13);
        }
        for (let i = 0; i < 7; i++) {
          const x = FX - 48 + i * 16, y = 86 + (i % 2) * 8;
          disc(ctx, p.hair, x, y, 11.5);
        }
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 6; i++) disc(ctx, p.hairHi || '#6b5a4c', FX - 40 + i * 16, 84 + (i % 2) * 8, 3.5);
        ctx.globalAlpha = 1;
        for (const sx of [-1, 1]) { disc(ctx, p.hair, FX + sx * (g.faceW + 10), 96, 13); disc(ctx, p.hair, FX + sx * (g.faceW + 8), 120, 11); disc(ctx, p.hair, FX + sx * (g.faceW + 5), 140, 9); }
      },
    },
    shortCurlyGray: {
      dome(ctx, p, g) { dome(ctx, p, g, 40, 6, 108);
        // curl texture bumps on silhouette
        for (let i = 0; i < 8; i++) {
          const x = FX - 48 + i * 14;
          disc(ctx, OUT, x, 44 - (i % 2) * 4, 8);
        }
        for (let i = 0; i < 8; i++) {
          const x = FX - 48 + i * 14;
          disc(ctx, p.hair, x, 45 - (i % 2) * 4, 7);
        }
      },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 66);
        strandRow(ctx, p.hair, FX - g.faceW + 2, FX + g.faceW - 2, 58, [68, 65, 69, 66, 68]);
        for (let i = 0; i < 16; i++) {
          const x = FX - 50 + (i * 37) % 100, y = 40 + (i * 23) % 26;
          ctx.globalAlpha = 0.8; disc(ctx, '#a9a4ab', x, y, 1.8 + (i % 2)); ctx.globalAlpha = 1;
        }
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW - 1), 62, FX + sx * (g.faceW + 2), 76, FX + sx * (g.faceW - 2), 90, 4.4);
      },
    },
    cropShort: {
      dome(ctx, p, g) { dome(ctx, p, g, 34, 6, 108); },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 70);
        strandRow(ctx, p.hair, FX - g.faceW - 1, FX + g.faceW + 1, 58, [74, 70, 75, 71, 74, 70]);
        ctx.globalAlpha = 0.4;
        for (let i = 0; i < 6; i++) band(ctx, dk(p.hair, 1.5), FX - 40 + i * 15, 46, FX - 36 + i * 15, 38, FX - 32 + i * 15, 48, 2);
        ctx.globalAlpha = 1;
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW - 1), 64, FX + sx * (g.faceW + 2), 78, FX + sx * (g.faceW - 2), 92, 4);
      },
    },
    tousled: {
      dome(ctx, p, g) { dome(ctx, p, g, 28, 9, 114); },
      front(ctx, p, g) {
        const fy = p.fringeY || 96;
        hairlineShadow(ctx, p, fy - 6);
        blob(ctx, p.hair, [[FX - g.faceW - 3, 86], [FX - g.faceW + 2, 54], [FX, 46], [FX + g.faceW - 2, 54], [FX + g.faceW + 3, 86], [FX, 78]]);
        strandRow(ctx, p.hair, FX - g.faceW - 2, FX + g.faceW + 2, 76, [fy, fy - 9, fy + 2, fy - 6, fy + 1, fy - 9, fy - 2], 2);
        sheen(ctx, p, 48, 34);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW), 68, FX + sx * (g.faceW + 3), 86, FX + sx * (g.faceW - 1), 102, 5);
      },
    },
    curtain: {
      dome(ctx, p, g) { dome(ctx, p, g, 26, 10, 122); },
      front(ctx, p, g) {
        const w = g.faceW;
        hairlineShadow(ctx, p, 92);
        hairBase(ctx, p, g, 68);
        for (const sx of [-1, 1]) {
          P(ctx, [
            [FX + sx * 6, 58],
            [FX + sx * (w + 5), 60, FX + sx * (w + 2), 112],
            [FX + sx * (w - 4), 122, FX + sx * (w - 9), 108],
            [FX + sx * (w - 16), 92, FX + sx * (w - 26), 76],
            [FX + sx * 12, 68, FX + sx * 6, 58],
          ]);
          ctx.fillStyle = p.hair; ctx.fill();
        }
        sheen(ctx, p, 46, 32);
      },
    },
    longStraight: {
      dome(ctx, p, g) { dome(ctx, p, g, 26, 12, 130); },
      front(ctx, p, g) {
        const w = g.faceW;
        sideLocks(ctx, p, g, 196, 13);
        if (p.bangs === 'wispy') {
          hairlineShadow(ctx, p, 92);
          blob(ctx, p.hair, [[FX - w - 4, 80], [FX - w + 2, 52], [FX, 44], [FX + w - 2, 52], [FX + w + 4, 80], [FX, 72]]);
          for (const [x0, x1, tip] of [[-w - 2, -28, 104], [-32, -8, 96], [-12, 12, 102], [8, 32, 96], [26, w + 2, 104]]) {
            fillP(ctx, p.hair, [[FX + x0, 66], [FX + (x0 + x1) / 2, tip], [FX + x1, 66]]);
          }
        } else {
          // open center part
          hairlineShadow(ctx, p, 62);
          for (const sx of [-1, 1]) {
            P(ctx, [
              [FX + sx * 3, 42],
              [FX + sx * (w + 6), 50, FX + sx * (w + 4), 100],
              [FX + sx * (w - 4), 92, FX + sx * (w - 8), 74],
              [FX + sx * 16, 56, FX + sx * 4, 50],
              [FX + sx * 3, 46, FX + sx * 3, 42],
            ]);
            ctx.fillStyle = p.hair; ctx.fill();
          }
        }
        ctx.globalAlpha = 0.45;
        band(ctx, p.hairHi || dk(p.hair, 1.9), FX - w + 8, 48, FX, 38, FX + w - 12, 48, 3.2);
        ctx.globalAlpha = 1;
      },
    },
    longWavy: {
      dome(ctx, p, g) { dome(ctx, p, g, 24, 14, 132); },
      front(ctx, p, g) {
        const w = g.faceW;
        sideLocks(ctx, p, g, 200, 15);
        hairlineShadow(ctx, p, 60);
        for (const sx of [-1, 1]) {
          P(ctx, [
            [FX + sx * 3, 40],
            [FX + sx * (w + 8), 50, FX + sx * (w + 5), 102],
            [FX + sx * (w - 3), 94, FX + sx * (w - 7), 74],
            [FX + sx * 16, 54, FX + sx * 4, 48],
            [FX + sx * 3, 44, FX + sx * 3, 40],
          ]);
          ctx.fillStyle = p.hair; ctx.fill();
          // waves along the outer locks
          ctx.globalAlpha = 0.45;
          band(ctx, dk(p.hair, 1.7), FX + sx * (w + 4), 100, FX + sx * (w + 11), 124, FX + sx * (w + 2), 150, 3);
          band(ctx, dk(p.hair, 1.7), FX + sx * (w - 1), 140, FX + sx * (w + 8), 164, FX + sx * (w - 2), 188, 2.6);
          ctx.globalAlpha = 1;
        }
      },
    },
    updo: {
      dome(ctx, p, g) { dome(ctx, p, g, 32, 5, 104);
        disc(ctx, OUT, FX + 30, 28, 16);
        disc(ctx, p.hair, FX + 30, 28, 13.5);
        ctx.globalAlpha = 0.5; band(ctx, dk(p.hair, 1.7), FX + 20, 26, FX + 30, 17, FX + 40, 28, 2.6); ctx.globalAlpha = 1;
      },
      front(ctx, p, g) {
        hairlineShadow(ctx, p, 60);
        strandRow(ctx, p.hair, FX - g.faceW + 2, FX + g.faceW - 2, 54, [64, 60, 65, 61, 64]);
        ctx.globalAlpha = 0.5;
        for (const sx of [-1, 1]) {
          band(ctx, dk(p.hair, 1.7), FX + sx * 8, 44, FX + sx * (g.faceW - 14), 54, FX + sx * (g.faceW - 4), 70, 2.2);
          band(ctx, dk(p.hair, 1.7), FX + sx * 5, 52, FX + sx * (g.faceW - 20), 62, FX + sx * (g.faceW - 8), 80, 1.8);
        }
        ctx.globalAlpha = 1;
        // loose face-framing strands
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (g.faceW - 1), 70, FX + sx * (g.faceW + 6), 96, FX + sx * (g.faceW - 2), 126, 3.2);
      },
    },
    neatPart: {
      dome(ctx, p, g) { dome(ctx, p, g, 30, 8, 112); },
      front(ctx, p, g) {
        const d = p.sweep || 1, w = g.faceW;
        hairlineShadow(ctx, p, 80);
        hairBase(ctx, p, g, 58);
        P(ctx, [
          [FX - d * (w - 6), 52],
          [FX - d * 6, 40, FX + d * (w - 14), 46],
          [FX + d * (w - 2), 52, FX + d * (w - 2), 70],
          [FX + d * (w - 14), 62, FX + d * 10, 64],
          [FX - d * 14, 68, FX - d * (w - 20), 80],
          [FX - d * (w - 10), 70, FX - d * (w - 6), 52],
        ]);
        ctx.fillStyle = p.hair; ctx.fill();
        sheen(ctx, p, 46, 30);
        for (const sx of [-1, 1]) band(ctx, p.hair, FX + sx * (w - 1), 62, FX + sx * (w + 2), 78, FX + sx * (w - 2), 92, 4.4);
      },
    },
  };

  // ---------- hats / head accessories (over hair) ----------
  function bucketHat(ctx, p, g) {
    const w = g.faceW;
    // crown
    fillP(ctx, OUT, [[FX - w + 2, 64], [FX - w + 9, 20], [FX + w - 9, 20], [FX + w - 2, 64]]);
    fillP(ctx, '#2e3444', [[FX - w + 5, 61], [FX - w + 12, 23], [FX + w - 12, 23], [FX + w - 5, 61]]);
    ctx.globalAlpha = 0.6; band(ctx, '#49506a', FX - w + 12, 34, FX, 28, FX + w - 12, 34, 4); ctx.globalAlpha = 1;
    // stitch seam
    band(ctx, '#1b2030', FX - w + 8, 48, FX, 44, FX + w - 8, 48, 2);
    // brim
    ell(ctx, OUT, FX, 66, w + 20, 14);
    ell(ctx, '#39415a', FX, 64, w + 17, 11);
    ctx.globalAlpha = 0.55; ell(ctx, '#232838', FX, 68, w + 14, 7); ctx.globalAlpha = 1;
  }
  function ballCap(ctx, p, g) {
    const w = g.faceW;
    blob(ctx, OUT, [[FX - w - 4, 72], [FX - w, 32], [FX, 18], [FX + w, 32], [FX + w + 4, 72], [FX, 62], [FX - w + 6, 68]]);
    blob(ctx, '#1d2a4a', [[FX - w - 1, 70], [FX - w + 2, 34], [FX, 21], [FX + w - 2, 34], [FX + w + 1, 70], [FX, 62], [FX - w + 7, 66]]);
    // visor to the side-front
    ell(ctx, OUT, FX + w * 0.48, 72, w * 0.72, 11, -0.12);
    ell(ctx, '#24345e', FX + w * 0.46, 70, w * 0.66, 8.6, -0.12);
    // seams + NY mark
    band(ctx, '#14203a', FX - w + 10, 46, FX, 40, FX + w - 10, 46, 2);
    ctx.globalAlpha = 0.95;
    band(ctx, '#f0f2f8', FX - 14, 46, FX - 10, 38, FX - 6, 46, 2.6);
    band(ctx, '#f0f2f8', FX - 14, 38, FX - 10, 46, FX - 6, 38, 2.6);
    band(ctx, '#f0f2f8', FX - 2, 38, FX + 2, 42, FX - 2, 46, 2.4);
    band(ctx, '#f0f2f8', FX - 2, 42, FX + 3, 42, FX + 3, 46, 2.2);
    ctx.globalAlpha = 1;
  }
  function sunglassesOnHead(ctx, p, g) {
    const y = 52, dx = 16;
    band(ctx, '#2e2838', FX - dx - 14, y + 2, FX, y - 3, FX + dx + 14, y + 2, 3);
    for (const sx of [-1, 1]) {
      ell(ctx, OUT, FX + sx * dx, y + 4, 12, 8, sx * 0.1);
      ell(ctx, '#3b3350', FX + sx * dx, y + 4, 10, 6.4, sx * 0.1);
      ctx.globalAlpha = 0.5; ell(ctx, '#8d7ab5', FX + sx * dx - 3, y + 1.5, 3, 2); ctx.globalAlpha = 1;
    }
  }

  // ---------- clothes (bust bottom) ----------
  function neck(ctx, p) {
    fillP(ctx, OUT, [[FX - 14, 168], [FX - 13, 208], [FX + 13, 208], [FX + 14, 168]]);
    fillP(ctx, p.skin, [[FX - 11, 168], [FX - 10.5, 206], [FX + 10.5, 206], [FX + 11, 168]]);
    ctx.globalAlpha = 0.5; fillP(ctx, dk(p.skin, 0.82), [[FX - 11, 170], [FX - 10, 184], [FX + 10, 184], [FX + 11, 170]]); ctx.globalAlpha = 1;
  }
  function shoulders(ctx, color, yTop) {
    P(ctx, [
      [FX - 86, 258], [FX - 84, yTop + 14, FX - 56, yTop + 2], [FX - 30, yTop - 6, FX - 14, yTop - 8],
      [FX, yTop - 9], [FX + 14, yTop - 8], [FX + 30, yTop - 6, FX + 56, yTop + 2], [FX + 84, yTop + 14, FX + 86, 258],
    ]);
    ctx.fillStyle = OUT; ctx.fill();
    P(ctx, [
      [FX - 83, 258], [FX - 81, yTop + 16, FX - 54, yTop + 5], [FX - 29, yTop - 3, FX - 13, yTop - 5],
      [FX, yTop - 6], [FX + 13, yTop - 5], [FX + 29, yTop - 3, FX + 54, yTop + 5], [FX + 81, yTop + 16, FX + 83, 258],
    ]);
    ctx.fillStyle = color; ctx.fill();
  }
  const Clothes = {
    crew(ctx, p, o) { shoulders(ctx, o.c1, 206); band(ctx, dk(o.c1, 0.7), FX - 22, 206, FX, 212, FX + 22, 206, 5); },
    tee(ctx, p, o) {
      shoulders(ctx, o.c1, 206);
      band(ctx, dk(o.c1, 0.75), FX - 20, 205, FX, 211, FX + 20, 205, 4.5);
      if (o.stripes) for (let i = 0; i < 3; i++) {
        band(ctx, o.stripes[i % o.stripes.length], FX - 80, 226 + i * 12, FX, 231 + i * 12, FX + 80, 226 + i * 12, 4);
      }
    },
    polo(ctx, p, o) {
      shoulders(ctx, o.c1, 206);
      fillP(ctx, dk(o.c1, 0.8), [[FX - 20, 202], [FX - 26, 214], [FX - 8, 228], [FX - 2, 212]]);
      fillP(ctx, dk(o.c1, 0.8), [[FX + 20, 202], [FX + 26, 214], [FX + 8, 228], [FX + 2, 212]]);
      fillP(ctx, dk(o.c1, 0.9), [[FX - 4, 214], [FX + 4, 214], [FX + 3, 240], [FX - 3, 240]]);
      disc(ctx, '#d8d4cc', FX, 222, 1.6); disc(ctx, '#d8d4cc', FX, 231, 1.6);
    },
    hoodie(ctx, p, o) {
      shoulders(ctx, o.c1, 204);
      // hood bulk
      band(ctx, dk(o.c1, 0.82), FX - 46, 212, FX, 200, FX + 46, 212, 14);
      // drawstrings
      band(ctx, '#e8e4dc', FX - 12, 214, FX - 13, 232, FX - 10, 248, 2.4);
      band(ctx, '#e8e4dc', FX + 12, 214, FX + 13, 232, FX + 10, 248, 2.4);
      disc(ctx, '#c9c4ba', FX - 10, 249, 2.4); disc(ctx, '#c9c4ba', FX + 10, 249, 2.4);
    },
    blazer(ctx, p, o) {
      shoulders(ctx, o.c1, 204);
      // shirt V
      fillP(ctx, o.shirt || '#f2f3f6', [[FX - 22, 202], [FX, 234], [FX + 22, 202], [FX + 12, 200], [FX, 210], [FX - 12, 200]]);
      // lapels
      fillP(ctx, dk(o.c1, 0.8), [[FX - 24, 201], [FX - 2, 232], [FX - 12, 246], [FX - 34, 214]]);
      fillP(ctx, dk(o.c1, 0.8), [[FX + 24, 201], [FX + 2, 232], [FX + 12, 246], [FX + 34, 214]]);
      if (o.piping) {
        band(ctx, o.piping, FX - 26, 205, FX - 12, 226, FX - 4, 240, 2.2);
        band(ctx, o.piping, FX + 26, 205, FX + 12, 226, FX + 4, 240, 2.2);
      }
      if (o.tie) {
        fillP(ctx, o.tie, [[FX - 5, 208], [FX + 5, 208], [FX + 7, 244], [FX, 254], [FX - 7, 244]]);
        if (o.tieStripe) for (let i = 0; i < 3; i++) band(ctx, o.tieStripe, FX - 6, 216 + i * 12, FX, 219 + i * 12, FX + 6, 214 + i * 12, 3);
        fillP(ctx, dk(o.tie, 0.8), [[FX - 5, 208], [FX + 5, 208], [FX + 3.5, 214], [FX - 3.5, 214]]);
      }
    },
    jacketTee(ctx, p, o) { // open jacket over tee
      shoulders(ctx, o.c2 || '#e8e6e0', 206);
      fillP(ctx, OUT, [[FX - 86, 258], [FX - 84, 214], [FX - 56, 203], [FX - 30, 210], [FX - 22, 258]]);
      fillP(ctx, OUT, [[FX + 86, 258], [FX + 84, 214], [FX + 56, 203], [FX + 30, 210], [FX + 22, 258]]);
      fillP(ctx, o.c1, [[FX - 83, 258], [FX - 81, 216], [FX - 55, 206], [FX - 32, 212], [FX - 25, 258]]);
      fillP(ctx, o.c1, [[FX + 83, 258], [FX + 81, 216], [FX + 55, 206], [FX + 32, 212], [FX + 25, 258]]);
      band(ctx, dk(o.c2 || '#e8e6e0', 0.75), FX - 18, 206, FX, 211, FX + 18, 206, 4);
      if (o.letters) { // tiny red letters hint on jacket
        ctx.globalAlpha = 0.9;
        for (let i = 0; i < 4; i++) fillP(ctx, o.letters, [[FX - 70 + 0, 228 + i * 0], [FX - 64, 228], [FX - 64, 232], [FX - 70, 232]]);
        ctx.globalAlpha = 1;
      }
      if (o.straps) {
        fillP(ctx, o.straps, [[FX - 58, 205], [FX - 44, 210], [FX - 52, 258], [FX - 66, 258]]);
        fillP(ctx, o.straps, [[FX + 58, 205], [FX + 44, 210], [FX + 52, 258], [FX + 66, 258]]);
      }
    },
    knit(ctx, p, o) { // xinyao crochet top
      shoulders(ctx, o.c1, 208);
      ctx.globalAlpha = 0.35;
      for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
        disc(ctx, dk(o.c1, 0.85), FX - 72 + i * 18 + (r % 2) * 9, 222 + r * 14, 3);
      }
      ctx.globalAlpha = 1;
      band(ctx, dk(o.c1, 0.8), FX - 24, 208, FX, 218, FX + 24, 208, 3);
      // necklace
      band(ctx, '#d9b24e', FX - 12, 208, FX, 220, FX + 12, 208, 1.6);
      disc(ctx, '#f3e3b0', FX, 222, 2.4);
    },
    sweaterStripe(ctx, p, o) { // anoushka — cream + navy stripes, open collar
      shoulders(ctx, o.c1, 206);
      fillP(ctx, dk(o.c1, 0.94), [[FX - 26, 203], [FX, 232], [FX + 26, 203], [FX + 18, 199], [FX, 222], [FX - 18, 199]]);
      for (let i = 0; i < 3; i++) band(ctx, o.c2, FX - 80, 232 + i * 10, FX, 237 + i * 10, FX + 80, 232 + i * 10, 3.4);
    },
    windbreaker(ctx, p, o) {
      shoulders(ctx, o.c1, 205);
      band(ctx, o.c2 || '#8b93a4', FX - 36, 208, FX, 199, FX + 36, 208, 9); // gray collar
      band(ctx, dk(o.c1, 0.7), FX - 1, 212, FX, 234, FX + 1, 256, 2.6);    // zip
      disc(ctx, dk(o.c1, 0.6), FX, 214, 2);
      if (o.straps) {
        fillP(ctx, o.straps, [[FX - 54, 206], [FX - 40, 212], [FX - 48, 258], [FX - 62, 258]]);
        fillP(ctx, o.straps, [[FX + 54, 206], [FX + 40, 212], [FX + 48, 258], [FX + 62, 258]]);
      }
      if (o.cord) { // red lanyard / camera cord
        band(ctx, o.cord, FX - 20, 208, FX - 24, 232, FX - 18, 256, 3);
        band(ctx, o.cord, FX + 20, 208, FX + 24, 232, FX + 18, 256, 3);
      }
    },
    tiedye(ctx, p, o) {
      shoulders(ctx, '#f2efe8', 206);
      ctx.globalAlpha = 0.55;
      ell(ctx, '#f6a23c', FX - 40, 232, 16, 12);
      ell(ctx, '#f6d13c', FX + 20, 226, 18, 13);
      ell(ctx, '#e8743c', FX + 52, 244, 13, 10);
      ell(ctx, '#f6c23c', FX - 8, 250, 15, 11);
      ctx.globalAlpha = 1;
      band(ctx, '#d8d4c8', FX - 20, 206, FX, 211, FX + 20, 206, 4);
      if (o.straps) {
        fillP(ctx, o.straps, [[FX - 56, 205], [FX - 42, 211], [FX - 50, 258], [FX - 64, 258]]);
        fillP(ctx, o.straps, [[FX + 56, 205], [FX + 42, 211], [FX + 50, 258], [FX + 64, 258]]);
      }
    },
    blouse(ctx, p, o) { // xiaoxuan — white blazer/blouse
      shoulders(ctx, o.c1, 206);
      fillP(ctx, dk(o.c1, 0.88), [[FX - 24, 203], [FX - 4, 230], [FX - 14, 244], [FX - 32, 214]]);
      fillP(ctx, dk(o.c1, 0.88), [[FX + 24, 203], [FX + 4, 230], [FX + 14, 244], [FX + 32, 214]]);
      fillP(ctx, o.c2 || '#1d1c22', [[FX - 10, 206], [FX + 10, 206], [FX + 6, 236], [FX - 6, 236]]);
    },
  };

  // ---------- small accessories ----------
  function pearlEarrings(ctx, p, g, drop) {
    for (const sx of [-1, 1]) {
      const x = FX + sx * (g.faceW + 3), y = EYE_Y + 20;
      if (drop) { band(ctx, '#c9c4cc', x, y, x, y + 4, x, y + 7, 1.4); disc(ctx, OUT, x, y + 9, 3.6); disc(ctx, '#f0ecf2', x, y + 9, 2.6); disc(ctx, '#ffffff', x - 0.8, y + 8.2, 0.9); }
      else { disc(ctx, OUT, x, y + 3, 3.2); disc(ctx, '#f0ecf2', x, y + 3, 2.3); disc(ctx, '#ffffff', x - 0.7, y + 2.3, 0.8); }
    }
  }
  function airpods(ctx, p, g) {
    for (const sx of [-1, 1]) {
      const x = FX + sx * (g.faceW + 4), y = EYE_Y + 12;
      fillP(ctx, '#f4f4f6', [[x - 1.6, y], [x + 1.6, y], [x + 1.2, y + 10], [x - 1.2, y + 10]]);
      disc(ctx, '#f4f4f6', x, y, 3);
    }
  }

  // ---------- master draw ----------
  function drawBust(ctx, p, headOnly) {
    const g = {
      faceW: p.faceW || 52,
      chinW: p.chinW || 16,
      chinY: p.chinY || CHIN_Y,
      chinR: p.chinR || 7,
      eyeDX: p.eyeDX || 27,
      eyeS: p.eyeS || 1,
    };
    // back hair (behind neck/body)
    if (p.backHair === 'long' || p.backHair === 'wavy') {
      const w = g.faceW, wob = p.backHair === 'wavy' ? 10 : 3;
      P(ctx, [
        [FX - w - 12, 90],
        [FX - w - 26 - wob, 150, FX - w - 18, 236],
        [FX - w - 2, 244], [FX + w + 2, 244], [FX + w + 18, 236],
        [FX + w + 26 + wob, 150, FX + w + 12, 90],
        [FX, 60], [FX - w - 12, 90],
      ]);
      ctx.fillStyle = OUT; ctx.fill();
      P(ctx, [
        [FX - w - 10, 92],
        [FX - w - 23 - wob, 150, FX - w - 15, 233],
        [FX - w, 241], [FX + w, 241], [FX + w + 15, 233],
        [FX + w + 23 + wob, 150, FX + w + 10, 92],
        [FX, 64], [FX - w - 10, 92],
      ]);
      ctx.fillStyle = dk(p.hair, 0.82); ctx.fill();
    } else if (p.backHair === 'puff') { // around-skull silhouette for big hair
      ell(ctx, dk(p.hair, 0.8), FX, 108, g.faceW + 26, 86);
    }
    if (p.hairStyle) HairStyles[p.hairStyle].dome(ctx, p, g);
    if (!headOnly) {
      neck(ctx, p);
      Clothes[p.clothes.type](ctx, p, p.clothes);
    } else {
      // small neck stub so the head doesn't float
      fillP(ctx, OUT, [[FX - 13, 172], [FX - 12, 198], [FX + 12, 198], [FX + 13, 172]]);
      fillP(ctx, p.skin, [[FX - 10, 172], [FX - 9, 195], [FX + 9, 195], [FX + 10, 172]]);
    }
    drawFace(ctx, p, g);
    drawEyes(ctx, p, g);
    drawNose(ctx, p);
    drawMouth(ctx, p);
    if (p.hairStyle) HairStyles[p.hairStyle].front(ctx, p, g);
    drawGlasses(ctx, p, g);
    if (p.hat === 'bucket') bucketHat(ctx, p, g);
    if (p.hat === 'cap') ballCap(ctx, p, g);
    if (p.headSun) sunglassesOnHead(ctx, p, g);
    if (p.earrings) pearlEarrings(ctx, p, g, p.earrings === 'drop');
    if (p.airpods) airpods(ctx, p, g);
  }

  // ---------- the cast ----------
  const SKIN = { fair: '#ffe3cf', light: '#f9d6ba', tan: '#eec39e', brown: '#c98e5f', deep: '#a9744d' };
  const CAST = {
    guanya:   { skin: SKIN.light, hair: '#241f28', hairStyle: 'shortNeat', eyes: 'calm', mouth: 'smile', faceW: 50, chinW: 14, chinY: 187, chinR: 7, browW: 4,
                clothes: { type: 'crew', c1: '#26242c' } },
    xiaoxuan: { skin: SKIN.fair, hair: '#2e2521', hairStyle: 'longStraight', bangs: 'center', backHair: 'long', eyes: 'big', mouth: 'grin', glasses: 'roundGold',
                faceW: 48, chinW: 13, chinY: 181, eyeS: 1.04, blush: true, earrings: false, hairHi: '#6b4e38',
                clothes: { type: 'blouse', c1: '#f3f1ee', c2: '#1d1c22' } },
    eliot:    { skin: SKIN.light, hair: '#2b2531', hairStyle: 'sideSwept', sweep: 1, eyes: 'crescent', mouth: 'smile', glasses: 'rect',
                faceW: 50, chinW: 15, chinY: 186, clothes: { type: 'crew', c1: '#3f4148' } },
    chaoyi:   { skin: SKIN.light, hair: '#262130', hairStyle: 'sweptUp', sweep: 1, eyes: 'calm', mouth: 'grin', mouthW: 18, browW: 3.8, glasses: 'squareFade',
                faceW: 51, chinW: 16, chinY: 185, clothes: { type: 'polo', c1: '#5c6b6a' } },
    zeji:     { skin: SKIN.tan, hair: '#241f2a', hairStyle: 'fringeFull', fringeY: 97, eyes: 'calm', mouth: 'smile', mustache: 'faint', browW: 3.8, glasses: 'browline',
                faceW: 54, chinW: 19, chinY: 186, clothes: { type: 'tee', c1: '#d9b98a' } },
    jin:      { skin: SKIN.light, hair: '#241f28', hairStyle: 'tousled', fringeY: 100, hat: 'bucket', eyes: 'calm', mouth: 'smile', hideEars: false,
                faceW: 49, chinW: 13, chinY: 184, glasses: 'roundDark', mole: [-42, 16],
                clothes: { type: 'windbreaker', c1: '#5b6472', c2: '#4f5866', cord: '#c33b3b', straps: '#262a33' } },
    giri:     { skin: '#a9744d', hair: '#3a3338', hairStyle: 'shortCurlyGray', eyes: 'calm', eyeH: 9, mouth: 'grin', mouthW: 20, browW: 4.6, mustache: true,
                faceW: 56, chinW: 22, chinY: 186, chinR: 9, earSize: 11,
                clothes: { type: 'tiedye', straps: '#2e3240' } },
    anoushka: { skin: SKIN.brown, hair: '#2e241e', hairStyle: 'longStraight', bangs: 'center', backHair: 'long', eyes: 'big', mouth: 'grin', earrings: 'stud', browW: 3.6,
                faceW: 45, chinW: 12, chinY: 185, blush: true, hairHi: '#5a4332',
                clothes: { type: 'sweaterStripe', c1: '#f1ead8', c2: '#2a3353' } },
    wenli:    { skin: SKIN.light, hair: '#27222e', hairStyle: 'sideSwept', sweep: 1, eyes: 'calm', mouth: 'grin', browW: 3.8,
                faceW: 48, chinW: 13, chinY: 187, clothes: { type: 'crew', c1: '#33313c' } },
    cunxi:    { skin: SKIN.light, hair: '#2c2531', hairStyle: 'mopFringe', fringeY: 105, eyes: 'calm', mouth: 'grin', mouthW: 20, earSize: 12, mole: [-3, 50],
                faceW: 56, chinW: 21, chinR: 9, chinY: 186, airpods: true,
                clothes: { type: 'hoodie', c1: '#8b8e99' } },
    alexis:   { skin: SKIN.fair, hair: '#2b241f', hairHi: '#6b5748', hairStyle: 'longStraight', bangs: 'center', backHair: 'long', eyes: 'calm', mouth: 'neutral',
                glasses: 'roundGold', faceW: 48, chinW: 13, chinY: 182, mole: [-2, -38],
                clothes: { type: 'jacketTee', c1: '#2c2a30', c2: '#f0efeb', letters: '#b33a3a', straps: '#a9adb3' } },
    tonghe:   { skin: SKIN.light, hair: '#241f28', hairStyle: 'sweptUp', sweep: -1, eyes: 'calm', mouth: 'smile', browW: 4.4, earSize: 12,
                faceW: 50, chinW: 15, chinY: 186,
                clothes: { type: 'blazer', c1: '#232633', shirt: '#f4f5f8', tie: '#2a3a5c' } },
    lingxiao: { skin: SKIN.light, hair: '#262230', hairStyle: 'fringeFull', fringeY: 90, eyes: 'calm', mouth: 'smile', glasses: 'rect', browW: 4.2,
                faceW: 53, chinW: 19, chinY: 184, chinR: 9,
                clothes: { type: 'hoodie', c1: '#232028' } },
    angchen:  { skin: SKIN.tan, hair: '#332c30', hairStyle: 'mopFringe', fringeY: 106, eyes: 'calm', mouth: 'smile', glasses: 'roundGold',
                faceW: 54, chinW: 18, chinY: 186, chinR: 9,
                clothes: { type: 'jacketTee', c1: '#3a3d45', c2: '#f0efeb' } },
    yutong:   { skin: SKIN.light, hair: '#28222c', hairStyle: 'tousled', fringeY: 92, eyes: 'calm', mouth: 'neutral', mustache: 'faint',
                glasses: 'roundThin', faceW: 54, chinW: 19, chinR: 9, chinY: 184,
                clothes: { type: 'windbreaker', c1: '#2d3a55', c2: '#9aa2b0' } },
    jia:      { skin: SKIN.light, hair: '#241f2a', hairStyle: 'fringeFull', fringeY: 95, eyes: 'calm', mouth: 'neutral', browW: 5.2, browUp: 12,
                faceW: 48, chinW: 14, chinY: 187, clothes: { type: 'crew', c1: '#1f1e24' } },
    xinyao:   { skin: SKIN.fair, hair: '#2a2430', hairStyle: 'updo', headSun: true, eyes: 'crescent', mouth: 'grin', mouthW: 18, earrings: 'drop', blush: true,
                faceW: 48, chinW: 13, chinY: 182,
                clothes: { type: 'knit', c1: '#f4ead8' } },
    chenyuan: { skin: SKIN.light, hair: '#262130', hairStyle: 'tousled', fringeY: 92, hat: 'cap', eyes: 'big', eyeS: 0.95, mouth: 'grin',
                faceW: 50, chinW: 16, chinR: 8, chinY: 184,
                clothes: { type: 'jacketTee', c1: '#efe9da', c2: '#f4bd3c', straps: '#2c3350' } },
    wenhan:   { skin: SKIN.light, hair: '#241f2a', hairStyle: 'mopFringe', fringeY: 100, eyes: 'crescent', mouth: 'grin',
                faceW: 50, chinW: 14, chinY: 186,
                clothes: { type: 'tee', c1: '#f2f1ec', stripes: ['#3a56a8', '#e8b43a'] } },
    tairan:   { skin: SKIN.light, hair: '#17161a', hairHi: '#34323c', hairStyle: 'sweptUp', sweep: 1, eyes: 'crescent', mouth: 'grin',
                faceW: 51, chinW: 15, chinY: 186,
                clothes: { type: 'tee', c1: '#1b1b20' } },
    xiaofeng: { skin: SKIN.light, hair: '#191a1e', hairHi: '#33353c', hairStyle: 'fringeFull', fringeY: 96, eyes: 'calm', mouth: 'neutral', glasses: 'rect',
                faceW: 52, chinW: 16, chinY: 185,
                clothes: { type: 'tee', c1: '#272b36' } },
    haotian:  { skin: SKIN.light, hair: '#1c1a1e', hairHi: '#3a3640', hairStyle: 'mopFringe', fringeY: 99, eyes: 'calm', mouth: 'smile', glasses: 'rect',
                faceW: 50, chinW: 14, chinY: 185,
                clothes: { type: 'hoodie', c1: '#24262b', c2: '#6e7889' } },
  };

  // ---------- baking (browser) ----------
  function renderInto(ctx, id, headOnly, size) {
    const p = CAST[id]; if (!p) return;
    ctx.save();
    if (headOnly) {
      // head box in 256-space → fill the square
      const hb = p.hat || p.headSun ? [FX - 78, 8, 156, 196] : (p.hairStyle === 'bigCurls' ? [FX - 92, 2, 184, 206] : [FX - 72, 22, 144, 182]);
      const s = size / Math.max(hb[2], hb[3]);
      ctx.scale(s, s);
      ctx.translate(-hb[0] - (hb[2] - Math.max(hb[2], hb[3])) / 2, -hb[1] - (hb[3] - Math.max(hb[2], hb[3])) / 2);
    } else {
      ctx.scale(size / 256, size / 256);
    }
    drawBust(ctx, p, headOnly);
    ctx.restore();
  }
  const _cache = {};
  function bake(id, variant, size) {
    const key = id + '|' + variant + '|' + size;
    if (_cache[key]) return _cache[key];
    // draw at 4x then step down for clean anti-aliased lines
    const hi = document.createElement('canvas');
    const hiSize = size * 4;
    hi.width = hiSize; hi.height = hiSize;
    const hctx = hi.getContext('2d');
    hctx.save(); hctx.scale(4, 4); renderInto(hctx, id, variant === 'head', size); hctx.restore();
    let cur = hi, curSize = hiSize;
    while (curSize > size * 2) {
      const next = document.createElement('canvas');
      next.width = curSize / 2; next.height = curSize / 2;
      const nctx = next.getContext('2d');
      nctx.imageSmoothingEnabled = true;
      nctx.drawImage(cur, 0, 0, curSize / 2, curSize / 2);
      cur = next; curSize /= 2;
    }
    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.drawImage(cur, 0, 0, size, size);
    _cache[key] = out;
    return out;
  }

  return { CAST, drawBust, renderInto, bake };
})();
