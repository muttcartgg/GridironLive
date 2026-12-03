/* Step 7D: controllers. A fake DualSense (navigator.getGamepads overridden in the page: 17 buttons, 4 axes) is stepped
   button by button; padPoll() runs between the steps with the game's own loop held (S.paused, stepped by hand).
   Checks: PlayStation glyphs; menu focus, ✕ and ○ in the hub, the call sheet and a modal; ✕ snaps; the receiver icons
   after the snap and ○ throwing to the ○ receiver; hold = bullet, L1 = lob, L2 = low; R2 scramble; sprint, juke, truck,
   spin (button and half turn), stiff arm, hurdle, protect the ball; hot route, motion and audible by buttons; protection,
   hard count, kill call, Adjust; defense: switch, the coordinator's picks, the defensive Adjust, line / LB shifts, tackle,
   play the ball; the native __NATIVE_PAD__ path (touchpad = timeout); Settings › Controller persists across a reload.
   NODE_PATH=$(npm root -g) node tools/qa/gamepad.js [web/index.html] [TEAM]
   Exit code 1 on any failed check or page error; the failures are listed on the ERRORS line. */
const Q=require('./_boot'),{DRIVER}=require('./threed.js');
const FAKE=()=>{window.__FP={on:true,id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',b:new Array(18).fill(0),a:[0,0,0,0]};
  const gp=()=>({id:__FP.id,index:0,connected:true,mapping:'standard',timestamp:performance.now(),buttons:__FP.b.slice(0,17).map(v=>({pressed:!!v,touched:!!v,value:v?1:0})),axes:__FP.a.slice()});
  navigator.getGamepads=()=>__FP.on?[gp(),null,null,null]:[null,null,null,null]};
const HELP=()=>{window.__G={
  poll(){const pz=S.paused;S.paused=false;try{padPoll()}finally{S.paused=pz}},
  down(k){__FP.b[PB[k]]=1;this.poll()},up(k){__FP.b[PB[k]]=0;this.poll()},
  press(k){this.down(k);this.up(k)},
  rs(x,y){__FP.a[2]=x;__FP.a[3]=y;this.poll()},ls(x,y){__FP.a[0]=x;__FP.a[1]=y;this.poll()},
  vis(s){const e=document.querySelector(s);return !!e&&!e.hidden&&e.getClientRects().length>0},
  last(){return PAD.log[PAD.log.length-1]||''},has(s){return PAD.log.some(x=>x===s||x.startsWith(s))},clear(){PAD.log.length=0},
  hide(){for(const s of ['#opt','#card','#studio','#modal','#celebSheet'])if(document.querySelector(s))document.querySelector(s).hidden=true},
  off(name){S.paused=true;play=null;S.phase='wait';S.q=1;S.clock=S.qlen;S.score=[0,0];S.conv=false;this.hide();startDrive(40);const pc=typeof name==='string'?playByName(name):name;if(pc)pickPlay(pc);formSnap();PAD.layer=null;return S.phase},
  def(){S.paused=true;play=null;this.hide();S.poss='away';S.los=40;S.ballY=CEN;S.down=1;S.firstDownX=50;S.conv=false;S.q=1;S.clock=S.qlen;toPresnap();PAD.layer=null;return S.phase},
  step(n){for(let i=0;i<n;i++)__T3.step()}}};

(async()=>{const b=await Q.launch(),errs=[],fails=[],ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails.push(m)};
const p=await b.newPage({viewport:{width:844,height:390}});
await p.addInitScript(()=>{window.__QA2D__=1});await p.addInitScript(FAKE);
p.on('pageerror',e=>errs.push('PAGE '+e.message+' | '+(e.stack||'').split('\n').slice(1,3).join(' | ')));
p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(500);
await Q.startDynasty(p,process.argv[3]||'UGA');await p.waitForTimeout(300);
await p.evaluate(HELP);
await p.evaluate(()=>{Object.assign(LG.settings,{defMode:'play',pregame:false,halftime:false,penalties:'off',playbook:'full',ctlTips:false})});

/* ---------- 1. the hub: glyphs, focus ring, ✕ / ○, L1 / R1 ---------- */
{const r=await p.evaluate(async()=>{const o={};__G.press('DOWN');o.on=PAD.on;o.act=PAD.act;o.kind=padGS();o.cls=document.documentElement.classList.contains('pad-on');
  const f0=PAD.focus;o.f0=!!f0&&f0.closest('#hub')!=null;__G.press('DOWN');o.moved=PAD.focus!==f0&&!!PAD.focus;o.ring=!!document.querySelector('#hub .padfocus');
  __G.press('RB');await new Promise(r=>setTimeout(r,900));o.tab1=TAB;__G.press('B');await new Promise(r=>setTimeout(r,900));o.tab2=TAB;
  /* ✕ on a focused tab button opens it */
  const tb=document.querySelector('#tab-season');PAD.layer=document.querySelector('#hub');padFocus(tb);__G.press('A');await new Promise(r=>setTimeout(r,900));o.tab3=TAB;__G.press('B');await new Promise(r=>setTimeout(r,900));
  o.glyph=pgHTML('A').includes('<svg')&&pgHTML('B').includes('Circle');return o});
  console.log('  hub',JSON.stringify(r));
  ok(r.on&&r.act&&r.cls&&r.kind==='ps',`the DualSense connects, PlayStation glyphs (${r.kind})`);
  ok(r.glyph,'PlayStation glyphs: ✕ and ○ shapes');
  ok(r.f0&&r.moved&&r.ring,'hub: the d-pad moves a visible focus ring');
  ok(r.tab1!=='home'&&r.tab2==='home',`hub: R1 switches views (${r.tab1}), ○ goes back home (${r.tab2})`);
  ok(r.tab3==='schedule',`hub: ✕ selects the focused tab (${r.tab3})`);}
/* a modal: focus inside it, ○ closes it */
{const r=await p.evaluate(()=>{openModal('<div class="h1">Test</div><div class="btns"><button class="btn" id="mA">One</button><button class="btn" id="mB">Two</button></div>');__G.poll();
  const f=PAD.focus&&PAD.focus.closest('#modal')!=null;__G.press('RIGHT');const f2=PAD.focus&&PAD.focus.id;__G.press('B');return {f,f2,open:__G.vis('#modal')}});
  console.log('  modal',JSON.stringify(r));ok(r.f&&r.f2==='mB'&&!r.open,'modal: focus starts inside, the d-pad moves it, ○ closes it');}
/* Settings › Controller: the map draws, its tabs switch, the glyph setting changes the glyphs */
{const r=await p.evaluate(async()=>{showHub('settings');await new Promise(r=>setTimeout(r,200));const o={sec:!!document.querySelector('#padMap svg.pm'),rows:['padGlyph','padRumble','padTrig','padDz','padPass'].filter(k=>document.getElementById('sx-'+k)).length};
  const t=document.querySelector('#padMap [data-pm="run"]');PAD.layer=document.querySelector('#hub');padFocus(t);__G.press('A');o.view=PAD.mapV;o.runTxt=document.querySelector('#padMap .pmap-list').textContent.includes('Sprint');
  const x=document.querySelector('#sx-padGlyph [data-v="xb"]');padFocus(x);__G.press('A');await new Promise(r=>setTimeout(r,100));o.set=LG.settings.padGlyph;o.kind=padGS();
  return o});
  console.log('  settings',JSON.stringify(r));
  ok(r.sec&&r.rows===5,`Settings › Controller: the button map and ${r.rows}/5 settings`);
  ok(r.view==='run'&&r.runTxt,'the map switches to the ball-carrier view');
  ok(r.set==='xb'&&r.kind==='xb','Button glyphs › Xbox switches the glyphs');
  await p.evaluate(()=>{LG.settings.padGlyph='auto';saveNow(true)});}

/* ---------- 2. into a game ---------- */
await p.evaluate(()=>{showHub('home')});await p.waitForTimeout(300);
await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(700);
await p.waitForFunction(()=>typeof S!=='undefined'&&S.home&&S.phase!=='hub',null,{timeout:20000});
await p.evaluate(DRIVER);await p.evaluate(()=>{S.paused=true;__G.hide();__G.press('DOWN')});

/* the call sheet: focus ring, d-pad, L1 / R1 tabs, ✕ picks the play */
{const r=await p.evaluate(()=>{__G.off();renderCall();__G.poll();const o={ring:!!document.querySelector('#call .padfocus')};const f0=PAD.focus;__G.press('RIGHT');o.moved=PAD.focus!==f0;
  const t0=CALL_TAB;__G.press('RB');o.tab=CALL_TAB!==t0;__G.press('LB');o.back=CALL_TAB===t0;
  __G.poll();const f=PAD.focus,pid=f&&f.dataset.pid;__G.press('A');o.picked=!!S.pc&&(!pid||S.pc.id===+pid);o.bar=__G.vis('#snapBar');o.call=__G.vis('#call');return o});
  console.log('  call',JSON.stringify(r));
  ok(r.ring&&r.moved,'call sheet: the focus ring shows and the d-pad moves it');
  ok(r.tab&&r.back,'call sheet: R1 / L1 switch the tabs');
  ok(r.picked&&r.bar&&!r.call,'call sheet: ✕ calls the focused play');}
/* at the line: glyph hints, legend, Adjust, protection, hard count */
{const r=await p.evaluate(()=>{__G.off('Mesh');__G.poll();padHints();const o={hint:!!document.querySelector('#snapGo .gph svg'),leg:__G.vis('#padLeg')&&document.querySelector('#padLeg').textContent.includes('Hot route')};
  __G.press('UP');o.adj=__G.vis('#adjMenu');__G.press('B');o.adjX=!__G.vis('#adjMenu');
  __G.press('RB');o.slide=S.slide;for(let i=0;i<2;i++)__G.press('RB');o.max=S.prot.max;__G.press('RB');o.chip=S.prot.chip;__G.press('RB');o.base=!S.slide&&!S.prot.max&&!S.prot.chip;
  __G.press('LB');o.hard=S.hard;return o});
  console.log('  line',JSON.stringify(r));
  ok(r.hint,'snap bar: ✕ glyph hint on SNAP');ok(r.leg,'the legend over the snap bar');
  ok(r.adj&&r.adjX,'d-pad ↑ opens Adjust, ○ closes it');
  ok(r.slide===-1&&r.max===1&&r.chip===1&&r.base,'R1 cycles slide, max protect, RB chip, back to base');ok(r.hard===true,'L1 hard count');}
/* hot route: △, the receiver's button, the d-pad, ✕ */
{const r=await p.evaluate(()=>{__G.off('Mesh');const men=padMen(true),x=men.find(m=>m[1]==='A');__G.press('Y');const o={pick:!!PAD.pick};__G.poll();
  __G.press('A');o.bar=__G.vis('#hotBar');o.f=PAD.focus&&PAD.focus.dataset.r;__G.press('RIGHT');const rt=PAD.focus&&PAD.focus.dataset.r;o.rt=rt;__G.press('A');
  o.got=x&&x[0].rname;o.key=x&&x[0].key;o.closed=!__G.vis('#hotBar');return o});
  console.log('  hot',JSON.stringify(r));ok(r.pick&&r.bar&&r.f&&r.rt&&r.got===r.rt&&r.closed,`hot route by buttons: △, ✕ (#${r.key}), d-pad, ✕ → ${r.got}`);}
/* motion: ○, the receiver's button, ✕ */
{const r=await p.evaluate(()=>{__G.off('Mesh');const men=padMen(true),h=men.find(m=>m[1]==='X');__G.press('B');__G.press('X');const o={bar:__G.vis('#hotBar'),m:PAD.focus&&PAD.focus.dataset.m};
  __G.press('A');o.mo=!!S.motion&&S.motion.p===(h&&h[0]);o.k=S.motion&&S.motion.k;o.key=h&&h[0].key;return o});
  console.log('  motion',JSON.stringify(r));ok(r.bar&&r.m&&r.mo,`motion by buttons: ○, □ (${r.key}), ✕ → ${r.k}`);}
/* audible: □ then ○ = slot 2 */
{const r=await p.evaluate(()=>{__G.off('Mesh');const pc0=S.pc.name;__G.press('X');const o={menu:__G.vis('#adjMenu'),aud:PAD.aud,g:document.querySelectorAll('#adjMenu .gph-aud').length};
  const s2=document.querySelectorAll('#adjMenu .adj-aud > button')[1],want=s2&&s2.dataset.au!=null?PLAYBOOK[+s2.dataset.au].name:null;__G.press('B');o.pc0=pc0;o.pc=S.pc&&S.pc.name;o.want=want;o.closed=!__G.vis('#adjMenu');return o});
  console.log('  audible',JSON.stringify(r));ok(r.menu&&r.aud&&r.g>=3&&r.want&&r.pc===r.want&&r.closed,`audible by buttons: □ then ○ → ${r.pc} (was ${r.pc0})`);}
/* kill call: R2 */
{const r=await p.evaluate(()=>{__G.off('Mesh');const k=playByName('Stick')||PLAYBOOK.find(x=>x.cat==='pass'&&x!==S.pc);S.kill=k;__G.press('RT');return {pc:S.pc&&S.pc.name,want:k.name}});
  ok(r.pc===r.want,`R2 kill call → ${r.pc}`);}
/* native path: no web pad, __NATIVE_PAD__ only; its touchpad (17) calls a timeout */
{const r=await p.evaluate(()=>{__G.off('Mesh');S.clockRun=true;S.to[0]=3;document.querySelector('#toBtn').hidden=false;__FP.on=false;const z=new Array(18).fill(0);
  window.__NATIVE_PAD__={b:z.slice(),a:[0,0,0,0],k:'DualSense'};padPoll();const on=PAD.on;const t0=S.to[0];
  window.__NATIVE_PAD__={b:Object.assign(z.slice(),{17:1}),a:[0,0,0,0],k:'DualSense'};padPoll();const t1=S.to[0];window.__NATIVE_PAD__={b:z.slice(),a:[0,0,0,0],k:'DualSense'};padPoll();
  /* ✕ from the native pad snaps */
  S.to[0]=3;__G.off('Mesh');window.__NATIVE_PAD__={b:Object.assign(z.slice(),{0:1}),a:[0,0,0,0],k:'DualSense'};padPoll();const ph=S.phase;window.__NATIVE_PAD__={b:z.slice(),a:[0,0,0,0],k:'DualSense'};padPoll();
  window.__NATIVE_PAD__=null;__FP.on=true;padPoll();return {on,t0,t1,ph,kind:PAD.kind}});
  console.log('  native',JSON.stringify(r));ok(r.on&&r.t1===r.t0-1&&r.ph==='live',`native pad: connects, touchpad = timeout (${r.t0} → ${r.t1}), ✕ snaps (${r.ph})`);}

/* ---------- 3. the QB: icons, press / hold / L1 / L2, R2 ---------- */
const snapPass=`__G.off('Mesh');__G.press('A');__G.step(40);`;
{const r=await p.evaluate(new Function(`${snapPass}
  const o={live:S.phase==='live',qb:padQB()};let n=0;const pd=pgDraw;pgDraw=function(){n++;return pd.apply(this,arguments)};try{__T3.render(1)}finally{pgDraw=pd}o.icons=n;o.men=padMen(false).map(m=>m[1]).join(' ');
  const t=padMen(false).find(m=>m[1]==='B');o.key=t&&t[0].key;__G.press('B');o.thrown=!!play.thrown;o.to=play.intended&&play.intended.key;o.bullet=!!ball.bullet;o.lob=!!ball.lob;o.log=__G.last();return o`));
  console.log('  qb',JSON.stringify(r));
  ok(r.live&&r.qb,'✕ snaps the ball');ok(r.icons>=3,`receiver icons drawn after the snap (${r.icons}: ${r.men})`);
  ok(r.thrown&&r.to===r.key&&!r.bullet&&!r.lob,`○ throws a touch pass to the ○ receiver (${r.to})`);}
{const r=await p.evaluate(new Function(`${snapPass}
  __G.down('A');const held=!!PAD.thr;PAD.thr&&(PAD.thr.t-=400);__G.poll();const o={held,thrown:!!play.thrown,bullet:!!ball.bullet,log:__G.last()};__G.up('A');return o`));
  ok(r.held&&r.thrown&&r.bullet,`hold ✕ = bullet (${r.log})`);}
{const r=await p.evaluate(new Function(`${snapPass}
  __G.down('LB');__G.press('X');const o={thrown:!!play.thrown,lob:!!ball.lob,log:__G.last()};__G.up('LB');return o`));
  ok(r.thrown&&r.lob,`L1 + □ = lob (${r.log})`);}
{const r=await p.evaluate(new Function(`${snapPass}
  __G.down('LT');__G.press('A');const o={thrown:!!play.thrown,low:!!ball.low,log:__G.last()};__G.up('LT');return o`));
  ok(r.thrown&&r.low,`L2 + ✕ = low (${r.log})`);}
{const r=await p.evaluate(new Function(`${snapPass}
  __G.press('RT');return {scr:!!play.scramble,run:isRunner()}`));ok(r.scr&&r.run,'R2 scrambles');}

/* ---------- 4. the ball carrier ---------- */
{const r=await p.evaluate(()=>{const pc=PLAYBOOK.find(x=>x.cat==='run'&&x.run&&!x.run.read&&!x.run.triple&&!x.run.rpo&&!x.run.jet&&!x.run.reverse&&!x.special&&x.tab==='run');__G.off(pc);__G.press('A');
  for(let i=0;i<120&&!(isRunner()&&play.handed&&play.carrier!==Q);i++)__G.step(1);const c=play.carrier,o={name:pc.name,runner:isRunner()&&!!c&&userCtl(c)};if(!o.runner)return o;
  const cd=()=>{play.jukeCD=0;play.buf=null;play.dive=0;play.hurdle=0};
  __G.down('RT');o.spr=PAD.spr&&PAD.sprP===c;o.mul=+moveMul().toFixed(3);__G.up('RT');o.mul0=+moveMul().toFixed(3);
  cd();__G.rs(-1,0);__G.rs(0,0);o.juke=play.jukeT>0&&__G.has('juke');
  cd();__G.rs(0,-1);__G.rs(0,0);o.truck=(play.truckT>0||play.stiffT>0)&&__G.has('truck');
  cd();play.spinT=0;__G.press('B');o.spin=play.spinT>0;
  cd();play.spinT=0;__G.rs(0,-1);__G.rs(.8,-.6);__G.rs(1,0);__G.rs(.8,.6);__G.rs(0,1);__G.rs(0,0);o.spinRS=play.spinT>0;
  cd();__G.press('RB');o.stiff=play.stiffT>0;
  cd();__G.press('Y');o.hurdle=play.hurdle>0;play.hurdle=0;
  __G.down('LB');o.cover=!!c.cover;__G.up('LB');o.cover0=!c.cover;return o});
  console.log('  runner',JSON.stringify(r));
  ok(r.runner,`a run play hands off to your back (${r.name})`);
  if(r.runner){ok(r.spr&&r.mul>r.mul0,`R2 sprint (speed ×${r.mul} vs ×${r.mul0})`);ok(r.juke,'right stick ← jukes');ok(r.truck,'right stick ↑ trucks');ok(r.spin,'○ spins');ok(r.spinRS,'a right-stick half turn spins');
    ok(r.stiff,'R1 stiff arm');ok(r.hurdle,'△ hurdles');ok(r.cover&&r.cover0,'L1 protects the ball while held');}}

/* ---------- 5. defense ---------- */
{const r=await p.evaluate(()=>{const ph=__G.def();const o={ph,off:uOff(),call:__G.vis('#call')};
  const pk=document.querySelector('#callRow [data-dc="auto"]');__G.poll();o.ring=!!document.querySelector('#call .padfocus');if(pk){padFocus(pk);__G.press('A')}o.bar=__G.vis('#dsnapBar');
  aiSnapT=0;const c0=S.ctrl;__G.press('B');o.sw=S.ctrl!==c0&&!!S.ctrl;const c1=S.ctrl;__G.press('B');o.cyc=S.ctrl!==c1;
  __G.press('RB');o.sh=ddInit().sh;__G.press('LB');o.lb=ddInit().lb;
  __G.press('Y');o.dadj=__G.vis('#dadjMenu');__G.poll();o.dring=!!document.querySelector('#dadjMenu .padfocus');const f=PAD.focus;o.fa=f&&f.dataset.a;const st0=JSON.stringify(ddInit());__G.press('A');o.chg=JSON.stringify(ddInit())!==st0;o.after=JSON.stringify({sh:ddInit().sh,w:ddInit().w});
  __G.press('X');o.job=!!S.ctrl&&S.dsel===S.ctrl.key&&!!document.querySelector('#dadjMenu [data-g="man"]');
  const mb=document.querySelector('#dadjMenu [data-g="man"]');if(mb){padFocus(mb);__G.press('A')}o.dpick=!!S.dpick;const who=S.dpick,xm=padMen(true).find(m=>m[1]==='A');
  __G.press('A');const asg=ddInit().asg[who];o.man=!!asg&&asg.k==='man'&&!!xm&&asg.tgt===xm[0].key;__G.press('B');
  __G.press('B');o.dclose=!__G.vis('#dadjMenu');
  __G.press('X');o.picks=__G.vis('#call')&&!!document.querySelector('#callRow .dcp .cp');__G.press('B');o.back=!__G.vis('#call')&&__G.vis('#dsnapBar');
  aiSnapT=0;S.aiPlay=playByName('Curl Flat')||S.aiPlay;startPlay(S.aiPlay);o.live=S.phase==='live';__G.step(20);
  const d=S.ctrl;__G.press('A');o.tackle=__G.has('tackle')&&(d.lunge>0||d.lungeCD>0||d.engaged);
  /* the CPU throws to the receiver nearest your man; △ goes for the pick */
  if(S.phase==='live'&&play&&!play.thrown&&play.carrier===Q){const [rc]=nearest(OFF,S.ctrl.x,S.ctrl.y,x=>eligible(x)&&x!==Q&&!x.blocker);if(rc)aiThrow(rc)}
  o.air=ball.state==='air';if(o.air){__G.press('Y');o.ball=play.uMode==='int'&&__G.has('ball')}
  return o});
  console.log('  defense',JSON.stringify(r));
  ok(r.ph==='presnap'&&!r.off&&r.call&&r.ring,'defense: the call sheet with the focus ring');
  ok(r.bar,'defense: ✕ on the coordinator’s pick sets the call');
  ok(r.sw&&r.cyc,'○ switches to the man nearest the ball, then cycles');
  ok(r.sh===1&&r.lb==='crash','R1 line shift, L1 linebacker shift');
  ok(r.dadj&&r.dring&&r.chg&&r.dclose,`△ opens the defensive Adjust with the focus ring (✕ on ${r.fa}: ${r.after}), ○ closes it`);
  ok(r.job&&r.dpick&&r.man,'□ opens your man’s job menu; Man…, then the ✕ receiver’s button, is the man he covers');
  ok(r.picks&&r.back,'□ opens the coordinator’s picks, ○ returns to the line');
  ok(r.live&&r.tackle,'✕ tackles');ok(r.air&&r.ball,'△ plays the ball (goes for the pick)');}

/* ---------- 6. touch takes over: a tap hides the controller UI ---------- */
{const r=await p.evaluate(()=>{__G.off('Mesh');__G.press('LB');const a=document.documentElement.classList.contains('pad-on');
  document.querySelector('#field').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:10,clientY:10}));const b=document.documentElement.classList.contains('pad-on');__G.press('LB');return {a,b,c:document.documentElement.classList.contains('pad-on')}});
  ok(r.a&&!r.b&&r.c,'a touch hides the controller UI, the next press brings it back');}

/* ---------- 7. Settings › Controller persists across a reload ---------- */
{await p.evaluate(()=>{LG.settings.padGlyph='xb';LG.settings.padPass='bullet';LG.settings.padDz=.22;saveNow(true)});await p.waitForTimeout(400);
  await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});
  const r=await p.evaluate(()=>{const L=Saves.load(1);return L&&L.settings&&{g:L.settings.padGlyph,p:L.settings.padPass,dz:L.settings.padDz}});
  console.log('  reload',JSON.stringify(r));ok(r&&r.g==='xb'&&r.p==='bullet'&&r.dz===.22,'Settings › Controller persists across a reload');}

await b.close();
console.log('ERRORS',errs.length||fails.length?[...fails.map(f=>'FAIL '+f),...errs].join(' || '):'none');
process.exit(errs.length||fails.length?1:0);
})().catch(e=>{console.error(e);console.log('ERRORS',e.message);process.exit(1)});
