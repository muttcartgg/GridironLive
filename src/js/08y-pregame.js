/* =========================================================
   08y · Pregame show upgrades (step 4B), added to the studio pregame (08b BC.studio) without touching it:
     Season so far: points for and against, yards per play, turnover margin, third-down and red-zone rates, and each
       team's last three results (this season's schedule).
     Players to watch: each side's top producer on offense and on defense, the season line, the headshot if imported.
     Weather report: temperature (feels-like), wind, precipitation and conditions at kickoff, and what it does to the game.
     Series history: the dynasty record and the last meetings (kept from now on with every user game).
     Bowl week: flavour lines before a bowl or playoff game.
   Keys to the game (keyToGame in 08b asks gameKeys): each team's key comes from its own numbers and matchup; the
   pair is chosen together so the two teams never get the same key.
   Team season box (t.tss, this season only): a simmed game adds its yards, plays and turnovers from the sim's box
   (simStats); third downs and red-zone trips of a simmed game are estimated from its score and yards (the sim does
   not play downs). A played game adds its real numbers (S.stats / S.ostats).
   ========================================================= */
function tssOf(t){if(!t)return null;const yr=LG&&LG.season;let s=t.tss;if(!s||s.s!==yr)s=t.tss={s:yr,g:0,yd:0,pl:0,gv:0,tk:0,ta:0,tc:0,ra:0,rt:0};return s}
function tssSum(t){const o={py:0,ry:0,pa:0,ra:0,int:0,ff:0};for(const p of t.roster||[]){const s=p.ss;if(!s)continue;o.py+=s.py||0;o.ry+=s.ry||0;o.pa+=s.pa||0;o.ra+=s.ra||0;o.int+=s.int||0;o.ff+=s.ff||0}return o}
function tssEst(pts,yd,pl,seed){const r=cerRng(seed>>>0),td=Math.floor(pts/7),fg=Math.max(0,Math.round((pts-td*7)/3)),ypp=pl?yd/pl:5.5;
  const ra=td+Math.round(fg*.6)+(r()<.45?1:0),rt=Math.max(0,Math.min(ra,td-(td&&r()<.22?1:0)));
  const ta=Math.max(8,Math.round(pl*.19+(r()-.5)*3)),rate=clamp(.25+.0048*pts+(ypp-5.4)*.035+(r()-.5)*.12,.12,.68);return [ta,Math.round(ta*rate),ra,rt]}
function tssAdd(s,b){s.g++;for(const k of ['yd','pl','gv','ta','tc','ra','rt'])s[k]+=b[k]||0}
if(typeof simStats==='function'){const _ss=simStats;simStats=function(t,pts,opp){let b=null;try{if(t&&t.roster&&LG)b=tssSum(t)}catch(e){}const r=_ss.apply(this,arguments);
  try{if(b){const a=tssSum(t),yd=a.py-b.py+a.ry-b.ry,pl=a.pa-b.pa+a.ra-b.ra,it=a.int-b.int,ff=a.ff-b.ff;
    if(pl>0){const e=tssEst(pts|0,yd,pl,(t.id|0)*977+(LG.week|0)*31+(pts|0));tssAdd(tssOf(t),{yd,pl,gv:it,ta:e[0],tc:e[1],ra:e[2],rt:e[3]});tssOf(t).tk+=ff;if(opp){const o=tssOf(opp);o.tk+=it;o.gv+=ff}}}}catch(e){console.warn('tss',e)}
  return r}}
/* a played user game: the real box for the user's side, the opponent's when its drives were played (estimated when simmed);
   every user game also goes into the series' list of meetings (a simmed one into its record too: 08b counts only played games) */
function tssRecord(L,g){if(g.hs==null)return;const live=typeof S!=='undefined'&&S.game===g&&S.phase==='over'&&!!S.stats;
  if(live){const u=S.home,o=S.away,us=g.h===u.id?g.hs:g.as,them=g.h===u.id?g.as:g.hs;
    const box=s=>{const pl=(s.att||0)+(s.rushAtt||0)+(s.sacks||0);return pl>=8?{yd:(s.passYds||0)+(s.rushYds||0),pl,gv:(s.int||0)+(s.fumLost||0),ta:s.thirdA||0,tc:s.thirdC||0,ra:s.rzA||0,rt:s.rzTD||0}:null};
    const bu=box(S.stats),bo=box(S.ostats||{});
    if(bu){tssAdd(tssOf(u),bu);tssOf(o).tk+=bu.gv}
    if(bo){tssAdd(tssOf(o),bo);tssOf(u).tk+=bo.gv}
    else{const yd=Math.round(232+6.4*them),pl=Math.max(20,Math.round(yd/5.6)),e=tssEst(them,yd,pl,(o.id|0)*977+(L.week|0)*31);tssAdd(tssOf(o),{yd,pl,gv:0,ta:e[0],tc:e[1],ra:e[2],rt:e[3]})}}
  /* a simmed user game boxes only the user's side (03 processUserGame → simStats): the other side is estimated */
  else if(g.h===L.user||g.a===L.user){const o=L.teams[g.h===L.user?g.a:g.h],them=g.h===L.user?g.as:g.hs,r=cerRng((o.id|0)*131+(L.week|0)*17+them),yd=Math.round(232+6.4*them+(r()-.5)*60),pl=Math.max(20,Math.round(yd/(5+r()))),gv=r()<.3?0:r()<.75?1:2,e=tssEst(them,yd,pl,(o.id|0)*977+(L.week|0)*31);
    tssAdd(tssOf(o),{yd,pl,gv,ta:e[0],tc:e[1],ra:e[2],rt:e[3]});tssOf(L.teams[L.user]).tk+=gv}
  if(g.h===L.user||g.a===L.user){const a=L.teams[g.h],b=L.teams[g.a];if(!a||!b||typeof seriesRec!=='function')return;const s=seriesRec(a,b);
    (s.m=s.m||[]).push([L.season,g.h,g.hs,g.as,String(g.tag||'').slice(0,40)]);if(s.m.length>6)s.m=s.m.slice(-6);
    if(!live&&typeof seriesUpdate==='function')seriesUpdate(L,a,b,g.hs>g.as)}}
if(typeof recordGame==='function'){const _rg=recordGame;recordGame=function(L,g){const r=_rg.apply(this,arguments);try{tssRecord(L,g)}catch(e){console.warn('tss',e)}return r}}
function tssView(t){const s=tssOf(t),r=t.rec||{w:0,l:0,pf:0,pa:0},gp=r.w+r.l;
  return {gp,ppg:gp?r.pf/gp:0,papg:gp?r.pa/gp:0,ypp:s.pl?s.yd/s.pl:0,tom:s.tk-s.gv,th:s.ta?s.tc/s.ta:null,rz:s.ra?s.rt/s.ra:null}}
function pgLast(t,n){const L=LG,out=[];for(let w=(L.weeks||[]).length-1;w>=0&&out.length<(n||3);w--){const W=L.weeks[w];if(!W||!W.games)continue;
    for(const g of W.games){if(g.hs==null||(g.h!==t.id&&g.a!==t.id))continue;const home=g.h===t.id,us=home?g.hs:g.as,them=home?g.as:g.hs;out.push({w:us>them,us,them,o:L.teams[home?g.a:g.h],at:g.neutral?'vs':home?'vs':'at'});break}}
  return out}
const pgPct=x=>Math.round(x*100)+'%';
/* ---------- keys to the game ---------- */
const KEYC={k:'',m:null};
function gameKeys(t,opp){const a=t.id<opp.id?t:opp,b=a===t?opp:t,ck=[a.id,b.id,LG.season,LG.week,S.wx||'',S.wind?S.wind.mph:0].join('|');
  if(KEYC.k!==ck||!KEYC.m){const ca=keyCands(a,b),cb=keyCands(b,a);let best=null;
    for(const x of ca)for(const y of cb){if(x.cat===y.cat||x.txt===y.txt)continue;const s=x.s+y.s;if(!best||s>best.s)best={s,x,y}}
    KEYC.k=ck;KEYC.m={[a.id]:(best?best.x:ca[0]).txt,[b.id]:(best?best.y:cb.find(c=>c.cat!==ca[0].cat)||cb[0]).txt}}
  return KEYC.m[t.id]||''}
function keyCands(t,o){const out=[],v=tssView(t),w=tssView(o),c=t.city,jit=cerRng((t.id*31+o.id*7+(LG.week|0)*13+(LG.season|0))>>>0),add=(cat,s,txt)=>out.push({cat,s:s+jit()*.22,txt});
  const sc=schemeOf(t),edge=offOvr(t)-defOvr(o);
  add('scheme',.5,({'Option':`${c} has to stay patient with the option and win time of possession.`,'Air Raid':`${c} lives and dies with the quick passing game. Protect the quarterback.`,'Power':`${c} wants to lean on people up front and run the football.`,'Pro':`${c} needs the play-action game working off the run.`,'Spread':`${c} has to win in space and create explosive plays.`}[sc]||`${c} has to play its game.`)+(edge>.3?' They have the edge on paper.':edge<-.3?' On paper this is an uphill climb.':''));
  if(v.gp>=2){
    if(v.tom>=4)add('turnovers',.55+v.tom*.05,`${c} is +${v.tom} in turnover margin. Keep taking the ball away and the rest takes care of itself.`);
    else if(v.tom<=-3)add('turnovers',.55-v.tom*.06,`${c} is ${v.tom} in turnover margin this season. Hold on to the football.`);
    if(v.th!=null){if(v.th<.36)add('third',.52+(.36-v.th)*3,`Stay on schedule: ${c} converts only ${pgPct(v.th)} on third down.`);else if(v.th>.46)add('third',.48+(v.th-.46)*3,`${c} moves the chains at ${pgPct(v.th)} on third down. Keep drives alive and the other offense on the bench.`)}
    if(v.rz!=null){if(v.rz<.58)add('redzone',.52+(.58-v.rz)*2,`Finish drives: ${c} scores touchdowns on just ${pgPct(v.rz)} of red-zone trips.`);else if(v.rz>.72)add('redzone',.44+(v.rz-.72)*2,`${c} punches it in on ${pgPct(v.rz)} of red-zone trips. Get there and it is six.`)}
    if(v.ypp>=6.4)add('explosive',.48+(v.ypp-6.4)*.3,`Hit the big play: ${c} averages ${v.ypp.toFixed(1)} yards a snap.`);
    if(w.ppg>=32)add('slowdown',.5+(w.ppg-32)*.03,`Slow down an offense scoring ${w.ppg.toFixed(1)} points a game: tackle in space and make ${o.city} drive the length of the field.`);
    if(v.papg<=18)add('defense',.46+(18-v.papg)*.04,`The defense allows ${v.papg.toFixed(1)} points a game. Make ${o.city} earn every yard.`)}
  const qb=starters(t,'QB')[0],dl=depth(o,'DL').slice().sort((x,y)=>ovr99(y)-ovr99(x))[0];if(qb&&dl&&ovr99(dl)>=ovr99(qb)-6)add('protect',.47,`Protect ${qb.last}: ${o.city}'s ${dl.last} can wreck a game plan off the edge.`);
  const st=pgWatch(t)[0];if(st&&st.p.ss&&(st.p.ss.gp||0)>0)add('star',.43,`Get ${st.p.last} going early (${st.line}).`);
  if(S.wx==='Rain'||S.wx==='Snow')add('weather',.56,`${S.wx==='Snow'?'Snow':'Rain'} at kickoff: ${c} has to protect the ball and win the line of scrimmage.`);
  else if(S.wind&&S.wind.mph>=15)add('weather',.52,`Play the wind: ${S.wind.mph} mph gusts decide when ${c} takes shots and where the kicks go.`);
  if(!S.neutral&&t===hostT())add('crowd',.4,`Feed off the home crowd early and make ${o.city} uncomfortable.`);else if(!S.neutral)add('road',.42,`Start fast on the road and take the crowd out of it.`);
  return out.sort((a,b)=>b.s-a.s)}
/* ---------- players to watch ---------- */
function pgLine(p){const s=p.ss||{};
  if(p.pos==='QB'&&s.pa)return `${s.pc||0}/${s.pa} · ${(s.py||0).toLocaleString()} yds · ${s.ptd||0} TD · ${s.int||0} INT`;
  if(s.ra&&(s.ry||0)>=(s.recy||0))return `${s.ra} car · ${(s.ry||0).toLocaleString()} yds · ${(s.ry/s.ra).toFixed(1)} avg · ${s.rtd||0} TD`;
  if(s.rec)return `${s.rec} rec · ${(s.recy||0).toLocaleString()} yds · ${s.rectd||0} TD`;
  if(s.tkl||s.sck||s.dint)return `${s.tkl||0} tkl · ${+(s.sck||0).toFixed(1)} sck · ${s.dint||0} INT`;
  return `${ovr99(p)} OVR · ${p.yr||''} · first game`}
function pgWatch(t){const ros=(t.roster||[]).filter(p=>!(p.inj>0)),s=p=>p.ss||{};
  const off=p=>{const x=s(p);return (x.py||0)/25+(x.ptd||0)*4-(x.int||0)*2+(x.ry||0)/10+(x.rtd||0)*6+(x.recy||0)/10+(x.rectd||0)*6},def=p=>{const x=s(p);return (x.tkl||0)*.8+(x.sck||0)*5+(x.dint||0)*6+(x.ff||0)*3};
  const bo=ros.filter(p=>['QB','RB','WR','TE'].includes(p.pos)).sort((a,b)=>off(b)-off(a)||ovr99(b)-ovr99(a))[0],bd=ros.filter(p=>['DL','LB','CB','S'].includes(p.pos)).sort((a,b)=>def(b)-def(a)||ovr99(b)-ovr99(a))[0];
  return [bo,bd].filter(Boolean).map(p=>({p,line:pgLine(p)}))}
/* ---------- weather report ---------- */
function pgWeather(){const g=S.game||{},ind=g.in||!S.neutral&&typeof stdIndoor==='function'&&stdIndoor(),kt=g.ko!=null&&typeof koStr==='function'?koStr(g,true):({Noon:'12:00 PM',Afternoon:'3:30 PM',Primetime:'7:30 PM'}[S.slot]||'3:30 PM'),wx=S.wx||'Clear',tp=S.temp!=null?S.temp:60,w=S.wind||{mph:0,ang:0};
  if(ind)return {kt,wx:'Clear',cond:'Indoors, roof closed',temp:72,feels:72,wind:'None',prec:'0%',fx:['No weather in play: a fast track for both offenses and the kickers.']};
  const r=cerRng(((g.h|0)*7+(LG.week|0)*3+tp)>>>0),prec=g.pp!=null&&(wx==='Rain'||wx==='Snow')===(g.pp>=50)?g.pp:wx==='Rain'?62+Math.round(r()*33):wx==='Snow'?70+Math.round(r()*25):wx==='Wind'?Math.round(r()*15):Math.round(r()*10);
  const cond=wx==='Rain'?(prec>80?'Steady rain':'Showers'):wx==='Snow'?(tp<26?'Snow, sticking':'Snow showers'):wx==='Wind'?'Breezy, partly cloudy':S.slot==='Primetime'?'Clear skies under the lights':tp>=80?'Sunny and warm':'Partly cloudy';
  const mph=w.mph|0,along=Math.abs(Math.cos(w.ang||0))>.7,dir=['N','NE','E','SE','S','SW','W','NW'][(Math.round((w.ang||0)/(Math.PI/4))%8+8)%8];
  const feels=tp<50&&mph>3?Math.round(35.74+.6215*tp-35.75*Math.pow(mph,.16)+.4275*tp*Math.pow(mph,.16)):tp;
  const fx=[];if(mph>=15)fx.push(`Wind ${mph} mph ${along?'end zone to end zone':'across the field'}: long field goals and deep shots get harder${along?', and which way you are going matters':''}.`);else if(mph>=8)fx.push(`A ${mph} mph breeze: the kickers will feel it.`);
  if(wx==='Rain')fx.push('Wet ball and a slick track: fumbles, drops and missed footing. Expect more runs.');
  if(wx==='Snow')fx.push('Snow on the field: footing is everything. Speed is down; the run game and short passes take over.');
  if(tp<=32&&wx!=='Snow')fx.push(`${tp}°F: a cold ball is hard to catch and harder to kick.`);else if(tp>=86)fx.push(`${tp}°F: the heat tests depth and conditioning in the second half.`);
  if(!fx.length)fx.push('Ideal football weather: no excuses on either side.');
  return {kt,wx,cond,temp:tp,feels,wind:mph<3?'Calm':`${dir} ${mph} mph${mph>=8?(along?' · end to end':' · crosswind'):''}`,prec:prec+'%',fx}}
/* ---------- series history ---------- */
function pgSeries(u,o){const k=typeof seriesKey==='function'?seriesKey(u,o):'',s=LG.series&&LG.series[k],txt=typeof seriesText==='function'?seriesText(u,o):'';
  const ms=(s&&s.m||[]).slice(-4).reverse().map(([yr,h,hs,as,tag])=>{const H=LG.teams[h],Aw=LG.teams[h===u.id?o.id:u.id],win=hs>as?H:Aw,lo=win===H?Aw:H;
    return `<div class="lrow"><span class="l"><span class="num">${yr}</span><span><b>${esc(win.abbr)}</b> ${Math.max(hs,as)}–${Math.min(hs,as)} ${esc(lo.abbr)}</span></span><small class="note">${esc(tag||'')}</small></div>`}).join('');
  if(!txt&&!ms)return `<p class="note">These teams have not met in this dynasty. The record starts today.</p>`;
  return `${txt?`<p>${esc(txt)}</p>`:''}${ms?`<div class="list">${ms}</div>`:''}`}
/* ---------- bowl week ---------- */
function pgBowlWeek(b,u,o){const r=cerRng(cerHash(b.name+u.id+o.id+(LG.season|0))),pk=a=>a[(r()*a.length)|0],site=String((S.game&&S.game.site)||'').split(',').slice(1).join(',').trim()||'town';
  const bw=t=>t.bowlWins?`${t.city} has won ${t.bowlWins} bowl game${t.bowlWins>1?'s':''} in this dynasty.`:`${t.city} is chasing its first bowl win of this dynasty.`;
  if(b.kind==='title')return [`Championship week in ${site}: media day packed both teams into one ballroom on Saturday, and the walk-throughs went off on time.`,`${u.city} (${recStr(u)}) and ${o.city} (${recStr(o)}) are the last two standing. One more win and it is a national title.`,`${pk(['Both coordinators kept the game plans under wraps all week.','Neither locker room had a single player on the injury report by Friday.','Ticket prices hit a record on the resale market.'])}`];
  if(b.kind==='cfp')return [`Playoff week: ${u.city} and ${o.city} arrived in ${site} for the ${b.name}, with the ${b.round.toLowerCase()} winner moving on in the bracket.`,bw(u),`${pk(['Practices closed to the public on Wednesday; the bands played a joint pep rally Friday night.','Both teams visited a children’s hospital on Tuesday.','The head coaches shared a stage at the kickoff luncheon and said all the right things.'])}`];
  return [`Bowl week in ${site}: ${u.city} and ${o.city} spent five days in town for the ${b.name}.`,`${pk(['The teams met at the bowl’s beach party and a youth football clinic on Tuesday.','Both teams visited a children’s hospital before Wednesday’s practice.','A bowl-week steak dinner turned into an eating contest; the offensive linemen won.','The bands and spirit squads led a downtown parade on Thursday.'])}`,bw(u)+' '+bw(o)]}
/* ---------- the extra cards in the pregame show ---------- */
function pgInject(){const body=$('#studioBody');if(!body||!S.home||!S.away)return;const go=body.querySelector('#studioGo');if(!go||body.querySelector('.pg4'))return;
  const u=S.home,o=S.away,[[A],[H]]=BC.sides(),vu=tssView(u),vo=tssView(o),row=(lab,a,b,fmt,base)=>BC.statRow(lab,a,b,fmt,base);
  const tom=Math.min(vu.tom,vo.tom,0)-1,sg=v=>(v>0?'+':'')+v;
  const f1=v=>(+v).toFixed(1),rows=[row('Points / game',vu.ppg,vo.ppg,f1),row('Allowed / game',vu.papg,vo.papg,f1),row('Yards / play',vu.ypp,vo.ypp,f1),row('Turnover margin',vu.tom,vo.tom,sg,tom)];
  if(vu.th!=null||vo.th!=null)rows.push(row('3rd down',Math.round((vu.th||0)*100),Math.round((vo.th||0)*100),v=>v+'%'));
  if(vu.rz!=null||vo.rz!=null)rows.push(row('Red zone TD',Math.round((vu.rz||0)*100),Math.round((vo.rz||0)*100),v=>v+'%'));
  const l3=t=>{const r=pgLast(t,3);return `<div class="pg-l3" style="--c:${t.c1}">${tvLogo(t,'xs')}<b>${esc(t.abbr)}</b><span class="rs">${r.length?r.map(x=>`<span class="${x.w?'w':'l'}"><i>${x.w?'W':'L'}</i>${x.us}–${x.them} <small>${x.at} ${esc(x.o.abbr)}</small></span>`).join(''):'<span class="none">Season opener</span>'}</span></div>`};
  const watch=t=>pgWatch(t).map(({p,line})=>`<div class="pg-pw" style="--c:${t.c1}">${photoHTML(p,46,'',t,true)}<div><b>${esc(fullName(p))}</b><small>${esc(p.pos)} · #${esc(String(p.num))} · ${esc(t.abbr)}</small><span>${esc(line)}</span></div></div>`).join('');
  const wx=pgWeather(),wi=(typeof WX_ICON!=='undefined'&&WX_ICON[wx.wx])||'';
  const b=typeof cerBowlInfo==='function'?cerBowlInfo():null,bw=b?pgBowlWeek(b,u,o):null;
  const html=`${bw?`<div class="card stv-card pg4 pg-bw" style="--bz:${b.ez};--be:${b.edge}"><div class="eyebrow">${b.kind==='title'?'Championship week':b.kind==='cfp'?'Playoff week':'Bowl week'} · ${esc(b.name)}</div>${bw.map(l=>`<p>${esc(l)}</p>`).join('')}</div>`:''}
    <div class="stv-grid pg4"><div class="card stv-card"><div class="eyebrow">Season so far</div><div class="tape">${rows.join('')}</div><div class="pg-l3s">${l3(A)}${l3(H)}</div><p class="note">Last three results · third-down and red-zone rates of simulated games are estimates.</p></div>
      <div class="card stv-card pg-wx"><div class="eyebrow">Weather at kickoff · ${esc(wx.kt)}</div><div class="wxr"><div class="big">${wi}<b>${wx.temp}°</b><small>${esc(wx.cond)}</small></div><dl><dt>Feels like</dt><dd>${wx.feels}°F</dd><dt>Wind</dt><dd>${esc(wx.wind)}</dd><dt>Precip.</dt><dd>${esc(wx.prec)}</dd></dl></div><ul class="wxfx">${wx.fx.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div></div>
    <div class="stv-grid pg4"><div class="card stv-card"><div class="eyebrow">Players to watch</div><div class="pg-pws">${watch(A)}${watch(H)}</div></div>
      <div class="card stv-card"><div class="eyebrow">Series history</div>${pgSeries(u,o)}</div></div>`;
  for(const c of body.querySelectorAll('.stv-card')){const e=c.querySelector('.eyebrow');if(e&&e.textContent==='Series')c.remove()}
  const grid=body.querySelector('.stv-grid');if(grid)grid.insertAdjacentHTML('afterend',html);else go.insertAdjacentHTML('beforebegin',html)}
if(typeof BC!=='undefined'){const _pre=BC.pregame;BC.pregame=function(next){const r=_pre.apply(this,arguments);try{pgInject()}catch(e){console.warn('pregame extras',e)}return r}}
