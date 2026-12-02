/* =========================================================
   07 · Synthesized audio + broadcast HUD
   Audio is all synthesized (Web Audio); nothing recorded, no voices of announcers. The mixer:
     sources → Crowd / Effects / Music buses → Master → soft limiter → speakers
   and every bus also sends (post-fader) into one stadium reverb: a procedural impulse response sized to the venue (07e
   mixVenue: domes long and wet, big bowls a pre-delayed slap, small stadiums nearly dry). Settings → Graphics & sound has
   Master / Crowd / Effects / Music sliders (0–100 %, 80 % = unity) next to the Sound switch (`muted`).
   noise / tone / drop / knock play on the Effects bus unless A_OUT points elsewhere (crowd and band helpers set it).
   The crowd bed (ambStart / ambSet / ambStop) is layered loops: a low murmur, a voiced babble (rendered once, offline, from
   formant-filtered voices), a bright roar, a chant voice and the visitors' corner; 07e decides its energy and the one-shot
   reactions (cheers, groans, boos, applause). The score bug (#sb) is filled by hud() ten times a second.
   ========================================================= */
let AC=null,muted=false,NB=null,CB=null,AMB=null,hornAt=0,MIX=null,A_OUT=null;const CRB={};
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();const n=AC.sampleRate*2;NB=AC.createBuffer(1,n,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;mixBuild();setTimeout(crowdSynth,60)}catch(e){AC=null}}
  if(AC&&(AC.state==='suspended'||AC.state==='interrupted')&&!document.hidden){try{const p=AC.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}}
/* ---------- mixer ---------- */
const volOf=k=>{const s=typeof LG!=='undefined'&&LG&&LG.settings,v=s&&s[k]!=null?+s[k]:k==='volMusic'&&s&&s.fsVol!=null?Math.min(1,.8*s.fsVol):.8;return isFinite(v)?Math.max(0,Math.min(1,v)):.8};
const volGain=v=>Math.pow(v/.8,1.7);   // 80 % = unity; the curve keeps the low end of the slider usable
function mixBuild(){const A=AC,g=v=>{const n=A.createGain();n.gain.value=v;return n};
  const lim=A.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.2;
  const master=g(1),rv=A.createConvolver(),ret=g(.55);master.connect(lim).connect(A.destination);rv.connect(ret).connect(master);
  const bus=()=>{const b=g(1),s=g(0);b.connect(master);b.connect(s).connect(rv);return [b,s]};
  const [cr,crS]=bus(),[fx,fxS]=bus(),[mu,muS]=bus();MIX={master,lim,rv,ret,cr,crS,fx,fxS,mu,muS,duck:1,vk:''};mixLevels()}
function mixLevels(){if(!MIX||!AC)return;const t=AC.currentTime,set=(p,v)=>{try{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.06)}catch(e){p.value=v}};
  const pz=typeof CR!=='undefined'&&CR.pz?.35:1;   // the pause menu keeps Effects and Music down (07e mixPause)
  set(MIX.master.gain,muted?0:volGain(volOf('volMaster'))*MIX.duck);set(MIX.cr.gain,volGain(volOf('volCrowd')));set(MIX.fx.gain,volGain(volOf('volFx'))*pz);set(MIX.mu.gain,volGain(volOf('volMusic'))*pz)}
/* the level an HTML <audio> clip (an uploaded stadium sound) should play at on bus k */
function aVol(k,v){return muted?0:Math.max(0,Math.min(1,(v==null?1:v)*volGain(volOf('volMaster'))*volGain(volOf(k==='music'?'volMusic':k==='crowd'?'volCrowd':'volFx'))))}
/* stadium reverb: stereo decaying noise, pre-delay from the far stands, darker as it fades; len seconds */
function mixIR(len,pre,bright){const sr=AC.sampleRate,n=Math.floor(sr*(len+pre)),b=AC.createBuffer(2,n,sr),p0=Math.floor(sr*pre);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=p0;i<n;i++){const t=(i-p0)/sr,k=Math.min(.97,bright+t/len*.8);lp=lp*k+(Math.random()*2-1)*(1-k);d[i]=lp*Math.exp(-6.9*t/len)*(1+2*(1-k))}
    for(let r=0;r<5;r++){const at=p0+Math.floor(sr*(.012+Math.random()*.07)),a=.5/(r+1);for(let j=0;j<40&&at+j<n;j++)d[at+j]+=(Math.random()*2-1)*a*(1-j/40)}}
  return b}
const aOut=()=>A_OUT||(MIX?MIX.fx:AC.destination);
/* ---------- voices ---------- */
function noise(dur,freq,q,gain,type,delay){const t=AC.currentTime+(delay||0),s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NB;s.loop=true;f.type=type||'bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+Math.min(.25,dur*.2));g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(aOut());s.start(t,Math.random()*1.5);s.stop(t+dur+.05)}
/* a percussive noise hit: 1.5 ms attack, exponential decay (pads, claps, knocks, the boot on the ball) */
function knock(delay,dur,freq,q,gain,type){const t=AC.currentTime+(delay||0),s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NB;f.type=type||'bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.0015);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(aOut());s.start(t,Math.random()*1.5);s.stop(t+dur+.03)}
function tone(f,t0,d,type,g){const o=AC.createOscillator(),gn=AC.createGain();o.type=type||'square';o.frequency.value=f;const t=AC.currentTime+t0;gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(g||.05,t+.02);gn.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gn).connect(aOut());o.start(t);o.stop(t+d+.02)}
/* pitched hit with a downward sweep (toms, bass drum, pad thump) */
function drop(f0,f1,t0,d,g,type){const o=AC.createOscillator(),gn=AC.createGain(),t=AC.currentTime+t0;o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d*.8);gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(g,t+.006);gn.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gn).connect(aOut());o.start(t);o.stop(t+d+.02)}
const rr=(a,b)=>a+Math.random()*(b-a);
/* referee whistle: pea-whistle partials with a trill; v short | long | double | triple (none: a natural mix, mostly short) */
function whistle(v){if(!v){const r=Math.random();v=r<.1?'double':r<.28?'long':'short'}
  const n=v==='double'?2:v==='triple'?3:1,len=v==='long'?rr(.55,.7):v==='short'?rr(.2,.32):rr(.14,.19),det=rr(.97,1.03);for(let i=0;i<n;i++)whBlast(i*(len+.075),len,det)}
function whBlast(t0,len,det){const A=AC,t=A.currentTime+t0,o=A.createOscillator(),o2=A.createOscillator(),tr=A.createGain(),am=A.createOscillator(),amg=A.createGain(),g=A.createGain(),f0=3180*det;
  o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*.962,t+len);o2.frequency.setValueAtTime(f0*1.035,t);o2.frequency.linearRampToValueAtTime(f0*.997,t+len);
  tr.gain.value=.55;am.frequency.value=rr(40,52);amg.gain.value=.45;am.connect(amg).connect(tr.gain);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.008);g.gain.setValueAtTime(.05,t+Math.max(.01,len-.05));g.gain.exponentialRampToValueAtTime(.0001,t+len+.04);
  o.connect(tr);o2.connect(tr);tr.connect(g).connect(aOut());[o,o2,am].forEach(x=>{x.start(t);x.stop(t+len+.08)});noise(len,3600,4,.022,'bandpass',t0)}
/* the snap: the QB's cadence clap, then pads and helmets as the lines meet */
function snapSound(o){const clap=d=>{knock(d,.012,1600,.9,.2);knock(d+.008,.012,1900,.9,.16);knock(d+.017,.07,1500,.8,.14)};clap(0);
  const n=6+Math.floor(Math.random()*4);for(let i=0;i<n;i++){const d=rr(.1,.34);knock(d,rr(.025,.05),rr(900,2600),rr(5,12),rr(.04,.09));if(i%2)drop(rr(130,160),55,d,.09,rr(.06,.11))}
  noise(.26,260,.9,.12,'lowpass',.12)}
/* tackles, layered by size: pad crack + body thud + helmet clack on a big one + the ground + the pile (assists) */
function hitSound(o){o=o||{};const s=o.big?1:o.small?.45:.7,a=Math.min(3,o.assists|0);
  knock(0,.045,rr(1200,1700),1.1,.24*s);drop(rr(110,135),36,0,.3+.1*s,.44*s);noise(.16,240,1,.3*s,'lowpass');
  if(o.big||Math.random()<.35){knock(.004,.07,rr(2100,2500),15,.2*s);knock(.007,.05,rr(3200,3600),18,.1*s)}
  const gd=rr(.18,.28);noise(.22,160,.8,.2*s,'lowpass',gd);drop(80,40,gd,.25,.16*s);
  for(let i=0;i<a;i++){const d=.09+i*.08+Math.random()*.05;knock(d,.04,rr(1000,1900),1.2,.1);drop(rr(95,115),45,d,.2,.15)}}
/* the boot on the ball (kickoffs, punts, field goals): toe crack, leather pung, body thump */
function bootSound(o){o=o||{};const p=o.punt?.82:1;knock(0,.02,2800,.7,.26);drop(150*p,55,0,.16,.5);tone(255*p,0,.08,'sine',.07);noise(.18,180,1,.4,'lowpass')}
/* a catch: leather into hands; a contested one adds pads */
function catchSound(o){o=o||{};knock(0,.03,rr(850,1000),1.4,.16);drop(180,90,0,.09,.13);if(o.contested){knock(.02,.04,rr(1300,1800),1.1,.12);drop(120,45,.02,.2,.18)}}
function sfx(k,o){if(k==='thump'&&typeof haptic==='function'&&S.home&&!S.ff&&!S.simmed)haptic('kick');   // the boot on the ball: felt even with the sound off
  if(!AC||muted)return;try{
  if(k==='whistle')whistle(o);
  else if(k==='hike')snapSound(o);else if(k==='thump')bootSound(o);else if(k==='catch')catchSound(o);
  else if(k==='zip')noise(.15,2400,2,.2);else if(k==='cut')noise(.08,1400,2,.12);
  else if(k==='hit')hitSound(o);
  /* roar / groan: the engine speaks for the user's side; 07e turns that into the stadium's reaction (host fans vs visitors) */
  else if(k==='roar'){if(typeof crowdIntent==='function')crowdIntent(1,o);else{noise(2.8,650,.5,.3);noise(2.4,1500,.8,.12,'bandpass',.05)}if(typeof BC!=='undefined')BC.hype=Math.min(1,BC.hype+.25)}
  else if(k==='groan'){if(typeof crowdIntent==='function')crowdIntent(-1,o);else noise(1.2,350,.8,.18)}
  else if(k==='tap'){tone(1200,0,.03,'sine',.02)}
  else if(k==='fight'){if(typeof fsTakesFight==='function'&&fsTakesFight())return;/* 07b plays the team's fight song */const d0=performance.now()-hornAt<900?1.5:0;A_OUT=MIX&&MIX.mu;const n=[392,523,659,784,659,784,880,784];n.forEach((f,i)=>{tone(f,d0+.15+i*.14,.13,'square',.03);tone(f/2,d0+.15+i*.14,.13,'triangle',.03)})}
}catch(e){}A_OUT=null}
/* stadium horn: detuned sawtooth chord through an opening low-pass */
function stadHorn(){if(!AC||muted)return;try{hornAt=performance.now();const t=AC.currentTime+.03,lp=AC.createBiquadFilter(),g=AC.createGain();lp.type='lowpass';lp.Q.value=1.2;lp.frequency.setValueAtTime(300,t);lp.frequency.linearRampToValueAtTime(1500,t+.22);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075,t+.1);g.gain.setValueAtTime(.075,t+1.25);g.gain.exponentialRampToValueAtTime(.0001,t+1.85);lp.connect(g).connect(aOut());
  [110,138.6,164.8,110.6].forEach((f,i)=>{const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=(i-1.5)*7;o.connect(lp);o.start(t);o.stop(t+1.9)})}catch(e){}}
/* drumline cadence (original pattern): snare, tenors, bass; 16th notes at ~116 bpm. full = two bars + a unison hit. On the Music bus */
function drumline(full){if(!AC||muted)return;A_OUT=MIX&&MIX.mu;try{
  const st=60/116/4,S='x.xxx.x.x.xxx.x.x.xxx.x.xxxxxxxx',Tn='....x..x....x.......x..x..x.x...',B='x.......x..x....x.......x.x.....',n=full?32:16,tt=[330,270,215];let ti=0;
  for(let i=0;i<n;i++){const t0=.05+i*st;
    if(S[i]==='x'){const acc=i%4===0?1:.65;noise(.09,1900,.8,.13*acc,'bandpass',t0);tone(190,t0,.06,'triangle',.04*acc)}
    if(Tn[i]==='x'){const f=tt[ti++%3];drop(f,f*.78,t0,.14,.09,'sine')}
    if(B[i]==='x')drop(72,44,t0,.24,.22)}
  if(full){const t0=.05+n*st;drop(72,40,t0,.4,.28);noise(.25,1900,.7,.15,'bandpass',t0);drop(270,200,t0,.2,.1);noise(.6,6000,.6,.04,'highpass',t0)}
}catch(e){}A_OUT=null}
/* ---------- the crowd ----------
   Buffers, made once per session: CB a 5 s murmur (noise with a slow swell), CRB.roar a stereo pink-noise loop, CRB.clap
   applause, and from an OfflineAudioContext (async, ~40 formant-filtered voices each) CRB.bab (6 s looping walla),
   CRB.yay (a cheer), CRB.boo and CRB.aww (the groan). Until the voices are rendered the murmur stands in for them. */
function crowdMurmur(){if(CB)return;const sr=AC.sampleRate,n=sr*5;CB=AC.createBuffer(1,n,sr);const d=CB.getChannelData(0);const ph=[0,0,0].map(()=>Math.random()*6.28);let b=0;
  for(let i=0;i<n;i++){const x=i/sr,env=.72+.14*Math.sin(x*2*Math.PI*.4+ph[0])+.09*Math.sin(x*2*Math.PI*1.2+ph[1])+.05*Math.sin(x*2*Math.PI*3.4+ph[2]);b=b*.6+(Math.random()*2-1)*.4;d[i]=b*env}
  const f=Math.floor(sr*.25);for(let i=0;i<f;i++){const k=i/f;d[n-f+i]=d[n-f+i]*(1-k)+d[i]*k}crowdNorm(CB)}
function crowdBufs(){const sr=22050,n=sr*4;
  if(!CRB.roar){const b=AC.createBuffer(2,n,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);let b0=0,b1=0,b2=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.18}
      const f=Math.floor(sr*.2);for(let i=0;i<f;i++){const k=i/f;d[n-f+i]=d[n-f+i]*(1-k)+d[i]*k}}CRB.roar=crowdNorm(b)}
  if(!CRB.clap){const L=sr*3,b=AC.createBuffer(2,L,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let k=0;k<420;k++){const at=Math.floor(Math.random()*(L-900)),tau=rr(.003,.008)*sr,a=rr(.25,.8),lp=rr(.15,.6);let y=0;
        for(let j=0;j<Math.floor(tau*5);j++){y=y*lp+(Math.random()*2-1)*(1-lp);d[at+j]+=y*a*Math.exp(-j/tau)}}
      let px=0;for(let i=0;i<L;i++){const x=d[i];d[i]=(x-px*.96)*.5;px=x}}CRB.clap=crowdNorm(b)}}
function crowdSynth(){if(!AC||CRB.busy||CRB.bab)return;CRB.busy=1;try{crowdMurmur();crowdBufs()}catch(e){}
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC){CRB.busy=0;return}
  const sr=22050,go=o=>new Promise(res=>{let p;try{o.oncomplete=e=>res(e.renderedBuffer);p=o.startRendering()}catch(e){res(null)}if(p&&p.then)p.then(res,()=>res(null))});
  const V={bab:[[700,1220],[400,2000],[500,900],[300,2300],[600,1000],[450,1700],[650,1500]],yay:[[750,1250],[650,1100],[560,1750],[800,1300],[350,850]],boo:[[330,780],[300,700],[360,850]],aww:[[640,1000],[560,880],[700,1150]]};
  const job=(kind,sec,nv)=>{let o;try{o=new OAC(2,Math.ceil(sec*sr),sr)}catch(e){return Promise.resolve(null)}
    const nb=o.createBuffer(1,sr,sr),nd=nb.getChannelData(0);for(let i=0;i<sr;i++)nd[i]=Math.random()*2-1;
    for(let v=0;v<nv;v++)crowdVoice(o,nb,kind,sec,V[kind]);return go(o)};
  /* one at a time, so a slow phone never renders four contexts at once */
  const seq=[['bab',6.6,40],['yay',3.4,36],['aww',2.8,30],['boo',3.2,30]];let i=0;
  const next=()=>{if(i>=seq.length){CRB.busy=0;CRB.ready=1;if(AMB&&AMB.fb)ambStop(.5);return}const [k,sec,nv]=seq[i++];
    job(k,sec,nv).then(b=>{if(b){if(k==='bab')b=crowdLoop(b,.6);CRB[k]=crowdNorm(b)}setTimeout(next,30)})};next()}
/* every crowd buffer to the same loudness (RMS .2), so the layer gains in 07e mean the same thing on any phone */
function crowdNorm(b,to){let s=0,n=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i+=3){s+=d[i]*d[i];n++}}
  const k=n&&s>0?(to||.2)/Math.sqrt(s/n):1;if(isFinite(k)&&Math.abs(k-1)>.01)for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=k}return b}
/* last `xf` seconds folded over the start, so a loop never clicks */
function crowdLoop(b,xf){const sr=b.sampleRate,n=b.length-Math.floor(sr*xf),f=Math.floor(sr*xf),o=AC.createBuffer(b.numberOfChannels,n,sr);
  for(let c=0;c<b.numberOfChannels;c++){const s=b.getChannelData(c),d=o.getChannelData(c);for(let i=0;i<n;i++)d[i]=s[i];for(let i=0;i<f;i++){const k=i/f;d[i]=s[n+i]*(1-k)+s[i]*k}}return o}
/* one voice: a sawtooth (the cords) plus breath noise through two formant band-passes, syllables or one long shout, panned */
function crowdVoice(o,nb,kind,sec,vw){const male=Math.random()<.62,f0=(male?98:190)*rr(.85,1.35)*({yay:1.3,boo:.88,aww:1.05}[kind]||1);
  const src=o.createOscillator(),nz=o.createBufferSource(),gv=o.createGain(),gn=o.createGain(),f1=o.createBiquadFilter(),f2=o.createBiquadFilter(),g2=o.createGain(),env=o.createGain(),pan=o.createStereoPanner?o.createStereoPanner():null;
  src.type='sawtooth';nz.buffer=nb;nz.loop=true;gv.gain.value=kind==='bab'?.22:.3;gn.gain.value=kind==='bab'?.5:.38;f1.type=f2.type='bandpass';f1.Q.value=rr(4,7);f2.Q.value=rr(6,10);g2.gain.value=kind==='boo'?.35:.6;
  const lfo=o.createOscillator(),lg=o.createGain();lfo.frequency.value=rr(4.5,6.5);lg.gain.value=f0*(kind==='bab'?.012:.03);lfo.connect(lg).connect(src.frequency);
  src.connect(gv);nz.connect(gn);[gv,gn].forEach(x=>{x.connect(f1);x.connect(f2)});f1.connect(env);f2.connect(g2).connect(env);
  if(pan){pan.pan.value=rr(-.9,.9);env.connect(pan).connect(o.destination)}else env.connect(o.destination);
  const E=env.gain,F=src.frequency,vow=a=>{const w=vw[Math.floor(Math.random()*vw.length)];f1.frequency.setTargetAtTime(w[0]*rr(.92,1.08),a,.03);f2.frequency.setTargetAtTime(w[1]*rr(.92,1.08),a,.04)};
  E.setValueAtTime(0,0);const w0=vw[0];f1.frequency.setValueAtTime(w0[0],0);f2.frequency.setValueAtTime(w0[1],0);F.setValueAtTime(f0,0);
  if(kind==='bab'){let t=rr(0,.4);while(t<sec-.1){const yell=Math.random()<.12,d=yell?rr(.5,1):rr(.1,.34),a=yell?rr(.7,1):rr(.25,.75);vow(t);F.setTargetAtTime(f0*rr(.85,1.2)*(yell?1.25:1),t,.04);
      E.setTargetAtTime(a,t,.02);if(yell)vow(t+d*.5);E.setTargetAtTime(0,t+d,.04);t+=d+rr(.03,Math.random()<.2?.9:.25)}}
  else{const t0=rr(0,kind==='yay'?.45:.6),hold=sec-t0-rr(.5,1.1),rise=kind==='yay'?rr(1.1,1.45):kind==='aww'?rr(.7,.8):rr(.95,1.03);vow(t0);F.setValueAtTime(f0,t0);F.linearRampToValueAtTime(f0*rise,t0+hold);
    E.setTargetAtTime(rr(.55,1),t0,kind==='yay'?.08:.15);if(kind==='yay'&&Math.random()<.5)vow(t0+hold*.5);E.setTargetAtTime(0,t0+hold,.25)}
  src.start(0);nz.start(0,Math.random()*.9);lfo.start(0);src.stop(sec);nz.stop(sec);lfo.stop(sec)}
/* the bed: five loops into one crowd gain; ambSet(level) asks 07e (crowdTarget) where each layer should sit */
function ambStart(){if(!AC||AMB)return;try{crowdMurmur();crowdBufs();if(typeof mixVenue==='function')mixVenue();
  const A=AC,v=CRB.bab||CB,out=A.createGain(),loop=(buf,rate,off)=>{const s=A.createBufferSource();s.buffer=buf;s.loop=true;s.playbackRate.value=rate||1;s.start(A.currentTime+.02,off||0);return s},
    lay=(src,type,fq,q)=>{const f=A.createBiquadFilter(),g=A.createGain();f.type=type;f.frequency.value=fq;f.Q.value=q;g.gain.value=.0001;src.connect(f).connect(g).connect(out);return {s:src,f,g}};
  out.gain.value=.0001;out.connect(MIX?MIX.cr:A.destination);
  const bed=lay(loop(CB),'lowpass',600,.5),vox=lay(loop(v,1,Math.random()*4),'peaking',1400,.7),roar=lay(loop(CRB.roar||CB),'bandpass',1100,.55),
    chant=lay(loop(v,.97,Math.random()*4),'bandpass',800,1.6),away=lay(loop(v,1.06,Math.random()*4),'highpass',260,.5);
  if(A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=.6;away.g.disconnect();away.g.connect(p).connect(out);away.p=p}
  out.gain.setTargetAtTime(1,A.currentTime,.6);AMB={out,bed,vox,roar,chant,away,fb:!CRB.bab,lv:-1,t0:A.currentTime}}catch(e){AMB=null}}
function ambSet(level){if(!AMB||!AC)return;const T=typeof crowdTarget==='function'?crowdTarget(level):{bed:level*1.4,vox:level,roar:level*.6,away:level*.15,chant:0,lp:500+level*9000,bp:900+level*12000};
  const t=AC.currentTime,set=(p,v,k)=>{try{p.setTargetAtTime(Math.max(.0001,muted?.0001:v),t,k||.45)}catch(e){}};
  set(AMB.bed.g.gain,T.bed);set(AMB.vox.g.gain,T.vox,T.fast?.15:.45);set(AMB.roar.g.gain,T.roar,T.fast?.2:.5);set(AMB.away.g.gain,T.away);if(!T.chantLive)set(AMB.chant.g.gain,T.chant,.3);
  try{AMB.bed.f.frequency.setTargetAtTime(T.lp,t,.7);AMB.roar.f.frequency.setTargetAtTime(T.bp,t,.6);AMB.vox.f.gain.setTargetAtTime(T.pk||0,t,.6)}catch(e){}}
function ambStop(fade){if(!AMB)return;const a=AMB;AMB=null;try{const t=AC.currentTime;a.out.gain.cancelScheduledValues(t);a.out.gain.setTargetAtTime(.0001,t,(fade||.6)/3);
  setTimeout(()=>{try{[a.bed,a.vox,a.roar,a.chant,a.away].forEach(l=>{l.s.stop();l.g.disconnect()});a.out.disconnect()}catch(e){}},(fade||.6)*1000+900)}catch(e){}}
/* a one-shot crowd reaction on the Crowd bus: buffer k (yay | boo | aww | clap | bab), gain, rate, pan, attack/hold/release */
function crowdShot(k,gain,o){if(!AC||muted||!MIX)return null;o=o||{};const b=CRB[k]||(k==='clap'?null:CB);if(!b)return null;try{
  const A=AC,s=A.createBufferSource(),g=A.createGain(),f=A.createBiquadFilter(),t=A.currentTime+(o.delay||0),at=o.attack||.12,len=Math.min(o.len||b.duration/(o.rate||1),12);
  s.buffer=b;s.loop=!!o.loop;s.playbackRate.value=o.rate||1;if(o.glide)s.playbackRate.linearRampToValueAtTime((o.rate||1)*o.glide,t+len);
  f.type='lowpass';f.frequency.value=o.lp||9000;if(o.lpTo)f.frequency.linearRampToValueAtTime(o.lpTo,t+len);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+at);g.gain.setTargetAtTime(.0001,t+Math.max(at,len-(o.rel||.9)),(o.rel||.9)/3);
  let last=g;if(o.pan&&A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=o.pan;g.connect(p);last=p}
  s.connect(f).connect(g);last.connect(MIX.cr);s.start(t,o.off||0);s.stop(t+len+.2);return s}catch(e){return null}}

let toastT=null,lastScore=[0,0],bannerAt=0,hintT=null;const hintSeen={};
function toast(m){if(m==='First down'&&typeof BC!=='undefined'&&LG&&LG.settings.gfx!==false&&S.phase!=='hub')return;const t=$('#toast');t.textContent=m;t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),1700)}
/* big-moment graphics: the engine calls banner(text,color,sub); the kind is read from the text */
function bannerKind(m){const s=String(m).toLowerCase();
  if(/two-point good/.test(s))return 'two';if(/touchdown|pick six/.test(s))return 'td';if(/^safety/.test(s))return 'safety';
  if(/intercept/.test(s))return 'int';if(/fumble · turnover/.test(s))return 'fum';if(/turnover on downs/.test(s))return 'downs';
  if(/no good/.test(s))return 'miss';if(/it's good/.test(s))return typeof kick!=='undefined'&&kick&&kick.kind==='xp'?'xp':'fg';if(/field goal/.test(s))return 'fg';return 'gen'}
function bannerTeam(c){if(!S.home)return null;if(c===S.home.c1)return S.home;if(c===S.away.c1)return S.away;return null}
function banner(m,c,sub){
  if(typeof ctlTipHide==='function')ctlTipHide();   // a stale control tip (06c) gives way to the big graphic
  const b=$('#banner'),k=S&&S.home?bannerKind(m):'gen';let t=k==='gen'?null:bannerTeam(c);
  if(k==='downs')t=typeof defT==='function'?defT():null;
  if(k==='xp'&&typeof BC!=='undefined'&&LG.settings.gfx!==false){BC.chip('EXTRA POINT GOOD',c,`${S.home.abbr} ${S.score[0]+1} · ${S.away.abbr} ${S.score[1]}`);return}
  const kicker={td:/pick six/i.test(m)?'Touchdown':t?t.city:'',two:'Conversion',safety:'Defense scores',int:'Turnover',fum:'Turnover',downs:'Turnover',fg:"It's good",miss:typeof kick!=='undefined'&&kick&&kick.kind==='xp'?'Extra point':'Field goal'}[k]||'';
  const title={td:/pick six/i.test(m)?'Pick six':'Touchdown',two:'Two-point good',safety:'Safety',int:'Interception',fum:'Fumble',downs:'On downs',fg:'Field goal',miss:'No good'}[k]||String(m).replace(/!$/,'');
  let su=sub||'';if(!su){const dm=String(m).match(/(\d+)[- ]yd/);if(k==='fg'||k==='miss')su=dm?dm[1]+' yards':typeof kick!=='undefined'&&kick&&kick.dist?Math.round(kick.dist)+' yards':'';else if(/kick return/i.test(m))su='Kick return';else if(k==='fum'||k==='downs'||k==='int')su=t?t.abbr+' ball':''}
  const pts={td:'+6',two:'+2',safety:'+2',fg:'+3'}[k]||'';
  const col=k==='miss'?'#2A313C':c||'#2A313C';
  b.className='k-'+k;b.style.setProperty('--bc',col);b.style.setProperty('--btc',k==='miss'?'#fff':String(col).startsWith('#')?inkOn(col):'#fff');if(t){b.style.setProperty('--b2',t.c2||'#fff')}else b.style.removeProperty('--b2');
  b.querySelector('.bl').innerHTML=k==='miss'?'<i class="x"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square"><path d="M6 6l12 12M18 6 6 18"/></svg></i>':t?tvLogo(t,'b'):'';b.querySelector('.bl').hidden=!t&&k!=='miss';
  b.querySelector('.ki').textContent=kicker;b.querySelector('.ki').hidden=!kicker;b.querySelector('.ti').textContent=title;b.style.setProperty('--n',String(title).length);
  b.querySelector('.su').textContent=su;b.querySelector('.su').hidden=!su;const p=b.querySelector('.pt');p.textContent=pts;p.hidden=!pts;
  if(k==='td'&&t)SBUG.td(t,/pick six/i.test(m)?'Pick six · '+t.city:'',pts);else if((k==='int'||k==='fum'||k==='downs')&&t)SBUG.msg(title,su||t.abbr+' ball',t.c1,2600,{team:t});   // the score bug's own takeovers (07c)
  b.classList.remove('on');void b.offsetWidth;b.classList.add('on');bannerAt=performance.now();clearTimeout(banner.t);banner.t=setTimeout(()=>b.classList.remove('on'),k==='td'||k==='two'?2700:2300);
}
/* hints: short tips that fade; the same tip is shown at most four times per session */
function hint(m){const h=$('#hint');clearTimeout(hintT);if(!m){h.classList.remove('on');hintT=setTimeout(()=>{h.hidden=true},260);return}
  const parts=String(m).split(' · ');let s=parts[0];if(parts[1]&&(s+' · '+parts[1]).length<=46)s+=' · '+parts[1];
  hintSeen[s]=(hintSeen[s]||0)+1;if(hintSeen[s]>4&&!/Get set/.test(s)){h.classList.remove('on');h.hidden=true;return}
  h.textContent=s;h.hidden=false;h.classList.remove('on');void h.offsetWidth;h.classList.add('on');hintT=setTimeout(()=>h.classList.remove('on'),3400)}
const ord=n=>['1st','2nd','3rd','4th'][n-1]||n+'th';
function spotLabelFor(x,side){const yd=Math.round(x-10);if(yd===50)return '50';const own=side==='away'?S.away:S.home,oth=side==='away'?S.home:S.away;return yd<50?`${own.abbr} ${Math.max(1,yd)}`:`${oth.abbr} ${Math.max(1,100-yd)}`}
function spotLabel(x){return spotLabelFor(x,S.poss)}
function ddText(){if(S.conv)return '2-pt try';const g=S.firstDownX>=110;return `${ord(S.down)} & ${g?'Goal':Math.max(1,Math.round(S.firstDownX-S.los))}`}
function fmtClock(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const qName=q=>q>4?'OT':['1ST','2ND','3RD','4TH'][q-1];
/* team mark for broadcast graphics: imported logo when there is one, else a monogram chip in team colors */
/* a team color that reads on dark glass (black or navy primaries fall back to the secondary color) */
const tvCol=t=>{const c=t.c1||'#59636f';if(lum(c)>=.07)return c;return t.c2&&lum(t.c2)>lum(c)+.1?t.c2:'#8D99A9'};
function monoOf(t){const w=String(t.city||t.abbr||'?').replace(/[^A-Za-z&\s]/g,' ').split(/\s+/).filter(x=>x&&!/^(of|the|at)$/i.test(x));return (w.length>1?w[0][0]+w[1][0]:(w[0]||t.abbr||'?').slice(0,1)).toUpperCase()}
function tvLogo(t,cls){const u=typeof teamLogoURL==='function'?teamLogoURL(t,true):'';return `<span class="tvl ${cls||''}${u?' hl':''}" style="--c:${t.c1};--c2:${t.c2||'#fff'};--k:${inkOn(t.c1)}"><i>${esc(monoOf(t))}</i>${u?`<img src="${esc(u)}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</span>`}
function hud(){
  if(!S.home)return;const h=$('#tmH'),a=$('#tmA'),sb=$('#sb');
  sb.classList.toggle('uv',!S.userHome&&!S.neutral);
  [[h,S.home],[a,S.away]].forEach(([el,t])=>{if(el.dataset.t!==t.abbr+t.c1){el.dataset.t=t.abbr+t.c1;el.style.setProperty('--c',t.c1);el.style.setProperty('--c2',t.c2||'#fff');el.style.setProperty('--k',inkOn(t.c1));el.querySelector('.mono').textContent=monoOf(t);const ab=el.querySelector('.ab');ab.textContent=t.abbr;ab.dataset.n=String(t.abbr).length;el.classList.toggle('lt',inkOn(t.c1)!=='#FFFFFF');delete el.querySelector('.sc').dataset.v;
    const ms=el.querySelector('.ms');if(ms){ms.textContent=t.name||'';const [mc,ml,md,mh]=msCols(t);el.style.setProperty('--msc',mc);el.style.setProperty('--msl',ml);el.style.setProperty('--msd',md);el.style.setProperty('--msh',mh)}if(typeof sbFit==='function')sbFit.k='';sbTag()}});
  if(typeof teamLogoURL==='function')[[h,S.home],[a,S.away]].forEach(([el,t])=>{const im=el.querySelector('.lg');if(!im)return;const u=teamLogoURL(t,true);if(im.dataset.u!==u){im.dataset.u=u;if(u){im.hidden=false;im.src=u}else{im.hidden=true;im.removeAttribute('src')}}el.classList.toggle('haslg',!!u&&!im.hidden)});
  h.querySelector('.rk').textContent=rankOf(S.home.id)||'';a.querySelector('.rk').textContent=rankOf(S.away.id)||'';
  h.querySelector('.rec').textContent=recStr(S.home);a.querySelector('.rec').textContent=recStr(S.away);
  /* timeouts: three bars under each tile; the one just used flashes out (96-scorebug .go) */
  [[h,S.to[0]],[a,S.to[1]]].forEach(([el,n])=>{const k=S.ot?'ot':String(n),e=el.querySelector('.tos');if(e.dataset.n===k)return;const was=+e.dataset.n;e.dataset.n=k;
    e.innerHTML=S.ot?'':[0,1,2].map(i=>`<i class="${i<n?'':'u'}${i>=n&&i<was?' go':''}"></i>`).join('')});
  [h,a].forEach((el,i)=>sbScore(el,S.score[i],S.score[i]>lastScore[i]));
  lastScore=S.score.slice();h.classList.toggle('has',S.poss==='home');a.classList.toggle('has',S.poss==='away');
  sbSet($('#qtr'),S.practice?'Practice':sbOrd(S.ot?(S.otRound>1?S.otRound:'')+'OT':qName(S.q)));$('#gclk').textContent=S.practice?'Scout D':S.ot?'—':fmtClock(S.clock);
  const pc=$('#pclk'),show=S.phase==='presnap'&&!S.conv&&uOff()&&!S.practice,pcs=Math.ceil(S.playClock);pc.textContent=show?':'+String(pcs).padStart(2,'0'):':--';pc.classList.toggle('low',show&&pcs<=5);pc.classList.toggle('off',!show);
  {const t=ddText(),e=$('#dd');if(sbSet(e,sbOrd(t)))e.classList.toggle('long',t.length>7&&!/^\d\w\w & \d+$/.test(t))}$('#spot').textContent=S.conv?'Conversion':spotLabel(S.los);sb.classList.toggle('rz',!S.conv&&S.los>=90&&S.phase!=='over');sb.classList.toggle('late',!S.conv&&S.down>=3);
  $('#gclk').classList.toggle('run',!!S.clockRun&&!S.ot);$('#toBtn').hidden=!(S.phase==='presnap'&&S.clockRun&&!S.ot&&S.to[0]>0&&S.clock>0&&$('#call').hidden);   // an open call sheet carries its own Timeout button (05g)
  {const lv=S.phase==='live';if(lv!==hud.lv){hud.lv=lv;document.documentElement.classList.toggle('lv',lv)}}   // ball live: only the score bug (10-ui)
  if(typeof BC!=='undefined')BC.hud();
  const st=teamStamina(),se=$('#stam'),sv=st<.9?'STA '+Math.round(st*100)+'%':'';if(se.textContent!==sv){se.textContent=sv;se.style.color=st>.85?'':st>.75?'var(--warn)':'var(--hot)'}
  const wx=S.wind&&S.wind.mph>=10?windHTML().replace(/^[\s\S]*?(\d+ MPH)/,'$1'):'';if($('#wxs').dataset.w!==wx){$('#wxs').dataset.w=wx;$('#wxs').innerHTML=wx}
}

