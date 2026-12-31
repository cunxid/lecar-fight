// LeCAR FIGHT — stages, high-density pixel backdrops (drawn each frame, no assets)
'use strict';

const STAGE_BG = {}; // per-stage background painters (js/stages/*.js)

const STAGES = [
  {
    id: 'lab', name: 'LeCAR Lab · NSH', platforms: [
      { x: 150, y: 350, w: 180 }, { x: 630, y: 350, w: 180 }, { x: 390, y: 250, w: 180 },
    ],
    sky: ['#161427', '#221f3b', '#2c2847'], accent: '#ffd866',
  },
  {
    id: 'mall', name: 'CMU The Cut', platforms: [
      { x: 240, y: 330, w: 200 }, { x: 520, y: 330, w: 200 },
    ],
    sky: ['#27395c', '#48628e', '#7e96bd'], accent: '#a0e8a0',
  },
  {
    id: 'pitt', name: 'Pittsburgh Skyline', platforms: [
      { x: 120, y: 360, w: 150 }, { x: 405, y: 280, w: 150 }, { x: 690, y: 360, w: 150 },
    ],
    sky: ['#2b1430', '#5c2742', '#8f4152'], accent: '#ffb86c',
  },
];

// dithered 3-band sky
function drawSky(ctx, cols) {
  const h1 = 200, h2 = 380;
  ctx.fillStyle = cols[0]; ctx.fillRect(0, 0, W, h1);
  ctx.fillStyle = cols[1]; ctx.fillRect(0, h1, W, h2 - h1);
  ctx.fillStyle = cols[2]; ctx.fillRect(0, h2, W, H - h2);
  // dither rows at band seams
  ctx.fillStyle = cols[1];
  for (let x = 0; x < W; x += 8) { ctx.fillRect(x + (x / 8 % 2) * 4, h1 - 8, 4, 4); ctx.fillRect(x, h1 - 4, 4, 4); }
  ctx.fillStyle = cols[2];
  for (let x = 0; x < W; x += 8) { ctx.fillRect(x + (x / 8 % 2) * 4, h2 - 8, 4, 4); ctx.fillRect(x, h2 - 4, 4, 4); }
}

function drawStage(ctx, stage, time) {
  drawSky(ctx, stage.sky);

  if (STAGE_BG[stage.id]) STAGE_BG[stage.id](ctx, time);

  // ground slab
  ctx.fillStyle = '#2e2a3e'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = '#413a56'; ctx.fillRect(0, GROUND_Y, W, 4);
  ctx.fillStyle = '#4e4668'; ctx.fillRect(0, GROUND_Y, W, 2);
  // floor tiles w/ wear marks
  ctx.fillStyle = '#272236';
  for (let x = 0; x < W; x += 48) {
    ctx.fillRect(x, GROUND_Y + 6, 46, 1);
    ctx.fillRect(x + ((x / 48) % 3) * 12, GROUND_Y + 22, 20, 2);
    ctx.fillRect(x + 30 - ((x / 48) % 2) * 16, GROUND_Y + 40, 12, 2);
  }
  ctx.fillStyle = '#1f1b2d';
  for (let x = 24; x < W; x += 96) ctx.fillRect(x, GROUND_Y + 12, 3, 3);

  // platforms: metal walkways
  for (const p of stage.platforms) {
    ctx.fillStyle = '#39324f'; ctx.fillRect(p.x, p.y, p.w, 12);
    ctx.fillStyle = '#4a4162'; ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = stage.accent; ctx.globalAlpha = 0.85; ctx.fillRect(p.x, p.y, p.w, 2); ctx.globalAlpha = 1;
    // grating
    ctx.fillStyle = '#2b2540';
    for (let x = p.x + 6; x < p.x + p.w - 4; x += 12) ctx.fillRect(x, p.y + 7, 6, 2);
    // hangers
    ctx.fillStyle = '#211c33';
    ctx.fillRect(p.x + 6, p.y + 12, 3, 6); ctx.fillRect(p.x + p.w - 9, p.y + 12, 3, 6);
    ctx.fillStyle = stage.accent; ctx.globalAlpha = 0.35;
    ctx.fillRect(p.x + 6, p.y + 18, 3, 2); ctx.fillRect(p.x + p.w - 9, p.y + 18, 3, 2);
    ctx.globalAlpha = 1;
  }
}

