// HUD, Hero / Mastery / Gear panels, item comparison, toasts and modals.
'use strict';

// ================= UI =================
const $=id=>document.getElementById(id);
function fmt(n){if(n<1000)return n<10&&n%1?n.toFixed(1):String(Math.floor(n));const u=['K','M','B','T','Qa','Qi'];let i=-1;while(n>=1000&&i<u.length-1){n/=1000;i++;}return n.toFixed(n<10?2:n<100?1:0)+u[i];}
function toast(t){if(R.quiet)return;const box=$('toasts');while(box.children.length>=3)box.firstChild.remove();const d=document.createElement('div');d.className='toast';d.textContent=t;box.appendChild(d);setTimeout(()=>d.remove(),3000);}
function showModal(html){$('mcard').innerHTML=html;$('modal').classList.add('show');}
let tab='hero',isDirty=true;const dirty=()=>{isDirty=true;};
const itemName=it=>`${RAR[it.rar].n} ${KIND_NAME[it.kind]}`;
function itemStats(it){return it.kind==='shield'?`+${fmt(it.val)} HP · ${Math.round(it.block*100)}% block · iLvl ${it.ilvl}`
 :`${fmt(it.val*WEP[it.kind].mult)} dmg · ${WEP[it.kind].aps}/s${it.hp?` · +${fmt(it.hp)} HP · two-handed`:' · one-handed'} · iLvl ${it.ilvl}`;}
const affLine=it=>Object.keys(it.aff||{}).length?`<span class="aff">${Object.entries(it.aff).map(([k,v])=>affText(k,v)).join(' · ')}</span>`:'';
const isUpgrade=it=>compare(it).score>1.005;
function delta(it){const c=compare(it),part=(x,n)=>{const p=(x-1)*100;return Math.abs(p)<0.5?'':`<span class="${p>0?'up':'down'}">${p>0?'+':''}${p.toFixed(0)}% ${n}</span>`;};
 return [part(c.d,'DPS'),part(c.t,'toughness')].filter(Boolean).join(' · ')||'<span class="small">same</span>';}
function renderPanel(){const P=$('panel'),st=stats();
 if(tab==='hero'){
  P.innerHTML=`<h3 class="sec">Warrior</h3>
  <div class="row"><span class="k">Damage per hit</span><span class="v">${fmt(st.dmg)}</span></div>
  <div class="row"><span class="k">Attacks per second</span><span class="v">${st.aps.toFixed(2)}</span></div>
  <div class="row"><span class="k">Damage per second</span><span class="v">${fmt(st.dmg*st.aps)}</span></div>
  <div class="row"><span class="k">Max HP</span><span class="v">${fmt(st.hp)}</span></div>
  <div class="row"><span class="k">Block chance</span><span class="v">${st.two?'None (two-handed)':Math.round(st.block*100)+'%'}</span></div>
  <div class="row"><span class="k">Crit chance</span><span class="v">${Math.round(st.crit*100)}%</span></div>
  <div class="row"><span class="k">Crit damage</span><span class="v">×${st.critMult.toFixed(1)}</span></div>
  <div class="row"><span class="k">HP regen</span><span class="v">${(st.regen*100).toFixed(1)}% per second</span></div>
  ${st.goldM>1||st.xpM>1||st.dropM>1?`<div class="row"><span class="k">Gold / XP / drop bonus</span><span class="v">+${Math.round((st.goldM-1)*100)}% / +${Math.round((st.xpM-1)*100)}% / +${Math.round((st.dropM-1)*100)}%</span></div>`:''}
  <div class="row"><span class="k">Targeting</span><span class="v">${S.equip.weapon.kind==='blunt'?'Toughest enemy':'Densest group'}</span></div>
  <h3 class="sec">Training</h3>
  ${Object.entries(TRAIN).map(([k,t])=>{const l=S.training[k],mx=t.max&&l>=t.max;return `<div class="row"><span><b>${t.n} ${l}${t.max?`/${t.max}`:''}</b><br><span class="small">${t.d}</span></span>
   ${mx?'<span class="v">Max</span>':`<button class="btn sm" data-a="train" data-k="${k}" data-cost="${trainCost(k,l)}">${fmt(trainCost(k,l))} g</button>`}</div>`;}).join('')}
  <h3 class="sec">Progress</h3>
  <div class="row"><span class="k">Best stage cleared</span><span class="v">${S.best<0?'None':`${Math.floor(S.best/10)+1}-${S.best%10+1}`}</span></div>
  <div class="row"><span class="k">Offline farming</span><span class="v">Best stage · ${OFFLINE_EFF*100}% · ${OFFLINE_CAP_S/3600}h cap</span></div>
  <div class="row"><span class="small">Wipe all progress and start over.</span><button class="btn sm" data-a="wipe">Reset save</button></div>`;}
 else if(tab==='mastery'){
  P.innerHTML=`<p class="small" style="margin-top:0">Each path levels from how you fight. At each milestone pick 1 of 2 mutations (Greatsword has 6 milestones, other paths 3). Weapon mutations work while that weapon is equipped. Resetting picks is free.</p>`+
  Object.keys(PATHS).map(p=>{const m=S.mastery[p],on=p==='shield'?!twoHanded():S.equip.weapon.kind===p;
   return `<div class="path ${on?'act':''}"><div class="ph"><h3 style="font-size:15px">${PATHS[p].n} <span class="small">${on?'· active':'· inactive'}</span></h3><b style="color:var(--gold)">Mastery ${m.lvl}</b></div>
   <div class="small">${PATHS[p].g}</div><div class="bar" style="margin-top:6px"><i data-mbar="${p}"></i></div>
   ${msFor(p).map(ms=>{const pk=S.picks[p][ms],ok=m.lvl>=ms;
    return `<div class="ms"><span class="small">Mastery ${ms}${ok?'':' · locked'}</span><div class="choices">${MUT[p][ms].map(([id,n,d])=>
     `<button class="choice ${pk===id?'picked':pk?'lost':ok?'ready':''}" ${ok&&!pk?`data-a="pick" data-p="${p}" data-ms="${ms}" data-id="${id}"`:'disabled'}><b>${n}</b>${d}</button>`).join('')}</div></div>`;}).join('')}
   ${Object.keys(S.picks[p]).length?`<button class="btn sm" style="margin-top:8px" data-a="resetPicks" data-p="${p}">Reset picks (free)</button>`:''}</div>`;}).join('');}
 else{
  const F=R.bagFilter||'all',SO=R.bagSort||'best',sc=new Map(S.inv.map(it=>[it.id,compare(it).score]));
  const order=new Map(S.inv.map((it,i)=>[it.id,i]));
  const inv=S.inv.filter(it=>F==='all'||it.kind===F).sort((a,b)=>
   SO==='new'?order.get(b.id)-order.get(a.id):SO==='rarity'?b.rar-a.rar||b.ilvl-a.ilvl:SO==='ilvl'?b.ilvl-a.ilvl||b.rar-a.rar
   :sc.get(b.id)-sc.get(a.id));
  const ups=S.inv.filter(isUpgrade).length,two=twoHanded();
  P.innerHTML=`<h3 class="sec">Equipped</h3>${['weapon','shield'].map(sl=>{const it=S.equip[sl],off=sl==='shield'&&two;
   return `<div class="item" style="${off?'opacity:.45':''}"><div class="nm"><b style="color:${RAR[it.rar].c}">${itemName(it)}</b><span class="small">${itemStats(it)}${off?' · unused with a two-handed weapon':''}</span>${affLine(it)}</div></div>`;}).join('')}
  <div class="ph" style="margin-top:14px"><h3 class="sec" style="margin:0">Bag ${S.inv.length}/${INV_CAP}</h3><span class="small">${ups?`${ups} upgrade${ups>1?'s':''}`:''}</span></div>
  <div class="chips">${[['all','All'],['greatsword','Greatswords'],['blunt','Hammers'],['shield','Shields']].map(([k,n])=>
   `<button class="btn sm ${F===k?'on':''}" data-a="bagFilter" data-k="${k}">${n} ${k==='all'?S.inv.length:S.inv.filter(x=>x.kind===k).length}</button>`).join('')}</div>
  <div class="opts"><label class="small">Sort <select data-set="bagSort">${[['best','Upgrades first'],['new','Newest'],['rarity','Rarity'],['ilvl','Item level']].map(([k,n])=>`<option value="${k}" ${SO===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <label class="small">Auto-salvage <select data-set="autoSalv">${[['0','Off'],['1','Commons'],['2','Uncommon and below'],['3','Rare and below']].map(([k,n])=>`<option value="${k}" ${String(S.autoSalv)===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <button class="btn sm" data-a="salvCommon">Salvage commons</button></div>
  ${inv.length?inv.map(it=>`<div class="item"><div class="nm"><b style="color:${RAR[it.rar].c}">${itemName(it)}${isUpgrade(it)?' <span class="upb">▲ Upgrade</span>':''}</b><span class="small">${itemStats(it)}</span>${affLine(it)}<span class="small">${delta(it)}</span></div>
   <button class="btn sm" data-a="equip" data-id="${it.id}">Equip</button><button class="btn sm" data-a="salv" data-id="${it.id}">${fmt(salvageVal(it))} g</button></div>`).join('')
   :`<p class="small">${S.inv.length?'Nothing here with this filter.':'Your bag is empty. Gear drops from enemies on main stages; bosses drop more.'}</p>`}`;
  R.newItems=0;}
 isDirty=false;}
function updateHud(){const st=stats(),h=R.hero;
 $('lvl').textContent='Lv '+S.level;$('xpbar').style.width=(S.xp/xpNeed(S.level)*100)+'%';$('gold').textContent=fmt(S.gold)+' g';
 $('stagelbl').textContent=`Stage ${S.chapter}-${S.stage}${isBoss()?(stageIdx()>S.best?' · Boss':` · Boss loot ${Math.max(0,BOSS_DAILY-bossUsed(stageIdx()))}/${BOSS_DAILY}`):''}`;
 // Boss stages: big boss HP bar + timer over the arena instead of the stage bar
 const bs=isBoss();$('bossui').hidden=!bs;$('stwrap').hidden=bs;$('sttxt').hidden=bs;
 if(bs){const boss=R.enemies.find(e=>e.boss),hp=boss?Math.max(0,boss.hp):0,t=Math.ceil(R.bossT);
  $('bossbar').style.width=(boss?hp/boss.max*100:100)+'%';$('bosshp').textContent=boss?`${fmt(hp)} / ${fmt(boss.max)} HP`:'';
  $('bosstime').textContent=`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;$('bosstime').classList.toggle('urgent',R.bossT<10);}
 else{$('stbar').style.width=(R.kills/KILLS_PER_STAGE*100)+'%';$('sttxt').textContent=`${Math.floor(R.kills)}/${KILLS_PER_STAGE}`;}
 $('hpbar').style.width=R.hpShow*100+'%';$('hptrail').style.width=R.hpTrail*100+'%';$('hpwrap').classList.toggle('low',h.hp/st.hp<0.3);$('hptxt').textContent=`${fmt(Math.max(0,h.hp))} / ${fmt(st.hp)} HP`;
 $('push').classList.toggle('on',S.autoPush);$('push').textContent=S.autoPush?'Auto-push':'Farming';
 $('prev').disabled=stageIdx()===0;$('next').disabled=stageIdx()>=S.best+1;
 const pp=pendingPicks();$('mbadge').hidden=!pp;$('mbadge').textContent=pp;
 $('gbadge').hidden=!R.newItems||tab==='gear';$('gbadge').textContent=R.newItems;
 for(const b of document.querySelectorAll('[data-cost]'))b.disabled=S.gold<+b.dataset.cost;
 for(const b of document.querySelectorAll('[data-mbar]')){const m=S.mastery[b.dataset.mbar];b.style.width=(m.xp/mNeed(m.lvl)*100)+'%';}}

