/* Highlights (08x), Saturday Studio (04g), the Heisman race and ceremony.
   Plays one user game with the bot (the 2D view while it plays, for speed), checks that clips were captured, ranked
   and size-capped, opens the studio show (it auto-plays once per week), plays a clip back in the real 3D view (TV
   shot, then the slow-motion replay angle), sims the season to the Heisman ceremony (the user's QB gets a big
   statistical boost so the winner's-reel path runs) and captures portrait 390×844 + landscape 844×390 frames.
   NODE_PATH=$(npm root -g) node tools/qa/highlights.js [web/index.html] [outdir]            */
const Q=require('./_boot'),fs=require('fs'),path=require('path');
const OUT=process.argv[3]||'/tmp/gl-hl',PK='/home/claude/packs';
const PH=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqGeoBwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const LAND=[844,390],PORT=[390,844];
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await Q.launch(),errs=[],fail=m=>{errs.push('QA '+m);console.log('FAIL',m)};
const p=await Q.newPage(b,...LAND,errs,1,{gl3d:true});
await p.addInitScript(()=>{window.__QA2D__=1;window.__SSAUTO__=1});
await p.route('https://a.espncdn.com/**',r=>r.fulfill({status:200,contentType:'image/png',body:PH}));
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);await p.waitForSelector('#slotNew-1',{timeout:15000});
const ros=path.join(PK,'gridiron-live-2026-rosters.json'),std=path.join(PK,'gridiron-live-2026-stadiums.json');
if(fs.existsSync(ros))await p.evaluate(([a,s])=>{packSave(JSON.parse(a));if(s)stdSave(JSON.parse(s).stadiums)},[fs.readFileSync(ros,'utf8'),fs.existsSync(std)?fs.readFileSync(std,'utf8'):'']);
await Q.startDynasty(p,'UGA');
await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.ssShow=false});
await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(400);
const shot=async(n,vp)=>{if(vp)await p.setViewportSize({width:vp[0],height:vp[1]});await p.waitForTimeout(350);await p.screenshot({path:`${OUT}/${n}.png`})};
/* ---------- 1. the bot plays the user's game (smoke.js's driver) ---------- */
const g=await p.evaluate(async()=>{const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden},log={plays:0,errs:[]};
  function step(){const real=1/60;
    if(S.phase==='presnap'){if(S.clockRun&&!S.ot&&!S.conv&&S.preRun<CLK.preCap){const d=Math.min(real*CLK.pre,CLK.preCap-S.preRun);S.clock=Math.max(0,S.clock-d);S.preRun+=d;if(S.clock<=0)presnapExpire()}
      if(!uOff()&&aiSnapT>0){aiSnapT-=real;if(aiSnapT<=0){aiSnapT=0;startPlay(S.aiPlay)}}}
    else if(S.phase==='kick'){updateKick(real)}else if(S.phase==='replay'){endReplay()}
    else if((S.phase==='live'||S.phase==='dead')&&play){simulate(real/2);simulate(real/2);if(S.phase==='dead'){deadT-=real;if(deadT<=0){log.plays++;applyResult()}}}
    if(typeof BC!=='undefined'&&BC.tick)BC.tick(real)}
  for(let n=0;n<600000;n++){if(S.phase==='over')break;const idle=S.phase==='wait'||S.phase==='kick'&&(!kick||kick.done);if(n%300===0||idle)await new Promise(r=>setTimeout(r,idle?30:0));
    if(vis('#studio')&&document.querySelector('#studioGo')){document.querySelector('#studioGo').click();continue}
    if(vis('#card')&&document.querySelector('#dcGo')){document.querySelector('#dcGo').click();continue}
    if(vis('#celebSheet')){const c=document.querySelector('#celebRow [data-c]');if(c)c.click();continue}
    if(vis('#opt')){const bs=[...document.querySelectorAll('#optRow button')];if(bs[0])bs[0].click();continue}
    if(S.phase==='presnap'&&uOff()&&vis('#call')){if(S.down===4&&!S.conv){if(fgDist()<=48)callSpecial('fg');else callSpecial('punt');continue}
      const pool=PLAYBOOK.filter(x=>!x.hail&&!x.special);pickPlay(pool[Math.floor(Math.random()*pool.length)]);continue}
    if(S.phase==='presnap'&&uOff()&&vis('#snapBar')){startPlay(S.pc);continue}
    if(S.phase==='presnap'&&!uOff()&&vis('#call')){const a=document.querySelector('[data-dc="auto"]');if(a)a.click();else{const d=document.querySelector('#call [data-dc]');if(d)d.click()}continue}
    if(S.phase==='kick'&&kick){if(kick.stage==='aim'&&Math.abs(kick.ang)<.05)kickTap();else if(kick.stage==='power'&&kick.pow>.95)kickTap()}
    if(S.phase==='live'&&uOff()&&play&&play.type==='pass'&&!play.thrown&&!play.scramble&&play.carrier===Q&&play.t>1.6){let best=null,bs=-1;for(const r of OFF){if(!eligible(r)||r.blocker)continue;const [,dd]=nearest(DEF,r.x,r.y);const s=dd+Math.max(0,r.x-S.los)*.05;if(s>bs){bs=s;best=r}}if(best)aiThrow(best)}
    try{step()}catch(e){log.errs.push(e.message);break}}
  const L=HLC.list,d=hlStore(),js=KV.get('gl3.hl'+SLOT)||'';
  const dec=L.length?(()=>{const c=L[0],A=hlDec(c.f,c.n,c.K);let ok=true;for(let i=0;i<c.n;i++){const x=A[i*c.K]/10,y=A[i*c.K+1]/10;if(!(x>-15&&x<135&&y>-12&&y<66))ok=false}return {n:c.n,K:c.K,bytes:c.f.length,ok,sec:+(c.n/HL.HZ).toFixed(1)}})():null;
  return {score:S.score,phase:S.phase,plays:log.plays,errs:log.errs,clips:L.map(c=>({k:c.k,s:c.s,ttl:c.ttl,sub:c.sub,n:c.n,kb:+(c.f.length/1024).toFixed(1),team:c.team===LG.user?'us':'them',gw:!!c.gw})),
    sorted:L.every((c,i)=>!i||L[i-1].s>=c.s),game:d.game&&d.game.ids.length,top:d.top.length,reels:Object.fromEntries(Object.entries(d.reels).map(([k,v])=>[k,v.length])),pool:Object.keys(d.pool).length,stored:js.length,cap:HL.CAP,dec}});
console.log('GAME',JSON.stringify({score:g.score,phase:g.phase,plays:g.plays,errs:g.errs}));
g.clips.forEach(c=>console.log(' clip',c.s,c.k,c.team,c.gw?'GW':'',c.ttl,'|',c.sub,'|',c.n,'fr',c.kb,'KB'));
console.log('STORE',JSON.stringify({game:g.game,top:g.top,reels:g.reels,pool:g.pool,stored:g.stored,cap:g.cap,dec:g.dec}));
if(g.phase!=='over')fail('game did not finish');if(!g.clips.length)fail('no clips captured');if(g.clips.length>8)fail('more than 8 clips kept');if(!g.sorted)fail('clips not ranked');
if(!g.stored||g.stored>g.cap)fail('stored highlights missing or over the cap');if(!g.dec||!g.dec.ok)fail('clip did not decode to sane positions');
/* ---------- 2. strict size cap: flood the store, persist, measure, put it back ---------- */
const cap=await p.evaluate(()=>{const d=hlStore(),keep=JSON.stringify(d),c0=Object.values(d.pool)[0];if(!c0)return null;
  for(let i=0;i<60;i++){const c=Object.assign({},c0,{id:'qa'+i,s:i});d.pool[c.id]=c;d.top.push(c.id);(d.reels[1]||(d.reels[1]=[])).push(c.id)}
  hlPersist();const after=(KV.get('gl3.hl'+SLOT)||'').length,n=Object.keys(d.pool).length;HLS.d=JSON.parse(keep);hlPersist();return {after,cap:HL.CAP,clipsLeft:n,restored:(KV.get('gl3.hl'+SLOT)||'').length}});
console.log('CAP',JSON.stringify(cap));if(!cap||cap.after>cap.cap)fail('size cap not enforced');
/* ---------- 3. back to Home: the studio show auto-plays once ---------- */
await p.evaluate(()=>{LG.settings.ssShow=true});
await p.waitForTimeout(3600);await p.evaluate(()=>{const b=document.querySelector('#postGo');if(b)b.click()});
let auto=false;for(let i=0;i<30&&!auto;i++){await p.waitForTimeout(150);auto=await p.evaluate(()=>!!document.querySelector('#ssShow'))}
console.log('SHOW auto-opened',auto);if(!auto)fail('studio show did not auto-play');
const segs=await p.evaluate(()=>{SS.dur=1e9;return SS.segs.map(s=>s.k)});console.log('SEGMENTS',segs.join(' '));
const segShot=async(k,n,vp)=>{const i=segs.indexOf(k);if(i<0)return;await p.evaluate(i=>{SS.auto=false;ssGo(i);clearTimeout(SS.t)},i);await p.waitForTimeout(700);await shot(n,vp)};
for(const [vp,tag] of [[LAND,'land'],[PORT,'port']]){await segShot('open',`show-open-${tag}`,vp);await segShot('scores',`show-scores-${tag}`);await segShot('upsets',`show-upsets-${tag}`);await segShot('movers',`show-movers-${tag}`);await segShot('recap',`show-recap-${tag}`);await segShot('potw',`show-potw-${tag}`);await segShot('heis',`show-heisman-${tag}`)}
await p.setViewportSize({width:LAND[0],height:LAND[1]});
const again=await p.evaluate(async()=>{ssClose();showHub('home');await new Promise(r=>setTimeout(r,900));return {reopened:!!document.querySelector('#ssShow'),card:!!document.querySelector('#ssWatch')}});
console.log('SHOW once per week',JSON.stringify(again));if(again.reopened)fail('show auto-played twice in one week');if(!again.card)fail('no Watch the show button on Home');
/* ---------- 4. a clip in the real 3D view ---------- */
const pb=await p.evaluate(async()=>{window.__QA2D__=0;G2D=null;applyStyle();const cl=hlGame();const ok=hlPlay(cl.slice(0,2),{title:'Game highlights'});
  await new Promise(r=>setTimeout(r,2500));return {ok,is3d:is3D(),phase:S.phase,shot:HLP.shot,lower:document.querySelector('.hl-t')&&document.querySelector('.hl-t').textContent}});
console.log('PLAYBACK',JSON.stringify(pb));if(!pb.ok||pb.phase!=='hl')fail('highlight did not start');if(!pb.is3d)fail('playback not in 3D');
const blank=async()=>p.evaluate(()=>{draw(performance.now());const t=document.createElement('canvas');t.width=48;t.height=24;const g=t.getContext('2d');g.drawImage(G3.cv,0,0,48,24);const d=g.getImageData(0,0,48,24).data;let m=0,v=0,n=d.length/4;
  for(let i=0;i<d.length;i+=4)m+=d[i]+d[i+1]+d[i+2];m/=n;for(let i=0;i<d.length;i+=4){const q=d[i]+d[i+1]+d[i+2]-m;v+=q*q}return {sd:+Math.sqrt(v/n).toFixed(1)}});
for(const [vp,tag] of [[LAND,'land'],[PORT,'port']]){
  await p.evaluate(()=>{HLP.hold=true;hlShot('tv');HLP.t=Math.max(0,HLP.key-.4)});await shot(`hl-tv-${tag}`,vp);const bl=await blank();if(bl.sd<6)fail('3D highlight frame looks blank '+tag);
  await p.evaluate(()=>{hlShot('iso');HLP.t=HLP.key});await p.waitForTimeout(500);await shot(`hl-replay-${tag}`);
  const st=await p.evaluate(()=>({ang:HLP.ang,ts:+S.ts.toFixed(2),phase:S.phase}));console.log('REPLAY',tag,JSON.stringify(st,null,0),'sd',bl.sd);if(st.ts>=.9)fail('no slow motion on the key beat')}
await p.setViewportSize({width:LAND[0],height:LAND[1]});
/* a defensive / non-scoring clip: its replay comes from the reverse or the field-level angle */
const alt=await p.evaluate(async()=>{const c=hlGame().find(c=>!['td','rettd','pick6','scoop'].includes(c.k));if(!c)return null;hlStop();await new Promise(r=>setTimeout(r,200));
  hlPlay([c],{title:'Highlight'});await new Promise(r=>setTimeout(r,1500));HLP.hold=true;hlShot('iso');HLP.t=HLP.key;return {k:c.k,ttl:c.ttl,ang:HLP.ang,rig:!!HLP.rig}});
if(alt){await p.waitForTimeout(900);await shot('hl-replay2-land');console.log('REPLAY 2',JSON.stringify(alt))}
const back=await p.evaluate(async()=>{HLP.hold=false;hlStop();await new Promise(r=>setTimeout(r,300));return {phase:S.phase,hub:!document.querySelector('#hub').hidden,show:!!document.querySelector('#ssShow'),P:P.length}});
console.log('AFTER PLAYBACK',JSON.stringify(back));if(back.phase==='hl')fail('playback did not end');
await p.evaluate(()=>ssClose(true));
/* ---------- 5. the season to the Heisman ceremony ---------- */
const se=await p.evaluate(async()=>{LG.settings.ssShow=false;const u=T(LG.user),qb=starters(u,'QB')[0],s0=LG.season,out={weeks:0,errs:[]};
  out.qb=fullName(qb);out.qbId=qb.id;
  /* QA harness, not the game: the user's simulated games are forced to wins and, before the last regular-season week,
     his QB gets the smallest stat bump that makes him the clear Heisman leader (printed), so the winner's-reel path runs */
  const sc0=simScore;simScore=function(h,a){const r=sc0.apply(this,arguments);if(h!==LG.user&&a!==LG.user)return r;const uh=h===LG.user,us=uh?r[0]:r[1],th=uh?r[1]:r[0];return us>th?r:uh?[th+3,us]:[us,th+3]};
  const boost=()=>{const lead=()=>Math.max(0,...heismanTop(LG,6).filter(x=>x.p!==qb).map(x=>x.s));let k=0;while(heismanScore(LG,u,qb)<lead()*1.15&&k<80){qb.ss.py+=40;if(k%3===0)qb.ss.ptd++;k++}out.boost={py:k*40,ptd:Math.ceil(k/3)}};
  const modal=()=>{const m=document.querySelector('#modal');if(m&&!m.hidden){const o=document.querySelector('#evo-0');if(o)o.click();const x=document.querySelector('#evX');if(x)x.click();else closeModal();return true}return false};
  for(let n=0;n<80;n++){if(modal())continue;if(LG.heisman&&LG.heisman.season===s0)break;if(LG.phase==='offseason'){out.errs.push('offseason before Heisman');break}
    ssClose(true);if(LG.week===LG.R-1&&!out.boost)boost();const bt=document.querySelector('#simGame')||document.querySelector('#advWeek');if(!bt){out.errs.push('stuck at week '+LG.week);break}bt.click();out.weeks++;await new Promise(r=>setTimeout(r,5))}
  simScore=sc0;out.line=statLine(qb);out.rec=recStr(u);const d=hlStore();return {...out,heis:LG.heisman&&{name:LG.heisman.name,team:T(LG.heisman.team).abbr,fin:(LG.heisman.finalists||[]).map(f=>f.name+' '+T(f.team).abbr+' '+f.pts)},fin:LG.heisFin&&LG.heisFin.list.map(f=>f.name),hist:(LG.heisHist||[]).length,
    reel:d.heis?d.heis.ids.length:0,reelPid:d.heis&&d.heis.pid,stored:(KV.get('gl3.hl'+SLOT)||'').length}});
console.log('SEASON',JSON.stringify(se));if(se.errs.length)fail(se.errs.join('; '));if(!se.heis)fail('no Heisman awarded');if(!se.fin||se.fin.length!==4)fail('no four finalists');
if(se.heis&&se.fin&&!se.fin.includes(se.heis.name))fail('winner is not a finalist');if(se.hist<5)fail('race history too short');
/* the tracker */
for(const [vp,tag] of [[LAND,'land'],[PORT,'port']]){await p.evaluate(()=>{const e=document.querySelector('#hsTrk');if(e)e.remove();ssTracker()});await p.waitForTimeout(1900);await shot(`heisman-tracker-${tag}`,vp)}
const trk=await p.evaluate(()=>{const rows=[...document.querySelectorAll('#hsTrk .hs-row')].map(r=>({n:r.querySelector('.hs-who b').textContent,lab:(r.querySelector('.hs-od em')||{}).textContent||'',v:(r.querySelector('.hs-od b')||{}).textContent||''}));
  return {rows,vote:heisVoteOrder(LG.heisman).map(f=>f.name+' '+f.pts),spark:document.querySelectorAll('#hsTrk .hs-sp').length,bump:!!document.querySelector('#hsTrk .hs-bump')}});
console.log('TRACKER',JSON.stringify({vote:trk.vote,rows:trk.rows.slice(0,6).map(r=>r.n+' | '+r.lab+' | '+r.v),spark:trk.spark,bump:trk.bump}));
if(trk.rows.length<10)fail('tracker has fewer than 10 rows');
const vn=trk.vote.map(v=>v.replace(/ \d+$/,''));if(trk.rows.slice(0,vn.length).map(r=>r.n).join('|')!==vn.join('|'))fail('tracker does not lead with the finalists in vote order');
if(trk.rows.slice(vn.length).some(r=>/finalist|winner/i.test(r.lab)))fail('a non-finalist is labelled as a finalist');
await p.evaluate(()=>document.querySelector('#hsTrk').remove());
/* the ceremony: finalists, then the reveal (3D turntable), then the reel */
for(const [vp,tag] of [[LAND,'land'],[PORT,'port']]){await p.setViewportSize({width:vp[0],height:vp[1]});
  await p.evaluate(()=>ssCeremony());await p.waitForTimeout(3700);await shot(`ceremony-finalists-${tag}`);
  await p.waitForTimeout(3600);const st=await p.evaluate(()=>HC.stage);if(st!=='won')await p.evaluate(()=>{const e=document.querySelector('#hcer');ssCerReveal(e,LG.heisman,T(LG.heisman.team),T(LG.heisman.team).roster.find(x=>x.id===LG.heisman.pid))});
  await p.waitForTimeout(1500);await shot(`ceremony-reveal-${tag}`);
  const cer=await p.evaluate(()=>({stage:HC.stage,fig:!!HC.st,btn:document.querySelector('#hcReel').textContent,name:document.querySelector('.hc-wt>b').textContent,table:[...document.querySelectorAll('.hc-votes>div')].map(d=>d.querySelector('span').textContent+' '+d.querySelector('b').textContent.replace(/,/g,''))}));console.log('CEREMONY',tag,JSON.stringify(cer));if(cer.stage!=='won')fail('no reveal');
  if(cer.table.join('|')!==trk.vote.join('|'))fail('ceremony table and tracker disagree')}
const reel=await p.evaluate(async()=>{document.querySelector('#hcReel').click();await new Promise(r=>setTimeout(r,2500));const o={phase:S.phase,statReel:!!document.querySelector('.hc-reel:not([hidden])'),title:document.querySelector('.hl-tag')&&document.querySelector('.hl-tag').textContent};return o});
console.log('WINNER REEL',JSON.stringify(reel));await shot('ceremony-reel-port');if(reel.phase!=='hl'&&!reel.statReel)fail('no reel after the ceremony');
await p.evaluate(()=>{if(HLP.on)hlStop();ssCerClose(true)});
await p.setViewportSize({width:LAND[0],height:LAND[1]});await p.evaluate(()=>{ssCeremony();const e=document.querySelector('#hcer');ssCerReveal(e,LG.heisman,T(LG.heisman.team),null);ssStatReel(e,starters(T(LG.user),'QB')[0],T(LG.user))});await p.waitForTimeout(1800);await shot('ceremony-statreel-land');
await p.evaluate(()=>ssCerClose(true));
console.log('frames',fs.readdirSync(OUT).filter(f=>f.endsWith('.png')).length,'in',OUT);
console.log('ERRORS',errs.length?errs.slice(0,15):'none');await b.close();process.exit(errs.length?1:0)})();
