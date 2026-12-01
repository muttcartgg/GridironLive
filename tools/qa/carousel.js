/* Coaches and the coaching carousel (04h): sims three dynasty seasons and checks
   - FBS head-coaching changes per cycle (about 10–25), rare midseason firings with interims, hires from coordinators,
     lesser head coaches, fired coaches and new names;
   - signature traits move simulated stats the expected way (Turnover Specialist → more interceptions, Pass Rush Guru and
     Blitz Happy → more sacks, Trench Builder → fewer sacks allowed, Air Raid vs Run Game Architect → passing share,
     QB Whisperer → completion rate, Offensive Guru → points, Special Teams Guru → field goals), effects are capped;
   - your flows: job offers declined (stay) and accepted (the dynasty moves, the coach's history comes along), AD warnings,
     firing after failure (a new job from the offers), the skill tree (buy a node), a coordinator's second trait, hiring
     a replacement coordinator against the staff pool;
   - saves round-trip (export code → import) and old staffs migrate.
   NODE_PATH=$(npm root -g) node tools/qa/carousel.js [web/index.html] [outdir for screenshots]          */
const Q=require('./_boot'),fs=require('fs'),path=require('path');
(async()=>{const b=await Q.launch();const errs=[],bad=[];const OUT=process.argv[3]||null;if(OUT)fs.mkdirSync(OUT,{recursive:true});
const p=await Q.newPage(b,844,390,errs);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);
/* a mid-prestige FBS program, so there are bigger jobs to be offered */
await p.waitForSelector('#slotNew-1',{timeout:15000});await p.click('#slotNew-1');await p.waitForTimeout(150);
await p.evaluate(()=>{const L=SETUP.L,t=L.teams.filter(t=>t.div==='FBS'&&t.prestige===3).sort((a,b)=>a.id-b.id)[3]||L.teams[0];openTeamDetail(t.id)});await p.waitForTimeout(150);
await p.click('#coachHere');await p.waitForTimeout(300);
await p.evaluate(()=>{for(let i=0;i<5;i++){const m=document.querySelector('#modal');if(m&&!m.hidden){const x=document.querySelector('#evX');if(x)x.click();else closeModal()}}});
const both=async(name,prep)=>{for(const [w,h,o] of [[390,844,'portrait'],[844,390,'landscape']]){await p.setViewportSize({width:w,height:h});if(prep)await p.evaluate(prep);await p.waitForTimeout(250);if(OUT)await p.screenshot({path:path.join(OUT,`${name}-${o}.png`)})}};
/* in-page helpers: a season of weeks by the game's own functions, FBS head-coach snapshots */
await p.evaluate(()=>{
  window.__to=(e,sc,off)=>{if(!e)return;sc=sc||document.querySelector('#hubScroll');sc.scrollTop+=e.getBoundingClientRect().top-sc.getBoundingClientRect().top-(off||8)};
  window.__card=t=>{const h=[...document.querySelectorAll('#hubBody .h2')].find(h=>h.textContent===t);return h&&h.closest('.card')};
  window.__fbsHC=()=>{const m={};for(const t of LG.teams)if(t.div==='FBS'&&t.id!==LG.user){const c=t.staff&&t.staff.hc;m[t.id]=c?c.name+(c.int?'*':''):'—'}return m};
  window.__simRegular=()=>{let n=0;while(LG.phase==='regular'&&n++<40){LG.event=null;const g=userGameThisWeek();
      if(g){const [hs,as]=simScore(g.h,g.a,g.neutral);g.hs=hs;g.as=as;recordGame(LG,g);const home=g.h===LG.user,us=home?hs:as,them=home?as:hs;processUserGame(LG,g,{us,them,won:us>them,simmed:true})}
      finishWeek(LG)}return n};
});
const seasons=[];
for(let yr=0;yr<3;yr++){
  const pre=await p.evaluate(()=>{window.__S0=__fbsHC();return {season:LG.season,user:T(LG.user).abbr}});
  if(yr===2){   /* AD warnings: a scorching seat after a 0–6 start */
    const w=await p.evaluate(()=>{const u=T(LG.user),r0={...u.rec},s0=LG.coach.security;LG.coach.security=12;LG.cw=null;Object.assign(u.rec,{w:0,l:6});coachWeek(LG,LG.weeks.findIndex(w=>w.kind==='reg'));   /* an early week: no CPU firings */
      const out={n:LG.cw&&LG.cw.n,news:LG.news.slice(0,3).map(n=>n.t)};Object.assign(u.rec,r0);LG.coach.security=s0;LG.cw=null;return out});
    if(w.n!==2||!w.news.some(t=>/Final warning/.test(t)))bad.push('AD warnings did not fire: '+JSON.stringify(w));
  }
  const wk=await p.evaluate(()=>__simRegular());
  if(await p.evaluate(()=>LG.phase)!=='offseason'){bad.push('season '+yr+' did not reach the offseason');break}
  await p.evaluate(()=>{window.__S1=__fbsHC();showHub('home')});
  const st={season:pre.season,weeks:wk,stages:[]};
  /* forced situations: year 0 a big year (offers → decline), year 1 a big year (offers → accept), year 2 a firing */
  for(let n=0;n<40;n++){
    const s=await p.evaluate(()=>LG.phase==='offseason'?LG.off.stage:'season');if(s==='season')break;
    if(st.stages[st.stages.length-1]!==s)st.stages.push(s);
    if(s==='departures'){await p.evaluate(yr=>{const h=LG.history[LG.history.length-1];if(yr<2){h.w=Math.max(h.w,LG.off.target+3)}else{LG.coach.security=8;LG.coach.yrs=1}},yr)}
    if(s==='carousel'){
      const c=await p.evaluate(()=>{const o=LG.off,car=o.car;return {offers:o.offers.length,why:o.why,fired:o.fired,hold:o.hold.length,firedN:car.fired.length,ret:car.retired.length,interim:car.interim.length,promo:car.promo.length,
        hired:car.hired.length,fromCoord:car.hired.filter(x=>x.role==='oc'||x.role==='dc').length,fromHC:car.hired.filter(x=>x.role==='hc').length,fromFree:car.hired.filter(x=>x.role==='free').length,fromNew:car.hired.filter(x=>x.role==='new').length,poached:car.poached.length,
        mid:[...car.interim,...car.promo].filter(x=>!isFCS(T(x.t))).length,midAll:car.interim.length+car.promo.length,n:carCount(LG,car),
        offerBtns:document.querySelectorAll('[id^="offer-"]').length,stay:!!document.querySelector('#stayPut'),next:!!document.querySelector('#offNext'),badges:document.querySelectorAll('#hubBody .cbadge').length}});
      Object.assign(st,c);
      if(yr===0){if(!c.offers||c.why!=='up'||!c.stay)bad.push('year 1: no success offers to decline '+JSON.stringify(c));
        if(OUT){await both('carousel-offers');await both('carousel-full',()=>{__to(document.querySelector('.car-sum'))})}
        const u0=await p.evaluate(()=>LG.user);await p.click('#stayPut');await p.waitForTimeout(150);if(await p.evaluate(()=>LG.user)!==u0)bad.push('declining moved the dynasty');continue}
      if(yr===1){if(!c.offers)bad.push('year 2: no offers to accept');
        const before=await p.evaluate(()=>({u:LG.user,w:LG.coach.w,l:LG.coach.l,h:LG.history.length,sch:LG.coach.schools.length,oc:LG.staff.oc.name,dc:LG.staff.dc.name,perks:LG.coach.perks.length}));
        const id=await p.evaluate(()=>LG.off.offers[0]);await p.click('#offer-'+id);await p.waitForTimeout(200);
        const after=await p.evaluate(old=>({u:LG.user,w:LG.coach.w,l:LG.coach.l,h:LG.history.length,sch:LG.coach.schools.length,oc:LG.staff.oc.name,dc:LG.staff.dc.name,perks:LG.coach.perks.length,oldHC:!!(T(old).staff&&T(old).staff.hc),newHCnull:T(LG.user).staff.hc==null,stage:LG.off.stage}),before.u);
        st.moved={from:before.u,to:after.u};
        if(after.u!==id||after.w!==before.w||after.l!==before.l||after.h!==before.h||after.sch!==before.sch+1||after.oc!==before.oc||after.perks!==before.perks)bad.push('accepting a job lost something '+JSON.stringify({before,after}));
        if(!after.oldHC)bad.push('your old school has no head coach after you left');if(after.stage!=='portal')bad.push('after the carousel: stage '+after.stage);continue}
      if(yr===2){if(!c.fired||!c.offers||!c.next||c.stay)bad.push('year 3: firing flow '+JSON.stringify(c));const u0=await p.evaluate(()=>LG.user);await p.click('#offNext');await p.waitForTimeout(150);
        if(await p.evaluate(()=>LG.user)===u0)bad.push('fired, but still at the same school');continue}
    }
    const stay=await p.$('#stayPut');if(stay){await stay.click();await p.waitForTimeout(60);continue}
    const nx=await p.$('#offNext');if(!nx){bad.push('no offNext at '+s);break}await nx.click();await p.waitForTimeout(60);
  }
  const ch=await p.evaluate(()=>{const S2=__fbsHC();let n=0;for(const id in __S0)if(__S0[id]!==__S1[id]||__S1[id]!==S2[id])n++;return {changes:n,season:LG.season,phase:LG.phase}});
  st.changes=ch.changes;seasons.push(st);
  console.log('SEASON',JSON.stringify(st));
  if(ch.changes<10||ch.changes>25)bad.push(`season ${st.season}: ${ch.changes} FBS head-coaching changes (want 10–25)`);
  if(st.mid>8)bad.push(`season ${st.season}: ${st.mid} midseason firings is not rare`);
}
const midT=seasons.reduce((s,x)=>s+(x.midAll||0),0);if(midT<1)bad.push('no midseason firings (FBS+FCS) in three seasons');

/* Program tab: the skill tree (buy a node), a coordinator's second trait, hiring a replacement */
await p.setViewportSize({width:844,height:390});
const prog=await p.evaluate(async()=>{const out={};LG.coach.sp=Math.max(LG.coach.sp,3);showHub('program');await new Promise(r=>setTimeout(r,80));
  out.chips=document.querySelectorAll('.tr-chip').length;out.nodes=document.querySelectorAll('.tn').length;out.lines=document.querySelectorAll('.tr-lines line').length;
  document.querySelector('.tr-chip[data-b="x"]').click();await new Promise(r=>setTimeout(r,60));const id=PERKS.find(q=>q.b==='x'&&q.t===1).id,had=LG.coach.perks.includes(id);
  const m0=coachMod(T(LG.user),'def');document.querySelector('#tn-'+id).click();await new Promise(r=>setTimeout(r,60));const bb=document.querySelector('#perkBuy');if(bb&&!bb.disabled)bb.click();await new Promise(r=>setTimeout(r,60));
  out.bought=LG.coach.perks.includes(id);out.defUp=had||coachMod(T(LG.user),'def')>m0+.5;
  /* philosophy lock: learning one tier-2 node locks the other */
  LG.coach.sp+=2;document.querySelector('#tn-x2').click();await new Promise(r=>setTimeout(r,60));document.querySelector('#perkBuy').click();await new Promise(r=>setTimeout(r,60));
  out.exLock=perkState(LG,PERK_BY.x3)==='ex'&&buyPerk(LG,'x3',false)!=null;
  /* a coordinator's second trait */
  const dc=LG.staff.dc;dc.traits=dc.traits.slice(0,1);dc.xp=CXP-5;dc.lv=0;delete dc.pick;coordXP(LG,dc,20,true);out.pick=(dc.pick||[]).length;rerender();await new Promise(r=>setTimeout(r,60));
  const pb=document.querySelector('#stPick-dc-0');if(pb)pb.click();await new Promise(r=>setTimeout(r,60));out.second=LG.staff.dc.traits.length===2&&!LG.staff.dc.pick;
  /* a vacancy: hire a replacement from the candidate list */
  LG.staff.oc.int=1;rerender();await new Promise(r=>setTimeout(r,60));const hb=document.querySelector('#stHire-oc');if(hb)hb.click();await new Promise(r=>setTimeout(r,60));
  out.cands=document.querySelectorAll('[id^="sh-oc-"]').length;const nil0=LG.nil,c0=LG.pool.oc.find((c,i)=>{const e=document.querySelector('#sh-oc-'+i);return e&&!e.disabled});const i0=LG.pool.oc.indexOf(c0);
  const over=c0?hireOver(LG,'oc',c0):0;const btn=document.querySelector('#sh-oc-'+i0);if(btn)btn.click();await new Promise(r=>setTimeout(r,60));
  out.hired=!!c0&&LG.staff.oc===c0&&!LG.staff.oc.int;out.budget=Math.round(nil0-LG.nil)===Math.round(over);out.pool=staffPool(LG);out.spend=staffSpend(LG);
  return out});
console.log('PROGRAM',JSON.stringify(prog));
if(prog.chips!==6||prog.nodes!==6||prog.lines<6)bad.push('skill tree did not draw '+JSON.stringify(prog));
if(!prog.bought||!prog.defUp)bad.push('buying a skill did not work');if(!prog.exLock)bad.push('philosophy lock failed');
if(prog.pick!==3||!prog.second)bad.push('coordinator second trait failed');if(!prog.cands||!prog.hired||!prog.budget)bad.push('coordinator hire failed '+JSON.stringify(prog));

/* traits move simulated stats the expected way (CPU sims, two FBS teams, interleaved; player development off) */
const tr=await p.evaluate(()=>{const dg=devGame;devGame=null;const fbs=LG.teams.filter(t=>t.div==='FBS'&&t.id!==LG.user).sort((a,b)=>teamOvr(b)-teamOvr(a));
  const A=fbs[30],B=fbs[31],keep=[A,B].map(t=>({s:t.staff,ros:t.roster.map(p=>JSON.stringify(p.ss)),tss:t.tss}));
  const co=(tr,r)=>({name:'QA Coach',age:45,r:r||3,traits:tr,yrs:3,sal:500});const neutral=()=>({hc:co(['HLT']),oc:co(['MOT']),dc:co(['HLT'])});
  const sum=(t,k)=>t.roster.reduce((s,p)=>s+(p.ss[k]||0),0);
  /* run(setA,setB,N,fn): fn(A,B) returns a number; interleaved A/B conditions */
  const run=(sa,sb,N,fn)=>{let x=0,y=0;for(let i=0;i<N;i++){A.staff=sa();B.staff=neutral();x+=fn();A.staff=sb();B.staff=neutral();y+=fn()}return [x/N,y/N]};
  const st=(t,pts,o,op,k,who)=>{const w=who||t,b=sum(w,k);simStats(t,pts,o,op,'Clear');return sum(w,k)-b};
  const R={};
  /* Turnover Specialist (DC of A): interceptions thrown by B's quarterbacks */
  R.TO=run(()=>({...neutral(),dc:co(['TO'])}),neutral,500,()=>st(B,24,A,24,'int'));
  /* Pass Rush Guru / Blitz Happy (DC of A): A's sacks */
  R.PR=run(()=>({...neutral(),dc:co(['PR'])}),neutral,500,()=>st(A,24,B,24,'sck'));
  R.BLZ=run(()=>({...neutral(),dc:co(['BLZ'])}),neutral,500,()=>st(A,24,B,24,'sck'));
  /* Trench Builder (HC of A): sacks B's defense gets against A */
  R.TB=run(()=>({...neutral(),hc:co(['TB'])}),neutral,500,()=>st(B,24,A,24,'sck'));
  /* Air Raid vs Run Game Architect (OC of A): passing share of A's yards */
  const share=()=>{const py=sum(A,'py'),ry=sum(A,'ry');simStats(A,28,B,24,'Clear');const dp=sum(A,'py')-py,dr=sum(A,'ry')-ry;return dp/Math.max(1,dp+dr)};
  R.AIR=run(()=>({...neutral(),oc:co(['AIR'])}),()=>({...neutral(),oc:co(['RUN'])}),300,share);
  /* QB Whisperer (OC of A): completion rate */
  const cmp=()=>{const c=sum(A,'pc'),a=sum(A,'pa');simStats(A,28,B,24,'Clear');return (sum(A,'pc')-c)/Math.max(1,sum(A,'pa')-a)};
  R.QBW=run(()=>({...neutral(),oc:co(['QBW'])}),neutral,400,cmp);
  /* Special Teams Guru (HC of A): field goals made / tried */
  let fa=[0,0],fm=[0,0];for(let i=0;i<1200;i++)for(const j of [0,1]){A.staff=j?neutral():{...neutral(),hc:co(['ST'])};B.staff=neutral();const a0=sum(A,'fga'),m0=sum(A,'fgm');simStats(A,23,B,24,'Clear');fa[j]+=sum(A,'fga')-a0;fm[j]+=sum(A,'fgm')-m0}
  R.ST=[fm[0]/Math.max(1,fa[0]),fm[1]/Math.max(1,fa[1])];
  /* Offensive Guru (OC of A): A's points in simScore */
  devGame=dg;const pts=()=>simScore(A.id,B.id,true,'Clear')[0];R.GURU=run(()=>({...neutral(),oc:co(['GURU'])}),neutral,2500,pts);
  /* Disciplinarian: the penalty multiplier played games use (05f discOf) */
  A.staff={...neutral(),hc:co(['DIS'])};R.DIS=[coachMod(A,'pen'),1];
  /* caps: every trait on every coach still stays inside MOD_CAP */
  const all=Object.keys(TRAITS);A.staff={hc:co(all,5),oc:co(all,5),dc:co(all,5)};R.capOK=Object.keys(MOD_CAP).every(k=>Math.abs(coachMod(A,k)-1)<=MOD_CAP[k]+1e-9);
  R.capInt=coachMod(A,'int');
  keep.forEach((k,i)=>{const t=[A,B][i];t.staff=k.s;t.roster.forEach((p,j)=>{p.ss=JSON.parse(k.ros[j])});t.tss=k.tss});
  return R});
const f2=a=>Array.isArray(a)?a.map(x=>+(+x).toFixed(3)):a;console.log('TRAITS',JSON.stringify(Object.fromEntries(Object.entries(tr).map(([k,v])=>[k,f2(v)]))));
const dir=[['TO',tr.TO[0]>tr.TO[1]*1.12],['PR',tr.PR[0]>tr.PR[1]*1.15],['BLZ',tr.BLZ[0]>tr.BLZ[1]*1.2],['TB',tr.TB[0]<tr.TB[1]*.9],['AIR',tr.AIR[0]>tr.AIR[1]+.03],['QBW',tr.QBW[0]>tr.QBW[1]+.015],['ST',tr.ST[0]>tr.ST[1]+.03],['GURU',tr.GURU[0]>tr.GURU[1]+.5],['DIS',tr.DIS[0]<.8],['caps',tr.capOK]];
for(const [k,ok] of dir)if(!ok)bad.push('trait '+k+' did not move its stat the expected way');

/* saves: export code → import, and an old save's staffs migrate */
const sv=await p.evaluate(()=>{const code=Saves.exportCode(LG),L2=Saves.importCode(code);ensureCareer(L2);
  const sig=L=>JSON.stringify({s:L.teams.map(t=>t.staff),u:L.staff,c:L.coach,f:L.cfeed,p:L.pool});
  const same=sig(LG)===sig(L2);
  const L3=Saves.importCode(code);L3.car=1;const t=L3.teams.find(t=>t.id!==L3.user&&t.staff&&t.staff.hc);t.staff.hc.name+=' (interim)';t.staff.oc.traits=['Ball Hawk'];L3.staff.dc.name+=' (interim)';ensureCareer(L3);
  const mig=L3.car===2&&t.staff.hc.int===1&&!/interim/.test(t.staff.hc.name)&&t.staff.oc.traits[0]==='TO'&&L3.staff.dc.int===1;
  const staffKB=Math.round(JSON.stringify(LG.teams.map(t=>t.staff)).length/1024),feedKB=Math.round(JSON.stringify(LG.cfeed||[]).length/1024);
  return {same,mig,codeKB:Math.round(code.length/1024),staffKB,feedKB,feed:(LG.cfeed||[]).length}});
console.log('SAVE',JSON.stringify(sv));
if(!sv.same)bad.push('save round trip changed the staffs');if(!sv.mig)bad.push('old staff migration failed');if(sv.staffKB>140||sv.feedKB>12)bad.push('staff data too big '+JSON.stringify(sv));

/* screenshots: skill tree, staff badges on the Program tab, team page, pregame coaching matchup, news */
if(OUT){
  await both('skill-tree',()=>{TREE_BR='o';TREE_SEL=null;showHub('program');__to(document.querySelector('.tr-card .tr-chips'),null,70)});
  await both('staff-badges',()=>{showHub('program');__to(__card('Coordinators'))});
  await both('team-page',()=>{showHub('home');const t=LG.teams.filter(t=>t.div==='FBS'&&t.id!==LG.user).sort((a,b)=>b.prestige-a.prestige)[2];openTeamPage(t.id);const m=document.querySelector('#modal');__to(m.querySelector('.ts-list'),m,40)});
  await p.evaluate(()=>closeModal());
  await both('pregame',()=>{closeModal();showHub('home');const g=userGameThisWeek();if(g){openPregame(g);const m=document.querySelector('#modal');__to(m.querySelector('.pg-coach'),m,10)}});
  await p.evaluate(()=>closeModal());
  await both('news-badges',()=>{showHub('feed');document.querySelector('#hubScroll').scrollTop=0});
  await both('news-carousel',()=>{showHub('feed');__to(__card('Coaching carousel'))});
}
/* the studio pregame show (08b BC.pregame) carries the coaching matchup with badges */
const studio=await p.evaluate(async()=>{closeModal();showHub('home');let g=userGameThisWeek();for(let i=0;!g&&i<4;i++){finishWeek(LG);showHub('home');g=userGameThisWeek()}if(!g)return 'no game';
  LG.settings.pregame=true;startUserGame(g);for(let i=0;i<150;i++){await new Promise(r=>setTimeout(r,100));const s=document.querySelector('#studio');if(s&&!s.hidden)return document.querySelectorAll('#studioBody .pg-coach .cbadge').length}return 'no studio'});
console.log('STUDIO',studio);
if(typeof studio!=='number'||studio<2)bad.push('studio pregame has no coaching matchup: '+studio);
else if(OUT)await both('studio-pregame',()=>{const k=document.querySelector('#uniRev .urv-skip');if(k)k.click();const s=document.querySelector('#studio'),e=s.querySelector('.pg-coach');if(e)s.scrollTop+=e.getBoundingClientRect().top-s.getBoundingClientRect().top-10});
console.log('ERRORS',errs.length||bad.length?[...bad,...errs].slice(0,20):'none');await b.close();process.exit(errs.length||bad.length?1:0)})();
