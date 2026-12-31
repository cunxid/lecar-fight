// Outputs headless BODY frames (noHead) as JSON for composite preview.
'use strict';
load('tools/headless.js');
load('js/palette.js');
load('js/sprites.js');
load('js/roster.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'ishayu', 'yi'];
for (const c of CHARS) load('js/characters/' + c + '.js');
const out = [];
for (const spec of ROSTER) {
  const g = buildFrame(spec.appearance, FIGHTER_POSES.idle0, true);
  const r = buildFrame(spec.appearance, FIGHTER_POSES.runA, true);
  out.push({ id: spec.id, idle: { w: g.w, h: g.h, px: g.d }, run: { w: r.w, h: r.h, px: r.d } });
}
print(JSON.stringify(out));
