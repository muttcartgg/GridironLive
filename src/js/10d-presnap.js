/* =========================================================
   10e · Offensive pre-snap (step 7B): motion (jet, orbit, across, return) and shifts, the defense's motion tells
   (man travels with him, zone bumps and rotates) with a QB read cue, audibles (four slots per personnel group,
   LG.aud), the kill call (check-with-me), hot routes, protections (slide, max protect, RB chip, hot read) and the
   CPU offense's motion by scheme.
   Hooks: 05 startPlay asks moFoul() before the snap and runs applyMotion() and slideSnap() at it; 09 runs
   motionTick() every presnap frame; 06 sends a tapped receiver to showHot(). The defense's per-snap disguise
   (S.disg = {show, real}, set by the defensive pre-snap code) lowers the read cue's accuracy when present.
   Coordinates: x downfield (the offense attacks +x), y across (0..FW); the ball is at (S.los, S.ballY).
   Two players (10f, S.h2h): the offense always has a human at it, so hOff() stands where the CPU / user split was.
   ========================================================= */
const hOff=()=>uOff()||!!S.h2h;

/* ---------- motion: the man, the type, the path ---------- */
const MOTIONS=[['jet','Jet','Full speed across'],['orbit','Orbit','Loops behind the QB'],['across','Across','To the other side'],['ret','Return','Out and back']];
const MO_SPD={jet:.97,orbit:.84,across:.5,ret:.56};
const moSide=p=>Math.sign(p.y-S.ballY)||-(S.flip||1);
/* waypoints (field x, y) from where he stands; nothing ends moving toward the line (illegal at the snap) */
function moPath(p,k){
  const L=S.los,b=S.ballY,s=moSide(p),qx=Q.x,gun=qx<L-3,ay=Math.abs(p.y-b),cl=y=>clamp(y,2.5,FW-2.5);
  if(k==='jet'){const lane=gun?qx+1.05:qx-1.35;return [[lane,cl(b+s*clamp(ay*.45,1.5,6))],[lane,cl(b-s*3)],[lane,cl(b-s*Math.max(8,ay*.55))]]}
  if(k==='orbit'){const cx=Math.min(qx-1,L-3.6),r=2.6,out=[[cx+1.3,cl(b+s*Math.max(2.6,Math.min(ay*.5,6)))]];
    for(let a=90;a<=270;a+=30){const t=a*Math.PI/180;out.push([cx+r*Math.cos(t),cl(b+s*r*Math.sin(t))])}out.push([cx,cl(b-s*4.4)]);return out}
  if(k==='across'){const dx=Math.min(p.x,gun?L-2.4:qx-1.25),ye=cl(b-s*clamp(ay*.5,4.5,9));return [[dx,cl(p.y-s*.8)],[dx,ye]]}
  if(k==='ret'){const dir=ay<6?s:-s;return [[p.x,cl(p.y+dir*4.5)],[p.x,p.y]]}
  return null;
}
/* seconds until a jet man crosses the ball (negative: already past it) */
function jetEta(p){const v=p.vy;return Math.abs(v)<1?9:(S.ballY-p.y)/v}
function moStart(p,k){
  if(S.phase!=='presnap'||!p||!P.includes(p)||!eligible(p)||p===Q||S.motion&&!S.motion.done||!MO_SPD[k])return false;
  formSnap();const wp=moPath(p,k);if(!wp)return false;
  const m=S.motion={p,k,wp,i:0,t:0,t0:S.preT||0,done:false,x0:p.x,y0:p.y,rt:0};
  p.optDone=false;moTellStart(m);haptic('light');
  if(hOff()&&!S.ff){hint(k==='jet'?'Jet motion · snap as he nears the QB':k==='ret'?'Return motion · watch who travels with him':'Motion · snap any time');moTag()}
  return true;
}
function motionTick(dt){
  if(S.phase!=='presnap'||!dt)return;S.preT=(S.preT||0)+dt;
  cpuMoTick();shiftTick();
  const m=S.motion;moTag();if(!m||m.done)return;
  const p=m.p;if(!P.includes(p)){S.motion=null;return}   // re-formed underneath it (an audible): the motion is off
  m.t+=dt;let w=m.wp[m.i],dx=w[0]-p.x,dy=w[1]-p.y,d=hyp(dx,dy);
  while(m.i<m.wp.length-1&&d<.6){m.i++;w=m.wp[m.i];dx=w[0]-p.x;dy=w[1]-p.y;d=hyp(dx,dy)}
  if(m.i>=m.wp.length-1&&d<.3){m.done=true;m.doneT=S.preT;p.vx=p.vy=0;moTellStop(m);moRoute(p);if(m.k==='jet'&&S.moAuto)moSnapNow();return}
  const top=p.spd*MO_SPD[m.k],last=m.i===m.wp.length-1,sp=Math.min(top,1.6+m.t*10,last?d*3.2+.7:top),k=Math.min(1,dt*(m.k==='jet'?9:7));
  p.vx+=(dx/d*sp-p.vx)*k;p.vy+=(dy/d*sp-p.vy)*k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.phase+=hyp(p.vx,p.vy)*dt*1.85;p.face=p.vx<-2.8?-1:1;
  moTell(m,dt);
  if((m.rt+=dt)>.12){m.rt=0;moRoute(p)}   // his route line moves with him
  if(m.k==='jet'){const e=jetEta(p);
    if(!hOff()&&S.cpuMo&&S.cpuMo.k==='jet'&&e>0&&e<=.32)aiSnapT=Math.min(aiSnapT,.01);   // the CPU QB times it
    if(S.moAuto&&e>0&&e<=.3){S.moAuto=false;moSnapNow()}
    const sg=$('#snapGo');if(sg)sg.classList.toggle('mo-now',hOff()&&e>.12&&e<.5)}
}
function moSnapNow(){if(S.phase==='presnap'&&S.pc&&hOff()){$('#snapBar').hidden=true;adjClose();startPlay(S.pc)}}
/* the man's route from where he is now (inside = toward the ball from the side he is on, or heading to) */
function moRoute(p){
  const b=S.ballY,side=Math.abs(p.y-b)>1.5?Math.sign(p.y-b):(Math.sign(p.vy)||moSide(p));
  if(p.relR){relPreview(p);return}
  if(p.blocker||!p.rname||!ROUTES[p.rname])return;setRoute(p,p.rname,-side);
}
/* at the snap (05 startPlay): routes start from his spot; a man still moving keeps his speed into it */
function applyMotion(){
  S.moSnap=null;MOTAG.hidden=true;$('#snapGo').classList.remove('mo-now');const m=S.motion;if(!m||!P.includes(m.p))return;const p=m.p,moving=!m.done&&hyp(p.vx,p.vy)>1;
  const ms=S.moSnap={p,k:m.k,moving,eta:m.k==='jet'&&moving?jetEta(p):null,tm:null};
  moRoute(p);if(!moving){p.vx=p.vy=0}
  if(ms.eta!=null){ms.tm=ms.eta<0?'late':ms.eta>.5?'early':'on time';if(hOff()&&!S.ff&&!S.auto)toast('Jet timing · '+ms.tm);
    /* on time: the second level has to respect the mesh for a beat */
    if(ms.tm==='on time')for(const d of DEF)if(d.role==='LB'||d.role==='S')d.react=Math.max(d.react||0,.22)}
  moTellStop(m);
}

/* ---------- the defense's tells: man travels, zone bumps and rotates; the QB's read cue ---------- */
function moTellStart(m){
  const p=m.p,end=m.wp[m.wp.length-1],tot=(m.k==='ret'?m.wp[0][1]:end[1])-p.y,dir=Math.sign(tot)||1,mag=.45+.55*Math.min(Math.abs(tot),14)/14;
  m.def=DEF.find(d=>d.cov&&d.cov.type==='man'&&d.cov.tgt===p)||null;m.bump=[];
  if(m.def)m.defOff=clamp(m.def.y-p.y,-1.6,1.6);
  /* the zone defender over him widens with him (part way); the rest of the zone slides, the safeties rotate */
  let over=null,od=1e9;if(!m.def)for(const d of DEF){if(d.role==='DL'||!d.cov||d.cov.type!=='zone')continue;const k=Math.abs(d.y-p.y)+Math.max(0,d.x-S.los-9)*.5;if(k<od){od=k;over=d}}
  for(const d of DEF){if(d===m.def||d.role==='DL'||!d.cov)continue;let a=0;
    if(d===over)a=Math.min(Math.abs(tot)*.35,4);
    else if(d.cov.type==='zone')a=d.role==='S'?2.8:d.role==='LB'?1.6:1;
    else if(d.cov.type==='man'&&d.role==='S')a=1.1;
    if(m.k==='ret')a*=.6;if(a)m.bump.push([d,d.y,a*dir*(d===over?1:mag)])}
  /* the cue: right most of the time, more often for a heady QB, less against a disguised shell */
  const truth=m.def?'man':'zone',awr=Q&&Q.pl?Q.pl.awr||3:3,dg=S.disg;let acc=clamp(.68+.09*(awr-3),.5,.94);
  if(dg&&dg.show&&dg.real&&dg.show!==dg.real)acc-=.2;
  S.moRead={truth,shown:Math.random()<acc?truth:truth==='man'?'zone':'man',acc:+acc.toFixed(2)};
}
function moTell(m,dt){
  const f=Math.min(1,m.t/.9),e=f*f*(3-2*f);
  for(const [d,y0,a] of m.bump){const ny=clamp(y0+a*e,1.5,FW-1.5);d.vy=f<1?(ny-d.y)/dt:0;d.y=d.homeY=ny;d.phase+=Math.abs(d.vy)*dt*1.85}
  const d=m.def;if(d){const ty=clamp(m.p.y+m.defOff,1.5,FW-1.5),ny=d.y+(ty-d.y)*Math.min(1,dt*2.8);d.vy=(ny-d.y)/dt;d.y=d.homeY=ny;d.phase+=Math.abs(d.vy)*dt*1.85}
}
function moTellStop(m){for(const [d] of m.bump||[])d.vy=0;if(m.def)m.def.vy=0}
/* the read cue: a small tag beside the QB (3D), and in the Adjust menu header */
const MOTAG=(()=>{const e=document.createElement('div');e.id='moTag';e.hidden=true;e.setAttribute('aria-live','polite');(document.getElementById('app')||document.body).appendChild(e);return e})();
function moTag(){
  const r=S.moRead,show=!!r&&S.phase==='presnap'&&hOff()&&!S.ff&&!S.auto&&Q&&typeof is3D==='function'&&is3D()&&typeof fieldToScreen==='function';
  if(!show){if(!MOTAG.hidden)MOTAG.hidden=true;return}
  const [sx,sy,ok]=fieldToScreen(Q.x-1.4,Q.y,2.6),cr=G3.cv&&G3.cv.getBoundingClientRect?G3.cv.getBoundingClientRect():{left:0,top:0};
  if(!ok){MOTAG.hidden=true;return}
  const t=r.shown==='man'?'Man':'Zone';if(MOTAG.dataset.t!==t){MOTAG.dataset.t=t;MOTAG.className=r.shown;MOTAG.textContent=t}
  MOTAG.style.transform=`translate(${Math.round(cr.left+sx)}px,${Math.round(cr.top+sy)}px) translate(-50%,-100%)`;MOTAG.hidden=false;
}

/* ---------- shifts: re-align in the same personnel, then everyone sets for a second ---------- */
function shiftForms(pc){
  const f=pc&&FORMS[pc.form];if(!f)return [];const rk=JSON.stringify(f.roles||{});
  return Object.keys(FORMS).filter(k=>k!==pc.form&&FORMS[k].pers===f.pers&&JSON.stringify(FORMS[k].roles||{})===rk);
}
function moShift(form){
  const u=hOff(),base=u?S.pc:S.aiPlay;if(S.phase!=='presnap'||!base||!FORMS[form]||S.motion&&!S.motion.done)return false;
  formSnap();const pc=Object.assign({},base,{form,shiftOf:base.shiftOf||base.form});if(u)S.pc=pc;else S.aiPlay=pc;
  setupFormation(pc,S.flip);
  let T=0;for(const p of P){if(p._gx==null)continue;const d=hyp(p._gx-p._g0x,p._gy-p._g0y);p._gT=p.side==='o'?clamp(.55+d*.085,.7,1.7):clamp(.5+d*.05,.6,1.3);T=Math.max(T,p._gT)}
  S.shift={at:S.preT||0,setAt:null,T,form,ok:false};haptic('light');
  if(hOff()&&!S.ff)hint('Shift · set a second, then snap');
  return true;
}
function shiftTick(){
  const sh=S.shift;if(!sh)return;
  if(sh.setAt==null){if(!OFF.some(p=>p._gx!=null)){sh.setAt=S.preT;if(hOff()&&!S.ff)hint('Set… one second')}}
  else if(!sh.ok&&S.preT-sh.setAt>=1){sh.ok=true;if(hOff()&&!S.ff)hint('Set · snap it')}
}
/* pre-snap fouls of our own making (05 startPlay, before the snap): a shift not set for a second, or a man in
   motion moving toward the line. Only with penalties on, and only the user's offense (the CPU is always legal) */
function moFoul(){
  if(!hOff()||S.ff||S.auto)return false;const sh=S.shift,m=S.motion;if(!sh&&!m)return false;
  if(typeof penMul!=='function'||!penMul()||typeof penPre!=='function')return false;
  let k=null,why='';
  if(sh&&(sh.setAt==null||S.preT-sh.setAt<1||m&&m.t0<sh.setAt+1)){k='ish';why=' · not set for a second'}
  else if(m&&!m.done&&m.p.vx>1.2){k='imo';why=' · moving toward the line'}
  if(!k)return false;S.motion=null;S.shift=null;penPre({k,side:'o'},why);return true;
}

/* ---------- the CPU offense: motion and shifts by scheme ---------- */
const CPU_MO={Spread:{p:.36,k:['jet','jet','across','ret'],sh:.06},'Air Raid':{p:.32,k:['jet','jet','ret'],sh:.04},Pro:{p:.2,k:['across','ret','orbit'],sh:.3},Power:{p:.14,k:['across','ret'],sh:.18},Option:{p:.26,k:['orbit','jet'],sh:.05}};
function cpuMoPlan(){
  S.cpuMo=null;const pc=S.aiPlay;if(hOff()||S.ff||!pc||pc.special||playStyle()==='rtg')return;
  const sc=schemeOf(offT()),c=CPU_MO[sc]||CPU_MO.Spread,r=Math.random();
  if(pc.run&&pc.run.jet&&KP[pc.run.carrier]){S.cpuMo={k:'jet',key:pc.run.carrier};return}
  if(pc.mo&&KP[pc.mo[0]]){S.cpuMo={k:pc.mo[1],key:pc.mo[0]};return}
  if(r<c.sh){const fs=shiftForms(pc);if(fs.length){S.cpuMo={sh:pick(fs)};return}}
  if(r<c.sh+c.p){const k=pick(c.k),ck=pc.run&&pc.run.carrier,cand=['H','Z','X','Y'].map(x=>KP[x]).filter(p=>p&&eligible(p)&&p!==Q&&p.key!==ck);if(cand.length)S.cpuMo={k,key:cand[0].key}}
}
/* it starts once you have called your defense (the snap count waits for it) */
function cpuMoTick(){
  const c=S.cpuMo;if(!c||c.go||hOff()||!(aiSnapT>0)||!$('#call').hidden)return;c.go=true;
  if(c.sh){if(moShift(c.sh))aiSnapT=S.shift.T+1.3;return}
  if(!moStart(KP[c.key],c.k))return;c.on=true;aiSnapT=c.k==='jet'?6:c.k==='ret'?2.4:c.k==='orbit'?2.1:1.5;
}

/* ---------- jet / fly sweeps: the motion man takes the handoff on the move ---------- */
function pbAdd(p){p.id=PLAYBOOK.length;PLAYBOOK.push(p);p.tab=tabOf(p);let dp=0,sd=0;
  for(const k in p.r){const rt=ROUTES[p.r[k]];if(!rt)continue;const mx=Math.max(...rt.w.map(w=>w[0]));dp=Math.max(dp,rt.stop?mx:Math.max(mx,22));if(SIDE_R.has(p.r[k]))sd++}
  p.depth=dp;p.side=sd;p.quick=p.cat==='pass'&&dp<=8&&!p.pa;p.v=p.v||''}
[RN('Fly Sweep','Singleback',{carrier:'H',gap:-11,jet:true},null,{v:'ml'}),RN('Trips Jet','Gun Trips',{carrier:'H',gap:-11,jet:true},null,{v:'mb'}),
 RN('Bunch Jet','Gun Bunch',{carrier:'Z',gap:-10,jet:true},null,{v:'m'}),
 PL('Jet Arrow','pass','Gun Doubles',{X:'glance',H:'flat',Y:'seam',Z:'post',R:'check'},{pa:true,mo:['H','jet'],v:'3m'})].forEach(p=>{if(!playByName(p.name))pbAdd(p)});
/* a jet call snapped without motion: he goes in jet motion and the QB times the snap */
function jetAuto(){
  const pc=S.pc,r=pc&&pc.run,key=r&&r.jet?r.carrier:pc&&pc.mo&&pc.mo[1]==='jet'?pc.mo[0]:null;
  if(!key||S.motion||S.shift)return false;const c=KP[key];if(!c||c===Q||!moStart(c,'jet'))return false;
  S.moAuto=true;hint('Jet motion · the QB times the snap');return true;
}
{const sg=$('#snapGo'),f=sg.onclick;sg.onclick=e=>{if(S.phase==='presnap'&&S.pc&&hOff()&&!S.auto&&jetAuto())return;if(f)f.call(sg,e)}}

/* ---------- protections: slide, max protect, RB chip, hot read (05 startPlay calls slideSnap at the snap) ---------- */
function slideSnap(pl){
  if(!hOff()||pl.type!=='pass')return;const pr=S.prot||{};
  if(S.slide)for(const d of DEF)if(d.cov&&d.cov.type==='rush'&&Math.sign(d.y-S.ballY)===S.slide)d.rep=-.5;
  if(pr.max&&!pl.screen)for(const p of OFF)if(p!==Q&&eligible(p)&&(p.role==='TE'||p.role==='RB')){p.route=null;p.rpath=null;p.cont=null;p.blocker=true;p.relR=null;p.rname='block'}
  if(pr.chip&&!pr.max&&!pl.screen&&RB&&RB!==Q&&RB.role==='RB'&&!RB.relR){const k=RB.rname&&ROUTES[RB.rname]&&!RB.blocker?RB.rname:'check';RB.route=null;RB.cont=null;RB.blocker=true;RB.relR=k;RB.chip=true}
  for(const p of OFF)if(p.relR){p.relT=p.chip?.95:p.role==='RB'?1:1.15;if(p.chip)p.chipD=chipTarget(p)}
  hotSnap(pl);
}
/* the outermost rusher on his side (or the slide's open side) */
function chipTarget(p){const b=S.ballY,s=S.slide?-S.slide:moSide(p);let best=null,bv=-1;for(const d of DEF){if(!d.cov||d.cov.type!=='rush'||Math.sign(d.y-b)!==s)continue;const v=Math.abs(d.y-b);if(v>bv){bv=v;best=d}}return best}
/* a blitz the protection can't block: the hot receiver sight-adjusts to a quick route and the QB knows it */
function hotSnap(pl){
  const pr=S.prot||{};if(!pr.hot)return;
  const rush=DEF.filter(d=>d.cov&&d.cov.type==='rush').length,blk=OFF.filter(p=>p.blocker&&p!==Q).length;pl.blitzN=rush-blk;if(rush<=blk)return;
  let h=pr.hot!=='auto'?KP[pr.hot]:null;
  if(!h||h.blocker||!h.route){h=null;let bc=9;for(const p of OFF){if(!eligible(p)||p.blocker||!p.route||p===Q)continue;const c=(RDC[p.rname]!=null?RDC[p.rname]:2)+(p===RB?.6:0);if(c<bc){bc=c;h=p}}}
  if(!h)return;
  if((RDC[h.rname]!=null?RDC[h.rname]:2)>=2){const s=Math.sign(h.y-S.ballY)||1;setRoute(h,Math.abs(h.y-S.ballY)>8?'slant':'stick',-s)}
  pl.hotR=h;if(!S.ff&&!S.auto&&hOff())toast(`Blitz · hot read #${h.num} ${h.pl.last}`);
}
/* the CPU / autopilot QB looks to the hot receiver first */
{const qr=qbReads;qbReads=function(pl){qr(pl);if(pl.hotR&&pl.rd&&pl.rd.includes(pl.hotR)){pl.rd=[pl.hotR,...pl.rd.filter(r=>r!==pl.hotR)];pl.blitzRead=true}}}
/* block-and-release and the chip: he blocks (or chips the edge) for a beat, then releases into his route */
function relGo(p){const e=p.eng;if(e&&e.engBy===p){e.engBy=null;e.engaged=false}p.eng=null;p.engaged=false;p.tgt=null;p.blocker=false;
  const k=p.relR;p.relR=null;p.relT=null;p.chipD=null;p.chip=false;const side=Math.sign(p.y-S.ballY)||1;setRoute(p,k||'check',-side)}
{const ba=blockAI;blockAI=function(p,dt){const pl=play;
  if(p.relR&&p.relT!=null&&pl&&pl.type==='pass'&&p.stun<=0){
    if(pl.thrown||pl.scramble||pl.t>=p.relT){relGo(p);return runRoute(p,dt)}
    const d=p.chipD;if(d&&!p.chipped&&d.stun<=0&&!d.immune){const ux=Q.x-d.x,uy=Q.y-d.y,n=hyp(ux,uy)||1;steer(p,d.x+ux/n*.9,d.y+uy/n*.9,p.spd,dt);
      if(hyp(d.x-p.x,d.y-p.y)<1.35){p.chipped=true;d.rep=Math.min(d.rep||0,-.6);d.stun=Math.max(d.stun||0,.14);setAnim(p,'block',.3);p.relT=Math.min(p.relT,pl.t+.12);sfx('cut')}return}}
  return ba(p,dt)}}
function relPreview(p){const r=p.relR,keep=[p.blocker,p.rname];setRoute(p,r,-(Math.sign(p.y-S.ballY)||1));p.route=null;p.cont=null;p.blocker=keep[0];p.rname=keep[1];if(p.rpath)p.rpath=[[p.x-.5,p.y],...p.rpath]}

/* ---------- hot routes: the new shapes ---------- */
Object.assign(ROUTES,{option:{w:[[6,0]]},smart:{w:[[10,0],[9,1.5]],stop:true}});
Object.assign(RDC,{option:1,smart:2,brel:0,chip:0});
/* smart: a curl that settles just past the first-down marker */
{const sr=setRoute;setRoute=function(p,name,inD){if(name==='smart'){const d=clamp(Math.round(S.firstDownX-S.los)+1,5,16);ROUTES.smart.w=[[d,0],[d-1.2,1.5]]}return sr(p,name,inD)}}
/* option: a six-yard stem, then sit down against zone or break away from a man defender's leverage */
function setPath(p,pts,stop){p.route=pts.map(([x,y])=>[Math.min(119.4,x),clamp(y,1,FW-1)]);p.wi=0;p.stop=!!stop;const all=[[p.x,p.y],...p.route],a=all[all.length-2],z=all[all.length-1],dx=z[0]-a[0],dy=z[1]-a[1],d=hyp(dx,dy)||1;
  p.cont=p.stop?null:[clamp(z[0]+dx/d*40,0,119.4),clamp(z[1]+dy/d*40,1.2,FW-1.2)];p.rpath=all}
function optBreak(p){p.optDone=true;const man=DEF.find(d=>d.cov&&d.cov.type==='man'&&d.cov.tgt===p&&d.stun<=0),inS=Math.sign(CEN-p.y)||1;
  if(man){const lev=Math.sign(man.y-p.y)===inS?-inS:inS;setPath(p,[[p.x+1.2,p.y+lev*6.5]],false);p.optK='break'}
  else{setPath(p,[[p.x+.3,p.y+inS*.6]],true);p.optK='sit'}routeBreak(p)}
{const rr=runRoute;runRoute=function(p,dt){if(p.rname==='option'&&!p.optDone&&play&&!play.scramble&&p.route&&p.wi<p.route.length){const w=p.route[p.route.length-1];if(hyp(w[0]-p.x,w[1]-p.y)<1.1)optBreak(p)}return rr(p,dt)}}
const HOT=[['slant','Slant'],['qout','Quick out'],['whip','Whip'],['stick','Stick'],['option','Option'],['smart','Smart'],['flat','Flat'],['drag','Drag'],['curl','Curl'],['out','Out'],
  ['go','Go'],['fade','Fade'],['seam','Seam'],['post','Post'],['corner','Corner'],['wheel','Wheel'],['block','Block'],['brel','Block & release'],['chip','Chip']];
const hotOK=(p,k)=>k==='chip'?p.role==='RB':k==='brel'?p.role==='RB'||p.role==='TE':true;
function hotRouteAt(sx,sy){
  if(!hOff()||S.phase!=='presnap'||!S.pc||S.auto)return false;
  const [wx,wy]=toWorld(sx,sy);let b=null,bd=2.6;for(const p of OFF){if(!eligible(p)||p===Q)continue;const d=hyp(p.x-wx,(p.y-wy)*.8);if(d<bd){bd=d;b=p}}
  if(!b)return false;showHot(b);return true;
}
function setHot(p,k){
  p.relR=null;p.chip=false;p.optDone=false;
  if(k==='block'){p.blocker=true;p.route=null;p.rpath=null;p.cont=null;p.rname='block'}
  else if(k==='brel'||k==='chip'){p.blocker=true;p.relR=k==='chip'?'check':p.role==='RB'?'swing':'flat';p.chip=k==='chip';relPreview(p);p.rname=k}
  else{p.blocker=false;const inD=Math.abs(p.y-S.ballY)<.6?-S.flip:(p.y<S.ballY?1:-1);setRoute(p,k,inD)}
}
function showHot(p){
  if(!p||S.phase!=='presnap'||!S.pc||!$('#call').hidden)return;   // only at the line, never over the call sheet
  const bar=$('#hotBar'),pc=S.pc,pass=pc&&(pc.cat==='pass'||pc.run&&pc.run.rpo),moOn=S.motion&&!S.motion.done,cur=p.rname||(p.blocker?'block':'');
  const rt=pass?HOT.filter(([k])=>hotOK(p,k)).map(([k,l])=>`<button data-r="${k}" aria-pressed="${cur===k}">${l}</button>`).join(''):'';
  bar.innerHTML=`<div class="hb-h"><b>#${p.num} ${esc(p.pl.last)} <small>${p.role}</small></b><button class="hb-x" data-x="1" aria-label="Close">Done</button></div>`+
    (pass?`<div class="hb-l">Hot route</div><div class="hb-r">${rt}</div>`:`<div class="hb-l">Run call · he blocks</div>`)+
    `<div class="hb-l">Motion${moOn?' · someone is already moving':''}</div><div class="hb-r">${MOTIONS.map(([k,l])=>`<button data-m="${k}"${moOn?' disabled':''}>${l}</button>`).join('')}</div>`;
  bar.hidden=false;hint('');
  {const sb=$('#snapBar'),ph=(bar.offsetParent||document.body).getBoundingClientRect();if(sb&&!sb.hidden){const r=sb.getBoundingClientRect();bar.style.bottom=Math.round(ph.bottom-r.top+8)+'px';bar.style.marginBottom='0px'}}   // just above the snap bar, never over it
  fitPanel(bar);
  bar.querySelectorAll('[data-r]').forEach(btn=>btn.onclick=()=>{ac();setHot(p,btn.dataset.r);bar.hidden=true;haptic('light')});
  bar.querySelectorAll('[data-m]').forEach(btn=>btn.onclick=()=>{ac();bar.hidden=true;moStart(p,btn.dataset.m)});
  bar.querySelector('[data-x]').onclick=()=>{ac();bar.hidden=true};
}

/* ---------- audibles: four slots per personnel group (LG.aud = {pers: [play name | 0, ...]}); coach's picks fill
   the empty ones. Custom plays (PLAYBOOK custom:true) are in the pool like any other ---------- */
const persOf=pc=>(pc&&FORMS[pc.form]||{}).pers||'11';
const audPool=pers=>PLAYBOOK.filter(p=>!p.hail&&!p.special&&FORMS[p.form]&&FORMS[p.form].pers===pers);
function audSet(pers){const a=LG&&LG.aud&&LG.aud[pers];return Array.isArray(a)?a:[]}
function audSlots(pc){
  const pers=persOf(pc),set=audSet(pers),out=[null,null,null,null],used=new Set([pc.id]);
  for(let i=0;i<4;i++){const n=set[i],p=n?audPool(pers).find(x=>x.name===n):null;if(p){out[i]={p,mine:1};used.add(p.id)}}
  if(out.some(x=>!x)){const picks=coachPicks(8,p=>FORMS[p.form]&&FORMS[p.form].pers===pers&&!p.hail&&p.tab!=='trick'&&!used.has(p.id));let j=0;
    for(let i=0;i<4;i++)if(!out[i]){while(j<picks.length&&used.has(picks[j].p.id))j++;if(j<picks.length){out[i]={p:picks[j].p,why:picks[j].short};used.add(picks[j].p.id);j++}}}
  return out;
}
function audWrite(pers,i,name){
  if(!LG)return;const A=LG.aud||(LG.aud={}),a=(Array.isArray(A[pers])?A[pers]:[0,0,0,0]).slice(0,4);while(a.length<4)a.push(0);a[i]=name||0;
  if(a.every(x=>!x))delete A[pers];else A[pers]=a;if(!Object.keys(A).length)delete LG.aud;if(typeof saveNow==='function')saveNow();
}

/* ---------- the kill call: two plays from the call sheet, one tap at the line switches ---------- */
const KILLB=(()=>{const b=document.createElement('button');b.id='snapKill';b.className='btn ghost sm';b.hidden=true;b.textContent='Kill';const g=$('#snapGo');g.parentNode.insertBefore(b,g);return b})();
KILLB.onclick=()=>{ac();killNow()};
function killBtn(){KILLB.hidden=!(S.kill&&S.pc&&hOff()&&S.phase==='presnap'&&S.kill!==S.pc);if(!KILLB.hidden)KILLB.title='Kill to '+S.kill.name}
function killNow(){if(!S.kill||S.phase!=='presnap'||!hOff())return;const k=S.kill,o=S.pc;haptic('medium');pickPlay(k);S.kill=o;toast('Kill, kill · '+k.name);killBtn();adjClose()}
function killHook(){
  const q=$('#callRow .cs-quick');if(!q||S.conv||!hOff())return;
  const b=document.createElement('button');b.className='cs-q kill';b.setAttribute('aria-pressed',String(!!S.killArm));
  b.innerHTML=S.killArm===2?`Kill call<small>Now the kill play</small>`:S.killArm?`Kill call<small>Pick the first play</small>`:`Kill call<small>Two plays · one tap</small>`;
  b.onclick=()=>{ac();S.killArm=S.killArm?0:1;S.killA=null;renderCall()};q.appendChild(b);
  if(S.killArm)$('#callHead').insertAdjacentHTML('beforeend',` · <span class="tag gold">${S.killArm===2?'Check-with-me · '+esc(S.killA.name)+' · now the kill play':'Check-with-me · pick the first play'}</span>`);
}
{const rc=renderCall;renderCall=function(){const r=rc.apply(this,arguments);killHook();return r}}
{const pp=pickPlay;pickPlay=function(pc){
  if(S.killArm&&pc&&S.phase==='presnap'&&hOff()&&!$('#call').hidden){
    if(S.killArm===1){S.killA=pc;S.killArm=2;haptic('light');renderCall();return}
    if(pc===S.killA)return;const a=S.killA;S.kill=pc;S.killArm=0;S.killA=null;pp.call(this,a);killBtn();toast(`Check-with-me · ${a.name}, kill to ${pc.name}`);return}
  const r=pp.apply(this,arguments);killBtn();return r}}

/* ---------- per-snap state; a re-form (a new play, an audible, a flip) calls off motion and shifts ---------- */
function presnapReset(){S.motion=null;S.moSnap=null;S.shift=null;S.prot={max:0,chip:0,hot:''};S.kill=null;S.killArm=0;S.killA=null;S.moRead=null;S.cpuMo=null;S.preT=0;S.moAuto=false;S.adjV='';S.adjSlot=0;KILLB.hidden=true;moTag()}
{const tp=toPresnap;toPresnap=function(){presnapReset();const r=tp.apply(this,arguments);if(S.phase==='presnap'&&!hOff())cpuMoPlan();return r}}
{const sf=setupFormation;setupFormation=function(){if(S.phase==='presnap'){if(S.motion){S.motion=null;S.moRead=null}S.shift=null;S.moAuto=false}return sf.apply(this,arguments)}}

/* ---------- the Adjust menu (one button on the snap bar) ---------- */
/* panels over the field stop under the scorebug, the pause button and the other top HUD (and the safe area) */
function safeTop(){const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';document.body.appendChild(d);const h=d.offsetHeight;d.remove();return h}
function hudTop(el){const r=el.getBoundingClientRect();let top=safeTop();
  for(const s of ['#sb','#pauseBtn','#wm','#wpG','#rcard','#toBtn']){const e=$(s);if(!e||e.hidden)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity<.05)continue;const q=e.getBoundingClientRect();if(!q.width||!q.height||q.top>innerHeight*.4)continue;if(q.right<=r.left||q.left>=r.right)continue;top=Math.max(top,q.bottom)}
  return top+8}
function fitPanel(el){if(!el||el.hidden)return;el.style.maxHeight='';const r=el.getBoundingClientRect(),t=hudTop(el);el.style.maxHeight=Math.max(110,Math.round(r.bottom-t))+'px'}
{const at=adjToggle;adjToggle=function(){const r=at.apply(this,arguments);if(!$('#adjMenu').hidden){hint('');fitPanel($('#adjMenu'))}return r}}
/* the quick look: men in the box, the safety shell, and what the motion showed */
function preRead(){const L=S.los,b=S.ballY;let box=0,hi=0;for(const d of DEF){if(d.x<L+6.5&&Math.abs(d.y-b)<5.4)box++;if(d.role!=='DL'&&d.x>L+9.5)hi++}return {box,shell:hi>=2?'2-high':hi===1?'1-high':'0-high'}}
function adjRender(){
  const pc=S.pc,m=$('#adjMenu');if(!pc)return;if(S.adjV==='aud'){adjAud(m);return fitPanel(m)}
  const pers=persOf(pc),slots=audSlots(pc),rd=preRead(),mr=S.moRead,pass=pc.cat==='pass'||!!(pc.run&&pc.run.rpo),pr=S.prot||(S.prot={max:0,chip:0,hot:''});
  const men=OFF.filter(p=>eligible(p)&&p!==Q),sel=men.find(p=>p.key===S.adjMan)||men.find(p=>p.key==='H')||men[0],moOn=!!(S.motion&&!S.motion.done),fs=shiftForms(pc);
  const recs=OFF.filter(p=>eligible(p)&&p!==Q&&!p.blocker),hotN=pr.hot==='auto'?'Auto':pr.hot&&KP[pr.hot]?`#${KP[pr.hot].num}`:'Off';
  m.innerHTML=`<div class="adj-read" aria-label="Pre-snap read"><span><b>${rd.box}</b> in the box</span><span><b>${rd.shell}</b></span>${mr?`<span class="mr ${mr.shown}">Motion read · <b>${mr.shown==='man'?'Man':'Zone'}</b></span>`:''}${S.shift?`<span class="${S.shift.ok?'ok':'wait'}">${S.shift.ok?'Set':'Setting…'}</span>`:''}</div>`+
    `<div class="adj-h">Audibles <small>${esc(pers)} personnel</small><button class="adj-edit" data-v="aud">Edit</button></div><div class="adj-aud">${slots.map((x,i)=>x?`<button data-au="${x.p.id}"${x.p===pc?' disabled':''}><b>${esc(x.p.name)}</b><small>${x.mine?'Your audible '+(i+1):esc(x.why||'Coach’s pick')}</small></button>`:`<button disabled><b>—</b><small>Empty</small></button>`).join('')}</div>`+
    (S.kill&&S.kill!==pc?`<div class="adj-tools"><button class="kill" data-t="kill">Kill to ${esc(S.kill.name)}</button></div>`:'')+
    `<div class="adj-h">Motion <small>${moOn?'he is moving · snap any time':'pick the man, then the motion'}</small></div><div class="adj-tools adj-men">${men.map(p=>`<button data-man="${p.key}" aria-pressed="${p===sel}">${p.role} #${p.num}</button>`).join('')}</div>`+
    `<div class="adj-tools">${MOTIONS.map(([k,l,s])=>`<button data-mo="${k}" title="${s}"${moOn?' disabled':''}>${l}</button>`).join('')}</div>`+
    (fs.length?`<div class="adj-h">Shift <small>same personnel · set a second, then snap</small></div><div class="adj-tools">${fs.map(f=>`<button data-sh="${esc(f)}"${moOn?' disabled':''}>${esc(f)}</button>`).join('')}</div>`:'')+
    (pc.cat==='pass'?`<div class="adj-h">Protection</div><div class="adj-tools"><button data-t="slide" aria-pressed="${!!S.slide}">Slide ${S.slide<0?'left':S.slide>0?'right':'off'}</button><button data-t="max" aria-pressed="${!!pr.max}">Max protect</button><button data-t="chip" aria-pressed="${!!pr.chip}"${pr.max?' disabled':''}>RB chip</button><button data-t="hot" aria-pressed="${!!pr.hot}">Hot read · ${hotN}</button></div>`:'')+
    (pass?`<div class="adj-h">Hot route <small>or tap a receiver on the field</small></div><div class="adj-tools">${recs.map(p=>`<button data-hr="${p.key}">${p.key==='R'?'RB':p.key} · ${esc(p.pl.last)}</button>`).join('')}</div>`:'')+
    `<div class="adj-h">Cadence</div><div class="adj-tools"><button data-t="flip">Flip</button><button data-t="hard" aria-pressed="${!!S.hard}">Hard count</button></div>`;
  m.querySelectorAll('[data-au]').forEach(b=>b.onclick=()=>{ac();haptic('light');pickPlay(PLAYBOOK[+b.dataset.au]);toast('Audible · '+S.pc.name)});
  m.querySelectorAll('[data-hr]').forEach(b=>b.onclick=()=>{ac();const p=KP[b.dataset.hr];adjClose();if(p)showHot(p)});
  m.querySelectorAll('[data-man]').forEach(b=>b.onclick=()=>{ac();S.adjMan=b.dataset.man;adjRender()});
  m.querySelectorAll('[data-mo]').forEach(b=>b.onclick=()=>{ac();adjClose();moStart(sel,b.dataset.mo)});
  m.querySelectorAll('[data-sh]').forEach(b=>b.onclick=()=>{ac();adjClose();moShift(b.dataset.sh)});
  const ed=m.querySelector('[data-v]');if(ed)ed.onclick=()=>{ac();S.adjV='aud';S.adjSlot=0;adjRender()};
  m.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{ac();const t=b.dataset.t;
    if(t==='flip'){S.flip*=-1;setupFormation(S.pc,S.flip)}
    else if(t==='kill'){return killNow()}
    else if(t==='hard'){S.hard=!S.hard;toast(S.hard?'Hard count on this snap':'Normal cadence')}
    else if(t==='slide'){S.slide=S.slide===0?-1:S.slide<0?1:0;toast(S.slide?`Slide protection ${S.slide<0?'left':'right'}`:'Base protection')}
    else if(t==='max'){pr.max=pr.max?0:1;if(pr.max)pr.chip=0;toast(pr.max?'Max protect · TE and RB stay in':'Base protection')}
    else if(t==='chip'){pr.chip=pr.chip?0:1;toast(pr.chip?'RB chips the edge, then releases':'RB chip off')}
    else if(t==='hot'){const ks=['','auto',...OFF.filter(p=>eligible(p)&&p!==Q&&!p.blocker).map(p=>p.key)],i=ks.indexOf(pr.hot);pr.hot=ks[(i+1)%ks.length];
      toast(!pr.hot?'Hot read off':pr.hot==='auto'?'Hot read · the QB picks vs a blitz':`Hot read · #${KP[pr.hot].num} ${KP[pr.hot].pl.last} vs a blitz`)}
    haptic('light');adjRender()});
  fitPanel(m);
}
/* Edit audibles: four slots for this personnel group, any play from the book (custom plays too) */
function adjAud(m){
  const pc=S.pc,pers=persOf(pc),set=audSet(pers),i=S.adjSlot||0,pool=audPool(pers),tabs={pass:'Pass',run:'Run',rpo:'RPO',pa:'PA',screen:'Screen',trick:'Trick',goal:'Goal'};
  m.innerHTML=`<div class="adj-h">Edit audibles <small>${esc(pers)} personnel · this dynasty</small><button class="adj-edit" data-v="">Done</button></div>`+
    `<div class="adj-slots">${[0,1,2,3].map(k=>`<button data-slot="${k}" aria-pressed="${k===i}"><em>${k+1}</em><b>${set[k]?esc(set[k]):'Coach’s pick'}</b></button>`).join('')}</div>`+
    `<div class="adj-h">Slot ${i+1} <small>tap a play</small>${set[i]?`<button class="adj-edit" data-clr="1">Use coach’s pick</button>`:''}</div>`+
    `<div class="adj-pool">${pool.map(p=>`<button data-ap="${p.id}" aria-pressed="${set[i]===p.name}"><b>${esc(p.name)}</b><small>${esc(p.form)} · ${tabs[p.tab]||p.tab}${p.custom?' · custom':''}</small></button>`).join('')}</div>`;
  m.querySelector('[data-v]').onclick=()=>{ac();S.adjV='';adjRender()};
  m.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{ac();S.adjSlot=+b.dataset.slot;adjRender()});
  const clr=m.querySelector('[data-clr]');if(clr)clr.onclick=()=>{ac();audWrite(pers,i,0);adjRender()};
  m.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>{ac();const p=PLAYBOOK[+b.dataset.ap];audWrite(pers,i,p.name);haptic('light');toast(`Audible ${i+1} · ${p.name}`);S.adjSlot=(i+1)%4;adjRender()});
}
