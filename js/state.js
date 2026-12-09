// The saved game state (S), new games, save migrations, and hero stats.
'use strict';

// ================= STATE =================
const uid=()=>Math.random().toString(36).slice(2,10);
function makeItem(kind,ilvl,rar){const m=RAR[rar].m*(0.9+Math.random()*0.2);const it={id:uid(),kind,ilvl,rar,aff:rollAffixes(kind,rar),locked:rar===3};// Epics drop locked
 if(kind==='shield'){it.val=30*itemGrowth(ilvl)*m;it.block=0.10+0.02*rar;}else{it.val=10*itemGrowth(ilvl)*m;if(WEP[kind].twoHand)it.hp=30*itemGrowth(ilvl)*m*TWO_HAND_HP;}return it;}
function newState(){return{v:12,sound:true,volume:VOLUME_DEFAULT,fx:true,seenNotes:PATCH_NOTES[0][0],gold:0,level:1,xp:0,chapter:1,stage:1,best:-1,autoPush:true,training:{str:0,vit:0,haste:0,prec:0,fer:0},autoSalv:0,bagRows:0,
 mastery:{greatsword:{lvl:0,xp:0},shield:{lvl:0,xp:0},blunt:{lvl:0,xp:0}},picks:{greatsword:{},shield:{},blunt:{}},
 bossDay:{d:'',c:{}},equip:{weapon:makeItem('greatsword',0,0),shield:makeItem('shield',0,0)},inv:[makeItem('blunt',0,0)],lastSave:Date.now()};}
let S=loadGame();
function withDefaults(x){const d=newState();for(const k in d)if(x[k]===undefined)x[k]=d[k];
 if((x.v||1)<2){// v0.3.1 rebalance: recompute every item on the new growth curve (keeps item level and rarity)
  const fix=it=>{const m=RAR[it.rar].m;it.val=(it.kind==='shield'?30:10)*itemGrowth(it.ilvl)*m;};
  fix(x.equip.weapon);fix(x.equip.shield);x.inv.forEach(fix);x.v=2;}
 if(x.v<3){// v0.3.2: two-handed greatswords get their HP stat; new training stats start at 0
  const fix=it=>{if(it.kind==='greatsword'&&it.hp===undefined)it.hp=30*itemGrowth(it.ilvl)*RAR[it.rar].m*TWO_HAND_HP;};
  fix(x.equip.weapon);x.inv.forEach(fix);x.v=3;}
 if(x.v<4){// v0.3.4 rarity rework: existing items roll their affixes
  const fix=it=>{if(!it.aff)it.aff=rollAffixes(it.kind,it.rar);};fix(x.equip.weapon);fix(x.equip.shield);x.inv.forEach(fix);x.v=4;}
 if(x.v<5){// v0.3.8: extra stats re-rolled inside their item's rarity range (same stats, new values)
  const fix=it=>{for(const k in (it.aff||{}))if(AFF[k])it.aff[k]=affRoll(k,it.rar);};fix(x.equip.weapon);fix(x.equip.shield);x.inv.forEach(fix);x.v=5;}
 if(x.v<6){// v0.4.6 item lock: Epics start locked, everything else unlocked
  const fix=it=>{it.locked=it.rar===3;};fix(x.equip.weapon);fix(x.equip.shield);x.inv.forEach(fix);x.v=6;}
 if(x.v<7){// v0.4.9 new-item ring: everything you already own counts as seen
  const fix=it=>{delete it.fresh;};fix(x.equip.weapon);fix(x.equip.shield);x.inv.forEach(fix);x.v=7;}
 if(x.v<8){x.v=8;}// v0.4.9.1 What's new: seenNotes is filled in above (the current build counts as read)
 if(x.v<9){x.v=9;}// v0.4.9.2 bag expansion: bagRows is filled in above (older saves start with 0 extra rows)
 if(x.v<10){x.v=10;}// v0.4.91 sound setting: filled in above (on; there is no sound yet)
 if(x.v<11){x.sound=true;x.v=11;}// v0.4.92 real sound: everyone starts with it on at the default volume (filled in above)
 if(x.v<12){x.v=12;}// v0.4.99 Screen effects setting: filled in above (on)
 for(const k in d.training)if(x.training[k]===undefined)x.training[k]=0;
 return x;}
S=S?withDefaults(S):newState();
function adoptState(x){S=withDefaults(x);R.hero.hp=stats().hp;resetStage();applyOffline((Date.now()-S.lastSave)/1000);dirty();}

// Boss loot limit: first kill always full loot; then BOSS_DAILY boosted repeats per boss per day (resets at local midnight).
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
function bossUsed(i){if(S.bossDay.d!==today())S.bossDay={d:today(),c:{}};return S.bossDay.c[i]||0;}
const stageIdx=()=>(S.chapter-1)*STAGES_PER_CHAPTER+(S.stage-1);
const isBoss=()=>S.stage===STAGES_PER_CHAPTER;
const picked=(p,id)=>Object.values(S.picks[p]).includes(id);
// Shield mutations are always active; weapon mutations only with that weapon equipped
const act=(p,id)=>picked(p,id)&&(p==='shield'?!twoHanded():S.equip.weapon.kind===p);
// stats(eq) can evaluate any equipment set, which the Gear tab uses to compare items fairly (DPS and toughness).
function stats(eq=S.equip){const w=eq.weapon,wd=WEP[w.kind],sh=eq.shield,T=S.training,two=!!wd.twoHand;
 const a=(p,id)=>picked(p,id)&&(p==='shield'?!two:w.kind===p);
 const A={};for(const it of (two?[w]:[w,sh]))for(const k in (it.aff||{}))A[k]=(A[k]||0)+it.aff[k];const f=k=>A[k]||0;
 return{dmg:w.val*wd.mult*(1+0.05*(S.level-1))*(1+0.1*T.str)*(1+f('dmg')),
  aps:wd.aps*(a('greatsword','gsSpeed')?1.25:1)*(1+0.05*T.haste)*(1+f('aspd')),range:wd.range,two,
  hp:(100+(two?w.hp:sh.val))*(1+HERO_HP_PER_LVL*(S.level-1))*(1+0.1*T.vit)*(a('shield','shHp')?1.25:1)*(1+f('hp')),
  block:two?0:sh.block+(a('shield','shBlock')?0.10:0)+f('block'),crit:0.05+0.01*T.prec+f('crit'),critMult:2+0.1*T.fer+f('cdmg'),
  regen:0.02+f('regen'),goldM:1+f('gold'),xpM:1+f('xp'),dropM:1+f('drop')};}
const dpsOf=st=>st.dmg*st.aps*(1+Math.min(1,st.crit)*(st.critMult-1)), toughOf=st=>st.hp/(1-Math.min(st.block,0.75));
function compare(it){const slot=it.kind==='shield'?'shield':'weapon',s0=stats(),s1=stats({...S.equip,[slot]:it});
 const d=dpsOf(s1)/dpsOf(s0),t=toughOf(s1)/toughOf(s0);return{d,t,score:d*Math.sqrt(t)};}

