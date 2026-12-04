/* =========================================================
   04g · Saturday Studio (the between-weeks show), the Heisman race tracker and the Heisman ceremony
   SHOW      ssOpen(): a TV studio on GLN, segment by segment (each ~9 s, tap Next / Back, Skip ends it):
               open · scores around the country (boards + the running ticker) · upset alert · Top 25 movers ·
               your game (final, highlights from 08x when it was played; a stat graphic when it was simulated) ·
               play of the week · Heisman watch (finalists, the ceremony when it is time) · up next.
             It auto-plays once per week the first time Home shows after a week ends (LG.ssSeen; Settings ›
             Broadcast › Saturday Studio turns that off; automated browsers only when they opt in with
             window.__SSAUTO__); "Watch the show" on Home replays it. Simulated games around the country have no
             spatial data, so they only ever get stat graphics, never footage.
   HEISMAN   L.heisHist: the top 10 of the race (heismanScore, 03) after every week until the trophy is awarded;
             ssTracker() shows it: rank, trend, odds (a softmax over the scores, wider early in the season),
             stat lines, a rank sparkline per player and a bump chart of the top five.
             Finalists (L.heisFin): the top four after the last regular-season week; awardHeisman (03) votes among
             them. ssCeremony(): the presentation: finalists walk on, the envelope, the reveal (the winner on a 3D
             turntable when WebGL is there), the votes; then the winner's reel when he plays for you (08x keeps
             it) or a stat reel otherwise.
   ========================================================= */
const SS={i:0,segs:[],t:0,t0:0,dur:9000,auto:false,paused:false};
const ssAutoOK=()=>LG&&LG.settings&&LG.settings.ssShow!==false&&(!navigator.webdriver||!!window.__SSAUTO__);
const ssKey=()=>`${LG.season}:${LG.week}:${LG.phase}`;
const ssUnseen=()=>!!(LG&&LG.lastWeek&&LG.lastWeek.games&&LG.lastWeek.games.length&&(LG.week>0||LG.phase==='offseason')&&LG.ssSeen!==ssKey());
const ssMark=(t,sz)=>typeof tvLogo==='function'?tvLogo(t,sz||'sm'):badge(t,'sm');
const ssRk=(r)=>r?`<sup>${r}</sup>`:'';
function ssLastUser(){const lw=LG.lastWeek;return lw&&lw.games.find(g=>g.h===LG.user||g.a===LG.user)||null}
/* ---------- the Heisman race ---------- */
function heisSnap(L,w,was){if(!w||!['reg','post0'].includes(w.kind)||was&&was.season===L.season)return;
  const top=heismanTop(L,10);L.heisHist=(L.heisHist||[]).filter(h=>h.season===L.season);
  L.heisHist.push({season:L.season,l:w.label,r:top.map(x=>x.p.id),t:top.map(x=>x.t.id),s:top.map(x=>Math.round(x.s))});if(L.heisHist.length>20)L.heisHist.shift()}
function heisFinTop(L){const F=L.heisFin;if(!F||F.season!==L.season)return null;
  const out=F.list.map(f=>{const t=L.teams[f.team],p=t&&t.roster.find(q=>q.id===f.pid);return p?{p,t,s:heismanScore(L,t,p)}:null}).filter(Boolean);return out.length>=2?out.sort((a,b)=>b.s-a.s):null}
function heisOdds(L,list){if(!list.length)return [];const R=L.R||13,wl=Math.max(0,R-L.week),tau=6+2.2*wl,m=list[0].s,e=list.map(x=>Math.exp((x.s-m)/tau)),field=L.heisman&&L.heisman.season===L.season?0:.32*wl/R,sum=e.reduce((a,b)=>a+b,0)/(1-field);
  return e.map(v=>v/sum)}
const heisML=p=>{if(p>=.995)return 'LOCK';if(p>=.5){const v=Math.round(100*p/(1-p)/5)*5;return v===100?'EVEN':'−'+v}return '+'+Math.min(25000,Math.round(100*(1-p)/p/(p<.04?50:5))*(p<.04?50:5))};
/* the vote finish (winner first, then points): the ceremony's table and the tracker use the same order */
const heisVoteOrder=h=>(h&&h.finalists||[]).slice().sort((a,b)=>(b.pid===h.pid)-(a.pid===h.pid)||(b.pts||0)-(a.pts||0));
/* the race: before the award the live top 10 with odds and trend; once the trophy is awarded the finalists lead in
   their vote finish (1st–4th, points as in the ceremony), then the rest of the top 10 by the formula, unlabelled */
function heisRace(L){const H=(L.heisHist||[]).filter(h=>h.season===L.season),prev=H.length>=2?H[H.length-2]:null,aw=L.heisman&&L.heisman.season===L.season?L.heisman:null;
  const hist=id=>H.map(h=>{const k=h.r.indexOf(id);return k<0?null:k+1});
  if(aw){const fv=heisVoteOrder(aw),out=[];
    for(const f of fv){const t=L.teams[f.team],p=t&&t.roster.find(q=>q.id===f.pid);if(p)out.push({p,t,s:heismanScore(L,t,p),pr:0,tr:null,hist:hist(p.id),vote:{n:out.length+1,pts:f.pts||0,won:f.pid===aw.pid}})}
    for(const x of heismanTop(L,14)){if(out.length>=10)break;if(!out.some(o=>o.p.id===x.p.id))out.push({p:x.p,t:x.t,s:x.s,pr:0,tr:null,hist:hist(x.p.id),vote:null,after:1})}
    return out.map((x,i)=>Object.assign(x,{i}))}
  const top=heismanTop(L,10),pr=heisOdds(L,top);
  return top.map((x,i)=>{const was=prev?prev.r.indexOf(x.p.id):-2;return {p:x.p,t:x.t,s:x.s,i,pr:pr[i],tr:was===-2?null:was<0?'new':was-i,hist:hist(x.p.id)}})}
function heisSpark(h,w,ht){w=w||76;ht=ht||22;const n=h.length;if(n<2)return '';const X=i=>(i/(n-1))*(w-6)+3,Y=r=>3+((Math.min(r||11,11)-1)/10)*(ht-6);let d='',up=false;
  h.forEach((r,i)=>{if(r==null){up=false;return}d+=(up?'L':'M')+X(i).toFixed(1)+' '+Y(r).toFixed(1);up=true});const last=h[n-1];
  return `<svg class="hs-sp" viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}" aria-hidden="true"><line x1="3" x2="${w-3}" y1="${Y(1)}" y2="${Y(1)}" class="g"/><path d="${d}"/>${last?`<circle cx="${X(n-1)}" cy="${Y(last)}" r="2.6"/>`:''}</svg>`}
function heisBump(race,L){const H=(L.heisHist||[]).filter(h=>h.season===L.season).slice(-10),n=H.length;if(n<2)return '';const W=340,Ht=136,X=i=>20+(i/(n-1))*(W-74),Y=r=>10+((r-1)/9)*(Ht-22);
  const lines=race.slice(0,5).map((x,k)=>{let d='',up=false;H.forEach((h,i)=>{const j=h.r.indexOf(x.p.id);if(j<0){up=false;return}d+=(up?'L':'M')+X(i).toFixed(1)+' '+Y(j+1).toFixed(1);up=true});
    return `<path d="${d}" style="--c:${tvCol(x.t)}" class="b${k}"/><text x="${W-48}" y="${Y(k+1)+4}" style="fill:${tvCol(x.t)}">${k+1} ${esc(x.t.abbr)}</text>`}).join('');
  return `<svg class="hs-bump" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Rank of the top five over the season">${[1,5,10].map(r=>`<line x1="14" x2="${W-52}" y1="${Y(r)}" y2="${Y(r)}"/><text x="2" y="${Y(r)+4}">${r}</text>`).join('')}${lines}</svg>`}
function heisRow(x,full){const tr=x.vote?`<i class="tr ${x.vote.won?'gd':''}">${x.vote.won?'★':ordinal(x.vote.n)}</i>`:x.tr==null?'<i class="tr">–</i>':x.tr==='new'?'<i class="tr nw">New</i>':x.tr>0?`<i class="tr up">▲${x.tr}</i>`:x.tr<0?`<i class="tr dn">▼${-x.tr}</i>`:'<i class="tr">–</i>';
  return `<div class="hs-row${x.t.id===LG.user?' me':''}" style="--c:${tvCol(x.t)}"><b class="hs-n">${x.i+1}</b>${tr}<span class="hs-ph">${typeof photoHTML==='function'?photoHTML(x.p,34,'xs',x.t):''}</span>
    <span class="hs-who"><b>${esc(fullName(x.p))}</b><small>${ssMark(x.t,'xs')}${esc(x.t.abbr)} · ${x.p.pos} · ${recStr(x.t)}</small>${full?`<small class="hs-ln">${esc(statLine(x.p))}</small>`:''}</span>
    ${full?heisSpark(x.hist):''}<span class="hs-od">${x.vote?`<em>${x.vote.won?'Winner':ordinal(x.vote.n)+' · finalist'}</em><b>${x.vote.pts?x.vote.pts.toLocaleString()+' pts':'—'}</b>`:x.after?'':`<em>Odds</em><b>${heisML(x.pr)}</b>`}</span></div>`}
/* ---------- segments ---------- */
function ssGames(){const lw=LG.lastWeek,me=T(LG.user);if(!lw)return [];const rk=id=>rankOf(id);
  const pri=g=>(g.h===LG.user||g.a===LG.user?500:0)+(g.upset?60:0)+(g.rh?30-g.rh:0)+(g.ra?30-g.ra:0)+(rk(g.h)?10:0)+(rk(g.a)?10:0)+(g.tag?25:0)+(T(g.h).conf===me.conf||T(g.a).conf===me.conf?8:0)+(T(g.h).div==='FBS'?4:0);
  return lw.games.filter(g=>g.hs!=null).slice().sort((a,b)=>pri(b)-pri(a))}
function ssBox(g){const a=T(g.a),h=T(g.h),aw=g.as>g.hs,row=(t,sc,w,r)=>`<div class="ssb-r${w?' w':''}" style="--c:${tvCol(t)}">${ssMark(t,'xs')}<span>${ssRk(r)}${esc(t.abbr)}</span><b>${sc}</b></div>`;
  return `<div class="ss-box${g.h===LG.user||g.a===LG.user?' me':''}${g.upset?' up':''}">${row(a,g.as,aw,g.ra)}${row(h,g.hs,!aw,g.rh)}<em>${g.upset?'<i>Upset</i>':''}Final${g.tag?' · '+esc(String(g.tag).replace(/^CFP\s*/,'')):''}</em></div>`}
function ssTicker(){return ssGames().slice(0,30).map(g=>{const a=T(g.a),h=T(g.h),aw=g.as>g.hs;return `<span class="tk"><span class="${aw?'w':''}">${ssRk(g.ra)}${esc(a.abbr)} ${g.as}</span><span class="${!aw?'w':''}">${ssRk(g.rh)}${esc(h.abbr)} ${g.hs}</span><em>F</em></span>`}).join('<i class="sep"></i>')}
function ssSegOpen(){const lw=LG.lastWeek,ug=ssLastUser(),up=lw.games.filter(g=>g.upset),hw=heismanTop(LG,1)[0];
  const heads=[];if(ug){const u=ug.h===LG.user,us=u?ug.hs:ug.as,th=u?ug.as:ug.hs,o=T(u?ug.a:ug.h);heads.push(`${us>th?'Win':'Loss'}: ${T(LG.user).city} ${us}–${th} ${us>th?'over':'to'} ${o.city}`)}
  if(up.length){const lrk=g=>(g.h===loser(g)?g.rh:g.ra)||99,g=up.slice().sort((a,b)=>(T(loser(b)).div==='FBS')-(T(loser(a)).div==='FBS')||lrk(a)-lrk(b))[0],w=T(winner(g)),l=T(loser(g)),lr=g.h===l.id?g.rh:g.ra;heads.push(`Upset alert: ${w.city} stuns ${lr?'#'+lr+' ':''}${l.city}`)}
  if(hw)heads.push(`Heisman: ${fullName(hw.p)} (${hw.t.abbr}) leads the race`);
  return {k:'open',n:'Open',h:`<div class="ss-open"><small>${esc(LG.season)} · ${esc(lw.label)}</small><b>Saturday<br>Studio</b><ul>${heads.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`}}
function ssSegScores(){const gs=ssGames().slice(0,12);return {k:'scores',n:'Scores',h:`<div class="ss-band">Scores around the country</div><div class="ss-grid">${gs.map(ssBox).join('')}</div>`}}
function ssSegUpsets(){const lw=LG.lastWeek,up=lw.games.filter(g=>g.upset).sort((a,b)=>Math.min(a.rh||99,a.ra||99)-Math.min(b.rh||99,b.ra||99));
  let rw=0,rl=0;for(const g of lw.games){if(g.hs==null)continue;const hw=g.hs>g.as;if(g.rh){hw?rw++:rl++}if(g.ra){hw?rl++:rw++}}
  const card=g=>{const w=T(winner(g)),l=T(loser(g)),lr=g.h===l.id?g.rh:g.ra,wr=g.h===w.id?g.rh:g.ra;return `<div class="ss-up" style="--a:${tvCol(w)};--b:${tvCol(l)}"><div class="u-w">${ssMark(w,'lg')}<span><small>${wr?'#'+wr:'Unranked'}</small><b>${esc(w.city)}</b></span><strong>${Math.max(g.hs,g.as)}</strong></div><div class="u-l">${ssMark(l,'sm')}<span><small>${lr?'#'+lr:''}</small><b>${esc(l.city)}</b></span><strong>${Math.min(g.hs,g.as)}</strong></div></div>`};
  return {k:'upsets',n:'Upsets',h:`<div class="ss-band hot">Upset alert</div>${up.length?`<div class="ss-ups">${up.slice(0,4).map(card).join('')}</div>`:`<div class="ss-none"><b>Chalk held</b><span>No upsets this week. Ranked teams went ${rw}–${rl}.</span></div>`}`}}
function ssSegMovers(){const pre=(LG.prevRank||[]).slice(0,25),now=LG.rank.slice(0,25);if(!pre.length)return null;
  const mv=now.map((id,i)=>{const j=pre.indexOf(id);return {id,i,d:j<0?null:j-i}}),up=mv.filter(x=>x.d>0).sort((a,b)=>b.d-a.d).slice(0,3),dn=mv.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,3),nw=mv.filter(x=>x.d==null),out=pre.filter(id=>!now.includes(id));
  const r=(x,cls,lab)=>{const t=T(x.id);return `<div class="mv-r ${cls}" style="--c:${tvCol(t)}"><b>${x.i+1}</b>${ssMark(t,'xs')}<span>${esc(t.city)}<small>${recStr(t)}</small></span><i>${lab}</i></div>`};
  return {k:'movers',n:'Top 25',h:`<div class="ss-band">Top 25 movers</div><div class="ss-mv"><div class="mv-c"><em>Biggest risers</em>${up.map(x=>r(x,'up','▲'+x.d)).join('')||'<p class="note">Nobody climbed.</p>'}</div>
    <div class="mv-c"><em>Biggest fallers</em>${dn.map(x=>r(x,'dn','▼'+(-x.d))).join('')||'<p class="note">Nobody fell.</p>'}</div>
    <div class="mv-c"><em>New in</em>${nw.slice(0,4).map(x=>r(x,'nw','New')).join('')||'<p class="note">No new teams.</p>'}${out.length?`<small class="mv-out">Out: ${out.slice(0,4).map(id=>esc(T(id).abbr)).join(', ')}</small>`:''}</div>
    <div class="mv-c top"><em>The top 10</em>${now.slice(0,10).map((id,i)=>{const t=T(id),j=pre.indexOf(id);return `<div class="mv-t" style="--c:${tvCol(t)}"><b>${i+1}</b>${ssMark(t,'xs')}<span>${esc(t.abbr)}</span><i>${j<0?'NEW':j>i?'▲'+(j-i):j<i?'▼'+(i-j):'–'}</i></div>`}).join('')}</div></div>`}}
function ssClipRow(c,i){const k=HL_KIND[c.k]||'Highlight';return `<button class="ss-clip" data-clip="${i}" type="button"><i>${c.gw?'Game-winner':esc(k.toLowerCase())}</i><b>${esc(c.ttl.replace(/^(GAME-WINNER|GO-AHEAD) · /,''))}</b><small>${esc(c.sub||'')}</small></button>`}
function ssMyClips(){const d=typeof hlStore==='function'?hlStore():null,g=d&&d.game,ug=ssLastUser();if(!g||!ug||g.season!==LG.season||g.wk!==LG.week-1)return [];return hlGame()}
function ssSegRecap(){const g=ssLastUser(),u=T(LG.user);
  if(!g)return {k:'recap',n:'Your game',h:`<div class="ss-band">Your week</div><div class="ss-none"><b>${esc(u.city)} was off</b><span>A bye week. ${esc(recStr(u))} on the season.</span></div>`};
  const home=g.h===LG.user,us=home?g.hs:g.as,th=home?g.as:g.hs,o=T(home?g.a:g.h),won=us>th,clips=ssMyClips(),pog=LG.lastUserPOG!=null?u.roster.find(p=>p.id===LG.lastUserPOG):null;
  const sim=!clips.length;
  return {k:'recap',n:'Your game',clips,h:`<div class="ss-band">Your game · ${esc(won?'Final':'Final')}</div><div class="ss-rc" style="--a:${tvCol(u)};--b:${tvCol(o)}">
    <div class="rc-sc"><div>${ssMark(u,'lg')}<b>${esc(u.abbr)}</b><strong class="${won?'w':''}">${us}</strong></div><span>${won?'W':'L'}</span><div><strong class="${!won?'w':''}">${th}</strong><b>${esc(o.abbr)}</b>${ssMark(o,'lg')}</div></div>
    <div class="rc-x">${clips.length?`<div class="rc-l">${clips.slice(0,4).map(ssClipRow).join('')}</div><div class="ss-acts"><button class="btn" id="ssReel" type="button">Watch the highlights (${clips.length})</button>${typeof vxAsk==='function'?'<button class="btn ghost" id="ssReelSave" type="button">Save reel</button>':''}</div>`:
      `<div class="ss-stat"><em>${sim?'Simulated game · stat graphic':'No highlights'}</em><b>${esc(u.city)} ${won?'beat':'fell to'} ${esc(o.city)} ${us}–${th}</b><span>${esc(recStr(u))} overall · ${u.rec.cw}–${u.rec.cl} in conference${rankOf(u.id)?' · No. '+rankOf(u.id)+' in the AP poll':''}</span>${pog?`<span>Player of the game: ${esc(fullName(pog))} · ${esc(statLine(pog))}</span>`:''}</div>`}</div></div>`}}
function ssSegPOTW(){const clips=ssMyClips().filter(c=>c.team===LG.user),c=clips[0];
  if(c){const t=T(c.team);return {k:'potw',n:'Play of the week',clips:[c],h:`<div class="ss-band gold">Play of the week</div><div class="ss-potw" style="--a:${tvCol(t)}"><i>${esc((HL_KIND[c.k]||'Highlight'))}</i><b>${esc(c.ttl.replace(/^(GAME-WINNER|GO-AHEAD) · /,''))}</b><span>${esc(c.sub||'')}</span><div class="ss-acts"><button class="btn" id="ssPotw" type="button">Roll the tape</button>${typeof vxAsk==='function'?'<button class="btn ghost" id="ssPotwSave" type="button">Save video</button>':''}</div></div>`}}
  const w=LG.potw;if(!w)return null;const t=T(w.team),p=t.roster.find(x=>fullName(x)===w.name);
  return {k:'potw',n:'Player of the week',h:`<div class="ss-band gold">${esc(confName(T(LG.user).conf))} player of the week</div><div class="ss-potw st" style="--a:${tvCol(t)}">${p&&typeof photoHTML==='function'?photoHTML(p,64,'',t):ssMark(t,'lg')}<b>${esc(w.name)}</b><span>${esc(w.pos)} · ${esc(t.city)}${p?' · '+esc(statLine(p)):''}</span><small>Simulated game: stat graphic, no footage</small></div>`}}
function ssSegHeis(){const fin=LG.heisFin&&LG.heisFin.season===LG.season?LG.heisFin:null,won=LG.heisman&&LG.heisman.season===LG.season?LG.heisman:null;
  if(won)return {k:'heis',n:'Heisman',cer:LG.heisSeen!==LG.season,h:`<div class="ss-band gold">The Heisman Trophy</div><div class="ss-none"><b>The ${esc(String(won.season))} presentation</b><span>${(won.finalists||[]).map(f=>esc(f.name)+' ('+tmA(f.team)+')').join(' · ')}</span><button class="btn" id="ssCer" type="button">Watch the ceremony</button></div>`};
  if(fin&&fin.wk===LG.week)return {k:'heis',n:'Heisman',h:`<div class="ss-band gold">Heisman finalists announced</div><div class="ss-fin">${fin.list.map((f,i)=>{const t=T(f.team),p=t.roster.find(q=>q.id===f.pid);return `<div class="fin-c" style="--c:${tvCol(t)};--d:${i*.25}s">${p&&typeof photoHTML==='function'?photoHTML(p,64,'',t):ssMark(t,'lg')}<b>${esc(f.name)}</b><small>${esc(f.pos)} · ${esc(t.city)}</small><span>${esc(p?statLine(p):f.line||'')}</span></div>`}).join('')}</div><p class="ss-cap">Ceremony after the conference championships.</p>`};
  const race=heisRace(LG).slice(0,5);if(!race.length)return null;
  return {k:'heis',n:'Heisman',h:`<div class="ss-band gold">Heisman watch</div><div class="ss-hw">${race.map(x=>heisRow(x,true)).join('')}</div><button class="btn ghost sm" id="ssTrk" type="button">Full race tracker</button>`}}
function ssSegNext(){const g=userGameThisWeek(),u=T(LG.user),w=LG.weeks[LG.week];
  if(!g)return {k:'next',n:'Up next',h:`<div class="ss-band">Up next</div><div class="ss-none"><b>${LG.phase==='offseason'?'The offseason':w?esc(w.label):'Season complete'}</b><span>${LG.phase==='offseason'?'Recruiting, the draft and signing day are ahead.':w?`${esc(u.city)} has no game this week.`:''}</span></div>`};
  const o=T(g.h===LG.user?g.a:g.h),home=g.h===LG.user&&!g.neutral,n=typeof netFor==='function'?netFor(g):'gln';
  return {k:'next',n:'Up next',h:`<div class="ss-band">Up next · ${esc(w.label)}</div><div class="ss-nx" style="--a:${tvCol(u)};--b:${tvCol(o)}"><div>${ssMark(u,'lg')}<b>${ssRk(rankOf(u.id))}${esc(u.city)}</b><small>${recStr(u)}</small></div><span>${home||g.neutral?'vs':'at'}</span><div>${ssMark(o,'lg')}<b>${ssRk(rankOf(o.id))}${esc(o.city)}</b><small>${recStr(o)}</small></div></div><p class="ss-cap">${typeof netWM==='function'?netWM(n,'ss'):''} ${esc(KICK[g.slot]||g.slot||'')} ET · ${esc(g.neutral?g.site||'Neutral site':(home?u:o).stadium||'')}</p>`}}
/* ---------- the show ---------- */
function ssOpen(o){o=o||{};if(!LG||!LG.lastWeek||typeof HLP!=='undefined'&&HLP.on)return false;ssClose(true);
  SS.segs=[ssSegOpen,ssSegScores,ssSegUpsets,ssSegMovers,ssSegRecap,ssSegPOTW,ssSegHeis,ssSegNext].map(f=>{try{return f()}catch(e){console.warn('studio segment',e);return null}}).filter(Boolean);
  SS.i=-1;SS.auto=!!o.auto;SS.paused=false;
  const el=document.createElement('section');el.id='ssShow';el.className='ssw';el.setAttribute('role','dialog');el.setAttribute('aria-label','Saturday Studio');
  el.innerHTML=`<header class="ss-hd"><div class="ss-brand">${typeof netWM==='function'?netWM('gln','ss'):''}<b>Saturday Studio</b></div><span class="ss-live"><i class="onair"></i>${esc(LG.lastWeek.label)}</span><button class="btn ghost sm" id="ssSkip" type="button">${SS.auto?'Skip':'Close'}</button></header>
    <nav class="ss-segs">${SS.segs.map((s,i)=>`<button type="button" data-seg="${i}">${esc(s.n)}</button>`).join('')}</nav>
    <main class="ss-stage" id="ssStage"></main>
    <footer class="ss-ft"><div class="ss-tick"><span class="lab">Scores</span><div class="win"><div class="run">${ssTicker()}</div></div></div>
      <div class="ss-nav"><button class="btn ghost sm" id="ssPrev" type="button" aria-label="Previous segment">‹</button><span class="ss-prog"><i></i></span><button class="btn sm" id="ssNext" type="button">Next ›</button></div></footer>`;
  $('#app').appendChild(el);
  el.querySelector('#ssSkip').onclick=()=>ssClose();el.querySelector('#ssPrev').onclick=()=>ssGo(SS.i-1);el.querySelector('#ssNext').onclick=()=>ssGo(SS.i+1);
  el.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>ssGo(+b.dataset.seg));
  const run=el.querySelector('.run');run.style.animationDuration=Math.max(30,run.childElementCount*3)+'s';
  if(typeof drumline==='function')try{drumline(true)}catch(e){}
  ssGo(o.seg||0);return true}
function ssGo(i){const el=$('#ssShow');if(!el)return;clearTimeout(SS.t);if(i>=SS.segs.length)return ssClose();i=Math.max(0,i);SS.i=i;const s=SS.segs[i],st=el.querySelector('#ssStage');
  st.innerHTML=`<div class="ss-seg k-${s.k}">${s.h}</div>`;st.scrollTop=0;el.querySelectorAll('[data-seg]').forEach((b,j)=>b.setAttribute('aria-current',String(j===i)));
  const pr=el.querySelector('.ss-prog i');pr.style.animation='none';void pr.offsetWidth;pr.style.animation=`ssProg ${SS.dur}ms linear forwards`;
  const play=(cl,t)=>{if(!cl||!cl.length)return;clearTimeout(SS.t);hlPlay(cl,{title:t,onEnd:()=>{if($('#ssShow'))ssGo(SS.i+1)}})};
  const b=(id,f)=>{const e=st.querySelector('#'+id);if(e)e.onclick=f};
  b('ssReel',()=>play(s.clips,'Game highlights'));b('ssReelSave',()=>{clearTimeout(SS.t);vxAsk(vxReel('game'),{kind:'reel',title:'Game highlights'})});b('ssPotwSave',()=>{clearTimeout(SS.t);vxAsk(s.clips,{kind:'clip',title:'Play of the week'})});b('ssPotw',()=>play(s.clips,'Play of the week'));b('ssTrk',()=>{clearTimeout(SS.t);ssTracker()});b('ssCer',()=>{clearTimeout(SS.t);ssCeremony()});
  st.querySelectorAll('[data-clip]').forEach(x=>x.onclick=()=>play([s.clips[+x.dataset.clip]],'Highlight'));
  /* auto: the play of the week rolls by itself; the ceremony starts by itself when it has not been seen */
  if(SS.auto&&s.k==='potw'&&s.clips){SS.t=setTimeout(()=>play(s.clips,'Play of the week'),1400);return}
  if(SS.auto&&s.k==='heis'&&s.cer){SS.t=setTimeout(()=>ssCeremony(),1600);return}
  SS.t=setTimeout(()=>ssGo(SS.i+1),SS.dur)}
function ssClose(quiet){clearTimeout(SS.t);const el=$('#ssShow');if(el)el.remove();if(!quiet&&LG&&LG.ssSeen!==ssKey()){LG.ssSeen=ssKey();if(typeof saveNow==='function')saveNow()}
  if(!quiet&&!$('#hub').hidden&&TAB==='home')rerender()}
/* ---------- the race tracker ---------- */
function ssTracker(){const old=$('#hsTrk');if(old)old.remove();const race=heisRace(LG),H=(LG.heisHist||[]).filter(h=>h.season===LG.season);
  const el=document.createElement('section');el.id='hsTrk';el.className='ssw hs';el.setAttribute('role','dialog');el.setAttribute('aria-label','Heisman race tracker');
  el.innerHTML=`<header class="ss-hd"><div class="ss-brand">${typeof netWM==='function'?netWM('gln','ss'):''}<b>Heisman Watch</b></div><span class="ss-live">${esc(LG.season)} · ${esc(H.length?'After '+H[H.length-1].l:weekLabel(LG))}</span><button class="btn ghost sm" id="hsX" type="button">Close</button></header>
    <main class="ss-stage"><div class="ss-seg"><div class="hs-top">${heisBump(race,LG)}<p class="ss-cap">${LG.heisman&&LG.heisman.season===LG.season?`Final vote: ${heisVoteOrder(LG.heisman).map((f,i)=>`${ordinal(i+1)} ${esc(f.name)} (${(f.pts||0).toLocaleString()})`).join(' · ')}.`:`Odds from the Heisman formula: production, team record and ranking, talent.${LG.heisFin&&LG.heisFin.season===LG.season?' Finalists: '+LG.heisFin.list.map(f=>esc(f.name)).join(', ')+'.':''}`}</p></div>
    <div class="hs-list">${race.map(x=>heisRow(x,true)).join('')||'<p class="note">The race starts after week 1.</p>'}</div></div></main>`;
  $('#app').appendChild(el);el.querySelector('#hsX').onclick=()=>{el.remove();if($('#ssShow')&&SS.auto)SS.t=setTimeout(()=>ssGo(SS.i+1),2500)};return el}
/* ---------- the ceremony ---------- */
const HC={t:[],st:null,raf:0,stage:''};
function ssCeremony(o){o=o||{};const h=LG&&LG.heisman;if(!h)return false;ssCerClose(true);
  const F=(h.finalists&&h.finalists.length?h.finalists:[{pid:h.pid,name:h.name,team:h.team,pos:h.pos,pts:0}]).slice(),order=F.slice().sort((a,b)=>String(a.name).split(' ').pop().localeCompare(String(b.name).split(' ').pop())),wt=T(h.team),wp=wt.roster.find(p=>p.id===h.pid);
  const card=(f,i)=>{const t=T(f.team),p=t.roster.find(q=>q.id===f.pid);return `<div class="hc-f${f.pid===h.pid?' is-w':''}" data-pid="${f.pid}" style="--c:${tvCol(t)};--i:${i}">${p&&typeof photoHTML==='function'?photoHTML(p,72,'',t):(typeof awPh==='function'?awPh(f,72,''):'')}<b>${esc(f.name)}</b><small>${ssMark(t,'xs')}${esc(f.pos)} · ${esc(t.city)}</small><span>${esc(p?statLine(p):'')}</span></div>`};
  const el=document.createElement('section');el.id='hcer';el.className='hcer';el.setAttribute('role','dialog');el.setAttribute('aria-label','Heisman Trophy ceremony');el.style.setProperty('--w',tvCol(wt));
  el.innerHTML=`<div class="hc-bg" aria-hidden="true"><i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i></div>
    <header class="hc-hd">${typeof netWM==='function'?netWM('gln','ss'):''}<span class="hc-live"><i class="onair"></i>Live · New York</span><button class="btn ghost sm" id="hcSkip" type="button">Skip</button></header>
    <div class="hc-ttl"><small>The ${esc(String(h.season))}</small><b>Heisman Trophy</b><span>Presentation</span></div>
    <div class="hc-fins">${order.map(card).join('')}</div>
    <div class="hc-say"><span>And the ${esc(String(h.season))} Heisman Trophy goes to…</span></div>
    <div class="hc-win"><canvas aria-hidden="true"></canvas><div class="hc-wt"><em>Heisman Trophy winner</em><b>${esc(h.name)}</b><small>${ssMark(wt,'sm')}${esc(h.pos)} · ${esc(wt.city)} ${esc(wt.name)}</small><span>${esc(wp?statLine(wp):h.line||'')}</span>
      <div class="hc-votes">${heisVoteOrder(Object.assign({},h,{finalists:F})).map((f,i)=>`<div class="${f.pid===h.pid?'w':''}"><i>${i+1}</i><span>${esc(f.name)}</span><b>${f.pts?f.pts.toLocaleString():'—'}</b></div>`).join('')}</div></div></div>
    <div class="hc-reel" hidden></div>
    <div class="hc-act"><button class="btn" id="hcReel" type="button" hidden></button><button class="btn ghost" id="hcDone" type="button">Done</button></div>
    <div class="hc-cf" aria-hidden="true">${Array.from({length:36},(_,i)=>`<i style="--x:${(i*37)%100}%;--d:${(i%9)*.13}s;--r:${(i*53)%360}deg;--k:${i%3}"></i>`).join('')}</div>`;
  $('#app').appendChild(el);HC.stage='intro';
  const reel=typeof hlReel==='function'&&h.team===LG.user?hlReel(h.pid):[];
  const rb=el.querySelector('#hcReel');rb.textContent=reel.length?`Watch his highlights (${reel.length})`:'Season stat reel';
  rb.onclick=()=>{if(reel.length&&hlPlay(reel,{title:`${h.name} · Heisman reel`}))return;ssStatReel(el,wp,wt)};
  el.querySelector('#hcDone').onclick=()=>ssCerClose();el.querySelector('#hcSkip').onclick=()=>{if(HC.stage==='won')ssCerClose();else ssCerReveal(el,h,wt,wp)};
  el.addEventListener('click',e=>{if(e.target.closest('button'))return;if(HC.stage!=='won')ssCerReveal(el,h,wt,wp)});
  const at=(ms,f)=>HC.t.push(setTimeout(f,ms));
  el.querySelectorAll('.hc-f').forEach((c,i)=>at(700+i*650,()=>c.classList.add('in')));
  at(700+order.length*650+500,()=>{HC.stage='env';el.classList.add('env')});
  at(700+order.length*650+3600,()=>ssCerReveal(el,h,wt,wp));
  if(typeof drumline==='function')try{drumline(true)}catch(e){}
  return el}
function ssCerReveal(el,h,wt,wp){if(HC.stage==='won')return;HC.stage='won';HC.t.forEach(clearTimeout);HC.t=[];
  el.querySelectorAll('.hc-f').forEach(c=>c.classList.add('in'));el.classList.remove('env');el.classList.add('won');
  if(typeof sfx==='function')try{sfx('roar')}catch(e){}if(typeof haptic==='function')try{haptic('success')}catch(e){}
  el.querySelector('#hcReel').hidden=false;if(LG.heisSeen!==h.season){LG.heisSeen=h.season;if(typeof saveNow==='function')saveNow()}
  /* the winner on the 3D turntable (08u studio renderer), in his home set */
  const cv=el.querySelector('.hc-win canvas');let st=null;
  if(!window.__QA2D__&&typeof a3StudioNew==='function'&&wp&&typeof uniSet==='function')try{st=a3StudioNew(cv);if(st)st.set(0,wt,uniSet(wt,'H'),wp,0,{k:1})}catch(e){console.warn('ceremony figure',e);st=null}
  HC.st=st;if(!st){cv.hidden=true;return}const t0=performance.now();
  const fr=now=>{if(!el.isConnected||HC.st!==st)return;const w=cv.clientWidth|0,ht=cv.clientHeight|0;if(w&&ht){st.size(w,ht);const k=Math.min(1,(now-t0)/1600),a=-1.2+(1-Math.pow(1-k,3))*1.2+Math.sin(now/1400)*.25;st.draw([a],[0,1.12,6.6-k*.5,1.05])}HC.raf=requestAnimationFrame(fr)};HC.raf=requestAnimationFrame(fr)}
function ssStatReel(el,p,t){const box=el.querySelector('.hc-reel');if(!p){box.hidden=true;return}const s=p.ss||{},g=k=>s[k]||0;
  const tiles=p.pos==='QB'?[['Passing yards',g('py')],['Passing TD',g('ptd')],['Interceptions',g('int')],['Rushing yards',g('ry')]]:p.pos==='RB'?[['Rushing yards',g('ry')],['Rushing TD',g('rtd')],['Receiving yards',g('recy')],['Total TD',g('rtd')+g('rectd')]]:[['Receptions',g('rec')],['Receiving yards',g('recy')],['Receiving TD',g('rectd')],['Yards per catch',g('rec')?+(g('recy')/g('rec')).toFixed(1):0]];
  tiles.push(['Team record',recStr(t)]);
  box.innerHTML=`<div class="hc-rh">Season stat reel · ${esc(fullName(p))}</div><div class="hc-tiles">${tiles.map(([l,v],i)=>`<div style="--i:${i}"><b data-v="${typeof v==='number'?v:''}">${typeof v==='number'?0:esc(v)}</b><em>${l}</em></div>`).join('')}</div>`;box.hidden=false;el.classList.add('reel');
  const bs=[...box.querySelectorAll('b[data-v]')].filter(b=>b.dataset.v!==''),t0=performance.now();
  const step=now=>{const k=Math.min(1,(now-t0)/1400),e=1-Math.pow(1-k,3);bs.forEach(b=>{const v=+b.dataset.v;b.textContent=(v%1?(v*e).toFixed(1):Math.round(v*e).toLocaleString())});if(k<1&&box.isConnected)requestAnimationFrame(step)};requestAnimationFrame(step)}
function ssCerClose(quiet){HC.t.forEach(clearTimeout);HC.t=[];cancelAnimationFrame(HC.raf);if(HC.st)try{HC.st.free()}catch(e){}HC.st=null;HC.stage='';const el=$('#hcer');if(el)el.remove();
  if(!quiet&&$('#ssShow')&&SS.auto)SS.t=setTimeout(()=>ssGo(SS.i+1),1200)}
/* ---------- Home: the show card; the week's auto-play ---------- */
function ssHomeHTML(){if(!LG||!LG.lastWeek||!LG.lastWeek.games||!LG.lastWeek.games.length)return '';const cer=LG.heisman&&LG.heisman.season===LG.season&&LG.heisSeen!==LG.season;
  return `<div class="card ss-card"><div class="ssc-t">${typeof netWM==='function'?netWM('gln','ss'):''}<div><b>Saturday Studio</b><span class="note">${esc(LG.lastWeek.label)} · scores, upsets, Top 25 movers, your highlights, the Heisman race</span></div></div>
    <div class="btns"><button class="btn sm" id="ssWatch" type="button">Watch the show</button><button class="btn ghost sm" id="ssRace" type="button">Heisman race</button>${cer?'<button class="btn ghost sm" id="ssCerH" type="button">Heisman ceremony</button>':''}</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#ssWatch,#ssRace,#ssCerH');if(!b||!LG)return;if(typeof ac==='function')try{ac()}catch(_){}
  if(b.id==='ssWatch')ssOpen();else if(b.id==='ssRace')ssTracker();else ssCeremony()});
if(typeof hubHome==='function'&&!hubHome.ss){const h0=hubHome;hubHome=function(){const h=h0.apply(this,arguments),c=ssHomeHTML();if(!c)return h;const i=h.indexOf('<div class="grid2"><div class="card sp">');return i>=0?h.slice(0,i)+c+h.slice(i):h+c};hubHome.ss=1}
if(typeof showHub==='function'&&!showHub.ss){const s0=showHub;showHub=function(tab){if(tab&&tab!=='home'){ssClose(true)}const r=s0.apply(this,arguments);
  try{if(TAB==='home'&&!$('#ssShow')&&!$('#hcer')&&ssUnseen()&&ssAutoOK()&&!(typeof HLP!=='undefined'&&HLP.on)){const k=ssKey();setTimeout(()=>{if(LG&&ssKey()===k&&TAB==='home'&&!$('#hub').hidden&&!$('#ssShow')&&ssUnseen()&&$('#modal').hidden)ssOpen({auto:true})},450)}}catch(e){console.warn('studio auto',e)}
  return r};showHub.ss=1}
/* the race after every week, the finalists after the regular season, the winner's reel kept once he is named */
if(typeof finishWeek==='function'&&!finishWeek.ss){const f0=finishWeek;finishWeek=function(L){const w=L.weeks[L.week],was=L.heisman;const r=f0.apply(this,arguments);
  try{heisSnap(L,w,was);
    if(w&&w.kind==='reg'&&L.week===L.R&&(!L.heisFin||L.heisFin.season!==L.season)){L.heisFin={season:L.season,wk:L.week,list:heismanTop(L,4).map(x=>({pid:x.p.id,team:x.t.id,name:fullName(x.p),pos:x.p.pos,line:statLine(x.p)}))};
      L.news.unshift({t:`Heisman finalists: ${L.heisFin.list.map(f=>f.name).join(', ')}.`,good:L.heisFin.list.some(f=>f.team===L.user)})}
    if(L.heisman&&L.heisman!==was&&L.heisman.season===L.season&&typeof hlHeisKeep==='function')hlHeisKeep(L.heisman)}catch(e){console.warn('heisman race',e)}
  return r};finishWeek.ss=1}
SETTINGS_EXTRA.push({card:'Broadcast',key:'ssShow',label:'Saturday Studio',opts:[[1,'Auto'],[0,'Off']],def:1,bool:true,note:'The between-weeks studio show plays once each week when you return to Home. "Watch the show" on Home replays it.'});
