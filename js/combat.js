// Runtime (not saved): stages, enemy spawning, targeting, combat, mutations in action, death and stage clears.
'use strict';

// ================= RUNTIME (not saved) =================
// The fight happens on the ground only: from a little below the horizon to the bottom edge. The hero starts each stage in the middle of it.
const GROUND_TOP=ARENA_GROUND.horizon+ARENA_GROUND.gap, GROUND_MID=(GROUND_TOP+ARENA_H)/2;
const R={hpShow:1,hpTrail:1,hurtT:0,hero:{x:ARENA_W/2,y:GROUND_MID,hp:1,atkCd:0,target:null,retarget:0,attacks:0,hits:0,blocks:0,fortT:0,immune:0,swing:0,face:0,moving:false,hitT:0,hitCd:0},
 enemies:[],dying:[],fx:[],loot:[],flash:0,kills:0,spawnT:0,bossSpawned:false,clear:false,death:false,newCh:0,dmgBy:{},dmgBase:0};
function resetStage(){R.mom=0;R.momT=0;R.frenzy=0;R.enemies=[];R.kills=0;R.spawnT=0.6;R.pending=null;R.waveWait=1;R.bossSpawned=false;R.bossT=BOSS_TIME_S;R.timeUp=false;R.hero.target=null;R.hero.x=ARENA_W/2;R.hero.y=GROUND_MID;
 R.hold=R.clear=R.death=false;if(R.intro)endIntro();// a stage end still waiting, or a boss's entrance, is dropped
 R.hero.hp=stats().hp;R.hpShow=R.hpTrail=1;}// every stage starts at full HP
function setIdx(i){S.chapter=Math.floor(i/STAGES_PER_CHAPTER)+1;S.stage=i%STAGES_PER_CHAPTER+1;resetStage();}

function edgePoint(side=Math.random()*4|0){const px=20+Math.random()*(ARENA_W-40),py=GROUND_TOP+20+Math.random()*(ARENA_H-GROUND_TOP-40),m=14;
 return [[px,GROUND_TOP+m],[ARENA_W-m,py],[px,ARENA_H-m],[m,py]][side%4];}
const rollN=([lo,hi])=>lo+Math.floor(Math.random()*(hi-lo+1));
// Weighted pick among the table entries unlocked at this stage (optionally limited to some keys).
function pickWeighted(T,keys=Object.keys(T)){const i=stageIdx(),open=keys.filter(k=>T[k].from<=i);
 let r=Math.random()*open.reduce((a,k)=>a+T[k].w,0);for(const k of open)if((r-=T[k].w)<0)return k;return open[0];}
// Enemy roles (ENEMY_ROLES in config): each pack is one role, picked by weight among the roles unlocked at this stage.
const pickRole=keys=>pickWeighted(ENEMY_ROLES,keys);
const roleOf=e=>ENEMY_ROLES[e.role]||ENEMY_ROLES.grunt;
const clampX=(v,r)=>Math.max(r,Math.min(ARENA_W-r,v)),clampY=(v,r)=>Math.max(GROUND_TOP+r,Math.min(ARENA_H-r,v));
// A pack: one role, from one edge point, so they reach the hero bunched up. Returns spawn spots [{x,y,role}].
function rollPack(side){const role=pickRole(),ro=ENEMY_ROLES[role],[px,py]=edgePoint(side),spread=ro.pack[1]>4?50:36;
 return Array.from({length:rollN(ro.pack)},()=>({x:px+(Math.random()-0.5)*spread,y:py+(Math.random()-0.5)*spread,role}));}
const slotsOf=spots=>spots.reduce((a,s)=>a+ENEMY_ROLES[s.role].slot,0);
// Spawn patterns (SPAWN_PATTERNS in config). capLeft is free room in the on-screen cap, in slots (swarmers take 0.5).
function rollWave(key){const P=SPAWN_PATTERNS[key],h=R.hero;
 if(key==='pincer'){const side=Math.random()*4|0;return [...rollPack(side),...rollPack(side+2)];}
 if(key==='ring'){const role=pickRole(P.roles),r=ENEMY_ROLES[role].r,n=rollN(P.count),a0=Math.random()*Math.PI*2;
  return Array.from({length:n},(_,k)=>{const a=a0+k/n*Math.PI*2;return{x:clampX(h.x+Math.cos(a)*P.radius,r),y:clampY(h.y+Math.sin(a)*P.radius,r),role,a};});}
 if(key==='burst'){const sw=ENEMY_ROLES[P.role].from<=stageIdx(),role=sw?P.role:P.alt.role,n=rollN(sw?P.count:P.alt.count);
  const cx=Math.random()<0.5?40:ARENA_W-40,cy=Math.random()<0.5?GROUND_TOP+40:ARENA_H-40,r=ENEMY_ROLES[role].r;
  return Array.from({length:n},()=>({x:clampX(cx+(Math.random()-0.5)*56,r),y:clampY(cy+(Math.random()-0.5)*56,r),role}));}
 return rollPack();}
function spawnWave(capLeft){let key=isBoss()?'pack':pickWeighted(SPAWN_PATTERNS),spots=rollWave(key);
 if(key!=='pack'&&slotsOf(spots)>capLeft+1e-9){key='pack';spots=rollPack();}// doesn't fit: normal pack instead
 if(key==='pack'){let room=capLeft;spots=spots.filter(s=>(room-=ENEMY_ROLES[s.role].slot)>=-1e-9);}// a pack shrinks to fit, as before
 if(isBoss())spots=spots.slice(0,Math.max(0,BOSS.adds-R.enemies.filter(e=>!e.boss).length));// boss fights: at most BOSS.adds others
 const P=SPAWN_PATTERNS[key];R.waveWait=P.wait;R.spawnT=PACK_EVERY*(0.8+Math.random()*0.4)*P.wait;R.lastWave=key;
 if(P.warn)R.pending={t:P.warn,key,spots};// red markers first, enemies after the warning
 else spots.forEach(placeSpot);}
const placeSpot=s=>spawnEnemy(false,s.x,s.y,s.role);
function spawnEnemy(boss,sx,sy,role='grunt'){const i=stageIdx(),[ex,ey]=edgePoint(),x=sx??ex,y=sy??ey,ro=ENEMY_ROLES[role];
 const hp=enemyHp(i)*(boss?BOSS.hp:ro.hp)*(0.9+Math.random()*0.2);
 R.enemies.push({x,y,r:boss?BOSS.r:ro.r,hp,max:hp,dmg:enemyDmg(i)*(boss?BOSS.dmg:ro.dmg),spd:boss?BOSS.spd:ro.spd[0]+Math.random()*(ro.spd[1]-ro.spd[0]),boss,role,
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
const dmgTxt=n=>fmt(n<10?Math.round(n*10)/10:n);// one decimal under 10, and only when it isn't .0
function fxText(x,y,t,c,big){const T=R.fx.filter(f=>f.k==='t'),N=GAME_FEEL.num,life=big?N.critLife:FX_TEXT_LIFE;
 x+=(fxRnd()*2-1)*N.dx;for(let k=0;k<N.steps&&T.some(f=>Math.hypot(f.x-x,f.y-y)<N.near);k++)y-=N.up;// not on top of another number
 if(T.length>=FX_TEXT_MAX)R.fx.splice(R.fx.indexOf(T[0]),1);// oldest number goes first
 R.fx.push({k:'t',x,y,t,c,big,life,max:life,v:N.v});}
function fxRing(x,y,r,c,wait=0){R.fx.push({k:'r',x,y,r,c,life:0.35+wait});}// wait = seconds until it shows
// Loot orb for a drop at (x,y): kept items end in a rarity-coloured burst on the hero, salvaged ones in "+X g" (see LOOT_FX)
const REDUCED_MQ=matchMedia('(prefers-reduced-motion: reduce)');
function lootFx(it,kept,x,y,n=0){const L=LOOT_FX,c=kept?RAR[it.rar].c:L.salvC;
 const end=()=>{play(kept?'loot'+it.rar:'coin');kept?fxRing(R.hero.x,R.hero.y,L.burstR,c):fxText(R.hero.x,R.hero.y-HERO_TXT_Y,`+${fmt(salvageVal(it))} g`,L.goldC);};
 if(REDUCED_MQ.matches){play(kept?'loot'+it.rar:'coin');fxRing(R.hero.x,R.hero.y,L.burstR,c);return;}// no flying or flash: just a ring on the hero
 if(kept&&it.rar===3){if(!calmFx())R.flash=L.flash;shake('epic');}
 if(R.loot.length>=L.max){end();return;}
 R.loot.push({x:x+n*L.offset,y,c,t:-n*L.stagger,hold:kept&&it.rar>=2?L.hold:0,end});}
// Damage counter, for the balance bot only: damage dealt per source (R.dmgBy) and what the main attacks alone would have dealt
// without mastery picks (R.dmgBase). Not measured yet: defensive combat picks (Iron Will, Second Wind, Fortress, Bash, Concussion).
// one = against a single enemy (a boss): without the area picks.
const AREA_SRC=['cleave','whirl','quake','bulwark'];
const combatMult=one=>R.dmgBase?Object.entries(R.dmgBy).reduce((a,[k,d])=>a+(one&&AREA_SRC.includes(k)?0:d),0)/R.dmgBase:1;
const shieldHit=o=>o.src==='thorns'||o.src==='bulwark';
function hit(e,dmg,o={}){if(e.dead)return;const src=o.src||'main';
 if(e.sunder>0)dmg*=1.15;
 if(!shieldHit(o)&&act('greatsword','heavy')&&e.hp>e.max*0.5)dmg*=1.25;
 if(e.stun>0&&act('blunt','punish'))dmg*=1.6;
 R.dmgBy[src]=(R.dmgBy[src]||0)+dmg;
 const real=Math.min(dmg,e.hp);e.hp-=dmg;e.flash=Math.max(e.flash||0,o.crit?HIT_FLASH.crit:HIT_FLASH.hit);e.flashCrit=!!(o.crit||e.flashCrit&&e.flash>HIT_FLASH.hit);
 if(!shieldHit(o))addMastery(S.equip.weapon.kind,real/enemyHp(stageIdx())*4);
 if(!o.quiet){fxText(e.x,e.y-e.r,dmgTxt(dmg),o.crit?FX_COL.crit:FX_COL.hit,o.crit);feelHit(e,o.crit);}
 if(e.hp<=0)kill(e,o);}
function aoe(x,y,rad,dmg,o){fxRing(x,y,rad,shieldHit(o)?'#6fb2ff':'#d8b25a');for(const e of R.enemies)if(!e.dead&&Math.hypot(e.x-x,e.y-y)<rad+e.r)hit(e,dmg,o);}
function attack(t,st){const h=R.hero;h.swing=SWING_S;h.attacks++;const wk=S.equip.weapon.kind;
 let dmg=st.dmg*(act('greatsword','frenzy')?1+0.02*R.frenzy:1);const crit=Math.random()<st.crit;if(crit)dmg*=st.critMult;
 const gb=act('greatsword','guardbreak')&&h.attacks%6===0;if(gb){dmg*=2;stunEnemy(t,0.5);}
 if(wk==='blunt'){h.hits++;if(act('blunt','crusher')&&h.hits%5===0)dmg*=3;}
 if(act('greatsword','exec')&&!t.boss&&t.hp/t.max<0.15)dmg=Math.max(dmg,t.hp+1);
 const tx=t.x,ty=t.y;play(crit?'crit':t.boss?'bossHit':'hit');
 {const s0=stats(S.equip,{mastery:true});R.dmgBase+=s0.dmg*(crit?s0.critMult:1)/(1+0.03*(R.mom||0));}// Momentum adds attacks, not damage: its extra ones are taken out
 hit(t,dmg,{crit,src:'main'});
 if(crit&&act('greatsword','bleed')&&!t.dead){t.bleed=dmg*0.6/3;t.bleedT=3;}
 if(wk==='blunt'&&!t.dead){
  if(act('blunt','sunder'))t.sunder=3;
  if(act('blunt','knock')&&!t.boss&&!roleOf(t).noKnock){const a=Math.atan2(t.y-h.y,t.x-h.x);t.vx+=Math.cos(a)*170;t.vy+=Math.sin(a)*170;}
  if(act('blunt','stun')&&Math.random()<0.2)stunEnemy(t,1);
  if(act('blunt','punish')&&h.hits%4===0)stunEnemy(t,0.5);}
 if(act('greatsword','cleave'))for(const e of R.enemies)if(e!==t&&!e.dead&&Math.hypot(e.x-tx,e.y-ty)<CLEAVE_R)hit(e,dmg*0.5,{src:'cleave'});
 if(act('greatsword','whirl')&&h.attacks%10===0)aoe(h.x,h.y,90,st.dmg*1.5,{src:'whirl'});}
function kill(e,o){e.dead=true;R.dying.push({e,ch:S.chapter,t:SPRITE_FX.fade});feelKill(e);play(e.boss?'bossDown':'kill');const i=stageIdx(),st=stats(),ro=roleOf(e);
 S.gold+=goldFor(i)*(e.boss?BOSS.gold:ro.loot)*st.goldM;addXp(xpFor(i)*(e.boss?BOSS.xp:ro.loot)*st.xpM);
 if(e.boss){const first=i>S.best,used=bossUsed(i);
  if(first||used<BOSS_DAILY){if(!first)S.bossDay.c[i]=used+1;dropItem(i,true,e.x,e.y);if(Math.random()<0.5)dropItem(i,true,e.x,e.y,1);}
  else if(Math.random()<DROP_CHANCE*2*st.dropM)dropItem(i,false,e.x,e.y);}// after the daily limit: 2x normal drop chance
 else if(Math.random()<DROP_CHANCE*ro.drop*st.dropM)dropItem(i,false,e.x,e.y);
 if(act('greatsword','lifeKill'))R.hero.hp=Math.min(st.hp,R.hero.hp+st.hp*0.03);
 if(act('greatsword','momentum')){R.mom=Math.min(5,R.mom+1);R.momT=4;}
 if(act('greatsword','frenzy'))R.frenzy=Math.min(15,R.frenzy+1);
 if(act('blunt','quake')&&o.src!=='quake')aoe(e.x,e.y,60,st.dmg*0.6,{src:'quake'});
 if(R.clear)return;
 if(isBoss()){if(e.boss)R.clear=true;}else if((R.kills+=ro.prog)>=KILLS_PER_STAGE)R.clear=true;}
function damageHero(e){const h=R.hero,st=stats();
 if(h.immune>0){fxText(h.x,h.y-HERO_TXT_Y,'Immune',FX_COL.guard);return;}
 if(Math.random()<st.block){play('block');addMastery('shield',e.dmg/enemyDmg(stageIdx())*4);fxText(h.x,h.y-HERO_TXT_Y,'Block',FX_COL.guard);feelBlock();
  if(act('shield','bash'))stunEnemy(e,1);
  if(act('shield','thorns'))hit(e,st.dmg*0.5,{src:'thorns'});
  if(act('shield','bulwark')&&++h.blocks%5===0)aoe(h.x,h.y,90,st.dmg*2,{src:'bulwark'});
  return;}
 let dmg=e.dmg;
 if(act('greatsword','ironwill')&&R.enemies.filter(o=>!o.dead&&Math.hypot(o.x-h.x,o.y-h.y)<=st.range+o.r+4).length>=3)dmg*=0.8;
 h.hp-=dmg;R.hurtT=0.45;feelHurt(e,dmg/st.hp);if(h.hitCd<=0){h.hitT=HERO_HIT_S;h.hitCd=SPRITE_FX.hitGap;}play('hurt');fxText(h.x,h.y-HERO_TXT_Y,'-'+dmgTxt(dmg),FX_COL.taken);
 if(h.hp>0&&h.hp<st.hp*0.3&&act('greatsword','secondwind')&&(R.swCd||0)<=0){h.hp+=st.hp*0.2;R.swCd=30;fxText(h.x,h.y-HERO_TXT_Y-10,'Second Wind',FX_COL.heal,true);}
 if(h.hp<=0)R.death=true;}

function update(dt){if(R.hold){R.hold=false;endStage();}const h=R.hero,st=stats();
 // A warned wave (ring/burst) appears when its markers run out; the next wave's timer only runs once it's on the field.
 if(R.pending){if((R.pending.t-=dt)<=0){R.pending.spots.forEach(placeSpot);R.pending=null;}}else R.spawnT-=dt;
 if(isBoss()&&!R.bossSpawned){spawnEnemy(true);R.bossSpawned=true;R.bossT=BOSS_TIME_S;bossArrives(R.enemies[R.enemies.length-1]);}
 // Boss timer runs on game time; when it hits 0 with the boss alive the attempt fails like a death.
 else if(R.bossSpawned&&!R.clear&&R.enemies.some(e=>e.boss&&!e.dead)&&(R.bossT-=dt)<=0){R.bossT=0;R.timeUp=true;}
 if(R.enemies.length<=WAVE_LOW_N&&!R.pending&&R.spawnT>EMPTY_WAVE_S*R.waveWait)R.spawnT=EMPTY_WAVE_S*R.waveWait;// few left: next wave comes quickly, so waves overlap
 const cap=5+Math.min(S.chapter,5)-R.enemies.reduce((a,e)=>a+(e.boss?1:roleOf(e).slot),0);if(R.spawnT<=0&&!R.pending&&cap>0)spawnWave(cap);
 h.hp=Math.min(st.hp,h.hp+st.hp*st.regen*dt);
 // HP bar animation: the red bar glides to the real value; the pale trail holds briefly after a hit, then drains to it
 {const pct=Math.max(0,h.hp/st.hp);R.hpShow+=(pct-R.hpShow)*Math.min(1,dt*14);R.hurtT-=dt;
  if(pct>=R.hpTrail)R.hpTrail=R.hpShow;else if(R.hurtT<=0)R.hpTrail=Math.max(R.hpShow,R.hpTrail-dt*0.9);}
 if(h.immune>0)h.immune-=dt;
 h.hitT-=dt;h.hitCd-=dt;// flinch timers (looks only)
 if(R.swCd>0)R.swCd-=dt;if(R.momT>0&&(R.momT-=dt)<=0)R.mom=0;
 if(act('shield','fortress')&&(h.fortT+=dt)>=20){h.fortT=0;h.immune=2;}
 // Commit to a target until it dies; switch early only if it drifted out of reach while another enemy is in reach.
 if(!h.target||h.target.dead){h.target=pickTarget(st);h.retarget=0.4;}
 else if((h.retarget-=dt)<=0){h.retarget=0.4;if(!inReach(h.target,st)){const c=pickTarget(st);if(c&&inReach(c,st))h.target=c;}}
 if(h.atkCd>0)h.atkCd-=dt;if(h.swing>0)h.swing-=dt;
 const t=h.target;h.moving=false;
 if(t){const dx=t.x-h.x,dy=t.y-h.y,d=Math.hypot(dx,dy)||1,reach=st.range+t.r;h.face=Math.atan2(dy,dx);
  if(d>reach-4){const mv=Math.min(90*dt,d-reach+4);h.x+=dx/d*mv;h.y+=dy/d*mv;h.moving=true;}
  if(d<=reach+2&&h.atkCd<=0){attack(t,st);h.atkCd=1/(st.aps*(1+0.03*(R.mom||0)));}}
 h.x=clampX(h.x,HERO_R);h.y=clampY(h.y,HERO_R);
 for(const e of R.enemies){if(e.dead)continue;
  if(e.sunder>0)e.sunder-=dt;
  if(e.flash>0)e.flash-=dt;
  if(e.bleedT>0){e.bleedT-=dt;hit(e,e.bleed*dt,{quiet:true,src:'bleed'});if(e.dead)continue;}
  e.x+=e.vx*dt;e.y+=e.vy*dt;const f=0.02**dt;e.vx*=f;e.vy*=f;
  e.moving=false;if(e.stun>0){e.stun-=dt;continue;}
  const dx=h.x-e.x,dy=h.y-e.y,d=Math.hypot(dx,dy)||1,md=e.r+HERO_R;
  if(d>md){e.x+=dx/d*e.spd*dt;e.y+=dy/d*e.spd*dt;e.moving=true;}
  if((e.atkCd-=dt)<=0&&d<=md+3){e.atkCd=e.boss?BOSS.atk:roleOf(e).atk;damageHero(e);}}
 const L=R.enemies;// keep enemies from stacking
 for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){const p=L[a],q=L[b],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,o=p.r+q.r-d;
  if(o>0){const k=o/d/2;p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k;}}
 for(const e of L){e.x=clampX(e.x,e.r);e.y=clampY(e.y,e.r);}
 R.enemies=L.filter(e=>!e.dead);
 stepFx(dt);
 // After a boss kill the stage ends once the freeze is over (see feelKill), so the kill is seen in its own arena; the clear counts right away.
 if(R.hold){if(!R.death){cleared(stageIdx());return;}R.hold=false;}
 endStage();}
// Stage i is beaten: remember the best one; a new chapter just opened gets its banner on arrival (see feel.js)
function cleared(i){if(i<=S.best)return;S.best=i;if((i+1)%STAGES_PER_CHAPTER===0)R.newCh=chap(i)+2;}
// How the stage ends, if it does: checked after every tick.
function endStage(){
 // A death, or a boss that outlasted the timer (R.timeUp), fails the attempt. Same rules for both; a death on the same tick wins.
 if(R.death||(R.timeUp&&!R.clear)){const up=!R.death;play('fall');R.fails=(R.fails||0)+1;R.death=R.timeUp=R.clear=false;const i=stageIdx();
  if(up)toast(`Time's up! The ${chapterLabel(S.chapter)} boss survived.`);
  if(i>S.best){const back=Math.max(0,i-1);if(!up)toast(`You fell at ${stageLabel(i)}. Back to ${stageLabel(back)}, farming until you push again.`);S.autoPush=false;setIdx(back);}
  else{if(!up)toast(`You fell at ${stageLabel(i)}. Restarting the stage.`);resetStage();}// already-cleared stage: no step back
  dirty();}
 else if(R.clear){R.clear=false;const i=stageIdx();cleared(i);if(!isBoss())play('clear');// the boss has its own sound on the kill
  if(isBoss())toast(`${chapterLabel(S.chapter)} boss defeated!`);
  if(S.autoPush)setIdx(i+1);else resetStage();dirty();}}

