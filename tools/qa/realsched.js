/* Real schedules (step 6A): imports the roster and stadium packs, starts a 2026 dynasty on the default "Real 2026 schedule"
   (from Week 0, nothing played) and checks it against games read from the CFBD 2026 file (week, home/away, site, date, ET
   kickoff), every team's game count against the pack, Week 0, Rivalry Week and Army–Navy on its own Saturday; then sims
   into 2027 and checks the generator's rules (rivalries on their traditional weeks, league game counts, protected opponents,
   home/away flipped from 2026, 12 games, byes, FCS opponents, kickoff classics) and the weather model (November snow only
   at cold sites, domes dry, early-September heat in the South, kickoff slots vs sunset).
   NODE_PATH=$(npm root -g) node tools/qa/realsched.js [roster pack] [stadium pack] [web/index.html] [TEAM]          */
const Q=require('./_boot');const fs=require('fs');
const PACK=process.argv[2]||'/home/claude/packs/gridiron-live-2026-rosters.json',STD=process.argv[3]||'/home/claude/packs/gridiron-live-2026-stadiums.json',TEAM=process.argv[5]||'OSU';
/* from cfb_schedules_2026.parquet (CFBD): [week, home, away, neutral, site starts with, local date, ET kickoff minutes] */
const KNOWN=[[0,'TCU','UNC',1,'Aviva Stadium','08-29',720],[0,'STAN','HAW',0,'','08-29',1140],[0,'UVA','NCST',0,'','08-29',930],[1,'AUB','BAY',1,'Mercedes-Benz Stadium','09-05',930],
  [1,'ND','WIS',1,'Lambeau Field','09-06',1170],[3,'KU','ASU',1,'Wembley Stadium','09-19',720],[6,'OU','TEX',1,'Cotton Bowl','10-10',930],[9,'UGA','UF',1,'Mercedes-Benz Stadium','10-31',930],
  [10,'EMU','CMU',1,'Ford Field','11-04',1170],[13,'OSU','MICH',0,'','11-28',720],[13,'IOWA','NEB',0,'','11-27',720],[15,'ARMY','NAVY',1,'MetLife Stadium','12-12',900]];
(async()=>{
const txt=fs.readFileSync(PACK,'utf8'),pk=JSON.parse(txt),S=pk.schedule;
if(!S||(S.fmt|0)<2){console.log('this pack has no fmt 2 schedule: run tools/data/build_schedule.py');process.exit(1)}
const cnt={};for(const g of S.games){cnt[g[1]]=(cnt[g[1]]||0)+1;cnt[g[2]]=(cnt[g[2]]||0)+1}
const b=await Q.launch();const errs=[];const p=await Q.newPage(b,844,390,errs);{const push=errs.push.bind(errs);errs.push=(...a)=>push(...a.filter(m=>!/Failed to load resource: net::/.test(m)))}
const PH=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=','base64');   /* logos: a 1x1 placeholder */
await p.route('https://a.espncdn.com/**',r=>r.fulfill({status:200,contentType:'image/png',body:PH}));
await p.goto(Q.pageURL(process.argv[4]));await p.waitForSelector('#slotNew-1',{timeout:15000});
await p.evaluate(([a,s])=>{packSave(JSON.parse(a));stdSave(JSON.parse(s).stadiums)},[txt,fs.readFileSync(STD,'utf8')]);
await p.click('#slotNew-1');await p.waitForTimeout(200);
const seg=await p.evaluate(()=>[...document.querySelectorAll('#realSeg button')].map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?' *':'')));
await p.evaluate(a=>{const t=SETUP.L.teams.find(t=>t.abbr===a);openTeamDetail(t.id)},TEAM);await p.waitForTimeout(150);
await p.click('#coachHere');await p.waitForFunction(()=>typeof LG!=='undefined'&&LG&&LG.realSeason&&!document.querySelector('#hub').hidden,null,{timeout:60000});
const r=await p.evaluate(([KNOWN,cnt])=>{const out={fail:[],info:{}},F=(c,m)=>{if(!c)out.fail.push(m)},TT=LG.teams,ab=a=>TT.find(t=>t.abbr===a);
  /* ---- 2026: the real schedule ---- */
  const reg=[];LG.weeks.forEach((w,wi)=>{if(w.kind==='reg')for(const g of w.games)reg.push({g,wi})});for(const g of LG.lateGames||[])reg.push({g,wi:LG.R+1,late:true});
  out.info.y2026={R:LG.R,week:LG.week,label:weekLabel(LG),labels:LG.weeks.map(w=>w.label).join(', '),late:(LG.lateGames||[]).map(g=>`${T(g.a).abbr} vs ${T(g.h).abbr} ${g.d}`),realSeason:LG.realSeason,
    week0:reg.filter(x=>x.wi===0).map(({g})=>`${T(g.a).abbr} at ${T(g.h).abbr}`).join(', ')};
  F(LG.R===14&&LG.week===0&&LG.weeks[0].label==='Week 0'&&LG.weeks[13].label==='Rivalry Week','calendar: Week 0 .. Rivalry Week (14 weeks), starting in Week 0');
  for(const [wk,h,a,neu,site,d,ko] of KNOWN){const H=ab(h),A=ab(a),x=reg.find(({g})=>g.h===H.id&&g.a===A.id);
    if(!x){F(false,`missing ${a} at ${h}`);continue}const g=x.g,wi=x.late?15:x.wi;
    F(wi===wk,`${a} at ${h}: week ${wi}, real ${wk}`);F(!!g.neutral===!!neu,`${a} at ${h}: neutral ${!!g.neutral}`);if(site)F(String(g.site||'').startsWith(site),`${a} at ${h}: site ${g.site}`);
    F(g.d===d,`${a} at ${h}: date ${g.d}, real ${d}`);F(g.ko===ko,`${a} at ${h}: kickoff ${g.ko}, real ${ko}`)}
  out.info.known=KNOWN.map(([wk,h,a])=>{const H=ab(h),A=ab(a),x=reg.find(({g})=>g.h===H.id&&g.a===A.id);if(!x)return h+' missing';const g=x.g;
    return `${x.late?'Dec 12 (own Saturday)':LG.weeks[x.wi].label} · ${gWhen(LG,g,x.wi)} · ${a} ${g.neutral?'vs':'at'} ${h}${g.site?' · '+g.site:''} · ${g.wx} ${g.tf}°${g.in?' (indoors)':''}${g.rv!=null?' · '+LG.rivalries[g.rv].n+(LG.rivalries[g.rv].tr?' ['+LG.rivalries[g.rv].tr+']':''):''}`});
  /* every team's game count: the pack's real games (FBS teams; FCS teams get generated FCS games on top) */
  const n={};for(const {g} of reg){n[g.h]=(n[g.h]||0)+1;n[g.a]=(n[g.a]||0)+1}const bad=[];
  for(const t of TT)if(t.div==='FBS'&&(n[t.id]||0)!==(cnt[t.abbr]||0))bad.push(`${t.abbr} ${n[t.id]||0}/${cnt[t.abbr]||0}`);
  F(!bad.length,'FBS game counts differ from the pack: '+bad.slice(0,10).join(' '));
  const dbl=[];for(let wi=0;wi<LG.R;wi++){const s=new Set();for(const g of LG.weeks[wi].games)for(const id of [g.h,g.a]){if(s.has(id))dbl.push(TT[id].abbr+' wk'+wi);s.add(id)}}F(!dbl.length,'two games in a week: '+dbl.slice(0,8));
  const by={};for(const t of TT)if(t.div==='FBS')by[t.id]=0;for(const {g,late} of reg)if(!late)for(const id of [g.h,g.a])if(by[id]!=null)by[id]++;
  const byes={};for(const id in by){const k=LG.R-by[id];byes[k]=(byes[k]||0)+1}out.info.y2026.byesFBS=byes;
  const days={};for(const {g,wi} of reg){const d=new Date(gDate(LG,g,wi)).getUTCDay();days[d]=(days[d]||0)+1}out.info.y2026.weekdays=days;
  out.info.y2026.maction=reg.filter(({g})=>/^(MAC|Mid-American)$/.test(confName(TT[g.h].conf))&&[2,3].includes(new Date(gDate(LG,g,0)).getUTCDay())).length;
  F(LG.rivalries&&LG.rivalries.length>50,'rivalries from the pack');
  /* ---- play 2026 out, then the 2027 schedule ---- */
  const met26=new Map(),key=(a,b)=>a<b?a+'-'+b:b+'-'+a;for(const {g} of reg)met26.set(key(g.h,g.a),{h:g.h,n:!!g.neutral});
  const t0=performance.now();let guard=0;while(LG.phase==='regular'&&guard++<40)finishWeek(LG);out.info.sim2026ms=Math.round(performance.now()-t0);
  F(LG.phase==='offseason','2026 season did not finish ('+LG.phase+')');
  const rec=LG.rivRec||{};out.info.trophyRecords=Object.keys(rec).length;F(Object.keys(rec).length>40,'rivalry results recorded: '+Object.keys(rec).length);
  startNewSeason(LG);
  const reg7=[];LG.weeks.forEach((w,wi)=>{if(w.kind==='reg')for(const g of w.games)reg7.push({g,wi})});for(const g of LG.lateGames||[])reg7.push({g,wi:LG.R+1,late:true});
  const c=LG.cal;out.info.y2027={season:LG.season,R:LG.R,labels:LG.weeks.map(w=>w.label).join(', '),week0:dateStr(c.s0,true),rivalryWeek:dateStr(c.last,true),late:(LG.lateGames||[]).map(g=>`${T(g.a).abbr} vs ${T(g.h).abbr} ${g.d}`)};
  F(LG.season===2027&&LG.weeks[0].label==='Week 0'&&LG.weeks[LG.R-1].label==='Rivalry Week','2027 calendar labels');
  F(dateStr(c.last)==='Sat Nov 27'&&dateStr(c.s0)==='Sat Aug 28','2027 dates: Week 0 '+dateStr(c.s0)+', Rivalry Week '+dateStr(c.last));
  /* rivalries on their weeks */
  let on=0,off=[],miss=[];
  LG.rivalries.forEach((rv,k)=>{if(!rv.ann||TT[rv.a].div!==TT[rv.b].div)return;const x=reg7.find(({g})=>key(g.h,g.a)===key(rv.a,rv.b));if(!x){miss.push(rv.n);return}
    const want=rv.when==='late'?LG.R+1:rv.when==='w'?Math.min(rv.wk,LG.R-2):LG.R-1;if(x.wi===want)on++;else off.push(`${rv.n} wk${x.wi}/${want}`)});
  out.info.y2027.rivalries={onTraditionalWeek:on,elsewhere:off.length,elsewhereList:off.slice(0,8),notScheduled:miss.slice(0,8),missing:miss.length};
  F(on>=40&&off.length<=Math.max(4,on*.08),`rivalries off their weeks: ${off.length} (${off.slice(0,5)})`);F(miss.length<=2,'annual rivalries not scheduled: '+miss.slice(0,6));
  const an=(LG.lateGames||[]).find(g=>[T(g.h).abbr,T(g.a).abbr].sort().join()==='ARMY,NAVY');F(an&&an.d==='12-11','Army–Navy on its own Saturday (Dec 11, 2027): '+(an&&an.d));
  /* league games, protected opponents, games and byes */
  const lgN={},nG={},fcsO={},home={};for(const t of TT){lgN[t.id]=0;nG[t.id]=0;fcsO[t.id]=0;home[t.id]=0}
  for(const {g} of reg7){nG[g.h]++;nG[g.a]++;if(!g.neutral)home[g.h]++;const A=TT[g.h],B=TT[g.a];if(A.conf===B.conf&&!g.nc&&!LG.confs[A.conf].ind){lgN[g.h]++;lgN[g.a]++}if(A.div!==B.div)fcsO[A.div==='FBS'?g.h:g.a]++}
  const lgMiss=[];LG.confs.forEach((cf,ci)=>{if(cf.ind)return;const ids=TT.filter(t=>t.conf===ci);for(const t of ids){const want=Math.min(ids.length-1,cf.cg-((cf.less||[]).includes(t.id)?1:0));if(lgN[t.id]!==want)lgMiss.push(cf.name+' '+t.abbr+' '+lgN[t.id]+'/'+want)}});
  F(lgMiss.length<=3,'league-game counts: '+lgMiss.slice(0,8));out.info.y2027.leagueMismatch=lgMiss;
  const prot=(LG.protect||[]).filter(([a,b])=>!reg7.some(({g})=>key(g.h,g.a)===key(a,b))).map(([a,b])=>TT[a].abbr+'-'+TT[b].abbr);F(!prot.length,'protected opponents not played: '+prot);
  const fb=TT.filter(t=>t.div==='FBS'),n12=fb.filter(t=>nG[t.id]!==12).map(t=>t.abbr+':'+nG[t.id]);F(!n12.length,'FBS teams without 12 games: '+n12.slice(0,8));
  const by7={};for(const t of fb){const inW=reg7.filter(({g,late})=>!late&&(g.h===t.id||g.a===t.id)).length,k=LG.R-inW;by7[k]=(by7[k]||0)+1}out.info.y2027.byesFBS=by7;
  F(Object.keys(by7).every(k=>+k>=1&&+k<=3)&&(by7[1]||0)+(by7[2]||0)>=fb.length-4,'byes 1-2: '+JSON.stringify(by7));
  const p4=fb.filter(t=>['SEC','Big Ten','Big 12','ACC'].includes(confName(t.conf)));out.info.y2027.p4WithFCS=Math.round(100*p4.filter(t=>fcsO[t.id]>0).length/p4.length)+'%';F(p4.filter(t=>fcsO[t.id]>0).length>p4.length*.5,'P4 teams with an FCS opponent');
  const kick=reg7.filter(({g})=>/Kickoff Classic/.test(g.tag||'')).map(({g,wi})=>`wk${wi} ${T(g.a).abbr} vs ${T(g.h).abbr} · ${g.site}`);out.info.y2027.kickoffClassics=kick;F(kick.length>=2,'neutral-site kickoff classics');
  out.info.y2027.week0=reg7.filter(x=>x.wi===0).map(({g})=>`${T(g.a).abbr} at ${T(g.h).abbr}`).join(', ');
  const dd={};for(const {g,wi,late} of reg7)if(!late){const d=new Date(gDate(LG,g,wi)).getUTCDay();dd[d]=(dd[d]||0)+1}out.info.y2027.weekdays=dd;
  const mac=reg7.filter(({g,wi})=>/^(MAC|Mid-American)$/.test(confName(TT[g.h].conf))&&TT[g.h].conf===TT[g.a].conf&&[2,3].includes(new Date(gDate(LG,g,wi)).getUTCDay())).length;
  out.info.y2027.maction=mac;F(mac>=6,'MACtion: MAC league games on Tuesday or Wednesday nights in November: '+mac);F((dd[4]||0)+(dd[5]||0)>=20,'Thursday/Friday night games: '+((dd[4]||0)+(dd[5]||0)));
  /* home/away alternation: a pair that met on campus in 2026 (league game, rivalry or series) switches stadiums */
  const twice=new Map();for(const {g} of reg7)twice.set(key(g.h,g.a),(twice.get(key(g.h,g.a))||0)+1);   /* a flex-week rematch plays at both stadiums */
  let flip=0,same=[],cmp=0;for(const {g} of reg7){if(g.neutral||twice.get(key(g.h,g.a))>1)continue;const m=met26.get(key(g.h,g.a));if(!m||m.n)continue;const A=TT[g.h],B=TT[g.a];
    const lg=A.conf===B.conf&&!LG.confs[A.conf].ind;if(!lg&&g.rv==null)continue;cmp++;if(m.h!==g.h)flip++;else same.push(`${B.abbr} at ${A.abbr}`)}
  out.info.y2027.alternation=`${flip}/${cmp} league and rivalry rematches switched stadiums`;F(cmp>100&&flip===cmp,'home/away not alternated: '+same.slice(0,8));
  /* ---- weather and kickoff slots (the 2027 schedule re-rolled 6 times, plus 2026) ---- */
  const W={snowNov:0,snowSites:{},snowWarm:[],domeWet:[],domes:0,sepSouthDay:[],slots:{},pnwNovRain:[0,0],sunbeltNovSnow:0,total:0};
  const one=(g,wi,yr)=>{const loc=gLoc(LG,g);if(!loc)return;W.total++;const ms=gDate(LG,g,wi),mo=new Date(ms).getUTCMonth(),c=climate(loc[0],loc[1],loc[2],ms),site=g.site||TT[g.h].city;
    if(loc[4]==='dome'){W.domes++;if(g.wx!=='Clear'||g.pp||!g.in)W.domeWet.push(site+' '+g.wx)}
    if(g.wx==='Snow'){if(mo===10){W.snowNov++;W.snowSites[TT[g.h].abbr]=(W.snowSites[TT[g.h].abbr]||0)+1}if(c.hi>55)W.snowWarm.push(`${site} ${dateStr(ms)} hi ${Math.round(c.hi)}`);if(loc[0]<35)W.sunbeltNovSnow++}
    if(mo===8&&new Date(ms).getUTCDate()<=12&&loc[0]<34.5&&loc[4]!=='dome'&&g.slot==='Noon')W.sepSouthDay.push(g.tf);
    if(c.rg==='pnw'&&mo===10){W.pnwNovRain[1]++;if(g.wx==='Rain')W.pnwNovRain[0]++}
    W.slots[g.slot]=(W.slots[g.slot]||0)+1};
  for(let k=0;k<6;k++){calSeason(LG);for(const {g,wi,late} of reg7)if(!late)one(g,wi)}
  const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length):null;
  out.info.weather={games:W.total,novemberSnowGames:W.snowNov,snowAt:Object.entries(W.snowSites).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([a,n])=>a+' '+n).join(', '),snowAtWarmSites:W.snowWarm.slice(0,6),
    domeGames:W.domes,domeWeather:W.domeWet.slice(0,6),earlySepSouthNoonAvgF:avg(W.sepSouthDay)+' ('+W.sepSouthDay.length+' games)',pacificNorthwestNovemberRain:W.pnwNovRain.join('/'),slots:W.slots};
  F(W.snowNov>0,'no November snow at all');F(!W.snowWarm.length,'snow at warm sites: '+W.snowWarm.slice(0,4));F(!W.domeWet.length,'weather under a dome: '+W.domeWet.slice(0,4));F(!W.sunbeltNovSnow,'snow in the Deep South');
  F(avg(W.sepSouthDay)>=80,'early-September Southern day games should be hot: '+avg(W.sepSouthDay));
  F(W.pnwNovRain[1]&&W.pnwNovRain[0]/W.pnwNovRain[1]>.25,'Pacific Northwest November rain '+W.pnwNovRain.join('/'));
  /* the 2026 Army–Navy game and the user's schedule screen */
  showHub('schedule');const rows=document.querySelectorAll('table.sched tbody tr').length,dated=[...document.querySelectorAll('table.sched .sd')].filter(e=>/(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Aug|Sep|Oct|Nov|Dec) \d/.test(e.textContent)).length;
  out.info.scheduleScreen={rows,dated};F(rows>=12&&dated>=12,'schedule screen rows with dates '+dated+'/'+rows);
  return out},[KNOWN,cnt]);
console.log('SETUP',JSON.stringify(seg));
for(const [k,v] of Object.entries(r.info))console.log(k.toUpperCase(),typeof v==='object'?JSON.stringify(v,null,1):v);
console.log('FAILURES',r.fail.length?r.fail:'none');
console.log('ERRORS',errs.length?errs.slice(0,15):'none');await b.close();process.exit(r.fail.length||errs.length?1:0)})();
