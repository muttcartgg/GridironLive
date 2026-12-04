/* =========================================================
   04i · Players: injuries + the Medical tab, workload/rotation, weekly training focus, position changes, breakouts,
   medical redshirts, progression curves by potential and the offseason development report. (Transfer portal: 04j.)
   Saved state stays small: an injury is the existing inj/injWhy pair (injWhy names a row of INJ_T, so the body part,
   severity and season-ending flag come from the table); a few flags live only on the players that need them
   (ptr playing through, dtd day-to-day, mrs medical redshirt, lrn/lrnP/pcf position change, bo breakout season).
   League-level: L.rot (rotation per group), L.tr (training focus), L.injS (season injury counts), L.injLog, L.boLog,
   L.devRep (last development report).
   ========================================================= */

/* ---------- injuries ----------
   [name, body part, min weeks, max weeks, weight, kind 0 minor · 1 moderate · 2 major · 3 season-ending] */
const INJ_T=[
  ['Ankle sprain','Ankle',1,2,15,0],['High ankle sprain','Ankle',2,6,6,1],['Hamstring strain','Hamstring',1,3,13,0],['Groin strain','Groin',1,2,5,0],
  ['Quad contusion','Thigh',1,1,4,0],['Hip pointer','Hip',1,2,4,0],['Back spasms','Back',1,2,4,0],['Concussion','Head',1,2,8,1],
  ['Shoulder sprain','Shoulder',1,3,6,0],['AC joint separation','Shoulder',2,5,3,1],['Turf toe','Foot',1,4,4,1],['Wrist sprain','Wrist',1,2,3,0],
  ['Broken hand','Hand',2,4,2,1],['Rib cartilage','Ribs',1,3,3,0],['MCL sprain','Knee',2,6,6,1],['Knee bone bruise','Knee',1,2,4,0],
  ['Elbow hyperextension','Elbow',1,3,2,0],['Meniscus tear','Knee',4,8,2,2],['Broken collarbone','Shoulder',6,9,1,2],['Foot fracture','Foot',6,10,1.2,2],
  ['Lisfranc sprain','Foot',4,8,1,2],['Torn ACL','Knee',0,0,2.2,3],['Torn Achilles','Ankle',0,0,.6,3],['Torn pectoral','Chest',0,0,.4,3],['Broken leg','Leg',0,0,.5,3]];
const INJ_IX=Object.fromEntries(INJ_T.map((x,i)=>[x[0],i]));
const INJ_OLD={'Hamstring':'Hamstring strain','Shoulder':'Shoulder sprain','Concussion protocol':'Concussion','Knee bruise':'Knee bone bruise','Wrist':'Wrist sprain'};
const INJ_SEV=['Minor','Moderate','Major','Season-ending'];
const INJ_RATE=.034;   /* per exposure per game: about one injury that costs a game per team per game */
const nonMed=p=>/Suspend|Rest|Academic/.test(p.injWhy||'');
function injType(p){const n=p.injWhy||'',i=INJ_IX[n]!=null?INJ_IX[n]:INJ_IX[INJ_OLD[n]];return i!=null?INJ_T[i]:null}
const injKind=p=>{const t=injType(p);return t?t[5]:p.inj>=4?2:p.inj>=2?1:0};
const seasonLeft=L=>Math.max(0,L.R+4-L.week);   /* weeks after this one, bowls and playoffs included */
function injStatus(p,L){L=L||LG;
  if(!(p.inj>0))return p.ptr?['Probable','ok','Playing through it']:p.dtd?['Probable','ok','Day-to-day']:null;
  if(nonMed(p))return [/Suspend/.test(p.injWhy)?'Suspended':'Unavailable','blue',p.injWhy];
  const k=injKind(p);if(k===3||(L.phase==='regular'&&p.inj>seasonLeft(L)))return ['Out for season','hot'];
  if(p.inj>=2)return ['Out','hot'];return k>=1?['Doubtful','warn']:['Questionable','warn'];
}
/* returns in week N (label), or the season is over */
function injReturn(p,L){L=L||LG;const st=injStatus(p,L);if(!st)return '';if(st[0]==='Out for season')return 'Out for the season';
  const w=L.weeks[L.week+p.inj];return st[0]==='Questionable'||st[0]==='Doubtful'?'Game-time decision':w?'Back for '+w.label:'Back next season'}
const canPlayThrough=p=>p.inj===1&&!nonMed(p)&&injKind(p)<=1&&!/Concussion/.test(p.injWhy||'');
function injStats(L){let s=L.injS;if(!s||s.s!==L.season)s=L.injS={s:L.season,g:0,n:0,w:0,se:0,h:[0,0,0,0,0,0]};return s}
/* a new injury: type by weight (playing through it aggravates the same body part), length, rehab, medical redshirt */
function plInjure(L,t,p,o){
  o=o||{};let ty=null;const cur=p.ptr?injType(p):null;
  if(cur)ty=INJ_T.find(x=>x[1]===cur[1]&&x[5]===Math.min(2,cur[5]+1))||cur;
  if(!ty)ty=wpick(INJ_T,INJ_T.map(x=>x[4]));
  const left=Math.max(1,seasonLeft(L)),reh=t.id===L.user?((L.fac&&L.fac.rehab)||1):clamp(t.prestige|0,1,5);
  let wk=ty[5]===3?left:rint(ty[2],ty[3]);if(ty[5]<3&&wk>1&&Math.random()<.1*(reh-1))wk--;
  if(cur)wk+=rint(1,2);
  p.inj=Math.max(p.inj|0,wk);p.injWhy=ty[0];p.injNew=true;delete p.ptr;delete p.dtd;
  const se=ty[5]===3||p.inj>=left,reg=L.weeks.filter(w=>w.kind==='reg').length||12;
  /* medical hardship waiver: hurt for the year in the first half, redshirt already used, 30% of games or fewer */
  if(se&&L.phase==='regular'&&L.week<L.R/2&&p.rs&&!p.mrs&&p.ss.gp<=Math.max(3,Math.ceil(.3*reg)))p.mrs=1;
  const S=injStats(L);S.n++;S.w+=Math.min(p.inj,left);if(ty[5]===3)S.se++;S.h[ty[5]===3?5:p.inj>=9?4:Math.min(p.inj,5)-1]++;
  if(t.id===L.user){(L.injLog||(L.injLog=[])).unshift({id:p.id,n:fullName(p),pos:p.pos,t:ty[0],w:ty[5]===3?0:p.inj,se:se?1:0,wk:L.week,s:L.season});L.injLog=L.injLog.slice(0,40);
    if(se&&L.news)L.news.unshift({t:`${fullName(p)} (${p.pos}) is out for the season: ${ty[0].toLowerCase()}.${p.mrs?' He is in line for a medical redshirt.':!p.rs&&p.ss.gp<=4?' He keeps the year (four games or fewer).':''}`})}
  if(o.list)o.list.push({name:fullName(p),pos:p.pos,wk:p.inj,why:p.injWhy});
  return ty;
}
/* ---------- workload: rotation per position group ----------
   heavy: starters stay in longer (sub at 62% fatigue), carry more of the injury risk and lose more condition;
   rotate: fresh legs (sub at 32%), the risk spreads to the backups, who also develop a little faster. */
const ROT_G=['RB','WR','TE','OL','DL','LB','DB'];
const ROT_AI={RB:'rot',WR:'bal',TE:'bal',OL:'heavy',DL:'rot',LB:'bal',DB:'bal'};
const ROT_M={heavy:{n:'Starters heavy',sub:.62,back:.42,st:1.15,bk:.25,cd:1.2,dev:.8},bal:{n:'Balanced',sub:.45,back:.3,st:1,bk:.45,cd:1,dev:1},rot:{n:'Rotate',sub:.32,back:.2,st:.85,bk:.7,cd:.8,dev:1.3}};
const ROT_N={QB:1,RB:1,WR:2,TE:1,OL:2,DL:3,LB:2,CB:1,S:1,K:0};
const grpOf=pos=>pos==='CB'||pos==='S'?'DB':pos;
function rotOf(t,pos){const g=grpOf(pos);if(g==='QB'||g==='K')return 'bal';if(LG&&t&&t.id===LG.user&&!LG.rtg&&LG.rot&&LG.rot[g])return LG.rot[g];return ROT_AI[g]||'bal'}
/* in-game sub thresholds for a player (05c tired) */
function rotTh(pl){if(typeof S==='undefined'||!S.home||!S.away)return null;
  if(S._rotH!==S.home||S._rotA!==S.away||!S._rotC){S._rotH=S.home;S._rotA=S.away;const m=new Map();for(const t of [S.home,S.away])for(const p of t.roster)m.set(p.id,ROT_M[rotOf(t,p.pos)]);S._rotC=m}
  return S._rotC.get(pl.id)||null}
/* in-game injury odds for a player: fatigue, condition, playing through it (10-features injuryCheck) */
function plInjMul(pl){if(!pl)return 1;const f=typeof fatOf==='function'?fatOf(pl):0;return (1+.9*f)*(pl.ptr?2.5:1)*(pl.cond<60?1.25:pl.cond<75?1.1:1)}
/* after every game: injuries by exposure (starters, then the rotation by the group's workload), condition for your team */
function plInjuryRoll(L,t,o){
  o=o||{};const user=t.id===L.user,off=(user&&L.settings&&L.settings.injuries===false)||!!(L.settings&&L.settings.injLg===false),S0=injStats(L);S0.g++;
  const f=(o.played?.5:1)*(o.reg?o.reg.i:1)*clamp(coachMod(t,'inj'),.3,1.5);
  for(const pos of POS_ORDER){const r=ROT_M[rotOf(t,pos)],n=STARTERS[pos],D=depth(t,pos).slice(0,n+ROT_N[pos]);
    D.forEach((p,i)=>{if(p.inj>0||p.redshirt)return;const st=i<n;
      if(user&&pos!=='K')p.cond=clamp(p.cond-(st?R(8,14)*r.cd+(o.reg?o.reg.c:0):R(2,5)*r.bk/.45),20,100);
      if(off)return;let x=st?r.st:r.bk;if(pos==='K')x*=.12;else if(pos==='QB')x*=st?.75:.1;
      const fo=user?trFocusOf(p,L):'bal';
      x*=(p.ptr?2.5:1)*(p.cond<60?1.25:p.cond<75?1.1:1)*(fo==='rec'?.85:fo==='spd'||fo==='str'?1.08:1);
      if(Math.random()<INJ_RATE*f*x)plInjure(L,t,p,{list:o.out})})}
}
/* weekly (start of 03 weeklyUpkeep, before injuries count down): day-to-day flags, redshirt cap, learning period, training */
function plWeekly(L){
  const u=L.teams[L.user];if(!u)return;
  for(const p of u.roster){
    const had=p.dtd;delete p.dtd;
    if(p.ptr){delete p.ptr;delete p.ptw;p.dtd=1}else if(had&&!(p.inj>0))p.injWhy='';
    if(p.inj===1&&!p.injNew&&!nonMed(p)&&injKind(p)>=1)p.dtd=1;
    if(p.redshirt&&p.ss.gp>4){p.redshirt=false;L.news.unshift({t:`${fullName(p)} has played in ${p.ss.gp} games: his redshirt is burned (four-game limit).`})}
  }
  for(const t of L.teams)for(const p of t.roster)if(p.lrn>0)lrnTick(p);
  if(L.phase==='regular'&&!L.rtg)plTrain(L,u);
}

/* ---------- training focus ----------
   One focus a week for each position group (or up to six players): Speed, Hands, Technique, Strength, Film, Recovery or
   Balanced. Each week of the same focus is worth less (1, .78, .64, ...); switching keeps each area's count for the
   season. Recovery: condition back faster and a lower injury risk, no rating work. Speed and Strength work carries a
   little more risk. Gains: +1 rating step (0.1) by chance, young / high-potential players and the training facility
   more, near the top less. */
const TR_A=[['bal','Balanced'],['spd','Speed'],['hands','Hands'],['tech','Technique'],['str','Strength'],['film','Film'],['rec','Recovery']];
const TR_N=Object.fromEntries(TR_A);
const TR_K={spd:['spd','agi'],hands:['cat','rte','car'],str:['str','blk','shd'],film:['awr','cov','acc']};
const TECH={QB:['acc','thr'],RB:['car','cat'],WR:['rte','cat'],TE:['blk','rte'],OL:['blk'],DL:['shd','tkl'],LB:['tkl','shd','cov'],CB:['cov','cat'],S:['cov','tkl'],K:['acc','thr']};
const TR_G=['QB','RB','WR','TE','OL','DL','LB','DB','K'];
const TR_MAXP=6;
function trState(L){const s=L.tr||(L.tr={g:{},n:{},p:{},s:L.season,last:[]});if(s.s!==L.season){s.s=L.season;s.n={}}return s}
function trFocusOf(p,L){L=L||LG;const s=L&&L.tr;if(!s)return 'bal';return (s.p&&s.p[p.id])||(s.g&&s.g[grpOf(p.pos)])||'bal'}
function trKeys(pos,a){const pa=PATTR[pos];if(a==='bal')return pa;if(a==='tech')return TECH[pos]||pa;if(a==='rec')return [];return (TR_K[a]||[]).filter(k=>pa.includes(k))}
function trEff(L,key,a){if(a==='bal'||a==='rec')return 1;const n=((trState(L).n[key]||{})[a])||0;return 1/(1+.28*n)}
function plTrain(L,u){
  const s=trState(L),fac=1+.1*(((L.fac&&L.fac.training)||1)-1),gm=clamp(coachMod(u,'xp'),.5,1.6),used=new Set(),gains=[];
  for(const p of u.roster){if(p.inj>0||p.isNew)continue;
    const a=trFocusOf(p,L),key=s.p[p.id]?'p'+p.id:grpOf(p.pos);used.add(key+'|'+a);
    if(a==='rec'){p.cond=Math.min(100,p.cond+6);continue}
    const ks=trKeys(p.pos,a).filter(k=>p[k]<5);if(!ks.length)continue;
    const q=.2*trEff(L,key,a)*potOf(p)*[1.2,1.1,.95,.8][clamp(p.yr|0,1,4)-1]*fac*gm*(a==='bal'?.6:1);
    if(Math.random()<q){const k=wpick(ks,ks.map(k=>Math.max(.15,5-p[k]))),b=a99(p[k]);p[k]=r1(p[k]+.1);if(a99(p[k])>b)gains.push([p.id,k,a99(p[k])])}}
  for(const x of used){const [key,a]=x.split('|');if(a==='bal'||a==='rec')continue;const m=s.n[key]||(s.n[key]={});m[a]=(m[a]||0)+1}
  for(const id in s.p)if(!u.roster.some(p=>p.id===+id))delete s.p[id];
  s.last=gains.slice(0,40);s.wk=L.week;if(gains.length)invalidate();
}

/* ---------- position changes ----------
   Physical ratings carry over; the new position's skills are translated from related athletic ratings (a receiver's speed
   and agility make him a cornerback in coverage, not a good one yet), then a learning period: the new position's
   technique ratings start 0.3 low and come back over six weeks (spring practice and camp finish it in the offseason). */
const POS_MOVES={QB:['RB','WR','TE','S'],RB:['WR','LB','S','CB'],WR:['RB','CB','S','TE'],TE:['WR','OL','DL','LB'],OL:['DL','TE'],DL:['OL','LB','TE'],LB:['DL','S','RB','TE'],CB:['S','WR','RB'],S:['CB','LB','WR','RB'],K:[]};
const POS_REL={cov:['spd','agi','awr'],tkl:['str','spd','awr'],shd:['str','agi'],blk:['str','awr'],rte:['agi','spd'],car:['agi','str','spd'],cat:['agi','awr']};
function posTranslate(p,np){const q={...p,pos:np};
  for(const k of PATTR[np]){const rel=POS_REL[k];if(!rel)continue;const ath=rel.reduce((s,x)=>s+(p[x]||2.5),0)/rel.length;q[k]=r1(Math.max(p[k],.45*p[k]+.55*ath-.45))}
  const pen=[];for(const k of TECH[np]||[])if(q[k]>1.3){q[k]=r1(q[k]-.3);pen.push(k)}
  return q}
function posChange(L,t,p,np){
  if(!(POS_MOVES[p.pos]||[]).includes(np))return 'That move is not available';
  const q=posTranslate(p,np),from=p.pos;for(const k of ATTR_KEYS)p[k]=q[k];
  if(p.lrn>0&&p.lrnP)delete p.lrnP;p.pos=np;p.pcf=from;p.lrn=6;p.lrnP=3;
  if(t.dco){if(t.dco[from])t.dco[from]=t.dco[from].filter(id=>id!==p.id)}
  const [a,b]=NUMS[np];if(p.num<a||p.num>b){p.num=0;assignNumbers(t)}
  if(L.tr&&L.tr.p&&L.tr.p[p.id])delete L.tr.p[p.id];
  invalidate();if(t.id===L.user)L.news.unshift({t:`${fullName(p)} moves from ${from} to ${np}. Learning period: six weeks.`});
  return null;
}
function lrnTick(p){p.lrn--;if(p.lrnP>0&&p.lrn%2===0){for(const k of TECH[p.pos]||[])if(p[k]<5)p[k]=r1(p[k]+.1);p.lrnP--}
  if(p.lrn<=0){delete p.lrn;delete p.lrnP;delete p.pcf}}
function lrnFinish(p){while(p.lrn>0)lrnTick(p)}

/* ---------- breakouts ----------
   A big game (300-yard passer, 170-yard rusher, three sacks, two picks...) can make the light come on: once a season, more
   likely for young players, a bump on his key ratings and a news item. Sims (03 simStats) and games you play. */
const BO_T={QB:s=>(s.py||0)>=340||(s.ptd||0)+(s.rtd||0)>=5,RB:s=>(s.ry||0)>=170||(s.rtd||0)>=3,WR:s=>(s.recy||0)>=150||(s.rectd||0)>=3,TE:s=>(s.recy||0)>=110||(s.rectd||0)>=2,
  DL:s=>(s.sck||0)>=3,LB:s=>(s.tkl||0)>=14||(s.sck||0)>=3||(s.dint||0)>=2,CB:s=>(s.dint||0)>=2,S:s=>(s.dint||0)>=2||(s.tkl||0)>=14};
let BO_WK=-1,BO_N=0;
function boLine(p,s){const g=k=>s[k]||0;switch(p.pos){case 'QB':return `${g('py')} passing yards, ${g('ptd')+g('rtd')} touchdowns`;case 'RB':return `${g('ry')} rushing yards, ${g('rtd')} TD`;
  case 'WR':case 'TE':return `${g('rec')} catches, ${g('recy')} yards, ${g('rectd')} TD`;case 'DL':return `${g('sck')} sacks`;case 'CB':return `${g('dint')} interceptions`;
  default:return g('dint')>=2?`${g('dint')} interceptions`:g('sck')>=3?`${g('sck')} sacks`:`${g('tkl')} tackles`}}
function plGame(t,played,G,opp){
  const L=LG;if(!L||!t)return;
  if(G)for(const [p,s] of G){const f=BO_T[p.pos];if(!f||!s||p.bo===L.season||!f(s))continue;if(Math.random()>(p.yr<=2||ovr99(p)<78?.55:.25))continue;plBreakout(L,t,p,s,opp)}
  /* CPU redshirts get a few late snaps (the four-game rule keeps the year) */
  if(t.id!==L.user&&L.phase==='regular'&&L.week>=L.R-3)for(const p of t.roster)if(p.redshirt&&p.inj<=0&&p.ss.gp<4&&Math.random()<.3)p.ss.gp++;
}
function plBreakout(L,t,p,s,opp){
  const ks=PATTR[p.pos].filter(k=>p[k]<5).sort((a,b)=>(W8[p.pos][b]||0)-(W8[p.pos][a]||0));if(!ks.length)return;
  const b0=ovr99(p),m=(p.yr<=2?1:.7)*R(.9,1.3);p[ks[0]]=r1(p[ks[0]]+.2*m);if(ks[1])p[ks[1]]=r1(p[ks[1]]+.1*m+.04);if(ks[2]&&Math.random()<.5)p[ks[2]]=r1(p[ks[2]]+.1);
  p.bo=L.season;invalidate();const d=ovr99(p)-b0,line=boLine(p,s),vs=opp?' against '+opp.city:'';
  (L.boLog||(L.boLog=[])).unshift({s:L.season,wk:L.week,id:p.id,n:fullName(p),pos:p.pos,t:t.id,line,d});L.boLog=L.boLog.slice(0,30);
  if(t.id===L.user)L.news.unshift({t:`Breakout: ${fullName(p)} (${p.pos}) had ${line}${vs}. The light came on${d>0?`: +${d} overall`:''}.`,good:true});
  else{const rk=rankOf(t.id);if(rk&&rk<=25){if(BO_WK!==L.week){BO_WK=L.week;BO_N=0}if(++BO_N<=2)L.news.unshift({t:`Breakout: #${rk} ${t.city}'s ${p.pos} ${fullName(p)} had ${line}${vs}.`})}}
}
/* a game you played: that game's lines (offense from the box score, defense from dxp) */
function plUserGame(L,u,opp,info){
  if(!info||info.simmed)return;const pst=info.pst||{},dx=info.dxp||{},G=new Map();
  for(const p of u.roster){const a=pst[p.id],d=dx[p.id];if(!a&&!d)continue;G.set(p,Object.assign({},a||{},d?{tkl:d.tkl||0,sck:d.sck||0,dint:d.dint||0}:{}))}
  plGame(u,null,G,opp);
}

/* ---------- potential and progression curves ----------
   hidden potential (04d potOf, 0.8–1.2) × dev trait = a grade. Low-potential players grow early and level off;
   high-potential ones keep climbing as juniors and seniors (averages unchanged, so team strengths stay calibrated). */
const potScore=p=>potOf(p)*DEV_F[p.dev|0];
const potGrade=p=>{const s=potScore(p);return s>=1.9?'A+':s>=1.5?'A':s>=1.25?'B+':s>=1.08?'B':s>=.95?'C+':s>=.86?'C':'D'};
function devCurve(p,y){const d=potOf(p)-1;return [1-.5*d,1+.25*d,1+.75*d,1+1.25*d][clamp(y|0,1,4)-1]}

/* ---------- offseason development report (03 startNewSeason: plDevSnap first, plDevReport last) ---------- */
let PL_SNAP=null;
function plDevSnap(L){const u=L.teams[L.user],m=new Map(),lg=new Map();
  for(const t of L.teams)for(const p of t.roster)if(!p.isNew)lg.set(p.id,ovr99(p));
  for(const p of u.roster)if(!p.isNew)m.set(p.id,[ovr99(p),p.yr,p.rs?1:0]);
  PL_SNAP={s:L.season,o:tOvr99(teamOvr(u)),m,lg}}
function plDevReport(L,camp){
  const snap=PL_SNAP;PL_SNAP=null;
  for(const t of L.teams)for(const p of t.roster){if(p.lrn>0)lrnFinish(p);delete p.bo;delete p.dtd;delete p.ptr;delete p.ptw;delete p.tr}
  if(L.tr)L.tr.n={};
  if(!snap)return;const u=L.teams[L.user],rows=[],by={};
  for(const p of u.roster){const b=snap.m.get(p.id);if(!b)continue;const d=ovr99(p)-b[0];rows.push([p.id,fullName(p),p.pos,b[1],b[0],ovr99(p),potGrade(p)]);(by[b[1]]||(by[b[1]]=[])).push(d)}
  rows.sort((a,b)=>(b[5]-b[4])-(a[5]-a[4])||b[5]-a[5]);
  const lg=[];for(const t of L.teams)for(const p of t.roster){const b=snap.lg.get(p.id);if(b!=null)lg.push(ovr99(p)-b)}
  const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10:0;
  L.devRep={s:L.season,o0:snap.o,o1:tOvr99(teamOvr(u)),rows,yr:[1,2,3,4].map(y=>avg(by[y]||[])),camp:(camp||[]).length,
    lg:{n:lg.length,avg:avg(lg),min:lg.length?Math.min(...lg):0,max:lg.length?Math.max(...lg):0,up:lg.filter(x=>x>0).length,dn:lg.filter(x=>x<0).length}};
  const top=rows[0];if(top&&top[5]>top[4])L.news.unshift({t:`Development report: ${rows.filter(r=>r[5]>r[4]).length} players improved this offseason. Biggest jump: ${top[1]} (${top[2]}), ${top[4]} → ${top[5]}.`,good:true});
}

/* =========================================================
   UI: Medical tab, Training tab, player sheet extras, development report
   ========================================================= */
const injTag=st=>st?`<span class="tag ${st[1]}">${st[0]}</span>`:'';
function hubMedical(){
  const L=LG,u=T(L.user),ord=p=>{const s=injStatus(p,L);return s?['Questionable','Doubtful','Out','Out for season','Probable'].indexOf(s[0]):9},hurt=u.roster.filter(p=>p.inj>0||p.ptr||p.dtd).sort((a,b)=>ord(a)-ord(b)||(b.inj|0)-(a.inj|0));   /* actionable first */
  const cnt={};for(const p of hurt){const s=injStatus(p,L);if(s)cnt[s[0]]=(cnt[s[0]]||0)+1}
  const S0=injStats(L),lgRate=S0.g?(S0.n/S0.g).toFixed(2):'—',lgWk=S0.n?(S0.w/S0.n).toFixed(1):'—',ro=L.rtg;
  const rows=hurt.map(p=>{const st=injStatus(p,L),ty=injType(p),med=!nonMed(p);return `<div class="rrow med-row"><span class="num">${p.pos}</span><span class="meta"><b>${esc(fullName(p))} <small>${yrStr(p)}${p.mrs?' · medical redshirt':''}</small></b>
      <small>${med?esc(p.injWhy||'Injury')+(ty?` · ${ty[1]} · ${INJ_SEV[ty[5]]}`:''):esc(p.injWhy)}</small><small class="note">${p.ptr?'Playing through it this week (2.5× injury risk; a re-injury lasts longer).':esc(injReturn(p,L))}${p.inj>0&&med&&injKind(p)<3&&p.inj<=seasonLeft(L)?` · ${p.inj} wk`:''}</small>${!ro&&canPlayThrough(p)?`<span class="med-act"><button class="btn sm ghost med-btn" id="ptr-${p.id}">Play through it</button><small class="note">2.5× injury risk</small></span>`:''}${!ro&&p.ptr?`<span class="med-act"><button class="btn sm ghost med-btn" id="sit-${p.id}">Sit him</button></span>`:''}</span>
      <span class="med-side">${injTag(st)}</span></div>`}).join('');
  const log=(L.injLog||[]).filter(x=>x.s===L.season).slice(0,12);
  const mrs=u.roster.filter(p=>p.mrs),se=u.roster.filter(p=>p.inj>0&&!nonMed(p)&&(injKind(p)===3||p.inj>seasonLeft(L))&&!p.rs&&p.ss.gp<=4);
  const rot=L.rot||{};
  return `<div class="card"><div class="setrow"><div class="h2">Medical · injury report</div><span class="pill">Rehab center ${((L.fac&&L.fac.rehab)||1)}/5</span></div>
    <div class="kpis"><div><em>Out</em><b>${(cnt['Out']||0)+(cnt['Out for season']||0)}</b></div><div><em>Doubtful</em><b>${cnt['Doubtful']||0}</b></div><div><em>Questionable</em><b>${cnt['Questionable']||0}</b></div><div><em>Probable</em><b>${cnt['Probable']||0}</b></div><div><em>Season-ending</em><b>${cnt['Out for season']||0}</b></div></div>
    <div class="list">${rows||'<p class="note">Everybody is healthy.</p>'}</div>
    <p class="note">Status for the next game: Out (two or more weeks), Doubtful and Questionable (one week, by severity; you can play minor ones through at extra risk), Probable (back, still sore). A better rehab center shortens recoveries. League this season: ${lgRate} injuries per team per game, ${lgWk} weeks on average.</p></div>
  ${mrs.length||se.length?`<div class="card"><div class="h2">Redshirts and waivers</div><div class="list">${mrs.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">${esc(p.injWhy||'')} · ${p.ss.gp} games</small></span></span><span class="tag gold">Medical redshirt</span></div>`).join('')}${se.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">${p.ss.gp} games played</small></span></span><span class="tag blue">Keeps the year (4-game rule)</span></div>`).join('')}</div>
    <p class="note">Medical hardship waiver: a season-ending injury in the first half of the year, with his redshirt already used and no more than 30% of the games played, gives the year back.</p></div>`:''}
  <div class="card"><div class="h2">Workload and rotation</div><p class="note">Starters heavy keeps your best players in longer (they tire, lose condition and carry more of the injury risk). Rotate subs earlier: fresher legs, the risk spreads to backups, and backups get reps that help them develop. Quarterbacks and kickers don't rotate.</p>
    ${ROT_G.map(g=>`<div class="sr"><span class="sr-l">${g==='DB'?'Defensive backs':POS_NAME[g]}<small>${ro?'Set by the coach':'CPU teams: '+ROT_M[ROT_AI[g]].n}</small></span><div class="seg" id="rot-${g}">${['heavy','bal','rot'].map(v=>`<button data-v="${v}" aria-pressed="${(rot[g]||ROT_AI[g])===v}" ${ro?'disabled':''}>${ROT_M[v].n}</button>`).join('')}</div></div>`).join('')}</div>
  <div class="card"><div class="h2">Injury log · ${L.season}</div><div class="list">${log.map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.n)} <small class="note">${esc(x.t)} · ${esc((L.weeks[x.wk]||{}).label||'')}</small></span></span><span class="tag ${x.se?'hot':''}">${x.se?'Season':x.w+' wk'}</span></div>`).join('')||'<p class="note">No injuries yet this season.</p>'}</div></div>`;
}
function bindMedical(){
  const L=LG,u=T(L.user);if(L.rtg)return;
  for(const p of u.roster){on('ptr-'+p.id,()=>{if(!canPlayThrough(p))return;p.ptw=p.inj;p.inj=0;p.ptr=1;delete p.injNew;invalidate();saveNow();rerender();toast(`${p.last} will play through it`)});
    on('sit-'+p.id,()=>{p.inj=p.ptw||1;delete p.ptw;delete p.ptr;invalidate();saveNow();rerender()})}
  for(const g of ROT_G){const e=document.getElementById('rot-'+g);if(e)e.querySelectorAll('button').forEach(b=>b.onclick=()=>{L.rot=L.rot||{};L.rot[g]=b.dataset.v;saveNow();rerender()})}
}
function hubDev(){
  const L=LG,u=T(L.user),s=trState(L);
  if(L.rtg)return `<div class="card"><div class="h2">Training</div><p class="note">In Road to Glory your coach sets the training plan. Your practice reps are on the Career tab.</p></div>`;
  const effPct=(key,a)=>Math.round(trEff(L,key,a)*100);
  const grp=TR_G.map(g=>{const a=s.g[g]||'bal',e=effPct(g,a);return `<div class="sr tr-g"><span class="sr-l">${g==='DB'?'Defensive backs':POS_NAME[g]}<small>${a==='bal'||a==='rec'?TR_N[a]+(a==='rec'?': condition and lower injury risk':': all key ratings, slower'):`${TR_N[a]}: ${trKeys(g==='DB'?'CB':g,a).map(k=>attrShort(g==='DB'?'CB':g,k)).join(', ')||'no effect at this position'} · ${e}% effective`}</small></span>
    <select id="trg-${g}" aria-label="${g} training focus">${TR_A.map(([k,n])=>`<option value="${k}" ${k===a?'selected':''}>${n}</option>`).join('')}</select></div>`}).join('');
  const ind=Object.keys(s.p).map(id=>u.roster.find(p=>p.id===+id)).filter(Boolean);
  const last=(s.last||[]).map(([id,k,v])=>{const p=u.roster.find(x=>x.id===id);return p?`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))}</span></span><span class="tag ok">${attrShort(p.pos,k)} ${v}</span></div>`:''}).join('');
  const learn=u.roster.filter(p=>p.lrn>0);
  const young=u.roster.filter(p=>p.yr<=2).sort((a,b)=>potScore(b)-potScore(a)).slice(0,8);
  const bo=(L.boLog||[]).filter(x=>x.s===L.season&&x.t===L.user);
  return `<div class="card"><div class="setrow"><div class="h2">Weekly training focus</div><span class="pill">Training facility ${((L.fac&&L.fac.training)||1)}/5</span></div>
    <p class="note">Each week of games, every healthy player works on his group's focus. Repeating a focus pays less each week (diminishing returns); Balanced spreads the work and never wears out. Young and high-potential players gain the most.</p>${grp}</div>
  <div class="card"><div class="setrow"><div class="h2">Individual plans · ${ind.length}/${TR_MAXP}</div></div>
    <div class="list">${ind.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">${TR_N[s.p[p.id]]} · ${effPct('p'+p.id,s.p[p.id])}% effective</small></span></span><button class="btn sm ghost" id="trx-${p.id}">Remove</button></div>`).join('')||'<p class="note">No individual plans. Players follow their group.</p>'}</div>
    ${ind.length<TR_MAXP?`<div class="setrow tr-add"><select id="trpP" aria-label="Player">${u.roster.slice().sort((a,b)=>POS_ORDER.indexOf(a.pos)-POS_ORDER.indexOf(b.pos)||ovr(b)-ovr(a)).filter(p=>!s.p[p.id]).map(p=>`<option value="${p.id}">${p.pos} ${esc(fullName(p))} (${ovr99(p)})</option>`).join('')}</select><select id="trpA" aria-label="Focus">${TR_A.filter(([k])=>k!=='bal').map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select><button class="btn sm" id="trpAdd">Add plan</button></div>`:''}</div>
  <div class="grid2"><div class="card"><div class="h2">Last week's gains${s.wk!=null&&L.weeks[s.wk]?' · '+esc(L.weeks[s.wk].label):''}</div><div class="list">${last||'<p class="note">Gains show up after each week of games.</p>'}</div></div>
  <div class="card"><div class="h2">Position changes</div><div class="list">${learn.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">from ${p.pcf||'?'} · learning, ${p.lrn} wk left</small></span></span>${ovrTag(p)}</div>`).join('')||'<p class="note">Nobody is learning a new position.</p>'}</div>
    <button class="btn sm ghost" id="pcOpen" style="margin-top:8px">Move a player to a new position</button></div></div>
  <div class="grid2"><div class="card"><div class="h2">Potential · young players</div><div class="list">${young.map(p=>`<button class="lrow rrow" id="pl-${p.id}"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">${yrStr(p)}</small></span></span><span><span class="tag ${/A/.test(potGrade(p))?'gold':''}">Potential ${potGrade(p)}</span> ${ovrTag(p)}</span></button>`).join('')}</div><p class="note">High-potential players keep improving as juniors and seniors; low-potential ones level off early.</p></div>
  <div class="card"><div class="h2">Breakouts · ${L.season}</div><div class="list">${bo.map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.n)}<br><small class="note">${esc(x.line)} · ${esc((L.weeks[x.wk]||{}).label||'')}</small></span></span><span class="tag ok">${x.d>0?'+'+x.d+' OVR':'Up'}</span></div>`).join('')||'<p class="note">A big game can make the light come on: a development jump and a headline.</p>'}</div>
    ${L.devRep?`<button class="btn sm ghost" id="devRep" style="margin-top:8px">${L.devRep.s} development report</button>`:''}</div></div>`;
}
function bindDev(){
  const L=LG,u=T(L.user),s=trState(L);if(L.rtg)return;
  for(const g of TR_G){const e=document.getElementById('trg-'+g);if(e)e.onchange=()=>{s.g[g]=e.value;saveNow();rerender()}}
  for(const id in s.p)on('trx-'+id,()=>{delete s.p[id];saveNow();rerender()});
  on('trpAdd',()=>{const pid=+$('#trpP').value,a=$('#trpA').value;if(!pid||Object.keys(s.p).length>=TR_MAXP)return;s.p[pid]=a;saveNow();rerender()});
  on('pcOpen',()=>openPosChange());on('devRep',openDevReport);
}
/* move a player: pick him, pick the new position, see the translated ratings first */
function openPosChange(pid){
  const L=LG,u=T(L.user);let p=pid?u.roster.find(x=>x.id===pid):null,np=null;
  const list=u.roster.filter(x=>(POS_MOVES[x.pos]||[]).length).sort((a,b)=>POS_ORDER.indexOf(a.pos)-POS_ORDER.indexOf(b.pos)||ovr(b)-ovr(a));
  if(!p)p=list[0];
  const render=()=>{if(!p)return;const opts=POS_MOVES[p.pos]||[];if(!opts.includes(np))np=opts[0];const q=np?posTranslate(p,np):null;
    openModal(`<div class="eyebrow">Position change</div><div class="h2">${esc(fullName(p))}</div>
      <div class="setrow"><select id="pcP" aria-label="Player">${list.map(x=>`<option value="${x.id}" ${x===p?'selected':''}>${x.pos} ${esc(fullName(x))} (${ovr99(x)})</option>`).join('')}</select>
      <div class="seg" id="pcTo">${opts.map(o=>`<button data-v="${o}" aria-pressed="${o===np}">${o}</button>`).join('')}</div></div>
      ${q?`<div class="kv"><span>Overall now (${p.pos})</span><b>${ovr99(p)}</b></div><div class="kv"><span>Overall at ${np} (learning)</span><b>${ovr99(q)}</b></div>
      <div class="pc-grid">${PATTR[np].map(k=>`<span>${attrShort(np,k)} <b>${a99(q[k])}</b>${a99(q[k])!==a99(p[k])?` <small class="${q[k]>p[k]?'res-w':'res-l'}">${q[k]>p[k]?'+':''}${a99(q[k])-a99(p[k])}</small>`:''}</span>`).join('')}</div>
      <p class="note">Speed, strength and size carry over; new skills come from related ratings. Technique starts 0.3 low and comes back over six weeks (camp finishes it in the offseason).</p>`:''}
      <div class="btns"><button class="btn" id="pcGo" ${q?'':'disabled'}>Move to ${np||'—'}</button><button class="btn ghost" id="pcX">Cancel</button></div>`);
    $('#pcP').onchange=()=>{p=u.roster.find(x=>x.id===+$('#pcP').value);np=null;render()};
    document.querySelectorAll('#pcTo button').forEach(b=>b.onclick=()=>{np=b.dataset.v;render()});
    on('pcX',()=>{closeModal();rerender()});
    on('pcGo',()=>{const e=posChange(L,u,p,np);if(e){toast(e);return}saveNow();closeModal();rerender();toast(`${p.last} moves to ${np}`)})};
  render();
}
/* extra rows on the player sheet (04 openPlayer) */
function plPlayerExtra(p){const L=LG;if(L.rtg)return '';const st=injStatus(p,L),a=trFocusOf(p,L),own=L.tr&&L.tr.p&&L.tr.p[p.id];
  return `<div class="kv"><span>Potential</span><b>${potGrade(p)}${p.bo===L.season?' · broke out':''}</b></div>
    <div class="kv"><span>Training</span><b>${TR_N[a]}${own?' (individual)':''}</b></div>${p.lrn>0?`<div class="kv"><span>Learning ${p.pos}</span><b>${p.lrn} wk left</b></div>`:''}
    ${st?`<div class="kv"><span>Medical</span><b>${st[0]}${p.inj>0&&!nonMed(p)?' · '+esc(injReturn(p,L)):''}</b></div>`:''}
    ${p.redshirt?`<div class="kv"><span>Redshirt</span><b>${Math.min(4,p.ss.gp)}/4 games</b></div>`:''}
    ${(POS_MOVES[p.pos]||[]).length?'<div class="btns"><button class="btn sm ghost" id="plPos">Change position</button></div>':''}`}
function plPlayerBind(p,render){
  const L=LG;if(L.rtg)return;
  on('plPos',()=>{closeModal();openPosChange(p.id)});
}
function openDevReport(){
  const L=LG,r=L.devRep;if(!r)return;const up=r.rows.filter(x=>x[5]>x[4]),dn=r.rows.filter(x=>x[5]<x[4]);
  const row=x=>`<div class="lrow"><span class="l"><span class="num">${x[2]}</span><span>${esc(x[1])} <small class="note">${['FR','SO','JR','SR'][x[3]-1]||''} · potential ${x[6]}</small></span></span><span class="dev-d"><small class="note">${x[4]} →</small> <b>${x[5]}</b> <span class="tag ${x[5]>x[4]?'ok':x[5]<x[4]?'hot':''}">${x[5]>x[4]?'+':''}${x[5]-x[4]}</span></span></div>`;
  openModal(`<div class="eyebrow">${r.s} offseason</div><div class="h2">Development report</div>
    <div class="kpis dev-kpis"><div><em>Team OVR</em><b>${r.o0}→${r.o1}</b></div><div><em>Improved</em><b>${up.length}</b></div><div><em>Declined</em><b>${dn.length}</b></div>${['FR','SO','JR','SR'].map((y,i)=>`<div><em>${y} avg</em><b>${r.yr[i]>0?'+':''}${r.yr[i]}</b></div>`).join('')}<div><em>Camp upgrades</em><b>${r.camp}</b></div></div>
    <div class="eyebrow">Biggest jumps</div><div class="list">${up.slice(0,10).map(row).join('')||'<p class="note">Nobody improved.</p>'}</div>
    ${dn.length?`<div class="eyebrow" style="margin-top:8px">Slipped</div><div class="list">${dn.slice(-5).reverse().map(row).join('')}</div>`:''}
    <details class="more"><summary>Everyone (${r.rows.length})</summary><div class="list">${r.rows.map(row).join('')}</div></details>
    <p class="note">Growth comes from class year, potential, the dev trait, your coaches, the training facility and focus, and time lost to injuries. Seniors with high potential still grow; low-potential players level off.</p>
    <button class="btn light wide" id="devX">Done</button>`,true);
  on('devX',()=>{closeModal();if(typeof rerender==='function'&&!$('#hub').hidden)rerender()});
}
