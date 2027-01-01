// LeCAR FIGHT — character registry (characters/*.js call registerCharacter)
'use strict';

const ROSTER = [];
const ROSTER_BY_ID = {};

function registerCharacter(spec) {
  // enforce clamps
  const s = spec.stats || {};
  s.hp = clamp(Math.round(s.hp || 100), 90, 115);
  s.speed = clamp(s.speed || 1, 0.85, 1.2);
  s.jump = clamp(s.jump || 1, 0.85, 1.2);
  s.atk = clamp(s.atk || 1, 0.85, 1.2);
  s.weight = clamp(s.weight || 1, 0.85, 1.2);
  spec.stats = s;
  spec.skill.cooldown = clamp(spec.skill.cooldown || 5, 3, 9);
  if (ROSTER_BY_ID[spec.id]) return;
  ROSTER.push(spec);
  ROSTER_BY_ID[spec.id] = spec;
}

// display order (select grid): PI → postdoc → PhD (incl. alumni) → MSR/MS → undergrad/visiting
const ROSTER_ORDER = [
  'guanya', 'xiaoxuan',
  'eliot', 'chaoyi', 'zeji', 'jin', 'giri', 'anoushka', 'wenli', 'cunxi', 'alexis',
  'tairan', 'xiaofeng',
  'tonghe', 'lingxiao', 'angchen', 'yutong', 'jia', 'xinyao', 'chenyuan', 'wenhan',
  'haotian',
];

function orderedRoster() {
  const list = [];
  for (const id of ROSTER_ORDER) if (ROSTER_BY_ID[id]) list.push(ROSTER_BY_ID[id]);
  for (const s of ROSTER) if (!list.includes(s)) list.push(s);
  return list;
}
