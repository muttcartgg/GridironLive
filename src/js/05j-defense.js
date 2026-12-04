/* =========================================================
   05j · Defensive play-calling and the defensive presnap (step 7C)
   CALL SHEET (05g renderDefCall): Front × Coverage × Pressure. PRESS packages add rushers to the coverage's own
   rush (Mike / Will / Sam backers, the nickel DB, edge, the zone blitz = sim pressure with a dropping end, 6-man);
   the coordinator's picks (dcPicks: 3-4 situational calls, each with its reason), the opponent's tendencies strip
   (tendData over S.aHist, which defSnap annotates at every CPU snap with down, distance, formation, concept and the
   target) and the pregame scouting note (scoutNote: the opponent's scheme, run/pass lean, QB legs, top target).
   PRESNAP (#dsnapBar, #dadjMenu): line shift / pinch / spread · linebackers crash / walk up / back off / blitz ·
   secondary press / off / bail · shade a safety over the best receiver or double him · spy · disguise (show the
   other shell and rotate at the snap, or show blitz and drop) · a tap on a defender opens his own job: rush, contain,
   spy, man on a receiver you tap, flat / hook / curl / deep third / deep half / robber. While the menu is open the
   CPU offense waits, and the 3D view draws every job on the turf (zone bubbles, man lines, blitz arrows).
   ENGINE: defApply (05g alignFront, the last step of formSetup's defense) turns the call into cov objects
   {type:'rush',gy,dly,cont,blz} · {type:'zone',…,cush} · {type:'man',tgt,cush,lev,top} · {type:'spy'};
   defShell (05d alignDefense) picks the shell shown and sets S.disg={show,real} (null without a disguise) for
   whichever side defends; the zone landmarks stay the real ones, so the safeties rotate at the snap. defSnap (fx
   snap) starts the crashes. cpuCheck (05 startPlay) is the CPU QB's pre-snap read of S.dlook (box count, mugged
   backers, the shell shown); a disguise fools him in proportion to his awareness. The CPU defense rolls its pressure
   and disguise once per snap from its coordinator (dcStyle: blitz / disguise leans by DC rating and scheme).
   ========================================================= */
const PRESS={
  none:{n:'None',nm:'',d:'Four-man rush',add:[]},
  mike:{n:'Mike',nm:'Mike blitz',d:'Mike through the A gap, a beat late',add:['mike']},
  will:{n:'Will',nm:'Will blitz',d:'Will through the weak B gap',add:['will']},
  sam:{n:'Sam',nm:'Sam blitz',d:'Sam off the strong edge',add:['sam']},
  nickel:{n:'Nickel',nm:'Nickel blitz',d:'Slot DB off the edge',add:['nickel']},
  edge:{n:'Edge',nm:'Edge pressure',d:'Ends wide to contain, the Will loops',add:['loop'],wide:1},
  zone:{n:'Zone blitz',nm:'Zone blitz',d:'Mike rushes, the weak end drops',add:['mike'],drop:1},
  six:{n:'6-man',nm:'6-man pressure',d:'Both inside backers come',add:['mike','will']}
};
/* the rush count each package adds to the coverage's own rush (QA checks it) */
const PRESS_ADD={none:0,mike:1,will:1,sam:1,nickel:1,edge:1,zone:0,six:2};
const ASG=[['rush','Rush'],['contain','Contain'],['spy','Spy QB'],['man','Man…'],['flat','Flat'],['hook','Hook'],['curl','Curl'],['third','Deep ⅓'],['half','Deep ½'],['robber','Robber']];
const ASG_N={rush:'Blitz',contain:'Contain',spy:'Spy',man:'Man',flat:'Flat zone',hook:'Hook zone',curl:'Curl zone',third:'Deep third',half:'Deep half',robber:'Robber',pole:'Deep middle',mid:'Deep middle',quarter:'Deep quarter',prev:'Deep zone'};

/* ---------- the user's call for this snap (S.formSer changes every snap, so an old call is never re-used) ---------- */
const ddCur=()=>S.dd&&S.dd.ser===S.formSer?S.dd:null;
function ddInit(){if(!ddCur())S.dd={ser:S.formSer,pr:'none',sh:0,w:0,lb:0,sec:0,shade:0,dbl:0,spy:0,disg:'auto',blz:{},asg:{}};return S.dd}
/* coordinator leans: stable per team (no save field), nudged by the DC's rating and the scheme's man / odd leans */
const dcHash=s=>{let x=7;for(const c of String(s||''))x=(x*31+c.charCodeAt(0))>>>0;return (x%1000)/1000};
function dcStyle(t){if(!t)return {bl:1,dl:1};const st=typeof staffOf==='function'?staffOf(t):null,r=st&&st.dc&&st.dc.r||3;
  return {bl:clamp(.62+.8*dcHash(t.abbr+'b')+(r-3)*.08+((t.manLean||.5)-.5)*.3+(t.oddLean?.08:0),.45,1.6),dl:clamp(.6+.8*dcHash(t.abbr+'d')+(r-3)*.1,.45,1.5)}}
/* the AI's pressure for a coverage (the CPU defense, or the user's defense left on auto / simmed); pressure coverages bring their own */
function aiPress(t,cov,sit){
  const fam=COV_FAM[cov]||'3';if(fam.includes('b')||cov==='prevent'||sit.lastPlay)return 'none';
  const tg=sit.toGo,dn=sit.down,st=dcStyle(t);let p=dn>=3&&tg>=7?.11:tg<=2?.1:dn===2&&tg>=7?.09:.07;
  if(sit.redzone)p+=.02;if(sit.twoMin)p*=.5;if(sit.trailingLate)p*=.4;
  if(Math.random()>=p*st.bl)return 'none';
  const man=fam.includes('m'),w={mike:1,will:.9,sam:.6,nickel:.8,edge:.7,zone:1.3,six:man?.45:.12};let r=Math.random()*sum(Object.values(w));
  for(const k in w)if((r-=w[k])<=0)return k;return 'zone';
}
/* the shell shown pre-snap (05d alignDefense): the user's disguise, else the coordinator's habit (rolled once per snap) */
function defShell(cov,C){
  const real=C.shell==='2'?'2':'1',dd=!uOff()||S.h2h?ddCur():null,mode=dd?dd.disg:'auto';let show=real;
  if(mode==='rot')show=real==='1'?'2':'1';
  else if(mode==='auto'&&cov!=='prevent'){const k=S.formSer+'|'+cov+'|'+(uOff()?0:1);
    if(!S.dgLock||S.dgLock.k!==k){const dl=dcStyle(defT()).dl;S.dgLock={k,show:Math.random()<(real==='1'?.42:.18)*dl?(real==='1'?'2':'1'):real}}show=S.dgLock.show}
  S.disg=show!==real?{show,real}:null;return show;
}

/* ---------- applying the call to the eleven (called by 05g alignFront at the end of formSetup's defense) ---------- */
const Zk=(k,x,y)=>Object.assign({type:'zone',k,x:Math.min(S.los+x,117),y:clamp(y,2,FW-2)},ZK[k]);
function bestRec(){let b=null;for(const p of OFF)if((p.role==='WR'||p.role==='TE')&&(!b||p.ovr>b.ovr))b=p;return b}
/* a defender leaves his coverage job: a man he had goes to the nearest free underneath zone (robber first) */
function dVacate(D,d,old){
  if(!old||old.type!=='man'||!old.tgt)return;let rep=null,rs=1e9;
  for(const k in D){const o=D[k];if(o===d||!o.cov||o.cov.type!=='zone'||o.cov.deep||o.dTook)continue;const s=hyp(o.x-old.tgt.x,o.y-old.tgt.y)-(o.cov.k==='robber'?8:0);if(s<rs){rs=s;rep=o}}
  if(rep){rep.cov={type:'man',tgt:old.tgt,trail:old.trail};rep.dTook=1}
}
function dBlitz(D,d,gy,dly,o){if(!d||!d.cov||d.cov.type==='rush'&&!o)return false;const old=d.cov;d.cov=Object.assign({type:'rush',gy:clamp(gy,2,FW-2),dly:dly||0,blz:d.role!=='DL'?1:0},o||{});dVacate(D,d,old);return true}
function prApply(k,D,L,b,str){
  const P0=PRESS[k];if(!P0||k==='none')return;const side=d=>(d.y-b)*str,free=d=>d&&d.cov&&d.cov.type!=='rush';
  const lbs=Object.values(D).filter(d=>d.role==='LB'&&free(d)&&d.x>L+1.8);
  const mike=lbs.slice().sort((a,c)=>(Math.abs(a.y-b)-(side(a)>0?.6:0))-(Math.abs(c.y-b)-(side(c)>0?.6:0)))[0]||null,rest=lbs.filter(d=>d!==mike);
  const will=rest.slice().sort((a,c)=>side(a)-side(c))[0]||mike,sam=rest.slice().sort((a,c)=>side(c)-side(a))[0]||mike;
  const nick=D.CB2&&D.CB2.role==='CB'&&free(D.CB2)?D.CB2:[D.S1,D.S0].filter(free).sort((a,c)=>a.x-c.x)[0];
  let vac=null;const take=(d,gy,dly)=>{if(!free(d))return;const old=d.cov;if(old.type==='zone'&&!old.deep&&!vac)vac=old;dBlitz(D,d,gy,dly)};
  for(const a of P0.add){
    if(a==='mike')take(mike,b+str*(k==='six'?.8:.9),k==='six'?0:.22);
    else if(a==='will')take(will,k==='six'?b-str*.8:b-str*2.6,0);
    else if(a==='sam')take(sam,b+str*4.6,0);
    else if(a==='nickel'&&nick)take(nick,b+(Math.sign(nick.y-b)||str)*6,.05);
    else if(a==='loop')take(will,b-str*7,.12)}
  const DL=Object.values(D).filter(d=>d.role==='DL'&&d.cov&&d.cov.type==='rush');
  if(P0.wide){const e=DL.slice().sort((a,c)=>a.y-c.y);for(const d of [e[0],e[e.length-1]]){if(!d)continue;const sg=Math.sign(d.y-b)||1;d.y=d.homeY=clamp(d.y+sg*1.3,1.5,FW-1.5);d.cov=Object.assign({},d.cov,{gy:clamp(b+sg*7.5,2,FW-2),cont:sg})}}
  if(P0.drop){const e=DL.slice().sort((a,c)=>side(a)-side(c))[0];if(e)e.cov=vac?Object.assign({},vac):Zk('hook',7.5,b-str*4.5)}
}
function dAsg(D,d,a,L,b){
  if(!d||!a)return;const sg=Math.sign(d.y-b)||1,yS=(s,off)=>s<0?off:FW-off,old=d.cov;
  if(a.k==='rush')return dBlitz(D,d,b+sg*(d.role==='DL'?.6:1.8),0,{blz:d.role!=='DL'?1:0});
  if(a.k==='contain')return dBlitz(D,d,b+sg*7.5,0,{cont:sg,blz:d.role!=='DL'?1:0});
  if(a.k==='spy'){d.cov={type:'spy'};return dVacate(D,d,old)}
  if(a.k==='man'){const t=KP[a.tgt];if(t){d.cov={type:'man',tgt:t};if(!(old&&old.type==='man'&&old.tgt===t))dVacate(D,d,old)}return}
  const y=a.k==='flat'?yS(sg,9):a.k==='hook'?b+sg*4:a.k==='curl'?yS(sg,15):a.k==='half'?yS(sg,15):a.k==='third'?(d.y<FW/3?9:d.y>FW*2/3?FW-9:CEN):b;
  const x={flat:5,hook:8.5,curl:9.5,third:16,half:16,robber:10}[a.k];if(x==null)return;d.cov=Zk(a.k,x,y);dVacate(D,d,old);
}
function defApply(fk,cov,D,K){
  if(!D||!K||!K.Y)return;const L=S.los,b=S.ballY,str=K.Y.y>b?1:-1,user=!uOff()||!!S.h2h,dd=user?ddCur():null,t=defT(),sit=sitInfo();
  for(const k in D){D[k].dTook=0;D[k].crashK=0;D[k].showB=0}
  const set=(p,x,y)=>{if(p){p.x=p.homeX=clamp(x,L+.8,119);p.y=p.homeY=clamp(y,1.5,FW-1.5)}};
  /* pressure: the user's call, else the AI (rolled once per snap and coverage) */
  let pr,sb=false;
  if(dd){pr=dd.pr||'none';sb=dd.disg==='blitz'}
  else{const k=S.formSer+'|'+cov+'|'+(user?1:0);if(!S.prLock||S.prLock.k!==k){const p=aiPress(t,cov,sit);S.prLock={k,pr:p,sb:p==='none'&&!(COV_FAM[cov]||'').includes('b')&&Math.random()<.05*dcStyle(t).dl}}pr=S.prLock.pr;sb=S.prLock.sb}
  S.press=pr;prApply(pr,D,L,b,str);
  if(dd){
    const DLs=Object.values(D).filter(d=>d.role==='DL');
    if(dd.sh)for(const d of DLs)set(d,d.x,d.y+dd.sh*str*1.1);
    if(dd.w==='pinch')for(const d of DLs)set(d,d.x,b+(d.y-b)*.72);else if(dd.w==='spread')for(const d of DLs)set(d,d.x,b+(d.y-b)*1.32);
    for(const k in dd.blz)if(dd.blz[k]&&D[k]){const d=D[k];dBlitz(D,d,b+(Math.sign(d.y-b)||1)*1.8,.1)}
    const LBs=Object.values(D).filter(d=>d.role==='LB'&&d.cov.type!=='rush');
    if(dd.lb==='up')for(const d of LBs)set(d,L+2.4,d.y);
    else if(dd.lb==='off')for(const d of LBs){set(d,L+6.6,d.y);if(d.cov.type==='zone'&&!d.cov.deep)d.cov=Object.assign({},d.cov,{x:Math.min(d.cov.x+1.2,117)})}
    else if(dd.lb==='crash')for(const d of LBs){set(d,L+3.3,lerp(d.y,b,.15));d.crashK=1}
    const CBs=['CB0','CB1','CB2'].map(k=>D[k]).filter(d=>d&&d.role==='CB'&&d.cov.type!=='rush');
    if(dd.sec==='press')for(const d of CBs){const m=d.cov.type==='man'?d.cov.tgt:null;d.press=!!m;set(d,L+1.2,m?m.y+(m.y<CEN?.5:-.5):d.y)}
    else if(dd.sec==='off')for(const d of CBs){d.press=false;set(d,L+7.5,d.y)}
    else if(dd.sec==='bail')for(const d of CBs){d.press=false;set(d,L+5.5,d.y);d.cov=Object.assign({},d.cov,{cush:2.6});if(d.cov.type==='zone')d.cov.x=Math.min(d.cov.x+2.5,117)}
    const best=bestRec(),saf=()=>[D.S0,D.S1].filter(s=>s&&s.role==='S'&&s.cov.type!=='rush').sort((a,c)=>(c.cov.deep?1:0)-(a.cov.deep?1:0)||hyp(a.x-best.x,a.y-best.y)-hyp(c.x-best.x,c.y-best.y))[0];
    if(best&&dd.shade){const s=saf();if(s){if(s.cov.type==='zone')s.cov=Object.assign({},s.cov,{y:lerp(s.cov.y,best.y,.5),x:Math.min(s.cov.x+1,117)});set(s,s.x+1,lerp(s.y,best.y,.4));
      for(const k in D){const c=D[k].cov;if(c.type==='man'&&c.tgt===best)D[k].cov=Object.assign({},c,{lev:-.35})}}}
    if(best&&dd.dbl){const cb=Object.values(D).find(d=>d.cov.type==='man'&&d.cov.tgt===best)||nearest(Object.values(D).filter(d=>d.role==='CB'&&d.cov.type!=='rush'),best.x,best.y)[0];
      if(cb){const o=cb.cov;cb.cov={type:'man',tgt:best,trail:1,lev:.55};if(!(o.type==='man'&&o.tgt===best))dVacate(D,cb,o)}
      const s=saf();if(s&&s!==cb){const o=s.cov;s.cov={type:'man',tgt:best,cush:4.5,lev:-.2,top:1};dVacate(D,s,o);set(s,Math.max(s.x,L+10),lerp(s.y,best.y,.55));
        const s2=[D.S0,D.S1].find(x=>x&&x!==s&&x.cov.type==='zone'&&x.cov.deep);if(s2)s2.cov=Object.assign({},s2.cov,{y:lerp(s2.cov.y,CEN,.6),r:Math.max(s2.cov.r,15)})}}
    if(dd.spy){const sp=Object.values(D).filter(d=>d.role==='LB'&&d.cov.type!=='rush').sort((a,c)=>Math.abs(a.y-b)-Math.abs(c.y-b))[0]||Object.values(D).find(d=>d.role==='S'&&!d.cov.deep&&d.cov.type!=='rush');if(sp){const o=sp.cov;sp.cov={type:'spy'};dVacate(D,sp,o)}}
    for(const k in dd.asg)dAsg(D,D[k],dd.asg[k],L,b);
  }
  /* show blitz, then drop: the two inside backers mug the A gaps (their real jobs are unchanged) */
  if(sb){const m=Object.values(D).filter(d=>d.role==='LB'&&d.cov.type!=='rush').sort((a,c)=>Math.abs(a.y-b)-Math.abs(c.y-b)).slice(0,2);for(const d of m){set(d,L+1.4,b+(Math.sign(d.y-b)||1)*.9);d.showB=1}}
  /* what the offense can see (05 cpuCheck): box count, mugged defenders, the shell shown, the real rush */
  const all=Object.values(D),C=COVS[cov]||COVS.cover3;
  S.dlook={box:all.filter(d=>d.x<L+5.5&&Math.abs(d.y-b)<6.5).length,mug:all.filter(d=>d.role!=='DL'&&d.x<L+2.6&&Math.abs(d.y-b)<5).length,
    rush:all.filter(d=>d.cov&&d.cov.type==='rush').length,show:S.disg?S.disg.show:C.shell||'1',real:C.shell||'1',sb,press:all.some(d=>d.press)};
}
/* ---------- the snap (fx snap, after 05d coverageSnap): crashes start downhill; the CPU's history gets the snap's context ---------- */
onFx('snap',e=>{const pl=e.play;if(!pl||pl.st)return;
  for(const d of DEF)if(d.crashK&&d.cov&&d.cov.type!=='rush')d.bite=Math.max(d.bite||0,.55);
  S.snapRush=DEF.filter(d=>d.cov&&d.cov.type==='rush').length;
  if(!uOff()&&!S.conv&&!pl.fake){const h=S.aHist,x=h&&h[h.length-1];if(x&&x.id===pl.pc.id&&x.dn==null){x.dn=S.down;x.tg=Math.max(1,Math.round(S.firstDownX-S.los));x.f=pl.pc.form;x.c=pl.pc.name;pl._hx=x}}
  dbarHide()});
onFx('throw',e=>{const x=play&&play._hx;if(x&&e.to&&e.to.pl&&x.tn==null)x.tn=`#${e.to.num} ${e.to.pl.last}`});

/* ---------- the CPU QB at the line (05 startPlay): reads the look, may check to a better play from the same formation ---------- */
function cpuCheck(pc){
  const lk=S.dlook;if(!pc||pc.special||!lk||!Q||!Q.pl||S.conv||pc.hail||pc.goal)return pc;
  const awr=Q.pl.awr||3,read=Math.random()<clamp(.12+.1*(awr-1),.1,.55),shell=read?lk.real:lk.show;
  const blitz=read?lk.rush>=5&&Math.random()<.6:lk.mug>=2||lk.sb;
  const cov=blitz?(shell==='1'?'blitz':'firezone'):shell==='2'?(lk.box>=7?'cover2':'cover4'):(lk.press?'man':'cover3');
  const sit=sitInfo(),team=offT(),sc=p=>{let s=rateCall(p,sit,team,cov)[0];if(p.cat==='run'){if(lk.box>=8)s*=.62;else if(lk.box<=5)s*=1.3}else if(blitz)s*=p.quick||p.screen?1.15:.6;return s};
  /* he checks out only of a play that is worse than usual against this look */
  const cur=sc(pc),usual=(rateCall(pc,sit,team,'cover3')[0]+rateCall(pc,sit,team,'cover2')[0]+rateCall(pc,sit,team,'man')[0])/3;S.chkN=(S.chkN||0)+1;if(cur>=usual*.8)return pc;
  let best=null,bs=0;
  for(const p of PLAYBOOK){if(p===pc||p.form!==pc.form||p.hail||p.special||p.goal||p.custom||p.dbl||p.flea)continue;const s=sc(p);if(s>bs){bs=s;best=p}}
  if(!best||bs<cur*1.3||Math.random()>=clamp(.45+.12*(awr-3),.2,.75))return pc;
  S.chkA=(S.chkA||0)+1;dReroute(best);if(!uOff())S.aiPlay=best;
  if(!S.ff){toast(`Audible · ${offT().abbr} checks to ${best.name}`);if(typeof logPBP==='function')logPBP(`${offT().abbr} QB ${Q.pl.last} checks to ${best.name} at the line.`)}
  return best;
}
/* same formation, new routes (05 formSetup's offensive route step) */
function dReroute(pc){const b=S.ballY,flip=S.flip||1;
  for(const k of ['X','H','Y','Z','R']){const p=KP[k];if(!p)continue;p.route=null;p.rpath=null;p.cont=null;p.blocker=false;p.rname=null;p.stop=false;p.wi=0}
  if(pc.r)for(const k in pc.r){const p=KP[k];if(!p)continue;const rt=pc.r[k];if(rt==='block'){p.blocker=true;continue}const inD=Math.abs(p.y-b)<.6?-flip:(p.y<b?1:-1);setRoute(p,rt,inD)}}

/* ---------- tendencies (this game's CPU history) and the pregame scouting note ---------- */
const ddBucket=x=>x<=3?'short':x<=6?'medium':'long';
function tendData(h){
  h=(h||S.aHist||[]).filter(x=>x&&x.dn!=null);const dn=S.down,B=ddBucket(Math.max(1,Math.round(S.firstDownX-S.los)));
  let m=h.filter(x=>x.dn===dn&&ddBucket(x.tg)===B),lab=`${ord(dn)} & ${B}`;if(m.length<3){m=h.filter(x=>x.dn===dn);lab=`${ord(dn)} down`}if(m.length<3){m=h;lab='this game'}
  const top=(arr,f)=>{const c={};for(const x of arr){const k=f(x);if(k)c[k]=(c[k]||0)+1}let bk=null,bv=0;for(const k in c)if(c[k]>bv){bv=c[k];bk=k}return bk?[bk,bv]:null};
  const np=m.filter(x=>x.p).length;
  return {n:m.length,all:h.length,lab,np,pass:m.length?np/m.length:0,form:top(h,x=>x.f),conc:top(h.filter(x=>x.p),x=>x.c)||top(h,x=>x.c),tgt:top(h,x=>x.tn)};
}
function scoutNote(t){t=t||S.away;if(!t||!t.roster)return '';const id=identityOf(t),qb=starters(t,'QB')[0],rc=starters(t,'WR').concat(starters(t,'TE')).sort((a,c)=>ovr99(c)-ovr99(a))[0];
  return `${id.opt?'Option':id.sc} offense · throws ${Math.round(id.pass*100)}%`+(qb&&id.legs>.35?` · QB ${qb.last} can run`:'')+(rc?` · top target #${rc.num} ${rc.last}`:'')}
function tendHTML(){
  const d=tendData(),sn=esc(scoutNote());
  if(d.all<2)return `<div class="dtend" id="dTend" data-n="0"><span class="dt-k">Scouting</span><span class="dt-s">${sn}</span></div>`;
  const pp=Math.round(d.pass*100);
  return `<div class="dtend" id="dTend" data-n="${d.n}" data-pass="${pp}"><span class="dt-k">${esc(d.lab)}</span><span class="dt-v"><b>${pp>=50?'Pass':'Run'} ${pp>=50?pp:100-pp}%</b><small>${pp>=50?d.np:d.n-d.np} of ${d.n}</small></span>`+
    (d.form?`<span class="dt-v"><small>Formation</small><b>${esc(d.form[0])}</b></span>`:'')+(d.conc?`<span class="dt-v"><small>Concept</small><b>${esc(d.conc[0])}</b></span>`:'')+
    (d.tgt?`<span class="dt-v"><small>Top target</small><b>${esc(d.tgt[0])}</b><small>${d.tgt[1]}×</small></span>`:'')+`<span class="dt-s dt-scout">${sn}</span></div>`;
}

/* ---------- the coordinator's picks: 3-4 calls for this situation, each with its reason ---------- */
function dcPicks(n){
  const sit=sitInfo(),pc=S.aiPlay,f=pc&&FORMS[pc.form]||{},pers=f.pers||'11',tg=Math.max(1,Math.round(sit.toGo)),dn=sit.down,heavy=['21','12','22','23','30'].includes(pers);
  const base=S.home.oddLean?'34':'43',td=tendData(),id=identityOf(S.away),out=[];
  const add=(fr,cov,pr,why)=>{if(out.some(x=>x.cov===cov&&x.pr===pr))return;out.push({fr,cov,pr,why})};
  if(sit.lastPlay)add('dime','prevent','none','Last play · keep everything in front');
  else if(S.los>=103)add('goal','man','mike','Goal line · Mike fills the A gap');
  else if(tg<=2)add(heavy?base:'nickel','man','mike','Short yardage · Mike fills the A gap');
  else if(dn>=3&&tg>=7)add('dime','cover4','zone','3rd & long · sim pressure, quarters behind');
  else if(sit.twoMin)add('dime','cover4','none','Two-minute · keep it in front');
  else if(sit.redzone)add('nickel','cover2','none','Red zone · squeeze the windows');
  else add(heavy?base:'nickel','cover3','none',dn===1?'First down · balanced, keep it in front':'Keep it in front · rally and tackle');
  if(td.n>=3&&td.pass>=.65)add(dn>=3||tg>=7?'dime':'nickel',tg>=7?'2man':'cover2',tg>=7?'none':'zone',`They pass ${Math.round(td.pass*100)}% on ${td.lab}`);
  else if(td.n>=3&&td.pass<=.35)add(heavy?base:'43','cover3','sam',`They run ${Math.round((1-td.pass)*100)}% on ${td.lab}`);
  if(td.conc&&td.conc[1]>=2){const p=playByName(td.conc[0]);if(p&&p.v){const c=['cover4','cover2','man','cover3','2man','tampa2','cover6'].find(c=>![...COV_FAM[c]].some(ch=>p.v.includes(ch)));if(c)add('nickel',c,'none',`Takes away their ${p.name} (${td.conc[1]}×)`)}}
  if(id.legs>.35)add('nickel','spy','none','Mobile QB · a backer spies him');
  if(heavy&&tg>2)add(base,'cover3','none',`${pers} personnel · base front, eight near the box`);
  if(pers==='10'||pers==='00')add('dime','cblitz','none','Spread them out · nickel off the edge');
  add('nickel',tg>=7?'cover3':'man',tg>=7?'zone':'six',tg>=7?'Zone blitz · an end drops, the protection guesses':'Six-man pressure · get home before the throw');
  add(heavy?base:'nickel','cover6','none','Change the picture · quarters to the field');
  return out.slice(0,n).map(x=>Object.assign(x,{t:COVS[x.cov].n+(x.pr!=='none'?' · '+PRESS[x.pr].nm:'')}));
}
/* commit a call (the sheet's cards, the coordinator's picks): the defense sets, the CPU offense snaps after a beat */
function dcCommit(fr,cov,pr){
  const dd=ddInit();if(fr!=null)S.defFront=fr;if(cov!=null)S.defCall=cov;if(pr!=null)dd.pr=pr;
  setupFormation(S.aiPlay,S.flip);$('#call').hidden=true;S.phase='presnap';aiSnapT=1.25+.5*crowdNoise();if(typeof BC!=='undefined')BC.presnap();
  hint(crowdNoise()>.5?'Get set… it is loud in here':'Get set… Adjust to change a job');dbarShow();
}

/* ---------- the defensive presnap pill and Adjust menu ---------- */
function dbarEnsure(){
  if($('#dsnapBar'))return;const host=$('#hint').parentNode;
  host.insertAdjacentHTML('beforeend','<div id="dsnapBar" hidden><span id="dsnapName"></span><button class="btn ghost sm" id="dsnapBack">Change</button><button class="btn" id="dsnapAdj" aria-expanded="false" aria-controls="dadjMenu">Adjust</button></div><div id="dadjMenu" hidden></div>');
  $('#dsnapBack').onclick=()=>{ac();if(S.phase!=='presnap'||meOff())return;dadjClose(true);dbarHide();aiSnapT=0;renderDefCall()};
  $('#dsnapAdj').onclick=()=>{ac();if(S.phase!=='presnap'||meOff())return;$('#dadjMenu').hidden?dadjOpen():dadjClose()};
}
function dbarShow(){if(S.ff||S.auto&&!S.km&&playStyle()!=='coach')return;dbarEnsure();const dd=ddCur();$('#dsnapName').textContent=(COVS[S.cov]||COVS.cover3).n+(dd&&dd.pr!=='none'?' · '+PRESS[dd.pr].nm:'')+(dd&&dd.disg==='rot'&&S.disg?` · shows ${S.disg.show}-high`:dd&&dd.disg==='blitz'?' · shows blitz':'');$('#dsnapBar').hidden=false}
function dbarHide(){const b=$('#dsnapBar');if(b)b.hidden=true;dadjClose(true)}
/* the CPU offense waits while the menu is open; closing it gives a beat before the snap */
function dadjOpen(){const m=$('#dadjMenu');S.dsel=null;S.dpick=null;S.dHold=1;aiSnapT=0;ddInit();m.hidden=false;dadjRender();$('#dsnapAdj').setAttribute('aria-expanded','true');
  const r=$('#dsnapBar').getBoundingClientRect(),ph=(m.offsetParent||document.body).getBoundingClientRect();m.style.bottom=innerHeight>innerWidth?Math.round(ph.bottom-r.top+8)+'px':'';dCamRoom();dRowFade(m);hint('Tap a defender to change his job')}
function dadjClose(quiet){const m=$('#dadjMenu');if(!m||m.hidden&&!S.dHold)return;m.hidden=true;if(typeof G3!=='undefined')G3.uiB=0;const b=$('#dsnapAdj');if(b)b.setAttribute('aria-expanded','false');S.dsel=null;S.dpick=null;
  if(S.dHold){S.dHold=0;if(!quiet&&S.phase==='presnap'&&!uOff()&&!S.h2h){aiSnapT=.9;hint('Get set…');dbarShow()}}}
function dRe(){setupFormation(S.aiPlay,S.flip);dadjRender();dbarShow()}
function dadjRender(){
  const m=$('#dadjMenu');if(!m)return;const dd=ddInit(),sel=S.dsel&&DEF.find(d=>d.key===S.dsel);m.classList.toggle('dasg-on',!!sel);if(sel)return dasgRender(m,sel,dd);
  const real=(COVS[S.cov]||COVS.cover3).shell||'1',best=bestRec(),tb=(k,v,l,on)=>`<button data-a="${k}" data-v="${v}" aria-pressed="${!!on}">${l}</button>`;
  const lbs=DEF.filter(d=>d.role==='LB'),nAsg=Object.keys(dd.asg).length;
  m.innerHTML=`<div class="adj-h">Line</div><div class="adj-tools">${tb('sh',1,'Shift strong',dd.sh===1)}${tb('sh',-1,'Shift weak',dd.sh===-1)}${tb('w','pinch','Pinch',dd.w==='pinch')}${tb('w','spread','Spread',dd.w==='spread')}</div>`+
    `<div class="adj-h">LBs</div><div class="adj-tools">${tb('lb','crash','Crash',dd.lb==='crash')}${tb('lb','up','Walk up',dd.lb==='up')}${tb('lb','off','Back off',dd.lb==='off')}${lbs.map(d=>tb('blz',d.key,`Blitz #${d.num}`,dd.blz[d.key])).join('')}</div>`+
    `<div class="adj-h">DBs${best?` <small>best: #${best.num} ${esc(best.pl.last)}</small>`:''}</div><div class="adj-tools">${tb('sec','press','Press',dd.sec==='press')}${tb('sec','off','Off',dd.sec==='off')}${tb('sec','bail','Bail',dd.sec==='bail')}${best?tb('shade',1,'Shade safety',dd.shade)+tb('dbl',1,`Double #${best.num}`,dd.dbl):''}${tb('spy',1,'Spy the QB',dd.spy)}</div>`+
    `<div class="adj-h">Disguise</div><div class="adj-tools">${tb('disg','none','None',dd.disg==='none')}${tb('disg','rot',real==='1'?'Show 2-high · rotate to 1':'Show 1-high · rotate to 2',dd.disg==='rot')}${tb('disg','blitz','Show blitz · drop',dd.disg==='blitz')}</div>`+
    `<div class="adj-h">Jobs <small>tap a defender</small></div><div class="adj-tools">${tb('pr','cycle','Pressure: '+(dd.pr==='none'?'none':PRESS[dd.pr].nm),dd.pr!=='none')}${nAsg?tb('reset',1,`Reset ${nAsg} job${nAsg>1?'s':''}`,false):''}<button data-a="done" class="dadj-done">Done</button></div>`;
  dRowFade(m);dCamRoom();
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{ac();haptic('light');const a=b.dataset.a,v=b.dataset.v;
    if(a==='done')return dadjClose();
    if(a==='blz')dd.blz[v]=!dd.blz[v];else if(a==='reset')dd.asg={};
    else if(a==='pr'){const ks=Object.keys(PRESS);dd.pr=ks[(ks.indexOf(dd.pr)+1)%ks.length]}
    else if(a==='sh')dd.sh=dd.sh===+v?0:+v;else if(a==='shade'||a==='dbl'||a==='spy')dd[a]=dd[a]?0:1;
    else if(a==='disg')dd.disg=dd.disg===v?'auto':v;else dd[a]=dd[a]===v?0:v;
    dRe()});
}
/* portrait: the 3D presnap camera frames the formation above the open sheet (08t G3.uiB) */
function dCamRoom(){if(typeof G3==='undefined')return;const m=$('#dadjMenu'),on=m&&!m.hidden&&innerHeight>innerWidth;G3.uiB=on?Math.max(0,innerHeight-m.getBoundingClientRect().top-G3.h*.1):0}
/* a row that scrolls on (landscape) fades at its right edge until it is scrolled to the end */
function dRowFade(m){m.querySelectorAll('.adj-tools').forEach(r=>{const u=()=>r.classList.toggle('more',r.scrollWidth-r.scrollLeft-r.clientWidth>4);r.onscroll=u;u()})}
function dasgRender(m,d,dd){
  const cv=d.cov||{},cur=cv.type==='man'?`Man on #${cv.tgt.num}`:cv.type==='zone'?ASG_N[cv.k]||'Zone':cv.type==='spy'?'Spy':cv.cont?'Contain':cv.type==='rush'?(d.role==='DL'?'Rush':'Blitz'):'—',a=dd.asg[d.key];
  m.innerHTML=`<div class="adj-h">#${d.num} ${esc(d.pl.last)} <small>${d.role} · now: ${esc(cur)}</small></div>`+
    (S.dpick?`<div class="adj-none dadj-pick">Tap the receiver he should cover</div>`:'')+
    `<div class="adj-tools dasg">${ASG.map(([k,l])=>`<button data-g="${k}" aria-pressed="${!!(a&&a.k===k)}">${l}</button>`).join('')}<button data-g="def">Default</button><button data-g="back" class="dadj-done">Back</button></div>`;
  m.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ac();haptic('light');const g=b.dataset.g;
    if(g==='back'){S.dsel=null;S.dpick=null;return dadjRender()}
    if(g==='def'){delete dd.asg[d.key];S.dpick=null}
    else if(g==='man'){S.dpick=d.key;hint('Tap the receiver to cover');return dadjRender()}
    else{dd.asg[d.key]={k:g};S.dpick=null}
    dRe()});
}
/* a tap on the field while the menu is open (06-input): a defender opens his job; after Man… a receiver is the man */
function dadjTap(sx,sy){
  const m=$('#dadjMenu');if(S.phase!=='presnap'||meOff()||!m||m.hidden)return false;
  if(S.dpick){const [wx,wy]=toWorld(sx,sy);let r=null,rd=3;for(const o of OFF){if(!eligible(o))continue;const d=hyp(o.x-wx,(o.y-wy)*.8);if(d<rd){rd=d;r=o}}
    if(r){const dd=ddInit();dd.asg[S.dpick]={k:'man',tgt:r.key};S.dpick=null;haptic('light');toast(`Man on #${r.num} ${r.pl.last}`);dRe();return true}}
  const d=defenderAt(sx,sy);if(d){S.dsel=d.key;S.dpick=null;if(d!==S.ctrl)switchDefender(d);else haptic('light');dadjRender();return true}
  return false;
}
/* the pill and menu belong to the defense's presnap only (checked on the HUD tick) */
function dbarTick(){const b=$('#dsnapBar');if(!b||b.hidden)return;if(!(S.phase==='presnap'&&(!uOff()||S.h2h)&&$('#call').hidden&&!S.ff))dbarHide()}
if(typeof hud==='function'&&!hud.d7){const h0=hud;hud=function(){const r=h0.apply(this,arguments);try{dbarTick()}catch(e){}return r};hud.d7=1}

/* ---------- assignment marks: zone bubbles, man lines, blitz arrows (the 3D view's turf, while the menu is open) ---------- */
function dMarks(){
  const out=[],L=S.los;
  for(const d of DEF){const cv=d.cov;if(!cv)continue;
    if(cv.type==='zone'){const deep=!!cv.deep;out.push({k:'zone',d,x:cv.x,y:cv.y,rx:deep?4.4:2.8,ry:Math.min(deep?7.6:4.8,cv.r*.52),c:deep?'#3D8BFF':cv.k==='flat'?'#B48CFF':'#FFD23F',pts:[[d.x,d.y],[cv.x,cv.y]]})}
    else if(cv.type==='man'&&cv.tgt)out.push({k:'man',d,pts:[[d.x,d.y],[cv.tgt.x+(cv.top?2.5:0),cv.tgt.y]]});
    else if(cv.type==='spy')out.push({k:'spy',d,pts:[[d.x,d.y],[Q?Q.x+1.4:L-3,Q?Q.y:S.ballY]]});
    else if(cv.type==='rush'&&(cv.blz||cv.cont||d.role!=='DL'||cv.gy!=null)){const gy=cv.gy!=null?cv.gy:d.y;out.push({k:'blitz',d,pts:[[d.x,d.y],[L-.5,gy],[Q?Q.x+1.2:L-4,lerp(gy,Q?Q.y:S.ballY,.55)]]})}
    else if(cv.type==='rush')out.push({k:'rush',d,pts:[[d.x,d.y],[L-1.2,lerp(d.y,Q?Q.y:S.ballY,.25)]]})}
  return out;
}
const DM={g:null,z:[],sig:''};
function dMarks3D(){
  const m=$('#dadjMenu'),on=S.phase==='presnap'&&(!uOff()||S.h2h)&&m&&!m.hidden&&DEF.length>0;
  if(!DM.g){if(!on||!G3.ov||!G3.ov.group)return;DM.g=new THREE.Group();G3.ov.group.add(DM.g);
    for(let i=0;i<11;i++){const r=g3Ring(.9,1,'#FFD23F',.95),f=new THREE.Mesh(new THREE.CircleGeometry(1,40).rotateX(-Math.PI/2),g3Basic('#FFD23F',.2));f.renderOrder=2;f.visible=false;DM.g.add(r,f);DM.z.push([r,f])}
    const rib=c=>{const x=new THREE.Mesh(new THREE.BufferGeometry(),g3Basic(c,.92,{side:THREE.DoubleSide}));x.renderOrder=3;x.frustumCulled=false;DM.g.add(x);return x};
    DM.man=rib('#FFFFFF');DM.blz=rib('#FF4B3A');DM.spy=rib('#FF9A2E');DM.drop=rib('#E8EEF5');DM.drop.material.opacity=.5}
  DM.g.visible=!!on;if(!on)return;
  const mk=dMarks();let zi=0;const L={man:[],blz:[],spy:[],drop:[]};let sig='';
  for(const x of mk){sig+=x.k+x.pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(';')+'|';
    if(x.k==='zone'){if(zi<DM.z.length){const [r,f]=DM.z[zi++];r.visible=f.visible=true;r.position.set(x.x,.03,x.y);f.position.set(x.x,.026,x.y);r.scale.set(x.rx,1,x.ry);f.scale.set(x.rx,1,x.ry);r.material.color.set(x.c);f.material.color.set(x.c)}
      L.drop.push({pts:x.pts,dash:1,w:.07})}
    else if(x.k==='man')L.man.push({pts:x.pts,dash:1,w:.1});else if(x.k==='spy')L.spy.push({pts:x.pts,dash:1,w:.12});else L.blz.push({pts:x.pts,w:x.k==='rush'?.1:.17})}
  for(;zi<DM.z.length;zi++){DM.z[zi][0].visible=DM.z[zi][1].visible=false}
  if(sig!==DM.sig){DM.sig=sig;for(const k of ['man','blz','spy','drop']){const msh=DM[k];msh.geometry.dispose();msh.geometry=L[k].length?g3RouteGeo(L[k]):new THREE.BufferGeometry();msh.visible=L[k].length>0}}
}
if(typeof g3Overlays==='function'&&!g3Overlays.d7){const o0=g3Overlays;g3Overlays=function(now){o0(now);try{dMarks3D()}catch(e){console.warn('dMarks3D',e)}};g3Overlays.d7=1}
