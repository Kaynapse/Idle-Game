// Tuning numbers and content data: formulas, rarities, weapons, training, extra stats, mutations. Change balance here.
'use strict';

// ================= CONFIG (all tuning numbers live here) =================
// The arena is a portrait world of ARENA_W x ARENA_H units, scaled to fill the screen's arena box (letterboxed).
const SAVE_KEY='idleRpg_v0', ARENA_W=240, ARENA_H=380, HERO_R=11;
// Floating damage numbers: at most FX_TEXT_MAX on screen (oldest goes first), each lasts FX_TEXT_LIFE seconds.
const FX_TEXT_MAX=6, FX_TEXT_LIFE=0.6;
// Loot orbs (visual only). A drop's orb flies from the kill spot to the hero in fly s (eased, arcing arc units up); a kept Rare/Epic orb first
// glows at the kill spot for hold s. Epic also flashes the arena (flash s, flashA opacity). At most max in flight;
// extras skip to the burst. A boss's second drop starts stagger s later, offset units to the side. Salvaged drops fly as a salvC orb and end as gold text.
const LOOT_FX={max:8,fly:0.45,hold:0.5,flash:0.15,flashA:0.25,arc:18,orbR:3.5,stagger:0.12,offset:10,burstR:16,salvC:'#8a8f99',goldC:'#d8b25a'};
const STAGES_PER_CHAPTER=10, KILLS_PER_STAGE=20;
// Bag: starts at base slots; buy one grid row (+row slots) at a time, up to maxRows. Next row costs c0 * g^(rows bought).
const BAG={base:30,row:5,maxRows:10,c0:2000,g:4};
const invCap=()=>BAG.base+BAG.row*S.bagRows, bagCost=()=>BAG.c0*BAG.g**S.bagRows;
const OFFLINE_CAP_S=24*3600, OFFLINE_EFF=0.65, OFFLINE_MAX_KPS=0.15;
const BOSS_TIME_S=60;// a boss not beaten within this many seconds of game time counts as a fall
const DROP_CHANCE=0.03, PACK_EVERY=3.5, CLEAVE_R=50, BOSS_DAILY=5, MILESTONES=[5,15,30];
// Two-handed weapons have no Shield tree, so their path gets twice the milestones (6 picks, like weapon + shield).
const msFor=p=>p==='greatsword'?[5,10,15,20,25,30]:MILESTONES;
// c = rarity colour (tile frame, strip, icon, loot orb); t = lighter readable version for item names
const RAR=[{n:'Common',c:'#7d786e',t:'#b8b2a5',m:1,w:70},{n:'Uncommon',c:'#5e9a6b',t:'#8cc29a',m:1.3,w:22},{n:'Rare',c:'#5f8ec4',t:'#8fb2dc',m:1.7,w:7},{n:'Epic',c:'#8f6fc4',t:'#b9a2e0',m:2.3,w:1}];
const WEP={greatsword:{n:'Greatsword',aps:1.2,mult:1.25,range:30,twoHand:true},blunt:{n:'Hammer',aps:0.8,mult:1.4,range:26}};
const TWO_HAND_HP=0.6;// two-handed weapons carry 60% of a same-level shield's HP to make up for the empty slot
const twoHanded=()=>!!WEP[S.equip.weapon.kind].twoHand;
// Rarity rework: each rarity tier adds one random extra stat (affix). Affix values are fixed %, so they don't fade as item level rises.
// Extra-stat ranges depend on rarity: r = [Uncommon, Rare, Epic] as [min, max]. Ranges overlap so a great Rare roll can beat a poor Epic one.
const AFF={dmg:{n:'damage',r:[[.04,.08],[.06,.12],[.10,.18]]},aspd:{n:'attack speed',r:[[.03,.05],[.04,.08],[.07,.12]]},
 crit:{n:'crit chance',r:[[.01,.03],[.01,.05],[.04,.09]]},cdmg:{n:'crit damage',r:[[.10,.20],[.15,.30],[.25,.45]]},
 hp:{n:'max HP',r:[[.03,.07],[.05,.10],[.08,.15]]},block:{n:'block chance',r:[[.01,.03],[.02,.04],[.03,.06]]},
 regen:{n:'HP regen/s',r:[[.003,.006],[.005,.01],[.008,.015]]},gold:{n:'gold found',r:[[.05,.10],[.08,.15],[.12,.25]]},
 drop:{n:'item drop chance',r:[[.05,.12],[.10,.20],[.15,.30]]},xp:{n:'XP gained',r:[[.03,.07],[.05,.10],[.08,.15]]}};
const affRoll=(key,rar)=>{const [lo,hi]=AFF[key].r[Math.max(1,rar)-1];return +(lo+Math.random()*(hi-lo)).toFixed(3);};
const AFF_POOL={weapon:['dmg','aspd','crit','cdmg','hp','gold','xp','drop'],shield:['hp','block','regen','dmg','gold','drop']};
function rollAffixes(kind,rar){const pool=[...AFF_POOL[kind==='shield'?'shield':'weapon']],a={};
 for(let k=0;k<rar&&pool.length;k++){const key=pool.splice(Math.random()*pool.length|0,1)[0];a[key]=affRoll(key,rar);}
 return a;}
const affText=(k,v)=>`+${(v*100).toFixed(v<0.1&&k==='regen'?1:0)}% ${AFF[k].n}`;
const KIND_NAME={greatsword:'Greatsword',blunt:'Hammer',shield:'Shield'};
// src = where mastery XP comes from (Mastery tab header)
const PATHS={greatsword:{n:'Greatsword',src:'From greatsword damage'},shield:{n:'Shield',src:'From blocked damage (one-handed weapons only)'},blunt:{n:'Blunt',src:'From hammer damage'}};
// Mutations per path and milestone: [id, name, description, icon]. icon = the inside of a 24×24 stroke SVG (line icon).
const MUT={
 greatsword:{5:[['cleave','Cleave','Hits also strike enemies near the target for 50%.','<path d="M4 16c4-8 12-10 16-8"/><path d="M15 5l5 3-3 5"/>'],
   ['gsSpeed','Swiftness','+25% attack speed.','<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>']],
  10:[['momentum','Momentum','Each kill: +3% attack speed for 4s, stacks 5 times.','<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>'],
   ['heavy','Heavy Edge','+25% damage to enemies above 50% HP.','<path d="M12 3v14M6 11l6 6 6-6"/><path d="M5 21h14"/>']],
  15:[['bleed','Bleed','Crits make the enemy bleed for 60% of the hit over 3s.','<path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z"/>'],
   ['lifeKill','Bloodthirst','Each kill heals 3% max HP.','<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/>']],
  20:[['ironwill','Iron Will','Take 20% less damage while 3+ enemies are in reach.','<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'],
   ['secondwind','Second Wind','Dropping below 30% HP heals 20% max HP (every 30s).','<path d="M3 9h12a3 3 0 1 0-3-3M3 15h16a3 3 0 1 1-3 3"/>']],
  25:[['frenzy','Blood Frenzy','Each kill: +2% damage until the stage ends, up to +30%.','<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 2 1 3 2 3 4"/>'],
   ['guardbreak','Guardbreaker','Every 6th attack deals double damage and stuns 0.5s.','<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 6l-2 5h4l-2 5"/>']],
  30:[['whirl','Whirlwind','Every 10th attack hits all nearby enemies for 150%.','<path d="M12 12a2 2 0 1 0 2 2M12 12a5 5 0 1 1-5 5M12 12a8 8 0 1 0 8-8"/>'],
   ['exec','Executioner','Hits kill normal enemies under 15% HP.','<path d="M5 19L19 5M14 5h5v5"/><path d="M5 14l5 5"/>']]},
 shield:{5:[['shBlock','Guard','+10% block chance.','<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'],
   ['shHp','Stalwart','+25% max HP.','<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/><path d="M12 9v6M9 12h6"/>']],
  15:[['bash','Shield Bash','Blocking stuns the attacker for 1s.','<path d="M10 4l6 2.2v5c0 4-2.7 6.4-6 7.3-3.3-.9-6-3.3-6-7.3v-5z"/><path d="M19 8l3-1M19 12h3M19 16l3 1"/>'],
   ['thorns','Thorns','Blocking hits the attacker for 50% of your damage.','<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>']],
  30:[['bulwark','Bulwark','Every 5th block releases a 200% shockwave.','<path d="M3 20h18M4 20V8h16v12"/><path d="M4 12h16M4 16h16M9 8v4M15 8v4M12 12v4M9 16v4M15 16v4"/>'],
   ['fortress','Fortress','Immune to damage for 2s every 20s.','<path d="M4 21V8h3v3h3V8h4v3h3V8h3v13z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>']]},
 blunt:{5:[['sunder','Sunder','Hit enemies take +15% damage for 3s.','<path d="M4 4h16v16H4z"/><path d="M12 4l-2 5 4 3-3 4 1 4"/>'],
   ['knock','Knockback','Hits knock normal enemies back.','<circle cx="17" cy="12" r="3"/><path d="M3 12h9M9 8l4 4-4 4"/>']],
  15:[['stun','Concussion','Hits have a 20% chance to stun for 1s.','<path d="M12 4l1.5 3 3.3.5-2.4 2.3.6 3.2-3-1.6-3 1.6.6-3.2-2.4-2.3 3.3-.5z"/><path d="M5 18l1 2M19 18l-1 2M12 19v2"/>'],
   ['punish','Punish','Every 4th hit stuns 0.5s; stunned enemies take +60%.','<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>']],
  30:[['quake','Earthquake','Kills send out a 60% shockwave.','<path d="M2 17h5l2-5 3 7 3-10 2 8h5"/><path d="M4 22h16"/>'],
   ['crusher','Crusher','Every 5th hit deals triple damage.','<path d="M5 4h12v6H5z"/><path d="M11 10v11"/>']]}};
// Enemy roles. hp/dmg/loot(gold+XP)/drop are multipliers on the base enemy (grunt). spd = [min,max] px/s, atk = seconds between hits,
// r = size, pack = [min,max] per pack, prog = stage progress per kill, slot = share of the on-screen cap, from = first stage index
// (one new role per chapter for now), w = spawn weight among unlocked roles. noKnock / stunMul: crowd-control resistance.
// Look: fill (null = the grunt's random warm hue), line = outline colour, lw = outline width, speedLines = streaks while moving.
const ENEMY_ROLES={
 grunt:  {hp:1,   dmg:1,   spd:[36,48],atk:1.2,r:9, pack:[2,4],prog:1,  slot:1,  loot:1,   drop:1,  from:0, w:50,fill:null,     line:'#000',   lw:1.5},
 rusher: {hp:0.75,dmg:0.7, spd:[70,80],atk:0.8,r:7, pack:[2,3],prog:1,  slot:1,  loot:0.8, drop:0.8,from:10,w:25,fill:'#d9532b',line:'#000',   lw:1.5,speedLines:true},
 brute:  {hp:3,   dmg:2,   spd:[20,24],atk:1.8,r:14,pack:[1,1],prog:2,  slot:1,  loot:2.5, drop:2,  from:20,w:10,fill:'#4a4038',line:'#120d09',lw:3.5,noKnock:true,stunMul:0.5},
 swarmer:{hp:0.4, dmg:0.35,spd:[44,52],atk:1.0,r:6, pack:[5,8],prog:0.5,slot:0.5,loot:0.35,drop:0.3,from:30,w:15,fill:'#8fae3a',line:'#000',   lw:1.2}};
// Spawn patterns: how a wave arrives. w = weight among unlocked patterns, from = first stage index, wait = multiplier on the time
// to the next wave (big waves buy a longer pause, so enemies and stage progress per minute stay level), warn = seconds of red ground
// markers before the enemies appear. Boss stages use packs only. A wave that doesn't fit the free arena cap becomes a normal pack.
const SPAWN_PATTERNS={
 pack:  {w:60,from:0, wait:1},
 pincer:{w:20,from:4, wait:2},// two packs from opposite edges at once
 ring:  {w:12,from:10,wait:2.5,warn:0.6,count:[6,8],roles:['grunt','rusher'],radius:95},// evenly around the hero
 burst: {w:8, from:20,wait:2,  warn:0.6,count:[10,14],role:'swarmer',alt:{role:'rusher',count:[4,5]}}};// big swarm from a corner (alt until swarmers unlock)
const EMPTY_WAVE_S=0.8, WAVE_LOW_N=2;// with WAVE_LOW_N or fewer enemies left, the next wave comes after EMPTY_WAVE_S × the last pattern's wait
// Chapter boss, relative to a normal enemy of the stage. atk = seconds between hits, spd px/s, r size, gold/xp loot multipliers,
// adds = most other enemies on screen during a boss fight.
const BOSS={hp:38,dmg:1,atk:2,spd:28,r:20,gold:15,xp:10,adds:3};
const HERO_HP_PER_LVL=0.05;// +5% max HP per player level
// Scaling formulas
// Enemies grow faster than gear, with a jump every chapter: power from levels, training and mastery fills the gap.
const chap=i=>Math.floor(i/STAGES_PER_CHAPTER);
const enemyHp=i=>12*1.11**i*1.4**chap(i), enemyDmg=i=>1.6*1.08**i*1.35**chap(i), goldFor=i=>1.10**i, xpFor=i=>1.10**i;
const itemGrowth=il=>1.08**il, xpNeed=l=>30*1.25**(l-1), mNeed=l=>100*1.15**l;
// p = effect per level (0.1 = +10%), shown on the Training card as the total so far
const TRAIN={str:{n:'Strength',d:'+10% damage per level',p:0.1,c0:15,g:1.6},vit:{n:'Vitality',d:'+10% max HP per level',p:0.1,c0:15,g:1.6},
 haste:{n:'Haste',d:'+5% attack speed per level',p:0.05,c0:40,g:1.9,max:10},prec:{n:'Precision',d:'+1% crit chance per level',p:0.01,c0:30,g:1.75,max:25},
 fer:{n:'Ferocity',d:'+10% crit damage per level',p:0.1,c0:30,g:1.7}};
const trainCost=(k,l)=>TRAIN[k].c0*TRAIN[k].g**l;

// Sounds: name → synth recipe, or an audio file ("audio/hit.ogg", or {file:'audio/hit.ogg',v:0.5,gap:60}) to swap in later.
// Recipe: w = wave (sine, triangle, square, sawtooth or noise), f = start pitch (Hz), to = end pitch, d = length (s),
// a = attack (s), v = volume (0-1, × the master volume), lp / hp = low- / high-pass filter (Hz), notes = pitch ratios played
// one after another every step s (chimes), gap = minimum ms between two plays, crowd = quieter when it repeats quickly.
// Every play gets a random pitch of ±SND_PITCH. Cartoony and short; only rare moments (level up, boss, Epic) are loud.
// Hit flash: an enemy turns white for this long when hit (about 2 frames; crits 4 frames and fully white), a = white strength
const HIT_FLASH={hit:0.035,crit:0.07,hitA:0.55,critA:1};
const SND_PITCH=0.06, VOLUME_DEFAULT=0.6;
const SOUNDS={
 hit:     {w:'triangle',f:520,to:780,d:0.07,v:0.12,gap:60},
 crit:    {w:'triangle',f:660,to:1100,d:0.1,v:0.22,notes:[1,2],step:0.03,gap:80},
 bossHit: {w:'triangle',f:240,to:330,d:0.1,v:0.18,lp:1800,gap:60},
 kill:    {w:'sine',f:420,to:170,d:0.12,v:0.18,gap:80,crowd:true},
 hurt:    {w:'noise',d:0.12,v:0.22,lp:650,gap:250},
 block:   {w:'square',f:1400,to:1250,d:0.05,v:0.06,hp:900,gap:150},
 bossDown:{w:'triangle',f:330,to:440,d:0.4,v:0.4,notes:[1,1.25,1.5,2],step:0.09},
 fall:    {w:'sine',f:440,to:110,d:0.6,v:0.3},
 clear:   {w:'sine',f:660,to:990,d:0.12,v:0.22,notes:[1,1.5],step:0.07,gap:150},
 levelUp: {w:'sine',f:523,d:0.22,v:0.4,notes:[1,1.26,1.5,2],step:0.08,gap:300},
 loot0:   {w:'triangle',f:1200,d:0.04,v:0.08},
 loot1:   {w:'sine',f:880,d:0.12,v:0.15,notes:[1,1.5],step:0.05},
 loot2:   {w:'sine',f:988,d:0.25,v:0.25,notes:[1,1.26,1.5],step:0.06},
 loot3:   {w:'sine',f:784,d:0.45,v:0.4,notes:[1,1.26,1.5,2,2.52],step:0.07},
 coin:    {w:'square',f:1568,d:0.05,v:0.06,notes:[1,1.33],step:0.05,lp:5000},
 buy:     {w:'triangle',f:660,d:0.1,v:0.2,notes:[1,1.5],step:0.06},
 mutation:{w:'sine',f:392,d:0.35,v:0.32,notes:[1,1.5,2,3],step:0.06},
 tap:     {w:'sine',f:1000,to:800,d:0.025,v:0.05,gap:30}};

// What's new (⚙ Settings): newest first, one short line per change. Every patch adds its entry here.
const PATCH_NOTES=[
 ['0.4.94',["Later chapters are gentler: enemies and bosses gain less HP and damage from one chapter to the next","The chapter 7 boss can now be beaten after normal play instead of many retries"]],
 ['0.4.92',["Sound! Hits, crits, kills, loot, level ups, bosses and buttons all make cheerful little noises","Volume slider in ⚙ Settings (starts at 60%)","Enemies flash white when you hit them, brighter on crits","Blocking makes a soft shield clink"]],
 ['0.4.91',["Mastery is a tree of icons: tap one to read it, then choose it","How to play is six short topics, one open at a time","Settings is cleaner: Sound switch (for later), Auto-salvage, save status with how long ago it saved","The While you were away summary shows gold, levels, enemies, mastery and the items you found by rarity"]],
 ['0.4.9.9',["Hero › Stats is grouped into Offense, Defense and Bonuses, with one big tile per stat","Tap a stat to see how much comes from your gear","Damage per second now counts crits (same number as on item cards)","Training: each upgrade is a card showing its level and total bonus; gold button when you can afford it"]],
 ['0.4.9.8',["A one-time warning when your progress is only saved in this browser, plus a ⚠ Device only tag in ⚙ Settings","Copy code in ⚙ Settings gives you your whole save as text to keep as a backup","Load code brings a save back, in this or another browser"]],
 ['0.4.9.7',["Calmer rarity colours on items, cards, messages and loot orbs","Item tiles: dark with a rarity strip; NEW tag on items you haven't opened","Item card closes with a round ✕ (or tap outside)","How to play moved into ⚙ Settings; new cog icon"]],
 ['0.4.9.6',["Rare and Epic orbs glow where they dropped for a moment before flying to you","Epic drops flash the arena again"]],
 ['0.4.9.5',["Loot beams and the Epic flash are gone: drops are just orbs now","Item found messages now show at the top of the arena, under the boss bar"]],
 ['0.4.9.4',["Loot beams are softer: a dimmer cone that widens upward","Rare and Epic beams are now the same height"]],
 ['0.4.9.3',["Drops now fly to your hero as a glowing orb in the item's rarity colour","Rare and Epic drops light a pillar first; Epics also flash the arena","Auto-salvaged drops turn into gold on landing","Reduced motion setting: just a ring on the hero"]],
 ['0.4.9.2',["Buy more bag space: +5 slots at a time, up to 80, from the Gear tab","Bag count turns red when full (new drops get salvaged)","Gold ▲ on the Gear tab when you can afford more bag space"]],
 ['0.4.9.1',["What's new panel in ⚙ Settings (this one)","A gold dot on ⚙ means there are notes you haven't read"]],
 ['0.4.9',['Gear is a grid now; tap any item for its card','Salvage mode: select items, salvage with one tap','New items have a ring until you open them','Stats show what is base and what comes from gear','Swapping gear no longer heals you','Auto-salvage moved to ⚙ Settings']],
 ['0.4.8',['Menus slide up over the arena; the fight keeps running','Combat strip on top of menus: HP, progress, boss HP and timer','Close a menu with its tab, ✕, a tap on the strip or a swipe down']],
 ['0.4.7',['Full-screen arena, everything about 1.5× bigger','New HUD: big HP bar, action row, icon nav','Boss banner with name, HP and timer','Fewer, cleaner damage numbers']],
 ['0.4.6',['Gold ▲ when a training upgrade becomes affordable','Lock items to protect them from salvage','Epics drop locked and always fit in the bag']],
 ['0.4.5',['Nothing scrolls sideways on phones']],
 ['0.4.4',['One-screen layout: the page never scrolls']],
 ['0.4.3',['Boss fights last longer; the timer matters','Bosses bring at most 3 other enemies','Waves overlap, so the arena never empties']],
 ['0.4.2',['New wave patterns: pincers, rings and swarm bursts','Red markers warn before rings and swarms']],
 ['0.4.1',['New enemies: rushers, brutes and swarmers']],
 ['0.4.0',['Offline progress counts up to 24 hours','Bosses must be beaten within 60 seconds']]];
