// Installable app: the service worker and its "Update ready" button, and the install button in Settings.
'use strict';

// ================= SERVICE WORKER (offline play and updates; the worker itself is sw.js) =================
let swReg=null,swChecked=0;
function startWorker(){if(!SITE||!('serviceWorker' in navigator))return;
 // updateViaCache none: the worker's import of config.js (VERSION) is always checked fresh, or an update could go unnoticed for a day
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{swReg=reg;swChecked=Date.now();
  if(reg.waiting)updateReady();
  watchWorker(reg.installing);reg.addEventListener('updatefound',()=>watchWorker(reg.installing));}).catch(()=>{});}
function watchWorker(w){if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')updateReady();});}
// Only with a worker already in charge: the very first install is not an update. updateHud() shows the button (never during a boss intro).
function updateReady(){if(navigator.serviceWorker.controller)R.update=true;}
function applyUpdate(){saveGame();let done=false;const go=()=>{if(done)return;done=true;location.reload();};
 if(!swReg.waiting){go();return;}// another tab already switched to the new version
 navigator.serviceWorker.addEventListener('controllerchange',go);swReg.waiting.postMessage('skipWaiting');}
document.addEventListener('visibilitychange',()=>{if(document.hidden||!swReg||Date.now()-swChecked<600000)return;
 swChecked=Date.now();swReg.update().catch(()=>{});});

// ================= INSTALL =================
let installAsk=null;// Chrome's saved install prompt
const standalone=()=>matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
const iosSafari=()=>(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)&&!/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
function showInstall(){$('installb').hidden=!installAsk||standalone();$('iosinstall').hidden=!SITE||standalone()||!iosSafari();}
function installApp(){const ask=installAsk;installAsk=null;showInstall();if(ask)ask.prompt();}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installAsk=e;showInstall();});
addEventListener('appinstalled',()=>{installAsk=null;showInstall();});
showInstall();
