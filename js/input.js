// Buttons and taps: training, mutation picks, gear actions, settings.
'use strict';

// ================= INPUT =================
let wipeArmed=0;
function onAction(el){const a=el.dataset.a;
 if(a==='train'){const k=el.dataset.k,t=TRAIN[k],c=trainCost(k,S.training[k]);if(S.gold>=c&&!(t.max&&S.training[k]>=t.max)){S.gold-=c;S.training[k]++;}}
 else if(a==='pick'){S.picks[el.dataset.p][el.dataset.ms]=el.dataset.id;toast('Mutation chosen: '+el.querySelector('b').textContent);}
 else if(a==='resetPicks'){S.picks[el.dataset.p]={};toast(PATHS[el.dataset.p].n+' picks reset');}
 else if(a==='equip'){const i=S.inv.findIndex(x=>x.id===el.dataset.id);if(i<0)return;const it=S.inv[i],slot=it.kind==='shield'?'shield':'weapon';
  const ratio=R.hero.hp/stats().hp;S.inv[i]=S.equip[slot];S.equip[slot]=it;R.hero.hp=ratio*stats().hp;R.hero.target=null;}
 else if(a==='salv'){const i=S.inv.findIndex(x=>x.id===el.dataset.id);if(i>=0&&!S.inv[i].locked){S.gold+=salvageVal(S.inv[i]);S.inv.splice(i,1);}}
 else if(a==='lock'){const it=S.inv.find(x=>x.id===el.dataset.id);if(it)it.locked=!it.locked;}
 else if(a==='bulkAsk'){askBulkSalvage();return;}
 else if(a==='bulkDo'){$('modal').classList.remove('show');const ids=new Set(R.bulk?.ids||[]);R.bulk=null;
  for(const it of S.inv)if(ids.has(it.id)&&!it.locked)S.gold+=salvageVal(it);S.inv=S.inv.filter(it=>!(ids.has(it.id)&&!it.locked));}
 else if(a==='wipe'){if(Date.now()-wipeArmed<3000){wipeGame();S=newState();R.hero.hp=stats().hp;resetStage();saveGame();cloudSave(true);toast('Save reset');}
  else{wipeArmed=Date.now();toast('Tap Reset save again within 3s to confirm');return;}}
 else if(a==='closeSheet'){closeSheet();return;}
 else if(a==='help'){$('mcard').classList.add('help');showModal(HELP_HTML);return;}
 else if(a==='sub'){R.sub={...R.sub,[tab]:el.dataset.k};dirty();return;}
 else if(a==='settings'){$('settings').classList.add('show');return;}
 else if(a==='closeSettings'){$('settings').classList.remove('show');return;}
 else if(a==='pickSave'){$('modal').classList.remove('show');const r=R.pickRes;R.pickRes=null;if(r)r(el.dataset.k);return;}
 else if(a==='save'){manualSave();return;}
 else if(a==='closeModal'){$('modal').classList.remove('show');$('mcard').classList.remove('help');return;}
 saveGame();dirty();}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el)onAction(el);});
document.addEventListener('change',e=>{const el=e.target.closest('[data-set]');if(!el)return;
 if(el.dataset.set==='bagSort')R.bagSort=el.value;else if(el.dataset.set==='bagFilter')R.bagFilter=el.value;else if(el.dataset.set==='autoSalv'){S.autoSalv=+el.value;saveGame();toast(S.autoSalv?'Auto-salvage on for new drops':'Auto-salvage off');}
 dirty();});
for(const t of document.querySelectorAll('.tab[data-tab]'))t.addEventListener('click',()=>{
 if(!WIDE_MQ.matches)panelOpen=!(panelOpen&&tab===t.dataset.tab);tab=t.dataset.tab;showTabs();});
$('push').addEventListener('click',()=>{S.autoPush=!S.autoPush;saveGame();});
$('prev').addEventListener('click',()=>{if(stageIdx()>0){setIdx(stageIdx()-1);dirty();}});
$('next').addEventListener('click',()=>{if(stageIdx()<S.best+1){setIdx(stageIdx()+1);dirty();}});

// Sheet: tap the combat strip to return to the fight; swipe down to close. A swipe may start on the strip, the handle,
// the header, or the list once it is scrolled to the top (so scrolling a long list never closes it by accident).
$('cstrip').addEventListener('click',closeSheet);
$('cstrip').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();closeSheet();}});
{const sh=$('sheet');let y0=0,ok=false,drag=false,dy=0;
 sh.addEventListener('touchstart',e=>{const sc=e.target.closest('.scroll');y0=e.touches[0].clientY;dy=0;drag=false;
  ok=panelOpen&&!WIDE_MQ.matches&&(!sc||sc.scrollTop<=0);},{passive:true});
 sh.addEventListener('touchmove',e=>{if(!ok)return;dy=e.touches[0].clientY-y0;
  if(!drag){if(dy<-4){ok=false;return;}if(dy>8){drag=true;sh.style.transition='none';}}
  if(drag){e.preventDefault();sh.style.transform=`translateY(${Math.max(0,dy)}px)`;}},{passive:false});
 sh.addEventListener('touchend',()=>{if(!drag)return;drag=false;sh.style.transition=sh.style.transform='';if(dy>70)closeSheet();});
 sh.addEventListener('touchcancel',()=>{drag=false;sh.style.transition=sh.style.transform='';});}
