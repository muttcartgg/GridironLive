/* Record books, milestone alerts, dynasty history, Hall of Fame, retired numbers (04k):
   pre-dynasty marks ordered school ≤ conference ≤ national; a forced record-breaking game (live broadcast graphic, the
   record book changes, post-game tag); three simulated seasons (records, leaders, season log, head-to-head, bowls,
   coaching leaders, news); a forced Hall of Fame induction and a retired number that is never worn again; an old save
   without record books migrated (backfill); save growth per season. With outdir: record book, in-game alert, History,
   Hall of Fame + retired numbers and the Program wall, portrait 390x844 and landscape 844x390.
   NODE_PATH=$(npm root -g) node tools/qa/records.js [web/index.html] [outdir] [TEAM]                                   */
const Q=require('./_boot');const fs=require('fs'),path=require('path');
(async()=>{const out=process.argv[3]||'';if(out)fs.mkdirSync(out,{recursive:true});
const b=await Q.launch();const errs=[];const p=await Q.newPage(b,844,390,errs);const fails=[];const chk=(c,m)=>{if(!c)fails.push(m)};
const toEl=async sel=>p.evaluate(sel=>{const sc=$('#hubScroll'),e=document.querySelector(sel);if(sc&&e)sc.scrollTop+=e.getBoundingClientRect().top-sc.getBoundingClientRect().top-6},sel);
const shot=async(name,w,h,sel)=>{if(!out)return;await p.setViewportSize({width:w,height:h});await p.waitForTimeout(350);if(sel){await p.evaluate(()=>{$('#hubScroll').scrollTop=0});await toEl(sel);await p.waitForTimeout(150)}await p.screenshot({path:path.join(out,name+'.png')})};
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);await Q.startDynasty(p,process.argv[4]||'UGA');
await p.evaluate(()=>{LG.settings.pregame=false;LG.settings.halftime=false});
/* 1 · the books open with pre-dynasty marks: school ≤ conference ≤ national */
const r1=await p.evaluate(()=>{rbEnsure(LG);const u=T(LG.user),cn=rbConfKey(LG,u),bad=[];
  for(const t of LG.teams){const c=rbConfKey(LG,t);for(const k of RB_CATS){const s=rbGet(LG,'s'+t.id,k).v,cv=c?rbGet(LG,'c'+c,k).v:s,n=rbGet(LG,'n'+rbDiv(t),k).v;if(!(s<=cv&&cv<=n))bad.push(t.abbr+' '+k+' '+s+'/'+cv+'/'+n)}}
  return {bad:bad.slice(0,5),nbad:bad.length,pre:Object.keys(LG.rb.r).length,sample:['gry','gpy','spy','sry','cpy','cry','tws'].map(k=>k+' '+rbGet(LG,'s'+u.id,k).v+'/'+rbGet(LG,'c'+cn,k).v+'/'+rbGet(LG,'nFBS',k).v).join(' · '),kb:Math.round(pack(LG).length/1024)}});
chk(r1.nbad===0,'pre-dynasty order broken: '+r1.bad.join(', '));chk(r1.pre===0,'pre-dynasty marks were stored');
/* 2 · a forced record-breaking game: the running back passes the school single-game rushing mark live */
await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(600);
const r2=await p.evaluate(async()=>{const u=S.home,sk='s'+u.id,rb=depth(u,'RB')[0],qb=depth(u,'QB')[0],rec=rbGet(LG,sk,'gry').v,conf=rbGet(LG,'c'+rbConfKey(LG,u),'gry').v;
  const v=rec+1;S.pst[rb.id]=Object.assign(S.pst[rb.id]||{pa:0,pc:0,py:0,ptd:0,int:0,ra:0,ry:0,rtd:0,rec:0,recy:0,rectd:0},{ra:31,ry:v,rtd:2});
  const ph=S.phase;S.phase='dead';fx('dead',{kind:'tackle',p:{pl:rb,side:'o'},qb:null,x:S.los+4,y:20,team:u});S.phase=ph;
  await new Promise(r=>setTimeout(r,1300));const el=document.getElementById('rbAlert');
  return {rec,conf,v,rb:rb.id,qb:qb.id,shown:!!(el&&el.classList.contains('on')),txt:el?el.textContent:'',n:RB_LIVE&&RB_LIVE.n}});
chk(r2.shown&&/School record/i.test(r2.txt)&&r2.txt.includes(String(r2.v.toLocaleString('en-US'))),'live record graphic not shown: '+r2.txt);
await shot('alert-landscape',844,390);
/* the portrait frame: a second alert (QB passes 1,000-yard... no: the school single-game passing mark), two plays later */
const r2b=await p.evaluate(async(a)=>{const u=S.home,qb=depth(u,'QB')[0],rec=rbGet(LG,'s'+u.id,'gpy').v;S.pst[qb.id]=Object.assign(S.pst[qb.id]||{pa:0,pc:0,py:0,ptd:0,int:0,ra:0,ry:0,rtd:0,rec:0,recy:0,rectd:0},{pa:40,pc:29,py:rec+1,ptd:3});
  const ph=S.phase;S.phase='dead';for(let i=0;i<2;i++)fx('dead',{kind:'inc',p:null,x:S.los,y:20,team:u});S.phase=ph;await new Promise(r=>setTimeout(r,1300));const el=document.getElementById('rbAlert');return {shown:!!(el&&el.classList.contains('on')),txt:el?el.textContent:'',n:RB_LIVE.n}},r2);
chk(r2b.shown&&r2b.n===2,'second live graphic not shown: '+r2b.txt);
await shot('alert-portrait',390,844);await p.setViewportSize({width:844,height:390});
const r3=await p.evaluate(()=>{S.score=[38,13];gameOver();const u=T(LG.user),e=(LG.rb.r['s'+u.id]||{}).gry,post=document.querySelector('#postBody');
  return {e,post:post?[...post.querySelectorAll('.tag.gold')].map(x=>x.textContent).filter(t=>/record/i.test(t)):[],news:LG.news.filter(n=>n.rb).map(n=>n.t).slice(0,4)}});
chk(r3.e&&r3.e[0]===r2.v&&r3.e[6]===r2.rb,'record book did not take the forced mark: '+JSON.stringify(r3.e));
chk(r3.post.some(t=>/Rushing yards/.test(t)),'post-game card has no record tag: '+r3.post.join(' | '));
chk(r3.news.some(t=>/School record/.test(t)),'no record news: '+r3.news.join(' | '));
await p.evaluate(()=>{showHub('home')});
/* 3 · three seasons; a senior with a Heisman résumé goes into the Hall of Fame; save size at every new season */
const r4=await p.evaluate(async()=>{const o={kb:[],mine:[],errs:[],weeks:0,hof:null,cls:[],news:new Set()};const s0=LG.season;
  const meas=()=>{const tot=pack(LG).length,rb=LG.rb,cs=[],cr=[];delete LG.rb;for(const t of LG.teams){if(t.id!==LG.user)for(const x of t.roster)if(x.cs){cs.push([x,x.cs]);delete x.cs}const c=t.staff&&t.staff.hc;if(c&&c.cr){cr.push([c,c.cr]);delete c.cr}}
    const base=pack(LG).length;LG.rb=rb;cs.forEach(([x,v])=>x.cs=v);cr.forEach(([c,v])=>c.cr=v);o.kb.push(Math.round(tot/1024));o.mine.push(Math.round((tot-base)/1024))};meas();
  const modal=()=>{const m=document.querySelector('#modal');if(m&&!m.hidden){const x=document.querySelector('#evo-0');if(x)x.click();const y=document.querySelector('#evX');if(y)y.click();else closeModal();return true}return false};
  let lastS=LG.season;
  for(let n=0;n<4000;n++){
    if(modal())continue;
    if(LG.season!==lastS&&LG.phase==='regular'){lastS=LG.season;meas()}
    for(const x of LG.news)if(x.rb)o.news.add(x.t);
    if(LG.season>=s0+3&&LG.phase==='regular')break;
    if(LG.phase==='offseason'){
      if(LG.off.stage==='recap'&&!o.hof){const u=T(LG.user),pl=u.roster.filter(x=>['QB','RB','WR'].includes(x.pos)).sort((a,c)=>ovr(c)-ovr(a))[0];
        pl.yr=4;pl.mrs=false;pl.ss.gp=Math.max(pl.ss.gp,11);pl.hon=[...(pl.hon||[]),LG.season+' Heisman Trophy',LG.season+' All-American'];pl.cy=Math.max(3,pl.cy||1);if(!pl.num)pl.num=7;o.hof={n:fullName(pl),num:pl.num,id:pl.id}}
      if(LG.off.stage==='departures'&&!o.cls.length&&LG.rb.cls)o.cls=LG.rb.cls.n.slice();
      const stay=document.querySelector('#stayPut');if(stay){stay.click();continue}
      const nx=document.querySelector('#offNext');if(!nx){o.errs.push('no offNext at '+LG.off.stage);break}nx.click();await new Promise(r=>setTimeout(r,3));continue}
    const bt=document.querySelector('#simGame')||document.querySelector('#advWeek');if(!bt){o.errs.push('stuck at week '+LG.week);break}bt.click();o.weeks++;await new Promise(r=>setTimeout(r,2));
  }
  const B=LG.rb,u=T(LG.user),me=LG.user,allR=Object.values(B.r).reduce((s,x)=>s+Object.keys(x).length,0);
  const lvl=k=>Object.keys(B.r).filter(s=>s[0]===k).reduce((s,x)=>s+Object.keys(B.r[x]).length,0);
  o.rec={all:allR,school:lvl('s'),conf:lvl('c'),nat:lvl('n'),mine:Object.keys(B.r['s'+me]||{}).length,mineList:Object.entries(B.r['s'+me]||{}).map(([k,e])=>k+' '+e[0]+' '+e[1]+' '+e[3]).slice(0,12)};
  o.sea=B.sea.length;o.hist=LG.history.length;o.lb=Object.keys(B.lb[me]||{}).length;o.h2h=Object.keys(B.h2h[me]||{}).length;o.bw=(B.bw[me]||[]).length;o.cl=B.cl.length;o.ws=Object.keys(B.ws).length;
  o.seaLast=B.sea[B.sea.length-1];o.nnews=o.news.size;o.news=[...o.news].slice(-8);o.nteams=LG.teams.length;o.hofAll=(LG.hof||[]).map(h=>h.n+' #'+h.num+' '+h.k+' '+h.s);
  o.coachTop=B.cl.slice(0,3).map(x=>x[0]+' '+x[2]+'-'+x[3]);
  /* CPU careers kept for productive players only */
  let cs=0,pl=0;for(const t of LG.teams)if(t.id!==me)for(const x of t.roster){pl++;if(x.cs)cs++}o.cpuCs=[cs,pl];
  return o});
console.log('seasons',JSON.stringify({rec:r4.rec,sea:r4.sea,lb:r4.lb,h2h:r4.h2h,bw:r4.bw,cl:r4.cl,ws:r4.ws,cpuCs:r4.cpuCs,coachTop:r4.coachTop,hof:r4.hofAll,cls:r4.cls,nnews:r4.nnews},null,0));
console.log('news sample\n  '+r4.news.join('\n  '));
chk(!r4.errs.length,'season loop: '+r4.errs.join(', '));
chk(r4.sea>=3&&r4.hist>=3,'season log/history not populated: '+r4.sea+'/'+r4.hist);
chk(r4.lb>=5,'career leaders not populated: '+r4.lb);
chk(r4.h2h>=10,'head-to-head not populated: '+r4.h2h);
chk(r4.rec.school>=50&&r4.rec.conf>=3,'too few records broken: '+JSON.stringify(r4.rec));
chk(r4.rec.school<=r4.nteams*1.5*3,'school records broken too often: '+r4.rec.school);chk(r4.nnews>=4&&r4.nnews<=4*60,'record/milestone news count off: '+r4.nnews);
chk(r4.cl>=10,'coaching leaders not populated: '+r4.cl);
chk(r4.seaLast&&r4.seaLast.cc&&r4.seaLast.cc.length>=8&&r4.seaLast.nc!=null,'season log missing champions');
chk(r4.hof&&r4.hofAll.some(h=>h.startsWith(r4.hof.n+' #'+r4.hof.num)),'forced Hall of Famer not inducted: '+JSON.stringify(r4.hof)+' '+r4.hofAll.join(', '));
chk(r4.cls.includes(r4.hof&&r4.hof.n),'induction class missing the inductee: '+r4.cls.join(', '));
/* the record books' share of the save (L.rb, CPU careers, coach records) and, after the first season (the base game's recruiting pool fills then), the whole save */
for(let i=1;i<r4.kb.length;i++){chk(r4.mine[i]-r4.mine[i-1]<=60,`record books grew ${r4.mine[i]-r4.mine[i-1]} KB in season ${i}`);if(i>1)chk(r4.kb[i]-r4.kb[i-1]<=60,`save grew ${r4.kb[i]-r4.kb[i-1]} KB in season ${i}`)}
/* 4 · retire his number: nobody wears it, nobody gets it */
const r5=await p.evaluate(h=>{const u=T(LG.user),i=LG.hof.findIndex(x=>x.n===h.n&&x.num===h.num);if(i<0)return {err:'no hof entry'};
  const el=rbEligible(LG).length,before=u.roster.filter(x=>x.num===h.num).length;const wearer=u.roster[0];wearer.num=h.num;   /* someone wears it now */
  const msg=rbRetire(LG,i),again=rbRetire(LG,i);const worn=u.roster.filter(x=>x.num===h.num).length;
  const fresh=[];for(let k=0;k<40;k++){const np=genPlayer(pick(['QB','WR','RB','CB','S','LB']),3,1);np.num=0;u.roster.push(np);fresh.push(np)}assignNumbers(u);const got=fresh.filter(x=>x.num===h.num).length;
  const forced=fresh[0];forced.num=h.num;assignNumbers(u);const kept=forced.num===h.num;u.roster=u.roster.filter(x=>!fresh.includes(x));
  return {el,before,msg,again,worn,got,kept,ret:retiredNums(u)}},r4.hof);
console.log('retire',JSON.stringify(r5));
chk(r5.ret&&r5.ret.includes(r4.hof.num)&&r5.worn===0&&r5.got===0&&!r5.kept&&/can’t/.test(r5.again),'retired number not enforced: '+JSON.stringify(r5));
/* 5 · an old save without record books: backfilled from history, awards, the old record book and the series book */
const r6=await p.evaluate(()=>{const L2=unpack(pack(LG));delete L2.rb;L2.records={gRush:{label:'Rushing yards, game',v:999,who:'Old Mark',season:L2.season,extra:'vs '+L2.teams[(L2.user+1)%L2.teams.length].city},sPass:{label:'x',v:3,who:'Seed',season:1950}};
  const B=rbEnsure(L2),o={sea:B.sea.length,hist:L2.history.length,gry:(B.r['s'+L2.user]||{}).gry,spy:(B.r['s'+L2.user]||{}).spy,h2h:Object.keys(B.h2h[L2.user]||{}).length,lb:Object.keys(B.lb[L2.user]||{}).length,bw:(B.bw[L2.user]||[]).length};RBK.L=null;return o});
console.log('migrate',JSON.stringify(r6));
chk(r6.sea===r6.hist&&r6.gry&&r6.gry[0]===999&&!r6.spy&&r6.lb>=3,'old-save backfill failed: '+JSON.stringify(r6));
/* 6 · the new season's development report waits for Home (not over another tab), opens there once, and closes */
const r7=await p.evaluate(async()=>{showHub('records');await new Promise(r=>setTimeout(r,1300));const over=!$('#modal').hidden;
  const pend=DEV_PEND;showHub('home');await new Promise(r=>setTimeout(r,800));const home=!$('#modal').hidden&&!!document.getElementById('devX');if(home)document.getElementById('devX').click();
  showHub('home');await new Promise(r=>setTimeout(r,800));return {over,pend,home,again:!$('#modal').hidden}});
console.log('devReport',JSON.stringify(r7));
chk(!r7.over&&r7.pend!=null&&r7.home&&!r7.again,'development report timing: '+JSON.stringify(r7));
/* 7 · frames */
if(out){for(const [v,name] of [['records','records'],['history','history'],['hof','hof'],['program','program']]){
  await p.evaluate(v=>{closeModal();showHub(v);$('#hubScroll').scrollTop=0},v);const sel=v==='program'?'.rb-wall':null;
  await shot(name+'-portrait',390,844,sel);await shot(name+'-landscape',844,390,v==='records'?'.rb-segs':sel)}
  await p.evaluate(()=>{RB_UI.h='champs';showHub('history')});await shot('history-champs-portrait',390,844);
  await p.evaluate(()=>{RB_UI.h='h2h';showHub('history')});await shot('history-h2h-landscape',844,390);
  await p.evaluate(()=>{RB_UI.sc='c';RB_UI.g='s';showHub('records')});await shot('records-conf-landscape',844,390,'.rb-segs');
  await p.evaluate(()=>{LG.rb.cls={s:LG.season-1,n:[]};const h=LG.hof.find(x=>x.k==='p');if(h){h.s=LG.season-1}showHub('hof');$('#hubScroll').scrollTop=0});await shot('hof-ceremony-portrait',390,844);
  await p.evaluate(()=>{rbRetireModal()});await shot('hof-retire-modal-portrait',390,844)}
console.log('books',JSON.stringify(r1));console.log('live',JSON.stringify({r2,r2b:r2b.txt}),'\npost',JSON.stringify(r3));
console.log('save KB by season',r4.kb.join(' → '),'· record books share',r4.mine.join(' → '));
if(fails.length)console.log('FAILS',fails);
console.log('ERRORS',errs.length||fails.length?[...errs,...fails].slice(0,15):'none');await b.close();process.exit(errs.length||fails.length?1:0)})();
