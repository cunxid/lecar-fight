// Renders every character's sprite grids to JSON (for png.py). Run via tools/run.sh.
'use strict';
load('tools/headless.js');
load('js/palette.js');
load('js/sprites.js');
load('js/roster.js');
const CHARS = ['guanya', 'xiaoxuan', 'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis', 'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan', 'ishayu', 'yi'];
for (const c of CHARS) load('js/characters/' + c + '.js');

const out = [];
for (const spec of ROSTER) {
  const grids = buildFighterSprites(spec.appearance);
  const frames = {};
  for (const k of ['portrait', 'idle0', 'runA', 'atk1', 'cast0', 'win']) {
    const g = grids[k];
    frames[k] = { w: g.w, h: g.h, px: g.d };
  }
  out.push({ id: spec.id, name: spec.name, frames });
}
print(JSON.stringify(out));
