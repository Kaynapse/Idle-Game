// Runtime (not saved): stages, enemy spawning, targeting, combat, mutations in action, death and stage clears.
'use strict';

// ================= RUNTIME (not saved) =================
const R={hpShow:1,hpTrail:1,hurtT:0,hero:{x:180,y:180,hp:1,atkCd:0,target:null,retarget:0,attacks:0,hits:0,blocks:0,fortT:0,immune:0,swing:0,face:0},
 enemies:[],fx:[],kills:0,spawnT:0,bossSpawned:false,clear:false,death:false};
function resetStage(){R.mom=0;R.momT=0;R.frenzy=0;R.enemies=[];R.kills=0;R.spawnT=0.6;R.bossSpawned=false;R.bossT=BOSS_TIME_S;R.timeUp=false;R.hero.target=null;R.hero.x=R.hero.y=ARENA/2;
 R.hero.hp=stats().hp;R.hpShow=R.hpTrail=1;}// every stage starts at full HP
function setIdx(i){S.chapter=Math.floor(i/STAGES_PER_CHAPTER)+1;S.stage=i%STAGES_PER_CHAPTER+1;resetStage();}

function edgePoint(){const side=Math.random()*4|0,p=20+Math.random()*(ARENA-40),m=14;return [[p,m],[ARENA-m,p],[p,ARENA-m],[m,p]][side];}
// Enemy roles (ENEMY_ROLES in config): each pack is one role, picked by weight among the roles unlocked at this stage.
function pickRole(){const i=stageIdx(),open=Object.keys(ENEMY_ROLES).filter(k=>ENEMY_ROLES[k].from<=i);
 let r=Math.random()*open.reduce((a,k)=>a+ENEMY_ROLES[k].w,0);for(const k of open)if((r-=ENEMY_ROLES[k].w)<0)return k;return open[0];}
const roleOf=e=>ENEMY_ROLES[e.role]||ENEMY_ROLES.grunt;
// Enemies arrive in packs from one spot, so they reach the hero bunched up. capLeft is free room in the on-screen cap (in slots).
function spawnPack(capLeft){const role=pickRole(),R0=ENEMY_ROLES[role],[px,py]=edgePoint(),spread=R0.pack[1]>4?50:36;
 const n=Math.min(Math.floor(capLeft/R0.slot+1e-9),R0.pack[0]+Math.floor(Math.random()*(R0.pack[1]-R0.pack[0]+1)));
 for(let k=0;k<n;k++)spawnEnemy(false,px+(Math.random()-0.5)*spread,py+(Math.random()-0.5)*spread,role);}
function spawnEnemy(boss,sx,sy,role='grunt'){const i=stageIdx(),[ex,ey]=edgePoint(),x=sx??ex,y=sy??ey,ro=ENEMY_ROLES[role];
 const hp=enemyHp(i)*(boss?14:ro.hp)*(0.9+Math.random()*0.2);
 R.enemies.push({x,y,r:boss?20:ro.r,hp,max:hp,dmg:enemyDmg(i)*(boss?3:ro.dmg),spd:boss?28:ro.spd[0]+Math.random()*(ro.spd[1]-ro.spd[0]),boss,role,
  atkCd:1,stun:0,sunder:0,bleed:0,bleedT:0,vx:0,vy:0,hue:boss?285:Math.random()*30,dead:false});}
// All enemy stuns go through here so role resistance (stunMul) applies everywhere.
function stunEnemy(e,s){e.stun=Math.max(e.stun,s*(e.boss?1:roleOf(e).stunMul??1));}

// Targeting: 1) enemies already within reach come first, so the hero never walks away from enemies hitting him;
// 2) among the candidates the weapon decides: greatsword prefers enemies with others close around them,
//    hammer prefers the toughest (bosses first); distance always counts so he doesn't cross the arena for a small gain.
const dist=e=>Math.hypot(e.x-R.hero.x,e.y-R.hero.y), inReach=(e,st)=>dist(e)<=st.range+e.r+4;
function pickTarget(st){const a=R.enemies.filter(e=>!e.dead);if(!a.length)return null;
 const near=a.filter(e=>inReach(e,st)),pool=near.length?near:a,blunt=S.equip.weapon.kind==='blunt';
 const top=Math.max(...pool.map(e=>e.max));let best=null,bs=-1e9;
 for(const e of pool){let s;
  if(blunt)s=(e.max/top)*100+(e.boss?100:0)-dist(e)*0.6;
  else{let n=0;for(const o of a)if(o!==e&&Math.hypot(o.x-e.x,o.y-e.y)<40)n++;s=n*25-dist(e)*0.6;}
  if(s>bs){bs=s;best=e;}}
 return best;}

// ================= COMBAT =================
function fxText(x,y,t,c,big){R.fx.push({k:'t',x,y,t,c,big,life:0.9});}
function fxRing(x,y,r,c){R.fx.push({k:'r',x,y,r,c,life:0.35});}
function hit(e,dmg,o={}){if(e.dead)return;
 if(e.sunder>0)dmg*=1.15;
 if(o.src!=='shield'&&act('greatsword','heavy')&&e.hp>e.max*0.5)dmg*=1.25;
 if(e.stun>0&&act('blunt','punish'))dmg*=1.6;
 const real=Math.min(dmg,e.hp);e.hp-=dmg;
 if(o.src!=='shield')addMastery(S.equip.weapon.kind,real/enemyHp(stageIdx())*4);
 if(!o.quiet)fxText(e.x,e.y-e.r,fmt(dmg),o.crit?'#ffd34d':'#fff',o.crit);
 if(e.hp<=0)kill(e,o);}
function aoe(x,y,rad,dmg,o){fxRing(x,y,rad,o.src==='shield'?'#6fb2ff':'#d8b25a');for(const e of R.enemies)if(!e.dead&&Math.hypot(e.x-x,e.y-y)<rad+e.r)hit(e,dmg,o);}
function attack(t,st){const h=R.hero;h.swing=0.18;h.attacks++;const wk=S.equip.weapon.kind;
 let dmg=st.dmg*(act('greatsword','frenzy')?1+0.02*R.frenzy:1);const crit=Math.random()<st.crit;if(crit)dmg*=st.critMult;
 const gb=act('greatsword','guardbreak')&&h.attacks%6===0;if(gb){dmg*=2;stunEnemy(t,0.5);}
 if(wk==='blunt'){h.hits++;if(act('blunt','crusher')&&h.hits%5===0)dmg*=3;}
 if(act('greatsword','exec')&&!t.boss&&t.hp/t.max<0.15)dmg=Math.max(dmg,t.hp+1);
 const tx=t.x,ty=t.y;hit(t,dmg,{crit});
 if(crit&&act('greatsword','bleed')&&!t.dead){t.bleed=dmg*0.6/3;t.bleedT=3;}
 if(wk==='blunt'&&!t.dead){
  if(act('blunt','sunder'))t.sunder=3;
  if(act('blunt','knock')&&!t.boss&&!roleOf(t).noKnock){const a=Math.atan2(t.y-h.y,t.x-h.x);t.vx+=Math.cos(a)*170;t.vy+=Math.sin(a)*170;}
  if(act('blunt','stun')&&Math.random()<0.2)stunEnemy(t,1);
  if(act('blunt','punish')&&h.hits%4===0)stunEnemy(t,0.5);}
 if(act('greatsword','cleave'))for(const e of R.enemies)if(e!==t&&!e.dead&&Math.hypot(e.x-tx,e.y-ty)<CLEAVE_R)hit(e,dmg*0.5,{});
 if(act('greatsword','whirl')&&h.attacks%10===0)aoe(h.x,h.y,90,st.dmg*1.5,{});}
function kill(e,o){e.dead=true;const i=stageIdx(),st=stats(),ro=roleOf(e);
 S.gold+=goldFor(i)*(e.boss?15:ro.loot)*st.goldM;addXp(xpFor(i)*(e.boss?10:ro.loot)*st.xpM);
 if(e.boss){const first=i>S.best,used=bossUsed(i);
  if(first||used<BOSS_DAILY){if(!first)S.bossDay.c[i]=used+1;dropItem(i,true);if(Math.random()<0.5)dropItem(i,true);}
  else if(Math.random()<DROP_CHANCE*2*st.dropM)dropItem(i,false);}// after the daily limit: 2x normal drop chance
 else if(Math.random()<DROP_CHANCE*ro.drop*st.dropM)dropItem(i,false);
 if(act('greatsword','lifeKill'))R.hero.hp=Math.min(st.hp,R.hero.hp+st.hp*0.03);
 if(act('greatsword','momentum')){R.mom=Math.min(5,R.mom+1);R.momT=4;}
 if(act('greatsword','frenzy'))R.frenzy=Math.min(15,R.frenzy+1);
 if(act('blunt','quake')&&o.src!=='quake')aoe(e.x,e.y,60,st.dmg*0.6,{src:'quake'});
 if(R.clear)return;
 if(isBoss()){if(e.boss)R.clear=true;}else if((R.kills+=ro.prog)>=KILLS_PER_STAGE)R.clear=true;}
function damageHero(e){const h=R.hero,st=stats();
 if(h.immune>0){fxText(h.x,h.y-16,'Immune','#7fd3ff');return;}
 if(Math.random()<st.block){addMastery('shield',e.dmg/enemyDmg(stageIdx())*4);fxText(h.x,h.y-16,'Block','#8fc1ff');
  if(act('shield','bash'))stunEnemy(e,1);
  if(act('shield','thorns'))hit(e,st.dmg*0.5,{src:'shield'});
  if(act('shield','bulwark')&&++h.blocks%5===0)aoe(h.x,h.y,90,st.dmg*2,{src:'shield'});
  return;}
 let dmg=e.dmg;
 if(act('greatsword','ironwill')&&R.enemies.filter(o=>!o.dead&&Math.hypot(o.x-h.x,o.y-h.y)<=st.range+o.r+4).length>=3)dmg*=0.8;
 h.hp-=dmg;R.hurtT=0.45;fxText(h.x,h.y-16,'-'+fmt(dmg),'#ff7b6e');
 if(h.hp>0&&h.hp<st.hp*0.3&&act('greatsword','secondwind')&&(R.swCd||0)<=0){h.hp+=st.hp*0.2;R.swCd=30;fxText(h.x,h.y-28,'Second Wind','#7fe08a',true);}
 if(h.hp<=0)R.death=true;}

function update(dt){const h=R.hero,st=stats();
 R.spawnT-=dt;
 if(isBoss()&&!R.bossSpawned){spawnEnemy(true);R.bossSpawned=true;R.bossT=BOSS_TIME_S;}
 // Boss timer runs on game time; when it hits 0 with the boss alive the attempt fails like a death.
 else if(R.bossSpawned&&!R.clear&&R.enemies.some(e=>e.boss&&!e.dead)&&(R.bossT-=dt)<=0){R.bossT=0;R.timeUp=true;}
 if(!R.enemies.length&&R.spawnT>0.8)R.spawnT=0.8;// arena empty: next pack comes quickly
 const cap=5+Math.min(S.chapter,5)-R.enemies.reduce((a,e)=>a+(e.boss?1:roleOf(e).slot),0);if(R.spawnT<=0&&cap>0){spawnPack(cap);R.spawnT=PACK_EVERY*(0.8+Math.random()*0.4);}
 h.hp=Math.min(st.hp,h.hp+st.hp*st.regen*dt);
 // HP bar animation: the red bar glides to the real value; the pale trail holds briefly after a hit, then drains to it
 {const pct=Math.max(0,h.hp/st.hp);R.hpShow+=(pct-R.hpShow)*Math.min(1,dt*14);R.hurtT-=dt;
  if(pct>=R.hpTrail)R.hpTrail=R.hpShow;else if(R.hurtT<=0)R.hpTrail=Math.max(R.hpShow,R.hpTrail-dt*0.9);}
 if(h.immune>0)h.immune-=dt;
 if(R.swCd>0)R.swCd-=dt;if(R.momT>0&&(R.momT-=dt)<=0)R.mom=0;
 if(act('shield','fortress')&&(h.fortT+=dt)>=20){h.fortT=0;h.immune=2;}
 // Commit to a target until it dies; switch early only if it drifted out of reach while another enemy is in reach.
 if(!h.target||h.target.dead){h.target=pickTarget(st);h.retarget=0.4;}
 else if((h.retarget-=dt)<=0){h.retarget=0.4;if(!inReach(h.target,st)){const c=pickTarget(st);if(c&&inReach(c,st))h.target=c;}}
 if(h.atkCd>0)h.atkCd-=dt;if(h.swing>0)h.swing-=dt;
 const t=h.target;
 if(t){const dx=t.x-h.x,dy=t.y-h.y,d=Math.hypot(dx,dy)||1,reach=st.range+t.r;h.face=Math.atan2(dy,dx);
  if(d>reach-4){const mv=Math.min(90*dt,d-reach+4);h.x+=dx/d*mv;h.y+=dy/d*mv;}
  if(d<=reach+2&&h.atkCd<=0){attack(t,st);h.atkCd=1/(st.aps*(1+0.03*(R.mom||0)));}}
 h.x=Math.max(HERO_R,Math.min(ARENA-HERO_R,h.x));h.y=Math.max(HERO_R,Math.min(ARENA-HERO_R,h.y));
 for(const e of R.enemies){if(e.dead)continue;
  if(e.sunder>0)e.sunder-=dt;
  if(e.bleedT>0){e.bleedT-=dt;hit(e,e.bleed*dt,{quiet:true});if(e.dead)continue;}
  e.x+=e.vx*dt;e.y+=e.vy*dt;const f=0.02**dt;e.vx*=f;e.vy*=f;
  e.moving=false;if(e.stun>0){e.stun-=dt;continue;}
  const dx=h.x-e.x,dy=h.y-e.y,d=Math.hypot(dx,dy)||1,md=e.r+HERO_R;
  if(d>md){e.x+=dx/d*e.spd*dt;e.y+=dy/d*e.spd*dt;e.moving=true;}
  if((e.atkCd-=dt)<=0&&d<=md+3){e.atkCd=e.boss?1.2:roleOf(e).atk;damageHero(e);}}
 const L=R.enemies;// keep enemies from stacking
 for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){const p=L[a],q=L[b],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,o=p.r+q.r-d;
  if(o>0){const k=o/d/2;p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k;}}
 for(const e of L){e.x=Math.max(e.r,Math.min(ARENA-e.r,e.x));e.y=Math.max(e.r,Math.min(ARENA-e.r,e.y));}
 R.enemies=L.filter(e=>!e.dead);
 for(const f of R.fx){f.life-=dt;if(f.k==='t')f.y-=28*dt;}R.fx=R.fx.filter(f=>f.life>0);
 // A death, or a boss that outlasted the timer (R.timeUp), fails the attempt. Same rules for both; a death on the same tick wins.
 if(R.death||(R.timeUp&&!R.clear)){const up=!R.death;R.death=R.timeUp=R.clear=false;const i=stageIdx(),lbl=j=>`${chap(j)+1}-${j%STAGES_PER_CHAPTER+1}`;
  if(up)toast(`Time's up! The chapter ${S.chapter} boss survived.`);
  if(i>S.best){const back=Math.max(0,i-1);if(!up)toast(`You fell at ${lbl(i)}. Back to ${lbl(back)}, farming until you push again.`);S.autoPush=false;setIdx(back);}
  else{if(!up)toast(`You fell at ${lbl(i)}. Restarting the stage.`);resetStage();}// already-cleared stage: no step back
  dirty();}
 else if(R.clear){R.clear=false;const i=stageIdx();S.best=Math.max(S.best,i);
  if(isBoss())toast(`Boss of chapter ${S.chapter} defeated!`);
  if(S.autoPush)setIdx(i+1);else resetStage();dirty();}}

