// headless unit test for TouchCtl pure mapping helpers
const W = 960, H = 540, GRID_COLS = 8, GRID_X0 = 18, GRID_PX = 116, GRID_Y0 = 60, GRID_PY = 108;
load('js/touch.js');
let fail = 0;
function eq(what, got, want) { if (got !== want) { print('FAIL ' + what + ': got ' + got + ' want ' + want); fail++; } }
// select grid (22 chars, 8 cols): cell 0 at (18..130, 60..152); row2 (6 cells) centered at x0=134
eq('cell0 center', TouchCtl.cellAt(74, 106, 22), 0);
eq('cell0 topleft', TouchCtl.cellAt(19, 61, 22), 0);
eq('gap between cells', TouchCtl.cellAt(132, 106, 22), -1);
eq('cell9 row1col1', TouchCtl.cellAt(190, 200, 22), 9);
eq('cell21 (last, centered row)', TouchCtl.cellAt(134 + 5*116 + 50, 60 + 2*108 + 50, 22), 21);
eq('beyond roster', TouchCtl.cellAt(134 + 50, 60 + 3*108 + 10, 22), -1);
eq('left margin', TouchCtl.cellAt(10, 106, 22), -1);
eq('centered row2 left gutter', TouchCtl.cellAt(60, 60 + 2*108 + 50, 22), -1);
// mode rows at y=200+i*70, box 166..222 etc, x 260..700
eq('mode row0', TouchCtl.modeRowAt(480, 164), 0);
eq('mode row4 low half', TouchCtl.modeRowAt(480, 420), 4); // row4 box 376..426
eq('mode row3 proper', TouchCtl.modeRowAt(480, 344), 3);
eq('difficulty left', TouchCtl.modeRowAt(300, 482), -2);
eq('difficulty right', TouchCtl.modeRowAt(700, 482), -3);
eq('mode miss', TouchCtl.modeRowAt(100, 164), -1);
eq('gap between rows', TouchCtl.modeRowAt(480, 190), -1);
if (fail === 0) print('TOUCH TEST PASSED'); else { print(fail + ' failures'); quit(1); }
