# LeCAR FIGHT — Character Spec & API (v1, FROZEN for agents)

Web pixel fighting game. 21 playable characters = current LeCAR Lab members.
Engine: plain JS (no modules), canvas 2D, file:// compatible. Characters are data + a skill
built from engine primitives. DO NOT touch DOM/canvas directly except via provided hooks.

## 1. Character registration (final file shape, used in Phase 2)

```js
// js/characters/<id>.js  — classic script, no imports
registerCharacter({
  id: 'chaoyi',                    // lowercase slug, filename must match
  name: 'Chaoyi Pan',              // display name (English)
  cname: '潘超一',                  // Chinese name if known, else ''
  role: 'PhD',                     // Faculty|Postdoc|PhD|MSR|MS|Undergrad|Visiting
  year: 'Fall 2023',
  work: 'SPIDER · DIAL-MPC',       // representative work label shown on select screen
  bio: { zh: '一句话中文介绍(≤24字)', en: 'one-line EN bio (≤60 chars)' },
  stats: { hp: 100, speed: 1.0, jump: 1.0, atk: 1.0, weight: 1.0 },
  skill: {
    name: 'Web of SPIDER', cname: '蛛网陷阱',
    cooldown: 5.0,                 // seconds, 3.0–9.0
    desc: { zh: '≤18字技能说明', en: '≤50 chars' },
    cast(game, self, Sk) { /* use primitives below; may game.addUpdater(fn) */ }
  },
  appearance: { /* see §3 */ },
  voice: { taunt: '中文台词', win: '中文获胜台词', pitch: 1.0 /*0.8–1.3*/ },
})
```

## 2. Stats clamps (engine enforces)
- hp ∈ [90, 115] (int), speed/jump/atk/weight ∈ [0.85, 1.2]
- Total stat budget: (hp-100)/15 + (speed-1)*2 + (jump-1)*1.5 + (atk-1)*2.5 - (weight-1)*1 must be ≤ +0.9
- skill.cooldown ∈ [3, 9]s. One skill cast's total expected damage ≤ 34. Projectile damage each ≤ 14.
- Melee (engine-default combo) is identical for everyone: 3-hit chain 5+5+8 dmg. Skills carry identity.

## 3. Appearance spec (pixel template parameters)

```js
appearance: {
  skin: '#f0c8a0',                           // hex
  hair: { style: HAIR, color: '#1a1a1a', highlight: '#333' },  // highlight optional
  brows: 'normal' | 'thick',
  glasses: { type: GLASSES, color: '#222' }, // type:'none' if none
  facialHair: 'none' | 'mustache',
  top: { style: TOP, color: '#444', color2: '#888', graphic: '#222' }, // color2/graphic optional
  hat: { type: 'none'|'bucket'|'capNY', color: '#111' },
  accessories: [ACCESSORY, ...],             // 0–3 items
  aura: '#66ccff',                           // skill-theme glow used in FX/select screen
}
```

- HAIR: `shortSpiky` | `shortNeat` | `fringeStraight` | `sideSwept` | `curlyFluffy` | `bigCurly` |
  `shoulderLength` | `longStraight` | `updoBun` | `underHat` (use with hat)
- GLASSES: `none` | `roundThin` | `roundDark` | `rect` | `rectDark` | `browline` | `squareGradient` |
  `clearRound` | `sunglassesRound`
- TOP: `tee` | `graphicTee` | `polo` | `hoodie` | `zipJacket` | `blazer` (over tee) | `suitTie` |
  `stripedSweater` | `crochet` | `stripedTee` | `windbreaker` | `blackShirt`
- ACCESSORY: `airpods` | `earringsPearl` | `lanyard` | `backpackStraps` | `sunglassesOnHead` |
  `sunglassesOnCollar` | `necklace` | `redStrap`

Pick from photo truthfully; palette hexes sampled/估计 from photo. Likeness > fashion.

## 4. Skill primitives (`Sk.*`) — Phase-1 agents map concepts to these by NAME

All damage numbers subject to §2 budget. caster=self. game coords: x→right, y→down, floor y≈470.

- `Sk.projectile(game,self,{sprite,vx,vy,gravity,damage,knockback,pierce,bounce,lifetime,homing,spin,scale,color,onHit})`
  sprite: 'card'|'dart'|'ball'|'web'|'bolt'|'paper'|'gear'|'flow'|'note'|'pixel'
- `Sk.melee(game,self,{reach,damage,knockback,hitstun,lunge})` — extra melee burst
- `Sk.summon(game,self,{kind,hp,lifetime,behavior,damage,speed,scale})`
  kind: 'spider'|'rccar'|'quadruped'|'turret'|'drone'|'clone'|'minibot'|'humanoid'
  behavior: 'chase'|'orbit'|'stationary'|'ramLine'|'mimic'
- `Sk.buff(game,self,{speed,atk,shield,invuln,jumpBoost,duration,tint})` — shield=flat HP absorb
- `Sk.aoe(game,self,{x,y,r,duration,dps,slow,pull,push,visual})` visual:'wind'|'web'|'field'|'spark'|'ink'|'flow'
- `Sk.beam(game,self,{width,length,damage,duration,color})`
- `Sk.dashStrike(game,self,{dist,speed,damage,invuln,afterimages})`
- `Sk.teleport(game,self,{dx,dy,fx})`
- `Sk.globalWind(game,self,{dirx,strength,duration})` — pushes airborne fighters/projectiles
- `Sk.timeRewind(game,self,{seconds})` — self pos+HP restore to N seconds ago (engine history)
- `Sk.ghostPreview(game,self,{count,delay,then})` — show N ghost trajectories then execute `then`
- `Sk.trap(game,self,{x,y,sprite,radius,effect:{damage,root,slow},lifetime})`
- `Sk.shieldWall(game,self,{dx,hp,lifetime})` — blocks projectiles/pushes enemies
- `Sk.heal(game,self,{amount})` — ≤15, cooldown ≥7 if used
- Custom logic: `game.addUpdater(fn(dt))` + `game.addFx({update(dt),draw(ctx)})`, remove by returning false.

## 5. Distinctness rule
No two characters may share the same (primitive, sprite/kind) main combo. The archetype table in
the phase-1 prompt pre-assigns lanes; stay in yours unless research shows something clearly better,
and say so in `notes`.

## 6. Controls / game rules (context for design)
Platform arena w/ 3 drop-through platforms; HP 100-ish; best-of-3 rounds, 77s timer; double jump +
air control; dash with brief i-frames (0.15s, cd 1.2s); universal 3-hit melee; one unique skill on
cooldown. P1: WASD+F(攻)G(技)E(冲); P2: 方向键+.(攻)/(技),(冲). CPU AI available. 16:9 canvas 960×540.
