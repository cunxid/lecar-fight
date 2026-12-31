// Render one stage background headlessly. Usage:
//   jsc tools/stage_shot.js -- <stageIdx 0..2> <time> <label>
// prints jsonl; pack with: python3 tools/pack_shots.py < file
'use strict';
load('js/palette.js');
load('tools/softraster.js');
load('tools/shot_env.js');
load('js/engine.js');       // W/H/GROUND_Y
load('js/stages.js');
load('js/stages/lab.js');
load('js/stages/cut.js');
load('js/stages/pitt.js');
const idx = parseInt(arguments[0] || '0', 10), t = parseFloat(arguments[1] || '2.0'), label = arguments[2] || ('stage' + idx);
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64(bytes) { let o = ''; for (let i = 0; i < bytes.length; i += 3) { const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0; o += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)]; o += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '='; o += i + 2 < bytes.length ? B64[c & 63] : '='; } return o; }
const ctx = new SoftCtx(960, 540, 1);
drawStage(ctx, STAGES[idx], t);
const px = ctx.pixels();
for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; px[i] = Math.round(px[i] * a); px[i + 1] = Math.round(px[i + 1] * a); px[i + 2] = Math.round(px[i + 2] * a); px[i + 3] = 255; }
print(JSON.stringify({ id: label, variant: 'shot', size: 960, h: 540, data: b64(px) }));
