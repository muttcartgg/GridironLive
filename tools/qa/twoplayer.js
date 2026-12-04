/* Step 8C: two players on one phone ("Play a friend", 10f). Two fake DualSense pads (navigator.getGamepads overridden:
   indices 0 and 1), stepped button by button with the game's own loop held (S.paused) and the engine stepped by hand.
   Checks: the setup (Home card, both controllers seen, teams / stadium / time / weather / quarter); the coin toss and
   the opening kickoff; the split call sheet with both calls private (no play art, "Locked in" hides the call, the
   pills at the line name no call); the snap; P1 throws with a receiver button while P2 steers a defender with his
   stick and tackles with ✕ (each pad drives only its own player); a punt and the possession change; P2's own extra
   point on the meter (P1's ✕ cannot kick it) and P2's kickoff; the final screen with the box score; the dynasty
   untouched (the stored save and the in-memory league deep-compared before and after); the native
   window.__NATIVE_PADS__ path (P2's native pad locks P2's call, lights per player); touch + controller (covers between
   the calls, the controller cannot open the touch player's cover, the touch player's drag steers his defender); a real
   short game (2-minute quarters, random calls) fills the box score, the quarter line and the drive chart.
   NODE_PATH=$(npm root -g) node tools/qa/twoplayer.js [web/index.html] [TEAM]
   Exit code 1 on any failed check or page error; the failures are listed on the ERRORS line. */
const Q=require('./_boot'),{DRIVER}=require('./threed.js');
const FAKE=()=>{window.__PADLOG__=[];window.__FP=[0,1].map(()=>({on:true,id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',b:new Array(18).fill(0),a:[0,0,0,0]}));
  const gp=i=>({id:__FP[i].id,index:i,connected:true,mapping:'standard',timestamp:performance.now(),buttons:__FP[i].b.slice(0,17).map(v=>({pressed:!!v,touched:!!v,value:v?1:0})),axes:__FP[i].a.slice()});
  navigator.getGamepads=()=>[__FP[0].on?gp(0):null,__FP[1].on?gp(1):null,null,null]};
const HELP=()=>{window.__G={
  poll(){const pz=S.paused;S.paused=false;try{padPoll()}finally{S.paused=pz}},
  down(i,k){__FP[i].b[PB[k]]=1;this.poll()},up(i,k){__FP[i].b[PB[k]]=0;this.poll()},press(i,k){this.down(i,k);this.up(i,k)},
  ls(i,x,y){__FP[i].a[0]=x;__FP[i].a[1]=y;this.poll()},
  vis(s){const e=document.querySelector(s);return !!e&&!e.hidden&&e.getClientRects().length>0},
  step(n){for(let i=0;i<n;i++){__T3.step();if(S.phase==='presnap'&&uOff())S.playClock=25}},
  /* step until cond (n frames), answering nothing: every decision is the test's */
  /* auto: answer the decisions on the way (the first option; a kick on the meter) so a long special-teams play still
     reaches the next snap */
  answer(){if(this.vis('#opt')){const x=document.querySelector('#optRow button');if(x){x.click();return true}}
    if(S.phase==='kick'&&kick&&!$('#kickBtn').disabled&&(kick.stage==='aim'&&Math.abs(kick.ang)<.05||kick.stage==='power'&&kick.pow>=kick.need+.02)){H2H.cur=kick.away?1:0;try{kickTap()}finally{H2H.cur=null}return true}return false},
  async run(cond,n,auto){for(let i=0;i<n;i++){if(cond())return true;if(S.phase==='over')return cond();if(auto&&this.answer())continue;this.step(1);if(i%15===0)await new Promise(r=>setTimeout(r,['wait','pat','drive','kick'].includes(S.phase)?30:0))}return cond()},
  async waitOpt(){for(let k=0;k<80&&!this.vis('#opt');k++)await new Promise(r=>setTimeout(r,100))},
  /* a whole game with both players' calls made at random: split calls, 4th-down kicks, a throw to the open man */
  async autoGame(maxF){
    for(let i=0;i<maxF;i++){
      if(S.phase==='over')return true;
      if(typeof G3!=='undefined'&&G3.est&&G3.est.kind!=='final')G3.est.end();
      if(this.answer())continue;
      if(this.vis('#h2hCover')){document.querySelector('#h2cGo').click();continue}
      if(['wait','drive'].includes(S.phase)||S.phase==='kick'&&!kick||S.phase==='pat'&&!this.vis('#opt')){await new Promise(r=>setTimeout(r,25));continue}
      if(S.phase==='presnap'&&H2H.calling&&h2hSplitOn()){const o=h2hOffP();
        if(!H2H.lock[o]){const fourth=S.down===4&&!S.conv;let tab=fourth?'special':Math.random()<.55?'pass':'run',l=h2hOffList(tab),j=Math.floor(Math.random()*Math.min(l.length,8));
          if(fourth){const fg=l.findIndex(x=>x.sp==='fg'),pu=l.findIndex(x=>x.sp==='punt');if(fg>=0&&(S.los>=72||pu<0))j=fg;else if(pu>=0)j=pu;else{tab='pass';l=h2hOffList(tab);j=0}}
          H2H.sel[o]={tab,i:j};h2hSplitLock(o);continue}
        if(!H2H.lock[1-o]){H2H.sel[1-o]={tab:'def',i:Math.floor(Math.random()*5)};h2hSplitLock(1-o);continue}}
      if(S.phase==='presnap'&&!H2H.calling&&S.pc){startPlay(S.pc);continue}
      if(S.phase==='live'&&play&&!play.st&&play.type==='pass'&&!play.thrown&&!play.scramble&&play.carrier===Q&&play.t>1.2){let best=null,bs=-1;
        for(const r of OFF){if(!eligible(r)||r.blocker)continue;const [,dd]=nearest(DEF,r.x,r.y);const sc=dd+Math.max(0,r.x-S.los)*.05;if(sc>bs){bs=sc;best=r}}
        if(best){throwBall(best.x+best.vx*.4,best.y+best.vy*.4,false,best);continue}}
      this.step(1);if(i%200===0)await new Promise(r=>setTimeout(r,0))}
    return S.phase==='over'},
  snapKV(){return JSON.stringify({slot:KV.get('gl3.slot'+SLOT),live:KV.get('gl3.live'+SLOT),meta:KV.get('gl3.meta')})},
  snapLG(){return JSON.stringify(LG)}}};

(async()=>{const b=await Q.launch(),errs=[],fails=[],ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails.push(m)};
const p=await b.newPage({viewport:{width:844,height:390}});
await p.addInitScript(()=>{window.__QA2D__=1});await p.addInitScript(FAKE);
p.on('pageerror',e=>errs.push('PAGE '+e.message+' | '+(e.stack||'').split('\n').slice(1,3).join(' | ')));
p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(500);
await Q.startDynasty(p,process.argv[3]||'UGA');await p.waitForTimeout(300);
await p.evaluate(HELP);await p.evaluate(DRIVER);
await p.evaluate(()=>{Object.assign(LG.settings,{penalties:'off',ctlTips:false});saveNow(true);showHub('home')});await p.waitForTimeout(300);
const before=await p.evaluate(()=>({kv:__G.snapKV(),lg:__G.snapLG(),n:__G.snapLG().length}));
console.log('  dynasty snapshot',before.n,'chars');

/* ---------- 1. setup ---------- */
{const r=await p.evaluate(async()=>{const o={};o.card=__G.vis('#h2hHome');document.querySelector('#h2hHome').click();await new Promise(r=>setTimeout(r,200));
  o.open=__G.vis('#h2hX');o.pads=(document.querySelector('.h2x-pads')||{}).textContent||'';const c=H2H.set;o.in=c.in.slice();
  /* P2's team from the picker, the stadium, night, snow, 2-minute quarters */
  document.querySelector('[data-pt="1"]').click();await new Promise(r=>setTimeout(r,60));o.picker=__G.vis('.h2x-pick');
  const t=[...document.querySelectorAll('[data-pk]')].find(x=>+x.dataset.pk!==c.t[0]&&+x.dataset.pk!==c.t[1]);o.want=t&&+t.dataset.pk;t.click();await new Promise(r=>setTimeout(r,60));
  o.t1=c.t[1];o.pickerGone=!__G.vis('.h2x-pick');
  for(const s of ['[data-ph="0"]','[data-ps="Primetime"]','[data-pw="Snow"]','[data-pq="120"]'])document.querySelector(s).click();
  /* the same controller for both: the other player moves off it */
  document.querySelector('[data-pi1="pad0"]').click();o.swap=c.in.slice();document.querySelector('[data-pi1="pad1"]').click();o.in2=c.in.slice();
  o.cfg={home:c.home,slot:c.slot,wx:c.wx,q:c.qlen};o.lg0=LG;window.__LG0=LG;
  document.querySelector('#h2xGo').click();await new Promise(r=>setTimeout(r,120));
  o.h2h=!!S.h2h;o.clone=LG!==window.__LG0;o.teams=[S.home.id,S.away.id];o.slot=S.slot;o.wx=S.wx;o.qlen=S.qlen;o.host=hostT().id;o.html=document.documentElement.classList.contains('h2h');
  return o});
  console.log('  setup',JSON.stringify(Object.assign({},r,{lg0:undefined})));
  ok(r.card&&r.open,'Home › Play a friend opens the setup');
  ok(/2 controllers/.test(r.pads)&&r.in[0]==='pad0'&&r.in[1]==='pad1',`both controllers seen (${r.pads.split('·')[0].trim()}), P1 = Controller 1, P2 = Controller 2`);
  ok(r.picker&&r.pickerGone&&r.t1===r.want,'the team picker sets P2\'s team');
  ok(r.swap[0]!=='pad0'&&r.in2[0]==='pad0'&&r.in2[1]==='pad1',`one controller per player (${r.swap} → ${r.in2})`);
  ok(r.h2h&&r.clone&&r.html,'kick off: two-player game on a copy of the league');
  ok(r.slot==='Primetime'&&r.wx==='Snow'&&r.qlen===120&&r.host===r.teams[0],`night, snow, 2-minute quarters, P1's stadium (${r.slot} ${r.wx} ${r.qlen})`);}

/* ---------- 2. coin toss (the visitor calls it; the other pad cannot) and the opening kickoff ---------- */
{const r=await p.evaluate(async()=>{const o={};S.paused=true;
  await __G.run(()=>__G.vis('#opt'),400);o.toss=__G.vis('#opt')&&/Coin toss/.test(document.querySelector('#optHead').textContent);const vis=H2H.owner;o.vis=vis;
  const h0=document.querySelector('#optHead').textContent;__G.press(1-vis,'A');o.blocked=document.querySelector('#optHead').textContent===h0;
  __G.press(vis,'A');await new Promise(r=>setTimeout(r,20));o.won=document.querySelector('#optHead').textContent;const w=H2H.owner;o.w=w;
  /* P1 gets the ball either way: P1 receives, P2 defers */
  if(w===1){const bs=document.querySelectorAll('#optRow button');H2H.ps[w].layer=document.querySelector('#opt');H2H.ps[w].focus=bs[1]}__G.press(w,'A');
  o.ko=!!(play&&play.st&&play.st.kind==='ko');o.kt=play&&play.st&&play.st.kt===S.away?'P2':'P1';
  await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400);o.pres=S.phase;o.poss=S.poss;o.split=__G.vis('#h2hSplit');return o});
  console.log('  toss',JSON.stringify(r));
  ok(r.toss&&r.blocked,`coin toss: the visitor (P${r.vis+1}) calls it, the other controller cannot`);
  ok(r.ko&&r.kt==='P2','opening kickoff: P2 kicks to P1');
  ok(r.pres==='presnap'&&r.poss==='home'&&r.split,'P1 has the ball: the split call sheet comes up');}

/* ---------- 3. both calls at once, private ---------- */
{const r=await p.evaluate(()=>{const o={};const pan=i=>document.querySelector(`#h2hSplit [data-p="${i}"]`);
  o.art=document.querySelectorAll('#h2hSplit svg.play,#h2hSplit .pbgrid svg,#h2hSplit canvas').length;o.cls=[pan(0).className,pan(1).className];
  __G.press(0,'RIGHT');const sel=H2H.sel[0],pc=h2hOffList(sel.tab)[sel.i].p;o.want=pc.name;o.tab=sel.tab;
  __G.press(1,'A');o.p2lock=H2H.lock[1]&&!H2H.lock[0];o.p2txt=pan(1).textContent;o.p1still=!!pan(0).querySelector('.h2s-grid');
  o.leak=pan(1).textContent.includes((COVS[H2H.dc.cov]||{}).n||'@@')||pan(1).textContent.includes(H2H.dc.cov);
  __G.press(1,'B');o.unlock=!H2H.lock[1];__G.press(1,'DOWN');__G.press(1,'A');
  __G.press(0,'A');o.both=!__G.vis('#h2hSplit');o.ph=S.phase;o.pc=S.pc&&S.pc.name;o.snapName=document.querySelector('#snapName').textContent;o.dname=(document.querySelector('#dsnapName')||{}).textContent;
  o.bars=__G.vis('#snapBar')&&__G.vis('#dsnapBar');o.cov=S.cov;o.ctrl=S.ctrl&&S.ctrl.team===S.away;o.calling=H2H.calling;return o});
  console.log('  calls',JSON.stringify(r));
  ok(r.art===0&&/off/.test(r.cls[0])&&/def/.test(r.cls[1]),'split sheet: P1 offense, P2 defense, no play art');
  ok(r.p2lock&&r.p1still&&/Locked in/.test(r.p2txt)&&!r.leak,'P2 locks in: his panel says "Locked in" and not the call; P1 keeps picking');
  ok(r.unlock,'○ unlocks to change the call');
  ok(r.both&&r.ph==='presnap'&&r.pc===r.want&&!r.calling,`both locked: the teams line up with P1's ${r.want} (${r.tab})`);
  ok(r.bars&&r.snapName!==r.want&&!/Cover|Man|Quarters|blitz/i.test(r.dname||''),`at the line the pills name no call (${r.snapName} · ${r.dname})`);
  ok(r.ctrl,'P2 has a defender (S.ctrl on P2\'s team)');}

/* ---------- 4. the snap; P1 throws with a receiver button; P2 steers and tackles ---------- */
{const r=await p.evaluate(async()=>{const o={};
  const c0=S.ctrl;__G.press(1,'B');o.sw=S.ctrl!==c0&&S.ctrl.team===S.away;   // P2 switches at the line
  __G.press(1,'A');o.p2snap=S.phase;   // P2's ✕ is not the snap
  __G.press(0,'A');o.live=S.phase==='live';o.type=play&&play.type;
  __G.step(42);o.qb=padQB();
  /* P2's ○ while the ball is still in P1's hands: a switch, never a throw */
  const far=DEF.slice().sort((a,b)=>hyp(b.x-Q.x,b.y-Q.y)-hyp(a.x-Q.x,a.y-Q.y))[0];switchDefender(far);const c1=S.ctrl;__G.press(1,'B');o.p2noThrow=!play.thrown;o.sw2=S.ctrl!==c1;
  /* P2's left stick steers his man (his own stick, not P1's) */
  const sf=DEF.find(d=>d.role==='S'&&d!==S.ctrl);if(sf)switchDefender(sf);__FP[1].a[0]=-1;__FP[1].a[1]=0;__G.poll();o.stk1=!!(H2H.stk[1]&&H2H.stk[1].pad);o.stk0=!H2H.stk[0];const x0=S.ctrl.x;__G.step(20);o.moved=+(x0-S.ctrl.x).toFixed(2);__FP[1].a[0]=0;__G.poll();
  /* P1 throws to the ○ receiver */
  const men=(()=>{H2H.cur=0;try{return padMen(false)}finally{H2H.cur=null}})(),t=men.find(m=>m[1]==='B')||men[0];o.key=t&&t[0].key;o.btn=t&&t[1];
  if(t)__G.press(0,t[1]);o.thrown=!!play.thrown;o.to=play.intended&&play.intended.key;o.log=PAD.log.slice(-3);
  await __G.run(()=>S.phase!=='live'||play.caught,200);o.caught=!!play.caught;
  if(play.caught&&S.phase==='live'){const c=play.carrier,d=S.ctrl;d.x=c.x+1.6;d.y=c.y;d.stun=0;d.lunge=0;d.lungeCD=0;d.engaged=false;
    __G.press(1,'A');o.lunge=d.lunge>0&&d.userLunge;await __G.run(()=>S.phase!=='live',900)}
  o.res=play&&play.result&&play.result.kind;o.tkl=play&&play.tackler===S.ctrl;return o});
  console.log('  live',JSON.stringify(r));
  ok(r.sw,'P2 ○ at the line switches his defender');
  ok(r.p2snap==='presnap'&&r.live,'only P1\'s ✕ snaps the ball');
  ok(r.qb&&r.p2noThrow&&r.sw2,'P2\'s ○ during the pass switches his man, it cannot throw P1\'s pass');
  ok(r.stk1&&r.stk0&&r.moved>.3,`P2's stick steers his defender (${r.moved} yd), P1's stick untouched`);
  ok(r.thrown&&r.to===r.key,`P1 throws to the ${r.btn} receiver (${r.key})`);
  if(r.caught)ok(r.lunge&&!!r.res,`P2 ✕ tackles the receiver (${r.res})`);
  else ok(['inc','int'].includes(r.res),`pass not caught (${r.res}): the tackle check runs on the next catch`);}
/* when the pass fell incomplete, run it again until a catch to see P2's tackle */
for(let k=0;k<4;k++){const done=await p.evaluate(()=>window.__tk);if(done)break;
  const r=await p.evaluate(async()=>{await __G.run(()=>S.phase==='presnap'&&H2H.calling,1800,true);if(!(S.phase==='presnap'&&H2H.calling))return {skip:S.phase};
    if(S.down>=3){S.down=1;S.firstDownX=Math.min(110,S.los+10)}if(!uOff())return {skip:'poss'};
    H2H.sel[0]={tab:'pass',i:0};h2hSplitRender();__G.press(1,'A');__G.press(0,'A');__G.press(0,'A');__G.step(40);
    const men=(()=>{H2H.cur=0;try{return padMen(false)}finally{H2H.cur=null}})(),t=men[0];if(t)__G.press(0,t[1]);
    await __G.run(()=>S.phase!=='live'||play.caught,200);
    if(play.caught&&S.phase==='live'){const c=play.carrier,d=S.ctrl;d.x=c.x+1.5;d.y=c.y;d.stun=0;d.lunge=0;d.lungeCD=0;d.engaged=false;__G.press(1,'A');const lunge=d.lunge>0&&d.userLunge;
      await __G.run(()=>S.phase!=='live',900);window.__tk={lunge,res:play.result&&play.result.kind};return window.__tk}
    return {res:play&&play.result&&play.result.kind}});
  console.log('  again',JSON.stringify(r));
  if(r.lunge!=null)ok(r.lunge&&!!r.res,`P2 ✕ tackles the receiver (${r.res})`);}

/* ---------- 5. a punt and the possession change (4th down: Special › Punt; P1 punts last so P2 gets the ball) ---------- */
{const r=await p.evaluate(async()=>{const o={n:[],ok1:false};
  for(let k=0;k<4;k++){if(!await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400,true))break;const pr=h2hOffP();
    S.down=4;S.los=Math.min(S.los,60);S.firstDownX=S.los+8;H2H.sel[pr]={tab:'pass',i:0};h2hSplitRender();
    __G.press(pr,'RB');const tab=H2H.sel[pr].tab,l=h2hOffList('special'),first=l[0]&&l[0].sp;__G.press(pr,'A');
    const punt=!!(play&&play.st&&play.st.kind==='punt'&&play.st.kt===h2hTeam(pr)),split=__G.vis('#h2hSplit');if(pr===0&&tab==='special'&&first==='punt'&&punt&&!split)o.ok1=true;
    await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400,true);o.n.push(`P${pr+1} punts: ${tab} ${first} ${punt} → ${S.poss}`);if(pr===0&&S.poss==='away')break}
  o.poss=S.poss;o.role=[h2hRole(0),h2hRole(1)];o.split2=__G.vis('#h2hSplit');
  o.offPanel=(document.querySelector('#h2hSplit [data-p="1"]')||{}).className;return o});
  console.log('  punt',JSON.stringify(r));
  ok(r.ok1,`P1 punts from the Special tab, no defensive call needed (${r.n.join(' · ')})`);
  ok(r.poss==='away'&&r.role[0]==='d'&&r.role[1]==='o'&&/off/.test(r.offPanel||''),'possession change: P2 on offense, P1 on defense');}

/* ---------- 6. P2's offense: P2 runs, his stick steers the runner; P1 cannot snap ---------- */
{const r=await p.evaluate(async()=>{const o={};await __G.run(()=>S.phase==='presnap'&&H2H.calling,1800,true);if(!(S.phase==='presnap'&&H2H.calling&&S.poss==='away'))return {skip:S.phase+S.poss};
  if(S.down>=4){S.down=1;S.firstDownX=Math.min(110,S.los+10)}
  H2H.sel[1]={tab:'run',i:0};h2hSplitRender();__G.press(1,'A');__G.press(0,'A');o.pc=S.pc&&S.pc.name;o.cat=S.pc&&S.pc.cat;
  /* each player's own pre-snap tools at the same time: P2 hot-routes a receiver, P1 opens the defensive Adjust */
  __G.press(1,'B');const men=(()=>{H2H.cur=1;try{return padMen(true)}finally{H2H.cur=null}})(),x=men.find(m=>m[1]==='X')||men[0];
  if(x)__G.press(1,x[1]);o.hotBar=__G.vis('#hotBar');__G.press(0,'Y');o.dadj=__G.vis('#dadjMenu');
  const f1=H2H.ps[1].focus;o.rt=f1&&(f1.dataset.m||f1.dataset.r);__G.press(1,'A');o.hot=!!x&&!!S.motion&&S.motion.p===x[0];o.hotGone=!__G.vis('#hotBar');
  __G.press(0,'B');o.dadjGone=!__G.vis('#dadjMenu');o.stillPre=S.phase==='presnap';
  __G.press(0,'A');o.p1snap=S.phase;__G.press(1,'A');o.live=S.phase==='live';
  __FP[1].a[0]=.2;__FP[1].a[1]=1;__G.poll();await __G.run(()=>S.phase!=='live'||isRunner()&&play.carrier!==Q,90);
  const c=play.carrier;o.runner=!!c&&c.team===S.away;const y0=c?c.y:0;__G.step(18);__G.poll();o.dy=c?+(c.y-y0).toFixed(2):0;__FP[1].a[0]=0;__FP[1].a[1]=0;__G.poll();
  await __G.run(()=>S.phase!=='live',400);o.res=play&&play.result&&play.result.kind;o.ost=S.ostats.rushAtt;return o});
  console.log('  P2 offense',JSON.stringify(r));
  ok(r.hotBar&&r.dadj&&r.hot&&r.hotGone&&r.dadjGone&&r.stillPre,`pre-snap tools per player: P2 sends a man in motion (${r.rt}) while P1's Adjust is open, each on his own focus`);
  ok(r.p1snap==='presnap'&&r.live,'P2 snaps; P1\'s ✕ does not');
  ok(r.runner&&Math.abs(r.dy)>.4,`P2's stick steers his runner (${r.dy} yd across)`);
  ok(r.ost>=1,'P2\'s carries count for P2\'s team (box score)');}

/* ---------- 7. P2 scores: his extra point (P1 cannot kick it), then P2 kicks off ---------- */
{const r=await p.evaluate(async()=>{const o={};await __G.run(()=>S.phase==='presnap'&&H2H.calling||S.phase==='kick'||__G.vis('#opt'),900);
  h2hSplitHide();H2H.calling=false;S.score[1]+=6;S.poss='away';S.phase='pat';aiPAT();o.opt=__G.vis('#opt')&&/P2/.test(document.querySelector('#optHead').textContent);
  __G.press(0,'A');o.p1no=__G.vis('#opt');__G.press(1,'A');o.kick=S.phase==='kick'&&kick&&kick.away;
  const s0=S.score[1];await __G.run(()=>kick&&kick.stage==='aim'&&Math.abs(kick.ang)<.06,240);__G.press(0,'A');o.p1kick=kick.stage;__G.press(1,'A');o.p2kick=kick.stage;   // an extra point is one tap
  await __G.run(()=>!!(play&&play.st&&play.st.kind==='ko'),1200);o.score=S.score[1]-s0;o.ko=!!(play&&play.st&&play.st.kind==='ko');o.kt=play&&play.st&&play.st.kt===S.away;
  await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400);o.poss=S.poss;return o});
  console.log('  PAT',JSON.stringify(r));
  ok(r.opt&&r.p1no&&r.kick,'P2 chooses his own PAT (P1\'s ✕ does nothing) and kicks it on the meter');
  ok(r.p1kick==='aim'&&r.p2kick==='flight','only P2\'s ✕ kicks P2\'s extra point (one tap)');
  ok(r.score===1,`P2's extra point is good (+${r.score})`);
  ok(r.ko&&r.kt&&r.poss==='home','P2 kicks off, P1 gets the ball');}

/* ---------- 8. the final screen ---------- */
{const r=await p.evaluate(async()=>{const o={};await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400);o.at=S.phase;gameOver();await new Promise(r=>setTimeout(r,2700));o.end=__G.vis('#h2hEnd');const e=document.querySelector('#h2hEnd');
  o.box=!!e.querySelector('table.box');o.tags=e.querySelectorAll('.h2tag').length;o.txt=e.textContent.slice(0,200);o.sb=__G.vis('#sb');
  o.names=[S.home.abbr,S.away.abbr].every(a=>e.textContent.includes(a));
  document.querySelector('#h2eDone').click();await new Promise(r=>setTimeout(r,300));o.hub=__G.vis('#hub');o.lg=LG===window.__LG0;o.h2h=!!S.h2h;return o});
  console.log('  final',JSON.stringify(Object.assign({},r,{txt:r.txt.slice(0,90)})));
  ok(r.end&&r.box&&r.tags>=2&&r.names&&!r.sb,'final screen: both teams, P1 / P2, the box score');
  ok(r.hub&&r.lg&&!r.h2h,'Done: back to the hub with the dynasty\'s own league');}

/* ---------- 9. the dynasty is untouched ---------- */
{const r=await p.evaluate(()=>({kv:__G.snapKV(),lg:__G.snapLG()}));
  const kvSame=r.kv===before.kv,lgSame=r.lg===before.lg;let at=-1;if(!lgSame){for(let i=0;i<Math.max(r.lg.length,before.lg.length);i++)if(r.lg[i]!==before.lg[i]){at=i;break}}
  ok(kvSame,'the stored save (slot, live game, meta) is byte-for-byte the same');
  ok(lgSame,'the dynasty in memory deep-compares equal'+(lgSame?'':` (first difference at ${at}: ${before.lg.slice(at-60,at+40)} | ${r.lg.slice(at-60,at+40)})`));}

/* ---------- 10. the native bridge: __NATIVE_PADS__ (no web pads) ---------- */
{const r=await p.evaluate(async()=>{const o={};__FP[0].on=false;__FP[1].on=false;const z=()=>new Array(18).fill(0);
  window.__NATIVE_PADS__=[{b:z(),a:[0,0,0,0],k:'DualSense'},{b:z(),a:[0,0,0,0],k:'DualSense'}];window.__NATIVE_PAD__=window.__NATIVE_PADS__[0];
  o.count=h2hPadCount();h2hOpen();await new Promise(r=>setTimeout(r,100));o.in=H2H.set.in.slice();window.__PADLOG__.length=0;
  document.querySelector('#h2xGo').click();await new Promise(r=>setTimeout(r,100));S.paused=true;
  const tap=(i,k)=>{const n=window.__NATIVE_PADS__[i];if(!n)return;n.b=z();n.b[PB[k]]=1;__G.poll();n.b=z();__G.poll()};
  await __G.waitOpt();const vis=H2H.owner;tap(1-vis,'A');o.blocked=/Coin toss/.test(document.querySelector('#optHead').textContent);tap(vis,'A');
  const w=H2H.owner;if(w===1){const bs=document.querySelectorAll('#optRow button');H2H.ps[w].layer=document.querySelector('#opt');H2H.ps[w].focus=bs[1]}tap(w,'A');
  await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400);o.split=__G.vis('#h2hSplit');
  tap(1,'A');o.p2=H2H.lock[1]&&!H2H.lock[0];tap(0,'A');o.both=!H2H.calling&&S.phase==='presnap';
  const l=window.__PADLOG__.map(x=>JSON.parse(x)).filter(x=>x.lights);o.lights=l.length?l[l.length-1]:null;o.cols=[S.home,S.away].map(t=>lum(t.c1)<.05&&lum(t.c2)>lum(t.c1)?t.c2:t.c1);
  h2hExit();window.__NATIVE_PADS__=null;window.__NATIVE_PAD__=null;__FP[0].on=true;__FP[1].on=true;__G.poll();return o});
  console.log('  native',JSON.stringify(r));
  ok(r.count===2&&r.in[0]==='pad0'&&r.in[1]==='pad1','__NATIVE_PADS__: two controllers seen');
  ok(r.blocked&&r.split&&r.p2&&r.both,'native pad 1 is P2: it locks P2\'s call (and cannot call P1\'s toss)');
  ok(r.lights&&r.lights.players&&r.lights.lights[0]===r.cols[0]&&r.lights.lights[1]===r.cols[1],`light bars per player: ${JSON.stringify(r.lights&&r.lights.lights)}`);}

/* ---------- 11. touch + controller: covers between the calls, the touch player's drag ---------- */
{const r=await p.evaluate(async()=>{const o={};h2hOpen();await new Promise(r=>setTimeout(r,100));document.querySelector('[data-pi1="touch"]').click();o.in=H2H.set.in.slice();
  document.querySelector('#h2xGo').click();await new Promise(r=>setTimeout(r,100));S.paused=true;
  await __G.waitOpt();
  /* the toss: the touch player answers by tapping */
  for(let k=0;k<2&&__G.vis('#opt');k++){const own=H2H.owner;if(own===0)__G.press(0,'A');else{const bs=[...document.querySelectorAll('#optRow button')];(H2H.owner===1&&bs.length>1&&/wins/.test(document.querySelector('#optHead').textContent)?bs[1]:bs[0]).click()}}
  await __G.run(()=>S.phase==='presnap'&&H2H.calling,2400);o.poss=S.poss;
  o.cover=__G.vis('#h2hCover');o.ctext=(document.querySelector('#h2hCover')||{}).textContent||'';const ofp=h2hOffP();
  if(ofp===0){__G.press(0,'A');o.sheet=__G.vis('#call')&&/P1/.test(document.querySelector('#callHead').textContent);
    __G.press(0,'A');o.called=!!H2H.oc;o.cover2=__G.vis('#h2hCover')&&/P2/.test(document.querySelector('#h2hCover').textContent)&&/Pass the phone/.test(document.querySelector('#h2hCover').textContent);
    __G.press(0,'A');o.padBlocked=__G.vis('#h2hCover');document.querySelector('#h2cGo').click();o.dsheet=__G.vis('#call')&&/P2/.test(document.querySelector('#callHead').textContent);
    o.p2first=document.querySelector('#callHead').textContent.indexOf(S.away.abbr)<document.querySelector('#callHead').textContent.indexOf(S.home.abbr);
    o.nosim=!document.querySelector('#callRow [data-dc="sim"]');document.querySelector('#callRow .dcard,#callRow [data-dc]:not([data-dc="sim"])').click();o.line=__G.vis('#h2hCover');document.querySelector('#h2cGo').click();
    o.pres=S.phase==='presnap'&&!H2H.calling&&__G.vis('#snapBar');
    __G.press(0,'A');o.live=S.phase==='live';__G.step(10);
    /* P2's finger: a drag on the field is his defender's stick */
    const d=S.ctrl,x0=d.x,y0=d.y,r0=document.querySelector('#field').getBoundingClientRect(),sx=r0.width*.5,sy=r0.height*.6;
    S.paused=false;__T3.ptr('pointerdown',sx,sy);o.mode=touch&&(touch.arc||touch.mode);__T3.ptr('pointermove',sx,sy-60);__T3.ptr('pointermove',sx,sy-90);S.paused=true;__G.poll();o.stk=!!H2H.stk[1];
    for(let k=0;k<20;k++){__G.step(1);__G.poll()}o.dmove=+hyp(d.x-x0,d.y-y0).toFixed(2);o.p1stk=!H2H.stk[0];S.paused=false;__T3.ptr('pointerup',sx,sy-90);S.paused=true;__G.poll();o.lift=!H2H.stk[1]}
  else o.skip='P2 has the ball first';
  h2hExit();return o});
  console.log('  touch',JSON.stringify(r));
  ok(r.in&&r.in[0]==='pad0'&&r.in[1]==='touch','touch + controller: P1 Controller 1, P2 Touch');
  if(!r.skip){ok(r.cover&&/look away/.test(r.ctext),'a cover before P1\'s call ("P2, look away")');
    ok(r.sheet&&r.called&&r.cover2,'P1 calls on his controller, then "Pass the phone to P2"');
    ok(r.padBlocked&&r.dsheet&&r.p2first&&r.nosim,'P1\'s controller cannot open P2\'s cover; P2\'s sheet is in P2\'s view, no "Sim drive"');
    ok(r.line&&r.pres&&r.live,'both calls in, line up, P1 snaps');
    ok((r.mode==='dstick'||r.mode==='def')&&r.stk&&r.p1stk&&r.dmove>.3&&r.lift,`P2's drag steers his defender (${r.mode}, ${r.dmove} yd); lifting the finger lets go`);}}

/* ---------- 12. a real short game (2-minute quarters): the box score, quarters and drive chart fill ---------- */
{const r=await p.evaluate(async()=>{const o={};h2hOpen();await new Promise(r=>setTimeout(r,100));H2H.set.qlen=120;H2H.set.in=['pad0','pad1'];h2hSetRender();
  document.querySelector('#h2xGo').click();await new Promise(r=>setTimeout(r,100));S.paused=true;await __G.waitOpt();
  const t0=performance.now();o.done=await __G.autoGame(400000);o.sec=Math.round((performance.now()-t0)/1000);
  o.score=S.score.slice();o.q=S.q;o.ot=S.ot;o.plays=[S.stats.plays,S.ostats.plays];o.yds=[S.stats.passYds+S.stats.rushYds,S.ostats.passYds+S.ostats.rushYds];
  const L=S.line||[[0],[0]];o.line=L.map(x=>x.reduce((a,b)=>a+b,0));o.drives=(S.drives||[]).length;o.dteams=[...new Set((S.drives||[]).map(d=>d.team))].sort().join(',');
  await new Promise(r=>setTimeout(r,2700));const e=document.querySelector('#h2hEnd');o.end=__G.vis('#h2hEnd');
  o.boxYds=[...e.querySelectorAll('table.box tr')].find(tr=>/Total yards/.test(tr.textContent));o.boxYds=o.boxYds?[...o.boxYds.cells].map(c=>c.textContent.trim()).join(' '):'';
  o.chart=!!e.querySelector('.dchart .drow:not(.dax)');o.lead=!/No live plays yet/.test(e.textContent);o.ls=!!e.querySelector('.lsc,.linescore,table.ls,.ls')||/\b1\b.*\b2\b.*\b3\b.*\b4\b/.test((e.querySelector('.card')||{}).textContent||'');
  document.querySelector('#h2eDone').click();await new Promise(r=>setTimeout(r,300));o.back=!S.h2h&&LG===window.__LG0;return o});
  console.log('  game',JSON.stringify(r));
  ok(r.done&&r.end,`a full 2-minute-quarter game plays out to the final (${r.score.join('–')}${r.ot?' OT':''}, ${r.sec}s)`);
  ok(r.plays[0]>3&&r.plays[1]>3&&r.yds[0]+r.yds[1]>0,`both offenses ran real snaps (${r.plays.join(' / ')} plays, ${r.yds.join(' / ')} yds)`);
  ok(r.line[0]===r.score[0]&&r.line[1]===r.score[1],`quarter-by-quarter line adds up to the score (${r.line.join('–')})`);
  ok(r.drives>=2&&r.dteams==='away,home'&&r.chart,`drive chart: ${r.drives} drives for both teams`);
  ok(/Total yards \d+ \d+/.test(r.boxYds)&&!/Total yards 0 0/.test(r.boxYds)&&r.lead,`final box score filled (${r.boxYds})`);
  ok(r.back,'back to the dynasty after the game');}
{const r=await p.evaluate(()=>({kv:__G.snapKV(),lg:__G.snapLG()}));ok(r.kv===before.kv&&r.lg===before.lg,'after three more exhibitions the dynasty still deep-compares equal (save and memory)')}

/* the single-player game is back to normal: one pad drives the user's team */
{const r=await p.evaluate(()=>({h2h:!!S.h2h,me:meOff()===uOff(),cls:document.documentElement.classList.contains('h2h')}));ok(!r.h2h&&r.me&&!r.cls,'after the exhibition: one player again (meOff = uOff)')}
const E=errs.concat(fails.map(f=>'CHECK '+f));
console.log('ERRORS',E.length?E.slice(0,14):'none');await b.close();process.exit(E.length?1:0)})();
