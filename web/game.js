'use strict';
/* STREET CLASH 3D - fighting game core logic (DOM-free, Node-testable).
   Rendering (Three.js) lives in render3d.js. Coordinates are logic units:
   x: 30..930 (stage), y: feet height line, FG_GROUND is floor. */
const FG_W = 960, FG_GROUND = 462, FG_GRAV = 0.9;
const DRIVE_MAX = 600, SUPER_MAX = 300;
const DI_COST = 100, RUSH_PARRY_COST = 50, RUSH_CANCEL_COST = 300, REVERSAL_COST = 200, SUPER_COST = 100;

const DEFAULT_CHARACTERS = [{"id": "char1", "name": "キャラ1", "note": "名前は後から", "portrait": "assets/portraits/char1.png", "body": "assets/models/michelle.glb", "clipset": "woman", "tint": "#ffffff", "color": "#2f6fd0", "pants": "#20304a", "accent": "#e33f2f", "skin": "#e8b08a", "hair": "#20242c", "speed": 4.2, "jumpPower": 15.5, "maxHp": 100, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 7, "range": 88, "startup": 9, "active": 5, "recovery": 14, "knockback": 4, "driveDmg": 30, "hitstun": 15, "blockstun": 11}, "heavy": {"damage": 10, "range": 94, "startup": 13, "active": 6, "recovery": 20, "knockback": 6, "driveDmg": 45, "hitstun": 19, "blockstun": 14}, "special": {"damage": 7, "startup": 14, "recovery": 22, "projectileSpeed": 8.5, "driveDmg": 30}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}, {"id": "char2", "name": "キャラ2", "note": "名前は後から", "portrait": "assets/portraits/char2.png", "body": "assets/models/soldier.glb", "clipset": "man", "tint": "#ffffff", "color": "#c93a4a", "pants": "#3a2030", "accent": "#f2b035", "skin": "#c98a5e", "hair": "#101216", "speed": 4.0, "jumpPower": 15.0, "maxHp": 100, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 8, "range": 90, "startup": 10, "active": 5, "recovery": 15, "knockback": 5, "driveDmg": 32, "hitstun": 16, "blockstun": 11}, "heavy": {"damage": 11, "range": 96, "startup": 14, "active": 6, "recovery": 21, "knockback": 7, "driveDmg": 48, "hitstun": 20, "blockstun": 15}, "special": {"damage": 8, "startup": 15, "recovery": 23, "projectileSpeed": 8.0, "driveDmg": 32}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}, {"id": "char3", "name": "キャラ3", "note": "名前は後から", "portrait": "assets/portraits/char3.png", "body": "assets/models/mannequin-man.glb", "clipset": "man", "tint": "#e8e8f0", "color": "#7a4fd0", "pants": "#2c2440", "accent": "#35c8e3", "skin": "#d8d8e0", "hair": "#30303c", "speed": 4.1, "jumpPower": 15.2, "maxHp": 100, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 7, "range": 88, "startup": 9, "active": 5, "recovery": 14, "knockback": 4, "driveDmg": 30, "hitstun": 15, "blockstun": 11}, "heavy": {"damage": 10, "range": 94, "startup": 13, "active": 6, "recovery": 20, "knockback": 6, "driveDmg": 45, "hitstun": 19, "blockstun": 14}, "special": {"damage": 7, "startup": 14, "recovery": 22, "projectileSpeed": 8.5, "driveDmg": 30}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}, {"id": "char4", "name": "キャラ4", "note": "名前は後から", "portrait": "assets/portraits/char4.png", "body": "assets/models/michelle.glb", "clipset": "woman", "tint": "#ffd9c2", "color": "#2fae6f", "pants": "#17382a", "accent": "#ffe93d", "skin": "#e8b08a", "hair": "#4a2c14", "speed": 4.3, "jumpPower": 15.6, "maxHp": 98, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 7, "range": 88, "startup": 9, "active": 5, "recovery": 14, "knockback": 4, "driveDmg": 30, "hitstun": 15, "blockstun": 11}, "heavy": {"damage": 10, "range": 94, "startup": 13, "active": 6, "recovery": 20, "knockback": 6, "driveDmg": 45, "hitstun": 19, "blockstun": 14}, "special": {"damage": 7, "startup": 14, "recovery": 22, "projectileSpeed": 8.5, "driveDmg": 30}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}, {"id": "char5", "name": "キャラ5", "note": "名前は後から", "portrait": "assets/portraits/char5.png", "body": "assets/models/soldier.glb", "clipset": "man", "tint": "#c2cede", "color": "#d07a2f", "pants": "#40342a", "accent": "#35e0c8", "skin": "#c98a5e", "hair": "#101216", "speed": 3.9, "jumpPower": 14.8, "maxHp": 104, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 8, "range": 90, "startup": 10, "active": 5, "recovery": 15, "knockback": 5, "driveDmg": 32, "hitstun": 16, "blockstun": 11}, "heavy": {"damage": 11, "range": 96, "startup": 14, "active": 6, "recovery": 21, "knockback": 7, "driveDmg": 48, "hitstun": 20, "blockstun": 15}, "special": {"damage": 8, "startup": 15, "recovery": 23, "projectileSpeed": 8.0, "driveDmg": 32}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}, {"id": "char6", "name": "キャラ6", "note": "名前は後から", "portrait": "assets/portraits/char6.png", "body": "assets/models/mannequin-woman.glb", "clipset": "woman", "tint": "#d8f0e8", "color": "#d04f7a", "pants": "#40242c", "accent": "#7dff9a", "skin": "#d8d8e0", "hair": "#30303c", "speed": 4.2, "jumpPower": 15.4, "maxHp": 100, "attacks": {"light": {"damage": 5, "range": 82, "startup": 5, "active": 4, "recovery": 9, "knockback": 3, "driveDmg": 20, "hitstun": 12, "blockstun": 8}, "medium": {"damage": 7, "range": 88, "startup": 9, "active": 5, "recovery": 14, "knockback": 4, "driveDmg": 30, "hitstun": 15, "blockstun": 11}, "heavy": {"damage": 10, "range": 94, "startup": 13, "active": 6, "recovery": 20, "knockback": 6, "driveDmg": 45, "hitstun": 19, "blockstun": 14}, "special": {"damage": 7, "startup": 14, "recovery": 22, "projectileSpeed": 8.5, "driveDmg": 30}, "super": {"damage": 24, "startup": 18, "recovery": 30, "projectileSpeed": 12, "knockback": 10, "driveDmg": 60}}}];

function emptyInput(){ return {left:false,right:false,jump:false,crouch:false,guard:false,light:false,medium:false,heavy:false,special:false,super:false,parry:false,impact:false,rush:false,reversal:false,throwIn:false}; }

function createFighter(def, x, facing){
  return { def, x, y:FG_GROUND, vx:0, vy:0, facing, hp:def.maxHp, maxHp:def.maxHp,
    whiteHp:def.maxHp, whiteDelay:0,
    drive:DRIVE_MAX, burnout:false, driveUseDelay:0, superMeter:0,
    state:'idle', stateTime:0, attack:null, attackHasHit:false, crouching:false, blocking:false,
    armor:0, parrySuccess:0, rushFrames:0, airAttackUsed:false, hitFrames:0, blockFrames:0,
    prev:emptyInput(), hitFlash:0, cpuCd:0, cpuPlan:null, _inp:emptyInput() };
}
function createMatch(defs, mode){
  return { mode: mode||'cpu', round:1, wins:[0,0], phase:'intro', phaseTime:0, timerFrames:99*60,
    fighters:[createFighter(defs[0],240,1), createFighter(defs[1],720,-1)],
    projectiles:[], particles:[], events:[], hitstop:0, shake:0, slowmo:0, cinema:0,
    winner:-1, matchWinner:-1, message:'ROUND 1', time:0 };
}
function resetRound(m){
  const wins=[m.wins[0],m.wins[1]], round=m.round, mode=m.mode;
  const defs=[m.fighters[0].def, m.fighters[1].def];
  const supers=[m.fighters[0].superMeter, m.fighters[1].superMeter];
  m.fighters=[createFighter(defs[0],240,1), createFighter(defs[1],720,-1)];
  m.fighters[0].superMeter=supers[0]; m.fighters[1].superMeter=supers[1];
  m.wins=wins; m.round=round; m.mode=mode;
  m.projectiles=[]; m.particles=[]; m.events=[]; m.timerFrames=99*60;
  m.phase='intro'; m.phaseTime=0; m.winner=-1; m.message='ROUND '+m.round;
  m.hitstop=0; m.shake=0; m.slowmo=0; m.cinema=0;
}
function ev(m, type, x, y, by){ m.events.push({type, x, y, by}); }

function useDrive(f, amount){
  f.drive = Math.max(0, f.drive - amount);
  f.driveUseDelay = 0;
  if(f.drive<=0 && !f.burnout) f.burnout = true;
}
function gainDrive(f, amount){
  if(f.burnout) return;
  f.drive = Math.min(DRIVE_MAX, f.drive + amount);
}
function startAttack(f, kind, opts){
  opts = opts||{};
  const a = f.def.attacks[kind];
  if(!a) return false;
  f.state = kind; f.stateTime = 0;
  f.attack = { kind, def:a, total:a.startup + (a.active||0) + a.recovery, crouch:!!opts.crouch, air:!!opts.air, rushBoost: f.rushFrames>0 };
  f.attackHasHit = false;
  if(f.rushFrames>0) f.rushFrames = 0;
  return true;
}
function startImpact(f){
  if(f.burnout || f.drive < DI_COST) return false;
  useDrive(f, DI_COST);
  f.state='impact'; f.stateTime=0; f.armor=2;
  f.attack={ kind:'impact', def:{damage:12, range:100, startup:11, active:6, recovery:24, knockback:15, driveDmg:70, hitstun:22, blockstun:16}, total:41 };
  f.attackHasHit=false;
  return true;
}
function startReversal(f){
  if(f.burnout || f.drive < REVERSAL_COST) return false;
  useDrive(f, REVERSAL_COST);
  f.state='reversal'; f.stateTime=0; f.armor=99;
  f.attack={ kind:'reversal', def:{damage:6, range:92, startup:6, active:5, recovery:20, knockback:16, driveDmg:30, hitstun:16, blockstun:12}, total:31 };
  f.attackHasHit=false;
  return true;
}
function startSuper(f, m){
  if(f.superMeter < SUPER_COST) return false;
  f.superMeter -= SUPER_COST;
  f.state='super'; f.stateTime=0;
  const a=f.def.attacks.super;
  f.attack={ kind:'super', def:{damage:a.damage, startup:a.startup, active:0, recovery:a.recovery, projectileSpeed:a.projectileSpeed, knockback:a.knockback, driveDmg:a.driveDmg}, total:a.startup+a.recovery };
  f.attackHasHit=false;
  m.cinema = 55; m.slowmo = Math.max(m.slowmo, 18);
  ev(m,'super', f.x, f.y-110, f);
  return true;
}
function startRush(f, cost){
  if(f.burnout || f.drive < cost) return false;
  useDrive(f, cost);
  f.state='rush'; f.stateTime=0; f.rushFrames=16; f.attack=null;
  f.vx = f.facing * f.def.speed * 2.7;
  return true;
}
function isBlockingPose(f){
  const inp = f._inp || emptyInput();
  const away = (f.facing===1 && inp.left) || (f.facing===-1 && inp.right) || inp.guard;
  return !!(away && f.y>=FG_GROUND && !f.attack && f.state!=='parry');
}
function applyHit(m, atk, def, kind, dmgDef, opts){
  opts = opts||{};
  if(def.state==='parry' && kind!=='throw'){
    def.parrySuccess = 14;
    gainDrive(def, 50);
    m.slowmo = Math.max(m.slowmo, 6);
    m.hitstop = Math.max(m.hitstop, 3);
    ev(m,'parry', def.x - def.facing*30, def.y-105, def);
    atk.vx = -atk.facing * 2;
    return 0;
  }
  if(def.armor>0 && kind!=='throw'){
    def.armor--;
    m.hitstop = Math.max(m.hitstop, 2);
    ev(m,'armor', def.x, def.y-110, def);
    return 0;
  }
  const blocking = !opts.noBlock && def.state!=='hit' && def.state!=='ko' && def.state!=='down' &&
                   def.state!=='thrown' && def.state!=='wallsplat' && def.state!=='block' && isBlockingPose(def);
  let dmg;
  if(blocking){
    const isProj = kind==='special' || kind==='super';
    dmg = def.burnout ? 2 : (isProj ? Math.ceil(dmgDef.damage/6) : 0);
    def.hp = Math.max(0, def.hp - dmg);
    if(dmg>0) def.whiteDelay = 45;
    if(!def.burnout){ def.drive = Math.max(0, def.drive - (dmgDef.driveDmg||20)); def.driveUseDelay=0; if(def.drive<=0) def.burnout=true; }
    def.state='block'; def.stateTime=0;
    def.blockFrames = (dmgDef.blockstun||10) + (def.burnout?5:0);
    def.attack = null;
    def.vx = atk.facing * (dmgDef.knockback||3) * 0.7;
    atk.superMeter = Math.min(SUPER_MAX, atk.superMeter + 4);
    def.superMeter = Math.min(SUPER_MAX, def.superMeter + 3);
    m.hitstop = Math.max(m.hitstop, 2); m.shake = Math.max(m.shake, 2);
    ev(m,'guard', (atk.x+def.x)/2, def.y-105, def);
  } else {
    dmg = dmgDef.damage + (opts.rushBoost?2:0);
    def.hp = Math.max(0, def.hp - dmg);
    def.whiteDelay = 45;
    atk.superMeter = Math.min(SUPER_MAX, atk.superMeter + 10);
    def.superMeter = Math.min(SUPER_MAX, def.superMeter + 6);
    gainDrive(atk, 8); gainDrive(def, 10);
    def.attack = null; def.armor = 0;
    def.vx = atk.facing * (dmgDef.knockback||3);
    const wallDist = atk.facing===1 ? (FG_W-30) - def.x : def.x - 30;
    if(kind==='impact' && wallDist < 130 && def.hp>0){
      def.state='wallsplat'; def.stateTime=0; def.vx = atk.facing*10;
      def.hp = Math.max(0, def.hp - 4);
      ev(m,'wall', def.x + atk.facing*40, def.y-110, def);
      m.shake = 12; m.hitstop = 8;
    } else if(def.hp>0){
      def.state='hit'; def.stateTime=0; def.hitFrames = dmgDef.hitstun||13;
      if(kind==='heavy' || kind==='super') def.vy = -3.5;
    }
    m.hitstop = kind==='super'?10:(kind==='heavy'||kind==='impact'?6:3);
    m.shake = kind==='super'?10:(kind==='heavy'||kind==='impact'?6:3);
    ev(m,'hit', (atk.x+def.x)/2, def.y-110, def);
  }
  if(def.hp<=0 && def.state!=='ko'){ def.state='ko'; def.stateTime=0; def.attack=null; def.vy=-4; ev(m,'ko', def.x, def.y-120, def); }
  return dmg;
}
function doThrow(m, atk, def){
  def.hp = Math.max(0, def.hp - 9);
  def.whiteDelay = 45;
  def.state='thrown'; def.stateTime=0; def.attack=null; def.armor=0;
  def.vx = atk.facing*5.5; def.vy = -7;
  atk.superMeter = Math.min(SUPER_MAX, atk.superMeter + 8);
  def.superMeter = Math.min(SUPER_MAX, def.superMeter + 4);
  m.hitstop = Math.max(m.hitstop, 4); m.shake = Math.max(m.shake, 4);
  ev(m,'throw', def.x, def.y-100, atk);
  if(def.hp<=0){ def.state='ko'; def.stateTime=0; ev(m,'ko', def.x, def.y-120, def); }
}
function fighterBusy(f){
  return !!f.attack || f.state==='hit' || f.state==='block' || f.state==='ko' || f.state==='down' ||
         f.state==='thrown' || f.state==='wallsplat' || f.state==='getup' || f.state==='rush';
}
function cloneInp(i){ return Object.assign({}, i); }
function attackPressed(f, inp){
  if(inp.light && !f.prev.light) return 'light';
  if(inp.medium && !f.prev.medium) return 'medium';
  if(inp.heavy && !f.prev.heavy) return 'heavy';
  return null;
}
function physics(m, f){
  const wasGround = f.y>=FG_GROUND;
  f.x += f.vx;
  if(wasGround && (f.attack || f.state==='hit' || f.state==='block' || f.crouching)) f.vx *= 0.6;
  f.y += f.vy;
  if(f.y < FG_GROUND){ f.vy += FG_GRAV; }
  else { f.y = FG_GROUND; if(f.vy>0) f.vy = 0; }
  f.x = Math.max(30, Math.min(FG_W-30, f.x));
}
function stepFighter(m, f, foe, inp){
  inp = inp || emptyInput();
  f._inp = inp;
  f.stateTime++;
  f.driveUseDelay++;
  if(f.hitFlash>0) f.hitFlash--;
  if(f.parrySuccess>0) f.parrySuccess--;
  if(f.burnout){ f.drive += 1.5; if(f.drive>=DRIVE_MAX){ f.drive=DRIVE_MAX; f.burnout=false; } }
  else if(f.driveUseDelay>90 && f.state!=='parry'){ f.drive = Math.min(DRIVE_MAX, f.drive + 0.3); }
  if(f.whiteDelay>0) f.whiteDelay--;
  else if(f.whiteHp>f.hp) f.whiteHp = Math.max(f.hp, f.whiteHp - 0.13);
  const grounded = f.y>=FG_GROUND;
  if(!fighterBusy(f) && grounded) f.facing = foe.x>=f.x?1:-1;
  f.blocking = false; f.crouching = false;

  if(f.state==='ko'){ physics(m,f); f.prev=cloneInp(inp); return; }
  if(f.state==='down'){ f.vx*=0.7; physics(m,f); if(f.stateTime>34){ f.state='getup'; f.stateTime=0; } f.prev=cloneInp(inp); return; }
  if(f.state==='getup'){ physics(m,f); if(f.stateTime>16){ f.state='idle'; f.stateTime=0; } f.prev=cloneInp(inp); return; }
  if(f.state==='wallsplat'){
    f.x += f.vx; f.vx*=0.6;
    f.x = Math.max(34, Math.min(FG_W-34, f.x));
    if(f.stateTime>30){ f.state='down'; f.stateTime=0; f.vy=0; f.y=FG_GROUND; }
    f.prev=cloneInp(inp); return;
  }
  if(f.state==='thrown'){
    physics(m,f);
    if(f.y>=FG_GROUND && f.stateTime>8){ f.state='down'; f.stateTime=0; }
    f.prev=cloneInp(inp); return;
  }
  if(f.state==='hit'){
    physics(m,f);
    if(f.stateTime>=(f.hitFrames||13) && f.y>=FG_GROUND){ f.state='idle'; f.stateTime=0; }
    f.prev=cloneInp(inp); return;
  }
  if(f.state==='block'){
    f.blocking = true;
    if((inp.impact && !f.prev.impact) || (inp.reversal && !f.prev.reversal)){
      if(startReversal(f)){ ev(m,'reversal', f.x, f.y-100, f); f.prev=cloneInp(inp); return; }
    }
    physics(m,f);
    if(f.stateTime>=(f.blockFrames||10)){ f.state='idle'; f.stateTime=0; }
    f.prev=cloneInp(inp); return;
  }
  if(f.state==='parry'){
    if(!inp.parry || !grounded){ f.state='idle'; f.stateTime=0; }
    else {
      f.vx = 0;
      if(f.stateTime>10 && !f.burnout) useDrive(f, 1.0);
      if(f.burnout){ f.state='idle'; f.stateTime=0; }
      else if(inp.rush && !f.prev.rush){ if(startRush(f, RUSH_PARRY_COST)) ev(m,'rush', f.x, f.y-90, f); }
      physics(m,f); f.prev=cloneInp(inp); return;
    }
  }
  if(f.state==='rush'){
    const kind = attackPressed(f, inp);
    if(kind){ startAttack(f, kind, {}); }
    else {
      physics(m,f);
      if(f.rushFrames>0) f.rushFrames--;
      if(f.stateTime>=16 || f.rushFrames<=0){ if(f.state==='rush'){ f.state='idle'; f.stateTime=0; } f.rushFrames=0; }
      f.prev=cloneInp(inp); return;
    }
  }
  if(f.attack){
    const a=f.attack, t=f.stateTime;
    if((a.kind==='special'||a.kind==='super') && t===a.def.startup && !f.attackHasHit){
      f.attackHasHit=true;
      m.projectiles.push({ x:f.x+f.facing*48, y:f.y-108, vx:f.facing*(a.def.projectileSpeed||8), owner:f,
        damage:a.def.damage, kind:a.kind, driveDmg:a.def.driveDmg||30, knockback:a.def.knockback||4, life:110 });
      ev(m, a.kind==='super'?'superfire':'special', f.x+f.facing*48, f.y-108, f);
    }
    if(a.kind!=='special' && a.kind!=='super' && a.kind!=='throw' && t>=a.def.startup && t<a.def.startup+(a.def.active||0) && !f.attackHasHit){
      const dist=(foe.x-f.x)*f.facing;
      const yOk = a.air ? ((foe.y-f.y)<168 && (foe.y-f.y)>-60) : Math.abs(foe.y-f.y)<80;
      if(foe.state!=='ko' && dist>0 && dist<=a.def.range+36 && yOk){
        f.attackHasHit=true;
        applyHit(m, f, foe, a.kind, a.def, { rushBoost:a.rushBoost });
      }
    }
    const inRecovery = t >= a.def.startup + (a.def.active||0);
    if(a.kind!=='throw' && inRecovery && inp.rush && !f.prev.rush && grounded){
      if(startRush(f, RUSH_CANCEL_COST)){ ev(m,'rush', f.x, f.y-90, f); physics(m,f); f.prev=cloneInp(inp); return; }
    }
    if(t>=a.total){ f.attack=null; f.state = grounded ? 'idle' : 'jump'; f.stateTime=0; }
    physics(m,f); f.prev=cloneInp(inp); return;
  }
  if(!grounded){
    let mv=0; if(inp.left) mv-=1; if(inp.right) mv+=1;
    f.vx = mv * f.def.speed * 0.85;
    if(!f.airAttackUsed){
      const kind = attackPressed(f, inp);
      if(kind){ f.airAttackUsed=true; startAttack(f, kind, {air:true}); physics(m,f); f.prev=cloneInp(inp); return; }
    }
    if(f.state!=='jump') f.state='jump';
    physics(m,f);
    if(f.y>=FG_GROUND){ f.airAttackUsed=false; if(f.state==='jump') f.state='idle'; }
    f.prev=cloneInp(inp); return;
  }
  // grounded, free
  f.crouching = !!inp.crouch;
  const backHeld = (f.facing===1 && inp.left) || (f.facing===-1 && inp.right);
  f.blocking = !!(inp.guard || backHeld) && !f.crouching;
  if(inp.parry && !f.burnout && f.drive>0){ f.state='parry'; f.stateTime=0; f.vx=0; physics(m,f); f.prev=cloneInp(inp); return; }
  const throwPressed = !!inp.throwIn && !f.prev.throwIn;
  const lmPressed = inp.light && inp.medium && !(f.prev.light && f.prev.medium);
  if((throwPressed || lmPressed) && !f.crouching){
    f.state='throw'; f.stateTime=0;
    f.attack={ kind:'throw', def:{startup:3, active:3, recovery:18}, total:24, rushBoost:false };
    f.attackHasHit=false;
    const dist=(foe.x-f.x)*f.facing;
    if(dist>0 && dist<=64 && foe.y>=FG_GROUND && foe.state!=='ko' && foe.state!=='down' && foe.state!=='thrown'){
      f.attackHasHit=true; doThrow(m, f, foe);
    }
    physics(m,f); f.prev=cloneInp(inp); return;
  }
  if(inp.impact && !f.prev.impact){ if(startImpact(f)){ ev(m,'impact', f.x, f.y-100, f); physics(m,f); f.prev=cloneInp(inp); return; } }
  if(inp.super && !f.prev.super){ if(startSuper(f, m)){ physics(m,f); f.prev=cloneInp(inp); return; } }
  if(inp.special && !f.prev.special){ startAttack(f,'special',{}); physics(m,f); f.prev=cloneInp(inp); return; }
  const kind = attackPressed(f, inp);
  if(kind){ startAttack(f, kind, {crouch:f.crouching}); physics(m,f); f.prev=cloneInp(inp); return; }
  let mv=0; if(inp.left) mv-=1; if(inp.right) mv+=1;
  if(!f.crouching && !f.blocking){ f.vx = mv * f.def.speed; f.state = mv!==0 ? 'walk' : 'idle'; }
  else f.vx = 0;
  if(inp.jump && !f.prev.jump && !f.crouching){ f.vy = -f.def.jumpPower; f.state='jump'; f.airAttackUsed=false; }
  physics(m,f);
  f.prev=cloneInp(inp);
}
function separate(m){
  const a=m.fighters[0], b=m.fighters[1];
  if(a.state==='ko'||b.state==='ko') return;
  if(Math.abs(a.y-b.y)<40){
    const d = b.x-a.x, min=54;
    if(Math.abs(d)<min){
      const push=(min-Math.abs(d))/2 * (d>=0?1:-1);
      a.x -= push; b.x += push;
      a.x = Math.max(30, Math.min(FG_W-30, a.x)); b.x = Math.max(30, Math.min(FG_W-30, b.x));
    }
  }
}
function stepProjectiles(m){
  for(const p of m.projectiles){
    p.x += p.vx; p.life--;
    const foe = m.fighters[0]===p.owner ? m.fighters[1] : m.fighters[0];
    if(foe.state!=='ko' && Math.abs(foe.x-p.x)<40 && Math.abs((foe.y-100)-p.y)<76){
      applyHit(m, p.owner, foe, p.kind, {damage:p.damage, driveDmg:p.driveDmg, knockback:p.knockback, blockstun:12, hitstun:15});
      p.life=0;
    }
  }
  m.projectiles = m.projectiles.filter(p=>p.life>0 && p.x>-40 && p.x<FG_W+40);
}
function endRound(m, winnerIdx){
  m.phase='roundEnd'; m.phaseTime=0; m.winner=winnerIdx;
  if(winnerIdx>=0) m.wins[winnerIdx]++;
  const ko = m.fighters[0].hp<=0 || m.fighters[1].hp<=0;
  m.message = ko ? 'K.O.' : 'TIME UP';
  m.slowmo = 55;
}
function stepMatch(m, in1, in2){
  m.time++;
  m.events = [];
  for(const p of m.particles){ p.x+=p.vx; p.y+=p.vy; p.vy+=0.3; p.life--; }
  m.particles = m.particles.filter(p=>p.life>0);
  if(m.shake>0){ m.shake*=0.85; if(m.shake<0.4) m.shake=0; }
  if(m.cinema>0) m.cinema--;
  if(m.phase==='fight' && m.message==='FIGHT!'){ m.phaseTime++; if(m.phaseTime>45){ m.message=''; m.phaseTime=0; } }
  if(m.hitstop>0){ m.hitstop--; return m; }
  if(m.phase==='intro'){ m.phaseTime++; if(m.phaseTime>80){ m.phase='fight'; m.message='FIGHT!'; m.phaseTime=0; } return m; }
  if(m.phase==='roundEnd'){
    m.phaseTime++;
    for(const f of m.fighters){ if(f.state==='ko'){ f.stateTime++; f.y+=f.vy; if(f.y<FG_GROUND){ f.vy+=FG_GRAV; } else { f.y=FG_GROUND; f.vy=0; } } }
    if(m.phaseTime>120){
      if(m.wins[0]>=2 || m.wins[1]>=2){ m.phase='matchEnd'; m.matchWinner=m.wins[0]>=2?0:1; m.message='WINNER'; const w=m.fighters[m.matchWinner]; if(w.state!=='ko'){ w.state='win'; w.stateTime=0; } }
      else { m.round++; resetRound(m); }
    }
    return m;
  }
  if(m.phase==='matchEnd') return m;
  m.timerFrames--;
  stepFighter(m, m.fighters[0], m.fighters[1], in1);
  stepFighter(m, m.fighters[1], m.fighters[0], in2);
  separate(m);
  stepProjectiles(m);
  if(m.fighters[0].hp<=0 || m.fighters[1].hp<=0){
    const w = m.fighters[0].hp<=0 ? (m.fighters[1].hp<=0 ? -1 : 1) : 0;
    endRound(m, w);
  } else if(m.timerFrames<=0){
    const w = m.fighters[0].hp===m.fighters[1].hp ? -1 : (m.fighters[0].hp>m.fighters[1].hp?0:1);
    endRound(m, w);
  }
  return m;
}
/* --- CPU opponent: returns an input for fighter idx (used by renderer in cpu mode) --- */
function cpuInput(m, idx){
  const f = m.fighters[idx], foe = m.fighters[1-idx];
  const inp = emptyInput();
  if(m.phase!=='fight' || f.state==='ko') return inp;
  if(f.cpuCd>0) f.cpuCd--;
  const adist = Math.abs(foe.x - f.x);
  const rnd = Math.random;
  const foeAttacking = !!foe.attack && foe.attack.kind!=='special' && foe.attack.kind!=='super';
  if(foeAttacking && adist<175 && rnd()<0.45){ inp[f.facing===1?'left':'right']=true; return inp; }
  const projIncoming = m.projectiles.some(p=>p.owner===foe && Math.abs(p.x-f.x)<200);
  if(projIncoming && rnd()<0.4 && !f.burnout){ inp.parry=true; return inp; }
  if(f.cpuCd<=0){
    f.cpuCd = 14 + Math.floor(rnd()*22);
    f.cpuPlan = null;
    if(f.superMeter>=SUPER_COST && adist>120 && adist<430 && rnd()<0.6){ inp.super=true; return inp; }
    if(!f.burnout && f.drive>=DI_COST && adist>120 && adist<230 && rnd()<0.16){ inp.impact=true; return inp; }
    if(adist<70 && rnd()<0.3){ inp.throwIn=true; return inp; }
    if(adist<108){
      const r=rnd();
      if(r<0.38) inp.light=true; else if(r<0.68) inp.medium=true; else if(r<0.88) inp.heavy=true; else inp.special=true;
      if(rnd()<0.25) inp.crouch=true;
      return inp;
    }
    if(adist>=108 && adist<300 && rnd()<0.22){ inp.special=true; return inp; }
    if(adist>=200 && rnd()<0.10) f.cpuPlan='jumpin';
    else if(rnd()<0.12) f.cpuPlan='retreat';
  }
  if(f.cpuPlan==='jumpin'){
    if(f.y>=FG_GROUND){ inp.jump=true; inp[f.facing===1?'right':'left']=true; }
    else { inp[f.facing===1?'right':'left']=true; if(adist<115 && rnd()<0.5) inp.heavy=true; }
    return inp;
  }
  if(f.cpuPlan==='retreat'){ inp[f.facing===1?'left':'right']=true; return inp; }
  if(adist>80) inp[f.facing===1?'right':'left']=true;
  return inp;
}

if(typeof module!=='undefined' && module.exports){
  module.exports = { createMatch, createFighter, stepMatch, resetRound, emptyInput, cpuInput, DEFAULT_CHARACTERS,
    DRIVE_MAX, SUPER_MAX, DI_COST, RUSH_PARRY_COST, RUSH_CANCEL_COST, REVERSAL_COST, SUPER_COST, FG_GROUND, FG_W };
}
