// HUD, Hero / Mastery / Gear panels, item comparison, toasts and modals.
'use strict';

// ================= UI =================
const $=id=>document.getElementById(id);
function fmt(n){if(n<1000)return n<10&&n%1?n.toFixed(1):String(Math.floor(n));const u=['K','M','B','T','Qa','Qi'];let i=-1;while(n>=1000&&i<u.length-1){n/=1000;i++;}return n.toFixed(n<10?2:n<100?1:0)+u[i];}
function toast(t){if(R.quiet)return;const box=$('toasts');while(box.children.length>=3)box.firstChild.remove();const d=document.createElement('div');d.className='toast';d.textContent=t;box.appendChild(d);setTimeout(()=>d.remove(),3000);}
function showModal(html){$('mcard').innerHTML=html;$('modal').classList.add('show');}
let tab='hero',isDirty=true;const dirty=()=>{isDirty=true;};
// Phones: a tab opens its menu as a sheet over the arena (the fight keeps running underneath, a slim combat strip
// stays on top); the same tab, ✕, a tap on the strip or a swipe down closes it. Wide screens: the menu is the right-hand panel.
const WIDE_MQ=matchMedia('(min-width:820px) and (min-aspect-ratio:1/1)');let panelOpen=false;
const panelShown=()=>panelOpen||WIDE_MQ.matches;
const TAB_TITLE={hero:'Hero',mastery:'Mastery',gear:'Gear'};
function showTabs(){const on=panelShown();$('app').classList.toggle('sheeton',panelOpen&&!WIDE_MQ.matches);$('sheettitle').textContent=TAB_TITLE[tab];
 for(const o of document.querySelectorAll('.tab[data-tab]'))o.classList.toggle('act',on&&o.dataset.tab===tab);dirty();}
function closeSheet(){if(!panelOpen)return;panelOpen=false;showTabs();}
// Combat strip: flashes when the hero falls (or a boss outlasts the timer) or the stage changes, so it's noticed from a menu.
let stripSeen='';
function updateStrip(st,bs){const h=R.hero,key=stageIdx()+'/'+(R.fails||0);
 if(key!==stripSeen){if(stripSeen&&panelOpen){const c=$('cstrip');c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash');}stripSeen=key;}
 if(!panelOpen)return;
 $('cst').textContent=`${S.chapter}-${S.stage}`;$('chpbar').style.width=R.hpShow*100+'%';$('chp').classList.toggle('low',h.hp/st.hp<0.3);
 $('chptxt').textContent=`${fmt(Math.max(0,h.hp))} / ${fmt(st.hp)}`;$('cprog').hidden=bs;$('cboss').hidden=!bs;$('ctime').hidden=!bs;
 if(bs){$('cbossbar').style.width=$('bossbar').style.width;$('ctime').textContent=$('bosstime').textContent;$('ctime').classList.toggle('urgent',R.bossT<10);}
 else $('cprog').textContent=$('sttxt').textContent;}
WIDE_MQ.addEventListener('change',showTabs);
const itemName=it=>`${RAR[it.rar].n} ${KIND_NAME[it.kind]}`;
function itemStats(it){return it.kind==='shield'?`+${fmt(it.val)} HP · ${Math.round(it.block*100)}% block · iLvl ${it.ilvl}`
 :`${fmt(it.val*WEP[it.kind].mult)} dmg · ${WEP[it.kind].aps}/s${it.hp?` · +${fmt(it.hp)} HP · two-handed`:' · one-handed'} · iLvl ${it.ilvl}`;}
const affLine=it=>Object.keys(it.aff||{}).length?`<span class="aff">${Object.entries(it.aff).map(([k,v])=>affText(k,v)).join(' · ')}</span>`:'';
const isUpgrade=it=>compare(it).score>1.005;
function delta(it){const c=compare(it),part=(x,n)=>{const p=(x-1)*100;return Math.abs(p)<0.5?'':`<span class="${p>0?'up':'down'}">${p>0?'+':''}${p.toFixed(0)}% ${n}</span>`;};
 return [part(c.d,'DPS'),part(c.t,'toughness')].filter(Boolean).join(' · ')||'<span class="small">same</span>';}
// Sub-tabs (chips at the top of a panel); which one is open per tab is remembered while the page is open (not saved).
const SUBS={hero:[['training','Training'],['stats','Stats']],mastery:Object.keys(PATHS).map(p=>[p,PATHS[p].n])};
const activePath=()=>S.equip.weapon.kind;
const subOf=t=>R.sub?.[t]||(t==='mastery'?activePath():SUBS[t]?.[0][0]);
const pathPending=p=>msFor(p).some(ms=>S.mastery[p].lvl>=ms&&!S.picks[p][ms]);
const segHtml=t=>`<div class="seg">${SUBS[t].map(([k,n])=>`<button class="${subOf(t)===k?'on':''}" data-a="sub" data-k="${k}">${n}${t==='mastery'&&pathPending(k)?'<i class="dot" aria-label="mutation to pick"></i>':''}${t==='hero'&&k==='training'?'<i class="dot gold" id="tdot" aria-label="upgrade affordable" hidden></i>':''}</button>`).join('')}</div>`;
// Training upgrade marker (runtime only): gold ▲ when a training is affordable that you haven't seen on the Training sub-tab.
// A training leaves "seen" once it stops being affordable, so it only comes back when one becomes newly affordable.
const affordableTrain=()=>Object.keys(TRAIN).filter(k=>!(TRAIN[k].max&&S.training[k]>=TRAIN[k].max)&&S.gold>=trainCost(k,S.training[k]));
function trainMarker(){const A=affordableTrain(),seen=new Set([...(R.trainSeen||[])].filter(k=>A.includes(k)));
 if(panelShown()&&tab==='hero'&&subOf('hero')==='training')A.forEach(k=>seen.add(k));R.trainSeen=seen;return A.some(k=>!seen.has(k));}
// Bulk salvage: everything in the bag that is not locked and not an upgrade. The modal remembers exactly which items it counted.
function askBulkSalvage(){const list=S.inv.filter(it=>!it.locked&&!isUpgrade(it)),gold=list.reduce((a,it)=>a+salvageVal(it),0);
 R.bulk={ids:list.map(it=>it.id),gold};
 showModal(list.length?`<h2>Salvage</h2><p>Salvage ${list.length} item${list.length>1?'s':''} for ${fmt(gold)} gold?</p><p class="small">Kept: locked items and upgrades (▲).</p>
  <div style="display:flex;gap:8px;margin-top:12px"><button class="btn gold" style="flex:1" data-a="bulkDo">Salvage</button><button class="btn" style="flex:1" data-a="closeModal">Cancel</button></div>`
  :`<h2>Salvage</h2><p>Nothing to salvage: every item is locked or an upgrade.</p><button class="btn gold" style="width:100%;margin-top:12px" data-a="closeModal">OK</button>`);}
const rowKV=(k,v)=>`<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`;
function renderPanel(){if(!panelShown()){isDirty=false;return;}const P=$('panel'),st=stats(),old=P.querySelector('.scroll');
 R.scrollPos=R.scrollPos||{};if(old&&R.panelKey)R.scrollPos[R.panelKey]=old.scrollTop;// keep each list's scroll position across redraws
 const sub=subOf(tab);let html='';
 if(tab==='hero'){html=segHtml('hero')+'<div class="scroll">'+(sub==='stats'?
  rowKV('Damage per hit',fmt(st.dmg))+rowKV('Attacks per second',st.aps.toFixed(2))+rowKV('Damage per second',fmt(st.dmg*st.aps))+rowKV('Max HP',fmt(st.hp))
  +rowKV('Block chance',st.two?'None (two-handed)':Math.round(st.block*100)+'%')+rowKV('Crit chance',Math.round(st.crit*100)+'%')+rowKV('Crit damage','×'+st.critMult.toFixed(1))
  +rowKV('HP regen',(st.regen*100).toFixed(1)+'% per second')
  +(st.goldM>1||st.xpM>1||st.dropM>1?rowKV('Gold / XP / drop bonus',`+${Math.round((st.goldM-1)*100)}% / +${Math.round((st.xpM-1)*100)}% / +${Math.round((st.dropM-1)*100)}%`):'')
  +rowKV('Targeting',S.equip.weapon.kind==='blunt'?'Toughest enemy':'Densest group')
  +rowKV('Best stage cleared',S.best<0?'None':`${Math.floor(S.best/10)+1}-${S.best%10+1}`)
  +rowKV('Offline farming',`Best stage · ${OFFLINE_EFF*100}% · ${OFFLINE_CAP_S/3600}h cap`)
  :Object.entries(TRAIN).map(([k,t])=>{const l=S.training[k],mx=t.max&&l>=t.max;return `<div class="row"><span><b>${t.n} ${l}${t.max?`/${t.max}`:''}</b><br><span class="small">${t.d}</span></span>
   ${mx?'<span class="v">Max</span>':`<button class="btn sm buy" data-a="train" data-k="${k}" data-cost="${trainCost(k,l)}" data-label="${fmt(trainCost(k,l))} g">${fmt(trainCost(k,l))} g</button>`}</div>`;}).join(''))+'</div>';}
 else if(tab==='mastery'){const p=sub,m=S.mastery[p],on=p==='shield'?!twoHanded():S.equip.weapon.kind===p;
  html=segHtml('mastery')+`<div class="scroll"><div class="ph"><span class="small">${PATHS[p].g} · ${on?'active':'inactive'}</span><b style="color:var(--gold);white-space:nowrap;flex:none">Mastery ${m.lvl}</b></div>
   <div class="bar" style="margin-top:6px"><i data-mbar="${p}"></i></div>
   ${msFor(p).map(ms=>{const pk=S.picks[p][ms],ok=m.lvl>=ms;
    return `<div class="ms"><span class="small">Mastery ${ms}${ok?'':' · locked'}</span><div class="choices">${MUT[p][ms].map(([id,n,d])=>
     `<button class="choice ${pk===id?'picked':pk?'lost':ok?'ready':''}" ${ok&&!pk?`data-a="pick" data-p="${p}" data-ms="${ms}" data-id="${id}"`:'disabled'}><b>${n}</b>${d}</button>`).join('')}</div></div>`;}).join('')}
   ${Object.keys(S.picks[p]).length?`<button class="btn sm" style="margin-top:8px" data-a="resetPicks" data-p="${p}">Reset picks (free)</button>`:''}
   <p class="small">Pick 1 of 2 mutations at each milestone. Weapon mutations work while that weapon is equipped.</p></div>`;}
 else{
  const F=R.bagFilter||'all',SO=R.bagSort||'best',sc=new Map(S.inv.map(it=>[it.id,compare(it).score]));
  const order=new Map(S.inv.map((it,i)=>[it.id,i]));
  const inv=S.inv.filter(it=>F==='all'||it.kind===F).sort((a,b)=>
   SO==='new'?order.get(b.id)-order.get(a.id):SO==='rarity'?b.rar-a.rar||b.ilvl-a.ilvl:SO==='ilvl'?b.ilvl-a.ilvl||b.rar-a.rar
   :sc.get(b.id)-sc.get(a.id));
  const ups=S.inv.filter(isUpgrade).length,two=twoHanded(),opt=(cur,list)=>list.map(([k,n])=>`<option value="${k}" ${String(cur)===k?'selected':''}>${n}</option>`).join('');
  html=`<div class="eq">${['weapon','shield'].map(sl=>{const it=S.equip[sl],off=sl==='shield'&&two,a=Object.entries(it.aff||{}).map(([k,v])=>affText(k,v)).join(' · ');
   return `<div style="${off?'opacity:.45':''}"><b style="color:${RAR[it.rar].c}">${it.locked?'🔒 ':''}${itemName(it)}</b> <span class="small">${off?'unused with a two-handed weapon':itemStats(it)}</span>${a&&!off?` <span class="aff" style="display:inline">${a}</span>`:''}</div>`;}).join('')}</div>
  <div class="scroll"><div class="bagctl">
   <select data-set="bagFilter" aria-label="Filter">${opt(F,[['all',`All ${S.inv.length}/${INV_CAP}`],...[['greatsword','Greatswords'],['blunt','Hammers'],['shield','Shields']].map(([k,n])=>[k,`${n} ${S.inv.filter(x=>x.kind===k).length}`])])}</select>
   <select data-set="bagSort" aria-label="Sort">${opt(SO,[['best','Upgrades first'],['new','Newest'],['rarity','Rarity'],['ilvl','Item level']])}</select>
   <div class="salvrow"><select data-set="autoSalv" aria-label="Auto-salvage new drops">${opt(S.autoSalv,[['0','Auto-salvage off'],['1','Auto: Common'],['2','Auto: ≤ Uncommon'],['3','Auto: ≤ Rare']])}</select>
   <button class="btn sm" data-a="bulkAsk">Salvage…</button></div></div>
  ${ups?`<p class="small" style="margin:0">${ups} upgrade${ups>1?'s':''} in your bag</p>`:''}
  ${inv.length?inv.map(it=>`<div class="item"><div class="nm"><b style="color:${RAR[it.rar].c}">${itemName(it)}${isUpgrade(it)?' <span class="upb">▲ Upgrade</span>':''}</b><span class="small">${itemStats(it)}</span>${affLine(it)}<span class="small">${delta(it)}</span></div>
   <div class="acts"><button class="btn sm" data-a="equip" data-id="${it.id}">Equip</button><button class="btn sm lockb" data-a="lock" data-id="${it.id}" aria-pressed="${!!it.locked}" aria-label="${it.locked?'Unlock':'Lock'}">${it.locked?'🔒':'🔓'}</button><button class="btn sm" data-a="salv" data-id="${it.id}" ${it.locked?'disabled':''}>${fmt(salvageVal(it))} g</button></div></div>`).join('')
   :`<p class="small">${S.inv.length?'Nothing here with this filter.':'Your bag is empty. Gear drops from enemies on main stages; bosses drop more.'}</p>`}</div>`;
  R.newItems=0;}
 P.innerHTML=html;R.panelKey=tab+'/'+sub;const sc=P.querySelector('.scroll');if(sc)sc.scrollTop=R.scrollPos[R.panelKey]||0;
 isDirty=false;}
function updateHud(){const st=stats(),h=R.hero;
 $('lvl').textContent='Lv '+S.level;$('xpbar').style.width=(S.xp/xpNeed(S.level)*100)+'%';$('gold').textContent=fmt(S.gold)+' g';
 // Boss stages: boss banner over the arena (name, purple HP bar, timer) and loot left instead of the stage bar
 const bs=isBoss(),i=stageIdx();$('stagelbl').textContent=`Stage ${S.chapter}-${S.stage}${bs?' · Boss':''}`;$('bossui').hidden=!bs;$('stwrap').hidden=bs;
 if(bs){const boss=R.enemies.find(e=>e.boss),hp=boss?Math.max(0,boss.hp):0,t=Math.ceil(R.bossT);
  $('sttxt').textContent=i>S.best?'First kill: full loot':`Full loot left: ${Math.max(0,BOSS_DAILY-bossUsed(i))}`;
  $('bossname').textContent='Warlord of Chapter '+S.chapter;
  $('bossbar').style.width=(boss?hp/boss.max*100:100)+'%';$('bosshp').textContent=boss?`${fmt(hp)} / ${fmt(boss.max)}`:'';
  $('bosstime').textContent=`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;$('bosstime').classList.toggle('urgent',R.bossT<10);}
 else{$('stbar').style.width=(R.kills/KILLS_PER_STAGE*100)+'%';$('sttxt').textContent=`${Math.floor(R.kills)}/${KILLS_PER_STAGE}`;}
 updateStrip(st,bs);$('hpbar').style.width=R.hpShow*100+'%';$('hptrail').style.width=R.hpTrail*100+'%';$('hpwrap').classList.toggle('low',h.hp/st.hp<0.3);$('hptxt').textContent=`${fmt(Math.max(0,h.hp))} / ${fmt(st.hp)} HP`;
 if($('push').classList.contains('on')!==S.autoPush||!$('push').innerHTML){$('push').classList.toggle('on',S.autoPush);$('push').innerHTML=S.autoPush?'AUTO<br>PUSH':'FARM-<br>ING';
  $('push').setAttribute('aria-label',S.autoPush?'Auto-push on':'Farming: repeats this stage');}
 $('prev').disabled=stageIdx()===0;$('next').disabled=stageIdx()>=S.best+1;
 const pp=pendingPicks();$('mbadge').hidden=!pp;$('mbadge').textContent=pp;
 $('gbadge').hidden=!R.newItems||(panelShown()&&tab==='gear');$('gbadge').textContent=R.newItems;
 const tm=trainMarker();$('hbadge').hidden=!tm;if($('tdot'))$('tdot').hidden=!tm;
 for(const b of document.querySelectorAll('[data-cost]')){const ok=S.gold>=+b.dataset.cost;b.disabled=!ok;b.classList.toggle('afford',ok);
  const t=(ok?'▲ ':'')+b.dataset.label;if(b.textContent!==t)b.textContent=t;}
 for(const b of document.querySelectorAll('[data-mbar]')){const m=S.mastery[b.dataset.mbar];b.style.width=(m.xp/mNeed(m.lvl)*100)+'%';}}

