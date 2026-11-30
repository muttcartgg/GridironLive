/* Sound, haptics and TV transitions (07 mixer, 07e soundscape, 10 haptic patterns, 10d wipes).
   1. Offline renders (OfflineAudioContext through the real mixer): every effect recipe, the band, the PA, and the crowd
      bed in four situations and three venues; checks no NaN, no clipping, audible, and the crowd ordering
      (calm < 3rd-down roar < touchdown eruption; small stadium < big bowl < dome).
   2. One full simulated game with pregame + halftime shows on, every sfx / crowd reaction / haptic pattern counted,
      the live master output sampled (an AnalyserNode after the limiter); checks events fire and levels stay sane.
   3. Transition mid-frames (hub tab wipe, pregame, halftime, field, final, reduce-motion fade), landscape + portrait.
   NODE_PATH=$(npm root -g) node tools/qa/audio.js [web/index.html] [outdir]            */
const Q=require('./_boot');const fs=require('fs'),path=require('path');
const OUT=process.argv[3]||'/tmp/gl-audio';fs.mkdirSync(OUT,{recursive:true});
let chromium;({chromium}=require('playwright'));
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const errs=[],fails=[];
const ck=(ok,msg)=>{if(!ok)fails.push(msg)};
const p=await Q.newPage(b,844,390,errs);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);
await Q.startDynasty(p,'UGA');
await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=true;LG.settings.halftime=true;LG.settings.reduceMotion='off'});
/* instrument before the game: every sound, crowd reaction and haptic message is counted */
await p.evaluate(()=>{const C=window.__C={sfx:{},crowd:{},shot:{},band:{},pa:{},hap:{},hapMsg:[],tv:{}};const inc=(o,k)=>{o[k]=(o[k]||0)+1};
  const w=(name,fn)=>{const f=window[name];window[name]=function(){try{fn.apply(null,arguments)}catch(e){}return f.apply(this,arguments)}};
  w('sfx',k=>inc(C.sfx,k));w('crowdReact',(k,a,s)=>inc(C.crowd,k+(s==='away'?':away':'')));w('crowdShot',k=>inc(C.shot,k));w('bandPlay',k=>inc(C.band,k));w('paSting',k=>inc(C.pa,k));
  w('haptic',k=>inc(C.hap,k));w('tvRun',(k,o,m)=>inc(C.tv,k+':'+m));w('whistle',v=>inc(C.sfx,'whistle:'+(v||'auto')));
  window.webkit={messageHandlers:{haptic:{postMessage(m){C.hapMsg.push(m)}}}}});
await Q.toUserGame(p);{const kb=await p.$('#kickoff');if(kb)await kb.click()}await p.waitForTimeout(600);
/* the pregame show is up (the kickoff tap started the audio context, 07 ac) */
await p.evaluate(()=>{ac()});await p.waitForTimeout(1500);
ck(await p.evaluate(()=>!!S.home&&!document.getElementById('studio').hidden),'pregame show not up');
const ready=await p.evaluate(async()=>{for(let i=0;i<60&&!CRB.ready;i++)await new Promise(r=>setTimeout(r,100));return {state:AC&&AC.state,ready:!!CRB.ready,bufs:Object.keys(CRB).filter(k=>CRB[k]&&CRB[k].length).join(' '),dur:CRB.bab&&+CRB.bab.duration.toFixed(2)}});
console.log('AUDIO',JSON.stringify(ready));ck(ready.ready&&/bab/.test(ready.bufs)&&/yay/.test(ready.bufs)&&/boo/.test(ready.bufs)&&/aww/.test(ready.bufs),'crowd voices not rendered: '+ready.bufs);
/* ---------- 1. offline renders through the real mixer ---------- */
const off=await p.evaluate(async()=>{
  const save={AC,MIX,AMB},sr=44100;
  const stu=document.getElementById('studio'),stuH=stu.hidden;stu.hidden=true;
  async function render(sec,fn,from){AC=new OfflineAudioContext(2,Math.ceil(sr*sec),sr);MIX=null;AMB=null;mixBuild();MIX.vk='';mixVenue();fn();S.paused=true;const buf=await AC.startRendering();
    S.paused=false;AC=save.AC;MIX=save.MIX;AMB=save.AMB;let pk=0,ss=0,n=0,bad=0;const i0=Math.floor((from||0)*sr);
    for(let c=0;c<2;c++){const d=buf.getChannelData(c);for(let i=i0;i<d.length;i++){const v=d[i];if(!isFinite(v)){bad++;continue}const a=Math.abs(v);if(a>pk)pk=a;ss+=v*v;n++}}
    return {pk:+pk.toFixed(3),rms:+Math.sqrt(ss/Math.max(1,n)).toFixed(4),bad}}
  const r={};
  const fx={hitBig:()=>sfx('hit',{big:true,assists:2}),hitSmall:()=>sfx('hit',{small:true}),hike:()=>sfx('hike'),boot:()=>sfx('thump'),catch:()=>sfx('catch',{contested:true}),
    whistleShort:()=>sfx('whistle','short'),whistleLong:()=>sfx('whistle','long'),whistleTriple:()=>sfx('whistle','triple'),horn:()=>stadHorn(),drums:()=>drumline(true),
    bandHit:()=>bandPlay('hit'),bandRiff:()=>bandPlay('riff'),stingTD:()=>paSting('td'),stingFG:()=>paSting('fg'),
    cheer:()=>{CR.last={};crowdReact('cheer',1)},boo:()=>{CR.last={};crowdReact('boo',1)},aww:()=>{CR.last={};crowdReact('aww',1)},clap:()=>{CR.last={};crowdReact('clap',1)}};
  for(const k in fx)r[k]=await render(k==='drums'?4.5:3,fx[k]);
  /* the crowd bed: settle 3 s, measure the last 1.5 s */
  const sv={hype:BC.hype,down:S.down,los:S.los,phase:S.phase,poss:S.poss,ex:CR.ex,stdIndoor:typeof stdIndoor==='function'?stdIndoor:null,cap:hostT().cap,std:hostT().std};
  const hostDef=()=>{S.poss=hostT()===S.home?'away':'home'};
  const bed=async(setup,venue)=>{if(venue){hostT().std=null;hostT().cap=venue.cap;stdIndoor=()=>!!venue.dome}CR.v=null;
    return render(4.5,()=>{setup();ambStart();for(let i=0;i<4;i++)ambSet(.05)},3)};
  r.bedCalm=await bed(()=>{BC.hype=.25;S.phase='presnap';S.down=1;S.los=40;S.poss=hostT()===S.home?'home':'away';CR.ex=0});
  r.bed3rd=await bed(()=>{BC.hype=.95;S.phase='presnap';S.down=3;S.los=40;hostDef();CR.ex=0});
  r.bedRZ=await bed(()=>{BC.hype=.6;S.phase='live';S.down=1;S.los=94;S.poss=hostT()===S.home?'home':'away';CR.ex=0});
  r.bedTD=await bed(()=>{BC.hype=1;S.phase='dead';S.down=1;S.los=40;CR.ex=1;CR.last={};crowdReact('cheer',1)});
  r.venSmall=await bed(()=>{BC.hype=.6;S.phase='dead';CR.ex=0},{cap:9000});
  r.venBig=await bed(()=>{BC.hype=.6;S.phase='dead';CR.ex=0},{cap:105000});
  r.venDome=await bed(()=>{BC.hype=.6;S.phase='dead';CR.ex=0},{cap:105000,dome:true});
  BC.hype=sv.hype;S.down=sv.down;S.los=sv.los;S.phase=sv.phase;S.poss=sv.poss;CR.ex=sv.ex;if(sv.stdIndoor)stdIndoor=sv.stdIndoor;hostT().cap=sv.cap;hostT().std=sv.std;CR.v=null;MIX.vk='';mixVenue();stu.hidden=stuH;
  return r});
for(const [k,v] of Object.entries(off)){console.log('OFF ',k.padEnd(14),JSON.stringify(v));ck(!v.bad,k+' NaN samples');ck(v.pk<=1.0,k+' clips (peak '+v.pk+')');ck(v.rms>.0015,k+' too quiet (rms '+v.rms+')')}
ck(off.bedCalm.rms<off.bed3rd.rms&&off.bed3rd.rms<off.bedTD.rms,'crowd ordering calm < 3rd down < TD');
ck(off.bedCalm.rms<off.bedRZ.rms,'red zone louder than calm');
ck(off.venSmall.rms<off.venBig.rms&&off.venBig.rms<off.venDome.rms,'venue ordering small < big < dome');
ck(off.bedTD.rms<.35&&off.bedCalm.rms>.004,'crowd range sane');
/* ---------- 3a. transition frames: the pregame show is up (its cover already played); capture fresh ones ---------- */
const FRZ="window.__frz=ms=>{clearTimeout(TVW.t);const e=document.getElementById('tvw');getComputedStyle(e).opacity;for(const a of e.getAnimations({subtree:true})){a.pause();a.currentTime=ms}return e.className}";
await p.evaluate(FRZ);
/* trigger and freeze in one task, so no frame runs between them */
const freezeOn=async(fn,ms)=>p.evaluate(([f,ms])=>{(0,eval)(f)();return __frz(ms)},['()=>{'+fn+'}',ms]);
const unfreeze=()=>p.evaluate(()=>{const e=document.getElementById('tvw');e.className='';TVW.busy=false});
const shots=[];const snap=async(name)=>{const f=path.join(OUT,name+'.png');await p.screenshot({path:f});shots.push(name)};
for(const [w,h,o] of [[844,390,'land'],[390,844,'port']]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(150);
  await freezeOn("tvCover('pre',{label:'Pregame'})",150);await snap(o+'-pregame-out-150ms');await unfreeze();}
await p.setViewportSize({width:844,height:390});
/* ---------- 2. the game ---------- */
await p.evaluate(()=>{const C=window.__C;C.lv={n:0,pk:0,bad:0,sum:0};const an=AC.createAnalyser();an.fftSize=2048;MIX.lim.connect(an);const d=new Float32Array(an.fftSize);
  C.lvT=setInterval(()=>{an.getFloatTimeDomainData(d);let pk=0,ss=0;for(const v of d){if(!isFinite(v)){C.lv.bad++;continue}pk=Math.max(pk,Math.abs(v));ss+=v*v}C.lv.n++;C.lv.pk=Math.max(C.lv.pk,pk);C.lv.sum+=Math.sqrt(ss/d.length)},100)});
const kb=await p.$('#studioGo');if(kb)await kb.click();await p.waitForTimeout(300);
const res=await p.evaluate(async()=>{
  const log={plays:0,errs:[],snaps:0,tackles:0,tds:0,firstDowns:0,halftime:false,final:false};onFx('snap',()=>log.snaps++);onFx('tackle',()=>log.tackles++);onFx('td',()=>log.tds++);onFx('firstDown',()=>log.firstDowns++);onFx('final',()=>log.final=true);
  const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden};
  function step(){const real=1/60;
    if(S.phase==='presnap'){if(S.clockRun&&!S.ot&&!S.conv&&S.preRun<CLK.preCap){const d=Math.min(real*CLK.pre*3,CLK.preCap-S.preRun);S.clock=Math.max(0,S.clock-d);S.preRun+=d;if(S.clock<=0)presnapExpire()}
      if(!uOff()&&aiSnapT>0){aiSnapT-=real;if(aiSnapT<=0){aiSnapT=0;startPlay(S.aiPlay)}}}
    else if(S.phase==='kick'){updateKick(real)}
    else if(S.phase==='replay'){if(typeof endReplay==='function')endReplay()}
    else if((S.phase==='live'||S.phase==='dead')&&play){simulate(real/2);simulate(real/2);if(S.phase==='dead'){deadT-=real;if(deadT<=0){log.plays++;applyResult()}}}
    if(typeof BC!=='undefined'&&BC.tick)BC.tick(real)}
  let same=0,last='';
  for(let n=0;n<400000;n++){if(S.phase==='over')break;if(S.phase===last&&S.phase==='wait')same++;else same=0;last=S.phase;
    const idle=S.phase==='wait'||S.phase==='kick'&&(!kick||kick.done);if(n%240===0||idle)await new Promise(r=>setTimeout(r,idle?30:4));
    if(same>4000){log.errs.push('stuck in wait');break}
    if(vis('#studio')&&document.querySelector('#studioGo')){if(S.q>=2)log.halftime=true;document.querySelector('#studioGo').click();continue}
    if(vis('#card')&&document.querySelector('#dcGo')){document.querySelector('#dcGo').click();continue}
    if(vis('#celebSheet')){const c=document.querySelector('#celebRow [data-c]');if(c)c.click();continue}
    if(vis('#opt')){const bs=[...document.querySelectorAll('#optRow button')];if(bs[0])bs[0].click();continue}
    if(S.phase==='presnap'&&uOff()&&vis('#call')){if(S.down===4&&!S.conv){if(fgDist()<=48)callSpecial('fg');else callSpecial('punt');continue}
      const pool=PLAYBOOK.filter(x=>!x.hail&&!x.special);pickPlay(pool[Math.floor(Math.random()*pool.length)]);continue}
    if(S.phase==='presnap'&&uOff()&&vis('#snapBar')){startPlay(S.pc);continue}
    if(S.phase==='presnap'&&!uOff()&&vis('#call')){const a=document.querySelector('[data-dc="auto"]');if(a)a.click();else{const d=document.querySelector('#call [data-dc]');if(d)d.click()}continue}
    if(S.phase==='kick'&&kick){if(kick.stage==='aim'&&Math.abs(kick.ang)<.05)kickTap();else if(kick.stage==='power'&&kick.pow>.95)kickTap()}
    if(S.phase==='live'&&uOff()&&play&&play.type==='pass'&&!play.thrown&&!play.scramble&&play.carrier===Q&&play.t>1.4){let best=null,bs=-1;for(const r of OFF){if(!eligible(r)||r.blocker)continue;const [,dd]=nearest(DEF,r.x,r.y);const s=dd+Math.max(0,r.x-S.los)*.05;if(s>bs){bs=s;best=r}}if(best)aiThrow(best)}
    try{step()}catch(e){log.errs.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join(' | '));break}}
  for(let i=0;i<100&&document.getElementById('post').hidden;i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,300));clearInterval(window.__C.lvT);
  return {log,score:S.score,phase:S.phase,q:S.q,C:window.__C}});
const C=res.C,lv=C.lv;delete res.C;
console.log('GAME',JSON.stringify({score:res.score,phase:res.phase,q:res.q,...res.log}));
console.log('SFX ',JSON.stringify(C.sfx));console.log('CROWD',JSON.stringify(C.crowd),'shots',JSON.stringify(C.shot));
console.log('BAND',JSON.stringify(C.band),'PA',JSON.stringify(C.pa));console.log('HAPTIC',JSON.stringify(C.hap),'native msgs',C.hapMsg.length,'e.g.',JSON.stringify(C.hapMsg.find(m=>typeof m==='object')||null));
console.log('TV  ',JSON.stringify(C.tv));
const avg=lv.n?lv.sum/lv.n:0;console.log('LIVE',JSON.stringify({samples:lv.n,peak:+lv.pk.toFixed(3),avgRms:+avg.toFixed(4),bad:lv.bad}));
ck(!res.log.errs.length,'game errors '+res.log.errs.join(';'));ck(res.phase==='over','game did not finish');
ck((C.sfx.hike||0)>=res.log.snaps*.9&&res.log.snaps>20,'snap sound per snap');ck((C.sfx.hit||0)>=res.log.tackles*.8,'hit sound per tackle');ck((C.sfx.whistle||0)>10,'whistles');
ck((C.sfx.thump||0)>3,'kick thumps');ck((C.crowd.cheer||0)+(C.crowd['cheer:away']||0)>2&&(C.crowd.aww||0)+(C.crowd.swell||0)>0,'crowd reactions');
ck((C.hap.snap||0)>10&&(C.hap.kick||0)>0&&((C.hap.hit||0)+(C.hap.bigHit||0))>5,'haptic patterns fire');ck(C.hapMsg.some(m=>m&&typeof m==='object'&&Array.isArray(m.p)),'pattern messages reach the native bridge');
ck(!lv.bad,'live NaN');ck(lv.pk<=1.05,'live peak '+lv.pk);ck(avg>.002&&avg<.4,'live average level '+avg);ck(res.log.halftime,'halftime show reached');
ck((C.tv['half:out']||0)>0&&(C.tv['field:out']||0)>0&&(C.tv['final:out']||0)>0,'halftime / field / final transitions');
/* ---------- 3b. more frames: final (postgame is up), hub tab wipe, halftime cover, reduce motion ---------- */
for(const [w,h,o] of [[844,390,'land'],[390,844,'port']]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(200);
  await freezeOn("tvCover('final',{label:'Final',team:S.score[0]>=S.score[1]?S.home:S.away})",140);await snap(o+'-final-out-140ms');await unfreeze();
  await freezeOn("tvCover('half',{label:'Halftime'})",60);await snap(o+'-halftime-covered-60ms');await unfreeze()}
/* to the hub (the stadium sweeps off), then a tab switch frozen in and covered */
await p.setViewportSize({width:844,height:390});
await p.evaluate(()=>{const c=document.querySelector('#postBody .btn, #post button');showHub('home')});await p.waitForTimeout(600);
const hubAudio=await p.evaluate(()=>({amb:!!AMB,fs:!!(typeof FS!=='undefined'&&FS.cur)}));ck(!hubAudio.amb,'crowd still running in the hub');console.log('HUB ',JSON.stringify(hubAudio));
for(const [w,h,o] of [[844,390,'land'],[390,844,'port']]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(250);
  const tab=await p.evaluate(()=>{const b=[...document.querySelectorAll('#tabs button')].find(x=>x.getAttribute('aria-selected')!=='true');if(!b)return null;b.click();__frz(80);return b.id});
  await snap(o+'-tab-wipe-in-80ms');await p.evaluate(()=>{const e=document.getElementById('tvw');for(const a of e.getAnimations({subtree:true}))a.currentTime=150});await snap(o+'-tab-wipe-covered-150ms');
  await p.evaluate(()=>{const e=document.getElementById('tvw');for(const a of e.getAnimations({subtree:true}))a.currentTime=235});await snap(o+'-tab-wipe-out-235ms');await unfreeze();await p.waitForTimeout(200);
  const swapped=await p.evaluate(t=>document.getElementById(t).getAttribute('aria-selected'),tab);ck(swapped==='true','tab switched under the wipe ('+o+')');
  await p.evaluate(()=>{LG.settings.reduceMotion='on';showHub('home');document.getElementById('tvw').className='';TVW.busy=false;const b=[...document.querySelectorAll('#tabs button')].find(x=>x.getAttribute('aria-selected')!=='true');b.click();__frz(140)});
  await snap(o+'-tab-reduce-motion-140ms');await unfreeze();await p.evaluate(()=>{LG.settings.reduceMotion='off';showHub('home')});await p.waitForTimeout(150)}
/* input is never blocked after a wipe */
const blocked=await p.evaluate(async()=>{const b=[...document.querySelectorAll('#tabs button')].find(x=>x.getAttribute('aria-selected')!=='true');b.click();await new Promise(r=>setTimeout(r,480));const e=document.getElementById('tvw');return getComputedStyle(e).pointerEvents!=='none'&&getComputedStyle(e).display!=='none'});
ck(!blocked,'overlay still blocking input after 480 ms');
console.log('FRAMES',OUT,shots.length,'shots');
if(fails.length)console.log('FAILS',fails);
const all=[...errs,...fails.map(f=>'CHECK '+f)];console.log('ERRORS',all.length?all.slice(0,20):'none');await b.close();process.exit(all.length?1:0)})();
