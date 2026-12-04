/* =========================================================
   10f · Two-player head-to-head: "Play a friend" (step 8C)
   An exhibition on one iPhone. P1's team is the engine's S.home side, P2's is S.away; S.h2h is the one flag every
   shared-file change hangs on, so with it off (one player) nothing here runs and the CPU plays as before.
   THE DYNASTY: the game runs on a deep copy of the league (LG is swapped for the copy at kickoff and the original comes
     back on exit); saveNow / flushSave / Saves.save / Saves.saveLive / snapshot do nothing while S.h2h is on, so no
     stats, records, saves or schedule changes. The final screen shows the box score.
   SEATS: whoever's team has the ball is on offense (the QB, then the ball carrier); the other player has a defender
     (S.ctrl, switching works) and the AI plays everyone else. meOff() answers "is THIS input's player on offense" for
     06 / 06b / 06c / 05j / 10d: a pad's poll sets H2H.cur; touch input belongs to the touch player.
   INPUT: each player picks Controller 1, Controller 2 or Touch. Pads come from navigator.getGamepads() indices 0 and 1
     or the shell's window.__NATIVE_PADS__=[{b,a,k},{b,a,k}] (ordered by connection); 06b's padPoll runs once per pad
     with that pad's own PAD state, stick and seat swapped in. Sticks: H2H.stk[i] per player; the engine reads the
     right one through the controlRunner / defAI / special-teams wrappers below.
   CALLS: two controllers pick at the same time on a split call screen (play art hidden, "LOCKED IN" hides the pick);
     with touch for either player, the calls go one at a time behind a pass-the-phone cover. Then both line up: the
     offense snaps, audibles, hot routes, motion; the defense switches, shifts, Adjusts.
   KICKS: P1 kicks with the meter as before; P2's field goals and extra points use the same meter (H2H away kick);
     kickoffs, onside choices, punts and PATs are each player's own call.
   ========================================================= */
const H2H={cfg:null,lg:null,cur:null,stk:[null,null],c2:null,ps:[{},{}],raw:[null,null],calling:false,picking:null,owner:null,oc:null,dc:null,
  ck:['LB0','LB0'],last:[null,null],sel:[{tab:'pass',i:0},{tab:'def',i:0}],lock:[false,false],pick:null,t:0,orig:null,np:-1,coverFor:null,log:[]};
const H2H_COL=['#3D8BFF','#FF4D5E'];   // P1 blue, P2 red: tags, cursors, covers
const H2H_SLOTS=[['Noon','Noon'],['Afternoon','Afternoon'],['Primetime','Night']];
const H2H_WX=['Clear','Rain','Snow','Wind'];
const H2H_Q=[[120,'2 min'],[180,'3 min'],[300,'5 min']];
const H2H_IN=[['pad0','Controller 1'],['pad1','Controller 2'],['touch','Touch']];
const H2H_PADK=['on','act','prev','hT','kind','used','pick','aud','thr','rs','flick','spr','sprP','ballT','cyc','lt','trig','trigT','nsig','legK','tickT','lastT','focus','layer','rep','repT'];   // each controller keeps its own focus ring and menu
const h2hLog=s=>{H2H.log.push(s);if(H2H.log.length>200)H2H.log.shift()};
/* a controller's own 06b state (PAD fields that belong to one device) */
const h2hPadInit=()=>({on:false,act:false,prev:[],hT:[],kind:'ps',used:0,pick:null,aud:0,thr:null,rs:null,flick:false,spr:false,sprP:null,ballT:0,cyc:0,lt:0,trig:-9,trigT:0,nsig:'',legK:'',tickT:0,lastT:0,focus:null,layer:null,rep:-1,repT:0});
const h2hPadCopy=()=>{const o={};for(const k of H2H_PADK)o[k]=Array.isArray(PAD[k])?PAD[k].slice():PAD[k];return o};
const h2hOffP=()=>S.poss==='home'?0:1, h2hDefP=()=>1-h2hOffP();
const h2hPI=p=>p&&S.away&&p.team===S.away?1:0;
const h2hTeam=i=>i?S.away:S.home;
const h2hPadOf=i=>{const v=H2H.cfg&&H2H.cfg.in[i];return v==='pad0'?0:v==='pad1'?1:null};
/* the touch player (both = touch for both: pass the phone; at the line the screen is the defense's, live it is the offense's) */
function h2hTouchP(){const c=H2H.cfg;if(!c)return null;const a=c.in[0]==='touch',b=c.in[1]==='touch';return a&&b?'both':a?0:b?1:null}
function h2hRole(i){return (S.poss==='home')===(i===0)?'o':'d'}
/* is the input being handled now (a pad's poll, else the touch player) on offense? 05j / 06 / 06b / 06c / 10d */
function meOff(){
  if(!S.h2h)return uOff();
  if(H2H.cur!=null)return h2hRole(H2H.cur)==='o';
  const t=h2hTouchP();if(t==='both')return S.phase==='live'||S.phase==='dead';
  return t!=null?h2hRole(t)==='o':uOff();
}
const h2hInputP=()=>{if(H2H.cur!=null)return H2H.cur;const t=h2hTouchP();return t==='both'?(meOff()?h2hOffP():h2hDefP()):t};

/* ---------- controllers by index: navigator.getGamepads() 0 and 1, else the shell's __NATIVE_PADS__ ---------- */
function h2hRawPads(){
  const out=[null,null];let l=[];try{l=navigator.getGamepads?[...navigator.getGamepads()]:[]}catch(e){}
  const web=l.filter(g=>g&&g.connected!==false&&g.buttons&&g.buttons.length).sort((a,b)=>(a.index||0)-(b.index||0));
  web.slice(0,2).forEach((gp,i)=>{const b=[];for(let k=0;k<18;k++){const x=gp.buttons[k];b.push(x&&(x.pressed||x.value>.5)?1:0)}out[i]={b,a:[0,1,2,3].map(k=>+gp.axes[k]||0),id:gp.id||'',k:''}});
  let N=window.__NATIVE_PADS__;if(!Array.isArray(N)&&window.__NATIVE_PAD__&&Array.isArray(window.__NATIVE_PAD__.b))N=[window.__NATIVE_PAD__];
  if(Array.isArray(N))N.slice(0,2).forEach((n,i)=>{if(!n||!Array.isArray(n.b))return;
    if(out[i]){if(n.b[17])out[i].b[17]=1;out[i].k=n.k||'';return}
    const b=[];for(let k=0;k<18;k++)b.push(n.b[k]?1:0);out[i]={b,a:Array.isArray(n.a)?[0,1,2,3].map(k=>+n.a[k]||0):[0,0,0,0],id:'',k:n.k||'',nat:1}});
  return out;
}
const h2hPadCount=()=>h2hRawPads().filter(Boolean).length;
{const ps0=padState;padState=function(){if(S.h2h&&H2H.cur!=null)return H2H.rawCur||null;return ps0.apply(this,arguments)}}
/* 06b's layers, per seat: the offense's pad never lands in the defense's menus and the other way round */
{const pl0=padLayer;padLayer=function(){
  if(!S.h2h||H2H.cur==null)return pl0.apply(this,arguments);
  const o=h2hRole(H2H.cur)==='o',skip=o?['#dadjMenu','#dsnapBar']:['#adjMenu','#hotBar','#snapBar'];
  for(const s of PAD_LAYERS){if(skip.includes(s))continue;const e=$(s);if(padVis(e))return e}return null}}
PAD_LAYERS.unshift('#h2hEnd','#h2hCover','#h2hX');
{const pu0=padUse;padUse=function(on){if(S.h2h&&!on)return;return pu0.apply(this,arguments)}}   // a touch never switches the other player's controller UI off
/* the light bars: each controller in its player's team colour (the shell's "pad" handler: lights[]) */
{const pn0=padNative;padNative=function(force){
  if(!S.h2h)return pn0.apply(this,arguments);
  const hex=c=>/^#[0-9a-f]{6}$/i.test(c||''),cols=[0,1].map(i=>{const t=h2hTeam(i);if(!t||!hex(t.c1))return H2H_COL[i];return lum(t.c1)<.05&&hex(t.c2)&&lum(t.c2)>lum(t.c1)?t.c2:t.c1}),lights=[null,null];   // a black primary would switch the light bar off: its second colour then
  for(const i of [0,1]){const pi=h2hPadOf(i);if(pi!=null)lights[pi]=cols[i]}
  const sig='h2h|'+lights.join(',');if(!force&&sig===PAD.nsig)return;PAD.nsig=sig;padPost({rumble:padSet('padRumble',true)!==false,lights,players:true})}}
/* rumble on the right controller: the pad whose input caused it, else every pad in the game; the touch player's on the
   phone itself (the shell's pad { phone }, so it never lands on the other player's controller) */
{const hp0=haptic;haptic=function(k){
  if(!S.h2h)return hp0.apply(this,arguments);
  if(!hapLevel())return;const t=performance.now(),w=HAPW[k]||1,kk=w>=3?'heavy':w===2?'medium':k==='selection'?'selection':'light';
  if(kk===H2H.hK&&t-(H2H.hT||0)<90)return;H2H.hK=kk;H2H.hT=t;
  const pads=[0,1].map(h2hPadOf).filter(x=>x!=null),tp=h2hTouchP(),ip=H2H.cur!=null?h2hPadOf(H2H.cur):null,nat=!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.pad);
  if(H2H.cur==null&&tp!=null){if(nat)padPost({phone:kk});else hp0.apply(this,arguments)}
  if(pads.length&&padSet('padRumble',true)!==false)padPost({pulse:kk,pads:ip!=null?[ip]:pads})}}

/* ---------- the per-frame poll: each player's controller in turn, with his PAD state, stick and seat ---------- */
{const pp0=padPoll;padPoll=function(){if(!S.h2h)return pp0.apply(this,arguments);return h2hPoll(pp0)}}
function h2hPoll(pp0){
  h2hTick();
  const raw=h2hRawPads(),tp=h2hTouchP();H2H.raw=raw;
  if(typeof tp==='number')H2H.stk[tp]=stick;
  for(const i of [0,1]){const pi=h2hPadOf(i);if(pi==null)continue;const st=raw[pi],ps=H2H.ps[i];if(!st&&!ps.on)continue;
    const T0=touch,swapC=i===1&&play&&play.st,C0=S.ctrl;
    Object.assign(PAD,ps);H2H.cur=i;H2H.rawCur=st;stick=H2H.stk[i];touch=null;if(swapC)S.ctrl=H2H.c2;
    try{
      if(!st)pp0();
      else if(h2hSplitOn()&&!S.paused)h2hSplitPad(i,st);
      else if(h2hGate(i,st))pp0();
    }catch(e){console.error(e)}
    finally{H2H.stk[i]=stick;for(const k of H2H_PADK)ps[k]=PAD[k];if(swapC){H2H.c2=S.ctrl;S.ctrl=C0}H2H.cur=null;H2H.rawCur=null;touch=T0;stick=typeof tp==='number'?H2H.stk[tp]:null}}
}
/* a pad's press edges without 06b (covers, the split sheet, a decision that is the other player's) */
function h2hEdges(st){const b=st.b,pr=PAD.prev||[];PAD.prev=b.slice();return k=>!!b[k]&&!pr[k]}
/* the other player's decision (a PAT, a kickoff, his kick meter) is not this pad's: it only keeps its edges fresh;
   the touchpad (or Create) calls this player's timeout */
function h2hGate(i,st){
  const own=H2H.owner;
  const menu=['#opt','#kick','#h2hCover','#call'].some(s=>padVis($(s)));
  if(own!=null&&own!==i&&menu&&!padVis($('#pausem'))&&!padVis($('#modal'))){const dn=h2hEdges(st);if(dn(PB.START))$('#pauseBtn').click();return false}
  if(padVis($('#h2hCover'))){const dn=h2hEdges(st);if(dn(PB.A)){const g=$('#h2cGo');if(g&&!g.disabled)g.click()}else if(dn(PB.START))$('#pauseBtn').click();return false}
  if(S.phase==='presnap'&&!H2H.calling&&!S.paused){const pr=PAD.prev||[];if((st.b[PB.TP]&&!pr[PB.TP])||(st.b[PB.SEL]&&!pr[PB.SEL])){h2hEdges(st);h2hTimeout(i);return false}}
  return true;
}

/* ---------- per-frame bookkeeping: no CPU snaps, clocks held while the calls are made, P2's play clock ---------- */
function h2hTick(){
  const now=performance.now(),real=Math.min(.05,(now-(H2H.t||now))/1000);H2H.t=now;
  if(S.phase==='over'||S.phase==='hub')return;
  aiSnapT=0;S.cpuMo=null;
  if(S.phase==='presnap'){
    if(H2H.calling){S.playClock=Math.max(S.playClock,LG.settings.pclock||25);S.clockHold=Math.max(S.clockHold||0,.25)}
    else if(!uOff()&&!S.conv&&!S.paused&&!S.ff){S.playClock-=real;if(S.playClock<=0){S.playClock=LG.settings.pclock||25;S.pc=null;penPre({k:'dog',side:'o'})}}}
  if(h2hTouchP()==null&&!touch&&stick&&!stick.pad)stick=null;
  const n=h2hPadCount();if(n!==H2H.np){H2H.np=n;padNative(true)}
}

/* ---------- the engine, both sides human: sticks per player (the wrappers swap the right one in) ---------- */
{const f=controlRunner;controlRunner=function(c){if(!S.h2h)return f.apply(this,arguments);const s=stick;stick=H2H.stk[h2hPI(c)];try{return f.apply(this,arguments)}finally{stick=s}}}
{const f=defAI;defAI=function(d){if(!S.h2h||d!==S.ctrl)return f.apply(this,arguments);const s=stick;stick=H2H.stk[h2hPI(d)];try{return f.apply(this,arguments)}finally{stick=s}}}
{const f=userTackle;userTackle=function(){if(!S.h2h||H2H.cur!=null)return f.apply(this,arguments);const p=h2hInputP(),s=stick;stick=H2H.stk[p];try{return f.apply(this,arguments)}finally{stick=s}}}
/* special teams: P1's man is S.ctrl (05e, the home side), P2's is H2H.c2; each steers with his own stick */
for(const nm of ['stRunner','stCover','stChase','stLooseAI','stRecvAir']){const f=window[nm];if(typeof f!=='function')continue;
  window[nm]=function(p){if(!S.h2h)return f.apply(this,arguments);const i=h2hPI(p),s=stick,c=S.ctrl,mine=nm==='stRunner'||p===H2H.c2;
    if(p===H2H.c2&&i===1)S.ctrl=p;stick=mine||p===S.ctrl?H2H.stk[i]:null;try{return f.apply(this,arguments)}finally{stick=s;if(p===H2H.c2&&i===1){H2H.c2=S.ctrl===p?p:H2H.c2;S.ctrl=c}}}}
{const f=stCtrlInit;stCtrlInit=function(){f.apply(this,arguments);if(!S.h2h)return;const pl=play,st=pl&&pl.st;if(!st){H2H.c2=null;return}const c=pl.carrier,aw=p=>p.team===S.away;
  if(c&&aw(c)){H2H.c2=c;return}
  if(st.phase==='set'||st.phase==='air'){if(st.kt===S.away){const ly=st.phase==='air'?ball.ty:CEN;let b=null,bd=1e9;for(const p of P){if(!aw(p)||p.stj==='K'||p.stj==='P')continue;const d=Math.abs(p.y-ly)+(p.stj==='gun'?-3:0);if(d<bd){bd=d;b=p}}H2H.c2=b}else H2H.c2=null;return}
  const fx0=c?c.x:ball.x,fy0=c?c.y:ball.y;let best=null,bd=1e9;for(const p of P){if(!aw(p)||p.stun>0||p===c)continue;const d=hyp(p.x-fx0,p.y-fy0);if(d<bd){bd=d;best=p}}H2H.c2=best}}
/* P2's own special-teams taps: fair catch when his team receives, switching among his own men */
{const f=stTap;stTap=function(){if(!S.h2h||h2hInputP()!==1)return f.apply(this,arguments);const pl=play,st=pl&&pl.st;if(!st||pl.ended)return true;
  if((st.phase==='air'||st.phase==='set')&&st.rt===S.away){if(st.sub!=='onside'&&!st.fair){st.fair=true;st.noCatch=false;toast('Fair catch signaled')}return true}
  const c=pl.carrier;if(c&&c.team===S.away)return true;
  if(st.phase==='loose'){const d=S.ctrl;if(d&&d.lungeCD<=0&&d.stun<=0&&!(d.lunge>0)&&hyp(ball.x-d.x,ball.y-d.y)<3.6){d.lunge=.3;d.lungeCD=1.1;d.lx=ball.x+ball.vx*.25;d.ly=ball.y+ball.vy*.25;d.userLunge=true;setAnim(d,'dive');sfx('cut')}return true}
  return false}}
{const f=stSwitch;stSwitch=function(t){if(!S.h2h||h2hInputP()!==1)return f.apply(this,arguments);const st=play.st;if((st.phase==='air'||st.phase==='set')&&st.rt===S.away)return stTap();
  const c=play.carrier,fx0=c?c.x:ball.x,fy0=c?c.y:ball.y;let best=null,bd=1e9;for(const p of P){if(p.team!==S.away||p===S.ctrl||p===c||p.stun>0)continue;const d=hyp(p.x-fx0,p.y-fy0);if(d<bd){bd=d;best=p}}if(best){S.ctrl=best;sfx('cut')}}}
/* no CPU decisions for either side: timeouts, icing, the CPU's own possession flow, its PATs and kickoffs */
{const f=aiWantsTO;aiWantsTO=function(){return S.h2h?false:f.apply(this,arguments)}}
{const f=tryIce;tryIce=function(){return S.h2h?false:f.apply(this,arguments)}}
{const f=oppPossession;oppPossession=function(dist,why){if(!S.h2h)return f.apply(this,arguments);S.phase='wait';S.rzActive=false;S.clockRun=false;S.poss='away';hideActs();startDefDrive(110-dist,why)}}
{const f=aiPAT;aiPAT=function(){if(!S.h2h)return f.apply(this,arguments);
  const two=S.ot&&S.otRound>=2;S.poss='away';S.phase='pat';H2H.owner=1;
  showOpt(`${h2hTagH(1)} <b>${esc(S.away.abbr)} · point after</b>${two?' · overtime: go for two':''}`,[...(two?[]:[{t:'Extra point',s:'Kick · 33 yd',f:()=>h2hKickAway(33,'xp')}]),{t:'Go for two',s:'One play from the 3',cls:'alt',f:()=>{S.conv=true;S.los=107;S.ballY=CEN;S.down=1;S.firstDownX=110;S.poss='away';toPresnap()}}])}}
{const f=kickoffTo;kickoffTo=function(side,why){
  if(!S.h2h||side!=='home')return f.apply(this,arguments);
  S.clockRun=false;const from=S.kickPenA?30:45;S.kickPenA=false;
  const ask=why==='Kickoff'&&!S.ot&&(S.q===4&&S.score[1]<=S.score[0]||S.q===2&&S.clock<=S.qlen*.12);
  if(!ask)return stKickoff('home','deep',from,why);
  S.phase='wait';H2H.owner=1;
  showOpt(`${h2hTagH(1)} <b>${esc(S.away.abbr)} kickoff</b>`,[{t:'Kick deep',s:'Touchback or a return',f:()=>stKickoff('home','deep',from,why)},{t:'Squib kick',s:'Low line drive',cls:'alt',f:()=>stKickoff('home','squib',from,'Squib kick')},{t:'Onside kick',s:'Keep the ball',cls:'warn',f:()=>stKickoff('home','onside',from,'Onside kick')}])}}
/* nothing is saved while two players are on: not the dynasty, not a live-game snapshot */
{const f=snapshot;snapshot=function(){if(S.h2h)return;return f.apply(this,arguments)}}
{const f=saveNow;saveNow=function(){if(S.h2h)return;return f.apply(this,arguments)}}
{const f=flushSave;flushSave=function(){if(S.h2h)return;return f.apply(this,arguments)}}
if(typeof Saves!=='undefined')for(const k of ['save','saveLive']){const f=Saves[k];if(typeof f==='function')Saves[k]=function(){if(S.h2h)return;return f.apply(this,arguments)}}
{const f=showPAT;showPAT=function(){if(S.h2h)H2H.owner=0;return f.apply(this,arguments)}}
{const f=gameOver;gameOver=function(){if(!S.h2h)return f.apply(this,arguments);return h2hFinal()}}
{const f=startPlay;startPlay=function(){if(S.h2h){adjClose();dbarHide();$('#h2hLine')&&($('#h2hLine').hidden=true);const d=h2hDefP();if(S.ctrl)H2H.ck[d]=S.ctrl.key}const r=f.apply(this,arguments);
  if(S.h2h&&S.phase==='live'){h2hLog('snap:'+(play&&play.pc?play.pc.name:''));hint('')}return r}}

/* ---------- P2's field goals and extra points: the same meter, his kicker, his points ---------- */
function h2hKickAway(dist,kind){
  $('#opt').hidden=true;S.phase='kick';S.poss='away';H2H.owner=1;const k=oppKicker();sAdd(S.away,kind==='xp'?'xpa':'fga');
  kick={dist,kind,away:true,stage:'aim',t:0,ang:0,pow:0,lockA:0,lockP:0,flight:0,good:null,width:clamp(.34-(dist-20)*.0055,.09,.34)*(.8+.1*k.acc)*(kind==='xp'?1.25:1),
    need:clamp(dist/maxFG(k),.22,1.02)*(S.wx==='Rain'||S.wx==='Snow'?1.05:1),drift:S.wind&&S.wind.mph>6?clamp(windY()*S.wind.mph/120,-.14,.14)*(Math.random()<.5?1:-1)*R(.5,1):0,aSpeed:1.3+dist*.018,k};
  $('#kickHead').innerHTML=`${h2hTagH(1)} <b>${kind==='xp'?'Extra point':'Field goal'} · ${dist} yd</b> · K ${esc(k.last)} <span class="ovr">${ovr99(k)}</span>`;
  $('#kickBtn').textContent=kind==='xp'?'Tap to kick':'Tap to aim';$('#kickBtn').disabled=false;$('#kick').hidden=false;hint(kind==='xp'?'P2 · one tap':'P2 · tap for direction, again for power');
}
{const f=kickTap;kickTap=function(){
  if(S.h2h&&kick){const kp=kick.away?1:0,ip=h2hInputP();if(ip!=null&&ip!==kp&&h2hTouchP()!=='both')return}   // only the kicking player kicks
  if(!S.h2h||!kick||!kick.away)return f.apply(this,arguments);
  if(kick.stage==='aim'){kick.lockA=kick.ang;haptic('light');if(kick.kind==='xp'){kick.stage='power';kick.pow=Math.min(1,kick.need+.12)}else{kick.stage='power';kick.t=0;$('#kickBtn').textContent='Tap for power';return}}
  if(kick.stage==='power'){kick.lockP=kick.pow;kick.stage='flight';kick.flight=0;const a=kick.lockA+kick.drift;kick.aimF=a;kick.good=Math.abs(a)<kick.width&&kick.lockP>=kick.need;if(Math.random()<stBlockP(kick.kind,kick.dist,S.away)){kick.blocked=true;kick.good=false}$('#kickBtn').disabled=true;sfx('thump')}}}
{const f=finishKick;finishKick=function(){if(!S.h2h||!kick||!kick.away)return f.apply(this,arguments);
  const k=kick,good=k.good,fg=k.kind!=='xp';
  setTimeout(()=>{$('#kick').hidden=true;hint('');H2H.owner=null;
    if(k.blocked){kick=null;S.clockRun=false;banner(fg?'Field goal blocked!':'Extra point blocked!',S.home.c1);sAdd(S.home,'blk');dres('Blocked FG');
      setTimeout(()=>{if(!fg){if(S.ot)return otNext('away');return boundary(()=>kickoffTo('home','Kickoff'))}toUser(clamp(127-S.los,11,99),'Blocked field goal')},1300);return}
    if(fg){dres(good?'FG':'Missed FG');if(good&&typeof BC!=='undefined')BC.scoringDrive(S.away)}logPBP(`${k.k.last} ${k.dist}-yard ${k.kind==='xp'?'extra point':'field goal'} is ${good?'good':'no good'}.`);
    if(good){sAdd(S.away,fg?'fgm':'xpm');banner("It's good",S.away.c1);sfx('roar');S.score[1]+=fg?3:1;fx(fg?'fg':'xp',{good:true,dist:k.dist,team:S.away})}else{banner('No good','#5B6672');sfx('groan');fx(fg?'fg':'xp',{good:false,dist:k.dist,team:S.away})}
    kick=null;S.clockRun=false;if(k.kind==='fg'&&!S.ot)S.clock=Math.max(0,S.clock-5);
    setTimeout(()=>{if(k.kind==='xp'||good){if(S.ot)return otNext('away');return boundary(()=>kickoffTo('home','Kickoff'))}toUser(Math.max(30,Math.min(120-S.los+7,99)),'Missed field goal')},k.kind==='xp'?750:1000);
  },120)}}

/* ---------- the calls: each player's sheet in his own perspective (P2 sees his team first, his tendencies...) ---------- */
function h2hFlip(){const t=S.home;S.home=S.away;S.away=t;S.score.reverse();S.to.reverse();if(S.toDB)S.toDB.reverse();S.poss=S.poss==='home'?'away':'home';
  let x=S.stats;S.stats=S.ostats;S.ostats=x;x=S.pst;S.pst=S.opst;S.opst=x;x=S.dc.u;S.dc.u=S.dc.a;S.dc.a=x;x=S.uHist;S.uHist=S.aHist;S.aHist=x;S.userHome=!S.userHome}
function h2hAs(i,fn){if(i!==1)return fn();h2hFlip();try{return fn()}finally{h2hFlip()}}
{const f=renderCall;renderCall=function(){if(!S.h2h)return f.apply(this,arguments);if(!H2H.calling)return;const r=h2hAs(h2hOffP(),()=>f.apply(this,arguments));h2hSheet('o');return r}}
{const f=renderDefCall;renderDefCall=function(){if(!S.h2h)return f.apply(this,arguments);if(!H2H.calling)return;const r=h2hAs(h2hDefP(),()=>f.apply(this,arguments));h2hSheet('d');return r}}
/* the sheet in h2h: whose call it is, no timeout or "sim the drive" buttons (timeouts are on the touchpad / pause menu) */
function h2hSheet(k){const i=k==='o'?h2hOffP():h2hDefP(),row=$('#callRow');row.querySelectorAll('[data-to],[data-dc="sim"],[data-prx]').forEach(e=>e.remove());
  const h=$('#callHead');h.insertAdjacentHTML('afterbegin',`<span class="h2tag h2p${i}">P${i+1}</span>`);$('#call').classList.add('h2sheet');$('#call').style.setProperty('--h2c',H2H_COL[i])}
{const f=pickPlay;pickPlay=function(pc){
  if(S.h2h&&H2H.calling){if(S.phase!=='presnap'||!pc)return;return h2hGotOff(pc,h2hOffP())}
  const r=f.apply(this,arguments);if(S.h2h&&S.pc){$('#snapName').textContent=S.pc.form;$('#snapBack').hidden=true}return r}}   // an audible at the line: the defense sees the formation, not the name
{const f=callSpecial;callSpecial=function(k){if(S.h2h&&H2H.calling)return h2hGotSpecial(k,h2hOffP());return f.apply(this,arguments)}}
{const f=dcCommit;dcCommit=function(fr,cov,pr){if(S.h2h&&H2H.calling)return h2hGotDef({fr,cov,pr,core:S.defCore},h2hDefP());return f.apply(this,arguments)}}
{const f=dbarShow;dbarShow=function(){const r=f.apply(this,arguments);if(S.h2h){const n=$('#dsnapName'),d=h2hDefP();if(n)n.innerHTML=`${h2hTagH(d)} Defense set`;const b=$('#dsnapBack');if(b)b.hidden=true}return r}}

/* 05 toPresnap → here (after its per-snap resets) */
function h2hPresnap(){
  const o=h2hOffP(),d=1-o;
  H2H.oc=null;H2H.dc=null;H2H.lock=[false,false];H2H.stk=[null,null];stick=null;H2H.c2=null;
  S.ctrlKey=H2H.ck[d]||'LB0';S.defCall='auto';S.defFront='auto';S.dcPick=null;S.defCore=null;S.aiPlay=null;S.lastPc=H2H.last[o];S.kill=null;S.cpuMo=null;S.km=null;
  setupFormation(null,S.flip);   // the base look (the sheets read the QB); both calls are still blank
  $('#toBtn').hidden=true;$('#snapBar').hidden=true;dbarHide();
  H2H.calling=true;H2H.picking=null;H2H.owner=null;CALL_TAB=S.down===4&&!S.conv?'special':'pass';
  H2H.sel[o]={tab:CALL_TAB==='special'?'special':'pass',i:0};H2H.sel[d]={tab:'def',i:0};
  h2hLog('presnap:'+o+':'+S.down+':'+Math.round(S.los));
  if(h2hSplitMode())h2hSplitShow();else h2hCover(o,'off',()=>h2hPickOff());
  if(typeof hud==='function')hud();
}
const h2hSplitMode=()=>h2hPadOf(0)!=null&&h2hPadOf(1)!=null;
function h2hPickOff(){const o=h2hOffP();H2H.picking='o';H2H.owner=o;renderCall();h2hLog('sheet:o:'+o)}
function h2hPickDef(){const d=h2hDefP();H2H.picking='d';H2H.owner=d;renderDefCall();h2hLog('sheet:d:'+d)}
function h2hGotOff(pc,i){H2H.oc=pc;H2H.last[i]=pc;$('#call').hidden=true;h2hLog('call:o:'+pc.name);
  if(h2hSplitOn()){H2H.lock[i]=true;return h2hSplitDone()}
  h2hCover(h2hDefP(),'def',()=>h2hPickDef())}
function h2hGotDef(c,i){H2H.dc=c;$('#call').hidden=true;h2hLog('call:d:'+c.cov);
  if(h2hSplitOn()){H2H.lock[i]=true;return h2hSplitDone()}
  h2hCover(h2hOffP(),'line',()=>h2hLineUp())}
/* a kick, kneel or spike needs no defensive call: it goes right away */
function h2hGotSpecial(k,i){h2hLog('call:s:'+k);$('#call').hidden=true;h2hSplitHide();h2hCoverHide();H2H.calling=false;H2H.picking=null;H2H.owner=null;$('#call').classList.remove('h2sheet');
  if(i===0)return callSpecial(k);
  if(k==='punt'){$('#toBtn').hidden=true;return stPunt('away')}
  if(k==='fg')return h2hKickAway(fgDist(),'fg');
  if(k==='kneel'||k==='spike'){S.phase='wait';return aiSpecial(k)}
  if(k==='fakepunt'||k==='fakefg'){const pc=playByName('Power');setupFormation(pc,S.flip);return startPlay(pc,{fake:k})}}
/* both calls in: the teams break the huddle */
function h2hLineUp(){
  H2H.calling=false;H2H.picking=null;H2H.owner=null;h2hCoverHide();h2hSplitHide();$('#call').hidden=true;$('#call').classList.remove('h2sheet');
  const pc=H2H.oc,dc=H2H.dc||{fr:'auto',cov:'auto',pr:null};if(!pc)return;
  S.defCall=dc.cov||'auto';S.defFront=dc.fr||'auto';S.defCore=dc.core||null;const dd=ddInit();if(dc.pr)dd.pr=dc.pr;
  S.aiPlay=pc;S.pc=pc;S.phase='presnap';S.playClock=LG.settings.pclock||25;
  setupFormation(pc,S.flip);
  $('#snapName').textContent=pc.form;$('#snapBar').hidden=false;$('#snapBack').hidden=true;dbarShow();
  const o=h2hOffP();let tg=$('#h2hSnapTag');if(!tg){$('#snapBar').insertAdjacentHTML('afterbegin','<span class="h2tag" id="h2hSnapTag"></span>');tg=$('#h2hSnapTag')}tg.className='h2tag h2p'+o;tg.textContent='P'+(o+1);   // one pill per player: P1's snap pill, P2's defense pill
  if(typeof BC!=='undefined')BC.presnap();
  hint('');h2hLog('lineup:'+pc.name+':'+S.cov);
  if(typeof hud==='function')hud();
}

/* ---------- the pass-the-phone cover ---------- */
function h2hCover(i,kind,go){
  let c=$('#h2hCover');if(!c){$('#app').insertAdjacentHTML('beforeend','<div id="h2hCover" hidden></div>');c=$('#h2hCover')}
  const t=h2hTeam(i),other=1-i,pad=h2hPadOf(i)!=null,tp=h2hTouchP();
  const head=kind==='line'?'Both calls are in':`P${i+1} · ${kind==='off'?'call your play':'call your defense'}`;
  const sub=kind==='line'?`P${i+1} has the ball · line up`:(tp==='both'||tp===i?`Pass the phone to P${i+1} · P${other+1}, look away`:`P${other+1}, look away`);
  c.style.setProperty('--h2c',H2H_COL[i]);c.style.setProperty('--tc',t.c1);
  c.innerHTML=`<div class="h2c-in"><span class="h2tag h2p${i} lg">P${i+1}</span><div class="h2c-t">${badge(t,'lg')}<b>${esc(t.city)}</b><small>${esc(t.name)} · ${kind==='def'?'Defense':'Offense'}</small></div>
    <h2>${esc(head)}</h2><p>${esc(sub)}</p><button class="btn" id="h2cGo">${kind==='line'?'Go to the line':`P${i+1} ready`}${pad?` <i class="h2c-g">${pgHTML('A')}</i>`:''}</button></div>`;
  c.hidden=false;H2H.owner=kind==='line'?null:i;H2H.coverFor=kind;
  $('#h2cGo').onclick=()=>{ac();c.hidden=true;H2H.coverFor=null;go()};h2hLog('cover:'+kind+':'+i);
}
function h2hCoverHide(){const c=$('#h2hCover');if(c)c.hidden=true;H2H.coverFor=null}

/* ---------- the split call sheet (two controllers): offense and defense at once, play art hidden ---------- */
const h2hSplitOn=()=>{const e=$('#h2hSplit');return !!e&&!e.hidden};
function h2hOffList(tab){
  if(tab==='special'){const sp=callSpecials().map(([k,t,s])=>({sp:k,t,s}));return sp.concat(CORE.filter(p=>p.core==='special'&&!(S.conv&&p.hail)).map(p=>({p,t:p.name,s:p.form})))}
  return CORE.filter(p=>p.core===tab&&!(S.conv&&p.hail)).map(p=>({p,t:p.name,s:p.form}))}
function h2hDefList(){const t=h2hTeam(h2hDefP());return DEF_CORE.map(([k,n,s,fn])=>{let [fr,cov]=fn();if(k==='base')fr=t.oddLean?'34':'43';return {k,t:n,s,fr,cov}})}
function h2hSplitShow(){
  let e=$('#h2hSplit');if(!e){$('#app').insertAdjacentHTML('beforeend','<div id="h2hSplit" hidden></div>');e=$('#h2hSplit')}
  e.hidden=false;H2H.picking='split';h2hSplitRender();h2hLog('split');
}
function h2hSplitHide(){const e=$('#h2hSplit');if(e)e.hidden=true}
function h2hSplitRender(){
  const e=$('#h2hSplit');if(!e)return;const o=h2hOffP(),sit=`${ddText()} · ${S.conv?'from the 3':spotLabel(S.los)}`;
  const panel=i=>{const t=h2hTeam(i),off=i===o,sel=H2H.sel[i],lk=H2H.lock[i];
    const tabs=off?[['run','Run'],['pass','Pass'],['special','Special']]:[];
    const list=off?h2hOffList(sel.tab):h2hDefList();if(sel.i>=list.length)sel.i=Math.max(0,list.length-1);
    const head=`<div class="h2s-h"><span class="h2tag h2p${i}">P${i+1}</span><span class="h2s-tm">${badge(t,'sm')}<b>${esc(t.abbr)}</b></span><em>${off?'Offense':'Defense'}</em><small>${esc(sit)}</small></div>`;
    if(lk)return `<div class="h2s-p${off?' off':' def'} lk" data-p="${i}" style="--h2c:${H2H_COL[i]};--tc:${t.c1}">${head}<div class="h2s-lock"><b>Locked in</b><small>Waiting for P${2-i}${h2hPadOf(i)!=null?` · ${pgHTML('B')} to change`:''}</small><button class="btn ghost sm" data-un="${i}">Change</button></div></div>`;
    return `<div class="h2s-p${off?' off':' def'}" data-p="${i}" style="--h2c:${H2H_COL[i]};--tc:${t.c1}">${head}`+
      (tabs.length?`<div class="h2s-tabs">${h2hPadOf(i)!=null?`<i class="gph-l">${pgHTML('LB')}</i>`:''}${tabs.map(([k,l])=>`<button data-tb="${k}" data-pp="${i}" aria-pressed="${sel.tab===k}">${l}</button>`).join('')}${h2hPadOf(i)!=null?`<i class="gph-r">${pgHTML('RB')}</i>`:''}</div>`:`<div class="h2s-tabs one"><span>Coverage · pressure is set at the line</span></div>`)+
      `<div class="h2s-grid">${list.map((x,j)=>`<button class="h2s-c${j===sel.i?' on':''}" data-pp="${i}" data-j="${j}"><b>${esc(x.t)}</b><small>${esc(x.s||'')}</small></button>`).join('')}</div>`+
      `<div class="h2s-f">${h2hPadOf(i)!=null?`${pgHTML('A')} lock in · ${pgHTML('DPAD')} move`:'Tap a call to lock it in'} · play art hidden</div></div>`};
  e.innerHTML=`<div class="h2s-in">${panel(0)}<div class="h2s-vs">VS</div>${panel(1)}</div>`;
  e.querySelectorAll('[data-tb]').forEach(b=>b.onclick=()=>{ac();const i=+b.dataset.pp;H2H.sel[i]={tab:b.dataset.tb,i:0};h2hSplitRender()});
  e.querySelectorAll('.h2s-c').forEach(b=>b.onclick=()=>{ac();const i=+b.dataset.pp;H2H.sel[i].i=+b.dataset.j;h2hSplitLock(i)});
  e.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>{ac();const i=+b.dataset.un;H2H.lock[i]=false;if(i===h2hOffP())H2H.oc=null;else H2H.dc=null;h2hSplitRender()});
}
function h2hSplitLock(i){
  const o=h2hOffP(),sel=H2H.sel[i];
  if(i===o){const x=h2hOffList(sel.tab)[sel.i];if(!x)return;haptic('light');if(x.sp)return h2hGotSpecial(x.sp,i);H2H.oc=x.p;H2H.last[i]=x.p;h2hLog('call:o:'+x.p.name)}
  else{const x=h2hDefList()[sel.i];if(!x)return;haptic('light');S.defCore=x.k;H2H.dc={fr:x.fr,cov:x.cov,pr:x.k==='blitz'?null:null,core:x.k};h2hLog('call:d:'+x.cov)}
  H2H.lock[i]=true;h2hSplitDone()}
function h2hSplitDone(){if(H2H.lock[0]&&H2H.lock[1]&&H2H.oc&&H2H.dc){h2hSplitHide();return h2hLineUp()}h2hSplitRender()}
/* one pad on its own panel: the d-pad / left stick move, L1 / R1 tabs, ✕ locks, ○ unlocks */
function h2hSplitPad(i,st){
  const dn=h2hEdges(st),now=performance.now(),sel=H2H.sel[i],off=i===h2hOffP();
  if(dn(PB.START)){$('#pauseBtn').click();return}
  if(H2H.lock[i]){if(dn(PB.B)){H2H.lock[i]=false;if(off)H2H.oc=null;else H2H.dc=null;h2hSplitRender()}return}
  const list=off?h2hOffList(sel.tab):h2hDefList(),cols=h2hSplitCols(i);
  let dir=dn(PB.UP)?0:dn(PB.DOWN)?1:dn(PB.LEFT)?2:dn(PB.RIGHT)?3:-1;
  const [lx,ly,lm]=padDZ(st.a[0],st.a[1]),ps=H2H.ps[i];
  if(dir<0&&lm>.6){const d=Math.abs(ly)>Math.abs(lx)?(ly<0?0:1):(lx<0?2:3);if(d!==ps.sDir||now>(ps.sT||0)){dir=d;ps.sT=now+(d!==ps.sDir?320:150);ps.sDir=d}}else if(lm<.3)ps.sDir=-1;
  if(dir>=0){const j=sel.i+[-cols,cols,-1,1][dir];if(j>=0&&j<list.length){sel.i=j;haptic('selection');h2hSplitRender()}return}
  if(off&&(dn(PB.LB)||dn(PB.RB))){const tabs=['run','pass','special'],k=(tabs.indexOf(sel.tab)+(dn(PB.RB)?1:-1)+3)%3;H2H.sel[i]={tab:tabs[k],i:0};h2hSplitRender();return}
  if(dn(PB.A))return h2hSplitLock(i);
}
function h2hSplitCols(i){const g=document.querySelector(`#h2hSplit [data-p="${i}"] .h2s-grid`);if(!g)return 3;const c=getComputedStyle(g).gridTemplateColumns;return Math.max(1,(c.match(/px/g)||[]).length)}

/* ---------- timeouts: each player's own (touchpad / Create on his controller, or the pause menu) ---------- */
function h2hTimeout(i){
  if(S.phase!=='presnap'||!S.clockRun||S.ot||S.clock<=0||S.to[i]<=0)return toast(S.to[i]<=0?`P${i+1} has no timeouts left`:'The clock is stopped');
  if(S.toDB&&S.toDB[i])return toast('No back-to-back timeouts');(S.toDB||(S.toDB=[0,0]))[i]=1;
  const t=h2hTeam(i);fx('timeout',{team:t});S.clockRun=false;S.clockHold=0;S.to[i]--;S.playClock=LG.settings.pclock||25;toast(`Timeout ${t.abbr} (P${i+1}) · ${S.to[i]} left`);sfx('whistle');h2hLog('timeout:'+i);
}
/* the pause menu */
function h2hPause(){
  if(!['presnap','live','dead','pat','kick','wait','drive','replay'].includes(S.phase))return;S.paused=true;
  const to=i=>S.phase==='presnap'&&!H2H.calling&&S.clockRun&&!S.ot&&S.to[i]>0;
  openModal(`<div class="eyebrow">Exhibition · paused</div><div class="h1">${esc(S.home.abbr)} ${S.score[0]} – ${S.score[1]} ${esc(S.away.abbr)}</div>
    <div class="btns h2pm"><button class="btn" id="h2pRes">Resume</button>${[0,1].map(i=>`<button class="btn ghost" id="h2pTo${i}"${to(i)?'':' disabled'}><span class="h2tag h2p${i}">P${i+1}</span> Timeout · ${S.to[i]} left</button>`).join('')}
    <button class="btn ghost" id="h2pBox">Box score</button><button class="btn ghost warn" id="h2pQuit">Quit game</button></div><div id="h2pBody"></div>`);
  const res=()=>{closeModal();S.paused=false};
  on('h2pRes',()=>{ac();res()});[0,1].forEach(i=>on('h2pTo'+i,()=>{ac();res();h2hTimeout(i)}));
  on('h2pBox',()=>{ac();$('#h2pBody').innerHTML=`<div class="card">${boxScoreHTML().replace(/<p class="note">Opponent columns[^<]*<\/p>/,'')}</div>`});
  on('h2pQuit',()=>{ac();closeModal();h2hExit()});
}

/* ---------- start, final, exit ---------- */
function h2hClone(o){try{if(typeof structuredClone==='function')return structuredClone(o)}catch(e){}return JSON.parse(JSON.stringify(o))}
function h2hStart(cfg){
  if(!LG||S.h2h)return;flushSave();closeModal();
  H2H.cfg=JSON.parse(JSON.stringify(cfg));H2H.lg=LG;const L=h2hClone(LG);
  /* the copy plays a plain exhibition: full control, every snap played, no halftime show, nothing that leans on one side */
  Object.assign(L.settings,{playStyle:'full',defMode:'play',halftime:false,pregame:false,qlen:cfg.qlen,routes:false,coin:true,playbook:'core'});
  L.rtg=null;L.focus=null;L.morale=50;L.live=null;L.quick=null;
  LG=L;
  const A=T(cfg.t[0]),B=T(cfg.t[1]);if(!A||!B){LG=H2H.lg;H2H.lg=null;return toast('Pick two teams')}
  for(const t of [A,B])for(const p of t.roster||[])p.cond=100;
  hideAll();if(typeof cfpClose==='function'&&$('#cfpShow'))cfpClose(true);
  const home=cfg.home===1?B:A,away=home===A?B:A,temp={Clear:cfg.slot==='Primetime'?58:68,Rain:52,Snow:27,Wind:47}[cfg.wx]||64;
  Object.assign(S,{h2h:{v:1},game:{h:home.id,a:away.id,wx:cfg.wx,slot:cfg.slot,tag:'Exhibition',h2h:1,neutral:false},home:A,away:B,userHome:home===A,neutral:false,qlen:cfg.qlen,diffMul:1,aiSkill:1,
    wx:cfg.wx,slot:cfg.slot,ts:1,slowT:0,shake:0,paused:false,simmed:false,celebrate:null,defCall:'auto',ctrlKey:'LB0',practice:null});
  S.dc={u:{},a:{}};for(const pos of POS_ORDER){S.dc.u[pos]=depth(A,pos);S.dc.a[pos]=depth(B,pos)}
  Object.assign(S,{tmo:{},ejected:[],otPos:0,otFirst:'home',untimed:false,toDB:[0,0],kickPenA:false,kickPen:false,clockHold:0,pbp:[],drives:[],drive:null,score:[0,0],q:1,clock:cfg.qlen,ot:false,otRound:0,to:[3,3],
    stats:newGameStats(),ostats:newGameStats(),pst:{},opst:{},dxp:{},clockRun:false,rzActive:false,poss:'home',dirt:{},wear:[],recv2:'away',uHist:[],aHist:[],defFront:'auto',gm:null,injured:[],fat:{},snapN:0,
    conv:false,km:null,kmTake:false,ff:false,auto:false,rtgCall:null,lastPc:null,susp:[]});
  const p0=h2hPadCopy();Object.assign(H2H,{cur:null,stk:[null,null],c2:null,ps:[0,1].map(i=>cfg.in[i]==='pad0'?p0:h2hPadInit()),calling:false,picking:null,owner:null,oc:null,dc:null,ck:['LB0','LB0'],last:[null,null],lock:[false,false],np:-1,log:[]});
  if(typeof AUTO!=='undefined'){AUTO.speed=1;AUTO.exempt=null}
  initWind();applyInjuredDepth();ejectDepth();lastScore=S.score.slice();resetRenderCaches();particles=[];
  document.documentElement.style.setProperty('--opp',B.c1);document.documentElement.classList.add('h2h');document.documentElement.classList.toggle('h2h-touch',h2hTouchP()!=null);
  applyTeamTheme(A);
  H2H.orig={pause:$('#pauseBtn').onclick,to:$('#toBtn').onclick};$('#pauseBtn').onclick=()=>h2hPause();$('#toBtn').onclick=()=>{const i=h2hInputP();if(i!=null)h2hTimeout(i)};
  $('#sb').hidden=false;$('#pauseBtn').hidden=false;muted=!!LG.settings.muted;
  if(typeof BC!=='undefined')BC.gameStart(false);S.temp=temp;
  styleInit();S.auto=false;padNative(true);h2hHud();
  if(typeof g3Show==='function'&&document.documentElement.dataset.render==='3d')g3Show(true);
  h2hLog('start:'+A.abbr+':'+B.abbr+':'+cfg.in.join(','));
  const go=()=>{if(!S.h2h)return;if(typeof BC!=='undefined')BC.intro();setTimeout(()=>{if(S.h2h)h2hCoin()},1800)};
  S.phase='wait';if(typeof g3Establish==='function')g3Establish('open',go);else go();
}
/* the coin toss: the visitor calls it, the winner takes the ball or defers */
function h2hCoin(){
  S.phase='wait';const vis=S.userHome?1:0,res=Math.random()<.5?'Heads':'Tails';H2H.owner=vis;
  const go=recv=>{H2H.owner=null;S.recv2=recv==='home'?'away':'home';kickoffTo(recv,'Opening kickoff')};
  const after=call=>{const w=call===res?vis:1-vis,t=h2hTeam(w);H2H.owner=w;
    showOpt(`${h2hTagH(w)} <b>${esc(t.abbr)} wins the toss</b> · it's ${res.toLowerCase()}`,[{t:'Receive',s:'Ball first',f:()=>go(w===0?'home':'away')},{t:'Defer',s:'Ball to open the second half',cls:'alt',f:()=>go(w===0?'away':'home')}])};
  showOpt(`${h2hTagH(vis)} <b>Coin toss</b> · ${esc(h2hTeam(vis).abbr)} calls it`,[{t:'Heads',s:'Call heads',f:()=>after('Heads')},{t:'Tails',s:'Call tails',cls:'alt',f:()=>after('Tails')}]);
}
const h2hTagH=i=>`<span class="h2tag h2p${i}">P${i+1}</span>`;
function h2hFinal(){
  if(S.phase==='over')return;S.phase='over';hint('');hideActs();H2H.calling=false;h2hCoverHide();h2hSplitHide();dbarHide();
  ['#sb','#pauseBtn','#toBtn','#bulletBtn','#call','#opt','#kick','#card','#snapBar','#celebSheet','#celebBtn'].forEach(s=>{const e=$(s);if(e)e.hidden=true});
  if(typeof BC!=='undefined'){if(BC.trackScore)BC.trackScore();BC.stop()}closeDrive();   // points scored in the last frame still reach the quarter line
  if(typeof g3Establish==='function')g3Establish('final',null);
  const [a,b]=S.score,w=a===b?-1:a>b?0:1;fx('final',{won:w===0});h2hLog('final:'+a+':'+b);
  let e=$('#h2hEnd');if(!e){$('#app').insertAdjacentHTML('beforeend','<section id="h2hEnd" class="screen" hidden></section>');e=$('#h2hEnd')}
  const side=i=>{const t=h2hTeam(i);return `<div class="side${w===i?' win':''}" style="--h2c:${H2H_COL[i]};--tc:${t.c1}">${h2hTagH(i)}${badge(t,'lg')}<small>${esc(teamName(t))}</small><strong>${S.score[i]}</strong></div>`};   // white figures on a team-colour bar: a navy or maroon number on charcoal does not read
  e.innerHTML=`<div class="scroll"><div class="wrap"><div class="card hero h2end"><div class="eyebrow">Final${S.ot?' · '+(S.otRound>1?S.otRound:'')+'OT':''} · Exhibition</div>
    <div class="final">${side(0)}<span class="eyebrow">–</span>${side(1)}</div>
    <div class="result">${w<0?'Tie game':`P${w+1} wins · ${esc(h2hTeam(w).city)}`}</div><p class="note">Exhibition: nothing was saved to your dynasty.</p></div>
    <div class="grid2"><div class="card"><div class="h2">Box score</div>${boxScoreHTML().replace(/<p class="note">Opponent columns[^<]*<\/p>/,'')}</div>${driveChartHTML()}</div>
    <div class="btns h2end-b"><button class="btn" id="h2eAgain">Rematch</button><button class="btn ghost" id="h2eDone">Done</button></div></div></div>`;
  setTimeout(()=>{if(S.phase!=='over'||!S.h2h)return;e.hidden=false;e.querySelector('.scroll').scrollTop=0;on('h2eAgain',()=>{ac();const c=H2H.cfg;h2hExit(true);h2hStart(c)});on('h2eDone',()=>{ac();h2hExit()})},LG.settings.gfx===false?200:2400);
}
function h2hExit(again){
  if(!S.h2h&&!H2H.lg)return;
  H2H.calling=false;h2hCoverHide();h2hSplitHide();const e=$('#h2hEnd');if(e)e.hidden=true;$('#call').classList.remove('h2sheet');
  if(typeof BC!=='undefined'&&S.phase!=='over')try{BC.stop()}catch(_){}
  S.h2h=null;S.paused=false;S.phase='hub';play=null;P=[];OFF=[];DEF=[];kick=null;stick=null;touch=null;aim=null;S.game=null;S.ctrl=null;S.pc=null;
  if(H2H.orig){$('#pauseBtn').onclick=H2H.orig.pause;$('#toBtn').onclick=H2H.orig.to;H2H.orig=null}
  if(H2H.lg){LG=H2H.lg;H2H.lg=null}
  H2H.ps.forEach(x=>{if(x&&x.focus)x.focus.classList.remove('padfocus')});const p0=H2H.ps.find((x,i)=>H2H.cfg&&H2H.cfg.in[i]==='pad0');if(p0)Object.assign(PAD,p0,{focus:null,layer:null});H2H.ps=[{},{}];$('#snapBack').hidden=false;const db=$('#dsnapBack');if(db)db.hidden=false;
  document.documentElement.classList.remove('h2h','h2h-touch');PAD.nsig='';try{padNative(true);padPost({players:false})}catch(_){}
  ['#opt','#call','#snapBar','#hotBar','#kick'].forEach(s=>{const x=$(s);if(x)x.hidden=true});adjClose();dbarHide();
  if(!again){S.home=null;S.away=null;showHub(H2H.from||'home')}
}

/* ---------- HUD: P1 / P2 by each side of the bug, the offense marked; P2's play clock ---------- */
function h2hHud(){
  if(!S.h2h||!S.home)return;const o=h2hOffP();
  for(const i of [0,1]){const tile=sbTile(h2hTeam(i));if(!tile)continue;let g=tile.querySelector('.h2b');   // beside the team's abbreviation, inside the bug (never over the pills above it)
    if(!g){const ab=tile.querySelector('.r1 .ab');if(ab)ab.insertAdjacentHTML('afterend',`<i class="h2b h2p${i}" aria-label="Player ${i+1}">P${i+1}</i>`);else tile.insertAdjacentHTML('beforeend',`<i class="h2b h2p${i}">P${i+1}</i>`);g=tile.querySelector('.h2b')}
    const off=o===i&&!['over','hub'].includes(S.phase);g.classList.toggle('off',off);g.textContent=`P${i+1}`;g.title=off?`P${i+1} · offense`:`P${i+1} · defense`}
  const tg=$('#sbTag');if(tg){const b=tg.querySelector(':scope>b');if(b&&b.textContent!=='Exhibition')b.textContent='Exhibition'}
  const pc=$('#pclk');if(pc&&S.phase==='presnap'&&!H2H.calling&&!S.conv&&!uOff()){const s=Math.ceil(S.playClock);pc.textContent=':'+String(s).padStart(2,'0');pc.classList.toggle('low',s<=5);pc.classList.remove('off')}
}
if(typeof hud==='function'){const h0=hud;hud=function(){const r=h0.apply(this,arguments);if(S.h2h)try{h2hHud()}catch(e){}return r}}
/* each player's cursor: a ring in his colour with his tag under the man he has (the QB or the runner; the defender) */
function h2hMen(){
  if(!S.h2h||!play||S.phase==='dead'&&!play.st)return [];const out=[];
  if(play.st){if(S.ctrl&&S.ctrl.team===S.home)out.push([S.ctrl,0]);if(H2H.c2)out.push([H2H.c2,1]);const c=play.carrier;if(c&&!out.some(x=>x[0]===c))out.push([c,h2hPI(c)]);return out}
  const o=h2hOffP(),c=play.carrier&&play.carrier.side==='o'?play.carrier:Q;if(c)out.push([c,o]);if(S.ctrl)out.push([S.ctrl,1-o]);return out}
function h2hMenPre(){if(!S.h2h||S.phase!=='presnap'||H2H.calling)return [];const o=h2hOffP(),out=[];if(Q)out.push([Q,o]);if(S.ctrl)out.push([S.ctrl,1-o]);return out}
function h2hRing(c,x,y,r,i,now){const col=H2H_COL[i],b=Math.sin(now/170)*r*.08;c.save();c.lineWidth=Math.max(2.5,r*.16);c.strokeStyle=col;c.globalAlpha=.95;
  c.beginPath();c.ellipse(x,y,r+b,(r+b)*VY,0,0,7);c.stroke();c.globalAlpha=1;
  const fs=Math.round(clamp(r*.62,11,16)),ty=y+(r+b)*VY+fs*.95;c.font=`800 ${fs}px "Barlow Semi Condensed",-apple-system,system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
  const w=c.measureText('P'+(i+1)).width+fs*.7;c.fillStyle=col;c.beginPath();if(c.roundRect)c.roundRect(x-w/2,ty-fs*.62,w,fs*1.24,fs*.62);else c.rect(x-w/2,ty-fs*.62,w,fs*1.24);c.fill();
  c.fillStyle='#fff';c.fillText('P'+(i+1),x,ty+.5);c.restore()}
function h2hRings(c,now,proj,r){for(const [p,i] of h2hMen().concat(h2hMenPre())){const s=proj(p);if(s)h2hRing(c,s[0],s[1],r,i,now)}}
if(typeof g3Overlay2D==='function'){const f=g3Overlay2D;g3Overlay2D=function(c,now){const r=f.apply(this,arguments);if(S.h2h&&typeof fieldToScreen==='function')try{h2hRings(c,now,p=>{const v=fieldToScreen(p.x,p.y,0);return v&&v[2]!==false?v:null},Math.max(14,Math.min(G3.w,G3.h)*.03))}catch(e){}return r}}
if(typeof drawStick==='function'){const f=drawStick;drawStick=function(c){const r=f.apply(this,arguments);if(S.h2h&&!(typeof is3D==='function'&&is3D()))try{h2hRings(c,performance.now(),p=>[X(p.x),Y(p.y)],scE()*1.25)}catch(e){}return r}}
/* the QB's receiver icons belong to the offense's controller */
{const f=padDraw;padDraw=function(c){if(!S.h2h)return f.apply(this,arguments);const o=h2hOffP();if(h2hPadOf(o)==null)return;const ps=H2H.ps[o],sv={};for(const k of H2H_PADK)sv[k]=PAD[k];
  Object.assign(PAD,ps);H2H.cur=o;try{return f.apply(this,arguments)}finally{H2H.cur=null;Object.assign(PAD,sv)}}}

/* ---------- setup: "Play a friend" (Home and More) ---------- */
function h2hDefaults(){const n=h2hPadCount(),u=LG.user,me=T(u),pool=LG.teams.filter(t=>t.id!==u&&t.div===me.div&&t.roster&&t.roster.length);
  const rival=pool.slice().sort((a,b)=>Math.abs(teamOvr(a)-teamOvr(me))-Math.abs(teamOvr(b)-teamOvr(me)))[0]||LG.teams.find(t=>t.id!==u);
  return {t:[u,rival.id],home:0,slot:'Afternoon',wx:'Clear',qlen:LG.settings.qlen||180,in:[n>=1?'pad0':'touch',n>=2?'pad1':'touch']}}
function h2hOpen(){
  if(!LG)return;
  H2H.from=typeof TAB!=='undefined'&&TAB!=='h2h'?TAB:'home';H2H.set=H2H.set&&H2H.set.t.every(id=>T(id))?H2H.set:h2hDefaults();H2H.pickFor=null;H2H.pconf=null;
  let e=$('#h2hX');if(!e){$('#app').insertAdjacentHTML('beforeend','<section id="h2hX" class="screen" hidden></section>');e=$('#h2hX')}
  e.hidden=false;h2hSetRender();h2hLog('setup');
  clearInterval(H2H.setT);H2H.setT=setInterval(()=>{const x=$('#h2hX');if(!x||x.hidden){clearInterval(H2H.setT);return}const n=h2hPadCount();if(n!==H2H.setN){H2H.setN=n;h2hSetRender(true)}},700);
}
function h2hSetClose(){const e=$('#h2hX');if(e)e.hidden=true;clearInterval(H2H.setT)}
function h2hSetRender(keep){
  const e=$('#h2hX');if(!e)return;const c=H2H.set,n=h2hPadCount();H2H.setN=n;const y=keep&&e.querySelector('.scroll')?e.querySelector('.scroll').scrollTop:0;
  const seg=(id,opts,cur,dis)=>`<div class="pcx-seg h2x-seg">${opts.map(([k,l])=>`<button data-${id}="${k}" aria-pressed="${String(cur)===String(k)}"${dis&&dis(k)?' disabled':''}>${l}</button>`).join('')}</div>`;
  const same=c.in[0]===c.in[1]&&c.in[0]!=='touch',bad=c.t[0]===c.t[1];
  const card=i=>{const t=T(c.t[i]);return `<div class="card h2x-p" style="--h2c:${H2H_COL[i]};--tc:${t.c1}"><div class="h2x-ph"><span class="h2tag h2p${i} lg">P${i+1}</span><span class="eyebrow">${i?'Your friend':'You'}</span>${c.home===i?'<span class="tag">Home</span>':''}</div>
    <button class="h2x-team" data-pt="${i}">${badge(t,'lg')}<span><b>${esc(t.city)}</b><small>${esc(t.name)} · OVR ${tOvr99(teamOvr(t))}${t.id===LG.user?' · your team':''}</small></span><em>Change</em></button>
    <div class="pcx-h">Plays with</div>${seg('pi'+i,H2H_IN,c.in[i],k=>k==='pad1'&&n<2&&c.in[i]!=='pad1'||k==='pad0'&&n<1&&c.in[i]!=='pad0')}</div>`};
  const picker=H2H.pickFor!=null?h2hPickerHTML(H2H.pickFor):'';
  e.innerHTML=`<div class="scroll"><div class="wrap h2x"><div class="h2x-top"><div><div class="eyebrow">Exhibition · head to head</div><div class="h1">Play a friend</div></div><button class="btn ghost sm" id="h2xX" aria-label="Close">Close</button></div>
    <p class="note h2x-pads">${n?`${n} controller${n>1?'s':''} connected`:'No controller connected'} · each player picks Controller 1, Controller 2 or Touch. Nothing here touches your dynasty.</p>
    <div class="h2x-sides">${card(0)}<div class="h2x-vs">VS</div>${card(1)}</div>
    <div class="card h2x-o"><div class="pcx-h">Home team · stadium</div>${seg('ph',[[0,esc(T(c.t[0]).abbr)+' · P1'],[1,esc(T(c.t[1]).abbr)+' · P2']],c.home)}
      <div class="pcx-h">Kickoff</div>${seg('ps',H2H_SLOTS,c.slot)}
      <div class="pcx-h">Weather</div>${seg('pw',H2H_WX.map(w=>[w,w]),c.wx)}
      <div class="pcx-h">Quarter length</div>${seg('pq',H2H_Q,c.qlen)}</div>
    ${same?'<p class="pcx-err">Both players picked the same controller.</p>':''}${bad?'<p class="pcx-err">Pick two different teams.</p>':''}
    <div class="h2x-go"><button class="btn wide" id="h2xGo"${same||bad?' disabled':''}>Kick off</button></div></div></div>${picker}`;
  if(y)e.querySelector('.scroll').scrollTop=y;
  const b=(s,f)=>e.querySelectorAll(s).forEach(x=>x.onclick=()=>{ac();f(x);h2hSetRender(true)});
  for(const i of [0,1])b(`[data-pi${i}]`,x=>{const v=x.dataset['pi'+i];c.in[i]=v;if(v!=='touch'&&c.in[1-i]===v)c.in[1-i]=v==='pad0'?(n>=2?'pad1':'touch'):(n>=1?'pad0':'touch')});
  b('[data-ph]',x=>c.home=+x.dataset.ph);b('[data-ps]',x=>c.slot=x.dataset.ps);b('[data-pw]',x=>c.wx=x.dataset.pw);b('[data-pq]',x=>c.qlen=+x.dataset.pq);
  b('[data-pt]',x=>{H2H.pickFor=+x.dataset.pt;H2H.pconf=T(c.t[H2H.pickFor]).conf});
  b('[data-pcf]',x=>H2H.pconf=x.dataset.pcf==='all'?'all':+x.dataset.pcf);
  b('[data-pk]',x=>{c.t[H2H.pickFor]=+x.dataset.pk;H2H.pickFor=null});b('[data-pkx]',()=>H2H.pickFor=null);
  on('h2xX',()=>{ac();h2hSetClose();if(PAD.act)padFocus(null)});
  on('h2xGo',()=>{ac();if(same||bad)return;h2hSetClose();h2hStart(c)});
}
function h2hPickerHTML(i){
  const confs=[...new Set(LG.teams.filter(t=>t.roster&&t.roster.length).map(t=>t.conf))].sort((a,b)=>String(confName(a)).localeCompare(String(confName(b))));
  const cf=H2H.pconf==null?'all':H2H.pconf,list=LG.teams.filter(t=>t.roster&&t.roster.length&&(cf==='all'||t.conf===cf)).sort((a,b)=>teamOvr(b)-teamOvr(a));
  return `<div class="h2x-pick" role="dialog" aria-label="Pick a team for P${i+1}"><div class="h2x-pk-h"><span class="h2tag h2p${i}">P${i+1}</span><b>Pick a team</b><button class="btn ghost sm" data-pkx="1">Back</button></div>
    <div class="h2x-confs">${[['all','All']].concat(confs.map(k=>[k,confName(k)])).map(([k,l])=>`<button class="chip" data-pcf="${k}" aria-pressed="${String(cf)===String(k)}">${esc(l)}</button>`).join('')}</div>
    <div class="h2x-grid">${list.map(t=>`<button class="h2x-tm${t.id===H2H.set.t[i]?' on':''}" data-pk="${t.id}">${badge(t,'sm')}<span><b>${esc(t.city)}</b><small>${esc(t.name)} · ${tOvr99(teamOvr(t))}</small></span></button>`).join('')}</div></div>`}

/* Home: a card under the week's game; More: its own entry (the views and the tab bar stay 04's) */
{const f=hubHome;hubHome=function(){const h=f.apply(this,arguments);if(!LG||LG.rtg||LG.phase==='offseason')return h;
  return h+`<div class="card h2home"><div><div class="eyebrow">Exhibition · two players</div><div class="h2">Play a friend</div><p class="note">Head to head on this phone: two controllers, or a controller and touch. Nothing counts toward your dynasty.</p></div><button class="btn" id="h2hHome">Play a friend</button></div>`}}
{const f=bindHub;bindHub=function(){const r=f.apply(this,arguments);on('h2hHome',()=>{ac();h2hOpen()});return r}}
VIEWS.h2h='Play a friend';{const m=NAV.find(n=>n[0]==='more');if(m&&!m[2].includes('h2h'))m[2].splice(2,0,'h2h')}
{const f=showHub;showHub=function(tab){if(tab==='h2h'){if(!LG)return;if($('#hub').hidden)f.call(this,TAB&&TAB!=='h2h'?TAB:'home');return h2hOpen()}return f.apply(this,arguments)}}
