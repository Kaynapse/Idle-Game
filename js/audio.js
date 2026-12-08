// Sound: play(name) is the only way the game makes sound (synth recipes or audio files from SOUNDS in config.js).
'use strict';

// ================= AUDIO =================
// The audio context is made on the first tap or key press (mobile browsers only allow sound after one). Without Web Audio,
// or if anything fails, the game is silent.
let AC=null,noiseB=null;const sndLast={},sndHist={},sndBuf={};
function audioUnlock(){if(AC)return;try{const C=window.AudioContext||window.webkitAudioContext;if(C){AC=new C();if(AC.resume)AC.resume();}}catch(e){AC=null;}}
addEventListener('pointerdown',audioUnlock,true);addEventListener('keydown',audioUnlock,true);
// Plays a sound unless: Sound is off or at 0%, the page is hidden, offline progress is being worked out (R.quiet), audio
// isn't unlocked yet, or the same sound played less than its gap ago. Returns what it played ({name,vol,rate}) or false.
function play(name){const s0=SOUNDS[name],s=typeof s0==='string'?{file:s0}:s0;
 if(!s||!AC||!S.sound||!(S.volume>0)||document.hidden||R.quiet)return false;
 const now=performance.now();if(now-(sndLast[name]??-1e9)<(s.gap??50))return false;sndLast[name]=now;
 let vol=S.volume*(s.v??1);
 if(s.crowd){const h=(sndHist[name]||[]).filter(t=>now-t<500);h.push(now);sndHist[name]=h;vol*=Math.max(0.4,1/(1+0.2*(h.length-1)));}
 const rate=1+(Math.random()*2-1)*SND_PITCH;
 try{s.file?playFile(s.file,vol,rate):synth(s,vol,rate);}catch(e){return false;}
 return {name,vol,rate};}
// Audio file: loaded once (the first play while it loads is silent), then played with the volume and pitch above
function playFile(path,vol,rate){const b=sndBuf[path];
 if(b===undefined){sndBuf[path]=null;fetch(path).then(r=>r.arrayBuffer()).then(x=>AC.decodeAudioData(x)).then(x=>{sndBuf[path]=x;}).catch(()=>{});return;}
 if(!b)return;const src=AC.createBufferSource(),g=AC.createGain();src.buffer=b;src.playbackRate.value=rate;g.gain.value=vol;
 src.connect(g);g.connect(AC.destination);src.start();}
function synth(s,vol,rate){const t0=AC.currentTime,d=s.d,a=s.a??0.004;
 (s.notes||[1]).forEach((m,i)=>{const t=t0+i*(s.step||0),g=AC.createGain();let src,node;
  if(s.w==='noise'){if(!noiseB){noiseB=AC.createBuffer(1,AC.sampleRate/2,AC.sampleRate);const ch=noiseB.getChannelData(0);for(let k=0;k<ch.length;k++)ch[k]=Math.random()*2-1;}
   src=AC.createBufferSource();src.buffer=noiseB;src.playbackRate.value=rate;}
  else{src=AC.createOscillator();src.type=s.w;src.frequency.setValueAtTime(s.f*m*rate,t);if(s.to)src.frequency.exponentialRampToValueAtTime(s.to*m*rate,t+d);}
  node=src;for(const [k,type] of [['lp','lowpass'],['hp','highpass']])if(s[k]){const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=s[k];node.connect(fl);node=fl;}
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  node.connect(g);g.connect(AC.destination);src.start(t);src.stop(t+d+0.02);});}
