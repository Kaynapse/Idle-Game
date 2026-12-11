// Arena backgrounds: pixel-art places, drawn once per chapter into an off-screen canvas from the layers listed in ARENA_SCENES (config.js).
'use strict';

// ================= ARENAS =================
// Same chapter → same numbers → same picture
function arenaRng(ch){let a=Math.imul(ch,0x9E3779B1)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};}
// Colour change for a chapter without a scene of its own: a small hue shift, and night in the void act
function arenaTint(ch){const F=ARENA_FALLBACK,n=Math.floor((ch-1)/2),dh=n?F.hue[(n-1)%F.hue.length]:0,[ks,kl]=paletteFor(ch)==='void'?F.night:[1,1];
 return hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),M=Math.max(r,g,b),m=Math.min(r,g,b),c=M-m,l=(M+m)/2,
   s=c?c/(1-Math.abs(2*l-1)):0,h=!c?0:M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4;
  return `hsl(${(h*60+dh+360)%360},${s*ks*100}%,${l*kl*100}%)`;};}

let arenaImg=null,arenaKey='',arenaFill='#000';// arenaFill = the place's ground colour, which draw() clears each frame with
// The current chapter's background at art resolution; redrawn when the chapter or the arena's size changes, and when the browser has
// thrown the picture away (phones do that to off-screen canvases while the app is in the background; see repaintCaches() in render.js)
function arenaImage(){const V=VIEW,W=Math.ceil(cv.width/V.s),H=Math.ceil(cv.height/V.s),key=S.chapter+'|'+W+'x'+H;
 if(key!==arenaKey||arenaImg.getContext('2d').isContextLost?.()){arenaKey=key;arenaImg=document.createElement('canvas');arenaImg.width=W;arenaImg.height=H;
  for(const ev of['contextlost','contextrestored'])arenaImg.addEventListener(ev,()=>{arenaKey='';});
  arenaFill=paintArena(arenaImg.getContext('2d'),W,H,Math.round((ARENA_GROUND.horizon*V.k+V.oy)/V.s),S.chapter);}
 return arenaImg;}

// W×H art pixels; hz = the horizon's row. Layers go back to front. Returns the main ground colour.
function paintArena(g,W,H,hz,ch){const w=worldOf(ch),sc=ARENA_SCENES[w.scene],A=arenaKit(g,W,H,hz,arenaRng(w.own&&sc.seed||ch),w.own?h=>h:arenaTint(ch));
 A.G=A.C(sc.ground);A.P=sc.path?A.C(sc.path.c):[];
 skyLayer(A,sc.sky);
 for(const d of sc.disc||[])discLayer(A,d);
 for(const h of sc.horizon)HORIZON[h.type](A,h);
 groundLayer(A,sc);
 if(sc.path)pathLayer(A,sc.path);
 for(const f of sc.features)FEATURE[f.type](A,f,A.c(f.c||[]));
 return A.G[1];}

// What every layer draws with: sizes, the scene's random numbers, colours, and hard-pixel shapes
function arenaKit(g,W,H,hz,rnd,tint){const gh=H-hz,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),C=list=>list.map(tint);// ri = whole number from a to b
 const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 // Filled ellipse; rough = ragged row ends
 const oval=(x,y,rx,ry,c,rough=0)=>{for(let dy=-ry;dy<=ry;dy++){const w=Math.floor(rx*Math.sqrt(Math.max(0,1-dy*dy/((ry+.5)**2)))),a=rough?ri(0,rough):0,b=rough?ri(0,rough):0;
  if(2*w+1-a-b>0)px(x-w+a,y+dy,2*w+1-a-b,1,c);}};
 const spot=()=>{const y=hz+4+rnd()*(gh-4);return[ri(0,W),Math.round(y),0.45+0.55*(y-hz)/gh];};// random ground point; smaller things near the horizon
 return{g,W,H,hz,gh,rnd,ri,px,oval,spot,tint,C,c:v=>Array.isArray(v)?C(v):tint(v),
  // f.n things, or one per f.per pixels of ground
  each:(f,fn)=>{for(let k=0,n=f.n??W*gh/f.per;k<n;k++)fn(spot(),k);},
  gap:Math.round(Math.min(W/ARENA_W,H/ARENA_H)*ARENA_GROUND.gap)};}// rows below the horizon where nobody ever stands

// ---- sky ----
// Stepped bands with one dithered row between steps; stars = {per: one star per so many columns, h: how far down, c}
function skyLayer({W,hz,px,ri,c,C},s){const sky=C(s.c);
 sky.forEach((k,i)=>{const y0=Math.round(hz*i/sky.length);px(0,y0,W,hz-y0+1,k);if(i)for(let x=0;x<W;x+=2)px(x,y0-1,1,1,k);});
 if(s.stars){const col=c(s.stars.c);for(let k=0;k<W/s.stars.per;k++)px(ri(0,W),ri(0,hz*s.stars.h),1,1,col);}}
// Sun, moon or planet. x = share of the width, or pixels from the right when negative; y = share of the sky (at least min, plus dy).
// craters = [dx,dy,rx,ry] in c2, bits = [dx,dy,w,h,colour]; planet = a huge one instead, partly off-screen (see bigPlanet)
function discLayer(A,d){if(d.planet)return bigPlanet(A,d);const x=d.x<0?A.W+d.x:Math.round(A.W*d.x),y=Math.max(d.min||0,Math.round(A.hz*d.y))+(d.dy||0);
 A.oval(x,y,d.r,d.r,A.tint(d.c));
 for(const [a,b,rx,ry] of d.craters||[])A.oval(x+a,y+b,rx,ry,A.tint(d.c2));
 for(const [a,b,w,h,c] of d.bits||[])A.px(x+a,y+b,w,h,A.tint(c));}
// Radius = share r of the width, its lower edge at share y of the sky. Cloud bands from the ramp c; night falls on the lower left.
function bigPlanet({W,hz,px,C},d){const R=Math.round(W*d.r),cx=Math.round(W*d.x),cy=Math.round(hz*d.y)-R,ramp=C(d.c),[band,dark]=C([d.band,d.dark]);
 for(let y=Math.max(0,cy-R);y<=Math.min(hz,cy+R);y++){const dy=y-cy,w=Math.floor(Math.sqrt(R*R-dy*dy));
  for(let x=Math.max(0,cx-w);x<=Math.min(W-1,cx+w);x++){const q=y+Math.sin(x/17)*2.5,sh=Math.hypot(x-cx-R*.09,dy+R*.015)/R,
    col=q>hz*.24&&q<hz*.34?band:ramp[(x+y)%2&&q%9<1?0:Math.floor(q/(hz*.17))%ramp.length];
   px(x,y,1,1,sh>.99||sh>.97&&(x+y)%2?dark:col);}}}

// ---- horizon ----
const HORIZON={
 city({W,hz,px,ri,rnd,tint},h){const city=tint(h.c),light=tint(h.light);
  for(let x=-ri(0,5);x<W;){const w=ri(7,17),t=Math.round(hz*(.1+rnd()*.34));px(x,hz-t,w,t,city);if(rnd()<.25)px(x+(w>>1),hz-t-4,1,4,city);
   for(let wy=hz-t+3;wy<hz-4;wy+=4)for(let wx=x+2;wx<x+w-2;wx+=3)if(rnd()<.28)px(wx,wy,1,2,light);
   x+=w+(rnd()<.3?ri(1,4):0);}},
 mesas({W,hz,px,ri,tint},h){const c=tint(h.c);
  for(let x=0,t=ri(5,12);x<W;x+=ri(5,12)){t=Math.max(2,Math.min(hz*.4,t+ri(-5,5)));px(x,hz-t,13,t+1,c);}},
 // single flat-topped hills, n of them
 buttes({W,hz,px,ri,rnd,tint},h){const c=tint(h.c);
  for(let k=0;k<h.n;k++){const w=ri(16,38),t=Math.round(hz*(h.h[0]+rnd()*(h.h[1]-h.h[0]))),x=Math.round(W*(k+rnd()*.7)/h.n);
   for(let r=0;r<=t;r++){const o=Math.round((r/t)**2*7);px(x-o,hz-t+r,w+2*o,1,c);}}},
 // two rows of pines, far then near
 treeline({W,hz,px,ri,rnd,C},h){C(h.c).forEach((c,j)=>{const [lo,hi]=h.h[j];px(0,hz-Math.round(hz*lo*.5),W,Math.round(hz*lo*.5)+1,c);
  for(let x=-ri(0,5);x<W+6;x+=ri(4,8)){const t=Math.round(hz*(lo+rnd()*(hi-lo)));
   for(let r=0;r<t;r++){const o=Math.floor((r/t)*t*.22+(r%4)*.6);px(x-o,hz-t+r,2*o+1,1,c);}}});},
 // rolling or jagged hills; c = [body, cap]; stripes = layered terraces in both colours
 ridge({W,hz,px,ri,rnd,C},h){const [c0,c1]=C(h.c),a=rnd()*6,b=rnd()*6,[lo,hi]=h.h;let j=0;
  for(let x=0;x<W;x+=2){if(h.jag)j=Math.max(-h.jag,Math.min(h.jag,j+ri(-2,2)));
   const f=.5+.3*Math.sin(x/41+a)+.2*Math.sin(x/17+b);let t=Math.max(2,Math.round(hz*(lo+(hi-lo)*f)+j));if(h.stripes)t-=t%3;
   px(x,hz-t,2,t+1,c0);
   if(h.stripes)for(let y=3;y<t;y+=6)px(x,hz-y-3,2,3,c1);
   else if(c1)px(x,hz-t,2,h.jag?Math.max(1,Math.round(t-hz*lo*.8)):1,c1);}},
 // launch tower and rocket on the right, floodlight beams behind them
 tower({W,hz,px,tint,C},h){const c=tint(h.c),amber=tint(h.light),[r0,r1]=C(h.rocket),beam=tint(h.beam),t=Math.round(hz*.6),x=W-46,y=hz-t;
  for(const [bx,d] of [[W-96,-1],[W-70,1],[W-24,1]])for(let r=0;r<hz*.85;r++){const o=Math.round(r*.35)*d;for(let q=0;q<2+r*.1;q++)if((q+r)%2===0)px(bx+o+q,hz-r,1,1,beam);}
  px(0,hz-4,W,5,c);px(22,hz-12,30,9,c);px(52,hz-8,16,5,c);px(30,hz-16,10,5,c);px(26,hz-8,1,1,amber);px(44,hz-8,1,1,amber);// low buildings
  px(x,y,2,t,c);px(x+11,y,2,t,c);px(x+5,y-5,2,5,c);
  for(let r=0;r<t;r+=10){px(x,y+r,13,1,c);for(let q=0;q<10&&r+q<t;q++){px(x+1+q,y+r+q,1,1,c);px(x+11-q,y+r+q,1,1,c);}}
  for(let r=5;r<t;r+=10)px(x+(r%20<10?0:11),y+r,2,1,amber);px(x+5,y-6,2,1,amber);
  const rx=x-13,ry=hz-Math.round(hz*.52);px(rx-1,ry+10,10,1,c);px(x-6,ry+14,6,1,c);// rocket and its arm
  for(let r=0;r<hz-ry;r++){const w=r<7?1+Math.floor(r*.5)*2:7;px(rx+4-(w>>1),ry+r,w,1,r0);px(rx+4,ry+r,(w>>1)+1,1,r1);}
  px(rx-1,hz-9,2,9,r1);px(rx+8,hz-9,2,9,r1);px(rx+1,ry+16,7,2,c);},
 // the far wall of a canyon; its side walls are the feature 'walls'
 cliffs({W,hz,px,ri,tint},h){const c=tint(h.c),line=tint(h.line);
  for(let x=0,t=hz*.3;x<W;x+=ri(3,9)){t=Math.max(hz*.2,Math.min(hz*.4,t+ri(-2,2)));px(x,hz-Math.round(t),10,Math.round(t)+1,c);}
  for(const y of [.07,.14])px(0,hz-Math.round(hz*y),W,1,line);},
 // one huge shallow volcano across the whole width
 volcano({W,hz,px,C},h){const [c,rim]=C(h.c),m=W*.54,cw=W*.09;
  for(let x=0;x<W;x++){const d=Math.max(0,Math.abs(x-m)-cw)/(W*.5),t=Math.max(2,Math.round(hz*.5*(1-Math.min(1,d))**1.25+1)),in_=Math.abs(x-m)<cw,y=hz-t+(in_?Math.round(2-2*((x-m)/cw)**2):0);
   px(x,y,1,hz-y+1,c);if(in_)px(x,y,1,1,rim);else if(Math.abs(x-m)<cw+W*.05)px(x,y,1,1,rim);
   if(!in_&&(x*7)%23<5)px(x,y+3+(x*13)%9,1,2,rim);}}};

// ---- ground ----
// Fill, hedge = a low hedge on the horizon, patches = soft ovals (tone = ground colour, or [a,b,chance of a]), noise = specks
function groundLayer({W,hz,gh,px,oval,ri,rnd,each,G},sc){px(0,hz,W,gh,G[1]);
 if(sc.hedge)for(let x=0;x<W;x+=3){const h=ri(1,3);px(x,hz-h,3,h+2,G[0]);}
 for(const p of sc.patches)each(p,([x,y,z])=>oval(x,y,Math.round(ri(...p.rx)*z),Math.round(ri(...p.ry)*z),p.tone.length?G[rnd()<p.tone[2]?p.tone[0]:p.tone[1]]:G[p.tone],p.rough));
 if(sc.noise)each(sc.noise,([x,y])=>px(x,y,ri(...sc.noise.w),1,rnd()<.6?G[0]:G[2]));}
// Narrow at the horizon, wider towards the bottom, wobbly edges; w = [half-width at the top, how much it grows], bend = how far it winds
function pathLayer({W,H,hz,gh,px,ri,rnd,P},p){const ph=rnd()*6,[p0,p1,p2]=P;let el=0,er=0;
 for(let y=hz;y<H;y++){const t=(y-hz)/gh,half=p.w[0]+t*p.w[1],mid=W/2+Math.sin(y/46+ph)*(2+6*t)*(p.bend||1);
  if(y%2){el=Math.max(-3,Math.min(3,el+ri(-1,1)));er=Math.max(-3,Math.min(3,er+ri(-1,1)));}
  const a=Math.round(mid-half+el),b=Math.round(mid+half+er);px(a,y,b-a,1,p1);px(a,y,2,1,p0);px(b-2,y,2,1,p0);
  if(rnd()<.35)px(ri(a+3,b-6),y,ri(2,4),1,p0);if(rnd()<.2)px(ri(a+3,b-5),y,ri(1,3),1,p2);}}

// ---- features ---- (A = the kit, f = the config entry, c = its colours)
const FEATURE={
 tufts({each,px,rnd,G},f){each(f,([x,y])=>{px(x,y-2,1,3,G[2]);px(x+2,y-1,1,2,G[2]);px(x,y-2,1,1,G[3]);px(x+2,y-1,1,1,G[3]);if(rnd()<.5)px(x-2,y-1,1,2,G[2]);});},
 // crashed escape pod, bottom left
 pod({H,px,oval,ri,G,P,tint},f,[k0,k1,k2]){const X=32,Y=H-30,dark=tint(f.dark),tl=tint(f.glow);
  oval(X+2,Y+8,23,6,G[0],2);oval(X+2,Y+8,18,4,P[0],2);
  px(X+10,Y-12,9,3,dark);px(X+11,Y-11,7,2,k0);px(X+14,Y-9,5,4,k0);// broken fin
  oval(X,Y,16,11,dark);oval(X,Y,15,10,k0);oval(X-2,Y-1,12,8,k1);oval(X-4,Y-4,8,4,k2);
  px(X-13,Y+3,26,1,k0);for(let x=X-10;x<X+12;x+=5)px(x,Y+5,1,1,k2);// seam and rivets
  oval(X+3,Y-1,5,5,tl);oval(X+3,Y-1,4,4,dark);px(X+1,Y-3,2,1,tl);// window with a teal rim
  oval(X+2,Y+11,20,2,P[0],2);oval(X-6,Y+12,8,1,P[1],1);
  for(let k=0;k<7;k++){const s=2+(k>>1);px(X+14+k*3+ri(-1,1),Y-16-k*7,s,s,k%2?k1:k2);if(k>2)px(X+13+k*3,Y-14-k*7,2,2,k1);}},// smoke
 // dune ridges: a lit crest with shade under it that breaks up into dither
 ridges({W,hz,gh,px,rnd,G},f){for(const at of f.at){const y0=hz+gh*(at+(rnd()-.5)*.06),a=rnd()*6,b=rnd()*6;
  for(let x=0;x<W;x++){const y=Math.round(y0+Math.sin(x/52+a)*7+Math.sin(x/19+b)*2);px(x,y,1,1,G[3]);px(x,y+1,1,2,G[2]);px(x,y+3,1,4,G[0]);for(let k=0;k<6;k++)if((x+y+k)%2&&k<3||(x+k)%4===0)px(x,y+7+k,1,1,G[0]);}}},
 craters({each,oval,ri,G},f,[c]){each(f,([x,y,z])=>{const rx=Math.round(ri(8,17)*z),ry=Math.max(2,Math.round(rx*.42));
  oval(x+1,y+1,rx,ry,G[0]);oval(x-1,y-1,rx,ry,G[3]);oval(x,y,rx-1,ry-1>0?ry-1:1,G[0]);oval(x-1,y-1,Math.max(1,rx-4),Math.max(1,ry-2),c);oval(x+1,y+1,Math.max(1,rx-4),Math.max(1,ry-2),G[0]);});},
 // size = [from, to] (3-7 unless given): small rocks or boulders
 rocks({each,oval,px,ri,G},f,[r0,r1,r2]){each(f,([x,y,z])=>{const w=Math.max(2,Math.round(ri(...f.size||[3,7])*z)),h=Math.max(2,Math.round(w*.7));
  oval(x+1,y+h,w+1,1,G[0]);oval(x,y,w,h,r0);oval(x-1,y-1,Math.max(1,w-1),Math.max(1,h-1),r1);px(x-Math.ceil(w*.5),y-h+1,Math.max(1,w-1),1,r2);});},
 // canyon walls on both sides, three layers each, far to near. Their feet end above the ground that enemies walk on.
 walls({W,hz,px,ri,gap,tint},f,c){const line=tint(f.line);[2,1,0].forEach(j=>{const w=Math.round(W*.18*(.5+.25*j)),top=hz*(.02+.22*j);
  for(const side of [0,1]){let jag=0;for(let x=0;x<w;x++){if(x%3===0)jag=ri(-2,2);
   const u=x/w,y0=Math.max(0,Math.round(top+(hz*.75-top)*u**1.6+jag)),y1=hz+Math.round((gap-2)*(1-u)*(1-.28*j)),X=side?W-1-x:x;
   px(X,y0,1,Math.max(1,y1-y0),c[j]);px(X,y0,1,1,c[Math.min(2,j+1)]);
   for(let y=5+j*2;y<y1-1;y+=7+j)if(y>y0+2&&(x*3+y)%17>2)px(X,y,1,1,line);}}});},
 logs({each,px,oval,ri,G},f,[c0,c1]){each(f,([x,y,z])=>{const w=Math.round(ri(26,38)*z),h=Math.max(4,Math.round(9*z));oval(x+(w>>1),y+h,(w>>1)+2,1,G[0]);
  px(x,y+1,w,h-1,c0);px(x+1,y,w-2,1,c1);px(x+1,y+1,w-3,1,c1);px(x+4,y+3,w>>1,1,c1);px(x+w-4,y+1,4,h-2,c1);px(x+w-3,y+2,2,h-4,c0);px(x+(w>>2),y-2,1,2,c0);});},
 fireflies({each,px,rnd},f,[c0,c1]){each(f,([x,y])=>{px(x,y,1,1,c0);if(rnd()<.5)px(x+1,y,1,1,c1);if(rnd()<.3)px(x,y+1,1,1,c1);});},
 mushrooms({each,px},f,[cap,stem]){each(f,([x,y])=>{px(x,y,2,3,stem);px(x-2,y-2,6,2,cap);px(x-1,y-3,4,1,cap);px(x+5,y+1,1,2,stem);px(x+4,y,3,1,cap);});},
 // saguaro: trunk and two arms, lit on the left
 cacti({each,px,oval,ri,G},f,[c0,c1]){each(f,([x,y,z])=>{const h=Math.round(ri(30,40)*z),w=Math.max(3,Math.round(7*z)),a=Math.max(4,Math.round(h*.3));
  const bar=(X,Y,B,T)=>{px(X,Y,B,T,c0);px(X,Y,1,T,c1);};
  oval(x+2,y,w+3,1,G[0]);bar(x,y-h,w,h);px(x+1,y-h-1,w-2,1,c0);
  px(x-4,y-h+a+2,4,2,c0);bar(x-5,y-h+a-3,2,6);px(x+w,y-h+a+5,3,2,c0);bar(x+w+3,y-h+a-1,2,8);});},
 stumps({each,px,oval,G},f,[c]){each(f,([x,y],k)=>{oval(x+3,y,8,1,G[0]);px(x,y-6,7,6,c);px(x-2,y-1,11,2,c);px(x,y-8,2,2,c);px(x+5,y-9,2,3,c);px(x+3,y-7,1,1,c);px(x+7,y-4,k%2?4:2,1,c);px(x+1,y-6,5,1,G[2]);});},
 // jagged lines; c[1] = a dull glow inside
 cracks({each,px,ri,rnd},f,c){each(f,([x,y,z])=>{const n=Math.round(ri(8,15)*z),d=rnd()<.5?-1:1;let X=x,Y=y;
  for(let k=0;k<n;k++){const w=ri(2,4);px(d>0?X:X-w,Y,w+1,1,c[0]);if(c[1]){px(d>0?X:X-w,Y+1,w+1,1,c[0]);if(rnd()<.35)px(X,Y,ri(1,2),1,c[1]);}X+=d*w;Y+=rnd()<.75?1:-1;
   if(k===n>>1)for(let q=1;q<5;q++)px(X-d*q,Y+q,1,1,c[0]);}});},
 drifts({each,px,oval,ri,G},f,[c0,c1]){each(f,([x,y,z])=>{const rx=Math.round(ri(10,24)*z),ry=Math.max(2,Math.round(rx*.22));oval(x+2,y+2,rx,ry,G[0],2);oval(x,y,rx,ry,c0,1);oval(x-2,y-ry,Math.round(rx*.45),0,c1);oval(x-1,y-ry+1,Math.round(rx*.6),0,c1,3);});},
 pond({W,hz,gh,px,oval,ri,rnd,G},f,[c0,c1]){const x=Math.round(W*(.2+rnd()*.15)),y=Math.round(hz+gh*(.6+rnd()*.15)),rx=Math.round(W*.12),ry=Math.round(rx*.36);
  oval(x,y,rx+3,ry+2,G[3],2);oval(x,y+1,rx+1,ry+1,G[0],1);oval(x,y,rx,ry,c0,1);
  for(let k=0;k<5;k++){const w=ri(5,14),X=x+ri(-rx>>1,rx>>2),Y=y+ri(-ry+2,ry-3);px(X,Y,w,1,c1);px(X+2,Y+2,w>>1,1,c1);}},
 streaks({each,oval,ri,rnd},f,c){each(f,([x,y,z])=>oval(x,y,Math.round(ri(18,42)*z),ri(0,1),c[rnd()<.5?0:1],5));},
 spots({each,px,ri},f,[c]){each(f,([x,y])=>{px(x,y,ri(2,3),1,c);px(x+ri(-3,3),y+2,1,1,c);px(x+ri(-4,4),y-2,1,1,c);});},
 // long curved grooves in the ice, lit underneath
 troughs({W,hz,gh,px,rnd,G},f,[c]){for(let k=0;k<f.n;k++){const y0=hz+gh*(.18+.28*k+rnd()*.06),a=rnd()*6;for(let x=0;x<W;x++){const y=y0+Math.sin(x/(W*.22)+a)*gh*.05+x*gh*.00018;px(x,y,1,3,c);px(x,y+3,1,1,G[2]);if(x%3)px(x,y-1,1,1,G[0]);}}},
 // cooled lava: wavy dark bands with a lit upper edge
 flows({W,hz,gh,px,rnd,G},f,[c]){for(let k=0;k<f.n;k++){const y0=hz+gh*((k+.3+rnd()*.4)/f.n),a=rnd()*6,b=rnd()*6;for(let x=0;x<W;x++){const t=Math.round(9+5*Math.sin(x/33+b)+2*Math.sin(x/9+a)),y=Math.round(y0+Math.sin(x/47+a)*9+Math.sin(x/13+b)*2);px(x,y,1,t,c);px(x,y,1,1,G[2]);if((x+y)%3===0)px(x,y+t,1,2,c);}}},
 // parallel slanted grooves
 grooves({W,hz,gh,px,ri,G},f,[c]){const s=.32;for(let k=0;k<f.n;k++){const y0=hz+gh*((k+.2)/f.n)-W*s*.4+ri(-5,5);for(let x=0;x<W;x++){const y=Math.round(y0+x*s);if(y<hz+3)continue;px(x,y,1,2,c);if((x*7+k)%5)px(x,y+2,1,1,G[2]);}}},
 seams({W,H,hz,px},f,[c]){for(let x=f.every>>1;x<W;x+=f.every)px(x,hz,1,H-hz,c);for(let y=hz+f.every;y<H;y+=f.every)px(0,y,W,1,c);},
 // painted lines, and hazard stripes down the left edge
 stripes({W,H,hz,gh,px},f,[c,dark]){const w=10;for(let y=hz+6;y<H;y++)for(let x=0;x<w;x++)px(x,y,1,1,(x+y)%12<6?c:dark);px(w,hz+6,1,gh,dark);
  const y1=Math.round(hz+gh*.3),X=Math.round(W*.78);px(w+6,y1,W,1,c);for(let y=y1+6;y<H;y+=14)px(X,y,2,8,c);},
 scorch({each,oval,ri},f,[c]){each(f,([x,y,z])=>{const rx=Math.round(ri(14,26)*z);oval(x,y,rx,Math.round(rx*.4),c,4);for(let k=0;k<6;k++)oval(x+ri(-rx,rx)*1.3,y+ri(-rx,rx)*.5,ri(1,4),0,c);});},
 motes({each,px},f,[c]){each(f,([x,y])=>px(x,y,1,1,c));}};
