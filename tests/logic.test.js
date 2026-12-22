'use strict';
const assert = require('assert');
const G = require('../web/game.js');
const { createMatch, stepMatch, emptyInput, DEFAULT_CHARACTERS, DRIVE_MAX, SUPER_COST, DI_COST, RUSH_PARRY_COST, REVERSAL_COST } = G;

function toFight(m){
  for(let i=0;i<95 && m.phase==='intro';i++) stepMatch(m, emptyInput(), emptyInput());
  assert.strictEqual(m.phase,'fight','intro should end in fight');
}
function hold(props){ const i=emptyInput(); Object.assign(i,props); return i; }
function steps(m, n, i1, i2){ for(let k=0;k<n;k++) stepMatch(m, i1||emptyInput(), i2||emptyInput()); }
function place(m, x1, x2){ m.fighters[0].x=x1; m.fighters[1].x=x2; }

// 1) Light / medium / heavy all hit and reduce HP by their damage
for(const [kind, dmg] of [['light',5],['medium',7],['heavy',10]]){
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  const before=m.fighters[1].hp;
  stepMatch(m, hold({[kind]:true}), emptyInput());
  steps(m, 40);
  assert.strictEqual(before - m.fighters[1].hp, dmg, kind+' should deal '+dmg+', got '+(before-m.fighters[1].hp));
  console.log('PASS 1', kind, 'hit', before, '->', m.fighters[1].hp);
}
// 2) Special projectile hits
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,300,560);
  const before=m.fighters[1].hp;
  stepMatch(m, hold({special:true}), emptyInput());
  steps(m, 130);
  assert.ok(m.fighters[1].hp < before, 'projectile should hit');
  console.log('PASS 2 special projectile', before, '->', m.fighters[1].hp);
}
// 3) Super: needs SUPER_COST meter, consumes it, big damage via super projectile
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,300,600);
  m.fighters[0].superMeter = SUPER_COST;
  const before=m.fighters[1].hp;
  stepMatch(m, hold({super:true}), emptyInput());
  assert.strictEqual(m.fighters[0].superMeter, 0, 'super meter consumed');
  steps(m, 140);
  assert.ok(before - m.fighters[1].hp >= 20, 'super should deal >=20, got '+(before-m.fighters[1].hp));
  console.log('PASS 3 super', before, '->', m.fighters[1].hp);
}
// 3b) Super without meter does nothing
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,300,600);
  stepMatch(m, hold({super:true}), emptyInput());
  steps(m, 60);
  assert.strictEqual(m.fighters[1].hp, 100);
  assert.strictEqual(m.projectiles.length, 0);
  console.log('PASS 3b super blocked without meter');
}
// 4) Guard: normal attack deals 0 chip but drains defender drive
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  const dBefore=m.fighters[1].drive;
  stepMatch(m, hold({medium:true}), hold({right:true}));
  for(let i=0;i<40;i++) stepMatch(m, emptyInput(), hold({right:true}));
  assert.strictEqual(m.fighters[1].hp, 100, 'guarded normal = no chip, hp='+m.fighters[1].hp);
  assert.ok(m.fighters[1].drive < dBefore, 'blocking should drain drive: '+dBefore+' -> '+m.fighters[1].drive);
  console.log('PASS 4 guard: hp 100, drive', dBefore, '->', m.fighters[1].drive);
}
// 5) Drive Impact costs 1 bar, armors through an attack, hits hard
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,480);
  const dBefore=m.fighters[0].drive, hpBefore=m.fighters[1].hp, selfHp=m.fighters[0].hp;
  stepMatch(m, hold({impact:true}), hold({light:true})); // foe light should be absorbed by armor
  steps(m, 60);
  assert.ok(dBefore - m.fighters[0].drive >= DI_COST - 20, 'DI should cost ~'+DI_COST+' (net of hit gain): '+dBefore+' -> '+m.fighters[0].drive);
  assert.ok(hpBefore - m.fighters[1].hp >= 12, 'DI should hit for >=12, got '+(hpBefore-m.fighters[1].hp));
  assert.strictEqual(m.fighters[0].hp, selfHp, 'armor should absorb the light attack');
  console.log('PASS 5 drive impact: foe hp', hpBefore, '->', m.fighters[1].hp, 'drive', dBefore, '->', m.fighters[0].drive);
}
// 6) Drive Parry absorbs attack, no damage, gains drive; parry -> rush costs 0.5 bar
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  m.fighters[1].drive = 300;
  const dBefore=m.fighters[1].drive;
  // hold parry for a few frames, then p1 attacks into it
  for(let i=0;i<4;i++) stepMatch(m, emptyInput(), hold({parry:true}));
  assert.strictEqual(m.fighters[1].state,'parry');
  stepMatch(m, hold({medium:true}), hold({parry:true}));
  for(let i=0;i<30;i++) stepMatch(m, emptyInput(), hold({parry:true}));
  assert.strictEqual(m.fighters[1].hp, 100, 'parry = no damage');
  assert.ok(m.fighters[1].drive > dBefore - 40, 'parry success should refund drive (drain offset): '+dBefore+' -> '+m.fighters[1].drive);
  assert.ok(m.events !== undefined);
  // now rush out of parry
  const dRush=m.fighters[1].drive;
  stepMatch(m, emptyInput(), hold({parry:true, rush:true}));
  steps(m, 4, emptyInput(), hold({parry:true}));
  assert.ok(dRush - m.fighters[1].drive >= RUSH_PARRY_COST - 8, 'rush from parry should cost ~'+RUSH_PARRY_COST+': '+dRush+' -> '+m.fighters[1].drive);
  console.log('PASS 6 parry + rush: drive', dBefore, '->', m.fighters[1].drive);
}
// 7) Burnout: empty drive -> burnout, guard takes chip, recovers to full and clears
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  m.fighters[1].drive = 10;
  // block an impact to drain the rest
  stepMatch(m, hold({impact:true}), hold({right:true}));
  for(let i=0;i<50;i++) stepMatch(m, emptyInput(), hold({right:true}));
  assert.ok(m.fighters[1].burnout, 'drive empty while blocking DI should cause burnout');
  // in burnout, blocking a normal deals chip
  const hpB=m.fighters[1].hp;
  place(m,400,470);
  stepMatch(m, hold({medium:true}), hold({right:true}));
  for(let i=0;i<40;i++) stepMatch(m, emptyInput(), hold({right:true}));
  assert.ok(m.fighters[1].hp < hpB, 'burnout guard should take chip damage');
  // recovery to full clears burnout
  steps(m, 500);
  assert.strictEqual(m.fighters[1].burnout, false, 'burnout should end after recovery');
  assert.strictEqual(m.fighters[1].drive, DRIVE_MAX);
  console.log('PASS 7 burnout + chip + recovery');
}
// 8) Throw beats parry and guard, deals damage and knocks down
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,455);
  for(let i=0;i<3;i++) stepMatch(m, emptyInput(), hold({parry:true}));
  const before=m.fighters[1].hp;
  stepMatch(m, hold({throwIn:true}), hold({parry:true}));
  steps(m, 10);
  assert.ok(m.fighters[1].hp < before, 'throw should damage parrying foe');
  assert.ok(['thrown','down','ko'].includes(m.fighters[1].state), 'foe should be thrown/down, state='+m.fighters[1].state);
  console.log('PASS 8 throw vs parry:', before, '->', m.fighters[1].hp, 'state', m.fighters[1].state);
}
// 9) Drive Reversal from blockstun costs 2 bars and knocks back
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  m.fighters[1].drive = DRIVE_MAX;
  // p1 medium -> p2 blocks -> p2 reversal during blockstun
  stepMatch(m, hold({medium:true}), hold({right:true}));
  let reversed=false;
  for(let i=0;i<40 && !reversed;i++){
    const inBlock = m.fighters[1].state==='block';
    stepMatch(m, emptyInput(), inBlock ? hold({right:true, reversal:true}) : hold({right:true}));
    if(m.fighters[1].state==='reversal') reversed=true;
  }
  assert.ok(reversed, 'reversal should trigger from blockstun');
  assert.ok(DRIVE_MAX - m.fighters[1].drive >= REVERSAL_COST - 40, 'reversal cost ~'+REVERSAL_COST+': drive='+m.fighters[1].drive);
  console.log('PASS 9 drive reversal, p2 drive ->', m.fighters[1].drive);
}
// 10) Wall splat: DI near the wall
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,790,880);
  const before=m.fighters[1].hp;
  let splat=false;
  stepMatch(m, hold({impact:true}), emptyInput());
  for(let i=0;i<70;i++){ stepMatch(m, emptyInput(), emptyInput()); if(m.fighters[1].state==='wallsplat') splat=true; }
  assert.ok(splat, 'foe should wall-splat');
  assert.ok(before - m.fighters[1].hp >= 16, 'DI+wall should deal >=16, got '+(before-m.fighters[1].hp));
  console.log('PASS 10 wall splat:', before, '->', m.fighters[1].hp);
}
// 11) KO ends round, 2 round wins end match
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus');
  for(let round=0; round<2; round++){
    toFight(m); place(m,400,470); m.fighters[1].hp=4;
    stepMatch(m, hold({light:true}), emptyInput());
    for(let i=0;i<60 && m.phase!=='roundEnd';i++) stepMatch(m, emptyInput(), emptyInput());
    assert.strictEqual(m.phase,'roundEnd');
    for(let i=0;i<200 && m.phase==='roundEnd';i++) stepMatch(m, emptyInput(), emptyInput());
  }
  assert.strictEqual(m.phase,'matchEnd'); assert.strictEqual(m.matchWinner,0);
  console.log('PASS 11 KO -> rounds -> matchEnd, wins=', m.wins);
}
// 12) Timer decision
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m);
  m.fighters[1].hp=50; m.timerFrames=2;
  steps(m, 20);
  assert.strictEqual(m.phase,'roundEnd'); assert.strictEqual(m.wins[0],1);
  console.log('PASS 12 time up decision');
}
// 13) White HP trails behind real HP after damage
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  stepMatch(m, hold({heavy:true}), emptyInput());
  steps(m, 30);
  const f=m.fighters[1];
  assert.ok(f.whiteHp > f.hp, 'white HP should remain above real HP right after a hit: white='+f.whiteHp+' hp='+f.hp);
  steps(m, 300);
  assert.ok(Math.abs(f.whiteHp - f.hp) < 1, 'white HP should catch up over time');
  console.log('PASS 13 white HP trail');
}
// 14) Crouch attack and jump attack work
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m); place(m,400,470);
  const before=m.fighters[1].hp;
  stepMatch(m, hold({crouch:true, light:true}), emptyInput());
  steps(m, 30);
  assert.ok(m.fighters[1].hp < before, 'crouch light should hit');
  const m2=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m2); place(m2,400,520);
  const b2=m2.fighters[1].hp;
  stepMatch(m2, hold({jump:true, right:true}), emptyInput());
  let hit=false;
  for(let i=0;i<50;i++){ stepMatch(m2, hold({right:true, heavy:true}), emptyInput()); if(m2.fighters[1].hp<b2) hit=true; }
  assert.ok(hit, 'jump heavy should hit');
  console.log('PASS 14 crouch + jump attacks');
}
// 15) Drive regen after idle time
{
  const m=createMatch(DEFAULT_CHARACTERS,'versus'); toFight(m);
  m.fighters[0].drive = 200;
  steps(m, 200);
  assert.ok(m.fighters[0].drive > 200, 'drive should regen when idle: '+m.fighters[0].drive);
  console.log('PASS 15 drive regen ->', m.fighters[0].drive);
}
console.log('ALL TESTS PASS');
