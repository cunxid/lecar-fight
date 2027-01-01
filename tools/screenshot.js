// Full-game headless screenshots. Usage: jsc tools/screenshot.js > shots.jsonl
'use strict';
load('js/palette.js');
load('tools/softraster.js');
load('tools/shot_env.js');
load('js/anime.js');
load('js/sprites.js');
load('js/engine.js');
load('js/skills.js');
load('js/stages.js');
load('js/stages/lab.js');
load('js/stages/cut.js');
load('js/stages/pitt.js');
load('js/ai.js');
load('js/roster.js');
load('js/ui.js');
load('js/net.js');
load('js/tutorial.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'tairan', 'xiaofeng', 'haotian'];
for (const c of CHARS) load('js/characters/' + c + '.js');
load('js/game.js');

// Inject real-photo heads (same data the browser uses, pre-decoded to raw RGBA
// by tools/make_portraits.py since jsc can't decode PNG data URLs).
try { load('build/px/heads_raw.js'); } catch (e) {}
if (typeof PORTRAITS_RAW !== 'undefined') {
  const D64 = {}; 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((ch, i) => D64[ch] = i);
  const rawToCanvas = (o) => {
    const cv = new SoftCanvas(o.w, o.h, 1), buf = cv.getContext('2d').buf;
    const s = o.b64; let bi = 0;
    const bytes = [];
    for (let i = 0; i < s.length; i += 4) {
      const a = D64[s[i]], b = D64[s[i + 1]], c = D64[s[i + 2]], d = D64[s[i + 3]];
      bytes.push((a << 2) | (b >> 4));
      if (s[i + 2] !== '=') bytes.push(((b & 15) << 4) | (c >> 2));
      if (s[i + 3] !== '=') bytes.push(((c & 3) << 6) | d);
    }
    for (let p = 0; p < o.w * o.h; p++) {
      const al = bytes[p * 4 + 3] / 255;
      buf[p * 4] = (bytes[p * 4] / 255) * al;
      buf[p * 4 + 1] = (bytes[p * 4 + 1] / 255) * al;
      buf[p * 4 + 2] = (bytes[p * 4 + 2] / 255) * al;
      buf[p * 4 + 3] = al;
    }
    return cv;
  };
  for (const id in PORTRAITS_RAW) {
    const sp = App.sprites[id]; if (!sp) continue;
    sp.head = rawToCanvas(PORTRAITS_RAW[id].head);
    const p72 = rawToCanvas(PORTRAITS_RAW[id].port72);
    sp.port48 = p72; sp.port68 = p72; sp.port72 = p72; sp.port192 = p72;
  }
  print('# photo heads injected');
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64(bytes) {
  let o = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    o += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    o += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    o += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return o;
}
function shot(name) {
  render();
  const ctx = App.ctx;
  // composite over opaque dark so transparency doesn't confuse review
  const px = ctx.pixels();
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255;
    px[i] = Math.round(px[i] * a + 10 * (1 - a));
    px[i + 1] = Math.round(px[i + 1] * a + 10 * (1 - a));
    px[i + 2] = Math.round(px[i + 2] * a + 14 * (1 - a));
    px[i + 3] = 255;
  }
  print(JSON.stringify({ id: name, variant: 'shot', size: 960, h: 540, data: b64(px) }));
}

// boot happened on load (document.readyState complete → bootGame())
pumpFrames(30);
App.t = 3.0; shot('01_title');
dispatchKey('Enter'); pumpFrames(2); shot('02_mode');
dispatchKey('Enter'); pumpFrames(2); // pvp? modeSel default 1 => pvc
shot('03_select');
dispatchKey('KeyD'); dispatchKey('KeyD'); dispatchKey('KeyS'); pumpFrames(2); shot('04_select_info');
dispatchKey('Enter'); pumpFrames(2); dispatchKey('Enter'); pumpFrames(2); // pick char + cpu pick
// now fight intro
pumpFrames(30); shot('05_intro');
pumpFrames(130); shot('06_fight');
// cast via real input: hold G
App.keys['KeyG'] = true; pumpFrames(4); App.keys['KeyG'] = false;
pumpFrames(6); shot('07_cast');
pumpFrames(30); shot('08_skill_fx');
// damage + popups
App.keys['KeyD'] = true; pumpFrames(30); App.keys['KeyD'] = false;
App.keys['KeyF'] = true; pumpFrames(3); App.keys['KeyF'] = false; pumpFrames(4);
shot('09_melee'); // mid-hitstop: impact star + swoosh + white flash
pumpFrames(12); shot('09b_launch');
// force KO
if (App.game) {
  const t = App.game.f[1];
  t.hp = 2; t.iframes = 0;
  App.game.dealDamage(t, { dmg: 50, kx: 500, ky: -500, hitstun: 0.5, source: App.game.f[0], kind: 'melee' });
}
pumpFrames(8); shot('10_ko');
pumpFrames(50); shot('11_ko_late');
print('# done states: ' + App.state);
