// LeCAR FIGHT — UI drawing: title, mode menu, select, HUD, result, pause
'use strict';

function pxText(ctx, text, x, y, size, color, align, shadow) {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "Courier New", "SF Mono", monospace';
  ctx.textAlign = align || 'left';
  if (shadow !== false) { ctx.fillStyle = PAL.ink; ctx.fillText(text, x + Math.max(1, size / 10), y + Math.max(1, size / 10)); }
  ctx.fillStyle = color || PAL.white;
  ctx.fillText(text, x, y);
  ctx.restore();
}
function cnText(ctx, text, x, y, size, color, align, shadow) {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = align || 'left';
  if (shadow !== false) { ctx.fillStyle = PAL.ink; ctx.fillText(text, x + 1, y + 1); }
  ctx.fillStyle = color || PAL.white;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawTitle(ctx, t, roster, sprites) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16142a'); g.addColorStop(1, '#2c1f42');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = '#ffd866';
  for (let i = 0; i < 40; i++) {
    const x = (i * 193) % W, y = (i * 107) % 300;
    ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + i);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // rotating rays behind the logo
  ctx.save();
  ctx.translate(W / 2, 130); ctx.rotate(t * 0.22);
  for (let r = 0; r < 12; r++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = r % 2 ? 'rgba(255,216,102,0.06)' : 'rgba(255,106,94,0.05)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(620, -70); ctx.lineTo(620, 70); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // logo
  const bounce = Math.sin(t * 3) * 4;
  pxText(ctx, 'LeCAR', W / 2 - 148, 152 + bounce, 72, '#2b1a08', 'center');
  pxText(ctx, 'LeCAR', W / 2 - 150, 150 + bounce, 72, '#ffd866', 'center');
  pxText(ctx, 'FIGHT!', W / 2 + 132, 152 - bounce, 72, '#3a0d08', 'center');
  pxText(ctx, 'FIGHT!', W / 2 + 130, 150 - bounce, 72, '#ff6a5e', 'center');
  cnText(ctx, '实 验 室 大 乱 斗', W / 2, 200, 26, '#9adbe8', 'center');
  pxText(ctx, 'Learning and Control for Agile Robotics — and Fighting', W / 2, 228, 13, '#8880a8', 'center');

  // marching roster across the bottom (pixel bodies + photo heads)
  const n = roster.length;
  for (let i = 0; i < n; i++) {
    const spec = roster[i];
    const sp = sprites[spec.id];
    if (!sp) continue;
    const x = ((t * 40 + i * (W + 80) / n) % (W + 80)) - 40;
    const frame = [sp.runA, sp.runB, sp.runC, sp.runD][Math.floor(t * 8 + i) % 4];
    ctx.save(); ctx.translate(x, 430 + Math.sin(i * 1.7) * 4);
    ctx.drawImage(frame, -frame.width / 2, -frame.height);
    if (sp.head) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sp.head, -20, -frame.height - 10 + Math.abs(Math.sin(t * 12 + i)) * 2, 40, 40);
      ctx.imageSmoothingEnabled = false;
    }
    ctx.restore();
  }
  ctx.fillStyle = '#242038'; ctx.fillRect(0, 430, W, 4);

  if (Math.floor(t * 2) % 2 === 0) cnText(ctx, '按 回车 / Enter 开始', W / 2, 330, 22, PAL.white, 'center');
  pxText(ctx, 'v1.1 · 22 playable lab members · made with ♥ for LeCAR Lab', W / 2, 520, 12, '#7a7294', 'center');
}

const MODE_ROW_Y = (i) => 164 + i * 60;
function drawModeMenu(ctx, t, sel, level) {
  ctx.fillStyle = '#16142a'; ctx.fillRect(0, 0, W, H);
  cnText(ctx, '选择模式', W / 2, 96, 34, '#ffd866', 'center');
  const items = [
    ['双人对战', 'P1 vs P2 — 同一键盘'],
    ['单人闯关', 'P1 vs 电脑'],
    ['观战模式', '电脑 vs 电脑 — 看戏'],
    ['在线对战', '创建/加入房间 和网友远程对战'],
    ['新手教程', '5 分钟学会 移动/连击/闪避/技能'],
  ];
  for (let i = 0; i < items.length; i++) {
    const y = MODE_ROW_Y(i), on = sel === i;
    if (on) { ctx.fillStyle = 'rgba(255,216,102,0.12)'; ctx.fillRect(W / 2 - 220, y - 28, 440, 50); }
    cnText(ctx, (on ? '▶ ' : '') + items[i][0], W / 2, y, 25, on ? '#ffd866' : '#aaa2c0', 'center');
    cnText(ctx, items[i][1], W / 2, y + 20, 13, on ? '#d8d0e8' : '#6a6288', 'center');
  }
  cnText(ctx, '电脑难度: ' + ['简单', '普通', '困难'][level] + '  (←/→ 调整)', W / 2, 482, 17, '#9adbe8', 'center');
  cnText(ctx, '↑↓ 选择 · 回车 确认 · Esc 返回', W / 2, 516, 13, '#7a7294', 'center');
}

// ---------- online (room create/join) ----------
const OKEY_ROWS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ', '23456789'];
function okeyRect(r, c) { return { x: W / 2 - 192 + c * 48, y: 300 + r * 46, w: 42, h: 40 }; }
function okeyAt(x, y) {
  for (let r = 0; r < OKEY_ROWS.length; r++) for (let c = 0; c < OKEY_ROWS[r].length; c++) {
    const b = okeyRect(r, c);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return OKEY_ROWS[r][c];
  }
  if (x >= W / 2 + 200 && x <= W / 2 + 290 && y >= 300 && y <= 340) return '⌫';
  if (x >= W / 2 + 200 && x <= W / 2 + 290 && y >= 352 && y <= 392) return '⏎';
  return '';
}
function drawOnline(ctx, t, app) {
  const o = app.online || { phase: 'menu', sel: 0, code: '', err: '' };
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#171430'); bg.addColorStop(1, '#100e20');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  cnText(ctx, '在线对战', W / 2, 80, 32, '#ffd866', 'center');
  const netErr = (typeof Net !== 'undefined' && Net.err) || o.err;

  if (o.phase === 'menu') {
    const items = [['创建房间', '生成 4 位房间码,发给朋友'], ['加入房间', '输入朋友的房间码']];
    for (let i = 0; i < 2; i++) {
      const y = 220 + i * 90, on = o.sel === i;
      if (on) { ctx.fillStyle = 'rgba(255,216,102,0.12)'; ctx.fillRect(W / 2 - 200, y - 34, 400, 64); }
      cnText(ctx, (on ? '▶ ' : '') + items[i][0], W / 2, y, 28, on ? '#ffd866' : '#aaa2c0', 'center');
      cnText(ctx, items[i][1], W / 2, y + 24, 14, on ? '#d8d0e8' : '#6a6288', 'center');
    }
    cnText(ctx, '双方都打开游戏网页即可联机 · 数据浏览器直连(P2P)', W / 2, 420, 13, '#7a7294', 'center');
    cnText(ctx, '↑↓ 选择 · 回车 确认 · Esc 返回', W / 2, 500, 13, '#7a7294', 'center');
  } else if (o.phase === 'host') {
    const st = typeof Net !== 'undefined' ? Net.status : 'idle';
    cnText(ctx, '房间码', W / 2, 180, 20, '#9adbe8', 'center');
    // big code boxes
    const code = (typeof Net !== 'undefined' && Net.code) || '----';
    for (let i = 0; i < 4; i++) {
      const bx = W / 2 - 150 + i * 78;
      ctx.fillStyle = '#1f1c36'; ctx.fillRect(bx, 210, 66, 80);
      ctx.strokeStyle = '#ffd866'; ctx.lineWidth = 2; ctx.strokeRect(bx + 1, 211, 64, 78);
      pxText(ctx, code[i] || '', bx + 33, 268, 44, '#ffd866', 'center');
    }
    const dots = '...'.slice(0, 1 + (Math.floor(t * 2) % 3));
    if (st === 'waiting') cnText(ctx, '把房间码发给朋友,等待加入' + dots, W / 2, 340, 18, PAL.white, 'center');
    else if (st === 'connected') cnText(ctx, '对手已加入!进入选人…', W / 2, 340, 18, '#a0e8a0', 'center');
    else cnText(ctx, '正在连接匹配服务器' + dots, W / 2, 340, 18, '#9adbe8', 'center');
    cnText(ctx, 'Esc 取消', W / 2, 500, 13, '#7a7294', 'center');
  } else if (o.phase === 'enter' || o.phase === 'join') {
    cnText(ctx, '输入房间码', W / 2, 180, 20, '#9adbe8', 'center');
    for (let i = 0; i < 4; i++) {
      const bx = W / 2 - 150 + i * 78;
      ctx.fillStyle = '#1f1c36'; ctx.fillRect(bx, 200, 66, 70);
      ctx.strokeStyle = i === o.code.length && o.phase === 'enter' && Math.floor(t * 2) % 2 === 0 ? '#ffd866' : '#34305a';
      ctx.lineWidth = 2; ctx.strokeRect(bx + 1, 201, 64, 68);
      pxText(ctx, o.code[i] || '', bx + 33, 252, 40, PAL.white, 'center');
    }
    if (o.phase === 'join') {
      const dots = '...'.slice(0, 1 + (Math.floor(t * 2) % 3));
      cnText(ctx, '正在连接' + dots, W / 2, 288, 16, '#9adbe8', 'center');
      cnText(ctx, 'Esc 取消', W / 2, 510, 13, '#7a7294', 'center');
    } else {
      // on-screen keypad (tap or type)
      for (let r = 0; r < OKEY_ROWS.length; r++) for (let c = 0; c < OKEY_ROWS[r].length; c++) {
        const b = okeyRect(r, c);
        ctx.fillStyle = '#1f1c36'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#2e2a4c'; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
        pxText(ctx, OKEY_ROWS[r][c], b.x + b.w / 2, b.y + 28, 18, '#cfc8e0', 'center');
      }
      ctx.fillStyle = '#2a2040'; ctx.fillRect(W / 2 + 200, 300, 90, 40);
      cnText(ctx, '删除', W / 2 + 245, 326, 15, '#ff8a7a', 'center');
      ctx.fillStyle = o.code.length === 4 ? '#2a4030' : '#1f1c36'; ctx.fillRect(W / 2 + 200, 352, 90, 40);
      cnText(ctx, '加入', W / 2 + 245, 378, 15, o.code.length === 4 ? '#a0e8a0' : '#555070', 'center');
      cnText(ctx, '键盘直接输入 · 回车 加入 · Esc 返回', W / 2, 510, 13, '#7a7294', 'center');
    }
  }
  if (netErr) cnText(ctx, '⚠ ' + netErr, W / 2, 460, 15, '#ff8a7a', 'center');
}

function drawNetFight(ctx, app) {
  if (typeof Net === 'undefined' || !Net.inMatch()) return;
  pxText(ctx, 'ROOM ' + Net.code + ' · ' + (Net.ping | 0) + 'ms', 10, 14, 10, '#8880a8');
  if (Net.lock && Net.lock.stallFrames > 30) {
    ctx.save(); ctx.fillStyle = 'rgba(10,8,18,0.55)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const dots = '...'.slice(0, 1 + (Math.floor(app.t * 2) % 3));
    cnText(ctx, '等待对方' + dots, W / 2, H / 2 - 10, 26, '#9adbe8', 'center');
    cnText(ctx, '对方网络卡顿或切出了页面 · Esc 离开', W / 2, H / 2 + 22, 14, '#8880a8', 'center');
  }
}

function drawNetToast(ctx, net) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, net.toastT);
  skewPlate(ctx, W / 2 - 220, 84, 440, 38, 12, 'rgba(14,12,28,0.92)');
  skewPlate(ctx, W / 2 - 220, 84, 440, 4, 12, '#ff8a7a');
  cnText(ctx, net.toast, W / 2, 110, 16, '#ffd866', 'center');
  ctx.restore();
}

const GRID_COLS = 8, GRID_X0 = 18, GRID_PX = 116, GRID_Y0 = 60, GRID_PY = 108;
function selGridPos(i, n) {
  const col = i % GRID_COLS, row = Math.floor(i / GRID_COLS);
  const cnt = n ? Math.min(GRID_COLS, n - row * GRID_COLS) : GRID_COLS;
  return { x: GRID_X0 + ((GRID_COLS - cnt) * GRID_PX >> 1) + col * GRID_PX, y: GRID_Y0 + row * GRID_PY };
}

function drawSelect(ctx, t, app) {
  const phaseAcc = app.selPhase === 0 ? '#6ec8ff' : '#ff8a7a';
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#171430'); bg.addColorStop(1, '#100e20');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // sweeping diagonal stripes
  ctx.save(); ctx.globalAlpha = 0.05;
  ctx.fillStyle = phaseAcc;
  for (let i = -2; i < 14; i++) {
    const sx = ((i * 110 + t * 24) % (W + 260)) - 130;
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 56, 0); ctx.lineTo(sx - 64, H); ctx.lineTo(sx - 120, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const roster = app.roster;
  // header ribbon
  ctx.save();
  skewPlate(ctx, W / 2 - 220, 10, 440, 34, 14, 'rgba(14,12,28,0.9)');
  skewPlate(ctx, W / 2 - 220, 10, 440, 4, 14, phaseAcc);
  ctx.restore();
  const netSel = app.mode === 'net' && typeof Net !== 'undefined';
  cnText(ctx, netSel ? ('在线对战 · 房间 ' + Net.code + ' · 选择你的角色') : (app.selPhase === 0 ? (app.mode === 'tut' ? '选择你的角色 (教程)' : 'P1 选择角色') : (app.mode === 'pvp' ? 'P2 选择角色' : '选择对手 (电脑)')), W / 2, 34, 20,
    phaseAcc, 'center');

  for (let i = 0; i < roster.length; i++) {
    const spec = roster[i], p = selGridPos(i, roster.length);
    const sp = app.sprites[spec.id];
    const hov1 = app.cursor[0] === i, hov2 = app.cursor[1] === i;
    const picked1 = app.picks[0] === i, picked2 = app.picks[1] === i;
    const curOn = (app.selPhase === 0 && hov1) || (app.selPhase === 1 && (app.mode === 'pvp' ? hov2 : hov1));
    // cell
    ctx.fillStyle = curOn ? '#2a2548' : '#1f1c36'; ctx.fillRect(p.x, p.y, 112, 92);
    ctx.fillStyle = curOn ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)'; ctx.fillRect(p.x, p.y, 112, 30);
    ctx.strokeStyle = '#2e2a4c'; ctx.strokeRect(p.x + 0.5, p.y + 0.5, 112, 92);
    if (picked1) { ctx.strokeStyle = '#6ec8ff'; ctx.lineWidth = 2; ctx.strokeRect(p.x + 1, p.y + 1, 110, 90); ctx.lineWidth = 1; }
    if (picked2) { ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2; ctx.strokeRect(p.x + 3, p.y + 3, 106, 86); ctx.lineWidth = 1; }
    if (curOn) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 8);
      ctx.strokeStyle = withAlpha(phaseAcc, pulse);
      ctx.lineWidth = 3; ctx.strokeRect(p.x - 2, p.y - 2, 116, 96); ctx.lineWidth = 1;
      // corner notches
      ctx.fillStyle = phaseAcc;
      ctx.fillRect(p.x - 4, p.y - 4, 10, 3); ctx.fillRect(p.x - 4, p.y - 4, 3, 10);
      ctx.fillRect(p.x + 106, p.y - 4, 10, 3); ctx.fillRect(p.x + 113, p.y - 4, 3, 10);
      ctx.fillRect(p.x - 4, p.y + 93, 10, 3); ctx.fillRect(p.x - 4, p.y + 86, 3, 10);
      ctx.fillRect(p.x + 106, p.y + 93, 10, 3); ctx.fillRect(p.x + 113, p.y + 86, 3, 10);
    }
    const pimg = sp && (sp.port72 || sp.portrait);
    if (pimg) {
      ctx.imageSmoothingEnabled = true;
      if (curOn) ctx.drawImage(pimg, p.x + 17, p.y + 0, 78, 78);
      else ctx.drawImage(pimg, p.x + 20, p.y + 3, 72, 72);
      ctx.imageSmoothingEnabled = false;
    }
    // pick badges — net uses YOU/RIVAL (slot 0 = host, slot 1 = guest)
    const isNet = app.mode === 'net' && typeof Net !== 'undefined';
    const tag1 = isNet ? (Net.localIdx() === 0 ? 'YOU' : 'RIVAL') : 'P1';
    const tag2 = isNet ? (Net.localIdx() === 1 ? 'YOU' : 'RIVAL') : (app.mode === 'pvp' ? 'P2' : 'CPU');
    if (picked1) { ctx.fillStyle = '#6ec8ff'; ctx.fillRect(p.x + 2, p.y + 2, isNet ? 34 : 24, 13); pxText(ctx, tag1, p.x + (isNet ? 19 : 14), p.y + 13, 9, '#10233a', 'center', false); }
    if (picked2) { ctx.fillStyle = '#ff8a7a'; ctx.fillRect(p.x + (isNet ? 76 : 86), p.y + 2, isNet ? 34 : 24, 13); pxText(ctx, tag2, p.x + (isNet ? 93 : 98), p.y + 13, 9, '#3a1210', 'center', false); }
    pxText(ctx, spec.name.split(' ')[0], p.x + 56, p.y + 86, 12, curOn ? '#ffd866' : '#cfc8e0', 'center');
  }

  // info panel for hovered char
  const hovIdx = app.selPhase === 0 ? app.cursor[0] : (app.mode === 'pvp' ? app.cursor[1] : app.cursor[0]);
  const spec = roster[hovIdx];
  if (spec) {
    const y0 = 402;
    ctx.fillStyle = '#1b1830'; ctx.fillRect(40, y0, W - 80, 96);
    ctx.fillStyle = phaseAcc; ctx.fillRect(40, y0, 5, 96);
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(40, y0, W - 80, 30);
    ctx.strokeStyle = '#34305a'; ctx.strokeRect(40.5, y0 + 0.5, W - 80, 96);
    const sp = app.sprites[spec.id];
    const pimg2 = sp && (sp.port68 || sp.portrait);
    if (pimg2) { ctx.imageSmoothingEnabled = true; ctx.drawImage(pimg2, 54, y0 + 14, 68, 68); ctx.imageSmoothingEnabled = false; }
    pxText(ctx, spec.name + (spec.cname ? '  ' + spec.cname : ''), 140, y0 + 26, 18, '#ffd866');
    cnText(ctx, (spec.role === 'Faculty' ? '指导教授' : spec.role) + ' · 代表作: ' + spec.work, 140, y0 + 48, 14, '#9adbe8');
    cnText(ctx, spec.bio.zh, 140, y0 + 68, 13, '#cfc8e0');
    cnText(ctx, '技能【' + spec.skill.cname + '】' + spec.skill.desc.zh + ' (CD ' + spec.skill.cooldown + 's)', 140, y0 + 88, 13, '#ffb86c');
    // stat bars
    const bx = 660, labels = [['速度', spec.stats.speed], ['跳跃', spec.stats.jump], ['攻击', spec.stats.atk], ['体量', (spec.stats.hp - 90) / 25 * 0.35 + 0.85]];
    for (let i = 0; i < 4; i++) {
      const v = (labels[i][1] - 0.85) / 0.35;
      cnText(ctx, labels[i][0], bx, y0 + 24 + i * 19, 12, '#8880a8');
      ctx.fillStyle = '#2a2648'; ctx.fillRect(bx + 36, y0 + 14 + i * 19, 150, 8);
      ctx.fillStyle = ['#6ec8ff', '#a0e8a0', '#ff8a7a', '#ffd866'][i];
      ctx.fillRect(bx + 36, y0 + 14 + i * 19, 150 * clamp(v, 0.08, 1), 8);
    }
  }
  if (netSel) {
    if (Net.localPick !== null) {
      const dots = '...'.slice(0, 1 + (Math.floor(t * 2) % 3));
      cnText(ctx, Net.remotePick !== null ? '双方已选定,开始!' : '已锁定,等待对方选择' + dots, W / 2, 528, 14, '#ffd866', 'center');
    } else {
      cnText(ctx, 'WASD 移动 · F 确认 · R 随机' + (Net.role === 'host' ? ' · Tab 换场地(' + STAGES[app.stageIdx].name + ')' : ' · 场地由房主选择') + ' · Esc 离开房间', W / 2, 528, 13, '#7a7294', 'center');
    }
  } else {
    cnText(ctx, (app.selPhase === 0 ? 'P1: WASD 移动 · F 确认' : (app.mode === 'pvp' ? 'P2: 方向键 移动 · . 确认' : 'WASD 移动 · F 确认对手')) + ' · R 随机 · Tab 换场地(' + STAGES[app.stageIdx].name + ') · Esc 返回', W / 2, 528, 13, '#7a7294', 'center');
  }
}

const HUD_ACCENT = ['#6ec8ff', '#ff8a7a'];
const HUD_ACCENT_DK = ['#2a5f84', '#8c3a32'];

function skewPlate(ctx, x, y, w, h, skew, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + skew, y); ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - skew, y + h); ctx.lineTo(x, y + h);
  ctx.closePath(); ctx.fill();
}

// ----- Smash-style bottom damage plates ------------------------------------
function drawPlate(ctx, game, app, i) {
  const f = game.f[i];
  const right = i === 1;
  const acc = HUD_ACCENT[i], accDk = HUD_ACCENT_DK[i];
  const pw = 368, ph = 62, py = 472;
  const tx = (lx) => right ? W - lx : lx; // mirror an x coordinate
  const align = right ? 'right' : 'left';

  // plate body (drawn mirrored for P2 so the skew leans the other way)
  ctx.save();
  if (right) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  skewPlate(ctx, 40, py + 4, pw, ph, 16, 'rgba(0,0,0,0.45)');
  skewPlate(ctx, 36, py, pw, ph, 16, '#17142a');
  skewPlate(ctx, 36, py, pw, 5, 16, acc);
  skewPlate(ctx, 36, py, 10, ph, 16, accDk);
  // portrait chip (pops above the plate, slight tilt)
  const sp = app.sprites[f.spec.id];
  ctx.save();
  ctx.translate(70, py - 12); ctx.rotate(-0.045);
  ctx.fillStyle = accDk; ctx.fillRect(0, 0, 56, 56);
  if (sp) {
    const pimg = sp.port72 || sp.port48 || sp.portrait;
    if (right) { ctx.translate(56, 0); ctx.scale(-1, 1); } // keep the face unmirrored
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(pimg, 0, 0, 56, 56); // full-bleed, no frame
    ctx.imageSmoothingEnabled = false;
    if (right) { ctx.translate(56, 0); ctx.scale(-1, 1); }
  }
  ctx.restore();
  ctx.restore();

  // row 1: tag + name + round pips
  const netTag = app.mode === 'net' && typeof Net !== 'undefined' ? (i === Net.localIdx() ? 'YOU' : 'RIVAL') : null;
  pxText(ctx, netTag || (i === 0 ? (app.mode === 'cvc' ? 'CPU1' : 'P1') : (app.mode === 'pvp' ? 'P2' : app.mode === 'cvc' ? 'CPU2' : 'CPU')), tx(138), py + 17, 11, acc, align);
  pxText(ctx, f.spec.name, tx(right ? 178 : 180), py + 18, 13, PAL.white, align);
  for (let p = 0; p < 2; p++) {
    const dx = tx(360 + p * 18), dy = py + 13;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = f.wins > p ? '#ffd866' : '#2a2648'; ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeStyle = f.wins > p ? '#fff2c0' : '#443e66'; ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  }

  // row 2: chunky HP bar with damage-lag ghost + number
  const bw = 212, bh = 14, bx = right ? W - 138 - bw : 138, by = py + 24;
  const hp = Math.max(0, f.hp / f.maxHp);
  const ghost = Math.max(hp, Math.max(0, (f._hpShown !== undefined ? f._hpShown : f.hp) / f.maxHp));
  ctx.save();
  ctx.fillStyle = '#0e0c1c'; ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
  ctx.fillStyle = '#331520'; ctx.fillRect(bx, by, bw, bh);
  const fillDir = (frac, color, hgt) => {
    ctx.fillStyle = color;
    if (right) ctx.fillRect(bx + bw * (1 - frac), by, bw * frac, hgt || bh);
    else ctx.fillRect(bx, by, bw * frac, hgt || bh);
  };
  fillDir(ghost, '#f2f0ff'); // white lag ghost (recent damage)
  const hpc = hp > 0.5 ? PAL.hpGreen : hp > 0.25 ? PAL.hpYellow : PAL.hpRed;
  fillDir(hp, hpc);
  fillDir(hp, 'rgba(255,255,255,0.3)', 5); // gloss
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let s = 1; s < 10; s++) ctx.fillRect(bx + bw * s / 10, by, 1, bh);
  if (f.shield > 0) { // shield strip
    const sw = bw * Math.min(1, f.shield / f.maxHp);
    ctx.fillStyle = '#7ec8ff';
    if (right) ctx.fillRect(bx + bw - sw, by + bh + 2, sw, 3); else ctx.fillRect(bx, by + bh + 2, sw, 3);
  }
  ctx.restore();
  pxText(ctx, String(Math.max(0, Math.ceil(f.hp))), right ? bx - 8 : bx + bw + 8, by + 13, 16, hpc, align);

  // row 3: skill cooldown pill
  const ready = f.skillCd <= 0;
  const frac = ready ? 1 : 1 - f.skillCd / f.spec.skill.cooldown;
  const cw = 160, cx = right ? W - 138 - cw : 138, cy = py + 47;
  const aura = f.spec.appearance.aura || '#9adbe8';
  ctx.save();
  ctx.fillStyle = '#0e0c1c'; ctx.fillRect(cx - 2, cy - 2, cw + 4, 15);
  ctx.fillStyle = '#262240'; ctx.fillRect(cx, cy, cw, 11);
  ctx.fillStyle = ready ? aura : withAlpha(aura, 0.45);
  if (right) ctx.fillRect(cx + cw * (1 - frac), cy, cw * frac, 11); else ctx.fillRect(cx, cy, cw * frac, 11);
  if (ready && Math.floor(game.time * 5) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(cx, cy, cw, 11); }
  ctx.restore();
  cnText(ctx, f.spec.skill.cname + (ready ? ' ✓' : ''), cx + cw / 2, cy + 10, 10, ready ? '#16141f' : '#cfc8e0', 'center', false);
}

// ----- VS intro splash ------------------------------------------------------
function drawVsIntro(ctx, game, app) {
  const p = game.phaseT;
  const ease = (v) => v < 0 ? 0 : v > 1 ? 1 : 1 - Math.pow(1 - v, 3);
  // panels slide in 0→0.35, hold, slide out 1.55→1.9
  const slideIn = ease(p / 0.35);
  const slideOut = ease((p - 1.55) / 0.35);
  const off = (1 - slideIn) * 560 + slideOut * 560;
  ctx.save();
  ctx.globalAlpha = 1 - slideOut;
  for (let i = 0; i < 2; i++) {
    const f = game.f[i], right = i === 1;
    const sp = app.sprites[f.spec.id];
    const panelOff = right ? off : -off;
    ctx.save();
    ctx.translate(panelOff, 0);
    // diagonal panel
    ctx.fillStyle = i === 0 ? 'rgba(18,38,66,0.92)' : 'rgba(70,24,22,0.92)';
    ctx.beginPath();
    if (!right) { ctx.moveTo(0, 0); ctx.lineTo(430, 0); ctx.lineTo(330, H); ctx.lineTo(0, H); }
    else { ctx.moveTo(W, 0); ctx.lineTo(W - 430, 0); ctx.lineTo(W - 330, H); ctx.lineTo(W, H); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = HUD_ACCENT[i];
    ctx.beginPath();
    if (!right) { ctx.moveTo(430, 0); ctx.lineTo(444, 0); ctx.lineTo(344, H); ctx.lineTo(330, H); }
    else { ctx.moveTo(W - 430, 0); ctx.lineTo(W - 444, 0); ctx.lineTo(W - 344, H); ctx.lineTo(W - 330, H); }
    ctx.closePath(); ctx.fill();
    // big portrait
    if (sp) {
      const pimg = sp.port192 || sp.portrait;
      const px = right ? W - 300 : 108, py = 120;
      ctx.save();
      if (right) { ctx.translate(px + 96, 0); ctx.scale(-1, 1); ctx.translate(-(px + 96), 0); }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(pimg, px, py, 192, 192);
      ctx.imageSmoothingEnabled = false;
      ctx.restore();
    }
    // name plates
    const nx = right ? W - 204 : 204;
    const vsTag = app.mode === 'net' && typeof Net !== 'undefined' ? (i === Net.localIdx() ? 'YOU' : 'RIVAL') : (i === 0 ? (app.mode === 'cvc' ? 'CPU1' : 'P1') : (app.mode === 'pvp' ? 'P2' : app.mode === 'cvc' ? 'CPU2' : 'CPU'));
    pxText(ctx, vsTag, nx, 100, 20, HUD_ACCENT[i], 'center');
    pxText(ctx, f.spec.name, nx, 348, 22, PAL.white, 'center');
    if (f.spec.cname) cnText(ctx, f.spec.cname, nx, 378, 20, '#ffd866', 'center');
    cnText(ctx, '【' + f.spec.skill.cname + '】', nx, 404, 15, '#9adbe8', 'center');
    ctx.restore();
  }
  // VS burst
  if (p > 0.3) {
    const vp = Math.min(1, (p - 0.3) / 0.22);
    const s = 3 - 2 * ease(vp);
    ctx.save();
    ctx.translate(W / 2, H / 2 - 10);
    ctx.rotate(-0.08);
    ctx.scale(s, s);
    ctx.globalAlpha = vp * (1 - slideOut);
    // burst rays behind
    ctx.save(); ctx.rotate(game.time * 0.7);
    ctx.fillStyle = 'rgba(255,216,102,0.25)';
    for (let r = 0; r < 8; r++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, -18); ctx.lineTo(120, 18); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    pxText(ctx, 'VS', 3, 22, 64, '#2b1a08', 'center', false);
    pxText(ctx, 'VS', 0, 18, 64, '#ffd866', 'center', false);
    ctx.restore();
  }
  // READY...
  if (p > 1.7) {
    ctx.globalAlpha = Math.min(1, (p - 1.7) / 0.2);
    pxText(ctx, 'READY...', W / 2, H / 2 - 20, 40, '#9adbe8', 'center');
  }
  ctx.restore();
  // stage name chip
  ctx.save(); ctx.globalAlpha = 1 - slideOut;
  cnText(ctx, STAGES[app.stageIdx] ? '场地: ' + STAGES[app.stageIdx].name : '', W / 2, H - 20, 13, '#b8b0d0', 'center');
  ctx.restore();
}

// ----- big banners (FIGHT! / K.O.! / TIME UP) -------------------------------
function drawBanner(ctx, game) {
  if (!game.banner) return;
  const b = game.banner;
  ctx.save();
  if (b === 'FIGHT!') {
    const t = Math.max(0, game.bannerT || 0) / 0.6;
    const s = 1 + t * t * 1.1;
    ctx.translate(W / 2, H / 2 - 30); ctx.rotate(-0.05); ctx.scale(s, s);
    ctx.globalAlpha = Math.min(1, 2.5 * (1 - t) + 0.3);
    pxText(ctx, 'FIGHT!', 4, 4, 76, '#301505', 'center', false);
    pxText(ctx, 'FIGHT!', 0, 0, 76, '#ffd866', 'center', false);
    pxText(ctx, 'FIGHT!', -2, -2, 76, '#fff4c8', 'center', false);
  } else if (b === 'K.O.!') {
    const sh = Math.sin(game.time * 60) * Math.max(0, 1 - game.phaseT) * 5;
    ctx.translate(W / 2 + sh, H / 2 - 44); ctx.rotate(-0.09);
    const s = 1 + Math.max(0, 0.45 - game.phaseT) * 2.2;
    ctx.scale(s, s);
    pxText(ctx, 'K.O.!', 6, 6, 104, '#3a0d08', 'center', false);
    pxText(ctx, 'K.O.!', 0, 0, 104, '#ff5a3c', 'center', false);
    pxText(ctx, 'K.O.!', -3, -4, 104, '#ffd866', 'center', false);
  } else {
    ctx.globalAlpha = 0.95;
    pxText(ctx, b, W / 2, H / 2 - 40, 44, '#9adbe8', 'center');
    if (game.bannerSub) cnText(ctx, game.bannerSub, W / 2, H / 2 + 4, 22, PAL.white, 'center');
  }
  ctx.restore();
}

// ----- skill-name splash ----------------------------------------------------
function drawCastSplash(ctx, game) {
  const c = game.castFx;
  if (!c) return;
  const ease = (v) => v < 0 ? 0 : v > 1 ? 1 : 1 - Math.pow(1 - v, 3);
  const tin = ease(c.t / 0.14);
  const tout = ease((c.t - 0.88) / 0.25);
  const fromLeft = c.who === 0;
  const w = 290, h = 44, y = 128;
  const x = fromLeft ? -w + tin * (w + 46) - tout * (w + 46) : W - tin * (w + 46) + tout * (w + 46);
  ctx.save();
  ctx.globalAlpha = 1 - tout * 0.8;
  skewPlate(ctx, x + 5, y + 5, w, h, 14, 'rgba(0,0,0,0.4)');
  skewPlate(ctx, x, y, w, h, 14, '#17142a');
  skewPlate(ctx, x, y, w, 4, 14, c.color);
  skewPlate(ctx, x, y + h - 4, w, 4, 14, c.color);
  cnText(ctx, c.name, x + w / 2 + 6, y + 26, 22, c.color, 'center');
  if (c.ename) pxText(ctx, c.ename, x + w / 2 + 6, y + 40, 10, '#b8b0d0', 'center');
  ctx.restore();
}

function drawHud(ctx, game, app) {
  // bottom plates
  drawPlate(ctx, game, app, 0);
  drawPlate(ctx, game, app, 1);
  // timer chip (top center)
  const tsec = Math.max(0, Math.ceil(game.roundTime));
  ctx.save();
  skewPlate(ctx, W / 2 - 46, 10, 92, 46, 10, 'rgba(14,12,28,0.82)');
  ctx.restore();
  pxText(ctx, String(tsec), W / 2, 44, 32, tsec <= 10 ? '#ff6a5e' : PAL.white, 'center');
  pxText(ctx, 'ROUND ' + game.round, W / 2, 68, 11, '#9a92b8', 'center');

  if (game.phase === 'intro') { drawVsIntro(ctx, game, app); return; }
  drawCastSplash(ctx, game);
  drawBanner(ctx, game);
  if (app.mode === 'cvc') cnText(ctx, '观战中 · Esc 退出', W / 2, H - 6, 11, '#7a7294', 'center');
}

function drawResult(ctx, t, app) {
  const game = app.game;
  const wIdx = game.winner, wf = game.f[wIdx];
  const spec = wf.spec;
  const acc = HUD_ACCENT[wIdx];
  ctx.fillStyle = 'rgba(12,10,22,0.88)'; ctx.fillRect(0, 0, W, H);
  // rotating victory rays behind the portrait
  ctx.save();
  ctx.translate(W / 2, 186); ctx.rotate(t * 0.35);
  for (let r = 0; r < 14; r++) {
    ctx.rotate(Math.PI / 7);
    ctx.fillStyle = r % 2 ? 'rgba(255,216,102,0.10)' : 'rgba(255,138,122,0.07)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, -62); ctx.lineTo(560, 62); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // spinning confetti
  for (let i = 0; i < 90; i++) {
    const x = (i * 161 + t * (40 + i % 5 * 24)) % (W + 20) - 10;
    const y = (i * 97 + t * (90 + i % 7 * 34)) % (H + 20) - 10;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (2 + i % 3) + i);
    ctx.fillStyle = ['#ffd866', '#ff8a7a', '#6ec8ff', '#a0e8a0', '#d8a0ff'][i % 5];
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  const sp = app.sprites[spec.id];
  if (sp) {
    ctx.save(); ctx.imageSmoothingEnabled = true; // real photo
    const pimg = sp.port192 || sp.portrait;
    const pop = 1 + Math.sin(t * 2.4) * 0.012;
    ctx.translate(W / 2, 186); ctx.scale(pop, pop); ctx.rotate(-0.02);
    ctx.drawImage(pimg, -96, -96, 192, 192); // frameless
    ctx.restore();
    // winner's pixel body doing the victory pose
    ctx.save(); ctx.imageSmoothingEnabled = false;
    const wf2 = sp.win;
    ctx.translate(W / 2 - 160, 288); ctx.scale(1.5, 1.5);
    ctx.drawImage(wf2, -wf2.width / 2, -wf2.height);
    if (sp.head) { ctx.imageSmoothingEnabled = true; ctx.drawImage(sp.head, -20, -wf2.height - 10 + Math.sin(t * 3) * 1.5, 40, 40); ctx.imageSmoothingEnabled = false; }
    ctx.restore();
  }
  // WINS! ribbon
  ctx.save();
  skewPlate(ctx, W / 2 - 230, 32, 460, 50, 18, 'rgba(14,12,28,0.9)');
  skewPlate(ctx, W / 2 - 230, 32, 460, 5, 18, acc);
  ctx.restore();
  const netWin = app.mode === 'net' && typeof Net !== 'undefined' ? (wIdx === Net.localIdx() ? 'YOU WIN!' : 'YOU LOSE...') : null;
  pxText(ctx, netWin || ((wIdx === 0 ? (app.mode === 'cvc' ? 'CPU1 ' : 'P1 ') : (app.mode === 'pvp' ? 'P2 ' : (app.mode === 'cvc' ? 'CPU2 ' : 'CPU '))) + 'WINS!'), W / 2, 70, 38, '#ffd866', 'center');
  pxText(ctx, spec.name + (spec.cname ? ' ' + spec.cname : ''), W / 2, 324, 24, PAL.white, 'center');
  cnText(ctx, '「' + spec.voice.win + '」', W / 2, 362, 20, '#9adbe8', 'center');
  cnText(ctx, '代表作: ' + spec.work, W / 2, 394, 14, '#8880a8', 'center');
  if (app.mode === 'net' && typeof Net !== 'undefined') {
    const dots = '...'.slice(0, 1 + (Math.floor(t * 2) % 3));
    if (Net.myReady) cnText(ctx, '等待对方再战' + dots + (Net.oppReady ? '' : ' · Esc 离开'), W / 2, 480, 16, '#ffd866', 'center');
    else cnText(ctx, '回车 再战' + (Net.oppReady ? '(对方已准备!)' : '') + ' · Esc 离开房间', W / 2, 480, 16, Net.oppReady ? '#a0e8a0' : '#cfc8e0', 'center');
  } else if (Math.floor(t * 2) % 2 === 0) cnText(ctx, '回车 再战 · Backspace 重选角色 · Esc 回主菜单', W / 2, 480, 16, '#cfc8e0', 'center');
  else cnText(ctx, '回车 再战 · Backspace 重选角色 · Esc 回主菜单', W / 2, 480, 16, '#8880a8', 'center');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,8,18,0.75)'; ctx.fillRect(0, 0, W, H);
  cnText(ctx, '暂停', W / 2, 150, 40, '#ffd866', 'center');
  const lines = [
    'P1:  A/D 移动 · W 跳(二段) · S 速降/下台 · F 攻击 · G 技能 · E 冲刺',
    'P2:  ←/→ 移动 · ↑ 跳 · ↓ 速降 · . 攻击 · / 技能 · , 冲刺',
    '通用:  P 暂停 · M 静音 · Esc 退出对局',
    '',
    '三连击打出硬直,冲刺带无敌帧,技能看好 CD 再放!',
  ];
  for (let i = 0; i < lines.length; i++) cnText(ctx, lines[i], W / 2, 220 + i * 34, 16, '#cfc8e0', 'center');
}
