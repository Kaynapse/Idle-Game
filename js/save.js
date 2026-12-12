// Saving: the only code that touches storage (this device + cloud save on the Claude account).
'use strict';

// ================= SAVE / LOAD (the one place that touches storage) =================
// Local copy on this device + cloud copy tied to your Claude account (newest save wins).
let DB=null,UID=null,syncHold=true,cloudBusy=false,lastCloud=0,hasRuntime=false,cloudOk=false,cloudAt=0,cloudNote='';
// True on the game's own web address (GitHub Pages, or a local test server): not opened as a file, not inside the Claude app
const SITE=(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname))&&window.top===window&&!/(^|\.)(claude\.ai|claudeusercontent\.com)$/.test(location.hostname);
let askedPersist=false;
const WARN_KEY=SAVE_KEY+'_deviceOnlySeen';
function saveGame(){if(syncHold)return;try{S.lastSave=Date.now();S.build=VERSION;localStorage.setItem(SAVE_KEY,JSON.stringify(S));}catch(e){}cloudSave(false);
 if(SITE&&!askedPersist){askedPersist=true;navigator.storage?.persist?.().catch(()=>{});}}// ask the browser not to clear the save
async function cloudSave(force){if(!DB||syncHold||cloudBusy)return false;const now=Date.now();if(!force&&now-lastCloud<30000)return false;
 cloudBusy=true;lastCloud=now;let ok=false;try{await DB.doc('data/users/'+UID+'/save').set({json:JSON.stringify(S),lastSave:S.lastSave});ok=true;cloudAt=Date.now();
  if(!cloudOk){cloudOk=true;try{localStorage.removeItem(WARN_KEY);}catch(e){}}}// a working cloud re-arms the device-only warning
 catch(e){if(e&&['invalid_argument','not_granted','revoked'].includes(e.code)){DB=null;cloudNote='Cloud save not available for your access level';saveMode();}}
 cloudBusy=false;return ok;}
async function manualSave(){if(syncHold){toast('Still syncing, try again in a moment');return;}
 saveGame();if(!DB){toast('Saved on this device');return;}
 for(let k=0;cloudBusy&&k<50;k++)await new Promise(r=>setTimeout(r,200));
 toast(await cloudSave(true)?'Saved to the cloud':'Saved on this device; cloud save failed, will retry automatically');}
const within=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
async function cloudCheck(){syncHold=true;
 try{const snap=await within(DB.doc('data/users/'+UID+'/save').get(),10000);const d=snap&&snap.exists?snap.data():null;
  if(d&&typeof d.json==='string'){const c=JSON.parse(d.json),cp=progress(c),lp=progress(S);
   const take=()=>{backupSave(c);adoptState(c);toast('Cloud save loaded');};// an older cloud save is backed up before it migrates
   // A device that has never cleared a stage always takes the cloud save; it can never overwrite real progress.
   if(S.best<0&&S.level<=1){if(cp>lp)take();}
   else if(d.lastSave>S.lastSave){if(cp>=lp||await askSave(c,d.lastSave)==='cloud')take();}
   else if(cp>lp&&await askSave(c,d.lastSave)==='cloud')take();}}catch(e){}
 syncHold=false;saveGame();cloudSave(true);}
// Progress used to spot a conflict between this device and the cloud: best stage first, then player level.
const progress=x=>((x.best??-1)+1)*1000+(x.level||1);
function saveSummary(x,ts){const b=x.best??-1;return `${b<0?'No stage cleared':`Best stage ${stageLabel(b)}`} · Level ${x.level||1}<br><span class="small">Saved ${new Date(ts).toLocaleString()}</span>`;}
function askSave(c,cts){return new Promise(res=>{R.pickRes=res;
 showModal(`<h2>Two different saves</h2><p class="small">This device and your cloud save don't match. Pick the one to keep; the other will be replaced.</p>
  <div class="row"><span><b>This device</b><br>${saveSummary(S,S.lastSave)}</span><button class="btn gold" data-a="pickSave" data-k="local">Keep</button></div>
  <div class="row"><span><b>Cloud save</b><br>${saveSummary(c,cts)}</span><button class="btn" data-a="pickSave" data-k="cloud">Keep</button></div>`);});}
// Save status in Settings, the "Device only" chip, and a one-time warning when the Claude app has no cloud save for this player
// (signed out, or View access). The game's own web address gets a gentler notice; opening the file directly only gets the chip. The warning comes back if the cloud
// works again and is later lost.
const ago=t=>{const s=(Date.now()-t)/1000;return s<5?'just now':s<60?`${s|0}s ago`:s<3600?`${s/60|0}m ago`:`${s/3600|0}h ago`;};
// The line under the save status in Settings: where it syncs and when it last saved (kept live while Settings is open)
function saveAgo(){$('syncago').textContent=DB?'Synced across your devices'+(cloudAt?' · saved '+ago(cloudAt):''):(cloudNote?cloudNote+' · saved ':'Saved ')+ago(S.lastSave);}
function saveMode(){$('sync').textContent=DB?'Cloud save on':SITE?'Saved on this device · back it up with a save code':'Saved on this device only';$('devonly').hidden=!!DB||SITE;saveAgo();
 try{if(DB||!(hasRuntime||SITE)||localStorage.getItem(WARN_KEY))return;}catch(e){return;}
 (function show(){if($('modal').classList.contains('show')){setTimeout(show,500);return;}// wait for any open popup (away summary)
  if(DB)return;showModal((hasRuntime?`<h2>⚠ Device-only save</h2><p class="small">Your progress is only saved in this browser and may be lost. Sign in to Claude, or ask the game's owner for Contributor access, to keep it.</p>
   <p class="small">Tip: Copy save code in ⚙ Settings backs up your progress.</p>`:`<h2>Saved on this device</h2><p class="small">Your progress is saved in this browser. Use ⚙ Settings › Copy code now and then to back it up or move it to another device.</p>`)+`<button class="btn gold" style="width:100%;margin-top:12px" data-a="deviceOk">Got it</button>`,'devwarn');})();}
function deviceOnlySeen(){try{localStorage.setItem(WARN_KEY,'1');}catch(e){}}
async function initCloud(){try{if(typeof claude==='undefined'||!claude.use)throw 0;hasRuntime=true;
  const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);const id=user?await user.id():null;
  if(db&&id){DB=db;UID=id;}}catch(e){}
 saveMode();
 if(DB)await cloudCheck();else{syncHold=false;saveGame();}}
// Save codes: the whole save as text (deflate + base64 when the browser can compress, plain base64 otherwise), to back it up
// or move it. A code is checked and migrated through withDefaults() before it can replace anything.
const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(s);};
const zip=async(u,T)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
async function saveCode(){const u=new TextEncoder().encode(JSON.stringify(S));
 return typeof CompressionStream==='function'?'IR1:'+b64(await zip(u,CompressionStream)):'IR0:'+b64(u);}
async function readCode(code){try{const m=/^IR([01]):([A-Za-z0-9+/=]+)$/.exec(String(code).replace(/\s+/g,''));if(!m)return null;
  let u=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));if(m[1]==='1')u=await zip(u,DecompressionStream);
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(u));
  if(!x||typeof x!=='object'||!Number.isInteger(x.v)||x.v<1||x.v>SAVE_V||typeof x.level!=='number'||typeof x.gold!=='number'
   ||!x.equip||!x.equip.weapon||!(x.equip.offhand||x.equip.shield)||!Array.isArray(x.inv))return null;// saves before v16 call the offhand "shield"
  return withDefaults(x);}catch(e){return null;}}
async function copySaveCode(){const c=await saveCode();
 let ok=false;try{ok=await within(navigator.clipboard.writeText(c).then(()=>true),2000);}catch(e){}
 if(ok){toast('Save code copied');return;}
 // Clipboard blocked (common inside the Claude app): show the code selected so it can be copied by hand
 showModal(`<h2>Save code</h2><p class="small">Copy this code and keep it somewhere safe.</p><textarea class="codebox" id="codeout" readonly aria-label="Save code">${c}</textarea>
  <button class="btn gold" style="width:100%;margin-top:12px" data-a="closeModal">Done</button>`);
 const t=$('codeout');t.focus();t.select();try{if(document.execCommand('copy'))toast('Save code copied');}catch(e){}}
function askSaveCode(){showModal(`<h2>Load save code</h2><p class="small">Paste a save code below.</p><textarea class="codebox" id="codein" aria-label="Save code" autocomplete="off" spellcheck="false"></textarea>
 <div class="btnrow"><button class="btn" data-a="closeModal">Cancel</button><button class="btn gold" data-a="codeRead">Load</button></div>`);}
async function checkSaveCode(){const x=await readCode($('codein').value);if(!x){toast("That save code isn't valid");return;}R.codeSave=x;
 showModal(`<h2>Load this save?</h2><p class="small">This replaces your current progress.</p><div class="row"><span>${saveSummary(x,x.lastSave)}</span></div>
  <div class="btnrow"><button class="btn" data-a="closeModal">Cancel</button><button class="btn gold" data-a="codeDo">Replace</button></div>`);}
function loadSaveCode(){const x=R.codeSave;R.codeSave=null;if(!x)return;$('modal').classList.remove('show');
 x.lastSave=Date.now();adoptState(x);saveGame();cloudSave(true);toast('Save code loaded');}// no offline reward for the time since the code was made
function loadGame(){try{const r=localStorage.getItem(SAVE_KEY),x=r?JSON.parse(r):null;backupSave(x);return x;}catch(e){return null;}}
// Save backup: before a save from an older format is migrated (on this device or loaded from the cloud), the untouched save is kept
// under BACKUP_KEY with its format, the build that wrote it (saves before v14 don't say) and the date. Only the latest is kept.
// Settings › Restore previous save loads it again (and the migration runs again on it).
const BACKUP_KEY=SAVE_KEY+'_backup';
function backupSave(x){if(!x||typeof x!=='object'||(x.v||1)>=SAVE_V)return;
 try{localStorage.setItem(BACKUP_KEY,JSON.stringify({save:x,v:x.v||1,build:x.build||null,date:Date.now()}));}catch(e){}}
function getBackup(){try{const b=JSON.parse(localStorage.getItem(BACKUP_KEY));return b&&b.save&&typeof b.save==='object'?b:null;}catch(e){return null;}}
const backupLabel=b=>`${b.build?'v'+b.build:'v0.4.998 or earlier'}, ${new Date(b.date).toLocaleDateString()}`;
function askRestore(){const b=getBackup();if(!b)return;
 showModal(`<h2>Restore previous save?</h2><p class="small">This replaces your current progress with your save from before the update (${backupLabel(b)}).</p>
  <div class="row"><span>${saveSummary(b.save,b.save.lastSave||b.date)}</span></div>
  <div class="btnrow"><button class="btn" data-a="closeModal">Cancel</button><button class="btn gold" data-a="restoreDo">Restore</button></div>`);}
function restoreBackup(){const b=getBackup();$('modal').classList.remove('show');if(!b)return;
 const x=JSON.parse(JSON.stringify(b.save));x.lastSave=Date.now();// no offline reward for the time since the backup
 adoptState(x);saveGame();cloudSave(true);toast('Previous save restored');}
function wipeGame(){try{localStorage.removeItem(SAVE_KEY);}catch(e){}}

