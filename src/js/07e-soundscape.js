/* =========================================================
   07e · Stadium soundscape: the venue, the crowd's energy, its reactions, the band, PA stings, pause / background
   07 holds the mixer and the instruments; this file decides what the stadium does. It listens to the fx bus (01b) and
   to the engine's roar / groan calls (07 sfx → crowdIntent, which speak for the user's side), and turns them into the
   HOST crowd's reaction: a road touchdown by the user is a groan from the stands and a cheer from the visitors' corner.
   When the 3D view runs it follows the 3D crowd's mood (08t-light G3MD: standing, momentum, voice; G3.ex eruptions);
   in 2D the same picture comes from BC.hype and a momentum estimate of its own.
   Venue (stdOf / team capacity, stdIndoor): level grows with capacity, a dome adds level and a long wet reverb, a small
   stadium is thinner (less roar, more single voices), a neutral site splits the crowd.
   Haptic patterns for game moments are fired here too (10-features haptic() knows the patterns and the intensity setting).
   ========================================================= */
const CR={ex:0,exA:0,last:{},band:0,v:null,mom:0,wf:null,g:null,mt:0,chantOn:false,chantT:0,flagT:0,dr:0,pz:false};
function crowdVenue(){const h=S.home?hostT():null,sd=h&&typeof stdOf==='function'?stdOf(h):null;
  const cap=S.neutral?65000:clamp(+(sd&&sd.cap)||+(h&&h.cap)||45000,5000,120000),dome=!S.neutral&&typeof stdIndoor==='function'&&stdIndoor(),capF=clamp((cap-5000)/105000,0,1);
  return {cap,capF,dome,lvl:(.5+.5*Math.sqrt(capF))*(dome?1.22:1),away:S.neutral?.9:.22+.1*(1-capF)}}
/* the reverb for this venue (07 mixIR): a fresh convolver per venue, swapped in behind the sends */
function mixVenue(){if(!MIX||!AC)return;const v=CR.v=crowdVenue(),k=(v.dome?'d':'o')+Math.round(v.cap/5000);if(MIX.vk===k)return;MIX.vk=k;
  try{const len=v.dome?2.6:1+.8*v.capF,pre=v.dome?.02:.03+.06*v.capF,rv=AC.createConvolver();rv.buffer=mixIR(len,pre,v.dome?.35:.55);rv.connect(MIX.ret);
    [MIX.crS,MIX.fxS,MIX.muS].forEach(s=>{s.disconnect();s.connect(rv)});try{MIX.rv.disconnect()}catch(e){}MIX.rv=rv;
    const t=AC.currentTime,w=v.dome?1:.35+.5*v.capF;MIX.crS.gain.setTargetAtTime(.3*w,t,.1);MIX.fxS.gain.setTargetAtTime(.18*w,t,.1);MIX.muS.gain.setTargetAtTime(.26*w,t,.1)}catch(e){}}
const crowdOn=()=>!!(AC&&!muted&&S.home&&!S.ff&&!S.simmed&&S.phase!=='hub');
/* 07 ambSet asks four times a second: where each crowd layer should sit. RMS of every buffer is .2 (07 crowdNorm) */
function crowdTarget(level){const v=CR.v||(CR.v=crowdVenue()),dt=.25;CR.ex=Math.max(0,CR.ex-dt*.2);CR.exA=Math.max(0,CR.exA-dt*.25);
  const z={bed:.0001,vox:.0001,roar:.0001,away:.0001,chant:.0001,lp:500,bp:900,pk:0};if(!S.home)return z;
  const h=hostT(),hostOff=offT()===h,ph=S.phase,pre=ph==='presnap'||ph==='wait';
  const g3=typeof G3MD!=='undefined'&&G3MD.t>0&&typeof G3!=='undefined'&&G3&&G3.env;
  let mom=0;if(g3)mom=G3MD.mom||0;else if(typeof winProbState==='function'){const now=performance.now();if(now-CR.mt>500){CR.mt=now;try{const wp=winProbState(),wh=h===S.home?wp:1-wp;CR.wf=CR.wf==null||CR.g!==S.game?wh:CR.wf+(wh-CR.wf)*.04;CR.g=S.game;CR.mom=clamp((wh-CR.wf)*5,-1,1)}catch(e){}}mom=CR.mom}
  let E=clamp(typeof BC!=='undefined'?BC.hype:.3,0,1);if(g3)E=Math.max(E,(G3MD.st||0)*.85);
  E+=.14*Math.max(0,mom)-.08*Math.max(0,-mom);
  if(!S.conv&&S.los>=90&&hostOff&&(pre||ph==='live'))E+=.12;   // red zone: the home crowd smells it
  if(ph==='live'&&typeof play!=='undefined'&&play){const c=play.carrier;if(c&&c.x!=null){const gn=c.x-S.los;if(gn>6)E+=(hostOff?1:-.6)*clamp((gn-6)/28,0,.4)}
    if(typeof ball!=='undefined'&&ball&&ball.state==='air'&&(ball.z||0)>4)E+=.1}
  E=clamp(E,0,1);
  const ex=Math.max(CR.ex,g3?(G3.ex||0)*.8:0),exA=Math.max(CR.exA,g3?(G3.exA||0)*.8:0);
  const q=g3?Math.max(.25,G3MD.q||1):1-.7*(typeof crowdEmpty==='function'?crowdEmpty():0);
  const hush=pre&&hostOff&&!S.conv?(S.down>=3?.5:.7):1;   // the home crowd quiets for its own offense
  const sd=$('#studio'),studio=sd&&!sd.hidden;let duck=1;if(S.paused)duck=.3;else if(ph==='replay')duck=.55;else if(studio)duck=.45;
  mixPause(!!S.paused);
  const L=v.lvl*duck*q;
  const r={bed:(.07+.05*E)*L,vox:(.05+.2*E*hush+.2*ex)*L,roar:(.02+.25*E*E*hush+.3*ex)*L*(.45+.55*v.capF),away:(.02+.18*Math.max(exA,g3?(G3MD.sta||0)*.5:0))*v.away*duck,
    chant:.0001,lp:420+700*E+500*ex,bp:900+1300*E+600*ex,pk:3*E,fast:ex>.5};
  crowdChant(pre&&!hostOff&&!S.conv&&S.down>=3&&E>.55&&duck===1&&crowdOn(),L);r.chantLive=CR.chantOn;
  bandTick(E,hostOff);
  return r}
/* the 3rd-down chant when the home defense is out there: two syllables on the chant voice, then two stomps; scheduled ahead */
function crowdChant(on,L){if(!AMB||!AC)return;const t=AC.currentTime,g=AMB.chant.g.gain,f=AMB.chant.f.frequency;
  if(!on){if(CR.chantOn){CR.chantOn=false;try{g.cancelScheduledValues(t);g.setTargetAtTime(.0001,t,.12)}catch(e){}}return}
  if(!CR.chantOn){CR.chantOn=true;CR.chantT=t+.25}
  try{while(CR.chantT<t+.7){const a=CR.chantT,pk=.5*L;
    g.setTargetAtTime(pk,a,.03);f.setValueAtTime(620,a);g.setTargetAtTime(.0001,a+.24,.05);
    g.setTargetAtTime(pk*1.1,a+.42,.03);f.setValueAtTime(1050,a+.42);g.setTargetAtTime(.0001,a+.8,.07);
    crowdStomp(a+1.04-t,L);crowdStomp(a+1.26-t,L);CR.chantT+=1.56}}catch(e){}}
function crowdStomp(d,L){if(!MIX)return;A_OUT=MIX.cr;try{noise(.16,1250,.6,.09*L,'bandpass',d);drop(68,38,d+.01,.2,.12*L)}catch(e){}A_OUT=null}
/* one reaction from the stands; side 'away' is the visitors' corner (panned, smaller). 1.2 s between two of the same */
function crowdReact(kind,amt,side){if(!crowdOn())return;const now=performance.now(),key=kind+(side||'h');if(now-(CR.last[key]||0)<1200)return;CR.last[key]=now;
  const v=CR.v||(CR.v=crowdVenue()),aw=side==='away',L=v.lvl*(aw?v.away*1.6:1)*amt,pan=aw?.6:0,r=rr(.96,1.05);
  if(kind==='cheer'){crowdShot('yay',.55*L,{rate:r,pan,attack:.1});crowdShot('yay',.35*L,{rate:r*1.07,pan:aw?.5:rr(-.3,.3),delay:.12,off:.1});crowdShot('clap',.3*L,{pan,delay:.6,len:3,rel:1.2});
    if(aw)CR.exA=Math.max(CR.exA,amt);else CR.ex=Math.max(CR.ex,amt)}
  else if(kind==='aww'){crowdShot('aww',.55*L,{rate:r,pan,attack:.2,glide:.92,lp:2600,lpTo:900});if(!aw)CR.ex=Math.min(CR.ex,.05)}
  else if(kind==='boo')crowdShot('boo',.55*L,{rate:r*.97,pan,attack:.35,len:2.9,rel:1});
  else if(kind==='ooh')crowdShot('yay',.3*L,{rate:.8*r,pan,attack:.25,lp:1500,len:1.4,rel:.6});
  else if(kind==='clap')crowdShot('clap',.4*L,{pan,len:2.4,rel:1});
  else if(kind==='swell')crowdShot('yay',.42*L,{rate:.92*r,pan,attack:1.1,len:2.8,rel:1.1})}
/* the engine's roar / groan are the user's side's good / bad news; the stadium answers as the host's fans */
function crowdIntent(sign){if(!S.home)return;const userHost=S.neutral||hostT()===S.home;
  if(sign>0){if(userHost)crowdReact('cheer',1);else{crowdReact('aww',.8);crowdReact('cheer',.9,'away')}}
  else{if(userHost)crowdReact('aww',.8);else crowdReact('cheer',1)}}
/* ---------- the band (Music bus, in the stands to the left) and the PA (Effects bus) ---------- */
function brass(notes,t0,dur,g,lpPeak){if(!AC)return;const A=AC,t=A.currentTime+t0,lp=A.createBiquadFilter(),v=A.createGain();lp.type='lowpass';lp.Q.value=2;
  lp.frequency.setValueAtTime(380,t);lp.frequency.exponentialRampToValueAtTime(lpPeak||2600,t+.05);lp.frequency.exponentialRampToValueAtTime(900,t+dur);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+.025);v.gain.setValueAtTime(g*.8,t+Math.max(.03,dur-.06));v.gain.exponentialRampToValueAtTime(.0001,t+dur+.08);
  let out=v;if(A.createStereoPanner&&A_OUT===(MIX&&MIX.mu)){const p=A.createStereoPanner();p.pan.value=-.45;v.connect(p);out=p}lp.connect(v);out.connect(aOut());
  notes.forEach((f,i)=>[-6,6].forEach(dt=>{const o=A.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt+(i-1)*2;o.connect(lp);o.start(t);o.stop(t+dur+.12)}))}
function cymbal(t0,dur,g){noise(dur,7000,.5,g,'highpass',t0);noise(dur*.6,4200,.8,g*.6,'bandpass',t0)}
/* band pieces (original): hit = a stab after a first down, riff = a four-note rise after a stop, cadence = the drumline */
function bandPlay(kind){if(!AC||muted||!MIX)return;CR.band=performance.now();if(kind==='cadence'){drumline(false);return}
  A_OUT=MIX.mu;try{const B=[233.1,293.7,349.2,466.2];
    if(kind==='hit'){brass(B,0,.32,.05);drop(72,40,0,.3,.2);knock(0,.09,1900,.8,.1);cymbal(0,1.1,.04)}
    else{const n=[[233.1,0],[293.7,.16],[349.2,.32],[466.2,.48]];n.forEach(([f,at],i)=>{brass([f,f/2],at,i===3?.6:.14,.045);knock(at,.08,1900,.8,.08);if(i===3){drop(72,40,at,.35,.22);cymbal(at,1.3,.045)}})}
  }catch(e){}A_OUT=null}
/* between plays only, never over a fight song, a studio show or the pause menu; at least 14 s apart */
function bandAfter(kind,delay){if(!crowdOn())return;setTimeout(()=>{if(!crowdOn()||S.paused||S.phase==='live'||performance.now()-CR.band<14000)return;
  if(typeof FS!=='undefined'&&FS.cur)return;const sd=$('#studio');if(sd&&!sd.hidden)return;bandPlay(kind)},delay||1100)}
function bandTick(E,hostOff){const now=performance.now();if(!crowdOn()||S.paused||CR.chantOn||S.phase!=='presnap'||hostOff||now-CR.band<38000||(typeof FS!=='undefined'&&FS.cur))return;
  if(E>.35&&Math.random()<.04)bandPlay('cadence')}
/* PA stings: td = boom + a bright stab in the horn's key (A) + cymbal swell; fg = the short one */
function paSting(kind){if(!AC||muted||!MIX)return;try{if(kind==='td'){drop(62,30,0,1,.5);brass([220,277.2,329.6,440],.02,.42,.05,3400);cymbal(.02,1.6,.05)}
  else{brass([220,277.2,329.6],0,.25,.04,3000);cymbal(0,.9,.035)}}catch(e){}}
/* pause and background: the pause menu leaves a distant murmur (Effects and Music sit lower); a hidden app suspends audio */
function mixPause(on){if(!MIX||CR.pz===on)return;CR.pz=on;try{const t=AC.currentTime,k=on?.35:1;MIX.fx.gain.setTargetAtTime(volGain(volOf('volFx'))*k,t,.12);MIX.mu.gain.setTargetAtTime(volGain(volOf('volMusic'))*k,t,.12)}catch(e){}}
/* the Sound switch and Key moments' fast-forward flip `muted` directly: the master follows within a quarter second */
setInterval(()=>{if(MIX&&MIX.mt!==muted){MIX.mt=muted;mixLevels()}},250);
document.addEventListener('visibilitychange',()=>{if(!AC||!MIX)return;try{
  if(document.hidden){MIX.duck=0;mixLevels();clearTimeout(CR.sus);CR.sus=setTimeout(()=>{if(document.hidden&&AC.state==='running'){try{AC.suspend()}catch(e){}}},180)}
  else{clearTimeout(CR.sus);MIX.duck=1;const p=AC.resume&&AC.resume();if(p&&p.catch)p.catch(()=>{});mixLevels()}}catch(e){}});
/* leaving the game (quit, or the postgame screen's way out) fades the crowd and takes the band with it */
{const _st=ambStop;ambStop=function(f){_st(f);CR.chantOn=false;CR.v=null;CR.pz=false}}
if(typeof showHub==='function'){const _sh=showHub;showHub=function(){const r=_sh.apply(this,arguments);if(AMB)ambStop(1.2);
  if(typeof FS!=='undefined'&&FS.cur&&FS.cur.mode!=='preview'&&typeof fsStop==='function')fsStop(1.2);if(MIX&&CR.pz)mixPause(false);return r}}
/* ---------- the fx bus → sound, crowd and haptics ---------- */
if(typeof onFx==='function'){
  const host=()=>S.home?hostT():null,ours=t=>t===S.home,live=()=>!!S.home&&!S.ff&&!S.simmed;
  onFx('snap',()=>{if(live())haptic('snap');if(CR.chantOn)crowdChant(false)});
  onFx('tackle',e=>{if(!live())return;const big=!!e.big,n=Array.isArray(e.assists)?e.assists.length:e.assists|0;   // assists: the pile joiners (05c tkPair)
    if(crowdOn())sfx('hit',{big,assists:n,small:!big&&!n&&Math.random()<.5});if(big&&typeof BC!=='undefined')BC.hype=Math.min(1,BC.hype+.1)});
  onFx('brokenTackle',()=>{if(crowdOn())sfx('hit',{small:true})});onFx('truck',()=>{if(crowdOn())sfx('hit',{big:true});if(live())haptic('bigHit')});
  onFx('stiffArm',()=>{if(crowdOn()){knock(0,.04,1400,1.1,.12);drop(120,50,0,.15,.14)}});
  onFx('catch',e=>{if(!live())return;if(crowdOn())sfx('catch',{contested:e&&e.contested});haptic('catch')});
  onFx('drop',()=>{if(live())crowdReact(offT()===host()?'aww':'cheer',.45)});
  onFx('deflect',()=>{if(live())crowdReact('ooh',.6)});
  onFx('throw',e=>{if(live()&&e&&e.lob)crowdReact('ooh',.45)});
  onFx('sack',()=>{if(!live())return;const hd=defT()===host();crowdReact(hd?'cheer':'aww',hd?.85:.55);if(!hd)crowdReact('cheer',.7,'away');haptic(ours(defT())?'sack':'bigHit')});
  onFx('incomplete',()=>{if(!live()||S.conv||S.down<3)return;const hd=defT()===host();crowdReact(hd?'cheer':'aww',hd?.7:.5);if(hd)bandAfter('riff',1400)});
  onFx('firstDown',e=>{if(!live()||!e||!e.team||S.conv)return;if(e.team===host()){crowdReact('cheer',.45);bandAfter('hit',900)}else crowdReact('aww',.25);if(ours(e.team))haptic('firstDown')});
  onFx('td',e=>{if(!live())return;const t=e&&e.team||offT();if(t===host()){CR.ex=1;paSting('td');crowdReact('clap',.9)}else crowdReact('cheer',1,'away');haptic(ours(t)?'td':'tdAgainst')});
  onFx('intercept',()=>{if(live())haptic('turnover')});onFx('turnover',()=>{if(live())haptic('turnover')});
  onFx('fumble',()=>{if(live()&&typeof play!=='undefined'&&play&&play.result&&play.result.defRec)haptic('turnover')});
  onFx('fg',e=>{if(!live()||!e||!e.good)return;const t=e.team||offT();if(t===host())paSting('fg');else crowdReact('cheer',.7,'away')});
  onFx('safety',e=>{if(!live())return;const ho=e&&e.team===host();crowdReact(ho?'cheer':'aww',1);if(ho)paSting('fg')});
  /* flags: the home crowd boos a flag on its team and cheers one on the visitors (once per foul: flag and penalty both fire) */
  const flag=e=>{if(!live()||!e||!e.team||S.neutral||e.accepted===false)return;const now=performance.now();if(now-CR.flagT<6000)return;CR.flagT=now;
    const ho=e.team===host();crowdReact(ho?'boo':'cheer',ho?.9:.4);if(!ho)crowdReact('clap',.5)};
  onFx('flag',flag);onFx('penalty',flag);
  onFx('kickoff',()=>{if(live())crowdReact('swell',.8)});
  onFx('final',()=>{if(!S.home)return;const hi=host()===S.home?0:1,won=S.score[hi]>S.score[1-hi];if(S.score[0]===S.score[1])return;crowdReact(won?'cheer':'aww',1);if(won){crowdReact('clap',1);CR.ex=1}});
}
/* ---------- settings: the mixer (Graphics & sound) ---------- */
if(typeof SETTINGS_EXTRA!=='undefined'){const pct=v=>Math.round(v*100)+'%',mk=(key,label,note)=>({card:'Graphics',key,label,range:[0,1,.05],def:.8,fmt:pct,note,after:()=>{ac();mixLevels();clearTimeout(mk.t);mk.t=setTimeout(()=>mixPreview(key),140)}});
  SETTINGS_EXTRA.unshift(mk('volMaster','Master volume','80 % is the standard mix.'),mk('volCrowd','Crowd volume','The stands: murmur, roars, chants, groans and boos, sized to each stadium.'),
    mk('volFx','Effects volume','Hits, pads, whistles, the ball and the PA.'),mk('volMusic','Music volume','The band: fight songs, drum cadences and band hits.'))}
/* a short sample of the bus you just moved */
function mixPreview(k){if(!AC||muted||!MIX)return;try{if(k==='volCrowd'){if(!CRB.ready&&!CRB.busy)crowdSynth();crowdShotPreview()}else if(k==='volMusic')bandPlay('hit');else if(k==='volFx')sfx('hit',{big:true});else sfx('whistle','short')}catch(e){}}
function crowdShotPreview(){const L=.8;crowdShot('yay',.5*L,{attack:.1,len:1.6,rel:.6});crowdShot('clap',.3*L,{delay:.3,len:1.4,rel:.5})}
