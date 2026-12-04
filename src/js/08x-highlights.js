/* =========================================================
   08x · Highlights from the user's games: clipped, ranked, kept, replayed in 3D
   CAPTURE   every live play of the user's game opens a take (recStart, 08b, is wrapped here): the 22 players and the ball
             are sampled at 15 Hz of GAME time (simulate is wrapped), so a played snap, a coach-mode snap and a
             key-moments fast-forward all clip the same way. Per player: x, y (0.1 yd), height, fall, facing, engaged and
             the engine animation (p.anim + progress, or the tackle lunge / throw / stiff-arm timers); per frame the
             ball (position, flight, carrier), the carrier's move (juke, spin, truck, hurdle, dive) and the celebrating
             scorer. The whistle (fx 'dead') rates the play (hlRate): touchdowns, 20+ yd plays, turnovers, sacks, big
             hits, 4th-down stops, return scores, late go-ahead scores (the one that holds up is marked the game
             winner at the final whistle); 1.4 s of post-roll keeps the pile or the celebration. The game keeps its
             top HL.GAME by score. Frames are packed channel by channel as zig-zag varint deltas with zero runs (base64).
   STORE     KV 'gl3.hl'+SLOT, beside the save (never inside it, so save codes stay small): the current game's clips,
             the season's top 10, reels of the user's Heisman hopefuls and the Heisman winner's reel, one deduplicated
             pool capped at HL.CAP characters (reels go first, then the season list's tail, then the game's tail).
             A new season drops last season's lists; a new game replaces the previous game's list.
   PLAYBACK  hlPlay(clips,{title,onEnd}): a theater over the 3D view. S and the engine globals (P, Q, play, ball) are
             staged from the clip and put back after; S.phase 'hl' (09 hands the frame to hlFrame). Each clip runs
             twice: the TV angle at full speed, then a replay from a reverse, low or end-zone angle that eases into
             slow motion on the key beat (the catch, the hit, the pick, the score). Lower third: what happened, who,
             the score and the clock; the network bug of the game's broadcast (07d).
   Simulated games have no spatial data: they never get footage (04g shows stat graphics for them).
   ========================================================= */
const HL={HZ:15,POST:1.4,MAXF:240,GAME:8,SEASON:10,REEL:4,CAP:240000,MIN:18};
const HL_AN=['','throw','catch','dive','tackle','tackled','stiff','juke','spin','truck','hurdle','slide','block','swim','rip','swat','kick','punt','snap','kneel','spike','celebrate','getup','lunge','thr','stf'];
const HL_ANI={};HL_AN.forEach((k,i)=>{if(k)HL_ANI[k]=i});
const HL_MV=['','jukeT','spinT','truckT','hurdle','dive'];
const HLC={tk:null,list:[],gkey:'',lead:[],seq:0};   // the game being clipped
const HL_KIND={td:'TOUCHDOWN',pick6:'PICK SIX',rettd:'RETURN TD',scoop:'SCOOP AND SCORE',to:'TURNOVER',sack:'SACK',big:'BIG PLAY',stop:'4TH-DOWN STOP',hit:'BIG HIT',ret:'BIG RETURN',block:'BLOCKED KICK'};

/* ---------- capture ---------- */
function hlOn(){return !!(typeof LG!=='undefined'&&LG&&S.home&&S.away&&S.game&&P.length&&S.phase!=='hl'&&!S.photo)}
function hlGameKey(){const g=S.game;return g?[LG.season,LG.week,g.h,g.a].join(':'):''}
/* a new game: the previous game's list is committed (it already was at its final whistle) and a fresh one starts;
   a resumed game keeps the clips stored for it */
function hlGameCheck(){const k=hlGameKey();if(k===HLC.gkey)return;HLC.gkey=k;HLC.tk=null;HLC.lead=[];HLC.seq=0;
  const d=hlStore(),g=d.game;HLC.list=g&&g.key===k?g.ids.map(id=>d.pool[id]).filter(Boolean):[]}
function hlBegin(){
  if(!hlOn()||S.conv||!play)return;hlGameCheck();
  if(HLC.tk&&!HLC.tk.closed)hlClose(HLC.tk);
  const ents=P.slice(0,26),tk={play,ents,fr:[],acc:0,post:-1,ev:[],moves:0,closed:false,
    s0:[S.score[0],S.score[1]],q:S.q,clk:S.clock,down:S.down,los:S.los,fdx:S.firstDownX,ballY:S.ballY,poss:S.poss,ot:!!S.ot,
    st:play.st?play.st.kind:'',type:play.type||'',name:play.name||(play.pc&&play.pc.name)||''};
  HLC.tk=tk;hlSample(tk);
}
function hlSample(tk){
  const E=tk.ents,n=E.length,f=new Int16Array(n*5+10),q=v=>Math.round(v*15);
  for(let i=0;i<n;i++){const p=E[i],o=i*5;let an=0,u=0;
    f[o]=Math.round(p.x*10);f[o+1]=Math.round(p.y*10);f[o+2]=clamp(Math.round((p.z||0)*20),0,255);
    if(p.anim&&(p.animT==null||p.animT>0)&&HL_ANI[p.anim]){an=HL_ANI[p.anim];u=p.animT==null?8:q(clamp(1-p.animT/((typeof ANIM_DUR!=='undefined'&&ANIM_DUR[p.anim])||.5),0,1))}
    else if(p.lunge>0){an=23;u=q(clamp(1-p.lunge/.3,0,1))}else if(p.throwT>0){an=24;u=q(clamp(1-p.throwT/.35,0,1))}else if(p.stiff>0){an=25;u=q(clamp(1-p.stiff/.5,0,1))}
    f[o+3]=Math.round(clamp(p.fallP||0,0,1)*7)|((p.face||1)<0?8:0)|(p.engaged?16:0)|(an<<5);f[o+4]=u}
  const b=ball||{},o=n*5,pl=tk.play,car=pl&&pl.carrier?E.indexOf(pl.carrier):-1;
  f[o]=Math.round((b.x||0)*10);f[o+1]=Math.round((b.y||0)*10);f[o+2]=clamp(Math.round((b.z||0)*20),0,600);
  f[o+3]=(b.state==='air'?1:0)|(b.loose?2:0)|(b.pitch?4:0)|((car+1)<<3);
  f[o+4]=b.state==='air'&&b.T>0?q(clamp(b.t/b.T,0,1)):0;f[o+5]=Math.round((b.tx==null?b.x||0:b.tx)*10);f[o+6]=Math.round((b.ty==null?b.y||0:b.ty)*10);
  f[o+7]=(pl.type==='pass'?1:0)|(pl.thrown?2:0)|(pl.caught?4:0)|(pl.scramble?8:0)|(pl.ended?16:0);
  let mv=0,mu=0;for(let k=1;k<HL_MV.length;k++){const v=pl[HL_MV[k]];if(v>0){mv=k;mu=Math.round(clamp(v/.6,0,1)*7);break}}f[o+8]=mv|(mu<<3);
  f[o+9]=S.celebrate?E.indexOf(S.celebrate)+1:0;
  tk.fr.push(f)}
function hlTick(dt){const tk=HLC.tk;if(!tk||tk.closed)return;
  if(play!==tk.play||(S.phase!=='live'&&S.phase!=='dead')){hlClose(tk);return}
  tk.acc+=dt;const step=1/HL.HZ;while(tk.acc>=step){tk.acc-=step;if(tk.fr.length<HL.MAXF)hlSample(tk);else if(tk.post<0)tk.post=HL.POST}
  if(tk.post>=0){tk.post+=dt;if(tk.post>=HL.POST)hlClose(tk)}}
function hlMark(k,e){const tk=HLC.tk;if(!tk||tk.closed||S.phase==='hl')return;const i=Math.max(0,tk.fr.length-1);
  if(k==='move'){tk.moves++;return}
  tk.ev.push([k,i]);if(k==='tackle'){tk.tkl=e.d||tk.tkl;if(e.big)tk.big=true}if(k==='catch'&&e.contested)tk.cont=true;if(k==='intercept')tk.picker=e.p;if(k==='fumble'&&!tk.fumBy)tk.fumBy=e.p}
function hlDead(e){const tk=HLC.tk;if(!tk||tk.closed||S.phase==='hl'||tk.post>=0)return;
  const pl=tk.play;tk.post=0;tk.dead={kind:e.kind,f:Math.max(0,tk.fr.length-1),p:e.p,qb:e.qb};
  tk.res=pl&&pl.result?Object.assign({},pl.result):{kind:e.kind,x:e.x};tk.stk=pl&&pl.st?{kind:pl.st.kind,sub:pl.st.sub,blocked:!!pl.st.blocked,rx:pl.st.rx,muff:!!pl.st.muff,fumBy:pl.st.fumBy||null}:null;
  tk.car=pl&&pl.carrier||e.p||null;tk.big=tk.big||!!(pl&&pl.bigHit);if(!tk.tkl&&pl&&pl.tackler)tk.tkl=pl.tackler;
  /* scoring and the lead (for the game winner): touchdowns here; field goals and safeties from their own events */
  const r=tk.res,td=r.kind==='td'||r.kind==='st'&&r.sk==='td';
  if(td){const side=r.kind==='st'?(r.team===S.home?'home':'away'):tk.poss;hlLead(side,6,tk)}
  else if(r.kind==='st'&&r.sk==='safety'){hlLead(r.team===S.home?'away':'home',2,null)}}
function hlLead(side,pts,tk){const sc=[...S.score];sc[side==='home'?0:1]+=pts;const lead=sc[0]>sc[1]?'home':sc[1]>sc[0]?'away':'';
  const prev=HLC.lead.length?HLC.lead[HLC.lead.length-1].lead:(S.score[0]>S.score[1]?'home':S.score[1]>S.score[0]?'away':'');
  const ent={lead,side,q:S.q,ot:!!S.ot,ga:lead===side&&prev!==side,tk};HLC.lead.push(ent);if(tk){tk.ga=ent.ga&&(S.q>=4||S.ot);tk.pts=pts}}
function hlClose(tk){if(tk.closed)return;tk.closed=true;if(HLC.tk===tk)HLC.tk=null;if(!tk.dead||tk.fr.length<8)return;
  let r=null;try{r=hlRate(tk)}catch(e){console.warn('hlRate',e);return}if(!r||r.s<HL.MIN)return;
  const clip=hlMake(tk,r);tk.clip=clip;HLC.list.push(clip);HLC.list.sort((a,b)=>b.s-a.s);if(HLC.list.length>HL.GAME)HLC.list.length=HL.GAME;hlSaveSoon()}
const hlNm=p=>p&&p.pl?(p.pl.first?p.pl.first[0]+'. ':'')+p.pl.last:'';
/* importance / excitement: what happened, how far, when, and for whom (the user's own big plays rate highest) */
function hlRate(tk){
  const r=tk.res||{},st=tk.stk,oT=tk.poss==='home'?S.home:S.away,dT=oT===S.home?S.away:S.home,c=tk.car,qb=tk.ents.find(p=>p.role==='QB'&&p.side==='o');
  let kind='',s=0,team=oT,ttl='',sub='',key=tk.dead.f,who=[];const ev=k=>{const e=tk.ev.find(x=>x[0]===k);return e?e[1]:-1},yd=n=>`${n}-YD`;
  const pass=tk.type==='pass'&&tk.ev.some(e=>e[0]==='catch');
  if(!st||st.kind==='fum'&&!st.fumBy){
    const gain=Math.round((r.x==null?tk.los:r.x)-tk.los),fail4=tk.down===4&&(r.kind==='inc'||r.kind==='sack'||(r.kind==='tackle'||r.kind==='oob')&&(r.x||0)<tk.fdx);
    if(r.kind==='td'){kind='td';const y=Math.max(1,Math.round(110-tk.los));s=58+y*.55;ttl=`${yd(y)} TOUCHDOWN ${pass?'PASS':'RUN'}`;sub=pass?`${hlNm(qb)} to ${hlNm(c)}`:hlNm(c);who=pass?[c,qb]:[c];const k=ev('catch');if(pass&&y>=15&&k>=0)key=k}
    else if(r.kind==='fum'&&r.defRec){kind='to';team=dT;s=50;ttl='FUMBLE · TURNOVER';const f=tk.fumBy||c;sub=`${hlNm(tk.tkl)} forces it from ${hlNm(f)}`.replace(/^ forces it from/,'Fumble by');who=[tk.tkl,f];const k=ev('fumble');if(k>=0)key=k}
    else if(r.kind==='int'){kind='to';team=dT;s=52;ttl='INTERCEPTION';sub=`${hlNm(tk.picker)} picks off ${hlNm(qb)}`;who=[tk.picker]}
    else if(r.kind==='sack'){kind='sack';team=dT;s=24+(tk.big?10:0)+Math.max(0,-gain)*.8;ttl=`SACK · LOSS OF ${Math.max(0,-gain)}`;sub=`${hlNm(tk.tkl)||'Defense'} drops ${hlNm(qb)}`;who=[tk.tkl,qb]}
    else if((r.kind==='tackle'||r.kind==='oob')&&gain>=20){kind='big';s=18+gain*.85;ttl=`${yd(gain)} ${pass?'COMPLETION':'RUN'}`;sub=pass?`${hlNm(qb)} to ${hlNm(c)}`:hlNm(c);who=pass?[c,qb]:[c];const k=ev('catch');if(pass&&k>=0)key=k}
    if(fail4&&(!kind||kind==='sack')){s=Math.max(s,40)+(kind==='sack'?8:0);kind=kind||'stop';team=dT;if(kind==='stop'){ttl='4TH-DOWN STOP';sub=r.kind==='inc'?`${hlNm(qb)} incomplete on 4th down`:`${hlNm(tk.tkl)||'Defense'} stuffs ${hlNm(c)}`;who=[tk.tkl]}else ttl='4TH-DOWN SACK'}
    if(!kind&&tk.big){kind='hit';team=dT;s=22+Math.max(0,4-gain);ttl='BIG HIT';sub=`${hlNm(tk.tkl)} lays out ${hlNm(c)}`;who=[tk.tkl,c]}
    if(kind&&kind!=='to'&&kind!=='sack'&&kind!=='stop'&&kind!=='hit'){const k=ev('tackle');if(kind==='big'&&tk.big&&k>=0)key=k}
    if(kind==='hit'||kind==='sack'){const k=ev('tackle');if(k>=0)key=k}}
  else{const sk=r.sk,rt=r.team||oT,ret=c,y=ret&&st.rx!=null?Math.round(Math.abs((r.x||0)-st.rx)):0;team=rt;
    if(st.kind==='int'){kind=sk==='td'?'pick6':'to';team=dT;s=sk==='td'?90:52+Math.min(20,y*.4);ttl=sk==='td'?`${yd(Math.max(1,y))} PICK SIX`:'INTERCEPTION'+(y>=15?` · ${y}-YD RETURN`:'');sub=`${hlNm(tk.picker||c)} picks off ${hlNm(qb)}`;who=[tk.picker||c];const k=ev('intercept');if(k>=0&&sk!=='td')key=k}
    else if(st.kind==='fum'||st.fumBy){const lost=st.fumBy&&rt!==st.fumBy.team;if(lost||sk==='td'){kind=sk==='td'?'scoop':'to';s=sk==='td'?86:50;ttl=sk==='td'?'SCOOP AND SCORE':'FUMBLE · TURNOVER';sub=`${hlNm(c)} recovers`;who=[c];const k=ev('fumble');if(k>=0)key=k}}
    else if(st.kind==='ko'||st.kind==='punt'){const nm=st.kind==='ko'?'KICKOFF':'PUNT';
      if(sk==='td'){kind='rettd';s=86;ttl=`${yd(Math.max(1,y))} ${nm} RETURN TD`;sub=hlNm(c);who=[c]}
      else if(st.blocked){kind='block';s=44;ttl='BLOCKED PUNT';sub=`${rt.abbr} ball`}
      else if(st.kind==='ko'&&st.sub==='onside'&&rt===dT){kind='to';s=48;ttl='ONSIDE KICK RECOVERED';sub=`${rt.abbr} keeps it`}
      else if(y>=30){kind='ret';s=16+y*.7;ttl=`${yd(y)} ${nm} RETURN`;sub=hlNm(c);who=[c]}}}
  if(!kind)return null;
  if(tk.cont)s+=6;s+=Math.min(12,tk.moves*3);if(tk.big&&kind!=='hit')s+=6;
  if(tk.q>=4||tk.ot)s*=1.12;if(Math.abs(tk.s0[0]-tk.s0[1])<=8)s*=1.06;
  if(tk.ga){s+=28;ttl='GO-AHEAD · '+ttl}
  if(team!==S.home)s*=.55;
  return {kind,s:Math.round(s*10)/10,team,ttl,sub:sub.replace(/^\s+|\s+$/g,''),key,who:who.filter(p=>p&&p.pl)}}
/* ---------- packing: channel by channel, zig-zag varint deltas, zero runs ---------- */
function hlEnc(fr){const F=fr.length,K=fr[0].length,out=[];const put=v=>{while(v>127){out.push((v&127)|128);v>>>=7}out.push(v)};
  for(let k=0;k<K;k++){let prev=0,z=0;for(let i=0;i<F;i++){const d=fr[i][k]-prev;prev=fr[i][k];if(!d){z++;continue}if(z){put(0);put(z);z=0}put(d>0?d*2:-d*2-1)}if(z){put(0);put(z)}}
  let s='';for(let i=0;i<out.length;i+=8192)s+=String.fromCharCode.apply(null,out.slice(i,i+8192));return btoa(s)}
function hlDec(b64,F,K){const s=atob(b64),A=new Int16Array(F*K);let p=0;const get=()=>{let v=0,sh=0,c;do{c=s.charCodeAt(p++);v|=(c&127)<<sh;sh+=7}while(c&128);return v};
  for(let k=0;k<K;k++){let prev=0,i=0;while(i<F){const v=get();if(v===0){let z=get();while(z-->0&&i<F){A[i*K+k]=prev;i++}continue}prev+=v&1?-(v+1)/2:v/2;A[i*K+k]=prev;i++}}
  return A}
function hlMake(tk,r){const E=tk.ents,g=S.game,u=S.home,o=S.away,sc=[...tk.s0];if(tk.res&&(tk.res.kind==='td'||tk.res.sk==='td')){const side=tk.res.kind==='st'?(tk.res.team===S.home?0:1):(tk.poss==='home'?0:1);sc[side]+=6}
  const net=typeof netFor==='function'?netFor(g):'gln',ti=t=>t===u?0:1;
  return {id:`${LG.season}-${LG.week}-${g.h}-${g.a}-${HLC.seq++}`,v:1,s:r.s,k:r.kind,ttl:r.ttl,sub:r.sub,team:r.team.id,season:LG.season,wk:LG.week,
    wl:(LG.weeks[LG.week]&&LG.weeks[LG.week].label)||'',tag:g.tag||'',u:u.id,o:o.id,uh:!!S.userHome,nt:!!S.neutral,slot:S.slot,wx:S.wx,net,
    gh:g.h,ga:g.a,sc,q:tk.q,clk:Math.round(tk.clk),ot:tk.ot,poss:tk.poss,los:tk.los,fdx:tk.fdx,by:tk.ballY,cel:S.celebPose||'',dn:tk.st?0:tk.down|0,
    ky:r.key,n:tk.fr.length,K:tk.fr[0].length,who:r.who.map(p=>p.pl.id),
    E:E.map(p=>[ti(p.team||(p.side==='o'?(tk.poss==='home'?u:o):(tk.poss==='home'?o:u))),p.pl?p.pl.id:-1,p.num|0,p.role||'',p.side==='o'?0:1,p.pl&&p.pl.pos||p.role||'',p.key||'']),
    f:hlEnc(tk.fr)}}
/* the final whistle: the late go-ahead score that held up is the game winner; then the game's list is committed */
function hlFinal(){const tk=HLC.tk;if(tk&&!tk.closed)hlClose(tk);if(!S.game||!HLC.gkey)return;
  const w=S.score[0]>S.score[1]?'home':S.score[1]>S.score[0]?'away':'';let gw=null;
  for(let i=HLC.lead.length-1;i>=0;i--){const e=HLC.lead[i];if(e.ga&&e.side===w){gw=e;break}if(e.lead&&e.lead!==w)break}
  if(gw&&gw.tk&&gw.tk.clip&&(gw.q>=4||gw.ot)){const c=gw.tk.clip;c.gw=1;c.s=Math.round((c.s+60)*10)/10;c.ttl='GAME-WINNER · '+c.ttl.replace(/^GO-AHEAD · /,'')}
  HLC.list.sort((a,b)=>b.s-a.s);hlCommit(true)}
onFx('dead',e=>{try{hlDead(e)}catch(err){console.warn('hl dead',err)}});
for(const k of ['catch','intercept','tackle','fumble'])onFx(k,e=>hlMark(k,e));
for(const k of ['brokenTackle','truck','stiffArm','juke','spin','hurdle'])onFx(k,()=>hlMark('move'));
onFx('fg',e=>{if(e&&e.good&&HLC.gkey&&S.phase!=='hl')hlLead(e.team===S.home?'home':'away',3,null)});
onFx('final',()=>{try{hlFinal()}catch(e){console.warn('hl final',e)}});
if(typeof recStart==='function'&&!recStart.hl){const r0=recStart;recStart=function(){const v=r0.apply(this,arguments);try{hlBegin()}catch(e){console.warn('hl begin',e)}return v};recStart.hl=1}
if(typeof simulate==='function'&&!simulate.hl){const s0=simulate;simulate=function(dt){const v=s0(dt);if(HLC.tk)try{hlTick(dt)}catch(e){console.warn('hl tick',e);HLC.tk=null}return v};simulate.hl=1}

/* ---------- store: KV 'gl3.hl'+SLOT ---------- */
const HLS={slot:null,d:null,t:0};
const hlKey=()=>typeof SLOT!=='undefined'&&SLOT&&LG&&!LG.quick?'gl3.hl'+SLOT:'';
function hlStore(){const k=hlKey()||'mem';if(k!=='mem'&&KV.lazy&&KV.lazy.has(k)){KV.need([k]);return {v:1,tmp:1,season:LG?LG.season:0,game:null,top:[],reels:{},heis:null,pool:{}}}if(HLS.slot!==k||!HLS.d){HLS.slot=k;let d=null;if(k!=='mem')try{d=JSON.parse(KV.get(k)||'null')}catch(e){}const uid=hlUid();HLS.d=d&&d.v===1&&d.pool&&d.uid===uid?d:{v:1,uid,season:LG?LG.season:0,game:null,top:[],reels:{},heis:null,pool:{}}}return HLS.d}
/* the dynasty the clips belong to (a restored or replaced save in the same slot starts clean) */
const hlUid=()=>LG?[LG.user,LG.name||'',LG.coach&&LG.coach.name||''].join('|'):''
function hlSaveSoon(){clearTimeout(HLS.t);HLS.t=setTimeout(()=>hlCommit(false),2500)}
/* the game's clips into the store; at the final whistle (fin) they also compete for the season top 10 and the reels */
function hlCommit(fin){clearTimeout(HLS.t);if(!LG||!HLC.gkey)return;const d=hlStore();
  if(d.season!==LG.season){d.season=LG.season;d.top=[];d.reels={}}
  const ids=HLC.list.map(c=>c.id);for(const c of HLC.list)d.pool[c.id]=c;
  d.game={key:HLC.gkey,season:LG.season,wk:LG.week,opp:S.away?S.away.id:null,ids,fin:!!fin||(d.game&&d.game.key===HLC.gkey&&d.game.fin)};
  if(fin){const mine=HLC.list.filter(c=>c.team===S.home.id);
    d.top=[...new Set([...d.top,...mine.map(c=>c.id)])].map(id=>d.pool[id]).filter(c=>c&&c.season===LG.season).sort((a,b)=>b.s-a.s).slice(0,HL.SEASON).map(c=>c.id);
    /* reels: the user's Heisman hopefuls (top 10 of the race, or the team's best two by the Heisman formula) */
    const u=S.home,hope=new Set();try{for(const x of heismanTop(LG,10))if(x.t===u)hope.add(x.p.id);u.roster.filter(p=>['QB','RB','WR','TE'].includes(p.pos)).map(p=>[p,heismanScore(LG,u,p)]).sort((a,b)=>b[1]-a[1]).slice(0,2).forEach(([p])=>hope.add(p.id))}catch(e){}
    for(const c of mine)for(const pid of c.who||[])if(hope.has(pid)){const l=d.reels[pid]||(d.reels[pid]=[]);if(!l.includes(c.id))l.push(c.id)}
    for(const pid in d.reels){if(!hope.has(+pid)){delete d.reels[pid];continue}d.reels[pid]=d.reels[pid].map(id=>d.pool[id]).filter(Boolean).sort((a,b)=>b.s-a.s).slice(0,HL.REEL).map(c=>c.id)}}
  hlPersist()}
function hlRefs(d){const r=new Set([...(d.game?d.game.ids:[]),...d.top,...(d.heis?d.heis.ids:[])]);for(const k in d.reels)d.reels[k].forEach(id=>r.add(id));return r}
function hlPersist(){const d=hlStore();if(d.tmp)return;
  const gc=()=>{const r=hlRefs(d);for(const id in d.pool)if(!r.has(id))delete d.pool[id]};gc();
  let js=JSON.stringify(d),guard=0;
  /* strict cap: drop the lowest-value clip of the least important list until it fits */
  while(js.length>HL.CAP&&guard++<200){const top=new Set(d.top),heis=new Set(d.heis?d.heis.ids:[]),game=new Set(d.game?d.game.ids:[]);let cut=false;
    const reelIds=Object.values(d.reels).flat().filter(id=>!top.has(id)&&!heis.has(id)&&!game.has(id));
    if(reelIds.length){const lo=reelIds.map(id=>d.pool[id]).filter(Boolean).sort((a,b)=>a.s-b.s)[0];for(const k in d.reels)d.reels[k]=d.reels[k].filter(id=>id!==lo.id);cut=true}
    else if(d.top.length>3){d.top.pop();cut=true}
    else if(d.game&&d.game.ids.length>3){d.game.ids.pop();cut=true}
    else if(d.heis&&d.heis.ids.length>1){d.heis.ids.pop();cut=true}
    else if(d.top.length){d.top.pop();cut=true}
    else if(d.game&&d.game.ids.length){d.game.ids.pop();cut=true}
    if(!cut)break;gc();js=JSON.stringify(d)}
  HLS.size=js.length;const k=hlKey();if(k)try{KV.set(k,js)}catch(e){console.warn('highlights not saved',e)}}
/* lists for the show / the ceremony */
function hlGame(){const d=hlStore();return d.game?d.game.ids.map(id=>d.pool[id]).filter(Boolean):[]}
function hlTop(){const d=hlStore();return d.top.map(id=>d.pool[id]).filter(Boolean)}
function hlReel(pid){const d=hlStore();if(d.heis&&d.heis.pid===pid)return d.heis.ids.map(id=>d.pool[id]).filter(Boolean);return (d.reels[pid]||[]).map(id=>d.pool[id]).filter(Boolean)}
/* the Heisman winner's reel is kept past the season; the other hopefuls' reels go */
function hlHeisKeep(h){const d=hlStore();if(!h)return;const ids=(d.reels[h.pid]||[]).slice();if(h.team===LG.user&&ids.length){d.heis={season:h.season,pid:h.pid,ids}}d.reels={};hlPersist()}
if(typeof Saves!=='undefined'&&!Saves.hl){const k0=Saves.keys.bind(Saves),d0=Saves.del.bind(Saves);Saves.keys=s=>k0(s).concat(['gl3.hl'+s]);Saves.del=s=>{KV.set('gl3.hl'+s,null);if(HLS.slot==='gl3.hl'+s)HLS.d=null;return d0(s)};Saves.hl=1}

/* ---------- playback ---------- */
const HLP={on:false,q:[],i:0,c:null,A:null,t:0,end:0,shot:'tv',key:0,save:null,el:null,o:null,cs:{},hid:[]};
const HL_SV=['home','away','userHome','neutral','slot','wx','game','phase','poss','los','ballY','firstDownX','down','score','q','clock','celebrate','celebPose','celebT','ts','slowT','ctrl','conv','ot','cutA','cutN','paused','photo'];
function hlCanPlay(){return !!(LG&&!S.ff&&['hub','over','boot','menu'].includes(S.phase))}
function hlPlay(clips,o){clips=(clips||[]).filter(c=>c&&c.f);if(!clips.length||HLP.on||!hlCanPlay())return false;o=o||{};
  HLP.on=true;HLP.q=clips;HLP.i=-1;HLP.o=o;hlEnter();
  const el=document.createElement('div');el.id='hlTh';el.className='hlth';el.setAttribute('role','dialog');el.setAttribute('aria-label','Highlights');
  el.innerHTML=`<div class="hl-top"><span class="hl-bug"></span><span class="hl-tag">${esc(o.title||'Highlights')}</span><span class="hl-rp" hidden>Replay</span></div>
    <div class="hl-lt"><div class="hl-k"></div><div class="hl-t"></div><div class="hl-p"></div><div class="hl-s"></div></div>
    <div class="hl-ctl"><span class="hl-n"></span>${typeof vxAsk==='function'?`<button class="btn ghost sm hl-sv" id="hlSave" type="button">Save video</button>${clips.length>1?'<button class="btn ghost sm hl-sv" id="hlSaveR" type="button">Save reel</button>':''}`:''}<button class="btn ghost sm" id="hlNext" type="button">Next</button><button class="btn sm" id="hlX" type="button">Done</button></div>`;
  $('#app').appendChild(el);HLP.el=el;
  el.querySelector('#hlNext').onclick=e=>{e.stopPropagation();hlNextClip()};el.querySelector('#hlX').onclick=e=>{e.stopPropagation();hlStop()};
  /* 08xv: the clip on screen, or the whole reel, as a video file (the theater closes first: the renderer is needed) */
  const sv=(id,f)=>{const b=el.querySelector(id);if(b)b.onclick=e=>{e.stopPropagation();const cl=f(),t=o.title;if(HLP.o)HLP.o.onEnd=null;hlStop();vxAsk(cl,{kind:cl.length>1?'reel':'clip',title:t})}};
  sv('#hlSave',()=>[HLP.c||HLP.q[0]]);sv('#hlSaveR',()=>HLP.q.slice());
  S.phase='hl';S.paused=false;hlNextClip();return true}
/* the state a playback borrows: S's fields and the engine globals are kept, the screens over #app are hidden */
function hlEnter(){const sv={};for(const k of HL_SV)sv[k]=S[k];HLP.save={S:sv,P,OFF,DEF,Q,play,ball,kick};
  HLP.hid=[...document.querySelectorAll('#app>.screen,#app>.ssw,#app>.hcer')].filter(e=>!e.hidden);HLP.hid.forEach(e=>e.hidden=true)}
function hlLeave(){const sv=HLP.save;HLP.save=null;
  if(sv){for(const k of HL_SV)S[k]=sv.S[k];P=sv.P;OFF=sv.OFF;DEF=sv.DEF;Q=sv.Q;play=sv.play;ball=sv.ball;kick=sv.kick}
  HLP.A=null;HLP.c=null;HLP.hid.forEach(e=>{if(e.isConnected)e.hidden=false});HLP.hid=[]}
function hlNextClip(){if(!HLP.on)return;HLP.i++;if(HLP.i>=HLP.q.length)return hlStop();
  const c=HLP.q[HLP.i];let A=null;try{A=hlDec(c.f,c.n,c.K)}catch(e){console.warn('clip decode',e)}if(!A)return hlNextClip();
  HLP.c=c;HLP.A=A;hlStage(c);hlShot('tv');hlLower(c)}
function hlStage(c){
  const u=T(c.u),o=T(c.o);if(!u||!o)return;
  S.home=u;S.away=o;S.userHome=c.uh;S.neutral=c.nt;S.slot=c.slot||'Afternoon';S.wx=c.wx||'Clear';
  const g=(LG.weeks[c.wk]&&LG.weeks[c.wk].games.find(x=>x.h===c.gh&&x.a===c.ga))||{h:c.gh,a:c.ga,neutral:c.nt,tag:c.tag,slot:c.slot,wx:c.wx,hl:1};S.game=g;
  S.poss=c.poss;S.los=c.los;S.ballY=c.by;S.firstDownX=c.fdx;S.down=1;S.q=c.q;S.clock=c.clk;S.ot=c.ot;S.conv=false;S.ctrl=null;S.score=[...c.sc];S.celebPose=c.cel||null;S.celebrate=null;
  const tm=i=>i?o:u,ros=(t,id)=>t.roster.find(p=>p.id===id);
  P=c.E.map(([ti,pid,num,role,side,pos,key])=>{const t=tm(ti),pl=ros(t,pid)||{id:pid,num,pos,first:'',last:'',ht:73,wt:210};
    return {side:side?'d':'o',role,key,team:t,user:false,x:0,y:0,vx:0,vy:0,z:0,pl,num,face:side?-1:1,phase:Math.random()*6.28,fallen:false,fallP:0,lunge:0,stiff:0,throwT:0,engaged:false,anim:null,animT:0,ovr:typeof ovr99==='function'?ovr99(pl):70,spd:7,route:null,rpath:null}});
  OFF=P.filter(p=>p.side==='o');DEF=P.filter(p=>p.side==='d');Q=OFF.find(p=>p.role==='QB')||null;
  play={hl:1,type:'run',carrier:null,thrown:false,caught:false,scramble:false,ended:false,t:0,jukeT:0,spinT:0,truckT:0,hurdle:0,dive:0,fouls:[]};
  ball={state:'held',x:c.los,y:c.by,z:0};kick=null;hlApply(0)}
/* shot plan: TV at speed, then the replay angle with slow motion on the key beat */
function hlShot(k){const c=HLP.c,D=(c.n-1)/HL.HZ,kt=c.ky/HL.HZ;HLP.shot=k;HLP.cs={};HLP.key=kt;S.cutA=.8;S.cutN=(S.cutN||0)+1;
  if(k==='tv'){HLP.t=0;HLP.end=D}else{HLP.t=Math.max(0,kt-2.1);HLP.end=Math.min(D,kt+2.6+(c.k==='td'||c.k==='rettd'||c.k==='pick6'?1:0))}
  HLP.ang=k==='tv'?'tv':c.k==='td'||c.k==='rettd'||c.k==='pick6'||c.k==='scoop'?'ez':c.k==='sack'||c.k==='hit'||c.k==='stop'?'low':c.k==='to'?'rev':(HLP.i%2?'low':'rev');
  const rp=HLP.el&&HLP.el.querySelector('.hl-rp');if(rp){rp.hidden=k==='tv';rp.textContent=k==='tv'?'':HLP.ang==='ez'?'Replay · end zone':HLP.ang==='low'?'Replay · field level':'Replay · reverse angle'}
  if(HLP.el)HLP.el.classList.toggle('rp',k!=='tv')}
function hlRate2(){if(HLP.shot!=='iso')return 1;const d=Math.abs(HLP.t-HLP.key);return d<.45?.26:d<1.1?.26+.74*((d-.45)/.65)**1.4:1}
function hlFrame(real,now){
  if(!HLP.on||!HLP.A){if(typeof draw==='function')draw(now);return}
  const rt=hlRate2();S.ts=rt<.9?rt:1;HLP.t+=HLP.hold?0:real*rt;   // HLP.hold: QA freezes the picture
  if(HLP.t>=HLP.end){if(HLP.shot==='tv'){hlShot('iso')}else{hlNextClip();if(!HLP.on)return}}
  hlApply(HLP.t);
  if(!is3D()&&typeof updateCam==='function')updateCam(real);
  try{draw(now)}catch(e){console.warn('hl draw',e)}
  if(S.cutA>0){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle=`rgba(5,8,13,${(.5*S.cutA*S.cutA).toFixed(3)})`;ctx.fillRect(0,0,W,H);S.cutA=Math.max(0,S.cutA-real*4.5)}}
/* the recorded state at time t (s): positions eased between samples, states from the nearer one, speed from the motion */
function hlApply(t){const c=HLP.c,A=HLP.A,K=c.K,n=c.n,fi=clamp(t*HL.HZ,0,n-1),i0=Math.floor(fi),i1=Math.min(n-1,i0+1),a=fi-i0,ib=a<.5?i0:i1,ip=Math.max(0,i0-(i0===i1?1:0)),iq=i0===i1?i0:i1,b0=i0*K,b1=i1*K;
  const N=P.length;
  for(let i=0;i<N;i++){const p=P[i],o=i*5,x0=A[b0+o],x1=A[b1+o],y0=A[b0+o+1],y1=A[b1+o+1],jump=Math.abs(x1-x0)+Math.abs(y1-y0)>40;
    p.x=(jump?(a<.5?x0:x1):x0+(x1-x0)*a)/10;p.y=(jump?(a<.5?y0:y1):y0+(y1-y0)*a)/10;p.z=(A[b0+o+2]+(A[b1+o+2]-A[b0+o+2])*a)/20;
    p.vx=jump?0:(A[iq*K+o]-A[ip*K+o])/10*HL.HZ;p.vy=jump?0:(A[iq*K+o+1]-A[ip*K+o+1])/10*HL.HZ;
    const s=A[ib*K+o+3],u=A[ib*K+o+4]/15,an=s>>5;p.fallP=(A[b0+o+3]&7)/7+(((A[b1+o+3]&7)-(A[b0+o+3]&7))/7)*a;p.fallen=p.fallP>.5;p.face=s&8?-1:1;p.engaged=!!(s&16);
    p.anim=null;p.animT=0;p.lunge=0;p.throwT=0;p.stiff=0;
    if(an>0&&an<23){p.anim=HL_AN[an];p.animT=(1-u)*((typeof ANIM_DUR!=='undefined'&&ANIM_DUR[p.anim])||.5)}else if(an===23)p.lunge=(1-u)*.3;else if(an===24)p.throwT=Math.max(.001,(1-u)*.35);else if(an===25)p.stiff=(1-u)*.5}
  const o=N*5,bs=A[ib*K+o+3],car=(bs>>3)-1;
  ball.x=(A[b0+o]+(A[b1+o]-A[b0+o])*a)/10;ball.y=(A[b0+o+1]+(A[b1+o+1]-A[b0+o+1])*a)/10;ball.z=(A[b0+o+2]+(A[b1+o+2]-A[b0+o+2])*a)/20;
  ball.state=bs&1?'air':'held';ball.loose=!!(bs&2);ball.pitch=!!(bs&4);ball.T=1;ball.t=A[ib*K+o+4]/15;ball.tx=A[ib*K+o+5]/10;ball.ty=A[ib*K+o+6]/10;
  const pf=A[ib*K+o+7],mv=A[ib*K+o+8],ce=A[ib*K+o+9];
  play.carrier=car>=0?P[car]||null:null;play.type=pf&1?'pass':'run';play.thrown=!!(pf&2);play.caught=!!(pf&4);play.scramble=!!(pf&8);play.ended=!!(pf&16);play.t=t;
  for(let k=1;k<HL_MV.length;k++)play[HL_MV[k]]=0;if(mv&7)play[HL_MV[mv&7]]=((mv>>3)/7)*.6;
  S.celebrate=ce?P[ce-1]||null:null;S.celebT=S.celebrate?Math.max(0,t-(HLP.c.ky/HL.HZ)):0;S.phase='hl'}
function hlFocus(){const c=play&&play.carrier;if(c)return [c.x,c.y,c.vx||0];return [ball.x,ball.y,0]}
/* cameras: 'tv' (the broadcast rig), 'rev' (the far sideline, raised), 'low' (field level, tight), 'ez' (behind the goal line) */
function hlCam(dt){const cs=HLP.cs,port=G3.h>G3.w*1.2,[fx0,fz0,vx]=hlFocus(),cam=G3.cam,first=cs.x==null;
  let fx=fx0+clamp(vx*.35,-5,6),fz=fz0;if(ball.state==='air'&&!ball.pitch){fx=lerp(ball.x,ball.tx,.45);fz=lerp(ball.y,ball.ty,.45)}
  if(first){cs.x=fx;cs.z=fz;cs.xv=cs.zv=0}else{g3Damp(cs,'x',fx,.35,dt);g3Damp(cs,'z',fz,.45,dt)}
  if(HLP.ang==='tv'){let w=port?27:40;if(ball.state==='air'&&!ball.pitch)w=Math.max(w,Math.abs(ball.tx-ball.x)*1.15+12);w=Math.min(w,port?46:66);
    if(first||cs.w==null){cs.w=w;cs.wv=0}else g3Damp(cs,'w',w,.7,dt);const tz=clamp(lerp(CEN,cs.z,.6),port?8:6,port?45:44);
    g3Rig(clamp(cs.x,-4+cs.w*.4,124-cs.w*.4),tz,cs.w,port?36:18.5,port?64:88,0);return}
  let px,py,pz,ly=1.15,fov;
  if(HLP.ang==='ez'){px=Math.min(128,Math.max(cs.x+24,113));py=port?4.2:3.2;pz=lerp(CEN,cs.z,.35);fov=clamp(2*Math.atan((port?7:4.6)/Math.max(8,px-cs.x))*180/Math.PI,port?18:9,port?56:34)}
  else if(HLP.ang==='rev'){px=cs.x+5;py=port?11:8;pz=cs.z-(port?26:30);fov=port?44:25}
  else{px=cs.x-9;py=1.5;pz=cs.z+(port?13:14);ly=1.25;fov=port?46:28}
  if(first||cs.px==null){cs.px=px;cs.py=py;cs.pz=pz;cs.pxv=cs.pyv=cs.pzv=0}else{g3Damp(cs,'px',px,.5,dt);g3Damp(cs,'py',py,.5,dt);g3Damp(cs,'pz',pz,.5,dt)}
  cam.position.set(cs.px,cs.py,cs.pz);cam.lookAt(cs.x,ly,cs.z);cam.fov=fov;cam.aspect=G3.w/Math.max(1,G3.h);cam.updateProjectionMatrix()}
/* the TV angle is the game's own broadcast camera (08t g3Camera, run as if the play were live); the replay angles are hlCam's */
if(typeof g3Camera==='function'&&!g3Camera.hl){const c0=g3Camera;g3Camera=function(dt){if(!(HLP.on&&S.phase==='hl'&&G3.cam))return c0(dt);
  if(HLP.ang==='tv'&&!HLP.rig){S.phase='live';try{return c0(dt)}catch(e){console.warn('hl tv cam',e);HLP.rig=1}finally{S.phase='hl'}}
  try{hlCam(dt)}catch(e){console.warn('hl cam',e)}};g3Camera.hl=1}
function hlScoreLine(c){const u=T(c.u),o=T(c.o),vis=c.uh||c.nt?[[o,1],[u,0]]:[[u,0],[o,1]];
  return `${vis.map(([t,i])=>`<span class="hl-sc">${typeof tvLogo==='function'?tvLogo(t,'xs'):''}<b>${esc(t.abbr)}</b><i>${c.sc[i]}</i></span>`).join('')}<em>${c.ot?'OT':qName(c.q)+' '+fmtClock(c.clk)}</em>`}
function hlLower(c){const el=HLP.el;if(!el)return;const tm=T(c.team)||T(c.u),k=HL_KIND[c.k]||'HIGHLIGHT';
  el.style.setProperty('--hc',tm.c1);el.style.setProperty('--hk',inkOn(tm.c1));
  el.querySelector('.hl-bug').innerHTML=typeof netWM==='function'?netWM(c.net||'gln','hl'):'';
  el.querySelector('.hl-k').textContent=c.gw?'GAME-WINNER':k;el.querySelector('.hl-t').textContent=c.ttl.replace(/^(GAME-WINNER|GO-AHEAD) · /,'');
  const opp=T(c.u===LG.user?c.o:c.u);el.querySelector('.hl-p').textContent=[c.sub,`${c.wl||''}${opp?(c.uh||c.nt?' vs ':' at ')+opp.city:''}`].filter(Boolean).join(' · ');
  el.querySelector('.hl-s').innerHTML=hlScoreLine(c);el.querySelector('.hl-n').textContent=HLP.q.length>1?`${HLP.i+1} / ${HLP.q.length}`:'';
  el.querySelector('#hlNext').hidden=HLP.i>=HLP.q.length-1;const lt=el.querySelector('.hl-lt');lt.classList.remove('on');void lt.offsetWidth;lt.classList.add('on')}
function hlStop(){if(!HLP.on)return;HLP.on=false;hlLeave();
  if(HLP.el)HLP.el.remove();HLP.el=null;
  const cb=HLP.o&&HLP.o.onEnd;HLP.o=null;if(cb)try{cb()}catch(e){console.error(e)}}
