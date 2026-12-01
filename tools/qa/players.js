/* Players (04i) and transfer portal (04j): sims two seasons through both portal windows and checks portal volumes and quality
   (FBS rosters touched per year, entry rate, stars, placement), a bidding war (CPU counters, NIL accounting), injury rates,
   lengths and season-enders, medical redshirts, the four-game redshirt rule at the year rollover, a position change
   (translation + learning period), progression ranges (development report), breakouts, team-strength drift, season stat
   leaders, and save round-trips (mid-window and in season). Optional outdir: portrait 390x844 + landscape 844x390 frames of the
   portal board, a bidding war, the Medical tab, the Training tab and the development report.
   NODE_PATH=$(npm root -g) node tools/qa/players.js [web/index.html] [outdir] [TEAM]                          */
const Q=require('./_boot'),fs=require('fs'),path=require('path');
const OUT=process.argv[3]||null;if(OUT)fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await Q.launch();const errs=[],bad=[];const p=await Q.newPage(b,844,390,errs);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);
await Q.startDynasty(p,process.argv[4]||'UGA');
const shot=async(name,prep)=>{if(!OUT)return;for(const [w,h,tag] of [[390,844,'portrait'],[844,390,'landscape']]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(250);if(prep)await p.evaluate(prep);await p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.classList.remove('show')});await p.waitForTimeout(450);await p.screenshot({path:path.join(OUT,`${name}-${tag}.png`)})}await p.setViewportSize({width:844,height:390});await p.waitForTimeout(150)};
/* hooks: the year rollover (redshirt rule), season end (injury counts), team strength at the start of each season */
await p.evaluate(()=>{window.__R={roll:[],inj:[],str:[],lead:[],bo:[],warn:[]};window.__BO={u:0,n:0};const pb=plBreakout;window.plBreakout=function(L,t,q,s,o){window.__BO.n++;if(t.id===L.user)window.__BO.u++;return pb(L,t,q,s,o)};
  const fbsOvr=()=>{const l=LG.teams.filter(t=>t.div!=='FCS').map(t=>tOvr99(teamOvr(t)));return Math.round(l.reduce((s,x)=>s+x,0)/l.length*10)/10};
  window.__R.str.push({s:LG.season,v:fbsOvr()});
  const sns=startNewSeason;window.startNewSeason=function(L){
    const pre=new Map();for(const t of L.teams)for(const q of t.roster)pre.set(q.id,{yr:q.yr,rs:!!q.rs,gp:q.ss.gp,red:!!q.redshirt,mrs:!!q.mrs,isNew:!!q.isNew});
    const camp=sns(L);let ok=0,v=[],red=0;
    for(const t of L.teams)for(const q of t.roster){const a=pre.get(q.id);if(!a||a.isNew)continue;
      const want=a.mrs?{yr:a.yr,rs:a.rs}:a.gp<=4&&!a.rs?{yr:a.yr,rs:true}:{yr:Math.min(4,a.yr+1),rs:a.rs};
      if(q.yr!==want.yr||!!q.rs!==want.rs)v.push(`${q.first} ${q.last} yr ${a.yr}->${q.yr} rs ${a.rs}->${q.rs} gp ${a.gp} mrs ${a.mrs}`);else ok++;if(a.red&&a.gp>4)red++}
    window.__R.roll.push({s:L.season,ok,viol:v.slice(0,5),nViol:v.length,redOver4:red});window.__R.str.push({s:L.season,v:fbsOvr()});return camp};
  const so=startOffseason;window.startOffseason=function(L){
    window.__R.inj.push(JSON.parse(JSON.stringify(injStats(L))));
    const all=[];for(const t of L.teams)if(t.div!=='FCS')for(const q of t.roster)all.push(q);const top=k=>Math.max(...all.map(q=>q.ss[k]||0));
    window.__R.lead.push({s:L.season,py:top('py'),ry:top('ry'),recy:top('recy'),sck:top('sck'),dint:top('dint'),tkl:top('tkl')});
    window.__R.bo.push({s:L.season,user:window.__BO.u,league:window.__BO.n,teams:L.teams.length});window.__BO={u:0,n:0};
    return so(L)};
});
/* one step of the dynasty (modals closed, offseason buttons, sims) */
const step=()=>p.evaluate(async()=>{
  const m=document.querySelector('#modal');if(m&&!m.hidden){const o=document.querySelector('#evo-0');if(o)o.click();const x=document.querySelector('#evX')||document.querySelector('#devX')||document.querySelector('#ptX');if(x)x.click();else closeModal();return 'modal'}
  if(LG.phase==='offseason'){const st=LG.off.stage;const stay=document.querySelector('#stayPut');if(stay){stay.click();return 'off:'+st}const nx=document.querySelector('#offNext');if(!nx)return 'stuck:'+st;nx.click();await new Promise(r=>setTimeout(r,5));return 'off:'+st}
  const b=document.querySelector('#simGame')||document.querySelector('#advWeek');if(!b)return 'stuck:'+LG.phase+LG.week;b.click();await new Promise(r=>setTimeout(r,3));return 'wk'});
const state=()=>p.evaluate(()=>({season:LG.season,week:LG.week,phase:LG.phase,stage:LG.off&&LG.off.stage,pw:LG.off&&LG.off.pw}));
const s0=(await state()).season;let shotMed=false,shotPortal=false,shotDev=false,warDone=false,midSave=false,inSave=false;
for(let n=0;n<2400;n++){
  const s=await state();
  if(s.season>=s0+2&&s.phase==='regular'&&s.week>=2)break;
  /* season one, mid-year: Medical tab (with injuries) and Training tab (a focus set), in-season save round-trip */
  if(!shotMed&&s.season===s0&&s.phase==='regular'&&s.week===7){shotMed=true;
    const r=await p.evaluate(()=>{const L=LG,u=T(L.user);L.tr=L.tr||{g:{},n:{},p:{},s:L.season,last:[]};trState(L).g.WR='hands';trState(L).g.DL='str';trState(L).g.QB='film';
      const wr=u.roster.find(q=>q.pos==='RB');if(wr)trState(L).p[wr.id]='spd';
      /* make sure the report shows every status: one questionable (play-through), one season-ender */
      const hl=u.roster.filter(q=>q.inj<=0&&!q.redshirt);const a=hl.find(q=>q.pos==='WR'),c=hl.find(q=>q.pos==='LB');
      if(a){a.inj=1;a.injWhy='Hamstring strain'}if(c){c.inj=seasonLeft(L);c.injWhy='Torn ACL'}
      /* save round-trip in season */
      const raw=pack(L),B=unpack(raw),f=t=>t.roster.map(q=>[q.id,q.pos,q.yr,q.inj,q.injWhy,q.mrs||0,q.lrn||0,q.ptr||0,Math.round(q.spd*10)].join()).join('|');
      const same=L.teams.every((t,i)=>f(t)===f(B.teams[i]))&&JSON.stringify(L.tr)===JSON.stringify(B.tr)&&JSON.stringify(L.injS)===JSON.stringify(B.injS);
      return {same,kb:Math.round(raw.length/1024)}});
    if(!r.same)bad.push('in-season save round-trip changed players');inSave=r;
    await shot('medical',()=>{showHub('medical');const c=document.querySelector('#hubBody .card');if(c)c.scrollIntoView({block:'start'})});
    await p.evaluate(()=>{const u=T(LG.user),q=u.roster.find(x=>typeof canPlayThrough==='function'&&canPlayThrough(x));if(q){const b=document.getElementById('ptr-'+q.id);if(b)b.click()}});
    await shot('training',()=>{showHub('dev');const c=document.querySelector('#hubBody .card');if(c)c.scrollIntoView({block:'start'})});
    /* position change: a receiver to cornerback */
    const pc=await p.evaluate(()=>{const L=LG,u=T(L.user),w=u.roster.filter(q=>q.pos==='WR').sort((a,b)=>ovr(b)-ovr(a))[2];if(!w)return null;
      const o0=ovr99(w),cov0=w.cov,cat0=w.cat,spd0=w.spd,err=posChange(L,u,w,'CB');const o1=ovr99(w),cov1=w.cov,cat1=w.cat;
      for(let i=0;i<6;i++)lrnTick(w);return {err,o0,o1,o2:ovr99(w),cov0,cov1,cov2:w.cov,cat0,cat1,cat2:w.cat,spd0,spd1:w.spd,pos:w.pos,lrn:w.lrn||0,num:w.num}});
    if(!pc||pc.err)bad.push('position change failed '+JSON.stringify(pc));
    else{if(pc.pos!=='CB'||pc.spd0!==pc.spd1)bad.push('position change: physical ratings moved');if(pc.o1<pc.o0-32||pc.o1>pc.o0+4)bad.push('position change: translated overall out of range '+pc.o0+'→'+pc.o1);
      if(!(pc.cov2>=pc.cov0))bad.push('position change: coverage not translated up');if(Math.abs((pc.cov2-pc.cov1)-.3)>.051||pc.lrn)bad.push('position change: learning period did not restore 0.3 '+JSON.stringify(pc));
      if(pc.num<1||pc.num>39)bad.push('position change: number not in CB range '+pc.num)}
    globalThis.__pc=pc;await p.evaluate(()=>{showHub('home')});
  }
  /* winter window: board, a bidding war (offers on the best players, days pass, CPU counters), mid-window save */
  if(s.phase==='offseason'&&s.stage==='portal'&&s.pw==='open'&&s.season===s0&&!warDone){warDone=true;
    const war=await p.evaluate(()=>{const L=LG,tp=L.off.tp,P=ptPlayers(L),ctx=ptCtx(L);L.nil=Math.max(L.nil,40000);const nil0=L.nil;
      /* the most contested players: the best CPU bid's utility closest to yours at his asking price */
      const u=T(L.user),gap=e=>{const q=P.get(e.id),of=ptOffers(L,e,q,ctx);return of.length?Math.abs(of[0][1]-(ptFit(L,e,q,u,ctx)+ptMoney(e,e.a))):99};
      const rich=e=>{for(let i=0;i<e.b.length;i+=2)if(ctx.pw[e.b[i]]>=.45)return true;return false};
      const tgt=tp.e.filter(e=>e.k===0&&e.d<=tp.day&&e.f!==L.user&&e.s>=3&&e.b.length>=2&&rich(e)&&P.get(e.id)).sort((a,b)=>gap(a)-gap(b)).slice(0,6);
      let spent=0;for(const e of tgt){const m=portalOffer(L,e);if(!m)spent+=e.u}
      const v=tgt[0]&&portalVisit(L,tgt[0]);
      const ok1=Math.abs(nil0-spent-L.nil)<1;
      for(let d=0;d<3;d++)portalDay(L);
      const wars=tp.wire.filter(w=>/Bidding war/.test(w.t)).length;
      /* NIL accounting: budget + open offers = start, minus players who committed to you */
      const openU=tp.e.filter(e=>e.k===0&&e.u>0).reduce((s,e)=>s+e.u,0),paid=tp.e.filter(e=>e.k===1&&e.c===L.user&&e.u>0).reduce((s,e)=>s+e.u,0);
      const raw=pack(L),B=unpack(raw),same=JSON.stringify(B.off.tp.e)===JSON.stringify(tp.e)&&B.off.tp.day===tp.day;
      return {targets:tgt.length,spent,visit:v||'ok',ok1,wars,acct:Math.round(nil0-(L.nil+openU+paid)),same,kb:Math.round(raw.length/1024),day:tp.day,ids:tgt.map(e=>e.id)}});
    midSave=war;if(!war.ok1||Math.abs(war.acct)>1)bad.push('portal NIL accounting off '+JSON.stringify(war));if(!war.same)bad.push('mid-window save round-trip changed the portal');
    if(!war.targets)bad.push('no portal targets with CPU bids');
    if(!shotPortal){shotPortal=true;await shot('portal-board',()=>{rerender();const c=document.getElementById('ptBoard');if(c)c.closest('.card').scrollIntoView({block:'start'})});
      /* the bidding war: a target that a CPU school countered, else the first one */
      await shot('bidding-war',()=>{const tp=LG.off.tp,w=tp.wire.find(x=>/Bidding war/.test(x.t)),e=tp.e.find(x=>w?x.id===w.p&&x.k===0:false)||tp.e.find(x=>x.u>0&&x.k===0)||tp.e.find(x=>x.u>0);if(e)openPortalPlayer(e.id);const h=document.getElementById('ptBidHd');if(h)h.scrollIntoView({block:'center'})});
      await p.evaluate(()=>{if(!$('#modal').hidden)closeModal()})}
    /* more days so a war plays out: you counter when outbid */
    const war2=await p.evaluate(()=>{const L=LG,tp=L.off.tp;let counters=0;for(let d=0;d<6&&LG.off.pw==='open';d++){const ctx=ptCtx(L),P=ptPlayers(L);
      for(const e of tp.e)if(e.k===0&&e.u>0){const p=P.get(e.id),of=ptOffers(L,e,p,ctx);if(of[0]&&of[0][0]!==L.user&&!portalOffer(L,e,ptBeat(L,e,p,ctx)))counters++}portalDay(L)}
      return {counters,wars:(tp.wire||[]).filter(w=>/Bidding war/.test(w.t)).length,signed:tp.e?tp.e.filter(e=>e.k===1&&e.c===L.user).length:null}});
    midSave.war2=war2;if(!war.wars&&!war2.wars)bad.push('no CPU counteroffers in a bidding war');
  }
  /* development report frames at the start of season two */
  if(!shotDev&&s.season===s0+1&&s.phase==='regular'){shotDev=true;await p.waitForTimeout(1000);
    await shot('dev-report',()=>{if(!LG.devRep)return;if($('#modal').hidden)openDevReport();const m=document.querySelector('#modal .sheet')||document.querySelector('#modal');if(m)m.scrollTop=0});
    await p.evaluate(()=>{if(!$('#modal').hidden)closeModal()})}
  const r=await step();if(r.startsWith('stuck')){bad.push(r);break}
}
const res=await p.evaluate(()=>({plog:LG.plog,R:window.__R,dev:LG.devRep&&LG.devRep.lg,devYr:LG.devRep&&LG.devRep.yr,rep:LG.devRep&&{o0:LG.devRep.o0,o1:LG.devRep.o1,n:LG.devRep.rows.length},
  saveKB:Math.round((KV.get('gl3.slot'+SLOT)||'').length/1024),season:LG.season,week:LG.week,fbs:LG.teams.filter(t=>t.div!=='FCS').length,
  mrs:LG.teams.reduce((s,t)=>s+t.roster.filter(q=>q.mrs).length,0)}));
/* ---- checks ---- */
const seasons={};for(const x of res.plog||[]){const k=x.s;(seasons[k]||(seasons[k]={touch:0,n:0,moved:0,un:0,back:0,fbsE:0,fbsN:0,stE:[0,0,0,0,0],stM:[0,0,0,0,0],win:[]}));const S=seasons[k];
  S.touch+=x.touch;S.n+=x.n;S.moved+=x.moved;S.un+=x.un;S.back+=x.back;S.fbsE+=x.fbsE;if(x.w==='w')S.fbsN=x.fbsN;x.stE.forEach((v,i)=>S.stE[i]+=v);x.stM.forEach((v,i)=>S.stM[i]+=v);S.win.push(x.w+':'+x.n)}
const portal=Object.entries(seasons).map(([s,S])=>({s:+s,win:S.win.join(' '),touch:+S.touch.toFixed(3),entryRate:+(S.fbsE/S.fbsN).toFixed(3),placed:+(S.moved/S.n).toFixed(2),withdrew:S.back,noSchool:S.un,
  stars:S.stE.map(v=>+(v/S.n).toFixed(3)),placedByStars:S.stE.map((v,i)=>v?+(S.stM[i]/v).toFixed(2):null)}));
if(portal.length<2)bad.push('expected two seasons of portal windows, got '+portal.length);
for(const x of portal){if(!x.win.includes('w:')||!x.win.includes('s:'))bad.push(x.s+': missing a window '+x.win);
  if(x.touch<.2||x.touch>.35)bad.push(`${x.s}: FBS rosters touched ${x.touch} (want 0.20–0.35)`);
  if(x.entryRate<.1||x.entryRate>.3)bad.push(`${x.s}: entry rate ${x.entryRate}`);
  const hi=x.stars[3]+x.stars[4],lo=x.stars[0]+x.stars[1];if(hi<.02||hi>.2)bad.push(`${x.s}: 4–5★ share ${hi.toFixed(3)}`);if(lo<.3)bad.push(`${x.s}: 1–2★ share ${lo.toFixed(3)}`);
  if(x.placed<.4||x.placed>.9)bad.push(`${x.s}: placed ${x.placed}`);
  if(x.placedByStars[4]!=null&&x.placedByStars[0]!=null&&x.placedByStars[4]<x.placedByStars[0])bad.push(`${x.s}: 5★ placed less often than 1★`)}
const inj=res.R.inj.map(x=>({s:x.s,perTeamGame:+(x.n/x.g).toFixed(2),avgWeeks:+(x.w/x.n).toFixed(2),seasonEnding:+(x.se/x.n).toFixed(3),hist:x.h}));
for(const x of inj){if(x.perTeamGame<.55||x.perTeamGame>1.4)bad.push(`${x.s}: injuries per team-game ${x.perTeamGame}`);if(x.avgWeeks<1.8||x.avgWeeks>4.5)bad.push(`${x.s}: average injury ${x.avgWeeks} weeks`);if(x.seasonEnding<.02||x.seasonEnding>.12)bad.push(`${x.s}: season-ending share ${x.seasonEnding}`)}
for(const r of res.R.roll){if(r.nViol)bad.push(`${r.s}: redshirt rule violated ×${r.nViol}: ${r.viol.join('; ')}`);if(r.redOver4)bad.push(`${r.s}: ${r.redOver4} redshirts played more than four games`)}
if(res.R.roll.length<2)bad.push('expected two year rollovers');
const dv=res.dev;if(!dv)bad.push('no development report');else{if(dv.avg<.3||dv.avg>5)bad.push('league progression average '+dv.avg);if(dv.min<-12||dv.max>25)bad.push(`progression range ${dv.min}..${dv.max}`)}
/* the baseline (step 4) settles +2.1 FBS overall over its first two seasons (79.0 → 81.1) and then holds */
const st=res.R.str;if(st.length>=2&&Math.abs(st[st.length-1].v-st[0].v-2.1)>1.4)bad.push('FBS team strength drifted '+JSON.stringify(st));
for(const l of res.R.lead){if(l.py<2600||l.py>6000)bad.push(`${l.s}: passing leader ${l.py}`);if(l.ry<1000||l.ry>2700)bad.push(`${l.s}: rushing leader ${l.ry}`);if(l.recy<900||l.recy>2300)bad.push(`${l.s}: receiving leader ${l.recy}`)}
for(const x of res.R.bo){const per=x.league/x.teams;if(per<.3||per>3)bad.push(`${x.s}: breakouts per team ${per.toFixed(2)}`);if(x.user>8)bad.push(`${x.s}: ${x.user} breakouts for your team`)}
const outO={portal,injuries:inj,redshirt:res.R.roll.map(r=>({s:r.s,checked:r.ok,violations:r.nViol})),posChange:globalThis.__pc,progression:{league:dv,userByClass:res.devYr,team:res.rep},
  breakouts:res.R.bo,fbsStrength:st,leaders:res.R.lead,bidding:midSave,inSeasonSave:inSave,medicalRedshirts:res.mrs,saveKB:res.saveKB,end:{season:res.season,week:res.week}};
for(const k in outO)console.log(k+': '+JSON.stringify(outO[k]));
if(bad.length)console.log('CHECKS FAILED',bad);
console.log('ERRORS',errs.length||bad.length?[...errs.slice(0,10),...bad]:'none');await b.close();process.exit(errs.length||bad.length?1:0)})();
