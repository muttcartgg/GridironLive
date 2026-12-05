/* Play creator, Playbook screen, custom plays in the engine and practice mode (10e-playbook.js).
   NODE_PATH=$(npm root -g) node tools/qa/playcreator.js [web/index.html] [TEAM]
   1. the creator UI: Gun Trips, Z drawn with three taps (one dragged), X slant from the route grid, saved; the save reloaded
   2. a custom run (I-Form Power right) built in the creator
   3. export → delete → import round trip (and a second import: names made unique)
   4. practice: start, snap, run it again, exit; the dynasty (LG and the stored save) untouched, the scout pickers restored
   5. a real game: My plays on the call sheet, the custom pass snapped with flip 1 and -1 (Z follows the drawn waypoints),
      the custom run snapped (carrier, gap, lead blocker)
   Exit 1 on any failed check; the failures are listed on the ERRORS line. */
const Q=require('./_boot'),{DRIVER}=require('./threed.js');
const fails=[],errs=[],ok=(c,m)=>{if(!c){fails.push(m);console.log('FAIL',m)}};
(async()=>{const b=await Q.launch();const p=await Q.newPage(b,844,390,errs,1);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);await Q.startDynasty(p,process.argv[3]||'UGA');
await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.playbook='core';try{localStorage.setItem('gl.tour','1')}catch(e){}});
const J=x=>JSON.stringify(x);
/* ---- 1. the creator, through its own buttons and taps ---- */
await p.evaluate(()=>{showHub('playbook')});await p.click('#pbNew');await p.waitForTimeout(150);
await p.click('#pcxFm');await p.click('[data-fm="Gun Trips"]');await p.click('[data-sel="Z"]');await p.click('[data-ty="draw"]');
const scr=([x,y])=>p.evaluate(([x,y])=>{const sv=$('#pcxF'),[a,c]=pcTo(x,y),m=sv.getScreenCTM();return [m.a*a+m.c*c+m.e,m.b*a+m.d*c+m.f]},[x,y]);
for(const q of [[5,19],[12,13],[16,8]]){const s=await scr(q);await p.mouse.click(s[0],s[1]);await p.waitForTimeout(60)}
{const a=await scr([12.3,13]),z=await scr([12.3,11]);await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2);await p.mouse.move(z[0],z[1]);await p.mouse.up()}
await p.click('[data-sel="X"]');await p.click('[data-ty="route"]');await p.click('[data-rt="slant"]');
await p.fill('#pcxName','QA Cross');
const st1=await p.evaluate(()=>({z:PCX.m.a.Z,x:PCX.m.a.X,err:PCX.err}));console.log('draft',J(st1));
ok(J(st1.z)===J({w:[[6,0],[13,8],[17,11]]}),'drawn route via taps + drag: '+J(st1.z));ok(st1.x==='slant','X slant from the route grid: '+st1.x);
await p.click('#pcxSave');await p.waitForTimeout(200);
const sv=await p.evaluate(()=>({mp:LG.myPlays,open:!$('#pcx').hidden,pl:pbMine().map(x=>({id:x.id,name:x.name,r:x.r,v:x.v,tab:x.tab,depth:x.depth,z:ROUTES[x.r.Z]}))}));console.log('saved',J(sv.pl));
ok(!sv.open,'creator closes on save');ok(sv.mp.length===1&&sv.mp[0].n==='QA Cross'&&sv.mp[0].f==='Gun Trips'&&sv.mp[0].a.X==='slant','stored compact play '+J(sv.mp));
ok(sv.pl.length===1&&sv.pl[0].id===PB_STOCK_N(sv)&&sv.pl[0].r.X==='slant'&&/^~c\d+Z$/.test(sv.pl[0].r.Z),'custom play in PLAYBOOK with a stable id after the stock plays');
function PB_STOCK_N(s){return s.pl.length?s.pl[0].id:-1}
const stock=await p.evaluate(()=>({n:PB_STOCK,ids:PLAYBOOK.slice(0,PB_STOCK).every((x,i)=>x.id===i&&!x.custom),enumKey:Object.keys(ROUTES).some(k=>k[0]==='~')}));
ok(stock.ids,'stock ids unchanged (id = index)');ok(!stock.enumKey,'custom route keys stay out of ROUTES listings');
ok(sv.pl[0].id===stock.n,'first custom id = PB_STOCK');
/* ---- 2. a custom run from the creator ---- */
await p.click('#pbNew');await p.waitForTimeout(150);await p.click('[data-mode="r"]');await p.click('#pcxFm');await p.click('[data-fm="I-Form"]');await p.click('[data-rk="pw"]');await p.click('[data-rd="1"]');
await p.fill('#pcxName','QA Power');await p.click('#pcxSave');await p.waitForTimeout(200);
const run=await p.evaluate(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Power');return x&&{run:x.run,cat:x.cat,tab:x.tab,v:x.v,g:LG.myPlays[1].g}});console.log('run',J(run));
ok(run&&run.cat==='run'&&run.run.carrier==='R'&&run.run.gap===3.3&&run.run.lead==='H'&&run.run.pull===1&&run.g.k==='pw','custom run play built: '+J(run));
/* reload the save: the plays come back */
const before=await p.evaluate(()=>JSON.stringify(LG.myPlays));
await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});await p.click('#slotGo-1');await p.waitForFunction(()=>typeof LG!=='undefined'&&LG&&!document.querySelector('#hub').hidden,null,{timeout:30000});
await p.evaluate(()=>{for(let i=0;i<5;i++){const m=document.querySelector('#modal');if(m&&!m.hidden){const x=document.querySelector('#evX');if(x)x.click();else closeModal()}}});
const after=await p.evaluate(()=>{showHub('playbook');return {mp:JSON.stringify(LG.myPlays),cards:document.querySelectorAll('#pbList .pbk-card.mine').length,z:(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Cross');return x&&ROUTES[x.r.Z]})()}});
ok(after.mp===before,'custom plays persist through a reload');ok(after.cards===2,'Playbook screen lists both custom plays ('+after.cards+')');ok(after.z&&J(after.z.w)===J([[6,0],[13,8],[17,11]]),'drawn route rebuilt after reload');
/* filters + search */
const flt=await p.evaluate(()=>{const n=f=>{PBV.f=f;PBV.q='';pbRefresh();return document.querySelectorAll('#pbList .pbk-card').length};const r={all:n('all'),mine:n('mine'),run:n('run'),screen:n('screen')};PBV.f='all';PBV.q='qa';pbRefresh();r.q=document.querySelectorAll('#pbList .pbk-card').length;PBV.q='';PBV.f='all';pbRefresh();return r});
console.log('filters',J(flt));ok(flt.mine===2&&flt.q===2&&flt.all===flt.mine+flt.all-2&&flt.run>10&&flt.screen>=5,'filters and search '+J(flt));
/* details sheet */
const det=await p.evaluate(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Cross');pbDetail(x.id);const r={h:$('#modal .h2').textContent,btn:!!$('#pbEdit')&&!!$('#pbTest'),beats:$('#modal .pbk-beats').textContent};closeModal();return r});ok(det.h==='QA Cross'&&det.btn,'detail sheet '+J(det));
/* ---- 3. export / import ---- */
const ex=await p.evaluate(()=>{const code=pbExport(),orig=LG.myPlays.map(m=>{const o={...m};delete o.i;return o});LG.myPlays.slice().forEach(m=>pbDelete(m.i));const empty=pbMine().length;const r1=pbImport(code);const back=LG.myPlays.map(m=>{const o={...m};delete o.i;return o});
  const r2=pbImport(code);const names=pbMine().map(x=>x.name);LG.myPlays.slice(2).forEach(m=>pbDelete(m.i));let bad='';try{pbImport('GLP1garbage')}catch(e){bad=e.message}
  return {len:code.length,empty,r1,eq:JSON.stringify(back)===JSON.stringify(orig),r2,names,left:LG.myPlays.length,bad}});
console.log('export',J(ex));ok(ex.empty===0&&ex.r1.n===2&&ex.eq,'export → import round trip');ok(ex.r2.n===2&&new Set(ex.names).size===4,'second import makes names unique '+J(ex.names));ok(ex.left===2&&!!ex.bad,'cleanup + damaged code refused');ok(ex.len<400,'share code is short ('+ex.len+' chars)');
/* ---- 4. practice ---- */
const fpFn=()=>{const drop=new Set(['manLean','oddLean','scheme','tipsSeen']);   /* lazy team caches and the seen-tips flags are not dynasty data */return JSON.stringify(LG,(k,v)=>drop.has(k)?undefined:v)};
await p.evaluate(fn=>{window.__fp=eval(fn);window.__orig={f:aiPickFront,c:aiPickCoverage,pb:$('#pauseBtn').onclick};saveNow(true)},'('+fpFn.toString()+')');
const pre=await p.evaluate(()=>({fp:__fp(),kv:KV.get('gl3.slot'+SLOT),live:KV.get('gl3.live'+SLOT)}));
await p.evaluate(()=>{showHub('practice')});await p.click('[data-pdn="3"]');await p.click('[data-ptg="5"]');await p.click('[data-psp="65"]');await p.click('[data-pcv="cover2"]');await p.click('[data-pfr="43"]');
await p.evaluate(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Cross');const c=document.querySelector(`[data-pp="${x.id}"]`);c.click()});await p.waitForTimeout(500);
const pr1=await p.evaluate(()=>({pr:!!S.practice,ph:S.phase,pc:S.pc&&S.pc.name,down:S.down,tg:S.firstDownX-S.los,los:S.los,cov:S.cov,front:S.front,qtr:$('#qtr').textContent,sb:!$('#sb').hidden,snap:!$('#snapBar').hidden,game:S.game}));
console.log('practice',J(pr1));ok(pr1.pr&&pr1.ph==='presnap'&&pr1.pc==='QA Cross'&&pr1.snap,'practice starts with the play called');ok(pr1.down===3&&pr1.tg===5&&pr1.los===75,'practice situation (3rd & 5 at the opp 35)');
ok(pr1.cov==='cover2'&&pr1.front==='43','scout look (Cover 2, 4-3): '+pr1.cov+' '+pr1.front);ok(/practice/i.test(pr1.qtr)&&pr1.sb,'score bug shows PRACTICE');
const rep=async lbl=>{await p.evaluate(()=>{startPlay(S.pc)});
  /* the user's QB holds the ball until told: throw to the most open man once the routes develop */
  await p.waitForFunction(()=>S.phase!=='live'||play&&play.t>1.7,null,{timeout:15000}).catch(()=>{});
  await p.evaluate(()=>{if(S.phase!=='live'||!play||play.type!=='pass'||play.thrown||play.carrier!==Q)return;let best=null,bs=-1;for(const r of OFF){if(!eligible(r)||r.blocker)continue;const [,dd]=nearest(DEF,r.x,r.y);const s=dd+Math.max(0,r.x-S.los)*.05;if(s>bs){bs=s;best=r}}if(best)aiThrow(best)});
  await p.waitForFunction(()=>S.phase==='wait'&&!$('#opt').hidden,null,{timeout:30000}).catch(()=>{});
  return p.evaluate(l=>{const r={ph:S.phase,head:$('#optHead').textContent,n:S.practice&&S.practice.n,clock:S.clock,score:S.score.join('-'),down:S.down,btns:[...document.querySelectorAll('#optRow button b')].map(b=>b.textContent)};const b=[...document.querySelectorAll('#optRow button')].find(x=>x.textContent.includes(l));if(b)b.click();return r},lbl)};
const r1=await rep('Run it again');console.log('rep1',J(r1));ok(r1.ph==='wait'&&r1.n===1&&/QA Cross/.test(r1.head),'rep ends on the practice card');ok(r1.clock===await p.evaluate(()=>S.qlen)&&r1.score==='0-0'&&r1.down===3,'no clock, no score, same down');
await p.waitForTimeout(500);const ag=await p.evaluate(()=>({ph:S.phase,pc:S.pc&&S.pc.name,snap:!$('#snapBar').hidden,los:S.los,down:S.down}));ok(ag.ph==='presnap'&&ag.pc==='QA Cross'&&ag.snap&&ag.los===75&&ag.down===3,'run it again: same play, same spot '+J(ag));
const r2=await rep('Next play');ok(r2.n===2,'second rep');await p.waitForTimeout(400);
const np=await p.evaluate(()=>({call:!$('#call').hidden,mine:!!document.querySelector('#callRow [data-tab="mine"]'),exit:!!document.querySelector('#callRow [data-prx]'),kicks:!!document.querySelector('#callRow [data-sp]')}));ok(np.call&&np.mine&&np.exit&&!np.kicks,'practice call sheet: My plays, Exit, no kicks '+J(np));
await p.evaluate(()=>{document.querySelector('#callRow [data-prx]').click()});await p.waitForTimeout(200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('#optRow button')].find(x=>x.textContent.includes('Exit'));b.click()});await p.waitForTimeout(600);
const post=await p.evaluate(()=>({tab:TAB,hub:!$('#hub').hidden,pr:S.practice,ph:S.phase,fp:__fp(),kv:KV.get('gl3.slot'+SLOT),live:KV.get('gl3.live'+SLOT),f:aiPickFront===__orig.f,c:aiPickCoverage===__orig.c,pb:$('#pauseBtn').onclick===__orig.pb,cls:document.documentElement.classList.contains('practice')}));
ok(post.tab==='playbook'&&post.hub&&!post.pr&&post.ph==='hub','exit returns to the Playbook screen');ok(post.f&&post.c&&post.pb&&!post.cls,'scout pickers and pause restored');
ok(post.kv===pre.kv&&post.live===pre.live,'no save written during practice');
if(post.fp!==pre.fp){let i=0;while(i<pre.fp.length&&pre.fp[i]===post.fp[i])i++;console.log('LG diff at',pre.fp.slice(Math.max(0,i-120),i+60),'||',post.fp.slice(Math.max(0,i-120),i+60))}
ok(post.fp===pre.fp,'dynasty untouched by practice (stats, records, week)');
/* ---- 5. a real game ---- */
await p.evaluate(()=>{showHub('home')});await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(300);
await p.evaluate(DRIVER);await p.evaluate(()=>{S.paused=true});
const off=()=>p.evaluate(()=>__T3.until(()=>S.phase==='presnap'&&uOff()&&__T3.vis('#call')&&S.down<4&&S.los<85,900,true));
for(const flip of [1,-1]){
  if(!await off()){ok(false,'never reached an offensive snap');break}
  const call=await p.evaluate(f=>{const t=document.querySelector('#callRow [data-tab="mine"]');if(!t)return {tab:false};t.click();const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Cross'),c=document.querySelector(`#callRow [data-pid="${x.id}"]`);if(!c)return {tab:true,card:false};
    S.flip=f;c.click();const z=KP.Z,b=S.ballY,inD=Math.abs(z.y-b)<.6?-S.flip:(z.y<b?1:-1),exp=ROUTES[x.r.Z].w.map(([a,c])=>[Math.min(119.4,z.x+a),Math.max(1,Math.min(FW-1,z.y+c*inD))]);
    return {tab:true,card:true,pc:S.pc.name,flip:S.flip,x:KP.X.rname,route:z.route.map(q=>q.map(v=>+v.toFixed(2))),exp:exp.map(q=>q.map(v=>+v.toFixed(2))),z0:[+z.x.toFixed(2),+z.y.toFixed(2)],b}},flip);
  console.log('call',flip,J(call));ok(call.tab&&call.card,'My plays tab + card on the call sheet');ok(call.pc==='QA Cross'&&call.x==='slant','custom play picked (X slant)');
  ok(J(call.route)===J(call.exp),`flip ${flip}: Z's route = the drawn waypoints`);
  const tr=await p.evaluate(()=>{startPlay(S.pc);const z=KP.Z,pts=z.route.map(q=>q.slice()),log=[];let hit=0,n=0;
    for(;n<240&&S.phase==='live';n++){__T3.step();log.push([z.x,z.y]);if(hit<pts.length&&Math.hypot(z.x-pts[hit][0],z.y-pts[hit][1])<1.25)hit++}
    const at=n>=60?log[59]:null,seg=(q,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L));return Math.hypot(q[0]-a[0]-u*dx,q[1]-a[1]-u*dy)};
    const path=[[log[0][0],log[0][1]],...pts],off=at?Math.min(...path.slice(1).map((b,i)=>seg(at,path[i],b))):null;
    return {hit,of:pts.length,ticks:n,at:at&&at.map(v=>+v.toFixed(2)),off:off==null?null:+off.toFixed(2),end:S.phase}});
  console.log('trace',flip,J(tr));ok(tr.hit===tr.of||tr.hit>=2&&tr.end!=='live'&&tr.ticks<240,`flip ${flip}: Z ran through the waypoints in order (${tr.hit}/${tr.of} in ${tr.ticks} ticks)`);
  ok(tr.off!=null&&tr.off<1.6,`flip ${flip}: after 60 ticks Z is on his drawn path (${tr.off} yd off)`);
  await p.evaluate(()=>__T3.until(()=>S.phase!=='live'&&S.phase!=='dead',20,true));
}
if(await off()){const rr=await p.evaluate(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Power');S.flip=1;pickPlay(x);const h=KP.H;startPlay(S.pc);const r={type:play.type,ck:play.ckey,gap:+(play.gapY-S.ballY).toFixed(2),lead:!!h.lead,blk:!!h.blocker};
    for(let i=0;i<150&&S.phase==='live'&&!play.handed;i++)__T3.step();r.handed=!!play.handed;r.carrier=play.carrier===KP.R;return r});
  console.log('run snap',J(rr));ok(rr.type==='run'&&rr.ck==='R'&&Math.abs(rr.gap-3.3)<.01&&rr.lead&&rr.handed&&rr.carrier,'custom run snapped: RB carries to the right, H leads '+J(rr))}
else ok(false,'no snap for the custom run');
const cp=await p.evaluate(()=>{const x=PLAYBOOK.find(q=>q.custom&&q.name==='QA Cross');return rateCall(x,sitInfo(),S.home,'cover3')[0]});ok(cp>0,'rateCall rates the custom play');
const cpu=await p.evaluate(()=>{let n=0;for(let i=0;i<200;i++){if(aiPickPlay(S.away,sitInfo()).custom)n++}return n});ok(cpu===0,'the CPU never calls your custom plays');
await b.close();
const all=fails.concat(errs);console.log('CHECKS',fails.length?fails.length+' failed':'all passed');console.log('ERRORS',all.length?all.slice(0,20):'none');process.exit(all.length?1:0)})().catch(e=>{console.log('ERRORS',[String(e&&e.stack||e)]);process.exit(1)});
