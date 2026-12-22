'use strict';
/* Fighting game core + browser renderer.
   Core (createMatch/stepMatch) is DOM-free and exported for Node tests. */
const FG_W = 960, FG_H = 540, FG_GROUND = 462, FG_GRAV = 0.9;
const DEFAULT_CHARACTERS = [
  { id:'char1', name:'CHARACTER 1', note:'素材待ち', color:'#3fa7ff', accent:'#d7ecff', speed:4.2, jumpPower:15.5, maxHp:100,
    attacks:{ light:{damage:5,range:78,startup:6,active:5,recovery:10,knockback:3}, heavy:{damage:9,range:88,startup:12,active:6,recovery:18,knockback:6}, special:{damage:7,range:0,startup:14,active:0,recovery:20,projectileSpeed:8}, super:{damage:22,range:95,startup:16,active:8,recovery:28,knockback:12} },
    images:{idle:'idle.png',walk:'walk.png',jump:'jump.png',crouch:'crouch.png',light:'light.png',heavy:'heavy.png',special:'special.png',super:'super.png',hit:'hit.png',ko:'ko.png'} },
  { id:'char2', name:'CHARACTER 2', note:'素材待ち', color:'#ff5a4e', accent:'#ffe3de', speed:4.0, jumpPower:15.0, maxHp:100,
    attacks:{ light:{damage:5,range:78,startup:6,active:5,recovery:10,knockback:3}, heavy:{damage:10,range:90,startup:13,active:6,recovery:19,knockback:6}, special:{damage:7,range:0,startup:14,active:0,recovery:20,projectileSpeed:8}, super:{damage:22,range:95,startup:16,active:8,recovery:28,knockback:12} },
    images:{idle:'idle.png',walk:'walk.png',jump:'jump.png',crouch:'crouch.png',light:'light.png',heavy:'heavy.png',special:'special.png',super:'super.png',hit:'hit.png',ko:'ko.png'} }
];
function emptyInput(){ return {left:false,right:false,jump:false,crouch:false,guard:false,light:false,heavy:false,special:false,super:false}; }
function createFighter(def, x, facing){
  return { def, x, y:FG_GROUND, vx:0, vy:0, facing, hp:def.maxHp, maxHp:def.maxHp, meter:0,
    state:'idle', stateTime:0, attack:null, attackHasHit:false, crouching:false, blocking:false,
    prev:emptyInput(), hitFlash:0 };
}
function createMatch(defs, mode){
  const m = { mode: mode||'cpu', round:1, wins:[0,0], phase:'intro', phaseTime:0, timerFrames:99*60,
    fighters:[createFighter(defs[0],240,1), createFighter(defs[1],720,-1)],
    projectiles:[], particles:[], hitstop:0, shake:0, slowmo:0, winner:-1, matchWinner:-1, message:'ROUND 1', time:0 };
  return m;
}
function resetRound(m){
  const defs=[m.fighters[0].def, m.fighters[1].def];
  m.fighters=[createFighter(defs[0],240,1), createFighter(defs[1],720,-1)];
  m.projectiles=[]; m.particles=[]; m.timerFrames=99*60; m.phase='intro'; m.phaseTime=0; m.winner=-1;
  m.message='ROUND '+m.round; m.hitstop=0; m.shake=0; m.slowmo=0;
}
function startAttack(f, kind){
  const a=f.def.attacks[kind];
  if(kind==='super' && f.meter<100) return false;
  if(kind==='super') f.meter=0;
  f.state=kind; f.stateTime=0; f.attack={kind, def:a, total:a.startup+a.active+a.recovery}; f.attackHasHit=false;
  return true;
}
function applyHit(m, atk, def, kind, dmgDef){
  const blocking = def.blocking && def.state!=='hit' && def.state!=='ko';
  const dmg = blocking ? 1 : dmgDef.damage;
  def.hp = Math.max(0, def.hp - dmg);
  atk.meter = Math.min(100, atk.meter + (blocking?4:10));
  def.meter = Math.min(100, def.meter + 6);
  if(!blocking){
    def.state='hit'; def.stateTime=0; def.attack=null;
    def.vx = atk.facing * (dmgDef.knockback||3);
    spawnParticles(m, (atk.x+def.x)/2, def.y-110, blocking?'#9fd8ff':'#ffd34d');
    m.hitstop = kind==='super'?10:(kind==='heavy'?6:3);
    m.shake = kind==='super'?10:(kind==='heavy'?6:3);
  } else {
    spawnParticles(m, (atk.x+def.x)/2, def.y-110, '#9fd8ff');
    m.hitstop=2; m.shake=2;
  }
  if(def.hp<=0){ def.state='ko'; def.stateTime=0; }
  return dmg;
}
function spawnParticles(m,x,y,color){
  for(let i=0;i<14;i++){ m.particles.push({x,y,vx:(Math.random()-0.5)*9,vy:(Math.random()-0.7)*7,life:16+Math.random()*8,color}); }
}
function fighterBusy(f){ return !!f.attack || f.state==='hit' || f.state==='ko'; }
function stepFighter(m, f, foe, inp){
  f.stateTime++;
  // facing
  if(!fighterBusy(f) && f.y>=FG_GROUND) f.facing = foe.x>=f.x?1:-1;
  const back = (f.facing===1 && inp.left) || (f.facing===-1 && inp.right);
  f.blocking = !!(inp.guard || back) && !f.attack && f.state!=='hit' && f.state!=='ko' && f.y>=FG_GROUND;
  f.crouching = !!inp.crouch && !f.attack && f.y>=FG_GROUND;
  if(f.attack){
    const a=f.attack, t=f.stateTime;
    if(a.kind==='special' && t===a.def.startup && !f.attackHasHit){
      f.attackHasHit=true;
      m.projectiles.push({x:f.x+f.facing*46, y:f.y-108, vx:f.facing*(a.def.projectileSpeed||8), owner:f, damage:a.def.damage, kind:'special', life:90});
    }
    if(a.kind!=='special' && t>=a.def.startup && t<a.def.startup+a.def.active && !f.attackHasHit){
      const dist=(foe.x-f.x)*f.facing;
      const yOk = Math.abs(foe.y-f.y)<70;
      if(dist>0 && dist<=a.def.range+34 && yOk){ f.attackHasHit=true; applyHit(m,f,foe,a.kind,a.def); }
    }
    if(t>=a.total){ f.attack=null; f.state='idle'; f.stateTime=0; }
  } else if(f.state==='hit'){
    if(f.stateTime>14){ f.state='idle'; f.stateTime=0; }
  } else if(f.state!=='ko'){
    // movement
    let mv=0;
    if(inp.left) mv-=1; if(inp.right) mv+=1;
    if(!f.crouching && !f.blocking){
      f.vx = mv * f.def.speed;
      if(mv!==0){ f.state='walk'; } else if(f.state==='walk'){ f.state='idle'; }
    } else f.vx=0;
    if(inp.jump && !f.prev.jump && f.y>=FG_GROUND && !f.crouching){ f.vy=-f.def.jumpPower; f.state='jump'; }
    if(f.y>=FG_GROUND){
      if(inp.light && !f.prev.light) startAttack(f,'light');
      else if(inp.heavy && !f.prev.heavy) startAttack(f,'heavy');
      else if(inp.special && !f.prev.special) startAttack(f,'special');
      else if(inp.super && !f.prev.super) startAttack(f,'super');
    }
  }
  // physics
  f.x += f.vx;
  if(f.attack || f.state==='hit' || f.crouching) f.vx *= 0.6;
  f.y += f.vy;
  if(f.y < FG_GROUND){ f.vy += FG_GRAV; } else { f.y=FG_GROUND; f.vy=0; if(f.state==='jump') f.state='idle'; }
  f.x = Math.max(40, Math.min(FG_W-40, f.x));
  if(f.hitFlash>0) f.hitFlash--;
  f.prev = Object.assign({}, inp);
}
function stepProjectiles(m){
  for(const p of m.projectiles){
    p.x += p.vx; p.life--;
    const foe = m.fighters[0]===p.owner ? m.fighters[1] : m.fighters[0];
    if(Math.abs(foe.x-p.x)<38 && Math.abs((foe.y-100)-p.y)<70 && foe.state!=='ko'){
      applyHit(m, p.owner, foe, 'special', {damage:p.damage, knockback:4});
      p.life=0;
    }
  }
  m.projectiles = m.projectiles.filter(p=>p.life>0 && p.x>-30 && p.x<FG_W+30);
}
function endRound(m, winnerIdx){
  m.phase='roundEnd'; m.phaseTime=0; m.winner=winnerIdx;
  if(winnerIdx>=0) m.wins[winnerIdx]++;
  m.message = m.fighters[0].hp<=0||m.fighters[1].hp<=0 ? 'K.O.' : 'TIME UP';
  m.slowmo = 50;
}
function stepMatch(m, in1, in2){
  m.time++;
  for(const p of m.particles){ p.x+=p.vx; p.y+=p.vy; p.vy+=0.3; p.life--; }
  m.particles=m.particles.filter(p=>p.life>0);
  if(m.shake>0) m.shake*=0.85; if(m.shake<0.4) m.shake=0;
  if(m.phase==='intro'){ m.phaseTime++; if(m.phaseTime>80){ m.phase='fight'; m.message='FIGHT!'; m.phaseTime=0; } return m; }
  if(m.phase==='roundEnd'){
    m.phaseTime++;
    // still let loser fall / particles run
    if(m.phaseTime===1){}
    if(m.phaseTime>110){
      if(m.wins[0]>=2||m.wins[1]>=2){ m.phase='matchEnd'; m.matchWinner=m.wins[0]>=2?0:1; m.message='WINNER'; }
      else { m.round++; resetRound(m); }
    }
    return m;
  }
  if(m.phase==='matchEnd') return m;
  // fight phase
  if(m.phaseTime>0 && m.message==='FIGHT!'){ m.phaseTime++; if(m.phaseTime>40){ m.message=''; m.phaseTime=0; } } else if(m.message==='FIGHT!') m.phaseTime=1;
  if(m.hitstop>0){ m.hitstop--; return m; }
  m.timerFrames--;
  stepFighter(m, m.fighters[0], m.fighters[1], in1||emptyInput());
  stepFighter(m, m.fighters[1], m.fighters[0], in2||emptyInput());
  // body push
  const [a,b]=m.fighters;
  if(Math.abs(a.x-b.x)<56 && Math.abs(a.y-b.y)<40){ const push=(56-Math.abs(a.x-b.x))/2 * (a.x<b.x?1:-1); a.x-=push; b.x+=push; a.x=Math.max(40,Math.min(FG_W-40,a.x)); b.x=Math.max(40,Math.min(FG_W-40,b.x)); }
  stepProjectiles(m);
  if(a.hp<=0 || b.hp<=0){ endRound(m, a.hp<=0 && b.hp<=0 ? -1 : (a.hp>0?0:1)); }
  else if(m.timerFrames<=0){ m.timerFrames=0; endRound(m, a.hp===b.hp?-1:(a.hp>b.hp?0:1)); }
  return m;
}
function cpuInput(m, me, foe){
  const inp=emptyInput(); const d=foe.x-me.x; const ad=Math.abs(d);
  const t=m.time;
  if(me.attack||me.state==='hit') return inp;
  if(foe.attack && ad<130 && (t%7<3)) { inp.guard=true; return inp; }
  if(ad>150){ inp.right=d>0; inp.left=d<0; if(ad>260 && t%180<2) inp.special=true; }
  else {
    const r=(t>>4)%5;
    if(foe.attack && r<2) inp.guard=true;
    else if(r===0) inp.light=true; else if(r===1) inp.heavy=true;
    else if(r===2){ inp.left=d>0; inp.right=d<0; }
    else if(me.meter>=100) inp.super=true;
    else if(r===3 && t%90<2) inp.special=true;
  }
  if(t%240===120) inp.jump=true;
  return inp;
}
if(typeof module!=='undefined' && module.exports){ module.exports={createMatch,createFighter,stepMatch,emptyInput,cpuInput,DEFAULT_CHARACTERS,FG_GROUND,FG_W}; }

/* ---------------- Browser layer ---------------- */
if(typeof document!=='undefined'){
const canvas=document.getElementById('game'); const ctx=canvas.getContext('2d');
let CHARACTERS=DEFAULT_CHARACTERS;
const images={}; // images[charId][state] = Image (only set when loaded OK)
function tryLoadImages(){
  for(const c of CHARACTERS){ images[c.id]={}; if(!c.images) continue;
    for(const st in c.images){ const im=new Image(); im.onload=()=>{ images[c.id][st]=im; }; im.src='characters/'+c.id+'/'+c.images[st]; } }
}
fetch('characters.json').then(r=>r.ok?r.json():null).then(j=>{ if(j&&j.characters&&j.characters.length>=2){ CHARACTERS=j.characters; } tryLoadImages(); }).catch(()=>tryLoadImages());

const params=new URLSearchParams(location.search);
let screen = params.get('autostart') ? 'fight' : (params.get('screen')==='select' ? 'select' : 'title');
let mode='cpu'; let sel=[0,1]; let selCursor=0; let paused=false;
let match=createMatch(CHARACTERS, mode);
function startMatch(){ match=createMatch([CHARACTERS[sel[0]],CHARACTERS[sel[1]]], mode); screen='fight'; paused=false; }
if(params.get('autostart')){ sel=[0,1]; startMatch(); }

const keys={};
addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()]=true;
  if(screen==='title' && (e.key==='Enter'||e.key===' ')){ screen='select'; }
  else if(screen==='select'){
    if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a') sel[selCursor]= (sel[selCursor]+CHARACTERS.length-1)%CHARACTERS.length;
    if(e.key==='ArrowRight'||e.key.toLowerCase()==='d') sel[selCursor]= (sel[selCursor]+1)%CHARACTERS.length;
    if(e.key==='Enter'){ if(mode==='cpu'||selCursor===1){ startMatch(); } else selCursor=1; }
    if(e.key.toLowerCase()==='m'){ mode = mode==='cpu'?'versus':'cpu'; }
  }
  else if(screen==='fight'){
    if(match.phase==='matchEnd' && e.key==='Enter'){ screen='select'; selCursor=0; }
    else if(e.key==='Escape'||e.key.toLowerCase()==='p') paused=!paused;
  }
});
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
canvas.addEventListener('pointerdown',()=>{
  if(screen==='title') screen='select';
  else if(screen==='fight' && match.phase==='matchEnd'){ screen='select'; selCursor=0; }
});
function keyInputP1(){
  const i=emptyInput();
  i.left=!!keys['a']; i.right=!!keys['d']; i.jump=!!keys['w']; i.crouch=!!keys['s'];
  i.guard=!!keys['k']; i.light=!!keys['f']; i.heavy=!!keys['g']; i.special=!!keys['h']; i.super=!!keys['j'];
  return i;
}
function keyInputP2(){
  const i=emptyInput();
  i.left=!!keys['arrowleft']; i.right=!!keys['arrowright']; i.jump=!!keys['arrowup']; i.crouch=!!keys['arrowdown'];
  i.guard=!!keys['0']||!!keys['numpad0']; i.light=!!keys[',']; i.heavy=!!keys['.']; i.special=!!keys['/']; i.super=!!keys['m'];
  // numpad fallbacks
  if(keys['1']||keys['numpad1']) i.light=true; if(keys['2']||keys['numpad2']) i.heavy=true; if(keys['3']||keys['numpad3']) i.special=true;
  return i;
}
// Touch buttons
const touchState=emptyInput();
document.querySelectorAll('[data-tk]').forEach(btn=>{
  const k=btn.getAttribute('data-tk');
  const on=e=>{ e.preventDefault(); touchState[k]=true; if(screen==='title') screen='select'; };
  const off=e=>{ e.preventDefault(); touchState[k]=false; };
  btn.addEventListener('pointerdown',on); btn.addEventListener('pointerup',off); btn.addEventListener('pointerleave',off); btn.addEventListener('pointercancel',off);
});
function mergedP1(){ const a=keyInputP1(); for(const k in a) a[k]=a[k]||touchState[k]; return a; }
// Gamepad (standard mapping)
function padInput(){
  const i=emptyInput(); const pads=navigator.getGamepads?navigator.getGamepads():[];
  let gp=null; for(const p of pads){ if(p){ gp=p; break; } }
  if(!gp) return i;
  const ax=gp.axes[0]||0;
  i.left=ax<-0.4||!!(gp.buttons[14]&&gp.buttons[14].pressed); i.right=ax>0.4||!!(gp.buttons[15]&&gp.buttons[15].pressed);
  i.jump=!!(gp.buttons[12]&&gp.buttons[12].pressed)||(gp.axes[1]||0)<-0.6; i.crouch=!!(gp.buttons[13]&&gp.buttons[13].pressed)||(gp.axes[1]||0)>0.6;
  i.light=!!(gp.buttons[2]&&gp.buttons[2].pressed); i.heavy=!!(gp.buttons[1]&&gp.buttons[1].pressed);
  i.special=!!(gp.buttons[3]&&gp.buttons[3].pressed); i.super=!!(gp.buttons[0]&&gp.buttons[0].pressed);
  i.guard=!!(gp.buttons[4]&&gp.buttons[4].pressed)||!!(gp.buttons[5]&&gp.buttons[5].pressed);
  return i;
}
function mergedP1Pad(){ const a=mergedP1(); const p=padInput(); for(const k in a) a[k]=a[k]||p[k]; return a; }

function drawMannequin(f){
  const imgSet=images[f.def.id]||{};
  let st='idle';
  if(f.state==='ko') st='ko'; else if(f.attack) st=f.attack.kind; else if(f.state==='hit') st='hit';
  else if(f.y<FG_GROUND) st='jump'; else if(f.crouching) st='crouch'; else if(f.state==='walk') st='walk';
  const im=imgSet[st];
  ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.facing,1);
  if(im && im.width){ ctx.drawImage(im,-55,-170,110,170); ctx.restore(); return; }
  const c=f.def.color, ac=f.def.accent;
  ctx.lineCap='round';
  const crouch=f.crouching?26:0, ko=f.state==='ko';
  if(ko){ ctx.rotate(-Math.PI/2*0.9); ctx.translate(0,-10); }
  const hipY=-78+crouch, headY=-148+crouch;
  ctx.strokeStyle='#20242c'; ctx.lineWidth=17;
  // legs
  ctx.beginPath(); ctx.moveTo(0,hipY); ctx.lineTo(-20,0); ctx.moveTo(0,hipY); ctx.lineTo(22,0); ctx.stroke();
  // body suit
  ctx.strokeStyle=c; ctx.lineWidth=22; ctx.beginPath(); ctx.moveTo(0,hipY); ctx.lineTo(0,headY+22); ctx.stroke();
  // arms
  ctx.lineWidth=13; ctx.strokeStyle=c;
  let ax=26, ay=hipY-28;
  if(f.attack){ const t=f.stateTime, a=f.attack.def; const ext=t>=a.startup?46:16; ax=ext; ay=headY+34; if(f.attack.kind==='heavy'||f.attack.kind==='super'){ ay=headY+52; ax=ext+8; } }
  else if(f.blocking){ ax=18; ay=headY+40; }
  else if(f.state==='hit'){ ax=-22; ay=headY+30; }
  ctx.beginPath(); ctx.moveTo(0,headY+30); ctx.lineTo(ax,ay); ctx.moveTo(0,headY+30); ctx.lineTo(-18,hipY-14); ctx.stroke();
  // gloves
  ctx.fillStyle = f.attack && (f.attack.kind==='super') ? '#ffe94d' : '#f2f2f2';
  ctx.beginPath(); ctx.arc(ax,ay,10,0,7); ctx.fill();
  // head
  ctx.fillStyle='#e8c39e'; ctx.beginPath(); ctx.arc(0,headY,17,0,7); ctx.fill();
  ctx.fillStyle='#20242c'; ctx.beginPath(); ctx.arc(0,headY-7,17,Math.PI,0); ctx.fill();
  ctx.fillStyle=ac; ctx.fillRect(-17,headY-4,34,5);
  if(f.hitFlash>0){ ctx.globalAlpha=0.4; ctx.fillStyle='#fff'; ctx.fillRect(-40,-175,80,175); }
  ctx.restore();
}
function bar(x,y,w,ratio,color,flip){
  ctx.fillStyle='#111'; ctx.fillRect(x-2,y-2,w+4,18);
  ctx.fillStyle='#333a4a'; ctx.fillRect(x,y,w,14);
  ctx.fillStyle=color; const ww=w*Math.max(0,ratio); ctx.fillRect(flip?x+w-ww:x,y,ww,14);
}
function drawFight(){
  // background: simple city stage
  const g=ctx.createLinearGradient(0,0,0,FG_H); g.addColorStop(0,'#1b2340'); g.addColorStop(0.65,'#3a4a7a'); g.addColorStop(1,'#14161f');
  ctx.fillStyle=g; ctx.fillRect(0,0,FG_W,FG_H);
  ctx.fillStyle='#ffd34d'; ctx.beginPath(); ctx.arc(636,92,19,0,7); ctx.fill();
  ctx.fillStyle='#0d1020';
  const buildings=[[0,190,90,272],[110,150,120,312],[250,205,80,257],[700,170,110,292],[830,215,130,247],[560,225,90,237],[360,235,110,227]];
  for(const [x,y,w,h] of buildings) ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#ffe98a'; for(let i=0;i<40;i++){ ctx.fillRect((i*67)%940+8, 190+((i*53)%220), 6,8); }
  ctx.fillStyle='#2a2d38'; ctx.fillRect(0,FG_GROUND,FG_W,FG_H-FG_GROUND);
  ctx.fillStyle='#3d4152'; ctx.fillRect(0,FG_GROUND,FG_W,5);
  const sx=(Math.random()-0.5)*match.shake, sy=(Math.random()-0.5)*match.shake;
  ctx.save(); ctx.translate(sx,sy);
  for(const p of match.projectiles){ ctx.fillStyle='#7ee2ff'; ctx.beginPath(); ctx.arc(p.x,p.y,15,0,7); ctx.fill(); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(p.x,p.y,7,0,7); ctx.fill(); }
  for(const f of match.fighters) drawMannequin(f);
  for(const p of match.particles){ ctx.globalAlpha=Math.max(0,p.life/20); ctx.fillStyle=p.color; ctx.fillRect(p.x-3,p.y-3,6,6); }
  ctx.globalAlpha=1; ctx.restore();
  // HUD
  const [f1,f2]=match.fighters;
  bar(24,20,400,f1.hp/f1.maxHp,'#ffd83d',false); bar(FG_W-424,20,400,f2.hp/f2.maxHp,'#ffd83d',true);
  ctx.fillStyle='#fff'; ctx.font='bold 20px sans-serif'; ctx.textAlign='left'; ctx.fillText(f1.def.name,24,66);
  ctx.textAlign='right'; ctx.fillText(f2.def.name,FG_W-24,66);
  ctx.font='bold 15px sans-serif'; ctx.fillStyle='#ffb3ab'; ctx.textAlign='left'; ctx.fillText(f1.def.note||'',24,86);
  ctx.textAlign='right'; ctx.fillText(f2.def.note||'',FG_W-24,86);
  // timer
  ctx.fillStyle='#111'; ctx.fillRect(FG_W/2-36,12,72,52); ctx.strokeStyle='#fff'; ctx.strokeRect(FG_W/2-36,12,72,52);
  ctx.fillStyle='#fff'; ctx.font='bold 34px sans-serif'; ctx.textAlign='center'; ctx.fillText(String(Math.ceil(match.timerFrames/60)),FG_W/2,52);
  // win pips
  for(let i=0;i<2;i++){ ctx.fillStyle=i<match.wins[0]?'#ffd83d':'#444'; ctx.beginPath(); ctx.arc(34+i*22,104,7,0,7); ctx.fill(); }
  for(let i=0;i<2;i++){ ctx.fillStyle=i<match.wins[1]?'#ffd83d':'#444'; ctx.beginPath(); ctx.arc(FG_W-34-i*22,104,7,0,7); ctx.fill(); }
  // meters
  bar(24,FG_H-30,380,f1.meter/100, f1.meter>=100?'#ffe94d':'#39c2ff',false);
  bar(FG_W-404,FG_H-30,380,f2.meter/100, f2.meter>=100?'#ffe94d':'#39c2ff',true);
  ctx.fillStyle='#fff'; ctx.font='bold 13px sans-serif'; ctx.textAlign='left'; ctx.fillText('SUPER',24,FG_H-38); ctx.textAlign='right'; ctx.fillText('SUPER',FG_W-24,FG_H-38);
  ctx.textAlign='center';
  if(match.phase==='intro'){ ctx.font='bold 64px sans-serif'; ctx.fillStyle='#fff'; ctx.fillText(match.message,FG_W/2,240); }
  else if(match.message){ ctx.font='bold 60px sans-serif'; ctx.fillStyle= match.message==='K.O.'?'#ffdf4d':'#fff'; ctx.fillText(match.message,FG_W/2,240); }
  if(match.phase==='matchEnd'){ ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(0,0,FG_W,FG_H); ctx.fillStyle='#ffd83d'; ctx.font='bold 46px sans-serif'; ctx.fillText(match.fighters[match.matchWinner].def.name+' WINS',FG_W/2,250); ctx.fillStyle='#fff'; ctx.font='22px sans-serif'; ctx.fillText('Enter / タップ でキャラ選択へ',FG_W/2,300); }
  if(paused){ ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(0,0,FG_W,FG_H); ctx.fillStyle='#fff'; ctx.font='bold 44px sans-serif'; ctx.fillText('PAUSE',FG_W/2,270); }
}
function drawTitle(){
  ctx.fillStyle='#141828'; ctx.fillRect(0,0,FG_W,FG_H);
  ctx.fillStyle='#ffd83d'; ctx.font='bold 64px sans-serif'; ctx.textAlign='center'; ctx.fillText('STREET CLASH',FG_W/2,200);
  ctx.fillStyle='#fff'; ctx.font='24px sans-serif'; ctx.fillText('格闘ゲーム システム先行版',FG_W/2,250);
  ctx.font='19px sans-serif'; ctx.fillStyle='#c9d4ff'; ctx.fillText('キャラクター素材は後から差し替えできます',FG_W/2,292);
  ctx.fillStyle='#ffd83d'; ctx.font='bold 24px sans-serif'; ctx.fillText('Enter / タップ でスタート',FG_W/2,380);
}
function drawSelect(){
  ctx.fillStyle='#141828'; ctx.fillRect(0,0,FG_W,FG_H);
  ctx.fillStyle='#fff'; ctx.font='bold 34px sans-serif'; ctx.textAlign='center'; ctx.fillText('キャラクター選択',FG_W/2,80);
  ctx.font='19px sans-serif'; ctx.fillStyle='#c9d4ff';
  ctx.fillText(mode==='cpu'?'モード: CPU対戦（Mキーで2人対戦に切替）':'モード: 2人対戦（MキーでCPU対戦に切替）',FG_W/2,116);
  CHARACTERS.forEach((c,idx)=>{
    const x=240+idx*480, y=300;
    ctx.fillStyle='#232842'; ctx.fillRect(x-130,y-170,260,300);
    ctx.strokeStyle=(sel[0]===idx||sel[1]===idx)?'#ffd83d':'#556'; ctx.lineWidth=4; ctx.strokeRect(x-130,y-170,260,300);
    const fake={def:c,x,y:FG_GROUND,state:'idle',stateTime:0,attack:null,facing:1,vy:0,crouching:false,blocking:false,hitFlash:0};
    ctx.save(); ctx.translate(x-240+ (240),0); // draw at slot using temp transform trick below
    ctx.restore();
    // draw mannequin centered in slot
    ctx.save(); ctx.translate(0,0);
    const saveX=fake.x; fake.x=x; fake.y=y+120; drawMannequin(fake); fake.x=saveX;
    ctx.restore();
    ctx.fillStyle='#fff'; ctx.font='bold 22px sans-serif'; ctx.fillText(c.name,x,y+158);
    ctx.font='16px sans-serif'; ctx.fillStyle='#ffb3ab'; ctx.fillText('素材待ち',x,y+182);
  });
  ctx.fillStyle='#fff'; ctx.font='19px sans-serif';
  ctx.fillText(selCursor===0?'1Pを選んでください（←→/AD、Enterで決定）':'2Pを選んでください（←→/AD、Enterで対戦開始）',FG_W/2,528);
}
let last=0, acc=0;
function frame(ts){
  requestAnimationFrame(frame);
  if(!last) last=ts; let dt=ts-last; last=ts; if(dt>100) dt=100; acc+=dt;
  const stepMs=1000/60;
  while(acc>=stepMs){
    acc-=stepMs;
    if(screen==='fight' && !paused){
      if(match.phase==='matchEnd'){ /* stay */ stepMatch(match, emptyInput(), emptyInput()); if(match.phase==='matchEnd'){} }
      else {
        const in1=mergedP1Pad();
        const in2= mode==='cpu' ? cpuInput(match, match.fighters[1], match.fighters[0]) : keyInputP2();
        const slow = match.slowmo>0 ? 2 : 1;
        if(match.slowmo>0) match.slowmo--;
        if(match.time % slow === 0 || match.phase!=='roundEnd') stepMatch(match,in1,in2);
        else stepMatch(match, emptyInput(), emptyInput()); // particles still advance on slow frames via stepMatch roundEnd path
        if(match.phase==='matchEnd') screen='fight';
      }
    }
  }
  if(screen==='title') drawTitle();
  else if(screen==='select') drawSelect();
  else drawFight();
  if(screen==='fight' && match.phase==='matchEnd'){ /* drawn overlay in drawFight */ }
}
requestAnimationFrame(frame);
// expose for verification
window.__fg={ get match(){return match;}, startMatch, get screen(){return screen;}, setScreen(s){screen=s;} };
}
