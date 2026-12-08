// Drawing the arena on the canvas.
'use strict';

// ================= RENDER (arena) =================
const cv=document.getElementById('cv'),cx=cv.getContext('2d');
// The canvas fills the arena box; the ARENA_W x ARENA_H world is scaled to fit it (sharp on high-density screens), centred.
// The floor continues into any leftover space (letterbox), so no black bars.
let VIEW={k:1,ox:0,oy:0};
function sizeCanvas(){const dpr=Math.min(window.devicePixelRatio||1,2),w=cv.clientWidth||ARENA_W,h=cv.clientHeight||ARENA_H;
 cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const k=Math.min(w/ARENA_W,h/ARENA_H)*dpr;
 VIEW={k,ox:(cv.width-ARENA_W*k)/2,oy:(cv.height-ARENA_H*k)/2};cx.setTransform(k,0,0,k,VIEW.ox,VIEW.oy);}
const sizeObs=new ResizeObserver(sizeCanvas);sizeObs.observe(cv);
function draw(){const c=cx,h=R.hero,V=VIEW,x0=-V.ox/V.k,y0=-V.oy/V.k,x1=(cv.width-V.ox)/V.k,y1=(cv.height-V.oy)/V.k;
 c.fillStyle='#1b1e24';c.fillRect(x0,y0,x1-x0,y1-y0);
 c.strokeStyle='#ffffff0a';c.lineWidth=1;c.beginPath();
 for(let g=Math.ceil(x0/30)*30;g<x1;g+=30){c.moveTo(g,y0);c.lineTo(g,y1);}for(let g=Math.ceil(y0/30)*30;g<y1;g+=30){c.moveTo(x0,g);c.lineTo(x1,g);}c.stroke();
 const mx=ARENA_W/2,my=ARENA_H/2,grd=c.createRadialGradient(mx,my,40,mx,my,Math.hypot(x1-x0,y1-y0)/2);grd.addColorStop(0,'#d8b25a10');grd.addColorStop(1,'#00000070');c.fillStyle=grd;c.fillRect(x0,y0,x1-x0,y1-y0);
 for(const f of R.fx)if(f.k==='r'){c.globalAlpha=f.life/0.35;c.strokeStyle=f.c;c.lineWidth=3;c.beginPath();c.arc(f.x,f.y,f.r*(1.2-f.life),0,7);c.stroke();c.globalAlpha=1;}
 // Warning markers for a ring/burst about to appear: faint red on the ground, under the enemies
 if(R.pending){const P=R.pending,sp=P.spots,k=1-P.t/SPAWN_PATTERNS[P.key].warn;c.globalAlpha=0.25+0.35*k;c.strokeStyle='#e0574c';c.fillStyle='#e0574c22';c.lineWidth=2;
  if(P.key==='burst'){const mx=sp.reduce((a,s)=>a+s.x,0)/sp.length,my=sp.reduce((a,s)=>a+s.y,0)/sp.length;c.beginPath();c.arc(mx,my,38,0,7);c.fill();c.stroke();}
  else for(const s of sp){c.beginPath();c.arc(s.x,s.y,ENEMY_ROLES[s.role].r+3,0,7);c.fill();c.stroke();}
  c.globalAlpha=1;}
 for(const e of R.enemies){
  c.fillStyle='#0006';c.beginPath();c.ellipse(e.x,e.y+e.r*0.8,e.r,e.r*0.4,0,0,7);c.fill();
  const ro=roleOf(e),ea=Math.atan2(h.y-e.y,h.x-e.x);
  if(!e.boss&&ro.speedLines&&e.moving){c.strokeStyle='#ffd0a088';c.lineWidth=1.5;c.lineCap='round';// rusher: 2 short streaks behind it
   for(const s of[-1,1]){const px=-Math.sin(ea)*s*3.5,py=Math.cos(ea)*s*3.5,bx=e.x-Math.cos(ea)*(e.r+2)+px,by=e.y-Math.sin(ea)*(e.r+2)+py;
    c.beginPath();c.moveTo(bx,by);c.lineTo(bx-Math.cos(ea)*8,by-Math.sin(ea)*8);c.stroke();}c.lineCap='butt';}
  c.fillStyle=e.boss?'#6d3fa0':ro.fill||`hsl(${e.hue},45%,${e.bleedT>0?50:38}%)`;c.strokeStyle=e.boss?'#d8b25a':ro.line;c.lineWidth=e.boss?2.5:ro.lw;
  c.beginPath();c.arc(e.x,e.y,e.r,0,7);c.fill();c.stroke();
  c.fillStyle='#ffe9b0';const es=e.r*0.35;
  for(const s of[-1,1]){c.beginPath();c.arc(e.x+Math.cos(ea+s*0.5)*es*1.4,e.y+Math.sin(ea+s*0.5)*es*1.4,e.r*0.13,0,7);c.fill();}
  if(e.boss){c.fillStyle='#d8b25a';c.beginPath();c.moveTo(e.x-10,e.y-e.r+2);c.lineTo(e.x-10,e.y-e.r-8);c.lineTo(e.x-5,e.y-e.r-3);c.lineTo(e.x,e.y-e.r-10);c.lineTo(e.x+5,e.y-e.r-3);c.lineTo(e.x+10,e.y-e.r-8);c.lineTo(e.x+10,e.y-e.r+2);c.fill();}
  if(e.stun>0){c.fillStyle='#ffd34d';for(let k=0;k<3;k++){const a=performance.now()/200+k*2.1;c.beginPath();c.arc(e.x+Math.cos(a)*e.r,e.y-e.r-4+Math.sin(a)*3,2,0,7);c.fill();}}
  if(e.hp<e.max&&!e.boss){const w=e.r*2.2;c.fillStyle='#000a';c.fillRect(e.x-w/2,e.y-e.r-8,w,3);c.fillStyle='#c8473d';c.fillRect(e.x-w/2,e.y-e.r-8,w*Math.max(0,e.hp/e.max),3);}}
 // hero: warrior with weapon and shield
 c.fillStyle='#0007';c.beginPath();c.ellipse(h.x,h.y+9,11,4,0,0,7);c.fill();
 const sw=h.swing>0?(1-h.swing/0.18):0,wa=h.swing>0?h.face-1.3+sw*2.6:h.face+0.7,wk=S.equip.weapon.kind,wc=RAR[S.equip.weapon.rar].c;
 if(h.swing>0){const r0=wk==='greatsword'?30:26,a0=h.face-1.3;// swing trail
  for(let k=0;k<3;k++){c.strokeStyle=`rgba(255,236,190,${0.32-k*0.09})`;c.lineWidth=7-k*2;c.beginPath();c.arc(h.x,h.y,r0-k*4,Math.max(a0,wa-1.6),wa);c.stroke();}}
 c.save();c.translate(h.x,h.y);c.rotate(wa);c.lineCap='round';
 if(wk==='greatsword'){c.strokeStyle='#5a4630';c.lineWidth=3;c.beginPath();c.moveTo(6,0);c.lineTo(12,0);c.stroke();c.strokeStyle=wc;c.lineWidth=2;c.beginPath();c.moveTo(12,-4);c.lineTo(12,4);c.stroke();c.strokeStyle='#dfe3ea';c.lineWidth=3.5;c.beginPath();c.moveTo(13,0);c.lineTo(36,0);c.stroke();}
 else{c.strokeStyle='#6b4f32';c.lineWidth=3;c.beginPath();c.moveTo(6,0);c.lineTo(26,0);c.stroke();c.fillStyle='#8d939e';c.strokeStyle=wc;c.lineWidth=1.5;c.fillRect(22,-7,9,14);c.strokeRect(22,-7,9,14);}
 c.restore();
 c.fillStyle='#b8923f';c.strokeStyle='#3a2c12';c.lineWidth=2;c.beginPath();c.arc(h.x,h.y,HERO_R,0,7);c.fill();c.stroke();
 c.fillStyle='#8a8f99';c.beginPath();c.arc(h.x,h.y-2,7,Math.PI,0);c.fill();c.fillStyle='#1b1e24';c.fillRect(h.x-5,h.y-3,10,2);
 if(!twoHanded()){const sa=h.face-1.1;c.fillStyle='#6b4f32';c.strokeStyle=RAR[S.equip.shield.rar].c;c.lineWidth=2;c.beginPath();c.arc(h.x+Math.cos(sa)*11,h.y+Math.sin(sa)*11,6.5,0,7);c.fill();c.stroke();}
 if(h.immune>0){c.strokeStyle='#7fd3ff';c.lineWidth=2;c.beginPath();c.arc(h.x,h.y,17,0,7);c.stroke();}
 // damage numbers: small grey-white hits, bigger gold crits, red for damage to the hero; they fade out
 c.textAlign='center';for(const f of R.fx)if(f.k==='t'){c.globalAlpha=Math.min(1,f.life/FX_TEXT_LIFE*2);c.fillStyle=f.c;c.font=`700 ${f.big?13:9}px Inter,sans-serif`;
  c.strokeStyle='#000a';c.lineWidth=2.5;c.strokeText(f.t,f.x,f.y);c.fillText(f.t,f.x,f.y);c.globalAlpha=1;}
 // loot beams: a pillar at the drop spot (Rare/Epic), then a glowing orb that arcs to the hero; Epic flashes the arena
 const L=LOOT_FX;for(const l of R.loot){if(l.t<0)continue;let ox=l.x,oy=l.y;
  if(l.t<l.pil){const H=L.pillarH,b=L.pillarW/2,t=L.pillarTop/2,g=c.createLinearGradient(0,l.y-H,0,l.y);g.addColorStop(0,l.c+'00');g.addColorStop(1,l.c);
   c.globalAlpha=Math.sin(Math.PI*l.t/l.pil)*L.pillarA;c.fillStyle=g;// upside-down cone: narrow at the drop spot, widening and fading upward
   c.beginPath();c.moveTo(l.x-b,l.y);c.lineTo(l.x-t,l.y-H);c.lineTo(l.x+t,l.y-H);c.lineTo(l.x+b,l.y);c.closePath();c.fill();c.globalAlpha=1;}
  else{const k=Math.min(1,(l.t-l.pil)/L.fly),e=k<0.5?2*k*k:1-2*(1-k)**2;ox=l.x+(h.x-l.x)*e;oy=l.y+(h.y-l.y)*e-Math.sin(Math.PI*k)*L.arc;}
  c.fillStyle=l.c;c.globalAlpha=0.3;c.beginPath();c.arc(ox,oy,L.orbR*2.2,0,7);c.fill();c.globalAlpha=1;c.beginPath();c.arc(ox,oy,L.orbR,0,7);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(ox,oy,L.orbR*0.45,0,7);c.fill();}
 if(R.flash>0){c.globalAlpha=L.flashA*R.flash/L.flash;c.fillStyle='#fff';c.fillRect(x0,y0,x1-x0,y1-y0);c.globalAlpha=1;}}

