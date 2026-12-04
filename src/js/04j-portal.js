/* =========================================================
   04j · Transfer portal: two windows (winter Jan 2–16, 15 days; spring Apr 16–25, 10 days), entries with reasons
   (playing time, coaching change, NIL, closer to home, fresh start, morale), retention deals for your own players,
   a daily board (filters, ratings, stats, asking NIL, interest), official visits, NIL bidding wars with CPU schools
   (they counter when you lead; you counter back), commitments over days, withdrawals, and a portal wire.
   Tampering-free: nobody contacts a player before he is in the portal (the retention talks with your own players
   happen before CPU schools can see them), a retained or withdrawn player is off limits, and a commitment is final.
   State (L.off.tp, only during the offseason; a player stays on his school's roster until he commits elsewhere):
     {w 'w'|'s', day, len, vis, vmax, r0 [roster sizes at the start], e [entries], wire [{d,t,g,p,m}], res}
     entry {id, f from, y reason, a asking NIL ($K), s stars, d day posted, b [team, bid, team, bid...] CPU bids,
            u your offer, v visit (1 booked, 2 done), c team committed to (-1), k 0 open · 1 moved · 2 withdrew · 3 no school, x counters}
   L.plog keeps a one-line summary of each window (volumes, quality) for the record and the QA.
   ========================================================= */
const PORTAL_RULE='Two windows: winter (Jan 2–16, 15 days) and spring (Apr 16–25, 10 days). Tampering-free: nobody contacts a player until he is in the portal, a player you retain never enters, and commitments are final.';
const PT_WIN={w:{n:'Winter window',len:15,vis:4},s:{n:'Spring window',len:10,vis:2}};
const PT_WHY=['Playing time','Coaching change','NIL','Closer to home','Fresh start','Morale'];
let PORTAL_POS='All',PT_STAR=0,PT_SORT='st',PT_NEED=false,PT_SHOW=40;
const pStars=p=>{const o=ovr99(p);return o>=86?5:o>=79?4:o>=70?3:o>=60?2:1};
const PASK=[0,15,40,150,550,1600],PPOS={QB:1.9,RB:.8,WR:1,TE:.75,OL:1,DL:1.15,LB:.8,CB:.95,S:.75,K:.25};
function portalAsk(p,st){const s=p.ss||{};const prod=clamp((s.py||0)/3000+(s.ry||0)/1000+(s.recy||0)/900+(s.tkl||0)/80+(s.sck||0)/8+(s.dint||0)/4,0,1)*.5;return Math.max(5,Math.round(PASK[st]*(PPOS[p.pos]||1)*(1+prod)*R(.85,1.15)/5)*5)}
const startQ=(t,pos)=>{const s=starters(t,pos);return s.length>=STARTERS[pos]?ovr(s[s.length-1]):1};
const ptR5=v=>Math.max(5,Math.round(v/5)*5);
const ptBi=(e,id)=>{for(let i=0;i<e.b.length;i+=2)if(e.b[i]===id)return i;return -1};
function ptWire(tp,t,o){tp.wire.unshift(Object.assign({d:tp.day,t},o||{}));if(tp.wire.length>90)tp.wire.length=90}
function ptNews(L,t,good){L.news.unshift({t,good});if(L.news.length>40)L.news.length=40}
/* players in the portal, by id (they are still on a roster: their old school's, or the new one's once moved) */
function ptPlayers(L){const tp=L.off&&L.off.tp,m=new Map();if(!tp||!tp.e)return m;const ids=new Set(tp.e.map(e=>e.id));for(const t of L.teams)for(const p of t.roster)if(ids.has(p.id))m.set(p.id,p);return m}
const ptOpenIds=L=>{const tp=L.off&&L.off.tp;return new Set(tp&&tp.e?tp.e.filter(e=>e.k===0&&e.d<=tp.day).map(e=>e.id):[])};
function inPortal(p){const L=LG;if(!L||L.phase!=='offseason'||!L.off||!L.off.tp||!L.off.tp.e)return false;const e=L.off.tp.e.find(x=>x.id===p.id);return !!e&&e.k===0&&L.off.pw==='open'&&e.d<=L.off.tp.day}
function ptCtx(L){const tp=L.off.tp,open=new Set(tp.e.filter(e=>e.k===0).map(e=>e.id)),pw={},cnt={},sqc={},took={};
  for(const t of L.teams){pw[t.id]=teamPow(L,t);const c={n:0};for(const p of t.roster)if(!open.has(p.id)){c[p.pos]=(c[p.pos]||0)+1;c.n++}cnt[t.id]=c}
  for(const e of tp.e)if(e.k===1)took[e.c]=(took[e.c]||0)+1;
  return {open,pw,cnt,took,cap:id=>Math.round((3+pw[id]*8)*(tp.w==='s'?.5:1)),ids:L.teams.map(t=>t.id),sq:(t,pos)=>{const k=t.id+':'+pos;if(sqc[k]==null)sqc[k]=startQ(t,pos);return sqc[k]}}}
const ptRoster=L=>{const u=L.teams[L.user],tp=L.off&&L.off.tp,out=new Set(tp&&tp.e?tp.e.filter(e=>e.k===0&&e.f===L.user).map(e=>e.id):[]);return u.roster.filter(p=>!out.has(p.id)).length};
const ptPending=L=>{const tp=L.off&&L.off.tp;return tp&&tp.e?tp.e.filter(e=>e.k===0&&e.u>0&&e.f!==L.user).length:0};
function ptEntry(L,p,t,why,w){const st=pStars(p);return {id:p.id,f:t.id,y:why,a:portalAsk(p,st),s:st,d:Math.random()<.6?1:rint(2,w==='s'?3:5),b:[],u:0,v:0,c:-1,k:0,x:0}}

/* who enters: playing time, morale, NIL power, a coaching change, stars at programs that can't pay them; the spring
   window is smaller (players who lost the spring depth-chart battle) and nobody who moved in the winter re-enters */
function portalStart(L,w){
  w=w||'w';const o=L.off;if(o.pool&&!o.tp){ptUpgrade(L);return}if(o.tp&&o.tp.w===w&&o.tp.e)return;ensureCareer(L);
  const win=PT_WIN[w],sp=w==='s',tp=o.tp={w,day:0,len:win.len,vis:0,vmax:win.vis,r0:L.teams.map(t=>t.roster.length),e:[],wire:[]};o.risk=[];delete o.portalPool;
  const u=L.user;
  if(!(L.settings&&L.settings.portal===false))   /* 04l: commissioner rule, the portal is off (the window opens empty) */
  for(const t of L.teams){
    const pw=teamPow(L,t),ch=!sp&&t.newHC===L.season,user=t.id===u,g=t.rec.w+t.rec.l;
    const mor=user?(72-L.morale)/100*.3:g?(.5-t.rec.w/g)*.12:0,sq={},st=new Set();
    for(const pos of POS_ORDER){sq[pos]=startQ(t,pos);for(const p of starters(t,pos))st.add(p.id)}
    for(const p of t.roster){
      if((L.rtg&&p.id===L.rtg.pid)||p.isNew||(sp&&p.tr===L.season))continue;   /* Road to Glory: your player stays put */
      const s=st.has(p.id),o9=ovr99(p),pt=!s&&ovr(p)>=sq[p.pos]-.25,star=o9>=80&&pw<.45;
      let pe=(s?.017:.085)+(pt?.15:0)+(!s&&p.ss.gp<3?.06:0)+(star?.06:0)+mor+(p.yr>=4&&!s?.03:0);
      pe*=(ch?1.9:1)*(1.15-.3*pw)*(p.redshirt?.6:1)*(p.pos==='K'?.5:1)*(sp?(s?.1:.22):1);
      if(Math.random()<clamp(pe,0,.6)){
        const why=ch?1:star?2:pt||sp?0:mor>.06&&Math.random()<.5?5:Math.random()<.3?3:Math.random()<.5?0:4;
        if(user&&(s||o9>=68))o.risk.push({id:p.id,why:PT_WHY[why],y:why,ask:ptR5(portalAsk(p,pStars(p))*.7),keep:0});
        else tp.e.push(ptEntry(L,p,t,why,w));
      }
    }
  }
  o.pw='ret';if(!o.risk.length)portalOpen(L);
}
/* the window opens: players you didn't keep enter, day one is posted */
function portalOpen(L){
  const o=L.off;if(o.pool&&!o.tp)ptUpgrade(L);const tp=o.tp,u=L.teams[L.user];if(!tp)return;
  for(const r of o.risk||[]){if(r.keep)continue;const p=u.roster.find(x=>x.id===r.id);if(p&&!tp.e.some(e=>e.id===p.id))tp.e.push(Object.assign(ptEntry(L,p,u,r.y!=null?r.y:Math.max(0,PT_WHY.indexOf(r.why)),tp.w),{d:1}))}
  o.pw='open';tp.day=0;portalDay(L);
  const n1=tp.e.filter(e=>e.d===1).length,big=tp.e.filter(e=>e.d===1&&e.s>=4).length;
  const off=L.settings&&L.settings.portal===false;   /* 04l: the portal is off, so say so instead of '0 players entered' */
  ptNews(L,off?`The ${PT_WIN[tp.w].n.toLowerCase()} stays closed: the transfer portal is off in this dynasty's commissioner rules.`:`The ${PT_WIN[tp.w].n.toLowerCase()} opens: ${n1} players entered on day one${big?`, ${big} of them four- or five-star`:''}.`);
}
/* fit: level (players move up), playing time, home, your program's pull and a visit; money on top */
function ptFit(L,e,p,t,ctx){
  const lv=e.s/5,pw=ctx.pw[t.id],sq=ctx.sq(t,p.pos),o=ovr(p);let pt=o>=sq?16:o>=sq-.3?5:-12;if(e.y===0)pt*=1.6;
  let f=50+(pw-lv)*45+pt+(((p.id*31+t.id*17)>>>0)%11)*(e.y===3?2:.6)+(coachMod(t,'portal')-1);
  if(t.id===L.user)f+=((L.fan||60)-60)/5+(e.v===2?12+(e.id%7)+((L.fac&&L.fac.stadium)||1):0);
  if(t.id===e.f)f-=e.y===1?25:e.y===0?18:8;
  return f;
}
const ptMoney=(e,bid)=>38*(clamp(bid/e.a,0,2.5)-1)*(e.y===2?1.6:1);
/* every school bidding on him with its utility (CPU bids, your offer), best first */
function ptOffers(L,e,p,ctx){const out=[];for(let i=0;i<e.b.length;i+=2){const t=L.teams[e.b[i]];if(!t||e.b[i+1]<e.a*.6||(ctx.took[t.id]||0)>=ctx.cap(t.id))continue;   /* a school's portal class is full */out.push([t.id,ptFit(L,e,p,t,ctx)+ptMoney(e,e.b[i+1]),e.b[i+1]])}
  if(e.u>0)out.push([L.user,ptFit(L,e,p,L.teams[L.user],ctx)+ptMoney(e,e.u),e.u]);return out.sort((a,b)=>b[1]-a[1])}
/* CPU schools that need the position and are in his range make opening bids (rich programs pay more) */
function ptSuitors(L,e,p,ctx,add){
  const lv=e.s/5,want=add?1:[0,Math.random()<.5?1:0,1+(Math.random()<.4?1:0),2+(Math.random()<.5?1:0),3,4][e.s],sc=[],have=new Set(e.b.filter((x,i)=>i%2===0)),o=ovr(p);
  for(let k=0;k<50;k++){const id=pick(ctx.ids);if(id===e.f||id===L.user||have.has(id))continue;const t=L.teams[id],pw=ctx.pw[id];
    if(pw<lv*.75-.2||(pw>lv+.45&&Math.random()<.75))continue;
    const need=Math.max(0,POS_COUNTS[p.pos]+1-(ctx.cnt[id][p.pos]||0));if(!need||ctx.cnt[id].n>=ROSTER_CAP||o<ctx.sq(t,p.pos)-.4||(ctx.took[id]||0)>=ctx.cap(id))continue;   /* he has to help: at least a top backup */
    sc.push([id,pw+need*.08+(coachMod(t,'portal')-1)/50+R(0,.25)])}
  for(const id of [...new Map(sc.sort((a,b)=>b[1]-a[1])).keys()].slice(0,want))e.b.push(id,ptR5(e.a*clamp(.7+.6*ctx.pw[id]+R(-.12,.12),.55,1.45)));
}
/* one day of the window */
function portalDay(L){
  const o=L.off,tp=o.tp;if(!tp||o.pw!=='open')return;tp.day++;const day=tp.day,last=day>=tp.len,P=ptPlayers(L),ctx=ptCtx(L),u=L.teams[L.user],nm=e=>{const p=P.get(e.id);return p?fullName(p):'?'};
  let shown=0;
  for(const e of tp.e){if(e.k!==0)continue;const p=P.get(e.id);if(!p){e.k=3;continue}
    if(e.d===day){ptSuitors(L,e,p,ctx);if(e.f===L.user)ptWire(tp,`${nm(e)} (${p.pos}) enters the portal from your program: ${PT_WHY[e.y].toLowerCase()}.`,{p:e.id,m:1});
      else if(e.s>=4&&shown++<6)ptWire(tp,`${e.s}★ ${p.pos} ${nm(e)} enters from ${L.teams[e.f].city} (${PT_WHY[e.y].toLowerCase()}).`,{p:e.id})}
    else if(e.d<day&&e.b.length<4&&Math.random()<.12)ptSuitors(L,e,p,ctx,1);
    if(e.v===1&&e.hold===day){e.v=2;ptWire(tp,`${nm(e)} takes an official visit to ${u.city}.`,{p:e.id,m:1,g:1})}
  }
  /* bidding wars: when you lead, a CPU bidder may counter (up to three times per player) */
  for(const e of tp.e){if(e.k!==0||!(e.u>0)||e.d>=day||e.x>=3)continue;const p=P.get(e.id);if(!p)continue;const of=ptOffers(L,e,p,ctx);if(!of.length||of[0][0]!==L.user)continue;
    const mine=of[0][1];for(const [id,U] of of.slice(1)){const t=L.teams[id],pw=ctx.pw[id],bi=ptBi(e,id);if(bi<0)continue;const fit=U-ptMoney(e,e.b[bi+1]),max=e.a*(1.4+1.1*pw);
      const need=ptR5(e.a*(1+(mine+R(1,5)-fit)/(38*(e.y===2?1.6:1))));if(need>max||need>e.a*2.5||Math.random()>.55+.3*pw-(e.s<=2?.2:0))continue;
      e.b[bi+1]=need;e.x++;ptWire(tp,`Bidding war: ${t.city} counters for ${nm(e)} at ${money(need)} (your offer: ${money(e.u)}).`,{p:e.id,m:1});break}}
  /* commitments (a player waits for a booked visit) and withdrawals */
  for(const e of tp.e){if(e.k!==0||e.d>=day)continue;const p=P.get(e.id);if(!p)continue;if(e.hold>=day&&!last)continue;
    const of=ptOffers(L,e,p,ctx);
    if(!of.length){if(!last&&day-e.d>=5&&Math.random()<.03){e.k=2;e.c=e.f;if(e.f===L.user||e.s>=4)ptWire(tp,`${nm(e)} withdraws from the portal and returns to ${L.teams[e.f].city}.`,{p:e.id,m:e.f===L.user?1:0})}continue}
    const age=day-e.d,pc=last?1:clamp(.06+.035*age+(e.s<=2?.04:0)-(e.s>=4?.02:0)+(e.v===2?.08:0),.03,.6);
    if(Math.random()<pc)ptCommit(L,e,p,of[0][0],ctx,P)}
  if(last)portalClose(L,P,ctx);
}
function ptCommit(L,e,p,tid,ctx,P){
  const tp=L.off.tp,from=L.teams[e.f],to=L.teams[tid],me=L.user;
  if(tid===me&&ptRoster(L)>=ROSTER_CAP){const i=e.b.length?0:-1;tid=i<0?e.f:e.b[0]}
  if(e.u>0&&tid!==me){L.nil+=e.u;if(L.budget)L.budget.portal-=e.u;ptWire(tp,`${fullName(p)} picks ${L.teams[tid].city} over you. Your ${money(e.u)} comes back.`,{p:e.id,m:1});e.u=0}
  e.c=tid;e.cd=tp.day;
  if(tid===e.f){e.k=2;if(tid===me&&e.u)p.nil=e.u;return}
  e.k=1;const dest=L.teams[tid];from.roster=from.roster.filter(x=>x!==p);dest.roster.push(p);
  if(from.dco)for(const pos in from.dco)from.dco[pos]=from.dco[pos].filter(id=>id!==p.id);
  p.num=0;p.redshirt=false;p.tr=L.season;delete p.nil;if(tid===me&&e.u)p.nil=e.u;
  if(ctx){ctx.cnt[tid][p.pos]=(ctx.cnt[tid][p.pos]||0)+1;ctx.cnt[tid].n++;ctx.took[tid]=(ctx.took[tid]||0)+1}
  const bi=ptBi(e,tid),bid=bi>=0?e.b[bi+1]:tid===me?e.u:0;
  if(tid===me){ptWire(tp,`${fullName(p)} (${p.pos}) commits to you${e.u?' for '+money(e.u):''}!`,{p:e.id,m:1,g:1});ptNews(L,`Portal: ${e.s}★ ${p.pos} ${fullName(p)} commits to ${dest.city} from ${from.city}.`,true)}
  else if(e.f===me){ptWire(tp,`${fullName(p)} (${p.pos}) leaves for ${dest.city}.`,{p:e.id,m:1});ptNews(L,`Portal: ${fullName(p)} (${p.pos}) transfers from ${from.city} to ${dest.city}.`)}
  else if(e.s>=4||bid>=1000){ptWire(tp,`${e.s}★ ${p.pos} ${fullName(p)} commits to ${dest.city}${bid?' ('+money(bid)+' NIL)':''}, from ${from.city}.`,{p:e.id});if(e.s>=5)ptNews(L,`Portal: 5★ ${p.pos} ${fullName(p)} commits to ${dest.city} from ${from.city}.`)}
}
/* the window closes: unplaced players find a lower-level school by need, or none */
function portalClose(L,P,ctx){
  const o=L.off,tp=o.tp,res={w:tp.w,n:0,moved:0,un:0,back:0,mine:[],lost:[],top:[]};P=P||ptPlayers(L);ctx=ctx||ptCtx(L);
  const fits=(t,p,e,lim)=>t.id!==L.user&&t.id!==e.f&&ctx.cnt[t.id].n<ROSTER_CAP&&(ctx.cnt[t.id][p.pos]||0)<POS_COUNTS[p.pos]+lim&&(ctx.took[t.id]||0)<ctx.cap(t.id)+1;
  for(const e of tp.e.filter(e=>e.k===0).sort((a,b)=>b.s-a.s)){const p=P.get(e.id);if(!p){e.k=3;continue}
    if(Math.random()<[0,.65,.45,.2,.06,0][e.s]){ptGone(L,e,p);continue}
    let dest=null;for(let k=0;k<15&&!dest;k++){const t=pick(L.teams);if(fits(t,p,e,0)&&ctx.pw[t.id]<=e.s/5+.15&&ovr(p)>=ctx.sq(t,p.pos)-.3)dest=t}
    if(dest)ptCommit(L,e,p,dest.id,ctx,P);else ptGone(L,e,p)}
  const touched=new Set(),out={},inn={};
  for(const e of tp.e){res.n++;const p=P.get(e.id);if(e.k===1){res.moved++;touched.add(e.f);touched.add(e.c);inn[e.c]=(inn[e.c]||0)+1;out[e.f]=(out[e.f]||0)+1}else if(e.k===2)res.back++;else{res.un++;out[e.f]=(out[e.f]||0)+1}
    if(e.o)res.mine.push({name:p?fullName(p):'?',pos:p?p.pos:'',st:e.s,ok:e.c===L.user&&e.k!==3,ask:e.o,from:e.f});
    if(e.f===L.user&&e.k!==2)res.lost.push({name:p?fullName(p):'?',pos:p?p.pos:'',st:e.s,to:e.k===1?e.c:null})}
  res.top=tp.e.filter(e=>e.k===1&&e.s>=4).sort((a,b)=>b.s-a.s).slice(0,10).map(e=>{const p=P.get(e.id);return {name:p?fullName(p):'?',pos:p?p.pos:'',st:e.s,from:e.f,to:e.c}});
  for(const id of touched){const t=L.teams[id];if(!t)continue;assignNumbers(t);if(id!==L.user)t.dco=null}invalidate();
  /* volumes for the record: FBS rosters touched (left + arrived over the roster at the start), quality by stars */
  const fbs=L.teams.filter(t=>t.div!=='FCS');let tsum=0;for(const t of fbs)tsum+=((out[t.id]||0)+(inn[t.id]||0))/Math.max(1,tp.r0[t.id]||t.roster.length);
  const stE=[0,0,0,0,0],stM=[0,0,0,0,0];for(const e of tp.e){stE[e.s-1]++;if(e.k===1)stM[e.s-1]++}
  const fbsE=tp.e.filter(e=>L.teams[e.f]&&L.teams[e.f].div!=='FCS').length,fbsN=fbs.reduce((s,t)=>s+(tp.r0[t.id]||0),0);
  (L.plog||(L.plog=[])).push({s:L.season,w:tp.w,n:res.n,moved:res.moved,un:res.un,back:res.back,touch:Math.round(tsum/Math.max(1,fbs.length)*1000)/1000,fbsE,fbsN,stE,stM});L.plog=L.plog.slice(-8);
  const got=res.mine.filter(x=>x.ok).length;
  if(!(L.settings&&L.settings.portal===false))ptNews(L,`Transfer portal (${PT_WIN[tp.w].n.toLowerCase()}) closes: ${res.n} players entered, ${res.moved} found new schools. You signed ${got} and lost ${res.lost.length}.`,got>=res.lost.length);
  o.tp={w:tp.w,day:tp.day,len:tp.len,vis:tp.vis,vmax:tp.vmax,res,wire:tp.wire.slice(0,14)};o.pres=res;o.pw='done';
}
function ptGone(L,e,p){e.k=3;const t=L.teams[e.f];if(t){t.roster=t.roster.filter(x=>x!==p);if(t.dco)for(const pos in t.dco)t.dco[pos]=t.dco[pos].filter(id=>id!==p.id)}
  if(e.u>0){L.nil+=e.u;if(L.budget)L.budget.portal-=e.u;e.u=0}}
/* sim to the close */
function portalResolve(L){const o=L.off;if(o.pool&&!o.tp)ptUpgrade(L);if(o.pw==='ret')portalOpen(L);let n=0;while(o.pw==='open'&&n++<40)portalDay(L)}
/* your offer: his asking price (or a counter), paid from the NIL budget now and refunded if he picks another school */
function portalOffer(L,e,amt){
  const tp=L.off.tp;if(!e||e.k!==0)return 'He has already decided';
  if(amt===0){if(e.u){L.nil+=e.u;if(L.budget)L.budget.portal-=e.u;e.u=0}return null}
  amt=ptR5(amt||Math.max(e.a,e.u||0));const add=amt-(e.u||0);if(add<=0)return null;
  if(L.nil<add)return 'Not enough NIL budget';
  if(!e.u&&e.f!==L.user&&ptRoster(L)+ptPending(L)>=ROSTER_CAP)return 'No roster spots left';
  spendNIL(L,'portal',add);const was=e.u;e.u=amt;e.o=amt;const p=ptPlayers(L).get(e.id);
  ptWire(tp,was?`You counter for ${p?fullName(p):'him'}: ${money(amt)}.`:`You offer ${p?fullName(p):'him'} ${money(amt)}.`,{p:e.id,m:1});return null}
function portalVisit(L,e){const tp=L.off.tp;if(!e||e.k!==0)return 'He has already decided';if(e.v)return 'Already booked';if(tp.vis>=tp.vmax)return 'No official visits left';
  e.v=1;e.hold=tp.day+1;tp.vis++;return null}
/* what it takes to lead: the offer that puts you ahead of the best CPU bid */
function ptBeat(L,e,p,ctx){const of=ptOffers(L,e,p,ctx).filter(x=>x[0]!==L.user);const fit=ptFit(L,e,p,L.teams[L.user],ctx);if(!of.length)return Math.max(e.a,e.u||0);
  return ptR5(Math.max(e.a,(e.u||0)+5,e.a*(1+(of[0][1]+2-fit)/(38*(e.y===2?1.6:1)))))}
function ptOdds(L,e,p,ctx){const of=ptOffers(L,e,p,ctx);const fit=ptFit(L,e,p,L.teams[L.user],ctx),mine=fit+ptMoney(e,e.u>0?e.u:e.a),best=of.filter(x=>x[0]!==L.user)[0];
  return Math.round(100/(1+Math.exp(-(mine-(best?best[1]:40))/6)))}
/* an older save in the middle of the old one-screen portal: players go back to their schools' rosters as entries */
function ptUpgrade(L){const o=L.off;if(!o||!o.pool||o.tp)return;const tp=o.tp={w:'w',day:0,len:15,vis:0,vmax:4,r0:L.teams.map(t=>t.roster.length),e:[],wire:[]};
  for(const x of o.pool){const t=L.teams[x.from];if(!t)continue;const p={...x};for(const k of ['from','why','st','ask','line','gp','off','su','to','signed'])delete p[k];
    if(!t.roster.some(q=>q.id===p.id))t.roster.push(p);if(x.off){L.nil+=x.off;if(L.budget)L.budget.portal-=x.off}
    tp.e.push({id:p.id,f:t.id,y:Math.max(0,PT_WHY.indexOf(x.why)),a:x.ask||portalAsk(p,pStars(p)),s:x.st||pStars(p),d:1,b:[],u:0,v:0,c:-1,k:0,x:0})}
  delete o.pool;o.risk=o.risk||[];if(o.pw==='open'){tp.day=0;portalDay(L)}else o.pw='ret';
}

/* ---------- UI: the portal board (offseason stages 'portal' and 'spring') ---------- */
function ptStatus(L,e,p,ctx){
  if(e.k===1)return e.c===L.user?['Committed to you','ok']:[`Committed · ${L.teams[e.c].city}`,''];if(e.k===2)return ['Withdrew','blue'];if(e.k===3)return ['No school','blue'];
  if(e.v===1)return ['Visit tomorrow','gold'];
  if(e.u>0){const of=ptOffers(L,e,p,ctx);return of[0]&&of[0][0]===L.user?['Your offer leads','ok']:['Outbid','hot']}
  return null}
function ptRow(L,e,p,ctx,nm){
  const i=clamp(Math.round(ptFit(L,e,p,L.teams[L.user],ctx)),2,98),st=ptStatus(L,e,p,ctx),bids=e.b.length/2,top=bids?Math.max(...e.b.filter((x,j)=>j%2)):0,open=e.k===0,tp=L.off.tp;
  const btn=!open||e.f===L.user&&!e.u?'':e.u>0?(st&&st[0]==='Outbid'?`<button class="btn sm" data-pt="counter" data-id="${e.id}">Counter · ${money(ptBeat(L,e,p,ctx))}</button>`:`<button class="btn sm ghost" data-pt="wd" data-id="${e.id}">Withdraw</button>`):`<button class="btn sm" data-pt="offer" data-id="${e.id}" ${L.nil<e.a?'disabled':''}>Offer · ${money(e.a)}</button>`;
  return `<div class="rrow pt-row ${e.u>0?'sel':''}"><span class="num">${p.pos}</span><span class="meta"><b><button class="ptname" data-pt="view" data-id="${e.id}">${esc(fullName(p))}</button></b><small><span class="st-chip">${e.s}★</span> ${yrStr(p)} · ${nm(e.f)} · ${PT_WHY[e.y]}</small>
    <span class="attrs">${PATTR[p.pos].slice(0,4).map(k=>`<span>${attrShort(p.pos,k)} <span class="ovr">${a99(p[k])}</span></span>`).join('')}</span><small>${esc(p.ss&&p.ss.gp?statLine(p):'Did not play last season')}${p.ss&&p.ss.gp?` · ${p.ss.gp} games`:''}</small>
    <span class="pt-int"><span>Interest</span>${meterHTML(i)}<b>${i}</b></span><small class="note">${bids?`${bids} school${bids>1?'s':''} bidding · top ${money(top)}`:'No bids yet'}${st?` · <span class="tag ${st[1]}">${st[0]}</span>`:''}</small></span>
    <span class="btns pt-btns">${ovrTag(p)}<small class="pt-ask">Asks ${money(e.a)}</small>${btn}${open&&!e.v&&tp.vis<tp.vmax&&e.f!==L.user?`<button class="btn sm ghost" data-pt="visit" data-id="${e.id}">Visit</button>`:''}</span></div>`;
}
function portalHTML(prog){
  const L=LG,o=L.off;if(o.pool&&!o.tp)ptUpgrade(L);const tp=o.tp,u=T(L.user),nm=id=>esc(T(id)?T(id).city:'—');
  const win=PT_WIN[(tp&&tp.w)||'w'];
  const head=`<div class="card"><div class="setrow"><div class="h2">Transfer portal · ${win.n}</div><div class="pills"><span class="pill gold">${money(L.nil)} NIL</span>${o.pw==='open'?`<span class="pill">Day ${tp.day}/${tp.len}</span><span class="pill">${tp.vis}/${tp.vmax} visits</span>`:''}<span class="pill">Roster ${ptRoster(L)}/${ROSTER_CAP}</span></div></div><p class="note">${PORTAL_RULE}</p></div>`;
  if(o.pw==='ret')return prog+head+`<div class="card"><div class="h2">Retention · before the window opens</div><p class="note">These players are thinking about entering the portal. Pay a retention deal from your NIL budget to keep one; anyone you don't keep enters when the window opens (and you can still bid to bring him back). Other schools can't see them yet.</p>
    <div class="list">${o.risk.map((r,i)=>{const p=u.roster.find(x=>x.id===r.id);if(!p)return '';return `<div class="rrow ${r.keep?'sel':''}"><span class="num">${p.pos}</span><span class="meta"><b>${esc(fullName(p))} ${starStr(pStars(p))} <small>${yrStr(p)}</small></b><small>${esc(statLine(p))}</small><span class="tags"><span class="tag ${r.why==='Coaching change'?'hot':''}">${esc(r.why)}</span></span></span><span class="btns" style="flex-direction:column;gap:6px">${ovrTag(p)}${r.keep?'<span class="tag ok">Kept</span>':`<button class="btn sm" id="ret-${i}" ${L.nil<r.ask?'disabled':''}>Keep · ${money(r.ask)}</button>`}</span></div>`}).join('')}</div>
    <button class="btn wide" id="offNext">Open the portal window</button></div>`;
  if(o.pw==='open'){
    const P=ptPlayers(L),ctx=ptCtx(L),need=new Set(POS_ORDER.filter(pos=>(ctx.cnt[L.user][pos]||0)<POS_COUNTS[pos]));
    const vis=tp.e.filter(e=>e.d<=tp.day&&P.get(e.id));
    const mine=vis.filter(e=>e.f!==L.user&&(e.u>0||e.v||e.k===1&&e.c===L.user)),gone=vis.filter(e=>e.f===L.user);
    let list=vis.filter(e=>e.k===0&&e.f!==L.user&&(PORTAL_POS==='All'||P.get(e.id).pos===PORTAL_POS)&&(!PT_STAR||(PT_STAR===2?e.s<=2:e.s===PT_STAR))&&(!PT_NEED||need.has(P.get(e.id).pos)));
    const key={st:e=>-(e.s*100+ovr99(P.get(e.id))),ovr:e=>-ovr99(P.get(e.id)),int:e=>-ptFit(L,e,P.get(e.id),u,ctx),ask:e=>e.a}[PT_SORT]||(e=>-e.s);
    list.sort((a,b)=>key(a)-key(b));const total=list.length;list=list.slice(0,PT_SHOW);
    const seg=(id,cur,opts)=>`<div class="seg" id="${id}">${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join('')}</div>`;
    const openN=vis.filter(e=>e.k===0).length,moved=tp.e.filter(e=>e.k===1).length;
    return prog+head+`<div class="card"><div class="setrow"><div class="h2">Day ${tp.day} of ${tp.len} · ${openN} available</div><div class="btns"><button class="btn sm" id="ptDay">Next day</button><button class="btn sm ghost" id="ptDay5">+5 days</button></div></div>
      <p class="note">${moved} committed so far. Offer his asking NIL to make your pitch (refunded if he goes elsewhere). Schools that lose the lead can counter; so can you. An official visit raises his interest and he won't commit before it. Interest = level, playing time, fans, home, visit.</p></div>
      ${mine.length?`<div class="card"><div class="h2">Your board · ${mine.length}</div><div class="list">${mine.map(e=>ptRow(L,e,P.get(e.id),ctx,nm)).join('')}</div></div>`:''}
      <div class="card"><div class="chips scrollx" id="poChips">${['All',...POS_ORDER].map(p=>`<button class="chipbtn" data-v="${p}" aria-pressed="${PORTAL_POS===p}">${p}${p!=='All'&&need.has(p)?' •':''}</button>`).join('')}</div>
      <div class="setrow pt-filt">${seg('ptStar',PT_STAR,[[0,'All'],[5,'5★'],[4,'4★'],[3,'3★'],[2,'1–2★']])}${seg('ptSort',PT_SORT,[['st','Stars'],['ovr','OVR'],['int','Interest'],['ask','Ask']])}${seg('ptNeed',PT_NEED?1:0,[[0,'Everyone'],[1,'Needs •']])}</div>
      <div class="list" id="ptBoard">${list.map(e=>ptRow(L,e,P.get(e.id),ctx,nm)).join('')||'<p class="note">Nobody matches.</p>'}</div>
      ${total>list.length?`<button class="btn sm ghost wide" id="ptMore">Show more (${total-list.length})</button>`:''}</div>
      <div class="grid2"><div class="card"><div class="h2">Portal wire</div><div class="list pt-wire">${tp.wire.slice(0,14).map(w=>`<div class="lrow"><span><small class="note">Day ${w.d}</small> ${w.m?'<b>':''}${esc(w.t)}${w.m?'</b>':''}</span></div>`).join('')||'<p class="note">Quiet so far.</p>'}</div></div>
      <div class="card"><div class="h2">Left your program · ${gone.length}</div><div class="list">${gone.map(e=>{const p=P.get(e.id),st=ptStatus(L,e,p,ctx);return `<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span><button class="ptname" data-pt="view" data-id="${e.id}">${esc(fullName(p))}</button> <span class="st-chip">${e.s}★</span> <small class="note">${PT_WHY[e.y]}</small></span></span>${st?`<span class="tag ${st[1]}">${st[0]}</span>`:e.k===0?`<button class="btn sm ghost" data-pt="offer" data-id="${e.id}">Bring back · ${money(e.a)}</button>`:''}</div>`}).join('')||'<p class="note">Nobody left.</p>'}</div></div></div>
      <button class="btn wide" id="offNext">Sim to the close (day ${tp.len})</button>`;
  }
  const r=(tp&&tp.res)||o.pres||{n:0,moved:0,un:0,back:0,mine:[],lost:[],top:[]};
  return prog+head+`<div class="card hero"><div class="eyebrow">Portal results · ${win.n}</div><div class="h2">${r.mine.filter(x=>x.ok).length} signed · ${r.lost.length} lost</div><p class="note">${r.n} players entered, ${r.moved} transferred, ${r.back||0} withdrew, ${r.un} found no school.</p>
    <div class="list">${r.mine.map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)} ${starStr(x.st)} <small class="note">from ${nm(x.from)}</small></span></span><span class="tag ${x.ok?'ok':'hot'}">${x.ok?'Signed · '+money(x.ask):'Went elsewhere'}</span></div>`).join('')||'<p class="note">You made no portal offers.</p>'}</div></div>
    <div class="grid2"><div class="card"><div class="h2">Your departures</div><div class="list">${r.lost.map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)} ${starStr(x.st)}</span></span><small class="note">${x.to!=null?'→ '+nm(x.to):'unsigned'}</small></div>`).join('')||'<p class="note">Nobody left.</p>'}</div></div>
    <div class="card"><div class="h2">Biggest moves</div><div class="list">${r.top.map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)} ${starStr(x.st)}<br><small class="note">${nm(x.from)} → ${nm(x.to)}</small></span></span></div>`).join('')||'<p class="note">No four- or five-star moves.</p>'}</div></div></div>
    <button class="btn wide" id="offNext">${o.stage==='spring'?`Start the ${L.season+1} season`:'Continue to class review'}</button>`;
}
function ptAct(a,id){
  const L=LG,tp=L.off.tp;if(!tp||!tp.e)return;const e=tp.e.find(x=>x.id===id);if(!e)return;let m=null;
  if(a==='view')return openPortalPlayer(id);
  if(a==='offer')m=portalOffer(L,e);else if(a==='wd')m=portalOffer(L,e,0);else if(a==='visit')m=portalVisit(L,e);
  else if(a==='counter'){const p=ptPlayers(L).get(id);m=portalOffer(L,e,ptBeat(L,e,p,ptCtx(L)))}
  if(m)toast(m);saveNow();if(!$('#modal').hidden&&a!=='view')openPortalPlayer(id);else rerender()}
function bindPortal(){
  const L=LG,o=L.off,tp=o.tp;
  if(o.pw==='ret')o.risk.forEach((r,i)=>on('ret-'+i,()=>{if(L.nil<r.ask){toast('Not enough NIL');return}spendNIL(L,'ret',r.ask);r.keep=1;const p=T(L.user).roster.find(x=>x.id===r.id);if(p)p.nil=r.ask;L.morale=clamp(L.morale+1,0,100);saveNow();rerender()}));
  if(o.pw!=='open'||!tp)return;
  document.querySelectorAll('[data-pt]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();ptAct(b.dataset.pt,+b.dataset.id)});
  document.querySelectorAll('#poChips button').forEach(b=>b.onclick=()=>{PORTAL_POS=b.dataset.v;PT_SHOW=40;rerender()});
  const seg=(id,f)=>{const e=document.getElementById(id);if(e)e.querySelectorAll('button').forEach(b=>b.onclick=()=>{f(b.dataset.v);PT_SHOW=40;rerender()})};
  seg('ptStar',v=>PT_STAR=+v);seg('ptSort',v=>PT_SORT=v);seg('ptNeed',v=>PT_NEED=v==='1');
  on('ptMore',()=>{PT_SHOW+=40;rerender()});
  on('ptDay',()=>{portalDay(L);saveNow();rerender()});on('ptDay5',()=>{for(let i=0;i<5&&o.pw==='open';i++)portalDay(L);saveNow();if(o.pw==='open')rerender();else{showHub('home');$('#hubScroll').scrollTop=0}});
}
/* one player's page: ratings, stats, interest, every bid (the bidding war), your offer, visit, and his timeline */
function openPortalPlayer(id){
  const L=LG,tp=L.off&&L.off.tp;if(!tp||!tp.e)return;const e=tp.e.find(x=>x.id===id),P=ptPlayers(L),p=P.get(id);if(!e||!p)return;
  const ctx=ptCtx(L),u=T(L.user),of=ptOffers(L,e,p,ctx),fit=Math.round(ptFit(L,e,p,u,ctx)),st=ptStatus(L,e,p,ctx),open=e.k===0;
  const lead=of[0],odds=e.u>0?ptOdds(L,e,p,ctx):null,beat=open?ptBeat(L,e,p,ctx):0,sq=ctx.sq(u,p.pos);
  const pt=ovr(p)>=sq?'Would start for you':ovr(p)>=sq-.3?'Would compete to start':'Backup role for you';
  const bidRows=of.map(([tid,U,b],i)=>{const t=T(tid);return `<div class="lrow ${tid===L.user?'me':''}"><span class="l">${badge(t,'sm')}<span><b>${esc(t.city)}</b>${tid===L.user?' <small class="note">(you)</small>':''}<br><small class="note">Fit ${Math.round(U-ptMoney(e,b))}${t.id===e.f?' · his school':''}</small></span></span><span><b>${money(b)}</b> ${i===0&&open?'<span class="tag gold">Leader</span>':''}</span></div>`}).join('');
  const hist=[...(tp.wire||[])].filter(w=>w.p===id).reverse();
  openModal(`<div class="pl-hd">${photoHTML(p,72,'',T(e.f),true)}<div><div class="eyebrow">${POS_NAME[p.pos]} · ${yrStr(p)} · ${esc(T(e.f).city)} · ${PT_WHY[e.y]}</div><div class="h2" style="font-size:24px">${esc(fullName(p))} ${starStr(e.s)}</div></div></div>
    <div class="setrow"><span>Overall ${ovrTag(p)}</span><span class="pill gold">Asks ${money(e.a)}</span>${st?`<span class="tag ${st[1]}">${st[0]}</span>`:''}</div>
    <div class="pc-grid">${PATTR[p.pos].map(k=>`<span>${attrShort(p.pos,k)} <b>${a99(p[k])}</b></span>`).join('')}</div>
    <div class="kv"><span>Last season</span><b>${esc(p.ss&&p.ss.gp?statLine(p):'Did not play')}</b></div>
    <div class="kv"><span>Interest in ${esc(u.city)}</span><b>${clamp(fit,2,98)}</b></div>${meterHTML(clamp(fit,2,98))}<p class="note">${pt}${e.v===2?' · Official visit done':e.v===1?' · Visit tomorrow':''}.</p>
    <div class="eyebrow" id="ptBidHd">Bidding war</div><div class="list">${bidRows||'<p class="note">No offers yet.</p>'}</div>
    ${open?`<p class="note">${lead?`Leaning: <b>${esc(T(lead[0]).city)}</b>.`:'Waiting for offers.'}${odds!=null?` Your odds: ${odds}%.`:''} Utility = fit + money (his asking price is the baseline${e.y===2?'; NIL is why he entered, so money counts more':''}).</p>`:''}
    <div class="btns">${open?(e.u>0?(lead&&lead[0]!==L.user?`<button class="btn" data-pt="counter" data-id="${id}">Counter · ${money(beat)}</button>`:'')+`<button class="btn ghost" data-pt="wd" data-id="${id}">Withdraw offer</button>`:`<button class="btn" data-pt="offer" data-id="${id}" ${L.nil<e.a?'disabled':''}>Offer · ${money(e.a)}</button>${beat>e.a?`<button class="btn ghost" data-pt="counter" data-id="${id}">Offer to lead · ${money(beat)}</button>`:''}`):''}
      ${open&&!e.v&&e.f!==L.user?`<button class="btn ghost" data-pt="visit" data-id="${id}" ${tp.vis>=tp.vmax?'disabled':''}>Official visit (${tp.vmax-tp.vis} left)</button>`:''}</div>
    ${hist.length?`<div class="eyebrow" style="margin-top:8px">Timeline</div><div class="list">${hist.map(w=>`<div class="lrow"><span><small class="note">Day ${w.d}</small> ${esc(w.t)}</span></div>`).join('')}</div>`:''}
    <button class="btn light wide" id="ptX">Done</button>`);
  document.querySelectorAll('#modal [data-pt]').forEach(b=>b.onclick=()=>ptAct(b.dataset.pt,+b.dataset.id));
  on('ptX',()=>{closeModal();rerender()});
}
