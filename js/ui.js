// HUD, Hero / Mastery / Gear panels, item comparison, toasts and modals.
'use strict';

// ================= UI =================
const $=id=>document.getElementById(id);
function fmt(n){if(n<1000)return n<10&&n%1?n.toFixed(1):String(Math.floor(n));const u=['K','M','B','T','Qa','Qi'];let i=-1;while(n>=1000&&i<u.length-1){n/=1000;i++;}return n.toFixed(n<10?2:n<100?1:0)+u[i];}
const bagLabel=()=>`+${BAG.row} slots · ${fmt(bagCost()).replace(/(\.\d*?)0+(?=[A-Z])/,'$1').replace(/\.(?=[A-Z])/,'')} g`;// 8.00K -> 8K
function toast(t,top,name,nc){if(R.quiet)return;const box=$(top?'ltoasts':'toasts');while(box.children.length>=3)box.firstChild.remove();const d=document.createElement('div');d.className='toast'+(top?' prize':'');if(top&&nc)d.style.setProperty('--rr',nc);
 if(name){const b=document.createElement('b');b.textContent=name;b.style.color=nc;d.append(b,t);}else d.textContent=t;box.appendChild(d);setTimeout(()=>d.remove(),3000);if(top)placeTopToasts();}
// Item-found toasts sit at the top of the arena: under the boss banner when one shows, or under the combat strip (HP) when the menu sheet covers the arena
function placeTopToasts(){const box=$('ltoasts');if(!box.firstChild)return;const sheet=panelOpen&&!WIDE_MQ.matches,ref=$(sheet?'cstrip':'frame').getBoundingClientRect();
 const top=sheet?ref.bottom:$('bossui').hidden?ref.top:$('bossui').getBoundingClientRect().bottom;
 box.style.top=top+6+'px';box.style.left=ref.left+8+'px';box.style.width=ref.width-(sheet?16:72)+'px';}// clear of the MAP button
// prize = the edge and glow colour of a reward moment (a rarity colour, or gold); plain cyan edge without it
function showModal(html,cls='',prize=''){const c=$('mcard'),w=c.parentNode;c.className='card '+cls;w.className='mwrap'+(prize?' prize':'');w.style.cssText=prize?'--rr:'+prize:'';c.innerHTML=html;R.card=null;$('modal').classList.add('show');}
let tab='hero',isDirty=true;const dirty=()=>{isDirty=true;};
// Phones: a tab opens its menu as a sheet over the arena (the fight keeps running underneath, a slim combat strip
// stays on top); the same tab, ✕, a tap on the strip or a swipe down closes it. Wide screens: the menu is the right-hand panel.
const WIDE_MQ=matchMedia('(min-width:820px) and (min-aspect-ratio:1/1)');let panelOpen=false;
const panelShown=()=>panelOpen||WIDE_MQ.matches;
const TAB_TITLE={hero:'Hero',mastery:'Mastery',gear:'Equipment'};
const gearTitle=()=>R.salv?'Salvage':R.gearView==='stats'?'Stats':TAB_TITLE.gear;
function showTabs(){const on=panelShown();$('app').classList.toggle('sheeton',panelOpen&&!WIDE_MQ.matches);if(!(on&&tab==='gear'))R.salv=R.gearView=null;
 $('sheettitle').textContent=tab==='gear'?gearTitle():TAB_TITLE[tab];
 for(const o of document.querySelectorAll('.tab[data-tab]'))o.classList.toggle('act',on&&o.dataset.tab===tab);dirty();}
function closeSheet(){if(!panelOpen)return;panelOpen=false;showTabs();}
// Combat strip: flashes when the hero falls (or a boss outlasts the timer) or the stage changes, so it's noticed from a menu.
let stripSeen='';
function updateStrip(st,bs){const h=R.hero,key=stageIdx()+'/'+(R.fails||0);
 if(key!==stripSeen){if(stripSeen&&panelOpen){const c=$('cstrip');c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash');}stripSeen=key;}
 if(!panelOpen)return;$('cstrip').classList.toggle('boss',bs);
 $('cst').textContent=stageLabel(stageIdx());$('chpbar').style.width=R.hpShow*100+'%';$('chp').classList.toggle('low',h.hp/st.hp<0.3);
 $('chptxt').textContent=`${fmt(Math.max(0,h.hp))} / ${fmt(st.hp)}`;$('cprog').hidden=bs;$('cboss').hidden=!bs;$('ctime').hidden=!bs;
 if(bs){$('cbossbar').style.width=$('bossbar').style.width;$('ctime').textContent=$('bosstime').textContent;$('ctime').classList.toggle('urgent',fightLeft()<urgentAt());}
 else $('cprog').textContent=$('sttxt').textContent;}
// Seconds left on the boss's or the champion's timer, and when it turns red (the last 10 s of a boss, 5 s of a champion)
const fightLeft=()=>isBoss()?R.bossT:R.champ?.e?R.champT:0, urgentAt=()=>isBoss()?10:5;
// The stage meter flashes when an elite dies
function flashMeter(){const b=$('stwrap');b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash');}
WIDE_MQ.addEventListener('change',showTabs);
const itemName=it=>`${RAR[it.rar].n} ${KIND_NAME[it.kind]}`;
const findItem=id=>S.inv.find(x=>x.id===id)||Object.values(S.equip).find(x=>x?.id===id);
const isEquipped=it=>Object.values(S.equip).includes(it);
// Upgrades in the bag (▲), recomputed only when the bag, equipment, level, training or picks change.
let upKey='',upIds=new Set();
function upgrades(){const k=S.inv.map(i=>i.id).join()+'|'+SLOTS.map(s=>S.equip[s.id]?.id).join()+'|'+S.level+JSON.stringify(S.training)+JSON.stringify(S.picks);
 if(k!==upKey){upKey=k;upIds=new Set(S.inv.filter(it=>compare(it).score>UPGRADE_MIN).map(it=>it.id));}return upIds;}
const isUpgrade=it=>upgrades().has(it.id);
// What gear adds: "base" is the hero with starter gear (same weapon type, Common, iLvl 0, no bonus lines, the 4 other slots empty); gear is the rest.
const baseEquip=()=>starterEquip(S.equip.weapon.kind);
// Chrome icons: thin lines in the colour of the text (index.html draws its own in the same style)
const SVG_LINE='viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"';
const UI_ICON={x:'<path d="M6 6l12 12M18 6L6 18"/>',right:'<path d="M9 5l7 7-7 7"/>',left:'<path d="M15 5l-7 7 7 7"/>',sort:'<path d="M8 4v15M4.5 15.5L8 19l3.5-3.5M16 20V5M12.5 8.5L16 5l3.5 3.5"/>'};
const lineIcon=(inner,s=18)=>`<svg width="${s}" height="${s}" ${SVG_LINE}>${inner}</svg>`,uiIcon=k=>lineIcon(UI_ICON[k]);
// Content icons (items, mutations): filled shapes in currentColor with a dark outline from the outer <svg>.
const SVG_OUT='viewBox="0 0 24 24" fill="none" stroke="#14101e" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"';
const ICON={greatsword:'<path d="M14.5 3H21v6.5L9.5 21 3 14.5z" fill="currentColor"/><path d="M8 13l3 3"/>',
 blunt:'<path d="M12.5 10L4 20.5" stroke-width="5.4"/><path d="M12.5 10L4 20.5" stroke="currentColor" stroke-width="2.6"/><rect x="9" y="2.5" width="12.5" height="8" rx="1.8" fill="currentColor"/>',
 shield:'<path d="M12 2.5l8.5 3.2v6.1c0 5.3-3.7 8.5-8.5 9.7-4.8-1.2-8.5-4.4-8.5-9.7V5.7z" fill="currentColor"/>',
 armour:'<path d="M8 3l4 2 4-2 5 3-2 5-2-1v11H7V10l-2 1-2-5z" fill="currentColor"/>',
 helmet:'<path d="M4 15a8 8 0 0 1 16 0v5h-5v-5h-6v5H4z" fill="currentColor"/>',
 boots:'<path d="M7 3h7v10l7 3v5H5V13z" fill="currentColor"/>',
 ring:'<circle cx="12" cy="14.5" r="6" stroke="currentColor" stroke-width="3"/><path d="M9 6l3-3.5L15 6l-3 2.5z" fill="currentColor"/>'};
// Item icons are pixel art (32×32, shown at whole multiples); a kind without one, or one that failed to load, keeps the drawn icon.
const svgIcon=(k,s=30)=>`<svg width="${s}" height="${s}" ${SVG_OUT}>${ICON[k]}</svg>`;
const icon=(k,s=32)=>{const f=iconFile(k);return f?`<img class="pxi" src="${SPRITE_DIR+f}" width="${s}" height="${s}" alt="" draggable="false">`:svgIcon(k,s);};
// Padlock: closed = locked, open shackle = unlocked
const lockSvg=(on,s=14)=>lineIcon(`<rect x="6" y="11" width="12" height="9"/><path d="${on?'M8.5 11V8a3.5 3.5 0 0 1 7 0v3':'M8.5 11V6.5a3.5 3.5 0 0 1 7 0'}"/>`,s);
const handText=it=>WEP[it.kind]?(WEP[it.kind].twoHand?'Two-handed':'One-handed'):KIND_NAME[it.kind];
// One item tile: rarity edge and tint, icon, item level, ▲ upgrade, padlock; a gold NEW pill while new (card not opened yet),
// an accent E on equipped items.
function tile(it,salv){const up=!isEquipped(it)&&isUpgrade(it),sel=salv&&R.salv.has(it.id),off=salv&&it.locked;
 const lab=`${itemName(it)}, iLvl ${it.ilvl}${up?', upgrade':''}${it.locked?', locked':''}${it.fresh?', new':''}${sel?', selected':''}`;
 return `<button class="tile${it.fresh?' fresh':''}${sel?' sel':''}" style="--rc:${RAR[it.rar].c}" data-a="${salv?'salvSel':'card'}" data-id="${it.id}" aria-label="${lab}"${off?' disabled':''}${salv?` aria-pressed="${sel}"`:''}>
  ${icon(it.kind)}<span class="til">iL ${it.ilvl}</span>${up?'<span class="tup">▲</span>':''}${it.locked?`<span class="tlk">${lockSvg(true)}</span>`:''}${it.fresh?'<span class="tnew">NEW</span>':isEquipped(it)?'<span class="teq" aria-hidden="true">E</span>':''}
  ${sel?'<span class="tck"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg></span>':''}</button>`;}
// Item stat rows: the slot's main stat and substat, as shown (weapon damage includes the weapon type's multiplier)
const pct1=x=>trim1(x*100)+'%';
const STAT_ROW={dmg:['Damage',it=>it.main*WEP[it.kind].mult,fmt],hpFlat:['Max HP',it=>it.main,fmt],cdmg:['Crit damage',it=>it.main,pct1],
 aspdType:['Attack speed',it=>it.sub,x=>+x.toFixed(2)+'/s'],block:['Block',it=>it.sub,pct1],armour:['Armour',it=>it.sub,pct1],
 crit:['Crit chance',it=>it.sub,pct1],regen:['Regen',it=>it.sub,x=>trim1(x*100)+'%/s']};
function itemRow(it,cur,k,lab){const [n,v,f]=STAT_ROW[k],x=v(it),d=cur?x-v(cur):x,show=!isEquipped(it)&&Math.abs(d)>1e-9;
 return `<div class="irow"><span class="k">${lab} · ${n}</span><span class="v">${k==='aspdType'?'':'+'}${f(x)}</span><span class="d ${d>0?'up':'down'}">${show?sgn(d,f):''}</span></div>`;}
// A slot on the Gear tab's doll: the worn item (rarity edge, ▲ when the bag holds an upgrade for this slot, item level),
// "Empty", or "2H held" for a shield next to a two-handed weapon. The Forge +N corner arrives with the Forge.
function slotTile(sid){const it=S.equip[sid],lab=SLOT[sid].n;
 const up=S.inv.some(x=>x.slot===sid&&isUpgrade(x));
 let t;
 if(!it)t=`<div class="tile slot0" aria-label="${lab}: empty"><span>Empty</span></div>`;
 else if(sid==='offhand'&&twoHanded())t=`<button class="tile held" data-a="card" data-id="${it.id}" aria-label="${lab}: ${itemName(it)}, unused with a two-handed weapon">${icon(it.kind)}<span>2H held</span></button>`;
 else t=`<button class="tile" style="--rc:${RAR[it.rar].c}" data-a="card" data-id="${it.id}" aria-label="${lab}: ${itemName(it)}, iLvl ${it.ilvl}${up?', upgrade in bag':''}">${icon(it.kind)}<span class="til">iL ${it.ilvl}</span>${up?'<span class="tup">▲</span>':''}</button>`;
 return `<div class="dslot" data-slot="${sid}">${t}<span class="dlab">${lab}</span></div>`;}
// Item card (modal): Power if equipped, main stat and substat against what's worn, bonus lines, the scroll line (later),
// what it's compared with, then Equip / Lock / Salvage. Equipped items: Lock only.
function cardHtml(it){const eq=isEquipped(it),c=RAR[it.rar].c,sl=SLOT[it.slot],cur=eq?null:S.equip[it.slot],up=!eq&&isUpgrade(it);
 const aff=Object.entries(it.aff||{}).map(([k,v])=>`<div class="irow line"><span>${affText(k,v)}</span></div>`).join('');
 let pow='',note='';
 if(!eq){const d=Math.round(compare(it).dPower);pow=`<b class="${d>0?'up':d<0?'down':''}">${d>0?'+':d<0?'−':'±'}${fmt(Math.abs(d))}${up?' ▲':''}</b>${cur?'':'<span class="small"> (empty slot)</span>'}`;
  const two=WEP[it.kind]?.twoHand;
  if(it.slot==='offhand'&&twoHanded()||two&&!twoHanded()&&S.equip.offhand)note='Your shield is unused with this weapon';
  else if(it.slot==='weapon'&&!two&&twoHanded()&&S.equip.offhand)note='Your shield comes back into use with this weapon';}
 return `<div class="ihead"><div class="tile big" style="--rc:${c}">${icon(it.kind,64)}</div>
  <div class="iname"><h2 style="color:${RAR[it.rar].t}">${RAR[it.rar].n} ${KIND_NAME[it.kind].toLowerCase()}</h2><span class="inm">${KIND_NAME[it.kind]}${WEP[it.kind]?' · '+handText(it):''}</span><span class="small">Item level ${it.ilvl}</span>
  ${eq?'<span class="eqb">Equipped</span>':''}</div>
  <button class="xbtn cardx" data-a="closeModal" aria-label="Close">${uiIcon('x')}</button></div>
  ${eq?'':`<div class="ipow"><span class="k">Power if equipped</span><span class="v">${pow}</span></div>`}
  <div class="istats">${itemRow(it,cur,sl.main,'Main')}${itemRow(it,cur,sl.sub,'Substat')}</div>
  <div class="iaff"><span class="sgrp">Bonus lines</span>${aff||'<div class="irow line none"><span>None</span></div>'}<div class="irow scrl"><span>Scroll line · empty</span></div></div>
  ${eq?'':`<p class="small ivs">vs equipped: ${cur?`${RAR[cur.rar].n} ${KIND_NAME[cur.kind].toLowerCase()}, iL ${cur.ilvl}`:'empty slot'}</p>`}${note?`<p class="small inote">${note}</p>`:''}
  <div class="iacts">${eq?'':`<button class="btn gold" data-a="equip" data-id="${it.id}">Equip</button>`}
  <button class="btn lockb" data-a="lock" data-id="${it.id}" aria-pressed="${!!it.locked}" aria-label="${it.locked?'Unlock item':'Lock item'}">${lockSvg(it.locked,18)}</button>
  ${eq?'':`<button class="btn" data-a="salv" data-id="${it.id}"${it.locked?' disabled':''}>Salvage +${fmt(salvageGold(it.ilvl,it.rar))} g</button>`}</div>`;}
function closeCard(){if(R.card){R.card=null;$('modal').classList.remove('show');}}
function openCard(id){const it=findItem(id);if(!it)return;if(it.fresh){delete it.fresh;saveGame();dirty();}
 showModal(cardHtml(it),'icard',it.rar>=2?RAR[it.rar].c:'');R.card=id;}// Rare and Epic are reward moments
// What's new: patch notes, newest first; opening them clears the gold dot on ⚙.
const notesUnread=()=>S.seenNotes!==PATCH_NOTES[0][0];
function showNotes(){S.seenNotes=PATCH_NOTES[0][0];saveGame();
 showModal(`<h2>What's new in ${GAME_NAME}</h2><div class="notes">${PATCH_NOTES.map(([v,l])=>`<section><h3>v${v}</h3><ul>${l.map(x=>`<li>${x}</li>`).join('')}</ul></section>`).join('')}</div>
  <button class="btn gold" style="width:100%;margin-top:12px" data-a="closeModal">Close</button>`,'notesc');}
// Salvage mode quick chips: each adds or removes its group; none ever picks a locked item or an upgrade.
const SALV_CHIPS=[['c','Commons',it=>it.rar===0],['u','Uncommons',it=>it.rar===1],['r','Rares',it=>it.rar===2],['n','Not upgrades',()=>true]];
const salvGroup=k=>{const f=SALV_CHIPS.find(c=>c[0]===k)[2];return S.inv.filter(it=>!it.locked&&!isUpgrade(it)&&f(it));};
const salvChipOn=k=>{const g=salvGroup(k);return g.length>0&&g.every(it=>R.salv.has(it.id));};
function salvPicked(){const list=S.inv.filter(it=>R.salv.has(it.id)&&!it.locked);return{list,gold:list.reduce((a,it)=>a+salvageGold(it.ilvl,it.rar),0)};}
// Sub-tabs (chips at the top of a panel); which one is open per tab is remembered while the page is open (not saved).
const SUBS={mastery:Object.keys(PATHS).map(p=>[p,PATHS[p].n])};
const activePath=()=>S.equip.weapon.kind;
const subOf=t=>R.sub?.[t]||(t==='mastery'?activePath():SUBS[t]?.[0][0]);
const pathPending=p=>msFor(p).some(ms=>S.mastery[p].lvl>=ms&&!S.picks[p][ms]);
const segHtml=t=>`<div class="seg">${SUBS[t].map(([k,n])=>`<button class="${subOf(t)===k?'on':''}" data-a="sub" data-k="${k}">${n}${t==='mastery'?' '+S.mastery[k].lvl:''}${t==='mastery'&&pathPending(k)?'<i class="dot" aria-label="mutation to pick"></i>':''}</button>`).join('')}</div>`;
// Training upgrade marker (runtime only): gold ▲ when a training is affordable that you haven't seen on the Hero tab.
// A training leaves "seen" once it stops being affordable, so it only comes back when one becomes newly affordable.
const affordableTrain=()=>Object.keys(TRAIN).filter(k=>!(TRAIN[k].max&&S.training[k]>=TRAIN[k].max)&&S.gold>=trainCost(k,S.training[k]));
function trainMarker(){const A=affordableTrain(),seen=new Set([...(R.trainSeen||[])].filter(k=>A.includes(k)));
 if(panelShown()&&tab==='hero')A.forEach(k=>seen.add(k));R.trainSeen=seen;return A.some(k=>!seen.has(k));}
const pc=x=>Math.round(x*100)+'%',sgn=(x,f)=>(x<-1e-9?'−':'+')+f(Math.abs(x)),trim1=x=>+x.toFixed(1);
// Gear › Stats: Power on top, then rows in three groups (value and a one-line note). Tap a row to open its breakdown: sources
// that add up to the total. Only "Without gear" and "From gear" for now (without gear = starter gear, see baseEquip); training,
// mastery and similar can be added later as more entries in statSources() without changing the layout.
// v: value from a stats() result · f: shown total · d: shown part (sign added) · note: the line under the name
const bonus=k=>({v:st=>st[k]-1,f:x=>'+'+pc(x),d:pc,note:()=>'from bonus lines'});
const wornMain=k=>worn(S.equip).reduce((t,it)=>t+(SLOT[it.slot].main===k?it.main:0),0);
const STAT_T={
 dmg:{n:'Damage',f:fmt,note:()=>{const w=S.equip.weapon;return `×${trim1(1+0.1*S.training.str)} from training, ×${WEP[w.kind].mult} ${WEP[w.kind].n}`;}},
 aps:{n:'Attack speed',f:x=>x.toFixed(2)+'/s',note:()=>`${WEP[S.equip.weapon.kind].n} ${WEP[S.equip.weapon.kind].aps}/s, +${S.training.haste*5}% Haste`},
 crit:{n:'Crit chance',f:pc,note:()=>`cap ${pc(CAPS.crit)}`},
 critMult:{n:'Crit damage',v:st=>st.critMult-1,f:x=>'+'+pc(x),d:pc,note:()=>'extra damage on a crit'},
 dps:{n:'DPS',v:dpsOf,f:fmt,note:()=>'all of the above'},
 hp:{n:'Max HP',f:fmt,note:()=>`100 + ${fmt(wornMain('hpFlat'))} from items, then bonuses`},
 block:{n:'Block',f:pc,note:()=>twoHanded()?'your shield is unused with this weapon':`cap ${pc(CAPS.block)}`},
 armour:{n:'Armour',f:pc,note:()=>`less damage from each hit · cap ${pc(CAPS.armour)}`},
 regen:{n:'Regen',f:x=>trim1(x*100)+'%/s',note:()=>'of max HP'},
 goldM:{n:'Gold',...bonus('goldM')},xpM:{n:'XP',...bonus('xpM')},dropM:{n:'Drops',...bonus('dropM')}};
const STAT_GROUPS=[['Offence',['dmg','aps','crit','critMult','dps']],['Defence',['hp','block','armour','regen','lifesteal']],['Utility',['goldM','xpM','dropM']]];
const statVal=(k,st)=>(STAT_T[k].v||(x=>x[k]))(st);
function statSources(k){const t=statVal(k,stats()),b=statVal(k,stats(baseEquip()));return[{n:'Without gear',v:b},{n:'From gear',v:t-b,gear:true}];}
function statRow(k){if(k==='lifesteal')return `<div class="statrow off"><span class="stn"><b>Lifesteal</b><span class="small">arrives with bonus lines</span></span><span class="sv">—</span></div>`;
 const s=STAT_T[k],t=statVal(k,stats()),open=R.statOpen===k;
 const parts=open?`<span class="sbd">${statSources(k).map(p=>`<span class="${p.gear?'gear':''}"><span>${p.n}</span><b data-v="${p.v}">${p.gear?sgn(p.v,s.d||s.f):s.f(p.v)}</b></span>`).join('')}</span>`:'';
 return `<button class="statrow${open?' open':''}" data-a="stat" data-k="${k}" data-total="${t}" aria-expanded="${open}"><span class="shd"><span class="stn"><b>${s.n}</b><span class="small">${s.note()}</span></span><span class="sv">${s.f(t)}</span></span>${parts}</button>`;}
const powerHtml=()=>`<div class="powcard"><span class="pwl">Power</span><b class="pwv" id="power">${fmt(powerOf(stats()))}</b><span class="small">DPS × √toughness · gold, XP and drops don't count</span></div>`;
function statsHtml(){return `<div class="gtop"><button class="btn back" data-a="gearView" data-k="">${uiIcon('left')}Equipment</button></div>${powerHtml()}
  <div class="scroll">${STAT_GROUPS.map(([g,ks])=>`<p class="sgrp">${g}</p><div class="stlist">${ks.map(statRow).join('')}</div>`).join('')}
  <p class="small shint">Tap a stat to see where it comes from</p></div>`;}
// Hero tab (Training): one card per training (level badge, effect per level and in total, buy button).
function trainCard(k){const t=TRAIN[k],l=S.training[k],c=trainCost(k,l);
 return `<div class="tcard" data-k="${k}"><div class="tinfo"><span class="tname"><b>${t.n}</b><span class="lvb">Lv ${l}${t.max?'/'+t.max:''}</span></span>
  <span class="small">${t.d} · <span class="nw">now +${trim1(t.p*l*100)}%</span></span></div>
  ${t.max&&l>=t.max?'<span class="maxp">Max</span>':`<button class="btn buy tbuy" data-a="train" data-k="${k}" data-cost="${c}" data-label="${fmt(c)}">${fmt(c)}</button>`}</div>`;}
// Mastery tab: header, then the tree (a centre line with one row per milestone: level circle, the two mutations left
// and right as icon nodes), then a card for the selected mutation. Node states: chosen / lost (the other option of a
// chosen pick) / avail (can be picked now) / locked. With no node tapped yet, a waiting pick's first option is selected.
const mutIcon=(m,sz=30)=>`<svg width="${sz}" height="${sz}" ${SVG_OUT}>${m[3]}</svg>`;
// Weapon milestones list their Horde pick first and their Hunter pick second (config.js); Shield picks get no tag
const PICK_TAGS=[['horde','Horde · clears packs'],['hunter','Hunter · bosses']];
function pickTag(p,ms,id){if(!WEP[p])return '';const [k,t]=PICK_TAGS[MUT[p][ms].findIndex(o=>o[0]===id)];return `<span class="ptag ${k}">${t}</span>`;}
function mutState(p,ms,id){const pk=S.picks[p][ms];return pk===id?'chosen':pk?'lost':S.mastery[p].lvl>=ms?'avail':'locked';}
function mutSel(p){if(R.mutSel?.p===p)return R.mutSel;const ms=msFor(p).find(ms=>S.mastery[p].lvl>=ms&&!S.picks[p][ms]);
 return ms?{p,ms,id:MUT[p][ms][0][0]}:null;}
function masteryHtml(p){const m=S.mastery[p],on=p==='shield'?!twoHanded():S.equip.weapon.kind===p,next=msFor(p).find(ms=>ms>m.lvl),sel=mutSel(p);
 const node=(ms,mu)=>{const st=mutState(p,ms,mu[0]),isSel=sel&&sel.ms===ms&&sel.id===mu[0];
  return `<button class="mnode ${st}${isSel?' sel':''}" data-a="mut" data-p="${p}" data-ms="${ms}" data-id="${mu[0]}" aria-label="${mu[1]} (${st})" aria-pressed="${!!isSel}">${mutIcon(mu)}</button>`;};
 const rows=msFor(p).map(ms=>{const [L,Rt]=MUT[p][ms],rs=S.picks[p][ms]?'done':m.lvl>=ms?'ready':'locked';
  return `<div class="mrow ${rs}" data-ms="${ms}">${node(ms,L)}<i class="mcon"></i><span class="mlvl">${ms}</span><i class="mcon"></i>${node(ms,Rt)}</div>`;}).join('');
 let card='<p class="small">Tap a mutation to see what it does.</p>';
 if(sel){const mu=MUT[p][sel.ms].find(x=>x[0]===sel.id),st=mutState(p,sel.ms,sel.id);
  card=`<div class="mct">${mutIcon(mu)}<b>${mu[1]}</b><span class="small">Mastery ${sel.ms} · ${{avail:'pick 1 of 2',chosen:'chosen',lost:'not chosen',locked:'locked'}[st]}</span></div>
   <div class="mcd">${pickTag(p,sel.ms,sel.id)}${mu[2]}</div>`;
  card=`<div class="mcard ${st}">${card}${st==='avail'||Object.keys(S.picks[p]).length?`<div class="mcb">${st==='avail'?`<button class="btn gold" data-a="pick" data-p="${p}" data-ms="${sel.ms}" data-id="${sel.id}">Choose ${mu[1]}</button>`:''}${Object.keys(S.picks[p]).length?`<button class="btn" data-a="resetPicks" data-p="${p}">Reset picks</button>`:''}</div>`:''}</div>`;}
 else card=`<div class="mcard">${card}</div>`;
 return `<div class="mhead"><b class="mlv">${m.lvl}</b><div class="mprog"><div class="bar"><i data-mbar="${p}"></i></div>
   <div class="mmeta"><span>${PATHS[p].src} · ${on?'active':'inactive'}</span><span>${next?'Next at '+next:'All unlocked'}</span></div></div></div>
  <div class="scroll mtree">${rows}</div>${card}`;}
function renderPanel(){if(!panelShown()){isDirty=false;return;}const P=$('panel'),st=stats(),old=P.querySelector('.scroll');
 R.scrollPos=R.scrollPos||{};if(old&&R.panelKey)R.scrollPos[R.panelKey]=old.scrollTop;// keep each list's scroll position across redraws
 const sub=subOf(tab);let html='';
 if(tab==='hero')html='<div class="scroll">'+Object.keys(TRAIN).map(trainCard).join('')+'</div>';
 else if(tab==='mastery')html=segHtml('mastery')+masteryHtml(sub);
 else if(R.gearView==='stats'&&!R.salv)html=statsHtml();
 else{const salv=!!R.salv,chip=(on,a,k,t,lab='')=>`<button class="chip${on?' on':''}" data-a="${a}" data-k="${k}"${lab?` aria-label="${lab}"`:''}><span>${t}</span></button>`;
  const SO=R.bagSort||'best',sc=new Map(S.inv.map(it=>[it.id,compare(it).score])),order=new Map(S.inv.map((it,i)=>[it.id,i]));
  const inv=[...S.inv].sort((a,b)=>
   SO==='new'?order.get(b.id)-order.get(a.id):SO==='rarity'?b.rar-a.rar||b.ilvl-a.ilvl:SO==='ilvl'?b.ilvl-a.ilvl||b.rar-a.rar
   :sc.get(b.id)-sc.get(a.id));
  const buy=!salv&&S.bagRows<BAG.maxRows?`<button class="tile buyt" data-a="buyBag" data-cost="${bagCost()}" data-label="${bagLabel()}" aria-label="Buy ${BAG.row} bag slots">${bagLabel()}</button>`:'';
  const grid=inv.length||buy?`<div class="grid">${inv.map(it=>tile(it,salv)).join('')}${buy}</div>`:'';
  const empty=S.inv.length?'':'<p class="small">Your bag is empty. Gear drops from enemies on main stages; bosses drop more.</p>';
  if(salv){const {list,gold}=salvPicked(),n=list.length;
   html=`<p class="small hint">Tap items to select. Locked items can't be salvaged.</p>
   <div class="chips">${SALV_CHIPS.map(([k,t])=>chip(salvChipOn(k),'salvChip',k,(salvChipOn(k)?'✓ ':'')+t)).join('')}${chip(false,'salvChip','x','Clear')}</div>
   <div class="scroll">${empty}${grid}</div>
   <div class="bagbar"><button class="btn" data-a="salvCancel">Cancel</button><button class="btn red" data-a="salvDo" ${n?'':'disabled'}>${n?`Salvage ${n} · ${fmt(gold)} g`:'Select items'}</button></div>`;}
  else{const st=stats(),two=twoHanded(),SORTS=[['best','Upgrades first'],['new','Newest'],['rarity','Rarity'],['ilvl','Item level']],full=S.inv.length>=invCap();
   const AUTO=['Off','Commons','Up to Uncommon','Up to Rare'],AUTO_S=['Off','Commons','≤ Uncommon','≤ Rare'],col=ids=>`<div class="dcol">${ids.map(slotTile).join('')}</div>`;
   const sv=(v,n)=>`<span><b>${v}</b><span>${n}</span></span>`;
   html=`<div class="doll">${col(['helmet','armour','boots'])}
    <div class="dmid"><span class="pwl">Power <b>${fmt(powerOf(st))}</b></span><i class="leo" style="background-image:url(${SPRITE_DIR+SPRITES.hero[heroSheet(S.equip.weapon.kind)].file})" aria-hidden="true"></i></div>
    ${col(['weapon','offhand','ring'])}</div>
   <div class="gstrip">${sv(fmt(dpsOf(st)),'DPS')}${sv(fmt(st.hp),'HP')}${sv(pc(st.crit),'Crit')}${sv(two?'—':pc(st.block),'Block')}</div>
   <div class="gbtns"><button class="btn" data-a="equipBest">${lineIcon('<path d="M12 3v12M6 9l6 6 6-6M5 20h14"/>')}Equip best</button><button class="btn" data-a="gearView" data-k="stats">Stats</button></div>
   <div class="baghead"><span class="bagn${full?' full':''}">Bag <b>${S.inv.length} / ${invCap()}</b></span>
    <label class="chip asel"><span>Auto: ${AUTO_S[S.autoSalv]}</span><select data-set="autoSalv" aria-label="Auto-salvage new drops">${AUTO.map((n,i)=>`<option value="${i}"${S.autoSalv===i?' selected':''}>${n}</option>`).join('')}</select></label>
    <label class="chip sort"><span>${uiIcon('sort')}</span><select data-set="bagSort" aria-label="Sort: ${SORTS.find(x=>x[0]===SO)[1]}">${SORTS.map(([k,n])=>`<option value="${k}"${SO===k?' selected':''}>${n}</option>`).join('')}</select></label>
    <button class="btn salvb" data-a="salvMode">Salvage</button></div>
   <div class="scroll">${empty}${grid}</div>`;}}
 if(tab==='gear')$('sheettitle').textContent=gearTitle();
 const pw=$('shpow'),pon=tab==='gear'&&!R.salv&&R.gearView!=='stats';pw.hidden=!pon;if(pon)pw.innerHTML=`Power <b>${fmt(powerOf(st))}</b>`;
 P.innerHTML=html;R.panelKey=tab+'/'+sub+(R.salv?'/salv':R.gearView?'/'+R.gearView:'');const sc=P.querySelector('.scroll');if(sc)sc.scrollTop=R.scrollPos[R.panelKey]||0;
 isDirty=false;}
// Settings rows that show saved values (opened, or after a change)
function syncSettings(){$('autosalv').value=S.autoSalv;$('autosalvv').textContent=$('autosalv').selectedOptions[0].text;
 $('soundsw').setAttribute('aria-checked',String(!!S.sound));$('fxsw').setAttribute('aria-checked',String(!!S.fx));const v=Math.round(S.volume*100);$('volume').value=v;$('volv').textContent=v+'%';
 $('volume').disabled=!S.sound;$('volrow').classList.toggle('off',!S.sound);saveAgo();
 const b=getBackup();$('restorerow').hidden=!b;if(b)$('restorelab').textContent=`Restore previous save (${backupLabel(b)})`;
 $('version').textContent=`${GAME_NAME} v${VERSION} · Warrior only`;
 $('testgrp').hidden=!testShown();$('testsw').setAttribute('aria-checked',String(!!S.test));}
function updateHud(){const st=stats(),h=R.hero;placeTopToasts();$('update').hidden=!R.update||!!R.intro;if($('settings').classList.contains('show'))saveAgo();
 $('lvl').textContent='Lv '+S.level;$('xpbar').style.width=(S.xp/xpNeed(S.level)*100)+'%';$('gold').textContent=fmt(S.gold)+' g';
 // Boss stages: boss banner over the arena (name, purple HP bar, timer) and loot left instead of the stage bar. A champion gets the same banner
 // (gold edge) above the full stage bar.
 const bs=isBoss(),i=stageIdx(),ce=!bs&&R.champ?.e,cs=!!ce&&!R.clear,big=bs?R.enemies.find(e=>e.boss):ce;
 $('stagelbl').textContent=chapterLong(S.chapter);$('stnum').textContent=`${bs?'Boss':'Stage'} ${S.stage}/${STAGES_PER_CHAPTER}`;$('bossui').hidden=!(bs||cs)||!!R.intro;$('bossui').classList.toggle('champ',cs);$('stwrap').hidden=bs;
 if(bs||cs){const hp=big?Math.max(0,big.hp):0,left=fightLeft(),t=Math.ceil(left);
  $('bossname').textContent=cs?'Champion':SPRITES.bosses[bossSlug(S.chapter)].name;
  $('bossbar').style.width=(big?hp/big.max*100:R.bossSpawned?0:100)+'%';$('bosshp').textContent=big?`${fmt(hp)} / ${fmt(big.max)}`:'';
  $('bosstime').textContent=`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;$('bosstime').classList.toggle('urgent',left<urgentAt());}
 if(bs)$('sttxt').textContent=i>S.best?'First kill: full loot':`Full loot left: ${Math.max(0,BOSS_DAILY-bossUsed(i))}`;
 else{const p=Math.min(1,R.threat/STAGE_THREAT+1e-9)*100;$('stbar').style.width=p+'%';$('sttxt').textContent=Math.floor(p)+'%';}
 updateStrip(st,bs||cs);$('hpbar').style.width=R.hpShow*100+'%';$('hptrail').style.width=R.hpTrail*100+'%';$('hpwrap').classList.toggle('low',h.hp/st.hp<0.3);$('hptxt').textContent=`${fmt(Math.max(0,h.hp))} / ${fmt(st.hp)} HP`;
 if($('push').classList.contains('on')!==S.autoPush||!$('push').innerHTML){$('push').classList.toggle('on',S.autoPush);$('push').innerHTML=S.autoPush?'AUTO<br>PUSH':'FARM-<br>ING';
  $('push').setAttribute('aria-label',S.autoPush?'Auto-push on':'Farming: repeats this stage');}
 $('prev').disabled=stageIdx()===0;$('next').disabled=stageIdx()>=reachIdx();if($('testb').hidden===!!S.test)$('testb').hidden=!S.test;
 const pp=pendingPicks();$('mbadge').hidden=!pp;$('mbadge').textContent=pp;
 $('ndot').hidden=$('ndot2').hidden=!notesUnread();
 // Gear badge: green count of upgrades; with none, a gold ▲ when a bag row is affordable
 const ups=upgrades().size,bagOk=S.bagRows<BAG.maxRows&&S.gold>=bagCost(),gb=$('gbadge');gb.hidden=!ups&&!bagOk;
 gb.textContent=ups||'▲';gb.classList.toggle('okb',!!ups);gb.classList.toggle('goldb',!ups);gb.setAttribute('aria-label',ups?'upgrades in your bag':'more bag space affordable');
 if(R.card&&!findItem(R.card)){R.card=null;$('modal').classList.remove('show');}// the open card's item was salvaged or replaced
 const tm=trainMarker();$('hbadge').hidden=!tm;
 for(const b of document.querySelectorAll('[data-cost]')){const ok=S.gold>=+b.dataset.cost;b.disabled=!ok;b.classList.toggle('afford',ok);
  const t=(ok?'▲ ':'')+b.dataset.label;if(b.textContent!==t)b.textContent=t;}
 for(const b of document.querySelectorAll('[data-mbar]')){const m=S.mastery[b.dataset.mbar];b.style.width=(m.xp/mNeed(m.lvl)*100)+'%';}}

