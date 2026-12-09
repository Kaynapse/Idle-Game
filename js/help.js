// In-game help (How to play, opened from ⚙ Settings): six short topics, one open at a time.
'use strict';

// ================= HELP (player-facing rules of thumb; exact numbers live in the Game Data Reference) =================
// [key, title, icon (inside of a 24×24 filled SVG, own colours, dark outline), text]
const HELP_TOPICS=[
 ['fight','Fighting','<path d="M14.5 3H21v6.5L9.5 21 3 14.5z" fill="#ffb05a"/><path d="M8 13l3 3"/>',
  `Your hero fights on his own. Defeat ${KILLS_PER_STAGE} enemies to clear a stage; every 10th stage is a boss to beat within ${BOSS_TIME_S}s. <b>Auto-push</b> moves on after each clear; fall on a new stage and you go back one to farm.`],
 ['gear','Gear','<path d="M4.5 8h15l-1.2 13H5.7z" fill="#ffb05a"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  'Enemies drop items; rarer ones have extra stats. Tap an item to compare it: a green ▲ marks an upgrade, NEW an item you haven\'t opened. Lock what you want to keep and salvage the rest for gold.'],
 ['train','Training','<path d="M12 2.5l8.5 8.5H15v10.5H9V11H3.5z" fill="#ffb51f"/>',
  'Spend gold on permanent upgrades in Hero › Training. A gold button means you can afford it.'],
 ['mastery','Mastery','<path d="M12 2.5l2.8 5.9 6.4.8-4.8 4.4 1.3 6.4L12 16.8l-5.7 3.2 1.3-6.4L2.8 9.2l6.4-.8z" fill="#ffd34a"/>',
  'Each weapon path levels up as you fight with it; Shield levels up by blocking. At milestones you pick 1 of 2 mutations. Resetting picks is free.'],
 ['away','While you are away','<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z" fill="#7af2ff"/>',
  `Your hero farms your best cleared stage at ${OFFLINE_EFF*100}% speed, for up to ${OFFLINE_CAP_S/3600} hours.`],
 ['save','Saving','<path d="M7 19a4.5 4.5 0 0 1-.3-9 5.5 5.5 0 0 1 10.6-1.4A5.2 5.2 0 1 1 17.5 19z" fill="#cfd6e6"/>',
  'The game saves on its own, and to your Claude account when cloud save is on. <b>Copy code</b> in Settings backs up your whole save.']];
const HELP_HTML=`<div class="shead"><h2>How to play</h2><button class="xbtn" data-a="closeModal" aria-label="Close">✕</button></div>
<div class="slist">${HELP_TOPICS.map(([k,n,ic,t])=>`<div class="htopic" data-k="${k}"><button class="srow" data-a="helpTopic" data-k="${k}" aria-expanded="false">
 <span class="sic"><svg width="22" height="22" ${SVG_OUT}>${ic}</svg></span><span class="sn">${n}</span><span class="chev">›</span></button>
 <div class="hbody">${t}</div></div>`).join('')}</div>
<button class="btn hback" data-a="helpBack">‹ Settings</button>`;
// Accordion: opening a topic closes the others; tapping the open one closes it
function helpTopic(k){for(const t of document.querySelectorAll('#mcard .htopic')){const on=t.dataset.k===k&&!t.classList.contains('open');
 t.classList.toggle('open',on);t.querySelector('button').setAttribute('aria-expanded',String(on));}}
