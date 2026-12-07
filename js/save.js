// Saving: the only code that touches storage (this device + cloud save on the Claude account).
'use strict';

// ================= SAVE / LOAD (the one place that touches storage) =================
// Local copy on this device + cloud copy tied to your Claude account (newest save wins).
let DB=null,UID=null,syncHold=true,cloudBusy=false,lastCloud=0;
function saveGame(){if(syncHold)return;try{S.lastSave=Date.now();localStorage.setItem(SAVE_KEY,JSON.stringify(S));}catch(e){}cloudSave(false);}
async function cloudSave(force){if(!DB||syncHold||cloudBusy)return false;const now=Date.now();if(!force&&now-lastCloud<30000)return false;
 cloudBusy=true;lastCloud=now;let ok=false;try{await DB.doc('data/users/'+UID+'/save').set({json:JSON.stringify(S),lastSave:S.lastSave});ok=true;}
 catch(e){if(e&&['invalid_argument','not_granted','revoked'].includes(e.code)){DB=null;$('sync').textContent='Saved on this device only (cloud save not available for your access level)';}}
 cloudBusy=false;return ok;}
async function manualSave(){if(syncHold){toast('Still syncing, try again in a moment');return;}
 saveGame();if(!DB){toast('Saved on this device');return;}
 for(let k=0;cloudBusy&&k<50;k++)await new Promise(r=>setTimeout(r,200));
 toast(await cloudSave(true)?'Saved to the cloud':'Saved on this device; cloud save failed, will retry automatically');}
const within=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
async function cloudCheck(){syncHold=true;
 try{const snap=await within(DB.doc('data/users/'+UID+'/save').get(),10000);const d=snap&&snap.exists?snap.data():null;
  if(d&&typeof d.json==='string'){const c=JSON.parse(d.json),cp=progress(c),lp=progress(S);
   // A device that has never cleared a stage always takes the cloud save; it can never overwrite real progress.
   if(S.best<0&&S.level<=1){if(cp>lp){adoptState(c);toast('Cloud save loaded');}}
   else if(d.lastSave>S.lastSave){if(cp>=lp){adoptState(c);toast('Cloud save loaded');}else if(await askSave(c,d.lastSave)==='cloud'){adoptState(c);toast('Cloud save loaded');}}
   else if(cp>lp&&await askSave(c,d.lastSave)==='cloud'){adoptState(c);toast('Cloud save loaded');}}}catch(e){}
 syncHold=false;saveGame();cloudSave(true);}
// Progress used to spot a conflict between this device and the cloud: best stage first, then player level.
const progress=x=>((x.best??-1)+1)*1000+(x.level||1);
function saveSummary(x,ts){const b=x.best??-1;return `${b<0?'No stage cleared':`Best stage ${Math.floor(b/10)+1}-${b%10+1}`} · Level ${x.level||1}<br><span class="small">Saved ${new Date(ts).toLocaleString()}</span>`;}
function askSave(c,cts){return new Promise(res=>{R.pickRes=res;
 showModal(`<h2>Two different saves</h2><p class="small">This device and your cloud save don't match. Pick the one to keep; the other will be replaced.</p>
  <div class="row"><span><b>This device</b><br>${saveSummary(S,S.lastSave)}</span><button class="btn gold" data-a="pickSave" data-k="local">Keep</button></div>
  <div class="row"><span><b>Cloud save</b><br>${saveSummary(c,cts)}</span><button class="btn" data-a="pickSave" data-k="cloud">Keep</button></div>`);});}
async function initCloud(){try{if(typeof claude==='undefined'||!claude.use)throw 0;
  const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);const id=user?await user.id():null;
  if(db&&id){DB=db;UID=id;}}catch(e){}
 $('sync').textContent=DB?'Cloud save on · synced across your devices':'Saved on this device only';
 if(DB)await cloudCheck();else{syncHold=false;saveGame();}}
function loadGame(){try{const r=localStorage.getItem(SAVE_KEY);return r?JSON.parse(r):null;}catch(e){return null;}}
function wipeGame(){try{localStorage.removeItem(SAVE_KEY);}catch(e){}}

