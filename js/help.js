// In-game help (How to play, opened from ⚙ Settings): six short topics, one open at a time.
'use strict';

// ================= HELP (player-facing rules of thumb; exact numbers live in the Game Data Reference) =================
// [key, title, icon (inside of a 24×24 stroke SVG), text]
const HELP_TOPICS=[
 ['fight','Fighting','<path d="M14 4h6v6L9 21l-6-6z"/><path d="M5 13l6 6"/>',
  `Your hero fights on his own. Defeat ${KILLS_PER_STAGE} enemies to clear a stage; every 10th stage is a boss to beat within ${BOSS_TIME_S}s. <b>Auto-push</b> moves on after each clear; fall on a new stage and you go back one to farm.`],
 ['gear','Gear','<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  'Enemies drop items; rarer ones have extra stats. Tap an item to compare it: a green ▲ marks an upgrade, NEW an item you haven\'t opened. Lock what you want to keep and salvage the rest for gold.'],
 ['train','Training','<path d="M12 3v18M5 10l7-7 7 7"/>',
  'Spend gold on permanent upgrades in Hero › Training. A gold button means you can afford it.'],
 ['mastery','Mastery','<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  'Each weapon path levels up as you fight with it; Shield levels up by blocking. At milestones you pick 1 of 2 mutations. Resetting picks is free.'],
 ['away','While you are away','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  `Your hero farms your best cleared stage at ${OFFLINE_EFF*100}% speed, for up to ${OFFLINE_CAP_S/3600} hours.`],
 ['save','Saving','<path d="M7 18a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.5A4 4 0 1 1 17 18z"/>',
  'The game saves on its own, and to your Claude account when cloud save is on. <b>Copy code</b> in Settings backs up your whole save.']];
const HELP_HTML=`<div class="shead"><h2>How to play</h2><button class="xbtn" data-a="closeModal" aria-label="Close">✕</button></div>
<div class="slist">${HELP_TOPICS.map(([k,n,ic,t])=>`<div class="htopic" data-k="${k}"><button class="srow" data-a="helpTopic" data-k="${k}" aria-expanded="false">
 <span class="sic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg></span><span class="sn">${n}</span><span class="chev">›</span></button>
 <div class="hbody">${t}</div></div>`).join('')}</div>
<button class="btn hback" data-a="helpBack">‹ Settings</button>`;
// Accordion: opening a topic closes the others; tapping the open one closes it
function helpTopic(k){for(const t of document.querySelectorAll('#mcard .htopic')){const on=t.dataset.k===k&&!t.classList.contains('open');
 t.classList.toggle('open',on);t.querySelector('button').setAttribute('aria-expanded',String(on));}}
