// Arena backgrounds: pixel-art Earth and Mars, drawn once per chapter into an off-screen canvas (colours in ARENA, config.js).
'use strict';

// ================= ARENAS =================
// Same chapter → same numbers → same picture
function arenaRng(ch){let a=Math.imul(ch,0x9E3779B1)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};}
const arenaKind=ch=>ch%2?'earth':'mars',isNight=ch=>paletteFor(ch)==='void';
// Colour change for a chapter: a small hue shift from chapter 3 on, and night in the void act
function arenaTint(ch){const n=Math.floor((ch-1)/2),dh=n?ARENA.hue[(n-1)%ARENA.hue.length]:0,[ks,kl]=isNight(ch)?ARENA.night:[1,1];
 return hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),M=Math.max(r,g,b),m=Math.min(r,g,b),c=M-m,l=(M+m)/2,
   s=c?c/(1-Math.abs(2*l-1)):0,h=!c?0:M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4;
  return `hsl(${(h*60+dh+360)%360},${s*ks*100}%,${l*kl*100}%)`;};}

let arenaImg=null,arenaKey='';
// The current chapter's background at art resolution; redrawn only when the chapter or the arena's size changes
function arenaImage(){const V=VIEW,W=Math.ceil(cv.width/V.s),H=Math.ceil(cv.height/V.s),key=S.chapter+'|'+W+'x'+H;
 if(key!==arenaKey){arenaKey=key;arenaImg=document.createElement('canvas');arenaImg.width=W;arenaImg.height=H;
  paintArena(arenaImg.getContext('2d'),W,H,Math.round((ARENA.horizon*V.k+V.oy)/V.s),S.chapter);}
 return arenaImg;}

function paintArena(g,W,H,hz,ch){const rnd=arenaRng(ch),tint=arenaTint(ch),P=ARENA[arenaKind(ch)],gh=H-hz;
 const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));// whole number from a to b
 const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 const C=list=>list.map(tint);
 // Filled ellipse in hard pixels; rough = ragged row ends
 const oval=(x,y,rx,ry,c,rough=0)=>{for(let dy=-ry;dy<=ry;dy++){const w=Math.floor(rx*Math.sqrt(Math.max(0,1-dy*dy/((ry+.5)**2)))),a=rough?ri(0,rough):0,b=rough?ri(0,rough):0;
  if(2*w+1-a-b>0)px(x-w+a,y+dy,2*w+1-a-b,1,c);}};
 const spot=()=>{const y=hz+4+rnd()*(gh-4);return[ri(0,W),Math.round(y),0.45+0.55*(y-hz)/gh];};// random ground point; smaller things near the horizon
 const bands=sky=>sky.forEach((c,i)=>{const y0=Math.round(hz*i/sky.length);px(0,y0,W,hz-y0+1,c);
  if(i)for(let x=0;x<W;x+=2)px(x,y0-1,1,1,c);});// stepped sky, one dithered row between steps

 if(arenaKind(ch)==='earth'){const [g0,g1,g2,g3]=C(P.ground),[p0,p1,p2]=C(P.path),city=tint(P.city),light=tint(P.light),[m0,m1]=C(P.moon);
  bands(C(P.sky));
  for(let k=0;k<W/16;k++)px(ri(0,W),ri(0,hz*.35),1,1,m1);// first stars
  const mx=W-30,my=Math.max(9,Math.round(hz*.3));oval(mx,my,7,7,m0);oval(mx-2,my-2,2,1,m1);oval(mx+3,my+3,1,1,m1);
  for(let x=-ri(0,5);x<W;){const w=ri(7,17),h=Math.round(hz*(.1+rnd()*.34));px(x,hz-h,w,h,city);if(rnd()<.25)px(x+(w>>1),hz-h-4,1,4,city);
   for(let wy=hz-h+3;wy<hz-4;wy+=4)for(let wx=x+2;wx<x+w-2;wx+=3)if(rnd()<.28)px(wx,wy,1,2,light);
   x+=w+(rnd()<.3?ri(1,4):0);}
  px(0,hz,W,gh,g1);
  for(let x=0;x<W;x+=3){const h=ri(1,3);px(x,hz-h,3,h+2,g0);}// hedge line on the horizon
  for(let k=0;k<W*gh/1500;k++){const [x,y,z]=spot();oval(x,y,Math.round(ri(9,26)*z),Math.round(ri(2,6)*z),g0,3);}
  for(let k=0;k<W*gh/5200;k++){const [x,y,z]=spot();oval(x,y,Math.round(ri(5,12)*z),Math.round(ri(1,2)*z),g2,3);}
  for(let k=0;k<W*gh/260;k++){const [x,y]=spot();px(x,y,ri(1,2),1,rnd()<.6?g0:g2);}
  // dirt path: narrow at the horizon, wider towards the bottom, wobbly edges
  const ph=rnd()*6;let el=0,er=0;
  for(let y=hz;y<H;y++){const t=(y-hz)/gh,half=6+t*20,mid=W/2+Math.sin(y/46+ph)*(2+6*t);
   if(y%2){el=Math.max(-3,Math.min(3,el+ri(-1,1)));er=Math.max(-3,Math.min(3,er+ri(-1,1)));}
   const a=Math.round(mid-half+el),b=Math.round(mid+half+er);px(a,y,b-a,1,p1);px(a,y,2,1,p0);px(b-2,y,2,1,p0);
   if(rnd()<.35)px(ri(a+3,b-6),y,ri(2,4),1,p0);if(rnd()<.2)px(ri(a+3,b-5),y,ri(1,3),1,p2);}
  for(let k=0;k<W*gh/900;k++){const [x,y]=spot();px(x,y-2,1,3,g2);px(x+2,y-1,1,2,g2);px(x,y-2,1,1,g3);px(x+2,y-1,1,1,g3);if(rnd()<.5)px(x-2,y-1,1,2,g2);}// tufts
  // crashed escape pod, bottom left
  {const [k0,k1,k2]=C(P.pod),X=32,Y=H-30,tl=tint(P.glow);
   oval(X+2,Y+8,23,6,g0,2);oval(X+2,Y+8,18,4,p0,2);
   px(X+10,Y-12,9,3,city);px(X+11,Y-11,7,2,k0);px(X+14,Y-9,5,4,k0);// broken fin
   oval(X,Y,16,11,city);oval(X,Y,15,10,k0);oval(X-2,Y-1,12,8,k1);oval(X-4,Y-4,8,4,k2);
   px(X-13,Y+3,26,1,k0);for(let x=X-10;x<X+12;x+=5)px(x,Y+5,1,1,k2);// seam and rivets
   oval(X+3,Y-1,5,5,tl);oval(X+3,Y-1,4,4,city);px(X+1,Y-3,2,1,tl);// window with a teal rim
   oval(X+2,Y+11,20,2,p0,2);oval(X-6,Y+12,8,1,p1,1);
   for(let k=0;k<7;k++){const s=2+(k>>1);px(X+14+k*3+ri(-1,1),Y-16-k*7,s,s,k%2?k1:k2);if(k>2)px(X+13+k*3,Y-14-k*7,2,2,k1);}}// smoke
 }else{const [g0,g1,g2,g3]=C(P.ground),[r0,r1,r2]=C(P.rock),sky=C(P.sky),md=tint(P.moon);
  bands(sky);
  const mx=Math.round(W*.74),my=Math.max(7,Math.round(hz*.28));oval(mx,my,4,4,md);px(mx+3,my-3,2,2,sky[0]);px(mx-2,my,2,1,r2);oval(Math.round(W*.2),my+6,2,2,md);// Phobos (lumpy) and Deimos
  for(let x=0,h=ri(5,12);x<W;x+=ri(5,12)){h=Math.max(2,Math.min(hz*.4,h+ri(-5,5)));px(x,hz-h,13,h+1,g0);}// mesas on the horizon
  px(0,hz,W,gh,g1);
  for(let k=0;k<W*gh/2600;k++){const [x,y,z]=spot();oval(x,y,Math.round(ri(10,30)*z),Math.round(ri(1,4)*z),rnd()<.65?g0:g2,4);}
  for(let k=0;k<W*gh/300;k++){const [x,y]=spot();px(x,y,ri(2,6),1,rnd()<.6?g0:g2);}// wind ripples
  // dune ridges: a lit crest with shade under it that breaks up into dither
  for(const f of[.16,.44,.74]){const y0=hz+gh*(f+(rnd()-.5)*.06),a=rnd()*6,b=rnd()*6;
   for(let x=0;x<W;x++){const y=Math.round(y0+Math.sin(x/52+a)*7+Math.sin(x/19+b)*2);px(x,y,1,1,g3);px(x,y+1,1,2,g2);px(x,y+3,1,4,g0);for(let k=0;k<6;k++)if((x+y+k)%2&&k<3||(x+k)%4===0)px(x,y+7+k,1,1,g0);}}
  for(let k=0;k<5;k++){const [x,y,z]=spot(),rx=Math.round(ri(8,17)*z),ry=Math.max(2,Math.round(rx*.42));// craters
   oval(x+1,y+1,rx,ry,g0);oval(x-1,y-1,rx,ry,g3);oval(x,y,rx-1,ry-1>0?ry-1:1,g0);oval(x-1,y-1,Math.max(1,rx-4),Math.max(1,ry-2),r0);oval(x+1,y+1,Math.max(1,rx-4),Math.max(1,ry-2),g0);}
  for(let k=0;k<9;k++){const [x,y,z]=spot(),w=Math.max(2,Math.round(ri(3,7)*z)),h=Math.max(2,Math.round(w*.7));// basalt rocks
   oval(x+1,y+h,w+1,1,g0);oval(x,y,w,h,r0);oval(x-1,y-1,Math.max(1,w-1),Math.max(1,h-1),r1);px(x-Math.ceil(w*.5),y-h+1,Math.max(1,w-1),1,r2);}
 }}
