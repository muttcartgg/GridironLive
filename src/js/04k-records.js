/* =========================================================
   04k · Record books, milestone alerts, dynasty history, Hall of Fame, retired numbers (step 6B)
   ---------------------------------------------------------
   Record books: school, conference and national (FBS or FCS) marks for single games, seasons and careers (passing,
   rushing, receiving yards and TDs, total offense, sacks, interceptions, tackles), longest plays, and team marks
   (points, margin, points and wins in a season, winning streak). Every game in the league feeds them: simulated games
   through 04i plGame (wrapped below), the games you play through processUserGame (03 updateGameRecords → rbUserGame),
   season and career totals every week (rbWeek) and at the end of the season (rbSeasonEnd).
   Pre-dynasty marks are generic ("Pre-dynasty mark", no names) and are never stored: they come from a seed and each
   school's prestige when the books opened. School mark = base × 0.90–1.00, conference = best member × 1.02–1.07,
   national = best conference × 1.04–1.10, so a school mark never beats its conference's, nor a conference mark the nation's.
   The bases are about the best team-season in 50 years of simulated football (step 6B calibration run).
   Milestones: in the games you play, a broadcast graphic (#rbAlert) when a player breaks a school / conference / national
   single-game mark, a school season mark, becomes the school's career leader or reaches a season milestone (three a game
   at most, never two plays running); after every week, short news items (four a week at most, the biggest first).
   L.rb (compact; aggregates and top-N only, nothing per play):
     v 1 · sd seed · p0 prestige by team id when the books opened · s0 first dynasty season
     r   {scope:{cat:[value,holder,team,season,opp|-1,pos,pid]}} marks set in the dynasty ('s'+team, 'c'+conf name, 'n'+division)
     lb  {team:{stat:[[pid,name,pos,first,last,value]]}} all-time career leaders (top 10) of schools you coached
     sea [{s,nc,ncr,ncs,fc,fcr,fcs,cc:[[conf,team]],h:[name,team,pos],aw:[[award,name,team]],coy,br,u:{t,cf,cn,cg,ps}}] season log
     h2h {team:{opp:[w,l,last,us,them,streak]}} · bw {team:[[season,name,opp,us,them,won]]} bowl and playoff games
     ws  {team:n} current winning streaks · cl [[name,team,w,l,nat,conf,inactiveSince]] coaching leaders
     rn  {team:[[num,name,pos,season]]} retired numbers · ms / mc milestone keys announced (season / career)
     stf {oc|dc:[name,from,w,l,team]} your coordinators' tenures · cls {s,n:[names]} the latest Hall of Fame class
   CPU careers (p.cs) are kept only for productive players (RB_KEEP), so career stats there may be partial.
   ========================================================= */
const RB_ST=['py','ptd','ry','rtd','recy','rectd','to','sck','dint','tkl'];
const RB_LAB={py:'Passing yards',ptd:'Passing TDs',ry:'Rushing yards',rtd:'Rushing TDs',recy:'Receiving yards',rectd:'Receiving TDs',to:'Total offense',sck:'Sacks',dint:'Interceptions',tkl:'Tackles',lr:'Longest run',lp:'Longest pass play'};
const RB_TLAB={tpt:'Points in a game',tmg:'Margin of victory',tsp:'Points in a season',tsw:'Wins in a season',tws:'Winning streak'};
const RB_SAY={py:'passing yards',ptd:'TD passes',ry:'rushing yards',rtd:'rushing TDs',recy:'receiving yards',rectd:'TD catches',to:'yards of total offense',sck:'sacks',dint:'interceptions',tkl:'tackles',lr:'-yard run',lp:'-yard pass play'};
/* [base at prestige 3, step per prestige point] */
const RB_BASE={gpy:[430,6],gptd:[6,.2],gry:[200,6],grtd:[4.6,.15],grecy:[180,3],grectd:[4,.1],gto:[450,10],gsck:[4.3,.1],gdint:[3.2,0],gtkl:[14,.6],glr:[80,3],glp:[84,3],
  spy:[4100,150],sptd:[36,2.5],sry:[1600,60],srtd:[16,1],srecy:[1450,30],srectd:[14.5,.6],sto:[4300,170],ssck:[14,.6],sdint:[6.5,0],stkl:[115,10],
  cpy:[10500,400],cptd:[85,4],cry:[4100,150],crtd:[42,2],crecy:[3500,80],crectd:[32,1],cto:[11500,450],csck:[30,1.5],cdint:[13,0],ctkl:[360,25],
  tpt:[66,3],tmg:[55,3],tsp:[520,30],tsw:[12.5,.6],tws:[16,3]};
const RB_CATS=Object.keys(RB_BASE),RB_IX={};RB_CATS.forEach((k,i)=>{RB_IX[k]=i});
const RB_GRP=[['g','Game'],['s','Season'],['c','Career'],['t','Team']];
const RB_MS={py:[3000,4000,5000],ptd:[30,40],ry:[1000,1500,2000],rtd:[20],recy:[1000,1500],rectd:[15],sck:[10,15],tkl:[100],dint:[8]};
const RB_MC={py:[10000],ptd:[100],ry:[3000,4000,5000],recy:[3000,4000],sck:[30],tkl:[300]};
const RB_KEEP={py:2500,ptd:22,ry:1000,rtd:12,recy:900,rectd:9,sck:8,dint:5,tkl:140};
const RB_OLD={gPass:'gpy',gRush:'gry',gRec:'grecy',gPts:'tpt',sPass:'spy',sRush:'sry',sRec:'srecy',sWins:'tsw',sSck:'ssck',sTkl:'stkl',sInt:'sdint',cPass:'cpy',cRush:'cry',cRec:'crecy',cTkl:'ctkl',cSck:'csck',cInt:'cdint'};
const rbLab=k=>k[0]==='t'?RB_TLAB[k]:RB_LAB[k.slice(1)]||k;
const rbFmt=v=>Math.round(+v||0).toLocaleString('en-US');
const rbH=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)/4294967296};
const rbConfKey=(L,t)=>{const c=t&&L.confs[t.conf];return c&&!c.ind?c.name:null};
const rbDiv=t=>t&&t.div==='FCS'?'FCS':'FBS';
const rbP0=(L,id)=>{const c=(L.rb.p0||'').charCodeAt(id)-48;return c>=1&&c<=5?c:clamp(Math.round((L.teams[id]||{}).prestige||3),1,5)};
const rbStatOf=(o,k)=>o?(k==='to'?(o.py||0)+(o.ry||0):o[k]||0):0;
let RB_EVQ=[],RB_NEWS=[],RB_LAST=[],RB_UG=null,RB_LIVE=null;
const RB_UI={h:'seasons',sc:'s',g:'g',lb:'py',cc:null};

/* ---------- pre-dynasty marks (cached per league and season) and the current marks ---------- */
const RBK={L:null,key:'',B:null,rows:new Map()};
function rbBases(L){
  const key=L.rb.sd+':'+L.season+':'+L.teams.length+':'+L.confs.length;
  if(RBK.L===L&&RBK.key===key&&RBK.B)return RBK.B;
  RBK.L=L;RBK.key=key;RBK.rows=new Map();
  const n=RB_CATS.length,sd=L.rb.sd,B={s:[],c:{},n:{}},cm={},cd={},dm={},lng=k=>k==='glr'||k==='glp';
  const up=(k,m,f)=>{let v=Math.round(m*f);if(v<=m)v=m+1;return lng(k)?Math.min(99,v):v};
  const mx=(a,b)=>{for(let i=0;i<n;i++)if(b[i]>a[i])a[i]=b[i]};
  for(const t of L.teams){const p=rbP0(L,t.id),o=new Float64Array(n);
    RB_CATS.forEach((k,i)=>{const [m,s]=RB_BASE[k];let v=Math.round((m+s*(p-3))*(.9+.1*rbH(sd+'s'+t.id+k)));if(lng(k))v=Math.min(97,v);o[i]=Math.max(1,v)});B.s[t.id]=o;
    const cn=rbConfKey(L,t),d=rbDiv(t);if(cn){mx(cm[cn]||(cm[cn]=new Float64Array(n)),o);cd[cn]=d}else mx(dm[d]||(dm[d]=new Float64Array(n)),o)}
  for(const cn in cm){const a=cm[cn],o=new Float64Array(n);RB_CATS.forEach((k,i)=>{o[i]=up(k,a[i],1.02+.05*rbH(sd+'c'+cn+k))});B.c[cn]=o;mx(dm[cd[cn]]||(dm[cd[cn]]=new Float64Array(n)),o)}
  for(const d in dm){const a=dm[d],o=new Float64Array(n);RB_CATS.forEach((k,i)=>{o[i]=lng(k)?99:up(k,a[i],1.04+.06*rbH(sd+'n'+d+k))});B.n[d]=o}
  return RBK.B=B;
}
function rbRow(L,sk){const B=rbBases(L);let r=RBK.rows.get(sk);if(r)return r;
  const b=(sk[0]==='s'?B.s[+sk.slice(1)]:sk[0]==='c'?B.c[sk.slice(1)]:B.n[sk.slice(1)])||B.n.FBS||new Float64Array(RB_CATS.length),c=Float64Array.from(b),st=L.rb.r[sk];
  if(st)for(const k in st){const i=RB_IX[k];if(i!=null&&st[k][0]>c[i])c[i]=st[k][0]}
  r={b,c};RBK.rows.set(sk,r);return r}
function rbGet(L,sk,k){const i=RB_IX[k],row=rbRow(L,sk),e=L.rb.r[sk]&&L.rb.r[sk][k];
  if(e&&e[0]>row.b[i])return {v:e[0],who:e[1],t:e[2],s:e[3],o:e[4],pos:e[5],pid:e[6]};return {v:row.b[i],pre:true,pid:-9}}
/* the same holder pushing his own season / career mark (or a team its own streak) is not a new record */
const rbExt=(L,k,prev,pid)=>!prev.pre&&pid!=null&&prev.pid===pid&&(k[0]==='c'||k==='tws'||((k[0]==='s'||k==='tsp'||k==='tsw')&&prev.s===L.season));
function rbCheck(L,t,k,v,who,oid,pos,pid){if(!(v>0)||!t)return;const cn=rbConfKey(L,t),i=RB_IX[k];
  for(const [lvl,sk] of [['s','s'+t.id],['c',cn?'c'+cn:null],['n','n'+rbDiv(t)]]){if(!sk)continue;const row=rbRow(L,sk);if(!(v>row.c[i]))continue;
    const prev=rbGet(L,sk,k);(L.rb.r[sk]||(L.rb.r[sk]={}))[k]=[v,who,t.id,L.season,oid==null?-1:oid,pos||'',pid==null?-1:pid];row.c[i]=v;
    if(!rbExt(L,k,prev,pid))RB_EVQ.push({lvl,sk,k,v,prev,who,tid:t.id,oid:oid==null?-1:oid,pid})}}

/* ---------- opening the books: new dynasties and old saves (backfilled from history, awards and the old record book) ---------- */
function rbEnsure(L){
  if(!L||!L.teams||L.user==null||!L.teams[L.user])return null;if(L.rb&&L.rb.v===1)return L.rb;
  L.rb={v:1,sd:rint(1,2e9),p0:L.teams.map(t=>clamp(Math.round(t.prestige||3),1,5)).join(''),s0:Math.min(L.season,...(L.history||[]).map(h=>h.season)),r:{},lb:{},sea:[],h2h:{},bw:{},ws:{},cl:[],rn:{},ms:[],mc:[],stf:null,cls:null};
  RBK.L=null;try{rbBackfill(L)}catch(e){console.error(e)}RBK.L=null;RB_EVQ=[];RB_NEWS=[];return L.rb;
}
function rbBackfill(L){
  const B=L.rb,me=L.user,byName=n=>{const t=n&&L.teams.find(x=>teamName(x)===n||x.city===n);return t?t.id:null};
  const R0=L.records||{};for(const k in R0){const r=R0[k],nk=RB_OLD[k];if(!nk||!r||!(r.season>=B.s0)||!(r.v>0))continue;const m=/^vs (.+)$/.exec(r.extra||''),sk='s'+me,row=rbRow(L,sk);
    if(r.v>row.c[RB_IX[nk]]){(B.r[sk]||(B.r[sk]={}))[nk]=[r.v,r.who,me,r.season,m?(byName(m[1])??-1):-1,'',-1];row.c[RB_IX[nk]]=r.v}}
  for(const h of L.history||[]){const a=(L.awards||[]).find(x=>x.season===h.season)||{},hz=a.heisman,tm=h.team!=null?h.team:me;
    B.sea.push({s:h.season,nc:byName(h.champName),fc:byName(h.champFName),h:hz?[hz.name,hz.team,hz.pos]:h.heisman?[h.heisman,-1,'']:null,aw:(a.tro||[]).map(x=>[x.n,x.name,x.team]),coy:a.coy!=null?a.coy:null,u:{t:tm},b:1});
    if(h.bowl)(B.bw[tm]||(B.bw[tm]=[])).push([h.season,h.bowl.name,-1,null,null,h.bowl.won?1:0])}
  (L.hof||[]).forEach(h=>{if(!h.k)h.k='p'});
  /* head-to-head: the broadcast series book for earlier seasons (games you played), then this season's results */
  const H=B.h2h[me]={};for(const k in L.series||{}){const s=L.series[k],ids=k.split('-').map(Number);if(!ids.includes(me)||!(s.last<L.season))continue;const o=ids[0]===me?ids[1]:ids[0],mine=s.lo===me;
    H[o]=[mine?s.w:s.l,mine?s.l:s.w,s.last,null,null,0]}
  for(const w of L.weeks||[])for(const g of w.games){if(g.hs==null)continue;for(const [a,pa,pb] of [[g.h,g.hs,g.as],[g.a,g.as,g.hs]]){if(pa>pb)B.ws[a]=(B.ws[a]||0)+1;else delete B.ws[a]}if(g.h===me||g.a===me)rbH2H(L,g)}
  rbLeaders(L);
  for(const [ok,k] of [['cPass','py'],['cRush','ry'],['cRec','recy'],['cTkl','tkl'],['cSck','sck'],['cInt','dint']]){const r=R0[ok];if(!r||!(r.season>=B.s0))continue;const lb=B.lb[me]||(B.lb[me]={}),l=lb[k]||(lb[k]=[]);if(!l.some(e=>e[1]===r.who))l.push([-1,r.who,'',B.s0,r.season,r.v]);l.sort((a,b)=>b[5]-a[5]);lb[k]=l.slice(0,10)}
  rbCoachSeedAll(L);if(L.staff)B.stf={oc:L.staff.oc?[L.staff.oc.name,L.season,0,0,me]:null,dc:L.staff.dc?[L.staff.dc.name,L.season,0,0,me]:null};
  rbMilestones(L,true);
}

/* ---------- every game: simulated games (04i plGame), the games you play, the week ---------- */
function rbSimGame(t,G,opp){const L=LG;if(!L||!G||!rbEnsure(L))return;const best={};
  for(const [p,g] of G)for(const k of RB_ST){const v=rbStatOf(g,k);if(v>0&&(!best[k]||v>best[k][0]))best[k]=[v,p]}
  const oid=opp?opp.id:-1;for(const k in best){const [v,p]=best[k];rbCheck(L,t,'g'+k,v,fullName(p),oid,p.pos,p.id)}
  /* longest plays: the long gain inside the day's best rushing and receiving lines */
  const lg=y=>Math.min(99,y,Math.round(y*(.16+.5*Math.random()**2))+rint(0,6));
  if(best.ry&&best.ry[0]>=60){const [y,p]=best.ry,v=lg(y);if(v>=40)rbCheck(L,t,'glr',v,fullName(p),oid,p.pos,p.id)}
  if(best.recy&&best.recy[0]>=60){const [y,p]=best.recy,v=lg(y);if(v>=40)rbCheck(L,t,'glp',v,fullName(p),oid,p.pos,p.id)}
}
if(typeof plGame==='function'){const pg0=plGame;plGame=function(t,played,G,opp){pg0(t,played,G,opp);try{rbSimGame(t,G,opp)}catch(e){console.error(e)}}}
function rbUserGame(L,info,opp){if(!rbEnsure(L))return;const u=L.teams[L.user];RB_UG={s:L.season,w:L.week};
  if(!info.simmed){const pst=info.pst||{},dxp=info.dxp||{},best={};
    for(const p of u.roster){const s=pst[p.id],d=dxp[p.id];if(!s&&!d)continue;for(const k of RB_ST){const v=k==='tkl'||k==='sck'||k==='dint'?(d&&d[k])||0:rbStatOf(s,k);if(v>0&&(!best[k]||v>best[k][0]))best[k]=[v,p]}}
    for(const k in best){const [v,p]=best[k];rbCheck(L,u,'g'+k,v,fullName(p),opp.id,p.pos,p.id)}
    const lv=RB_LIVE&&typeof S!=='undefined'&&RB_LIVE.g===S.game?RB_LIVE.long:null;if(lv)for(const k of ['lr','lp']){const x=lv[k];if(x&&x.v>=20)rbCheck(L,u,'g'+k,x.v,x.who,opp.id,x.pos,x.pid)}}
  rbCheck(L,u,'tpt',info.us,u.city,opp.id,'',-(u.id+2));if(info.us>info.them)rbCheck(L,u,'tmg',info.us-info.them,u.city,opp.id,'',-(u.id+2));
  info.records=[];
}
function rbH2H(L,g){const me=L.user,op=g.h===me?g.a:g.h,us=g.h===me?g.hs:g.as,th=g.h===me?g.as:g.hs,B=L.rb,won=us>th;
  const H=B.h2h[me]||(B.h2h[me]={}),e=H[op]||(H[op]=[0,0,0,null,null,0]);
  if(won)e[0]++;else e[1]++;e[2]=L.season;e[3]=us;e[4]=th;e[5]=won?(e[5]>0?e[5]+1:1):(e[5]<0?e[5]-1:-1);
  if(g.bowl||g.cfp||g.fcsp)(B.bw[me]||(B.bw[me]=[])).push([L.season,g.tag||'Bowl game',op,us,th,won?1:0])}
function rbWeek(L,w){if(!rbEnsure(L)||!w)return;const B=L.rb,ug=RB_UG&&RB_UG.s===L.season&&RB_UG.w===L.week;
  for(const g of w.games){if(g.hs==null)continue;
    for(const [a,b,pa,pb] of [[g.h,g.a,g.hs,g.as],[g.a,g.h,g.as,g.hs]]){const t=L.teams[a];if(!t)continue;
      if(!(ug&&a===L.user)){rbCheck(L,t,'tpt',pa,t.city,b,'',-(a+2));if(pa>pb)rbCheck(L,t,'tmg',pa-pb,t.city,b,'',-(a+2))}
      if(pa>pb){const n=B.ws[a]=(B.ws[a]||0)+1;if(n>=6)rbCheck(L,t,'tws',n,t.city,-1,'',-(a+2))}else delete B.ws[a]}
    if(g.h===L.user||g.a===L.user)rbH2H(L,g)}
  rbSeasonScan(L,false);rbMilestones(L,false);rbFlush(L);RB_UG=null;
}
/* season and career totals so far, every team (at the end of the season your players' careers were already folded by 04d careerAdd) */
function rbSeasonScan(L,fin){
  for(const t of L.teams){const bs={},bc={},fold=fin&&t.id===L.user;
    for(const p of t.roster){const s=p.ss;if(!s||!s.gp)continue;const c=p.cs;
      for(const k of RB_ST){const sv=rbStatOf(s,k),cv=rbStatOf(c,k)+(fold?0:sv);if(sv>0&&(!bs[k]||sv>bs[k][0]))bs[k]=[sv,p];if(cv>0&&(!bc[k]||cv>bc[k][0]))bc[k]=[cv,p]}}
    for(const k in bs){const [v,p]=bs[k];rbCheck(L,t,'s'+k,v,fullName(p),-1,p.pos,p.id)}
    for(const k in bc){const [v,p]=bc[k];rbCheck(L,t,'c'+k,v,fullName(p),-1,p.pos,p.id)}
    if(t.rec){rbCheck(L,t,'tsp',t.rec.pf,t.city,-1,'',-(t.id+2));rbCheck(L,t,'tsw',t.rec.w,t.city,-1,'',-(t.id+2))}}
}
function rbMilestones(L,silent){const B=L.rb,u=L.teams[L.user],fold=L.phase==='offseason';
  for(const p of u.roster){const s=p.ss||{},c=p.cs||{};
    for(const k in RB_MS){const v=s[k]||0;for(const th of RB_MS[k]){if(v<th)break;const key=p.id+':'+k+':'+th;if(B.ms.includes(key))continue;B.ms.push(key);if(!silent)RB_NEWS.push({p:1,t:`Milestone: ${fullName(p)} reaches ${rbFmt(th)} ${RB_SAY[k]} this season.`})}}
    for(const k in RB_MC){const v=(c[k]||0)+(fold?0:s[k]||0);for(const th of RB_MC[k]){if(v<th)break;const key=p.id+':'+k+':'+th;if(B.mc.includes(key))continue;B.mc.push(key);if(!silent)RB_NEWS.push({p:2,t:`Milestone: ${fullName(p)} passes ${rbFmt(th)} career ${RB_SAY[k]}.`})}}}}
/* the week's records and milestones → news: yours, your conference's and your division's, biggest first, four at most */
function rbFlush(L){const u=L.teams[L.user],uc=rbConfKey(L,u),ud='n'+rbDiv(u),ev=RB_EVQ.splice(0),rank=e=>e.lvl==='n'?3:e.lvl==='c'?2:1;
  const best=new Map();for(const e of ev){const id=e.tid+':'+e.k+':'+e.pid,o=best.get(id);if(!o||rank(e)>rank(o))best.set(id,e)}
  RB_LAST=[...best.values()].filter(e=>e.tid===L.user).sort((a,b)=>rank(b)-rank(a));
  const W={c:3,s:2,g:1,t:1},pr=e=>rank(e)*10+(W[e.k[0]]||1)+(e.tid===L.user?5:0);
  const items=[...best.values()].filter(e=>e.lvl==='n'?e.sk===ud:e.lvl==='c'?e.sk==='c'+uc:e.tid===L.user).sort((a,b)=>pr(b)-pr(a)).slice(0,3).map(e=>({t:rbEvText(L,e),good:e.tid===L.user,rb:1}));
  const ms=RB_NEWS.splice(0).sort((a,b)=>b.p-a.p).slice(0,Math.max(0,4-items.length)).map(x=>({t:x.t,good:true,rb:1}));
  for(const n of [...items,...ms].reverse())L.news.unshift(n)}
function rbEvText(L,e){const t=L.teams[e.tid],o=L.teams[e.oid],st=e.k.slice(1),lv=e.lvl==='s'?(e.tid===L.user?'School':t.city):e.sk.slice(1);
  const old=e.prev.pre?`old mark ${rbFmt(e.prev.v)}, pre-dynasty`:`old mark ${rbFmt(e.prev.v)}, ${e.prev.who} ${e.prev.s}`,vs=o?` vs ${o.city}`:'';
  if(e.k[0]==='t')return `${lv} record: ${{tpt:`${t.city} scores ${e.v} points${vs}`,tmg:`${t.city} wins by ${e.v}${vs}`,tsp:`${t.city} has scored ${rbFmt(e.v)} points this season`,tsw:`${t.city} wins ${e.v} games`,tws:`${t.city} wins ${e.v} straight`}[e.k]} (${old}).`;
  if(e.k[0]==='c'&&e.lvl==='s')return `${e.who} becomes ${t.city}’s career leader in ${RB_SAY[st]}: ${rbFmt(e.v)} (${old}).`;
  const what=st==='lr'||st==='lp'?`a ${e.v}${RB_SAY[st]}`:`${rbFmt(e.v)} ${e.k[0]==='c'?'career ':''}${RB_SAY[st]}${e.k[0]==='s'?' this season':''}`;
  return `${lv} record: ${e.who}${e.lvl!=='s'?` (${t.abbr||t.city})`:''}, ${what}${e.k[0]==='g'?vs:''} (${old}).`}
/* post-game card (05 gameOver): the marks your team set this week */
function rbPostTags(){const seen=new Set();return (RB_LAST||[]).filter(e=>{const k=e.k+e.pid;if(seen.has(k))return false;seen.add(k);return true}).slice(0,4)
  .map(e=>`<span class="tag gold">${esc(e.lvl==='s'?'School':e.sk.slice(1))} record · ${esc(rbLab(e.k))} ${rbFmt(e.v)}</span>`).join('')}

/* ---------- end of the season (03 startOffseason) ---------- */
function rbSeasonEnd(L){if(!rbEnsure(L))return;const B=L.rb;
  rbSeasonScan(L,true);rbFoldCPU(L);rbLeaders(L);rbLogSeason(L);rbCoaches(L);rbHofCoaches(L);rbFlush(L);
  B.ms=[];const ids=new Set(L.teams[L.user].roster.map(p=>String(p.id)));B.mc=B.mc.filter(k=>ids.has(k.split(':')[0]));RBK.L=null;
}
function rbFoldCPU(L){for(const t of L.teams){if(t.id===L.user)continue;for(const p of t.roster){const s=p.ss;if(!s||!s.gp)continue;
  const c=p.cs?{...p.cs}:{};let keep=false;for(const k in RB_KEEP){const v=(c[k]||0)+(s[k]||0);if(v)c[k]=v;if(v>=RB_KEEP[k])keep=true}if(keep)p.cs=c;else delete p.cs}}}
function rbLeaders(L){const u=L.teams[L.user],lb=L.rb.lb[L.user]||(L.rb.lb[L.user]={}),on=new Set(u.roster.map(p=>p.id));
  for(const k of RB_ST){const l=(lb[k]||[]).filter(e=>!on.has(e[0]));
    for(const p of u.roster){const v=rbStatOf(p.cs,k);if(v>0)l.push([p.id,fullName(p),p.pos,L.season-Math.max(1,p.cy||1)+1,L.season,v])}
    l.sort((a,b)=>b[5]-a[5]);if(l.length)lb[k]=l.slice(0,10);else delete lb[k]}}
function rbLogSeason(L){const B=L.rb,u=L.teams[L.user],a=(L.awards||[])[0]||{},fin=L.cfp&&L.cfp.final,ff=L.fcsp&&L.fcsp.final;
  const sc=g=>g&&g.hs!=null?`${Math.max(g.hs,g.as)}–${Math.min(g.hs,g.as)}`:'',lo=g=>g&&g.hs!=null?loser(g):null;
  const cc=[];L.confs.forEach((c,i)=>{if(c.ind)return;const ts=L.teams.filter(t=>t.conf===i);if(ts.length<2)return;let ch=ts.find(t=>t.cc);if(!ch)try{ch=confStandings(L,i)[0]}catch(e){}if(ch)cc.push([c.name,ch.id])});
  let cf=null;try{const st=confStandings(L,u.conf);cf=u.cc?1:(st.indexOf(u)+1||null)}catch(e){}
  const post=[];for(const w of L.weeks)for(const g of w.games)if(g.post&&g.hs!=null&&(g.h===L.user||g.a===L.user))post.push(g);
  const us=g=>g.h===L.user?g.hs:g.as,th=g=>g.h===L.user?g.as:g.hs,last=post.filter(g=>!g.ccg).pop(),cg=post.find(g=>g.ccg);
  B.sea=B.sea.filter(z=>z.s!==L.season);
  B.sea.push({s:L.season,nc:L.champ!=null?L.champ:null,ncr:lo(fin),ncs:sc(fin),fc:L.champF!=null?L.champF:null,fcr:lo(ff),fcs:sc(ff),cc,h:L.heisman?[L.heisman.name,L.heisman.team,L.heisman.pos]:null,
    aw:(a.tro||[]).map(x=>[x.n,x.name,x.team]),coy:a.coy!=null?a.coy:null,br:a.broyles?[a.broyles.name,a.broyles.team]:null,
    u:{t:L.user,cf,cn:confName(u.conf),cg:cg?(us(cg)>th(cg)?1:0):null,ps:last?`${last.tag||'Bowl game'} · ${us(last)>th(last)?'W':'L'} ${us(last)}–${th(last)}`:''}});
  B.sea=B.sea.slice(-60)}
function rbCoachSeed(t,c){const ten=Math.max(0,c.ten||0),yrs=ten+Math.max(0,Math.round(((c.age||50)-40-ten)/4)),wp=clamp(.3+.07*(t.prestige||3)+((c.r||3)-3)*.06+R(-.07,.07),.18,.86),g=Math.round(yrs*12.4),w=Math.round(g*wp);
  return [w,g-w,(t.prestige||0)>=4&&yrs>=5&&Math.random()<.08*yrs/5?1:0,Math.round(yrs*wp*wp*.45)]}
function rbCoachSeedAll(L){for(const t of L.teams){if(t.id===L.user)continue;const c=t.staff&&t.staff.hc;if(c&&!c.cr)c.cr=rbCoachSeed(t,c)}}
function rbCoaches(L){const B=L.rb,act=[];
  for(const t of L.teams){if(t.id===L.user)continue;const c=t.staff&&t.staff.hc;if(!c)continue;if(!c.cr)c.cr=rbCoachSeed(t,c);
    c.cr[0]+=t.rec.w;c.cr[1]+=t.rec.l;if(L.champ===t.id||L.champF===t.id)c.cr[2]++;if(t.cc)c.cr[3]++;act.push([c.name,t.id,c.cr[0],c.cr[1],c.cr[2],c.cr[3],0])}
  const names=new Set(act.map(x=>x[0])),gone=(B.cl||[]).filter(x=>!names.has(x[0])&&!x[7]).map(x=>{if(!x[6])x[6]=L.season;return x});
  B.cl=[...act,...gone].sort((a,b)=>b[2]-a[2]).slice(0,20)}
/* coaches for the Hall of Fame: your coordinators after they leave, and you at a school you left */
function rbHofCoaches(L){const B=L.rb,u=L.teams[L.user];
  if(L.staff)for(const r of ['oc','dc']){const c=L.staff[r];if(!c)continue;let s=B.stf&&B.stf[r];if(s&&s[0]!==c.name){rbHofCoach(L,s,r);s=null}
    if(!s)s=[c.name,L.season,0,0,u.id];s[2]+=u.rec.w;s[3]+=u.rec.l;(B.stf||(B.stf={}))[r]=s}
  const H=L.history,n=H.length;if(n>=2&&H[n-1].team!=null&&H[n-2].team!=null&&H[n-1].team!==H[n-2].team){const old=H[n-2].team,tn=H.filter(h=>h.team===old);
    const w=sum(tn.map(h=>h.w)),l=sum(tn.map(h=>h.l)),nt=tn.filter(h=>h.champ).length,cc=tn.filter(h=>h.cc).length;
    if(tn.length>=4&&(w/Math.max(1,w+l)>=.7||nt||cc>=2)){rbHofAdd(L,{n:L.coach.name||'Coach',pos:'HC',k:'c',role:'Head coach',s:L.season,y:tn.length,f:tn[0].season,line:`${w}–${l}${nt?` · ${nt} national title${nt>1?'s':''}`:''}${cc?` · ${cc} conference title${cc>1?'s':''}`:''}`,hon:[],sc:w+nt*20+cc*6,t:old});
      L.news.unshift({t:`You are inducted into the ${L.teams[old].city} Hall of Fame.`,good:true})}}}
function rbHofCoach(L,s,r){const [n,f,w,l,t]=s,y=Math.round((w+l)/12.5),br=(L.rb.sea||[]).filter(z=>z.br&&z.br[0]===n).length;
  if(y>=4&&(w/Math.max(1,w+l)>=.72||br)){rbHofAdd(L,{n,pos:r.toUpperCase(),k:'c',role:r==='oc'?'Offensive coordinator':'Defensive coordinator',s:L.season,y,f,line:`${w}–${l} on your staff${br?` · Broyles Award`:''}`,hon:br?['Broyles Award']:[],sc:w+br*10,t})}}
function rbHofAdd(L,e){(L.hof||(L.hof=[])).unshift(e);L.hof=L.hof.sort((a,b)=>b.s-a.s||b.sc-a.sc).slice(0,80);if(e.t===L.user)rbClass(L).n.push(e.n)}
function rbClass(L){const B=L.rb;if(!B.cls||B.cls.s!==L.season)B.cls={s:L.season,n:[]};return B.cls}
/* players (04d hofCheck → here, at departures): honours, production, years, and the school records he holds */
function rbHofCheck(L,p){if(!rbEnsure(L))return false;const hon=p.hon||[],w=h=>/Heisman/.test(h)?45:/All-American \(2nd\)/.test(h)?6:/All-American/.test(h)?12:/All-Conference/.test(h)?3:/POY/.test(h)?6:15;
  const st=L.rb.r['s'+L.user]||{},held=Object.keys(st).filter(k=>k[0]!=='t'&&st[k][6]===p.id).length;
  const sc=sum(hon.map(w))+(typeof awProd==='function'?awProd(p,p.cs||{}):0)/(p.pos==='OL'?1:4)+(p.cy||0)*2+(p.pos==='OL'?(p.cs&&p.cs.gp||0)*.4:0)+held*5;
  if(sc<46)return false;
  rbHofAdd(L,{n:fullName(p),pos:p.pos,s:L.season,y:p.cy||1,f:L.season-(p.cy||1)+1,line:typeof careerLine==='function'?careerLine(p):'',hon:hon.slice(-6),sc:Math.round(sc),t:L.user,num:p.num|0,id:p.id,k:'p'});
  return true}

/* ---------- retired numbers: chosen from your Hall of Famers; 02 assignNumbers never hands one out ---------- */
function retiredNums(t){const L=LG;const r=L&&L.rb&&L.rb.rn&&t&&L.teams&&L.teams[t.id]===t&&L.rb.rn[t.id];return r?r.map(x=>x[0]):[]}
function rbEligible(L){const ret=retiredNums(L.teams[L.user]);return (L.hof||[]).filter(h=>(h.t!=null?h.t:L.user)===L.user&&h.k!=='c'&&h.num>0&&!ret.includes(h.num))}
function rbRetire(L,i){const h=(L.hof||[])[i],u=L.teams[L.user];if(!h||!(h.num>0)||(h.t!=null?h.t:L.user)!==L.user||h.k==='c'||retiredNums(u).includes(h.num))return 'That number can’t be retired.';
  (L.rb.rn[L.user]||(L.rb.rn[L.user]=[])).push([h.num,h.n,h.pos,L.season]);
  const wore=u.roster.filter(p=>p.num===h.num);assignNumbers(u);
  L.news.unshift({t:`No. ${h.num} is retired in honor of ${h.n}.${wore.length?` ${wore.map(p=>`${fullName(p)} now wears No. ${p.num}`).join('; ')}.`:''}`,good:true});
  return `No. ${h.num} retired`}

/* ---------- in-game milestone graphics (the games you play) ---------- */
function rbLiveState(){if(!RB_LIVE||RB_LIVE.g!==S.game)RB_LIVE={g:S.game,n:0,done:{},plays:0,last:-9,long:{},pm:null};return RB_LIVE}
if(typeof onFx==='function'){
  onFx('dead',e=>{try{if(typeof S==='undefined'||!S.game||!LG||!LG.rb)return;const st=rbLiveState();
    if(!S.conv&&play&&!play.st&&(e.kind==='tackle'||e.kind==='oob'||e.kind==='td')&&typeof uOff==='function'&&uOff()&&e.p&&e.p.pl&&e.p.side==='o'){   /* scrimmage plays only (returns fire 'dead' from 05e too) */
      const gain=Math.round((e.kind==='td'?110:e.x)-S.los),pass=!!(play&&play.caught),k=pass?'lp':'lr',cur=st.long[k];
      if(gain>0&&(!cur||gain>cur.v))st.long[k]={v:gain,who:pass&&e.qb&&e.qb.pl&&e.qb.pl!==e.p.pl?`${e.qb.pl.last} to ${fullName(e.p.pl)}`:fullName(e.p.pl),pos:e.p.pl.pos,pid:e.p.pl.id}}
    queueMicrotask(rbLive)}catch(err){console.error(err)}});
  onFx('snap',()=>{const el=document.getElementById('rbAlert');if(el)el.classList.remove('on')});
}
function rbLive(){
  const L=LG;if(!L||!L.rb||typeof S==='undefined'||!S.game||S.phase==='over')return;const u=S.home;if(!u||u.id!==L.user)return;
  const st=rbLiveState();st.plays++;if(st.n>=3||st.plays-st.last<2||L.settings.gfx===false)return;
  if(!st.pm)st.pm=new Map(u.roster.map(p=>[p.id,p]));
  const cn=rbConfKey(L,u),sks=[['n','n'+rbDiv(u)],cn?['c','c'+cn]:null,['s','s'+u.id]].filter(Boolean),me='s'+u.id;let best=null;
  const cand=c=>{if(!st.done[c.key]&&(!best||c.pri>best.pri))best=c};
  const ids=new Set([...Object.keys(S.pst||{}),...Object.keys(S.dxp||{})]);
  for(const id of ids){const p=st.pm.get(+id);if(!p)continue;const s=(S.pst||{})[id],d=(S.dxp||{})[id];
    for(const k of RB_ST){const gv=k==='tkl'||k==='sck'||k==='dint'?(d&&d[k])||0:rbStatOf(s,k);if(!(gv>0))continue;
      for(const [lvl,sk] of sks){if(gv>rbRow(L,sk).c[RB_IX['g'+k]]){cand({key:p.id+'g'+k+lvl,pri:lvl==='n'?50:lvl==='c'?40:30,p,k,lvl,sk,kind:'g',v:gv,old:rbGet(L,sk,'g'+k)});break}}
      const s0=rbStatOf(p.ss,k),sv=s0+gv,sr=rbGet(L,me,'s'+k);if(sv>sr.v&&s0<=sr.v&&!(sr.pid===p.id&&sr.s===L.season))cand({key:p.id+'s'+k,pri:20,p,k,lvl:'s',kind:'s',v:sv,old:sr});
      const c0=rbStatOf(p.cs,k)+s0,cr=rbGet(L,me,'c'+k);if(c0+gv>cr.v&&c0<=cr.v&&cr.pid!==p.id)cand({key:p.id+'c'+k,pri:25,p,k,lvl:'s',kind:'c',v:c0+gv,old:cr});
      for(const th of RB_MS[k]||[])if(s0<th&&sv>=th)cand({key:p.id+'m'+k+th,pri:10,p,k,kind:'m',v:sv,th})}}
  if(!best)return;st.done[best.key]=1;st.n++;st.last=st.plays;
  if(typeof deadT!=='undefined')deadT=Math.max(deadT,4);   // hold the whistle so the graphic reads after the play card
  const a=rbAlertOf(L,u,best);setTimeout(()=>rbAlertShow(a,u),900);
}
function rbAlertOf(L,u,c){const lab=RB_LAB[c.k],say=RB_SAY[c.k],o=c.old,oldTxt=o?(o.pre?`${rbFmt(o.v)} · pre-dynasty`:`${rbFmt(o.v)} · ${o.who}, ${o.s}`):'';
  const scope=c.lvl==='n'?`${c.sk.slice(1)} record`:c.lvl==='c'?`${c.sk.slice(1)} record`:'School record';
  if(c.kind==='g')return {kick:scope,p:c.p,val:rbFmt(c.v),what:say+' today',sub:`Breaks the single-game mark (${oldTxt})`};
  if(c.kind==='s')return {kick:'School record',p:c.p,val:rbFmt(c.v),what:say+' this season',sub:`New single-season mark (${oldTxt})`};
  if(c.kind==='c')return {kick:'Career leader',p:c.p,val:rbFmt(c.v),what:'career '+say,sub:`Now ${u.city}’s all-time leader (${oldTxt})`};
  const yd=['py','ry','recy'].includes(c.k)&&c.th%1000===0;
  return {kick:yd?`${rbFmt(c.th)}-yard season`:'Season milestone',p:c.p,val:rbFmt(c.v),what:say+' this season',sub:yd?`${{py:'Passing',ry:'Rushing',recy:'Receiving'}[c.k]} milestone · ${rbFmt(c.th)} reached`:`${rbFmt(c.th)} ${say} reached`}}
function rbAlertShow(a,u){if(!LG||LG.settings.gfx===false)return;let el=document.getElementById('rbAlert');
  if(!el){el=document.createElement('div');el.id='rbAlert';el.setAttribute('role','status');const q=document.getElementById('qcard');(q&&q.parentNode||document.body).appendChild(el)}
  const r=document.getElementById('rcard');if(r)r.classList.remove('on');
  el.style.setProperty('--rc',u.c1);el.style.setProperty('--rk',inkOn(u.c1));
  el.innerHTML=`<div class="rba-k"><span class="rba-tag">${esc(a.kick)}</span><span class="rba-tm">${esc(u.abbr||u.city)}</span></div><div class="rba-m"><span class="rba-n">${a.p.num||''}</span><div class="rba-t"><b>${esc(fullName(a.p))}</b><span><em>${esc(a.val)}</em> ${esc(a.what)}</span></div></div><div class="rba-s">${esc(a.sub)}</div>`;
  el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(rbAlertShow.t);rbAlertShow.t=setTimeout(()=>el.classList.remove('on'),3300)}

/* ---------- screens: Program · History · Records · Hall of Fame ---------- */
const rbTm=id=>{const t=LG.teams[id];return t?esc(t.abbr||t.city):'—'};
const rbTmFull=id=>{const t=LG.teams[id];return t?`<span class="rb-tm">${badge(t,'sm')}<span>${esc(t.city)}</span></span>`:'—'};
const rbSeg=(id,cur,opts)=>`<div class="seg rb-seg" id="${id}">${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${v===cur}">${esc(l)}</button>`).join('')}</div>`;
function rbScopes(L){const u=L.teams[L.user],cn=rbConfKey(L,u);return [['s','s'+u.id,u.city,u.abbr||u.city],cn?['c','c'+cn,cn,cn]:null,['n','n'+rbDiv(u),rbDiv(u)+' (national)',rbDiv(u)]].filter(Boolean)}
function rbRecRow(L,k,r,sc){const tm=!r.pre&&L.teams[r.t],o=!r.pre&&r.o>=0&&L.teams[r.o],nw=!r.pre&&r.s===L.season;
  return `<div class="lrow rb-r${r.pre?' rb-pre':''}${!r.pre&&r.t===L.user?' me':''}"><span class="l"><span><em class="rb-cat">${esc(rbLab(k))}</em><br>${r.pre?'<b>Pre-dynasty mark</b>':`<b>${esc(r.who)}</b>${r.pos?` <small class="note">${esc(r.pos)}</small>`:''}${tm&&sc!=='s'?` <small class="note">· ${esc(tm.abbr||tm.city)}</small>`:''}`}
    <br><small class="note">${r.pre?`Set before ${L.rb.s0}`:`${r.s}${typeof cmMark==='function'?cmMark(r.s):''}${o?` · vs ${esc(o.city)}`:k[0]==='c'?' · career':k[0]==='s'||k==='tsp'||k==='tsw'?' · season':''}`}</small></span></span><span class="rb-v"><b>${rbFmt(r.v)}</b>${nw?'<span class="tag gold">New</span>':r.pre?'<span class="tag">Pre-dynasty</span>':''}</span></div>`}
function hubRecords(){const L=LG;rbEnsure(L);const sc=rbScopes(L),cur=sc.find(x=>x[0]===RB_UI.sc)||sc[0],g=RB_GRP.find(x=>x[0]===RB_UI.g)||RB_GRP[0];
  const ks=RB_CATS.filter(k=>k[0]===g[0]),set=Object.values(L.rb.r[cur[1]]||{}).filter(e=>e[3]===L.season).length;
  return `<div class="card rb-book"><div class="setrow"><div><div class="eyebrow">Record book</div><div class="h2">${esc(cur[2])} records</div></div>${set?`<span class="pill gold">${set} set in ${L.season}</span>`:''}</div>
    <div class="rb-segs">${rbSeg('rbScope',cur[0],sc.map(x=>[x[0],x[3]]))}${rbSeg('rbGrp',g[0],RB_GRP)}</div>
    <div class="list">${ks.map(k=>rbRecRow(L,k,rbGet(L,cur[1],k),cur[0])).join('')}</div>
    <p class="note">Pre-dynasty marks stand for the years before ${L.rb.s0}. Every game in the league can break a mark: games you play, sims and bowls.</p></div>${rbLeadersHTML(L)}`}
function rbLeadersHTML(L){const u=L.teams[L.user],k=RB_UI.lb,lb=((L.rb.lb[L.user]||{})[k])||[],fold=L.phase==='offseason',seen=new Set(),list=[];
  for(const p of u.roster){const v=rbStatOf(p.cs,k)+(fold?0:rbStatOf(p.ss,k));if(v>0){list.push({n:fullName(p),pos:p.pos,yrs:`${L.season-(p.cy||0)+(fold?1:0)}–`,v,cur:1,p});seen.add(p.id)}}
  for(const e of lb)if(!seen.has(e[0]))list.push({n:e[1],pos:e[2],yrs:`${e[3]}–${e[4]}`,v:e[5]});
  const base=rbRow(L,'s'+L.user).b[RB_IX['c'+k]],F=[1,.91,.84,.79,.75,.71,.68,.65,.62,.6];
  F.forEach((f,i)=>list.push({n:'Pre-dynasty',pre:1,v:Math.round(base*f*(i?1-.02*rbH(L.rb.sd+'lb'+k+i):1)),yrs:'before '+L.rb.s0}));
  list.sort((a,b)=>b.v-a.v);
  return `<div class="card"><div class="eyebrow">All-time leaders · career</div><div class="h2">${esc(u.city)} career leaders</div>
    <div class="chips scrollx" id="rbLb">${RB_ST.map(x=>`<button class="chipbtn" data-v="${x}" aria-pressed="${x===k}">${RB_LAB[x]}</button>`).join('')}</div>
    <div class="list">${list.slice(0,10).map((x,i)=>`<div class="lrow${x.pre?' rb-pre':''}${x.cur?' me':''}"><span class="l"><span class="num">${i+1}</span>${x.p?photoHTML(x.p,28,'xs',u):''}<span><b>${esc(x.n)}</b>${x.pos?` <small class="note">${esc(x.pos)}</small>`:''}<br><small class="note">${esc(x.yrs)}${x.cur?' · active':''}</small></span></span><b>${rbFmt(x.v)}</b></div>`).join('')}</div>
    <p class="note">Careers count every season at ${esc(u.city)} in this dynasty (transfers bring what was tracked before).</p></div>`}

function hubHistory(){const L=LG;rbEnsure(L);const v=RB_UI.h,V={seasons:rbHistSeasons,champs:rbHistChamps,coaches:rbHistCoaches,h2h:rbHistH2H,bowls:rbHistBowls};
  return `<div class="card rb-hh"><div class="eyebrow">Dynasty history · since ${L.rb.s0}</div><div class="h2">${esc(LG.name||'Dynasty')}</div>
    ${rbSeg('rbHist',v,[['seasons','Seasons'],['champs','Champions'],['coaches','Coaches'],['h2h','Head-to-head'],['bowls','Bowls']])}</div>${(V[v]||rbHistSeasons)(L)}`}
const rbSea=(L,s)=>(L.rb.sea||[]).find(z=>z.s===s)||{};
function rbHistSeasons(L){const H=(L.history||[]).slice().reverse();if(!H.length)return '<div class="card"><p class="note">Your seasons show up here when they end: record, rank, conference finish, postseason, champions and award winners.</p></div>';
  return `<div class="rb-seasons">${H.map(h=>{const z=rbSea(L,h.season),zu=z.u||{},tid=h.team!=null?h.team:L.user,t=L.teams[tid],cn=zu.cn||confName(t.conf);
    const conf=h.cc?`${cn} champions`:zu.cf?`${ordinal(zu.cf)} in ${cn}${zu.cg===0?' · lost title game':''}`:'';
    const post=zu.ps||(h.bowl?`${h.bowl.name} · ${h.bowl.won?'W':'L'}`:h.madePO?`CFP · #${h.seed} seed`:'No bowl');
    const heis=z.h?`${z.h[0]}${z.h[1]>=0?' ('+rbTm(z.h[1])+')':''}`:h.heisman||'—';
    const hon=[...(h.tro||[]),h.aa?`${h.aa} All-American${h.aa>1?'s':''}`:'',h.coy?'Coach of the Year':''].filter(Boolean),aw=z.aw||[];
    return `<div class="card rb-sea${h.champ?' gold':''}"><div class="rb-sy"><b>${h.season}</b>${badge(t,'sm')}</div><div class="rb-sb">
      <div class="rb-sl"><b>${h.w}–${h.l}</b>${h.rank?`<span class="tag gold">#${h.rank}</span>`:'<span class="tag">NR</span>'}${conf?`<span class="tag${h.cc?' gold':''}">${esc(conf)}</span>`:''}${h.champ?'<span class="tag gold">National champions</span>':''}${typeof cmFlag==='function'?cmFlag(h.season):''}</div>
      <div class="rb-sp">${esc(post)}${tid!==L.user?` · <small class="note">${esc(t.city)}</small>`:''}</div>
      <div class="rb-sm"><span>Champion <b>${z.nc!=null&&L.teams[z.nc]?esc(L.teams[z.nc].city):esc(h.champName||'—')}</b></span><span>Heisman <b>${esc(heis)}</b></span></div>
      ${hon.length?`<div class="tags">${hon.map(x=>`<span class="tag blue">${esc(x)}</span>`).join('')}</div>`:''}
      ${aw.length?`<details class="rb-aw"><summary>Award winners · ${aw.length}</summary><div class="rb-awl">${aw.map(([n,w,tm])=>`<span class="${tm===L.user?'me':''}"><em>${esc(n)}</em> ${esc(w)} <small class="note">${rbTm(tm)}</small></span>`).join('')}${z.coy!=null?`<span><em>Coach of the Year</em> ${rbTm(z.coy)}</span>`:''}</div></details>`:''}</div></div>`}).join('')}</div>`}
function rbHistChamps(L){const S=(L.rb.sea||[]).slice().reverse(),confs=[...new Set(S.flatMap(z=>(z.cc||[]).map(c=>c[0])))],u=L.teams[L.user];
  const cur=RB_UI.cc&&confs.includes(RB_UI.cc)?RB_UI.cc:confs.includes(confName(u.conf))?confName(u.conf):confs[0];
  const rows=S.filter(z=>(z.cc||[]).some(c=>c[0]===cur)).map(z=>[z.s,z.cc.find(c=>c[0]===cur)[1]]),cnt={};rows.forEach(([,id])=>cnt[id]=(cnt[id]||0)+1);
  const nat=S.map(z=>`<tr${z.nc===L.user?' class="me"':''}><td>${z.s}${typeof cmMark==='function'?cmMark(z.s):''}</td><td>${z.nc!=null?rbTmFull(z.nc):'—'}</td><td>${z.ncr!=null?rbTm(z.ncr):'—'}</td><td>${esc(z.ncs||'')}</td>${S.some(x=>x.fc!=null)?`<td>${z.fc!=null?rbTm(z.fc):'—'}</td>`:''}</tr>`).join('');
  return `<div class="card"><div class="h2">National champions</div>${S.length?`<div class="tw"><table class="rb-t"><thead><tr><th>Season</th><th>Champion</th><th>Runner-up</th><th>Final</th>${S.some(x=>x.fc!=null)?'<th>FCS</th>':''}</tr></thead><tbody>${nat}</tbody></table></div>`:'<p class="note">The first champion is crowned at the end of this season.</p>'}</div>
    <div class="card"><div class="h2">Conference champions</div>${confs.length?`<div class="chips scrollx" id="rbConf">${confs.map(c=>`<button class="chipbtn" data-v="${esc(c)}" aria-pressed="${c===cur}">${esc(c)}</button>`).join('')}</div>
    <div class="list">${rows.map(([s,id])=>`<div class="lrow${id===L.user?' me':''}"><span class="l"><span class="num">${s}</span>${rbTmFull(id)}</span><small class="note">${cnt[id]} title${cnt[id]>1?'s':''}</small></div>`).join('')}</div>`:'<p class="note">Conference champions are listed from the end of your first season.</p>'}</div>`}
function rbHistCoaches(L){const c=L.coach,ten=[];
  for(const h of L.history||[]){const t=h.team!=null?h.team:L.user;let x=ten[ten.length-1];if(!x||x.t!==t){x={t,a:h.season,b:h.season,w:0,l:0,nc:0,cc:0,bw:0,bl:0,po:0};ten.push(x)}x.b=h.season;x.w+=h.w;x.l+=h.l;if(h.champ)x.nc++;if(h.cc)x.cc++;if(h.bowl){if(h.bowl.won)x.bw++;else x.bl++}if(h.madePO)x.po++}
  const act=[];for(const t of L.teams){if(t.id===L.user)continue;const hc=t.staff&&t.staff.hc;if(hc&&hc.cr)act.push([hc.name,t.id,hc.cr[0],hc.cr[1],hc.cr[2],hc.cr[3],0])}
  const names=new Set(act.map(x=>x[0])),all=[...act,...(L.rb.cl||[]).filter(x=>x[6]&&!names.has(x[0])),[c.name||'You',L.user,c.w,c.l,c.natties,c.confs,0,1]].sort((a,b)=>b[2]-a[2]).slice(0,15);
  const pct=(w,l)=>w+l?(w/(w+l)).toFixed(3).replace(/^0/,''):'—';
  return `<div class="card"><div class="h2">Your coaching record</div><div class="kpis"><div><em>Record</em><b>${c.w}–${c.l}</b></div><div><em>Win pct</em><b>${pct(c.w,c.l)}</b></div><div><em>National titles</em><b>${c.natties}</b></div><div><em>Conference titles</em><b>${c.confs}</b></div><div><em>Bowl wins</em><b>${c.bowls}</b></div><div><em>Playoff trips</em><b>${c.playoffs}</b></div></div>
    ${ten.length?`<div class="tw"><table class="rb-t"><thead><tr><th>School</th><th>Years</th><th>W–L</th><th>Nat</th><th>Conf</th><th>Bowls</th></tr></thead><tbody>${ten.map(x=>`<tr><td>${rbTmFull(x.t)}</td><td>${x.a}${x.b>x.a?'–'+x.b:''}</td><td>${x.w}–${x.l}</td><td>${x.nc}</td><td>${x.cc}</td><td>${x.bw}–${x.bl}</td></tr>`).join('')}</tbody></table></div>`:''}</div>
    <div class="card"><div class="h2">Winningest head coaches</div><div class="tw"><table class="rb-t"><thead><tr><th>Coach</th><th>School</th><th>W–L</th><th>Pct</th><th>Nat</th><th>Conf</th></tr></thead><tbody>${all.map(x=>`<tr${x[7]?' class="me"':''}><td><b>${esc(x[0])}</b>${x[6]?` <small class="note">inactive since ${x[6]}</small>`:''}</td><td>${rbTm(x[1])}</td><td>${x[2]}–${x[3]}</td><td>${pct(x[2],x[3])}</td><td>${x[4]}</td><td>${x[5]}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Other head coaches' records include their seasons before ${L.rb.s0}.</p></div>`}
function rbHistH2H(L){const H=(L.rb.h2h||{})[L.user]||{},u=L.teams[L.user],rows=Object.keys(H).map(id=>({t:L.teams[+id],e:H[id]})).filter(x=>x.t).sort((a,b)=>(b.e[0]+b.e[1])-(a.e[0]+a.e[1])||b.e[2]-a.e[2]);
  const w=sum(rows.map(x=>x.e[0])),l=sum(rows.map(x=>x.e[1]));
  return `<div class="card"><div class="setrow"><div class="h2">Head-to-head · ${esc(u.city)}</div><span class="pill">${rows.length} opponents · ${w}–${l}</span></div>${rows.length?`<div class="tw"><table class="rb-t"><thead><tr><th>Opponent</th><th>W–L</th><th>Last</th><th>Streak</th></tr></thead><tbody>${rows.map(({t,e})=>`<tr${t.id===u.rival?' class="me"':''}><td>${rbTmFull(t.id)}${t.id===u.rival?' <span class="tag gold">Rival</span>':''}</td><td><b>${e[0]}–${e[1]}</b></td><td>${e[2]||'—'}${e[3]!=null?` · ${e[3]>e[4]?'W':'L'} ${e[3]}–${e[4]}`:''}</td><td>${e[5]?`<span class="tag ${e[5]>0?'ok':'hot'}">${e[5]>0?'W':'L'}${Math.abs(e[5])}</span>`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="note">Every opponent you face is tracked here.</p>'}</div>`}
function rbHistBowls(L){const B=((L.rb.bw||{})[L.user]||[]).slice().reverse(),cfp=B.filter(b=>/CFP|FCS Playoffs/.test(b[1])),bw=B.filter(b=>!/CFP|FCS Playoffs/.test(b[1]));
  const rec=l=>`${l.filter(b=>b[5]).length}–${l.filter(b=>!b[5]).length}`;
  return `<div class="card"><div class="setrow"><div class="h2">Bowl & playoff history</div><span class="pill">Bowls ${rec(bw)} · Playoff ${rec(cfp)}</span></div>${B.length?`<div class="list">${B.map(b=>`<div class="lrow${b[5]?' me':''}"><span class="l"><span class="num">${b[0]}</span><span><b>${esc(b[1])}</b><br><small class="note">${b[2]>=0?'vs '+esc((L.teams[b[2]]||{}).city||''):''}</small></span></span><span class="tag ${b[5]?'ok':'hot'}">${b[5]?'W':'L'}${b[3]!=null?` ${b[3]}–${b[4]}`:''}</span></div>`).join('')}</div>`:'<p class="note">Bowl games and playoff games are listed here with the score.</p>'}</div>`}

function rbHofCeremonyHTML(){const L=LG;if(!L||!L.rb)return '';const c=L.rb.cls;if(!c)return '';const u=L.teams[L.user],list=(L.hof||[]).filter(h=>h.s===c.s&&(h.t!=null?h.t:L.user)===L.user);if(!list.length)return '';
  return `<div class="card rb-cer" style="--c1:${u.c1};--c2:${u.c2};--ci:${inkOn(u.c1)}"><div class="rb-cer-h">${badge(u,'lg')}<div><div class="eyebrow">${esc(u.city)} Athletics Hall of Fame</div><div class="h2">Class of ${c.s+1}</div><small class="note">Induction ceremony · ${list.length} inductee${list.length>1?'s':''}</small></div></div>
    <div class="rb-plaques">${list.map(h=>`<div class="rb-plq"><span class="rb-plq-n">${h.k==='c'?esc(h.pos):h.num?h.num:esc(h.pos)}</span><div class="rb-plq-t"><b>${esc(h.n)}</b><small>${esc(h.k==='c'?h.role||'Coach':h.pos)} · ${h.f||h.s-(h.y||1)+1}–${h.s}</small><small class="note">${esc(h.line||'')}</small>${h.hon&&h.hon.length?`<div class="tags">${h.hon.slice(-3).map(x=>`<span class="tag gold">${esc(x)}</span>`).join('')}</div>`:''}</div></div>`).join('')}</div></div>`}
function hubHof(){const L=LG;rbEnsure(L);const u=T(L.user),H=(L.hof||[]).filter(h=>(h.t!=null?h.t:L.user)===L.user),rn=((L.rb.rn||{})[L.user]||[]).slice().sort((a,b)=>a[0]-b[0]),el=rbEligible(L);
  return `${rbHofCeremonyHTML()}<div class="card"><div class="setrow"><div><div class="eyebrow">Ring of honor</div><div class="h2">Retired numbers</div></div><button class="btn sm" id="rbRetire" ${el.length?'':'disabled'}>Retire a number${el.length?' · '+el.length+' eligible':''}</button></div>
    ${rn.length?`<div class="rb-ring">${rn.map(x=>`<div class="rb-jer" style="--c1:${u.c1};--c2:${u.c2};--ci:${inkOn(u.c1)}"><b>${x[0]}</b><span>${esc(x[1])}</span><small>${esc(x[2])} · retired ${x[3]}</small></div>`).join('')}</div>`:'<p class="note">No numbers retired yet. Hall of Famers become eligible; a retired number can never be worn again.</p>'}</div>
    <div class="card"><div class="setrow"><div class="h2">${esc(u.city)} Hall of Fame</div><span class="pill">${H.length} member${H.length===1?'':'s'}</span></div>${H.length?`<div class="list">${H.map(h=>`<div class="lrow"><span class="l"><span class="num">${h.k==='c'?esc(h.pos):h.num?h.num:esc(h.pos)}</span><span><b>${esc(h.n)}</b> <small class="note">${esc(h.k==='c'?h.role||'Coach':h.pos)} · class of ${h.s+1} · ${h.y||1} season${h.y===1?'':'s'}</small><br><small class="note">${esc(h.line||'')}${h.hon&&h.hon.length?' · '+esc(h.hon.slice(-3).join(', ')):''}</small></span></span>${h.num&&rn.some(x=>x[0]===h.num&&x[1]===h.n)?'<span class="tag gold">Retired</span>':''}</div>`).join('')}</div>`:'<p class="note">Players with great careers (big numbers, records, All-America teams, national awards) are inducted when they leave; so are long-serving coordinators and coaches.</p>'}</div>`}
function rbRetireModal(){const L=LG,u=T(L.user),el=rbEligible(L);
  openModal(`<div class="eyebrow">Ring of honor</div><div class="h2">Retire a number</div><p class="note">Choose a ${esc(u.city)} Hall of Famer. Once retired, the number is never worn again: anyone wearing it now switches.</p>
    <div class="list">${el.length?el.map(h=>`<div class="lrow"><span class="l"><span class="rb-jn" style="--c1:${u.c1};--ci:${inkOn(u.c1)}">${h.num}</span><span><b>${esc(h.n)}</b> <small class="note">${esc(h.pos)} · ${h.f||h.s}–${h.s}</small><br><small class="note">${esc(h.line||'')}</small></span></span><button class="btn sm" data-rbret="${L.hof.indexOf(h)}">Retire No. ${h.num}</button></div>`).join(''):'<p class="note">No eligible legends yet.</p>'}</div><button class="btn light wide" id="rbRetX">Done</button>`);
  on('rbRetX',closeModal);document.querySelectorAll('[data-rbret]').forEach(b=>b.onclick=()=>{const m=rbRetire(L,+b.dataset.rbret);closeModal();saveNow();rerender();toast(m)})}

/* Program: the trophy and award wall */
function rbWallHTML(){const L=LG;if(!rbEnsure(L))return '';const me=L.user,u=L.teams[me],H=(L.history||[]).filter(h=>(h.team!=null?h.team:me)===me),bw=((L.rb.bw||{})[me]||[]),sea=L.rb.sea||[];
  const heis=sea.filter(z=>z.h&&z.h[1]===me),aw=sea.flatMap(z=>(z.aw||[]).filter(a=>a[2]===me).map(a=>[z.s,a[0],a[1]])),aa=sum(H.map(h=>h.aa||0)),hof=(L.hof||[]).filter(h=>(h.t!=null?h.t:me)===me).length,rn=((L.rb.rn||{})[me]||[]).length;
  const st=L.rb.r['s'+me]||{},recs=Object.keys(st).length,bwin=bw.filter(b=>b[5]&&!/CFP|FCS Playoffs/.test(b[1])).length;
  const tiles=[['National titles',H.filter(h=>h.champ).length],['Conference titles',H.filter(h=>h.cc).length],['Playoff trips',H.filter(h=>h.madePO).length],['Bowl wins',bwin],['Heisman winners',heis.length],['National awards',aw.length],['All-Americans',aa],['Hall of Famers',hof],['Retired numbers',rn],['School records',recs]];
  const shelf=[...H.filter(h=>h.champ).map(h=>[h.season,'National champions','gold']),...H.filter(h=>h.cc).map(h=>[h.season,(rbSea(L,h.season).u||{}).cn?rbSea(L,h.season).u.cn+' champions':'Conference champions','gold']),
    ...heis.map(z=>[z.s,'Heisman · '+z.h[0],'gold']),...aw.map(([s,n,w])=>[s,n+' · '+w,'blue']),...bw.filter(b=>b[5]).map(b=>[b[0],/CFP|FCS Playoffs/.test(b[1])?b[1].replace(/ · #\d+ vs #\d+$/,'')+' win':b[1],''])].sort((a,b)=>b[0]-a[0]).slice(0,12);
  return `<div class="card rb-wall"><div class="setrow"><div><div class="eyebrow">Trophy & award wall</div><div class="h2">${esc(u.city)} since ${L.rb.s0}</div></div><div class="rb-go"><button class="btn sm ghost" data-rbgo="history">History</button><button class="btn sm ghost" data-rbgo="records">Records</button><button class="btn sm ghost" data-rbgo="hof">Hall of Fame</button></div></div>
    <div class="rb-tiles">${tiles.map(([l,v])=>`<div class="${v?'won':''}"><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    ${shelf.length?`<div class="rb-shelf">${shelf.map(([s,n,c])=>`<span class="rb-tro ${c}"><em>${s}</em>${esc(n)}</span>`).join('')}</div>`:'<p class="note">Titles, bowl wins, Heismans and national awards fill this wall as you win them.</p>'}</div>`}
/* Stats tab: what your players are chasing */
function rbWatchHTML(){const L=LG;if(!rbEnsure(L))return '';const u=L.teams[L.user],me='s'+u.id,w=[];
  for(const p of u.roster)for(const k of ['py','ry','recy','ptd','sck','tkl']){const v=rbStatOf(p.ss,k),r=rbGet(L,me,'s'+k);if(v>0&&v/r.v>=.55)w.push({p,k,v,r,f:v/r.v})}
  w.sort((a,b)=>b.f-a.f);const set=Object.entries(L.rb.r[me]||{}).filter(([,e])=>e[3]===L.season);
  return `<div class="card"><div class="setrow"><div class="h2">Record watch</div><button class="btn sm ghost" data-rbgo="records">Record book</button></div>
    ${set.length?`<div class="tags">${set.slice(0,6).map(([k,e])=>`<span class="tag gold">${esc(rbLab(k))} · ${rbFmt(e[0])} · ${esc(e[1])}</span>`).join('')}</div>`:''}
    <div class="list">${w.slice(0,4).map(x=>`<div class="lrow${x.f>1?' me':''}"><span class="l"><span class="num">${x.p.pos}</span><span><b>${esc(fullName(x.p))}</b><br><small class="note">${RB_LAB[x.k]} · school season mark ${rbFmt(x.r.v)}${x.r.pre?' (pre-dynasty)':' ('+esc(x.r.who)+')'}</small></span></span><b>${rbFmt(x.v)}</b></div>`).join('')||'<p class="note">Nobody is near a school season record yet.</p>'}</div></div>`}
function rbBind(){
  const seg=(id,f)=>{const e=document.getElementById(id);if(e)e.querySelectorAll('button').forEach(b=>b.onclick=()=>{f(b.dataset.v);rerender()})};
  seg('rbHist',v=>RB_UI.h=v);seg('rbScope',v=>RB_UI.sc=v);seg('rbGrp',v=>RB_UI.g=v);seg('rbLb',v=>RB_UI.lb=v);seg('rbConf',v=>RB_UI.cc=v);
  on('rbRetire',rbRetireModal);document.querySelectorAll('[data-rbgo]').forEach(b=>b.onclick=()=>{showHub(b.dataset.rbgo);$('#hubScroll').scrollTop=0});
}
