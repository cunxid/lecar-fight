// LeCAR FIGHT — stage background painter (owned file; drawn every frame)
// "CMU The Cut" at golden hour — Smash-style layered parallax:
// warm sky bands -> sun/clouds/birds/kite -> far campus -> Hamerschlag + Gates
// -> Walking to the Sky -> hedge/lawn/Fence/Scotty -> students + robot dog -> leaves.
// Fighter band (y 250-470) kept low-contrast: haze overlay + close-value silhouettes.
'use strict';

STAGE_BG.mall = (function () {
  const sr = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- precomputed layouts (once) ----------
  const SKY = ['#27395c', '#2c3e62', '#324468', '#394a6d', '#414e72', '#4a5276',
    '#545578', '#5f5879', '#6b5b79', '#785e77', '#866274', '#956770',
    '#a46d6a', '#b47563', '#c47e5c', '#d48955'];
  const BH = 26; // band height; 16 bands cover y 0..416
  const CLOUDS = [], WISPS = [], LEAVES = [], WALKERS = [], SPARKS = [], GLOWIN = [];
  for (let i = 0; i < 5; i++) CLOUDS.push({ y: 38 + sr(i) * 102, s: 0.7 + sr(i + 9) * 0.9, v: 7 + sr(i + 20) * 8, o: sr(i + 31) * 1200 });
  for (let i = 0; i < 6; i++) WISPS.push({ y: 14 + sr(i + 50) * 140, w: 90 + sr(i + 61) * 170, v: 3.5 + sr(i + 72) * 4, o: sr(i + 83) * 1400 });
  const LEAFC = ['#d98a46', '#c96f3e', '#e8aa52', '#b05538'];
  for (let i = 0; i < 20; i++) LEAVES.push({ x: sr(i + 101) * 960, v: 20 + sr(i + 113) * 24, ph: sr(i + 127) * 6.28, c: LEAFC[i % 4], s: 3 + sr(i + 139) * 1.8 });
  const WKC = ['#3f3850', '#473b4e', '#3a3b52', '#443e4f'], PKC = ['#8a4a42', '#48666e', '#79683c', '#5a4a68'];
  for (let i = 0; i < 4; i++) WALKERS.push({ o: sr(i + 151) * 900, v: (i % 2 ? 1 : -1) * (9 + sr(i + 163) * 7), c: WKC[i], pk: PKC[i], ph: sr(i + 171) * 6 });
  for (let i = 0; i < 12; i++) SPARKS.push({ x: 70 + sr(i + 177) * 820, y: 150 + sr(i + 191) * 110, ph: sr(i + 203) * 6.28 });
  const GTH = [-0.1, 0.02, 0.05, 0.07, 0.3, 0.55]; // dusk level at which each Gates window flicks on
  for (let i = 0; i < 6; i++) GLOWIN.push({ x: 752 + sr(i + 221) * 188, y: i % 3 === 0 ? 295 : (i % 3 === 1 ? 335 : 375), th: GTH[i] }); // lit Gates windows
  const FARCL = []; // farthest cloud slab layer (slowest drift)
  for (let i = 0; i < 3; i++) FARCL.push({ y: 56 + sr(i + 231) * 150, w: 150 + sr(i + 241) * 150, v: 1.6 + sr(i + 251) * 1.6, o: sr(i + 261) * 1500 });
  const STARS = [];
  for (let i = 0; i < 12; i++) STARS.push({ x: 10 + (((i * 2654435761) >>> 0) % 936), y: 6 + ((i * 40503 + 7) % 118), ph: sr(i + 271) * 6.28 });
  const HAMTH = [0.52, 0.15, 0.68, 0.26, 0.03, 0.44, 0.78, 0.2, 0.6]; // Hamerschlag lower-row ignition order
  const FARWIN = [], FWTH = [0.055, 0.3, 0.14, 0.5, 0.72, 0.1, 0.4, 0.62, 0.22, 0.34, 0.8];
  for (let i = 0; i < 11; i++) FARWIN.push({ x: i < 7 ? 512 + i * 21 : 366 + (i - 7) * 26, y: i < 7 ? 362 + (i % 2) * 26 : 356 + (i % 3) * 22, th: FWTH[i] });
  const TUFTS = [], TUFC = ['#4a6440', '#5e7c4b', '#52704a', '#466038'];
  for (let i = 0; i < 16; i++) TUFTS.push({ x: 14 + (((i * 2654435761) >>> 0) % 930), y: 448 + ((i * 97 + 13) % 19), ph: sr(i + 281) * 6.28, c: TUFC[i % 4] });
  const TLEAF = [{ cy: 9.5, dx: 0, ph: 0.5 }, { cy: 12.5, dx: -16, ph: 2.6 }, { cy: 15.5, dx: -34, ph: 4.4 }]; // leaves shed by the big tree
  const VOFF = [[0, 0], [-14, 7], [-28, 13], [-42, 20], [-14, -6], [-28, -12], [-42, -19]]; // V-formation slots
  const LREC = (() => { // "LeCAR!" as pixel strokes (headless-safe, no fillText) — merged-run rects centered on 0
    const G = {
      L: ['100', '100', '100', '100', '111'], e: ['011', '101', '111', '100', '011'],
      C: ['011', '100', '100', '100', '011'], A: ['010', '101', '111', '101', '101'],
      R: ['110', '101', '110', '101', '101'], '!': ['1', '1', '1', '0', '1'],
    };
    const out = []; let cx = 0; const S = 2;
    for (const ch of 'LeCAR!') {
      const g = G[ch];
      for (let r = 0; r < 5; r++) {
        let c = 0;
        while (c < g[r].length) {
          if (g[r][c] === '1') { let c2 = c; while (c2 < g[r].length && g[r][c2] === '1') c2++; out.push([cx + c * S, r * S, (c2 - c) * S, S]); c = c2; }
          else c++;
        }
      }
      cx += (g[0].length + 1) * S;
    }
    const wTot = cx - S;
    for (const rc of out) rc[0] -= wTot / 2;
    return out;
  })();

  function dith(ctx, y, c, k) { // one checkered 4px row to soften a band seam
    ctx.fillStyle = c;
    for (let x = 0; x < W; x += 16) ctx.fillRect(x + (((x >> 4) + k) & 1) * 8, y, 8, 4);
  }
  function puff(ctx, x, y, s) { // cumulus, warm-lit from below-right
    ctx.fillStyle = '#b98391'; ctx.fillRect(x - 33 * s, y + 5 * s, 70 * s, 5 * s);
    ctx.fillStyle = '#e9c3ae';
    ctx.fillRect(x - 40 * s, y - 3 * s, 84 * s, 9 * s);
    ctx.fillRect(x - 24 * s, y - 11 * s, 46 * s, 9 * s);
    ctx.fillRect(x - 8 * s, y - 17 * s, 24 * s, 7 * s);
    ctx.fillStyle = '#f9e2bd';
    ctx.fillRect(x - 22 * s, y - 13 * s, 16 * s, 3 * s);
    ctx.fillRect(x + 18 * s, y - 9 * s, 16 * s, 3 * s);
    ctx.fillRect(x + 8 * s, y + 1 * s, 26 * s, 3 * s);
  }
  function walker(ctx, x, y, ph, dir, c, pk) { // tiny strolling student, feet at y
    const leg = Math.sin(ph) * 2.2, bob = Math.abs(Math.cos(ph)) * 0.8;
    ctx.fillStyle = c;
    ctx.fillRect(x - 2.5, y - 12 - bob, 5, 6.5);            // torso
    ctx.fillRect(x - 1.5, y - 15.5 - bob, 3.2, 3.2);        // head
    ctx.fillRect(x - 1.5 + leg, y - 6, 2, 6);               // legs
    ctx.fillRect(x - 0.5 - leg, y - 6, 2, 6);
    ctx.fillStyle = pk;                                      // backpack
    ctx.fillRect(x - dir * 4.2, y - 11.4 - bob, 2.6, 4.6);
  }

  return function (ctx, time) {
    const t = time;
    const du = 0.5 - 0.5 * Math.cos(t * 0.08); // dusk cycle (~79s): 0 = gold, 1 = deep dusk
    // ===== golden-hour sky repaint (explicit bands + dithered seams) =====
    for (let i = 0; i < SKY.length; i++) { ctx.fillStyle = SKY[i]; ctx.fillRect(0, i * BH, W, BH + 1); }
    for (let i = 1; i < SKY.length; i++) dith(ctx, i * BH - 4, SKY[i], i);
    ctx.fillStyle = '#dc9252'; ctx.fillRect(0, 416, W, 44); // horizon glow floor (behind hedge)
    ctx.fillStyle = withAlpha('#b8512e', 0.2 * du); ctx.fillRect(0, 416, W, 44);   // horizon reddens...
    ctx.fillStyle = withAlpha('#ff8a46', 0.06 * du); ctx.fillRect(0, 300, W, 116);
    ctx.fillStyle = withAlpha('#131233', 0.17 * du); ctx.fillRect(0, 0, W, 300);   // ...while the zenith deepens
    if (du > 0.32) { // first stars blink in as dusk deepens
      for (let i = 0; i < STARS.length; i++) {
        const s = STARS[i];
        ctx.fillStyle = withAlpha('#e8ecff', (du - 0.32) / 0.68 * (0.3 + 0.22 * Math.sin(t * 1.7 + s.ph)));
        ctx.fillRect(s.x, s.y, 1.6, 1.6);
      }
    }

    // ===== sun + halo (above fighter band; slowly sinking with dusk) =====
    const sx = 645, sy = 190 + du * 30, pulse = 0.5 + 0.5 * Math.sin(t * 0.7);
    ctx.fillStyle = '#ffce6e';
    ctx.globalAlpha = 0.04 + 0.02 * pulse; ctx.beginPath(); ctx.arc(sx, sy, 92, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 0.08 + 0.02 * pulse; ctx.beginPath(); ctx.arc(sx, sy, 64, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 0.13 + 0.02 * pulse; ctx.beginPath(); ctx.arc(sx, sy, 44, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = withAlpha('#ffe2a0', 0.12); ctx.fillRect(sx - 150, sy - 1.5, 300, 3); // lens glare
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(sx, sy, 29, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(sx, sy, 21, 0, 6.3); ctx.fill();
    ctx.fillStyle = withAlpha('#ff7a36', 0.35 * du); ctx.beginPath(); ctx.arc(sx, sy, 29, 0, 6.3); ctx.fill(); // disc reddens as it sinks
    ctx.fillStyle = withAlpha('#ffe9b0', 0.5); // slat clouds crossing the disc
    ctx.fillRect(sx - 52, sy - 8, 104, 3); ctx.fillRect(sx - 38, sy + 4, 86, 2.5); ctx.fillRect(sx - 60, sy + 14, 70, 2);

    // ===== clouds: far slabs, slow wisps, then warm cumulus (3 drift speeds) =====
    for (let i = 0; i < FARCL.length; i++) {
      const c = FARCL[i], x = ((c.o + t * c.v) % (W + 460)) - 230;
      ctx.fillStyle = withAlpha('#8f7390', 0.32);
      ctx.fillRect(x, c.y, c.w, 5); ctx.fillRect(x + c.w * 0.14, c.y - 3, c.w * 0.62, 3); ctx.fillRect(x + c.w * 0.3, c.y + 5, c.w * 0.5, 2.5);
    }
    for (let i = 0; i < WISPS.length; i++) {
      const c = WISPS[i], x = ((c.o + t * c.v) % (W + 300)) - 150;
      ctx.fillStyle = withAlpha('#d9b2b4', 0.5);
      ctx.fillRect(x, c.y, c.w, 3); ctx.fillRect(x + c.w * 0.2, c.y + 3, c.w * 0.6, 2);
    }
    for (let i = 0; i < CLOUDS.length; i++) {
      const c = CLOUDS[i], x = ((c.o + t * c.v) % (W + 260)) - 130;
      puff(ctx, x, c.y, c.s);
      const prox = 1 - Math.min(1, Math.abs(x - sx) / 420); // sunset rim light, strongest near the sun
      ctx.fillStyle = withAlpha('#ffc27a', 0.3 + 0.35 * prox);
      ctx.fillRect(x - 30 * c.s, c.y + 8 * c.s, 62 * c.s, 2.2 * c.s);
      ctx.fillStyle = withAlpha('#ffe2a0', 0.2 + 0.3 * prox);
      ctx.fillRect(x + (x < sx ? 18 : -34) * c.s, c.y - 5 * c.s, 16 * c.s, 2 * c.s);
    }

    // ===== birds (two flocks, flapping) =====
    ctx.strokeStyle = '#473c58'; ctx.lineWidth = 1.5;
    for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) {
      const bx = ((t * (22 + f * 9) + i * 30 + f * 470) % (W + 160)) - 80;
      const by = 92 + f * 46 + Math.sin(t * 1.1 + i * 1.9 + f) * 6 + (i % 2) * 9;
      const fl = Math.sin(t * 7.5 + i * 1.7 + f * 2) * 3;
      ctx.beginPath(); ctx.moveTo(bx - 4.5, by - fl); ctx.lineTo(bx, by); ctx.lineTo(bx + 4.5, by - fl); ctx.stroke();
    }
    const vph = (t + 5) % 21; // migrating V crosses the sky every ~21s
    if (vph < 7.6) {
      const ci = Math.floor((t + 5) / 21), vx = -90 + vph * 152, vy = 86 + (((ci * 2654435761) >>> 0) % 52);
      ctx.strokeStyle = '#3f3550'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const bx = vx + VOFF[i][0], by = vy + VOFF[i][1] + Math.sin(t * 1.3 + i) * 2;
        const fl = Math.sin(t * 8 + i * 1.3) * 3.2;
        ctx.beginPath(); ctx.moveTo(bx - 5, by - fl); ctx.lineTo(bx, by); ctx.lineTo(bx + 5, by - fl); ctx.stroke();
      }
    }

    // ===== plaid hot-air balloon (slow far drift) =====
    const hx = ((t * 6 + 240) % 1300) - 170, hy = 70 + Math.sin(t * 0.4) * 6;
    ctx.strokeStyle = withAlpha('#4a3f58', 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx - 9, hy + 10); ctx.lineTo(hx - 4, hy + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 9, hy + 10); ctx.lineTo(hx + 4, hy + 24); ctx.stroke();
    ctx.fillStyle = '#c84848'; ctx.beginPath(); ctx.ellipse(hx, hy, 14, 16, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#e8aa52'; ctx.fillRect(hx - 3, hy - 16, 6, 29);
    ctx.fillStyle = withAlpha('#5a3a4a', 0.55); ctx.fillRect(hx - 13, hy - 2, 26, 4);
    ctx.fillStyle = withAlpha('#ffe2a8', 0.5); ctx.fillRect(hx + 6, hy - 12, 4, 18); // sun-side sheen
    ctx.fillStyle = '#6e4a30'; ctx.fillRect(hx - 5, hy + 24, 10, 7);

    // ===== kite (left-of-center open sky) =====
    const kx = 318 + Math.sin(t * 0.5) * 14, ky = 84 + Math.sin(t * 0.83) * 8;
    ctx.strokeStyle = withAlpha('#f4e8d0', 0.14); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(kx, ky + 14); ctx.quadraticCurveTo(kx - 40, 300, 262, 466); ctx.stroke();
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(Math.sin(t * 0.7) * 0.12);
    ctx.fillStyle = '#c45252';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 0); ctx.lineTo(0, 15); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = withAlpha('#f0c070', 0.8); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
    ctx.strokeStyle = withAlpha('#e8e0d0', 0.6);
    ctx.beginPath(); ctx.moveTo(0, 15);
    ctx.quadraticCurveTo(6, 24 + Math.sin(t * 3) * 3, 2, 32);
    ctx.quadraticCurveTo(-3, 40 + Math.cos(t * 2.6) * 3, 3, 48); ctx.stroke();
    ctx.fillStyle = '#e8aa52'; ctx.fillRect(1, 23 + Math.sin(t * 3) * 3, 3, 3);
    ctx.fillStyle = '#c45252'; ctx.fillRect(-1, 38 + Math.cos(t * 2.6) * 3, 3, 3);
    ctx.restore();

    // ===== far campus silhouettes (low contrast, mostly below y 320) =====
    ctx.fillStyle = '#8a7084';
    ctx.fillRect(330, 362, 380, 70);                       // generic far roofline
    ctx.fillRect(352, 340, 128, 92);                       // CFA block
    ctx.beginPath(); ctx.arc(416, 341, 26, Math.PI, 0); ctx.fill(); // CFA dome
    ctx.beginPath(); ctx.moveTo(500, 352); ctx.lineTo(540, 318); ctx.lineTo(580, 352); ctx.closePath(); ctx.fill(); // Purnell tents
    ctx.beginPath(); ctx.moveTo(570, 352); ctx.lineTo(610, 322); ctx.lineTo(650, 352); ctx.closePath(); ctx.fill();
    ctx.fillRect(500, 352, 160, 80);
    ctx.fillStyle = withAlpha('#e8a877', 0.35);            // rim light on far tops
    ctx.fillRect(352, 340, 128, 2); ctx.fillRect(500, 351, 160, 2);
    ctx.beginPath(); ctx.arc(416, 341, 26, -Math.PI, -Math.PI * 0.45); ctx.arc(416, 341, 23, -Math.PI * 0.45, -Math.PI, true); ctx.fill();
    for (let i = 0; i < FARWIN.length; i++) { // far windows light up one by one as dusk deepens
      const fwn = FARWIN[i], a = Math.min(1, Math.max(0, (du - fwn.th) * 12));
      if (a <= 0) continue;
      ctx.fillStyle = withAlpha('#ffd79a', a * (0.3 + 0.08 * Math.sin(t * 1.5 + i)));
      ctx.fillRect(fwn.x, fwn.y, 5, 7);
    }
    ctx.fillStyle = withAlpha('#ffce7a', 0.12); ctx.fillRect(0, 372, W, 34); // horizon atmo glow

    // ===== Hamerschlag Hall (left-center landmark) =====
    ctx.fillStyle = '#957d62'; ctx.fillRect(132, 272, 200, 162);           // hall body
    ctx.fillStyle = '#7f6a52'; ctx.fillRect(132, 272, 6, 162);             // shade edge (away from sun)
    ctx.fillStyle = '#b1946e'; ctx.fillRect(132, 268, 200, 7);             // parapet
    ctx.fillStyle = '#8a7156'; ctx.fillRect(150, 258, 12, 10); ctx.fillRect(296, 260, 16, 8); // roof vents
    ctx.fillStyle = '#a88a66'; ctx.fillRect(132, 376, 200, 4);             // string course
    ctx.fillStyle = '#7f6a52'; ctx.fillRect(132, 416, 200, 18);            // base course
    for (let i = 0; i < 5; i++) {                                          // giant arched windows
      const ax = 146 + i * 38;
      ctx.fillStyle = '#6f6072';
      ctx.fillRect(ax, 306, 26, 60);
      ctx.beginPath(); ctx.arc(ax + 13, 306, 13, Math.PI, 0); ctx.fill();
      ctx.fillStyle = withAlpha('#ffcf8a', i >= 3 ? 0.4 : 0.18);           // sunset catch, sun side
      ctx.fillRect(ax + 3, 300, 20, 8);
      ctx.fillStyle = '#957d62'; ctx.fillRect(ax + 11, 306, 4, 60);        // mullion
    }
    for (let i = 0; i < 9; i++) { ctx.fillStyle = '#7b6a60'; ctx.fillRect(147 + i * 20, 384, 12, 24); } // lower row
    for (let i = 0; i < 9; i++) { // lower row lights come on one by one at dusk
      const a = Math.min(1, Math.max(0, (du - HAMTH[i]) * 12));
      if (a <= 0) continue;
      ctx.fillStyle = withAlpha('#ffc87a', a * (0.4 + 0.08 * Math.sin(t * 1.1 + i * 2.1)));
      ctx.fillRect(149 + i * 20, 386, 8, 20);
    }
    ctx.fillStyle = '#a78a6a'; ctx.fillRect(204, 150, 58, 156);            // tower
    ctx.fillStyle = '#8a7156'; ctx.fillRect(204, 150, 8, 156);             // tower shade side
    ctx.fillStyle = '#c3a378'; ctx.fillRect(200, 146, 66, 8); ctx.fillRect(202, 296, 62, 6);
    ctx.fillStyle = '#6f6072';                                             // tall tower arch window
    ctx.fillRect(222, 186, 22, 56); ctx.beginPath(); ctx.arc(233, 186, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = withAlpha('#ffc878', 0.55 + 0.1 * Math.sin(t * 0.8)); ctx.fillRect(225, 180, 16, 20);
    ctx.fillStyle = '#8e7658'; ctx.fillRect(211, 104, 44, 46);             // rotunda lantern
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#4f4150'; ctx.fillRect(216 + i * 10, 112, 6, 30); }
    ctx.fillStyle = '#c3a378'; ctx.fillRect(208, 100, 50, 6);
    ctx.fillStyle = '#6f8178';                                             // patina cone
    ctx.beginPath(); ctx.moveTo(202, 100); ctx.lineTo(233, 54); ctx.lineTo(264, 100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffd79a', 0.6);                             // cone rim light (sun side)
    ctx.beginPath(); ctx.moveTo(233, 54); ctx.lineTo(264, 100); ctx.lineTo(257, 100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4f4150'; ctx.fillRect(231.5, 40, 3, 16);             // finial + flag
    ctx.fillStyle = '#c84848';                                             // rippling pennant (traveling wave)
    ctx.beginPath(); ctx.moveTo(234, 41);
    for (let k = 1; k <= 4; k++) ctx.lineTo(234 + k * 5, 41 + Math.sin(t * 7 - k * 1.1) * (0.6 + k * 0.55));
    for (let k = 4; k >= 1; k--) ctx.lineTo(234 + k * 5, 47.5 - k * 0.8 + Math.sin(t * 7 - k * 1.1) * (0.6 + k * 0.55));
    ctx.lineTo(234, 49); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffd79a', 0.5); ctx.fillRect(234, 41, 1.6, 8); // hoist catch-light
    ctx.fillStyle = withAlpha('#ffd79a', 0.55);                            // warm rim on right edges
    ctx.fillRect(259, 104, 3, 202); ctx.fillRect(329, 268, 3, 166);

    // ===== Gates Center (right, angular modern volumes; sun lights its left) =====
    ctx.fillStyle = '#7d7180'; ctx.fillRect(700, 276, 258, 158);           // lower slab
    ctx.fillStyle = '#8b7e82';                                             // upper angled volume
    ctx.beginPath(); ctx.moveTo(758, 276); ctx.lineTo(952, 276); ctx.lineTo(952, 206); ctx.lineTo(812, 192); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffce8a', 0.55);                            // roofline rim
    ctx.beginPath(); ctx.moveTo(812, 192); ctx.lineTo(952, 206); ctx.lineTo(952, 209.5); ctx.lineTo(812, 195.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#f3b87e', 0.5); ctx.fillRect(812, 192, 3, 84); // lit prow edge
    ctx.fillStyle = '#6b6078'; ctx.fillRect(820, 218, 124, 9);             // upper ribbon
    ctx.fillStyle = '#6a6076'; ctx.fillRect(726, 232, 14, 202);            // vertical fin
    ctx.fillStyle = withAlpha('#ffce8a', 0.5); ctx.fillRect(724, 232, 2.5, 202);
    ctx.fillStyle = '#5c5470';                                             // ribbon windows
    ctx.fillRect(748, 294, 200, 13); ctx.fillRect(748, 334, 200, 13); ctx.fillRect(748, 374, 200, 13);
    ctx.fillStyle = '#7d7180';
    for (let i = 0; i < 13; i++) { ctx.fillRect(756 + i * 15, 294, 3, 13); ctx.fillRect(756 + i * 15, 334, 3, 13); ctx.fillRect(756 + i * 15, 374, 3, 13); }
    for (const g of GLOWIN) { // windows flick on one by one as dusk deepens
      const a = Math.min(1, Math.max(0, (du - g.th) * 12));
      if (a <= 0) continue;
      ctx.fillStyle = withAlpha('#ffcf8a', a * (0.5 + 0.12 * Math.sin(t * 1.3 + g.x)));
      ctx.fillRect(g.x, g.y, 9, 11);
      if (a < 1) { ctx.fillStyle = withAlpha('#fff3cf', (1 - a) * 0.5); ctx.fillRect(g.x + 2, g.y + 3, 5, 5); } // warm-up core
    }
    ctx.fillStyle = '#6f6578'; ctx.fillRect(712, 268, 18, 8); ctx.fillRect(900, 268, 24, 8); // roof boxes
    ctx.fillStyle = '#4f4150'; ctx.fillRect(811.5, 176, 1.8, 18);          // flag on the Gates prow
    ctx.fillStyle = '#b8485a';
    ctx.beginPath(); ctx.moveTo(813, 177);
    for (let k = 1; k <= 3; k++) ctx.lineTo(813 + k * 4.6, 177 + Math.sin(t * 6.2 - k * 1.2 + 2) * (0.5 + k * 0.65));
    for (let k = 3; k >= 1; k--) ctx.lineTo(813 + k * 4.6, 183.6 - k * 0.8 + Math.sin(t * 6.2 - k * 1.2 + 2) * (0.5 + k * 0.65));
    ctx.lineTo(813, 184); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffce8a', 0.4); ctx.fillRect(700, 276, 2.5, 158); // lit left edge

    // ===== Walking to the Sky (far-left tilted spire with tiny figures) =====
    ctx.save(); ctx.translate(46, 470); ctx.rotate(0.30);
    ctx.fillStyle = '#6a5873';                                 // warm backlit pole, tapered
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-1.6, -358); ctx.lineTo(1.6, -358); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffd79a', 0.6);                 // sun-side rim
    ctx.beginPath(); ctx.moveTo(1.8, 2); ctx.lineTo(0.2, -358); ctx.lineTo(1.6, -358); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#51445f';
    for (let i = 0; i < 4; i++) {
      const d = 92 + i * 76 + (i % 2) * 22;
      ctx.fillRect(2.6, -d - 2.4, 8.5, 4);        // striding body
      ctx.fillRect(10.4, -d - 3.6, 4, 4);         // head
      ctx.fillRect(2.6, -d + 1.6, 3.6, 2);        // trailing leg
      ctx.fillStyle = withAlpha('#ffd79a', 0.45); ctx.fillRect(2.6, -d - 2.4, 8.5, 1); ctx.fillStyle = '#51445f';
    }
    ctx.restore();

    // ===== god rays + unifying haze (keeps fighter band calm) =====
    ctx.fillStyle = withAlpha('#ffd27a', 0.038 + 0.014 * Math.sin(t * 0.33));
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(292, 470); ctx.lineTo(392, 470); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(470, 470); ctx.lineTo(548, 470); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(760, 470); ctx.lineTo(836, 470); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#cf8a68', 0.10 + 0.04 * du); ctx.fillRect(0, 252, W, 188);
    ctx.fillStyle = withAlpha('#eaa968', 0.10 - 0.03 * du); ctx.fillRect(0, 352, W, 88);

    // ===== hedge / tree line =====
    for (let x = -8; x < W; x += 24) {
      const j = ((x / 24) | 0) + 8;
      ctx.fillStyle = '#51604b';
      ctx.fillRect(x, 406 + (j % 3) * 3, 25, 26);
      if (sr(j + 401) > 0.45) {
        ctx.fillStyle = withAlpha('#d8c070', 0.18 + sr(j + 417) * 0.2);
        ctx.fillRect(x + 2 + sr(j + 409) * 10, 405 + (j % 3) * 3, 6 + sr(j + 425) * 10, 2);
      }
    }
    for (let x = 4; x < W; x += 30) { ctx.fillStyle = '#44523f'; ctx.fillRect(x, 418 + (((x / 30) | 0) % 2) * 4, 30, 18); }

    // ===== back walk + lawn =====
    ctx.fillStyle = '#b59c7c'; ctx.fillRect(0, 430, W, 16);
    ctx.fillStyle = '#8f7a5e'; ctx.fillRect(0, 430, W, 1.5); ctx.fillRect(0, 444, W, 2);
    for (let x = 20; x < W; x += 56) ctx.fillRect(x, 432, 1.5, 12);
    ctx.fillStyle = '#5b7849'; ctx.fillRect(0, 446, W, 24);
    ctx.fillStyle = '#546f44';
    ctx.fillRect(0, 446, W, 2); ctx.fillRect(0, 452, W, 5); ctx.fillRect(0, 462, W, 5);
    ctx.fillStyle = '#bfa682';                                             // famous diagonal cut path
    ctx.beginPath(); ctx.moveTo(62, 470); ctx.lineTo(152, 470); ctx.lineTo(330, 446); ctx.lineTo(284, 446); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#6e5a40', 0.4);
    ctx.beginPath(); ctx.moveTo(62, 470); ctx.lineTo(66, 470); ctx.lineTo(288, 446); ctx.lineTo(284, 446); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffd87e', 0.13);                            // warm light streaks on grass
    ctx.fillRect(0, 449, W, 2); ctx.fillRect(0, 458, W, 2.5); ctx.fillRect(0, 467, W, 2);
    ctx.fillStyle = withAlpha('#ffd87e', 0.1);                             // sun pool on the lawn
    ctx.beginPath(); ctx.ellipse(sx, 458, 150, 11, 0, 0, 6.3); ctx.fill();
    for (let i = 0; i < 18; i++) {                                         // grass glints
      ctx.fillStyle = withAlpha('#ffe49a', 0.22 * (0.5 + 0.5 * Math.sin(t * 2 + i * 2.3)));
      ctx.fillRect(30 + sr(i + 301) * 900, 448 + sr(i + 313) * 20, 2, 1.5);
    }
    for (let i = 0; i < TUFTS.length; i++) {                               // swaying grass tufts (low contrast, gusts)
      const g = TUFTS[i], sw = Math.sin(t * 2.2 + g.ph) * (1.1 + 0.8 * Math.max(0, Math.sin(t * 0.47 + g.ph * 2)));
      ctx.fillStyle = g.c;
      ctx.fillRect(g.x + sw * 0.4, g.y - 4, 1.5, 4.5);
      ctx.fillRect(g.x + sw, g.y - 6, 1.5, 2.5);
      ctx.fillRect(g.x + 2.5 - sw * 0.3, g.y - 2.5, 1.2, 3);
    }

    // ===== lamp (left edge) =====
    ctx.fillStyle = '#2f3b36'; ctx.fillRect(62, 428, 3.5, 42); ctx.fillRect(57, 424, 13, 7);
    ctx.fillStyle = withAlpha('#ffd98a', 0.15 + 0.2 * du + 0.06 * Math.sin(t * 2.6)); ctx.beginPath(); ctx.arc(63.5, 420, 8, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(60.5, 416, 6, 7);
    if (du > 0.3) { // moths find the lamp at dusk
      ctx.fillStyle = withAlpha('#ffe9c0', (du - 0.3) * 0.9);
      ctx.fillRect(63.5 + Math.cos(t * 3.1) * 5, 419 + Math.sin(t * 4.3) * 4.5, 1.6, 1.6);
      ctx.fillRect(63.5 + Math.cos(t * 3.1 + 2.6) * 8, 419 + Math.sin(t * 4.3 + 1.7) * 4.5, 1.6, 1.6);
    }

    // ===== strolling students + LeCAR robot dog (tiny, dim, behind props) =====
    for (let i = 0; i < WALKERS.length; i++) {
      const wk = WALKERS[i];
      const x = ((wk.o + t * wk.v) % 1040 + 1040) % 1040 - 40;
      ctx.fillStyle = withAlpha('#2c3550', 0.12); ctx.fillRect(x - 9, 450 + i, 10, 1.6);
      walker(ctx, x, 451 + (i % 2) * 2, t * 5 + wk.ph, wk.v > 0 ? 1 : -1, wk.c, wk.pk);
    }
    // picnic pair tossing a frisbee (dim, low on the lawn)
    ctx.fillStyle = '#6e4646'; ctx.fillRect(636, 458, 30, 7);
    ctx.fillStyle = withAlpha('#c8a05a', 0.5); ctx.fillRect(636, 460, 30, 1.5); ctx.fillRect(644, 458, 1.5, 7); ctx.fillRect(656, 458, 1.5, 7);
    ctx.fillStyle = '#453c52';
    ctx.fillRect(622, 452, 5, 9); ctx.fillRect(622.8, 448.5, 3.4, 3.4);    // sitter L
    ctx.fillRect(676, 452, 5, 9); ctx.fillRect(676.8, 448.5, 3.4, 3.4);    // sitter R
    const fu = 0.5 + 0.5 * Math.sin(t * 1.9);
    ctx.fillStyle = withAlpha('#ffe9b0', 0.85);
    ctx.fillRect(628 + fu * 44, 448 - Math.sin(fu * Math.PI) * 11, 5, 1.8); // frisbee
    const fgp = (t + 14.5) % 16;                                           // long frisbee sails the whole lawn every 16s
    if (fgp < 5.5) {
      const fx = 90 + fgp * 148, fy = 450 - Math.sin(fgp / 5.5 * Math.PI) * 21;
      ctx.fillStyle = withAlpha('#2c3550', 0.1); ctx.fillRect(fx - 2, 456, 9, 1.5);  // ground shadow
      ctx.fillStyle = withAlpha('#e8d890', 0.6); ctx.fillRect(fx, fy, 7, 2);
      ctx.fillStyle = withAlpha('#c84848', 0.55); ctx.fillRect(fx + 2 + Math.sin(t * 9) * 1.8, fy + 0.4, 2, 1.2); // spin mark
    }
    const dgx = ((240 + t * 13) % 1040) - 40, gait = t * 7;
    ctx.fillStyle = withAlpha('#2c3550', 0.12); ctx.fillRect(dgx - 9, 452, 14, 1.6);
    ctx.fillStyle = '#3c3650';
    ctx.fillRect(dgx - 8, 440 + Math.sin(gait) * 0.7, 16, 6);              // body
    ctx.fillRect(dgx + 7, 436 + Math.sin(gait) * 0.7, 5, 5);               // head
    ctx.fillRect(dgx - 7 + Math.sin(gait) * 1.5, 446, 2, 6);               // legs
    ctx.fillRect(dgx - 2 - Math.sin(gait) * 1.5, 446, 2, 6);
    ctx.fillRect(dgx + 3 + Math.cos(gait) * 1.5, 446, 2, 6);
    ctx.fillRect(dgx + 8 - Math.cos(gait) * 1.5, 446, 2, 6);
    ctx.fillStyle = withAlpha('#44e0ff', 0.8); ctx.fillRect(dgx + 10.5, 437.5, 1.6, 1.6); // sensor eye

    // ===== long golden-hour shadows, then the Fence + Scotty =====
    ctx.fillStyle = withAlpha('#2c3550', 0.16);
    ctx.beginPath(); ctx.moveTo(434, 470); ctx.lineTo(530, 470); ctx.lineTo(444, 452); ctx.lineTo(372, 452); ctx.closePath(); ctx.fill(); // fence shadow
    ctx.beginPath(); ctx.moveTo(782, 470); ctx.lineTo(826, 470); ctx.lineTo(748, 450); ctx.lineTo(716, 450); ctx.closePath(); ctx.fill(); // statue shadow
    ctx.beginPath(); ctx.moveTo(880, 470); ctx.lineTo(908, 470); ctx.lineTo(790, 452); ctx.lineTo(758, 452); ctx.closePath(); ctx.fill(); // tree shadow

    // the Fence (painted "LeCAR!")
    ctx.fillStyle = '#8f3434'; ctx.fillRect(437, 424, 9, 46); ctx.fillRect(514, 424, 9, 46);  // posts
    ctx.fillStyle = withAlpha('#1a1724', 0.3); ctx.fillRect(443, 424, 3, 46); ctx.fillRect(520, 424, 3, 46);
    ctx.fillStyle = '#c84848'; ctx.fillRect(430, 416, 100, 34);            // painted panel
    ctx.fillStyle = '#9a3838'; ctx.fillRect(430, 416, 4, 34);              // shaded end
    ctx.fillStyle = '#e86a5a'; ctx.fillRect(430, 416, 100, 4);             // sunlit cap
    ctx.fillStyle = withAlpha('#9a3838', 0.8);
    for (let i = 1; i < 8; i++) ctx.fillRect(430 + i * 12.5, 420, 1.5, 30); // plank seams
    ctx.fillRect(438, 450, 3, 7); ctx.fillRect(468, 450, 3, 10); ctx.fillRect(503, 450, 3, 6); // paint drips
    ctx.fillStyle = '#fff4e0';                                             // hand-painted "LeCAR!" (pixel strokes, no fillText)
    for (let i = 0; i < LREC.length; i++) { const rc = LREC[i]; ctx.fillRect(478 + rc[0], 426 + rc[1], rc[2], rc[3]); }
    ctx.fillStyle = '#f4b8c8'; ctx.fillRect(518, 429, 3, 3); ctx.fillRect(522, 429, 3, 3); ctx.fillRect(519.5, 431.5, 4.5, 3); // heart
    ctx.fillStyle = withAlpha('#ffd79a', 0.5); ctx.fillRect(528, 416, 2, 34);

    // Scotty dog statue on plinth (right)
    ctx.fillStyle = '#675f74'; ctx.fillRect(782, 446, 44, 24);
    ctx.fillStyle = '#8d8398'; ctx.fillRect(780, 444, 48, 4);
    ctx.fillStyle = withAlpha('#ffd79a', 0.4); ctx.fillRect(796, 456, 16, 5);
    const shb = Math.sin(t * 1.8) * 0.6, su = (t + 4) % 13, sTurn = su > 0.8 && su < 4.2; // breath + look-back cycle
    ctx.fillStyle = '#332d42';
    ctx.fillRect(788, 428 - shb * 0.5, 30, 13 + shb * 0.5);                // body (breathing)
    ctx.fillRect(786, 416 + shb, 11, 14);                                  // head (slow bob)
    if (sTurn) {                                                           // occasional look back over the shoulder
      ctx.beginPath(); ctx.moveTo(790, 417 + shb); ctx.lineTo(793, 410 + shb); ctx.lineTo(796, 417 + shb); ctx.closePath(); ctx.fill(); // ear flips
      ctx.fillRect(795, 424 + shb, 6, 8);                                  // snout swings to body side
    } else {
      ctx.beginPath(); ctx.moveTo(787, 417 + shb); ctx.lineTo(790, 410 + shb); ctx.lineTo(793, 417 + shb); ctx.closePath(); ctx.fill(); // ear
      ctx.fillRect(782, 424 + shb, 6, 8);                                  // snout beard
    }
    ctx.fillRect(790, 441, 4, 4); ctx.fillRect(798, 441, 4, 4); ctx.fillRect(806, 441, 4, 4); ctx.fillRect(813, 441, 4, 4);
    const wagA = sTurn ? 3.6 : 2.0 + 1.8 * Math.max(0, Math.sin(t * 0.5 + 2)), wag = Math.sin(t * 6.5) * wagA;
    ctx.beginPath(); ctx.moveTo(815.5, 430); ctx.lineTo(820 + wag, 418.5 + Math.abs(wag) * 0.4); ctx.lineTo(820, 431); ctx.closePath(); ctx.fill(); // wagging tail
    ctx.fillStyle = withAlpha('#ffd79a', 0.7); ctx.fillRect(sTurn ? 793.5 : 787.5, 420 + shb, 1.5, 1.5); // eye glint
    ctx.fillStyle = withAlpha('#ffd79a', 0.5); ctx.fillRect(788, 427 - shb * 0.5, 30, 1.6);

    // ===== foreground autumn tree (right edge) + corner bush (left) =====
    ctx.fillStyle = '#4a3a34';
    ctx.beginPath(); ctx.moveTo(886, 470); ctx.lineTo(884, 360); ctx.quadraticCurveTo(882, 316, 888, 300); ctx.lineTo(898, 300); ctx.quadraticCurveTo(900, 340, 902, 380); ctx.lineTo(904, 470); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(888, 330); ctx.lineTo(862, 296); ctx.lineTo(868, 292); ctx.lineTo(892, 318); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(896, 320); ctx.lineTo(922, 288); ctx.lineTo(916, 284); ctx.lineTo(893, 310); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#e8b06e', 0.4); ctx.fillRect(900, 310, 2.5, 160);
    ctx.save(); ctx.translate(Math.sin(t * 0.8) * 3, Math.sin(t * 1.3) * 1.5);
    const BLOB = [[868, 236, 34, '#b85a34'], [918, 222, 36, '#c96f3e'], [892, 186, 32, '#cc7038'], [948, 258, 30, '#b85a34'],
      [842, 266, 26, '#9d4c2e'], [932, 182, 26, '#c96f3e'], [860, 196, 24, '#b85a34'], [956, 210, 28, '#cc7038'],
      [902, 252, 30, '#a04f30'], [942, 148, 22, '#d98a46'], [884, 150, 20, '#c96f3e']];
    for (let i = 0; i < BLOB.length; i++) {                                // per-cluster rustle on top of trunk sway
      const b = BLOB[i], rx = Math.sin(t * 1.6 + i * 1.9) * 2.1, ry = Math.cos(t * 2.1 + i * 1.3) * 1.1;
      ctx.fillStyle = b[3]; ctx.beginPath(); ctx.arc(b[0] + rx, b[1] + ry, b[2], 0, 6.3); ctx.fill();
    }
    ctx.fillStyle = '#8f4529';                                             // ragged under-edge clusters (own phases)
    ctx.beginPath(); ctx.arc(852 + Math.sin(t * 1.8 + 0.7) * 1.8, 288, 9, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(912 + Math.sin(t * 1.8 + 1.9) * 1.8, 278, 10, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(878 + Math.sin(t * 1.8 + 3.1) * 1.8, 268, 8, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(946 + Math.sin(t * 1.8 + 4.3) * 1.8, 284, 8, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#efae58';                                             // sunlit crown tips (flutter most)
    ctx.beginPath(); ctx.arc(936 + Math.sin(t * 2.3 + 0.4) * 2.6, 160 + Math.cos(t * 1.9) * 1.2, 13, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(956 + Math.sin(t * 2.3 + 1.6) * 2.6, 196, 11, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(900 + Math.sin(t * 2.3 + 2.8) * 2.6, 142 + Math.cos(t * 2.2 + 1) * 1.2, 10, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(948 + Math.sin(t * 2.3 + 4) * 2.6, 242, 9, 0, 6.3); ctx.fill();
    ctx.restore();
    for (let i = 0; i < TLEAF.length; i++) {                               // leaves shed by the tree, tumbling down-left
      const q = TLEAF[i], u = (t + q.ph * 2.3) % q.cy, p = u / q.cy;
      const lx = 898 + q.dx - p * 110 + Math.sin(t * 2.3 + q.ph) * 10;
      const ly = 238 + q.ph * 6 + p * 225, tw = 2 + Math.abs(Math.sin(t * 5 + q.ph)) * 1.8;
      ctx.globalAlpha = (p < 0.06 ? p / 0.06 : 1) * (ly > 250 ? 0.45 : 0.85);
      ctx.fillStyle = LEAFC[i % 4]; ctx.fillRect(lx, ly, tw + 1, 2.5);
      ctx.fillStyle = withAlpha('#1a1724', 0.3); ctx.fillRect(lx, ly + 1.6, tw * 0.6, 0.9);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#4c5a42';                                             // left corner bush
    ctx.beginPath(); ctx.arc(14, 458, 22, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(40, 464, 17, 0, 6.3); ctx.fill();
    ctx.fillStyle = withAlpha('#d8c070', 0.3);
    ctx.beginPath(); ctx.arc(22, 446, 7, 0, 6.3); ctx.fill();

    // ===== falling leaves + drifting pollen sparks =====
    for (const L of LEAVES) {
      const ly = ((L.ph * 300 + t * L.v) % 520) - 20;
      const lx = ((L.x + Math.sin(t * 1.2 + L.ph * 6) * 16 + Math.sin(t * 0.4 + L.ph) * 8) % W + W) % W;
      ctx.globalAlpha = (ly > 250 && ly < 472) ? 0.42 : 0.9;
      ctx.fillStyle = L.c; ctx.fillRect(lx, ly, L.s + 1, L.s);
      ctx.fillStyle = withAlpha('#1a1724', 0.25); ctx.fillRect(lx, ly + L.s - 1, L.s * 0.6, 1);
    }
    ctx.globalAlpha = 1;
    for (const S of SPARKS) {
      ctx.fillStyle = withAlpha('#ffe4a0', 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2 + S.ph * 6)));
      ctx.fillRect(S.x + Math.sin(t * 0.5 + S.ph) * 5, S.y + Math.sin(t * 0.7 + S.ph * 2) * 6, 2, 2);
    }
    ctx.lineWidth = 1;
  };
})();
