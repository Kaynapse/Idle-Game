// In-game help text (How to play, in ⚙ Settings). Player-facing rules of thumb only.
'use strict';

// ================= HELP (player-facing rules of thumb; exact numbers live in the Game Data Reference) =================
const HELP_HTML=`<h2>How it works</h2>
<details open><summary>Stages and bosses</summary><ul><li>Defeat ${KILLS_PER_STAGE} enemies to clear a stage. Stage 10 of each chapter is a boss.</li>
<li><b>Auto-push</b> moves on after each clear. <b>Farming</b> repeats the stage. Use ◀ ▶ to pick any stage you've reached.</li>
<li>Each new chapter is a big step up. If you hit a wall, farm for gear and training, then push again.</li>
<li>Die on a new stage: you go back one stage and start farming. Die on a stage you've cleared: it restarts.</li>
<li>Enemies come in types: fast rushers, tough brutes and swarms of small swarmers. Different weapons and mutations deal with each better.</li>
<li>Enemies arrive in different formations: packs, attacks from two sides, rings around you and swarms. Red markers warn you a moment before a ring or swarm appears.</li>
<li>Bosses must be beaten within ${BOSS_TIME_S}s; running out of time counts as a fall.</li>
<li>Bosses give full loot on the first kill and ${BOSS_DAILY} more times each per day.</li></ul></details>
<details><summary>Gear</summary><ul><li><b>Item level</b> is the stage an item dropped on. Higher item level means stronger base stats.</li>
<li><b>Rarity</b> boosts base stats and adds extra stats: Uncommon 1, Rare 2, Epic 3. Extra stats never weaken as you progress.</li>
<li>Tap an item in the Gear tab to see it. Its card compares it with what you wear: <b>DPS</b> is damage per second, <b>toughness</b> is how much damage you can take (HP and block). A green ▲ marks an upgrade; a light ring marks an item you haven't opened yet.</li>
<li><b>Greatswords</b> are two-handed: more damage and their own HP, but no shield. <b>Hammers</b> are one-handed and pair with your shield.</li>
<li>Tap <b>Salvage</b> under the bag to select items and turn them into gold. Lock (padlock) items you want to keep: locked items can't be salvaged. Auto-salvage for new drops is in ⚙ Settings.</li>
<li>A full bag salvages new drops (Epics always go in). Buy +5 slots at a time with gold from the button under the bag, up to 80.</li></ul></details>
<details><summary>Training</summary><p>Spend gold in the Hero tab on permanent upgrades. Some have a maximum level.</p></details>
<details><summary>Mastery and mutations</summary><ul><li>Each weapon path levels up as you fight with it. Shield mastery grows by blocking (one-handed weapons only).</li>
<li>At certain mastery levels you pick 1 of 2 mutations. Weapon mutations work while that weapon is equipped.</li>
<li>Resetting your picks is free for now.</li></ul></details>
<details><summary>While you're away</summary><p>Your hero keeps farming your best cleared stage at reduced speed, for up to ${OFFLINE_CAP_S/3600} hours. You'll get a summary when you return.</p></details>
<details><summary>Saving</summary><p>The game saves automatically, and syncs to your Claude account when cloud save is on. Use <b>Save now</b> before switching devices. <b>Copy code</b> in ⚙ Settings gives you your whole save as text: keep it as a backup, or load it in another browser.</p></details>
<button class="btn gold" style="width:100%;margin-top:12px" data-a="closeModal">Close</button>`;

