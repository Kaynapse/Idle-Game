// XP, mastery, item drops and offline progress.
'use strict';

// ================= PROGRESSION =================
function addXp(a){S.xp+=a;const l0=S.level;while(S.xp>=xpNeed(S.level)){S.xp-=xpNeed(S.level);S.level++;toast(`Player level ${S.level}`);dirty();}if(S.level>l0)play('levelUp');}
function addMastery(p,a){const m=S.mastery[p];m.xp+=a;
 while(m.xp>=mNeed(m.lvl)){m.xp-=mNeed(m.lvl);m.lvl++;
  if(msFor(p).includes(m.lvl))toast(`${PATHS[p].n} mastery ${m.lvl}: choose a mutation!`);dirty();}}
function pendingPicks(){let n=0;for(const p in PATHS)for(const ms of msFor(p))if(S.mastery[p].lvl>=ms&&!S.picks[p][ms])n++;return n;}
function rollRarity(luck){let best=0;for(let k=0;k<(luck?2:1);k++){let r=Math.random()*100,acc=0;
 for(let j=0;j<RAR.length;j++){acc+=RAR[j].w;if(r<acc){best=Math.max(best,j);break;}}}return best;}
const salvageVal=it=>5*itemGrowth(it.ilvl)*RAR[it.rar].m;
// Auto-salvage (Rare and below at most) and a full bag turn drops into gold; an Epic always goes into the bag, even past the cap.
function giveItem(it){if(it.rar<S.autoSalv||(S.inv.length>=invCap()&&it.rar<3)){S.gold+=salvageVal(it);return false;}it.fresh=true;S.inv.push(it);return true;}// fresh = new, until its card is opened
function dropItem(i,boss,x,y,n){const kinds=['greatsword','blunt','shield'],it=makeItem(kinds[Math.random()*3|0],i,rollRarity(boss));
 const kept=giveItem(it);if(kept&&it.rar>=2)toast(' found!',true,`${RAR[it.rar].n} ${KIND_NAME[it.kind]}`,RAR[it.rar].t);lootFx(it,kept,x,y,n);if(panelShown()&&tab==='gear')dirty();}

// ================= OFFLINE =================
function applyOffline(sec){sec=Math.min(sec,OFFLINE_CAP_S);if(sec<60)return;
 const i=Math.max(0,S.best),st=stats(),dps=st.dmg*st.aps*(1+st.crit*(st.critMult-1))*OFFLINE_EFF;
 const threat=Math.floor(Math.min(dps/enemyHp(i),OFFLINE_MAX_TPS)*sec);if(threat<1)return;// each threat pays what one grunt does
 const g=threat*goldFor(i)*st.goldM,lv0=S.level,wk=S.equip.weapon.kind,m0={...Object.fromEntries(Object.keys(PATHS).map(p=>[p,S.mastery[p].lvl]))};
 R.quiet=true;S.gold+=g;addXp(threat*xpFor(i)*st.xpM);addMastery(wk,threat*4);if(!twoHanded())addMastery('shield',threat*0.5);
 const kept=RAR.map(()=>0);let salv=0,salvG=0;const n=Math.min(Math.round(threat*DROP_CHANCE*st.dropM),60);
 for(let k=0;k<n;k++){const it=makeItem(['greatsword','blunt','shield'][Math.random()*3|0],i,rollRarity(false));if(giveItem(it))kept[it.rar]++;else{salv++;salvG+=salvageVal(it);}}
 R.quiet=false;const h=Math.floor(sec/3600),mn=Math.floor(sec%3600/60),mg=p=>S.mastery[p].lvl-m0[p];
 const tile=(v,l,c='')=>`<div class="stile plain${c}"><span class="sv">${v}</span><span class="sl">${l}</span></div>`;
 const chips=kept.map((c,r)=>c?`<span class="rchip" style="--rc:${RAR[r].c};color:${RAR[r].t}">${c} ${RAR[r].n}</span>`:'').reverse().join('')
  +(salv?`<span class="rchip">${salv} salvaged · +${fmt(salvG)} g</span>`:'');
 showModal(`<div class="offh"><p class="sgrp">While you were away</p><h2 class="offt">${h}h ${mn}m</h2>
   <p class="small">Farming ${stageLabel(i)} at ${OFFLINE_EFF*100}%${sec>=OFFLINE_CAP_S?` · ${OFFLINE_CAP_S/3600}h cap reached`:''}</p></div>
  <div class="sgrid">${tile('+'+fmt(g),'Gold',' gold')}${tile('+'+(S.level-lv0),`Levels (now ${S.level})`)}${tile(fmt(threat),'Enemies defeated')}
   ${tile('+'+mg(wk),`${PATHS[wk].n} mastery (now ${S.mastery[wk].lvl})${wk!=='shield'&&mg('shield')?` · Shield +${mg('shield')}`:''}`)}</div>
  <div class="offitems"><p class="sgrp">Items found · ${n}</p>${n?`<div class="rchips">${chips}</div>`:''}</div>
  <button class="btn gold collect" data-a="closeModal">Collect</button>`,'scard offline','var(--gold)');
 R.hero.hp=stats().hp;resetStage();dirty();}

