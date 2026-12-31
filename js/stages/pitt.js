// LeCAR FIGHT — stage background painter (owned file; drawn every frame)
// "Pittsburgh Skyline" — night rooftop over the three rivers, Smash-style layered parallax.
// Layers (back to front): sky life → far haze → stadium → skyline → Mt Washington →
// river + reflections → the Point → riverboat → golden Clemente bridge → drifting fog.
// Fighters live in y 250..470: everything there stays large-scale, dim, low-saturation.
'use strict';

STAGE_BG.pitt = (function () {
  const SKY0 = '#2b1430', SKY1 = '#5c2742';
  const WATER = '#1d1130', GOLD = '#c49636', WARM = '#ffd887', COOL = '#9adbe8';
  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function mixc(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }

  // ---------- precomputed deterministic layout ----------
  const STARS = [];
  for (let i = 0; i < 64; i++) STARS.push([Math.floor(rnd(i) * W), 6 + Math.floor(rnd(i + 90) * 170), rnd(i + 180) < 0.16 ? 2 : 1, rnd(i + 270) * 6.28, 0.7 + rnd(i + 360) * 1.5]);
  const BACK = [[60, 40, 318], [128, 34, 296], [214, 46, 306], [300, 40, 286], [352, 30, 322], [430, 44, 282], [500, 36, 300], [560, 40, 316], [620, 34, 292], [700, 44, 310], [744, 30, 330]];
  const F = [
    { x: 148, w: 40, t: 322, k: 'f' }, { x: 192, w: 54, t: 230, k: 'bny' }, { x: 250, w: 30, t: 302, k: 'f' },
    { x: 284, w: 56, t: 240, k: 'fifth' }, { x: 344, w: 26, t: 314, k: 'f' }, { x: 374, w: 76, t: 206, k: 'ppg' },
    { x: 454, w: 26, t: 330, k: 'f' }, { x: 484, w: 96, t: 152, k: 'uss' }, { x: 584, w: 30, t: 306, k: 'f' },
    { x: 618, w: 44, t: 248, k: 'oxf' }, { x: 666, w: 44, t: 216, k: 'gulf' }, { x: 714, w: 34, t: 258, k: 'kop' },
    { x: 752, w: 36, t: 320, k: 'f' },
  ];
  const WIN = []; // [x, y, cool?, alpha, phase, mode(0 steady|1 twinkle|2 floor-toggle), floorSeed, togglePeriod]
  {
    let s = 7;
    for (let bi = 0; bi < F.length; bi++) {
      const b = F[bi];
      for (let wx = b.x + 4; wx <= b.x + b.w - 7; wx += 7) for (let wy = b.t + 8; wy < 396; wy += 9) {
        s++;
        const r = rnd(s * 3.7 + wx * 0.13 + wy * 1.9);
        if (r > (wy < 250 ? 0.3 : 0.15)) continue;
        const fl = Math.floor((wy - b.t) / 9); // floor index: whole floors toggle together
        const mode = rnd(s + 3.1) < 0.12 ? 1 : (rnd(s + 4.3) < 0.4 ? 2 : 0);
        WIN.push([wx, wy, rnd(s + 0.5) < 0.14, wy < 250 ? 0.42 + rnd(s + 1.1) * 0.3 : 0.16 + rnd(s + 1.1) * 0.2, rnd(s + 2.3) * 6.28,
          mode, bi * 37.3 + fl * 9.1, 6 + rnd(bi * 3.3 + fl * 1.7) * 7]);
      }
    }
  }
  const UPMC = []; // pixel-glyph sign (headless-safe; no fillText) [x, y, w, h, letterIdx]
  {
    const G = [
      [[0, 0, 1, 5], [3, 0, 1, 5], [1, 4, 2, 1]],               // U
      [[0, 0, 1, 5], [1, 0, 2, 1], [3, 1, 1, 1], [1, 2, 2, 1]], // P
      [[0, 0, 1, 5], [3, 0, 1, 5], [1, 1, 1, 1], [2, 1, 1, 1]], // M
      [[1, 0, 3, 1], [0, 1, 1, 3], [1, 4, 3, 1]],               // C
    ];
    for (let L = 0; L < 4; L++) for (const [gx, gy, gw, gh] of G[L]) UPMC.push([512 + L * 11 + gx * 2, 154 + gy * 2, gw * 2, gh * 2, L]);
  }
  const ridgeY = x => clamp(398 - (x - 640) * 0.33, 294, 398);
  const HOUSES = [];
  for (let i = 0; i < 20; i++) {
    const hx = 650 + rnd(i + 40) * 300;
    const hy = ridgeY(hx) + 7 + rnd(i + 70) * 30;
    if (hy < 404 && !(hx > 678 && hx < 852 && hy > 354 && hy < 380)) HOUSES.push([hx, hy, rnd(i + 55) < 0.2, rnd(i + 88) * 6.28]);
  }
  const SHIM = []; // river sparkle dashes
  for (let i = 0; i < 78; i++) SHIM.push([rnd(i + 600) * 630, 410 + rnd(i + 700) * 56, 5 + rnd(i + 800) * 12, rnd(i + 900) * 6.28, rnd(i + 950)]);
  const REFL = [ // [x, w, color, strength, phase]
    [262, 3, GOLD, 0.5, 0], [634, 3, GOLD, 0.4, 2], [532, 5, '#e8e2f2', 0.3, 1], [411, 3, COOL, 0.22, 3],
    [313, 2, '#ffcf6a', 0.3, 4], [70, 6, '#cfe2ff', 0.32, 5], [226, 2, '#ff9a8a', 0.18, 6],
    [530, 2, '#ff5a4a', 0.13, 2.6], [688, 3, '#ffb86c', 0.18, 5.2], // US Steel beacons + Gulf amber
  ];
  const FARC = mixc(SKY1, '#2a1535', 0.42), BODY = '#221231', BODY_D = '#1a0d28';

  function reflect(ctx, time, x, w2, c, str, ph) {
    for (let k = 0; k < 11; k++) {
      const a = str * 1.45 * (1 - k / 11) * (0.55 + 0.45 * Math.sin(time * 1.8 + k * 1.15 + ph));
      if (a <= 0.02) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = c;
      ctx.fillRect(x - w2 / 2 + Math.sin(time * 0.9 + k * 0.7 + ph) * (1 + k * 0.35), 404 + k * 6, w2 + k * 0.5, 2);
    }
    ctx.globalAlpha = 1;
  }

  return function (ctx, time) {
    // ---- smooth the harness sky-band seam (y≈200) ----
    for (let i = 0; i < 6; i++) { ctx.fillStyle = mixc(SKY0, SKY1, (i + 0.5) / 6); ctx.fillRect(0, 183 + i * 3, W, 3); }

    // ---- stars (big ones occasionally burst into a + sparkle) ----
    for (const [sx, sy, ss, ph, f] of STARS) {
      ctx.globalAlpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(time * f + ph));
      ctx.fillStyle = ph % 2 < 1 ? '#ffd8a8' : '#d8d2f0'; ctx.fillRect(sx, sy, ss, ss);
      if (ss === 2) {
        const sp = (time * 0.5 + ph * 2) % 9;
        if (sp < 0.6) {
          ctx.globalAlpha = 0.55 * Math.sin(Math.PI * sp / 0.6);
          ctx.fillStyle = '#fff4e0'; ctx.fillRect(sx - 2, sy + 0.5, 6, 1); ctx.fillRect(sx + 0.5, sy - 2, 1, 6);
        }
      }
    }
    ctx.globalAlpha = 1;
    // satellite: lone slow pixel gliding on a long diagonal orbit
    {
      const sx2 = ((time * 9 + 400) % 1100) - 70, sy2 = 14 + sx2 * 0.02;
      ctx.globalAlpha = 0.3 + 0.15 * Math.sin(time * 2.7); ctx.fillStyle = '#cfe2ff';
      ctx.fillRect(sx2, sy2, 1, 1); ctx.globalAlpha = 1;
    }
    // shooting star (sometimes)
    {
      const k = Math.floor(time / 9), t2 = time % 9;
      if (rnd(k * 7.3) < 0.6 && t2 < 0.8) {
        const p = t2 / 0.8, dx = rnd(k * 23.7) < 0.5 ? -1 : 1;
        const hx = 140 + rnd(k * 13.1) * 680 + dx * p * 150, hy = 18 + rnd(k * 17.9) * 90 + p * 52;
        for (let s = 0; s < 5; s++) {
          ctx.globalAlpha = Math.sin(Math.PI * p) * (1 - s / 5) * 0.8;
          ctx.fillStyle = s ? '#ffd8a8' : '#fff4e0';
          ctx.fillRect(hx - dx * s * 7, hy - s * 2.4, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
    }
    // crescent moon + slowly breathing halo + glint on the lit limb
    ctx.fillStyle = withAlpha('#f6e3d4', 0.042 + 0.018 * Math.sin(time * 0.3)); ctx.beginPath(); ctx.arc(724, 78, 34, 0, 6.3); ctx.fill();
    ctx.fillStyle = withAlpha('#f6e3d4', 0.062 + 0.018 * Math.sin(time * 0.3 + 1)); ctx.beginPath(); ctx.arc(724, 78, 26, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#f6e3d4'; ctx.beginPath(); ctx.arc(724, 78, 19, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#efd4c4'; ctx.fillRect(716, 70, 3, 3); ctx.fillRect(726, 84, 4, 3); ctx.fillRect(712, 82, 2, 2);
    ctx.fillStyle = SKY0; ctx.beginPath(); ctx.arc(716, 72, 17, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 0.8); ctx.fillStyle = '#fff4e0'; ctx.fillRect(733, 87, 2, 2); ctx.globalAlpha = 1;
    // airplane with nav lights
    {
      const px = ((time * 26) % (W + 420)) - 210, py = 52 + 5 * Math.sin(time * 0.6);
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#cfd4e8'; ctx.fillRect(px, py, 8, 2); ctx.fillRect(px + 2, py - 2, 3, 2);
      ctx.globalAlpha = 0.4; ctx.fillStyle = '#58e07a'; ctx.fillRect(px + 8, py, 1, 1);
      if ((time * 2.4) % 1 < 0.14) { ctx.globalAlpha = 0.9; ctx.fillStyle = '#ff6a5a'; ctx.fillRect(px - 2, py, 2, 2); }
      ctx.globalAlpha = 1;
    }
    // second, farther jet: westbound, higher, only ~30% of a 34s cycle, double white strobe
    {
      const pt = time % 34;
      if (pt < 10) {
        const p = pt / 10, px3 = W + 60 - p * (W + 140), py3 = 24 + p * 9 + 2 * Math.sin(time * 0.9);
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#b8bcd8'; ctx.fillRect(px3, py3, 5, 1);
        const st2 = (time * 1.8) % 1;
        if (st2 < 0.08 || (st2 > 0.18 && st2 < 0.26)) { ctx.globalAlpha = 0.85; ctx.fillStyle = '#f0f4ff'; ctx.fillRect(px3 + 2, py3 - 1, 2, 2); }
        ctx.globalAlpha = 1;
      }
    }
    // drifting clouds (chunky two-tone)
    for (let i = 0; i < 3; i++) {
      const cx = ((time * (4 + i * 2.6) + i * 340) % (W + 300)) - 150, cy = 72 + i * 44;
      ctx.fillStyle = withAlpha('#d890a8', 0.1);
      ctx.fillRect(cx, cy, 170, 10); ctx.fillRect(cx + 30, cy - 6, 104, 8); ctx.fillRect(cx + 56, cy + 8, 96, 6);
      ctx.fillStyle = withAlpha('#8f4152', 0.14); ctx.fillRect(cx + 10, cy + 7, 150, 3);
    }

    // ---- warm light-pollution glow above downtown (wide, band-like) ----
    ctx.fillStyle = withAlpha('#e0905a', 0.04); ctx.beginPath(); ctx.ellipse(480, 236, 560, 88, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = withAlpha('#e89a5a', 0.03); ctx.beginPath(); ctx.ellipse(500, 240, 290, 48, 0, 0, 6.3); ctx.fill();

    // ---- ad blimp circling the north shore (upper left) ----
    {
      const bxp = 118 + 46 * Math.sin(time * 0.17), byp = 226 + 6 * Math.sin(time * 0.46);
      ctx.fillStyle = '#3a1d44'; ctx.beginPath(); ctx.ellipse(bxp, byp, 17, 6, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#2c1535'; ctx.beginPath(); ctx.moveTo(bxp + 13, byp - 1); ctx.lineTo(bxp + 21, byp - 6); ctx.lineTo(bxp + 20, byp + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241028'; ctx.fillRect(bxp - 4, byp + 5, 8, 3);
      for (let k = 0; k < 4; k++) { // flickering ad panel
        ctx.globalAlpha = Math.floor(time * 3 + k * 1.7) % 5 === 0 ? 0.9 : 0.25;
        ctx.fillStyle = ['#ffd866', '#6ee8a0', '#6ab8ff', '#ff8a6a'][k]; ctx.fillRect(bxp - 8 + k * 4, byp - 2, 3, 3);
      }
      ctx.globalAlpha = (time * 1.4) % 1 < 0.15 ? 0.9 : 0.2;
      ctx.fillStyle = '#ff5a4a'; ctx.fillRect(bxp - 18, byp - 1, 2, 2); ctx.globalAlpha = 1;
    }

    // ---- far haze shore (covers lower sky seam) + West End hills + far towers ----
    ctx.fillStyle = mixc(SKY1, '#8f4152', 0.42); ctx.fillRect(0, 366, W, 40);
    ctx.fillStyle = mixc(SKY1, '#2a1535', 0.26); // left hills across the Ohio
    ctx.beginPath(); ctx.moveTo(0, 322);
    for (const [px, py] of [[36, 328], [78, 338], [120, 346], [158, 356], [192, 362], [224, 368]]) ctx.lineTo(px, py);
    ctx.lineTo(224, 406); ctx.lineTo(0, 406); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.22 + 0.15 * Math.sin(time + i * 2.2); ctx.fillStyle = '#ffb86c'; ctx.fillRect(10 + rnd(i + 11) * 190, 334 + rnd(i + 17) * 46, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2c1535'; ctx.lineWidth = 1; // far mast on the west hills
    ctx.beginPath(); ctx.moveTo(34, 326); ctx.lineTo(34, 262); ctx.stroke();
    ctx.fillStyle = '#ff5a4a'; ctx.globalAlpha = (time * 0.8 + 0.7) % 2 < 0.16 ? 0.9 : 0.22;
    ctx.fillRect(33, 259, 3, 3); ctx.globalAlpha = 1;
    ctx.fillStyle = FARC;
    for (const [bx, bw, bt] of BACK) ctx.fillRect(bx, bt, bw, 406 - bt);
    ctx.fillStyle = mixc(FARC, WARM, 0.3); ctx.globalAlpha = 0.35;
    for (let i = 0; i < 14; i++) { const b = BACK[i % BACK.length]; ctx.fillRect(b[0] + 4 + (i * 11) % (b[1] - 8), b[2] + 8 + (i * 23) % 60, 2, 2); }
    ctx.globalAlpha = 1;

    // ---- stadium searchlight beams sweeping the sky (very faint cones) ----
    for (let i = 0; i < 2; i++) {
      const ang = (i ? -1 : 1) * 0.38 * Math.sin(time * 0.13 + i * 2.3);
      ctx.save(); ctx.translate(74, 372); ctx.rotate(ang);
      ctx.fillStyle = withAlpha('#cfe2ff', 0.028);
      ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-9, -236); ctx.lineTo(9, -236); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // ---- stadium glow + bowl (far left, north shore) ----
    const sg = 0.045 + 0.012 * Math.sin(time * 0.7);
    ctx.fillStyle = withAlpha('#d7e8ff', sg); ctx.beginPath(); ctx.ellipse(70, 372, 95, 38, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = withAlpha('#d7e8ff', sg + 0.02); ctx.beginPath(); ctx.ellipse(70, 374, 58, 22, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2a1636'; ctx.fillRect(12, 390, 116, 14); // base block
    ctx.fillStyle = '#241233'; // bowl
    ctx.beginPath(); ctx.moveTo(8, 392); ctx.lineTo(20, 374); ctx.lineTo(120, 374); ctx.lineTo(132, 392); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#6a3450', 0.8); ctx.fillRect(20, 373, 100, 1); // rim
    for (let i = 0; i < 10; i++) { // rim lights
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(time * 2 + i * 1.3); ctx.fillStyle = '#cfe2ff'; ctx.fillRect(24 + i * 10, 371, 2, 2);
    }
    ctx.globalAlpha = 0.4 + 0.25 * ((Math.floor(time * 1.5) % 3) ? 0.4 : 1); // scoreboard flicker
    ctx.fillStyle = '#ffd866'; ctx.fillRect(64, 378, 12, 5); ctx.globalAlpha = 1;
    for (const lx of [34, 106]) { // stadium light masts
      ctx.fillStyle = '#1c0e26'; ctx.fillRect(lx, 356, 1, 18);
      ctx.fillStyle = withAlpha('#eef4ff', 0.75); ctx.fillRect(lx - 2, 354, 5, 2);
    }
    // ballpark fireworks: rare launch + 10-spark burst with gravity droop (above the band)
    {
      const fk = Math.floor(time / 11), ft = time - fk * 11;
      if (rnd(fk * 5.3) < 0.55) {
        const bx3 = 56 + rnd(fk * 3.1) * 60, by3 = 282 + rnd(fk * 9.7) * 26;
        const hue = fk % 3 === 0 ? '#ffd866' : (fk % 3 === 1 ? '#ff9ab8' : '#8ae8d0');
        if (ft < 0.9) { // rising tracer
          const p = ft / 0.9, ty = 368 - (368 - by3) * p;
          ctx.globalAlpha = 0.7 * p; ctx.fillStyle = '#fff0c8'; ctx.fillRect(bx3, ty, 1, 2);
          ctx.globalAlpha = 0.25 * p; ctx.fillRect(bx3, ty + 3, 1, 4);
        } else if (ft < 2.8) { // burst
          const tb = (ft - 0.9) / 1.9, rad = Math.pow(tb, 0.55) * 24;
          for (let s2 = 0; s2 < 10; s2++) {
            const ang2 = s2 * 0.628 + rnd(fk + s2) * 0.5;
            ctx.globalAlpha = (1 - tb) * (0.6 + 0.3 * Math.sin(time * 9 + s2));
            ctx.fillStyle = s2 % 3 ? hue : '#fff0c8';
            ctx.fillRect(bx3 + Math.cos(ang2) * rad, by3 + Math.sin(ang2) * rad * 0.85 + tb * tb * 12, 2, 2);
          }
          ctx.globalAlpha = (1 - tb) * 0.07; ctx.fillStyle = hue;
          ctx.beginPath(); ctx.arc(bx3, by3 + 4, 14 + rad, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // ---- downtown skyline ----
    for (const b of F) { // bodies + rooflines
      ctx.fillStyle = b.k === 'f' ? BODY : BODY_D;
      ctx.fillRect(b.x, b.t, b.w, 408 - b.t);
      ctx.fillStyle = mixc(BODY, '#b86a6a', 0.3); ctx.globalAlpha = 0.5; ctx.fillRect(b.x, b.t, b.w, 1); ctx.globalAlpha = 1;
    }
    // windows (dimmer low in the fighter band); some twinkle, some toggle by whole floors
    for (const [wx, wy, cool, wa, ph, mode, sd, per] of WIN) {
      let lit = 1;
      if (mode === 1) lit = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.1 + ph));
      else if (mode === 2) { // slow on/off in floor-synced patterns, soft 12% fade edge
        const cyc = time / per + sd, k = Math.floor(cyc), f = cyc - k;
        const on = rnd(sd + k * 13.1) < 0.72 ? 1 : 0.12, pv = rnd(sd + k * 13.1 - 13.1) < 0.72 ? 1 : 0.12;
        lit = f < 0.12 ? pv + (on - pv) * (f / 0.12) : on;
      }
      ctx.globalAlpha = wa * lit;
      ctx.fillStyle = cool ? COOL : WARM; ctx.fillRect(wx, wy, 2, 3);
    }
    ctx.globalAlpha = 1;
    { // rooftop steam vent drifting off the BNY roof
      for (let k2 = 0; k2 < 3; k2++) {
        const st = (time * 0.4 + k2 / 3) % 1;
        ctx.globalAlpha = 0.07 * (1 - st) * (0.6 + 0.4 * Math.sin(time * 0.7 + k2 * 2));
        ctx.fillStyle = '#d8c8d8';
        ctx.beginPath(); ctx.arc(236 + st * 14 + 2 * Math.sin(time + k2), 226 - st * 16, 2 + st * 4, 0, 6.3); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    { // BNY Mellon: vertical ribs
      ctx.fillStyle = '#120a1e'; ctx.globalAlpha = 0.6;
      for (let x = 196; x < 244; x += 6) ctx.fillRect(x, 232, 1, 170);
      ctx.globalAlpha = 1;
    }
    { // Fifth Avenue Place: pyramid roof + mast
      ctx.fillStyle = BODY_D; ctx.beginPath(); ctx.moveTo(284, 240); ctx.lineTo(312, 208); ctx.lineTo(340, 240); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mixc(BODY_D, WARM, 0.45); ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(306, 240); ctx.lineTo(312, 212); ctx.lineTo(318, 240); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#2a1838'; ctx.fillRect(311, 184, 2, 26);
      ctx.fillStyle = WARM; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(time * 2.2); ctx.fillRect(310, 182, 4, 3); ctx.globalAlpha = 1;
    }
    { // PPG Place: glass castle, gothic spires, faint cyan grid
      ctx.fillStyle = '#1c1333'; ctx.fillRect(374, 206, 76, 202);
      ctx.fillStyle = COOL; ctx.globalAlpha = 0.06;
      for (let y = 214; y < 400; y += 8) ctx.fillRect(375, y, 74, 1);
      ctx.globalAlpha = 0.1;
      for (let x = 380; x < 448; x += 10) ctx.fillRect(x, 207, 1, 198);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1c1333';
      ctx.beginPath(); ctx.moveTo(398, 206); ctx.lineTo(412, 172); ctx.lineTo(426, 206); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(374, 206); ctx.lineTo(380, 188); ctx.lineTo(386, 206); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(438, 206); ctx.lineTo(444, 188); ctx.lineTo(450, 206); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(388, 206); ctx.lineTo(392, 194); ctx.lineTo(396, 206); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(428, 206); ctx.lineTo(432, 194); ctx.lineTo(436, 206); ctx.closePath(); ctx.fill();
      ctx.fillStyle = COOL; // spire tips breathe in a slow round-robin
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 1.4); ctx.fillRect(411, 170, 2, 2);
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 1.4 + 2.1); ctx.fillRect(379, 186, 2, 2);
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 1.4 + 4.2); ctx.fillRect(443, 186, 2, 2);
      ctx.globalAlpha = 0.28 + 0.18 * Math.sin(time * 1.4 + 1); ctx.fillRect(391, 192, 2, 2);
      ctx.globalAlpha = 0.28 + 0.18 * Math.sin(time * 1.4 + 3.1); ctx.fillRect(431, 192, 2, 2);
      ctx.globalAlpha = 1;
    }
    { // US Steel Tower: crown band + UPMC sign (pixel glyphs, per-letter neon stutter) + roof beacons
      ctx.fillStyle = '#140b20'; ctx.fillRect(484, 152, 96, 14);
      ctx.fillStyle = withAlpha('#f0f2ff', 0.09 + 0.03 * Math.sin(time * 0.9)); ctx.fillRect(507, 152, 51, 14); // sign backglow
      ctx.fillStyle = '#f0f2ff';
      for (const [gx, gy, gw, gh, L] of UPMC) {
        ctx.globalAlpha = ((time * 0.6 + L * 2.7) % 13) < 0.4 ? 0.32 : 0.88;
        ctx.fillRect(gx, gy, gw, gh);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = withAlpha('#f0f2ff', 0.22); ctx.fillRect(486, 165, 92, 1);
      ctx.fillStyle = '#2b1a3e'; ctx.fillRect(484, 167, 96, 1);
      const m3 = (time * 0.9) % 3, bk = m3 < 0.1 || (m3 > 0.22 && m3 < 0.32); // aviation double-flash
      ctx.fillStyle = '#ff5a4a'; ctx.globalAlpha = bk ? 0.95 : 0.3;
      ctx.fillRect(487, 148, 2, 3); ctx.fillRect(575, 148, 2, 3);
      ctx.globalAlpha = 1;
    }
    { // One Oxford: setback top
      ctx.fillStyle = BODY_D; ctx.fillRect(626, 234, 28, 16); ctx.fillRect(633, 226, 14, 10);
      ctx.fillStyle = withAlpha(WARM, 0.5); ctx.fillRect(639, 222, 2, 4);
    }
    { // Gulf Tower: stepped ziggurat + weather beacon (slowly swaps blue=clear / amber=weather)
      ctx.fillStyle = BODY_D;
      ctx.fillRect(672, 208, 32, 10); ctx.fillRect(678, 200, 20, 9); ctx.fillRect(683, 192, 10, 9);
      const wb = 0.45 + 0.4 * Math.sin(time * 2.1), amber = Math.floor(time / 12) % 2 === 1;
      ctx.fillStyle = withAlpha(amber ? '#ffb14a' : '#6ab8ff', clamp(wb, 0.1, 0.9)); ctx.fillRect(685, 187, 6, 5);
      ctx.fillStyle = withAlpha(amber ? '#ffe2b8' : '#bfe2ff', 0.9); ctx.fillRect(687, 188, 2, 2);
    }
    { // Koppers: copper chevron roof
      ctx.fillStyle = '#2e4a40'; ctx.beginPath(); ctx.moveTo(714, 258); ctx.lineTo(731, 238); ctx.lineTo(748, 258); ctx.closePath(); ctx.fill();
      ctx.fillStyle = withAlpha('#7fd8a8', 0.4); ctx.fillRect(730, 238, 2, 2);
    }
    // tiny rooftop clutter on the two mid fillers above 250 — skip: keep band clean.

    // ---- Mt Washington ridge (right) ----
    ctx.fillStyle = '#2a1332';
    ctx.beginPath(); ctx.moveTo(608, 412);
    for (const [px, py] of [[640, 398], [676, 386], [700, 376], [724, 362], [756, 348], [788, 340], [820, 328], [852, 320], [884, 312], [912, 306], [944, 297], [960, 295]]) ctx.lineTo(px, py);
    ctx.lineTo(960, 470); ctx.lineTo(608, 470); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e0c26'; ctx.globalAlpha = 0.5; // tree speckle
    for (let i = 0; i < 20; i++) ctx.fillRect(652 + rnd(i + 20) * 296, ridgeY(652 + rnd(i + 20) * 296) + 4 + rnd(i + 30) * 22, 2, 2);
    ctx.globalAlpha = 1;
    for (let i = 0; i < HOUSES.length; i++) { // porch lights: slow household on/off habits + gentle pulse
      const hh = HOUSES[i];
      const cyc = time / (8 + (i % 4)) + hh[3], k = Math.floor(cyc), f = cyc - k;
      const on = rnd(i * 5.7 + k * 11.3) < 0.72 ? 1 : 0.2, pv = rnd(i * 5.7 + k * 11.3 - 11.3) < 0.72 ? 1 : 0.2;
      const lit = f < 0.15 ? pv + (on - pv) * (f / 0.15) : on;
      ctx.globalAlpha = (0.32 + 0.1 * Math.sin(time * 0.9 + hh[3])) * lit;
      ctx.fillStyle = hh[2] ? COOL : '#ffb86c'; ctx.fillRect(hh[0], hh[1], 2, 2);
    }
    ctx.globalAlpha = 1;
    { // Duquesne Incline: twin funicular cars, now easing + dwelling at the stations
      ctx.strokeStyle = '#17091f'; ctx.lineWidth = 1; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(688, 424); ctx.lineTo(764, 350); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(694, 426); ctx.lineTo(770, 352); ctx.stroke();
      ctx.globalAlpha = 1;
      for (let k2 = 0; k2 < 3; k2++) { // track-side lamps
        const u = 0.42 + k2 * 0.22;
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 1.6 + k2 * 2.1); ctx.fillStyle = '#ffb86c';
        ctx.fillRect(lerp(690, 760, u) + 8, lerp(422, 348, u) - 2, 1, 2);
      }
      ctx.globalAlpha = 1;
      const ph = (time / 13) % 2, tri = ph < 1 ? ph : 2 - ph;
      let tt = clamp((tri - 0.06) / 0.88, 0, 1); tt = tt * tt * (3 - 2 * tt); // dwell ~0.8s, smooth start/stop
      for (let c2 = 0; c2 < 2; c2++) {
        const ti = 0.3 + 0.7 * (c2 ? 1 - tt : tt), ox = c2 ? 5 : 0;
        const cx2 = lerp(690, 760, ti) + ox, cy2 = lerp(422, 348, ti);
        ctx.fillStyle = withAlpha(WARM, 0.1); ctx.beginPath(); ctx.ellipse(cx2, cy2 - 3, 8, 5, 0, 0, 6.3); ctx.fill(); // cabin glow
        ctx.fillStyle = '#6e2630'; ctx.fillRect(cx2 - 5, cy2 - 5, 10, 6);
        ctx.fillStyle = withAlpha(WARM, 0.75); ctx.fillRect(cx2 - 3, cy2 - 4, 2, 2); ctx.fillRect(cx2 + 1, cy2 - 4, 2, 2);
      }
      ctx.fillStyle = '#1a0c22'; ctx.fillRect(758, 340, 14, 10); // upper station
      ctx.fillStyle = withAlpha(WARM, 0.55 + 0.25 * Math.sin(time * 1.1)); ctx.fillRect(762, 343, 3, 3);
    }
    // ridge contour shading
    ctx.fillStyle = '#220e2a'; ctx.globalAlpha = 0.5;
    ctx.fillRect(640, 440, 320, 2); ctx.fillRect(680, 452, 280, 2); ctx.globalAlpha = 1;
    { // radio masts with blinking beacons
      ctx.strokeStyle = '#1b0d24'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(886, 312); ctx.lineTo(886, 206); ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.moveTo(886, 230); ctx.lineTo(868, 310); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(886, 230); ctx.lineTo(904, 310); ctx.stroke();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(928, 306); ctx.lineTo(928, 242); ctx.stroke();
      ctx.fillStyle = '#ff5a4a'; // aviation double-flash, offset phases per mast
      const m4 = (time * 0.8) % 2, m5 = (time * 0.8 + 1.1) % 2;
      ctx.globalAlpha = m4 < 0.1 || (m4 > 0.24 && m4 < 0.34) ? 0.95 : 0.25; ctx.fillRect(885, 203, 3, 3);
      ctx.globalAlpha = 0.2 + 0.12 * Math.sin(time * 1.3); ctx.fillRect(885, 252, 2, 2);
      ctx.globalAlpha = m5 < 0.1 || (m5 > 0.24 && m5 < 0.34) ? 0.9 : 0.25; ctx.fillRect(927, 239, 3, 3);
      ctx.globalAlpha = 1;
    }

    // ---- river ----
    ctx.fillStyle = WATER; ctx.fillRect(0, 402, W, 68);
    ctx.fillStyle = mixc('#8f4152', WATER, 0.35); ctx.fillRect(0, 402, W, 2);
    ctx.fillStyle = mixc('#8f4152', WATER, 0.6); ctx.fillRect(0, 404, W, 2);
    ctx.fillStyle = mixc('#8f4152', WATER, 0.8); ctx.fillRect(0, 406, W, 2);
    for (let x = 0; x < W; x += 12) { ctx.fillStyle = '#281539'; ctx.fillRect(x + (x / 12 % 2) * 6, 408, 6, 2); }
    for (const [sx, sy, sw, ph, cc] of SHIM) { // sparkle dashes now drift downstream (left) and bob
      const sxx = ((sx - time * (3.5 + cc * 6)) % 650 + 650) % 650 - 8;
      ctx.globalAlpha = 0.06 + 0.09 * (0.5 + 0.5 * Math.sin(time * 1.3 + ph));
      ctx.fillStyle = cc < 0.5 ? '#c76a7a' : (cc < 0.8 ? '#b894c8' : '#d8a060'); ctx.fillRect(sxx + Math.sin(time * 0.8 + ph) * 3, sy, sw, 2);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { // broad current sheets sliding downstream, barely-there sheen
      const cs = ((900 - (time * (5 + i * 3) + i * 320)) % (W + 260) + (W + 260)) % (W + 260) - 130;
      ctx.fillStyle = withAlpha('#b894c8', 0.035);
      ctx.fillRect(cs - 110, 414 + i * 16, 220, 2);
      ctx.fillRect(cs - 70, 417 + i * 16, 140, 1);
    }
    for (const [rx, rw, rc, rs, rp] of REFL) reflect(ctx, time, rx, rw, rc, rs, rp);

    // ---- the Point: land spit + fountain (far left) ----
    ctx.fillStyle = '#251233';
    ctx.beginPath(); ctx.moveTo(0, 404); ctx.lineTo(96, 404); ctx.lineTo(118, 409); ctx.lineTo(96, 413); ctx.lineTo(0, 413); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c0d26'; ctx.beginPath(); ctx.arc(86, 402, 4, 0, 6.3); ctx.fill(); ctx.fillRect(85, 404, 2, 4);
    { // fountain plume
      const fh = 13 + 2 * Math.sin(time * 2.6);
      ctx.fillStyle = withAlpha('#eef4ff', 0.55); ctx.fillRect(51, 404 - fh, 2, fh);
      ctx.fillStyle = withAlpha('#eef4ff', 0.35);
      for (const s of [-1, 1]) for (let k2 = 0; k2 < 3; k2++) {
        const pt = (time * 2.2 + k2 / 3) % 1;
        ctx.fillRect(52 + s * (2 + pt * 6) - 1, 404 - fh + 2 + pt * pt * (fh - 2), 2, 2);
      }
      ctx.fillStyle = withAlpha('#cfe2ff', 0.2); ctx.fillRect(45, 403, 14, 2);
      for (let k2 = 0; k2 < 2; k2++) { // splash ripples spreading from the plume
        const rp = (time * 0.7 + k2 * 0.5) % 1;
        ctx.strokeStyle = withAlpha('#cfe2ff', 0.16 * (1 - rp)); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(52, 407, 2 + rp * 9, 1 + rp * 2, 0, 0, 6.3); ctx.stroke();
      }
    }

    // ---- riverboat (slow, drifts left; behind the bridge) ----
    {
      const bx = 620 - ((time * 9) % 560);
      const ba = clamp(Math.min(bx - 70, 610 - bx) / 30, 0, 1);
      if (ba > 0.02) {
        ctx.globalAlpha = ba;
        ctx.fillStyle = '#31203f'; ctx.fillRect(bx - 26, 416, 52, 8); // hull
        ctx.fillStyle = '#463254'; ctx.fillRect(bx - 20, 409, 36, 7); // cabin
        ctx.fillStyle = withAlpha('#d8ccd8', 0.25); ctx.fillRect(bx - 20, 409, 36, 1); // deck trim
        ctx.fillStyle = '#3a2648'; ctx.fillRect(bx - 12, 404, 16, 5); // pilot house
        ctx.fillStyle = '#8e3038'; ctx.fillRect(bx + 20, 410, 7, 12); // stern paddle box
        ctx.fillStyle = '#241530'; ctx.fillRect(bx - 16, 398, 2, 6); ctx.fillRect(bx - 10, 398, 2, 6); // stacks
        ctx.globalAlpha = ba * 0.75; ctx.fillStyle = WARM;
        for (let k2 = 0; k2 < 5; k2++) ctx.fillRect(bx - 18 + k2 * 7, 411, 2, 2);
        ctx.fillRect(bx - 8, 405, 3, 2);
        ctx.globalAlpha = ba * 0.2; ctx.fillStyle = '#eef4ff'; // paddle churn + wake
        ctx.fillRect(bx + 27, 418 + 2 * Math.sin(time * 6), 5, 2); ctx.fillRect(bx + 30, 423, 8, 1);
        for (let k2 = 0; k2 < 3; k2++) { // smoke
          const st = (time * 0.5 + k2 / 3) % 1;
          ctx.globalAlpha = ba * 0.08 * (1 - st);
          ctx.fillStyle = '#d8c8d8'; ctx.beginPath(); ctx.arc(bx - 15 + st * 16, 396 - st * 12, 2 + st * 3, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = ba;
        reflect(ctx, time, bx, 4, '#e8b86a', 0.25 * ba, 1.7);
        ctx.globalAlpha = 1;
      }
    }

    // ---- towboat pushing a coal barge upriver (slow, opposite direction, nearer lane) ----
    {
      const bx2 = ((time * 8 + 540) % 1500) - 120;
      if (bx2 > -80 && bx2 < W + 80) {
        const vis = clamp(Math.min(bx2 + 80, W + 80 - bx2) / 50, 0, 1);
        ctx.globalAlpha = vis * 0.9;
        ctx.fillStyle = '#20112c'; ctx.fillRect(bx2 - 40, 446, 72, 7); // barge hull
        ctx.fillStyle = '#2c1a3a'; // coal mounds
        ctx.fillRect(bx2 - 34, 443, 14, 4); ctx.fillRect(bx2 - 12, 443, 14, 4); ctx.fillRect(bx2 + 10, 443, 14, 4);
        ctx.fillStyle = '#31203f'; ctx.fillRect(bx2 - 52, 441, 12, 12); // towboat cab at the stern
        ctx.globalAlpha = vis * 0.7; ctx.fillStyle = WARM; ctx.fillRect(bx2 - 49, 443, 3, 2); // cab window
        ctx.globalAlpha = vis * 0.7; ctx.fillStyle = '#eef4ff'; ctx.fillRect(bx2 - 48, 438, 1, 2); // mast light
        ctx.globalAlpha = vis * ((time * 1.1) % 1 < 0.5 ? 0.75 : 0.35); // bow nav light blinks
        ctx.fillStyle = '#58e07a'; ctx.fillRect(bx2 + 30, 444, 2, 2);
        ctx.globalAlpha = vis * 0.12; ctx.fillRect(bx2 + 29, 448, 3, 4); // light smear on the water
        ctx.globalAlpha = vis * 0.1; ctx.fillStyle = '#eef4ff'; ctx.fillRect(bx2 - 60, 452, 10, 1); // wake
        ctx.globalAlpha = 1;
      }
    }

    // ---- Roberto Clemente golden bridge (kept low: all below y≈392) ----
    const TX = [262, 634], DIP = 427, TOP = 398;
    ctx.fillStyle = '#1a0e24'; ctx.fillRect(44, 424, 20, 16); ctx.fillRect(832, 424, 20, 16); // anchor blocks
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(54, 433); // left side span
    for (let x = 54; x <= 262; x += 13) ctx.lineTo(x, 433 - 35 * Math.pow((x - 54) / 208, 2)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(262, TOP); // main span
    for (let x = 262; x <= 634; x += 12) ctx.lineTo(x, DIP - 29 * Math.pow((x - 448) / 186, 2)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(634, TOP); // right side span
    for (let x = 634; x <= 842; x += 13) ctx.lineTo(x, 433 - 35 * Math.pow((842 - x) / 208, 2)); ctx.stroke();
    ctx.globalAlpha = 0.45; ctx.strokeStyle = '#a87c2e'; ctx.lineWidth = 1; // suspenders
    for (let x = 286; x <= 610; x += 27) { const cy = DIP - 29 * Math.pow((x - 448) / 186, 2); ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, 430); ctx.stroke(); }
    for (let x = 80; x <= 240; x += 26) { const cy = 433 - 35 * Math.pow((x - 54) / 208, 2); ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, 430); ctx.stroke(); }
    for (let x = 660; x <= 820; x += 26) { const cy = 433 - 35 * Math.pow((842 - x) / 208, 2); ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, 430); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (const tx of TX) { // portal towers
      ctx.fillStyle = '#17091f'; ctx.fillRect(tx - 6, 437, 15, 33); // pier
      ctx.fillStyle = '#9a7330'; ctx.fillRect(tx - 5, 396, 3, 41); ctx.fillRect(tx + 4, 396, 3, 41);
      ctx.fillStyle = '#b8893a'; ctx.fillRect(tx - 5, 404, 12, 2); ctx.fillRect(tx - 5, 416, 12, 2);
      ctx.fillStyle = '#d9a93e'; ctx.fillRect(tx - 7, 393, 17, 3);
      ctx.fillStyle = WARM; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(time * 2.4 + tx);
      ctx.fillRect(tx - 6, 390, 2, 3); ctx.fillRect(tx + 6, 390, 2, 3);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = withAlpha('#caa23f', 0.6); ctx.fillRect(0, 429, W, 1); // railing
    ctx.fillStyle = '#9a7330'; ctx.fillRect(0, 430, W, 3);
    ctx.fillStyle = '#5e4420'; ctx.fillRect(0, 433, W, 4);
    ctx.fillStyle = withAlpha('#120a18', 0.6); ctx.fillRect(0, 437, W, 2);
    for (const lx of [84, 210, 330, 448, 566, 702, 828]) { // deck lamps; the 566 one has a loose ballast
      const buzz = lx === 566 && (time * 13) % 1 < 0.12 && Math.floor(time / 3) % 3 === 1 ? 0.3 : 1;
      ctx.fillStyle = withAlpha(WARM, 0.2 * buzz); ctx.fillRect(lx - 2, 427, 6, 3);
      ctx.fillStyle = withAlpha(WARM, 0.9 * buzz); ctx.fillRect(lx, 427, 2, 2);
    }
    for (let i = 0; i < 5; i++) { // traffic: paired lights, per-car hashed speeds; one bus, one truck
      const h1 = ((i * 2654435761) >>> 0) % 97 / 97, h2 = ((i * 40503 + 7) >>> 0) % 89 / 89;
      const ex = ((time * (30 + h1 * 16) + i * 212) % (W + 80)) - 40;
      const wx2 = W + 40 - ((time * (21 + h2 * 13) + i * 176) % (W + 80));
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff0c8'; ctx.fillRect(ex - (i === 2 ? 8 : 6), 430.5, i === 2 ? 8 : 6, 1.5);
      ctx.globalAlpha = 0.85; ctx.fillRect(ex, 430, 1, 2); ctx.fillRect(ex + 2, 430, 1, 2); // headlight pair
      if (i === 2) { // eastbound bus: lit window strip above the beam
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffd866';
        ctx.fillRect(ex - 8, 428.5, 2, 1.5); ctx.fillRect(ex - 5, 428.5, 2, 1.5); ctx.fillRect(ex - 2, 428.5, 2, 1.5);
      }
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#ff6a5a'; ctx.fillRect(wx2 + 3, 433, 5, 1.5);
      ctx.globalAlpha = 0.7; ctx.fillRect(wx2, 432.5, 1, 2); ctx.fillRect(wx2 + 2, 432.5, 1, 2); // taillight pair
      if (i === 4) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffb86c'; ctx.fillRect(wx2 + 1, 431.5, 1, 1); } // truck cab marker
    }
    ctx.globalAlpha = 1;

    // ---- drifting fog wisps (very low alpha, huge scale) ----
    for (let i = 0; i < 4; i++) {
      const fx = ((time * 6 + i * 266) % (W + 280)) - 140;
      ctx.fillStyle = withAlpha('#e096aa', 0.03);
      ctx.beginPath(); ctx.ellipse(fx, 352 + i * 7 + 5 * Math.sin(time * 0.4 + i * 2), 120, 11, 0, 0, 6.3); ctx.fill();
      const fx2 = W + 140 - ((time * 9 + i * 240) % (W + 280));
      ctx.fillStyle = withAlpha('#c87e96', 0.045);
      ctx.beginPath(); ctx.ellipse(fx2, 388 + i * 6 + 4 * Math.sin(time * 0.5 + i), 110, 9, 0, 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  };
})();

// ---- shared silhouette props (used by other stages; keep global) ----
function drawRobotDogSil(ctx, x, y, c, time) {
  const bob = Math.sin((time || 0) * 2) * 1.5;
  ctx.fillStyle = c;
  ctx.fillRect(x - 26, y - 48 + bob, 52, 22);
  ctx.fillRect(x + 22, y - 60 + bob, 16, 16);
  ctx.fillRect(x - 22, y - 26 + bob, 8, 26 - bob); ctx.fillRect(x - 6, y - 26 + bob, 8, 26 - bob); ctx.fillRect(x + 12, y - 26 + bob, 8, 26 - bob);
  ctx.fillStyle = '#44e0ff'; ctx.fillRect(x + 31, y - 55 + bob, 4, 3);
  ctx.fillStyle = '#2a2838'; ctx.fillRect(x - 26, y - 40 + bob, 52, 3);
}
function drawHumanoidSil(ctx, x, y, c, time) {
  const sway = Math.sin((time || 0) * 1.3) * 2;
  ctx.fillStyle = c;
  ctx.fillRect(x - 11 + sway, y - 116, 22, 16);
  ctx.fillRect(x - 15 + sway * 0.6, y - 98, 30, 44);
  ctx.fillRect(x - 24 + sway * 0.6, y - 96, 7, 36); ctx.fillRect(x + 17 + sway * 0.6, y - 96, 7, 36);
  ctx.fillRect(x - 12, y - 54, 10, 54); ctx.fillRect(x + 3, y - 54, 10, 54);
  ctx.fillStyle = '#44e0ff'; ctx.fillRect(x - 5 + sway, y - 110, 10, 3);
  ctx.fillStyle = '#2a2838'; ctx.fillRect(x - 15 + sway * 0.6, y - 80, 30, 3);
}
