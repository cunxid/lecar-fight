// LeCAR FIGHT — stage background painter (owned file; drawn every frame)
// "LeCAR Lab · NSH" — robotics lab interior at night, layered like a Smash stage:
// trusses + clerestory night windows / LeCAR neon / mezzanine glass offices with
// living silhouettes / dim wall in the fighter band / animated floor robots.
'use strict';

(function () {
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---- 5x7 pixel font for the neon sign ----
  const F = {
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
    C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  };
  function glyph(ctx, ch, x, y, s, col, a) {
    const g = F[ch]; if (!g) return;
    ctx.fillStyle = withAlpha(col, a * 0.16);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') ctx.fillRect(x + c * s - 2, y + r * s - 2, s + 3, s + 3);
    ctx.fillStyle = withAlpha(col, a);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') ctx.fillRect(x + c * s, y + r * s, s - 1, s - 1);
  }

  function neonSign(ctx, t) {
    ctx.save();
    ctx.translate(480, 84); ctx.rotate(Math.sin(t * 0.55) * 0.008); ctx.translate(-480, -84);
    ctx.fillStyle = '#272244'; ctx.fillRect(418, 84, 4, 12); ctx.fillRect(538, 84, 4, 12); // hanger rods
    ctx.fillStyle = '#131020'; ctx.fillRect(362, 94, 236, 76);                             // plate
    ctx.fillStyle = withAlpha('#ffc24d', 0.05); ctx.fillRect(348, 88, 150, 90); ctx.fillStyle = withAlpha('#4fd8ec', 0.05); ctx.fillRect(470, 88, 146, 90); // halo
    ctx.fillStyle = withAlpha('#ffc24d', 0.5); ctx.fillRect(366, 97, 228, 2); ctx.fillStyle = withAlpha('#4fd8ec', 0.5); ctx.fillRect(366, 164, 228, 2); // tubes
    ctx.fillStyle = withAlpha('#ffc24d', 0.12); ctx.fillRect(366, 94, 228, 7); ctx.fillStyle = withAlpha('#4fd8ec', 0.12); ctx.fillRect(366, 161, 228, 7);
    const chase = Math.floor(t * 9);                                // marquee chase bulbs round the plate
    for (let i = 0; i < 15; i++) {
      const hotT = ((i - chase) % 15 + 15) % 15, hotB = ((i + chase) % 15 + 15) % 15;
      ctx.fillStyle = withAlpha('#ffc24d', hotT < 2 ? 0.8 : hotT < 4 ? 0.28 : 0.07);
      ctx.fillRect(368 + i * 16, 89, 3, 3);
      ctx.fillStyle = withAlpha('#4fd8ec', hotB < 2 ? 0.8 : hotB < 4 ? 0.28 : 0.07);
      ctx.fillRect(368 + i * 16, 172, 3, 3);
    }
    const word = [['L', '#ffc24d'], ['e', '#ffc24d'], ['C', '#4fd8ec'], ['A', '#4fd8ec'], ['R', '#4fd8ec']];
    const win = Math.floor(t / 2.6), wt = t - win * 2.6;            // scheduled letter flicker
    const sick = ((win * 2654435761) >>> 0) % 5;
    const buzzing = wt < 0.5 && ((win * 40503) >>> 0) % 3 !== 0;
    for (let i = 0; i < 5; i++) {
      const sweep = Math.max(0, Math.sin(t * 1.6 - i * 0.85));      // shimmer wave travels L to R
      let a = 0.76 + 0.06 * Math.sin(t * 3 + i) + 0.18 * sweep * sweep;
      if (i === sick && buzzing) a = 0.25 + 0.55 * (Math.sin(t * 52 + i * 9) > -0.2 ? 1 : 0.15);
      if (a > 1) a = 1;
      glyph(ctx, word[i][0], 381 + i * 42, 104, 6, word[i][1], a);
      const g = F[word[i][0]];                                        // hot neon cores
      ctx.fillStyle = withAlpha(shade(word[i][1], 0.55), a * 0.9);
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++)
        if (g[r][c] === '1') ctx.fillRect(381 + i * 42 + c * 6 + 1.5, 104 + r * 6 + 1.5, 2, 2);
    }
    ctx.save();
    ctx.font = '9px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = withAlpha('#ffd8a0', 0.38); ctx.fillText('AGILE ROBOTICS · CMU', 480, 162);
    ctx.restore(); ctx.restore();
  }

  // ---- mezzanine office silhouettes ----
  function sitter(ctx, x, y, t) {
    const b = Math.sin(t * 2.2 + x) * 1.2;
    ctx.fillStyle = '#0d0b16';
    ctx.fillRect(x + 4, y + 16, 26, 4); ctx.fillRect(x + 24, y + 20, 3, 22); ctx.fillRect(x - 4, y + 20, 7, 22); // desk+chair
    ctx.fillRect(x, y + b + 3, 10, 14); ctx.fillRect(x + 1, y + b - 4, 8, 7); ctx.fillRect(x + 8, y + b + 8, 8, 3); // body
    ctx.fillStyle = withAlpha('#55d8ea', 0.45 + 0.2 * Math.sin(t * 13 + x)); ctx.fillRect(x + 15, y + 3, 11, 10); // monitor
    ctx.fillStyle = '#0d0b16'; ctx.fillRect(x + 19, y + 13, 2, 4);
  }
  function stander(ctx, x, y, t) {
    const lift = Math.max(0, Math.sin(t * 0.8 + 1)) * 6;
    ctx.fillStyle = '#0d0b16';
    ctx.fillRect(x, y + 8, 10, 23); ctx.fillRect(x + 1, y, 8, 8);
    ctx.fillRect(x + 1, y + 31, 3, 15); ctx.fillRect(x + 6, y + 31, 3, 15);
    ctx.fillRect(x + 9, y + 13 - lift, 6, 3); ctx.fillRect(x + 13, y + 10 - lift, 4, 4);
  }

  function walker(ctx, t) {                 // worker strolling the mezzanine, seen through the glass
    const span = 2000, d = (t * 58) % span, trip = Math.floor((t * 58) / span);
    const dir = ((trip * 2654435761) >>> 0) % 2 ? 1 : -1;
    const x = dir > 0 ? d - 60 : W + 60 - d;
    if (x < -12 || x > W + 12 || (x > 770 && x < 958)) return;        // off screen / behind blinds
    const step = t * 6.4, bob = Math.abs(Math.sin(step)) * 1.6, y = 207 - bob;
    ctx.fillStyle = '#0d0b16';
    ctx.fillRect(x - 3, y, 7, 7);                                     // head
    ctx.fillRect(x - 5, y + 7, 11, 13);                               // torso
    ctx.fillRect(x + dir * 5 - 1, y + 9, 3, 9);                       // arm
    const kck = Math.sin(step) * 4;
    ctx.fillRect(x - 3 + kck, y + 20, 3, 238 - (y + 20));             // striding legs
    ctx.fillRect(x + 1 - kck, y + 20, 3, 238 - (y + 20));
    ctx.fillStyle = withAlpha('#55d8ea', 0.4); ctx.fillRect(x + dir * 6, y + 11, 4, 3); // phone glow
  }
  function benchArm(ctx, x, y, t) {         // tabletop robot arm: pick right, place left, return
    const P2 = Math.PI * 2, p = (t % 8) / 8;
    const sw = Math.max(-1, Math.min(1, Math.cos(p * P2) * 1.5));     // swing with dwell at both ends
    const dip = Math.max(0, Math.cos(p * 2 * P2)) * 0.55;             // bows when over a tray
    const carry = p > 0.07 && p < 0.52;
    ctx.fillStyle = '#0d0b16';
    ctx.fillRect(x - 26, y, 52, 6);                                   // bench
    ctx.fillStyle = '#211d3a';
    ctx.fillRect(x - 22, y - 4, 9, 4); ctx.fillRect(x + 13, y - 4, 9, 4); // part trays
    ctx.save(); ctx.translate(x, y - 2);
    ctx.fillStyle = '#16122b'; ctx.fillRect(-6, -4, 12, 6);           // base
    ctx.rotate(sw * 0.55);
    ctx.fillStyle = '#2a2447'; ctx.fillRect(-2, -18, 4, 16);          // lower segment
    ctx.translate(0, -17); ctx.rotate(sw * 0.35 + dip);
    ctx.fillRect(-1.5, -12, 3, 13);                                   // upper segment
    ctx.fillStyle = '#1c1735'; ctx.fillRect(-4.5, -15, 3, 5); ctx.fillRect(1.5, -15, 3, 5); // gripper
    if (carry) { ctx.fillStyle = '#3a3360'; ctx.fillRect(-3, -17, 6, 5); }                  // carried part
    ctx.fillStyle = withAlpha('#35e8a0', 0.5 + 0.3 * Math.sin(t * 4)); ctx.fillRect(-1, -8, 2, 2); // status LED
    ctx.restore();
  }
  function offices(ctx, t) {
    ctx.fillStyle = '#191627'; ctx.fillRect(0, 150, W, 102);              // band wall
    const kinds = ['control', 'warm', 'atrium', 'cool', 'blind'];
    for (let b = 0; b < 5; b++) {
      const gx = b * 192 + 16, k = kinds[b];
      ctx.fillStyle = '#121020'; ctx.fillRect(gx, 158, 160, 80);          // glass void
      if (k === 'control') {
        ctx.fillStyle = withAlpha('#2a6a7e', 0.14); ctx.fillRect(gx, 158, 160, 80);
        ctx.fillStyle = '#0d2733'; ctx.fillRect(gx + 88, 168, 42, 26);    // wall screen
        ctx.fillStyle = withAlpha('#56e0f0', 0.5); ctx.fillRect(gx + 90 + (t * 26) % 38, 170, 2, 22); // sweep
        for (let i = 0; i < 3; i++) { ctx.fillStyle = withAlpha('#56e0f0', (Math.floor(t * 2 + i) % 3) ? 0.5 : 0.1); ctx.fillRect(gx + 96 + i * 11, 176 + (i * 7) % 12, 2, 2); }
        for (let i = 0; i < 2; i++) {                                     // mini racks
          ctx.fillStyle = '#0d0b16'; ctx.fillRect(gx + 14 + i * 22, 180, 16, 58);
          for (let r = 0; r < 5; r++) { ctx.fillStyle = (Math.floor(t * 5 + r + i * 2) % 4) ? withAlpha('#35e8a0', 0.5) : '#10281c'; ctx.fillRect(gx + 17 + i * 22, 185 + r * 9, 2, 2); }
        }
        sitter(ctx, gx + 52, 192, t);
      } else if (k === 'warm') {
        ctx.fillStyle = withAlpha('#ffb547', 0.1); ctx.fillRect(gx, 158, 160, 80);
        ctx.fillStyle = withAlpha('#ffd8a0', 0.4); ctx.fillRect(gx + 24, 160, 46, 2); // ceiling tube
        ctx.fillStyle = '#0d0b16';
        for (let i = 0; i < 3; i++) ctx.fillRect(gx + 118, 170 + i * 20, 32, 14);    // shelves
        sitter(ctx, gx + 30, 192, t + 3);
        benchArm(ctx, gx + 92, 232, t);
      } else if (k === 'atrium') {
        ctx.fillStyle = '#0d0b18'; ctx.fillRect(gx, 158, 160, 80);
        ctx.fillStyle = '#1d1936'; ctx.fillRect(gx + 58, 192, 44, 46);                  // elevator frame
        const ep = (t % 9) / 9;                                                          // door open/close cycle
        const od = Math.min(1, Math.max(0, (ep - 0.3) * 8)) * Math.min(1, Math.max(0, (0.8 - ep) * 8));
        const dd = od * 9;
        ctx.fillStyle = withAlpha('#ffc24d', 0.3); ctx.fillRect(gx + 76 - dd, 196, 8 + dd * 2, 42); // lit cab
        if (od > 0.55 && ((Math.floor(t / 9) * 2654435761) >>> 0) % 3) {                 // rider silhouette
          ctx.fillStyle = '#0d0b16'; ctx.fillRect(gx + 76, 205, 8, 33); ctx.fillRect(gx + 77, 198, 6, 7);
        }
        ctx.fillStyle = '#16122a'; ctx.fillRect(gx + 62, 196, 14 - dd, 42); ctx.fillRect(gx + 84 + dd, 196, 14 - dd, 42);
        ctx.fillStyle = withAlpha('#ffc24d', 0.06); ctx.fillRect(gx + 58, 192, 44, 46); // spill
        const fl = Math.floor(t * 0.7) % 2;
        ctx.fillStyle = withAlpha('#ffb547', fl ? 0.7 : 0.15); ctx.fillRect(gx + 70, 184, 4, 4);
        ctx.fillStyle = withAlpha('#ffb547', fl ? 0.15 : 0.7); ctx.fillRect(gx + 86, 184, 4, 4);
        ctx.fillStyle = withAlpha('#9fb7d8', 0.22);
        for (let i = 0; i < 3; i++) ctx.fillRect(gx + 36 + i * 30, 166, 3, 2);
      } else if (k === 'cool') {
        ctx.fillStyle = withAlpha('#3a7e96', 0.12); ctx.fillRect(gx, 158, 160, 80);
        ctx.fillStyle = withAlpha('#9fb7d8', 0.14); ctx.fillRect(gx + 96, 168, 48, 28); // dim board
        ctx.fillStyle = '#0d0b16'; ctx.fillRect(gx + 134, 222, 12, 16);                 // plant pot
        ctx.fillStyle = '#101c22';
        ctx.fillRect(gx + 132, 208, 6, 14); ctx.fillRect(gx + 140, 206, 6, 16); ctx.fillRect(gx + 137, 200, 5, 12);
        stander(ctx, gx + 34, 192, t);
      } else {
        ctx.fillStyle = '#131021'; ctx.fillRect(gx, 158, 160, 80);
        const tv = ((Math.floor(t * 2.7) * 2654435761) >>> 0) % 5;                      // screen light wanders
        ctx.fillStyle = withAlpha('#9fd8ec', 0.04 + 0.025 * tv); ctx.fillRect(gx + 28, 162, 104, 74);
        ctx.fillStyle = '#1c1830'; for (let i = 0; i < 6; i++) ctx.fillRect(gx + 4, 162 + i * 12, 152, 5);
        ctx.fillStyle = withAlpha('#ffb547', 0.16 + 0.07 * Math.sin(t * 0.9)); ctx.fillRect(gx + 4, 234, 152, 2); // light under blinds
      }
    }
    walker(ctx, t);                                                   // passer-by strolls behind the glass
    for (let b = 0; b < 5; b++) {                                     // glass pass drawn over the walker
      const gx = b * 192 + 16;
      if (b) { ctx.fillStyle = '#191627'; ctx.fillRect(gx - 32, 158, 32, 80); }         // wall piers
      ctx.fillStyle = withAlpha('#cfe4ff', 0.08); ctx.fillRect(gx, 158, 160, 3);        // glass sheen
      ctx.strokeStyle = withAlpha('#cfe4ff', 0.04); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(gx + 24 + b * 9, 238); ctx.lineTo(gx + 74 + b * 9, 158); ctx.stroke();
      ctx.fillStyle = '#0e0c18'; ctx.fillRect(gx + 78, 158, 3, 80); ctx.fillRect(gx, 196, 160, 2); // mullions
    }
    ctx.fillStyle = '#191627'; ctx.fillRect(0, 158, 16, 80); ctx.fillRect(944, 158, 16, 80); // edge piers
    // sill + LED ticker + concealed strip
    ctx.fillStyle = '#231f38'; ctx.fillRect(0, 238, W, 8);
    ctx.fillStyle = '#322c4e'; ctx.fillRect(0, 238, W, 2);
    ctx.fillStyle = '#17142a'; ctx.fillRect(0, 246, W, 6);
    for (let x = 12; x < W; x += 48) { ctx.fillStyle = withAlpha('#ffb547', Math.floor(t * 6 + x / 48) % 6 === 0 ? 0.4 : 0.1); ctx.fillRect(x, 242, 3, 2); }
    ctx.fillStyle = withAlpha('#4fd8ec', 0.1); ctx.fillRect(0, 251, W, 2);
    ctx.fillStyle = withAlpha('#4fd8ec', 0.025); ctx.fillRect(0, 253, W, 12);
  }

  // ---- fighter-band wall decor (kept dim / low contrast) ----
  function glassBoard(ctx, t) {
    ctx.fillStyle = '#272345'; ctx.fillRect(402, 286, 156, 112);
    ctx.strokeStyle = '#3b3562'; ctx.lineWidth = 3; ctx.strokeRect(403, 287, 154, 110);
    ctx.strokeStyle = withAlpha('#b9d4ec', 0.28); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(414, 306); ctx.lineTo(434, 306); ctx.moveTo(414, 312); ctx.lineTo(448, 312); ctx.stroke(); // eqn scribble
    ctx.beginPath(); ctx.moveTo(416, 384); ctx.lineTo(416, 344); ctx.moveTo(416, 384); ctx.lineTo(474, 384); ctx.stroke(); // axes
    ctx.beginPath(); ctx.moveTo(418, 380); ctx.quadraticCurveTo(438, 378, 448, 362); ctx.quadraticCurveTo(458, 348, 472, 348); ctx.stroke();
    ctx.fillStyle = withAlpha('#b9d4ec', 0.28);
    for (let i = 0; i < 4; i++) ctx.fillRect(418 + i * 15, 350, 7, 1.5);                 // dashed target
    ctx.strokeRect(492, 300, 26, 11); ctx.strokeRect(492, 324, 26, 11);                  // block diagram
    ctx.beginPath(); ctx.moveTo(505, 311); ctx.lineTo(505, 324); ctx.moveTo(502, 320); ctx.lineTo(505, 324); ctx.lineTo(508, 320); ctx.stroke();
    ctx.strokeRect(496, 356, 30, 12);                                                    // quadruped sketch
    ctx.beginPath(); ctx.moveTo(500, 368); ctx.lineTo(498, 380); ctx.moveTo(508, 368); ctx.lineTo(507, 380);
    ctx.moveTo(516, 368); ctx.lineTo(515, 380); ctx.moveTo(523, 368); ctx.lineTo(524, 380);
    ctx.moveTo(526, 356); ctx.lineTo(532, 350); ctx.stroke();
    ctx.fillStyle = '#3b3562'; ctx.fillRect(432, 398, 96, 4);                            // tray
    for (let i = 0; i < 3; i++) { ctx.fillStyle = withAlpha(['#d86a6a', '#6ad8a0', '#6aa0d8'][i], 0.5); ctx.fillRect(444 + i * 12, 395, 8, 3); }
  }
  function pinboard(ctx) {
    ctx.fillStyle = '#2d2742'; ctx.fillRect(222, 292, 132, 84);
    ctx.strokeStyle = '#3c3558'; ctx.lineWidth = 3; ctx.strokeRect(223, 293, 130, 82);
    for (let i = 0; i < 7; i++) {
      ctx.save(); ctx.translate(230 + rnd(i) * 100, 300 + rnd(i + 5) * 54); ctx.rotate((rnd(i + 11) - 0.5) * 0.18);
      ctx.fillStyle = withAlpha(i % 3 ? '#9a94b0' : '#c8a86a', 0.32); ctx.fillRect(0, 0, 13 + rnd(i + 2) * 7, 11 + rnd(i + 3) * 6); ctx.restore();
    }
  }
  function posters(ctx) {
    for (const [px, hue] of [[602, '#63464e'], [682, '#464f66']]) {
      ctx.fillStyle = '#4c4763'; ctx.fillRect(px, 290, 62, 80);
      ctx.fillStyle = withAlpha(hue, 0.55); ctx.fillRect(px + 5, 295, 52, 9);
      ctx.fillStyle = '#3b3752';
      for (let r = 0; r < 4; r++) ctx.fillRect(px + 5, 310 + r * 7, 52 - (r % 2) * 14, 2);
      ctx.fillStyle = '#565172'; ctx.fillRect(px + 5, 342, 24, 20); ctx.fillRect(px + 34, 342, 23, 20);
    }
  }
  function exitDoor(ctx, t) {
    ctx.fillStyle = '#1c1830'; ctx.fillRect(816, 378, 48, 92);
    ctx.fillStyle = '#171329'; ctx.fillRect(820, 382, 40, 88);
    ctx.fillStyle = '#2c2748'; ctx.fillRect(824, 426, 30, 4);
    ctx.fillStyle = '#0d1f16'; ctx.fillRect(826, 358, 28, 13);
    ctx.fillStyle = withAlpha('#37d98a', 0.55 + 0.1 * Math.sin(t * 2)); ctx.fillRect(829, 361, 22, 7);
    ctx.fillStyle = withAlpha('#37d98a', 0.07); ctx.fillRect(818, 352, 44, 26);
  }
  function serverRack(ctx, t) {
    ctx.fillStyle = '#15121f'; ctx.fillRect(24, 306, 68, 164);
    ctx.strokeStyle = '#2b2546'; ctx.lineWidth = 2; ctx.strokeRect(25, 307, 66, 162);
    for (let r = 0; r < 12; r++) {
      ctx.fillStyle = r % 2 ? '#1d1934' : '#1f1b38'; ctx.fillRect(30, 314 + r * 12.5, 56, 9);
      const pk = ((r * 2654435761) >>> 0) % 4;                        // LED pattern differs per row
      for (let c = 0; c < 3; c++) {
        let on;
        if (pk === 0) on = Math.floor(t * 6 + r) % 3 === c;                                        // chase
        else if (pk === 1) on = (Math.floor(t * 2.5 + r * 0.7) + c) % 2 === 0;                     // alternate
        else if (pk === 2) on = (((r * 97 + c * 131 + Math.floor(t * 8)) * 2654435761) >>> 0) % 7 < 2; // bursty
        else on = c < 2 || Math.floor(t * 1.3 + r) % 4 === 0;                                      // steady+warn
        ctx.fillStyle = on ? ['#35e8a0', '#3fd2ff', '#ffb547'][c] : '#121a2a';
        ctx.fillRect(34 + c * 6, 317 + r * 12.5, 3, 3);
      }
      ctx.fillStyle = '#332d52'; ctx.fillRect(64, 318 + r * 12.5, 18, 2);
      ctx.fillStyle = withAlpha('#3fd2ff', 0.3);                      // I/O blip sliding along the slot
      ctx.fillRect(66 + ((t * (14 + (r % 3) * 9) + r * 37) % 14), 318 + r * 12.5, 3, 2);
    }
    ctx.strokeStyle = withAlpha('#cfe4ff', 0.05); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(34, 460); ctx.lineTo(80, 320); ctx.stroke();        // glass door glint
    ctx.fillStyle = '#221d38'; ctx.fillRect(50, 298, 16, 8);
    ctx.fillStyle = withAlpha('#ffb547', 0.35 + 0.3 * Math.sin(t * 4)); ctx.fillRect(55, 300, 5, 4);
    ctx.strokeStyle = withAlpha('#3fd2ff', 0.22); ctx.lineWidth = 2;                // conduit to ceiling
    ctx.beginPath(); ctx.moveTo(58, 298); ctx.quadraticCurveTo(118 + Math.sin(t * 0.8) * 5, 210, 125, 44); ctx.stroke();
  }
  function humanoidDock(ctx, t) {
    ctx.fillStyle = '#1a1630'; ctx.fillRect(876, 322, 68, 148);
    ctx.fillStyle = '#1f1b38'; ctx.fillRect(876, 322, 68, 4);
    ctx.fillStyle = withAlpha('#4fd8ec', 0.22 + 0.1 * Math.sin(t * 1.3)); ctx.fillRect(882, 328, 56, 3);
    ctx.fillStyle = withAlpha('#4fd8ec', 0.08); ctx.fillRect(880, 460, 60, 8);
    const wav = Math.sin(t * 1.7);
    ctx.fillStyle = '#262145';
    ctx.fillRect(902, 352, 16, 13); ctx.fillRect(899, 367, 22, 30); ctx.fillRect(902, 397, 16, 8); // head+torso
    ctx.fillStyle = '#332d52'; ctx.fillRect(899, 367, 2, 30); ctx.fillRect(902, 352, 2, 13);       // rim light
    ctx.fillStyle = '#1e1a38';
    ctx.fillRect(903, 405, 6, 65); ctx.fillRect(911, 405, 6, 65); ctx.fillRect(893, 369, 6, 22);   // legs + arm
    ctx.fillRect(921, 369, 5, 12); ctx.fillRect(923, 352 + wav * 5, 5, 18); ctx.fillRect(922, 345 + wav * 5, 7, 6); // wave
    ctx.fillStyle = withAlpha('#4fd8ec', 0.7 + 0.3 * Math.sin(t * 2.6)); ctx.fillRect(904, 356, 12, 4);
    ctx.fillStyle = withAlpha('#ffb547', Math.floor(t * 2) % 2 ? 0.6 : 0.15); ctx.fillRect(908, 372, 4, 4);
    ctx.fillStyle = withAlpha('#ffb547', 0.4); ctx.fillRect(904, 428, 3, 3); ctx.fillRect(912, 428, 3, 3);
    ctx.fillStyle = '#221d38'; ctx.fillRect(934, 426, 9, 12);
    ctx.strokeStyle = withAlpha('#ffb547', 0.3); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(938, 426); ctx.quadraticCurveTo(936, 396, 921, 390); ctx.stroke(); // charge cable
    for (let i = 0; i < 3; i++) { ctx.fillStyle = withAlpha(i < 2 ? '#35e8a0' : '#ffb547', i === 2 && Math.floor(t * 3) % 2 ? 0.2 : 0.5); ctx.fillRect(882, 356 + i * 6, 8, 3); }
  }
  function dogmill(ctx, t) {
    ctx.fillStyle = '#16131f'; ctx.fillRect(242, 454, 92, 14);
    ctx.fillStyle = '#352f52'; ctx.fillRect(240, 451, 96, 3);
    const off = (t * 70) % 14;
    ctx.fillStyle = '#0e0c18';
    for (let x = 246 - off; x < 330; x += 14) if (x > 242) ctx.fillRect(x, 452, 8, 2);  // belt scroll
    ctx.fillStyle = '#1c1830'; ctx.fillRect(330, 408, 6, 46); ctx.fillRect(322, 396, 24, 16); // console
    ctx.fillStyle = '#211d3a'; ctx.fillRect(322, 452, 18, 6);
    ctx.fillStyle = withAlpha('#3fd2ff', 0.45 + 0.15 * Math.sin(t * 8)); ctx.fillRect(325, 399, 18, 10);
    const by = 420 + Math.sin(t * 5.1) * 1.3, P = Math.PI;
    ctx.fillStyle = '#282347';
    ctx.fillRect(254, by, 56, 16); ctx.fillRect(302, by - 10, 18, 13);                  // body+head
    ctx.fillRect(316, by - 15, 4, 6); ctx.fillRect(248, by + 2, 8, 6);                  // sensor+tail
    ctx.fillStyle = '#363060'; ctx.fillRect(254, by, 56, 3); ctx.fillRect(302, by - 10, 18, 2); // top light
    for (const [lx, ph] of [[258, 0], [272, P], [288, P], [302, 0]]) {                  // trot gait
      const sw = Math.sin(t * 5.1 + ph) * 5, lift = Math.max(0, -Math.cos(t * 5.1 + ph)) * 5;
      ctx.fillStyle = '#211d3c'; ctx.fillRect(lx + sw * 0.4, by + 14, 5, 10); ctx.fillRect(lx + sw, by + 22, 4, 452 - (by + 22) - lift);
    }
    ctx.fillStyle = withAlpha('#4fd8ec', 0.9); ctx.fillRect(313, by - 6, 5, 2);         // eye
    ctx.fillStyle = withAlpha('#ffb547', Math.floor(t * 4) % 2 ? 0.7 : 0.2); ctx.fillRect(284, by - 2, 3, 2);
  }
  function workstation(ctx, t) {
    ctx.fillStyle = '#342e4e'; ctx.fillRect(630, 442, 130, 5);
    ctx.fillStyle = '#221d36';
    ctx.fillRect(634, 447, 4, 23); ctx.fillRect(752, 447, 4, 23); ctx.fillRect(642, 450, 18, 20); // legs+PC
    ctx.fillStyle = withAlpha('#35e8a0', Math.floor(t * 5) % 3 ? 0.5 : 0.1); ctx.fillRect(646, 454, 2, 2);
    const mons = [[664, 420, 26, 18], [702, 416, 30, 22]];
    for (let m = 0; m < 2; m++) {
      const [mx, my, mw, mh] = mons[m];
      ctx.fillStyle = '#0e0c18'; ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      ctx.fillStyle = '#12303e'; ctx.fillRect(mx, my, mw, mh);
      const mode = Math.floor(t / 5 + m) % 3;                                           // screens cycle content
      if (mode === 0) {
        ctx.strokeStyle = withAlpha('#4ec8dc', 0.5); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let px = 0; px <= mw; px += 3) {                                           // live plot
          const py = my + mh / 2 + Math.sin((px + t * 40 + m * 30) * 0.28) * mh * 0.26; px === 0 ? ctx.moveTo(mx + px, py) : ctx.lineTo(mx + px, py); }
        ctx.stroke();
      } else if (mode === 1) {                                                          // terminal types lines
        const ln = Math.floor((t % 5) * 1.6);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = withAlpha('#56e0a8', i <= ln ? 0.5 : 0.14);
          ctx.fillRect(mx + 2, my + 3 + i * 4, 4 + (((i * 73 + m * 7) * 2654435761) >>> 0) % (mw - 10), 1.5);
        }
        if (Math.floor(t * 2.4) % 2) { ctx.fillStyle = withAlpha('#56e0a8', 0.85); ctx.fillRect(mx + 3, my + mh - 5, 3, 3); } // blinking cursor
      } else {                                                                          // training bars breathe
        for (let i = 0; i < 5; i++) {
          const bh = (3 + (((i * 1911520717) >>> 0) % 7)) * (0.6 + 0.4 * Math.sin(t * 1.2 + i * 1.8));
          ctx.fillStyle = withAlpha(i === 4 ? '#ffb547' : '#4ec8dc', 0.5);
          ctx.fillRect(mx + 2 + i * (mw - 4) / 5, my + mh - 2 - bh, (mw - 4) / 5 - 2, bh);
        }
      }
      ctx.fillStyle = withAlpha('#9fe8f4', 0.12); ctx.fillRect(mx + ((t * 26 + m * 13) % mw), my, 2, mh);
      ctx.fillStyle = '#0e0c18'; ctx.fillRect(mx + mw / 2 - 2, my + mh + 2, 4, 4);
    }
    ctx.fillStyle = '#262142'; ctx.fillRect(690, 438, 20, 3);
    ctx.fillStyle = withAlpha('#b8b2c8', 0.22); ctx.fillRect(742, 438, 12, 3);          // papers
    ctx.fillStyle = '#15121f'; ctx.fillRect(672, 452, 22, 18); ctx.fillRect(670, 436, 5, 24); // chair
    ctx.fillStyle = withAlpha('#ffb547', 0.5); ctx.fillRect(748, 430, 4, 4);            // mug
    ctx.fillStyle = withAlpha('#ffd8a0', 0.12); ctx.fillRect(749, 422 - (t * 8 % 8), 2, 2); // steam
  }

  // ---- ceiling gear / lights / drone / AGV ----
  function ceiling(ctx, t) {
    ctx.fillStyle = '#14111f'; ctx.fillRect(0, 0, W, 46);
    ctx.fillStyle = '#0f0d18'; for (let x = 120; x < W; x += 120) ctx.fillRect(x, 0, 1, 46);
    ctx.fillStyle = '#1a1730'; ctx.fillRect(30, 6, 250, 18); ctx.fillRect(258, 24, 8, 22); // duct
    ctx.fillStyle = '#231f3a'; for (let x = 50; x < 280; x += 40) ctx.fillRect(x, 6, 2, 18);
    ctx.fillStyle = '#0f0d18'; ctx.beginPath(); ctx.arc(230, 15, 7, 0, Math.PI * 2); ctx.fill(); // duct fan
    ctx.fillStyle = '#2e2950';
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(230, 15); ctx.rotate(t * 2.3 + i * 2.094); ctx.fillRect(-1, -6, 2, 6); ctx.restore(); }
    ctx.fillStyle = '#38325a'; ctx.fillRect(229, 14, 2, 2);
    ctx.fillStyle = '#241f3b'; ctx.fillRect(300, 20, 640, 4);                     // cable tray
    ctx.fillStyle = '#1c1832'; for (let x = 320; x < 940; x += 80) ctx.fillRect(x, 12, 2, 8);
    ctx.fillStyle = withAlpha('#3fd2ff', 0.25); ctx.fillRect(300, 25, 640, 1);
    ctx.fillStyle = '#2b2646'; ctx.fillRect(0, 38, W, 5);                         // pipe
    ctx.fillStyle = '#363059'; ctx.fillRect(0, 38, W, 1);
    ctx.fillStyle = '#38325a'; for (let x = 80; x < W; x += 160) ctx.fillRect(x, 37, 6, 7);
    ctx.fillStyle = '#2e2950'; ctx.fillRect(0, 56, W, 4); ctx.fillRect(0, 84, W, 4); // truss chords
    ctx.strokeStyle = '#272244'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 86); ctx.lineTo(x + 24, 58); ctx.lineTo(x + 48, 86); ctx.stroke(); }
    ctx.fillStyle = '#332d52'; for (let x = 0; x <= W; x += 96) ctx.fillRect(x - 1, 56, 3, 32);
  }
  function clerestory(ctx, t) {
    ctx.fillStyle = '#1e1b33'; ctx.fillRect(0, 46, W, 104);                       // upper wall
    for (let k = 0; k < 7; k++) {
      const wx = 22 + k * 134;
      ctx.fillStyle = '#10101f'; ctx.fillRect(wx, 56, 86, 36);
      for (let s = 0; s < 3; s++) { ctx.fillStyle = withAlpha('#dce8ff', 0.3 + 0.3 * Math.sin(t * 1.4 + s * 2 + k)); ctx.fillRect(wx + 10 + ((s * 29 + k * 17 + t * 1.6) % 66), 60 + (s * 13 + k * 7) % 24, 2, 2); }
      if (k === 1) { // crescent moon
        ctx.fillStyle = '#cfcfe2'; ctx.beginPath(); ctx.arc(wx + 60, 70, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10101f'; ctx.beginPath(); ctx.arc(wx + 63, 68, 6, 0, Math.PI * 2); ctx.fill();
      }
      if (k === 5) { // radio mast
        ctx.fillStyle = '#060610'; ctx.fillRect(wx + 56, 66, 2, 26);
        ctx.fillStyle = withAlpha('#ff5a5a', Math.floor(t * 1.5) % 2 ? 0.8 : 0.15); ctx.fillRect(wx + 55, 63, 4, 3);
      }
      ctx.strokeStyle = '#262246'; ctx.lineWidth = 2; ctx.strokeRect(wx, 56, 86, 36);
      ctx.fillStyle = '#262246'; ctx.fillRect(wx + 42, 56, 2, 36);
    }
    const sh = Math.floor(t / 7), shT = t - sh * 7;                               // occasional shooting star
    if (shT < 0.55 && ((sh * 2246822519) >>> 0) % 3 !== 1) {
      const wk = ((sh * 2654435761) >>> 0) % 7, swx = 22 + wk * 134;
      const p = shT / 0.55, sx = swx + 8 + p * 70, sy = 59 + ((sh * 73) % 14) + p * 15;
      for (let q = 0; q < 4; q++) {
        if (sx - q * 4 < swx + 2) break;
        ctx.fillStyle = withAlpha('#dce8ff', (0.85 - q * 0.2) * (1 - p * 0.55));
        ctx.fillRect(sx - q * 4, sy - q, q ? 2 : 3, q ? 1 : 2);
      }
    }
    ctx.fillStyle = '#17142a'; ctx.fillRect(0, 118, W, 2);                        // conduit
    ctx.fillStyle = '#262242'; ctx.fillRect(140, 114, 8, 10); ctx.fillRect(700, 114, 8, 10);
    ctx.save(); ctx.font = '10px monospace'; ctx.fillStyle = withAlpha('#8f8ab0', 0.25);
    ctx.fillText('NSH · A-LEVEL', 60, 140); ctx.restore();
  }
  function lamp(ctx, x, t) {
    let br = 0.9 + 0.1 * Math.sin(t * 1.7 + x);
    if ((((Math.floor(t * 1.3) ^ x) * 2654435761) >>> 0) % 19 === 0) br *= 0.55 + 0.4 * Math.sin(t * 43 + x); // ballast buzz
    ctx.fillStyle = '#1c1832'; ctx.fillRect(x - 1, 88, 2, 18);
    ctx.fillStyle = '#2e2950'; ctx.fillRect(x - 9, 106, 18, 4);
    ctx.fillStyle = '#403a66'; ctx.beginPath(); ctx.moveTo(x - 9, 110); ctx.lineTo(x + 9, 110); ctx.lineTo(x + 13, 118); ctx.lineTo(x - 13, 118); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffd8a0', 0.9 * br); ctx.fillRect(x - 7, 118, 14, 3);
    ctx.fillStyle = withAlpha('#ffc24d', 0.026 * br);
    ctx.beginPath(); ctx.moveTo(x - 8, 120); ctx.lineTo(x - 44, GROUND_Y); ctx.lineTo(x + 44, GROUND_Y); ctx.lineTo(x + 8, 120); ctx.closePath(); ctx.fill();
    ctx.fillStyle = withAlpha('#ffc24d', 0.022 * br);
    ctx.beginPath(); ctx.moveTo(x - 6, 120); ctx.lineTo(x - 20, GROUND_Y); ctx.lineTo(x + 20, GROUND_Y); ctx.lineTo(x + 6, 120); ctx.closePath(); ctx.fill();
  }
  function moths(ctx, t) {                  // moths flutter in the lamp halos
    for (let i = 0; i < 3; i++) {
      const lx = i === 0 ? 288 : i === 1 ? 672 : 96, ph = i * 2.1;
      const mx = lx + Math.sin(t * 1.4 + ph) * 11 + Math.sin(t * 6.3 + ph * 3) * 3;
      const my = 127 + Math.sin(t * 2.3 + ph) * 6 + Math.cos(t * 5.2 + ph) * 2;
      const w = Math.floor(t * 16 + i) % 2;
      ctx.fillStyle = withAlpha('#e8dcc0', 0.38 + 0.18 * w);
      ctx.fillRect(mx - 1 - w, my, 2, 2); ctx.fillRect(mx + 1 + w, my, 2, 2);
    }
  }
  function mocap(ctx, x, dir, t, ph) {
    ctx.fillStyle = '#1c1832'; ctx.fillRect(x - 1, 60, 2, 8);
    ctx.save(); ctx.translate(x, 70); ctx.rotate(0.45 * dir + Math.sin(t * 0.5 + ph * 2.6) * 0.12);
    ctx.fillStyle = '#211d38'; ctx.fillRect(-7, -4, 14, 9);
    ctx.fillStyle = withAlpha('#4fd8ec', 0.5); ctx.fillRect(dir > 0 ? 4 : -6, -1, 2, 3);
    ctx.fillStyle = withAlpha('#ff5a5a', Math.floor(t * 2 + ph) % 2 ? 0.8 : 0.1); ctx.fillRect(-2, -3, 2, 2);
    ctx.restore();
  }
  function agv(ctx, t) { // little delivery robot crossing the back floor
    const x = ((t * 34) % (W + 220)) - 110, y = 448;
    ctx.fillStyle = '#211d3a'; ctx.fillRect(x, y, 44, 12);
    ctx.fillStyle = '#2c2749'; ctx.fillRect(x, y, 44, 3);
    ctx.fillStyle = '#15121f'; ctx.fillRect(x + 4, y + 12, 8, 6); ctx.fillRect(x + 32, y + 12, 8, 6);
    ctx.fillStyle = '#2e2950'; ctx.fillRect(x + 10, y - 9, 22, 9);                 // crate
    ctx.fillStyle = withAlpha('#ffb547', Math.floor(t * 5) % 2 ? 0.8 : 0.2); ctx.fillRect(x + 2, y - 4, 3, 4); // beacon
    ctx.fillStyle = withAlpha('#4fd8ec', 0.5); for (let i = 0; i < 3; i++) ctx.fillRect(x + 18 + i * 6, y + 5, 3, 2);
    ctx.fillStyle = withAlpha('#ffd8a0', 0.06); ctx.fillRect(x + 44, y + 2, 26, 10); // headlight
  }
  function drone(ctx, t) {
    const tx = 604 + (Math.sin(t * 0.22) + 1) * 105;
    ctx.fillStyle = '#332d52'; ctx.fillRect(560, 92, 370, 5);                     // gantry rail
    ctx.fillStyle = '#272244'; ctx.fillRect(556, 90, 6, 9); ctx.fillRect(928, 90, 6, 9);
    ctx.fillStyle = '#453e68'; ctx.fillRect(tx - 10, 88, 20, 10);                 // trolley
    ctx.fillStyle = '#211d38'; ctx.fillRect(tx - 7, 98, 4, 3); ctx.fillRect(tx + 3, 98, 4, 3);
    const dx = tx + Math.sin(t * 0.8) * 6, dy = 128 + Math.sin(t * 2.4) * 4;
    ctx.strokeStyle = withAlpha('#8f8ab0', 0.35); ctx.lineWidth = 1;              // tether
    ctx.beginPath(); ctx.moveTo(tx, 100); ctx.quadraticCurveTo((tx + dx) / 2, (100 + dy) / 2 + 7, dx, dy); ctx.stroke();
    ctx.fillStyle = withAlpha('#9faccb', (t * 40) % 1 < 0.5 ? 0.45 : 0.2);
    ctx.fillRect(dx - 17, dy - 3, 13, 2); ctx.fillRect(dx + 4, dy - 3, 13, 2);    // rotor blur
    ctx.fillStyle = '#262143'; ctx.fillRect(dx - 11, dy, 22, 7);
    ctx.fillStyle = '#1b1734'; ctx.fillRect(dx - 14, dy - 1, 5, 3); ctx.fillRect(dx + 9, dy - 1, 5, 3);
    ctx.fillStyle = withAlpha('#ff5a5a', (t * 3) % 1 < 0.5 ? 0.9 : 0.1); ctx.fillRect(dx - 10, dy + 2, 2, 2);
    ctx.fillStyle = withAlpha('#35e8a0', (t * 3) % 1 < 0.5 ? 0.1 : 0.9); ctx.fillRect(dx + 8, dy + 2, 2, 2);
    ctx.fillStyle = '#15121f'; ctx.fillRect(dx - 2, dy + 7, 4, 3);
    ctx.fillStyle = withAlpha('#4fd8ec', 0.04);
    ctx.beginPath(); ctx.moveTo(dx - 3, dy + 10); ctx.lineTo(dx - 16, 240); ctx.lineTo(dx + 16, 240); ctx.lineTo(dx + 3, dy + 10); ctx.closePath(); ctx.fill();
  }

  STAGE_BG.lab = function (ctx, time) {
    // ---- far wall, fighter band (y250-470): large, dim, low-saturation ----
    ctx.fillStyle = '#252138'; ctx.fillRect(0, 252, W, 68);
    ctx.fillStyle = '#221f34'; ctx.fillRect(0, 320, W, 76);
    ctx.fillStyle = '#1f1c30'; ctx.fillRect(0, 396, W, 74);
    ctx.fillStyle = '#221f34'; for (let x = 0; x < W; x += 16) ctx.fillRect(x + (x / 16 % 2) * 8, 312, 8, 8);
    ctx.fillStyle = '#1f1c30'; for (let x = 0; x < W; x += 16) ctx.fillRect(x + (x / 16 % 2) * 8, 388, 8, 8);
    ctx.fillStyle = '#211e33'; for (let x = 96; x < W; x += 96) ctx.fillRect(x, 252, 1, 202); // panel seams
    ctx.fillStyle = '#2b2545'; ctx.fillRect(0, 262, W, 4);                 // accent stripe
    ctx.fillStyle = '#2f2a49'; ctx.fillRect(0, 402, W, 3);                 // wall cable tray
    ctx.fillStyle = '#272243'; for (let x = 32; x < W; x += 64) ctx.fillRect(x, 400, 2, 7);
    ctx.strokeStyle = withAlpha('#4fd8ec', 0.14); ctx.lineWidth = 2;       // drooping patch cables
    for (const [ca, cb] of [[352, 414], [590, 652]]) { ctx.beginPath(); ctx.moveTo(ca, 405); ctx.quadraticCurveTo((ca + cb) / 2, 418 + Math.sin(time * 1.1 + ca * 0.05) * 1.5, cb, 405); ctx.stroke(); }
    ctx.fillStyle = '#2a2644'; ctx.fillRect(0, 426, W, 2);                 // wainscot
    ctx.fillStyle = '#18152a'; ctx.fillRect(0, 454, W, 16);                // baseboard
    ctx.fillStyle = '#231f38'; ctx.fillRect(0, 454, W, 2);
    for (const ox of [300, 724]) { ctx.fillStyle = '#2e2a46'; ctx.fillRect(ox, 440, 7, 9); ctx.fillStyle = '#1a1730'; ctx.fillRect(ox + 2, 442, 3, 2); ctx.fillRect(ox + 2, 445, 3, 2); }

    ceiling(ctx, time);
    clerestory(ctx, time);
    offices(ctx, time);

    // structural columns through the band (subtle)
    for (const cx of [192, 384, 576, 768]) {
      ctx.fillStyle = '#1e1b32'; ctx.fillRect(cx - 8, 150, 16, GROUND_Y - 150);
      ctx.fillStyle = '#171428'; ctx.fillRect(cx - 8, 150, 3, GROUND_Y - 150);
      ctx.fillStyle = '#2a2746'; ctx.fillRect(cx + 5, 150, 2, GROUND_Y - 150);
      ctx.fillStyle = '#262242'; ctx.fillRect(cx - 10, 150, 20, 8);
      ctx.fillStyle = '#15121f'; ctx.fillRect(cx - 10, 456, 20, 14);
      ctx.fillStyle = withAlpha('#ffb547', 0.18); ctx.fillRect(cx - 8, 448, 4, 3); ctx.fillRect(cx + 2, 448, 4, 3);
    }

    // band decor + floor props
    serverRack(ctx, time); pinboard(ctx); glassBoard(ctx, time); posters(ctx);
    exitDoor(ctx, time); humanoidDock(ctx, time);
    agv(ctx, time); dogmill(ctx, time); workstation(ctx, time);

    // floor contact shadow
    ctx.fillStyle = withAlpha('#070610', 0.18); ctx.fillRect(0, 452, W, 18);

    // lights, cams, dust, drone, sign
    mocap(ctx, 40, 1, time, 0); mocap(ctx, 920, -1, time, 1);
    for (const lx of [96, 288, 672, 864]) lamp(ctx, lx, time);
    moths(ctx, time);
    for (let i = 0; i < 12; i++) {
      const mx = (rnd(i) * W + time * (3 + rnd(i * 7) * 4)) % W, my = 96 + ((rnd(i + 40) * 140 + time * 6 * (0.5 + rnd(i + 3))) % 140);
      ctx.fillStyle = withAlpha('#ffd8a0', 0.1 * (0.6 + 0.4 * Math.sin(time * 2 + i))); ctx.fillRect(mx, my, 2, 2);
    }
    drone(ctx, time);
    neonSign(ctx, time);

    // edge vignette keeps the arena centered
    ctx.fillStyle = withAlpha('#080710', 0.3);
    ctx.fillRect(0, 0, 22, H); ctx.fillRect(W - 22, 0, 22, H);
    ctx.fillStyle = withAlpha('#080710', 0.2); ctx.fillRect(0, 0, W, 8);
  };
})();
