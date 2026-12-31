// headless unit test for TouchCtl pure mapping helpers
const W = 960, H = 540, GRID_COLS = 7;
load('js/touch.js');
let fail = 0;
function eq(what, got, want) { if (got !== want) { print('FAIL ' + what + ': got ' + got + ' want ' + want); fail++; } }
// select grid: cell 0 at (54..166, 60..152); cell 8 = row1 col1 at (180..292, 168..260)
eq('cell0 center', TouchCtl.cellAt(110, 106, 21), 0);
eq('cell0 topleft', TouchCtl.cellAt(55, 61, 21), 0);
eq('gap between cells', TouchCtl.cellAt(170, 106, 21), -1);
eq('cell8', TouchCtl.cellAt(240, 200, 21), 8);
eq('cell20 (last)', TouchCtl.cellAt(54 + 6*126 + 50, 60 + 2*108 + 50, 21), 20);
eq('beyond roster', TouchCtl.cellAt(54 + 0*126 + 50, 60 + 3*108 + 10, 21), -1);
eq('left margin', TouchCtl.cellAt(10, 106, 21), -1);
// mode rows at y=200+i*70, box 166..222 etc, x 260..700
eq('mode row0', TouchCtl.modeRowAt(480, 200), 0);
eq('mode row3 low half', TouchCtl.modeRowAt(480, 425), 3); // row3 box reaches y432
eq('mode row3 proper', TouchCtl.modeRowAt(480, 405), 3);
eq('difficulty left', TouchCtl.modeRowAt(300, 445), -2);
eq('difficulty right', TouchCtl.modeRowAt(700, 445), -3);
eq('mode miss', TouchCtl.modeRowAt(100, 200), -1);
if (fail === 0) print('TOUCH TEST PASSED'); else { print(fail + ' failures'); quit(1); }
